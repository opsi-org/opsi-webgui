# This file is part of the OPSI-WebGUI application.
# The OPSI-WebGUI backend is an addon for opsiconfd.
# https://opsi.org/en/
#
# Copyright (c) UIB GmbH info@uib.de 2026
# All rights reserved.
# License: AGPL-3.0

"""Property API round trips using private test products, never the global database seed."""

import json
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Any, Literal
from uuid import uuid4

import pytest
import requests
from sqlalchemy import text
from webgui.python import utils
from webgui.python.api import products

from .utils import ADMIN_PASS, ADMIN_USER

PROPERTY_ID = "test-property"
Target = Literal["client", "depot"]
PropertyValue = str | bool | list[str] | list[bool]

VALUE_CASES = [
	pytest.param(["first"], ["First"], id="plain-case-change"),
	pytest.param(["first", "second"], ["First", "second"], id="two-values"),
	pytest.param(["first;second", "third,fourth"], ["first;Second", "third,fourth"], id="delimiters"),
	pytest.param(
		[r'["cn=computers\, dc=example\, dc=privat"]'],
		[r'["cn=computers\, dc=example\, dc=private"]'],
		id="ldap-list-literal",
	),
	pytest.param(
		[r'["cn=computers\, ou=first;second\, dc=example"]', "another value"],
		[r'["cn=computers\, ou=first;Second\, dc=example"]', "another value"],
		id="ldap-semicolon-and-second-value",
	),
	pytest.param(['["first", "second"]'], ['["first", "Second"]'], id="valid-json-list-literal"),
	pytest.param(["[]"], ["[ ]"], id="empty-json-list-literal"),
	pytest.param(['{"key":"value"}'], ['{"key":"Value"}'], id="json-object-literal"),
	pytest.param([r"C:\new\test", r"\\server\share"], [r"C:\new\test2", r"\\server\share"], id="windows-paths"),
	pytest.param(['quote"value', "line\nbreak", "\ttab"], ['quote"Value', "line\nbreak", "\ttab"], id="quotes-and-controls"),
	pytest.param(["  value  ", "value "], [" value  ", "value "], id="significant-whitespace"),
	pytest.param(["Gr\u00fc\u00dfe", "caf\u00e9"], ["gr\u00fc\u00dfe", "caf\u00e9"], id="unicode"),
	pytest.param(["true", "false", "0", "1"], ["True", "false", "0", "1"], id="boolean-and-number-like-strings"),
	pytest.param(["null", "None", ""], ["Null", "None", ""], id="null-like-strings"),
	pytest.param(["first", "first", "second"], ["First", "first", "second"], id="duplicate-values"),
	pytest.param([""], ["value"], id="empty-string"),
]


@pytest.fixture(autouse=True)
def create_check_data() -> Iterator[None]:
	"""Do not run the shared fixture that deletes unrelated development data."""
	yield


@dataclass
class PropertyAPI:
	url: str
	product_id: str
	depot_id: str
	client_ids: list[str]
	http: requests.Session

	def define(
		self,
		possible_values: list[str],
		default_values: list[str],
		*,
		multi_value: bool,
		property_type: str = "UnicodeProductProperty",
		property_id: str = PROPERTY_ID,
	) -> None:
		params = {"product": self.product_id, "property": property_id, "type": property_type, "multi": multi_value}
		with products.mysql.session() as session:
			session.execute(
				text(
					"INSERT INTO PRODUCT_PROPERTY "
					"(productId, productVersion, packageVersion, propertyId, type, multiValue, editable) "
					"VALUES (:product, '1.0', '1', :property, :type, :multi, 1)"
				),
				params,
			)
			for value in possible_values:
				session.execute(
					text(
						"INSERT INTO PRODUCT_PROPERTY_VALUE "
						"(productId, productVersion, packageVersion, propertyId, value, isDefault) "
						"VALUES (:product, '1.0', '1', :property, :value, :default)"
					),
					{**params, "value": value, "default": value in default_values},
				)

	def read(self, target: Target = "depot") -> dict[str, Any]:
		selection = {"selectedClients": self.client_ids} if target == "client" else {"selectedDepots": [self.depot_id]}
		response = self.http.get(self.url, params=selection, timeout=10)
		assert response.status_code == 200, response.text
		return response.json()["properties"]

	def save(self, values: dict[str, PropertyValue], target: Target = "depot") -> requests.Response:
		selection = {"clientIds": self.client_ids} if target == "client" else {"depotIds": [self.depot_id]}
		return self.http.post(self.url, json={**selection, "properties": values}, timeout=10)

	def stored(self) -> dict[tuple[str, str], str | None]:
		with products.mysql.session() as session:
			rows = session.execute(
				text("SELECT objectId, propertyId, `values` FROM PRODUCT_PROPERTY_STATE WHERE productId = :product"),
				{"product": self.product_id},
			).fetchall()
		return {(row[0], row[1]): row[2] for row in rows}

	def decoded(self) -> dict[tuple[str, str], Any]:
		return {key: json.loads(raw) if raw is not None else None for key, raw in self.stored().items()}

	def seed_state(self, value: str | None, target: Target, property_id: str = PROPERTY_ID) -> None:
		object_ids = self.client_ids if target == "client" else [self.depot_id]
		with products.mysql.session() as session:
			for object_id in object_ids:
				session.execute(
					text(
						"INSERT INTO PRODUCT_PROPERTY_STATE (productId, propertyId, objectId, `values`) "
						"VALUES (:product, :property, :object, :value)"
					),
					{"product": self.product_id, "property": property_id, "object": object_id, "value": value},
				)


@pytest.fixture
def property_api(config: Any) -> Iterator[PropertyAPI]:
	suffix = uuid4().hex[:12]
	product_id = f"pytest-property-{suffix}"
	client_ids = [f"pytest-property-{suffix}-{index}.test.local" for index in range(2)]
	depot_id = utils.get_configserver_id()
	params = {"product": product_id, "depot": depot_id}
	with requests.Session() as http:
		http.auth = (ADMIN_USER, ADMIN_PASS)
		http.verify = False
		try:
			with products.mysql.session() as session:
				session.execute(
					text(
						"INSERT INTO PRODUCT (productId, productVersion, packageVersion, type) "
						"VALUES (:product, '1.0', '1', 'LocalbootProduct')"
					),
					params,
				)
				session.execute(
					text(
						"INSERT INTO PRODUCT_ON_DEPOT (productId, productVersion, packageVersion, depotId, productType) "
						"VALUES (:product, '1.0', '1', :depot, 'LocalbootProduct')"
					),
					params,
				)
				for client_id in client_ids:
					session.execute(
						text("INSERT INTO HOST (hostId, type, created, lastSeen) VALUES (:client, 'OpsiClient', NOW(), NOW())"),
						{"client": client_id},
					)
			yield PropertyAPI(
				url=f"{config.internal_url}/addons/webgui/api/opsidata/products/{product_id}/properties",
				product_id=product_id,
				depot_id=depot_id,
				client_ids=client_ids,
				http=http,
			)
		finally:
			with products.mysql.session() as session:
				for table_name in (
					"PRODUCT_PROPERTY_STATE",
					"PRODUCT_PROPERTY_VALUE",
					"PRODUCT_PROPERTY",
					"PRODUCT_ON_DEPOT",
					"PRODUCT",
				):
					session.execute(text(f"DELETE FROM {table_name} WHERE productId = :product"), params)
				for client_id in client_ids:
					session.execute(text("DELETE FROM HOST WHERE hostId = :client"), {"client": client_id})


@pytest.mark.parametrize("multi_value", [False, True], ids=["single", "multi"])
@pytest.mark.parametrize(("values", "_changed_values"), VALUE_CASES)
def test_property_definition_preserves_possible_values_and_defaults(
	property_api: PropertyAPI, multi_value: bool, values: list[str], _changed_values: list[str]
) -> None:
	possible_values = list(dict.fromkeys(values))
	defaults = possible_values if multi_value else possible_values[:1]
	property_api.define(possible_values, defaults, multi_value=multi_value)

	prop = property_api.read("client")[PROPERTY_ID]

	assert prop["propertyId"] == PROPERTY_ID
	assert prop["type"] == "UnicodeProductProperty"
	assert prop["multiValue"] is multi_value
	assert prop["editable"] is True
	assert prop["allValues"] == sorted(possible_values)
	assert sorted(prop["possibleValues"][property_api.depot_id]) == sorted(possible_values)
	assert sorted(prop["default"]) == sorted(defaults)
	assert sorted(prop["defaultDetails"][property_api.depot_id]) == sorted(defaults)
	assert sorted(prop["depots"][property_api.depot_id]) == sorted(defaults)
	assert prop["clients"] == {client: prop["default"] for client in property_api.client_ids}
	assert prop["allClientValuesEqual"] is True
	assert prop["anyDepotDifferentFromDefault"] is False
	assert prop["anyClientDifferentFromDepot"] is False


@pytest.mark.parametrize("target", ["client", "depot"])
@pytest.mark.parametrize(
	("multi_value", "as_list"),
	[(False, False), (False, True), (True, True)],
	ids=["single-scalar", "single-list", "multi-list"],
)
@pytest.mark.parametrize(("values", "changed_values"), VALUE_CASES)
def test_save_same_and_changed_values_round_trip(
	property_api: PropertyAPI, target: Target, multi_value: bool, as_list: bool, values: list[str], changed_values: list[str]
) -> None:
	property_api.define(["initial", "other"], ["initial"], multi_value=multi_value)
	object_ids = property_api.client_ids if target == "client" else [property_api.depot_id]
	previous_storage = None

	for stage, current in (("insert", values), ("same", values), ("changed", changed_values), ("changed-same", changed_values)):
		expected = current if multi_value else current[:1]
		submitted = expected if as_list else expected[0]
		expected_stored = sorted(expected)
		response = property_api.save({PROPERTY_ID: submitted}, target)
		assert response.status_code == 200, f"{stage}: {response.text}"
		saved = response.json()
		assert set(saved) == set(object_ids)
		stored = property_api.stored()
		assert set(stored) == {(object_id, PROPERTY_ID) for object_id in object_ids}
		for object_id in object_ids:
			assert saved[object_id][PROPERTY_ID]["values"] == submitted, stage
			raw = stored[(object_id, PROPERTY_ID)]
			assert raw is not None, stage
			assert json.loads(raw) == expected_stored, stage
		if stage in ("same", "changed-same"):
			assert stored == previous_storage, stage
		else:
			assert stored != previous_storage, stage
		previous_storage = stored

		prop = property_api.read(target)[PROPERTY_ID]
		assert prop["multiValue"] is multi_value
		assert prop["clients" if target == "client" else "depots"] == {object_id: expected_stored for object_id in object_ids}, stage
		assert prop["anyClientDifferentFromDepot" if target == "client" else "anyDepotDifferentFromDefault"] is True


@pytest.mark.parametrize("target", ["client", "depot"])
@pytest.mark.parametrize("initial", [False, True])
def test_boolean_properties_keep_boolean_types(property_api: PropertyAPI, target: Target, initial: bool) -> None:
	property_api.define(["true", "false"], ["true"], multi_value=False, property_type="BoolProductProperty")
	object_ids = property_api.client_ids if target == "client" else [property_api.depot_id]

	for value in (initial, initial, not initial):
		response = property_api.save({PROPERTY_ID: value}, target)
		assert response.status_code == 200, response.text
		stored = property_api.decoded()
		assert stored == {(object_id, PROPERTY_ID): [value] for object_id in object_ids}
		assert all(values[0] is value for values in stored.values())
		prop = property_api.read(target)[PROPERTY_ID]
		objects = prop["clients" if target == "client" else "depots"]
		assert objects == {object_id: [value] for object_id in object_ids}
		assert all(values[0] is value for values in objects.values())


def test_boolean_property_definition_offers_true_and_false(property_api: PropertyAPI) -> None:
	property_api.define(["true", "false"], ["true"], multi_value=False, property_type="BoolProductProperty")
	prop = property_api.read()[PROPERTY_ID]
	assert prop["default"] == [True]
	assert prop["allValues"] == [False, True]
	assert sorted(prop["possibleValues"][property_api.depot_id]) == [False, True]


@pytest.mark.parametrize("target", ["client", "depot"])
def test_empty_multivalue_list_can_be_saved_and_reloaded(property_api: PropertyAPI, target: Target) -> None:
	property_api.define(["initial"], ["initial"], multi_value=True)
	object_ids = property_api.client_ids if target == "client" else [property_api.depot_id]
	for values in (["first", "second"], [], [], ["restored"]):
		response = property_api.save({PROPERTY_ID: values}, target)
		assert response.status_code == 200, response.text
		assert property_api.decoded() == {(object_id, PROPERTY_ID): values for object_id in object_ids}
		prop = property_api.read(target)[PROPERTY_ID]
		assert prop["clients" if target == "client" else "depots"] == {object_id: values for object_id in object_ids}


@pytest.mark.parametrize("target", ["client", "depot"])
def test_multivalue_add_remove_reorder_and_duplicates(property_api: PropertyAPI, target: Target) -> None:
	property_api.define(["initial"], ["initial"], multi_value=True)
	object_ids = property_api.client_ids if target == "client" else [property_api.depot_id]
	for values in (["first"], ["first", "second"], ["second", "first"], ["second"], ["second", "second"]):
		response = property_api.save({PROPERTY_ID: values}, target)
		assert response.status_code == 200, response.text
		expected = sorted(values)
		assert property_api.decoded() == {(object_id, PROPERTY_ID): expected for object_id in object_ids}
		prop = property_api.read(target)[PROPERTY_ID]
		assert prop["clients" if target == "client" else "depots"] == {object_id: expected for object_id in object_ids}


@pytest.mark.parametrize("target", ["client", "depot"])
def test_saving_empty_list_and_empty_string_preserves_distinction_in_backend(property_api: PropertyAPI, target: Target) -> None:
	property_api.define(["initial"], ["initial"], multi_value=True)
	object_ids = property_api.client_ids if target == "client" else [property_api.depot_id]
	for values in ([], [""], []):
		response = property_api.save({PROPERTY_ID: values}, target)
		assert response.status_code == 200, response.text
		response = property_api.http.post(
			property_api.url.split("/addons/webgui/", 1)[0] + "/rpc",
			json={
				"jsonrpc": "2.0",
				"id": 1,
				"method": "productPropertyState_getObjects",
				"params": [[], {"productId": property_api.product_id, "propertyId": PROPERTY_ID, "objectId": object_ids}],
			},
			timeout=10,
		)
		assert response.status_code == 200, response.text
		body = response.json()
		assert not body.get("error"), body
		assert {state["objectId"]: state["values"] for state in body["result"]} == dict.fromkeys(object_ids, values)


@pytest.mark.parametrize("target", ["client", "depot"])
def test_single_value_can_be_cleared_and_restored(property_api: PropertyAPI, target: Target) -> None:
	property_api.define(["initial"], ["initial"], multi_value=False)
	object_ids = property_api.client_ids if target == "client" else [property_api.depot_id]
	for value in ("value", "", "", "restored"):
		response = property_api.save({PROPERTY_ID: value}, target)
		assert response.status_code == 200, response.text
		assert property_api.decoded() == {(object_id, PROPERTY_ID): [value] for object_id in object_ids}
		prop = property_api.read(target)[PROPERTY_ID]
		assert prop["clients" if target == "client" else "depots"] == {object_id: [value] for object_id in object_ids}


@pytest.mark.parametrize("target", ["client", "depot"])
@pytest.mark.parametrize("multi_value", [False, True], ids=["single", "multi"])
def test_legacy_ldap_state_can_be_saved_unchanged_then_edited(property_api: PropertyAPI, target: Target, multi_value: bool) -> None:
	property_api.define(["initial"], ["initial"], multi_value=multi_value)
	legacy_value = r'["cn=computers\, dc=example\, dc=privat"]'
	object_ids = property_api.client_ids if target == "client" else [property_api.depot_id]
	property_api.seed_state(legacy_value, target)

	prop = property_api.read(target)[PROPERTY_ID]
	assert prop["clients" if target == "client" else "depots"] == {object_id: [legacy_value] for object_id in object_ids}
	for value in (legacy_value, legacy_value, legacy_value.replace("privat", "private")):
		submitted = [value] if multi_value else value
		response = property_api.save({PROPERTY_ID: submitted}, target)
		assert response.status_code == 200, response.text
		assert property_api.decoded() == {(object_id, PROPERTY_ID): [value] for object_id in object_ids}
		prop = property_api.read(target)[PROPERTY_ID]
		assert prop["clients" if target == "client" else "depots"] == {object_id: [value] for object_id in object_ids}


@pytest.mark.parametrize("target", ["client", "depot"])
@pytest.mark.parametrize("values", [[], [""]], ids=["empty-list", "empty-string-item"])
def test_empty_string_and_empty_list_are_not_interchangeable(property_api: PropertyAPI, target: Target, values: list[str]) -> None:
	property_api.define(["initial"], ["initial"], multi_value=True)
	object_ids = property_api.client_ids if target == "client" else [property_api.depot_id]
	for _ in range(2):
		response = property_api.save({PROPERTY_ID: values}, target)
		assert response.status_code == 200, response.text
		assert property_api.decoded() == {(object_id, PROPERTY_ID): values for object_id in object_ids}
		prop = property_api.read(target)[PROPERTY_ID]
		assert prop["clients" if target == "client" else "depots"] == {object_id: values for object_id in object_ids}


@pytest.mark.parametrize("target", ["client", "depot"])
def test_unsubmitted_null_and_empty_states_are_not_modified(property_api: PropertyAPI, target: Target) -> None:
	states = {
		"sql-null": None,
		"legacy-empty-string": "",
		"json-null": "null",
		"json-null-item": "[null]",
		"json-empty-string-item": '[""]',
		"json-empty-list": "[]",
	}
	for property_id, raw in states.items():
		property_api.define(["initial"], ["initial"], multi_value=True, property_id=property_id)
		property_api.seed_state(raw, target, property_id)
	property_api.define(["initial"], ["initial"], multi_value=True)
	object_ids = property_api.client_ids if target == "client" else [property_api.depot_id]
	original = property_api.stored()

	for value in ("changed", "changed", "Changed"):
		response = property_api.save({PROPERTY_ID: [value]}, target)
		assert response.status_code == 200, response.text
		assert set(response.json()) == set(object_ids)
		assert all(set(saved) == {PROPERTY_ID} for saved in response.json().values())
		assert property_api.stored() == {**original, **{(object_id, PROPERTY_ID): json.dumps([value]) for object_id in object_ids}}


@pytest.mark.parametrize("multi_value", [False, True], ids=["single", "multi"])
def test_properties_without_predefined_values_load(property_api: PropertyAPI, multi_value: bool) -> None:
	property_api.define([], [], multi_value=multi_value)
	prop = property_api.read()[PROPERTY_ID]
	assert prop["multiValue"] is multi_value
	assert prop["allValues"] == [""]
	assert prop["default"] == [""]
	assert property_api.stored() == {}


@pytest.mark.parametrize("multi_value", [False, True], ids=["single", "multi"])
def test_clients_inherit_depot_values_until_overridden(property_api: PropertyAPI, multi_value: bool) -> None:
	property_api.define(["initial"], ["initial"], multi_value=multi_value)
	depot_value = r'["cn=computers\, dc=example\, dc=privat"]'
	submitted = [depot_value] if multi_value else depot_value
	response = property_api.save({PROPERTY_ID: submitted})
	assert response.status_code == 200, response.text
	prop = property_api.read("client")[PROPERTY_ID]
	assert prop["clients"] == {client: [depot_value] for client in property_api.client_ids}
	assert prop["allClientValuesEqual"] is True
	assert prop["anyClientDifferentFromDepot"] is False
	assert set(property_api.stored()) == {(property_api.depot_id, PROPERTY_ID)}

	client_value = depot_value.replace("privat", "private")
	response = property_api.http.post(
		property_api.url,
		json={"clientIds": property_api.client_ids[:1], "properties": {PROPERTY_ID: [client_value] if multi_value else client_value}},
		timeout=10,
	)
	assert response.status_code == 200, response.text
	prop = property_api.read("client")[PROPERTY_ID]
	assert prop["clients"] == {property_api.client_ids[0]: [client_value], property_api.client_ids[1]: [depot_value]}
	assert prop["depots"] == {property_api.depot_id: [depot_value]}
	assert prop["allClientValuesEqual"] is False
	assert prop["anyClientDifferentFromDepot"] is True
	assert set(property_api.stored()) == {(property_api.depot_id, PROPERTY_ID), (property_api.client_ids[0], PROPERTY_ID)}


def test_saving_several_properties_leaves_unsubmitted_values_unchanged(property_api: PropertyAPI) -> None:
	for property_id in ("first", "second", "untouched"):
		property_api.define(["initial"], ["initial"], multi_value=True, property_id=property_id)
	response = property_api.save({"first": ["before"], "second": ["before"], "untouched": ["keep"]})
	assert response.status_code == 200, response.text
	original = property_api.stored()[(property_api.depot_id, "untouched")]

	response = property_api.save({"first": ["after"], "second": [r'["cn=computers\, dc=example\, dc=privat"]']})

	assert response.status_code == 200, response.text
	assert set(response.json()[property_api.depot_id]) == {"first", "second"}
	assert property_api.stored()[(property_api.depot_id, "untouched")] == original
	props = property_api.read()
	assert props["first"]["depots"][property_api.depot_id] == ["after"]
	assert props["second"]["depots"][property_api.depot_id] == [r'["cn=computers\, dc=example\, dc=privat"]']
	assert props["untouched"]["depots"][property_api.depot_id] == ["keep"]


def test_unknown_property_is_rejected_without_writing_state(property_api: PropertyAPI) -> None:
	property_api.define(["initial"], ["initial"], multi_value=False)
	response = property_api.save({"unknown-property": "value"})
	assert response.status_code == 400
	assert property_api.stored() == {}


@pytest.mark.parametrize(
	"selection",
	[{}, {"clientIds": ["client.test.local"], "depotIds": ["depot.test.local"]}],
	ids=["no-target", "clients-and-depots"],
)
def test_invalid_target_selection_is_rejected(property_api: PropertyAPI, selection: dict[str, list[str]]) -> None:
	response = property_api.http.post(property_api.url, json={**selection, "properties": {PROPERTY_ID: "value"}}, timeout=10)
	assert response.status_code == 400
	assert property_api.stored() == {}
