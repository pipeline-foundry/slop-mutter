# Slop Mutter — Art Direction

Status: consolidated direction for the 0.2.x UI and motion work.

## Thesis — The Feed Tribunal

Slop Mutter is a deadpan verdict machine operating on someone else's timeline.
AI slop is not answered with more slop: the extension gives the reader the
small, decisive authority of an editor removing a row from the page.

The cultural register is **internet-vernacular + editorial stamp**, not
corporate SaaS minimalism and not anime fireworks.

## Cultural layers

### 1. Verdict layer (core, on-post)

The removal acts borrow the cultural grammar of decisive game/internet verdicts
(`YOU DIED`, `WASTED`, `FATALITY`, `FINISH HIM`, `TO BE CONTINUED`) and
translate it into an **editor's stamp / redaction mark**:

- short, top-anchored, readable at the post header before the row leaves;
- the motion is a cut/fold/slide inside X's real action window;
- the stamp is the punctuation, not an explosion.

Per action:
- **Profile mute** -> stamped `MUTED` verdict on the exiting row.
- **Not interested** -> stamped `NOT INTERESTED` verdict, quick dismissal.
- **Conversation mute** -> a quiet hush, not a joke: thin frame ring + compact
  bell/slash badge + top underline marker.

### 2. Old-web layer (chrome, toasts, optional modes)

Windows-95 error stacks, confirmation prompts, and dry system copy
(`Something went wrong. Try muting it again.`) are part of the project's
joke about broken feeds. Keep this layer in popup copy, toasts, and optional
legacy modes — not as constant skeuomorphic noise over X.

### 3. Timeline-slang layer (optional modes)

`RATIO'D`, `BRUH`, `SKILL ISSUE`, `BONK`, `YEET`, `TOASTY!`, `SIGNAL LOST` are
timeline vernacular. They belong to optional modes and the preview inventory;
the default product set stays dry.

### 4. Signal layer (conversation / cyber)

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
  colours stay available for optional mode accents and popup chips, not as an
  on-post rainbow.
- **Controls:** monochrome, neutral ink, 24px grid, 1.8 stroke, crisp
  hover/active/focus-visible states; no perpetual icon animation or chromatic
  fringe on the core controls.
- **Motion as cut:** short exits inside X's natural window (profile ~480ms,
  Not interested ~200ms, conversation ~280ms ring + ~420ms marker); reduced
  motion removes transforms/particles and keeps the confirmation toast.

## Curated product set

The picker exposes four calm motion primitives (legacy louder effects remain
in the tables/previews until retired):

| Name | Motion | Verdict / behaviour |
|---|---|---|
| `fade` (default) | row fade + slight lift | shared stamped verdict |
| `fold` | top-origin fold + clip collapse | shared stamped verdict |
| `slide` | short left slide + fade | shared stamped verdict |
| `off` | no animation | no snapshot / no motion |

Conversation mute uses the same frame-ring/badge/underline language for all
curated effects and adds no canvas debris.

## Anti-patterns (reject)

- Particle explosions, flash frames, camera shake, and glitch loops as the
  default response to muting.
- Rainbow family colours on every post header.
- Centered overlays that disappear below the fold on long posts.
- Perpetual bouncing, shimmering, or glitchy icons on core controls.
- Corporate SaaS chrome, gradient pills, or AI-slop pastel ornament.
- Leaving stale preview pages that contradict the measured CSS values.

## Implementation map

- `content.css` — families/tokens, row exits, frame ring (`xqm-silence`),
  underline marker, verdict stamp, reduced-motion/forced-colors guards.
- `icons.js` — 24px glyph grid, curated marks, neutrals; popup preview shows
  the effect identity, on-post buttons stay legible.
- `popup.*` — curated picker, dual-cue active state, tactile button states.
- `FX.md` — operational FX record and live timing measurements.
- `docs/live-mute-findings.md` — measured X lifecycle that bounds every motion.
