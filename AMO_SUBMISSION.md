# AMO submission pack - Slop Mutter

Everything needed to submit the Firefox build to
https://addons.mozilla.org/developers/ . The upload file is
slop-mutter-firefox.zip (rebuild locally with .\build.ps1). It contains
unminified source: manifest.json, content.js, content.css, icons.js,
popup.html, popup.css, popup.js, icons/. There is no fx-engine.js or other
canvas/particle runtime in the package.

## Steps

1. Sign in at https://addons.mozilla.org/developers/
2. Submit a New Add-on -> upload slop-mutter-firefox.zip.
3. Choose "On AMO" (listed) distribution.
4. Fill the listing fields from the copy below; set the privacy/data
   answers as in Data handling. No test account is needed.
5. Submit for review. AMO signs the package on approval; the listing URL
   then goes into README.md (replacing the manual-install-only note).

## Listing copy

Name: Slop Mutter

Summary: AI slop is getting out of hand. Slop Mutter adds one-click Mute profile, Mute conversation, and Not interested buttons next to the three-dots menu on X posts. Free for noncommercial use (PolyForm Noncommercial 1.0.0). Source-available, no data collected.

Description:
AI slop is getting out of hand. Slop Mutter adds three one-click action
buttons immediately to the left of the three-dots menu on every X post:

- Mute profile: mutes that account in one click.
- Mute conversation: mutes that thread in one click.
- Not interested: dismisses that post from the feed in one click.

On-post controls are monochrome silhouettes (person, speech bubble,
eye-with-slash) with no effect marks or decorative colours. Each button opens
the post's own X menu and clicks the matching native item ("Mute @handle" /
"Mute this conversation" / "Not interested in this post"), including X's
confirmation dialog when one appears. You always see X's own menu do the
action - nothing happens invisibly. Works on both the classic X web app and
the rebuilt x-web layout. On your own posts the profile and Not interested
buttons are hidden, and if X does not offer an item for a post, the button
says so instead of guessing.

The toolbar popup chooses among 17 grouped animations across Editorial (Off,
Fade, Fold, Slide), Arcade (Fatality, Toasty, Bonk, Stamp), Meme (Ratio, Bruh,
Yeet, Black hole, Confetti) and Old Web / Signal (Shred, Pop-ups, Glitch,
Cyber). On-post buttons show the active effect's colored mark; the Not
interested button uses a distinct measured blue ink. Profile exits run in a
~1000ms hidden-original clone ceremony with an identity-redaction verdict;
Not interested uses a ~720ms skip ceremony; conversation mute stays in place
with a smooth 420ms theme-coloured wash. Reduced-motion settings remove the
motion and keep the confirmation toast.

The core buttons are free for noncommercial use, including all fixes. Slop
Mutter is source-available, not open source, under the PolyForm Noncommercial
License 1.0.0: you may use, modify, and share/fork it for noncommercial
purposes with license/notices retained; commercial use is not permitted. See
LICENSE. The
extension makes no network calls, includes no analytics or tracking, and
collects no data. The toolbar popup stores the selected effect name only in
x.com's own localStorage on the user's device (key `xqm:effect:v2`), never in
extension storage. Source is unminified in the submission package.

Permissions justification:
Host access to x.com and twitter.com is required so the content script
runs only on X pages, where it adds the buttons to post headers and the
popup can ask open X tabs for the active effect. No other host permissions,
storage, or API permissions are requested.

Data handling (for the submission privacy questions):
- Collects no user data of any kind.
- Transmits nothing: no network requests are made by the extension.
- Shares/sells nothing; no analytics, no ads, no third-party code.
- Stores nothing in extension storage. The selected effect name
  (`off` + the selected effect name) is kept in x.com's page localStorage
  under key `xqm:effect:v2` on the user's device. The popup reads and writes
  that value only by messaging open X tabs; with no X tab open it cannot
  read or save and says so.

Source code notes for reviewers:
- Package root: manifest.json (MV2 - Firefox treats MV3 host permissions as
  optional, which prevents content scripts from running on temporary
  installs), content.js, content.css, icons.js, popup.html, popup.css,
  popup.js, LICENSE, icons/. The package does not include fx-engine.js.
- content.js is a single unminified content script with no build step and no
  remote code. It uses only CSS keyframes and DOM layers for the 16 cultural
effects plus Off; there is no canvas or particle runtime.
- icons.js is the shared glyph table for all 17 effect marks, used by both
  on-post buttons and the popup (`buildIcon(kind, effect, true)`).
- Debug aid: appending #xqmdebug to an x.com URL shows a one-shot toast with
  DOM counts. It is inert in normal use.

Version notes: 0.2.3 - licensed under PolyForm Noncommercial 1.0.0; 0.2.2 - license wording corrected; 0.2.0 - 17-name cultural effect set (Editorial, Arcade, Meme,
Old Web / Signal + Off), three actions (Mute profile, Mute conversation, Not
interested), event-driven action timing, hidden-original exit clones,
collaborative popup with GitHub support link, and subtle conversation wash;
Firefox and Chrome builds share the same source.
