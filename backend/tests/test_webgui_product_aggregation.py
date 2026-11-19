# This file is part of the OPSI-WebGUI application.
# The OPSI-WebGUI backend is an addon for opsiconfd.
# https://opsi.org/en/
#
# Copyright (c) UIB GmbH info@uib.de 2026
# All rights reserved.
# License: AGPL-3.0

"""Product aggregation tests using connection-local temporary tables."""

from contextlib import nullcontext
from inspect import unwrap
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi import Request
from sqlalchemy import create_engine, text

from webgui.python.api import products as products_api


@pytest.fixture(autouse=True)
def create_check_data() -> None:
	"""Keep the integration seed from modifying persistent tables."""


@pytest.mark.parametrize(
	"client_values",
	[
		[],
		[('10%, "copying files"', "setup")],
		[("same", "setup"), ("same", "setup")],
		[('10%, "C:\\opsi"\n\r\t\b\f\x00', "setup"), ("Gr\u00fc\u00dfe", "uninstall")],
		[("", ""), ("20%", "setup")],
		[(None, None), ("20%", "setup")],
		[None, ("20%", "setup")],
		[("20%", "setup"), None],
		[("", "none"), None],
		[None, None],
	],
)
def test_product_details_without_json_aggregation(
	monkeypatch: pytest.MonkeyPatch,
	database_connection: Any,
	client_values: list[tuple[str | None, str | None] | None],
) -> None:
	engine = create_engine("mysql+mysqldb://", creator=lambda: database_connection)
	try:
		with engine.connect() as connection:
			connection.execute(text("SET SESSION sql_mode = '', group_concat_max_len = 1000000"))
			for table_name in ("PRODUCT", "PRODUCT_ON_DEPOT", "PRODUCT_ON_CLIENT", "CONFIG_STATE"):
				connection.execute(text(f"CREATE TEMPORARY TABLE webgui_aggregation_{table_name} LIKE {table_name}"))
				connection.execute(text(f"ALTER TABLE webgui_aggregation_{table_name} RENAME {table_name}"))
			connection.execute(
				text("INSERT INTO PRODUCT (productId, productVersion, packageVersion, type) VALUES ('test', '1', '1', 'LocalbootProduct')")
			)
			connection.execute(
				text(
					"INSERT INTO PRODUCT_ON_DEPOT (productId, productVersion, packageVersion, productType, depotId) "
					"VALUES ('test', '1', '1', 'LocalbootProduct', 'depot.test')"
				)
			)
			clients = [f"client-{index}.test" for index in range(len(client_values))]
			for client_id, values in zip(clients, client_values):
				if values is not None:
					connection.execute(
						text(
							"INSERT INTO PRODUCT_ON_CLIENT (productId, productType, clientId, actionProgress, lastAction) "
							"VALUES ('test', 'LocalbootProduct', :client, :progress, :last_action)"
						),
						{"client": client_id, "progress": values[0], "last_action": values[1]},
					)

			def execute(query: Any, params: dict[str, Any]) -> Any:
				# Reject newer JSON functions even when the test database supports them.
				assert "JSON_" not in str(query).upper()
				return connection.execute(query, params)

			monkeypatch.setattr(products_api.mysql, "session", lambda: nullcontext(SimpleNamespace(execute=execute)))
			monkeypatch.setattr(products_api, "get_username", lambda: "adminuser")
			monkeypatch.setattr(products_api, "user_register", lambda: False)
			response = unwrap(products_api.products)(
				request=Request({"type": "http"}),
				commons={"sortBy": [], "sortDesc": False, "pageNumber": 1, "perPage": 20},
				selectedClients=clients,
				selectedDepots=["depot.test"],
				selected=None,
				filteredGroups=None,
			)
			assert response.total == 1
			assert isinstance(response.content, list)
			assert len(response.content) == 1
			product = response.content[0]
			expected = [
				("", "none") if values is None else (values[0] or "", values[1] if values[1] is not None else "none")
				for values in client_values
			]
			for field, index, default in (("actionProgress", 0, ""), ("lastAction", 1, "none")):
				values = {value[index] for value in expected} or {default}
				if len(values) > 1:
					assert product[field] == "mixed"
					assert dict(zip(product["selectedClients"], product[f"{field}Details"])) == {
						client_id: value[index] for client_id, value in zip(clients, expected)
					}
				else:
					assert product[field] == values.pop()
					assert f"{field}Details" not in product
	finally:
		# The database_connection fixture owns and closes the DBAPI connection.
		engine.dispose(close=False)
