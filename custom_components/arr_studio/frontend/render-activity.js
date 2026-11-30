/**
 * Arr Studio frontend - activity feed rows.
 */

import { el, emptyState } from "./dom.js?v=0.2.2";
import { fmtRelative, eventLabel } from "./format.js?v=0.2.2";
import { kindIcon, svgIcon } from "./icons.js?v=0.2.2";
import { lazyCover, PLACEHOLDER_URL } from "./api.js?v=0.2.2";

export function renderActivity(items, loader, onOpen, hint) {
  if (!items.length) {
    return emptyState(
      "No recent activity",
      svgIcon("clock"),
      hint || "Grabbed and imported events will appear here.",
    );
  }
  const container = el("section", { className: "activity" });

  for (const item of items) {
    const row = el("button", {
      className: "activity-row",
      "aria-label": (item.title || "") + ", " + eventLabel(item.event),
    });
    if (item.poster) {
      const thumb = el("img", {
        className: "activity-thumb",
        alt: "",
        loading: "lazy",
        src: PLACEHOLDER_URL,
      });
      lazyCover(thumb, item.poster, loader);
      row.appendChild(thumb);
    } else {
      row.appendChild(kindIcon(item.kind));
    }
    const body = el("span", { className: "activity-body" });
    body.appendChild(el("span", { className: "activity-title" }, item.title || ""));
    body.appendChild(el("span", { className: "activity-sub" }, (item.subtitle || "") + " · " + eventLabel(item.event)));
    row.appendChild(body);
    row.appendChild(el("span", { className: "activity-date" }, fmtRelative(item.date)));
    row.addEventListener("click", () => onOpen(item));
    container.appendChild(row);
  }
  return container;
}
