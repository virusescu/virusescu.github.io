(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const data = (window.WinterCard && window.WinterCard.MusicData) || {};
  const CHORUS = data.CHORUS || [];
  const VERSE = data.VERSE || [];
  const MERRY_CHRISTMAS = data.MERRY_CHRISTMAS || [];
  const NOTE_FREQ = data.NOTE_FREQ || {};
  const sum = (arr) => arr.reduce((a, n) => a + (n[1] || 0), 0);
  const sequences = { chorus: CHORUS, full: VERSE.concat(CHORUS), merry: MERRY_CHRISTMAS };
  let ctx = null, timer = null, nextIdx = 0, startBeat = 0, startCtxTime = 0;
  let masterGain = null, analyser = null;
  const activeSources = new Set();
  const state = { playing: false, paused: false, currentBeat: 0, pausedBeat: 0, tempo: 124, instrument: "bell", song: "chorus", totalBeats: sum(CHORUS), activeNodeCount: 0, muted: false, volume: 0.75 };
  function syncCount() { state.activeNodeCount = activeSources.size; }
  function stopAllSources() { activeSources.forEach(function (entry) { try { if (entry.src && entry.src.stop) entry.src.stop(); } catch (e) {} try { if (entry.gain && entry.gain.disconnect) entry.gain.disconnect(); } catch (e) {} try { if (entry.src && entry.src.disconnect) entry.src.disconnect(); } catch (e) {} }); activeSources.clear(); syncCount(); }
  function ensureCtx() {
    if (!ctx && window.AudioContext) {
      ctx = new window.AudioContext();
      masterGain = ctx.createGain(); masterGain.gain.value = state.muted ? 0 : state.volume;
      analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.8;
      masterGain.connect(analyser); analyser.connect(ctx.destination);
    }
    if (ctx && ctx.resume) ctx.resume();
    return ctx;
  }
  function track(src, gain) { const entry = { src: src, gain: gain }; activeSources.add(entry); syncCount(); if (src.onended !== undefined) { const prev = src.onended; src.onended = function () { if (prev) prev.call(this); activeSources.delete(entry); syncCount(); }; } }
  function playNote(note, dur, when) {
    if (!ctx) return; const freq = NOTE_FREQ[note]; if (!freq) return;
    const t = Math.max(0, when), d = Math.max(0.05, dur), out = masterGain || ctx.destination;
    function voice(type, mult, vol, dMult) {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq * mult, t);
      gain.gain.setValueAtTime(vol, t); gain.gain.exponentialRampToValueAtTime(0.001, t + d * (dMult || 1));
      osc.connect(gain); gain.connect(out); osc.start(t); osc.stop(t + d * (dMult || 1) + 0.05); track(osc, gain);
    }
    if (state.instrument === "bell") { voice("sine", 1, 0.2, 1); voice("sine", 2.756, 0.08, 0.6); voice("sine", 5.4, 0.03, 0.4); }
    else if (state.instrument === "piano") { voice("triangle", 1, 0.2, 1); voice("triangle", 2, 0.07, 0.7); }
    else if (state.instrument === "warm") { voice("sine", 1, 0.16, 1.6); voice("sine", 1.5, 0.08, 1.6); }
    else { voice("sine", 1, 0.2, 1); }
  }
  function playBell(when) {
    if (!ctx) return; const t = Math.max(0, when);
    const len = Math.floor(ctx.sampleRate * 0.15); const buf = ctx.createBuffer(1, len, ctx.sampleRate); const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 6000; bp.Q.value = 8;
    const gain = ctx.createGain(); gain.gain.setValueAtTime(0.12, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    src.connect(bp); bp.connect(gain); gain.connect(masterGain || ctx.destination); src.start(t); src.stop(t + 0.2); track(src, gain);
  }
  function scheduleUpTo(targetBeat) {
    const seq = sequences[state.song] || []; const spb = 60 / state.tempo; let beat = 0;
    const bellsEl = $("bellsChk"), lightsEl = $("lightsChk");
    for (let i = 0; i < seq.length; i++) { const noteDur = seq[i][1]; const noteBeat = beat;
      if (i >= nextIdx && beat + noteDur <= targetBeat + 1) {
        const when = Math.max(0, startCtxTime + Math.max(0, noteBeat - startBeat) * spb);
        playNote(seq[i][0], noteDur * spb, when);
        if (bellsEl && bellsEl.checked) playBell(when);
        const badge = $("noteBadge"); if (badge) badge.textContent = "♪ " + seq[i][0];
        if (typeof window.onMusicBeat === "function") window.onMusicBeat({ note: seq[i][0], beat: noteBeat, totalBeats: state.totalBeats, enabled: !!(lightsEl && lightsEl.checked) });
        nextIdx = i + 1;
      } beat += noteDur;
    }
  }
  function updateUI() {
    try {
      const lyric = state.playing && data.lyricFor ? data.lyricFor(state.song, state.currentBeat) : "";
      const el = $("lyricLine"); if (el && lyric) el.textContent = lyric;
      const pf = $("progressFill"); if (pf && state.totalBeats) pf.style.width = (state.currentBeat / state.totalBeats * 100) + "%";
      const tr = $("timeReadout"); if (tr) { const s = Math.floor(state.currentBeat * 60 / state.tempo); tr.textContent = "0:" + String(s).padStart(2, "0") + " / 0:" + String(Math.floor(state.totalBeats * 60 / state.tempo)).padStart(2, "0"); }
    } catch (e) {}
  }
  function tick() {
    if (!state.playing || !ctx) return;
    state.currentBeat = startBeat + Math.max(0, ctx.currentTime - startCtxTime) * state.tempo / 60;
    if (state.currentBeat >= state.totalBeats) {
      const loop = $("loopChk"); if (loop && loop.checked) { startBeat = 0; startCtxTime = Math.max(0, ctx.currentTime); state.currentBeat = 0; nextIdx = 0; }
      else { stop(); return; }
    }
    scheduleUpTo(state.currentBeat); updateUI();
  }
  function play() {
    if (state.playing) return; ensureCtx();
    startBeat = state.paused ? state.pausedBeat : state.currentBeat;
    if (startBeat >= state.totalBeats) { startBeat = 0; nextIdx = 0; }
    startCtxTime = ctx ? Math.max(0, ctx.currentTime) : 0;
    state.playing = true; state.paused = false;
    const pb = $("playBtn"); if (pb) pb.textContent = "❚❚ Pause";
    timer = setInterval(tick, 100); tick();
  }
  function pause() { state.playing = false; state.paused = true; state.pausedBeat = state.currentBeat; stopAllSources(); if (timer) clearInterval(timer); timer = null; try { window.onMusicBeat = null; } catch (e) {} const pb = $("playBtn"); if (pb) pb.textContent = "▶ Play"; }
  function stop() { state.playing = false; state.paused = false; state.currentBeat = 0; state.pausedBeat = 0; stopAllSources(); nextIdx = 0; if (timer) clearInterval(timer); timer = null; try { window.onMusicBeat = null; } catch (e) {} const pb = $("playBtn"); if (pb) pb.textContent = "▶ Play"; const el = $("lyricLine"); if (el) el.textContent = "Press play to hear classic holiday melodies synthesized live."; updateUI(); }
  function setTempo(t) { const was = state.playing; if (was && ctx) { startBeat = state.currentBeat; startCtxTime = Math.max(0, ctx.currentTime); } state.tempo = t; }
  function setInstrument(i) { state.instrument = i; }
  function setSong(s) { if (sequences[s]) { state.song = s; state.totalBeats = sum(sequences[s]); state.currentBeat = 0; state.pausedBeat = 0; nextIdx = 0; if (state.playing && ctx) { startBeat = 0; startCtxTime = Math.max(0, ctx.currentTime); } } }
  function getState() { return { playing: state.playing, paused: state.paused, currentBeat: state.currentBeat, activeNodeCount: state.activeNodeCount, tempo: state.tempo, instrument: state.instrument, song: state.song, totalBeats: state.totalBeats, audioContextState: ctx ? ctx.state : "uninitialized" }; }
  window.HolidayAudio = { CHORUS, VERSE, MERRY_CHRISTMAS, play, pause, stop, setTempo, setInstrument, setSong, getState };
  try {
    const pb = $("playBtn"); if (pb) pb.addEventListener("click", () => { if (state.playing) pause(); else play(); });
    const sb = $("stopBtn"); if (sb) sb.addEventListener("click", stop);
    const mb = $("muteBtn"); if (mb) mb.addEventListener("click", () => { state.muted = !state.muted; if (masterGain) masterGain.gain.value = state.muted ? 0 : state.volume; mb.textContent = state.muted ? "Unmute" : "Mute"; });
    const vs = $("volSlider"); if (vs) vs.addEventListener("input", () => { state.volume = vs.value / 100; const v = $("volVal"); if (v) v.textContent = vs.value + "%"; if (masterGain && !state.muted) masterGain.gain.value = state.volume; });
    const ts = $("tempoSlider"); if (ts) ts.addEventListener("input", () => { setTempo(Number(ts.value)); const v = $("tempoVal"); if (v) v.textContent = ts.value + " BPM"; });
    const instSeg = $("instSeg"); if (instSeg) instSeg.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { setInstrument(b.dataset.inst); instSeg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
    const songSeg = $("songSeg"); if (songSeg) songSeg.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { setSong(b.dataset.song); songSeg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
    ["bellsChk", "lightsChk"].forEach((id) => { const el = $(id); if (el) el.addEventListener("change", () => {}); });
  } catch (e) {}
  try {
    const canvas = $("visualizer");
    if (canvas) {
      const resize = () => { const dpr = window.devicePixelRatio || 1; const r = canvas.getBoundingClientRect(); canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round((r.height || 80) * dpr)); };
      if (typeof ResizeObserver === "function") new ResizeObserver(resize).observe(canvas);
      resize();
      const draw = () => {
        const c2d = canvas.getContext && canvas.getContext("2d"); if (c2d) {
          const w = canvas.width, h = canvas.height; c2d.clearRect(0, 0, w, h);
          let dataArr = null; if (analyser && analyser.getByteFrequencyData) { const buf = new Uint8Array(analyser.frequencyBinCount); analyser.getByteFrequencyData(buf); dataArr = buf; }
          const bars = 48, bw = w / bars;
          const grad = c2d.createLinearGradient(0, h, 0, 0); grad.addColorStop(0, "#10b981"); grad.addColorStop(1, "#f59e0b");
          for (let i = 0; i < bars; i++) { const v = dataArr ? dataArr[Math.floor(i * dataArr.length / bars)] / 255 : 0.05; const bh = Math.max(2, v * h); c2d.fillStyle = grad; c2d.fillRect(i * bw + 1, h - bh, Math.max(1, bw - 2), bh); }
        }
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(draw);
      };
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(draw);
    }
  } catch (e) {}
})();
