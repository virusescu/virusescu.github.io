(function () {
  "use strict";

  const bgCanvas = document.getElementById("snowCanvas");
  const scCanvas = document.getElementById("sceneSnow");

  const reduceMQ = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  const MODES = {
    gentle: { bg: 42, sc: 26, speed: 0.45, drift: 0.30, maxR: 2.3 },
    cozy: { bg: 95, sc: 58, speed: 0.85, drift: 0.55, maxR: 3.1 },
    blizzard: { bg: 185, sc: 115, speed: 1.75, drift: 1.35, maxR: 3.9 }
  };

  let modeName = "cozy", rafId = 0;
  const bg = { canvas: bgCanvas, ctx: null, w: 0, h: 0, flakes: [] };
  const sc = { canvas: scCanvas, ctx: null, w: 0, h: 0, flakes: [] };

  function dpr() {
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  function seed(target, count) {
    const m = MODES[modeName];
    target.flakes = [];
    for (let i = 0; i < count; i++) {
      target.flakes.push({
        x: Math.random() * target.w,
        y: Math.random() * target.h,
        r: 0.9 + Math.random() * (m.maxR - 0.9),
        vy: m.speed * (0.55 + Math.random() * 0.9),
        vx: (Math.random() * 2 - 1) * m.drift,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.4 + Math.random() * 0.55
      });
    }
  }

  function sizeTarget(target, w, h, count) {
    if (!target.canvas || w < 1 || h < 1) return;
    const d = dpr();
    target.w = w;
    target.h = h;
    target.canvas.width = Math.round(w * d);
    target.canvas.height = Math.round(h * d);
    target.ctx = target.canvas.getContext("2d");
    target.ctx.setTransform(d, 0, 0, d, 0, 0);
    seed(target, count);
  }

  function resizeBg() {
    sizeTarget(bg, window.innerWidth || 1280, window.innerHeight || 720, MODES[modeName].bg);
  }

  function drawTarget(target, t, advance) {
    if (!target.ctx || target.w < 1) return;
    const ctx = target.ctx;
    ctx.clearRect(0, 0, target.w, target.h);
    ctx.fillStyle = "#ffffff";
    for (const f of target.flakes) {
      if (advance) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(t / 1000 + f.phase) * 0.25;
        if (f.y > target.h + f.r) { f.y = -f.r; f.x = Math.random() * target.w; }
        if (f.x > target.w + f.r) f.x = -f.r;
        else if (f.x < -f.r) f.x = target.w + f.r;
      }
      ctx.globalAlpha = f.alpha;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function resizeScene() {
    if (!sc.canvas) return;
    const r = sc.canvas.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    sizeTarget(sc, r.width, r.height, MODES[modeName].sc);
    drawTarget(sc, 0, false);
  }

  function stop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function start() {
    stop();
    if (reduceMQ.matches) {
      drawTarget(bg, 0, false);
      drawTarget(sc, 0, false);
      return;
    }
    const loop = (t) => {
      drawTarget(bg, t, true);
      drawTarget(sc, t, true);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
  }

  function setMode(name) {
    if (!MODES[name]) return;
    modeName = name;
    resizeBg();
    resizeScene();
    start();
  }

  window.addEventListener("resize", () => { resizeBg(); resizeScene(); });
  if (typeof ResizeObserver !== "undefined" && scCanvas) {
    new ResizeObserver(() => { resizeScene(); }).observe(scCanvas);
  }
  if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", start);

  resizeBg();
  resizeScene();
  start();

  window.WinterCard = window.WinterCard || {};
  window.WinterCard.SnowFX = { resizeScene, setMode, start, stop };
})();
