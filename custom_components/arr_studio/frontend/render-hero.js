/**
 * Arr Studio frontend - hero section: eyebrow, heading, server chips, disks, stats.
 */

import { el } from "./dom.js?v=0.2.2";
import { fmtSpeed } from "./format.js?v=0.2.2";

function fmtGib(n) {
  if (n === null || n === undefined) return "—";
  const giB = n / (1024 * 1024 * 1024);
  if (giB >= 1024) return (giB / 1024).toFixed(1) + " TB";
  return giB.toFixed(0) + " GB";
}

export function renderHero(data) {
  const hero = el("section", { className: "hero" });
  hero.appendChild(el("p", { className: "hero-eyebrow" }, "Arr Studio · Live"));
  hero.appendChild(el("h1", { className: "hero-title" }, "Your library, at a glance"));

  const servers = (data && data.servers) || [];

  const chips = el("div", { className: "server-chips" });
  for (const server of servers) {
    const online = !!server.online;
    const chip = el("span", { className: "chip" + (online ? "" : " offline") });
    chip.appendChild(el("span", { className: "chip-dot" + (online ? "" : " down") }));
    const name = (server.name || server.kind || "Arr") + " " + (server.version || "").trim();
    chip.appendChild(document.createTextNode(name.trim()));
    if (online && server.speed_bps > 0) {
      chip.appendChild(document.createTextNode(" · " + fmtSpeed(server.speed_bps)));
    }
    if (!online && server.error) {
      chip.appendChild(el("span", { className: "chip-error" }, " · " + server.error));
    }
    chips.appendChild(chip);
  }
  hero.appendChild(chips);

  const disks = el("div", { className: "hero-disks" });
  for (const server of servers) {
    const disk = server.disk;
    if (!disk || !disk.total || !server.online) continue;
    const usedPct = typeof disk.used_pct === "number" ? disk.used_pct : 0;
    const meter = el("span", { className: "disk-meter" + (usedPct >= 90 ? " critical" : usedPct >= 75 ? " hot" : "") });
    meter.appendChild(document.createTextNode(server.name || server.kind));
    meter.appendChild(el("span", { className: "bar", "aria-hidden": "true" }, [
      el("span", { style: { width: Math.max(0, Math.min(100, usedPct)) + "%" } }),
    ]));
    meter.appendChild(document.createTextNode(
      usedPct.toFixed(0) + "% · " + fmtGib(disk.free) + " free"
    ));
    disks.appendChild(meter);
  }
  if (disks.children.length) {
    hero.appendChild(disks);
  }

  const totals = servers.reduce(
    (acc, s) => {
      const counts = (s && s.counts) || {};
      acc.queue += counts.queue || 0;
      acc.downloading += counts.downloading || 0;
      acc.library += counts.library || 0;
      acc.missing += counts.missing || 0;
      acc.health += counts.health || 0;
      return acc;
    },
    { queue: 0, downloading: 0, library: 0, missing: 0, health: 0 },
  );
  const stats = el("div", { className: "stats" });
  const pills = [
    ["Queue", totals.queue, ""],
    ["Downloading", totals.downloading, ""],
    ["Library", totals.library, ""],
    ["Missing", totals.missing, totals.missing > 0 ? " warn" : ""],
    ["Health", totals.health, totals.health > 0 ? " danger" : ""],
  ];
  for (const [label, value, cls] of pills) {
    const stat = el("span", { className: "stat" + cls });
    stat.appendChild(document.createTextNode(label + " "));
    stat.appendChild(el("b", {}, String(value)));
    stats.appendChild(stat);
  }
  hero.appendChild(stats);
  return hero;
}
