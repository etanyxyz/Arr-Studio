"""Image platform for Arr Studio (plan §8.12)."""

from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import Any

from homeassistant.components.image import ImageEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from custom_components.arr_studio.api import ArrError
from custom_components.arr_studio.coordinator import ArrCoordinator, ArrRuntimeData
from custom_components.arr_studio.entity import ArrEntity
from custom_components.arr_studio.normalize import parse_datetime

PLACEHOLDER_PATH = Path(__file__).parent / "frontend" / "placeholder.svg"


class ArrLatestPosterImage(ArrEntity, ImageEntity):
    """Latest recent item poster for one server, with a bundled fallback."""

    _attr_content_type = "image/jpeg"

    def __init__(self, coordinator: ArrCoordinator) -> None:
        super().__init__(coordinator, "latest_poster")
        self._attr_name = "Latest poster"
        # Poster cache keyed by the latest item's identity (issue #2): the
        # bytes are reused until the newest item actually changes.
        self._cached_key: tuple[str, int, str | None] | None = None
        self._cached_bytes: bytes | None = None
        self._cached_type: str | None = None
        self._placeholder_bytes: bytes | None = None

    async def async_added_to_hass(self) -> None:
        """Initialize the image part now that the platform has set hass.

        The CoordinatorEntity MRO chain stops before ImageEntity.__init__,
        so access_tokens (read by the image view and state attributes) is
        initialized here instead.
        """
        if not hasattr(self, "access_tokens"):
            ImageEntity.__init__(self, self.hass)
        await super().async_added_to_hass()

    def _latest_item(self) -> Any | None:
        """Newest recent item, or None before the first refresh."""
        snapshot = self._snapshot()
        if snapshot is None or not snapshot.recent:
            return None
        return snapshot.recent[0]

    @property
    def image_last_updated(self) -> datetime | None:
        """When the underlying poster last changed (issue #2).

        Keyed to the latest item's `added` date rather than the snapshot
        poll time, so the entity state (and the frontend entity picture)
        stays stable between polls while the newest item is unchanged.
        """
        item = self._latest_item()
        if item is not None:
            added = parse_datetime(item.added)
            if added is not None:
                return added
        snapshot = self._snapshot()
        if snapshot is None or not snapshot.updated_at:
            return None
        return parse_datetime(snapshot.updated_at)

    async def _async_placeholder(self) -> tuple[bytes, str] | None:
        """Bundled placeholder image, or None when it is unavailable."""
        if self._placeholder_bytes is None:
            try:
                self._placeholder_bytes = await self.hass.async_add_executor_job(
                    PLACEHOLDER_PATH.read_bytes
                )
            except OSError:
                return None
        return self._placeholder_bytes, "image/svg+xml"

    async def async_image(self) -> bytes | None:
        """Latest poster bytes; cached per item, never raises (issue #2)."""
        item = self._latest_item()
        if item is not None:
            key = (item.kind, item.id, item.added)
            if key == self._cached_key and self._cached_bytes is not None:
                self._attr_content_type = self._cached_type
                return self._cached_bytes
            try:
                result = await self.coordinator.client.async_get_cover(item.id, "poster")
            except ArrError:
                result = None
            if result is not None:
                # Sanitize like the cover view: strip parameters and reject
                # non-image types, so a 200 HTML error page falls back to the
                # placeholder instead of 500-ing the image proxy (issue #13).
                media_type = (result[1] or "").split(";", 1)[0].strip().lower()
                if media_type.startswith("image/"):
                    self._cached_key = key
                    self._cached_bytes = result[0]
                    self._cached_type = media_type
                    self._attr_content_type = media_type
                    return result[0]
        placeholder = await self._async_placeholder()
        if placeholder is None:
            return None
        self._attr_content_type = placeholder[1]
        return placeholder[0]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Title, kind and item id of the latest recent item (scalars only)."""
        item = self._latest_item()
        return {
            "title": item.title if item is not None else None,
            "kind": item.kind if item is not None else None,
            "item_id": item.id if item is not None else None,
        }


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    """Set up the latest-poster image for one server."""
    runtime: ArrRuntimeData = entry.runtime_data
    async_add_entities([ArrLatestPosterImage(runtime.coordinator)])
