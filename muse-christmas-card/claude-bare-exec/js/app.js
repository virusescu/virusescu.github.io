(function () {
  "use strict";
  const byId = (id) => document.getElementById(id);
  function formatCountdown(now) {
    const d = now || new Date();
    if (d.getMonth() === 11 && d.getDate() === 25) return "Merry Christmas! Today is the day!";
    let year = d.getFullYear();
    if (d.getMonth() === 11 && d.getDate() > 25) year += 1;
    const target = new Date(year, 11, 25);
    const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const days = Math.round((target - today) / 86400000);
    return days + " day" + (days === 1 ? "" : "s") + " until Christmas • 100% offline";
  }
  function setText(id, txt) { const el = byId(id); if (el) el.textContent = txt; }
  const cp = byId("countdownPill"); if (cp) cp.textContent = formatCountdown(new Date());
  const dl = byId("dateLine"); if (dl) { try { dl.textContent = new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" }); } catch (e) { dl.textContent = new Date().toDateString(); } }
  function applyTheme(t) {
    if (!["midnight", "alpine", "fireside"].includes(t)) return;
    document.documentElement.setAttribute("data-theme", t);
    document.querySelectorAll("#themeSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.theme === t)));
  }
  document.querySelectorAll("#themeSeg button[data-theme]").forEach((b) => { if (!b._themeBound) { b._themeBound = true; b.addEventListener("click", () => applyTheme(b.dataset.theme)); } });
  const WISHES = {
    glow: "May your holidays glow with warm laughter, peaceful snow, and music that lingers long after the season fades.",
    joy: "Wishing you joy, peace, and good cheer in the coming year.",
    warmth: "Warmest wishes for cozy moments and cherished memories.",
    magic: "May the magic of the season fill your heart with wonder."
  };
  function syncWish() {
    const sel = byId("wishSelect"); if (!sel) return;
    let txt = WISHES[sel.value];
    if (!txt) { try { const opt = sel.options && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null; if (opt) txt = opt.textContent; } catch (e) {} }
    if (txt) setText("greetingMsg", txt);
  }
  function syncNames() {
    const to = ((byId("toInput") && byId("toInput").value) || "").trim() || "Someone Wonderful";
    const from = ((byId("fromInput") && byId("fromInput").value) || "").trim() || "Winter Post";
    setText("envTo", "For: " + to); setText("envFrom", "From: " + from);
    setText("greetingTitle", "Merry Christmas, " + to + "!"); setText("signatureLine", "From: " + from);
  }
  const ti = byId("toInput"); if (ti) ti.addEventListener("input", syncNames);
  const fi = byId("fromInput"); if (fi) fi.addEventListener("input", syncNames);
  const ws = byId("wishSelect"); if (ws) ws.addEventListener("change", syncWish);
  const ss = byId("snowSelect"); if (ss) ss.addEventListener("change", (e) => { window.WinterCard && window.WinterCard.SnowFX && window.WinterCard.SnowFX.setMode && window.WinterCard.SnowFX.setMode(e.target.value); });
  syncNames(); syncWish();
  function restoreFromHash() {
    if (!window.location.hash || window.location.hash.length <= 1) return;
    try {
      const p = new URLSearchParams(window.location.hash.slice(1));
      if (p.get("to")) { const el = byId("toInput"); if (el) el.value = p.get("to"); }
      if (p.get("from")) { const el = byId("fromInput"); if (el) el.value = p.get("from"); }
      if (p.get("wish")) { const el = byId("wishSelect"); if (el) el.value = p.get("wish"); }
      if (p.get("theme")) applyTheme(p.get("theme"));
      if (p.get("snow")) { const el = byId("snowSelect"); if (el) el.value = p.get("snow"); window.WinterCard && window.WinterCard.SnowFX && window.WinterCard.SnowFX.setMode && window.WinterCard.SnowFX.setMode(p.get("snow")); }
      syncNames(); syncWish();
    } catch (e) {}
  }
  restoreFromHash();
  const shareBtn = byId("shareBtn");
  if (shareBtn) shareBtn.addEventListener("click", () => {
    const params = new URLSearchParams();
    const to = ((byId("toInput") && byId("toInput").value) || "").trim(); if (to) params.set("to", to);
    const from = ((byId("fromInput") && byId("fromInput").value) || "").trim(); if (from) params.set("from", from);
    const theme = document.documentElement.getAttribute && document.documentElement.getAttribute("data-theme"); if (theme) params.set("theme", theme);
    const snow = byId("snowSelect") && byId("snowSelect").value; if (snow) params.set("snow", snow);
    try { history.replaceState(null, "", "#" + params.toString()); } catch (e) {}
    let msg = "Link updated in address bar!";
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(window.location.href); msg = "Share link copied!"; } } catch (e) {}
    showToast(msg);
  });
  let opening = false;
  function reducedMotion() { try { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }
  function openCard() {
    if (opening) return; opening = true;
    const env = byId("envelope"); if (env) env.classList.add("open");
    setTimeout(() => {
      const ev = byId("envelopeView"), cv = byId("cardView");
      if (ev) ev.hidden = true;
      if (cv) { cv.hidden = false; cv.classList.add("show"); }
      if (window.WinterCard && window.WinterCard.SnowFX && window.WinterCard.SnowFX.resizeScene) window.WinterCard.SnowFX.resizeScene();
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => { if (window.WinterCard && window.WinterCard.SnowFX && window.WinterCard.SnowFX.resizeScene) window.WinterCard.SnowFX.resizeScene(); });
    }, reducedMotion() ? 0 : 560);
  }
  function resealCard() {
    if (window.HolidayAudio && window.HolidayAudio.pause) window.HolidayAudio.pause();
    const cv = byId("cardView"); if (cv) { cv.classList.remove("show"); cv.hidden = true; }
    const env = byId("envelope"); if (env) env.classList.remove("open");
    const ev = byId("envelopeView"); if (ev) ev.hidden = false;
    opening = false;
  }
  function bindActivate(el, fn) {
    if (!el) return;
    el.addEventListener("click", fn);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { if (e.preventDefault) e.preventDefault(); fn(); } });
  }
  bindActivate(byId("openSeal"), openCard);
  bindActivate(byId("envelope"), openCard);
  const rb = byId("resealBtn"); if (rb) rb.addEventListener("click", resealCard);
  let toastTimer = 0;
  function showToast(msg) {
    setText("sceneToast", msg);
    const t = byId("sceneToast"); if (t) t.classList.add("show");
    setText("sceneSoundPill", msg);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { const el = byId("sceneToast"); if (el) el.classList.remove("show"); }, 2600);
  }
  const GLYPHS = ["❄", "✨", "🎄", "⭐", "🎁", "❤️", "🔔"];
  function burstAt(target) {
    if (!target || !target.getBoundingClientRect) return;
    const stage = document.querySelector(".scene-stage");
    if (!stage || !stage.getBoundingClientRect) return;
    const r = target.getBoundingClientRect(), s = stage.getBoundingClientRect();
    const cx = r.left - s.left + r.width / 2, cy = r.top - s.top + r.height / 2;
    for (let i = 0; i < 7; i++) {
      const span = document.createElement("span");
      span.className = "burst"; span.textContent = GLYPHS[i % GLYPHS.length];
      span.style.left = cx + "px"; span.style.top = cy + "px";
      span.style.setProperty("--dx", ((Math.random() * 120) - 60) + "px");
      span.style.setProperty("--dy", (-(40 + Math.random() * 60)) + "px");
      stage.appendChild(span);
      setTimeout(() => span.remove(), 980);
    }
  }
  const MESSAGES = {
    moon: "The moon is shining bright over the village tonight!",
    star: "The tree-top star sparkles with holiday magic!",
    tree: "A beautifully decorated spruce tree!",
    ornament: "A shiny bauble catching the light!",
    snowman: "Frosty the snowman is feeling cheerful!",
    reindeer: "Dasher is ready for Christmas Eve!",
    fireplace: "The cottage fire crackles warmly.",
    "present-1": "You opened the red gift!",
    "present-2": "You opened the blue gift!",
    "present-3": "You opened the green gift!"
  };
  const discovered = new Set();
  function updateDiscovery() {
    setText("discoveryCount", discovered.size + " / 10 surprises found");
    const bar = byId("discoveryBar"); if (bar) bar.style.width = (discovered.size * 10) + "%";
    document.querySelectorAll(".disc-badge[data-key]").forEach((b) => {
      if (discovered.has(b.dataset.key)) b.classList.add("found"); else b.classList.remove("found");
    });
  }
  function normalizeKey(raw) {
    if (!raw) return null;
    if (raw.indexOf("ornament") === 0) return "ornament";
    if (raw === "starTop" || raw === "star") return "star";
    if (raw === "present1") return "present-1";
    if (raw === "present2") return "present-2";
    if (raw === "present3") return "present-3";
    return raw;
  }
  function discover(rawKey, target) {
    if (!target) return;
    let key = normalizeKey(rawKey);
    if (!key && target.id === "starTop") key = "star";
    if (!key && target.classList && target.classList.contains("ornament")) key = "ornament";
    if (!key && target.classList && target.classList.contains("present")) key = normalizeKey(target.id);
    if (!key || !MESSAGES[key]) return;
    if (target.id === "starTop") target.classList.toggle("glow");
    if (target.classList && target.classList.contains("present")) target.classList.toggle("opened");
    discovered.add(key); updateDiscovery(); burstAt(target); showToast(MESSAGES[key]);
  }
  function handleClickable(el) {
    if (!el) return;
    if (el.id === "starTop") { discover("star", el); return; }
    if (el.classList && el.classList.contains("ornament")) { discover("ornament", el); return; }
    discover(el.id || (el.dataset && el.dataset.key), el);
  }
  const mount = byId("svgMount");
  if (mount && mount.addEventListener) {
    mount.addEventListener("click", (e) => {
      const t = e.target;
      if (t && typeof t.closest === "function") {
        const orn = t.closest(".ornament"); if (orn) { discover("ornament", orn); return; }
        const star = t.closest("#starTop"); if (star) { discover("star", star); return; }
        const c = t.closest(".clickable"); if (c) handleClickable(c);
      }
    });
    mount.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (e.target && e.target.classList && e.target.classList.contains("clickable")) { if (e.preventDefault) e.preventDefault(); handleClickable(e.target); }
    });
  }
  const resetBtn = byId("resetGiftsBtn");
  if (resetBtn) resetBtn.addEventListener("click", () => {
    document.querySelectorAll(".present").forEach((p) => p.classList.remove("opened"));
    showToast("Gifts reset - ready to unwrap again!");
  });
  const surpriseBtn = byId("surpriseBtn");
  if (surpriseBtn) surpriseBtn.addEventListener("click", () => {
    const items = Array.from(document.querySelectorAll("#svgMount .clickable"));
    if (!items.length) { showToast("Open the card to find a surprise!"); return; }
    const pick = items[Math.floor(Math.random() * items.length)];
    discover(pick.id || (pick.dataset && pick.dataset.key), pick);
  });
  updateDiscovery();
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
  window.WinterCard = window.WinterCard || {};
  window.WinterCard.formatCountdown = formatCountdown;
})();
