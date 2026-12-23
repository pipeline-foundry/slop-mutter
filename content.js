(() => {
  "use strict";
  if (window.__xQuickMuteInjected) return;
  window.__xQuickMuteInjected = true;

  // Read-only handles for the local icon preview harness. They expose pure
  // glyph construction and the effect setter, nothing about the page or
  // the user, and they are inert unless something calls them.
  // <icons:messaging>
  // The popup cannot read x.com's localStorage, so it asks the content script
  // that lives here. Reading and writing stay in this file, which means the
  // single source of truth for the active effect is still localStorage.
  try {
    var msgApi = (typeof browser !== "undefined" && browser.runtime) ? browser : chrome;
    msgApi.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
      if (!msg || typeof msg.type !== "string" || msg.type.indexOf("xqm:") !== 0) return;
      if (msg.type === "xqm:get") {
        sendResponse({ effect: ACTIVE_EFFECT });
        return;
      }
      if (msg.type === "xqm:set") {
        var ok = setEffect(msg.effect);
        sendResponse({ ok: ok, effect: ACTIVE_EFFECT });
        return;
      }
    });
  } catch (e) {
    /* No extension runtime (preview page). The harness handle still works. */
  }
  // </icons:messaging>

  window.__xqm = {
    buildIcon: function (kind, effect, includeMark) { return buildIcon(kind, effect, includeMark); },
    setEffect: function (name) { return setEffect(name); },
    playFx: function (el) { playArticleFx(el); },
    ghost: function (el) { return snapshotForExit(el); },
    exitFx: function (el) { playExitFx(el); },
    effects: function () { return Object.keys(EFFECT_MARKS); },
    active: function () { return ACTIVE_EFFECT; },
  };

  // Primary selectors, with fallbacks in case X renames its testids: any
  // <article> post, and the header "More options" button by aria-label.
  const ARTICLE = 'article[data-testid="tweet"], article, [role="article"]';
  const CARET = '[data-testid="caret"], button[aria-label="More options"]';
  // Rebuilt x-web app: no data-testid hooks at all. Posts are plain
  // <article>s and the author group is an anchor-to-hovered-child block
  // holding a profile link and an "@handle" span.
  const AUTHOR_ANCHOR = "[data-anchor-to-hovered-child]";
  // Visit any x.com URL with #xqmdebug appended (then reload) to get a
  // one-shot diagnostic toast + console log from the content script.
  // Glyph tables and buildIcon come from icons.js, which both manifests load
  // before this file. One source of truth: the popup draws the same marks.
  var EFFECT_MARKS = window.__xqmIcons.EFFECT_MARKS;
  var EFFECT_FAMILY = window.__xqmIcons.EFFECT_FAMILY;
  var EFFECT_FX = window.__xqmIcons.EFFECT_FX;
  var EDITORIAL_EFFECTS = { fade: 1, fold: 1, slide: 1 };
  // Verdict words, each in the visual voice of the real artifact it
  // references (MK announcer cards, GTA death screen, comic starburst,
  // rubber stamp, L+ratio, deadpan bruh, party popper, CRT captions).
  // [word, label style, small line]. A falsy small line renders none.
  var FX_LABELS = {
    fatality: ["FATALITY", "fatality", "flawless victory"],
    bonk: ["BONK!", "bonk", ""],
    stamp: ["MUTED", "stamp", ""],
    ratio: ["RATIO'D", "slam", "the replies won"],
    bruh: ["bruh", "bruh", ""],
    blackhole: ["WASTED", "wasted", ""],
    yeet: ["YEET", "yeet", ""],
    glitch: ["SIGNAL LOST", "terminal", ""],
    cyber: ["LOCKED ON", "terminal", ""],
    shred: ["SHREDDED", "terminal", ""],
    confetti: ["SEE YA!", "pop", ""],
  };
  // Beat map: ms after exit start before the verdict word lands, so each
  // label hits with its effect's impact frame instead of frame zero.
  // Tuned to the action windows (1000ms profile / 720ms skip) and each
  // effect's own choreography: fatality waits out the FINISH HIM prompt,
  // bonk for the hammer strike, blackhole for the GTA grayscale beat,
  // shred for the strips, bruh for the end of the sigh.
  var FX_LABEL_BEAT = {
    fatality: 250,
    bonk: 170,
    stamp: 160,
    ratio: 140,
    bruh: 340,
    yeet: 150,
    blackhole: 300,
    shred: 360,
    confetti: 70,
    glitch: 300,
    cyber: 260,
  };
  // Windows 95 illegal-operation cascade. The wording is the real thing;
  // only the module names are ours. [title bar, message body].
  var ERROR_WINDOWS = [
    ["Slop Mutter", "This program has performed an illegal operation and will be shut down."],
    ["x.com", "SLOP caused a general protection fault in module FEED.DLL."],
    ["System", "A fatal exception 0E has occurred at 0028:C0011E36."],
  ];
  var buildIcon = window.__xqmIcons.buildIcon;

    const DEBUG = /xqmdebug/.test(window.location.search + window.location.hash);
  const RESERVED_PATHS = new Set([
    "home", "explore", "notifications", "messages", "bookmarks",
    "i", "settings", "compose", "search", "login", "signup",
  ]);

  // Icons are built with DOM APIs only (no innerHTML sinks); every
  // attribute value below is a static constant defined in this file.

  // <icons:variance>
  // Curated calm effects: off, fade, fold, slide. On-post buttons are
  // monochrome base silhouettes (no effect mark); the popup chooser still
  // shows each effect's mark. Marks are DOM-API built (no innerHTML).
  var ACTIVE_EFFECT = "fade";

  // <icons:variance-end>

  // <icons:selection>
  // Effect selection. Persisted in this site's own localStorage under a
  // namespaced key so the choice survives reloads; no network, no sync,
  // nothing leaves the machine. Any read failure falls back to the default.
  var EFFECT_STORAGE_KEY = "xqm:effect:v2";

  function isKnownEffect(name) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(EFFECT_MARKS, name);
  }

  function loadEffect() {
    try {
      var raw = window.localStorage.getItem(EFFECT_STORAGE_KEY);
      if (isKnownEffect(raw)) ACTIVE_EFFECT = raw;
    } catch (e) {
      /* storage blocked (private mode, site setting) ΓÇö keep the default */
    }
  }

  function setEffect(name) {
    if (!isKnownEffect(name)) return false;
    ACTIVE_EFFECT = name;
    try {
      window.localStorage.setItem(EFFECT_STORAGE_KEY, name);
    } catch (e) {
      /* the in-memory choice still applies for this page */
    }
    repaintIcons();
    return true;
  }

  // Rebuild every injected glyph in place so a live effect change does not
  // wait for X to recycle a post.
  function repaintIcons() {
    for (var el of document.querySelectorAll(".xqm-btn[data-xqm-kind]")) {
      el.replaceChildren(buildIcon(el.dataset.xqmKind, ACTIVE_EFFECT, true));
    }
  }

  // <icons:theme>
  // X has three themes (dim, pure black, pure white) and does NOT key them to
  // prefers-color-scheme ΓÇö the reader picks one in settings. So the only
  // honest source is the rendered background colour. One family value cannot
  // serve both polarities: a red that clears 3:1 on white goes muddy on black,
  // and a red that reads clean on black vanishes on white. Two measured values
  // per family, switched by this attribute.
  var THEME_ATTR = "data-xqm-theme";
  var themeCache = null;

  function srgbChannel(v) {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }

  function parseRgb(raw) {
    var m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(raw || "");
    if (!m) return null;
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return null; // fully transparent
    return [+m[1], +m[2], +m[3]];
  }

  // Thresholds are relative luminance of the page canvas:
  //   white  #ffffff -> 1.000  } light
  //   dim    #15202b -> 0.016  } dim      (X's default dark canvas)
  //   black  #000000 -> 0.000  } black    (X's "lights out")
  // 0.5 separates white from both darks; 0.006 sits between dim and black and
  // is far enough from both to survive a theme transition mid-render.
  var THEME_LIGHT_MIN = 0.5;
  var THEME_DIM_MIN = 0.006;

  function detectTheme() {
    var rgb =
      parseRgb(getComputedStyle(document.body || document.documentElement).backgroundColor) ||
      parseRgb(getComputedStyle(document.documentElement).backgroundColor);
    if (!rgb) return "light";
    var lum =
      0.2126 * srgbChannel(rgb[0]) +
      0.7152 * srgbChannel(rgb[1]) +
      0.0722 * srgbChannel(rgb[2]);
    if (lum >= THEME_LIGHT_MIN) return "light";
    if (lum >= THEME_DIM_MIN) return "dim";
    return "black";
  }

  function applyTheme() {
    var theme = detectTheme();
    if (theme === themeCache) return theme;
    themeCache = theme;
    document.documentElement.setAttribute(THEME_ATTR, theme);
    return theme;
  }
  // </icons:theme>

  loadEffect();
  applyTheme();
  // </icons:selection>



  function parseScreenName(href) {
    if (!href) return null;
    let path;
    try {
      path = new URL(href, window.location.origin).pathname;
    } catch {
      return null;
    }
    const first = path.split("/").filter(Boolean)[0] || "";
    if (!/^[A-Za-z0-9_]{1,15}$/.test(first)) return null;
    if (RESERVED_PATHS.has(first.toLowerCase())) return null;
    return first;
  }

  function ownScreenName() {
    const link = document.querySelector('a[data-testid="AppTabBar_Profile_Link"]');
    const classic = link ? parseScreenName(link.getAttribute("href")) : null;
    if (classic) return classic;
    // Rebuilt app: side-nav profile link found via its person icon.
    for (const icon of document.querySelectorAll('svg[data-icon="icon-person"]')) {
      const anchor = icon.closest("a[href]");
      if (anchor && anchor.closest("nav")) {
        return parseScreenName(anchor.getAttribute("href"));
      }
    }
    return null;
  }

  function screenNameFromArticle(article) {
    // Preferred: the linked display-name row in the post header.
    const preferred = article.querySelector('[data-testid="User-Name"] a[href]');
    const fromPreferred = preferred ? parseScreenName(preferred.getAttribute("href")) : null;
    if (fromPreferred) return fromPreferred;

    // Rebuilt app: avatar link, then the @handle span in the author anchor.
    const avatarLink = [...article.querySelectorAll('[data-post-avatar="true"] a[href]')].find(
      (el) => el.closest(ARTICLE) === article,
    );
    const fromAvatar = avatarLink ? parseScreenName(avatarLink.getAttribute("href")) : null;
    if (fromAvatar) return fromAvatar;
    const authorAnchor = authorAnchorForArticle(article);
    const fromHandle = authorAnchor ? handleSpanIn(authorAnchor) : null;
    if (fromHandle) return fromHandle;

    // Live / video cards sometimes render the rebuilt author group without an
    // <a href>; the handle span and/or AUTHOR_ANCHOR still exist.
    const looseAnchor = [...article.querySelectorAll(AUTHOR_ANCHOR)].find(
      (anchor) => anchor.closest(ARTICLE) === article && handleSpanIn(anchor),
    );
    if (looseAnchor) return handleSpanIn(looseAnchor);
    const looseHandle = handleNodeIn(article);
    if (looseHandle) return looseHandle.textContent.trim().slice(1);

    // Fallback: aria-label looks like "Name, @handle, date, text".
    const label = article.getAttribute("aria-label") || "";
    for (const part of label.split(",")) {
      const token = part.trim();
      if (token.startsWith("@") && /^[A-Za-z0-9_]{1,15}$/.test(token.slice(1))) {
        return token.slice(1);
      }
    }
    return null;
  }

  // The post-menu button lives in the header row next to the username.
  // Require a username link within a few ancestor levels so lookalike
  // "More options" buttons elsewhere in a post (e.g. media overlays)
  // are never treated as the post menu.
  function handleNodeIn(scope) {
    for (const node of scope.querySelectorAll("span")) {
      const match = /^@([A-Za-z0-9_]{1,15})$/.exec(node.textContent.trim());
      if (match && !RESERVED_PATHS.has(match[1].toLowerCase())) return node;
    }
    return null;
  }

  function handleSpanIn(scope) {
    const node = handleNodeIn(scope);
    return node ? node.textContent.trim().slice(1) : null;
  }

  function authorAnchorForArticle(article) {
    return (
      [...article.querySelectorAll(AUTHOR_ANCHOR)].find(
        (anchor) =>
          anchor.closest(ARTICLE) === article &&
          anchor.querySelector("a[href]") &&
          handleSpanIn(anchor),
      ) || null
    );
  }

  function isHeaderCaret(caret, article) {
    const authorAnchor = authorAnchorForArticle(article);
    let el = caret.parentElement;
    for (let level = 0; el && el !== article && level < 8; level++) {
      if (el.querySelector('[data-testid="User-Name"] a[href]')) return true;
      if (authorAnchor && el.contains(authorAnchor)) return true;
      el = el.parentElement;
    }
    return false;
  }

  // Rebuilt app: the post menu button has no testid/aria-label hook we can
  // rely on, so find the aria-haspopup trigger that shares the header row
  // with the author group. Engagement buttons are excluded by attribute.
  function structuralMenuButton(article) {
    const author = authorAnchorForArticle(article);
    // Live/video cards can lack AUTHOR_ANCHOR/a[href]; use the visible @handle
    // span as the header anchor instead of giving up.
    const handleNode = author ? handleNodeIn(author) : handleNodeIn(article);
    const headerAnchor = author || handleNode;
    if (!headerAnchor) return null;
    const candidates = [...article.querySelectorAll('button[aria-haspopup], [role="button"][aria-haspopup]')].filter((el) => {
      if (el.closest(ARTICLE) !== article) return false;
      if (el.getAttribute("data-engagement-action") || el.closest("[data-engagement-action]")) return false;
      // The verified badge is also an aria-haspopup button in the header
      // row (it opens the "Verified account" popover); it is not the menu.
      // Observed live: it sits between display name and @handle, while
      // the post menu sits after the handle at the far end of the row.
      const popupType = (el.getAttribute("aria-haspopup") || "").toLowerCase();
      if (popupType && popupType !== "menu" && popupType !== "true") return false;
      const label = el.getAttribute("aria-label") || "";
      if (/verified/i.test(label)) return false;
      // Grok/explain buttons can appear in the post header with a menu
      // popup; they are not the post's "..." menu.
      if (/grok/i.test(label) || /grok/i.test(el.getAttribute("data-testid") || "")) return false;
      if (el.querySelector('svg use[href^="#icon-verified"], [aria-label="Verified account"]')) return false;
      if (handleNode && !(handleNode.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) return false;
      let node = el.parentElement;
      for (let level = 0; node && node !== article && level < 8; level++) {
        if (node.contains(headerAnchor)) return true;
        node = node.parentElement;
      }
      return false;
    });
    if (!candidates.length) return null;
    // Prefer the explicit "More"/"More options" menu label when present;
    // otherwise pick the rightmost candidate (the post menu sits at the
    // far end of the header row, after any Grok/other header buttons).
    const preferred = candidates.find((el) => /more/i.test(el.getAttribute("aria-label") || ""));
    return preferred || candidates[candidates.length - 1] || null;
  }

  function caretForArticle(article) {
    const classic =
      [...article.querySelectorAll(CARET)].find(
        (caret) =>
          caret.closest(ARTICLE) === article && isHeaderCaret(caret, article),
      ) || null;
    return classic || structuralMenuButton(article);
  }

  function clickElement(el) {
    el.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true, view: window }),
    );
  }

  function waitFor(find, timeoutMs) {
    return new Promise((resolve) => {
      const deadline = Date.now() + timeoutMs;
      const tick = () => {
        const found = find();
        if (found) {
          resolve(found);
        } else if (Date.now() >= deadline) {
          resolve(null);
        } else {
          window.setTimeout(tick, 50);
        }
      };
      tick();
    });
  }

  function isVisible(el) {
    return el.getClientRects().length > 0;
  }

  function normalizedText(el) {
    return (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
  }

  function findOpenMenu() {
    const menus = [...document.querySelectorAll('[role="menu"]')].filter(isVisible);
    return menus.length ? menus[menus.length - 1] : null;
  }

  function findMenuItem(menu, kind, screenName) {
    const items = [
      ...menu.querySelectorAll(
        '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]',
      ),
    ];
    if (kind === "conversation") {
      return (
        items.find((item) => /mute this conversation/i.test(normalizedText(item))) || null
      );
    }
    if (kind === "notinterested") {
      return (
        items.find((item) => /^Not interested(?:\s|$)/i.test(normalizedText(item))) || null
      );
    }
    // Profile mute. Deliberately exclude the conversation / notifications
    // entries so this button can never mute the wrong thing.
    return (
      items.find((item) => {
        const text = normalizedText(item);
        if (!/^Mute(?:\s|$)/i.test(text)) return false;
        if (/conversation/i.test(text) || /notification/i.test(text)) return false;
        if (!screenName) return true;
        return (
          text.toLowerCase().includes("@" + screenName.toLowerCase()) ||
          /^Mute$/i.test(text)
        );
      }) || null
    );
  }

  function closeOpenMenu() {
    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        code: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
  }

  let toastEl = null;
  let toastTimer = null;
  function showToast(message, durationMs) {
    if (!toastEl || !toastEl.isConnected) {
      toastEl = document.createElement("div");
      toastEl.className = "xqm-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.add("xqm-toast-show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove("xqm-toast-show");
    }, durationMs || 3000);
  }

  function waitForDetach(el, timeoutMs) {
    return new Promise((resolve) => {
      if (!el || !el.isConnected) { resolve(true); return; }
      let done = false;
      const finish = (removed) => {
        if (done) return;
        done = true;
        observer.disconnect();
        window.clearTimeout(timer);
        resolve(removed);
      };
      const observer = new MutationObserver(() => {
        if (!el.isConnected) finish(true);
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
      const timer = window.setTimeout(() => finish(false), timeoutMs);
    });
  }

  async function confirmIfDialogAppears(article, menu) {
    // "Mute this conversation" may ask for confirmation in a dialog whose
    // affirmative button is labelled exactly "Mute". Profile mute usually
    // applies immediately with no dialog. Resolve as soon as the dialog is
    // handled, the post is removed, or the menu has closed and no dialog has
    // appeared shortly after; never wait a fixed 900ms when there is no dialog.
    return await new Promise((resolve) => {
      let done = false;
      let menuGoneAt = 0;
      let graceTimer = 0;
      const dialogButton = () => {
        const buttons = [
          ...document.querySelectorAll(
            '[role="alertdialog"] button, [role="dialog"] button',
          ),
        ];
        return (
          buttons.find(
            (btn) => isVisible(btn) && /^Mute$/i.test(normalizedText(btn)),
          ) || null
        );
      };
      const finish = () => {
        if (done) return;
        done = true;
        observer.disconnect();
        window.clearTimeout(timer);
        window.clearTimeout(graceTimer);
        resolve();
      };
      const check = () => {
        const button = dialogButton();
        if (button) {
          clickElement(button);
          finish();
          return;
        }
        if (article && !article.isConnected) {
          finish();
          return;
        }
        const menuOpen = menu && menu.isConnected && isVisible(menu);
        if (!menuOpen) {
          if (!menuGoneAt) {
            menuGoneAt = Date.now();
            graceTimer = window.setTimeout(check, 110);
          } else if (Date.now() - menuGoneAt >= 90) {
            finish();
          }
        } else {
          menuGoneAt = 0;
          window.clearTimeout(graceTimer);
          graceTimer = 0;
        }
      };
      const observer = new MutationObserver(check);
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["style", "class", "hidden", "aria-hidden"],
      });
      const timer = window.setTimeout(finish, 1200);
      check();
    });
  }

  function reducedMotion() {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
    catch (e) { return false; }
  }

  // Conversation mute means one thing: this thread will not notify you again.
  // So it gets a quiet frame ring on the post itself and a compact bell/slash
  // badge with its sound waves dying - no canvas, no particles, no engine.
  function fxBlink(el) {
    if (!el || !el.isConnected || reducedMotion()) return;
    var veil = document.createElement("div");
    veil.className = "xqm-conv-blink";
    veil.setAttribute("aria-hidden", "true");
    el.appendChild(veil);
    window.setTimeout(function () { if (veil.isConnected) veil.remove(); }, 480);
  }

  // <icons:fx>
  // Plays the selected effect's flourish on the post, once. Guarded so a
  // second click or a recycled node cannot stack two runs, and every keyframe
  // returns to identity, so an interrupted run cannot leave the post dimmed,
  // blurred or displaced.
  var FX_ACTIVE = new WeakSet();

  // <icons:exit>
  // A profile mute DELETES the post: X unmounts it the moment the mute is
  // confirmed, so there is nothing left to animate. The only way to play an
  // exit is to snapshot the post first and animate the snapshot while X tears
  // the real one down. The clone is detached from React's tree, so React will
  // never reconcile into it, and it carries no ids and none of our buttons.
  var currentGhost = null;

  function removeGhost(ghost) {
    if (!ghost) return;
    if (ghost.__xqmTimer) window.clearTimeout(ghost.__xqmTimer);
    if (ghost.isConnected) ghost.remove();
    if (currentGhost === ghost) currentGhost = null;
  }

  function snapshotForExit(article) {
    if (!article || !article.isConnected) return null;
    // No effect selected means no animation: do not pay for a clone.
    if (!EFFECT_FX[ACTIVE_EFFECT]) return null;
    var rect = article.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    removeGhost(currentGhost); // never stack snapshots

    var ghost = article.cloneNode(true);
    ghost.removeAttribute("id");
    for (var node of ghost.querySelectorAll("[id]")) node.removeAttribute("id");
    // Our own controls must not appear in the snapshot, and must not be
    // focusable duplicates of the live ones.
    for (var own of ghost.querySelectorAll(".xqm-actions")) own.remove();
    for (var btn of ghost.querySelectorAll("button")) btn.setAttribute("tabindex", "-1");

    ghost.classList.add("xqm-ghost");
    // Positioning is set INLINE on purpose. The page's own stylesheets also
    // target posts (X sets position/overflow on tweet containers, and any
    // single-class rule that comes later in the document beats our sheet).
    // An inline declaration is the only thing page CSS cannot override, and
    // a clone that is not fixed lands in document flow at the bottom of the
    // page, where nobody ever sees it.
    ghost.style.position = "fixed";
    ghost.style.top = rect.top + "px";
    ghost.style.left = rect.left + "px";
    ghost.style.width = rect.width + "px";
    ghost.style.height = rect.height + "px";
    ghost.style.margin = "0";
    ghost.style.zIndex = "2147483000";

    // Keep the clone detached until the exit actually starts; appending it
    // here would paint a frozen copy over the live post while X is still
    // processing the mute (the 900ms-stall bug).
    ghost.__xqmRect = rect;
    currentGhost = ghost;

    // Safety net: a snapshot must never outlive its purpose, whatever happens
    // to the mute that created it.
    ghost.__xqmTimer = window.setTimeout(function () { removeGhost(ghost); }, 6000);
    return ghost;
  }

  function playArticleFx(article) {
    if (!article || !article.isConnected) return;
    if (!EFFECT_FX[ACTIVE_EFFECT]) return; // "off" means: no flourish at all
    if (FX_ACTIVE.has(article)) return;

    // Conversation mute leaves the post in place: one smooth theme-coloured
    // blink on the post frame, no badge/underline clutter.
    FX_ACTIVE.add(article);
    clearArticleFx(article);
    article.classList.add("xqm-f-" + (EFFECT_FAMILY[ACTIVE_EFFECT] || "none"));
    fxBlink(article);

    window.setTimeout(function () {
      clearArticleFx(article);
      FX_ACTIVE.delete(article);
    }, 480);
  }

  function appendCulturalFx(ghost, dur, kind, screenName) {
    function meta(text, side) {
      var m = document.createElement("div");
      m.className = "xqm-fx-meta" + (side === "right" ? " xqm-fx-meta-right" : "");
      m.setAttribute("aria-hidden", "true");
      m.textContent = text;
      ghost.appendChild(m);
    }
    function layer(cls) {
      var el = document.createElement("div");
      el.className = cls;
      el.setAttribute("aria-hidden", "true");
      ghost.appendChild(el);
      return el;
    }
    var fx = ACTIVE_EFFECT;

    // Profile mute = identity erasure: the @handle gets an ink bar and
    // the avatar desaturates and drops out. That is the whole ceremony;
    // everything else is the effect's own voice.
    if (kind === "profile") {
      ghost.classList.add("xqm-action-profile");
      meta((screenName ? "@" + screenName + " " : "") + "MUTED");
      var nodes = ghost.querySelectorAll("span, a");
      for (var ni = 0; ni < nodes.length && ni < 90; ni++) {
        var t = (nodes[ni].textContent || "").trim();
        if (screenName && t.toLowerCase() === "@" + screenName.toLowerCase()) {
          nodes[ni].classList.add("xqm-author-handle");
        }
      }
      var avatars = ghost.querySelectorAll('[data-post-avatar="true"], img[src*="profile_images"]');
      for (var ai = 0; ai < avatars.length; ai++) avatars[ai].classList.add("xqm-author-avatar");
    }
    if (kind === "notinterested") {
      // Not interested = skip: one fast dismiss swipe, a SKIPPED chip.
      ghost.classList.add("xqm-action-skip");
      meta("SKIPPED", "right");
      layer("xqm-skip-swipe");
    }

    // Effect-specific staging. Each one recreates the actual artifact it
    // references -- MK's announcer beats, GTA's death screen, Win95's
    // illegal-operation boxes, the SMPTE bars, the comic starburst --
    // with as few layers as the real thing needs. All reduced-motion safe.
    if (fx === "fade") {
      // Redacted document: black ink bars sweep across the post's own
      // text lines, one after another, like a censor working the page.
      var rpr = ghost.__xqmRect || { width: 360, height: 180 };
      var rCount = Math.max(3, Math.min(8, Math.round(rpr.height / 72)));
      var rWids = [72, 84, 54, 78, 62, 88, 48, 70];
      for (var ri = 0; ri < rCount; ri++) {
        var rbar = layer("xqm-redact-bar");
        rbar.style.setProperty("--i", ri);
        rbar.style.top = (30 + (ri * 58) / Math.max(1, rCount - 1)) + "%";
        rbar.style.width = rWids[ri % rWids.length] + "%";
      }
    } else if (fx === "fold") {
      // Letter fold: the crease burns in at the fold line; the ghost's
      // own keyframes do the folding. A fold needs a crease, not props.
      layer("xqm-fold-crease");
    } else if (fx === "slide") {
      // Swipe-dismiss: the flick itself is the whole effect. The ghost
      // keyframes carry it out; no props.
    } else if (fx === "fatality") {
      // MK: the arena dims, FINISH HIM flickers, then the FATALITY title
      // slams on its own beat (the label below, styled like the arcade
      // lettering). Two layers, one combo.
      layer("xqm-fx-dim");
      layer("xqm-finish-him").textContent = "FINISH HIM";
    } else if (fx === "toasty") {
      // MKII's uppercut easter egg: the post pops up, and the toasty guy
      // slides in from the lower-right corner -- one small framed face
      // (hair, shades, grin) with the word beside it. That's the bit.
      var pop = layer("xqm-toasty-pop");
      pop.appendChild(document.createElement("i"));
      var word = document.createElement("b");
      word.textContent = "TOASTY!";
      pop.appendChild(word);
    } else if (fx === "bonk") {
      // Comic KO: the mallet swings in and strikes on the hit beat; the
      // verdict label below IS the starburst (jagged burst, halftone
      // dots, hard ink outline) like the Batman fight captions.
      var hammer = layer("xqm-bonk-hammer");
      hammer.appendChild(document.createElement("i"));
    } else if (fx === "stamp") {
      // Rubber stamp: the verdict label below is the stamp itself --
      // double border, crooked press, ink color. The post is stamped
      // flat by its own keyframes. Nothing else to add.
    } else if (fx === "ratio") {
      // L + ratio: a single giant L drops behind the post -- the meme's
      // own artifact -- and the label seals it.
      layer("xqm-ratio-l").textContent = "L";
    } else if (fx === "bruh") {
      // The deadpan beat: three dots land one beat apart, the post
      // deflates and tips over, and the flattest word in the set lands
      // last. The restraint IS the reference.
      for (var di = 0; di < 3; di++) {
        var sighDot = layer("xqm-bruh-dot");
        sighDot.style.setProperty("--i", di);
      }
    } else if (fx === "yeet") {
      // Thrown at high velocity: wind-up, launch up the arc with spin,
      // three motion streaks chasing it out.
      for (var si = 0; si < 3; si++) {
        var streak = layer("xqm-yeet-streak");
        streak.style.setProperty("--i", si);
      }
    } else if (fx === "blackhole") {
      // GTA death screen: the post drains to grayscale with a slow zoom,
      // collapses into a single bright-ringed point, and WASTED lands in
      // red on its own beat.
      layer("xqm-fx-dim");
      layer("xqm-horizon");
    } else if (fx === "shred") {
      // Cross-cut shredder: the machine housing sits across the bottom
      // edge, the post is dragged down through the slot by its own
      // keyframes, and paper strips flutter out below the cutters.
      layer("xqm-shred-slot");
      var spr = ghost.__xqmRect || { width: 360, height: 180 };
      for (var spi = 0; spi < 7; spi++) {
        var strip = layer("xqm-paper-strip");
        strip.style.left = (6 + spi * 13) + "%";
        strip.style.setProperty("--i", spi);
        strip.style.setProperty("--drop", Math.round(Math.max(28, Math.min(spr.height * 0.3, 140))) + "px");
      }
    } else if (fx === "confetti") {
      // Party popper: the cone kicks once in the corner and fires its
      // load in a single radial burst; pieces tumble and fall.
      layer("xqm-popper");
      var colors = ["#f0abfc", "#f472b6", "#fcd34d", "#67e8f9", "#4ade80", "#fb923c"];
      var cpr = ghost.__xqmRect || { width: 360, height: 180 };
      var cCount = Math.max(18, Math.min(28, Math.round((cpr.width * cpr.height) / 4600)));
      for (var ci = 0; ci < cCount; ci++) {
        var bit = layer("xqm-confetti-bit");
        // Fan the burst up and to the left from the cone's mouth, a
        // quarter-fan like a real popper (not a uniform ring).
        var ang = (92 + (ci % 9) * 10) * Math.PI / 180;
        var dist = Math.round((0.3 + (ci % 5) * 0.12) * Math.max(cpr.width, cpr.height));
        bit.style.left = "74%";
        bit.style.top = "80%";
        bit.style.background = colors[ci % colors.length];
        bit.style.setProperty("--x", Math.round(Math.cos(ang) * dist) + "px");
        bit.style.setProperty("--y", Math.round(-Math.sin(ang) * dist) + "px");
        bit.style.setProperty("--r", Math.round((ci % 2 ? 1 : -1) * (360 + (ci % 6) * 130)) + "deg");
        bit.style.setProperty("--delay", Math.round((ci % 4) * 28) + "ms");
        bit.style.setProperty("--d", Math.round(420 + (ci % 7) * 60) + "ms");
      }
    } else if (fx === "popups") {
      // Windows 95 death: illegal-operation dialogs cascade in with the
      // real chrome (silver face, bevels, navy title bar, Tahoma), each
      // OK presses itself, then the blue screen takes the whole post.
      layer("xqm-fx-dim");
      var stack = document.createElement("div");
      stack.className = "xqm-errstack";
      stack.setAttribute("aria-hidden", "true");
      ERROR_WINDOWS.forEach(function (pair, i) {
        var win = document.createElement("div");
        win.className = "xqm-errwin";
        win.style.setProperty("--i", i);
        var bar = document.createElement("div");
        bar.className = "xqm-errwin-bar";
        var title = document.createElement("span");
        title.textContent = pair[0];
        var close = document.createElement("span");
        close.className = "xqm-errwin-close";
        close.textContent = "\u00D7";
        bar.append(title, close);
        var body = document.createElement("p");
        body.textContent = pair[1];
        var ok = document.createElement("button");
        ok.type = "button";
        ok.tabIndex = -1;
        ok.textContent = "OK";
        win.append(bar, body, ok);
        stack.appendChild(win);
      });
      ghost.appendChild(stack);
      var bsod = layer("xqm-bsod");
      var bsodHead = document.createElement("b");
      bsodHead.textContent = "A fatal exception 0E has occurred at 0028:C0011E36.";
      var bsodBody = document.createElement("span");
      bsodBody.textContent = "The current application will be terminated.";
      var bsodKey = document.createElement("i");
      bsodKey.textContent = "* Press any key to continue";
      bsod.append(bsodHead, bsodBody, bsodKey);
    } else if (fx === "glitch") {
      // Broadcast failure: static snaps, RGB tears ride the scanlines,
      // then the channel dies and the SMPTE bars card takes the frame
      // with NO SIGNAL over it.
      layer("xqm-static");
      layer("xqm-fx-scanlines");
      var gTop = [24, 48, 70];
      for (var gi = 0; gi < 3; gi++) {
        var gbar = layer("xqm-glitch-bar");
        gbar.style.setProperty("--i", gi);
        gbar.style.top = gTop[gi] + "%";
      }
      layer("xqm-smpte");
      layer("xqm-nosignal").textContent = "NO SIGNAL";
    } else if (fx === "cyber") {
      // Targeting HUD: lock-on brackets tighten onto the post, one scan
      // pass, a typed readout resolves the subject. Then the data wipes
      // column by column (the ghost's own keyframes).
      layer("xqm-reticle");
      layer("xqm-scanbeam");
      var readout = layer("xqm-cyber-readout");
      readout.textContent =
        "TGT " + (screenName ? "@" + screenName : "UNKNOWN") + "\nLOCK \u2192 PURGED";
    }

    // The verdict word: timed per effect (FX_LABEL_BEAT) so it lands on the
    // hit beat, and always finishes fading inside the exit window.
    var spec = FX_LABELS[fx];
    if (spec) {
      var box = document.createElement("div");
      box.className = "xqm-fx-label xqm-fx-label-" + (spec[1] || "slam");
      box.setAttribute("aria-hidden", "true");
      var beat = Object.prototype.hasOwnProperty.call(FX_LABEL_BEAT, fx)
        ? FX_LABEL_BEAT[fx]
        : 60;
      box.style.animationDelay = beat + "ms";
      box.style.animationDuration = Math.max(300, (dur || 700) - beat - 40) + "ms";
      var span = document.createElement("span");
      span.textContent = spec[0];
      if (fx === "glitch") span.setAttribute("data-txt", spec[0]);
      box.appendChild(span);
      if (spec[2]) {
        var small = document.createElement("small");
        small.textContent = spec[2];
        box.appendChild(small);
      }
      ghost.appendChild(box);
    }
  }

  function playExitFx(ghost, durationMs, verdict, kind, screenName) {
    if (!ghost) return;
    var cls = EFFECT_FX[ACTIVE_EFFECT];
    if (!cls) { removeGhost(ghost); return; }
    if (reducedMotion()) { removeGhost(ghost); return; }
    // Append to <html> rather than <body>: if a host page puts a transform or
    // containment on body, a fixed-position child of body is positioned and
    // clipped relative to body instead of the viewport.
    if (!ghost.isConnected) document.documentElement.appendChild(ghost);

    // Add the exit classes so the CSS keyframes start on the same clock.
    ghost.classList.add("xqm-fx", cls, "xqm-f-" + (EFFECT_FAMILY[ACTIVE_EFFECT] || "none"));
    // Belt-and-braces inline animation/positioning: survives any staging/CSS
    // refresh race and guarantees the clone is visible at the exact old rect.
    var dur = durationMs || (ACTIVE_EFFECT === "fold" ? 260 : ACTIVE_EFFECT === "slide" ? 220 : 240);
    var rect = ghost.__xqmRect;
    // Adaptive scale: the real post rect drives label sizes, burst geometry
    // and layer density so wide/tall posts feel filled, not letterboxed.
    var pw = rect && rect.width ? rect.width : 360;
    var ph = rect && rect.height ? rect.height : 180;
    var pScale = Math.max(0.82, Math.min(2.1, pw / 360));
    var hScale = Math.max(0.85, Math.min(2.8, ph / 200));
    ghost.style.setProperty("--xqm-post-w", Math.round(pw) + "px");
    ghost.style.setProperty("--xqm-post-h", Math.round(ph) + "px");
    ghost.style.setProperty("--xqm-post-scale", pScale.toFixed(3));
    ghost.style.setProperty("--xqm-post-hscale", hScale.toFixed(3));
    ghost.style.setProperty("--xqm-burst-size", Math.round(Math.min(Math.max(pw * 0.72, 150), Math.max(ph * 0.9, 150), 460)) + "px");
    var pin = function (prop, value) { ghost.style.setProperty(prop, String(value), "important"); };
    pin("position", "fixed");
    pin("visibility", "visible");
    pin("display", "block");
    pin("z-index", "2147483646");
    if (rect) {
      pin("top", rect.top + "px");
      pin("left", rect.left + "px");
      pin("width", rect.width + "px");
      pin("height", rect.height + "px");
    }
    ghost.style.animationName = cls;
    ghost.style.animationDuration = dur + "ms";
    ghost.style.animationTimingFunction = "cubic-bezier(0.05, 0.7, 0.1, 1)";
    ghost.style.animationFillMode = "both";
    if (verdict) {
      var stamp = document.createElement("div");
      stamp.className = "xqm-verdict xqm-f-heat";
      stamp.setAttribute("aria-hidden", "true");
      stamp.setAttribute("data-verdict", verdict);
      stamp.textContent = verdict;
      ghost.appendChild(stamp);
      if (kind === "profile") {
        var sub = document.createElement("div");
        sub.className = "xqm-verdict-sub xqm-f-heat";
        sub.setAttribute("aria-hidden", "true");
        sub.textContent = "IDENTITY REMOVED FROM FEED";
        ghost.appendChild(sub);
      }
    }
    appendCulturalFx(ghost, dur, kind, screenName);
    window.__xqm.lastExit = {
      effect: ACTIVE_EFFECT,
      dur: dur,
      verdict: verdict,
      rect: rect,
      style: ghost.getAttribute("style"),
    };
    if (DEBUG) console.log("[slop-mutter debug] exit", window.__xqm.lastExit);

    var timer = 0;
    var onEnd = function (event) {
      if (event.target !== ghost) return;
      ghost.removeEventListener("animationend", onEnd);
      window.clearTimeout(timer);
      removeGhost(ghost);
    };

    ghost.addEventListener("animationend", onEnd);
    var fallbackMs = dur + 250;
    timer = window.setTimeout(function () {
      ghost.removeEventListener("animationend", onEnd);
      removeGhost(ghost);
    }, fallbackMs);
  }
  // </icons:exit>

  function clearArticleFx(el) {
    if (!el) return;
    el.classList.remove("xqm-fx");
    for (var name in EFFECT_FX) {
      if (EFFECT_FX[name]) el.classList.remove(EFFECT_FX[name]);
    }
    // Color family is set on the post for the duration of the flourish so the
    // confirmation underline matches the effect, then removed with everything
    // else. A post must never keep state it did not have before the click.
    for (var fam in { heat: 1, acid: 1, chaos: 1, force: 1, social: 1, cyber: 1, system: 1, none: 1 }) {
      el.classList.remove("xqm-f-" + fam);
    }
  }

  // </icons:fx>

  var automatingTimer = 0;
  function beginAutomating() {
    window.clearTimeout(automatingTimer);
    document.documentElement.classList.add("xqm-automating");
  }
  function endAutomating() {
    window.clearTimeout(automatingTimer);
    automatingTimer = window.setTimeout(function () {
      document.documentElement.classList.remove("xqm-automating");
    }, 220);
  }

  var feedbackWatchUntil = 0;
  var feedbackAnimated = new WeakSet();
  var FEEDBACK_RE = /(?:(?:fewer|less)\s+posts?|posts?\s+(?:like\s+this|similar)|post\s+(?:is\s+)?(?:not\s+)?relevant|irrelevant|not\s+interested|don'?t\s+show)/i;

  var feedbackPoll = 0;
  var FEEDBACK_SEL = '[role="status"], [role="alert"], [role="dialog"], [role="alertdialog"], [role="menu"], [data-testid*="toast" i], [data-testid*="feedback" i], [aria-live]';
  function scanFeedbackDocument() {
    if (Date.now() > feedbackWatchUntil) {
      window.clearInterval(feedbackPoll);
      feedbackPoll = 0;
      return;
    }
    var nodes = document.querySelectorAll(FEEDBACK_SEL);
    for (var n of nodes) {
      if (!n.getClientRects().length) continue;
      var txt = (n.innerText || n.textContent || "").replace(/\s+/g, " ").trim();
      if (txt && txt.length <= 320 && FEEDBACK_RE.test(txt)) {
        animateFeedbackIn(n);
        return;
      }
    }
  }
  function armFeedbackWatch() {
    feedbackWatchUntil = Date.now() + 6000;
    window.clearInterval(feedbackPoll);
    feedbackPoll = window.setInterval(scanFeedbackDocument, 250);
    window.setTimeout(function () {
      if (feedbackPoll) { window.clearInterval(feedbackPoll); feedbackPoll = 0; }
    }, 6300);
  }

  function feedbackInk() {
    // Ensure data-xqm-theme is current before resolving the family token, so
    // light / dim / black always pick their measured ink tier.
    applyTheme();
    var fam = EFFECT_FAMILY[ACTIVE_EFFECT] || "none";
    var probe = document.createElement("span");
    probe.className = "xqm-f-" + fam + " xqm-actions";
    probe.style.cssText = "position:fixed;left:-9999px;top:-9999px;pointer-events:none";
    document.documentElement.appendChild(probe);
    var ink = getComputedStyle(probe).getPropertyValue("--xqm-effect-ink").trim();
    probe.remove();
    if (!ink || ink.indexOf("rgb") !== 0) return "rgb(23, 122, 190)";
    return ink;
  }

  function withAlpha(color, alpha) {
    var m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(color || "");
    if (!m) return color;
    return "rgba(" + m[1] + ", " + m[2] + ", " + m[3] + ", " + alpha + ")";
  }

  function feedbackMotion() {
    var theme = (document.documentElement.getAttribute(THEME_ATTR) || detectTheme());
    var fx = ACTIVE_EFFECT;
    var p = {
      fromX: 0, fromY: 12, rot: 0, scale: 0.98,
      easing: "cubic-bezier(0.05, 0.7, 0.1, 1)", dur: 380,
      shadow: theme === "light" ? 0.32 : 0.48,
      glow: theme === "light" ? 0.18 : 0.3,
    };
    if (fx === "fold" || fx === "toasty") {
      p.fromY = -12; p.scale = 0.97;
    } else if (fx === "slide" || fx === "ratio" || fx === "yeet") {
      p.fromX = 22; p.fromY = 0; p.easing = "cubic-bezier(0.2, 0, 0, 1)";
    } else if (fx === "fatality" || fx === "bonk" || fx === "stamp") {
      p.fromY = 18; p.scale = 0.92; p.rot = fx === "bonk" ? -1.2 : 0; p.dur = 320;
      p.easing = "cubic-bezier(0.05, 0.7, 0.1, 1)";
    } else if (fx === "bruh" || fx === "blackhole") {
      p.fromY = 16; p.scale = 0.95; p.dur = 420;
    } else if (fx === "popups" || fx === "glitch" || fx === "cyber") {
      p.fromY = 8; p.scale = 0.96; p.easing = "cubic-bezier(0.2, 0, 0, 1)";
    } else if (fx === "confetti") {
      p.fromY = 20; p.rot = -1.5; p.scale = 0.94; p.dur = 340;
    } else if (fx === "shred") {
      p.fromY = -10; p.scale = 0.96; p.easing = "cubic-bezier(0.2, 0, 0, 1)"; p.dur = 340;
    } else if (fx === "fade" || fx === "off") {
      p.fromY = 10; p.scale = 0.985; p.dur = 360;
    }
    return p;
  }

  function animateFeedbackIn(root) {
    if (Date.now() > feedbackWatchUntil || reducedMotion()) return;
    if (!root || root.nodeType !== 1) return;
    if (typeof Element.prototype.animate !== "function") return;
    var w = window.innerWidth, h = window.innerHeight;
    var all = [root].concat(Array.from(root.querySelectorAll("*")));
    for (var el of all) {
      if (feedbackAnimated.has(el)) continue;
      if (!el.getClientRects().length) continue;
      if (el.closest(".xqm-toast, .xqm-ghost, .xqm-actions, .xqm-fx-label, .xqm-verdict")) continue;
      var text = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
      if (!text || text.length > 320 || !FEEDBACK_RE.test(text)) continue;
      var rect = el.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 18) continue;
      if (el.querySelector("article")) continue;
      var role = (el.getAttribute("role") || "").toLowerCase();
      var isDialog = /dialog|alertdialog|menu/.test(role) || /alert|status/.test(role);
      // Skip huge containers unless they are an actual dialog/toast surface.
      var maxArea = isDialog ? 0.9 : 0.42;
      if (rect.width * rect.height > w * h * maxArea) continue;
      var p = feedbackMotion();
      var ink = feedbackInk();
      var ring = withAlpha(ink, p.shadow);
      var glow = withAlpha(ink, p.glow);
      var scale = isDialog || rect.width > 260 ? Math.min(p.scale, 0.96) : p.scale;
      feedbackAnimated.add(el);
      el.animate(
        [
          {
            opacity: 0,
            transform: "translate(" + p.fromX + "px," + p.fromY + "px) rotate(" + p.rot + "deg) scale(" + scale + ")",
            boxShadow: "0 0 0 0px " + ring + ", 0 0 0 " + glow,
          },
          {
            opacity: 1,
            transform: "translate(0px,0px) rotate(0deg) scale(1.012)",
            boxShadow: "0 0 0 1px " + ring + ", 0 14px 36px " + glow,
            offset: 0.66,
          },
          {
            opacity: 1,
            transform: "translate(0px,0px) rotate(0deg) scale(1)",
            boxShadow: "0 0 0 0px transparent, 0 0 0 transparent",
          },
        ],
        { duration: p.dur, easing: p.easing, fill: "none" }
      );
      var options = Array.from(el.querySelectorAll('button, [role="button"], a[role="button"]'));
      options.forEach(function (btn, i) {
        if (feedbackAnimated.has(btn)) return;
        feedbackAnimated.add(btn);
        btn.animate(
          [
            {
              opacity: 0,
              transform: "translateY(7px) scale(0.98)",
              boxShadow: "0 0 0 0px " + ring,
            },
            {
              opacity: 1,
              transform: "translateY(0) scale(1)",
              boxShadow: "0 0 0 1px " + ring,
              offset: 0.7,
            },
            {
              opacity: 1,
              transform: "translateY(0) scale(1)",
              boxShadow: "0 0 0 0px transparent",
            },
          ],
          {
            duration: 280,
            delay: 130 + i * 65,
            easing: p.easing,
            fill: "backwards",
          }
        );
      });
      if (DEBUG) console.log("[slop-mutter debug] feedback animated", { effect: ACTIVE_EFFECT, theme: document.documentElement.getAttribute(THEME_ATTR), ink: ink, role: role, text: text.slice(0, 90), options: options.length });
      return;
    }
  }

  function releaseCaretFocus(caret) {
    if (!caret) return;
    const blurIfFocused = () => {
      if (caret.isConnected && document.activeElement === caret) caret.blur();
    };
    blurIfFocused();
    window.setTimeout(blurIfFocused, 0);
    window.setTimeout(blurIfFocused, 120);
    window.setTimeout(blurIfFocused, 300);
  }

  async function runMute(button, kind, article) {
    const caret = caretForArticle(article);
    if (!caret || button.disabled) return;
    const screenName = screenNameFromArticle(article);
    button.disabled = true;
    let ghost = null;
    let exitStarted = false;
    let hiddenVisibility = null;
    try {
      // Hide the native menu/dialog chrome while we drive it programmatically,
      // so the action feels like the button itself instead of a menu flash.
      beginAutomating();
      // The native trigger shows its focus/open ring when the menu is driven
      // programmatically; keep it visually quiet while our button owns the action.
      caret.classList.add("xqm-caret-quiet");
      clickElement(caret);

      const menu = await waitFor(findOpenMenu, 2000);
      if (!menu) {
        showToast("Could not open the post menu. X may have changed its layout.");
        return;
      }

      const item = findMenuItem(menu, kind, screenName);
      if (!item) {
        closeOpenMenu();
        showToast(
          kind === "profile"
            ? "Mute profile is not available for this post" +
                (screenName ? " (@" + screenName + ")" : "") +
                "."
            : kind === "notinterested"
              ? "Not interested is not available for this post."
              : "Mute conversation is not available for this post.",
        );
        return;
      }

      const removesPost = kind === "profile" || kind === "notinterested";
      const liveExit = !!EFFECT_FX[ACTIVE_EFFECT];
      // Grand ceremony window: profile exits get a full three-act staging
      // (summons, verdict, send-off); the skip stays a beat snappier.
      const exitMs = kind === "notinterested" ? 720 : 1000;
      // Snapshot BEFORE the click: Not interested removes the post
      // synchronously during the click dispatch, so a later snapshot is gone.
      if (removesPost) ghost = snapshotForExit(article);

      if (liveExit && removesPost && ghost) {
        // Play the full exit while the live row is hidden but still occupying
        // its layout space. The native menu click is delayed just enough that
        // X's removal lands at the end of the motion (no clone over reflow).
        hiddenVisibility = article.style.visibility;
        article.style.visibility = "hidden";
        exitStarted = true;
        playExitFx(
          ghost,
          exitMs,
          EDITORIAL_EFFECTS[ACTIVE_EFFECT]
            ? (kind === "notinterested"
                ? "NOT INTERESTED"
                : (screenName ? "MUTED @" + screenName : "MUTED"))
            : null,
          kind,
          screenName
        );
        const lead = kind === "notinterested" ? exitMs - 20 : 430;
        await new Promise(function (resolve) { window.setTimeout(resolve, lead); });
      }

      if (item.isConnected) {
        clickElement(item);
      } else {
        // Menu timed out during a long animation: reopen once and retry.
        clickElement(caret);
        const menu2 = await waitFor(findOpenMenu, 1000);
        const item2 = menu2 ? findMenuItem(menu2, kind, screenName) : null;
        if (item2) clickElement(item2);
      }
      if (kind === "notinterested") armFeedbackWatch();
      // X can restore keyboard focus to the ... trigger when the menu closes;
      // because the menu was opened programmatically that shows a focus ring
      // around the dots. Release it once the menu action has been dispatched.
      releaseCaretFocus(caret);
      if (kind !== "notinterested") {
        await confirmIfDialogAppears(article, menu);
      }
      const originalIcon = [...button.childNodes];
      button.classList.add("xqm-done");
      button.replaceChildren(buildIcon("check"));
      window.setTimeout(() => {
        button.classList.remove("xqm-done");
        button.replaceChildren(...originalIcon);
      }, 2000);
      if (kind === "conversation") {
        // A conversation mute leaves the post on screen, so the flourish is
        // the only feedback on the post itself.
        playArticleFx(article);
      } else if (liveExit) {
        exitStarted = true;
        await waitForDetach(article, kind === "notinterested" ? 300 : 1100);
      } else {
        // Optional effects: wait for the real detach boundary so the clone
        // starts exactly when the row leaves.
        exitStarted = true;
        await waitForDetach(article, kind === "notinterested" ? 350 : 700);
        playExitFx(ghost);
      }
      showToast(
        kind === "profile"
          ? "Muted" + (screenName ? " @" + screenName : " profile") + "."
          : kind === "notinterested"
            ? "Not interested in this post."
            : "Conversation muted.",
      );
    } finally {
      // Any path that did not hand the snapshot to an animation must drop it
      // now, or a failed mute would leave a copy of the post pinned on screen.
      if (ghost && !exitStarted) removeGhost(ghost);
      if (article && article.isConnected && hiddenVisibility !== null) {
        article.style.visibility = hiddenVisibility;
      }
      endAutomating();
      releaseCaretFocus(caret);
      if (caret && caret.isConnected) caret.classList.remove("xqm-caret-quiet");
      button.disabled = false;
    }
  }

  function makeButton(kind, article, screenName) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "xqm-btn xqm-" + kind;
    button.dataset.xqmKind = kind;
    const label =
      kind === "profile"
        ? screenName
          ? "Mute @" + screenName
          : "Mute profile"
        : kind === "notinterested"
          ? "Not interested in this post"
          : "Mute conversation";
    button.setAttribute("aria-label", label);
    button.title = label;
    button.appendChild(buildIcon(kind, ACTIVE_EFFECT, true));
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      // X virtualizes/recycles post DOM nodes while scrolling, so resolve
      // the post from the button at click time instead of trusting the
      // article captured when the button was created.
      const currentArticle =
        button.closest(ARTICLE) || article;
      void runMute(button, kind, currentArticle);
    });
    return button;
  }

  function injectForCaret(caret) {
    // Skip only while our container is still in the document. X's React
    // frequently re-renders post headers and drops foreign nodes; a bare
    // dataset flag would then block re-insertion forever, whereas a stale
    // container reference correctly reads as disconnected.
    if (caret.__xqmContainer && caret.__xqmContainer.isConnected) return;
    const article = caret.closest(ARTICLE);
    if (!article) return;
    if (!isHeaderCaret(caret, article)) return;
    const authorAnchor = authorAnchorForArticle(article);
    const hasAuthor =
      article.querySelector('[data-testid="User-Name"] a[href]') ||
      authorAnchor ||
      screenNameFromArticle(article);
    if (!hasAuthor) return;

    const wrapper = caret.parentElement;
    if (!wrapper) return;

    // Idempotency guard: X re-renders can replace the caret node while
    // our container survives in the row, and a reloaded extension can
    // leave a second script instance observing the same page. Never
    // insert a second container into the same header row: adopt the
    // existing one and sweep any duplicates.
    // X pushes the menu button to the far right with margin-left:auto
    // on the button and/or its wrapper. A container inserted before
    // that wrapper gets stranded mid-row (the auto margin becomes an
    // empty gap before the dots), so we insert inside the wrapper
    // (below) and neutralize the button's own auto margin; our
    // cluster carries margin-left:auto instead (see content.css).
    caret.style.marginLeft = "0";
    const dedupeParent = wrapper;
    const existing = [...dedupeParent.children].filter(
      (el) => el.classList && el.classList.contains("xqm-actions"),
    );
    if (existing.length) {
      for (const dup of existing.slice(1)) dup.remove();
      caret.__xqmContainer = existing[0];
      return;
    }

    const screenName = screenNameFromArticle(article);
    const own = ownScreenName();
    const isOwnPost =
      own !== null &&
      screenName !== null &&
      own.toLowerCase() === screenName.toLowerCase();

    const container = document.createElement("div");
    container.className = "xqm-actions";
    if (!isOwnPost) {
      container.appendChild(makeButton("profile", article, screenName));
    }
    container.appendChild(makeButton("conversation", article, screenName));
    if (!isOwnPost) {
      container.appendChild(makeButton("notinterested", article, screenName));
    }

    // Inside the caret's wrapper, immediately before the caret: the
    // wrapper is what margin-left:auto pushes to the far right, so
    // the cluster lands flush left of the dots with no gap.
    caret.before(container);
    caret.__xqmContainer = container;
  }

  function scan() {
    // Cheap: one computed style read, and the DOM is only touched when the
    // detected polarity actually changes. This is how a theme switch made in
    // X's settings reaches us without a reload.
    applyTheme();
    for (const article of document.querySelectorAll(ARTICLE)) {
      const own = [...article.querySelectorAll(".xqm-actions")].filter(
        (el) => el.closest(ARTICLE) === article,
      );
      for (const dup of own.slice(1)) dup.remove();
      const caret = caretForArticle(article);
      if (caret) injectForCaret(caret);
    }
  }

  let scheduled = false;
  function scheduleScan() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(() => {
      scheduled = false;
      scan();
    });
  }

  new MutationObserver((mutations) => {
    scheduleScan();
    if (Date.now() > feedbackWatchUntil) return;
    for (const m of mutations) {
      if (m.type === "characterData") {
        if (m.target && m.target.parentElement) animateFeedbackIn(m.target.parentElement);
        continue;
      }
      for (const n of m.addedNodes) {
        if (n && n.nodeType === 1) animateFeedbackIn(n);
      }
    }
  }).observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  // X switches themes by swapping classes/styles on html/body without
  // necessarily replacing DOM nodes; watch those attributes too so all
  // injected controls/effects re-resolve their theme tokens live.
  new MutationObserver(scheduleScan).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["style", "class"],
  });
  if (document.body) {
    new MutationObserver(scheduleScan).observe(document.body, {
      attributes: true,
      attributeFilter: ["style", "class"],
    });
  }

  scan();

  if (DEBUG) {
    window.setTimeout(() => {
      const info = {
        posts: document.querySelectorAll(ARTICLE).length,
        carets: [...document.querySelectorAll(ARTICLE)].filter((a) => caretForArticle(a)).length,
        injected: document.querySelectorAll(".xqm-actions").length,
        profileButtons: document.querySelectorAll(".xqm-profile").length,
        conversationButtons: document.querySelectorAll(".xqm-conversation").length,
        notInterestedButtons: document.querySelectorAll(".xqm-notinterested").length,
      };
      console.log("[slop-mutter debug]", info);
      showToast(
        "Debug: posts=" + info.posts +
          " carets=" + info.carets +
          " injected=" + info.injected +
          " profileBtns=" + info.profileButtons +
          " convBtns=" + info.conversationButtons +
          " notInterestedBtns=" + info.notInterestedButtons,
        20000,
      );
    }, 2500);
  }
})();
