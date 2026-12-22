// ---------------------------------------------------------------------------
// fx-engine.js - particle + physics engine for Slop Mutter's mute animations.
//
// This is a port of the standalone burnout demo's engine, which is the one the
// effects were tuned against. The demo proved the feel; this file makes it
// reusable from a content script.
//
// It knows nothing about X, posts, mutes, or colour schemas. Callers hand it a
// rect and an emitter; it owns simulation and drawing. That split is what lets
// content.js keep deciding WHEN and WHICH colours while the motion stays fixed
// and tested.
//
// One canvas for the whole page, created lazily and destroyed once the last
// particle dies, so an idle timeline costs nothing.
// ---------------------------------------------------------------------------
(() => {
  "use strict";

  if (window.__xqmFx) return;

  var canvas = null;
  var ctx = null;
  var particles = [];
  var stains = [];
  var strips = [];
  var rafId = 0;
  var lastT = 0;
  var dpr = 1;
  var reduced = false;
  var puffCache = {};

  try {
    var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduced = mq.matches;
  } catch (e) { /* no matchMedia: play */ }

  function rand(a, b) { return a + Math.random() * (b - a); }

  function ensure() {
    if (canvas && canvas.isConnected) return canvas;
    var c = document.createElement("canvas");
    c.className = "xqm-canvas";
    c.setAttribute("aria-hidden", "true");
    document.documentElement.appendChild(c);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.floor(window.innerWidth * dpr);
    c.height = Math.floor(window.innerHeight * dpr);
    canvas = c;
    ctx = c.getContext("2d");
    return c;
  }

  function teardown() {
    if (canvas) { canvas.remove(); canvas = null; ctx = null; }
    // Gradients are bound to the context they were created on; a cached one
    // reused after teardown draws nothing.
    puffCache = {};
  }

  function clearStrips() {
    for (var i = 0; i < strips.length; i++) {
      if (strips[i].el && strips[i].el.isConnected) strips[i].el.remove();
    }
    strips.length = 0;
  }

  function kill() {
    timeScale = 1; tsDur = 0;
    particles.length = 0;
    stains.length = 0;
    clearStrips();
    if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
    if (flashEl && flashEl.isConnected) { flashEl.remove(); flashEl = null; }
    teardown();
  }

  // Mirrors the demo's push(): every particle gets its defaults filled in once,
  // so the integrator and renderer can assume they exist.
  function push(p) {
    p.life = 0;
    p.maxLife = p.maxLife || 1;
    p.ax = p.ax || 0;
    p.ay = p.ay || 0;
    p.rot = p.rot || 0;
    p.vr = p.vr || 0;
    p.drag = p.drag == null ? 0.6 : p.drag;
    p.fade = p.fade == null ? 1 : p.fade;
    particles.push(p);
    // Cap the pool so a pathological page cannot grow it without bound.
    if (particles.length > 1400) particles.splice(0, 200);
    // Starting here rather than at each call site means every emitter - and
    // every future one - begins rendering the moment it emits. start() is
    // idempotent, so calling it per particle is free.
    start();
  }

  function start() {
    if (rafId) return;
    ensure();
    lastT = 0;
    rafId = window.requestAnimationFrame(tick);
  }

  // Time dilation. A finisher lands harder if the world drops to quarter speed
  // for a beat and then snaps back; at constant speed it just looks like
  // particles. Eased with a cubic so the return is a snap, not a ramp.
  var timeScale = 1;
  var tsFrom = 1, tsTo = 1, tsStart = 0, tsDur = 0;

  function slowmo(ms, from, to) {
    if (reduced) return;
    tsFrom = from == null ? 0.25 : from;
    tsTo = to == null ? 1 : to;
    tsStart = performance.now();
    tsDur = ms || 500;
    timeScale = tsFrom;
  }

  function tick(t) {
    if (!lastT) lastT = t;
    var dt = Math.min((t - lastT) / 1000, 0.05);
    lastT = t;

    if (tsDur) {
      var k = Math.min(1, (t - tsStart) / tsDur);
      var ease = 1 - Math.pow(1 - k, 3);
      timeScale = tsFrom + (tsTo - tsFrom) * ease;
      if (k >= 1) { tsDur = 0; timeScale = 1; }
    }
    step(dt * timeScale);
    draw();
    if (particles.length || stains.length || strips.length) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = 0;
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      teardown();
    }
  }

  function step(dt) {
    var i, p;
    for (i = particles.length - 1; i >= 0; i--) {
      p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        if (p.onDeath) p.onDeath(p);
        particles.splice(i, 1);
        continue;
      }
      p.vx += p.ax * dt;
      p.vy += p.ay * dt;
      p.vx *= Math.pow(p.drag, dt);
      p.vy *= Math.pow(p.drag, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;

      // Floor contact: bounce with energy loss and settle. This is what stops
      // debris from falling through the viewport and vanishing.
      if (p.floor != null && p.y > p.floor) {
        p.y = p.floor;
        p.vy *= -0.28;
        p.vx *= 0.62;
        p.vr *= 0.5;
        if (Math.abs(p.vy) < 12) { p.vy = 0; p.ay = 0; }
      }
    }
    for (i = stains.length - 1; i >= 0; i--) {
      stains[i].life += dt;
      if (stains[i].life > stains[i].maxLife) stains.splice(i, 1);
    }
    for (i = strips.length - 1; i >= 0; i--) {
      var s = strips[i];
      if (!s.el || !s.el.isConnected) { strips.splice(i, 1); continue; }
      s.vy += 1400 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vrot * dt;
      s.life -= dt;
      s.el.style.transform =
        "translate3d(" + s.x.toFixed(2) + "px," + s.y.toFixed(2) + "px,0) rotate(" +
        (s.rot * 57.2958).toFixed(2) + "deg)";
      s.el.style.opacity = String(Math.max(0, Math.min(1, s.life / 0.6)));
      if (s.life <= 0) { s.el.remove(); strips.splice(i, 1); }
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);

    var i, s;
    for (i = 0; i < stains.length; i++) {
      s = stains[i];
      var sa = Math.max(0, 1 - s.life / s.maxLife) * s.alpha;
      if (sa <= 0.002) continue;
      ctx.globalAlpha = sa;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r, s.r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    for (i = 0; i < particles.length; i++) {
      var p = particles[i];
      var t = p.life / p.maxLife;
      var a = Math.max(0, 1 - Math.pow(t, p.fade)) * (p.opacity == null ? 1 : p.opacity);
      if (a <= 0.002) continue;
      ctx.globalCompositeOperation = p.blend || "source-over";
      ctx.globalAlpha = a;

      if (p.kind === "spark") {
        // A streak along the velocity vector, not a dot. This is the single
        // biggest reason the demo's fire reads as heat instead of confetti.
        var tl = p.trail || 0.035;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.w || 1.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * tl, p.y - p.vy * tl);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else if (p.kind === "ring") {
        var rr = p.r0 + (p.r1 - p.r0) * Math.sqrt(t);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(0.1, (p.w || 3) * (1 - t));
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === "debris") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        var w = p.w * (1 - t * 0.15), h = p.h * (1 - t * 0.15);
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.restore();
      } else if (p.kind === "text") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.font = p.font || "600 12px system-ui";
        ctx.fillStyle = p.color;
        ctx.textAlign = "center";
        ctx.fillText(p.text, 0, 0);
        ctx.restore();
      } else if (p.kind === "puff") {
        // Soft-edged smoke. A hard circle at this size reads as a grey blemish
        // on the post; a radial falloff reads as vapour. Gradients are cached
        // per colour+radius bucket because creating one per particle per frame
        // is what makes canvas effects stutter.
        var prad = Math.max(0.6, p.r * (p.grow ? 1 + t * p.grow : 1));
        var bucket = Math.round(prad / 6) * 6;
        var key = p.color + "|" + bucket;
        var grad = puffCache[key];
        if (!grad) {
          grad = ctx.createRadialGradient(0, 0, 0, 0, 0, bucket);
          // A solid core to 0.55 is what turned these into grey discs. Real
          // vapour is almost all falloff: bright only in the middle fifth.
          grad.addColorStop(0, p.color);
          grad.addColorStop(0.12, p.color);
          grad.addColorStop(1, "transparent");
          puffCache[key] = grad;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, bucket, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // "drop" / anything unlabelled: a circle that can grow.
        var rad = p.r * (p.grow ? 1 + t * p.grow : 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.4, rad), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  // ---- trauma shake -------------------------------------------------------
  // Hits ADD trauma rather than restarting a timer, and output is trauma^2, so
  // small taps stay subtle while a big hit still reads. Three out-of-phase
  // sines per axis keep it from looking like a repeating loop.
  var trauma = 0;
  var traumaDecay = 0;
  var shakeRaf = 0;
  var shakeT0 = 0;
  var shakeSeed = Math.random() * 1000;
  var shakeTarget = null;

  function shake(target, intensity, ms) {
    if (reduced) return;
    shakeTarget = target || null;
    trauma = Math.min(1, trauma + Math.min(1, intensity / 14));
    traumaDecay = Math.max(traumaDecay, 1 / Math.max(0.12, ms / 1000));
    if (!shakeRaf) { shakeT0 = performance.now(); shakeRaf = window.requestAnimationFrame(shakeLoop); }
  }

  function shakeLoop(now) {
    var dt = Math.min((now - shakeT0) / 1000, 0.05);
    shakeT0 = now;
    trauma = Math.max(0, trauma - traumaDecay * dt);

    if (trauma <= 0.001) {
      if (shakeTarget && shakeTarget.style) shakeTarget.style.transform = "";
      shakeRaf = 0;
      return;
    }
    var s = trauma * trauma;
    var t = now * 0.001;
    var x = (Math.sin(t * 47 + shakeSeed) + Math.sin(t * 31.7) * 0.5) * 9 * s;
    var y = (Math.cos(t * 41 + shakeSeed * 1.3) + Math.cos(t * 27.1) * 0.5) * 7 * s;
    var rot = Math.sin(t * 23.3 + shakeSeed * 0.7) * 0.55 * s;
    if (shakeTarget && shakeTarget.style) {
      shakeTarget.style.transform =
        "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0) rotate(" + rot.toFixed(3) + "deg)";
    }
    shakeRaf = window.requestAnimationFrame(shakeLoop);
  }

  function clearShake() {
    trauma = 0;
    traumaDecay = 0;
    if (shakeRaf) window.cancelAnimationFrame(shakeRaf);
    shakeRaf = 0;
    if (shakeTarget && shakeTarget.style) shakeTarget.style.transform = "";
    shakeTarget = null;
  }

  // Full-bleed flash. Cheap and enormously effective: a single frame of
  // bright overlay is what sells an explosion more than any particle does.
  var flashEl = null;
  function flash(color, ms, peak) {
    if (reduced) return;
    if (!flashEl || !flashEl.isConnected) {
      flashEl = document.createElement("div");
      flashEl.className = "xqm-flash";
      flashEl.setAttribute("aria-hidden", "true");
      document.documentElement.appendChild(flashEl);
    }
    var el = flashEl;
    el.style.transition = "none";
    el.style.background = color || "#ffffff";
    el.style.opacity = String(peak == null ? 0.9 : peak);
    void el.offsetWidth; // commit the peak before fading
    el.style.transition = "opacity " + (ms || 160) + "ms ease-out";
    el.style.opacity = "0";
    window.setTimeout(function () {
      if (el.isConnected && parseFloat(el.style.opacity || "1") === 0) {
        el.remove();
        if (flashEl === el) flashEl = null;
      }
    }, (ms || 160) + 80);
  }

  // ---- hitstop ------------------------------------------------------------
  // A CSS curve cannot express this: the pose has to hold perfectly still for
  // the freeze window, then release with a fast overshoot.
  // Squash and stretch. A uniform scale reads as a zoom; a non-uniform one
  // reads as a HIT, because the object briefly deforms around the contact.
  // sx > 1 with sy < 1 is the classic impact silhouette.
  function impact(el, sx, sy, ms) {
    if (reduced || !el || !el.style) return;
    if (sy == null) { sy = sx; ms = ms || 90; }
    el.style.transition = "none";
    el.style.transformOrigin = "50% 55%";
    el.style.transform = "scale(" + sx + ", " + sy + ")";
    el.style.willChange = "transform";
    window.setTimeout(function () {
      if (!el.isConnected) return;
      // Overshoot on the way back, so the shape settles instead of snapping.
      el.style.transition = "transform 130ms cubic-bezier(.2,.9,.2,1)";
      el.style.transform = "scale(" + (1 - (sx - 1) * 0.35) + ", " + (1 - (sy - 1) * 0.35) + ")";
      window.setTimeout(function () {
        if (!el.isConnected) return;
        el.style.transition = "transform 110ms ease-out";
        el.style.transform = "";
        window.setTimeout(function () {
          if (!el.isConnected) return;
          el.style.transition = "";
          el.style.transformOrigin = "";
          el.style.willChange = "";
        }, 120);
      }, 130);
    }, ms || 90);
  }

  // ---- media-query changes ------------------------------------------------
  try {
    var onChange = function (e) { reduced = e.matches; };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else if (mq.addListener) mq.addListener(onChange);
  } catch (e) { /* keep the initial value */ }

  // ---- strips (post torn into falling bands) ------------------------------
  function sanitize(node) {
    if (node.removeAttribute) node.removeAttribute("id");
    var kids = node.children || [];
    for (var i = 0; i < kids.length; i++) sanitize(kids[i]);
    var cls = node.getAttribute && node.getAttribute("class");
    if (!cls) return;
    var kept = cls.split(/\s+/).filter(function (c) {
      return c && c.indexOf("xqm-") !== 0;
    });
    if (kept.length) node.setAttribute("class", kept.join(" "));
    else node.removeAttribute("class");
  }

  function slice(rect, spec) {
    spec = spec || {};
    var bands = spec.bands || 11;
    var vertical = spec.vertical !== false;
    var count = bands;
    var size = vertical ? rect.height / count : rect.width / count;
    var source = spec.source || null;

    for (var i = 0; i < count; i++) {
      var el = document.createElement("div");
      el.className = "xqm-strip";
      if (vertical) {
        el.style.top = rect.top + i * size + "px";
        el.style.left = rect.left + "px";
        el.style.width = rect.width + "px";
        el.style.height = Math.ceil(size) + "px";
      } else {
        el.style.left = rect.left + i * size + "px";
        el.style.top = rect.top + "px";
        el.style.width = Math.ceil(size) + "px";
        el.style.height = rect.height + "px";
      }

      if (source) {
        var inner = source.cloneNode(true);
        sanitize(inner);
        inner.style.position = "absolute";
        inner.style.margin = "0";
        inner.style.pointerEvents = "none";
        if (vertical) {
          inner.style.top = -i * size + "px";
          inner.style.left = "0";
          inner.style.width = rect.width + "px";
          inner.style.height = rect.height + "px";
        } else {
          inner.style.left = -i * size + "px";
          inner.style.top = "0";
          inner.style.width = rect.width + "px";
          inner.style.height = rect.height + "px";
        }
        inner.className = "xqm-strip-inner";
        el.appendChild(inner);
      }

      document.documentElement.appendChild(el);
      strips.push({
        el: el,
        x: 0, y: 0,
        vx: vertical ? (i % 2 ? 1 : -1) * (20 + Math.random() * (spec.spread || 130))
                     : (Math.random() - 0.5) * 60,
        vy: vertical ? -60 + Math.random() * 90 : (Math.random() - 0.5) * 120,
        rot: 0,
        vrot: (Math.random() - 0.5) * (spec.spinRate || 0.22),
        life: (spec.life || 1.3) * (0.85 + Math.random() * 0.5),
      });
    }
    start();
  }

  window.__xqmFx = {
    push: push,
    start: start,
    kill: kill,
    shake: shake,
    clearShake: clearShake,
    impact: impact,
    slowmo: slowmo,
    flash: flash,
    slice: slice,
    rand: rand,
    stains: stains,
    alive: function () { return !!rafId; },
    count: function () { return particles.length; },
  };
})();
