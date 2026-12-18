/* Bot Tile Hider for Google Meet: content script for meet.google.com
 *
 * How it works
 *  - Meet renders every participant tile with a `data-participant-id` attribute.
 *    The obfuscated CSS classes change often, but that attribute and the name text
 *    have been stable, so we anchor only on those.
 *  - A MutationObserver rescans (debounced) whenever the page changes.
 *  - Tiles whose name matches one of the user's patterns get `data-bth-bot`;
 *    content.css hides or dims them. Only your own view changes.
 *  - A bot button with a count badge is added next to Meet's own buttons
 *    (bottom right). Clicking it opens a popover listing the bots, with a
 *    "Show bot tiles" switch. Hotkey: Alt+Shift+B toggles the switch.
 */
(() => {
  "use strict";

  const MARK = "data-bth-bot";
  const api = typeof chrome !== "undefined" && chrome.storage ? chrome : null;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const VERSION = (api && api.runtime && api.runtime.getManifest) ? "v" + api.runtime.getManifest().version : "dev";
  console.info(`[bot-tile-hider] ${VERSION} loaded`);

  let settings = { ...BTH_DEFAULTS };
  let regexes = [];
  let revealed = false;
  let scheduled = null;
  let botNames = [];
  const nameCache = new Map(); // participant id -> display name

  let btnWrap = null;   // our control-bar button (wrapper)
  let popover = null;   // our popover
  let popoverOpen = false;

  // ---------- settings ----------
  function compile() {
    regexes = String(settings.patterns || "")
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith("#"))
      .map((p) => {
        try { return new RegExp(p, "i"); }
        catch (e) { console.warn("[bot-tile-hider] invalid pattern ignored:", p); return null; }
      })
      .filter(Boolean);
  }

  function applyBodyClasses() {
    const b = document.body;
    if (!b) return;
    b.classList.toggle("bth-on", !!settings.enabled);
    b.classList.toggle("bth-mode-hide", settings.mode !== "dim");
    b.classList.toggle("bth-mode-dim", settings.mode === "dim");
    b.classList.toggle("bth-revealed", revealed);
  }

  function loadSettings() {
    if (!api) { compile(); applyBodyClasses(); schedule(); return; }
    api.storage.sync.get(BTH_DEFAULTS, (s) => {
      settings = { ...BTH_DEFAULTS, ...s };
      compile();
      applyBodyClasses();
      schedule();
    });
  }

  if (api) {
    api.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync") return;
      for (const [k, { newValue }] of Object.entries(changes)) settings[k] = newValue;
      compile();
      applyBodyClasses();
      schedule();
    });
  }

  // ---------- tile discovery ----------
  // Outermost elements with data-participant-id that are NOT entries in the
  // People side panel (those are list items inside role=list).
  function findTiles() {
    const all = document.querySelectorAll("[data-participant-id]");
    const tiles = [];
    for (const el of all) {
      if (el.closest('[role="list"], [role="listitem"], aside, [role="dialog"]')) continue;
      if (el.closest("#bth-popover, #bth-btn-wrap")) continue;
      const parent = el.parentElement && el.parentElement.closest("[data-participant-id]");
      if (parent) continue;
      tiles.push(el);
    }
    return tiles;
  }

  // Individual text pieces inside a tile, one per text node. Works whether or
  // not the tile is hidden (innerText is empty/flattened for hidden elements,
  // which is what made the name fall back to "Bot").
  // Skips Material icon ligatures like "mic_off", "more_vert", "keep".
  const ICON_LIGATURE = /^[a-z0-9_]+$/;
  function textPieces(tile) {
    const out = [];
    const walker = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      // Tooltips ("More options for …") are real text in Meet's DOM: skip them.
      const p = n.parentElement;
      if (p && p.closest('[role="tooltip"], [aria-hidden="true"]')) continue;
      const t = n.nodeValue.replace(/\s+/g, " ").trim();
      if (!t || t.length > 80) continue;
      if (ICON_LIGATURE.test(t)) continue;
      out.push(t);
    }
    return out;
  }

  function ariaPieces(tile) {
    const out = [];
    const own = tile.getAttribute("aria-label");
    if (own) out.push(own);
    tile.querySelectorAll("[aria-label]").forEach((n) => out.push(n.getAttribute("aria-label")));
    tile.querySelectorAll("[data-self-name]").forEach((n) => out.push(n.getAttribute("data-self-name")));
    return out;
  }

  // Returns the matched display name, or null if this tile isn't a bot.
  function matchBot(tile) {
    if (!regexes.length) return null;
    const hit = (s) => regexes.some((r) => r.test(s));
    const texts = textPieces(tile).filter(hit);
    const labels = ariaPieces(tile).filter(hit);
    if (!texts.length && !labels.length) return null;
    // 1) a matching text node that is just a name (no "More options for …"
    //    or "Pin … to your main screen" wording around it)
    const clean = texts.filter((t) => stripLabel(t) === t).sort((a, b) => a.length - b.length);
    if (clean.length) return clean[0];
    // 2) otherwise pull the name out of the wrapped texts and labels
    return nameFromLabels([...texts, ...labels]);
  }

  // The name is the part every label shares: the longest run of words common
  // to all of them. Works in any UI language when there are 2+ labels.
  // With a single label, strip Meet's usual English wording around the name.
  function nameFromLabels(labels) {
    const uniq = [...new Set(labels.map((l) => l.trim()))];
    if (uniq.length >= 2) {
      const words = uniq.map((l) => l.split(/\s+/));
      const [first, ...rest] = words;
      let best = [];
      for (let i = 0; i < first.length; i++) {
        for (let j = first.length; j > i + best.length; j--) {
          const run = first.slice(i, j).join(" ");
          if (rest.every((w) => (" " + w.join(" ") + " ").includes(" " + run + " "))) {
            best = first.slice(i, j);
            break;
          }
        }
      }
      const shared = best.join(" ").trim();
      if (shared.length >= 2 && regexes.some((r) => r.test(shared))) return shared;
    }
    return stripLabel(uniq[0]);
  }

  const LABEL_WRAPPERS = [
    /^more options for\s+/i, /^more actions for\s+/i, /^(un)?pin\s+/i, /^mute\s+/i,
    /^remove\s+/i, /^show\s+/i, /^hide\s+/i, /^(stop )?(spotlight|watching|watch)\s+/i,
    /^don['’]t watch\s+/i, /^open\s+/i,
    /\s+to your main screen$/i, /\s+from (the|this) (call|meeting)$/i, /['’]s (tile|video|microphone|mic|presentation)$/i,
    /\s+for everyone$/i, /\s+in a tile$/i
  ];
  function stripLabel(label) {
    let s = label.trim();
    for (let k = 0; k < 3; k++) for (const re of LABEL_WRAPPERS) s = s.replace(re, "").trim();
    return s || label.trim();
  }

  function isBot(tile) { return matchBot(tile) !== null; }

  // ---------- scan ----------
  function scan() {
    scheduled = null;
    applyBodyClasses();
    const names = [];
    const seen = new Set();

    for (const tile of findTiles()) {
      const id = tile.getAttribute("data-participant-id");
      const matched = settings.enabled ? matchBot(tile) : null;
      if (matched !== null) {
        if (!tile.hasAttribute(MARK)) tile.setAttribute(MARK, "");
        if (!nameCache.has(id) || nameCache.get(id).length > matched.length) nameCache.set(id, matched);
        if (!seen.has(id)) { seen.add(id); names.push(nameCache.get(id) || "Unnamed bot"); }
      } else if (tile.hasAttribute(MARK)) {
        tile.removeAttribute(MARK);
      }
    }
    document.querySelectorAll(`[${MARK}]`).forEach((el) => {
      if (!el.hasAttribute("data-participant-id")) el.removeAttribute(MARK);
    });

    botNames = names;
    relayout();
    renderButton();
    renderPopover();
  }

  // ---------- relayout ----------
  // Meet positions tiles absolutely for the full participant count, so hiding
  // a bot tile leaves a hole. When bots are hidden from a plain grid, we lay
  // the remaining tiles out again ourselves (CSS vars + data-bth-fit).
  const FIT = "data-bth-fit";
  const BOT_SLOT = "data-bth-bot-slot";
  const GAP = 10, PAD = 8, RATIO = 16 / 9;
  const fitted = new Set();
  const watched = new WeakSet();
  const resizeObs = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => schedule()) : null;

  // The outermost wrapper of a tile that holds no other tile, plus its parent.
  function slotOf(tile, tiles) {
    let el = tile;
    while (el.parentElement && el.parentElement !== document.body) {
      const p = el.parentElement;
      if (tiles.some((t) => t !== tile && p.contains(t))) return { slot: el, container: p };
      el = p;
    }
    return null;
  }

  function clearFit(slot) {
    slot.removeAttribute(FIT);
    for (const v of ["--bth-x", "--bth-y", "--bth-w", "--bth-h"]) slot.style.removeProperty(v);
    fitted.delete(slot);
  }

  // Best grid for n tiles of ratio RATIO inside w x h.
  function grid(n, w, h) {
    let best = null;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const cw = (w - GAP * (cols - 1)) / cols;
      const ch = (h - GAP * (rows - 1)) / rows;
      if (cw <= 0 || ch <= 0) continue;
      const tw = Math.min(cw, ch * RATIO), th = tw / RATIO;
      if (!best || tw * th > best.tw * best.th) best = { cols, rows, tw, th };
    }
    return best;
  }

  function relayout() {
    const active = settings.enabled && settings.mode !== "dim" && !revealed;
    const tiles = findTiles();
    const groups = new Map(); // container -> { bots: [], shown: [] }
    if (active) {
      for (const tile of tiles) {
        const s = slotOf(tile, tiles);
        if (!s) continue;
        if (!groups.has(s.container)) groups.set(s.container, { bots: [], shown: [] });
        groups.get(s.container)[tile.hasAttribute(MARK) ? "bots" : "shown"].push(s.slot);
      }
    }

    const keep = new Set();
    const botSlots = new Set();
    for (const [container, { bots, shown }] of groups) {
      if (!bots.length || !shown.length) continue;
      bots.forEach((b) => botSlots.add(b));
      // Measure Meet's own layout, without our overrides.
      shown.forEach(clearFit);
      if (!shown.every((s) => getComputedStyle(s).position === "absolute")) continue;
      const areas = shown.map((s) => s.offsetWidth * s.offsetHeight);
      if (Math.min(...areas) <= 0 || Math.max(...areas) / Math.min(...areas) > 2) continue; // not a plain grid (e.g. a presentation)

      const W = container.clientWidth - 2 * PAD, H = container.clientHeight - 2 * PAD;
      const g = grid(shown.length, W, H);
      if (!g) continue;
      const op = shown[0].offsetParent || container;
      const cr = container.getBoundingClientRect(), or = op.getBoundingClientRect();
      const ox = cr.left - or.left + container.clientLeft + PAD;
      const oy = cr.top - or.top + container.clientTop + PAD;
      const gridH = g.rows * g.th + (g.rows - 1) * GAP;
      const top0 = oy + (H - gridH) / 2;

      shown.forEach((slot, i) => {
        const row = Math.floor(i / g.cols), col = i % g.cols;
        const inRow = row === g.rows - 1 ? shown.length - row * g.cols : g.cols;
        const rowW = inRow * g.tw + (inRow - 1) * GAP;
        const x = ox + (W - rowW) / 2 + col * (g.tw + GAP);
        const y = top0 + row * (g.th + GAP);
        slot.style.setProperty("--bth-x", Math.round(x) + "px");
        slot.style.setProperty("--bth-y", Math.round(y) + "px");
        slot.style.setProperty("--bth-w", Math.round(g.tw) + "px");
        slot.style.setProperty("--bth-h", Math.round(g.th) + "px");
        slot.setAttribute(FIT, "");
        fitted.add(slot);
        keep.add(slot);
      });
      if (resizeObs && !watched.has(container)) { resizeObs.observe(container); watched.add(container); }
    }

    for (const slot of [...fitted]) if (!keep.has(slot)) clearFit(slot);
    document.querySelectorAll(`[${BOT_SLOT}]`).forEach((el) => { if (!botSlots.has(el)) el.removeAttribute(BOT_SLOT); });
    botSlots.forEach((el) => el.setAttribute(BOT_SLOT, ""));
  }

  function schedule() {
    if (scheduled) return;
    scheduled = setTimeout(scan, 250);
  }

  // ---------- small DOM helpers ----------
  function svgIcon(paths, size) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", size);
    svg.setAttribute("height", size);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    for (const [tag, attrs] of paths) {
      const el = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      svg.appendChild(el);
    }
    return svg;
  }
  const BOT_ICON = [
    ["rect", { x: 4, y: 8, width: 16, height: 11, rx: 3 }],
    ["path", { d: "M12 4v4M9 13h.01M15 13h.01M2 13v2M22 13v2" }],
    ["circle", { cx: 12, cy: 3.5, r: 1 }]
  ];
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // Keep Meet's own handlers (which listen for pointer/mouse down on its bars)
  // from reacting to presses on our button and popover.
  function shield(node) {
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "touchstart"]) {
      node.addEventListener(type, (e) => e.stopPropagation());
    }
  }

  // ---------- control-bar button ----------
  // Find one of Meet's bottom-right buttons (info / people / chat) to sit next to.
  // Meet also has an info button in the TOP bar next to the meeting title, so
  // only buttons in the bottom part of the window count. Among those, prefer
  // the people / chat buttons, then the lowest, left-most one.
  function findBarAnchor() {
    const vh = window.innerHeight || 0;
    const re = /show everyone|people|chat with everyone|meeting details|activities|host controls/i;
    const prefer = /show everyone|people|chat with everyone/i;
    const seen = new Set();
    const candidates = [];
    const consider = (b) => {
      if (seen.has(b) || b.closest("#bth-btn-wrap, #bth-popover")) return;
      seen.add(b);
      const r = b.getBoundingClientRect();
      if (!r.width && !r.height) return;              // not rendered
      if (vh && r.top < vh * 0.6) return;              // top bar or stage: skip
      const label = b.getAttribute("aria-label") || "";
      candidates.push({ b, r, score: prefer.test(label) ? 0 : 1 });
    };
    document.querySelectorAll("button[data-panel-id]").forEach(consider);
    document.querySelectorAll("button[aria-label]").forEach((b) => {
      if (re.test(b.getAttribute("aria-label"))) consider(b);
    });
    if (!candidates.length) return null;
    candidates.sort((a, c) => a.score - c.score || a.r.left - c.r.left);
    return candidates[0].b;
  }

  // Climb from the anchor button through single-child wrappers, so our button
  // lands as a sibling of Meet's per-button wrapper in the same row.
  function insertionPoint(anchor) {
    let node = anchor;
    while (node.parentElement && node.parentElement.children.length === 1 && node.parentElement !== document.body) {
      node = node.parentElement;
    }
    return node;
  }

  function ensureButton() {
    if (!btnWrap) {
      btnWrap = el("div");
      btnWrap.id = "bth-btn-wrap";
      const btn = el("button");
      btn.id = "bth-btn";
      btn.type = "button";
      btn.setAttribute("aria-haspopup", "dialog");
      btn.setAttribute("aria-expanded", "false");
      btn.appendChild(svgIcon(BOT_ICON, 24));
      const badge = el("span", "bth-badge");
      badge.setAttribute("aria-hidden", "true");
      btn.appendChild(badge);
      btn.addEventListener("click", (e) => { e.stopPropagation(); setPopover(!popoverOpen); });
      btnWrap.appendChild(btn);
      shield(btnWrap);
    }
    // Already sitting in Meet's bar? Leave it (the bar hides itself when idle,
    // and re-finding it then would bounce the button around).
    if (btnWrap.isConnected && !btnWrap.classList.contains("bth-floating")) return;
    const anchor = findBarAnchor();
    if (anchor) {
      const target = insertionPoint(anchor);
      if (btnWrap.nextSibling !== target || btnWrap.parentElement !== target.parentElement) {
        target.parentElement.insertBefore(btnWrap, target);
      }
      btnWrap.classList.remove("bth-floating");
    } else if (!btnWrap.isConnected || !btnWrap.classList.contains("bth-floating")) {
      // Fallback when Meet's bar can't be found: float bottom right.
      btnWrap.classList.add("bth-floating");
      document.body.appendChild(btnWrap);
    }
  }

  function renderButton() {
    const show = settings.enabled && settings.showIndicator && botNames.length > 0;
    if (!show) {
      if (btnWrap) btnWrap.hidden = true;
      if (popoverOpen) setPopover(false);
      return;
    }
    ensureButton();
    btnWrap.hidden = false;
    const n = botNames.length;
    const btn = btnWrap.querySelector("#bth-btn");
    btn.querySelector(".bth-badge").textContent = String(n);
    const state = revealed ? "shown" : settings.mode === "dim" ? "dimmed" : "hidden";
    const label = `${n} recording bot${n > 1 ? "s" : ""} ${state}`;
    btn.setAttribute("aria-label", label);
    btn.title = `${label}: ${botNames.join(", ")} (Bot Tile Hider ${VERSION})`;
    btn.classList.toggle("bth-active", revealed);
  }

  // ---------- popover ----------
  function ensurePopover() {
    if (popover) return;
    popover = el("div");
    popover.id = "bth-popover";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", "Recording bots in this call");
    popover.hidden = true;

    popover.appendChild(el("div", "bth-title"));
    popover.appendChild(el("div", "bth-sub", "Hidden from your view only. Everyone else still sees them."));
    popover.appendChild(el("ul", "bth-list"));

    const row = el("div", "bth-row");
    const lab = el("span", "bth-row-label", "Show bot tiles");
    lab.id = "bth-switch-label";
    const sw = el("button", "bth-switch");
    sw.type = "button";
    sw.setAttribute("role", "switch");
    sw.setAttribute("aria-labelledby", "bth-switch-label");
    sw.appendChild(el("span", "bth-knob"));
    sw.addEventListener("click", (e) => { e.stopPropagation(); toggleReveal(); });
    row.append(lab, sw);
    popover.appendChild(row);

    const foot = el("div", "bth-foot");
    const hint = el("span", "bth-meta", `${VERSION} · Alt+Shift+B`);
    hint.title = `Bot Tile Hider ${VERSION}`;
    const settingsLink = el("button", "bth-link", "Settings");
    settingsLink.type = "button";
    settingsLink.addEventListener("click", openSettings);
    foot.append(hint, settingsLink);
    popover.appendChild(foot);

    popover.addEventListener("click", (e) => e.stopPropagation());
    shield(popover);
    popover.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { setPopover(false); btnWrap && btnWrap.querySelector("#bth-btn").focus(); }
    });
    document.body.appendChild(popover);
  }

  // After the extension is reloaded or updated, this tab's copy of the script
  // is cut off from it ("Extension context invalidated") until the tab reloads.
  function contextAlive() {
    try { return !!(api && api.runtime && api.runtime.id); } catch (e) { return false; }
  }

  function showStale() {
    ensurePopover();
    popover.classList.add("bth-stale");
    popover.querySelector(".bth-sub").textContent =
      "The extension was updated. Reload this tab to use the new version.";
  }

  function openSettings() {
    if (!contextAlive()) { showStale(); return; }
    try {
      const p = api.runtime.sendMessage({ type: "bth-open-options" });
      if (p && typeof p.catch === "function") {
        p.catch((err) => {
          if (/context invalidated/i.test(String(err && err.message))) showStale();
          else console.warn("[bot-tile-hider] couldn't open settings:", err);
        });
      }
    } catch (e) {
      showStale();
    }
  }

  function positionPopover() {
    if (!popover || !btnWrap) return;
    const r = btnWrap.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const pw = popover.offsetWidth || 300, ph = popover.offsetHeight || 220;
    // Horizontal: right-align with the button, but keep fully on screen.
    let left = Math.min(r.right - pw, vw - pw - 8);
    left = Math.max(8, left);
    // Vertical: open upwards if there's room above, else downwards.
    let top = r.top - ph - 8 >= 8 ? r.top - ph - 8 : r.bottom + 8;
    top = Math.max(8, Math.min(top, vh - ph - 8));
    popover.style.left = left + "px";
    popover.style.top = top + "px";
    popover.style.right = "auto";
    popover.style.bottom = "auto";
  }

  function renderPopover() {
    if (!popoverOpen) return;
    ensurePopover();
    const n = botNames.length;
    popover.querySelector(".bth-title").textContent = `${n} recording bot${n > 1 ? "s" : ""} in this call`;
    const list = popover.querySelector(".bth-list");
    list.replaceChildren(...botNames.map((name) => {
      const li = el("li");
      const av = el("span", "bth-avatar");
      av.appendChild(svgIcon(BOT_ICON, 18));
      li.append(av, el("span", "bth-name", name));
      return li;
    }));
    const sw = popover.querySelector(".bth-switch");
    sw.setAttribute("aria-checked", revealed ? "true" : "false");
    positionPopover();
  }

  function setPopover(open) {
    popoverOpen = open;
    if (open) ensurePopover();
    if (popover) popover.hidden = !open;
    if (btnWrap) btnWrap.querySelector("#bth-btn").setAttribute("aria-expanded", open ? "true" : "false");
    if (open) renderPopover();
  }

  document.addEventListener("click", () => { if (popoverOpen) setPopover(false); });
  window.addEventListener("resize", () => { if (popoverOpen) positionPopover(); schedule(); });

  function toggleReveal() {
    revealed = !revealed;
    applyBodyClasses();
    scan();
  }

  document.addEventListener("keydown", (e) => {
    if (e.altKey && e.shiftKey && (e.key === "B" || e.key === "b" || e.code === "KeyB")) {
      e.preventDefault();
      toggleReveal();
    }
  }, true);

  // ---------- boot ----------
  const observer = new MutationObserver((records) => {
    // Ignore mutations we cause ourselves.
    for (const r of records) {
      const t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (t && t.closest && t.closest("#bth-btn-wrap, #bth-popover")) continue;
      schedule();
      return;
    }
  });
  function start() {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["data-participant-id", "aria-label", "data-self-name"]
    });
    loadSettings();
  }
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start, { once: true });

  // Debugging from DevTools: __botTileHider.scan(), .findTiles(), .names
  window.__botTileHider = {
    scan, relayout, findTiles, isBot, matchBot, textPieces, findBarAnchor,
    version: VERSION,
    get names() { return botNames.slice(); },
    get settings() { return settings; }
  };
})();
