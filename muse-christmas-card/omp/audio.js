(function () {
"use strict";
/* Offline Web Audio synthesizer: Jingle Bells in C major, 4/4. No dependencies. */

const CHORUS = [
  // Bars 1-4: "Jingle bells, jingle bells, jingle all the way!"
  ["E4",1],["E4",1],["E4",2],
  ["E4",1],["E4",1],["E4",2],
  ["E4",1],["G4",1],["C4",1.5],["D4",0.5],
  ["E4",4],
  // Bars 5-8: "Oh what fun it is to ride in a one-horse open sleigh, hey!"
  ["F4",1],["F4",1],["F4",1.5],["F4",0.5],
  ["F4",1],["E4",1],["E4",1],["E4",0.5],["E4",0.5],
  ["E4",1],["D4",1],["D4",1],["E4",1],
  ["D4",2],["G4",2],
  // Bars 9-12: "Jingle bells, jingle bells, jingle all the way!"
  ["E4",1],["E4",1],["E4",2],
  ["E4",1],["E4",1],["E4",2],
  ["E4",1],["G4",1],["C4",1.5],["D4",0.5],
  ["E4",4],
  // Bars 13-16: "Oh what fun it is to ride in a one-horse open sleigh!"
  ["F4",1],["F4",1],["F4",1.5],["F4",0.5],
  ["F4",1],["E4",1],["E4",1],["E4",0.5],["E4",0.5],
  ["G4",1],["G4",1],["F4",1],["D4",1],
  ["C4",4]
];

const VERSE = [
  // Bars 1-4: "Dashing through the snow, in a one-horse open sleigh,"
  ["G3",1],["E4",1],["D4",1],["C4",1],
  ["G3",3],["G3",0.5],["G3",0.5],
  ["G3",1],["E4",1],["D4",1],["C4",1],
  ["A3",4],
  // Bars 5-8: "O'er the fields we go, laughing all the way!"
  ["A3",1],["F4",1],["E4",1],["D4",1],
  ["B3",4],
  ["G4",1],["G4",1],["F4",1],["D4",1],
  ["E4",4],
  // Bars 9-12: "Bells on bob-tail ring, making spirits bright, what"
  ["G3",1],["E4",1],["D4",1],["C4",1],
  ["G3",4],
  ["G3",1],["E4",1],["D4",1],["C4",1],
  ["A3",3],["A3",1],
  // Bars 13-16: "fun it is to laugh and sing a sleighing song tonight!"
  ["A3",1],["F4",1],["E4",1],["D4",1],
  ["G4",1],["G4",1],["G4",1],["G4",1],
  ["A4",1],["G4",1],["F4",1],["D4",1],
  ["C4",4]
];

const VERSE_CHORDS = ["C","C","C","F","F","G7","G7","C","C","C","C","F","F","G7","G7","C"];
const CHORUS_CHORDS = ["C","C","C","C","F","C","D7","G7","C","C","C","C","F","C","G7","C"];
const CHORDS = {
  C: ["C3","E3","G3"],
  F: ["F3","A3","C4"],
  G7: ["G2","B2","D3","F3"],
  D7: ["D3","F#3","A3","C4"]
};
// Bar-range lyric maps (each entry: [startBeat, endBeat, lyric]).
const VERSE_LYRICS = [
  [0, 16, "Dashing through the snow, in a one-horse open sleigh,"],
  [16, 32, "O'er the fields we go, laughing all the way!"],
  [32, 48, "Bells on bob-tail ring, making spirits bright, what"],
  [48, 64, "fun it is to laugh and sing a sleighing song tonight!"]
];
const CHORUS_LYRICS = [
  [0, 16, "Jingle bells, jingle bells, jingle all the way!"],
  [16, 32, "Oh what fun it is to ride in a one-horse open sleigh, hey!"],
  [32, 48, "Jingle bells, jingle bells, jingle all the way!"],
  [48, 64, "Oh what fun it is to ride in a one-horse open sleigh!"]
];
// --- State ---
let ctx = null, masterGain = null, analyser = null, noiseBuffer = null;
let playing = false, paused = false, currentBeat = 0, beatOrigin = 0;
let tempo = 124, instrument = "bell", song = "chorus";
let volume = 0.75, muted = false, loop = true, bellsEnabled = true, lightsEnabled = true;
let timer = null;
const activeNodes = new Set();
const scheduleAhead = 0.14;
const $ = (id) => document.getElementById(id);
const els = {};
["playBtn","stopBtn","muteBtn","volSlider","volVal","tempoSlider","tempoVal","instSeg","songSeg","loopChk","bellsChk","lightsChk","noteBadge","lyricLine","timeReadout","progressFill","visualizer"].forEach((id) => (els[id] = $(id)));

const NOTE_FREQ = (() => {
  const map = {}; const names = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
  for (let oct = 1; oct <= 6; oct++) names.forEach((n, i) => {
    const midi = (oct + 1) * 12 + i;
    map[n + oct] = 440 * Math.pow(2, (midi - 69) / 12);
  });
  return map;
})();
const freq = (n) => NOTE_FREQ[n] || 440;
const secPerBeat = () => 60 / tempo;
const beatAt = (time) => (time - beatOrigin) / secPerBeat();
const beatToTime = (beat) => Math.max(ctx ? ctx.currentTime + 0.005 : 0, beatOrigin + beat * secPerBeat());
const fmtTime = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

function getTimeline() {
  const seq = song === "full" ? [...VERSE, ...CHORUS] : CHORUS;
  const chords = song === "full" ? [...VERSE_CHORDS, ...CHORUS_CHORDS] : CHORUS_CHORDS;
  const notes = []; let start = 0;
  for (const [note, dur] of seq) { notes.push({ note, dur, start }); start += dur; }
  return { notes, chords, totalBeats: start };
}
function lyricFor(beat) {
  const local = song === "full" ? beat - 64 : beat;
  if (song === "full" && beat < 64) {
    const hit = VERSE_LYRICS.find(([a, b]) => beat >= a && beat < b);
    return hit ? hit[2] : "";
  }
  const hit = CHORUS_LYRICS.find(([a, b]) => local >= a && local < b);
  return hit ? hit[2] : "";
}
let totalBeats = 64;

function ensureContext() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = ctx.createGain(); masterGain.gain.value = muted ? 0 : volume;
    analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.82;
    masterGain.connect(analyser); analyser.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
// Only sources (oscillators / buffer sources, which have onended) are tracked
// in activeNodes; paired gain/filter nodes are held in a WeakMap keyed by
// their source so they disconnect with it but never inflate the count.
const auxBySource = new WeakMap();
let pendingAux = [];
function trackAux(node) { pendingAux.push(node); return node; }
function track(node) {
  if (typeof node.onended !== "function") return node; // gain/filter: not counted
  activeNodes.add(node);
  const aux = pendingAux; pendingAux = [];
  if (aux.length) auxBySource.set(node, aux);
  node.onended = () => { activeNodes.delete(node); (auxBySource.get(node) || []).forEach((n) => { try { n.disconnect(); } catch (_) {} }); auxBySource.delete(node); };
  return node;
}
function cancelActiveNodes() {
  const nodes = [...activeNodes]; activeNodes.clear();
  pendingAux = [];
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const node of nodes) {
    try {
      (auxBySource.get(node) || []).forEach((n) => { try { if (n.gain) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(Math.max(0.0001, n.gain.value), t); n.gain.linearRampToValueAtTime(0.0001, t + 0.03); } n.disconnect(); } catch (_) {} });
      auxBySource.delete(node);
      if (typeof node.stop === "function") node.stop(t + 0.05);
      node.disconnect();
    } catch (_) { /* already ended */ }
  }
}
function adsrGain(time, dur, peak, attack = 0.008, release = 0.12) {
  const g = trackAux(ctx.createGain()); g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(peak, time + attack);
  const holdEnd = Math.max(time + attack, time + dur - release);
  g.gain.setValueAtTime(peak, holdEnd);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  return g;
}
function osc(type, f, time, dur, dest) {
  const o = track(ctx.createOscillator()); o.type = type; o.frequency.setValueAtTime(f, time);
  o.connect(dest); o.start(time); o.stop(time + dur + 0.05); return o;
}
function playNote(note, time, durBeats, vel = 0.5) {
  const dur = durBeats * secPerBeat();
  const f = freq(note), g = adsrGain(time, dur, vel);
  g.connect(masterGain);
  if (instrument === "bell") {
    osc("sine", f, time, dur, g); osc("sine", f * 2.756, time, dur * 0.6, g);
  } else if (instrument === "piano") {
    const lp = trackAux(ctx.createBiquadFilter()); lp.type = "lowpass";
    lp.frequency.setValueAtTime(3200, time); lp.frequency.exponentialRampToValueAtTime(700, time + dur);
    lp.connect(g);
    const o = track(ctx.createOscillator()); o.type = "triangle";
    o.frequency.setValueAtTime(f, time); o.connect(lp); o.start(time); o.stop(time + dur + 0.05);
    const h = trackAux(ctx.createGain()); h.gain.value = 0.35; h.connect(g);
    osc("sine", f * 2, time, dur * 0.6, h);
  } else { // warm
    osc("sine", f, time, dur, g);
    const h = trackAux(ctx.createGain()); h.gain.value = 0.25; h.connect(g);
    osc("sine", f * 1.5, time, dur, h);
  }
}
function playBells(time) {
  if (!bellsEnabled) return;
  const src = track(ctx.createBufferSource()); src.buffer = noiseBuffer;
  const bp = trackAux(ctx.createBiquadFilter()); bp.type = "bandpass"; bp.frequency.value = 6500; bp.Q.value = 2.2;
  const hp = trackAux(ctx.createBiquadFilter()); hp.type = "highpass"; hp.frequency.value = 4500;
  const g = trackAux(ctx.createGain()); g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.22, time + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);
  src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(masterGain);
  src.start(time); src.stop(time + 0.3);
}
function playChord(chordName, time) {
  const notes = CHORDS[chordName] || CHORDS.C;
  notes.forEach((n, i) => playNote(n, time, 3.6, i === 0 ? 0.24 : 0.14));
  const root = notes[0].replace(/(\d)$/, (m, o) => String(Math.max(1, +o - 1)));
  playNote(root, time, 3.6, 0.3);
}
// --- Scheduler ---
let nextNoteIdx = 0, nextBarIdx = 0, nextBellBeat = 0;
function resetPointers(fromBeat) {
  const { notes, chords } = getTimeline();
  nextNoteIdx = notes.findIndex((n) => n.start >= fromBeat - 1e-9);
  if (nextNoteIdx < 0) nextNoteIdx = notes.length;
  nextBarIdx = Math.floor(fromBeat / 4);
  if (nextBarIdx < 0 || nextBarIdx >= chords.length) nextBarIdx = 0;
  nextBellBeat = Math.ceil(fromBeat - 1e-9);
}
function updateUI() {
  if (els.progressFill) els.progressFill.style.width = `${totalBeats ? (currentBeat / totalBeats) * 100 : 0}%`;
  if (els.timeReadout) els.timeReadout.textContent = `${fmtTime(currentBeat * secPerBeat())} / ${fmtTime(totalBeats * secPerBeat())}`;
  if (els.lyricLine && playing) els.lyricLine.textContent = lyricFor(currentBeat) || els.lyricLine.textContent;
  if (els.playBtn) els.playBtn.innerHTML = playing ? "⏸ Pause" : "▶ Play";
  if (els.muteBtn) { els.muteBtn.textContent = muted ? "🔊 Unmute" : "🔇 Mute"; els.muteBtn.setAttribute("aria-pressed", String(muted)); }
  if (els.volVal) els.volVal.textContent = `${els.volSlider ? els.volSlider.value : Math.round(volume * 100)}%`;
  if (els.tempoVal) els.tempoVal.textContent = `${tempo} BPM`;
}
function scheduler() {
  if (!playing || !ctx) return;
  currentBeat = beatAt(ctx.currentTime);
  if (currentBeat >= totalBeats) { if (loop) { currentBeat = 0; beatOrigin = ctx.currentTime; resetPointers(0); } else stop(); return; }
  const horizonBeat = beatAt(ctx.currentTime + scheduleAhead);
  const { notes, chords } = getTimeline();
  while (nextBarIdx < chords.length && nextBarIdx * 4 < horizonBeat) {
    playChord(chords[nextBarIdx], beatToTime(nextBarIdx * 4)); nextBarIdx++;
  }
  while (nextNoteIdx < notes.length && notes[nextNoteIdx].start < horizonBeat) {
    const n = notes[nextNoteIdx++]; const t = beatToTime(n.start);
    playNote(n.note, t, n.dur, 0.5);
    if (els.noteBadge) els.noteBadge.textContent = `♪ ${n.note}`;
    if (els.lyricLine) els.lyricLine.textContent = lyricFor(n.start) || els.lyricLine.textContent;
    if (typeof window.onMusicBeat === "function")
      window.onMusicBeat({ note: n.note, beat: n.start, totalBeats, lyric: lyricFor(n.start), enabled: lightsEnabled });
  }
  while (nextBellBeat < horizonBeat) { playBells(beatToTime(nextBellBeat)); nextBellBeat++; }
  updateUI();
}

function clearTimer() { if (timer) { clearInterval(timer); timer = null; } }
function clearLights() { if (typeof window.onMusicBeat === "function") window.onMusicBeat(null); }
function play() {
  ensureContext();
  if (playing) return;
  if (paused || currentBeat >= totalBeats) { /* resume or restart */ }
  if (!paused && currentBeat >= totalBeats) currentBeat = 0;
  if (currentBeat < 0) currentBeat = 0;
  beatOrigin = ctx.currentTime - currentBeat * secPerBeat(); resetPointers(currentBeat);
  playing = true; paused = false;
  timer = setInterval(scheduler, 25); scheduler(); updateUI();
}
function pause() {
  if (!playing) return;
  currentBeat = ctx ? beatAt(ctx.currentTime) : currentBeat;
  clearTimer(); cancelActiveNodes(); playing = false; paused = true; clearLights(); updateUI();
}
function stop() {
  clearTimer(); cancelActiveNodes();
  currentBeat = 0; playing = false; paused = false; clearLights();
  if (els.progressFill) els.progressFill.style.width = "0%";
  if (els.noteBadge) els.noteBadge.textContent = "♪ Ready";
  if (els.lyricLine) els.lyricLine.textContent = "Press play to hear classic Jingle Bells in C major.";
  updateUI();
}
function setTempo(v) {
  tempo = Math.min(180, Math.max(72, Number(v) || tempo));
  if (playing && ctx) { currentBeat = beatAt(ctx.currentTime); beatOrigin = ctx.currentTime - currentBeat * secPerBeat(); cancelActiveNodes(); resetPointers(currentBeat); }
  updateUI();
}
function setInstrument(v) {
  if (!["bell","piano","warm"].includes(v)) return;
  instrument = v; if (playing) cancelActiveNodes();
  document.querySelectorAll("#instSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.inst === v)));
}
function setSong(v) {
  if (!["chorus","full"].includes(v)) return;
  const wasPlaying = playing; stop(); song = v; totalBeats = getTimeline().totalBeats; updateUI();
  if (wasPlaying) play();
  document.querySelectorAll("#songSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.song === v)));
}
// --- Visualizer ---
function initVisualizer() {
  const canvas = els.visualizer; if (!canvas) return;
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr));
  };
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
  resize();
  const draw = () => {
    requestAnimationFrame(draw);
    const c = canvas.getContext("2d"); if (!c) return;
    c.clearRect(0, 0, canvas.width, canvas.height);
    const bars = 48, data = new Uint8Array(128);
    if (analyser) analyser.getByteFrequencyData(data);
    const bw = canvas.width / bars;
    for (let i = 0; i < bars; i++) {
      const h = (analyser ? data[Math.floor(i * data.length / bars)] / 255 : 0) * canvas.height * 0.9;
      c.fillStyle = "#fbbf24"; c.fillRect(i * bw + 1, canvas.height - h, bw - 2, h);
    }
  };
  requestAnimationFrame(draw);
}

// --- DOM bindings ---
function bind() {
  if (els.playBtn) els.playBtn.addEventListener("click", () => (playing ? pause() : play()));
  if (els.stopBtn) els.stopBtn.addEventListener("click", stop);
  if (els.muteBtn) els.muteBtn.addEventListener("click", () => {
    muted = !muted; if (masterGain) masterGain.gain.value = muted ? 0 : volume; updateUI();
  });
  if (els.volSlider) els.volSlider.addEventListener("input", (e) => {
    volume = Number(e.target.value) / 100; if (masterGain && !muted) masterGain.gain.value = volume; updateUI();
  });
  if (els.tempoSlider) els.tempoSlider.addEventListener("input", (e) => setTempo(Number(e.target.value)));
  document.querySelectorAll("#instSeg button").forEach((b) => b.addEventListener("click", () => setInstrument(b.dataset.inst)));
  document.querySelectorAll("#songSeg button").forEach((b) => b.addEventListener("click", () => setSong(b.dataset.song)));
  if (els.loopChk) els.loopChk.addEventListener("change", (e) => (loop = e.target.checked));
  if (els.bellsChk) els.bellsChk.addEventListener("change", (e) => (bellsEnabled = e.target.checked));
  if (els.lightsChk) els.lightsChk.addEventListener("change", (e) => (lightsEnabled = e.target.checked));
  totalBeats = getTimeline().totalBeats;
  if (els.tempoSlider) tempo = Number(els.tempoSlider.value) || tempo;
  if (els.volSlider) volume = Number(els.volSlider.value) / 100;
  updateUI(); initVisualizer();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind); else bind();

window.HolidayAudio = {
  CHORUS, VERSE, play, pause, stop, setTempo, setInstrument, setSong,
  getState: () => ({
    playing, paused,
    currentBeat: Number(currentBeat.toFixed(3)),
    totalBeats, tempo, instrument, song,
    audioContextState: ctx ? ctx.state : "uninitialized",
    activeNodeCount: activeNodes.size
  })
};
})();
