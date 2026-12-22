# This file is part of the OPSI-WebGUI application.
# The OPSI-WebGUI backend is an addon for opsiconfd.
# https://opsi.org/en/
#
# Copyright (c) UIB GmbH info@uib.de 2026
# All rights reserved.
# License: AGPL-3.0

"""Focused tests for WebGUI server-configuration write permissions."""

from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import Request
from webgui.python import utils
from webgui.python.api import config as config_api
from webgui.python.api import hosts as hosts_api


@pytest.fixture(autouse=True)
def create_check_data() -> None:
	"""Keep these permission tests isolated from integration seed data."""


@pytest.fixture
def request_with_user() -> Request:
	return Request({"type": "http", "session": SimpleNamespace(username="alice"), "headers": [], "path": "/"})


@pytest.fixture
def permission_backend(monkeypatch: pytest.MonkeyPatch) -> SimpleNamespace:
	rights = SimpleNamespace(registered=True, server_write=False, read_only=False)
	monkeypatch.setattr(utils, "user_register", lambda: rights.registered)
	monkeypatch.setattr(config_api, "user_register", lambda: rights.registered)
	monkeypatch.setattr(utils, "is_opsiserver_write_permitted", lambda _user: rights.server_write)
	monkeypatch.setattr(utils, "read_only_user", lambda _user: rights.read_only)
	monkeypatch.setattr(utils.backend, "accessControl_userIsReadOnlyUser", lambda: False)
	rights.events = MagicMock()
	monkeypatch.setattr(config_api.backend, "_send_messagebus_event", rights.events)
	return rights


@pytest.fixture
def database(monkeypatch: pytest.MonkeyPatch) -> MagicMock:
	mysql = MagicMock()
	session = mysql.session.return_value.__enter__.return_value
	session.execute.return_value.fetchall.return_value = []
	monkeypatch.setattr(config_api, "mysql", mysql)
	monkeypatch.setattr(hosts_api, "mysql", mysql)
	return session


@pytest.mark.parametrize(
	"operation",
	["create_config", "save_config_value", "remove_config_value", "update_config", "delete_config", "update_server"],
)
@pytest.mark.asyncio
async def test_server_writes_denied_before_database_access(
	operation: str, request_with_user: Request, permission_backend: SimpleNamespace, database: MagicMock
) -> None:
	if operation == "update_server":
		response = await hosts_api.update_server(
			request=request_with_user, server_id="server.test", server=hosts_api.Server(hostId="server.test")
		)
	elif operation == "create_config":
		response = await config_api.create_config(
			request=request_with_user, config=config_api.ConfigComplete(configId="user.{alice}.privilege.host.opsiserver.write")
		)
	elif operation == "remove_config_value":
		response = await config_api.remove_config_value(
			request=request_with_user,
			data=config_api.ConfigValueRemoval(configId="test.config", value="value"),
		)
	elif operation == "update_config":
		response = await config_api.update_config(
			request=request_with_user,
			config_id="test.config",
			config=config_api.ConfigComplete(configId="test.config"),
		)
	elif operation == "delete_config":
		response = await config_api.delete_config(request=request_with_user, config_id="test.config")
	else:
		response = await config_api.save_config_value(
			request=request_with_user, data=[config_api.Config(configId="test.config", value="changed")]
		)
	assert response.status_code == 403
	database.execute.assert_not_called()
	permission_backend.events.assert_not_called()


@pytest.mark.parametrize(
	("targets", "server_target"),
	[
		(["configserver.test"], "configserver.test"),
		(["depot.test"], "depot.test"),
		(["client.test", "depot.test"], "depot.test"),
	],
)
@pytest.mark.asyncio
async def test_server_config_states_denied_atomically(
	targets: list[str],
	server_target: str,
	request_with_user: Request,
	permission_backend: SimpleNamespace,
	database: MagicMock,
) -> None:
	database.execute.return_value.fetchone.return_value = (server_target,)
	response = await config_api.save_config_state(
		request=request_with_user,
		data=config_api.ConfigStates(objectIds=targets, configs=[config_api.Config(configId="test.config", value="changed")]),
	)
	assert response.status_code == 403
	database.execute.assert_called_once()
	query, params = database.execute.call_args.args
	assert "OpsiConfigserver" in str(query)
	assert "OpsiDepotserver" in str(query)
	assert params == {"object_ids": targets}
	permission_backend.events.assert_not_called()


@pytest.mark.parametrize(
	("registered", "server_write", "server_target"),
	[(True, False, None), (True, True, "server.test"), (False, False, "server.test")],
)
@pytest.mark.asyncio
async def test_permitted_config_states_are_saved(
	registered: bool,
	server_write: bool,
	server_target: str | None,
	request_with_user: Request,
	permission_backend: SimpleNamespace,
	database: MagicMock,
) -> None:
	permission_backend.registered = registered
	permission_backend.server_write = server_write
	database.execute.return_value.fetchone.return_value = (server_target,) if server_target else None
	target = server_target or "client.test"
	response = await config_api.save_config_state(
		request=request_with_user,
		data=config_api.ConfigStates(objectIds=[target], configs=[config_api.Config(configId="test.config", value="changed")]),
	)
	assert response.status_code == 200
	assert any(str(call.args[0]).startswith("INSERT INTO") for call in database.execute.call_args_list)
	permission_backend.events.assert_called_once()


@pytest.mark.asyncio
async def test_removing_possible_value_uses_config_update_objects(
	request_with_user: Request,
	permission_backend: SimpleNamespace,
	database: MagicMock,
	monkeypatch: pytest.MonkeyPatch,
) -> None:
	permission_backend.server_write = True
	config = SimpleNamespace(
		editable=True,
		getType=lambda: "UnicodeConfig",
		to_hash=lambda: {
			"id": "test.config",
			"type": "UnicodeConfig",
			"editable": True,
			"possibleValues": ["selected", "other"],
			"defaultValues": ["selected"],
		},
	)
	update_objects = MagicMock()
	monkeypatch.setattr(config_api.backend, "config_getObjects", lambda **_kwargs: [config])
	monkeypatch.setattr(config_api.backend, "config_updateObjects", update_objects)

	response = await config_api.remove_config_value(
		request=request_with_user,
		data=config_api.ConfigValueRemoval(configId="test.config", value="selected"),
	)

	assert response.status_code == 200
	update_objects.assert_called_once_with(
		[
			{
				"id": "test.config",
				"type": "UnicodeConfig",
				"editable": True,
				"possibleValues": ["other"],
				"defaultValues": [],
			}
		]
	)
	database.execute.assert_not_called()


@pytest.mark.asyncio
async def test_updating_configuration_uses_config_update_objects(
	request_with_user: Request,
	permission_backend: SimpleNamespace,
	database: MagicMock,
	monkeypatch: pytest.MonkeyPatch,
) -> None:
	permission_backend.server_write = True
	config = SimpleNamespace(
		editable=False,
		getType=lambda: "UnicodeConfig",
		possibleValues=["remove-one", "keep", "remove-two"],
	)
	update_objects = MagicMock()
	monkeypatch.setattr(config_api.backend, "config_getObjects", lambda **_kwargs: [config])
	monkeypatch.setattr(config_api.backend, "config_updateObjects", update_objects)

	response = await config_api.update_config(
		request=request_with_user,
		config_id="test.config",
		config=config_api.ConfigComplete(
			configId="test.config",
			type="UnicodeConfig",
			description="Updated",
			editable=False,
			multiValue=True,
			possibleValues=["keep"],
			defaultValues=["keep"],
		),
	)

	assert response.status_code == 200
	update_objects.assert_called_once_with(
		[
			{
				"id": "test.config",
				"type": "UnicodeConfig",
				"description": "Updated",
				"editable": False,
				"multiValue": True,
				"possibleValues": ["keep"],
				"defaultValues": ["keep"],
			}
		]
	)
	database.execute.assert_not_called()


@pytest.mark.asyncio
async def test_updating_configuration_without_possible_values(
	request_with_user: Request,
	permission_backend: SimpleNamespace,
	monkeypatch: pytest.MonkeyPatch,
) -> None:
	permission_backend.server_write = True
	config_id = "test.empty-config"
	config = SimpleNamespace(possibleValues=[])
	monkeypatch.setattr(config_api.backend, "config_getObjects", lambda **filters: [config] if filters.get("id") == config_id else [])
	update_objects = MagicMock()
	monkeypatch.setattr(config_api.backend, "config_updateObjects", update_objects)

	response = await config_api.update_config(
		request=request_with_user,
		config_id=config_id,
		config=config_api.ConfigComplete(configId=config_id, possibleValues=["new"], defaultValues=["new"]),
	)

	assert response.status_code == 200
	assert update_objects.call_args.args[0][0]["possibleValues"] == ["new"]
	assert update_objects.call_args.args[0][0]["defaultValues"] == ["new"]


@pytest.mark.asyncio
async def test_creating_empty_unicode_configuration_does_not_require_value_rows(
	request_with_user: Request,
	permission_backend: SimpleNamespace,
	monkeypatch: pytest.MonkeyPatch,
) -> None:
	permission_backend.server_write = True
	create_unicode = MagicMock()
	get_objects = MagicMock(return_value=[])
	monkeypatch.setattr(config_api.backend, "config_getIdents", lambda: [])
	monkeypatch.setattr(config_api.backend, "config_createUnicode", create_unicode)
	monkeypatch.setattr(config_api.backend, "config_getObjects", get_objects)

	response = await config_api.create_config(
		request=request_with_user,
		config=config_api.ConfigComplete(
			configId="test.empty.config",
			type="UnicodeConfig",
			editable=True,
			possibleValues=[],
			defaultValues=[],
		),
	)

	assert response.status_code == 201
	create_unicode.assert_called_once_with(
		id="test.empty.config",
		description=None,
		possibleValues=[],
		defaultValues=[],
		multiValue=False,
		editable=True,
	)
	get_objects.assert_not_called()


@pytest.mark.asyncio
async def test_deleting_configuration_checks_definition_row_and_uses_rpc(
	request_with_user: Request,
	permission_backend: SimpleNamespace,
	database: MagicMock,
	monkeypatch: pytest.MonkeyPatch,
) -> None:
	permission_backend.server_write = True
	database.execute.return_value.first.return_value = ("test.config",)
	delete_config = MagicMock()
	monkeypatch.setattr(config_api.backend, "config_delete", delete_config)

	response = await config_api.delete_config(request=request_with_user, config_id="test.config")

	assert response.status_code == 200
	delete_config.assert_called_once_with("test.config")
	database.execute.assert_called_once()


@pytest.mark.asyncio
async def test_deleting_unknown_configuration_does_not_call_rpc(
	request_with_user: Request,
	permission_backend: SimpleNamespace,
	database: MagicMock,
	monkeypatch: pytest.MonkeyPatch,
) -> None:
	permission_backend.server_write = True
	database.execute.return_value.first.return_value = None
	delete_config = MagicMock()
	monkeypatch.setattr(config_api.backend, "config_delete", delete_config)

	response = await config_api.delete_config(request=request_with_user, config_id="missing.config")

	assert response.status_code == 404
	delete_config.assert_not_called()


@pytest.mark.parametrize(("registered", "server_write"), [(True, True), (False, False)])
@pytest.mark.asyncio
async def test_permitted_server_attributes_are_saved(
	registered: bool,
	server_write: bool,
	request_with_user: Request,
	permission_backend: SimpleNamespace,
	database: MagicMock,
	monkeypatch: pytest.MonkeyPatch,
) -> None:
	permission_backend.registered = registered
	permission_backend.server_write = server_write
	monkeypatch.setattr(hosts_api, "host_check_duplicates", lambda *_args: None)
	response = await hosts_api.update_server(
		request=request_with_user, server_id="server.test", server=hosts_api.Server(hostId="server.test", description="changed")
	)
	assert response.status_code == 201
	database.execute.assert_called_once()
	assert str(database.execute.call_args.args[0]).startswith("UPDATE")


@pytest.mark.asyncio
async def test_read_only_still_blocks_server_write_permission(
	request_with_user: Request, permission_backend: SimpleNamespace, database: MagicMock
) -> None:
	permission_backend.server_write = True
	permission_backend.read_only = True
	response = await hosts_api.update_server(
		request=request_with_user, server_id="server.test", server=hosts_api.Server(hostId="server.test")
	)
	assert response.status_code == 403
	database.execute.assert_not_called()
