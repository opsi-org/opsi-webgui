# This file is part of the OPSI-WebGUI application.
# The OPSI-WebGUI backend is an addon for opsiconfd.
# https://opsi.org/en/
#
# Copyright (c) UIB GmbH info@uib.de 2026
# All rights reserved.
# License: AGPL-3.0

"""Unit tests for the OPSI-WebGUI backend utilities."""

from inspect import unwrap
from json import dumps, loads
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from webgui.python import utils


@pytest.fixture(autouse=True)
def create_check_data():
	"""Skip the integration database seed for these isolated unit tests."""
	yield


@pytest.fixture
def request_with_user() -> SimpleNamespace:
	return SimpleNamespace(scope={"session": SimpleNamespace(username="alice")})


@pytest.mark.parametrize(
	("value", "expected"),
	[
		(r'["cn=computers\, dc=example\, dc=privat"]', [r'["cn=computers\, dc=example\, dc=privat"]']),
		(r'["cn=computers\, ou=first;second\, dc=example"]', [r'["cn=computers\, ou=first;second\, dc=example"]']),
		(r'["cn=computers\, dc=example", "another value"]', [r'["cn=computers\, dc=example", "another value"]']),
		(r'["cn=computers\+ou=groups"]', [r'["cn=computers\+ou=groups"]']),
		(r'["cn=computers\u12, dc=example"]', [r'["cn=computers\u12, dc=example"]']),
		('["unterminated', ['["unterminated']),
	],
)
def test_unicode_values_preserve_invalid_json_as_a_literal(value: str, expected: list[str]) -> None:
	assert utils.unicode_value(value) == expected
	assert utils.unicode_config(value) == expected[0]
	assert utils.unicode_config(value, multi_value=True) == expected


def test_unicode_values_preserve_nested_literals() -> None:
	values = [r'["cn=computers\, dc=example\, dc=privat"]']
	assert utils.unicode_value(values) == values
	assert utils.unicode_value(dumps(values)) == values
	assert utils.unicode_config(dumps(values)) == values[0]
	assert utils.unicode_config(dumps(values), multi_value=True) == values


@pytest.mark.parametrize(
	("value", "expected"),
	[
		("", [""]),
		("[]", [""]),
		([], [""]),
		(["first", "second"], ["first", "second"]),
		("first;second", ["first", "second"]),
		(r"first\"value;second", ['first"value', "second"]),
		('["first", "second"]', ["first", "second"]),
		(dumps([r"cn=computers\, dc=example\, dc=privat"]), [r"cn=computers\, dc=example\, dc=privat"]),
		(dumps(['quote"value', "line\nbreak", r"C:\new\test", "caf\u00e9"]), ['quote"value', "line\nbreak", r"C:\new\test", "caf\u00e9"]),
	],
)
def test_unicode_value_existing_formats(value: str | list[str], expected: list[str]) -> None:
	assert utils.unicode_value(value) == expected


@pytest.mark.parametrize(
	("value", "expected"),
	[
		("", ""),
		("[]", ""),
		("first;second", "first;second"),
		('["first", "second"]', "first"),
		(dumps([r"cn=computers\, dc=example\, dc=privat"]), r"cn=computers\, dc=example\, dc=privat"),
	],
)
def test_unicode_config_existing_formats(value: str, expected: str) -> None:
	assert utils.unicode_config(value) == expected


def test_unicode_values_custom_delimiter() -> None:
	assert utils.unicode_value("first|second", delimiter="|") == ["first", "second"]
	assert utils.unicode_config("first|second", multi_value=True, delimiter="|") == ["first", "second"]


def test_product_property_serialization_round_trips_legacy_values() -> None:
	raw_value = r'["cn=computers\, dc=example\, dc=privat"]'
	displayed_value = utils.unicode_value(raw_value)[0]
	assert displayed_value == raw_value
	serialized = dumps([displayed_value])
	assert loads(serialized) == [raw_value]
	assert utils.unicode_value(serialized) == [raw_value]
	assert serialized != raw_value


def test_product_property_serialization_keeps_normal_strings_json_safe() -> None:
	value = r'cn=computers\, dc=example "group"'
	serialized = dumps([value])
	assert loads(serialized) == [value]
	assert utils.unicode_value(serialized) == [value]


def test_save_product_properties_uses_backend_with_unserialized_values(monkeypatch: pytest.MonkeyPatch) -> None:
	from webgui.python.api import products

	create_states = Mock()
	monkeypatch.setattr(products, "backend", SimpleNamespace(productPropertyState_createObjects=create_states))
	monkeypatch.setattr(products, "get_depots_of_clients", lambda objects: dict.fromkeys(objects, "depot"))
	monkeypatch.setattr(products, "depot_get_product_version", Mock(return_value="1.0-1"))
	monkeypatch.setattr(products, "get_product_properties", Mock(return_value=["single", "multi", "empty", "boolean"]))
	value = r'["cn=computers\, dc=example\, dc=privat"]'
	submitted = {"single": value, "multi": [value, "other"], "empty": [], "boolean": False}
	data = products.ProductProperty(clientIds=["client-a", "client-b"], properties=submitted)

	response = unwrap(products.save_poduct_property)(request=None, productId="product", data=data)

	expected = [
		{
			"objectId": client,
			"productId": "product",
			"propertyId": property_id,
			"values": prop_value if isinstance(prop_value, list) else [prop_value],
		}
		for client in data.clientIds
		for property_id, prop_value in submitted.items()
	]
	create_states.assert_called_once_with(expected)
	assert response.content == {
		client: {
			property_id: {"objectId": client, "productId": "product", "propertyId": property_id, "values": prop_value}
			for property_id, prop_value in submitted.items()
		}
		for client in data.clientIds
	}


@pytest.mark.parametrize("properties", [{"valid": "value", "unknown": "value"}, {"valid": [None]}])
def test_invalid_product_property_does_not_write(monkeypatch: pytest.MonkeyPatch, properties: dict) -> None:
	from webgui.python.api import products

	create_states = Mock()
	monkeypatch.setattr(products, "backend", SimpleNamespace(productPropertyState_createObjects=create_states))
	monkeypatch.setattr(products, "get_depots_of_clients", lambda objects: dict.fromkeys(objects, "depot"))
	monkeypatch.setattr(products, "depot_get_product_version", Mock(return_value="1.0-1"))
	monkeypatch.setattr(products, "get_product_properties", Mock(return_value=["valid"]))
	data = products.ProductProperty(clientIds=["client"], properties=properties)

	with pytest.raises(products.OpsiApiException):
		unwrap(products.save_poduct_property)(request=None, productId="product", data=data)
	create_states.assert_not_called()


def test_get_product_property_state_returns_stored_values(monkeypatch: pytest.MonkeyPatch) -> None:
	from webgui.python.api import products

	class FakeResult:
		def fetchone(self):
			return ("stored-value",)

	class FakeSession:
		def execute(self, *_args, **_kwargs):
			return FakeResult()

		def __enter__(self):
			return self

		def __exit__(self, *_args):
			return None

	class FakeMySQL:
		def session(self):
			return FakeSession()

	monkeypatch.setattr(products, "mysql", FakeMySQL())
	assert products.get_product_product_property_state("client", "product", "property") == "stored-value"


@pytest.mark.asyncio
async def test_filter_depot_access_none_selected_depots_uses_allowed(monkeypatch, request_with_user):
	monkeypatch.setattr(utils, "user_register", lambda: True)
	monkeypatch.setattr(utils, "depot_access_configured", lambda _user: True)
	monkeypatch.setattr(utils, "get_allowed_depots", lambda _user: ["depot-a", "depot-b"])

	@utils.filter_depot_access
	async def handler(*_args, **kwargs):
		return kwargs.get("selectedDepots")

	selected = await handler(request=request_with_user, selectedDepots=None)
	assert selected == ["depot-a", "depot-b"]


@pytest.mark.asyncio
async def test_filter_depot_access_filters_disallowed_depots(monkeypatch, request_with_user):
	monkeypatch.setattr(utils, "user_register", lambda: True)
	monkeypatch.setattr(utils, "depot_access_configured", lambda _user: True)
	monkeypatch.setattr(utils, "get_allowed_depots", lambda _user: ["depot-a", "depot-b"])

	@utils.filter_depot_access
	async def handler(*_args, **kwargs):
		return kwargs.get("selectedDepots")

	selected = await handler(
		request=request_with_user,
		selectedDepots=["depot-a", "forbidden-depot", "depot-b"],
	)
	assert selected == ["depot-a", "depot-b"]


@pytest.mark.asyncio
async def test_filter_depot_access_keeps_empty_selection(monkeypatch, request_with_user):
	monkeypatch.setattr(utils, "user_register", lambda: True)
	monkeypatch.setattr(utils, "depot_access_configured", lambda _user: True)
	monkeypatch.setattr(utils, "get_allowed_depots", lambda _user: ["depot-a"])

	@utils.filter_depot_access
	async def handler(*_args, **kwargs):
		return kwargs.get("selectedDepots")

	selected = await handler(request=request_with_user, selectedDepots=[])
	assert selected == []


@pytest.mark.asyncio
async def test_filter_depot_access_skips_functions_without_selected_depots(monkeypatch, request_with_user):
	"""Regression: endpoints without a selectedDepots parameter (e.g.
	reachable_clients) must not receive an injected selectedDepots kwarg,
	which previously raised
	"reachable_clients() got an unexpected keyword argument 'selectedDepots'".
	"""
	monkeypatch.setattr(utils, "user_register", lambda: True)
	monkeypatch.setattr(utils, "depot_access_configured", lambda _user: True)
	monkeypatch.setattr(utils, "get_allowed_depots", lambda _user: ["depot-a"])

	@utils.filter_depot_access
	async def reachable_clients(request, selectedClients=None):  # pylint: disable=invalid-name, unused-argument
		return selectedClients

	result = await reachable_clients(request=request_with_user, selectedClients=["client-1.opsi.org"])
	assert result == ["client-1.opsi.org"]


@pytest.mark.asyncio
async def test_filter_depot_access_injects_for_named_selected_depots_param(monkeypatch, request_with_user):
	"""Endpoints with an explicit selectedDepots parameter (no **kwargs)
	must still get the allowed depots injected when none are selected."""
	monkeypatch.setattr(utils, "user_register", lambda: True)
	monkeypatch.setattr(utils, "depot_access_configured", lambda _user: True)
	monkeypatch.setattr(utils, "get_allowed_depots", lambda _user: ["depot-a", "depot-b"])

	@utils.filter_depot_access
	async def handler(request, selectedDepots=None):  # pylint: disable=invalid-name, unused-argument
		return selectedDepots

	selected = await handler(request=request_with_user, selectedDepots=None)
	assert selected == ["depot-a", "depot-b"]


@pytest.mark.asyncio
async def test_filter_depot_access_supports_sync_functions(monkeypatch, request_with_user):
	"""Sync endpoints (e.g. depots.py handlers) are also decorated."""
	monkeypatch.setattr(utils, "user_register", lambda: True)
	monkeypatch.setattr(utils, "depot_access_configured", lambda _user: True)
	monkeypatch.setattr(utils, "get_allowed_depots", lambda _user: ["depot-a"])

	@utils.filter_depot_access
	def handler(request, selectedDepots=None):  # pylint: disable=invalid-name, unused-argument
		return selectedDepots

	selected = await handler(request=request_with_user, selectedDepots=["depot-a", "forbidden"])
	assert selected == ["depot-a"]


@pytest.mark.asyncio
async def test_filter_depot_access_without_request_kwarg_uses_context_username(
	monkeypatch,
):
	"""Regression: endpoints can be decorated with @filter_depot_access
	without a Request parameter (e.g. hosts/groups endpoints). The decorator
	must resolve username via get_username context and still inject allowed
	depots instead of crashing with NoneType on kwargs['request']."""
	monkeypatch.setattr(utils, "user_register", lambda: True)
	monkeypatch.setattr(utils, "get_username", lambda: "alice")
	monkeypatch.setattr(utils, "depot_access_configured", lambda _user: True)
	monkeypatch.setattr(utils, "get_allowed_depots", lambda _user: ["depot-a", "depot-b"])

	@utils.filter_depot_access
	async def handler(selectedDepots=None):  # pylint: disable=invalid-name
		return selectedDepots

	selected = await handler(selectedDepots=None)
	assert selected == ["depot-a", "depot-b"]


@pytest.mark.asyncio
async def test_filter_depot_access_no_user_register_passes_through(monkeypatch, request_with_user):
	monkeypatch.setattr(utils, "user_register", lambda: False)

	@utils.filter_depot_access
	async def handler(request, selectedClients=None):  # pylint: disable=unused-argument
		return selectedClients

	result = await handler(request=request_with_user, selectedClients=["c1"])
	assert result == ["c1"]


@pytest.mark.asyncio
async def test_filter_depot_access_no_depot_restriction_keeps_selection(monkeypatch, request_with_user):
	monkeypatch.setattr(utils, "user_register", lambda: True)
	monkeypatch.setattr(utils, "depot_access_configured", lambda _user: False)

	@utils.filter_depot_access
	async def handler(request, selectedDepots=None):  # pylint: disable=invalid-name, unused-argument
		return selectedDepots

	selected = await handler(request=request_with_user, selectedDepots=["depot-x"])
	assert selected == ["depot-x"]


def test_filter_depot_access_endpoint_signatures_are_consistent() -> None:
	"""Guard: scan all @filter_depot_access endpoints. Endpoints without a
	selectedDepots parameter are only safe because the decorator skips kwarg
	injection for them. This test documents which endpoints (if any) rely on
	that skip so signature changes are reviewed."""
	import re
	from pathlib import Path

	api_dir = Path(__file__).parent.parent / "webgui" / "python" / "api"
	pattern = re.compile(
		r"@filter_depot_access\s*\n(?:async\s+)?def\s+(\w+)\s*\((.*?)\)\s*->",
		re.DOTALL,
	)
	endpoints_without_selected_depots = set()
	endpoints_with_selected_depots = set()
	for source_file in api_dir.glob("*.py"):
		source = source_file.read_text(encoding="utf-8")
		for match in pattern.finditer(source):
			func_name, params = match.group(1), match.group(2)
			if "selectedDepots" in params or "**" in params:
				endpoints_with_selected_depots.add(func_name)
			else:
				endpoints_without_selected_depots.add(func_name)

	assert endpoints_with_selected_depots, (
		"No @filter_depot_access endpoints with selectedDepots found — regex or API layout changed, update this test"
	)
	# No endpoints currently rely on the decorator skipping kwarg injection
	# (reachable_clients, the last one, was removed). Update this set if a new one is added.
	assert endpoints_without_selected_depots == set()


def test_get_objects_of_group_works_with_user_register_active(monkeypatch):
	"""Regression: with user roles active (user.{}.register = true) this
	helper raised "NameError: name 'configured' is not defined" because the
	userrole setup lines were unreachable dead code behind a raise."""
	monkeypatch.setattr(utils, "user_register", lambda: True)
	monkeypatch.setattr(
		utils,
		"get_groups",
		lambda gtype, parent_ids=None: (
			[{"group_id": "sub-group", "parent_id": "group-a", "type": gtype}] if parent_ids == ["group-a"] else []
		),
	)
	members = {
		("group-a",): [{"objectId": "client-1.opsi.org"}],
		("sub-group",): [{"objectId": "client-2.opsi.org"}],
	}

	def fake_object_to_groups(gtype, group_ids=None):
		ids = [group_ids] if isinstance(group_ids, str) else list(group_ids or [])
		return members.get(tuple(ids), [])

	monkeypatch.setattr(utils, "_get_object_to_groups", fake_object_to_groups)

	result = utils.get_objects_of_group(["group-a"], "HostGroup")
	assert result == ["client-1.opsi.org", "client-2.opsi.org"]


def test_get_objects_of_group_invalid_group_type_raises():
	with pytest.raises(ValueError):
		utils.get_objects_of_group(["group-a"], "InvalidType")


def test_get_objects_of_group_does_not_mutate_input(monkeypatch):
	"""The passed group list must not grow while nested groups are resolved."""
	monkeypatch.setattr(utils, "user_register", lambda: False)
	monkeypatch.setattr(
		utils,
		"get_groups",
		lambda gtype, parent_ids=None: (
			[{"group_id": "sub-group", "parent_id": "group-a", "type": gtype}] if parent_ids == ["group-a"] else []
		),
	)
	monkeypatch.setattr(utils, "_get_object_to_groups", lambda gtype, group_ids=None: [])

	groups = ["group-a"]
	utils.get_objects_of_group(groups, "HostGroup")
	assert groups == ["group-a"]


def test_read_groups_empty_allowed_does_not_allow_all():
	"""Regression: an empty allowed-list means "restricted with no access",
	not "unrestricted". Only special clientdirectory is still allowed."""
	from webgui.python.api.utils_groups import read_groups

	raw_groups = [
		{"group_id": "group-a", "parent_id": None, "object_id": None},
		{"group_id": "clientdirectory", "parent_id": None, "object_id": None},
	]
	root_group = {"id": "groups", "type": "HostGroup", "text": "groups", "parent": None}

	restricted = read_groups(
		raw_groups,
		root_group,
		selected_object_ids=[],
		allowed=[],
		withClients=False,
		gtype="HostGroup",
	)
	assert "group-a" not in restricted
	assert "clientdirectory" in restricted

	unrestricted = read_groups(
		raw_groups,
		root_group,
		selected_object_ids=[],
		allowed=None,
		withClients=False,
		gtype="HostGroup",
	)
	assert "group-a" in unrestricted


def test_group_get_all_clients_restricted_without_allowed_returns_empty(monkeypatch):
	"""Restricted users with no allowed host groups must get an empty
	client list, not a full unfiltered list."""
	from webgui.python.api import hosts as hosts_api

	monkeypatch.setattr(hosts_api, "user_register", lambda: True)
	monkeypatch.setattr(hosts_api, "host_group_access_configured", lambda _u: True)
	monkeypatch.setattr(hosts_api, "get_username", lambda: "alice")
	monkeypatch.setattr(hosts_api, "get_allowed_sql", lambda _u: [])

	class _NoDbMySQL:
		def session(self):
			raise AssertionError("DB access must not happen when allowed client set is empty")

	monkeypatch.setattr(hosts_api, "mysql", _NoDbMySQL())

	assert hosts_api.group_get_all_clients("clientdirectory", ["depot-a"]) == []


def test_get_allowed_sql_returns_empty_for_no_configured_groups(monkeypatch):
	"""No configured groups must yield [] without touching the database
	(an empty IN () clause would be a SQL syntax error)."""
	monkeypatch.setattr(utils, "get_allowed_host_groups", lambda _user: [])
	assert utils.get_allowed_sql("alice", "HostGroup") == []

	monkeypatch.setattr(utils, "get_allowed_product_groups", lambda _user: [])
	assert utils.get_allowed_sql("alice", "ProductGroup") == []


class TestGetBoolConfigValueDefaults:
	"""_get_bool_config_value must honour the caller-supplied default when no
	CONFIG_VALUE row exists for the given configId."""

	def _make_db(self, rows, monkeypatch):
		"""Patch mysql.session so that fetchall returns *rows*."""

		class FakeResult:
			def __init__(self, data):
				self._data = data

			def fetchall(self):
				return self._data

		class FakeSession:
			def execute(self, *a, **kw):
				return FakeResult(rows)

			def __enter__(self):
				return self

			def __exit__(self, *a):
				pass

		class FakeMySQL:
			def session(self):
				return FakeSession()

		monkeypatch.setattr(utils, "mysql", FakeMySQL())

	def test_no_rows_returns_false_default(self, monkeypatch):
		self._make_db([], monkeypatch)
		assert utils._get_bool_config_value("some.config.id") is False

	def test_no_rows_returns_true_when_default_true(self, monkeypatch):
		"""Regression: client_creation_allowed and is_opsiserver_write_permitted
		must default to True (permissive) when no config row exists, matching
		the opsiconfd Rights defaults and opsi-configed checkPermissions logic."""
		self._make_db([], monkeypatch)
		assert utils._get_bool_config_value("some.config.id", default=True) is True

	def test_row_is_default_true_returns_true(self, monkeypatch):
		self._make_db([{"configId": "x", "value": "1", "isDefault": 1}], monkeypatch)
		assert utils._get_bool_config_value("x") is True

	def test_row_is_default_false_returns_false_ignoring_param(self, monkeypatch):
		"""Even with default=True, an explicit False config must be honoured."""
		self._make_db([{"configId": "x", "value": "0", "isDefault": 1}], monkeypatch)
		assert utils._get_bool_config_value("x", default=True) is False

	def test_client_creation_allowed_defaults_to_true_when_no_config(self, monkeypatch):
		self._make_db([], monkeypatch)
		assert utils.client_creation_allowed("alice") is True

	def test_is_opsiserver_write_permitted_defaults_to_true_when_no_config(self, monkeypatch):
		self._make_db([], monkeypatch)
		assert utils.is_opsiserver_write_permitted("alice") is True

	def test_depot_access_configured_defaults_to_false_when_no_config(self, monkeypatch):
		"""depot_access_configured must remain False by default (no restriction)."""
		self._make_db([], monkeypatch)
		assert utils.depot_access_configured("alice") is False

	@pytest.mark.parametrize(
		("values", "forbidden"),
		[
			([], False),
			(["Clients", "Depots"], False),
			(["ConfigServer"], True),
			(["Clients", "ConfigServer"], True),
			(["true"], False),
		],
	)
	def test_configserver_terminal_prohibition_is_a_list(self, monkeypatch: pytest.MonkeyPatch, values: list[str], forbidden: bool) -> None:
		self._make_db([{"value": value} for value in values], monkeypatch)
		assert utils.is_configserver_terminal_forbidden("alice") is forbidden


@pytest.mark.parametrize("registered", [False, True])
def test_user_configuration_terminal_role(monkeypatch: pytest.MonkeyPatch, registered: bool) -> None:
	from webgui.python import api

	monkeypatch.setattr(api, "get_username", lambda: "alice")
	monkeypatch.setattr(api, "user_register", lambda: registered)
	monkeypatch.setattr(api.backend, "service_healthCheck", lambda **_kwargs: [])
	monkeypatch.setattr(api, "read_only_user", lambda _user: False)
	for name in (
		"is_opsiserver_write_permitted",
		"depot_access_configured",
		"host_group_access_configured",
		"product_group_access_configured",
		"client_creation_allowed",
	):
		monkeypatch.setattr(api, name, lambda _user: True)

	def terminal_forbidden(user: str) -> bool:
		assert registered
		assert user == "alice"
		return True

	monkeypatch.setattr(api, "is_configserver_terminal_forbidden", terminal_forbidden)
	configuration = loads(api.user_configuration().body)["configuration"]
	assert configuration["terminal_forbidden"] is registered
	assert configuration["server_write_access"] is True
