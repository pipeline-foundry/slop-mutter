# Mute FX — consolidation record

Branch: `feature/mute-fx` (main stays at the shipped `0.1.1`, commit `19307ed`).

This file records the FX layer as it exists now, what is measured, and what is
still open. Verified claims cite files or the live capture in
`docs/live-mute-findings.md`; everything else is marked not verified.

---

## 1. Action lifecycle (measured on live X, rebuilt web app)

Captured with `tools/x-mute-monitor.js` on `https://x.com/home` (Chrome,
logged-in session):

| Action | Native request | Response `200` | Post in DOM | Note |
|---|---|---|---|---|
| Mute profile | `POST /1.1/mutes/users/create.json` at ~+20ms | ~+405ms (322ms network) | removed ~+455–520ms | no dialog recorded; old 900ms wait put toast at ~+994ms, ~470ms after removal |
| Mute conversation | `POST /1.1/mutes/conversations/create.json` at ~+18ms | ~+316ms (298ms network) | **stays** | no dialog recorded |
| Not interested | not captured (monitor filter was mute-only) | — | removed ~+19ms | optimistic; no dialog/toast recorded; native menu item text `Not interested in this post` |

Caret in the rebuilt app: `button.group.x-button.transition-colors` with
`aria-label="More"`. The structural selector in `content.js` finds it.

`runMute(button, kind, article)` now drives FX from these boundaries:

- **profile** (and any future action that removes the post): clone the article
  before clicking, click the native item, wait for the article to detach
  (700ms bounded fallback), then append the clone at its saved rect and play
  the exit.
- **notinterested**: same detached-clone path, no dialog wait, 350ms fallback.
- **conversation**: the post survives; click the native item, wait for the menu
  to close (+120ms grace, still handles a confirmation dialog if one ever
  appears), then play the relative/light flourish on the live post.

The clone is not appended during the wait; it appears only when the exit
starts, so it cannot freeze over the live post.

---

## 2. Effects: 21 names (20 effects + off), 12 visual classes

Effect names are user-facing; visual families are what the CSS implements.
Several effects deliberately share a visual.

| Visual class | Effects |
|---|---|
| `xqm-fx-char` | burn, toasty |
| `xqm-fx-dissolve` | acid, ash, dissolve |
| `xqm-fx-blast` | explode, popups |
| `xqm-fx-collapse` | fatality, blackhole |
| `xqm-fx-shred` | shred |
| `xqm-fx-launch` | yeet |
| `xqm-fx-party` | confetti |
| `xqm-fx-stamp` | bonk, stamp |
| `xqm-fx-soft` | ratio, bruh |
| `xqm-fx-glitch` | skillissue, glitch |
| `xqm-fx-drop` | gravity |
| `xqm-fx-cyber` | cyber |

`off` maps to no class at all: no snapshot is taken and no animation runs.

The live-post (conversation) path uses the light flavour: a short debris burst
plus `fxSilence` (bell + slash) and a temporary marker; no whole-post takeover.

---

## 3. Colour: six families + fallback, measured

X ships **three** background schemas and does not follow
`prefers-color-scheme`; the reader picks one in settings. `detectTheme()`
reads the rendered canvas and stamps `data-xqm-theme` on `<html>`.

| Schema | Canvas | Relative luminance |
|---|---|---|
| light | `#ffffff` | 1.000 |
| dim | `#15202b` | 0.016 |
| black | `#000000` | 0.000 |

Six colour families are assigned to effects (plus `none` for `off`; `system`
is only a code fallback and is not assigned to any effect):

| Family | white | dim | black |
|---|---|---|---|
| heat | `#e9543d` 3.62 | `#ff8f66` 7.36 | `#ff7043` 7.65 |
| acid | `#369c6b` 3.43 | `#86efac` 11.75 | `#4ade80` 12.05 |
| chaos | `#c565cc` 3.44 | `#f0abfc` 9.37 | `#e07ce8` 8.22 |
| force | `#b1822e` 3.44 | `#fcd34d` 11.44 | `#f2b134` 11.11 |
| social | `#cf6a89` 3.46 | `#fbb6ce` 9.96 | `#f48fb1` 9.41 |
| cyber | `#0891b2` 3.68 | `#67e8f9` 11.38 | `#22d3ee` 11.62 |

`system` fallback token: `#177abe` (4.60 white) / `#7dd3fc` (9.89 dim) /
`#3ea6f5` (7.98 black). The toast uses `rgb(23,122,190)`, not X's
`rgb(29,155,240)` (which measures 3.00:1 on white and fails the 4.5:1 body-text
floor).

Icon motion cadence varies by schema: 1.0x white, 0.9x dim, 0.82x black.

---

## 4. Icon glyphs

- 24x24 integer grid, uniform 1.8 stroke, 2px safe padding.
- Base silhouettes: person (profile), speech bubble (conversation), eye-with-
  slash (not interested); check for the done state.
- Only the 10x10 effect mark is tinted; silhouette keeps inherits neutral ink.
- Marks built with DOM APIs (`createElementNS`), never `innerHTML`.
- Standalone glitch loop runs on every button glyph, staggered per button.
- Chromatic fringe on the two dark schemas only.

---

## 5. Accessibility

- `prefers-reduced-motion: reduce` drops all motion and the fringe; the toast
  remains as confirmation.
- `forced-colors: active` resets marks to `CanvasText` and toast to system
  colours.
- Colour is never the only channel: distinct silhouettes and motion families;
  menus are native and keyboard-reachable.

---

## 6. Effect selection

`popup.html/css/js` is an effect chooser for all 21 names (including Off),
using the same glyph builder and tables from `icons.js`. The active choice is
persisted in x.com's `localStorage` key `xqm:effect:v1`; the content script
exposes `xqm:get` / `xqm:set` runtime messages for open X tabs. The popup does
not use extension storage.

Known limitation: the chooser works only while at least one X tab is open, so
the status line says so plainly when none is open.

---

## 7. Proven, and not proven

**Verified against files / live capture:**

- 21 effect names load; `__xqm` exposes buildIcon / setEffect / playFx / ghost /
  exitFx / effects / active / decode / killFx.
- Glyph tables resolve per-effect marks and family colours; all marks built with
  DOM APIs.
- Theme detection, measured colour tokens, reduced-motion and forced-colors
  rules present in `content.css`.
- Syntax: `node --check` clean on `content.js`, `icons.js`, `fx-engine.js`,
  `popup.js`; `build.ps1` produces both zips.
- Live lifecycle timing for profile mute, conversation mute, and Not interested
  (single session, Chrome, rebuilt X app) recorded in
  `docs/live-mute-findings.md`.
- Three-button injection observed live on x.com after build.

**Not verified / open:**

- Full FX animation feel on live X after the timing rewrite (profile exit clone,
  conversation flourish, Not interested exit) — not yet re-run live.
- A second live capture run to confirm timings and capture the Not interested
  network mutation.
- Dialog confirmation flow: none appeared in the rebuilt app during capture;
  the code still detects/handles one if X shows it (e.g., classic layout or
  other settings).
- Remaining effects' exit classes are wired but not individually measured.
- Popup visual layout/CSS import behavior in both browsers.

---

## 8. Known defects / next work

1. **Animation quality is still open.** The 21-effect set is loud and
   inconsistent; timing is fixed, but the design direction (calm row removal +
   subtle conversation marker vs. current pyrotechnics) has not been chosen.
2. **Dead demo-port leftovers** (candidates for removal during the animation
   pass): `fxJojo`, `fxRgbSplit`, `fxImpactFrame`, `emitStampText`, and unused
   `LABELS` entries other than `cyber`; `fxDecode` is only reachable through
   `window.__xqm.decode`.
3. `playChoreo` still carries demo-era per-effect inline style mutation and a
   2800ms restore timer; exits currently rest on `xqm-fx-*` CSS plus particles.
4. `popup.css` imports the whole `content.css`; fine while the popup reuses mark
   styles, but couples popup layout to page stylesheet rules.

---

## 9. Previews

`previews/` holds the harness pages. They load the real `content.js`,
`content.css`, `icons.js`, `fx-engine.js` from the repo root via `../`, so they
cannot drift.

| Page | Shows |
|---|---|
| `mute-window-animations.html` | effect inventory, both paths playable |
| `color-audit.html` | colour families, measured ratios, grayscale proof |
| `cyber-preview.html` | cyber at real and enlarged size, three schemas |
| `exit-preview.html` | profile exits, post deleted then clone animates |
| `theme-variants.html` | the three schemas side by side |
| `icon-variants.html` | all effect glyphs, light and dark |
| `icons-compare.html` | shipped 0.1.1 glyphs vs the new ones |
| `tweet-sim.html` | simulated post with button cluster |
| `burnout-demo.html` | original standalone FX demo (20 effects, canvas + Web Audio) |

Serve with `python -m http.server 8137` from the repo root; use
`http://127.0.0.1:8137/previews/`.
