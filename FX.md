# Mute FX — current operational record

Product state: Slop Mutter ships a 17-name cultural set: **Off, Fade, Fold, Slide, Fatality, Toasty, Bonk, Stamp, Ratio, Bruh, Yeet, Black hole, Shred, Confetti, Pop-ups, Glitch, Cyber**. The FX layer is CSS keyframes plus small DOM markers in `content.js` — there is
no particle engine, canvas choreography, flash, shake, or impact-label system in the
shipped extension. `fx-engine.js` has been removed from the repository; earlier
experimental effects are retired and archived in git history; they are not selectable,
not loaded, and not active.

Cultural direction lives in `docs/art-direction.md`. Measured X lifecycle timings live in
`docs/live-mute-findings.md`. Claims below cite files or that live capture; anything not
re-verified after the prune is marked as not proven.

---

## 1. Curated effects

`icons.js` is the single source of truth for effect names, marks, families and exit
classes (`EFFECT_MARKS`, `EFFECT_FAMILY`, `EFFECT_FX`).

| Name | Exit class | Motion | Family | Conversation flourish |
|---|---|---|---|---|
| `off` | none | no snapshot, no class, no animation; toast only | none (neutral ink) | none (`playArticleFx` returns early) |
| `fade` (default) | `xqm-fx-row` | row fade + slight lift / bottom clip; base CSS 240ms | system | smooth theme-coloured frame blink |
| `fold` | `xqm-fx-fold` | top-origin fold + clip collapse; base CSS 260ms | social | same marker, underline in social ink |
| `slide` | `xqm-fx-slide` | short left slide + fade; base CSS 220ms | cyber | same marker, underline in cyber ink |

The base CSS durations above are the defaults when `playExitFx` receives no explicit
duration. Product exits pass explicit durations that override them on the ghost:
**480ms for profile mute** and **200ms for Not interested**. `off` maps to no class and
takes no snapshot.

Conversation mute is deliberately not a removal animation: the post stays in place and
gets the shared smooth theme-coloured frame blink in section 5 for every curated
effect.

---

## 2. Live action lifecycle (measured on live X)

Source: `docs/live-mute-findings.md` (single session, Chrome logged-in, rebuilt X web app).
The capture ran with an older staged build; the recorded timings still bound the current
event-driven implementation.

| Action | Native request | Response `200` | Post in DOM | Note |
|---|---|---|---|---|
| Mute profile | `POST /1.1/mutes/users/create.json` ~+20ms | ~+405ms (322ms network) | removed ~+455–520ms | no dialog recorded; old fixed 900ms wait put toast ~470ms after removal |
| Mute conversation | `POST /1.1/mutes/conversations/create.json` ~+18ms | ~+316ms (298ms network) | **stays** | no dialog recorded |
| Not interested | not captured (monitor filter was mute-only) | — | removed ~+19ms | optimistic; no dialog/toast; likely GraphQL `NotInterested` mutation (not verified) |

Caret in the rebuilt app: `button.group.x-button.transition-colors` with
`aria-label="More"`; `content.js`'s structural selector finds it.

Implications implemented in `content.js`:

- **Profile** (default `fade`): snapshot before clicking the native menu item; hide the
  live original (`visibility: hidden`, keeping its layout space); play the exit clone
  immediately over it for 480ms, inside X's ~455–520ms removal window.
- **Not interested** (default `fade`): snapshot before click because X removes the post
  synchronously (~20ms); same hidden-original clone path with a 200ms exit.
- **Conversation**: post survives; play the smooth theme-coloured frame blink in place after the
  menu closes (with a +90ms menu-gone grace and dialog handling if one appears).

---

## 3. Exit clone lifecycle

`snapshotForExit(article)` (exposed as `window.__xqm.ghost`) returns `null` for `off` or
for a disconnected/zero-size post. Otherwise:

1. Clone the article (`cloneNode(true)`), strip `id`s and our `.xqm-actions` controls,
   and set clone buttons `tabindex="-1"`.
2. Add `.xqm-ghost`, pin it inline (`position: fixed`, `top/left/width/height` from the
   live rect, `margin: 0`, `z-index: 2147483000`), and keep it **detached** until the
   exit actually starts. A 6s safety timer removes an abandoned snapshot.
3. In `runMute`, the snapshot is taken **before** clicking the native menu item. For
   `profile` and `notinterested` with a non-`off` effect, the live original is hidden
   with `visibility: hidden` to preserve layout space, then
   `playExitFx(ghost, durationMs, verdict)` runs:
   - clone is appended to `document.body` at exit start;
   - classes `xqm-fx` + `EFFECT_FX[effect]` (`xqm-fx-row|fold|slide`) and
     `xqm-f-<family>` are added;
   - `ghost.style.animationDuration = durationMs + "ms"` overrides the CSS base duration;
   - a `.xqm-verdict.xqm-f-heat` badge is appended for non-empty `verdict`;
   - the clone is removed on its `animationend` or a `durationMs + 250ms` fallback timer.
4. `runMute` waits for X to detach the original; its `finally` block restores the hidden
   visibility if the post survived a failed path and never leaves a stray clone.
5. `off`: no snapshot, no exit classes, no animation. `runMute` waits for the native
   detach and shows the toast.
6. Reduced motion: `playExitFx` removes the ghost immediately and returns; CSS also hides
   the verdict badge. The toast remains the confirmation.

Public harness contract (used by `previews/`): `X.ghost(post)` returns a detached clone;
`X.exitFx(ghost, durationMs, verdict)` starts and cleans it up. `content.js`'s current
`__xqm.exitFx(el)` wrapper forwards only the element, so previews wrap the call and, if
the optional duration/verdict were not applied to the returned ghost, apply the product
duration and verdict badge themselves. Previews guard `ghost === null` for `off` and check
`ghost.isConnected` after `X.exitFx`.

---

## 4. Verdict stamps

The exit clone carries an editorial verdict badge, not an impact label:

- element: `<div class="xqm-verdict xqm-f-heat" aria-hidden="true">`
- text: `MUTED` for profile mute; `NOT INTERESTED` for Not interested
- placement: absolute inside the ghost, top-left (10px, 10px), rotated -3deg
- type: Impact/`Haettenschweiler`/`Arial Narrow Bold` stack, 800 11px, uppercase, 0.08em
  tracking; heat family ink and 2px border; 140ms `xqm-verdict-in`
- lifecycle: appended inside the ghost so it leaves with the row; absent for `off`;
  hidden under `prefers-reduced-motion: reduce`
- conversation mute has no verdict stamp; it uses the theme-coloured frame blink/marker instead.

---

## 5. Conversation silence (theme-coloured frame blink + underline)

`playArticleFx(article)` runs on the surviving post for any non-`off` effect:

- if `off` or the post is disconnected, it returns without touching the post;
- `fxSilence(article)` appends `.xqm-silence` over the post: a compact top-edge stamp badge:
  `--xqm-accent` (`rgb(23, 122, 190)`), a compact 24px bell-and-slash SVG badge at the top
  edge (bell pop 180ms, wave fade 140ms, slash draw 140ms with 110ms delay), and a 280ms
  fade-out; JS removes the wrapper at 300ms;
- `.xqm-muted-marker` adds a 2px top underline via `::after` (`xqm-marker` 420ms:
  grow-in, hold, fade); the class is removed at 460ms;
- the family class `xqm-f-<family>` is set for the duration so the underline uses the
  effect's family ink; dark themes add a subtle glow, light keeps a flat rule;
- no canvas, particles, flash, shake, labels, or inline-style mutation; all curated
  effects share this language.

---

## 6. Theme and family tokens

X does not follow `prefers-color-scheme`; the reader picks one of three themes in
settings. `content.js` detects the rendered body background, computes relative luminance
and stamps `data-xqm-theme` on `<html>`:

| Schema | Canvas | Relative luminance |
|---|---|---|
| light | `#ffffff` | 1.000 |
| dim | `#15202b` | 0.016 |
| black | `#000000` | 0.000 |

Seven measured families are declared in `content.css` with three tiers each
(`--xqm-effect-ink` for white/light, `--xqm-ink-dim` for dim, `--xqm-ink-black` for
black). Ratios are as recorded in the measured audit (`content.css` values):

| Family | white | dim | black |
|---|---|---|---|
| heat | `#e9543d` 3.62:1 | `#ff8f66` 7.36:1 | `#ff7043` 7.65:1 |
| acid | `#369c6b` 3.43:1 | `#86efac` 11.75:1 | `#4ade80` 12.05:1 |
| chaos | `#c565cc` 3.44:1 | `#f0abfc` 9.37:1 | `#e07ce8` 8.22:1 |
| force | `#b1822e` 3.44:1 | `#fcd34d` 11.44:1 | `#f2b134` 11.11:1 |
| social | `#cf6a89` 3.46:1 | `#fbb6ce` 9.96:1 | `#f48fb1` 9.41:1 |
| cyber | `#0891b2` 3.68:1 | `#67e8f9` 11.38:1 | `#22d3ee` 11.62:1 |
| system | `#177abe` 4.60:1 | `#7dd3fc` 9.89:1 | `#3ea6f5` 7.98:1 |

Current curated assignment: `fade` → system, `fold` → social, `slide` → cyber,
`off` → none (`--xqm-icon` neutral). Heat, acid, chaos and force remain measured tokens in
`content.css` but are not assigned to a shipped effect.

Accent: `--xqm-accent` is `rgb(23, 122, 190)` (`#177abe`, system white tier; 4.60:1 on
white), used for the toast, focus outline, theme-coloured frame blink border/text and silence slash. X's brighter blue
`rgb(29, 155, 240)` measures 3.00:1 on white and survives only as the translucent
`--xqm-accent-bright` hover wash, not for body text or the toast.

Icon marks (popup/icon grids only; `buildIcon(kind, effect, true)`) use
`.xqm-mark-in` motion with cadence 1.0x light, 0.9x dim, 0.82x black. On-post buttons call
`buildIcon(kind, effect, false)` and are monochrome silhouettes with no effect mark.

---

## 7. Accessibility

- `prefers-reduced-motion: reduce`: button/toast transitions are removed; mark motion,
  post exits, verdict badge, underline marker and silence overlay animations are disabled
  or hidden; `playExitFx` removes the ghost immediately; the toast remains as confirmation.
- `forced-colors: active`: marks reset to `CanvasText`; hover/focus outline and done state
  use `Highlight`; toast uses `Canvas`/`CanvasText`; underline and silence ring/slash use
  `Highlight`.
- Color is never the only channel: the three actions use distinct silhouettes
  (person, speech bubble, eye-with-slash), menus are X's native keyboard-reachable menus,
  and reduced motion still leaves the toast.
- On your own posts the profile and Not interested buttons are hidden; menu matching is
  English-only and reports unavailability rather than guessing.

---

## 8. Effect selection and storage

`popup.html/css/js` is the curated chooser: **Off, Fade, Fold, Slide, Fatality, Toasty, Bonk, Stamp, Ratio, Bruh, Yeet, Black hole, Shred, Confetti, Pop-ups, Glitch, Cyber**, using the same
`icons.js` mark builder (`buildIcon(kind, effect, true)`). The choice is persisted in
x.com's own `localStorage` under key `xqm:effect:v2`; the content script exposes
`xqm:get` / `xqm:set` runtime messages for open X tabs. The popup does not use extension
storage. Only curated keys are accepted by `content.js`; any older/unknown stored value is
ignored and the default `fade` applies.

Known limit: the popup asks open X tabs for the current value and pushes changes to them.
With no X tab open it says `Open x.com to pick an effect.` instead of pretending to save.

---

## 9. Proven and not proven

**Verified against current files / recorded live capture:**

- `icons.js` contains exactly the curated effect marks (`off`, `fade`, `fold`, `slide`)
  and maps them to `xqm-fx-row`, `xqm-fx-fold`, `xqm-fx-slide`, and empty for `off`.
- `content.js`, `content.css`, `icons.js`, `popup.js`, both manifests and `build.ps1` have
  no `fx-engine.js` / `__xqmFx` reference; the package file list is `icons.js`,
  `content.js`, `content.css`, `popup.html`, `popup.css`, `popup.js`, `icons/`.
- `content.js` implements the hidden-original clone path, 480ms/200ms exit overrides,
  `MUTED` / `NOT INTERESTED` verdicts, and the blink conversation marker without
  canvas/particle choreography.
- `content.css` contains the seven family tier tokens, reduced-motion and forced-colors
  guards, and curated exit/marker keyframes.
- Live lifecycle timings for profile mute, conversation mute and Not interested are
  recorded in `docs/live-mute-findings.md` (single session, Chrome, rebuilt X app).
- `node --check` passes on `content.js`, `icons.js`, `popup.js`.
- Static reference check: all relative `href`/`src` in `previews/` resolve, and no preview
  loads `fx-engine.js`.
- Headless Chrome smoke check: all five previews initialized without console errors;
  on-post silhouettes had no marks, popup marks resolved all three theme tiers, and the
  profile/Not interested exits, `off` path and conversation flourish ran through
  `__xqm.ghost` / `__xqm.exitFx` / `__xqm.playFx`.

**Not verified / open:**

- Post-prune live re-capture on x.com: profile exit clone, conversation flourish and Not
  interested exit have not been re-run live after pruning (the recorded capture used an
  older staged build); visual feel and exact timing are not yet re-confirmed live.
- A second live capture run to confirm timings and capture the Not interested network
  mutation (monitor filter was mute-only).
- Dialog confirmation flow: none appeared in the rebuilt app during capture; the code
  still handles one if X shows it, but that path is not re-verified live.
- Visual design review / pixel pass of the five updated static previews in a real browser
  window (only static and headless smoke checks were run in this pass).
- Popup visual layout in both Firefox and Chromium.

---

## 10. Known limits

1. **Chooser depends on an open X tab.** The effect lives in x.com's page `localStorage`,
   not extension storage, so there is no value to read or write with no X tab open.
2. **English-only menu matching.** If X renames an item or serves another locale, the
   extension closes the menu and shows a toast instead of clicking a wrong item.
3. **Timing depends on X's DOM removal.** Profile/Not interested exits assume X detaches
   near the recorded ~455–520ms / ~19ms windows; a fallback timeout cleans up the ghost
   and the hidden original is restored if the post survives a failed path.
4. **Off means no motion.** No snapshot, no exit classes, no flourish; only the toast.
5. **Reduced motion removes decoration.** No exit keyframes, no verdict badge, no frame
   ring/underline; toast remains.
6. **Theme thresholds are tuned to X's three canvases** (`#fff`, `#15202b`, `#000`); a new
   X canvas colour would require re-measuring and updating the threshold.
7. **Legacy stored effect names are ignored.** Only the four curated names are known, so
   an old value falls back to `fade`.
8. **Conversation theme-coloured frame blink uses accent blue**, while the underline uses the effect's
   family ink; this asymmetry is intentional (the ring is the signal layer, the underline
   carries the effect family).

---

## 11. Previews

`previews/` holds the static harness pages. They load only the repo-root
`../content.css`, `../icons.js` and `../content.js`; none loads `fx-engine.js`. Serve
with `python -m http.server 8137` from the repo root and open
`http://127.0.0.1:8137/previews/`.

| Page | Shows |
|---|---|
| `tweet-sim.html` | simulated post cluster with on-post silhouettes, popup marks in the effect picker, theme switch, conversation flourish and remove-post exits |
| `exit-preview.html` | profile (480ms, `MUTED`) and Not interested (200ms, `NOT INTERESTED`) exits across black/dim/white panes with the hidden-original clone |
| `icon-variants.html` | curated effect marks (`true`) in dark/light, optical ladder, conversation flourish and profile-no-flourish parity |
| `color-audit.html` | seven family tiers and ratios, theme luminance, curated mark grid, grayscale proof, accent/toast comparison |
| `theme-variants.html` | black/dim/white panes with popup mark strips, on-post silhouettes and conversation flourish |

Retired demo pages (standalone effect demos, old comparison sheets and single-effect
previews) have been removed so no stale preview contradicts the measured tokens.

---

## 12. References

- `docs/art-direction.md` — cultural direction, curated product set, anti-patterns and
  implementation map.
- `docs/live-mute-findings.md` — measured X action lifecycle that bounds every motion.
- `tools/x-mute-monitor.js` — read-only DevTools monitor for re-capturing lifecycle timing.
