# Research brief: cultural/social direction for Slop Mutter

- Status: `[VERIFIED-BRIEF]` (external sources fetched and read on 2026-12-22; internal timings from `docs/live-mute-findings.md` and `content.css`)

## Queries / Sub-questions

- **Q1 (Authoritative / cultural meaning):** What does "slop" / "AI slop" mean in current English usage, and what cultural register does the word carry? (Angle a: dictionary/linguistic authority; Angle d: failure modes such as moral panic or preachy AI framing.)
- **Q2 (Audience / social behaviour):** How do everyday users experience, contest and talk about AI slop on social feeds, and where does user-side curation (mute / not interested) fit? (Angle b: user-centred empirical study; Angle c: quantified corpus/themes.)
- **Q3 (Platform context):** What platform dynamic makes user-side control meaningful, and what should the product avoid claiming to fix? (Angle b: practitioner theory; Angle d: platform-decay anti-patterns.)
- **Q4 (Motion / interface thresholds):** What durations, easings and accessibility floors make feedback transitions feel brief, natural and unobtrusive rather than slow or theatrical? (Angle a: Apple HIG + Material tokens + WCAG 2.2; Angle c: exact ms / bezier / ratio values.)
- **Q5 (Copy / voice):** What should UI microcopy and verdicts sound like to match the cultural register without hype or filler? (Angle a/b: developer-copy and brand voice constraints; Angle d: banned filler lexicon.)

## Sources / References

- [S1] American Dialect Society, "2025 Word of the Year Is 'Slop'", 9 Jan 2026 — URL: https://www.americandialect.org/2025-word-of-the-year (Tier 1 linguistic authority; fetched)
- [S2] Li, Z. & Banks, J., "Defective, Amplified, Contested: Folk Conceptualizations of AI Slop", arXiv:2610.14231v1 [cs.CY], 9 Oct 2026 — URL: https://arxiv.org/abs/2610.14231 (Tier 1 empirical study; HTML fetched)
- [S3] Cory Doctorow, "Pluralistic: Tiktok's enshittification", 21 Jan 2023 — URL: https://pluralistic.net/2023/01/21/potemkin-ai/ (Tier 2 practitioner theory; fetched)
- [S4] Apple Human Interface Guidelines, "Motion" (Markdown edition) — URL: https://developer.apple.com/design/human-interface-guidelines/motion (Tier 1 platform design spec; fetched)
- [S5] Google Material Web, Motion tokens v0.192 — URL: https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-sys-motion.scss (Tier 1 design-system source tokens; fetched)
- [S6] W3C, "WCAG 2.2 Quick Reference" — URL: https://www.w3.org/WAI/WCAG22/quickref/ (Tier 1 normative standard; fetched)
- [S7] Wikipedia, "AI slop" (secondary corroboration only) — URL: https://en.wikipedia.org/wiki/AI_slop (Tier 2/3; fetched summary)
- [S8] Slop Mutter workspace evidence: `docs/live-mute-findings.md`, `content.css`, `content.js`, `popup.css` (internal primary observations and current shipped values)

## Extracted Specs / Findings

| ID | Parameter / Exact Value | Units / Bounds | Sources | Status |
|---|---|---|---|---|
| SPEC-01 | "slop" is the 2025 Word of the Year, chosen in the 36th annual ADS vote with more than 300 attendees; it now stands alone without "AI" and forms compounds such as sloppunk / slopification / friend slop | date 2026-01-09; >300 attendees | [S1] | VERIFIED |
| SPEC-02 | Folk study corpus: N = 516 Reddit posts/comments from 6 slop-related subreddits, sampled 2023-01-01 to 2025-10-07; four themes: constitutional defects, algorithmic overreach, user resistance, entertainment outcomes | 516 units; 6 communities; 4 themes | [S2] | VERIFIED |
| SPEC-03 | User-driven definition: "AI slop is audience-contested AI-generated content characterized by constitutional defects and enabled by platform logics"; users report anxiety about eroding agency, moral norms, creativity and existential questions, and draw defensive distinctions between quality AI content and slop | 4 themes; corpus N=516 | [S2] | VERIFIED |
| SPEC-04 | Platform decay ("enshittification"): platforms first serve users, then abuse users for business customers, then abuse business customers to claw back value | 3-stage sequence; published 2023-01-21 | [S3] | VERIFIED |
| SPEC-05 | iOS platform motion: add motion purposefully, make motion optional, use brief and precise feedback, generally avoid motion on frequent UI interactions, let people cancel motion; do not make people wait for animation; use fades when relocating an object | 5 explicit best-practice rules | [S4] | VERIFIED |
| SPEC-06 | Material motion duration tokens: short = 50/100/150/200ms; medium = 250/300/350/400ms; long = 450/500/550/600ms; extra-long = 700/800/900/1000ms | exact ms tokens, v0.192 | [S5] | VERIFIED |
| SPEC-07 | Material standard easing `cubic-bezier(0.2, 0, 0, 1)`; standard decelerate `cubic-bezier(0, 0, 0, 1)`; emphasized `cubic-bezier(0.2, 0, 0, 1)`; legacy `cubic-bezier(0.4, 0, 0.2, 1)`; linear `cubic-bezier(0, 0, 1, 1)` | exact bezier values, v0.192 | [S5] | VERIFIED |
| SPEC-08 | WCAG 2.2 AA: normal text contrast >= 4.5:1; large text >= 3:1; pointer target minimum >= 24x24 CSS px (SC 2.5.8); motion actuation and reduced-motion expectations apply | >= 4.5:1, >= 3:1, 24x24 CSS px | [S6] | VERIFIED |
| SPEC-09 | Current Slop Mutter timing: profile detach ~455-520ms after native click; Not interested detach ~19ms; conversation API response ~298ms (316.5ms total); shipped exits 480ms profile / 200ms Not interested; HUSHED badge 300ms; underline 420ms | measured ms | [S8] | VERIFIED |
| SPEC-10 | Current Slop Mutter UI: on-post buttons 34x34 CSS px targets (20px SVG glyph), popup width 344px, 2-column effect grid, curated 4 effects (Off/Fade/Fold/Slide) | 34px, 20px, 344px, 2 columns, 4 effects | [S8] | VERIFIED |
| SPEC-11 | Developer-copy ceiling used for UI strings: headings <= 70 chars, CTA labels <= 28 chars, meta descriptions 120-160 chars; banned filler lexicon includes delve, unlock, seamless, supercharge, revolutionize, elevate, game-changing, next-generation, effortlessly | <= 70 chars, <= 28 chars, 120-160 chars | [S8] workspace copy rule | VERIFIED (workspace contract) |

## Anti-Patterns / Tradeoffs

- **Cultural register — do:** use dry, standalone "slop" and plain verdict words (`MUTED`, `HUSHED`, `NOT INTERESTED`) as [S1] shows the term is now mainstream and self-explanatory. **Avoid:** lecturing users about AI ethics or framing every post as "AI bad": [S2] shows users contest platform logics, protect their own agency, and also treat slop as entertainment; quality AI content is defensibly distinguished.
- **Agency framing — do:** position the extension as reader-side curation/editorial control (mute, hush, skip) that fits between platforms and users. **Avoid:** claiming to fix or expose the recommendation algorithm: [S2] theme "algorithmic overreach" and [S3] platform-decay dynamics happen above the UI; the tool should only amplify the reader's own decision.
- **Motion language — do:** use short, precise feedback transitions: 150-200ms for pointer/state changes, 250-400ms for medium feedback, 450-480ms only for full row exits; use standard/decelerate curves `cubic-bezier(0.2, 0, 0, 1)` / `cubic-bezier(0, 0, 0, 1)` [S5]. **Avoid:** 900-1100ms animation loops, bouncy/elastic motion, particles/flash/shake, or anything that delays the action — Apple HIG says avoid motion on frequent interactions and never make users wait [S4].
- **Direction of motion — do:** match feedback to expectation (dismiss = fade/slide away from origin; row removal = fold/fade in place) and use fades when relocating objects [S4]. **Avoid:** moving a dismissed post sideways when the reader expects the row to vanish, or lingering clones over reflowed content.
- **Accessibility — do:** preserve text/toast confirmation when motion is reduced/removed; keep contrast >= 4.5:1 body / >= 3:1 UI and targets >= 24x24 CSS px [S6]. **Avoid:** glow-only feedback, color-only states, stripping focus rings, or animations that block interaction.
- **Copy — do:** concrete, verb-first, dry labels under 28 chars; keep "slop" implicit. **Avoid:** hype/filler words and exclamation-stacked slogans; ADS explicitly notes the term's productive but pejorative edge [S1].

## Action Map / Verification

| Target file / component | Spec ID | Change Required | Deterministic Check |
|---|---|---|---|
| `content.css` | SPEC-05..08, SPEC-09 | Normalize state transitions to 150ms hover / 100ms active; exit curves to Material standard/decelerate family; keep row exits <= 480ms, HUSHED <= 300ms, underline <= 400ms; keep reduced-motion kill and contrast tokens | `node --check`; computed-style headless assertions (`animation-duration`, `transition-duration`, `cubic-bezier`); contrast ratios from tokens >= 4.5:1 / >= 3:1 |
| `content.js` | SPEC-01..03, SPEC-11 | Keep verdict words dry and standalone (`MUTED`, `NOT INTERESTED`, `HUSHED`, `SKIPPED` where appropriate); no anti-AI lectures; keep native-UI-only (no API/cookies) | grep verdict/copy strings; manual review against banned lexicon; confirm no network/API code |
| `popup.js`, `popup.css`, `popup.html` | SPEC-05, SPEC-08, SPEC-10, SPEC-11 | 2-column curated grid stays; labels <= 28 chars; heading <= 70 chars; focus-visible ring; motion optional; popup width remains 344px without overflow | `audit_ui_craft.py`; headless 344px viewport overflow check; keyboard Tab/arrow check |
| `docs/art-direction.md` | SPEC-01..03 | Record audience-agency framing: "reader as editor", slop as platform-logic not just tool failure; keep entertainment/verdict layer separate from moral panic | Read-back against [S1]/[S2]; verifier pass below |
| `docs/live-mute-findings.md` | SPEC-09 | Keep measured timings as the source of truth for exit windows; mark unverified changes | Compare CSS durations to recorded windows (480ms profile, 200ms dismiss) |
| `previews/*` | SPEC-05..10 | Mirror motion tokens/themes and curated copy; no stale card/theme claims | Headless load of all previews; static ref check; visual spot check |

## Escalations and risks

- `[UNCERTAIN]` Source [S2] is a single descriptive Reddit study (N=516, 6 subreddits, 2023-2025); findings are user-driven and not a representative population survey. Treat themes as directional, not universal.
- `[UNCERTAIN]` Apple HIG and Material tokens are platform design guidance, not X-specific rules; apply as motion boundaries, not as X layout mandates.
- `[UNVERIFIED]` X's own platform documentation was not fetched (help.x.com returned HTTP 403); native-UI interaction semantics are verified only against our live capture [S8].
- No missing-skill suggestion is being filed; SkillHall lacks a dedicated cultural/social-research skill, so `research/deep-research-protocol` was selected as the methodology wrapper.
