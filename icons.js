// ---------------------------------------------------------------------------
// icons.js - the mute glyph set, shared by the content script and the popup.
//
// Single source of truth for the curated effect marks (off, fade, fold, slide),
// their motion families, their colour families, and the code that draws them.
// content.js injects base silhouettes into X; popup.js shows the marks in the
// chooser. If the tables lived in two places they would drift, and a user could
// pick an effect whose icon is not the one that plays.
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
      fade: "drift", fold: "swing", slide: "launch", off: "still",
    }

  var EFFECT_FAMILY = {
      fade: "system",
      fold: "social",
      slide: "cyber",
      off: "none",
    }

  var EFFECT_FX = {
      fade: "xqm-fx-row", fold: "xqm-fx-fold", slide: "xqm-fx-slide", off: "",
    }

  function buildIcon(kind, effect, includeMark) {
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

      if (includeMark === false) return svg;

      const name = EFFECT_MARKS[effect] ? effect : "off";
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
    // Curated calm set: off, fade, fold, slide.
    CURATED_EFFECTS: ["off", "fade", "fold", "slide"],
    EFFECT_MARKS: EFFECT_MARKS,
    EFFECT_MOTION: EFFECT_MOTION,
    EFFECT_FAMILY: EFFECT_FAMILY,
    EFFECT_FX: EFFECT_FX,
    buildIcon: buildIcon,
  };
})();
