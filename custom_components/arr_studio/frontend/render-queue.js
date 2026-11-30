/**
 * Arr Studio frontend - active download rows.
 */

import { el, emptyState } from "./dom.js?v=0.2.1";
import { fmtBytes, fmtEta, fmtSpeed, pct } from "./format.js?v=0.2.1";
import { lazyCover, PLACEHOLDER_URL } from "./api.js?v=0.2.1";
import { queuePhase } from "./status.js?v=0.2.1";
import { svgIcon } from "./icons.js?v=0.2.1";

// Phases worth summarising above the rows (downloading is the default state).
const SUMMARY_PHASES = [
  ["blocked", "import blocked"],
  ["failed", "failed"],
  ["wait", "waiting for import"],
  ["import", "importing"],
  ["done", "imported"],
];

export function renderQueue(items, loader, onOpen, hint) {
  if (!items.length) {
    return emptyState(
      "Nothing downloading",
      svgIcon("download"),
      hint || "Active downloads and imports will appear here.",
    );
  }
  const container = el("section", { className: "queue" });

  const rows = items.map((item) => ({ item, info: queuePhase(item) }));
  const counts = rows.reduce(
    (acc, row) => {
      acc[row.info.phase] = (acc[row.info.phase] || 0) + 1;
      return acc;
    },
    {},
  );
  const summary = el("div", { className: "queue-summary" });
  for (const [phase, label] of SUMMARY_PHASES) {
    if (!counts[phase]) continue;
    summary.appendChild(
      el("span", { className: "queue-chip qc-" + phase }, counts[phase] + " " + label),
    );
  }
  if (summary.children.length) {
    container.appendChild(summary);
  }

  for (const { item, info } of rows) {
    const row = el("button", {
      className: "queue-row",
      "aria-label": (item.title || "") + (item.subtitle ? ", " + item.subtitle : "") + ", " + info.label,
    });
    const img = el("img", { className: "queue-img", alt: "", src: PLACEHOLDER_URL });
    if (item.poster) {
      lazyCover(img, item.poster, loader);
    }
    const body = el("div", { className: "queue-body" });
    const head = el("div", { className: "queue-head" });
    head.appendChild(el("span", { className: "queue-title" }, item.title || ""));
    head.appendChild(el("span", { className: "queue-status st-" + info.phase }, info.label));

    const sub = item.subtitle ? el("span", { className: "queue-sub" }, item.subtitle) : null;

    const bar = el("div", { className: "progress", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pct(item.progress)) });
    bar.appendChild(
      el("div", { className: "progress-fill", style: { width: pct(item.progress) + "%" } }),
    );

    const foot = el("div", { className: "queue-foot" });
    foot.appendChild(el("span", {}, fmtBytes(item.size_left) + " left"));
    foot.appendChild(el("span", {}, fmtSpeed(item.speed_bps)));
    foot.appendChild(el("span", {}, "ETA " + fmtEta(item.eta_seconds)));
    if ((info.phase === "blocked" || info.phase === "failed") && item.error) {
      foot.appendChild(el("span", { className: "queue-note" }, item.error));
    }

    body.appendChild(head);
    if (sub) body.appendChild(sub);
    body.appendChild(bar);
    body.appendChild(foot);
    row.appendChild(img);
    row.appendChild(body);
    row.addEventListener("click", () => onOpen(item));
    container.appendChild(row);
  }
  return container;
}
