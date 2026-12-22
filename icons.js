// ---------------------------------------------------------------------------
// icons.js - the mute glyph set, shared by the content script and the popup.
//
// Single source of truth for the 21 effect marks, their motion families, their
// colour families, and the code that draws them. content.js injects these
// glyphs into X; popup.js shows the same glyphs in the chooser. If the tables
// lived in two places they would drift, and a user could pick an effect whose
// icon is not the one that plays.
//
// Plain script, not an ES module: an MV2 content script and an extension popup
// cannot both import a module without a build step. It declares the tables as
// globals for content.js and also exposes itself on window.__xqmIcons.
// ---------------------------------------------------------------------------
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function svgEl(name, attrs) {
    const el = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    return el;
  }

  var EFFECT_MARKS = {
      burn: [{ d: "M5 1.1c1.7 2.3 2.9 3.9 2.9 5.5a2.9 2.9 0 1 1-5.8 0c0-1.1.5-2.1 1.2-3" }],
      acid: [
        { d: "M5 1.3c2.1 2.6 3.4 4.3 3.4 5.9a3.4 3.4 0 1 1-6.8 0c0-1.6 1.3-3.3 3.4-5.9z" },
        { d: "M3.9 7.6a1.4 1.4 0 0 0 2.6 0" },
      ],
      explode: [
        { d: "M5 1.2l1.1 2.4 2.5-1.2-1.2 2.5 2.4 1.1-2.4 1.1 1.2 2.5-2.5-1.2L5 10.8 3.9 8.4 1.4 9.6 2.6 7.1.2 6l2.4-1.1L1.4 2.4l2.5 1.2z" },
      ],
      fatality: [
        { d: "M5 1.2a3.9 3.9 0 0 0-2.3 7v2h4.6v-2A3.9 3.9 0 0 0 5 1.2z" },
        { d: "M3.3 6.1h1.1" },
        { d: "M5.7 6.1h1.1" },
      ],
      toasty: [
        { d: "M2 5.8a3 3 0 0 0 6 0" },
        { d: "M3.2 3h1" },
        { d: "M5.8 3h1" },
      ],
      shred: [
        { d: "M1.6 1.4v7.2" },
        { d: "M3.7 1v7.8" },
        { d: "M5.8 1.4v7.2" },
        { d: "M7.9 1v7.8" },
      ],
      blackhole: [
        { d: "M5 2.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z" },
        { d: "M9.2 5a4.2 3 0 1 1-8.4 0 4.2 3 0 0 1 8.4 0z" },
      ],
      yeet: [
        { d: "M1.4 8.6L8 2" },
        { d: "M4.6 2H8v3.4" },
        { d: "M1.2 5.2h2.2" },
      ],
      confetti: [
        { d: "M1.2 8.8l2.7-5.6 3.3 3.3z" },
        { d: "M6.6 1.4v1.4" },
        { d: "M8.4 3.8h1.4" },
        { d: "M7.8 6.4l1 1" },
      ],
      bonk: [
        { d: "M6.2 1.4l2.4 2.4-1.6 1.6-2.4-2.4z" },
        { d: "M5 3.2L1.3 6.9a1.6 1.6 0 0 0 2.3 2.3l3.7-3.7" },
      ],
      ratio: [
        { d: "M1.4 1.6h7.2v4.6H1.4z" },
        { d: "M5 7.2v2.2" },
        { d: "M3.9 8.2L5 9.4l1.1-1.2" },
      ],
      bruh: [
        { d: "M1.4 3.6v3.2h2.2l3.2 2.4V1.2L3.6 3.6z" },
        { d: "M8.6 4a2 2 0 0 1 0 2.6" },
      ],
      skillissue: [
        { d: "M5 1.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z" },
        { d: "M1.2 1.2l7.6 7.6" },
      ],
      gravity: [
        { d: "M5 1.6a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z" },
        { d: "M5 6.1v3.3" },
        { d: "M3.9 8.3L5 9.5l1.1-1.2" },
      ],
      popups: [
        { d: "M1.4 1.8h5.4v3.8H1.4z" },
        { d: "M3.4 5h5.4v4H3.4z" },
      ],
      glitch: [
        { d: "M1.4 1.6h7.4v6.8H1.4z" },
        { d: "M1.4 4.2h3.4" },
        { d: "M6 6.6h2.8" },
      ],
      stamp: [
        { d: "M3.4 1.4h3.2L6 4.4h1.6A1.6 1.6 0 0 1 9.2 6v1.6H1.2V6A1.6 1.6 0 0 1 2.8 4.4H4.4z" },
        { d: "M1.2 8.6h7.8" },
      ],
      ash: [
        { d: "M1.2 9h7.6" },
        { d: "M2.4 9c0-2 1.2-3 2.6-3s2.6 1 2.6 3" },
        { d: "M6.4 2.6c.8-.6 1.6-.2 1.4.6" },
      ],
      dissolve: [
        { d: "M5 1.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z", a: { "stroke-dasharray": "1.6 2.4" } },
        { d: "M1.6 1.6h.8" },
        { d: "M7.8 8.2h.8" },
      ],
      // Lock-on reticle: ring + four cardinal ticks. Reads as "acquired target"
      // at 20px because the ring carries the shape and the ticks add the aim
      // without adding detail the eye has to resolve.
      cyber: [
        { d: "M5 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" },
        { d: "M5 0.7v1.5" },
        { d: "M5 7.8v1.5" },
        { d: "M0.7 5h1.5" },
        { d: "M7.8 5h1.5" },
      ],
      fade: [
        { d: "M1.6 2.4h6.8" },
        { d: "M1.6 5h6.8" },
        { d: "M1.6 7.6h4.4" },
      ],
      fold: [
        { d: "M1.8 2.2h6.4" },
        { d: "M1.8 5h6.4" },
        { d: "M2.8 7.8l4.4-1.6" },
      ],
      slide: [
        { d: "M1.4 5h7.2" },
        { d: "M5.8 2.2L8.6 5l-2.8 2.8" },
      ],
      off: [
        { d: "M5 1.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z" },
        { d: "M3.3 5h3.4" },
      ],
    }

  var EFFECT_MOTION = {
      burn: "flicker", acid: "bubble", explode: "pop", fatality: "swing",
      toasty: "pulse", shred: "jitter", blackhole: "spin", yeet: "launch",
      confetti: "pop", bonk: "swing", ratio: "drift", bruh: "pulse",
      skillissue: "spin", gravity: "drop", popups: "pop", glitch: "glitch",
      stamp: "thump", ash: "drift", dissolve: "blink", cyber: "scan",
      fade: "drift", fold: "swing", slide: "launch", off: "still",
    }

  var EFFECT_FAMILY = {
      burn: "heat", fatality: "heat", explode: "heat", toasty: "heat",
      acid: "acid", ash: "acid", dissolve: "acid", blackhole: "acid",
      confetti: "chaos", glitch: "chaos", yeet: "chaos", bonk: "chaos",
      gravity: "force", stamp: "force", shred: "force", popups: "force",
      ratio: "social", bruh: "social", skillissue: "social",
      cyber: "cyber",
      fade: "system",
      fold: "social",
      slide: "cyber",
      off: "none",
    }

  var EFFECT_FX = {
      burn: "xqm-fx-char", acid: "xqm-fx-dissolve", explode: "xqm-fx-blast",
      fatality: "xqm-fx-collapse", toasty: "xqm-fx-char", shred: "xqm-fx-shred",
      blackhole: "xqm-fx-collapse", yeet: "xqm-fx-launch", confetti: "xqm-fx-party",
      bonk: "xqm-fx-stamp", ratio: "xqm-fx-soft", bruh: "xqm-fx-soft",
      skillissue: "xqm-fx-glitch", gravity: "xqm-fx-drop", popups: "xqm-fx-blast",
      glitch: "xqm-fx-glitch", stamp: "xqm-fx-stamp", ash: "xqm-fx-dissolve",
      dissolve: "xqm-fx-dissolve", cyber: "xqm-fx-cyber",
      fade: "xqm-fx-row", fold: "xqm-fx-fold", slide: "xqm-fx-slide", off: "",
    }

  function buildIcon(kind, effect) {
      // 24x24 integer grid, safe padding 2px, uniform 1.8 stroke.
      // 1.8 (not 2.2): at the 20px render size X uses, 2.2 reads heavy
      // against X's own 1.5-weight glyphs; 1.8 sits optically level while
      // staying above the 16px hairline-collapse threshold.
      const svg = svgEl("svg", {
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.8",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "aria-hidden": "true",
        focusable: "false",
      });
      const add = (name, attrs) => svg.appendChild(svgEl(name, attrs));

      // Base silhouette lives in the left two thirds so the effect mark has
      // its own uncluttered 10x10 quadrant. Identity stays constant; only
      // the mark varies.
      if (kind === "profile") {
        add("path", { d: "M2 21v-1.4a4.4 4.4 0 0 1 4.4-4.4h1.6a4.4 4.4 0 0 1 4.4 4.4V21" });
        add("circle", { cx: "7.2", cy: "7.2", r: "3.5" });
      } else if (kind === "conversation") {
        add("path", { d: "M12 15.2a1.9 1.9 0 0 1-1.9 1.9H4.9L1.6 20V5.9A1.9 1.9 0 0 1 3.5 4h6.6a1.9 1.9 0 0 1 1.9 1.9z" });
      } else if (kind === "notinterested") {
        // Eye with a slash: this post is being dismissed from the feed.
        add("path", { d: "M1.8 10.6c1.4-2.3 3.1-3.4 5.2-3.4s3.8 1.1 5.2 3.4c-1.4 2.3-3.1 3.4-5.2 3.4s-3.8-1.1-5.2-3.4z" });
        add("circle", { cx: "7", cy: "10.6", r: "1.8" });
        add("line", { x1: "2.4", y1: "4.6", x2: "11.6", y2: "16.4" });
      } else if (kind === "check") {
        add("polyline", { points: "20 6.5 9.2 17.3 4 12.1" });
        return svg;
      }

      const name = EFFECT_MARKS[effect] ? effect : "burn";
      const motion = EFFECT_MOTION[name] || "still";
      // Two groups on purpose: the outer one carries the placement transform
      // as an ATTRIBUTE, the inner one is the CSS animation target. A CSS
      // transform would override the attribute and drop the mark back to the
      // origin, so placement and motion must never share one element.
      const mark = document.createElementNS(SVG_NS, "g");
      // Integer translation and a uniform 0.8 scale: a fractional offset puts every
    // mark edge on a subpixel boundary, which blurs at X's 20px render size and
    // collapses at 16px. 10x10 box at 0.8 = 8x8, occupying 12-20 x 6-14.
    mark.setAttribute("transform", "translate(12 6) scale(0.8)");
      mark.setAttribute("class", "xqm-mark");
      mark.setAttribute("data-xqm-effect", name);
      const inner = document.createElementNS(SVG_NS, "g");
      const family = EFFECT_FAMILY[name] || "none";
      inner.setAttribute("class", "xqm-f-" + family + " xqm-m-" + motion);
      // The colour class sits on the ANIMATING group because that is the element
      // the stroke rule targets; the motion class rides alongside it.
      inner.classList.add("xqm-mark-in");
      inner.setAttribute("data-xqm-effect", name);
      for (const part of EFFECT_MARKS[name]) {
        inner.appendChild(svgEl(part.t || "path", Object.assign({ d: part.d }, part.a || {})));
      }
      mark.appendChild(inner);
      svg.appendChild(mark);
      return svg;
    }

  // Exposed for the popup, which has no content script to reach into.
  window.__xqmIcons = {
    // Product picker exposes only the curated motion-safe set; the rest stay
    // in the tables for the preview harness and legacy localStorage values.
    CURATED_EFFECTS: ["off", "fade", "fold", "slide"],
    EFFECT_MARKS: EFFECT_MARKS,
    EFFECT_MOTION: EFFECT_MOTION,
    EFFECT_FAMILY: EFFECT_FAMILY,
    EFFECT_FX: EFFECT_FX,
    buildIcon: buildIcon,
  };
})();
