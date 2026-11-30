/**
 * Arr Studio frontend - persisted panel state (tab, filter, query, sort).
 */

const STORAGE_KEY = "arr_studio_state";

const TABS = ["recent", "downloads", "activity"];
const KINDS = ["all", "sonarr", "radarr"];
const SORTS = ["newest", "oldest", "title"];

const DEFAULTS = { tab: "recent", kind: "all", query: "", sort: "newest" };

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw);
    return {
      tab: TABS.includes(parsed.tab) ? parsed.tab : DEFAULTS.tab,
      kind: KINDS.includes(parsed.kind) ? parsed.kind : DEFAULTS.kind,
      query: typeof parsed.query === "string" ? parsed.query : "",
      sort: SORTS.includes(parsed.sort) ? parsed.sort : DEFAULTS.sort,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable (private mode); panel still works in-memory.
  }
}
