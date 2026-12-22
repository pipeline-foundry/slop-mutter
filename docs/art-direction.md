# Slop Mutter — Art Direction

Status: consolidated direction for the 0.2.x UI and motion work. The product
ships a 17-name cultural set (Off, Fade default, Fold, Slide); earlier
experimental effects and demo pages are archived in git history only.

## Thesis — The Feed Tribunal

Slop Mutter is a deadpan verdict machine operating on someone else's timeline.
AI slop is not answered with more slop: the extension gives the reader the
small, decisive authority of an editor removing a row from the page.

The cultural register is **internet-vernacular + editorial stamp**, not
corporate SaaS minimalism and not anime fireworks.

## Cultural layers

### 1. Verdict layer (core, on-post)

The removal acts borrow the cultural grammar of decisive game/internet verdicts
(`YOU DIED`, `WASTED`, `FINISH HIM`, `TO BE CONTINUED`) and translate it into
an **editor's stamp / redaction mark**:

- short, top-anchored, readable at the post header before the row leaves;
- the motion is a cut/fold/slide inside X's real action window;
- the stamp is the punctuation, not an explosion.

Per action:
- **Profile mute** -> stamped `MUTED` verdict on the exiting row.
- **Not interested** -> stamped `NOT INTERESTED` verdict, quick dismissal.
- **Conversation mute** -> a quiet hush, not a joke: compact HUSHED stamp badge (bell/slash + label) + top underline marker.

### 2. Old-web layer (chrome, toasts)

Windows-95 error stacks, confirmation prompts, and dry system copy
(`Something went wrong. Try muting it again.`) are part of the project's joke
about broken feeds. Keep this layer in popup copy, toasts, and archived
experiments — not as constant skeuomorphic noise over X.

### 3. Archived timeline-slang layer (not shipped)

Earlier experiments borrowed arcade and timeline slang as optional effects.
That layer is retired and archived in git history; it is not part of the
curated product, picker, or on-post controls.

### 4. Signal layer (conversation hush)

A muted conversation is a closed channel: thin frame, slash, terminal microcopy.

## Voice and tone

- Deadpan, dry, editorial; anti-slop with a straight face.
- No AI-slop aesthetics: no purple gradients, sparkle emoji, neon brains, or
  generic glassmorphism.
- The reader is an editor shaping the feed, not a gamer blowing things up.

## Visual grammar

- **Top-anchored:** verdicts and overlays attach near the post header and never
  center vertically on a long post.
- **Type trio already in the codebase:** Impact/slab for arcade stamp, serif
  `souls` for finality, terminal mono for signal/status. Use one voice at a
  time per mode.
- **Ink palette:** neutral ink/paper base + measured stamp red (`heat` family)
  + audited terminal blue (`rgb(23,122,190)`). The other measured family
  colours stay available as tokens for the curated assignments and popup
  marks, not as an on-post rainbow.
- **Controls:** monochrome, neutral ink, 24px grid, 1.8 stroke, crisp
  hover/active/focus-visible states; no perpetual icon animation or chromatic
  fringe on the core controls. On-post controls are silhouettes
  (`buildIcon(kind, effect, false)`) with no effect mark; effect marks appear
  only in the popup and icon grids (`buildIcon(kind, effect, true)`).
- **Motion as cut:** short exits inside X's natural window (profile ~480ms,
  Not interested ~200ms, conversation ~280ms ring + ~420ms underline marker);
  reduced motion removes transforms/animations and keeps the confirmation
  toast.

## Curated product set

The product ships four calm motion primitives; the earlier louder experimental
set is retired and archived in git history only and is not in the tables,
picker, or previews.

| Name | Motion | Verdict / behaviour |
|---|---|---|
| `fade` (default) | row fade + slight lift and clip collapse | shared stamped verdict |
| `fold` | top-origin fold + clip collapse | shared stamped verdict |
| `slide` | short left slide + fade | shared stamped verdict |
| `off` | no snapshot, no animation | no motion; toast only |

Conversation mute uses the same HUSHED-badge/underline language for all
curated effects and adds no canvas debris.

## Anti-patterns (reject)

- Particle explosions, flash frames, camera shake, and stuttering loops as the
  default response to muting.
- Re-introducing retired experimental effects from the archived history as
  defaults, picker choices, or preview inventory.
- Rainbow family colours on every post header.
- Centered overlays that disappear below the fold on long posts.
- Perpetual bouncing, shimmering, or glitchy icons on core controls.
- Corporate SaaS chrome, gradient pills, or AI-slop pastel ornament.
- Effect marks on on-post buttons; marks belong to the popup/grid, silhouettes
  belong to the timeline.
- Leaving stale preview pages that contradict the measured CSS values.

## Implementation map

- `content.css` — seven measured family tiers (`--xqm-effect-ink`,
  `--xqm-ink-dim`, `--xqm-ink-black`), `xqm-fx-row` / `xqm-fx-fold` /
  `xqm-fx-slide` exits, `.xqm-ghost`, `.xqm-verdict` stamp, `.xqm-muted-marker`
  top underline, `.xqm-silence` HUSHED stamp badge (bell/slash + label), plus
  reduced-motion and forced-colors guards.
- `icons.js` — 24px glyph grid, 1.8 stroke, curated effect marks
  (`off`, `fade`, `fold`, `slide`) and family/motion tables; `buildIcon(kind,
  effect, includeMark)` returns a monochrome silhouette when `includeMark` is
  `false` (on-post) and the tinted mark when `true` (popup/icon grids).
- `content.js` — self-contained content script with no `fx-engine.js` or
  canvas/particle layer: hidden-original clone exits (480ms profile `MUTED`,
  200ms Not interested `NOT INTERESTED`), conversation HUSHED-badge flourish,
  theme detection, and `xqm:get` / `xqm:set` messages for the `xqm:effect:v2`
  localStorage value.
- `popup.*` — curated 17-effect cultural list chooser using `buildIcon(..., true)`;
  dual-cue active state; tactile button states; no extension storage.
- `FX.md` — operational FX record: curated effects, clone lifecycle/timing,
  verdict stamps, conversation silence, theme/family tokens, reduced-motion,
  proven/not-proven, limits and previews list.
- `docs/live-mute-findings.md` — measured X action lifecycle that bounds every
  motion.
- `previews/` — five static harness pages (`tweet-sim.html`,
  `exit-preview.html`, `icon-variants.html`, `color-audit.html`,
  `theme-variants.html`) that load only `../content.css`, `../icons.js` and
  `../content.js`; no `fx-engine.js`.
