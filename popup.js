// ---------------------------------------------------------------------------
// popup.js - the effect chooser.
//
// The content script stores the choice in localStorage on x.com itself (that is
// where it needs to read it, and it keeps the choice out of extension storage
// entirely). The popup therefore cannot read that value directly; instead it
// asks the content script in each open X tab for the current effect and pushes
// the new one back. With no X tab open there is nobody to ask, so the popup
// says so plainly rather than pretending to have saved something.
// ---------------------------------------------------------------------------
(() => {
  "use strict";

  var FREE_LABELS = {
    off: "Off",
    fade: "Fade",
    burn: "Burn",
    toasty: "Toasty",
    acid: "Acid",
    dissolve: "Dissolve",
    ash: "Ash",
    explode: "Explode",
    popups: "Pop-ups",
    fatality: "Fatality",
    shred: "Shred",
    blackhole: "Black hole",
    gravity: "Gravity",
    yeet: "Yeet",
    confetti: "Confetti",
    bonk: "Bonk",
    stamp: "Stamp",
    ratio: "Ratio",
    bruh: "Bruh",
    glitch: "Glitch",
    skillissue: "Skill issue",
    cyber: "Cyber",
  };

  var grid = document.getElementById("grid");
  var status = document.getElementById("status");
  var icons = window.__xqmIcons;

  function setStatus(text, isError) {
    status.textContent = text;
    if (isError) status.setAttribute("data-error", "true");
    else status.removeAttribute("data-error");
  }

  // "off" first so the kill switch is always in the same place.
  var names = Object.keys(icons.EFFECT_MARKS).sort((a, b) => {
    if (a === "off") return -1;
    if (b === "off") return 1;
    return (FREE_LABELS[a] || a).localeCompare(FREE_LABELS[b] || b);
  });

  function build(name) {
    var cell = document.createElement("button");
    cell.type = "button";
    cell.className = "effect";
    cell.setAttribute("role", "radio");
    cell.setAttribute("aria-checked", "false");
    cell.setAttribute("aria-label", FREE_LABELS[name] || name);
    cell.dataset.effect = name;

    // Same builder the content script uses, so the chooser shows the real glyph.
    cell.appendChild(icons.buildIcon("profile", name));

    var label = document.createElement("span");
    label.className = "label";
    label.textContent = FREE_LABELS[name] || name;
    cell.appendChild(label);

    cell.addEventListener("click", () => choose(name));
    return cell;
  }

  var cells = names.map(build);
  for (var c of cells) grid.appendChild(c);

  function paint(active) {
    for (var c of cells) {
      c.setAttribute("aria-checked", String(c.dataset.effect === active));
    }
  }

  // Ask every X tab what is active. Tabs without the content script simply do
  // not answer, which is normal before the page is reloaded after install.
  function askTabs() {
    var api = (typeof browser !== "undefined" && browser.tabs) ? browser : chrome;
    api.tabs.query({ url: ["https://x.com/*", "https://twitter.com/*"] }, (tabs) => {
      if (!tabs || !tabs.length) {
        paint(null);
        setStatus("Open x.com to pick an effect.", true);
        return;
      }
      var answered = 0;
      tabs.forEach((tab) => {
        api.tabs.sendMessage(tab.id, { type: "xqm:get" }, (reply) => {
          if (api.runtime.lastError) { /* page predates this version */ }
          if (reply && reply.effect) {
            answered++;
            paint(reply.effect);
            setStatus("Active on " + answered + " tab" + (answered === 1 ? "" : "s") + ".");
          } else if (!answered) {
            setStatus("Reload x.com to finish installing.", true);
          }
        });
      });
    });
  }

  function choose(name) {
    var api = (typeof browser !== "undefined" && browser.tabs) ? browser : chrome;
    paint(name); // optimistic: the click has to feel instant
    api.tabs.query({ url: ["https://x.com/*", "https://twitter.com/*"] }, (tabs) => {
      if (!tabs || !tabs.length) {
        setStatus("Open x.com to pick an effect.", true);
        paint(null);
        return;
      }
      var ok = 0;
      tabs.forEach((tab) => {
        api.tabs.sendMessage(tab.id, { type: "xqm:set", effect: name }, (reply) => {
          if (api.runtime.lastError || !reply || !reply.ok) return;
          ok++;
          setStatus(
            "\u201C" + (FREE_LABELS[name] || name) + "\u201D set on " + ok +
            " tab" + (ok === 1 ? "" : "s") + "."
          );
        });
      });
    });
  }

  askTabs();
})();
