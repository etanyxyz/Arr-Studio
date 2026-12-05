"""Regression tests for the entry unload panel lifecycle (issue #8).

HA removes the entry from the registry only after async_unload_entry
returns, so the unloading entry must be excluded when deciding whether
the panel should be removed.
"""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from custom_components.arr_studio import async_unload_entry


def _hass(entries):
    hass = MagicMock()
    hass.config_entries.async_unload_platforms = AsyncMock(return_value=True)
    hass.config_entries.async_entries = MagicMock(return_value=entries)
    return hass


def test_unload_last_entry_removes_panel():
    """The entry being unloaded is still registered during unload (HA)."""
    entry = SimpleNamespace(entry_id="e1")
    hass = _hass([entry])
    with patch("custom_components.arr_studio.async_remove_panel") as remove:
        assert asyncio.run(async_unload_entry(hass, entry)) is True
        remove.assert_called_once_with(hass)


def test_unload_with_other_entries_keeps_panel():
    entry = SimpleNamespace(entry_id="e1")
    other = SimpleNamespace(entry_id="e2")
    hass = _hass([entry, other])
    with patch("custom_components.arr_studio.async_remove_panel") as remove:
        assert asyncio.run(async_unload_entry(hass, entry)) is True
        remove.assert_not_called()


def test_failed_unload_keeps_panel():
    entry = SimpleNamespace(entry_id="e1")
    hass = _hass([entry])
    hass.config_entries.async_unload_platforms = AsyncMock(return_value=False)
    with patch("custom_components.arr_studio.async_remove_panel") as remove:
        assert asyncio.run(async_unload_entry(hass, entry)) is False
        remove.assert_not_called()
