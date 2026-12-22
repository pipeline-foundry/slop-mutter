# Live X mute lifecycle observations

Source: user-run `tools/x-mute-monitor.js` on `https://x.com/home` in Chrome,
logged-in X rebuilt web app (no `data-testid`; caret is
`button.group.x-button.transition-colors` with `aria-label="More"`).
Raw console log was pasted in chat; `article-sample` state objects were collapsed
as `{…}` in the console output, so exact rect/display values from samples were
not captured. Timings come from monitor `dtSinceMenuClick` / timestamps.

Note: the older staged extension build was active in this tab (a
`div[role="status"].xqm-toast.xqm-toast-show` appeared for the profile mute at
dt 993.8ms), so the profile/conversation flows were driven through the
extension's menu automation. The native menu items clicked were the real ones.
The "Not interested" action was done manually through the native menu.

## 1. Profile mute (`Mute @playlislt`)

| Event | t (monitor ms) | dt since menu click |
|---|---:|---:|
| caret-click (`button.group.x-button.transition-colors`, label `More`) | 14706.5 | — |
| menu-item-click `Mute @playlislt` | 14828.0 | 0 |
| network-request `POST https://api.x.com/1.1/mutes/users/create.json` | 14848.0 | ~20ms |
| network-response `200 ok`, elapsed 322.3ms | 15170.3 | 405.4ms |
| `div[role="article"].relative.isolate.outline-focus` removed (contained `article[role="none"].flex.flex-col.gap-1`) | 15282.7 | ~455ms |
| tracked article gone | 15286.0 | 521.1ms |
| extension `xqm-toast` `Muted @playlislt.` (old 900ms wait) | 15758.8 | 993.8ms |
| late `article[role="none"]` removal with same text | 16781.6 | ~1954ms |

No confirmation dialog recorded. Post survived through 300ms sample, gone by
600ms sample. The old extension toast arrived ~470ms after the article was
already detached.

## 2. Conversation mute (`Mute this conversation`)

| Event | t (monitor ms) | dt since menu click |
|---|---:|---:|
| caret-click | 18757.3 | — |
| menu-item-click `Mute this conversation` | 18811.5 | 0 |
| network-request `POST https://api.x.com/1.1/mutes/conversations/create.json` | 18829.7 | ~18ms |
| network-response `200 ok`, elapsed 297.9ms | 19127.6 | 316.5ms |
| samples at 60/150/300/600/1000/1600ms | — | present, no removal |

No confirmation dialog recorded. **The post was not removed** from the timeline
(no `article-removed` events). `xhr-request https://api.x.com/1.1/flow/timeline.json`
events in the log are background polling noise (they occur every ~4s).

## 3. Not interested (`Not interested in this post`)

| Event | t (monitor ms) | dt since menu click |
|---|---:|---:|
| caret-click (manual) | 20666.6 | — |
| menu-item-click `Not interested in this post` | 21462.5 | 0 |
| `div[role="article"].relative.isolate.outline-focus` removed | 21481.1 | ~19ms |
| tracked article gone | 21481.9 | 19.9ms |

Post removed **immediately/optimistically (~20ms)** after the menu click.
No confirmation dialog, no toast/live-region addition observed. The monitor did
not capture the network request for this action because its filter only logs
requests whose operation/URL/body matches `/mute/i`; likely a GraphQL
`NotInterested` mutation (not verified).

## Implications for the extension

- Profile mute: exit can start when the article detaches (~450-520ms after menu
  click, ~100-150ms after API 200); waiting a fixed 900ms delays FX/toast by
  ~470ms. Event-driven `waitForDetach` matches the real boundary.
- Conversation mute: no dialog (at least in this rebuilt app); the article stays.
  Do not wait for detachment; play the surviving-post flourish after the menu
  closes / action click (network 200 arrives ~300ms later).
- Not interested: article detaches almost immediately (~20ms); animate an exit
  clone right away, no dialog wait.
- Caret in rebuilt app is `button.group.x-button.transition-colors` with
  `aria-label="More"`; the existing structural selector already found it.
