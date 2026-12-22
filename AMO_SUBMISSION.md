# AMO submission pack - Slop Mutter

Everything needed to submit the Firefox build to
https://addons.mozilla.org/developers/ . The upload file is
slop-mutter-firefox.zip (rebuild locally with .\build.ps1). It contains
unminified source: manifest.json, content.js, content.css, icons.js,
fx-engine.js, popup.html, popup.css, popup.js, icons/.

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

Summary: AI slop is getting out of hand. Slop Mutter adds one-click Mute profile, Mute conversation, and Not interested buttons next to the three-dots menu on X posts. Free, open source, no data collected.

Description:
AI slop is getting out of hand. Slop Mutter adds one-click action buttons
immediately to the left of the three-dots menu on every X post:

- Mute profile: mutes that account in one click.
- Mute conversation: mutes that thread in one click.
- Not interested: dismisses that post from the feed in one click.

Each button opens the post's own X menu and clicks the matching native item
("Mute @handle" / "Mute this conversation" / "Not interested in this post"),
including X's confirmation dialog when one appears. You always see X's own
menu do the action - nothing happens invisibly. Works on both the classic X
web app and the rebuilt x-web layout. On your own posts the profile and Not
interested buttons are hidden, and if X does not offer an item for a post, the
button says so instead of guessing.

The core buttons are free forever, including all fixes. The extension makes no
network calls, includes no analytics or tracking, and collects no data. The
toolbar popup chooses which mute animation plays; that choice is stored only in
x.com's own localStorage on the user's device. Source is unminified in the
submission package and in the public repository.

Slop Mutter is maintained by one person in spare time. If it saves you
time, voluntary support via GitHub Sponsors helps keep it maintained
through X's frequent layout changes:
https://github.com/sponsors/Jorge-Mouta

Permissions justification:
Host access to x.com and twitter.com is required so the content script
runs only on X pages, where it adds the buttons to post headers and the
popup can ask open X tabs for the active effect. No other host permissions,
storage, or API permissions are requested.

Data handling (for the submission privacy questions):
- Collects no user data of any kind.
- Transmits nothing: no network requests are made by the extension.
- Shares/sells nothing; no analytics, no ads, no third-party code.
- Stores nothing in extension storage. The selected mute-effect name is kept
  in x.com's page localStorage (key `xqm:effect:v1`) on the user's device.

Source code notes for reviewers:
- Package root: manifest.json (MV2 - Firefox treats MV3 host permissions as
  optional, which prevents content scripts from running on temporary
  installs), content.js, content.css, icons.js, fx-engine.js, popup.html,
  popup.css, popup.js, icons/. Build script build.ps1 in the repository
  assembles the package from shared sources.
- content.js is a single unminified content script with no build step and no
  remote code.
- Debug aid: appending #xqmdebug to an x.com URL shows a one-shot toast with
  DOM counts. It is inert in normal use.

Version notes: 0.2.0 - adds Mute FX animations and effect picker, the
Not interested action, and event-driven action timing; Firefox and Chrome
builds share the same source.
