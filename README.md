# Slop Mutter

AI slop is getting out of hand. Slop Mutter is a Firefox and
Chrome/Chromium extension for X (formerly Twitter) that adds one-click
actions to every post.

Adds three small monochrome silhouette buttons immediately to the left of the
three-dots (...) menu on every X post:

- **Mute profile** (person silhouette) - mutes that account.
- **Mute conversation** (speech-bubble silhouette) - mutes that conversation.
- **Not interested in this post** (eye-with-slash silhouette) - dismisses the
  post from the feed.

On-post controls stay monochrome silhouettes: they carry no effect mark or
effect colour. Effect marks appear only in the toolbar popup.

Every action reuses X's own post menu: clicking a button opens the ... menu for
that post and clicks the matching native item (Mute @handle / Mute this
conversation / Not interested in this post), including X's confirmation dialog
when one appears. No X credentials, API tokens, or network calls are made by
the extension, and no data leaves the page.

## Install

### Firefox (manual install from GitHub Releases)

1. Download slop-mutter-firefox.zip from the Releases page (or build it
   yourself, see Build below) and unzip it anywhere.
2. Open about:debugging#/runtime/this-firefox
3. Click Load Temporary Add-on... and select manifest.json in the unzipped
   folder.
4. Open (or reload) an x.com tab. The three silhouette buttons appear to the
   left of the ... on each post; hover any button for its label.
5. After changing manifest.json, click Reload on the extension card (or
   remove and re-load it) for new permissions/content_scripts to take effect.

Note: temporary add-ons are removed when Firefox closes - repeat step 3
after a restart. A permanent one-click install is coming via the AMO
listing (submission in preparation, see Publishing); this README will be
updated with the listing link once it is live.

### Chrome / Edge (manual install from GitHub Releases)

1. Download slop-mutter-chrome.zip from the Releases page (or build it
   yourself, see Build below) and unzip it anywhere.
2. Chrome: open chrome://extensions - Edge: open edge://extensions.
   Enable Developer mode.
3. Click Load unpacked and select the unzipped folder.
4. Open (or reload) an x.com tab; the three action buttons appear left of
   the ... on each post, same as in Firefox.

## Effect picker

Click the extension toolbar button to pick the animation played when a mute or
dismissal runs. The popup is grouped into Editorial, Arcade, Meme, and Old
Web / Signal families with 17 names: **Off, Fade (default), Fold, Slide,
Fatality, Toasty, Bonk, Stamp, Ratio, Bruh, Yeet, Black hole, Shred, Confetti,
Pop-ups, Glitch, Cyber**.

- **Editorial** - Fade / Fold / Slide / Off; dry redaction and row removal.
- **Arcade** - Fatality, Toasty, Bonk, Stamp; game-finisher verdicts.
- **Meme** - Ratio, Bruh, Yeet, Black hole, Confetti; timeline physics.
- **Old Web / Signal** - Shred, Pop-ups, Glitch, Cyber; system failure and
  broadcast death.
- **Off** - no snapshot and no animation; only X's native removal and the
  confirmation toast.

Each on-post button shows its base silhouette plus the active effect's colored
mark (`buildIcon(kind, effect, true)`); the Not interested silhouette uses a
distinct measured blue ink so it never blends with the two mute buttons. The
choice is stored in x.com's own `localStorage` under `xqm:effect:v2`; the popup
asks open X tabs for the current value and pushes changes to them. With no X
tab open the popup says so instead of pretending to save. Nothing is sent
anywhere and no extension storage is used. Exits run in X's action window
(~1000ms profile, ~720ms Not interested) with a 420ms subtle conversation wash.
See `FX.md` for the detailed record, `docs/art-direction.md` for tone and
`docs/fx-design-system.md` for the motion system.

## Notes / limitations

- Menu matching is English-only for now (Mute @handle, Mute this conversation,
  Not interested in this post). On a non-English X interface the buttons appear
  but report that the item is not available instead of guessing.
- The profile and Not interested buttons are hidden on your own posts.
- If X ever removes one of the native menu items for a post, the extension
  closes the menu and shows a toast instead of acting on the wrong item.
- Action timing follows X's real DOM lifecycle: Not interested dismisses
  optimistically (~20ms live), profile mute detaches after X's API response
  (~0.5s live), and conversation mute leaves the post in place. Profile exits
  play a 480ms hidden-original clone with a `MUTED` verdict; Not interested
  plays a 200ms clone with `NOT INTERESTED`; conversation mute gets a frame
  ring, compact bell/slash badge and top underline. See
  `docs/live-mute-findings.md`.
- Chrome/Chromium uses the MV3 manifest in chrome/; Firefox uses the MV2
  manifest.json at the repo root, because Firefox treats MV3 host
  permissions as optional (the content script then does not run until
  the user grants site access). Both share `content.js`, `content.css`,
  `icons.js` and the popup; there is no `fx-engine.js` or canvas/particle
  layer in the packaged extension.
- X now rolls out a rebuilt web app (x-web) with no data-testid hooks;
  the content script supports both the classic and rebuilt layouts.
  Append #xqmdebug to an x.com URL (then reload) for a one-shot
  diagnostic toast with post/button counts.

## Build store packages

Run .\build.ps1 in PowerShell. It assembles dist\firefox (root MV2
manifest) and dist\chrome (MV3 manifest from chrome/) from the shared
`content.js`, `content.css`, `icons.js`, popup assets and `icons/` folder, then
zips them to dist\slop-mutter-firefox.zip and dist\slop-mutter-chrome.zip. Keep
the version in both manifests in sync when releasing.

## Development / diagnostics

- `tools/x-mute-monitor.js` - read-only DevTools monitor to capture X's native
  menu, network, dialog, post-removal and toast timing on x.com.
- `docs/live-mute-findings.md` - measured lifecycle from a live X session.
- `previews/` - static harness pages that load only the real shared
  `../content.css`, `../icons.js` and `../content.js` (no `fx-engine.js`).
  Pages: `tweet-sim.html` (post cluster, popup marks, exits and theme switch),
  `exit-preview.html` (hidden-original clone exits across three themes),
  `icon-variants.html` (curated marks, optical ladder, conversation flourish),
  `color-audit.html` (seven family tiers, ratios, grayscale proof and accent),
  `theme-variants.html` (black/dim/white panes with marks and silhouettes).
  Serve with `python -m http.server 8137` from the repo root and open
  `http://127.0.0.1:8137/previews/`.
- `FX.md` - current operational FX record: cultural effect set, exit clone
  lifecycle/timing, verdict stamps, conversation soft theme-coloured wash, theme/family
  tokens, reduced-motion, proven/not-proven, limits and previews list.
- `docs/fx-design-system.md` + `docs/fx-storyboards.md` - FX kit, timing windows and flagship beat sheets.
- `docs/art-direction.md` - cultural art direction: The Feed Tribunal, verdict
  stamps, palette/type/motion rules, anti-patterns and implementation map.
- `.skills-lock.json` - SkillHall pins for the audit/research skills used on
  this repo.

## Publishing

Firefox-only submission is in preparation (see AMO_SUBMISSION.md for the
copy-paste-ready listing text and step-by-step upload). The submission
package is dist\slop-mutter-firefox.zip, also attached to every GitHub
release. Chrome Web Store publishing is postponed (one-time US$5 developer
registration fee); until then Chrome/Edge users install manually as above.
Microsoft Edge Add-ons submission is free and uses the same Chrome zip if
that route is wanted later.

## License

Slop Mutter is **source-available, not open source**, licensed under the
**PolyForm Noncommercial License 1.0.0**: free for noncommercial use (personal,
hobby, research, education, nonprofit, government). You may use, copy, modify,
and share/fork it for noncommercial purposes with the license and notices
retained; commercial use is not permitted. See `LICENSE` for the full terms.

The extension makes no network calls, includes no analytics or tracking, and
collects no data.
