/**
 * Arr Studio frontend - panel entry module.
 *
 * Shadow-DOM custom element; all DOM is built through el() and icons are
 * parsed with DOMParser. Data comes from the authenticated overview
 * endpoint; covers load lazily through the authenticated cover endpoint.
 */

// Sub-module imports carry the integration version as a cache-buster: HA
// serves the static path with a 31-day Cache-Control, so an unversioned
// import would keep running stale code after an update.
import { el, clear, emptyState } from "./dom.js?v=0.2.3";
import { BASE_CSS } from "./styles.js?v=0.2.3";
import { svgIcon } from "./icons.js?v=0.2.3";
import {
  coverPath,
  fetchOverview,
  getCoverObjectUrl,
  releaseCovers,
  PLACEHOLDER_URL,
} from "./api.js?v=0.2.3";
import { loadState, saveState } from "./state.js?v=0.2.3";
import { renderHero } from "./render-hero.js?v=0.2.3";
import { renderRecent } from "./render-recent.js?v=0.2.3";
import { renderQueue } from "./render-queue.js?v=0.2.3";
import { renderActivity } from "./render-activity.js?v=0.2.3";
import { fmtBytes, fmtRelative, presentQuality, eventLabel } from "./format.js?v=0.2.3";
import { queuePhase } from "./status.js?v=0.2.3";

const POLL_MS = 30000;
const TABS = [
  ["recent", "Recent", "tv"],
  ["downloads", "Downloads", "download"],
  ["activity", "Activity", "clock"],
];
const FILTERS = [
  ["all", "All"],
  ["sonarr", "Sonarr"],
  ["radarr", "Radarr"],
];
const SORT_OPTIONS = [
  ["newest", "Newest"],
  ["oldest", "Oldest"],
  ["title", "Title A–Z"],
];

class ArrStudioPanel extends HTMLElement {
  constructor() {
    super();
    this._shadow = this.attachShadow({ mode: "open" });
    this._payload = null;
    this._error = null;
    this._state = loadState();
    this._loading = false;
    this._timer = null;
    this._footerTimer = null;
    this._built = false;
    this._hass = null;
    this._searchTimer = null;
    this._toastTimer = null;
    this._lastUpdatedAt = null;
    this._tabBtns = [];
    this._kindBtns = [];
    this._lastFocused = null;
    this._onVisibility = () => {
      if (!document.hidden) this._load();
    };
    this._eventDriven = false;
    this._unsubRefresh = null;
    this._subscriptionPending = false;
    this._loadTimer = null;
    this._onHostKeydown = (event) => {
      if (event.key === "Escape") this._closeDrawer();
    };
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      this._build();
      document.addEventListener("visibilitychange", this._onVisibility);
      this.addEventListener("keydown", this._onHostKeydown);
    }
    // Disconnect clears the timers; restore them on every (re)connect so
    // the polling fallback and the footer clock survive re-attachment
    // (issue #10). A successful event subscription clears the poll timer
    // again, keeping the footer timer running.
    if (!this._timer) this._startPolling();
    this._subscribeToRefreshEvents();
    if (this._hass && !this._payload && !this._loading) {
      this._load();
    }
  }

  disconnectedCallback() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    if (this._footerTimer) {
      clearInterval(this._footerTimer);
      this._footerTimer = null;
    }
    this._teardownRefreshEvents();
    clearTimeout(this._loadTimer);
    clearTimeout(this._searchTimer);
    this._searchTimer = null;
    clearTimeout(this._toastTimer);
    this._toastTimer = null;
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.removeEventListener("keydown", this._onHostKeydown);
    releaseCovers();
    this._payload = null;
    this._closeDrawer();
  }

  set hass(value) {
    const hadHass = !!this._hass;
    this._hass = value;
    if (value && this._built && !this._eventDriven) {
      this._subscribeToRefreshEvents();
    }
    if (!value && hadHass) {
      this._teardownRefreshEvents();
      this._startPolling();
    }
    if (value && this._built && !this._payload && !this._loading) {
      this._load();
    }
  }

  /* -------------------------------------------------- structure ---------- */

  _build() {
    const shadow = this._shadow;
    shadow.appendChild(el("style", {}, BASE_CSS));

    const root = el("div", { id: "root" });
    this._root = root;

    // topbar
    const topbar = el("header", { id: "topbar" });
    const logo = el("span", { className: "logo", "aria-hidden": "true" });
    logo.appendChild(svgIcon("film"));
    topbar.appendChild(logo);
    topbar.appendChild(el("span", { className: "topbar-title" }, "Arr Studio"));
    this._live = el("span", { className: "live", "aria-live": "polite" });
    topbar.appendChild(this._live);
    topbar.appendChild(el("span", { className: "spacer" }));

    const searchRow = el("div", { className: "search-row" });
    const searchWrap = el("div", { className: "search-wrap" });
    searchWrap.appendChild(svgIcon("search"));
    this._search = el("input", {
      className: "search",
      type: "search",
      placeholder: "Search titles…",
      "aria-label": "Search titles",
      value: this._state.query,
      autocomplete: "off",
    });
    this._clearBtn = el("button", { className: "search-clear", "aria-label": "Clear search", hidden: !this._state.query });
    this._clearBtn.appendChild(svgIcon("close"));
    this._clearBtn.addEventListener("click", () => {
      this._state.query = "";
      this._search.value = "";
      this._syncClearButton();
      saveState(this._state);
      this._renderContent();
      this._search.focus();
    });
    searchWrap.appendChild(this._search);
    searchWrap.appendChild(this._clearBtn);
    searchRow.appendChild(searchWrap);
    topbar.appendChild(searchRow);

    this._refreshBtn = el("button", { className: "icon-btn", "aria-label": "Refresh now" });
    this._refreshBtn.appendChild(svgIcon("refresh"));
    this._refreshBtn.addEventListener("click", () => this._refresh());
    topbar.appendChild(this._refreshBtn);
    root.appendChild(topbar);

    // main
    const main = el("div", { id: "main" });
    const sidebar = el("nav", { id: "sidebar", "aria-label": "Panel sections" });
    const tabs = el("div", { className: "tabs", role: "tablist", "aria-label": "Sections" });
    for (const [tab, label, icon] of TABS) {
      const btn = el(
        "button",
        {
          className: "tab",
          role: "tab",
          "aria-selected": this._state.tab === tab ? "true" : "false",
          "data-tab": tab,
        },
      );
      btn.appendChild(svgIcon(icon));
      btn.appendChild(document.createTextNode(label));
      btn.addEventListener("click", () => this._onTab(tab));
      tabs.appendChild(btn);
      this._tabBtns.push(btn);
    }
    tabs.addEventListener("keydown", (event) => this._onTabKeys(event));
    sidebar.appendChild(tabs);

    const filters = el("div", { className: "filters", role: "group", "aria-label": "Filter by server" });
    for (const [kind, label] of FILTERS) {
      const btn = el(
        "button",
        {
          className: "filter" + (this._state.kind === kind ? " active" : ""),
          "aria-pressed": this._state.kind === kind ? "true" : "false",
          "data-kind": kind,
        },
        label,
      );
      btn.addEventListener("click", () => this._onKind(kind));
      filters.appendChild(btn);
      this._kindBtns.push(btn);
    }
    sidebar.appendChild(filters);

    const sortLabel = el("label", { className: "sort-label" });
    sortLabel.appendChild(document.createTextNode("Sort"));
    this._sort = el("select", { className: "sort-select", "aria-label": "Sort order" });
    for (const [value, label] of SORT_OPTIONS) {
      const opt = el("option", { value }, label);
      if (this._state.sort === value) opt.selected = true;
      this._sort.appendChild(opt);
    }
    this._sort.addEventListener("change", () => {
      this._state.sort = this._sort.value;
      saveState(this._state);
      this._renderContent();
    });
    sortLabel.appendChild(this._sort);
    sidebar.appendChild(sortLabel);
    main.appendChild(sidebar);

    this._content = el("div", { id: "content" });
    main.appendChild(this._content);
    root.appendChild(main);

    // footer
    this._footer = el("footer", { id: "footer" });
    this._footerText = el("span", { className: "updated", "aria-live": "polite" }, "—");
    this._footer.appendChild(this._footerText);
    this._footer.appendChild(el("span", { className: "sep" }, "·"));
    this._footerServers = el("span", { className: "servers" }, "");
    this._footer.appendChild(this._footerServers);
    this._footer.appendChild(el("span", { className: "spacer" }));
    this._footerRefresh = el("button", { className: "btn-plain", type: "button" }, "Refresh");
    this._footerRefresh.addEventListener("click", () => this._refresh());
    this._footer.appendChild(this._footerRefresh);
    root.appendChild(this._footer);

    // drawer + backdrop
    this._backdrop = el("div", { id: "drawer-backdrop", hidden: true });
    this._backdrop.addEventListener("click", () => this._closeDrawer());
    root.appendChild(this._backdrop);

    this._drawer = el("aside", { id: "detail-drawer", hidden: true, role: "dialog", "aria-modal": "true", "aria-label": "Item details" });
    const head = el("div", { className: "drawer-head" });
    head.appendChild(el("span", { className: "drawer-grabber" }));
    this._drawerClose = el("button", { className: "icon-btn drawer-close", "aria-label": "Close details" });
    this._drawerClose.appendChild(svgIcon("close"));
    this._drawerClose.addEventListener("click", () => this._closeDrawer());
    head.appendChild(this._drawerClose);
    this._drawer.appendChild(head);
    this._drawerBody = el("div", { className: "drawer-body" });
    this._drawer.appendChild(this._drawerBody);
    this._drawer.addEventListener("keydown", (event) => this._onDrawerKeys(event));
    root.appendChild(this._drawer);

    // toast
    this._toastEl = el("div", { className: "toast", role: "status", "aria-live": "polite" });
    root.appendChild(this._toastEl);

    shadow.appendChild(root);

    // search handling
    this._search.addEventListener("input", (event) => {
      this._state.query = event.target.value;
      this._syncClearButton();
      clearTimeout(this._searchTimer);
      this._searchTimer = setTimeout(() => {
        saveState(this._state);
        this._renderContent();
      }, 150);
    });
  }

  _syncClearButton() {
    const has = !!this._search.value;
    this._clearBtn.hidden = !has;
  }

  _onTabKeys(event) {
    const index = this._tabBtns.indexOf(event.target);
    if (index === -1) return;
    let next = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % this._tabBtns.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + this._tabBtns.length) % this._tabBtns.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = this._tabBtns.length - 1;
    if (next === null) return;
    event.preventDefault();
    this._tabBtns[next].focus();
    this._tabBtns[next].click();
  }

  _syncSidebar() {
    for (const btn of this._tabBtns) {
      btn.setAttribute("aria-selected", btn.dataset.tab === this._state.tab ? "true" : "false");
    }
    for (const btn of this._kindBtns) {
      const on = btn.dataset.kind === this._state.kind;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (this._sort.value !== this._state.sort) {
      this._sort.value = this._state.sort;
    }
  }

  /**
   * Subscribe to the backend refresh event: the panel reloads the moment a
   * refresh finishes instead of waiting for the poll interval. Falls back to
   * the interval timer when the bus subscription is unavailable.
   */
  _subscribeToRefreshEvents() {
    if (!this._hass || !this._hass.connection) return;
    if (this._unsubRefresh || this._subscriptionPending) return;
    const connection = this._hass.connection;
    if (typeof connection.subscribeEvents !== "function") return;
    this._subscriptionPending = true;
    this._subscribeSession = (async () => {
      try {
        const unsub = await connection.subscribeEvents(
          () => this._onRefreshEvent(),
          "arr_studio_updated",
        );
        // Detached while the subscription was pending: drop it immediately.
        if (!this.isConnected) {
          try {
            unsub();
          } catch (_) {}
          return;
        }
        this._unsubRefresh = unsub;
        // The backend event now drives loads; the poll is only a fallback.
        if (this._timer) {
          clearInterval(this._timer);
          this._timer = null;
        }
        this._eventDriven = true;
      } catch (err) {
        console.warn("Arr Studio: refresh event subscription failed", err);
        this._eventDriven = false;
        if (!this._timer) this._startPolling();
      } finally {
        this._subscriptionPending = false;
      }
    })();
  }

  _teardownRefreshEvents() {
    if (this._unsubRefresh) {
      try {
        this._unsubRefresh();
      } catch (_) {}
      this._unsubRefresh = null;
    }
    this._eventDriven = false;
    this._subscriptionPending = false;
  }

  _onRefreshEvent() {
    if (!this.isConnected || document.hidden) return;
    this._requestLoad();
  }

  _requestLoad() {
    clearTimeout(this._loadTimer);
    this._loadTimer = setTimeout(() => this._load(), 250);
  }

  _startPolling() {
    if (this._timer) clearInterval(this._timer);
    this._timer = setInterval(() => {
      if (!document.hidden) this._load();
    }, POLL_MS);
    if (this._footerTimer) clearInterval(this._footerTimer);
    this._footerTimer = setInterval(() => this._updateFooter(), 5000);
  }

  /* -------------------------------------------------- refresh ------------ */

  async _refresh() {
    if (!this._hass || this._loading) return;
    this._refreshBtn.setAttribute("aria-busy", "true");
    this._refreshBtn.classList.add("spinning");
    try {
      await this._hass.callService("arr_studio", "refresh", {});
      this._toast("Refreshed");
    } catch (err) {
      console.error("Arr Studio refresh failed:", err);
      this._toast("Refresh failed", true);
    } finally {
      this._refreshBtn.removeAttribute("aria-busy");
      this._refreshBtn.classList.remove("spinning");
    }
    if (!this._eventDriven) this._load();
  }

  _load(manual = false) {
    if (!this._hass || this._loading || !this.isConnected) return;
    this._loading = true;
    this._error = null;
    if (manual || !this._payload) this._renderContent();
    fetchOverview(this._hass)
      .then((payload) => {
        this._payload = payload;
        this._lastUpdatedAt = Date.now();
        this._loading = false;
        this._render(true);
      })
      .catch((err) => {
        this._loading = false;
        this._error = (err && err.message) || String(err);
        this._renderContent();
        this._setLive(null);
      });
  }

  /* -------------------------------------------------- filter/sort -------- */

  _filtered(section) {
    const items = (this._payload && this._payload[section]) || [];
    const query = this._state.query.trim().toLowerCase();
    const out = items.filter((item) => {
      if (this._state.kind !== "all" && item.kind !== this._state.kind) return false;
      if (query) {
        const hay = ((item.title || "") + " " + (item.subtitle || "")).toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
    const sort = this._state.sort;
    if (sort === "oldest") return [...out].reverse();
    if (sort === "title") {
      return [...out].sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    }
    return out;
  }

  _onTab(tab) {
    this._state.tab = tab;
    saveState(this._state);
    this._syncSidebar();
    this._renderContent();
  }

  _onKind(kind) {
    this._state.kind = kind;
    saveState(this._state);
    this._syncSidebar();
    this._renderContent();
  }

  /* -------------------------------------------------- render ------------- */

  _render() {
    if (!this._built) return;
    this._syncSidebar();
    this._renderContent();
    this._updateFooter();
  }

  _renderContent() {
    if (!this._built) return;
    this._syncSidebar();
    const content = this._content;
    clear(content);

    // full-page error state
    if (this._error) {
      const box = el("div", { className: "state-box" });
      box.appendChild(svgIcon("alert"));
      box.appendChild(el("p", {}, "The overview could not be loaded."));
      box.appendChild(el("p", { className: "hint" }, this._error));
      const retry = el("button", { className: "btn", type: "button" }, "Retry");
      retry.addEventListener("click", () => this._load(true));
      box.appendChild(retry);
      content.appendChild(box);
      this._setLive(null);
      return;
    }

    // first load / no payload
    if (!this._payload) {
      if (this._loading) {
        content.appendChild(this._skeleton());
      } else {
        const box = emptyState(
          "No servers configured",
          svgIcon("film"),
          "Add a Sonarr or Radarr server in Settings → Devices & Services to start.",
        );
        const link = el("a", { className: "btn", href: "/config/integrations/integration/arr_studio" }, "Open Arr Studio settings");
        box.appendChild(link);
        content.appendChild(box);
      }
      this._setLive(null);
      return;
    }

    content.appendChild(renderHero(this._payload));
    this._renderErrorBanner(content);

    const query = this._state.query.trim();
    const hint = query ? `No matches for “${query}”.` : null;
    const loader = (path) => getCoverObjectUrl(this._hass, path);
    const onOpen = (item) => this._openDrawer(item);
    if (this._state.tab === "recent") {
      content.appendChild(renderRecent(this._filtered("recent"), loader, onOpen, hint));
    } else if (this._state.tab === "downloads") {
      content.appendChild(renderQueue(this._filtered("queue"), loader, onOpen, hint));
    } else {
      content.appendChild(renderActivity(this._filtered("activity"), loader, onOpen, hint));
    }
    this._setLive(this._payload.servers.every((server) => server.online));
    this._updateFooter();
  }

  _skeleton() {
    const grid = el("div", { className: "skeleton-grid", "aria-hidden": "true" });
    for (let i = 0; i < 6; i++) {
      const card = el("div", { className: "skeleton-card" });
      card.appendChild(el("div", { className: "skeleton-poster" }));
      card.appendChild(el("div", { className: "skeleton-line" }));
      card.appendChild(el("div", { className: "skeleton-line short" }));
      grid.appendChild(card);
    }
    return grid;
  }

  _renderErrorBanner(content) {
    const errors = (this._payload && this._payload.errors) || [];
    for (const error of errors) {
      const banner = el("div", { className: "error-banner", role: "alert" });
      banner.appendChild(svgIcon("alert"));
      const text = el("span", {});
      text.appendChild(el("b", {}, error.name || error.kind));
      text.appendChild(document.createTextNode(" — "));
      text.appendChild(document.createTextNode(error.message || "unavailable"));
      banner.appendChild(text);
      const retry = el("button", { type: "button" }, "Retry");
      retry.addEventListener("click", () => this._refresh());
      banner.appendChild(retry);
      content.appendChild(banner);
    }
  }

  _setLive(online) {
    if (online === null) {
      this._live.textContent = "";
      this._live.classList.remove("warn");
      this._live.setAttribute("aria-hidden", "true");
      return;
    }
    this._live.removeAttribute("aria-hidden");
    this._live.textContent = online ? "Live" : "Degraded";
    this._live.classList.toggle("warn", !online);
  }

  _updateFooter() {
    if (!this._built) return;
    if (this._lastUpdatedAt) {
      this._footerText.textContent = "Updated " + fmtRelative(new Date(this._lastUpdatedAt).toISOString());
    } else {
      this._footerText.textContent = "—";
    }
    const servers = (this._payload && this._payload.servers) || [];
    const versions = servers
      .filter((s) => s.version)
      .map((s) => s.name + " " + s.version)
      .join(" · ");
    this._footerServers.textContent = versions;
  }

  _toast(text, isError = false) {
    if (!this._built) return;
    clearTimeout(this._toastTimer);
    this._toastEl.textContent = text;
    this._toastEl.classList.add("show");
    this._toastEl.classList.toggle("error", !!isError);
    this._toastTimer = setTimeout(() => this._toastEl.classList.remove("show"), 2400);
  }

  /* -------------------------------------------------- drawer ------------- */

  _openDrawer(item) {
    const body = this._drawerBody;
    clear(body);

    const wrap = el("div", { className: "drawer-poster" });
    const img = el("img", { className: "drawer-img", alt: (item.title || "") + " poster", src: PLACEHOLDER_URL });
    wrap.appendChild(img);
    body.appendChild(wrap);

    body.appendChild(el("h2", { className: "drawer-title" }, item.title || ""));
    const subParts = [];
    if (item.subtitle) subParts.push(item.subtitle);
    if (item.year && !subParts.some((s) => String(s).includes(String(item.year)))) {
      subParts.push(String(item.year));
    }
    if (subParts.length) body.appendChild(el("p", { className: "drawer-sub" }, subParts.join(" · ")));

    // queue status line
    if (item.status || item.state) {
      const info = queuePhase(item);
      body.appendChild(el("div", { className: "drawer-status st-" + info.phase }, info.label));
      if (item.error) {
        body.appendChild(el("p", { className: "drawer-error" }, item.error));
      }
    }

    // tags
    const tags = el("div", { className: "drawer-tags" });
    for (const tag of item.meta || []) {
      tags.appendChild(el("span", { className: "tag" }, tag));
    }
    if (tags.children.length) body.appendChild(tags);

    // overview (clamped)
    if (item.overview) {
      const overview = el("p", { className: "drawer-overview clamped" }, item.overview);
      body.appendChild(overview);
      const more = el("button", { className: "drawer-more", type: "button" }, "Show more");
      const toggle = () => {
        const expanded = overview.classList.toggle("expanded");
        overview.classList.toggle("clamped", !expanded);
        more.textContent = expanded ? "Show less" : "Show more";
      };
      more.addEventListener("click", toggle);
      body.appendChild(more);
    }

    // info grid
    const info = el("div", { className: "drawer-info" });
    const label = item.status || item.state ? "Queued" : item.date ? "Date" : "Added";
    const when = item.added || item.date;
    const rows = [];
    if (when) rows.push([label, fmtRelative(when)]);
    if (item.size > 0) rows.push(["Size", fmtBytes(item.size)]);
    if (item.monitored !== undefined && (item.added || item.date) && !item.status && !item.state) {
      rows.push(["Monitored", item.monitored ? "Yes" : "No"]);
    }
    const quality = presentQuality(item.quality);
    if (quality) rows.push(["Quality", quality]);
    if (item.event) rows.push(["Event", eventLabel(item.event)]);
    if (rows.length) {
      for (const [k, v] of rows) {
        const row = el("div", { className: "row" });
        row.appendChild(el("span", { className: "k" }, k));
        row.appendChild(el("span", { className: "v" }, v));
        info.appendChild(row);
      }
      body.appendChild(info);
    }

    // footer
    const footer = el("div", { className: "drawer-footer" });
    footer.appendChild(el("span", { className: "kind-chip " + (item.kind || "") }, (item.kind || "").toUpperCase()));
    if (item.web_url) {
      const link = el("a", { className: "drawer-link", href: item.web_url, target: "_blank", rel: "noopener noreferrer" });
      link.appendChild(svgIcon("external"));
      link.appendChild(document.createTextNode("Open in server"));
      footer.appendChild(link);
    }
    body.appendChild(footer);

    this._drawer.hidden = false;
    this._backdrop.hidden = false;
    this._root.classList.add("drawer-open");
    // Focus lives inside the shadow root: document.activeElement would be
    // the host element, so capture the shadow root's activeElement (issue #11).
    this._lastFocused = this._shadow.activeElement || document.activeElement;
    this._drawer.querySelector(".drawer-close").focus();

    if (this._hass) {
      const paths = [];
      if (item.fanart) paths.push(item.fanart);
      if (item.poster) paths.push(item.poster);
      // coverPath() keys off the media id; history items carry the history id,
      // so never build a fallback that could 404 on the wrong id.
      if (!paths.length && !item.event) {
        paths.push(coverPath(item, "poster"));
      }
      (async () => {
        for (const path of paths) {
          const url = await getCoverObjectUrl(this._hass, path);
          if (url) {
            img.src = url;
            return;
          }
        }
      })();
    }
  }

  _onDrawerKeys(event) {
    if (event.key === "Escape") {
      event.stopPropagation();
      this._closeDrawer();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...this._drawer.querySelectorAll("button, a[href], select, input, [tabindex]")]
      .filter((node) => !node.disabled && node.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    // Inside a shadow root document.activeElement is the host, which never
    // matches the inner controls — use the shadow root's activeElement so
    // the trap wraps correctly in both directions (issue #11).
    const active = this._shadow.activeElement || document.activeElement;
    if (event.shiftKey && (active === first || !this._drawer.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  _closeDrawer() {
    if (this._drawer.hidden) return;
    this._drawer.hidden = true;
    this._backdrop.hidden = true;
    this._root.classList.remove("drawer-open");
    clear(this._drawerBody);
    if (this._lastFocused) {
      this._lastFocused.focus();
      this._lastFocused = null;
    }
  }
}

customElements.define("arr-studio-panel", ArrStudioPanel);
