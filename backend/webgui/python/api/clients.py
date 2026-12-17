# This file is part of the OPSI-WebGUI application.
# The OPSI-WebGUI backend is an addon for opsiconfd.
# https://opsi.org/en/
#
# Copyright (c) UIB GmbH info@uib.de 2026
# All rights reserved.
# License: AGPL-3.0

"""Client-related API routes for the OPSI-WebGUI addon."""

import os
import subprocess
import time
from datetime import date, datetime
from typing import Any, ClassVar, Literal

from fastapi import APIRouter, Body, Depends, Request, status

try:
	from opsi.opsi.service.model.object import ProductOnClient
except ImportError:  # pragma: no cover - legacy opsi fallback
	from opsi_legacy.Object import ProductOnClient  # type: ignore

from opsiconfd.application.admininterface import _unblock_client
from opsiconfd.config import config, get_configserver_id
from opsiconfd.messagebus.redis import get_websocket_connected_users
from opsiconfd.redis import ip_address_from_redis_key, redis_client
from opsiconfd.rest import (
	OpsiApiException,
	RESTErrorResponse,
	RESTResponse,
	common_query_parameters,
	order_by,
	pagination,
	rest_api,
)
from packaging import version
from packaging.version import InvalidVersion
from pydantic import BaseModel, Field  # pylint: disable=no-name-in-module
from sqlalchemy import alias, and_, select, text  # type: ignore[import]
from sqlalchemy import column as sa_column  # type: ignore[import]
from sqlalchemy.exc import IntegrityError  # type: ignore[import]
from sqlalchemy.sql.expression import table  # type: ignore[import]
from starlette.concurrency import run_in_threadpool

from ..const import MAX_IDS_PER_REQUEST
from ..logger import get_logger
from ..utils import (
	backend,
	bool_value,
	check_batch_size,
	check_client_creation_rights,
	filter_depot_access,
	get_allowed_group_objects,
	get_objects_of_group,
	get_username,
	host_group_access_configured,
	mysql,
	parse_depot_list,
	parse_filter_query,
	parse_group_list,
	parse_selected_list,
	read_only_check,
	user_register,
)
from .products import get_product_actions

api_router = APIRouter()
logger = get_logger()


def _is_audit_state_present(state: Any) -> bool:
	# Audit rows keep history: state 0 means the software/hardware is no longer present on the
	# client, so it must not match a search for what's currently installed/plugged in.
	return state is None or state != 0


_OS_CATALOG_CACHE_SECONDS = 300
_os_catalog_cache: dict[str, Any] = {"time": 0.0, "names": set()}


def _get_os_catalog_names() -> set[str]:
	now = time.time()
	if now - _os_catalog_cache["time"] > _OS_CATALOG_CACHE_SECONDS:
		try:
			os_rows = backend.auditSoftware_getObjects(isOperatingSystem=True)
		except Exception as err:  # pylint: disable=broad-except
			logger.warning("Failed to load operating system catalog: %s", err)
			os_rows = []
		_os_catalog_cache["names"] = {row.name for row in os_rows if getattr(row, "name", None)}
		_os_catalog_cache["time"] = now
	return _os_catalog_cache["names"]


class ClientList(BaseModel):  # pylint: disable=too-few-public-methods
	clientId: str
	ident: str
	macAddress: str
	description: str
	notes: str
	version_outdated: int
	installationStatus_unknown: int
	installationStatus_installed: int
	actionRequest_set: int
	actionResult_failed: int
	actionResult_successful: int
	operatingSystem: str | None = None


class Client(BaseModel):  # pylint: disable=too-few-public-methods
	hostId: str
	type: Literal["OpsiClient"] | None = "OpsiClient"
	opsiHostKey: str | None = None
	description: str | None = None
	notes: str | None = None
	hardwareAddress: str | None = None
	ipAddress: str | None = None
	inventoryNumber: str | None = ""
	systemUUID: str | None = ""
	oneTimePassword: str | None = None
	wanMode: bool | None = None
	smartCache: bool | None = None
	installOnShutdown: bool | None = None
	monitoring: bool | None = None
	created: datetime | None = None
	lastSeen: datetime | None = None

	API_TO_BACKEND_FIELDS: ClassVar[dict[str, str]] = {
		"hostId": "id",
		"description": "description",
		"notes": "notes",
		"hardwareAddress": "hardwareAddress",
		"ipAddress": "ipAddress",
		"inventoryNumber": "inventoryNumber",
		"opsiHostKey": "opsiHostKey",
		"oneTimePassword": "oneTimePassword",
		"systemUUID": "systemUUID",
		"monitoring": "monitoring",
		"wanMode": "wan_vpn",
		"smartCache": "smart_cache",
		"installOnShutdown": "install_on_shutdown",
	}

	def to_backend_update_payload(self) -> dict[str, Any]:
		provided = self.model_dump(exclude_unset=True)
		return {
			backend_field: provided[api_field] for api_field, backend_field in self.API_TO_BACKEND_FIELDS.items() if api_field in provided
		}


@api_router.get("/api/opsidata/clients", response_model=list[ClientList])
@rest_api
@filter_depot_access
async def clients(  # pylint: disable=too-many-branches, dangerous-default-value, invalid-name, unused-argument, too-many-locals
	request: Request,
	commons: dict = Depends(common_query_parameters),
	selectedDepots: list[str] = Depends(parse_depot_list),
	selected: list[str] | None = Depends(parse_selected_list),
	filteredGroups: list[str] | None = Depends(parse_group_list),
	reachableFilter: bool | None = None,
	notSeenSinceDays: int | None = None,
	hasFailedProducts: bool | None = None,
	hasOutdatedProducts: bool | None = None,
	operatingSystem: str | None = None,
	onlySelected: bool = False,
) -> RESTResponse:
	"""
	Get Clients on selected depots with infos on the client.
	"""
	if selectedDepots == []:
		return RESTResponse(data=[], total=0)

	allowed_clients = None
	username = get_username()
	configured = host_group_access_configured(username)

	if user_register() and configured:
		allowed_clients = get_allowed_group_objects(username, "HostGroup")

		if not allowed_clients:
			logger.warning("No clients found for user '%s'.", username)
			return RESTResponse(data=[], total=0)

	with mysql.session() as session:
		where = and_(text("h.type = 'OpsiClient'"))
		params: dict[str, Any] = {
			"depot_ids": [],
			"search": [],
			"configserver_id": get_configserver_id(),
		}

		if filteredGroups:
			where = and_(where, text("(h.hostId IN :filtered_groups)"))
			params["filtered_groups"] = get_objects_of_group(filteredGroups, "HostGroup")
		filter_query = parse_filter_query(commons.get("filterQuery"))
		if isinstance(filter_query, dict):
			for field, column_name in (("id", "h.hostId"), ("description", "h.description")):
				value = filter_query.get(field)
				if isinstance(value, list):
					params[f"filter_{field}"] = value
					where = and_(where, text(f"{column_name} IN :filter_{field}"))
				elif value:
					params[f"filter_{field}"] = f"%{value}%"
					where = and_(where, text(f"{column_name} LIKE :filter_{field}"))
		elif filter_query:
			# Free text search covers every column the client table can display, not only id/description.
			where = and_(
				where,
				text(
					"(h.hostId LIKE :search OR h.description LIKE :search OR h.notes LIKE :search "
					"OR h.ipAddress LIKE :search OR h.hardwareAddress LIKE :search OR h.systemUUID LIKE :search "
					"OR h.inventoryNumber LIKE :search)"
				),
			)
			params["search"] = f"%{filter_query}%"
		if selectedDepots:
			normalized_depots: list[str] = []
			for depot in selectedDepots:
				dep = str(depot).strip().strip('"').strip("'")
				if dep and dep not in normalized_depots:
					normalized_depots.append(dep)

			if len(normalized_depots) == 1 and normalized_depots[0].startswith("[") and normalized_depots[0].endswith("]"):
				raw = normalized_depots[0][1:-1]
				normalized_depots = []
				for item in raw.split(","):
					dep = item.strip().strip('"').strip("'")
					if dep and dep not in normalized_depots:
						normalized_depots.append(dep)

			depot_filters = []
			for idx, depot in enumerate(normalized_depots):
				key = f"depot_id_{idx}"
				params[key] = depot
				depot_filters.append(
					f"""
					COALESCE(
						(
							SELECT TRIM(TRAILING '"]' FROM TRIM(LEADING '["' FROM cs.`values`))
							FROM CONFIG_STATE AS cs
							WHERE cs.objectId = h.hostId AND cs.configId = 'clientconfig.depot.id'
						),
						:configserver_id
					) = :{key}
					"""
				)

			if depot_filters:
				where = and_(where, text("(" + " OR ".join(depot_filters) + ")"))
		if allowed_clients:
			params["allowed_clients"] = allowed_clients
			where = and_(where, text("(h.hostId in :allowed_clients)"))
		if selected:
			params["selected"] = selected
		else:
			params["selected"] = [""]
		if notSeenSinceDays is not None and notSeenSinceDays >= 0:
			# "Not seen since" = last messagebus/opsiclientd contact older than N days (or never seen).
			params["not_seen_since_days"] = notSeenSinceDays
			where = and_(where, text("(h.lastSeen IS NULL OR TIMESTAMPDIFF(DAY, h.lastSeen, NOW()) >= :not_seen_since_days)"))
		if hasFailedProducts:
			where = and_(
				where,
				text("EXISTS (SELECT 1 FROM PRODUCT_ON_CLIENT AS poc WHERE poc.clientId = h.hostId AND poc.actionResult = 'failed')"),
			)
		if hasOutdatedProducts:
			# A product is "outdated" on this client when its installed version differs from
			# the depot's current version for the depot the client is assigned to.
			where = and_(
				where,
				text(
					"""
					EXISTS (
						SELECT 1
						FROM PRODUCT_ON_CLIENT AS poc
						JOIN PRODUCT_ON_DEPOT AS pod ON
							pod.productId = poc.productId AND
							CONCAT(poc.productVersion, '-', poc.packageVersion) != CONCAT(pod.productVersion, '-', pod.packageVersion)
						WHERE
							poc.clientId = h.hostId AND
							NOT poc.installationStatus = 'not_installed' AND
							pod.depotId = COALESCE(
								(
									SELECT TRIM(TRAILING '"]' FROM TRIM(LEADING '["' FROM cs.`values`))
									FROM CONFIG_STATE AS cs
									WHERE cs.objectId = h.hostId AND cs.configId = 'clientconfig.depot.id'
								),
								:configserver_id
							)
					)
					"""
				),
			)
		if onlySelected and selected and selected != [""]:
			where = and_(where, text("h.hostId IN :selected"))

		if operatingSystem:
			try:
				os_rows = backend.auditSoftwareOnClient_getObjects(name=operatingSystem)
			except Exception as err:  # pylint: disable=broad-except
				logger.warning("Failed to query operating system audit data for filter '%s': %s", operatingSystem, err)
				os_rows = []
			os_client_ids = sorted(
				{row.clientId for row in os_rows if getattr(row, "clientId", None) and _is_audit_state_present(getattr(row, "state", None))}
			)
			if not os_client_ids:
				return RESTResponse(data=[], total=0)
			params["os_filter_clients"] = os_client_ids
			where = and_(where, text("h.hostId IN :os_filter_clients"))

		sort_by = commons.get("sortBy") or []
		sort_by_reachable = "reachable" in sort_by
		connected_clients: list[str] | None = None
		if backend._host_control_use_messagebus:
			try:
				# Fast redis-only lookup of messagebus connected clients (no per-host TCP
				# probing). This is the reachability snapshot for the whole page; afterwards
				# the client only follows host_connected/host_disconnected messagebus events.
				connected_clients = await get_websocket_connected_users(user_type="client")
			except Exception as err:  # pylint: disable=broad-except
				logger.warning("Failed to resolve messagebus connected clients: %s", err)
				connected_clients = []

		if connected_clients is None:
			is_reachable_sql = "NULL AS reachable"
		elif not connected_clients:
			is_reachable_sql = "FALSE AS reachable"
		else:
			params["connected_clients"] = connected_clients
			is_reachable_sql = "IF(h.hostId IN :connected_clients, TRUE, FALSE) AS reachable"

		if reachableFilter is not None:
			if connected_clients:
				params["reachable_filter_clients"] = connected_clients
				if reachableFilter:
					where = and_(where, text("h.hostId IN :reachable_filter_clients"))
				else:
					where = and_(where, text("h.hostId NOT IN :reachable_filter_clients"))
			elif reachableFilter:
				# messagebus reports no connected clients at all -> "online only" matches nothing
				where = and_(where, text("1 = 0"))

		base_select = (
			select(  # type: ignore
				text(  # type: ignore
					f"""
				h.hostId AS clientId,
				h.hostId AS ident,
				h.hardwareAddress AS macAddress,
				h.systemUUID AS systemUUID,
				h.ipAddress AS  ipAddress,
				h.description AS description,
				h.notes AS notes,
				h.lastSeen AS lastSeen,
				COALESCE(
					(
						SELECT TRIM(TRAILING '"]' FROM TRIM(LEADING '["' FROM cs.`values`)) FROM CONFIG_STATE AS cs
						WHERE cs.objectId = h.hostId AND cs.configId = 'clientconfig.depot.id'
					),
                    :configserver_id
				) AS depotId,
				IF(
					(COALESCE(
						(SELECT cs.values FROM CONFIG_STATE as cs WHERE cs.objectId = h.hostId AND cs.configId = 'clientconfig.uefinetbootlabel'),
						(SELECT cv.value FROM CONFIG_VALUE AS cv WHERE cv.configId = 'clientconfig.uefinetbootlabel' AND cv.isDefault))
					) LIKE '%efi%',
					TRUE,
					FALSE
				) AS uefi,
				COALESCE(
					(SELECT cs.values FROM CONFIG_STATE AS cs WHERE cs.objectId = h.hostId AND cs.configId = "clientconfig.uefinetbootlabel"),
					(SELECT cv.value FROM CONFIG_VALUE AS cv WHERE cv.configId = 'clientconfig.uefinetbootlabel' AND cv.isDefault)
				) AS uefi_value,
				{is_reachable_sql},
				IF(h.hostId IN :selected, TRUE, FALSE) AS selected
			"""
				)
			)
			.select_from(table("HOST").alias("h"))
			.where(where)
		)

		client_columns_base = """
			hd.clientId,
			hd.ident,
			hd.macAddress,
			hd.ipAddress,
			hd.description,
			hd.notes,
			DATE_FORMAT(hd.lastSeen, '%Y-%m-%dT%TZ') AS lastSeen,
			hd.uefi,
			hd.uefi_value,
			hd.reachable,
			(
				SELECT
					COUNT(*)
				FROM
					PRODUCT_ON_DEPOT AS pod
				JOIN
					PRODUCT_ON_CLIENT AS poc ON
						pod.productId = poc.productId AND
						CONCAT(poc.productVersion, '-', poc.packageVersion) != CONCAT(pod.productVersion, '-', pod.packageVersion)
				WHERE
					poc.clientId = hd.clientId AND
					pod.depotId = hd.depotId AND
					pod.productType = 'LocalbootProduct' AND
					NOT poc.installationStatus = 'not_installed'
			) AS version_outdated,
			(
				SELECT
					COUNT(*)
				FROM
					PRODUCT_ON_DEPOT AS pod
				JOIN
					PRODUCT_ON_CLIENT AS poc ON
						pod.productId = poc.productId AND
						CONCAT(poc.productVersion, '-', poc.packageVersion) != CONCAT(pod.productVersion, '-', pod.packageVersion)
				WHERE
					poc.clientId = hd.clientId AND
					pod.depotId = hd.depotId AND
					pod.productType = 'NetbootProduct' AND
					NOT poc.installationStatus = 'not_installed'
			) AS version_outdated_netboot,
		"""

		# Used when the page is already limited to a handful of rows (pagination pushdown):
		# a correlated subquery per row stays cheap since it only ever scans one client's rows.
		client_status_columns_correlated = """
			(
				SELECT COUNT(*) FROM PRODUCT_ON_CLIENT AS poc
				WHERE poc.clientId = hd.clientId AND poc.installationStatus = 'unknown'
			) AS installationStatus_unknown,
			(
				SELECT COUNT(*) FROM PRODUCT_ON_CLIENT AS poc
				WHERE poc.clientId = hd.clientId AND poc.installationStatus = 'installed'
			) AS installationStatus_installed,
			(
				SELECT COUNT(*) FROM PRODUCT_ON_CLIENT AS poc
				WHERE poc.clientId = hd.clientId AND IFNULL(poc.actionRequest, 'none') <> 'none'
			) AS actionRequest_set,
			(
				SELECT COUNT(*) FROM PRODUCT_ON_CLIENT AS poc
				WHERE poc.clientId = hd.clientId AND poc.actionResult = 'failed'
			) AS actionResult_failed,
			(
				SELECT COUNT(*) FROM PRODUCT_ON_CLIENT AS poc
				WHERE poc.clientId = hd.clientId AND poc.actionResult = 'successful'
			) AS actionResult_successful,
		"""

		# Used when the per-row lookups would otherwise run for every matching client before
		# pagination (calculated-column sort). A single GROUP BY over PRODUCT_ON_CLIENT,
		# joined once, replaces 5 correlated subqueries per client.
		client_status_columns_aggregated = """
			COALESCE(poc_agg.installationStatus_unknown, 0) AS installationStatus_unknown,
			COALESCE(poc_agg.installationStatus_installed, 0) AS installationStatus_installed,
			COALESCE(poc_agg.actionRequest_set, 0) AS actionRequest_set,
			COALESCE(poc_agg.actionResult_failed, 0) AS actionResult_failed,
			COALESCE(poc_agg.actionResult_successful, 0) AS actionResult_successful,
		"""

		def apply_ordering(query: Any) -> Any:
			# Sort selected items first when a selection is active
			if selected and selected != [""]:
				query = query.order_by(text("selected DESC"))
			# "reachable" is a boolean column (FALSE=0/TRUE=1): a plain ASC/DESC order_by would
			# list unreachable clients first when ascending. Invert direction so the first
			# click on the column groups the connected clients at the top.
			if sort_by_reachable:
				reachable_direction = "ASC" if commons.get("sortDesc") else "DESC"
				query = query.order_by(text(f"reachable {reachable_direction}"))
			remaining_sort_by = [col for col in sort_by if col != "reachable"]
			if remaining_sort_by:
				query = order_by(query, {**commons, "sortBy": remaining_sort_by})
			# Rows with equal sort values must keep a stable order across pages,
			# otherwise infinite scroll drops and duplicates rows.
			if not remaining_sort_by or not {"clientId", "ident"} & set(remaining_sort_by):
				query = query.order_by(text("clientId ASC"))
			return query

		# Ordering and pagination are pushed into the inner query whenever possible so
		# that the expensive per-row count subqueries only run for the returned page.
		sortable_base_columns = {"clientId", "ident", "macAddress", "ipAddress", "description", "notes", "lastSeen", "uefi", "reachable"}
		if all(col in sortable_base_columns for col in sort_by):
			client_columns = client_columns_base + client_status_columns_correlated + "hd.selected"
			paged_clients = alias(pagination(apply_ordering(base_select), commons).subquery(), name="hd")
			query = apply_ordering(select(text(client_columns)).select_from(paged_clients))  # type: ignore
		else:
			# The status/result counts are the same for every matching client here (the full,
			# unpaginated set), so aggregate PRODUCT_ON_CLIENT once instead of per client row.
			client_columns = client_columns_base + client_status_columns_aggregated + "hd.selected"
			# Reuse the same HOST filter (search/permissions/depot/group) so the aggregate only
			# scans PRODUCT_ON_CLIENT for the clients this request actually matches, not the whole table.
			relevant_clients = select(text("h.hostId")).select_from(table("HOST").alias("h")).where(where)
			poc_status_agg = alias(
				select(
					text(
						"""
						poc.clientId AS clientId,
						COUNT(CASE WHEN poc.installationStatus = 'unknown' THEN 1 END) AS installationStatus_unknown,
						COUNT(CASE WHEN poc.installationStatus = 'installed' THEN 1 END) AS installationStatus_installed,
						COUNT(CASE WHEN IFNULL(poc.actionRequest, 'none') <> 'none' THEN 1 END) AS actionRequest_set,
						COUNT(CASE WHEN poc.actionResult = 'failed' THEN 1 END) AS actionResult_failed,
						COUNT(CASE WHEN poc.actionResult = 'successful' THEN 1 END) AS actionResult_successful
						"""
					)
				)
				.select_from(table("PRODUCT_ON_CLIENT").alias("poc"))
				.where(sa_column("clientId").in_(relevant_clients))
				.group_by(text("poc.clientId"))
				.subquery(),
				name="poc_agg",
			)
			client_with_depot = alias(base_select.subquery(), name="hd")
			client_from = client_with_depot.outerjoin(poc_status_agg, text("poc_agg.clientId = hd.clientId"))
			client_select = select(text(client_columns)).select_from(client_from)  # type: ignore
			query = pagination(apply_ordering(client_select), commons)
		result = session.execute(query, params)
		result = result.fetchall()

		total = session.execute(
			select(text("COUNT(*)")).select_from(table("HOST").alias("h")).where(where),  # type: ignore
			params,
		).fetchone()[0]  # type: ignore
		data = []
		for row in result:
			if row is not None:
				client: dict[str, Any] = dict(row)
				client["uefi"] = bool(client["uefi"])
				client["reachable"] = bool(client["reachable"]) if client["reachable"] is not None else None
				client["selected"] = bool(client["selected"]) if client["selected"] is not None else None
				data.append(client)

		os_catalog_names = _get_os_catalog_names()
		if data and os_catalog_names:
			page_client_ids = [client["clientId"] for client in data]
			try:
				os_rows = backend.auditSoftwareOnClient_getObjects(clientId=page_client_ids, name=sorted(os_catalog_names))
			except Exception as err:  # pylint: disable=broad-except
				logger.warning("Failed to load operating system info for client page: %s", err)
				os_rows = []
			os_by_client: dict[str, str] = {}
			for os_row in os_rows:
				if not _is_audit_state_present(getattr(os_row, "state", None)):
					continue
				client_id = getattr(os_row, "clientId", None)
				if client_id and client_id not in os_by_client:
					os_by_client[client_id] = getattr(os_row, "name", None) or ""
			for client in data:
				client["operatingSystem"] = os_by_client.get(client["clientId"])

		return RESTResponse(data=data, total=total)


@api_router.get("/api/opsidata/clients/operating-systems")
@rest_api
def client_operating_systems(request: Request) -> RESTResponse:  # pylint: disable=unused-argument
	"""
	Distinct operating systems known from the audit software catalog, for the clients
	"operating system" filter dropdown.
	"""
	names = sorted(_get_os_catalog_names())
	return RESTResponse(data=names, total=len(names))


def _depots_of_clients(clients: list[str] | None) -> dict:
	# TODO check if clients of config server always work
	response: dict[str, str] = {}
	with mysql.session() as session:
		where = text("h.type = 'OpsiClient'")
		params = {}
		if clients not in (None, [], [""]):
			where = text("h.type = 'OpsiClient' AND h.hostId IN :clients")
			params["clients"] = clients

		query = select(text("h.hostId")).select_from(table("HOST").alias("h")).where(where)  # type: ignore
		clients = [dict(row)["hostId"] for row in session.execute(query, params).fetchall()]

		if not clients:
			return response

		configserver_id = get_configserver_id()
		response = {c: configserver_id for c in clients}

		where = text("cs.configId='clientconfig.depot.id' AND cs.objectId IN :clients")
		query = select(text("cs.objectId AS client, cs.values")).select_from(table("CONFIG_STATE").alias("cs")).where(where)  # type: ignore
		result = session.execute(query, {"clients": clients}).fetchall()

		for row in result:
			row_dict = dict(row)
			val = (row_dict["values"] or "").strip('[]"')
			if val and row_dict["client"] in response:
				response[row_dict["client"]] = val

		return response


def _clients_of_depots(depots: list[str] | None) -> list[str]:
	if not depots:
		return []

	normalized_depots: list[str] = []
	for depot in depots:
		dep = str(depot).strip().strip('"').strip("'")
		if dep and dep not in normalized_depots:
			normalized_depots.append(dep)

	if not normalized_depots:
		return []

	with mysql.session() as session:
		params: dict[str, list[Any] | str] = {
			"configserver_id": get_configserver_id(),
		}
		depot_filters = []
		for idx, depot in enumerate(normalized_depots):
			key = f"depot_id_{idx}"
			params[key] = depot
			depot_filters.append(
				f"""
                COALESCE(
                    (
                        SELECT TRIM(TRAILING '"]' FROM TRIM(LEADING '["' FROM cs.`values`))
                        FROM CONFIG_STATE AS cs
                        WHERE cs.objectId = h.hostId AND cs.configId = 'clientconfig.depot.id'
                    ),
                    :configserver_id
                ) = :{key}
                """
			)

		where = text("h.type = 'OpsiClient'" + (f" AND ({' OR '.join(depot_filters)})" if depot_filters else ""))
		query = select(text("h.hostId")).select_from(table("HOST").alias("h")).where(where)
		result = session.execute(query, params).fetchall()
		return [dict(row)["hostId"] for row in result if row is not None]


@api_router.post("/api/opsidata/clients")
@rest_api
@read_only_check
@check_client_creation_rights
def create_client(request: Request, client: Client, depot: str = Body(default="")) -> RESTResponse:  # pylint: disable=too-many-locals
	"""
	Create OPSI-Client.
	"""

	try:
		client_ids = backend.host_getIdents()
		if client.hostId in client_ids:
			logger.error("Could not create client object.")
			raise OpsiApiException(
				message=f"Could not create client object. Client '{client.hostId}' already exists",
				http_status=status.HTTP_409_CONFLICT,
			)
		backend.host_createOpsiClient(
			client.hostId,
			client.opsiHostKey,
			client.description,
			client.notes,
			client.hardwareAddress,
			client.ipAddress,
			client.inventoryNumber,
			client.oneTimePassword,
			datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
			datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
			client.systemUUID,
		)
		if client.smartCache:
			client.wanMode = False
		elif client.wanMode:
			client.smartCache = False
		if client.wanMode is not None:
			backend.configState_create("opsiclientd.event_gui_startup.active", client.hostId, [not client.wanMode])
			backend.configState_create("opsiclientd.event_gui_startup{user_logged_in}.active", client.hostId, [not client.wanMode])
			backend.configState_create("opsiclientd.event_timer.active", client.hostId, [client.wanMode])
			backend.configState_create("opsiclientd.event_net_connection.active", client.hostId, [client.wanMode])
		if client.smartCache is not None:
			backend.configState_create("clientconfig.smart_cache", client.hostId, [client.smartCache])
		if client.installOnShutdown is not None:
			backend.configState_create("opsiclientd.event_on_shutdown.active", client.hostId, [client.installOnShutdown])
		if client.monitoring is not None:
			backend.configState_create("opsi.check.enabled", client.hostId, [client.monitoring])
		headers = {"Location": f"{request.url}/{client.hostId}"}

		if depot:
			backend.configState_create(configId="clientconfig.depot.id", objectId=client.hostId, values=[depot])

		return RESTResponse(
			data=client.model_dump(mode="json"),
			http_status=status.HTTP_201_CREATED,
			headers=headers,
		)

	except IntegrityError as err:
		logger.error("Could not create client object.")
		logger.error(err)
		return RESTErrorResponse(
			message=f"Could not create client object. Client '{client.hostId}' already exists",
			http_status=status.HTTP_409_CONFLICT,
			details=err,
		)

	except Exception as err:  # pylint: disable=broad-except
		logger.error("Could not create client object.")
		logger.error(err)
		raise OpsiApiException(
			message="Could not create client object.",
			http_status=status.HTTP_500_INTERNAL_SERVER_ERROR,
			error=err,
		) from err


@api_router.put("/api/opsidata/clients/{client_id}")
@rest_api
@read_only_check
def update_client(request: Request, client_id: str, client: Client) -> RESTResponse:  # pylint: disable=too-many-locals
	"""
	Update OPSI-Client.
	"""

	try:
		if client_id != client.hostId:
			logger.notice("Renaming Client %s to %s.", client_id, client.hostId)
			backend.host_renameOpsiClient(client_id, client.hostId)
		backend.host_updateClients(client.to_backend_update_payload())
		if client.smartCache:
			client.wanMode = False
		elif client.wanMode:
			client.smartCache = False
		if client.wanMode is not None:
			backend.configState_create("opsiclientd.event_gui_startup.active", client.hostId, [not client.wanMode])
			backend.configState_create("opsiclientd.event_gui_startup{user_logged_in}.active", client.hostId, [not client.wanMode])
			backend.configState_create("opsiclientd.event_timer.active", client.hostId, [client.wanMode])
			backend.configState_create("opsiclientd.event_net_connection.active", client.hostId, [client.wanMode])
		if client.smartCache is not None:
			backend.configState_create("clientconfig.smart_cache", client.hostId, [client.smartCache])
		if client.installOnShutdown is not None:
			backend.configState_create("opsiclientd.event_on_shutdown.active", client.hostId, [client.installOnShutdown])
		if client.monitoring is not None:
			backend.configState_create("opsi.check.enabled", client.hostId, [client.monitoring])
		headers = {"Location": f"{request.url}/{client.hostId}"}

		return RESTResponse(data=client.__dict__, http_status=status.HTTP_201_CREATED, headers=headers)

	except IntegrityError as err:
		logger.error("Could not update client object.")
		logger.error(err)
		return RESTErrorResponse(
			message=f"Could not update client '{client.hostId}' object.",
			http_status=status.HTTP_409_CONFLICT,
			details=err,
		)

	except Exception as err:  # pylint: disable=broad-except
		logger.error("Could not update client object.")
		logger.error(err)
		raise OpsiApiException(
			message="Could not update client object.",
			http_status=status.HTTP_500_INTERNAL_SERVER_ERROR,
			error=err,
		) from err


@api_router.get("/api/opsidata/clients/{clientid}", response_model=Client)
@rest_api
def get_client(clientid: str) -> RESTResponse:  # pylint: disable=too-many-branches, invalid-name
	"""Get an OPSI client by ID."""
	with mysql.session() as session:
		try:
			query = (
				select(
					text(
						"""
						h.hostId AS hostId,
						h.type AS type,
						h.description AS description,
						h.notes AS notes,
						h.hardwareAddress AS hardwareAddress,
						h.ipAddress AS ipAddress,
						h.inventoryNumber AS inventoryNumber,
						h.systemUUID AS systemUUID,
						h.created AS created,
						h.lastSeen AS lastSeen,
						h.opsiHostKey AS opsiHostKey,
						h.oneTimePassword AS oneTimePassword,
						IF(COALESCE(
							(SELECT cs.values FROM CONFIG_STATE AS cs WHERE cs.objectId = h.hostId AND cs.configId = 'clientconfig.uefinetbootlabel'),
							(SELECT cv.value FROM CONFIG_VALUE AS cv WHERE cv.configId = 'clientconfig.uefinetbootlabel' AND cv.isDefault)
						) LIKE '%efi%', TRUE, FALSE) AS uefi,
						IF(COALESCE(
							(SELECT cs.values FROM CONFIG_STATE cs WHERE cs.objectId = h.hostId AND cs.configId = 'clientconfig.smart_cache'),
							(SELECT cv.value FROM CONFIG_VALUE cv WHERE cv.configId = 'clientconfig.smart_cache' AND cv.isDefault)
						) LIKE '%true%', TRUE, FALSE) AS smartCache,
						IF(COALESCE(
							(SELECT cs.values FROM CONFIG_STATE cs WHERE cs.objectId = h.hostId AND cs.configId = 'opsiclientd.event_on_shutdown.active'),
							(SELECT cv.value FROM CONFIG_VALUE cv WHERE cv.configId = 'opsiclientd.event_on_shutdown.active' AND cv.isDefault)
						) LIKE '%true%', TRUE, FALSE) AS installOnShutdown,
						IF(COALESCE(
							(SELECT cs.values FROM CONFIG_STATE cs WHERE cs.objectId = h.hostId AND cs.configId = 'opsi.check.enabled'),
							(SELECT cv.value FROM CONFIG_VALUE cv WHERE cv.configId = 'opsi.check.enabled' AND cv.isDefault)
						) LIKE '%true%', TRUE, FALSE) AS monitoring
					"""
					)
				)
				.select_from(table("HOST").alias("h"))
				.where(text("h.hostId = :clientid AND h.type = 'OpsiClient'"))
			)
			result = session.execute(query, {"clientid": clientid}).fetchone()
			if not result:
				logger.error("Client with id '%s' not found.", clientid)
				return RESTErrorResponse(
					message=f"Client with id '{clientid}' not found.",
					http_status=status.HTTP_404_NOT_FOUND,
				)
			data = dict(result)
			for key, value in data.items():
				if isinstance(value, (date, datetime)):
					data[key] = value.strftime("%Y-%m-%d %H:%M:%S")
			data["uefi"] = bool(data["uefi"])
			return RESTResponse(data=data)
		except Exception as err:  # pylint: disable=broad-except
			if isinstance(err, OpsiApiException):
				raise
			logger.error("Could not get client object.")
			logger.error(err)
			raise OpsiApiException(
				message="Could not get client object.",
				http_status=status.HTTP_500_INTERNAL_SERVER_ERROR,
				error=err,
			) from err


@api_router.delete("/api/opsidata/clients/{clientid}")
@rest_api
@read_only_check
def delete_client(request: Request, clientid: str) -> RESTResponse:  # pylint: disable=unused-argument
	"""
	Delete Client with ID.
	"""
	try:
		servers = backend.host_getIdents(type="*server")
		if clientid in servers:
			raise OpsiApiException(
				message="Can not delete server object.",
				http_status=status.HTTP_403_FORBIDDEN,
			)
		backend.host_delete(clientid)

		return RESTResponse()

	except Exception as err:  # pylint: disable=broad-except
		if isinstance(err, OpsiApiException):
			raise err
		logger.error("Could not delete client object.")
		logger.error(err)
		raise OpsiApiException(
			message="Could not delete client object.",
			http_status=status.HTTP_500_INTERNAL_SERVER_ERROR,
			error=err,
		) from err


class ProcessActionRPC(BaseModel):  # pylint: disable=too-few-public-methods
	client_ids: list[str] = Field(..., min_length=1, max_length=MAX_IDS_PER_REQUEST)
	product_ids: list[str] | None = Field(default=None, max_length=MAX_IDS_PER_REQUEST)
	visibility: Literal["", "visible", "hidden"] | None = ""


@api_router.post("/api/command/process_action", response_model=dict[str, dict[str, Any]])
@rest_api
async def host_control_process_action(request: Request, data: ProcessActionRPC) -> RESTResponse:  # pylint: disable=unused-argument
	"""
	Run only pending product action requests and identify clients with nothing to execute.
	"""
	try:
		pocs = await run_in_threadpool(
			backend.productOnClient_getObjects,
			clientId=data.client_ids,
			productId=data.product_ids or [],
		)
		pending_by_client: dict[str, set[str]] = {client_id: set() for client_id in data.client_ids}
		for poc in pocs:
			if poc.clientId in pending_by_client and poc.actionRequest and poc.actionRequest != "none":
				pending_by_client[poc.clientId].add(poc.productId)

		active_clients = [client_id for client_id, product_ids in pending_by_client.items() if product_ids]
		pending_products = sorted({product_id for product_ids in pending_by_client.values() for product_id in product_ids})
		result = {}
		# An empty product list means "all products" to hostControl. Always pass the
		# pending IDs explicitly so its per-client filtering also applies in all-products mode.
		if active_clients:
			result = await backend.hostControl_processActionRequests(
				hostIds=active_clients,
				productIds=pending_products,
				visibility=data.visibility or "",
			)
		for client_id, product_ids in pending_by_client.items():
			if not product_ids:
				result[client_id] = {"result": None, "error": None, "skipped": True, "productIds": []}
			else:
				client_result = result.setdefault(client_id, {"result": None, "error": "No process action response received from client."})
				client_result["productIds"] = sorted(product_ids)
	except Exception as err:  # pylint: disable=broad-except
		logger.error("Failed to execute process actions: %s", err)
		raise OpsiApiException(
			message="Failed to execute process actions.",
			http_status=status.HTTP_400_BAD_REQUEST,
			error=err,
		) from err
	return RESTResponse(http_status=status.HTTP_200_OK, data=result)


@api_router.post("/api/opsidata/clients/timer-event-enabled", response_model=dict[str, bool])
@rest_api
def get_clients_timer_event_enabled(
	client_ids: list[str] = Body(..., min_length=1, max_length=MAX_IDS_PER_REQUEST),
) -> RESTResponse:
	"""Get effective timer-event activation, including inherited configuration values."""
	config_id = "opsiclientd.event_timer.active"
	config_values = backend.configState_getValues(config_ids=[config_id], object_ids=client_ids, with_defaults=True)
	enabled: dict[str, bool] = {}
	for client_id in client_ids:
		values = config_values.get(client_id, {}).get(config_id, [])
		enabled[client_id] = bool_value(values[0]) if values else False
	return RESTResponse(data=enabled)


class OpsiclientdRPC(BaseModel):  # pylint: disable=too-few-public-methods
	client_ids: list[str] = Field(..., max_length=MAX_IDS_PER_REQUEST)
	method: str
	params: list[Any] | None = None


@api_router.post("/api/command/opsiclientd_rpc", response_model=dict[str, dict[str, Any]])
@rest_api
async def opsiclientd_rpc(request: Request, data: OpsiclientdRPC) -> RESTResponse:  # pylint: disable=unused-argument
	"""
	Run RPC on opsiclientd
	"""
	try:
		result = await backend.hostControl_opsiclientdRpc(method=data.method, params=data.params or [], hostIds=data.client_ids)  # pylint: disable=no-member
	except Exception as err:  # pylint: disable=broad-except
		logger.error("Failed to execute opsiclientd rpc: %s", err)
		raise OpsiApiException(
			message="Failed to execute opsiclientd rpc.",
			http_status=status.HTTP_400_BAD_REQUEST,
			error=err,
		) from err
	return RESTResponse(http_status=status.HTTP_200_OK, data=result)


class ClientDeployData(BaseModel):  # pylint: disable=too-few-public-methods
	clients: list[str] = Field(..., max_length=MAX_IDS_PER_REQUEST)
	username: str
	password: str
	type: str = Field("windows", pattern="^(windows)$|^(linux)$|^(macos)$")


@api_router.post("/api/opsidata/clients/deploy")
@rest_api
async def deploy_client_agent(clientDeployData: ClientDeployData) -> RESTResponse:  # pylint: disable=invalid-name
	logger.debug(clientDeployData)

	deploy_script = "/var/lib/opsi/depot/opsi-client-agent/opsi-deploy-client-agent"
	if clientDeployData.type == "linux":
		deploy_script = "/var/lib/opsi/depot/opsi-linux-client-agent/opsi-deploy-client-agent"
	if clientDeployData.type == "macos":
		deploy_script = "/var/lib/opsi/depot/opsi-mac-client-agent/opsi-deploy-client-agent"

	logger.debug(clientDeployData.clients)

	if os.path.isfile(deploy_script):
		logger.notice("Running opsi-deploy-client-agent script...")
		result = await run_in_threadpool(  # type: ignore[call-arg]
			subprocess.run,
			[
				deploy_script,
				"--username",
				clientDeployData.username,
				"--password",
				clientDeployData.password,
				*clientDeployData.clients,
			],
			capture_output=True,
		)

		logger.notice(result.returncode)
		logger.notice(result)
		if result.returncode == 1:
			return RESTErrorResponse(
				http_status=status.HTTP_400_BAD_REQUEST,
				message=f"{result.returncode}{result.stderr} - {result.stdout}",
			)
		return RESTResponse(http_status=status.HTTP_200_OK, data=result.stdout)

	logger.warning("It looks like the client agent (%s) is not installed.", clientDeployData.type)
	logger.warning("Could not find opsi-deploy-client-agent script.")
	return RESTErrorResponse(
		http_status=status.HTTP_400_BAD_REQUEST,
		message=f"""
			It looks like the client agent ({clientDeployData.type}) is not installed.\n
			Could not find opsi-deploy-client-agent script.
		""",
	)


def set_depot(client: str, depot: str) -> None:
	"""
	Set depot of client.
	"""
	backend.configState_create("clientconfig.depot.id", client, f'["{depot}"]')


@api_router.post("/api/opsidata/clients/{clientid}/groups")
@rest_api
@read_only_check
def add_client_to_groups(
	request: Request,
	clientid: str,
	groups: list[str] = Body(default=None),  # pylint: disable=unused-argument
) -> RESTResponse:
	"""
	Add client to a list of groups.
	"""
	if not groups:
		logger.error("No groups given.")
		return RESTErrorResponse(http_status=status.HTTP_400_BAD_REQUEST, message="No groups given.")
	check_batch_size(groups, "groups")

	try:
		for group in groups:
			backend.objectToGroup_create("HostGroup", group, clientid)
		return RESTResponse(
			http_status=200,
			data=f"Client '{clientid}' is now a member of: {', '.join(groups)}.",
		)

	except Exception as err:  # pylint: disable=broad-except
		logger.error("Could not add client %s to groups: %s.", clientid, groups)
		logger.error(err)
		raise OpsiApiException(
			message=f"Could not add client '{clientid}' to groups {groups}.\nLast group was: {group}.",
			http_status=status.HTTP_500_INTERNAL_SERVER_ERROR,
			error=err,
		) from err


@api_router.delete("/api/opsidata/clients/{clientid}/groups")
@rest_api
@read_only_check
def rm_client_from_groups(
	request: Request,
	clientid: str,
	groups: list[str] = Body(default=None),  # pylint: disable=unused-argument
) -> RESTResponse:
	"""
	Remove client from a list of groups.
	"""

	if not groups:
		logger.error("No group given.")
		return RESTErrorResponse(http_status=status.HTTP_400_BAD_REQUEST, message="No group given.")
	check_batch_size(groups, "groups")

	try:
		for group in groups:
			backend.objectToGroup_delete(groupType="HostGroup", groupId=group, objectId=clientid)
		return RESTResponse(
			http_status=200,
			data=f"Client '{clientid}' was removed from: {', '.join(groups)}.",
		)
	except Exception as err:  # pylint: disable=broad-except
		logger.error("Could not remove client %s from groups: %s.", clientid, groups)
		logger.error(err)
		raise OpsiApiException(
			message=f"Could not remove client '{clientid}' from groups {groups}.\nLast group was: {group}.",
			http_status=status.HTTP_500_INTERNAL_SERVER_ERROR,
			error=err,
		) from err


@api_router.post("/api/opsidata/clients/{client}/unblock")
@rest_api
@read_only_check
def unblock_client(request: Request, client: str) -> RESTResponse:  # pylint: disable=unused-argument
	"""
	Unblock client with id <client>.
	"""

	try:
		_unblock_client(client)
		return RESTResponse(http_status=200, data=f"Client '{client}' was unblocked.")
	except Exception as err:  # pylint: disable=broad-except
		logger.error("Could unblock client %s", client)
		logger.error(err)
		raise OpsiApiException(
			message=f"Could not unblock client '{client}'.",
			http_status=status.HTTP_500_INTERNAL_SERVER_ERROR,
			error=err,
		) from err


@api_router.get("/api/opsidata/blocked-clients")
@rest_api
def blocked_clients(request: Request) -> RESTResponse:  # pylint: disable=unused-argument
	"""
	blocked clients
	"""

	with redis_client() as redis:
		redis_keys = redis.scan_iter(f"{config.redis_key('stats')}:client:blocked:*")

		blocked_client_list = []
		for key in redis_keys:
			blocked_client_list.append(ip_address_from_redis_key(key.decode("utf8").split(":")[-1]))
	return RESTResponse(data=blocked_client_list, total=len(blocked_client_list))


@api_router.post("/api/opsidata/clients/unblock")
@rest_api
@read_only_check
def unblock_all_clients(request: Request) -> RESTResponse:  # pylint: disable=unused-argument
	"""
	Unblock client with id <client>.
	"""

	try:
		with redis_client() as redis:
			client_set = set()
			deleted_keys = set()
			with redis.pipeline(transaction=False) as pipe:
				for base_key in (
					f"{config.redis_key('stats')}:client:failed_auth",
					f"{config.redis_key('stats')}:client:blocked",
				):
					for key in redis.scan_iter(f"{base_key}:*"):
						key_str = key.decode("utf8")
						deleted_keys.add(key_str)
						client = ip_address_from_redis_key(key_str.split(":")[-1])
						client_set.add(client)
						logger.debug("redis key to delete: %s", key_str)
						pipe.delete(key)  # type: ignore[attr-defined]
				pipe.execute()  # type: ignore[attr-defined]
			return RESTResponse({"clients": list(client_set), "redis-keys": list(deleted_keys)})
	except Exception as err:  # pylint: disable=broad-except
		logger.error("Could unblock clients.")
		logger.error(err)
		raise OpsiApiException(
			message="Could unblock clients.",
			http_status=status.HTTP_500_INTERNAL_SERVER_ERROR,
			error=err,
		) from err


class ProductAction(BaseModel):  # pylint: disable=too-few-public-methods
	action: str
	outdated: bool = False
	demoMode: bool = False
	installation_status: str | None
	action_result: str | None
	selectedClients: list | None
	selectedDepots: list | None


@api_router.post("/api/opsidata/clients/action")
@rest_api
@read_only_check
def set_product_action(  # pylint: disable=unused-argument, too-many-branches
	request: Request, product_action: ProductAction
) -> RESTResponse:
	"""
	Set supported product actions matching the selected conditions.
	"""

	try:  # pylint: disable=too-many-nested-blocks
		updates: dict = {}
		poc_list = set()
		hosts: list[str] = []

		if product_action.selectedClients:
			hosts.extend(product_action.selectedClients)

		if product_action.selectedDepots:
			hosts.extend(_clients_of_depots(product_action.selectedDepots))

		# Keep order stable while removing duplicates.
		hosts = list(dict.fromkeys(hosts))

		if not hosts:
			return RESTResponse(http_status=200, data={})

		if product_action.installation_status or product_action.action_result:
			poc_list = set(
				backend.productOnClient_getObjects(
					installationStatus=product_action.installation_status,
					actionResult=product_action.action_result,
					clientId=hosts,
				)
			)

		clients_to_depots = _depots_of_clients(hosts)
		depots = list(clients_to_depots.values())
		result: set[Any] = set()
		if product_action.outdated:
			depot_versions: dict = {}
			for pod in backend.productOnDepot_getObjects(depotId=depots):
				if not depot_versions.get(pod.depotId):
					depot_versions[pod.depotId] = {}
				depot_versions[pod.depotId][pod.productId] = f"{pod.productVersion}-{pod.packageVersion}"
			result = set(backend.productOnClient_getObjects(installationStatus="installed", clientId=hosts))
			for poc in result.difference(poc_list):
				depot = clients_to_depots.get(poc.clientId)
				if not depot:
					continue
				if poc.installationStatus != "installed" or not depot_versions.get(depot, {}).get(poc.productId):
					continue
				try:
					if version.parse(f"{poc.productVersion}-{poc.packageVersion}") < version.parse(depot_versions[depot][poc.productId]):
						logger.info(
							"Product %s is outeded on client %s (depot is %s)",
							poc.productId,
							poc.clientId,
							depot,
						)
						if poc not in poc_list:
							poc_list.add(poc)
				except InvalidVersion:
					continue
		else:
			result = set(backend.productOnClient_getObjects(clientId=hosts))
			if not product_action.installation_status and not product_action.action_result:
				poc_list = result
		candidates = {(poc.clientId, poc.productId, poc.productType): poc for poc in poc_list}

		if product_action.installation_status == "not_installed":
			for host in hosts:
				depot = clients_to_depots.get(host)
				if not depot:
					continue
				for prod in result.union(set(backend.productOnDepot_getObjects(depotId=depot))):
					key = (host, prod.productId, prod.productType)
					if key in candidates:
						continue
					candidates[key] = ProductOnClient(
						productId=prod.productId,
						productType=prod.productType,
						clientId=host,
						productVersion=prod.productVersion,
						packageVersion=prod.packageVersion,
					)

		depot_products = {
			(pod.depotId, pod.productId, pod.productType): pod
			for pod in (backend.productOnDepot_getObjects(depotId=depots) if depots else [])
		}
		actions_by_version: dict[tuple[str, str, str], list[str]] = {}
		supported_pocs = []
		for poc in candidates.values():
			# Check the version that will run on the client, not an older installed version.
			product = depot_products.get((clients_to_depots.get(poc.clientId), poc.productId, poc.productType), poc)
			if product_action.action not in ("", "none"):
				key = (product.productId, product.productVersion, product.packageVersion)
				if key not in actions_by_version:
					actions_by_version[key] = get_product_actions(*key)
				if product_action.action not in actions_by_version[key]:
					logger.info(
						"Skipping unsupported action %r for product %s on client %s", product_action.action, poc.productId, poc.clientId
					)
					continue
			poc.actionRequest = product_action.action
			supported_pocs.append(poc)
			updates.setdefault(poc.clientId, []).append(
				{
					"productId": poc.productId,
					"clientId": poc.clientId,
					"productType": poc.productType,
					"productVersion": poc.productVersion,
					"packageVersion": poc.packageVersion,
					"actionRequest": poc.actionRequest,
				}
			)

		if not product_action.demoMode and supported_pocs:
			backend.productOnClient_updateObjects(supported_pocs)

		return RESTResponse(http_status=200, data=updates)
	except Exception as err:  # pylint: disable=broad-except
		logger.error("Could not set product action.")
		logger.error(err)
		raise OpsiApiException(
			message="Could not set product action.",
			http_status=status.HTTP_500_INTERNAL_SERVER_ERROR,
			error=err,
		) from err


class Target(BaseModel):  # pylint: disable=too-few-public-methods
	hostId: str
	ipAddress: str | None = None
	hardwareAddress: str | None = None
	systemUUID: str | None = None


class CloneOptions(BaseModel):  # pylint: disable=too-few-public-methods
	configs: bool = False
	products: bool = False
	productPropeties: bool = False


@api_router.post("/api/opsidata/clients/{client_id}/clone")
@rest_api
@read_only_check
@check_client_creation_rights
def clone_client(request: Request, client_id: str, target: Target, options: CloneOptions) -> RESTResponse:  # pylint: disable=too-many-locals
	"""
	Clone OPSI-Client.
	"""

	try:
		clients = backend.host_getObjects(id=client_id, type="OpsiClient")
		if not clients:
			logger.error("Could not clone client object.")
			raise OpsiApiException(
				message=f"Could not clone client object. Client '{client_id}' does not exist.",
				http_status=status.HTTP_404_NOT_FOUND,
			)

		if backend.host_getIdents(id=target.hostId, type="OpsiClient"):
			raise OpsiApiException(
				message=f"Could not clone client object. Client '{target.hostId}' already exists.",
				http_status=status.HTTP_409_CONFLICT,
			)

		client = clients[0]
		client.id = target.hostId
		client.ipAddress = target.ipAddress
		client.hardwareAddress = target.hardwareAddress
		client.systemUUID = target.systemUUID
		client.opsiHostKey = None

		backend.host_createObjects(client)

		if options.products:
			poc_list = backend.productOnClient_getObjects(clientId=client_id)
			for poc in poc_list:
				poc.clientId = target.hostId

			backend.productOnClient_createObjects(poc_list)

		if options.configs:
			configs = backend.configState_getObjects(objectId=client_id)
			for conf in configs:
				conf.objectId = target.hostId
			backend.configState_createObjects(configs)

		if options.productPropeties:
			pps_list = backend.productPropertyState_getObjects(objectId=client_id)
			for pps in pps_list:
				pps.objectId = target.hostId
			backend.productPropertyState_createObjects(pps_list)

	except Exception as err:  # pylint: disable=broad-except
		logger.error("Could not clone client object.")
		logger.error(err)
		raise OpsiApiException(
			message="Could not clone client object.",
			http_status=status.HTTP_500_INTERNAL_SERVER_ERROR,
			error=err,
		) from err
