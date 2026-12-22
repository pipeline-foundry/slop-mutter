// ---------------------------------------------------------------------------
// Live-post DOM probe — paste into the DevTools console on the x.com tab that
// has a live post/broadcast showing without Slop Mutter buttons.
// Read-only; logs a JSON summary and copies-friendly string on window.__xqmInspect.
// ---------------------------------------------------------------------------
(() => {
  const RECORD_SEL = 'article, [role="article"]';

  function cls(el) {
    return (el.getAttribute('class') || '').trim().split(/\s+/).slice(0, 4).join('.');
  }

  function desc(el) {
    let s = el.tagName.toLowerCase();
    const role = el.getAttribute('role');
    if (role) s += `[role="${role}"]`;
    const tid = el.getAttribute('data-testid');
    if (tid) s += `[data-testid="${tid}"]`;
    const c = cls(el);
    if (c) s += '.' + c;
    return s;
  }

  function text(el) {
    return ((el.innerText || el.textContent) || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  }

  function chain(el, record) {
    const out = [];
    let n = el;
    for (let i = 0; n && i < 12; i++, n = n.parentElement) {
      out.push(desc(n));
      if (n === record) break;
    }
    return out;
  }

  const records = [...document.querySelectorAll(RECORD_SEL)];
  const rows = records.map((el, i) => {
    const r = el.getBoundingClientRect();
    const buttons = [...el.querySelectorAll('button, [role="button"]')].filter(
      (b) => b.closest(RECORD_SEL) === el
    );
    const moreLike = buttons.filter((b) => {
      const label = (b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('data-testid') || '');
      return /more|caret/i.test(label);
    });
    const hasVideo = !!el.querySelector('video, [data-testid*="live" i], [aria-label*="live" i]');
    const bodyText = text(el);
    return {
      i,
      record: desc(el),
      rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      injected: el.querySelectorAll('.xqm-actions').length,
      hasVideo,
      liveWord: /\blive\b/i.test(bodyText),
      snippet: bodyText.slice(0, 60),
      buttons: buttons.length,
      allButtons: buttons.map((b) => ({
        node: desc(b),
        label: b.getAttribute('aria-label'),
        title: b.getAttribute('title'),
        popup: b.getAttribute('aria-haspopup'),
        tid: b.getAttribute('data-testid'),
        text: (b.innerText || b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50),
        chain: chain(b, el),
      })),
      moreLike: moreLike.map((b) => ({
        node: desc(b),
        label: b.getAttribute('aria-label'),
        popup: b.getAttribute('aria-haspopup'),
        chain: chain(b, el),
      })),
      authorLinks: [...el.querySelectorAll('a[href]')].slice(0, 8).map((a) => ({
        href: a.getAttribute('href'),
        text: (a.textContent || '').trim().slice(0, 40),
        inHeader: !!a.closest('[data-testid="User-Name"], [data-anchor-to-hovered-child]'),
      })),
      hasUserName: !!el.querySelector('[data-testid="User-Name"] a[href]'),
      hasAnchor: !!el.querySelector('[data-anchor-to-hovered-child]'),
      hasHandleSpan: [...el.querySelectorAll('span')].some((s) => /^@[A-Za-z0-9_]{1,15}$/.test((s.textContent || '').trim())),
    };
  });

  const liveRows = rows.filter((r) => r.hasVideo || r.liveWord);
  const result = {
    url: location.href,
    totalRecords: records.length,
    injectedTotal: document.querySelectorAll('.xqm-actions').length,
    liveRows,
    noInjectionRows: rows.filter((r) => r.injected === 0).slice(0, 12),
  };

  window.__xqmInspect = result;
  console.log('[xqm-inspect]', JSON.stringify(result, null, 2));
  var blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'xqm-live-inspect.json';
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  console.log('[xqm-inspect] downloaded xqm-live-inspect.json (also on window.__xqmInspect)');
})();
