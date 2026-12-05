"""Regression tests for the ArrCoordinator refresh event (live refresh).

After every successful fetch the coordinator fires the arr_studio_updated
bus event so the panel reloads the moment a refresh finishes instead of
waiting for a poll tick.
"""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

from custom_components.arr_studio.const import EVENT_UPDATED
from custom_components.arr_studio.coordinator import ArrCoordinator


def _make_client():
    client = MagicMock()
    client.kind = "sonarr"
    client.base_url = "http://arr.local"
    client.async_validate = AsyncMock(
        return_value={"instanceName": "Sonarr", "version": "4.0.20"}
    )
    client.async_get_health = AsyncMock(return_value=[])
    client.async_get_diskspace = AsyncMock(return_value=[])
    client.async_get_queue = AsyncMock(return_value=[])
    client.async_get_history = AsyncMock(return_value=[])
    client.async_get_library = AsyncMock(return_value=[])
    client.async_get_calendar = AsyncMock(return_value=[])
    return client


def _make_coordinator():
    hass = MagicMock()
    entry = SimpleNamespace(
        entry_id="entry-1",
        async_on_unload=MagicMock(return_value=MagicMock()),
    )
    coordinator = ArrCoordinator(
        hass,
        entry,
        _make_client(),
        scan_interval=30,
        recent_limit=12,
        library_refresh_minutes=10,
        show_unmonitored=False,
    )
    return hass, coordinator


def test_success_fires_update_event():
    hass, coordinator = _make_coordinator()

    asyncio.run(coordinator._async_update_data())

    hass.bus.async_fire.assert_called_once_with(
        EVENT_UPDATED, {"entry_id": "entry-1"}
    )


def test_event_payload_carries_entry_id():
    hass, coordinator = _make_coordinator()

    asyncio.run(coordinator._async_update_data())

    event_type, data = hass.bus.async_fire.call_args[0]
    assert event_type == EVENT_UPDATED
    assert data == {"entry_id": "entry-1"}


def test_speed_state_null_download_id_uses_queue_id():
    """Regression (issue #12): items with downloadId=null must not collide
    under a single 'None' key; each falls back to its own queue id."""
    from datetime import datetime, timezone

    hass, coordinator = _make_coordinator()
    now = datetime.now(timezone.utc)
    queue = [
        {"id": 1, "downloadId": None, "sizeleft": 1000},
        {"id": 2, "downloadId": None, "sizeleft": 5000},
    ]
    coordinator._update_speed_state(queue, now)
    assert set(coordinator._speed_state.keys()) == {"1", "2"}


def test_speed_state_missing_download_id_uses_queue_id():
    """Absent downloadId keeps falling back to the queue id."""
    from datetime import datetime, timezone

    hass, coordinator = _make_coordinator()
    now = datetime.now(timezone.utc)
    coordinator._update_speed_state([{"id": 7, "sizeleft": 100}], now)
    assert set(coordinator._speed_state.keys()) == {"7"}


def test_speed_state_returns_per_item_speeds():
    """Regression (issue #4): per-download speeds come from sizeleft deltas."""
    from datetime import datetime, timedelta, timezone

    hass, coordinator = _make_coordinator()
    t0 = datetime(2026, 12, 5, tzinfo=timezone.utc)
    q1 = [
        {"id": 1, "downloadId": "a", "sizeleft": 1000},
        {"id": 2, "downloadId": "b", "sizeleft": 5000},
    ]
    assert coordinator._update_speed_state(q1, t0) == {"a": 0, "b": 0}
    q2 = [
        {"id": 1, "downloadId": "a", "sizeleft": 700},
        {"id": 2, "downloadId": "b", "sizeleft": 4000},
    ]
    speeds = coordinator._update_speed_state(q2, t0 + timedelta(seconds=10))
    # EMA: 0.7 * 0 + 0.3 * (delta / dt)
    assert speeds == {"a": 9, "b": 30}


def test_queue_items_carry_computed_speed():
    """Regression (issue #4): snapshot queue items expose the smoothed speed
    (the Arr API itself sends no speed field)."""
    hass, coordinator = _make_coordinator()
    record = {
        "id": 1201,
        "downloadId": "abc",
        "title": "Release",
        "status": "downloading",
        "size": 2000,
        "sizeleft": 1000,
    }
    coordinator._client.async_get_queue = AsyncMock(return_value=[record])

    first = asyncio.run(coordinator._async_update_data())
    assert first.queue[0].speed_bps == 0  # first poll: no delta yet

    record["sizeleft"] = 400
    second = asyncio.run(coordinator._async_update_data())
    assert second.queue[0].speed_bps is not None
    assert second.queue[0].speed_bps > 0
    assert second.speed_bps == sum(item.speed_bps or 0 for item in second.queue)
