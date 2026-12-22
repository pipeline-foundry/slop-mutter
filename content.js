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
    buildIcon: function (kind, effect) { return buildIcon(kind, effect); },
    setEffect: function (name) { return setEffect(name); },
    playFx: function (el) { playArticleFx(el); },
    ghost: function (el) { return snapshotForExit(el); },
    exitFx: function (el) { playExitFx(el); },
    killFx: function () { if (window.__xqmFx) window.__xqmFx.kill(); },
    decode: function (el, ms) { fxDecode(el, ms); },
    effects: function () { return Object.keys(EFFECT_MARKS); },
    active: function () { return ACTIVE_EFFECT; },
  };

  // Primary selectors, with fallbacks in case X renames its testids: any
  // <article> post, and the header "More options" button by aria-label.
  const ARTICLE = 'article[data-testid="tweet"], article';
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
  var EFFECT_MOTION = window.__xqmIcons.EFFECT_MOTION;
  var EFFECT_FAMILY = window.__xqmIcons.EFFECT_FAMILY;
  var EFFECT_FX = window.__xqmIcons.EFFECT_FX;
  var CALM_EFFECTS = { fade: 1, fold: 1, slide: 1 };
  var buildIcon = window.__xqmIcons.buildIcon;

    const DEBUG = /xqmdebug/.test(window.location.search + window.location.hash);
  const RESERVED_PATHS = new Set([
    "home", "explore", "notifications", "messages", "bookmarks",
    "i", "settings", "compose", "search", "login", "signup",
  ]);

  // Icons are built with DOM APIs only (no innerHTML sinks); every
  // attribute value below is a static constant defined in this file.

  // <icons:variance>
  // ---- effect variants -------------------------------------------------
  // Each mute effect owns a mark drawn in a 10x10 box that replaces the
  // plain slash, plus one motion family. Base silhouette (person / bubble)
  // never changes, so the button still reads as "mute profile" /
  // "mute conversation" at a glance; the mark says *which* effect will play.
  // Marks are DOM-API built (no innerHTML), tag defaults to "path".
  var ACTIVE_EFFECT = "fade";

;

  // One motion family per effect: the button's mark previews the energy of
  // the effect. Everything is transform/opacity only (compositor-safe) and
  // is fully disabled under prefers-reduced-motion.
;

  // Color families, assigned by MEANING rather than decoration. Six families
  // keep the set coherent; twenty hues would be rainbow noise. Each value was
  // measured, not chosen by eye, and sits in the only luminance band that
  // clears 3:1 on both pure black and pure white (see content.css).
;

  // Muting a conversation leaves the post on screen, so the flourish plays on
  // the post itself. Each effect owns one class from content.css; this table
  // is the only place the two must agree, and an unknown effect gets no
  // flourish rather than a broken one.
;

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
      el.replaceChildren(buildIcon(el.dataset.xqmKind, ACTIVE_EFFECT));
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
    for (let level = 0; el && el !== article && level < 4; level++) {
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
    if (!author) return null;
    const handleNode = handleNodeIn(author);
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
      for (let level = 0; node && node !== article && level < 5; level++) {
        if (node.contains(author)) return true;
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
    // appeared shortly after; never burn a fixed 900ms when there is no dialog.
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

  var E = null;
  // "full" for the profile-mute exit (the post is gone, the clone is the whole
  // show), "light" for a conversation mute (the post stays on screen, so the
  // flourish must not take it over).
  var FX_MODE = "full";

  // <icons:physics>
  // ---------------------------------------------------------------------
  // Emitters. Ported from the standalone burnout demo, whose physics the
  // effects were tuned against, then made theme-aware.
  //
  // The demo was tuned on a black stage, so it leans on additive blending
  // ("lighter") for fire and sparks. Additive on a WHITE canvas blows every
  // warm colour out to pure white, which is why a straight port looks like
  // a bright smear on X light mode. On the light schema these switch to
  // source-over with darker inks; the motion is identical, only the ink
  // changes. That is the whole reason the palette layer exists.
  // ---------------------------------------------------------------------
  function reducedMotion() {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
    catch (e) { return false; }
  }

  // Light flavour: the effect's identity, not its volume. One short burst in
  // the effect's own colours, sized to read at a glance and then get out of the
  // way - the reader is still reading the post.
  function playLight(g) {
    var ink = fxInks();
    switch (ACTIVE_EFFECT) {
      case "fade":
      case "fold":
      case "slide":
        // Curated effects stay off the canvas; the CSS row exit and the
        // frame-ring conversation marker carry the meaning.
        break;
      case "burn":
      case "toasty":
        emitEmbers(g, 14);
        break;
      case "acid":
      case "dissolve":
      case "ash":
        emitAsh(g);
        break;
      case "explode":
      case "popups":
        // No shockwave: a conversation mute is not an event, it is the absence
        // of future ones. The silence glyph carries the meaning.
        emitEmbers(g, 10);
        break;
      case "fatality":
      case "blackhole":
        emitImplosion(g);
        break;
      case "shred":
      case "gravity":
        emitAsh(g);
        break;
      case "yeet":
        emitEmbers(g, 14);
        break;
      default:
        emitEmbers(g, 12);
    }
  }

  function fxTheme() {
    var t = document.documentElement.getAttribute("data-xqm-theme");
    return t === "light" || t === "dim" || t === "black" ? t : "black";
  }

  function fxIsDark() { return fxTheme() !== "light"; }

  // Additive only where the backdrop can absorb it.
  function fxFxBlend(want) { return fxIsDark() ? (want || "source-over") : "source-over"; }

  function fxRand(a, b) { return a + Math.random() * (b - a); }

  // Per-effect inks, one value per schema. Measured against the family table
  // in content.css so debris matches the glyph the user just pressed.
  var FX_INK = {
    heat: {
      dark: ["#fde68a", "#fb923c", "#ef4444"],
      light: ["#b45309", "#dc2626", "#7c2d12"],
      smoke: "rgba(140,125,112,0.16)",
      smokeLight: "rgba(70,66,62,0.18)",
    },
    acid: {
      dark: ["#a3e635", "#4ade80", "#22c55e"],
      light: ["#3f6212", "#15803d", "#166534"],
      smoke: "rgba(163,230,53,0.13)",
      smokeLight: "rgba(77,124,15,0.26)",
    },
    chaos: {
      dark: ["#f0abfc", "#c565cc", "#f472b6"],
      light: ["#86198f", "#a21caf", "#9d174d"],
      smoke: "rgba(240,171,252,0.13)",
      smokeLight: "rgba(134,25,143,0.24)",
    },
    force: {
      dark: ["#fcd34d", "#b1822e", "#fde68a"],
      light: ["#854d0e", "#a16207", "#525252"],
      smoke: "rgba(180,130,60,0.14)",
      smokeLight: "rgba(120,85,20,0.26)",
    },
    social: {
      dark: ["#fbb6ce", "#cf6a89", "#f9a8d4"],
      light: ["#9d174d", "#be185d", "#831843"],
      smoke: "rgba(251,182,206,0.13)",
      smokeLight: "rgba(157,23,77,0.24)",
    },
    cyber: {
      dark: ["#22d3ee", "#67e8f9", "#a3e635"],
      light: ["#0e7490", "#155e75", "#3f6212"],
      smoke: "rgba(34,211,238,0.12)",
      smokeLight: "rgba(14,116,144,0.22)",
    },
    system: {
      dark: ["#7dd3fc", "#3ea6f5", "#a5f3fc"],
      light: ["#1e3a8a", "#1d4ed8", "#0e7490"],
      smoke: "rgba(125,211,252,0.13)",
      smokeLight: "rgba(30,58,138,0.22)",
    },
  };

  function fxInks() {
    var fam = EFFECT_FAMILY[ACTIVE_EFFECT] || "system";
    var entry = FX_INK[fam] || FX_INK.system;
    return fxIsDark() ? entry.dark : entry.light;
  }

  function fxSmoke() {
    var fam = EFFECT_FAMILY[ACTIVE_EFFECT] || "system";
    var entry = FX_INK[fam] || FX_INK.system;
    return fxIsDark() ? entry.smoke : entry.smokeLight;
  }

  // Debris and structure inks stay neutral: rubble is rubble in any theme.
  var FX_RUBBLE = {
    dark: ["#2f3336", "#4b5563", "#78716c"],
    light: ["#d1d5db", "#9ca3af", "#6b7280"],
  };

  // Big slammed word over the post. Several of the demo's effects were
  // carried by the label more than by the particles: "FATALITY" lands
  // because it hits, not because a hundred sparks did. Decoration only, so
  // reduced motion drops it and the toast stays the real confirmation.
  // Big slammed word over the post. Several of the demo's effects were carried
  // by the label more than by the particles, and the label is where the joke
  // lives: "YOU DIED" is a different emotion from "WASTED" even though both are
  // just loss. The variant picks the typography, so the reference reads.
  var LABELS = {
    // videogame death / finisher
    fatality: ["YOU DIED", "souls"],
    blackhole: ["WASTED", "wasted"],
    bonk: ["BONK", "slam"],
    stamp: ["MUTED", "slam"],
    // internet argument
    ratio: ["RATIO'D", "slam"],
    bruh: ["BRUH", "slam"],
    // gamer / tech
    skillissue: ["SKILL ISSUE", "slam"],
    glitch: ["SIGNAL LOST", "terminal"],
    cyber: ["LOCKED ON", "terminal"],
    popups: ["ERROR", "terminal"],
    yeet: ["YEET", "slam"],
    toasty: ["TOASTY!", "slam"],
  };

  // Conversation mute means one thing: this thread will not notify you again.
  // So it gets a bell being struck out and its sound waves dying - not an
  // explosion, which would say the opposite (something loud just happened).
  function fxSilence(el) {
    if (!el || !el.isConnected || reducedMotion()) return;
    var NS = "http://www.w3.org/2000/svg";
    var wrap = document.createElement("div");
    wrap.className = "xqm-silence";
    wrap.setAttribute("aria-hidden", "true");

    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");

    function part(name, attrs) {
      var node = document.createElementNS(NS, name);
      for (var key in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, key)) node.setAttribute(key, attrs[key]);
      }
      svg.appendChild(node);
      return node;
    }

    part("path", { d: "M12 3.2a4.8 4.8 0 0 0-4.8 4.8v3.3L5.6 15h12.8l-1.6-3.7V8A4.8 4.8 0 0 0 12 3.2z", "class": "xqm-silence-bell" });
    part("path", { d: "M10.3 17.6a1.7 1.7 0 0 0 3.4 0", "class": "xqm-silence-bell" });

    // the sound itself, dying
    part("path", { d: "M19.4 8.4a4.6 4.6 0 0 1 0 7.2", "class": "xqm-silence-wave", style: "animation-delay:0ms" });
    part("path", { d: "M21.6 5.6a8.2 8.2 0 0 1 0 12.8", "class": "xqm-silence-wave", style: "animation-delay:40ms" });
    part("path", { d: "M4.6 8.4a4.6 4.6 0 0 0 0 7.2", "class": "xqm-silence-wave", style: "animation-delay:0ms" });
    part("path", { d: "M2.4 5.6a8.2 8.2 0 0 0 0 12.8", "class": "xqm-silence-wave", style: "animation-delay:40ms" });

    // ...cut
    part("line", { x1: "4", y1: "4", x2: "20", y2: "20", "class": "xqm-silence-slash" });

    wrap.appendChild(svg);
    el.appendChild(wrap);
    fxHold(wrap, 300);
  }

  // ---- cultural set pieces ------------------------------------------------
  // These are the references that carry recognition, not just flavour. Each is
  // built from DOM (no innerHTML) and removed on a timer so a post never keeps
  // state it did not have before the click.
  var FX_KEEP = [];

  function fxHold(node, ms) {
    FX_KEEP.push(node);
    window.setTimeout(function () {
      if (node.isConnected) node.remove();
      var i = FX_KEEP.indexOf(node);
      if (i >= 0) FX_KEEP.splice(i, 1);
    }, ms);
    return node;
  }

  // The stacked-error-window joke. Every X user has seen a page buried in
  // dialogs, so a cascade of them reads instantly - and unlike a particle
  // burst it is legible, which is the point.
  var ERROR_WINDOWS = [
    ["x.com", "Something went wrong. Try muting it again."],
    ["Slop Mutter", "The post could not be saved. It has been muted anyway."],
    ["System", "Too many opinions in one timeline."],
    ["x.com", "Are you still there?"],
  ];

  function fxErrorStack(el) {
    if (!el || !el.isConnected || reducedMotion()) return;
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

    el.appendChild(stack);
    fxHold(stack, 1500);
  }

  // Text decode. The post's own words resolve out of noise, character by
  // character. This is the one effect that touches the READER's content rather
  // than the space around it, so it only ever runs on the exit clone (the post
  // is already gone) and every original string is restored at the end.
  var DECODE_CHARS = "!<>-_\\/[]{}=+*^?#01";

  function fxDecode(el, duration) {
    if (!el || !el.isConnected || reducedMotion()) return;
    var entries = [];
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode()) && entries.length < 40) {
      if (node.nodeValue && node.nodeValue.trim().length > 1) {
        entries.push({ node: node, text: node.nodeValue });
      }
    }
    if (!entries.length) return;

    var started = performance.now();
    var dur = duration || 700;

    function frame(now) {
      var t = Math.min(1, (now - started) / dur);
      for (var e = 0; e < entries.length; e++) {
        var entry = entries[e];
        if (!entry.node || entry.node.nodeValue === null) continue;
        var src = entry.text;
        // Eased so the text sits in noise for most of the run and only
        // resolves at the end; a linear front clears the line before the eye
        // can register that it was ever garbled.
        var reveal = Math.pow(t, 1.7) * src.length * 1.15 - e * 0.6;
        var outText = "";
        for (var i = 0; i < src.length; i++) {
          var ch = src.charAt(i);
          if (ch === " " || i < reveal) outText += ch;
          else outText += DECODE_CHARS.charAt((Math.random() * DECODE_CHARS.length) | 0);
        }
        entry.node.nodeValue = outText;
      }
      if (t < 1) window.requestAnimationFrame(frame);
      else for (var f = 0; f < entries.length; f++) {
        if (entries[f].node && entries[f].node.nodeValue !== null) entries[f].node.nodeValue = entries[f].text;
      }
    }
    window.requestAnimationFrame(frame);
  }

  function fxLabel(el, text, variant) {
    if (!el || !el.isConnected || reducedMotion()) return null;
    // In light mode the post is staying: a slammed word over it would be the
    // whole mute animation, which is exactly what a conversation mute is not.
    if (FX_MODE !== "full") return null;
    var d = document.createElement("div");
    d.className = "xqm-label";
    d.setAttribute("aria-hidden", "true");
    var s = document.createElement("span");
    s.textContent = text;
    if (variant) s.className = "xqm-label-" + variant;
    d.appendChild(s);
    el.appendChild(d);
    // "souls" and "wasted" hold much longer than a slam: the joke is the pause.
    var hold = variant === "souls" ? 2200 : variant === "wasted" ? 1500 : 1000;
    window.setTimeout(function () { if (d.isConnected) d.remove(); }, hold);
    return d;
  }

  function fxRubble() { return fxIsDark() ? FX_RUBBLE.dark : FX_RUBBLE.light; }

  // ---- emitters ---------------------------------------------------------

  function emitEmbers(g, n) {
    var ink = fxInks();
    for (var i = 0; i < n; i++) {
      var bottom = Math.random() < 0.65;
      E.push({
        kind: "spark", blend: fxFxBlend("lighter"),
        x: g.x + fxRand(0.06, 0.94) * g.w,
        y: g.y + (bottom ? fxRand(0.55, 1) : fxRand(0, 0.9)) * g.h,
        vx: fxRand(-26, 26), vy: fxRand(-190, -60),
        ax: fxRand(-30, 30), ay: fxRand(-10, 26),
        drag: 0.86, w: fxRand(1.4, 3.0),
        color: ink[i % ink.length],
        maxLife: fxRand(0.7, 1.7), fade: 1.6, trail: 0.06,
      });
    }
  }

  function emitSmoke(g, n, tint) {
    for (var i = 0; i < n; i++) {
      E.push({
        kind: "puff",
        x: g.x + fxRand(0.1, 0.9) * g.w,
        y: g.y + fxRand(0.45, 1) * g.h,
        vx: fxRand(-18, 18), vy: fxRand(-70, -18),
        ax: fxRand(-8, 8), ay: fxRand(-14, -2),
        // Small and restrained. At r 22 with grow 4.4 these were ~240px
        // across and read as grey blemishes over the post, not smoke.
        drag: 0.9, r: fxRand(5, 11), grow: fxRand(1.4, 2.4),
        color: tint || fxSmoke(),
        maxLife: fxRand(1.0, 2.0), fade: 1.1,
      });
    }
  }

  function fxRing(g, opts) {
    // Every shockwave goes through here. The demo's rings were sized against a
    // small stage; on a full-viewport overlay an uncapped r1 becomes the
    // loudest thing on screen and reads as a portal rather than an impact.
    var maxR = Math.min(Math.max(g.w, g.h) * 0.62, 260);
    E.push({
      kind: "ring",
      blend: fxFxBlend("lighter"),
      x: g.x + g.w / 2,
      y: g.y + g.h / 2,
      vx: 0, vy: 0,
      r0: opts.r0 == null ? 10 : opts.r0,
      r1: Math.min(opts.r1, maxR),
      w: opts.w == null ? 7 : opts.w,
      color: opts.color,
      maxLife: opts.life == null ? 0.42 : opts.life,
      fade: 1,
    });
  }

  function emitShockwave(g, color) {
    fxRing(g, { r1: Math.max(g.w, g.h) * 0.95, color: color || fxInks()[0] });
  }

  function emitExplosion(g, strength) {
    var cx = g.x + g.w / 2, cy = g.y + g.h / 2;
    var ink = fxInks(), rub = fxRubble();
    emitShockwave(g, ink[0]);
    for (var i = 0; i < 70 * strength; i++) {
      var ang = fxRand(0, Math.PI * 2);
      var spd = fxRand(120, 720) * strength;
      E.push({
        kind: "spark", blend: fxFxBlend("lighter"),
        x: cx + Math.cos(ang) * fxRand(0, 18),
        y: cy + Math.sin(ang) * fxRand(0, 14),
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - fxRand(0, 120),
        ax: 0, ay: fxRand(180, 520), drag: 0.55,
        w: fxRand(1.2, 3.0),
        color: ink[i % ink.length],
        maxLife: fxRand(0.35, 0.95), fade: 1.3, trail: 0.03,
      });
    }
    for (var j = 0; j < 34 * strength; j++) {
      var a2 = fxRand(0, Math.PI * 2);
      var s2 = fxRand(90, 460) * strength;
      E.push({
        kind: "debris",
        x: cx, y: cy,
        vx: Math.cos(a2) * s2, vy: Math.sin(a2) * s2 - fxRand(60, 220),
        ax: 0, ay: 1250, drag: 0.995,
        w: fxRand(4, 13), h: fxRand(3, 8),
        rot: fxRand(0, 6.28), vr: fxRand(-14, 14),
        color: rub[j % rub.length],
        floor: g.y + g.h + fxRand(10, 90),
        maxLife: fxRand(1.0, 2.1), fade: 2.4,
      });
    }
    for (var k = 0; k < 16 * strength; k++) {
      E.push({
        kind: "puff",
        x: cx + fxRand(-g.w / 4, g.w / 4), y: cy + fxRand(-g.h / 4, g.h / 4),
        vx: fxRand(-70, 70), vy: fxRand(-110, 20),
        ax: 0, ay: -22, drag: 0.92,
        r: fxRand(6, 14), grow: fxRand(1.5, 2.6),
        color: fxSmoke(),
        maxLife: fxRand(0.9, 1.9), fade: 1.2,
      });
    }
  }

  function emitAcid(g) {
    var ink = fxInks();
    for (var i = 0; i < 46; i++) {
      E.push({
        kind: "drop", blend: fxFxBlend("lighter"),
        x: g.x + fxRand(0.04, 0.96) * g.w,
        y: g.y + fxRand(0.1, 0.7) * g.h,
        vx: fxRand(-14, 14), vy: fxRand(20, 130),
        ax: 0, ay: 1350, drag: 0.999,
        r: fxRand(1.8, 5.2),
        color: ink[i % ink.length],
        floor: g.y + g.h + fxRand(0, 46),
        maxLife: fxRand(0.7, 1.5), fade: 2,
        onDeath: function (p) {
          // Acid splashes where it lands and leaves a lasting stain. This is
          // the detail that makes the effect read as corrosive rather than
          // as falling dots.
          for (var s = 0; s < 4; s++) {
            E.push({
              kind: "spark", blend: fxFxBlend("lighter"),
              x: p.x, y: p.y, vx: fxRand(-70, 70), vy: fxRand(-120, -20),
              ax: 0, ay: 900, drag: 0.9, w: fxRand(0.9, 1.8),
              color: ink[0], maxLife: fxRand(0.18, 0.4), fade: 1.4,
            });
          }
          E.stains.push({
            x: p.x, y: p.y, r: fxRand(6, 15),
            color: fxIsDark() ? "#65a30d" : "#3f6212",
            alpha: 0.5, life: 0, maxLife: 1.6,
          });
        },
      });
    }
    for (var j = 0; j < 26; j++) {
      E.push({
        kind: "puff", blend: fxFxBlend("lighter"),
        x: g.x + fxRand(0.05, 0.95) * g.w,
        y: g.y + fxRand(0.4, 1) * g.h,
        vx: fxRand(-22, 22), vy: fxRand(-90, -25),
        ax: 0, ay: -18, drag: 0.9,
        r: fxRand(4, 9), grow: fxRand(1.2, 2.0),
        color: fxSmoke(),
        maxLife: fxRand(0.7, 1.6), fade: 1.2,
      });
    }
  }

  function emitConfetti(g) {
    var ink = fxInks();
    var rub = fxRubble();
    var colors = [ink[0], ink[1], ink[2], rub[0], rub[1], ink[0]];
    for (var i = 0; i < 110; i++) {
      var ang = fxRand(-Math.PI * 0.15, -Math.PI * 0.85);
      var spd = fxRand(260, 820);
      E.push({
        kind: "debris",
        x: g.x + g.w / 2 + fxRand(-16, 16), y: g.y + g.h / 2 + fxRand(-10, 10),
        vx: Math.cos(ang) * spd + fxRand(-60, 60), vy: Math.sin(ang) * spd,
        ax: 0, ay: 620, drag: 0.955,
        w: fxRand(5, 11), h: fxRand(7, 15),
        rot: fxRand(0, 6.28), vr: fxRand(-16, 16),
        color: colors[i % colors.length],
        floor: g.y + g.h + fxRand(20, 120),
        maxLife: fxRand(1.1, 2.1), fade: 1.9,
      });
    }
  }

  function emitAsh(g) {
    for (var i = 0; i < 60; i++) {
      E.push({
        kind: "puff",
        x: g.x + fxRand(0.05, 0.95) * g.w, y: g.y + fxRand(0.3, 1) * g.h,
        vx: fxRand(-14, 14), vy: fxRand(10, 90),
        ax: 0, ay: 260, drag: 0.94,
        r: fxRand(1.5, 4.5), grow: 0.6,
        color: fxIsDark() ? "rgba(120,113,108,0.85)" : "rgba(75,85,99,0.6)",
        maxLife: fxRand(0.6, 1.4), fade: 1.4,
      });
    }
  }

  function emitStabSparks(g) {
    var ink = fxInks();
    for (var i = 0; i < 30; i++) {
      var ang = fxRand(0, Math.PI * 2);
      var spd = fxRand(120, 420);
      E.push({
        kind: "spark", blend: fxFxBlend("lighter"),
        x: g.x + g.w * fxRand(0.1, 0.9), y: g.y + g.h * fxRand(0.2, 0.8),
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        ax: 0, ay: 760, drag: 0.7, w: fxRand(1, 2.2),
        color: ink[0], maxLife: fxRand(0.2, 0.5), fade: 1.5,
      });
    }
  }

  function emitImplosion(g) {
    var cx = g.x + g.w / 2, cy = g.y + g.h / 2;
    var ink = fxInks();
    for (var i = 0; i < 70; i++) {
      var ang = fxRand(0, Math.PI * 2);
      var rad = Math.max(g.w, g.h) * fxRand(0.5, 0.85);
      var px = cx + Math.cos(ang) * rad;
      var py = cy + Math.sin(ang) * rad;
      E.push({
        kind: "spark", blend: fxFxBlend("lighter"),
        x: px, y: py,
        vx: (cx - px) * fxRand(2.2, 4.2), vy: (cy - py) * fxRand(2.2, 4.2),
        ax: 0, ay: 0, drag: 0.90, w: fxRand(1, 2.4),
        color: ink[i % ink.length],
        maxLife: fxRand(0.3, 0.6), fade: 1.2, trail: 0.05,
      });
    }
  }

  function emitBonk(g) {
    var cx = g.x + g.w * 0.5, cy = g.y + g.h * 0.42;
    var ink = fxInks();
    fxRing(g, { r0: 8, r1: g.w * 1.1, w: 9, color: ink[0], life: 0.36 });
    fxRing(g, { r0: 4, r1: g.w * 0.7, w: 5, color: ink[1], life: 0.24 });
    for (var i = 0; i < 46; i++) {
      var ang = fxRand(0, Math.PI * 2), spd = fxRand(200, 840);
      E.push({ kind: "spark", blend: fxFxBlend("lighter"),
               x: cx + fxRand(-12, 12), y: cy + fxRand(-10, 10),
               vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 90,
               ax: 0, ay: 900, drag: 0.72, w: fxRand(1.2, 3.2),
               color: ink[i % ink.length],
               maxLife: fxRand(0.3, 0.8), fade: 1.3, trail: 0.035 });
    }
    for (var j = 0; j < 10; j++) {
      var a2 = fxRand(0, Math.PI * 2), s2 = fxRand(120, 420);
      E.push({ kind: "text", x: cx, y: cy, vx: Math.cos(a2) * s2, vy: Math.sin(a2) * s2 - 180,
               ax: 0, ay: 820, drag: 0.9, rot: fxRand(-0.5, 0.5), vr: fxRand(-6, 6),
               text: j % 3 === 0 ? "BONK" : (j % 3 === 1 ? "!" : "?"),
               font: "900 " + fxRand(13, 22).toFixed(0) + "px Impact, sans-serif",
               color: ink[0], maxLife: fxRand(0.5, 1.0), fade: 1.6 });
    }
  }

  function emitGlitch(g) {
    var ink = fxInks();
    for (var i = 0; i < 60; i++) {
      var onRow = Math.random() < 0.5;
      E.push({ kind: "debris", blend: fxFxBlend("lighter"),
               x: g.x + fxRand(0, g.w),
               y: onRow ? g.y + fxRand(0, g.h) : g.y + g.h * fxRand(0.1, 0.9),
               vx: onRow ? fxRand(-420, -90) : fxRand(-70, 70),
               vy: onRow ? fxRand(-20, 20) : fxRand(-260, -40),
               ax: 0, ay: 0, drag: 0.9,
               w: onRow ? fxRand(18, 70) : fxRand(2, 7),
               h: onRow ? fxRand(2, 5) : fxRand(14, 44),
               rot: 0, vr: 0,
               color: ink[i % ink.length],
               maxLife: fxRand(0.12, 0.42), fade: 1.1 });
    }
  }

  function emitCyber(g) {
    var ink = fxInks();
    // Lock-on: particles converge inward, then a shockwave releases outward.
    var cx = g.x + g.w / 2, cy = g.y + g.h / 2;
    for (var i = 0; i < 48; i++) {
      var ang = fxRand(0, Math.PI * 2);
      var rad = Math.max(g.w, g.h) * fxRand(0.55, 0.9);
      var px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
      E.push({ kind: "spark", blend: fxFxBlend("lighter"),
               x: px, y: py,
               vx: (cx - px) * fxRand(2.6, 5.0), vy: (cy - py) * fxRand(2.6, 5.0),
               ax: 0, ay: 0, drag: 0.9, w: fxRand(1, 2.2),
               color: ink[i % ink.length],
               maxLife: fxRand(0.25, 0.5), fade: 1.2, trail: 0.05 });
    }
    emitShockwave(g, ink[0]);
  }

  function emitBruh(g) {
    // The skull is the reaction the word stands in for.
    for (var s = 0; s < 6; s++) {
      E.push({ kind: "text", x: g.x + fxRand(0.2, 0.8) * g.w, y: g.y + fxRand(0.3, 0.7) * g.h,
               vx: fxRand(-40, 40), vy: fxRand(-140, -50), ax: 0, ay: 520, drag: 0.92,
               rot: fxRand(-0.3, 0.3), vr: fxRand(-3, 3),
               text: "\uD83D\uDC80", font: fxRand(16, 26).toFixed(0) + "px system-ui, sans-serif",
               color: "#e7e9ea", maxLife: fxRand(0.7, 1.3), fade: 1.4 });
    }
    for (var i = 0; i < 40; i++) {
      E.push({ kind: "puff", x: g.x + fxRand(0.05, 0.95) * g.w, y: g.y + g.h * fxRand(0.6, 1),
               vx: fxRand(-30, 30), vy: fxRand(-40, -6), ax: 0, ay: 90, drag: 0.94,
               r: fxRand(5, 11), grow: fxRand(1.3, 2.2),
               color: fxSmoke(),
               maxLife: fxRand(0.7, 1.6), fade: 1.2 });
    }
  }

  function emitRatioCards(g) {
    for (var L = 0; L < 5; L++) {
      E.push({ kind: "text", x: g.x + fxRand(0.15, 0.85) * g.w, y: g.y + fxRand(0.25, 0.75) * g.h,
               vx: fxRand(-60, 60), vy: fxRand(-180, -80), ax: 0, ay: 700, drag: 0.93,
               rot: fxRand(-0.4, 0.4), vr: fxRand(-4, 4),
               text: "L", font: "900 " + fxRand(20, 34).toFixed(0) + "px Impact, sans-serif",
               color: "#93c5fd", maxLife: fxRand(0.6, 1.1), fade: 1.5 });
    }
    var rub = fxRubble();
    var ink = fxInks();
    for (var i = 0; i < 14; i++) {
      E.push({ kind: "debris", x: g.x + fxRand(0.1, 0.9) * g.w, y: g.y + fxRand(0.2, 0.8) * g.h,
               vx: fxRand(-70, 70), vy: fxRand(-40, 60), ax: 0, ay: 980, drag: 0.995,
               w: fxRand(16, 34), h: fxRand(10, 20), rot: fxRand(0, 6.28), vr: fxRand(-11, 11),
               color: rub[i % rub.length],
               floor: g.y + g.h + fxRand(30, 120), maxLife: fxRand(0.9, 1.9), fade: 2.2 });
    }
    for (var k = 0; k < 22; k++) {
      var an = fxRand(0, Math.PI * 2), sp = fxRand(80, 340);
      E.push({ kind: "spark", blend: fxFxBlend("lighter"), x: g.x + g.w / 2, y: g.y + g.h / 2,
               vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, ax: 0, ay: 640, drag: 0.8,
               w: fxRand(1, 2.2), color: ink[0],
               maxLife: fxRand(0.25, 0.6), fade: 1.4 });
    }
  }

  function emitEmptyBattery(g) {
    var ink = fxInks();
    for (var i = 0; i < 26; i++) {
      E.push({ kind: "text", x: g.x + fxRand(0.1, 0.9) * g.w, y: g.y + fxRand(0.2, 0.8) * g.h,
               vx: fxRand(-50, 50), vy: fxRand(-120, -30), ax: 0, ay: 520, drag: 0.9,
               rot: fxRand(-0.6, 0.6), vr: fxRand(-4, 4),
               text: "100", font: "800 " + fxRand(11, 18).toFixed(0) + "px system-ui, sans-serif",
               color: ink[0], maxLife: fxRand(0.5, 1.1), fade: 1.6 });
    }
  }

  // ---- dispatcher --------------------------------------------------------
  // Each effect gets the recipe that made it read well in the demo. Effects
  // that are pure whole-element motion (yeet, dissolve, blackhole) still get
  // a small supporting burst so they never look like nothing happened.

  // ---- choreography -------------------------------------------------------
  // These per-effect sequences are the demo's own, ported verbatim: the
  // timings, the stagger between bursts, the flash and the shake on each hit.
  // The demo's emitters were already ported; its CHOREOGRAPHY is what made the
  // effects feel finished, and hand-writing a replacement is what made ours
  // feel flat. Shims map the demo's stage-bound calls onto ours.

  function playChoreo(g, source) {
    var engine = window.__xqmFx;
    function scheduleReset() { /* the engine tears itself down when idle */ }
    function startLoop() { /* emitters start the loop on push */ }
    function doFlash(color, ms, peak) { engine.flash(color, ms, peak); }
    function shake(intensity, ms) { engine.shake(source, intensity, ms); }
    // Uniform scale in the demo; squash here, same silhouette at peak.
    function impactFrame(el, scale, ms) { engine.impact(source, scale, 2 - scale, ms); }
    function label(text, variant) {
      return fxLabel(source, text, variant);
    }
    function runShred(gg) { engine.slice(gg, { source: source, bands: 11, spread: 130, life: 1.25 }); }
    function runGravity(gg) { engine.slice(gg, { source: source, bands: 24, vertical: true, spread: 40, life: 1.7, spinRate: 0.5 }); }
    function runPopups() { fxErrorStack(source); }

    // Curated effects: the CSS exit/marker keyframes are the whole animation.
    // No particles, flash, shake, labels or inline style mutation.
    if (CALM_EFFECTS[ACTIVE_EFFECT]) return;

    // The demo's chain mutates the element's style and class directly (fades,
    // grayscale, blur). That is part of the feel, so the lines stay - but a
    // live post must not keep them, so the element is snapshotted and restored.
    var savedStyle = source.getAttribute("style");
    var savedClass = source.getAttribute("class");
    window.setTimeout(function () {
      if (!source.isConnected) return;
      if (savedStyle === null) source.removeAttribute("style");
      else source.setAttribute("style", savedStyle);
      if (savedClass === null) source.removeAttribute("class");
      else source.setAttribute("class", savedClass);
    }, 2800);

    // Cyber is ours, not the demo's.
    if (ACTIVE_EFFECT === "cyber") {
      fxLabel(source, ...LABELS.cyber);
      emitCyber(g);
      emitGlitch(g);
      doFlash("rgba(34,211,238,0.20)", 130, 0.85);
      shake(8, 420);
      return;
    }

if (ACTIVE_EFFECT === 'burn') {
      emitEmbers(g, 44); emitSmoke(g, 14);
      window.setTimeout(function () { emitEmbers(g, 40); }, 130);
      window.setTimeout(function () { emitEmbers(g, 34); emitSmoke(g, 10); }, 320);
      window.setTimeout(function () { emitSmoke(g, 16); }, 560);
      doFlash('radial-gradient(circle at 50% 75%, rgba(251,146,60,.45), transparent 62%)', 420, 0.8);
      shake(4, 320);
      startLoop();
      scheduleReset(1700);
      return;
    }

    if (ACTIVE_EFFECT === 'acid') {
      emitAcid(g);
      window.setTimeout(function () { emitAcid(g); }, 260);
      window.setTimeout(function () { emitAcid(g); }, 560);
      window.setTimeout(function () { emitSmoke(g, 12, 'rgba(163,230,53,0.32)'); }, 420);
      doFlash('radial-gradient(circle at 50% 60%, rgba(163,230,53,.30), transparent 66%)', 600, 0.6);
      startLoop();
      scheduleReset(1900);
      return;
    }

    if (ACTIVE_EFFECT === 'explode') {
      emitExplosion(g, 1);
      doFlash('#fff8e7', 150, 0.95);
      impactFrame(source, 1.02, 90);
      shake(9, 420);
      source.style.transition = 'opacity 180ms ease-out 60ms, transform 220ms ease-out 60ms, filter 180ms ease-out 60ms';
      window.setTimeout(function () {
        source.style.opacity = '0';
        source.style.transform = 'scale(1.06)';
        source.style.filter = 'brightness(1.8) saturate(0)';
      }, 60);
      startLoop();
      scheduleReset(1600);
      return;
    }

    if (ACTIVE_EFFECT === 'fatality') {
      label('FINISH HIM');
      shake(3, 220);
      doFlash('radial-gradient(circle, rgba(0,0,0,.75), transparent 70%)', 500, 0.85);
      window.setTimeout(function () {
        emitBlood(g);
        emitExplosion(g, 0.55);
        doFlash('#ffe4e6', 110, 0.9);
        impactFrame(source, 1.04, 110);
        shake(12, 520);
        label('FATALITY');
      }, 640);
      startLoop();
      scheduleReset(2300);
      return;
    }

    if (ACTIVE_EFFECT === 'toasty') {
      var t = label('TOASTY!');
      if (t) {
        var sm = document.createElement('small');
        sm.textContent = 'crispy slop';
        t.querySelector('span').appendChild(sm);
      }
      emitEmbers(g, 46); emitSmoke(g, 12);
      window.setTimeout(function () { emitEmbers(g, 36); }, 150);
      doFlash('radial-gradient(circle at 50% 70%, rgba(249,115,22,.42), transparent 60%)', 380, 0.8);
      shake(5, 260);
      startLoop();
      scheduleReset(1500);
      return;
    }

    if (ACTIVE_EFFECT === 'shred') {
      runShred(g);
      emitStabSparks(g);
      shake(3, 260);
      scheduleReset(1600);
      return;
    }

    if (ACTIVE_EFFECT === 'blackhole') {
      emitImplosion(g);
      emitShockwave(g, 'rgba(147,197,253,0.55)');
      shake(4, 300);
      startLoop();
      scheduleReset(1400);
      return;
    }

    if (ACTIVE_EFFECT === 'yeet') {
      emitSmoke(g, 10, 'rgba(148,163,184,0.30)');
      shake(5, 240);
      startLoop();
      scheduleReset(1300);
      return;
    }

    if (ACTIVE_EFFECT === 'confetti') {
      emitConfetti(g);
      emitShockwave(g, 'rgba(255,255,255,0.5)');
      doFlash('rgba(255,255,255,0.35)', 200, 0.6);
      source.style.transition = 'opacity 320ms ease-out 170ms, transform 320ms ease-out 170ms';
      window.setTimeout(function () { source.style.opacity = '0'; source.style.transform = 'scale(.965)'; }, 170);
      startLoop();
      scheduleReset(1800);
      return;
    }

    if (ACTIVE_EFFECT === 'stamp') {
      var stamp = label('MUTED');
      if (stamp) stamp.style.opacity = '1';
      emitStabSparks(g);
      shake(7, 300);
      doFlash('rgba(239,68,68,0.18)', 260, 0.7);
      source.style.transition = 'opacity 420ms ease-in 640ms, filter 420ms ease-in 640ms';
      window.setTimeout(function () { source.style.opacity = '0'; source.style.filter = 'grayscale(1) blur(2px)'; }, 640);
      startLoop();
      scheduleReset(1700);
      return;
    }

    if (ACTIVE_EFFECT === 'ash') {
      emitAsh(g);
      window.setTimeout(function () { emitAsh(g); }, 260);
      startLoop();
      scheduleReset(1500);
      return;
    }

    if (ACTIVE_EFFECT === 'bonk') {
      emitBonk(g);
      label('BONK');
      doFlash('#fff7d6', 130, 0.95);
      impactFrame(source, 1.03, 80);
      shake(13, 480);
      startLoop();
      scheduleReset(1700);
      return;
    }

    if (ACTIVE_EFFECT === 'ratio') {
      emitRatioCards(g);
      label("RATIO'D");
      shake(6, 300);
      startLoop();
      scheduleReset(1800);
      return;
    }

    if (ACTIVE_EFFECT === 'bruh') {
      emitBruh(g);
      label('BRUH');
      shake(3, 200);
      startLoop();
      scheduleReset(1600);
      return;
    }

    if (ACTIVE_EFFECT === 'skillissue') {
      emitEmptyBattery(g);
      label('SKILL ISSUE');
      shake(3, 220);
      startLoop();
      scheduleReset(1800);
      return;
    }

    if (ACTIVE_EFFECT === 'gravity') {
      runGravity(g);
      emitBruh(g);
      shake(6, 380);
      startLoop();
      scheduleReset(2400);
      return;
    }

    if (ACTIVE_EFFECT === 'popups') {
      runPopups(g);
      shake(2, 180);
      scheduleReset(3000);
      return;
    }

    if (ACTIVE_EFFECT === 'glitch') {
      emitGlitch(g);
      doFlash('rgba(34,211,238,0.22)', 90, 0.9);
      shake(8, 420);
      startLoop();
      scheduleReset(1500);
      return;
    }

    scheduleReset(800);
  
  }

  function playPhysics(rect, source, mode) {
    var engine = window.__xqmFx;
    if (!engine || !rect || !rect.width) return;
    if (ACTIVE_EFFECT === "off") return;
    if (reducedMotion()) return;

    FX_MODE = mode === "light" ? "light" : "full";
    E = engine;
    // Anchor emitters near the post header: long posts can be taller than the
    // viewport, and debris spawned around the vertical center would be unseen.
    var g = { x: rect.left, y: rect.top, w: rect.width, h: Math.min(rect.height, 360) };

    // A conversation mute keeps the post, so it gets a light flourish and
    // returns here. Everything below - labels, hitstop, shake, slicing the post
    // into strips - assumes the element is being removed or replaced.
    if (FX_MODE === "light") { playLight(g); return; }

    playChoreo(g, source);
  }
  // </icons:physics>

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

    // Conversation mute, and the post SURVIVES it. So this is deliberately not
    // the full mute animation: no whole-post animation class, no impact label,
    // no shake or hitstop, no slicing the post the reader is still looking at.
    // Just a short burst of the effect's own debris and a brief marker.
    FX_ACTIVE.add(article);
    playPhysics(article.getBoundingClientRect(), article, "light");
    // The semantic layer: the thread is going quiet, so show quiet.
    fxSilence(article);

    clearArticleFx(article);
    article.classList.add("xqm-f-" + (EFFECT_FAMILY[ACTIVE_EFFECT] || "none"));
    article.classList.add("xqm-muted-marker");

    window.setTimeout(function () {
      article.classList.remove("xqm-muted-marker");
      clearArticleFx(article);
      FX_ACTIVE.delete(article);
    }, 460);
  }

  function playExitFx(ghost, durationMs, verdict) {
    if (!ghost) return;
    var cls = EFFECT_FX[ACTIVE_EFFECT];
    if (!cls) { removeGhost(ghost); return; }
    if (reducedMotion()) { removeGhost(ghost); return; }
    if (!ghost.isConnected) document.body.appendChild(ghost);

    // Add the exit classes before starting particles so the CSS keyframes and
    // the canvas choreography start on the same clock.
    ghost.classList.add("xqm-fx", cls, "xqm-f-" + (EFFECT_FAMILY[ACTIVE_EFFECT] || "none"));
    if (durationMs) ghost.style.animationDuration = durationMs + "ms";
    if (verdict) {
      var stamp = document.createElement("div");
      stamp.className = "xqm-verdict xqm-f-heat";
      stamp.setAttribute("aria-hidden", "true");
      stamp.textContent = verdict;
      ghost.appendChild(stamp);
    }

    // The clone is pinned to the post's exact rect, so those bounds are the
    // bounds the debris should originate from.
    playPhysics(ghost.__xqmRect || ghost.getBoundingClientRect(), ghost);

    var timer = 0;
    var onEnd = function (event) {
      if (event.target !== ghost) return;
      ghost.removeEventListener("animationend", onEnd);
      window.clearTimeout(timer);
      removeGhost(ghost);
    };

    ghost.addEventListener("animationend", onEnd);
    var fallbackMs = durationMs
      ? durationMs + 250
      : (CALM_EFFECTS[ACTIVE_EFFECT] ? 500 : 2400);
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
      const liveExit = !!CALM_EFFECTS[ACTIVE_EFFECT];
      // Snapshot BEFORE the click: Not interested removes the post
      // synchronously during the click dispatch, so a later snapshot is gone.
      if (removesPost) ghost = snapshotForExit(article);

      clickElement(item);
      // X can restore keyboard focus to the ... trigger when the menu closes;
      // because the menu was opened programmatically that shows a focus ring
      // around the dots. Release it once the menu action has been dispatched.
      releaseCaretFocus(caret);
      if (liveExit && removesPost && ghost) {
        // Hide the live original (keeping its layout space) and play the
        // exit clone immediately over it inside the natural action window:
        // 480ms matches profile's API wait; 200ms for the instant dismiss.
        hiddenVisibility = article.style.visibility;
        article.style.visibility = "hidden";
        exitStarted = true;
        playExitFx(
          ghost,
          kind === "notinterested" ? 200 : 480,
          kind === "notinterested" ? "NOT INTERESTED" : "MUTED"
        );
      }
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
    button.appendChild(buildIcon(kind, ACTIVE_EFFECT));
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
    if (!article.querySelector('[data-testid="User-Name"] a[href]') && !authorAnchor) return;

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

  new MutationObserver(scheduleScan).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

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
