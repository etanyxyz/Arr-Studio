"""Regression tests for the ArrLatestPosterImage entity (plan §8.12).

Covers the HA 2026.x ImageEntity contract: access_tokens must exist before
the first state write, and async_image must return bytes (content type via
_attr_content_type), never a (bytes, content_type) tuple.
"""

from __future__ import annotations

import asyncio
from unittest.mock import MagicMock

from custom_components.arr_studio.api import ArrConnectionError
from custom_components.arr_studio.const import KIND_SONARR
from custom_components.arr_studio.image import ArrLatestPosterImage
from custom_components.arr_studio.models import MediaItem, ServerSnapshot


def _snapshot(
    updated_at: str | None = None,
    added: str | None = None,
    item_id: int = 42,
) -> ServerSnapshot:
    """A snapshot with one recent item."""
    return ServerSnapshot(
        entry_id="entry-1",
        kind=KIND_SONARR,
        name="Sonarr",
        version="4.0.20",
        online=True,
        error=None,
        library=(),
        recent=(
            MediaItem(
                entry_id="entry-1",
                kind=KIND_SONARR,
                id=item_id,
                title="The Test Show",
                added=added,
            ),
        ),
        queue=(),
        activity=(),
        disk=None,
        counts={},
        updated_at=updated_at,
    )


def _empty_snapshot() -> ServerSnapshot:
    """A snapshot with no recent items."""
    return ServerSnapshot(
        entry_id="entry-1",
        kind=KIND_SONARR,
        name="Sonarr",
        version="4.0.20",
        online=True,
        error=None,
        library=(),
        recent=(),
        queue=(),
        activity=(),
        disk=None,
        counts={},
    )


def _entity(snapshot: ServerSnapshot | None) -> ArrLatestPosterImage:
    """Build an image entity backed by a stub coordinator and hass."""
    coordinator = MagicMock()
    entry = MagicMock()
    entry.entry_id = "entry-1"
    entry.title = "Sonarr"
    coordinator.config_entry = entry
    coordinator.data = snapshot
    entity = ArrLatestPosterImage(coordinator)

    async def _job(func, *args):
        return func(*args)

    entity.hass = MagicMock()
    entity.hass.async_add_executor_job = _job
    return entity


def test_added_to_hass_initializes_access_tokens() -> None:
    """async_added_to_hass must run ImageEntity.__init__ so access_tokens
    exists before the first state write (regression: AttributeError
    'ArrLatestPosterImage' object has no attribute 'access_tokens')."""
    entity = _entity(_snapshot())
    entity.hass = MagicMock()
    asyncio.run(entity.async_added_to_hass())
    assert len(entity.access_tokens) == 1


def test_async_image_returns_bytes_with_content_type() -> None:
    """async_image returns raw bytes; the content type goes to
    _attr_content_type (the 2026.x image view reads them separately)."""
    entity = _entity(_snapshot())

    async def fake_cover(media_id: int, variant: str = "poster") -> tuple[bytes, str]:
        return (b"jpeg-bytes", "image/jpeg")

    entity.coordinator.client.async_get_cover = fake_cover
    result = asyncio.run(entity.async_image())
    assert result == b"jpeg-bytes"
    assert entity._attr_content_type == "image/jpeg"


def test_async_image_falls_back_to_placeholder() -> None:
    """A failed cover fetch serves the bundled placeholder instead."""
    entity = _entity(_snapshot())

    async def failing_cover(media_id: int, variant: str = "poster"):
        raise ArrConnectionError("offline")

    entity.coordinator.client.async_get_cover = failing_cover
    result = asyncio.run(entity.async_image())
    assert result is not None
    assert b"<svg" in result
    assert entity._attr_content_type == "image/svg+xml"


def test_async_image_without_recent_items_uses_placeholder() -> None:
    """No recent items: straight to the placeholder, no cover request."""
    entity = _entity(_empty_snapshot())
    entity.coordinator.client.async_get_cover = MagicMock()
    result = asyncio.run(entity.async_image())
    entity.coordinator.client.async_get_cover.assert_not_called()
    assert entity._attr_content_type == "image/svg+xml"
    assert result is not None


def test_async_image_non_image_content_type_uses_placeholder() -> None:
    """Regression (issue #13): a 200 non-image body (proxy error page) must
    fall back to the placeholder, not poison the content type."""
    entity = _entity(_snapshot())

    async def html_cover(media_id: int, variant: str = "poster"):
        return (b"<html>login page</html>", "text/html; charset=utf-8")

    entity.coordinator.client.async_get_cover = html_cover
    result = asyncio.run(entity.async_image())
    assert result is not None
    assert b"<svg" in result
    assert entity._attr_content_type == "image/svg+xml"


def test_async_image_strips_content_type_parameters() -> None:
    """Regression (issue #13): content-type parameters are stripped."""
    entity = _entity(_snapshot())

    async def cover(media_id: int, variant: str = "poster"):
        return (b"jpeg-bytes", "image/jpeg; charset=binary")

    entity.coordinator.client.async_get_cover = cover
    result = asyncio.run(entity.async_image())
    assert result == b"jpeg-bytes"
    assert entity._attr_content_type == "image/jpeg"


def test_extra_state_attributes_scalars() -> None:
    """extra_state_attributes expose only scalar fields."""
    entity = _entity(_snapshot())
    attrs = entity.extra_state_attributes
    assert attrs == {"title": "The Test Show", "kind": KIND_SONARR, "item_id": 42}


def test_async_image_caches_per_item() -> None:
    """Regression (issue #2): repeated requests for an unchanged latest item
    must not re-fetch the cover from the Arr server."""
    entity = _entity(_snapshot(added="2026-11-20T10:00:00Z"))
    calls = 0

    async def counting_cover(media_id: int, variant: str = "poster"):
        nonlocal calls
        calls += 1
        return (b"jpeg-bytes", "image/jpeg")

    entity.coordinator.client.async_get_cover = counting_cover

    async def run() -> None:
        for _ in range(3):
            assert await entity.async_image() == b"jpeg-bytes"

    asyncio.run(run())
    assert calls == 1
    assert entity._attr_content_type == "image/jpeg"


def test_async_image_refetches_when_item_changes() -> None:
    """Regression (issue #2): a new latest item invalidates the cache."""
    entity = _entity(_snapshot(added="2026-11-20T10:00:00Z", item_id=42))
    calls = 0

    async def counting_cover(media_id: int, variant: str = "poster"):
        nonlocal calls
        calls += 1
        return (b"jpeg-bytes", "image/jpeg")

    entity.coordinator.client.async_get_cover = counting_cover

    async def run() -> None:
        await entity.async_image()
        entity.coordinator.data = _snapshot(added="2026-11-21T10:00:00Z", item_id=43)
        await entity.async_image()

    asyncio.run(run())
    assert calls == 2


def test_image_last_updated_tracks_item_added_not_poll_time() -> None:
    """Regression (issue #2): the state must not churn on every poll while
    the latest item is unchanged."""
    from custom_components.arr_studio.normalize import parse_datetime

    entity = _entity(
        _snapshot(updated_at="2026-11-23T15:00:00Z", added="2026-11-20T10:00:00Z")
    )
    first = entity.image_last_updated
    assert first == parse_datetime("2026-11-20T10:00:00Z")
    # Next poll: only updated_at changed.
    entity.coordinator.data = _snapshot(
        updated_at="2026-11-23T15:00:30Z", added="2026-11-20T10:00:00Z"
    )
    assert entity.image_last_updated == first
