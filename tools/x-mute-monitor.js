// ---------------------------------------------------------------------------
// X mute lifecycle monitor — paste into the DevTools console on x.com while
// logged in (use a throwaway/test account; muting changes account state).
//
// It observes only: it never clicks anything and never changes the page. It
// records what X itself does when YOU use the native "Mute @handle" /
// "Mute this conversation" menu items:
//   caret click -> menu open -> menu item click -> network mutation ->
//   confirmation dialog -> post removed or still present -> X toast
//
// Usage:
//   1. Paste this whole file into the console on https://x.com/home (Enter).
//      A small live panel appears bottom-right when it is READY.
//   2. Open (...) on a post and click "Mute @handle"; confirm any dialog.
//   3. Open (...) on another post and click "Mute this conversation"; confirm.
//   4. Open (...) on a third post and click "Not interested in this post".
//   5. Click "Copy JSON" in the panel (or run __xqmProbe.copy()) and paste the
//      JSON here.
// ---------------------------------------------------------------------------
(() => {
  if (window.__xqmProbe) {
    console.warn("[xqm-monitor] already installed; run __xqmProbe.stop() or reload the page");
    return;
  }

  const T0 = performance.now();
  const events = [];
  const MAX_EVENTS = 800;
  const now = () => Math.round((performance.now() - T0) * 10) / 10;
  let armedAt = null;
  let lastCaretArticle = null;
  let lastMenuClickAt = null;
  let lastTrackedArticle = null;
  let dialogOpen = false;
  let nativeFetch = window.fetch;
  let nativeXhrOpen = XMLHttpRequest.prototype.open;
  let nativeXhrSend = XMLHttpRequest.prototype.send;

  function desc(node) {
    if (!node || node.nodeType !== 1) return String(node && node.nodeType);
    let s = node.tagName.toLowerCase();
    const id = node.getAttribute("data-testid");
    if (id) s += `[data-testid="${id}"]`;
    const role = node.getAttribute("role");
    if (role) s += `[role="${role}"]`;
    const cls = (node.getAttribute("class") || "").trim();
    if (cls) s += "." + cls.split(/\s+/).slice(0, 3).join(".");
    return s;
  }

  function textOf(node) {
    return ((node && (node.innerText || node.textContent)) || "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function articleCount() {
    return document.querySelectorAll("article").length;
  }

  function visibleMenu() {
    const menus = [...document.querySelectorAll('[role="menu"]')].filter(
      (m) => m.getClientRects().length > 0,
    );
    return menus[menus.length - 1] || null;
  }

  function visibleDialog() {
    const ds = [
      ...document.querySelectorAll(
        '[role="alertdialog"], [role="dialog"], [aria-modal="true"]',
      ),
    ].filter((d) => d.getClientRects().length > 0);
    return ds[ds.length - 1] || null;
  }

  function safeJson(raw) {
    if (typeof raw !== "string" || raw.length === 0 || raw.length > 200000) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function graphqlInfo(url, body) {
    const parsed = typeof body === "string" ? safeJson(body) : body;
    const info = {};
    if (typeof url === "string" && /graphql/i.test(url)) info.isGraphql = true;
    if (parsed && typeof parsed === "object") {
      if (parsed.operationName) info.operation = String(parsed.operationName);
      if (parsed.variables && typeof parsed.variables === "object") {
        info.variables = {};
        for (const [k, v] of Object.entries(parsed.variables)) {
          if (v === null || ["string", "number", "boolean"].includes(typeof v)) {
            info.variables[k] = typeof v === "string" && v.length > 160 ? v.slice(0, 160) + "…" : v;
          }
        }
      }
    }
    const hay = (info.operation || "") + " " + (typeof body === "string" ? body : "");
    if (!/mute/i.test(hay) && !/mute/i.test(url || "")) return null;
    return info;
  }

  function articleChain(article) {
    const chain = [];
    let n = article;
    for (let i = 0; n && n !== document.body && i < 8; i++, n = n.parentElement) {
      const r = n.getBoundingClientRect();
      const cs = getComputedStyle(n);
      chain.push({
        node: desc(n),
        display: cs.display,
        position: cs.position,
        overflow: cs.overflow,
        rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      });
    }
    return chain;
  }

  function articleState(article) {
    if (!article) return { present: false };
    const connected = article.isConnected;
    const r = connected ? article.getBoundingClientRect() : { x: 0, y: 0, width: 0, height: 0 };
    let cs = null;
    if (connected) {
      try { cs = getComputedStyle(article); } catch { /* ignore */ }
    }
    return {
      present: connected,
      connected,
      rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      display: cs ? cs.display : null,
      opacity: cs ? cs.opacity : null,
      ancestors: connected ? articleChain(article).length : 0,
      articlesOnPage: articleCount(),
    };
  }

  // ---- live panel ---------------------------------------------------------
  let panel = null;
  let logEl = null;
  let statusEl = null;

  function uiEvent(ev) {
    if (!logEl) return;
    const row = document.createElement("div");
    row.style.cssText = "padding:1px 0;border-bottom:1px solid #2a2f35;white-space:pre-wrap;word-break:break-word";
    const summary =
      ev.kind +
      (ev.text ? " · " + ev.text.slice(0, 80) : "") +
      (ev.operation ? " · " + ev.operation : "") +
      (ev.removedNode ? " · " + ev.removedNode : "") +
      (ev.node && !ev.text ? " · " + ev.node : "");
    row.textContent = `[${ev.t}ms] ${summary}`;
    logEl.appendChild(row);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function buildPanel() {
    panel = document.createElement("div");
    panel.id = "xqm-monitor-panel";
    panel.style.cssText = [
      "position:fixed", "right:12px", "bottom:12px", "width:360px", "max-width:calc(100vw - 24px)",
      "z-index:2147483647", "background:#111418", "color:#e7e9ea",
      "border:1px solid #3a4048", "border-radius:10px", "padding:8px",
      "font:11px/1.35 ui-monospace,Consolas,monospace",
      "box-shadow:0 8px 30px rgba(0,0,0,.45)", "text-align:left",
    ].join(";");

    const head = document.createElement("div");
    head.style.cssText = "display:flex;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap";
    statusEl = document.createElement("strong");
    statusEl.textContent = "● READY — waiting for native Mute / Not interested";
    statusEl.style.cssText = "color:#4ade80;font-weight:700;flex:1 1 100%";
    head.appendChild(statusEl);

    function button(label, fn) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.style.cssText =
        "background:#1e293b;color:#e7e9ea;border:1px solid #475569;border-radius:6px;padding:2px 6px;cursor:pointer;font:inherit";
      b.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
      head.appendChild(b);
    }
    button("Copy JSON", () => window.__xqmProbe.copy());
    button("Download JSON", () => window.__xqmProbe.download());
    button("Clear", () => window.__xqmProbe.clear());
    head.appendChild(document.createElement("br"));

    logEl = document.createElement("div");
    logEl.style.cssText = "max-height:190px;overflow:auto;text-align:left";
    panel.appendChild(head);
    panel.appendChild(logEl);
    document.documentElement.appendChild(panel);
  }

  function log(kind, detail) {
    const ev = { t: now(), kind, ...(detail || {}) };
    events.push(ev);
    if (events.length > MAX_EVENTS) events.shift();
    console.log(`[xqm-monitor ${ev.t}ms] ${kind}`, detail || {});
    uiEvent(ev);
    return ev;
  }

  // ---- click capture (never synthetic clicks; only real user actions) -----
  function onClickCapture(e) {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    if (target.closest("#xqm-monitor-panel")) return;

    const item = target.closest(
      '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]',
    );

    if (item) {
      const text = textOf(item);
      if (
        /^Mute(?:\s|$)/i.test(text) ||
        /mute this conversation/i.test(text) ||
        /not interested/i.test(text)
      ) {
        const article =
          lastCaretArticle && lastCaretArticle.isConnected
            ? lastCaretArticle
            : document.querySelector("article");
        lastMenuClickAt = now();
        armedAt = lastMenuClickAt;
        if (statusEl) {
          statusEl.textContent = "● ARMED — recording: " + text.slice(0, 48);
          statusEl.style.color = "#facc15";
        }
        log("menu-item-click", {
          text,
          menuWasOpen: !!visibleMenu(),
          articlesBefore: articleCount(),
          articleChainBefore: article ? articleChain(article) : null,
          targetArticlePresent: !!(article && article.isConnected),
        });
        observeArticle(article, text);
      }
      return;
    }

    const dialog = visibleDialog();
    if (dialog && target.closest("button")) {
      const btn = target.closest("button");
      log("dialog-button-click", {
        button: textOf(btn).slice(0, 80),
        dialogText: textOf(dialog).slice(0, 240),
        dtSinceMenuClick: lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
      });
      return;
    }

    const caret = target.closest(
      '[data-testid="caret"], button[aria-label="More options"], button[aria-haspopup="menu"], button[aria-haspopup="true"]',
    );
    if (caret) {
      lastCaretArticle = caret.closest("article");
      log("caret-click", {
        node: desc(caret),
        label: caret.getAttribute("aria-label") || null,
        hasArticle: !!lastCaretArticle,
        articlesOnPage: articleCount(),
      });
    }
  }

  // ---- post-mute sampling: how quickly does the post leave / stay? --------
  let sampleTimers = [];
  function observeArticle(article, label) {
    for (const t of sampleTimers) clearTimeout(t);
    sampleTimers = [];
    lastTrackedArticle = article || null;
    if (!article) {
      log("article-sample", { label, missing: true });
      return;
    }
    const snapshots = [60, 150, 300, 600, 1000, 1600, 2500, 4000];
    for (const ms of snapshots) {
      sampleTimers.push(
        setTimeout(() => {
          log("article-sample", {
            label,
            atMs: ms,
            dtSinceMenuClick:
              lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
            state: articleState(article),
          });
        }, ms),
      );
    }
  }

  // ---- DOM mutation observation -------------------------------------------
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      for (const n of r.addedNodes) {
        if (!(n instanceof Element)) continue;

        if (n.matches && n.matches('[role="menu"]')) {
          log("menu-open", { node: desc(n) });
        }
        if (n.matches && n.matches('[role="alertdialog"], [role="dialog"], [aria-modal="true"]')) {
          log("dialog-open", {
            node: desc(n),
            text: textOf(n).slice(0, 300),
            buttons: [...n.querySelectorAll("button")].map((b) => textOf(b).slice(0, 60)),
            dtSinceMenuClick:
              lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
          });
        } else if (n.querySelector && n.querySelector('[role="alertdialog"], [role="dialog"], [aria-modal="true"]')) {
          const d = n.querySelector('[role="alertdialog"], [role="dialog"], [aria-modal="true"]');
          if (d) {
            log("dialog-open", {
              node: desc(d),
              text: textOf(d).slice(0, 300),
              buttons: [...d.querySelectorAll("button")].map((b) => textOf(b).slice(0, 60)),
              dtSinceMenuClick:
                lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
            });
          }
        }

        // X's own toast / live region
        const toast =
          (n.matches && n.matches('[data-testid="toast"], [role="status"], [role="alert"], [aria-live]') && n) ||
          (n.querySelector && n.querySelector('[data-testid="toast"], [role="status"], [role="alert"], [aria-live]'));
        if (toast) {
          const tx = textOf(toast).slice(0, 200);
          if (tx) {
            log("toast-or-live-region-added", {
              node: desc(toast),
              text: tx,
              dtSinceMenuClick:
                lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
            });
          }
        }
      }

      for (const n of r.removedNodes) {
        if (!(n instanceof Element)) continue;
        const containsArticle =
          (n.matches && n.matches("article")) || (n.querySelector && n.querySelector("article"));
        if (containsArticle) {
          const article = n.matches("article") ? n : n.querySelector("article");
          log("article-removed", {
            removedNode: desc(n),
            article: desc(article),
            articleText: textOf(article).slice(0, 100),
            remainingArticles: articleCount(),
            parentConnected: !!(r.target && r.target.isConnected),
            dtSinceMenuClick:
              lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
          });
        }
        if (n.matches && n.matches('[role="menu"]')) {
          log("menu-removed", {
            dtSinceMenuClick:
              lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
          });
        }
      }
    }

    const dlg = visibleDialog();
    if (dlg && !dialogOpen) {
      dialogOpen = true;
      log("dialog-visible", {
        node: desc(dlg),
        text: textOf(dlg).slice(0, 300),
        buttons: [...dlg.querySelectorAll("button")].map((b) => textOf(b).slice(0, 60)),
        dtSinceMenuClick:
          lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
      });
    } else if (!dlg && dialogOpen) {
      dialogOpen = false;
      log("dialog-gone", {
        dtSinceMenuClick:
          lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
      });
    }

    // Detect tracked article leaving even if removal happened in a nested batch.
    if (lastTrackedArticle && !lastTrackedArticle.isConnected && !lastTrackedArticle.__xqmLoggedGone) {
      lastTrackedArticle.__xqmLoggedGone = true;
      log("tracked-article-gone", {
        state: articleState(lastTrackedArticle),
        dtSinceMenuClick:
          lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
      });
    }
  });

  // ---- network mutation timing (read-only) --------------------------------
  function wrapFetch() {
    window.fetch = function (input, init) {
      const url = typeof input === "string" ? input : input && input.url;
      const body = init && init.body;
      const info = graphqlInfo(url, body);
      const started = now();
      if (info) log("network-request", { url: String(url).slice(0, 180), ...info });
      const p = nativeFetch.apply(this, arguments);
      if (info) {
        p.then(
          (res) => {
            log("network-response", {
              status: res.status,
              ok: res.ok,
              elapsedMs: Math.round((now() - started) * 10) / 10,
              dtSinceMenuClick:
                lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
              ...info,
            });
          },
          (err) => {
            log("network-error", {
              message: String(err && err.message ? err.message : err),
              elapsedMs: Math.round((now() - started) * 10) / 10,
              ...info,
            });
          },
        );
      }
      return p;
    };
  }

  function wrapXhr() {
    XMLHttpRequest.prototype.open = function (method, url) {
      this.__xqmUrl = url;
      this.__xqmMethod = method;
      this.__xqmStarted = now();
      return nativeXhrOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function (body) {
      const info = graphqlInfo(this.__xqmUrl, body);
      if (info) {
        this.__xqmInfo = info;
        log("xhr-request", { method: this.__xqmMethod, url: String(this.__xqmUrl).slice(0, 180), ...info });
        this.addEventListener("loadend", () => {
          log("xhr-response", {
            status: this.status,
            elapsedMs: Math.round((now() - this.__xqmStarted) * 10) / 10,
            dtSinceMenuClick:
              lastMenuClickAt == null ? null : Math.round((now() - lastMenuClickAt) * 10) / 10,
            ...info,
          });
        });
      }
      return nativeXhrSend.apply(this, arguments);
    };
  }

  function unwrapNetwork() {
    try { window.fetch = nativeFetch; } catch { /* ignore */ }
    try {
      XMLHttpRequest.prototype.open = nativeXhrOpen;
      XMLHttpRequest.prototype.send = nativeXhrSend;
    } catch { /* ignore */ }
  }

  // ---- public API ---------------------------------------------------------
  function jsonText() {
    return JSON.stringify(
      {
        schema: "xqm-mute-monitor/v1",
        capturedAt: new Date().toISOString(),
        userAgent: navigator.userAgent,
        url: location.href,
        events,
      },
      null,
      2,
    );
  }

  window.__xqmProbe = {
    events,
    json: jsonText,
    copy() {
      const text = jsonText();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => log("monitor-copied", { bytes: text.length }),
          () => {
            console.log("[xqm-monitor] clipboard blocked; use __xqmProbe.download() or __xqmProbe.json()");
          },
        );
      } else {
        console.log("[xqm-monitor] clipboard unavailable; use __xqmProbe.download() or __xqmProbe.json()");
      }
    },
    download() {
      const blob = new Blob([jsonText()], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "xqm-mute-monitor.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
    clear() {
      events.length = 0;
      if (logEl) logEl.textContent = "";
      armedAt = null;
      lastMenuClickAt = null;
      lastTrackedArticle = null;
      if (statusEl) {
        statusEl.textContent = "● READY — waiting for native Mute / Not interested";
        statusEl.style.color = "#4ade80";
      }
    },
    report() {
      console.table(
        events.map((e) => ({
          t: e.t,
          kind: e.kind,
          text: (e.text || e.message || e.removedNode || e.node || e.button || e.operation || "").toString().slice(0, 60),
          dt: e.dtSinceMenuClick ?? "",
        })),
      );
      return events.length + " events";
    },
    stop() {
      observer.disconnect();
      document.removeEventListener("click", onClickCapture, true);
      unwrapNetwork();
      for (const t of sampleTimers) clearTimeout(t);
      if (panel && panel.isConnected) panel.remove();
      log("monitor-stopped", {});
      console.log("[xqm-monitor] stopped");
    },
  };

  document.addEventListener("click", onClickCapture, true);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["style", "aria-hidden", "hidden"],
  });
  wrapFetch();
  wrapXhr();
  buildPanel();

  console.log(
    "[xqm-monitor] READY. Use native Mute / Not interested on x.com now; when done click Copy JSON in the panel or run __xqmProbe.copy().",
  );
})();
