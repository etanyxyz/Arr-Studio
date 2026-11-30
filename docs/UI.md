# Arr Studio UI Design

## Design Tokens

- **Theme-aware**: the panel reads HA theme CSS variables (`--primary-background-color`,
  `--card-background-color`, `--primary-text-color`, `--secondary-text-color`,
  `--divider-color`) and falls back to dark palette values when they are absent,
  so it works in light and dark Home Assistant themes.
- **Accent**: green (#4caf50) for successes; warning (#ff9800); error (#f44336)
- **Spacing**: 8px base

## Components

### Topbar
- Logo mark (left)
- "Arr Studio" title (center)
- Live indicator (right)
- Search input (right)
- Refresh button (right)

### Sidebar / Topbar
- Desktop: left sidebar with tabs (Recent, Downloads, Activity), filters (All, Sonarr,
  Radarr) and an A-Z / Z-A sort; topbar keeps title and refresh.
- Mobile (≤720px): the sidebar collapses into a single horizontal, scrollable bar
  (tabs + filters + sort) with 44px touch targets; the topbar keeps the title and
  refresh; search moves to its own full-width row below the topbar.
- Content area: poster grid, detail drawer

### Poster Grid
- Auto-fill minmax(160px, 1fr)
- Gap: 18px
- Skeleton loading state
- Error state with retry

### Queue Rows
- Poster thumbnail (left), title and phase badge (right)
- Phase badge: download (muted), waiting for import (warning), importing
  (primary), import blocked / failed (error), imported (accent)
- Progress bar, footer with size left, speed, ETA
- Summary chips above the rows when items wait for or block import
- Error note on blocked or failed rows when the server reports one

### Activity Feed
- One row per recorded event: poster thumbnail (resolved from the library
  snapshot) or kind icon, title, subtitle, friendly event label
  (`grabbed` → "Grabbed", `downloadFolderImported` → "Imported", …; unknown
  events keep the raw name), relative date
- Rows open the same detail drawer as library and queue items, with the
  "Open in server" link when the event's media resolves to a library entry

### Detail Drawer
- Close button (top-right); backdrop click and ESC close (keyboard + scroll lock)
- Metadata: title, subtitle, year, quality, monitored state, added time
- Image: poster or fanart (rendered via blob URL from the proxied cover view)
- Optional "Open in server" link to the item's Sonarr/Radarr web page
  (`/series/<slug>` for Sonarr, `/movie/<slug>` for Radarr)

## Visual Style

- Dark theme with blurred background
- Gradient overlay on hero section
- Paper-like card design
- Smooth animations
