(function () {
"use strict";
/* Winter Post scene: HiDPI snow, countdown, envelope, surprises, music lights. */
const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const DPR = () => Math.min(window.devicePixelRatio || 1, 2);
const el = {
  snowCanvas: $("snowCanvas"), sceneSnow: $("sceneSnow"), snowSelect: $("snowSelect"),
  countdownPill: $("countdownPill"), dateLine: $("dateLine"),
  envelope: $("envelope"), openSeal: $("openSeal"), envelopeView: $("envelopeView"),
  cardView: $("cardView"), resealBtn: $("resealBtn"),
  envTo: $("envTo"), envFrom: $("envFrom"), greetingTitle: $("greetingTitle"),
  greetingMsg: $("greetingMsg"), signatureLine: $("signatureLine"),
  toInput: $("toInput"), fromInput: $("fromInput"), wishSelect: $("wishSelect"),
  surpriseBtn: $("surpriseBtn"), resetGiftsBtn: $("resetGiftsBtn"),
  sceneToast: $("sceneToast"), discoveryCount: $("discoveryCount"),
  discoveryBar: $("discoveryBar"), tree: $("tree"),
};
const MODES = {
  gentle: { count: 45, speed: 0.45, drift: 0.35, size: [1, 2.4] },
  cozy:   { count: 110, speed: 0.85, drift: 0.6, size: [1.2, 3.2] },
  blizzard:{ count: 240, speed: 1.6, drift: 1.4, size: [1.4, 4] },
};
let snowMode = "cozy";
const flakes = { background: [], scene: [] };
function sizeCanvas(canvas, w, h) {
  const d = DPR(); canvas.width = Math.max(1, Math.round(w * d));
  canvas.height = Math.max(1, Math.round(h * d));
  const ctx = canvas.getContext("2d"); ctx.setTransform(d, 0, 0, d, 0, 0); return ctx;
}
function makeFlakes(n, w, h, mode) {
  const m = MODES[mode];
  return Array.from({ length: n }, () => ({
    x: Math.random() * w, y: Math.random() * h,
    r: m.size[0] + Math.random() * (m.size[1] - m.size[0]),
    s: m.speed * (0.6 + Math.random() * 0.8),
    drift: m.drift * (Math.random() * 2 - 1), phase: Math.random() * Math.PI * 2,
  }));
}
function resizeSnowCanvas() {
  if (!el.snowCanvas) return;
  sizeCanvas(el.snowCanvas, window.innerWidth, window.innerHeight);
  flakes.background = makeFlakes(MODES[snowMode].count, window.innerWidth, window.innerHeight, snowMode);
  drawFlakes(el.snowCanvas, flakes.background, window.innerWidth, window.innerHeight);
}
function resizeSceneSnow() {
  if (!el.sceneSnow) return;
  const r = el.sceneSnow.getBoundingClientRect();
  if (r.width < 10 || r.height < 10) return; // hidden: retry after .show via ResizeObserver
  sizeCanvas(el.sceneSnow, r.width, r.height);
  flakes.scene = makeFlakes(Math.round(MODES[snowMode].count * 0.6), r.width, r.height, snowMode);
  drawFlakes(el.sceneSnow, flakes.scene, r.width, r.height);
}
function drawFlakes(canvas, list, w, h) {
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = "#ffffff";
  for (const f of list) { ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function stepFlakes(canvas, list, w, h, t) {
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = "#ffffff";
  for (const f of list) {
    f.y += f.s; f.x += f.drift + Math.sin(t / 900 + f.phase) * 0.3;
    if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
    if (f.x > w + 6) f.x = -6; else if (f.x < -6) f.x = w + 6;
    ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
let rafId = 0;
function startSnow() {
  cancelAnimationFrame(rafId);
  if (reducedMotion.matches) { resizeSnowCanvas(); resizeSceneSnow(); return; } // one static frame
  const loop = (t) => {
    stepFlakes(el.snowCanvas, flakes.background, window.innerWidth, window.innerHeight, t);
    const r = el.sceneSnow.getBoundingClientRect();
    if (r.width >= 10 && flakes.scene.length) stepFlakes(el.sceneSnow, flakes.scene, r.width, r.height, t);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);
}
function updateCountdown() {
  const now = new Date();
  el.dateLine.textContent = now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  if (now.getMonth() === 11 && now.getDate() === 25) {
    el.countdownPill.textContent = "Merry Christmas! Today is the day!"; return;
  }
  const target = new Date(now.getFullYear(), 11, 25);
  if (now.getTime() > new Date(now.getFullYear(), 11, 25, 23, 59, 59).getTime()) target.setFullYear(now.getFullYear() + 1);
  const days = Math.ceil((new Date(target.getFullYear(), 11, 25) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  el.countdownPill.textContent = `${days} day${days === 1 ? "" : "s"} until Christmas • 100% offline`;
}
let toastTimer = 0;
function showToast(msg) {
  el.sceneToast.textContent = msg; el.sceneToast.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.sceneToast.classList.remove("show"), 2600);
}
let opening = false;
function openCard() {
  if (opening || el.cardView.classList.contains("show")) return;
  opening = true;
  el.envelope.classList.add("open");
  setTimeout(() => {
    el.envelopeView.hidden = true; el.cardView.hidden = false; el.cardView.classList.add("show");
    requestAnimationFrame(() => { resizeSceneSnow(); startSnow(); });
  }, reducedMotion.matches ? 0 : 520);
  // opening stays true until resealCard() resets it below
}
function resealCard() {
  window.HolidayAudio?.pause?.();
  el.cardView.classList.remove("show"); el.cardView.hidden = true;
  el.envelopeView.hidden = false; el.envelope.classList.remove("open"); opening = false;
  resizeSnowCanvas();
}
function activateOn(elTarget, fn) {
  elTarget.addEventListener("click", fn);
  elTarget.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(e); }
  });
}
const MESSAGES = {
  star: "⭐ The star shines brightest for you!", moon: "🌙 A wish upon the moon, just for you.",
  snowman: "⛄ Frosty says hello and built you a snow fort!", reindeer: "🦌 Rudolph is checking his list… twice!",
  fireplace: "🔥 Warm cocoa by the fire — cozy mode on!", ornament: "🔮 A bauble of pure holiday magic!",
  "present-1": "🎁 Surprise! A warm hug, wrapped in red!", "present-2": "🎵 A melody that plays only for you!",
  "present-3": "⭐ A starlit wish sealed inside this gift!", tree: "🎄 The tree is lit — every light says Merry Christmas!",
};
const discovered = new Set();
function updateTracker() {
  el.discoveryCount.textContent = `${discovered.size} / 10 surprises found`;
  el.discoveryBar.style.width = `${discovered.size * 10}%`;
}
function burstAt(target) {
  const scene = target.closest(".scene"); if (!scene) return;
  const sr = scene.getBoundingClientRect(), tr = target.getBoundingClientRect();
  const cx = tr.left - sr.left + tr.width / 2, cy = tr.top - sr.top + tr.height / 2;
  ["✨", "❄️", "🎄", "⭐", "💖"].forEach((glyph, i) => {
    const s = document.createElement("span"); s.className = "burst"; s.textContent = glyph;
    s.style.left = `${cx}px`; s.style.top = `${cy}px`;
    s.style.setProperty("--dx", `${(i - 2) * 34}px`); s.style.setProperty("--dy", `${-30 - (i % 3) * 22}px`);
    scene.appendChild(s); setTimeout(() => s.remove(), 950);
  });
}
function discover(key, target) {
  if (!discovered.has(key)) discovered.add(key);
  updateTracker(); burstAt(target); showToast(MESSAGES[key] || "✨ A festive surprise!");
}
function wireClickables() {
  document.querySelectorAll(".clickable").forEach((node) => {
    activateOn(node, () => {
      const raw = node.dataset.surprise || "";
      const key = raw.startsWith("ornament") ? "ornament" : raw;
      if (node.id === "starTop") node.classList.toggle("glow");
      if (node.classList.contains("present")) node.classList.toggle("opened");
      if (key) discover(key, node);
    });
  });
  // #tree is not .clickable in markup; make it discoverable directly.
  if (el.tree && !el.tree.dataset.sceneWired) {
    el.tree.dataset.sceneWired = "1"; el.tree.setAttribute("tabindex", "0");
    activateOn(el.tree, () => discover("tree", el.tree));
  }
}
const WISHES = {
  sparkle: "May your holidays sparkle with warmth, laughter, and quiet moments under twinkling lights.",
  calm: "May peace wrap you softly like fresh fallen snow.",
  together: "May you feel loved, wherever the season finds you.",
  adventure: "May the new year bring brave adventures and bright mornings.",
};
const SURPRISES = [
  "🎅 Santa left an extra cookie just for you!", "☃️ A snowflake landed perfectly on your nose — lucky!",
  "🎁 Your name was picked for a second gift!", "🌟 You caught a falling star — it wishes you well!",
  "🔔 Those bells? They rang your name!", "🍫 Hot cocoa, extra marshmallows, on the house!",
];
function syncNames() {
  const to = el.toInput.value.trim() || "Someone Wonderful";
  const from = el.fromInput.value.trim() || "Winter Post";
  el.envTo.textContent = `For: ${to}`; el.envFrom.textContent = `From: ${from}`;
  el.greetingTitle.textContent = `Merry Christmas, ${to}!`;
  el.signatureLine.textContent = `From: ${from}`;
}
function wirePersonalization() {
  el.toInput.addEventListener("input", syncNames);
  el.fromInput.addEventListener("input", syncNames);
  el.wishSelect.addEventListener("change", () => { el.greetingMsg.textContent = WISHES[el.wishSelect.value] || ""; });
  el.snowSelect.addEventListener("change", () => { snowMode = el.snowSelect.value; resizeSnowCanvas(); resizeSceneSnow(); startSnow(); });
  el.resetGiftsBtn.addEventListener("click", () => {
    document.querySelectorAll(".present").forEach((p) => p.classList.remove("opened"));
    showToast("🎁 Gifts reset — ready to unwrap again!");
  });
  el.surpriseBtn.addEventListener("click", () => {
    const picks = [...document.querySelectorAll(".clickable")];
    const target = picks[Math.floor(Math.random() * picks.length)];
    const raw = target.dataset.surprise || "";
    const key = raw.startsWith("ornament") ? "ornament" : raw;
    burstAt(target); if (key) discover(key, target);
    showToast(SURPRISES[Math.floor(Math.random() * SURPRISES.length)]);
  });
}
let beatTimer = 0;
window.onMusicBeat = (info) => {
  const bulbs = [...document.querySelectorAll(".bulb")];
  if (!bulbs.length) return;
  if (info === null || !info.enabled) { bulbs.forEach((b) => b.classList.remove("beat-flash")); return; }
  const n = bulbs.length, idx = Math.max(0, Number.isFinite(info.beat) ? info.beat : 0);
  const pattern = [idx % n, (idx * 3 + 1) % n, (idx * 5 + 2) % n, (idx + n - 1) % n];
  bulbs.forEach((b) => b.classList.remove("beat-flash")); // class only — never inline opacity
  [...new Set(pattern)].forEach((i) => bulbs[i]?.classList.add("beat-flash"));
  clearTimeout(beatTimer); beatTimer = setTimeout(() => bulbs.forEach((b) => b.classList.remove("beat-flash")), 420);
};
function init() {
  updateCountdown(); syncNames(); updateTracker(); wireClickables(); wirePersonalization();
  activateOn(el.openSeal, openCard); activateOn(el.envelope, openCard);
  el.resealBtn.addEventListener("click", resealCard);
  if (window.ResizeObserver) new ResizeObserver(() => resizeSceneSnow()).observe(el.sceneSnow);
  window.addEventListener("resize", resizeSnowCanvas);
  reducedMotion.addEventListener?.("change", startSnow);
  resizeSnowCanvas(); resizeSceneSnow(); startSnow();
}
init();
})();
