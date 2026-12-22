(function () {
  "use strict";
  const byId = (id) => document.getElementById(id);
  function formatCountdown(now) {
    const d = now || new Date();
    if (d.getMonth() === 11 && d.getDate() === 25) {
      return "Merry Christmas! Today is the day!";
    }
    let year = d.getFullYear();
    if (d.getMonth() === 11 && d.getDate() > 25) year += 1;
    const target = new Date(year, 11, 25);
    const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const days = Math.round((target - today) / 86400000);
    return `${days} day${days === 1 ? "" : "s"} until Christmas • 100% offline`;
  }
  const countdownEl = byId("countdownPill");
  if (countdownEl) countdownEl.textContent = formatCountdown(new Date());
  const dateEl = byId("dateLine");
  if (dateEl) dateEl.textContent = new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  function applyTheme(t) {
    if (!["midnight", "alpine", "fireside"].includes(t)) return;
    document.documentElement.setAttribute("data-theme", t);
    document.querySelectorAll("#themeSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.theme === t)));
  }
  document.querySelectorAll("#themeSeg button").forEach((b) => b.addEventListener("click", () => applyTheme(b.dataset.theme)));
  const WISHES = {
    glow: "May your holidays glow with warm laughter, peaceful snow, and music that lingers long after the season fades.",
    peace: "Wishing you a peaceful, joyful Christmas filled with love, laughter, and sweet memories.",
    warmth: "May warmth and kindness light every corner of your home this holiday season.",
    blessings: "Sending you blessings, good cheer, and a Christmas as bright as the stars above."
  };
  function applyWish() {
    const sel = byId("wishSelect"); const out = byId("greetingMsg");
    if (!sel || !out) return;
    let msg = WISHES[sel.value];
    if (!msg) {
      const opt = (sel.selectedOptions && sel.selectedOptions[0]) || (sel.options && sel.options[sel.selectedIndex]);
      msg = opt && opt.textContent ? opt.textContent : "";
    }
    if (msg) out.textContent = msg;
  }
  function syncNames() {
    const toEl = byId("toInput"); const fromEl = byId("fromInput");
    const to = (toEl && toEl.value.trim()) || "Someone Wonderful";
    const from = (fromEl && fromEl.value.trim()) || "Winter Post";
    const set = (id, v) => { const el = byId(id); if (el) el.textContent = v; };
    set("envTo", "For: " + to); set("envFrom", "From: " + from);
    set("greetingTitle", "Merry Christmas, " + to + "!"); set("signatureLine", "From: " + from);
  }
  ["toInput", "fromInput"].forEach((id) => { const el = byId(id); if (el) el.addEventListener("input", syncNames); });
  const wishEl = byId("wishSelect"); if (wishEl) wishEl.addEventListener("change", applyWish);
  const snowEl = byId("snowSelect");
  if (snowEl) snowEl.addEventListener("change", (e) => { window.WinterCard?.SnowFX?.setMode?.(e.target.value); });
  function restoreFromHash() {
    if (!window.location.hash || window.location.hash.length <= 1) return;
    try {
      const p = new URLSearchParams(window.location.hash.slice(1));
      if (p.get("to")) byId("toInput").value = p.get("to");
      if (p.get("from")) byId("fromInput").value = p.get("from");
      if (p.get("wish")) byId("wishSelect").value = p.get("wish");
      if (p.get("snow")) byId("snowSelect").value = p.get("snow");
      if (p.get("theme")) applyTheme(p.get("theme"));
      syncNames(); applyWish();
      if (p.get("snow")) window.WinterCard?.SnowFX?.setMode?.(p.get("snow"));
    } catch (e) {}
  }
  const shareBtn = byId("shareBtn");
  if (shareBtn) shareBtn.addEventListener("click", () => {
    const params = new URLSearchParams({
      to: (byId("toInput")?.value || "").trim(),
      from: (byId("fromInput")?.value || "").trim(),
      theme: document.documentElement.getAttribute("data-theme") || "midnight",
      snow: byId("snowSelect")?.value || "cozy"
    });
    const qs = params.toString();
    try { history.replaceState(null, "", "#" + qs); } catch (e) {}
    const url = window.location.href.split("#")[0] + "#" + qs;
    let copied = false;
    try { copied = !!navigator.clipboard?.writeText?.(url); } catch (e) {}
    showToast(copied ? "Share link copied!" : "Link updated in address bar!");
  });
  let opening = false;
  function openCard() {
    if (opening) return; opening = true;
    const env = byId("envelope"); if (env) env.classList.add("open");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    setTimeout(() => {
      const ev = byId("envelopeView"); const cv = byId("cardView");
      if (ev) ev.hidden = true;
      if (cv) { cv.hidden = false; cv.classList.add("show"); }
      window.WinterCard?.SnowFX?.resizeScene?.();
      requestAnimationFrame?.(() => window.WinterCard?.SnowFX?.resizeScene?.());
    }, reduced ? 0 : 560);
  }
  function resealCard() {
    window.HolidayAudio?.pause?.();
    const cv = byId("cardView"); if (cv) { cv.classList.remove("show"); cv.hidden = true; }
    const env = byId("envelope"); if (env) env.classList.remove("open");
    const ev = byId("envelopeView"); if (ev) ev.hidden = false;
    opening = false;
  }
  function bindOpen(el) {
    if (!el) return;
    el.addEventListener("click", openCard);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCard(); } });
  }
  bindOpen(byId("openSeal")); bindOpen(byId("envelope"));
  const resealBtn = byId("resealBtn"); if (resealBtn) resealBtn.addEventListener("click", resealCard);
  let toastTimer = 0;
  function showToast(msg) {
    const t = byId("sceneToast"); if (t) { t.textContent = msg; t.classList.add("show"); }
    const pill = byId("sceneSoundPill"); if (pill) pill.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { const el = byId("sceneToast"); if (el) el.classList.remove("show"); }, 2600);
  }
  const GLYPHS = ["❄", "★", "✦", "♥", "🎄", "✧", "☃"];
  function burstAt(target) {
    if (!target || typeof target.getBoundingClientRect !== "function") return;
    const stage = document.querySelector(".scene-stage"); if (!stage) return;
    const r = target.getBoundingClientRect(); const s = stage.getBoundingClientRect();
    const cx = r.left - s.left + r.width / 2; const cy = r.top - s.top + r.height / 2;
    for (let i = 0; i < 7; i++) {
      const span = document.createElement("span");
      span.className = "burst"; span.textContent = GLYPHS[i % GLYPHS.length];
      span.style.left = cx + "px"; span.style.top = cy + "px";
      span.style.setProperty("--dx", (Math.cos(i * 2.4) * 46) + "px");
      span.style.setProperty("--dy", (Math.sin(i * 2.4) * 46 - 14) + "px");
      stage.appendChild(span);
      setTimeout(() => span.remove(), 980);
    }
  }
  const MESSAGES = {
    moon: "The moon shines bright over our village tonight. 🌙",
    star: "The tree star twinkles with holiday cheer! ⭐",
    tree: "A tall spruce, glowing with memories and cheer. 🎄",
    ornament: "A sparkling bauble — every one tells a story. 🔴",
    snowman: "Snowman says: stay warm and merry! ☃️",
    reindeer: "Rudolph is ready for Christmas Eve! 🦌",
    fireplace: "Warm cocoa and a crackling fire — pure comfort. 🔥",
    "present-1": "You found the red gift! Merry Christmas! 🎁",
    "present-2": "You found the blue gift! Merry Christmas! 🎁",
    "present-3": "You found the green gift! Merry Christmas! 🎁"
  };
  const discovered = new Set();
  function updateDiscovery() {
    const c = byId("discoveryCount"); if (c) c.textContent = `${discovered.size} / 10 surprises found`;
    const bar = byId("discoveryBar"); if (bar) bar.style.width = `${discovered.size * 10}%`;
    document.querySelectorAll(".disc-badge").forEach((b) => b.classList.toggle("found", discovered.has(b.dataset.key)));
  }
  function normalizeKey(raw) {
    if (!raw) return "";
    if (raw.startsWith("ornament")) return "ornament";
    if (raw === "starTop") return "star";
    if (/^present-?\d+$/.test(raw)) return "present-" + raw.replace("present", "").replace("-", "");
    return raw;
  }
  function discover(rawKey, target) {
    const key = normalizeKey(rawKey); if (!key || !MESSAGES[key]) return;
    if (target && target.id === "starTop") target.classList.toggle("glow");
    if (target && target.classList && target.classList.contains("present")) target.classList.toggle("opened");
    discovered.add(key); updateDiscovery(); burstAt(target); showToast(MESSAGES[key]);
  }
  function keyForElement(el) {
    if (!el) return "";
    if (el.id) return el.id;
    if (el.classList && el.classList.contains("ornament")) return "ornament";
    return el.dataset && el.dataset.key ? el.dataset.key : "";
  }
  function bindDiscover(el) {
    if (!el || el._discoverBound) return; el._discoverBound = true;
    const go = () => discover(keyForElement(el), el);
    el.addEventListener("click", go);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  }
  document.querySelectorAll("#svgMount .clickable, #svgMount .ornament, #moon, #starTop, #tree, #snowman, #reindeer, #fireplace").forEach(bindDiscover);
  const resetBtn = byId("resetGiftsBtn");
  if (resetBtn) resetBtn.addEventListener("click", () => {
    document.querySelectorAll(".present").forEach((p) => p.classList.remove("opened"));
    showToast("Gifts resealed — ready to open again! 🎁");
  });
  const surpriseBtn = byId("surpriseBtn");
  if (surpriseBtn) surpriseBtn.addEventListener("click", () => {
    const items = Array.from(document.querySelectorAll(".clickable"));
    if (items.length) { const pick = items[Math.floor(Math.random() * items.length)]; discover(keyForElement(pick), pick); return; }
    const keys = Object.keys(MESSAGES); const k = keys[Math.floor(Math.random() * keys.length)];
    discovered.add(k); updateDiscovery(); showToast(MESSAGES[k]);
  });
  let beatTimer = 0;
  window.onMusicBeat = function (info) {
    const bulbs = Array.from(document.querySelectorAll(".bulb"));
    if (!bulbs.length) return;
    bulbs.forEach((b) => b.classList.remove("beat-flash"));
    if (!info || !info.enabled) return;
    const idx = Math.abs(Math.floor(info.beat || 0));
    bulbs.forEach((b, i) => { if ((i + idx) % 3 === 0) b.classList.add("beat-flash"); });
    clearTimeout(beatTimer);
    beatTimer = setTimeout(() => { document.querySelectorAll(".bulb").forEach((b) => b.classList.remove("beat-flash")); }, 260);
  };
  restoreFromHash(); syncNames(); applyWish(); updateDiscovery();
  window.WinterCard = window.WinterCard || {};
  window.WinterCard.formatCountdown = formatCountdown;
})();
