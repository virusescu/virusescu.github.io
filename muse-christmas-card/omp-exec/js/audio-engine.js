(function () {
  "use strict";
  const MD = window.WinterCard.MusicData;
  const byId = (id) => document.getElementById(id);
  let ctx = null, masterGain = null, analyser = null, noiseBuffer = null;
  let playing = false, paused = false, muted = false;
  let tempo = 124, instrument = "bell", song = "chorus", volume = 0.75;
  let loop = true, bellsEnabled = true, lightsEnabled = true;
  let currentBeat = 0, totalBeats = 64, anchorBeat = 0, anchorTime = 0;
  let nextNoteIdx = 0, nextBarIdx = 0, nextBellBeat = 0, timer = null, timeline = [], chords = [];
  const activeSources = new Set();
  const SCHEDULE_AHEAD = 0.14;
  const secPerBeat = () => 60 / tempo;
  const beatAt = (t) => Math.max(0, anchorBeat + (t - anchorTime) / secPerBeat());
  const timeForBeat = (b) => Math.max(ctx.currentTime + 0.005, anchorTime + (b - anchorBeat) * secPerBeat());
  const fmtTime = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  function buildSong() {
    let seq, barLen = 4;
    if (song === "full") { seq = MD.VERSE.concat(MD.CHORUS); chords = MD.VERSE_CHORDS.concat(MD.CHORUS_CHORDS); }
    else if (song === "merry") { seq = MD.MERRY_CHRISTMAS; chords = MD.MERRY_CHORDS; barLen = 3; }
    else { seq = MD.CHORUS; chords = MD.CHORUS_CHORDS; }
    timeline = []; let b = 0;
    for (const [note, dur] of seq) { timeline.push({ note, dur, start: b }); b += dur; }
    totalBeats = b;
  }
  function ensureCtx() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    masterGain = ctx.createGain(); masterGain.gain.value = muted ? 0 : volume;
    analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.82;
    masterGain.connect(analyser); analyser.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    if (ctx.state === "suspended") ctx.resume();
  }
  function track(src, gain) {
    const entry = { src, gain };
    activeSources.add(entry);
    src.onended = () => {
      activeSources.delete(entry);
      try { src.disconnect(); } catch (_) {}
      try { gain && gain.disconnect(); } catch (_) {}
    };
    return entry;
  }
  function cancelActive() {
    const now = ctx ? ctx.currentTime : 0;
    for (const e of [...activeSources]) {
      try { if (e.gain) { e.gain.gain.cancelScheduledValues(now); e.gain.gain.setValueAtTime(Math.max(0.0001, e.gain.gain.value), now); e.gain.gain.linearRampToValueAtTime(0.0001, now + 0.015); } } catch (_) {}
      try { e.src.stop(now + 0.02); } catch (_) {}
      try { e.src.disconnect(); } catch (_) {}
      activeSources.delete(e);
    }
  }
  function env(t, dur, peak) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, dur));
    g.connect(masterGain);
    return g;
  }
  function tone(type, f, t, dur, peak) {
    t = Math.max(ctx.currentTime + 0.005, t);
    const osc = ctx.createOscillator(); osc.type = type; osc.frequency.value = f;
    const g = env(t, dur, peak);
    osc.connect(g); track(osc, g); osc.start(t); osc.stop(t + Math.max(0.06, dur) + 0.02);
  }
  function playNote(note, when, durBeats, vel = 0.28) {
    const f = MD.NOTE_FREQ[note]; if (!f) return;
    const dur = durBeats * secPerBeat();
    const t = Math.max(ctx.currentTime + 0.005, when);
    if (instrument === "bell") {
      tone("sine", f, t, dur * 1.15, vel); tone("sine", f * 2.756, t, dur * 0.55, vel * 0.35);
    } else if (instrument === "piano") {
      const osc = ctx.createOscillator(); osc.type = "triangle"; osc.frequency.value = f;
      const filt = ctx.createBiquadFilter(); filt.type = "lowpass"; filt.Q.value = 0.7;
      filt.frequency.setValueAtTime(3200, t); filt.frequency.exponentialRampToValueAtTime(600, t + Math.max(0.05, dur));
      const g = env(t, dur, vel); osc.connect(filt); filt.connect(g);
      track(osc, g); osc.start(t); osc.stop(t + Math.max(0.06, dur) + 0.02);
      tone("sine", f * 2, t, dur * 0.7, vel * 0.28);
    } else {
      tone("sine", f, t, dur * 1.1, vel); tone("sine", f * 1.5, t, dur * 0.6, vel * 0.22); tone("triangle", f * 2, t, dur * 0.5, vel * 0.14);
    }
  }
  function playSleighBell(when) {
    if (!bellsEnabled) return;
    const t = Math.max(ctx.currentTime + 0.005, when);
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 6500; bp.Q.value = 2.2;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 4500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(masterGain);
    track(src, g); src.start(t); src.stop(t + 0.2);
  }
  function playChord(idx, when) {
    if (!chords.length) return;
    const notes = MD.CHORDS[chords[idx % chords.length]]; if (!notes) return;
    const dur = (song === "merry" ? 3 : 4) * secPerBeat();
    notes.forEach((n) => { const f = MD.NOTE_FREQ[n]; if (f) tone("triangle", f, when, dur, 0.07); });
    const root = MD.NOTE_FREQ[notes[0]]; if (root) tone("triangle", root / 2, when, dur, 0.11);
  }
  function resetPointers(fromBeat) {
    nextNoteIdx = timeline.findIndex((n) => n.start >= fromBeat - 1e-6);
    if (nextNoteIdx < 0) nextNoteIdx = timeline.length;
    const bl = song === "merry" ? 3 : 4;
    nextBarIdx = Math.floor(fromBeat / bl);
    nextBellBeat = Math.ceil(fromBeat - 1e-6);
  }
  function scheduler() {
    if (!playing || !ctx) return;
    currentBeat = Math.min(totalBeats, beatAt(ctx.currentTime));
    if (currentBeat >= totalBeats) {
      if (loop) { currentBeat = 0; anchorBeat = 0; anchorTime = ctx.currentTime + 0.04; resetPointers(0); }
      else { stop(); return; }
    }
    const horizon = beatAt(ctx.currentTime + SCHEDULE_AHEAD);
    const bl = song === "merry" ? 3 : 4;
    while (nextBarIdx < chords.length && nextBarIdx * bl < horizon) { playChord(nextBarIdx, timeForBeat(nextBarIdx * bl)); nextBarIdx++; }
    while (nextNoteIdx < timeline.length && timeline[nextNoteIdx].start < horizon) {
      const n = timeline[nextNoteIdx];
      playNote(n.note, timeForBeat(n.start), n.dur);
      if (byId("noteBadge")) byId("noteBadge").textContent = "♪ " + n.note;
      if (byId("lyricLine")) byId("lyricLine").textContent = MD.lyricFor(song, n.start);
      if (typeof window.onMusicBeat === "function") window.onMusicBeat({ note: n.note, beat: n.start, totalBeats, enabled: lightsEnabled });
      nextNoteIdx++;
    }
    while (nextBellBeat < horizon && nextBellBeat < totalBeats) { playSleighBell(timeForBeat(nextBellBeat)); nextBellBeat++; }
    updateUI();
  }
  function play() {
    ensureCtx(); if (playing) return;
    buildSong();
    if (!paused && currentBeat >= totalBeats) currentBeat = 0;
    if (currentBeat < 0) currentBeat = 0;
    anchorBeat = currentBeat; anchorTime = ctx.currentTime + 0.05;
    resetPointers(currentBeat); playing = true; paused = false;
    clearInterval(timer); timer = setInterval(scheduler, 25); scheduler(); updateUI();
  }
  function pause() {
    if (!playing) return;
    currentBeat = ctx ? Math.min(totalBeats, beatAt(ctx.currentTime)) : currentBeat;
    anchorBeat = currentBeat; clearInterval(timer); timer = null; cancelActive();
    playing = false; paused = true;
    if (typeof window.onMusicBeat === "function") window.onMusicBeat(null);
    updateUI();
  }
  function stop() {
    clearInterval(timer); timer = null; cancelActive();
    playing = false; paused = false; currentBeat = 0; anchorBeat = 0; resetPointers(0);
    if (typeof window.onMusicBeat === "function") window.onMusicBeat(null);
    if (byId("noteBadge")) byId("noteBadge").textContent = "♪ Ready";
    if (byId("lyricLine")) byId("lyricLine").textContent = "Press play to hear classic holiday melodies synthesized live.";
    updateUI();
  }
  function setTempo(v) {
    v = Math.max(72, Math.min(180, v));
    if (playing && ctx) {
      const b = Math.min(totalBeats, beatAt(ctx.currentTime));
      tempo = v; currentBeat = b; anchorBeat = b; anchorTime = ctx.currentTime + 0.02; cancelActive(); resetPointers(b);
    } else tempo = v;
    updateUI();
  }
  function setInstrument(v) {
    if (!["bell", "piano", "warm"].includes(v)) return;
    instrument = v;
    document.querySelectorAll("#instSeg button").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.inst === v)));
    if (playing) cancelActive();
  }
  function setSong(v) {
    if (!["chorus", "full", "merry"].includes(v)) return;
    const wasPlaying = playing; stop(); song = v; buildSong();
    document.querySelectorAll("#songSeg button").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.song === v)));
    updateUI(); if (wasPlaying) play();
  }
  function updateUI() {
    const curSec = currentBeat * secPerBeat(), totSec = totalBeats * secPerBeat();
    if (byId("progressFill")) byId("progressFill").style.width = (totalBeats ? (currentBeat / totalBeats) * 100 : 0) + "%";
    if (byId("timeReadout")) byId("timeReadout").textContent = fmtTime(curSec) + " / " + fmtTime(totSec);
    if (byId("playBtn")) byId("playBtn").textContent = playing ? "❚❚ Pause" : "▶ Play";
    if (byId("muteBtn")) byId("muteBtn").textContent = muted ? "Unmute" : "Mute";
    if (byId("volVal")) byId("volVal").textContent = Math.round(volume * 100) + "%";
    if (byId("tempoVal")) byId("tempoVal").textContent = tempo + " BPM";
    if (byId("tempoSlider")) byId("tempoSlider").value = String(tempo);
  }
  function initViz() {
    const canvas = byId("visualizer"); if (!canvas || !canvas.getContext) return;
    const draw = () => {
      const ctx2d = canvas.getContext("2d"); if (!ctx2d) return;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width || 600, h = canvas.height || 74;
      if (canvas.getBoundingClientRect) { const r = canvas.getBoundingClientRect(); if (r.width) { canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); } }
      try { ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0); } catch (_) {}
      const cw = canvas.width / dpr, ch = canvas.height / dpr;
      ctx2d.clearRect(0, 0, cw, ch);
      const data = new Uint8Array(48); let hasData = false;
      if (analyser) { try { analyser.getByteFrequencyData(data); hasData = true; } catch (_) {} }
      const grad = ctx2d.createLinearGradient(0, ch, 0, 0); grad.addColorStop(0, "#2e9e6b"); grad.addColorStop(1, "#f6c453");
      ctx2d.fillStyle = grad;
      const bw = cw / 48;
      for (let i = 0; i < 48; i++) {
        const v = hasData ? data[i] / 255 : (playing ? 0.3 + 0.3 * Math.abs(Math.sin((ctx ? ctx.currentTime : 0) * 3 + i * 0.4)) : 0.08);
        const bh = Math.max(2, v * ch);
        ctx2d.fillRect(i * bw + 1, ch - bh, bw - 2, bh);
      }
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(draw);
    };
    if (typeof window.ResizeObserver === "function") { try { new window.ResizeObserver(() => draw()).observe(canvas); } catch (_) {} }
    draw();
  }
  function bind() {
    if (byId("playBtn")) byId("playBtn").addEventListener("click", () => (playing ? pause() : play()));
    if (byId("stopBtn")) byId("stopBtn").addEventListener("click", stop);
    if (byId("muteBtn")) byId("muteBtn").addEventListener("click", () => { muted = !muted; if (masterGain) masterGain.gain.value = muted ? 0 : volume; updateUI(); });
    if (byId("volSlider")) byId("volSlider").addEventListener("input", (e) => { volume = Math.max(0, Math.min(1, Number(e.target.value) / 100)); if (masterGain && !muted) masterGain.gain.value = volume; updateUI(); });
    if (byId("tempoSlider")) byId("tempoSlider").addEventListener("input", (e) => setTempo(Number(e.target.value)));
    if (byId("loopChk")) byId("loopChk").addEventListener("change", (e) => (loop = e.target.checked));
    if (byId("bellsChk")) byId("bellsChk").addEventListener("change", (e) => (bellsEnabled = e.target.checked));
    if (byId("lightsChk")) byId("lightsChk").addEventListener("change", (e) => (lightsEnabled = e.target.checked));
    document.querySelectorAll("#instSeg button").forEach((btn) => btn.addEventListener("click", () => setInstrument(btn.dataset.inst)));
    document.querySelectorAll("#songSeg button").forEach((btn) => btn.addEventListener("click", () => setSong(btn.dataset.song)));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { bind(); buildSong(); updateUI(); initViz(); });
  else { bind(); buildSong(); updateUI(); initViz(); }
  window.HolidayAudio = {
    CHORUS: MD.CHORUS, VERSE: MD.VERSE, MERRY_CHRISTMAS: MD.MERRY_CHRISTMAS,
    play, pause, stop, setTempo, setInstrument, setSong,
    getState: () => ({ playing, paused, currentBeat: Number(currentBeat.toFixed(3)), totalBeats, tempo, instrument, song, audioContextState: ctx ? ctx.state : "uninitialized", activeNodeCount: activeSources.size })
  };
})();
