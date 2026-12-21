# Slop Mutter

Firefox and Chrome/Chromium extension for X (formerly Twitter).

Adds two small buttons immediately to the left of the three-dots (...) menu on
every X post:

- **Mute profile** (person-with-x icon) - mutes that account.
- **Mute conversation** (slash-through-bubble icon) - mutes that conversation.

Both buttons reuse X's own post menu: clicking one opens the ... menu for that
post and clicks the matching native item (Mute @handle /
Mute this conversation), including X's confirmation dialog when one appears.
No X credentials, API tokens, or network calls are involved, and no data
leaves the page.

## Install in Firefox (temporary, for testing)

1. Open about:debugging#/runtime/this-firefox
2. Click Load Temporary Add-on...
3. Select manifest.json in this folder.
4. Open (or reload) an x.com tab. You should see the two new buttons to the
   left of the ... on each post. Hover either button for its label.

Temporary add-ons are removed when Firefox closes, and after changing
manifest.json you must click Reload on the extension card (or remove and
re-load it) for the new permissions/content_scripts to take effect.

## Install in Chrome/Chromium (unpacked, for testing)

1. Run .\build.ps1 (see Build below) so dist\chrome exists.
2. Open chrome://extensions and enable Developer mode.
3. Click Load unpacked and select the dist\chrome folder.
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

- Firefox (AMO): upload dist\slop-mutter-firefox.zip at
  https://addons.mozilla.org/developers/ - AMO signing is required for
  permanent installs. For scripted signing, create API keys there and run
  web-ext sign with WEB_EXT_API_KEY / WEB_EXT_API_SECRET set.
- Chrome: register a Chrome Web Store developer account (one-time US$5),
  then upload dist\slop-mutter-chrome.zip in the Chrome Web Store
  Developer Dashboard. Scripted publishing additionally needs an OAuth
  client (client ID/secret/refresh token) for the Chrome Web Store API.

## Support / monetization

Slop Mutter is MIT-licensed and free, with no ads, trackers, or network
calls. The core mute buttons - and all bug and security fixes - stay free
forever; that boundary will not move.

Sustainability plan, in order:

1. Voluntary GitHub Sponsors support once the org sponsors profile is
   enabled (not configured yet, so there is deliberately no funding link
   here - broken funding links help nobody).
2. Only if usage warrants it, an optional one-time-unlock Pro add-on for
   convenience features (for example synced mute lists or auto-mute
   rules) sold outside the stores. The free core is never paywalled,
   slowed, or nagged to upsell it.

Explicitly rejected: advertising or sponsor slots inside the extension
(it injects into someone else's product), telemetry, and dark-pattern
upsells of any kind.

## License

MIT - see LICENSE.
