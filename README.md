# Slop Mutter

AI slop is getting out of hand. Slop Mutter is a Firefox and
Chrome/Chromium extension for X (formerly Twitter) that adds one-click
mute buttons to every post.

Adds two small buttons immediately to the left of the three-dots (...) menu on
every X post:

- **Mute profile** (person-with-x icon) - mutes that account.
- **Mute conversation** (slash-through-bubble icon) - mutes that conversation.

Both buttons reuse X's own post menu: clicking one opens the ... menu for that
post and clicks the matching native item (Mute @handle /
Mute this conversation), including X's confirmation dialog when one appears.
No X credentials, API tokens, or network calls are involved, and no data
leaves the page.

## Install

### Firefox (manual install from GitHub Releases)

1. Download slop-mutter-firefox.zip from the Releases page (or build it
   yourself, see Build below) and unzip it anywhere.
2. Open about:debugging#/runtime/this-firefox
3. Click Load Temporary Add-on... and select manifest.json in the unzipped
   folder.
4. Open (or reload) an x.com tab. The two buttons appear to the left of
   the ... on each post; hover either button for its label.
5. After changing manifest.json, click Reload on the extension card (or
   remove and re-load it) for new permissions/content_scripts to take effect.

Note: temporary add-ons are removed when Firefox closes - repeat step 3
after a restart. A permanent one-click install is coming via the AMO
listing (submission in preparation, see Publishing); this README will be
updated with the listing link once it is live.

### Chrome / Edge (manual install from GitHub Releases)

1. Download slop-mutter-chrome.zip from the Releases page (or build it
   yourself) and unzip it anywhere.
2. Chrome: open chrome://extensions - Edge: open edge://extensions.
   Enable Developer mode.
3. Click Load unpacked and select the unzipped folder.
4. Open (or reload) an x.com tab; the two buttons appear left of the ...
   on each post, same as in Firefox.

## Notes / limitations

- Menu matching is English-only for now (Mute @handle,
  Mute this conversation). On a non-English X interface the buttons appear
  but report that the item is not available instead of guessing.
- The profile button is hidden on your own posts (X offers no self-mute).
- If X ever removes one of the native menu items for a post, the extension
  closes the menu and shows a toast instead of muting anything.
- Chrome/Chromium uses the MV3 manifest in chrome/; Firefox uses the MV2
  manifest.json at the repo root, because Firefox treats MV3 host
  permissions as optional (the content script then does not run until
  the user grants site access). Both share content.js / content.css.
- X now rolls out a rebuilt web app (x-web) with no data-testid hooks;
  the content script supports both the classic and rebuilt layouts.
  Append #xqmdebug to an x.com URL (then reload) for a one-shot
  diagnostic toast with post/button counts.

## Build store packages

Run .\build.ps1 in PowerShell. It assembles dist\firefox (root MV2
manifest) and dist\chrome (MV3 manifest from chrome/) from the shared
content.js, content.css, and icons folder, then zips them to
dist\slop-mutter-firefox.zip and dist\slop-mutter-chrome.zip.
Keep the version in both manifests in sync when releasing.

## Publishing

Firefox-only submission is in preparation (see AMO_SUBMISSION.md for the
copy-paste-ready listing text and step-by-step upload). The submission
package is dist\slop-mutter-firefox.zip, also attached to every GitHub
release. Chrome Web Store publishing is postponed (one-time US$5 developer
registration fee); until then Chrome/Edge users install manually as above.
Microsoft Edge Add-ons submission is free and uses the same Chrome zip if
that route is wanted later.

## Support / monetization

Slop Mutter is MIT-licensed and free, with no ads, trackers, or network
calls. The core mute buttons - and all bug and security fixes - stay free
forever; that boundary will not move.

Sustainability plan, in order:

1. Voluntary GitHub Sponsors support:
   https://github.com/sponsors/Jorge-Mouta - Slop Mutter is maintained by
   one person in spare time, and sponsorships fund keeping up with X
   layout changes.
2. Only if usage warrants it, an optional one-time-unlock Pro add-on for
   convenience features (for example synced mute lists or auto-mute
   rules) sold outside the stores. The free core is never paywalled,
   slowed, or nagged to upsell it.

Explicitly rejected: advertising or sponsor slots inside the extension
(it injects into someone else's product), telemetry, and dark-pattern
upsells of any kind.

## License

MIT - see LICENSE.
