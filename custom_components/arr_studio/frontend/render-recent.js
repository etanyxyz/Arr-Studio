/**
 * Arr Studio frontend - recent additions poster grid.
 */

import { el, emptyState } from "./dom.js?v=0.2.0";
import { fmtRelative, presentQuality } from "./format.js?v=0.2.0";
import { lazyCover, PLACEHOLDER_URL } from "./api.js?v=0.2.0";
import { svgIcon } from "./icons.js?v=0.2.0";

const NEW_WINDOW_MS = 48 * 60 * 60 * 1000;

function isNew(added) {
  if (!added) return false;
  const t = new Date(added).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t < NEW_WINDOW_MS;
}

export function renderRecent(items, loader, onOpen, hint) {
  if (!items.length) {
    return emptyState(
      "No recent additions",
      svgIcon("tv"),
      hint || "Newest additions will appear here within 30 seconds.",
    );
  }
  const container = el("section", { className: "recent" });
  const grid = el("div", { className: "poster-grid" });

  items.forEach((item, index) => {
    const card = el("button", {
      className: "poster-card",
      "aria-label": (item.title || "") + (item.subtitle ? ", " + item.subtitle : ""),
      style: { "--i": String(index) },
    });
    const wrap = el("div", { className: "poster-wrap" });
    const img = el("img", { className: "poster-img", alt: "", src: PLACEHOLDER_URL });
    wrap.appendChild(img);
    if (item.poster) {
      lazyCover(img, item.poster, loader);
    } else {
      wrap.classList.add("no-cover");
      wrap.appendChild(document.createTextNode("no cover"));
    }
    if (isNew(item.added)) {
      wrap.appendChild(el("span", { className: "badge-new" }, "NEW"));
    }
    wrap.appendChild(el("span", { className: "kind-dot " + (item.kind || "") }));

    const title = el("div", { className: "card-title" }, item.title || "");
    const meta = el("div", { className: "card-meta" });
    meta.appendChild(el("span", { className: "card-dot " + (item.kind || ""), "aria-hidden": "true" }));
    meta.appendChild(document.createTextNode(
      (item.kind || "").toUpperCase() + (item.added ? " · " + fmtRelative(item.added) : ""),
    ));
    const quality = presentQuality(item.quality);
    if (quality) {
      meta.appendChild(document.createTextNode(" · " + quality));
    }

    card.appendChild(wrap);
    card.appendChild(title);
    card.appendChild(meta);
    card.addEventListener("click", () => onOpen(item));
    grid.appendChild(card);
  });
  container.appendChild(grid);
  return container;
}
