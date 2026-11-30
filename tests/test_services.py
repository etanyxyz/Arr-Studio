"""Regression tests for the arr_studio.refresh service wiring (plan §8.17).

The service handler must accept exactly one positional argument (the
ServiceCall), matching the HA service-call convention; a 2-arg handler used to
raise "_async_refresh() missing 1 required positional argument: 'call'" when
the panel refresh button fired the service.
"""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

from homeassistant.core import ServiceCall

from custom_components.arr_studio.const import DOMAIN, SERVICE_REFRESH
from custom_components.arr_studio.services import async_register_services


def _hass_with_entries(entries):
    hass = MagicMock()
    hass.services.has_service.return_value = False
    hass.services.async_register = MagicMock()
    hass.config_entries.async_entries = MagicMock(return_value=entries)
    return hass


def _entry(entry_id, immediate=False):
    coordinator = SimpleNamespace(async_force_refresh=AsyncMock())
    return SimpleNamespace(
        entry_id=entry_id,
        runtime_data=SimpleNamespace(coordinator=coordinator),
    )


def _register(hass):
    captured = {}

    def fake_register(domain, service, func, schema=None, **kwargs):
        captured["func"] = func

    hass.services.async_register = fake_register
    asyncio.run(async_register_services(hass))
    return captured["func"]


def test_refresh_handler_accepts_only_call():
    """Handler must be callable with a single ServiceCall argument."""
    entries = [_entry("entry-1")]
    hass = _hass_with_entries(entries)
    handler = _register(hass)

    call = ServiceCall(hass, DOMAIN, SERVICE_REFRESH, {})
    asyncio.run(handler(call))

    entries[0].runtime_data.coordinator.async_force_refresh.assert_awaited_once()


def test_refresh_handler_filters_by_entry_id():
    """An entry_id filter restricts the refresh to the matching entry."""
    entries = [_entry("entry-1"), _entry("entry-2")]
    hass = _hass_with_entries(entries)
    handler = _register(hass)

    call = ServiceCall(hass, DOMAIN, SERVICE_REFRESH, {"entry_id": "entry-2"})
    asyncio.run(handler(call))

    entries[0].runtime_data.coordinator.async_force_refresh.assert_not_awaited()
    entries[1].runtime_data.coordinator.async_force_refresh.assert_awaited_once()


def test_refresh_handler_unknown_entry_id_refreshes_nothing():
    """An unknown entry_id refreshes no entries."""
    entries = [_entry("entry-1")]
    hass = _hass_with_entries(entries)
    handler = _register(hass)

    call = ServiceCall(hass, DOMAIN, SERVICE_REFRESH, {"entry_id": "nope"})
    asyncio.run(handler(call))

    entries[0].runtime_data.coordinator.async_force_refresh.assert_not_awaited()


def test_refresh_handler_skips_entries_without_runtime_data():
    """Entries missing runtime_data are skipped, not fatal."""
    good = _entry("entry-1")
    bad = SimpleNamespace(entry_id="entry-2", runtime_data=None)
    hass = _hass_with_entries([bad, good])
    handler = _register(hass)

    call = ServiceCall(hass, DOMAIN, SERVICE_REFRESH, {})
    asyncio.run(handler(call))

    good.runtime_data.coordinator.async_force_refresh.assert_awaited_once()
