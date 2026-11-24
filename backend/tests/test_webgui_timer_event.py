# This file is part of the OPSI-WebGUI application.
# The OPSI-WebGUI backend is an addon for opsiconfd.
# https://opsi.org/en/
#
# Copyright (c) UIB GmbH info@uib.de 2026
# All rights reserved.
# License: AGPL-3.0

"""Regression tests for effective client timer-event availability."""

from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from webgui.python.api import clients
from webgui.python.const import MAX_IDS_PER_REQUEST


@pytest.fixture(autouse=True)
def create_check_data() -> None:
	"""Do not seed the integration database for these isolated endpoint tests."""


@pytest.fixture
def timer_api(monkeypatch: pytest.MonkeyPatch) -> tuple[TestClient, Mock]:
	config_values = Mock()
	monkeypatch.setattr(clients, "backend", SimpleNamespace(configState_getValues=config_values))
	app = FastAPI()
	app.post("/timer-event-enabled")(clients.get_clients_timer_event_enabled)
	return TestClient(app), config_values


def test_effective_timer_event_values(timer_api: tuple[TestClient, Mock]) -> None:
	client, config_values = timer_api
	config_id = "opsiclientd.event_timer.active"
	config_values.return_value = {
		"active": {config_id: [True]},
		"inactive": {config_id: [False]},
		"inherited": {config_id: [True]},
		"serialized_true": {config_id: ["[true]"]},
		"empty": {config_id: []},
		"missing_config": {},
	}
	client_ids = ["active", "inactive", "inherited", "serialized_true", "empty", "missing_config", "unknown"]

	response = client.post("/timer-event-enabled", json=client_ids)

	assert response.status_code == 200
	assert response.json() == {
		"active": True,
		"inactive": False,
		"inherited": True,
		"serialized_true": True,
		"empty": False,
		"missing_config": False,
		"unknown": False,
	}
	config_values.assert_called_once_with(config_ids=[config_id], object_ids=client_ids, with_defaults=True)


@pytest.mark.parametrize("client_ids", [[], ["client"] * (MAX_IDS_PER_REQUEST + 1)])
def test_timer_event_lookup_rejects_invalid_batch(timer_api: tuple[TestClient, Mock], client_ids: list[str]) -> None:
	client, config_values = timer_api
	response = client.post("/timer-event-enabled", json=client_ids)
	assert response.status_code == 422
	config_values.assert_not_called()


def test_timer_event_lookup_reports_backend_errors(timer_api: tuple[TestClient, Mock]) -> None:
	client, config_values = timer_api
	config_values.side_effect = RuntimeError("Configuration lookup failed")
	response = client.post("/timer-event-enabled", json=["client"])
	assert response.status_code == 500
	assert response.json()["message"] == "Configuration lookup failed"
