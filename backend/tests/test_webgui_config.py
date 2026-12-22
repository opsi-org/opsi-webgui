# This file is part of the OPSI-WebGUI application.
# The OPSI-WebGUI backend is an addon for opsiconfd.
# https://opsi.org/en/
#
# Copyright (c) UIB GmbH info@uib.de 2026
# All rights reserved.
# License: AGPL-3.0

"""Test OPSI-WebGUI configuration API."""

import uuid

import requests
from fastapi import status

from .utils import ADMIN_PASS, ADMIN_USER

API_ROOT = "/addons/webgui/api/opsidata"


def _rpc(config, method: str, params: list):
	res = requests.post(
		f"{config.external_url}/rpc",
		auth=(ADMIN_USER, ADMIN_PASS),
		json={"id": 1, "method": method, "params": params},
		verify=False,
	)
	res.raise_for_status()
	result = res.json()
	assert result.get("error") is None, result
	return result


def _create_config(config, config_data: dict) -> None:
	response = requests.post(
		f"{config.external_url}{API_ROOT}/config",
		auth=(ADMIN_USER, ADMIN_PASS),
		json=config_data,
		verify=False,
	)
	assert response.status_code == status.HTTP_201_CREATED, response.text


def _get_server_config(config, config_id: str) -> dict:
	response = requests.get(
		f"{config.external_url}{API_ROOT}/config/server",
		auth=(ADMIN_USER, ADMIN_PASS),
		verify=False,
	)
	assert response.status_code == status.HTTP_200_OK
	return next(item for group in response.json().values() for item in group if item["configId"] == config_id)


def test_server_config_includes_definitions_without_values(config, database_connection):
	suffix = uuid.uuid4().hex
	bool_config_id = f"pytest.empty.bool.{suffix}"
	unicode_config_id = f"pytest.empty.unicode.{suffix}"
	multi_unicode_config_id = f"pytest.empty.multicode.{suffix}"
	created_config_ids: list[str] = []

	try:
		for config_data in (
			{"configId": bool_config_id, "type": "BoolConfig", "defaultValues": ["false"]},
			{"configId": unicode_config_id, "type": "UnicodeConfig", "possibleValues": [], "defaultValues": []},
			{
				"configId": multi_unicode_config_id,
				"type": "UnicodeConfig",
				"multiValue": True,
				"possibleValues": [],
				"defaultValues": [],
			},
		):
			response = requests.post(
				f"{config.external_url}{API_ROOT}/config",
				auth=(ADMIN_USER, ADMIN_PASS),
				json=config_data,
				verify=False,
			)
			assert response.status_code == status.HTTP_201_CREATED
			created_config_ids.append(config_data["configId"])

		cursor = database_connection.cursor()
		try:
			cursor.execute("DELETE FROM CONFIG_VALUE WHERE configId = %s", (bool_config_id,))
		finally:
			cursor.close()

		response = requests.get(
			f"{config.external_url}{API_ROOT}/config/server",
			auth=(ADMIN_USER, ADMIN_PASS),
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK
		server_configs = {config_item["configId"]: config_item for group in response.json().values() for config_item in group}

		bool_config = server_configs[bool_config_id]
		assert bool_config["possibleValues"] == []
		assert bool_config["value"] is False

		unicode_config = server_configs[unicode_config_id]
		assert unicode_config["possibleValues"] == []
		assert unicode_config["value"] == ""

		multi_unicode_config = server_configs[multi_unicode_config_id]
		assert multi_unicode_config["possibleValues"] == []
		assert multi_unicode_config["value"] == []
	finally:
		if created_config_ids:
			_rpc(config, "config_delete", [created_config_ids])


def test_remove_possible_values_clears_defaults_and_preserves_host_state(config, database_connection):
	config_id = f"pytest.remove-values.{uuid.uuid4().hex}"
	object_id = f"pytest-client-{uuid.uuid4().hex}.domain.local"
	_create_config(
		config,
		{
			"configId": config_id,
			"type": "UnicodeConfig",
			"editable": True,
			"possibleValues": ["selected-default", "unselected"],
			"defaultValues": ["selected-default"],
		},
	)

	cursor = database_connection.cursor()
	try:
		cursor.execute(
			"INSERT INTO CONFIG_STATE (objectId, configId, `values`) VALUES (%s, %s, %s)",
			(object_id, config_id, '["selected-default"]'),
		)
	finally:
		cursor.close()

	try:
		response = requests.post(
			f"{config.external_url}{API_ROOT}/config/values/remove",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={"configId": config_id, "value": "selected-default"},
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK, response.text

		updated_config = _get_server_config(config, config_id)
		assert updated_config["possibleValues"] == ["unselected"]
		assert updated_config["value"] == ""

		cursor = database_connection.cursor()
		try:
			cursor.execute("SELECT `values` FROM CONFIG_STATE WHERE objectId = %s AND configId = %s", (object_id, config_id))
			assert cursor.fetchone() == ('["selected-default"]',)
		finally:
			cursor.close()

		response = requests.post(
			f"{config.external_url}{API_ROOT}/config/values/remove",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={"configId": config_id, "value": "unselected"},
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK, response.text
		assert _get_server_config(config, config_id)["possibleValues"] == []
	finally:
		_rpc(config, "config_delete", [[config_id]])


def test_remove_possible_value_requires_editable_configuration_and_existing_value(config):
	config_id = f"pytest.noneditable.{uuid.uuid4().hex}"
	editable_config_id = f"pytest.editable.{uuid.uuid4().hex}"
	_create_config(
		config,
		{
			"configId": config_id,
			"type": "UnicodeConfig",
			"editable": False,
			"possibleValues": ["existing"],
			"defaultValues": [],
		},
	)
	_create_config(
		config,
		{
			"configId": editable_config_id,
			"type": "UnicodeConfig",
			"editable": True,
			"possibleValues": ["existing"],
			"defaultValues": [],
		},
	)
	try:
		response = requests.post(
			f"{config.external_url}{API_ROOT}/config/values/remove",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={"configId": config_id, "value": "existing"},
			verify=False,
		)
		assert response.status_code == status.HTTP_403_FORBIDDEN
		assert _get_server_config(config, config_id)["possibleValues"] == ["existing"]

		response = requests.post(
			f"{config.external_url}{API_ROOT}/config/values/remove",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={"configId": editable_config_id, "value": "missing"},
			verify=False,
		)
		assert response.status_code == status.HTTP_404_NOT_FOUND
		assert _get_server_config(config, editable_config_id)["possibleValues"] == ["existing"]

		response = requests.post(
			f"{config.external_url}{API_ROOT}/config/values/remove",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={"configId": f"{config_id}.missing", "value": "existing"},
			verify=False,
		)
		assert response.status_code == status.HTTP_404_NOT_FOUND
	finally:
		_rpc(config, "config_delete", [[config_id, editable_config_id]])


def test_update_configuration_definition_and_reset_values_on_type_change(config, database_connection):
	config_id = f"pytest.update-config.{uuid.uuid4().hex}"
	object_id = f"pytest-client-{uuid.uuid4().hex}.domain.local"
	_create_config(
		config,
		{
			"configId": config_id,
			"type": "UnicodeConfig",
			"editable": False,
			"multiValue": True,
			"possibleValues": ["remove-one", "keep", "remove-two"],
			"defaultValues": ["remove-one", "keep", "remove-two"],
		},
	)
	cursor = database_connection.cursor()
	try:
		cursor.execute(
			"INSERT INTO CONFIG_STATE (objectId, configId, `values`) VALUES (%s, %s, %s)",
			(object_id, config_id, '["host-state"]'),
		)
	finally:
		cursor.close()

	try:
		response = requests.put(
			f"{config.external_url}{API_ROOT}/config/{config_id}",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={
				"configId": config_id,
				"type": "UnicodeConfig",
				"description": "Removed obsolete values",
				"editable": False,
				"multiValue": True,
				"possibleValues": ["keep"],
				"defaultValues": ["keep"],
			},
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK, response.text
		staged_update = _get_server_config(config, config_id)
		assert staged_update["editable"] is False
		assert staged_update["possibleValues"] == ["keep"]
		assert staged_update["value"] == ["keep"]

		cursor = database_connection.cursor()
		try:
			cursor.execute("SELECT `values` FROM CONFIG_STATE WHERE objectId = %s AND configId = %s", (object_id, config_id))
			assert cursor.fetchone() == ('["host-state"]',)
		finally:
			cursor.close()

		response = requests.put(
			f"{config.external_url}{API_ROOT}/config/{config_id}",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={
				"configId": config_id,
				"type": "UnicodeConfig",
				"description": "Updated description",
				"editable": True,
				"multiValue": True,
				"possibleValues": ["old-value", "new-value"],
				"defaultValues": ["new-value"],
			},
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK, response.text
		updated_config = _get_server_config(config, config_id)
		assert updated_config["description"] == "Updated description"
		assert updated_config["editable"] is True
		assert updated_config["multiValue"] is True
		assert set(updated_config["possibleValues"]) == {"old-value", "new-value"}
		assert updated_config["value"] == ["new-value"]

		cursor = database_connection.cursor()
		try:
			cursor.execute("SELECT `values` FROM CONFIG_STATE WHERE objectId = %s AND configId = %s", (object_id, config_id))
			assert cursor.fetchone() == ('["host-state"]',)
		finally:
			cursor.close()

		response = requests.put(
			f"{config.external_url}{API_ROOT}/config/{config_id}",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={
				"configId": config_id,
				"type": "BoolConfig",
				"description": "Updated description",
				"editable": True,
				"multiValue": False,
				"possibleValues": [],
				"defaultValues": ["false"],
			},
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK, response.text
		bool_config = _get_server_config(config, config_id)
		assert set(bool_config["possibleValues"]) == {False, True}
		assert bool_config["value"] is False
		assert bool_config["multiValue"] is False

		cursor = database_connection.cursor()
		try:
			cursor.execute("SELECT `values` FROM CONFIG_STATE WHERE objectId = %s AND configId = %s", (object_id, config_id))
			assert cursor.fetchone() == ('["host-state"]',)
		finally:
			cursor.close()

		response = requests.put(
			f"{config.external_url}{API_ROOT}/config/{config_id}",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={
				"configId": config_id,
				"type": "UnicodeConfig",
				"description": "Updated description",
				"editable": True,
				"multiValue": False,
				"possibleValues": [],
				"defaultValues": [],
			},
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK, response.text
		unicode_config = _get_server_config(config, config_id)
		assert unicode_config["possibleValues"] == []
		assert unicode_config["value"] == ""

		response = requests.put(
			f"{config.external_url}{API_ROOT}/config/{config_id}",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={
				"configId": config_id,
				"type": "UnicodeConfig",
				"description": "Updated description",
				"editable": True,
				"multiValue": False,
				"possibleValues": ["restored"],
				"defaultValues": ["restored"],
			},
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK, response.text
		unicode_config = _get_server_config(config, config_id)
		assert unicode_config["possibleValues"] == ["restored"]
		assert unicode_config["value"] == "restored"

		response = requests.put(
			f"{config.external_url}{API_ROOT}/config/{config_id}",
			auth=(ADMIN_USER, ADMIN_PASS),
			json={
				"configId": f"{config_id}.changed",
				"type": "UnicodeConfig",
				"description": "Should not update",
				"editable": True,
				"possibleValues": [],
				"defaultValues": [],
			},
			verify=False,
		)
		assert response.status_code == status.HTTP_400_BAD_REQUEST
		assert _get_server_config(config, config_id)["description"] == "Updated description"
	finally:
		_rpc(config, "config_delete", [[config_id]])


def test_delete_configuration_removes_values_and_host_states(config, database_connection):
	config_id = f"pytest.delete-config.{uuid.uuid4().hex}"
	object_id = f"pytest-client-{uuid.uuid4().hex}.domain.local"
	_create_config(
		config,
		{
			"configId": config_id,
			"type": "UnicodeConfig",
			"editable": False,
			"possibleValues": ["possible"],
			"defaultValues": ["possible"],
		},
	)
	cursor = database_connection.cursor()
	try:
		cursor.execute(
			"INSERT INTO CONFIG_STATE (objectId, configId, `values`) VALUES (%s, %s, %s)",
			(object_id, config_id, '["host-state"]'),
		)
	finally:
		cursor.close()

	deleted = False
	try:
		response = requests.delete(
			f"{config.external_url}{API_ROOT}/config/{config_id}",
			auth=(ADMIN_USER, ADMIN_PASS),
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK, response.text
		deleted = True

		response = requests.delete(
			f"{config.external_url}{API_ROOT}/config/{config_id}",
			auth=(ADMIN_USER, ADMIN_PASS),
			verify=False,
		)
		assert response.status_code == status.HTTP_404_NOT_FOUND

		response = requests.get(
			f"{config.external_url}{API_ROOT}/config/server",
			auth=(ADMIN_USER, ADMIN_PASS),
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK
		assert all(item["configId"] != config_id for group in response.json().values() for item in group)

		cursor = database_connection.cursor()
		try:
			cursor.execute("SELECT COUNT(*) FROM CONFIG_VALUE WHERE configId = %s", (config_id,))
			assert cursor.fetchone() == (0,)
			cursor.execute("SELECT COUNT(*) FROM CONFIG_STATE WHERE configId = %s", (config_id,))
			assert cursor.fetchone() == (0,)
		finally:
			cursor.close()
	finally:
		if not deleted:
			_rpc(config, "config_delete", [[config_id]])


def test_delete_configuration_without_possible_or_default_values(config, database_connection):
	config_id = f"pytest.delete-empty-config.{uuid.uuid4().hex}"
	_create_config(
		config,
		{
			"configId": config_id,
			"type": "UnicodeConfig",
			"editable": False,
			"possibleValues": [],
			"defaultValues": [],
		},
	)

	deleted = False
	try:
		cursor = database_connection.cursor()
		try:
			cursor.execute("SELECT COUNT(*) FROM CONFIG_VALUE WHERE configId = %s", (config_id,))
			assert cursor.fetchone() == (0,)
		finally:
			cursor.close()

		response = requests.delete(
			f"{config.external_url}{API_ROOT}/config/{config_id}",
			auth=(ADMIN_USER, ADMIN_PASS),
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK, response.text
		deleted = True

		response = requests.get(
			f"{config.external_url}{API_ROOT}/config/server",
			auth=(ADMIN_USER, ADMIN_PASS),
			verify=False,
		)
		assert response.status_code == status.HTTP_200_OK
		assert all(item["configId"] != config_id for group in response.json().values() for item in group)

		response = requests.delete(
			f"{config.external_url}{API_ROOT}/config/{config_id}",
			auth=(ADMIN_USER, ADMIN_PASS),
			verify=False,
		)
		assert response.status_code == status.HTTP_404_NOT_FOUND
	finally:
		if not deleted:
			_rpc(config, "config_delete", [[config_id]])
