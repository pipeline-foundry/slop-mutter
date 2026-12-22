# FX Design System — The Feed Tribunal

## Motion windows
- Profile exit: 680ms (native click delayed ~170ms so X removal lands at end)
- Not interested: 480ms (native click at 460ms; synchronous removal lands at end)
- Conversation: 360ms soft theme wash (peak opacity 0.55, 12% -> 4% gradient)
- Easing: enter/exit `cubic-bezier(0.05, 0.7, 0.1, 1)`; standard `cubic-bezier(0.2, 0, 0, 1)`
- Stagger: 40-80ms between stacked children (error windows 55ms)

## Composition layers (inside the exit clone, top-anchored)
1. Clone motion keyframe (`.xqm-fx-<name>` — ends opacity 0)
2. Verdict or material layer (`.xqm-fx-label`, `.xqm-errstack`, `.xqm-confetti-bit`, `.xqm-ratio-badge`)
3. Material overlay (`.xqm-fx-flash`, `.xqm-toasty-glow`, `.xqm-ratio-rule`)
4. Meta line (`.xqm-fx-meta` — mono, uppercase, bracketed)

## Typography roles
- Arcade: Impact / Haettenschweiler fallback, uppercase, weight 900
- Finality: Georgia/Times serif, souls-style red
- Terminal: ui-monospace, 0.14em tracking, green signal
- Stamp: framed red border, -4deg rotation
- Meta: 10px mono, 0.16em tracking, bracket notation `[ WORD ]`

## Beat proportions
- 0-15% anticipation/impact
- 15-60% readable verdict/material action
- 60-100% exit
- Every effect needs >=2 beats, >=2 layers, 1 unique material/type move, 1 discoverable detail

## Family inks (measured in content.css)
- heat `#e9543d` (fatality, toasty, ratio, stamp accents)
- social `#cf6a89` (fold, bruh, ratio, blackhole)
- chaos `#c565cc` (bonk, confetti, yeet, glitch)
- force `#b1822e` (stamp, shred, popups)
- cyber `#0891b2` (slide, cyber)
- system `#177abe` (fade, toast, focus)

## Reduced motion / a11y
- Hide labels/meta/overlays/debris; keep toast confirmation
- Contrast floors: 4.5:1 body, 3:1 large/UI; buttons 34px targets
