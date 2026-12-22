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
    fold: "Fold",
    slide: "Slide",
    fatality: "Fatality",
    toasty: "Toasty",
    bonk: "Bonk",
    stamp: "Stamp",
    ratio: "Ratio",
    bruh: "Bruh",
    yeet: "Yeet",
    blackhole: "Black hole",
    shred: "Shred",
    confetti: "Confetti",
    popups: "Pop-ups",
    glitch: "Glitch",
    cyber: "Cyber",
  };

  var GROUPS = [
    { title: "Editorial", names: ["off", "fade", "fold", "slide"] },
    { title: "Arcade", names: ["fatality", "toasty", "bonk", "stamp"] },
    { title: "Meme", names: ["ratio", "bruh", "yeet", "blackhole", "confetti"] },
    { title: "Old Web / Signal", names: ["shred", "popups", "glitch", "cyber"] },
  ];

  var grid = document.getElementById("grid");
  var status = document.getElementById("status");
  var icons = window.__xqmIcons;

  function setStatus(text, isError) {
    status.textContent = text;
    if (isError) status.setAttribute("data-error", "true");
    else status.removeAttribute("data-error");
  }

  var orderedNames = [];
  GROUPS.forEach((group) =>
    group.names.forEach((name) => {
      if (icons.EFFECT_MARKS[name] && !orderedNames.includes(name)) orderedNames.push(name);
    })
  );

  function build(name) {
    var cell = document.createElement("button");
    cell.type = "button";
    cell.className = "effect";
    cell.setAttribute("role", "radio");
    cell.setAttribute("aria-checked", "false");
    cell.setAttribute("aria-label", FREE_LABELS[name] || name);
    cell.setAttribute("tabindex", "-1");
    cell.dataset.effect = name;

    // Same builder the content script uses, so the chooser shows the real glyph.
    cell.appendChild(icons.buildIcon("profile", name, true));

    var label = document.createElement("span");
    label.className = "label";
    label.textContent = FREE_LABELS[name] || name;
    cell.appendChild(label);

    cell.addEventListener("click", () => choose(name));
    return cell;
  }

  var cells = [];
  GROUPS.forEach((group) => {
    var section = document.createElement("section");
    section.className = "group";
    var heading = document.createElement("h2");
    heading.className = "group-title";
    heading.id = "group-" + group.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    heading.textContent = group.title;
    section.setAttribute("aria-labelledby", heading.id);
    section.setAttribute("role", "group");

    var groupGrid = document.createElement("div");
    groupGrid.className = "group-grid";
    group.names.forEach((name) => {
      if (!icons.EFFECT_MARKS[name]) return;
      var cell = build(name);
      cells.push(cell);
      groupGrid.appendChild(cell);
    });
    section.appendChild(heading);
    section.appendChild(groupGrid);
    grid.appendChild(section);
  });

  var activeName = null;

  function paint(active) {
    activeName = active;
    var first = cells[0];
    for (var c of cells) {
      var checked = c.dataset.effect === active;
      c.setAttribute("aria-checked", String(checked));
      c.setAttribute("tabindex", checked || (!active && c === first) ? "0" : "-1");
    }
  }

  // Roving tabindex keyboard behaviour for the radiogroup.
  grid.addEventListener("keydown", (event) => {
    var key = event.key;
    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(key)) return;
    var idx = cells.indexOf(document.activeElement);
    if (idx < 0) return;
    event.preventDefault();
    var next = idx;
    if (key === "ArrowRight" || key === "ArrowDown") next = (idx + 1) % cells.length;
    if (key === "ArrowLeft" || key === "ArrowUp") next = (idx - 1 + cells.length) % cells.length;
    if (key === "Home") next = 0;
    if (key === "End") next = cells.length - 1;
    var cell = cells[next];
    cell.focus();
    choose(cell.dataset.effect);
  });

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

  paint(null);
  askTabs();
})();
