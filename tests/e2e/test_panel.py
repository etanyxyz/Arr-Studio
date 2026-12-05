"""Playwright e2e test for the Arr Studio panel.

Expects Home Assistant (seeded by tests/e2e/bootstrap.py) serving two mock
Arr servers. Reads HA_URL / CI_USER / CI_PASSWORD from the environment.
"""

from __future__ import annotations

import os

import pytest

pytest.importorskip("playwright", reason="Playwright not installed; run the e2e job in CI")
from playwright.sync_api import sync_playwright

HA_URL = os.environ.get("HA_URL", "http://127.0.0.1:8123").rstrip("/")
CI_USER = os.environ.get("CI_USER", "ciuser")
CI_PASSWORD = os.environ.get("CI_PASSWORD", "CiTestPass123!")
TIMEOUT = 30_000


@pytest.fixture(scope="session")
def panel_page():
    """Log in and navigate to the panel; yield (page, console_errors)."""
    with sync_playwright() as p:
        # Root containers (sandbox runs) need --no-sandbox for Chromium.
        launch_args = ["--no-sandbox"] if os.geteuid() == 0 else []
        browser = p.chromium.launch(args=launch_args)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()
        console_errors: list[str] = []
        page.on("console", lambda msg: console_errors.append(msg.text)
                               if msg.type == "error" else None)
        page.on("pageerror", lambda err: console_errors.append(str(err)))

        page.goto(HA_URL, wait_until="domcontentloaded", timeout=60_000)
        page.wait_for_selector("#username", state="visible", timeout=TIMEOUT)
        page.fill("#username", CI_USER)
        page.fill("#password", CI_PASSWORD)
        page.locator("mwc-button").click()
        # Post-login: the login form disappears once the dashboard loads.
        page.wait_for_selector("#username", state="hidden", timeout=TIMEOUT)
        page.goto(f"{HA_URL}/arr-studio", wait_until="domcontentloaded", timeout=60_000)
        page.wait_for_selector("arr-studio-panel", state="attached", timeout=60_000)
        yield page, console_errors
        browser.close()


def test_panel_renders(panel_page):
    page, console_errors = panel_page
    panel = page.locator("arr-studio-panel")

    assert "Arr Studio" in panel.locator(".topbar-title").inner_text()
    assert panel.locator(".hero-title").inner_text() == "Your library, at a glance"

    # Stats row shows both servers' library counts (1 fixture each).
    stat_texts = " ".join(panel.locator(".stats .stat").all_inner_texts())
    assert "Library" in stat_texts

    # Server chips for Sonarr and Radarr.
    chips = panel.locator(".server-chips .chip").all_inner_texts()
    assert any("Sonarr" in c for c in chips), chips
    assert any("Radarr" in c for c in chips), chips

    # Recent grid: one fixture item per server.
    cards = panel.locator(".poster-card")
    assert cards.count() >= 1

    # Footer shows the updated timestamp and the server versions.
    footer = panel.locator("#footer .updated").inner_text()
    assert "Updated" in footer or "just now" in footer


def test_activity_tab_renders(panel_page):
    page, console_errors = panel_page
    panel = page.locator("arr-studio-panel")
    panel.locator(".tab[data-tab=activity]").click()
    rows = panel.locator(".activity-row")
    assert rows.count() >= 1
    # A friendly event label is rendered next to the item (not the raw event name).
    sub_texts = panel.locator(".activity-sub").all_inner_texts()
    assert any("Imported" in t for t in sub_texts), sub_texts
    # History records link to library items, so thumbnails render (issue #15).
    thumbs = panel.locator(".activity-row img.activity-thumb")
    assert thumbs.count() >= 1


def test_drawer_opens_and_closes(panel_page):
    page, console_errors = panel_page
    panel = page.locator("arr-studio-panel")
    panel.locator(".tab[data-tab=recent]").click()
    panel.locator(".poster-card").first.click()

    drawer = panel.locator("#detail-drawer")
    assert drawer.is_visible()
    title = panel.locator(".drawer-title").inner_text()
    assert title.strip()
    assert panel.locator(".drawer-footer").count() == 1

    # Drawer does not leak onto the backdrop; Escape closes it.
    page.keyboard.press("Escape")
    assert not drawer.is_visible()


def test_refresh_button_fires_service_and_toast(panel_page):
    page, console_errors = panel_page
    panel = page.locator("arr-studio-panel")
    panel.locator(".icon-btn[aria-label=\"Refresh now\"]").click()
    toast = panel.locator(".toast.show")
    toast.wait_for(state="visible", timeout=TIMEOUT)
    assert "Refreshed" in toast.inner_text()


def test_no_console_errors(panel_page):
    page, console_errors = panel_page
    assert console_errors == [], console_errors


def test_timers_survive_reconnect(panel_page):
    """Regression (issue #10): after detach/re-attach the footer timer must
    run again, and either the poll fallback or the event subscription must
    be active."""
    page, console_errors = panel_page
    panel = page.locator("arr-studio-panel")
    panel.locator(".hero-title").wait_for(state="visible", timeout=TIMEOUT)

    page.locator("arr-studio-panel").evaluate(
        """el => {
            const parent = el.parentNode;
            el.remove();
            parent.appendChild(el);
        }"""
    )
    # Give the reconnected panel a moment to re-subscribe / restart timers.
    page.wait_for_timeout(1000)
    state = page.locator("arr-studio-panel").evaluate(
        """el => ({
            footerTimer: el._footerTimer !== null && el._footerTimer !== undefined,
            pollTimer: el._timer !== null && el._timer !== undefined,
            eventDriven: !!el._eventDriven,
        })"""
    )
    assert state["footerTimer"], state
    assert state["pollTimer"] or state["eventDriven"], state


def test_drawer_focus_trap_and_restore(panel_page):
    """Regression (issue #11): Tab wraps within the drawer in both directions
    and Escape returns focus to the opening card (shadow-DOM activeElement)."""
    page, console_errors = panel_page
    panel = page.locator("arr-studio-panel")
    panel.locator(".tab[data-tab=recent]").click()
    panel.locator(".poster-card").first.click()
    drawer = panel.locator("#detail-drawer")
    assert drawer.is_visible()

    def active_class():
        return page.locator("arr-studio-panel").evaluate(
            "el => el.shadowRoot.activeElement ? el.shadowRoot.activeElement.className : null"
        )

    def focus_last():
        page.locator("arr-studio-panel").evaluate(
            """el => {
                const drawer = el.shadowRoot.querySelector('#detail-drawer');
                const f = [...drawer.querySelectorAll('button, a[href]')]
                    .filter(n => n.offsetParent !== null);
                f[f.length - 1].focus();
            }"""
        )

    # Forward Tab from the last control must wrap to the first (not escape).
    focus_last()
    last_cls = active_class()
    assert last_cls, "expected a focused control inside the drawer"
    page.keyboard.press("Tab")
    assert "drawer-close" in (active_class() or ""), "Tab from last must wrap to first"

    # Shift+Tab from the last control must go to the previous one (not stay).
    focus_last()
    page.keyboard.press("Shift+Tab")
    assert active_class() != last_cls, "Shift+Tab must move to the previous control"

    # Escape closes and restores focus to the opening card.
    page.keyboard.press("Escape")
    assert not drawer.is_visible()
    assert "poster-card" in (active_class() or ""), "focus must return to the opening card"
