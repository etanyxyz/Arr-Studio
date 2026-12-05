"""Regression tests for frontend registration (issue #8).

Static paths register once; panel registration must be retryable so an
options reload of the last entry (unload removes the panel) restores it.
"""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from custom_components.arr_studio import frontend as fe


def _hass():
    hass = MagicMock()
    hass.config.components = {"frontend"}
    hass.data = {}
    hass.http.async_register_static_paths = AsyncMock()
    return hass


def test_static_paths_once_panel_retryable():
    hass = _hass()
    integration = SimpleNamespace(version="0.2.2")
    with (
        patch.object(fe, "async_get_integration", AsyncMock(return_value=integration)),
        patch.object(fe, "async_register_built_in_panel") as reg,
    ):
        asyncio.run(fe.async_register_frontend(hass))
        asyncio.run(fe.async_register_frontend(hass))
        assert hass.http.async_register_static_paths.await_count == 1
        assert reg.call_count == 2

        # Last entry unloaded -> panel removed; next setup restores it.
        fe.async_remove_panel(hass)
        asyncio.run(fe.async_register_frontend(hass))
        assert reg.call_count == 3
        assert hass.http.async_register_static_paths.await_count == 1


def test_skips_when_frontend_component_missing():
    hass = _hass()
    hass.config.components = set()
    with patch.object(fe, "async_register_built_in_panel") as reg:
        asyncio.run(fe.async_register_frontend(hass))
        reg.assert_not_called()
        assert hass.http.async_register_static_paths.await_count == 0
