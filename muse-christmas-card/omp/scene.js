(function () {
"use strict";
const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Snow (HiDPI, two canvases) ---------- */
const MODES = {
  gentle: { count: 45, speed: 0.45, drift: 0.25, radius: [0.7, 1.6] },
  cozy: { count: 90, speed: 0.8, drift: 0.5, radius: [0.8, 2.2] },
  blizzard: { count: 190, speed: 1.5, drift: 1.1, radius: [1.0, 2.8] },
};
let mode = MODES.cozy;
const bg = { canvas: $("snowCanvas"), ctx: null, flakes: [] };
const scene = { canvas: $("sceneSnow"), ctx: null, flakes: [] };

function sizeCanvas(target, useWindow) {
  const c = target.canvas;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = useWindow ? null : c.getBoundingClientRect();
  const w = useWindow ? window.innerWidth : Math.max(1, rect.width);
  const h = useWindow ? window.innerHeight : Math.max(1, rect.height);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  target.ctx = c.getContext("2d");
  target.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  target.w = w; target.h = h;
  seedFlakes(target);
}
function makeFlake(t, initial) {
  const [min, max] = mode.radius;
  return {
    x: Math.random() * t.w, y: initial ? Math.random() * t.h : -6,
    r: min + Math.random() * (max - min),
    speed: mode.speed * (0.6 + Math.random() * 0.8),
    phase: Math.random() * Math.PI * 2, drift: mode.drift * (0.5 + Math.random()),
  };
}
function seedFlakes(t) {
  const n = mode.count;
  t.flakes = Array.from({ length: n }, () => makeFlake(t, true));
}
function drawFlakes(t) {
  const { ctx, w, h } = t;
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#ffffff";
  for (const f of t.flakes) {
    f.y += f.speed;
    f.phase += 0.015;
    f.x += Math.sin(f.phase) * f.drift * 0.12;
    if (f.y > h + 6) Object.assign(f, makeFlake(t, false));
    if (f.x < -6) f.x = w + 6; else if (f.x > w + 6) f.x = -6;
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(f.phase * 2);
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function resizeSceneSnow() { if (scene.canvas && scene.canvas.clientWidth) sizeCanvas(scene, false); }
let rafId = null;
function startSnow() {
  cancelAnimationFrame(rafId);
  if (reducedMotion.matches) { drawFlakes(bg); drawFlakes(scene); return; }
  const tick = () => { drawFlakes(bg); drawFlakes(scene); rafId = requestAnimationFrame(tick); };
  tick();
}
function applyMode() {
  mode = MODES[$("snowSelect")?.value] || MODES.cozy;
  if (bg.w) seedFlakes(bg);
  if (scene.w) seedFlakes(scene);
  if (reducedMotion.matches) { drawFlakes(bg); drawFlakes(scene); }
}
$("snowSelect")?.addEventListener("change", applyMode);
window.addEventListener("resize", () => { sizeCanvas(bg, true); resizeSceneSnow(); if (reducedMotion.matches) { drawFlakes(bg); drawFlakes(scene); } });
new ResizeObserver(() => { resizeSceneSnow(); if (reducedMotion.matches) drawFlakes(scene); }).observe($("sceneSnow"));
reducedMotion.addEventListener?.("change", startSnow);
sizeCanvas(bg, true);
resizeSceneSnow();
startSnow();

/* ---------- Countdown & date ---------- */
(function updateDateAndCountdown() {
  const now = new Date();
  $("dateLine").textContent = now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const pill = $("countdownPill");
  if (now.getMonth() === 11 && now.getDate() === 25) {
    pill.textContent = "Merry Christmas! Today is the day! 🎄";
    return;
  }
  let targetYear = now.getFullYear();
  if (now.getMonth() === 11 && now.getDate() > 25) targetYear += 1;
  const target = new Date(targetYear, 11, 25);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((target - today) / 86400000);
  pill.textContent = `${days} day${days === 1 ? "" : "s"} until Christmas • 100% offline`;
})();

/* ---------- Toast & bursts ---------- */
let toastTimer = null;
function showToast(msg) {
  const toast = $("sceneToast");
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}
const BURST_EMOJI = ["❄️", "✨", "🎄", "⭐", "💛", "🔔"];
function burstAt(el) {
  const host = el.closest(".scene-wrap") || $("holidayScene")?.closest(".scene-wrap");
  if (!host) return;
  const r = el.getBoundingClientRect(), hr = host.getBoundingClientRect();
  const cx = r.left + r.width / 2 - hr.left, cy = r.top + r.height / 2 - hr.top;
  for (let i = 0; i < 10; i++) {
    const p = document.createElement("span");
    p.className = "burst";
    p.textContent = BURST_EMOJI[i % BURST_EMOJI.length];
    p.style.left = `${cx}px`; p.style.top = `${cy}px`;
    p.style.setProperty("--dx", `${(Math.random() - 0.5) * 120}px`);
    p.style.setProperty("--dy", `${-30 - Math.random() * 60}px`);
    host.appendChild(p);
    setTimeout(() => p.remove(), 950);
  }
}

/* ---------- Envelope ---------- */
let opening = false;
function openCard() {
  if (opening) return;
  opening = true;
  const envelope = $("envelope");
  envelope.classList.add("open");
  setTimeout(() => {
    const cardView = $("cardView");
    cardView.hidden = false;
    cardView.classList.add("show");
    $("envelopeView").hidden = true;
    resizeSceneSnow();
    // Force a canvas layout update so the scene canvas paints at real size.
    if (scene.ctx) drawFlakes(scene);
    opening = false;
  }, reducedMotion.matches ? 50 : 650);
}
function activateOn(el, fn) {
  el.addEventListener("click", fn);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(e); }
  });
}
activateOn($("openSeal"), openCard);
activateOn($("envelope"), openCard);
$("resealBtn").addEventListener("click", () => {
  window.HolidayAudio?.pause?.();
  const cardView = $("cardView");
  cardView.classList.remove("show");
  cardView.hidden = true;
  $("envelope").classList.remove("open");
  $("envelopeView").hidden = false;
});

/* ---------- Discoveries ---------- */
const MESSAGES = {
  star: "⭐ The topper star is shining brightest tonight!",
  moon: "🌙 The moon is waving hello from the winter sky.",
  snowman: "⛄ Frosty says: build a snowman, not a snow problem!",
  reindeer: "🦌 Rudolph's nose is glowing — deliveries incoming!",
  fireplace: "🔥 Crackling fireplace: cocoa weather, officially.",
  "present-1": "🎁 Present 1 opened — a cuddly teddy inside!",
  "present-2": "🎁 Present 2 opened — a tune to hum all night!",
  "present-3": "🎁 Present 3 opened — a lucky star for you!",
  ornament: "🔴 A twinkling ornament — the tree looks wonderful!",
  tree: "🎄 Merry Christmas tree! Every light tells a story.",
};
const discovered = new Set();
function updateDiscovery() {
  $("discoveryCount").textContent = `${discovered.size} / 10 surprises found`;
  $("discoveryBar").style.width = `${discovered.size * 10}%`;
}
function discover(key, el) {
  if (el) burstAt(el);
  if (el?.id === "starTop") el.classList.toggle("glow");
  if (key.startsWith("present-")) el?.classList.toggle("opened");
  if (!discovered.has(key)) { discovered.add(key); updateDiscovery(); }
  showToast(MESSAGES[key] || "✨ A festive surprise!");
}
document.querySelectorAll(".clickable").forEach((el) => {
  activateOn(el, () => {
    const raw = el.dataset.surprise || "";
    const key = el.classList.contains("ornament") ? "ornament"
      : raw.startsWith("present-") ? raw : raw || el.id;
    discover(key, el);
  });
});
$("resetGiftsBtn").addEventListener("click", () => {
  document.querySelectorAll(".present").forEach((p) => p.classList.remove("opened"));
  showToast("🎁 All presents re-wrapped. Ready to open again!");
});

/* ---------- Personalization ---------- */
function syncPersonalization() {
  const to = $("toInput").value.trim() || "Someone Wonderful";
  const from = $("fromInput").value.trim() || "Winter Post";
  $("envTo").textContent = `For: ${to}`;
  $("envFrom").textContent = `From: ${from}`;
  $("greetingTitle").textContent = `Merry Christmas, ${to}!`;
  $("signatureLine").textContent = `From: ${from}`;
}
$("toInput").addEventListener("input", syncPersonalization);
$("fromInput").addEventListener("input", syncPersonalization);
$("wishSelect").addEventListener("change", (e) => { $("greetingMsg").textContent = e.target.value; });
syncPersonalization();

const SURPRISES = [
  "🎅 Santa left an extra scoop of kindness for you!",
  "☃️ A snow angel spotted you — winter approves!",
  "🍪 Leave extra cookies: this reindeer is hungry!",
  "✨ Make a wish on the next falling snowflake!",
  "🎄 Your name is now on the North Pole's nicest list!",
  "🔔 Hear that jingle? It's happiness on its way!",
];
$("surpriseBtn").addEventListener("click", () => {
  const msg = SURPRISES[Math.floor(Math.random() * SURPRISES.length)];
  const targets = [...document.querySelectorAll(".clickable")];
  const el = targets[Math.floor(Math.random() * targets.length)];
  if (el) {
    const raw = el.dataset.surprise || "";
    const key = el.classList.contains("ornament") ? "ornament"
      : raw.startsWith("present-") ? raw : raw || el.id;
    if (el.id === "starTop") el.classList.toggle("glow");
    if (key.startsWith("present-")) el.classList.toggle("opened");
    if (!discovered.has(key)) { discovered.add(key); updateDiscovery(); }
    burstAt(el);
  }
  showToast(msg);
});

/* ---------- Music light-show ---------- */
const bulbs = () => [...document.querySelectorAll(".bulb")];
let beatTimer = null;
window.onMusicBeat = (info) => {
  const all = bulbs();
  if (!info || !info.enabled) { all.forEach((b) => b.classList.remove("beat-flash")); return; }
  all.forEach((b) => b.classList.remove("beat-flash"));
  const step = info.step ?? info.beat ?? 0;
  const pattern = [0, 2, 4, 6, 8, 10, 1, 3, 5, 7, 9, 11];
  const idx = pattern[Math.abs(step) % pattern.length];
  all.forEach((b, i) => { if (i % 2 === (idx % 2)) b.classList.add("beat-flash"); });
  clearTimeout(beatTimer);
  beatTimer = setTimeout(() => all.forEach((b) => b.classList.remove("beat-flash")), 160);
};
})();
