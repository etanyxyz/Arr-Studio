/**
 * Arr Studio frontend - styles.
 *
 * Design tokens are driven by Home Assistant's theme CSS variables (with
 * sensible dark fallbacks) so the panel stays legible in light and dark
 * themes. Mobile layout (<= 720px) collapses the sidebar into a horizontal
 * tab/filter bar and gives the search its own full-width row.
 */

export const BASE_CSS = `
:host {
  display: block;
  width: 100%;
  height: 100%;
  color: var(--as-text);
  font-family: var(--paper-font-body1_-_font-family, Roboto, system-ui, -apple-system, sans-serif);
  font-size: 14px;
  line-height: 1.45;
  background: var(--as-bg);
  -webkit-font-smoothing: antialiased;

  --as-accent: var(--primary-color, #35c5f4);
  --as-sonarr: #35c5f4;
  --as-radarr: #ffc230;
  --as-bg: var(--primary-background-color, #0f141b);
  --as-card: var(--card-background-color, #161d26);
  --as-card-hover: var(--card-background-color, #161d26);
  --as-surface: var(--card-background-color, #161d26);
  --as-elevated: var(--card-background-color, #161d26);
  --as-text: var(--primary-text-color, #eef3f8);
  --as-muted: var(--secondary-text-color, #98a4b3);
  --as-line: var(--divider-color, rgba(140, 155, 175, 0.22));
  --as-glass: rgba(128, 142, 160, 0.10);
  --as-ok: #4caf50;
  --as-warn: #ff9800;
  --as-error: #f44336;
  --as-radius: 14px;
  --as-radius-sm: 10px;
  --as-gap: 14px;
  --as-shadow: 0 12px 30px rgba(0, 0, 0, 0.32);
  --as-ease: cubic-bezier(.2, .8, .2, 1);
}

:host, * { box-sizing: border-box; }

#root {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

/* ---------- topbar ---------- */
#topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  padding: 10px 16px;
  background: var(--as-surface);
  border-bottom: 1px solid var(--as-line);
  flex: 0 0 auto;
  position: sticky;
  top: 0;
  z-index: 5;
}
.logo {
  display: inline-flex;
  align-items: center;
  color: var(--as-accent);
  flex: 0 0 auto;
}
.logo svg { width: 24px; height: 24px; display: block; }
.topbar-title {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.01em;
  white-space: nowrap;
}
.live {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--as-ok);
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(76, 175, 80, 0.12);
  border: 1px solid rgba(76, 175, 80, 0.28);
  white-space: nowrap;
}
.live::before {
  content: "";
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  animation: as-pulse 2s ease-in-out infinite;
}
.live.warn {
  color: var(--as-warn);
  background: rgba(255, 152, 0, 0.12);
  border-color: rgba(255, 152, 0, 0.3);
}
.live:empty { display: none; }
@keyframes as-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.7); }
}
.spacer { flex: 1; }

.search-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.search-wrap {
  position: relative;
  flex: 1 1 220px;
  min-width: 0;
  max-width: 340px;
}
.search-wrap svg {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  width: 15px;
  height: 15px;
  color: var(--as-muted);
  pointer-events: none;
}
.search {
  width: 100%;
  min-height: 40px;
  padding: 8px 34px 8px 32px;
  border-radius: var(--as-radius-sm);
  border: 1px solid var(--as-line);
  background: var(--as-bg);
  color: var(--as-text);
  font: inherit;
  font-size: 13px;
  outline: none;
  transition: border-color .2s var(--as-ease), box-shadow .2s var(--as-ease);
}
.search::placeholder { color: var(--as-muted); }
.search:focus {
  border-color: var(--as-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--as-accent), transparent 78%);
}
.search-clear {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--as-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.search-clear:hover { color: var(--as-text); background: var(--as-glass); }
.search-clear[hidden] { display: none; }
.search-clear svg { position: static; transform: none; width: 14px; height: 14px; }

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 40px;
  padding: 0;
  border: none;
  border-radius: var(--as-radius-sm);
  background: transparent;
  color: var(--as-muted);
  cursor: pointer;
  transition: color .2s var(--as-ease), background .2s var(--as-ease);
}
.icon-btn:hover { color: var(--as-text); background: var(--as-glass); }
.icon-btn svg { width: 18px; height: 18px; }
.icon-btn.spinning svg { animation: as-spin 1s linear infinite; }
@keyframes as-spin { to { transform: rotate(360deg); } }
.icon-btn[aria-busy="true"] { color: var(--as-accent); pointer-events: none; }

/* ---------- main ---------- */
#main {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
}

#sidebar {
  width: 190px;
  flex: 0 0 auto;
  padding: 10px 12px;
  border-right: 1px solid var(--as-line);
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}

.tabs { display: flex; flex-direction: column; gap: 4px; }
.tab {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  text-align: left;
  padding: 8px 12px;
  border: none;
  border-radius: var(--as-radius-sm);
  background: transparent;
  color: var(--as-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background .2s var(--as-ease), color .2s var(--as-ease);
}
.tab:hover { color: var(--as-text); background: var(--as-glass); }
.tab[aria-selected="true"] {
  background: var(--as-accent);
  color: #06121a;
}
.tab[aria-selected="true"] svg { color: #06121a; }
.tab svg { width: 17px; height: 17px; flex: 0 0 auto; }

.filters { display: flex; gap: 4px; flex-wrap: wrap; }
.filter {
  min-height: 36px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--as-line);
  background: transparent;
  color: var(--as-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color .2s var(--as-ease), color .2s var(--as-ease), background .2s var(--as-ease);
}
.filter:hover { color: var(--as-text); }
.filter.active {
  border-color: var(--as-accent);
  color: var(--as-text);
  background: color-mix(in srgb, var(--as-accent), transparent 82%);
}

.sort-label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--as-muted);
}
.sort-select {
  min-height: 36px;
  padding: 6px 10px;
  border-radius: var(--as-radius-sm);
  border: 1px solid var(--as-line);
  background: var(--as-surface);
  color: var(--as-text);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  text-transform: none;
  letter-spacing: normal;
  outline: none;
  cursor: pointer;
}
.sort-select:focus { border-color: var(--as-accent); }

#content {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 14px 16px 20px;
  min-width: 0;
  scrollbar-gutter: stable;
}

/* ---------- hero ---------- */
.hero {
  background: var(--as-card);
  border: 1px solid var(--as-line);
  border-radius: var(--as-radius);
  padding: 14px 16px;
  margin-bottom: 12px;
}
.hero-eyebrow {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--as-muted);
  margin: 0 0 2px;
}
.hero-title {
  font-size: 19px;
  font-weight: 700;
  margin: 0 0 10px;
  letter-spacing: -0.01em;
}
.server-chips { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--as-glass);
  border: 1px solid var(--as-line);
  border-radius: 999px;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 500;
}
.chip.offline { opacity: 0.75; }
.chip-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--as-ok); flex: 0 0 auto; }
.chip-dot.down { background: var(--as-error); }
.chip-error { color: var(--as-error); font-size: 11px; }
.hero-disks { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-bottom: 10px; }
.disk-meter {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  color: var(--as-muted);
  min-width: 150px;
}
.disk-meter .bar {
  flex: 0 0 auto;
  width: 74px;
  height: 5px;
  border-radius: 999px;
  background: var(--as-glass);
  overflow: hidden;
}
.disk-meter .bar > span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--as-accent);
}
.disk-meter.hot .bar > span { background: var(--as-warn); }
.disk-meter.critical .bar > span { background: var(--as-error); }
.stats { display: flex; gap: 6px; flex-wrap: wrap; }
.stat {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  background: var(--as-bg);
  border: 1px solid var(--as-line);
  border-radius: var(--as-radius-sm);
  padding: 5px 10px;
  font-size: 11px;
  color: var(--as-muted);
}
.stat b { font-size: 14px; font-weight: 700; color: var(--as-text); }
.stat.warn b { color: var(--as-warn); }
.stat.danger b { color: var(--as-error); }

/* ---------- error banner ---------- */
.error-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  background: color-mix(in srgb, var(--as-error), transparent 88%);
  border: 1px solid color-mix(in srgb, var(--as-error), transparent 62%);
  border-radius: var(--as-radius-sm);
  padding: 9px 12px;
  margin-bottom: 12px;
  font-size: 12px;
}
.error-banner svg { width: 16px; height: 16px; color: var(--as-error); flex: 0 0 auto; }
.error-banner b { color: var(--as-text); }
.error-banner button {
  margin-left: auto;
  min-height: 32px;
  padding: 4px 14px;
  border-radius: var(--as-radius-sm);
  border: 1px solid color-mix(in srgb, var(--as-error), transparent 45%);
  background: color-mix(in srgb, var(--as-error), transparent 82%);
  color: var(--as-text);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

/* ---------- poster grid ---------- */
.poster-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
  gap: 12px;
}
.poster-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--as-line);
  border-radius: var(--as-radius-sm);
  background: var(--as-card);
  color: var(--as-text);
  text-align: left;
  cursor: pointer;
  font: inherit;
  transition: transform .3s var(--as-ease), border-color .25s var(--as-ease), box-shadow .3s var(--as-ease);
  animation: as-rise .45s var(--as-ease) both;
  animation-delay: calc(var(--i, 0) * 28ms);
}
.poster-card:hover {
  transform: translateY(-4px);
  border-color: color-mix(in srgb, var(--as-accent), transparent 55%);
  box-shadow: var(--as-shadow);
}
.poster-card:focus-visible {
  outline: 2px solid var(--as-accent);
  outline-offset: 2px;
}
@keyframes as-rise {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: none; }
}
.poster-wrap {
  position: relative;
  aspect-ratio: 2 / 3;
  border-radius: 8px;
  background: linear-gradient(150deg, #1c232d, #0d1218);
  overflow: hidden;
}
.poster-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.poster-wrap.no-cover {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--as-muted);
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.poster-wrap.no-cover img { display: none; }
.badge-new {
  position: absolute;
  top: 6px;
  left: 6px;
  z-index: 1;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.1em;
  padding: 3px 7px;
  border-radius: 5px;
  background: linear-gradient(135deg, #ffc230, #ff7a59);
  color: #1a1205;
}
.kind-dot {
  position: absolute;
  bottom: 6px;
  left: 6px;
  z-index: 1;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 2px solid rgba(0, 0, 0, 0.35);
}
.kind-dot.sonarr { background: var(--as-sonarr); }
.kind-dot.radarr { background: var(--as-radarr); }
.card-title {
  font-weight: 650;
  font-size: 13px;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.card-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--as-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.card-meta .card-dot {
  width: 6px; height: 6px; border-radius: 50%; flex: 0 0 auto;
}
.card-meta .card-dot.sonarr { background: var(--as-sonarr); }
.card-meta .card-dot.radarr { background: var(--as-radarr); }

/* ---------- skeleton ---------- */
.skeleton-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
  gap: 12px;
}
.skeleton-card {
  border-radius: var(--as-radius-sm);
  border: 1px solid var(--as-line);
  background: var(--as-card);
  padding: 8px;
}
.skeleton-poster {
  aspect-ratio: 2 / 3;
  border-radius: 8px;
  background: linear-gradient(90deg, var(--as-glass) 25%, color-mix(in srgb, var(--as-glass), white 12%) 40%, var(--as-glass) 60%);
  background-size: 200% 100%;
  animation: as-shimmer 1.5s infinite;
  margin-bottom: 8px;
}
.skeleton-line {
  height: 12px;
  border-radius: 4px;
  background: var(--as-glass);
  width: 80%;
}
.skeleton-line.short { width: 52%; margin-top: 6px; }
@keyframes as-shimmer {
  from { background-position: 200% 0; }
  to { background-position: -200% 0; }
}

/* ---------- queue ---------- */
.queue { display: flex; flex-direction: column; gap: 8px; }
.queue-summary { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 2px; }
.queue-chip {
  padding: 5px 11px;
  border-radius: 999px;
  background: var(--as-glass);
  border: 1px solid var(--as-line);
  font-size: 11px;
  font-weight: 600;
  color: var(--as-muted);
}
.qc-wait { color: var(--as-warn); }
.qc-import { color: var(--as-accent); }
.qc-blocked, .qc-failed { color: var(--as-error); }
.qc-done { color: var(--as-ok); }
.queue-row {
  display: flex;
  gap: 10px;
  padding: 10px;
  border: 1px solid var(--as-line);
  border-radius: var(--as-radius-sm);
  background: var(--as-card);
  cursor: pointer;
  transition: border-color .2s var(--as-ease), transform .2s var(--as-ease);
}
.queue-row:hover {
  border-color: color-mix(in srgb, var(--as-accent), transparent 55%);
  transform: translateX(2px);
}
.queue-row:focus-visible { outline: 2px solid var(--as-accent); outline-offset: 2px; }
.queue-img {
  width: 44px;
  height: 62px;
  object-fit: cover;
  border-radius: 6px;
  background: linear-gradient(150deg, #1c232d, #0d1218);
  flex: 0 0 auto;
}
.queue-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px; }
.queue-head { display: flex; gap: 10px; align-items: baseline; min-width: 0; }
.queue-title { font-weight: 650; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.queue-status { margin-left: auto; font-size: 11px; font-weight: 600; color: var(--as-muted); white-space: nowrap; flex: 0 0 auto; }
.st-wait { color: var(--as-warn); }
.st-import { color: var(--as-accent); }
.st-blocked, .st-failed { color: var(--as-error); }
.st-done { color: var(--as-ok); }
.st-other, .st-download { color: var(--as-text); }
.progress { height: 6px; border-radius: 999px; background: var(--as-glass); overflow: hidden; }
.progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--as-accent), color-mix(in srgb, var(--as-accent), white 38%));
  transition: width .5s var(--as-ease);
}
.queue-foot { display: flex; gap: 10px; font-size: 11px; color: var(--as-muted); flex-wrap: wrap; align-items: baseline; }
.queue-foot .queue-note { color: var(--as-error); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 46%; }
.queue-sub { font-size: 11px; color: var(--as-muted); margin-top: -4px; }

/* ---------- activity ---------- */
.activity { display: flex; flex-direction: column; gap: 6px; }
.activity-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 8px 10px;
  border: 1px solid var(--as-line);
  border-radius: var(--as-radius-sm);
  background: var(--as-card);
  cursor: pointer;
  transition: border-color .2s var(--as-ease);
}
.activity-row:hover { border-color: color-mix(in srgb, var(--as-accent), transparent 55%); }
.activity-row:focus-visible { outline: 2px solid var(--as-accent); outline-offset: 2px; }
.activity-row svg { width: 17px; height: 17px; color: var(--as-muted); flex: 0 0 auto; }
.activity-thumb {
  width: 34px;
  height: 51px;
  object-fit: cover;
  border-radius: var(--as-radius-sm);
  flex: 0 0 auto;
  background: linear-gradient(150deg, #2a2a2a, #171717);
}
.activity-body { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; gap: 1px; }
.activity-title { font-weight: 650; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.activity-sub { font-size: 11px; color: var(--as-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.activity-kind { font-size: 11px; color: var(--as-muted); white-space: nowrap; display: none; }
.activity-date { margin-left: auto; font-size: 11px; color: var(--as-muted); flex: 0 0 auto; white-space: nowrap; }

/* ---------- states ---------- */
.empty-state, .state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 44px 16px;
  color: var(--as-muted);
  text-align: center;
  font-size: 13px;
}
.empty-state svg, .state-box svg { width: 34px; height: 34px; color: var(--as-muted); opacity: 0.55; }
.empty-state .hint { font-size: 12px; opacity: 0.75; max-width: 320px; }
.state-box .btn, .empty-state .btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 40px;
  padding: 8px 18px;
  border-radius: var(--as-radius-sm);
  border: none;
  background: var(--as-accent);
  color: #06121a;
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}
a.btn {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 7px;
}
.btn {
  padding: 8px 16px;
  min-height: 40px;
  border-radius: var(--as-radius-sm);
  border: none;
  background: var(--as-accent);
  color: #06121a;
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}

/* ---------- footer ---------- */
#footer {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 6px 16px;
  border-top: 1px solid var(--as-line);
  background: var(--as-surface);
  font-size: 11px;
  color: var(--as-muted);
  flex: 0 0 auto;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
#footer .sep { opacity: 0.4; }
#footer .spacer { flex: 1; }
#footer .btn-plain {
  border: none;
  background: transparent;
  color: var(--as-muted);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  min-height: 32px;
}
#footer .btn-plain:hover { color: var(--as-text); background: var(--as-glass); }

/* ---------- drawer ---------- */
#drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(2, 6, 10, 0.55);
  backdrop-filter: blur(2px);
  z-index: 40;
  opacity: 1;
  transition: opacity .25s var(--as-ease);
}
#drawer-backdrop[hidden] { display: none; }
#detail-drawer {
  position: fixed;
  top: 0;
  right: 0;
  width: min(470px, 94vw);
  height: 100%;
  background: var(--as-card);
  border-left: 1px solid var(--as-line);
  box-shadow: -14px 0 44px rgba(0, 0, 0, 0.45);
  z-index: 41;
  display: flex;
  flex-direction: column;
  transform: none;
  transition: transform .3s var(--as-ease), opacity .3s var(--as-ease);
}
#detail-drawer[hidden] { display: none; }
.drawer-backdrop-click { display: contents; }
.drawer-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--as-line);
  flex: 0 0 auto;
}
.drawer-grabber {
  position: absolute;
  top: 6px;
  left: 50%;
  transform: translateX(-50%);
  width: 44px;
  height: 4px;
  border-radius: 999px;
  background: var(--as-line);
}
.drawer-close {
  margin-left: auto;
  min-width: 44px;
  min-height: 44px;
  border-radius: 10px;
}
.drawer-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 18px 18px 24px;
  min-width: 0;
}
.drawer-poster {
  position: relative;
  display: grid;
  place-items: center;
  height: 248px;
  border-radius: 12px;
  overflow: hidden;
  background: linear-gradient(160deg, #222b36, #10161e);
  border: 1px solid var(--as-line);
  margin-bottom: 16px;
}
.drawer-poster img {
  max-height: 100%;
  max-width: 62%;
  object-fit: contain;
  display: block;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.5);
}
.drawer-title { font-size: 21px; font-weight: 750; margin: 0 0 4px; letter-spacing: -0.01em; }
.drawer-sub { color: var(--as-muted); font-size: 13px; margin: 0 0 14px; }
.drawer-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 650;
  font-size: 12px;
  margin: 0 0 10px;
}
.drawer-error {
  color: var(--as-error);
  font-size: 12px;
  margin: 0 0 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(244, 67, 54, 0.1);
  border: 1px solid rgba(244, 67, 54, 0.30);
}
.drawer-tags { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 14px; }
.tag {
  background: var(--as-glass);
  border: 1px solid var(--as-line);
  border-radius: 999px;
  padding: 4px 11px;
  font-size: 11px;
  color: var(--as-muted);
}
.drawer-overview {
  font-size: 13px;
  color: var(--as-text);
  max-height: 96px;
  overflow: hidden;
  position: relative;
  margin: 0 0 6px;
  line-height: 1.55;
}
.drawer-overview.expanded { max-height: none; }
.drawer-overview.clamped::after {
  content: "";
  position: absolute;
  left: 0; right: 0; bottom: 0;
  height: 38px;
  background: linear-gradient(180deg, transparent, var(--as-card));
  pointer-events: none;
}
.drawer-more {
  border: none;
  background: transparent;
  color: var(--as-accent);
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
  padding: 4px 2px;
  margin-bottom: 12px;
}
.drawer-info {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin: 0 0 16px;
}
.drawer-info .row {
  background: var(--as-bg);
  border: 1px solid var(--as-line);
  border-radius: 9px;
  padding: 8px 10px;
}
.drawer-info .k {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--as-muted);
  display: block;
  margin-bottom: 2px;
}
.drawer-info .v { font-size: 13px; font-weight: 650; }
.drawer-footer { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.kind-chip {
  text-transform: uppercase;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.1em;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid var(--as-line);
  color: var(--as-muted);
}
.kind-chip.sonarr { color: var(--as-sonarr); border-color: color-mix(in srgb, var(--as-sonarr), transparent 60%); }
.kind-chip.radarr { color: var(--as-radarr); border-color: color-mix(in srgb, var(--as-radarr), transparent 60%); }
.drawer-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  padding: 6px 16px;
  border-radius: var(--as-radius-sm);
  background: var(--as-accent);
  color: #06121a;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  transition: filter .2s var(--as-ease), transform .2s var(--as-ease);
}
.drawer-link:hover { filter: brightness(1.08); transform: translateY(-1px); }
.drawer-link svg { width: 15px; height: 15px; }

/* ---------- toast ---------- */
.toast {
  position: fixed;
  left: 50%;
  bottom: 22px;
  transform: translateX(-50%) translateY(12px);
  z-index: 60;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border-radius: 999px;
  background: var(--as-text);
  color: var(--as-bg);
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  opacity: 0;
  pointer-events: none;
  transition: opacity .25s var(--as-ease), transform .25s var(--as-ease);
}
.toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
.toast.error { background: var(--as-error); color: #fff; }

#root.drawer-open #content { overflow: hidden; }
.queue-row { text-align: left; }

:focus-visible {
  outline: 2px solid var(--as-accent);
  outline-offset: 2px;
}

@media (max-width: 720px) {
  :host { font-size: 13.5px; }

  #topbar { padding: 8px 12px; gap: 8px 8px; }
  .topbar-title { display: none; }
  .search-row { flex: 1 0 100%; order: 5; }
  .search-wrap { max-width: none; flex: 1 1 auto; }
  .search { font-size: 15px; min-height: 44px; }

  #main { flex-direction: column; }
  #sidebar {
    width: 100%;
    flex-direction: row;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-right: none;
    border-bottom: 1px solid var(--as-line);
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
  }
  #sidebar::-webkit-scrollbar { display: none; }
  .tabs { flex-direction: row; gap: 4px; flex: 0 0 auto; }
  .tab {
    min-height: 40px;
    padding: 7px 13px;
    border-radius: 999px;
    white-space: nowrap;
    font-size: 12px;
  }
  .tab[aria-selected="true"] { background: var(--as-accent); }
  .tab svg { width: 15px; height: 15px; }
  .filters { flex: 0 0 auto; flex-wrap: nowrap; gap: 5px; }
  .filter { white-space: nowrap; min-height: 36px; }
  .sort-label { flex-direction: row; align-items: center; gap: 6px; flex: 0 0 auto; }
  .sort-select { padding: 5px 8px; min-height: 36px; font-size: 12px; max-width: 108px; }

  #content { padding: 12px 12px 16px; }
  .hero { padding: 12px 13px; margin-bottom: 10px; }
  .hero-title { font-size: 17px; margin-bottom: 8px; }
  .poster-grid, .skeleton-grid {
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: 10px;
  }
  .queue-img { width: 46px; height: 64px; }
  .queue-head { flex-wrap: wrap; gap: 4px 10px; }
  .queue-status { margin-left: 0; }
  .activity-kind { display: none; }
  .activity-date { font-size: 10px; }
  #footer { padding: 5px 12px; font-size: 10px; gap: 8px; }
  .queue-foot .queue-note { max-width: 100%; }
  .drawer-poster { height: 220px; }
}

@media (max-width: 430px) {
  .poster-grid, .skeleton-grid { grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); }
  .stats { gap: 5px; }
  .stat { padding: 4px 8px; }
  .stat b { font-size: 13px; }
  .server-chips .chip { font-size: 11px; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;
