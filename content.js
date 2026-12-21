(() => {
  "use strict";
  if (window.__xQuickMuteInjected) return;
  window.__xQuickMuteInjected = true;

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
  const DEBUG = /xqmdebug/.test(window.location.search + window.location.hash);
  const RESERVED_PATHS = new Set([
    "home", "explore", "notifications", "messages", "bookmarks",
    "i", "settings", "compose", "search", "login", "signup",
  ]);

  // Icons are built with DOM APIs only (no innerHTML sinks); every
  // attribute value below is a static constant defined in this file.
  const SVG_NS = "http://www.w3.org/2000/svg";
  function svgEl(name, attrs) {
    const el = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    return el;
  }
  function buildIcon(kind) {
    const svg = svgEl("svg", {
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2.2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      focusable: "false",
    });
    const add = (name, attrs) => svg.appendChild(svgEl(name, attrs));
    if (kind === "profile") {
      add("path", { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" });
      add("circle", { cx: "9", cy: "7", r: "4" });
      add("line", { x1: "17", y1: "8", x2: "22", y2: "13" });
      add("line", { x1: "22", y1: "8", x2: "17", y2: "13" });
    } else if (kind === "check") {
      add("polyline", { points: "20 6 9 17 4 12" });
    } else {
      add("path", { d: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" });
      add("line", { x1: "5", y1: "5", x2: "19", y2: "17" });
    }
    return svg;
  }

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

  async function confirmIfDialogAppears() {
    // "Mute this conversation" may ask for confirmation in a dialog whose
    // affirmative button is labelled exactly "Mute". Profile mute usually
    // applies immediately with no dialog.
    const button = await waitFor(() => {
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
    }, 900);
    if (button) clickElement(button);
  }

  async function runMute(button, kind, article) {
    const caret = caretForArticle(article);
    if (!caret || button.disabled) return;
    const screenName = screenNameFromArticle(article);
    button.disabled = true;
    try {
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
            : "Mute conversation is not available for this post.",
        );
        return;
      }

      clickElement(item);
      await confirmIfDialogAppears();
      const originalIcon = [...button.childNodes];
      button.classList.add("xqm-done");
      button.replaceChildren(buildIcon("check"));
      window.setTimeout(() => {
        button.classList.remove("xqm-done");
        button.replaceChildren(...originalIcon);
      }, 2000);
      showToast(
        kind === "profile"
          ? "Muted" + (screenName ? " @" + screenName : " profile") + "."
          : "Conversation muted.",
      );
    } finally {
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
        : "Mute conversation";
    button.setAttribute("aria-label", label);
    button.title = label;
    button.appendChild(buildIcon(kind));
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

    // Inside the caret's wrapper, immediately before the caret: the
    // wrapper is what margin-left:auto pushes to the far right, so
    // the cluster lands flush left of the dots with no gap.
    caret.before(container);
    caret.__xqmContainer = container;
  }

  function scan() {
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
      };
      console.log("[slop-mutter debug]", info);
      showToast(
        "Debug: posts=" + info.posts +
          " carets=" + info.carets +
          " injected=" + info.injected +
          " profileBtns=" + info.profileButtons +
          " convBtns=" + info.conversationButtons,
        20000,
      );
    }, 2500);
  }
})();
