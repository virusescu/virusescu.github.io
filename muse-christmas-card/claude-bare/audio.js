(function () {
"use strict";
// HolidayAudio: pure offline Web Audio synth for Jingle Bells (C major, 4/4).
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
// Bar-range lyric maps: [startBeat, endBeat, text] (end exclusive, 4 beats/bar)
const CHORUS_LYRICS = [
  [0,8,"Jingle bells, jingle bells,"],[8,16,"Jingle all the way!"],
  [16,24,"Oh what fun it is to ride"],[24,32,"in a one-horse open sleigh, hey!"],
  [32,40,"Jingle bells, jingle bells,"],[40,48,"Jingle all the way!"],
  [48,56,"Oh what fun it is to ride"],[56,64,"in a one-horse open sleigh!"]
];
const VERSE_LYRICS = [
  [0,8,"Dashing through the snow,"],[8,16,"in a one-horse open sleigh,"],
  [16,24,"O'er the fields we go,"],[24,32,"laughing all the way!"],
  [32,40,"Bells on bob-tail ring,"],[40,48,"making spirits bright, what"],
  [48,56,"fun it is to laugh and sing"],[56,64,"a sleighing song tonight!"]
];
const NOTE_FREQ = {};
(function buildFreq(){
  const names=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
  for(let o=1;o<=6;o++) names.forEach((n,i)=>{
    const midi=12*(o+1)+i; NOTE_FREQ[n+o]=440*Math.pow(2,(midi-69)/12);
  });
})();
const $=id=>document.getElementById(id);
let ctx=null,masterGain=null,analyser=null,noiseBuffer=null,bellFilter=null;
let playing=false,paused=false,muted=false;
let tempo=124,instrument="bell",song="chorus";
let volume=0.75,loop=true,bellsOn=true,lightsEnabled=true;
let currentBeat=0,totalBeats=64,anchorBeat=0,anchorTime=0,nextNoteIndex=0,nextBeat=0,nextBellBeat=0;
let timer=null,rafId=null,scheduledSeq=0;
const activeNodes=new Set(); // every osc / bufferSource / envelope gain
const scheduleAhead=0.14, beatDur=()=>60/tempo;
function ensureCtx(){
  if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    masterGain=ctx.createGain(); masterGain.gain.value=muted?0:volume;
    analyser=ctx.createAnalyser(); analyser.fftSize=256; analyser.smoothingTimeConstant=0.82;
    masterGain.connect(analyser); analyser.connect(ctx.destination);
    const len=Math.floor(ctx.sampleRate*0.5), buf=ctx.createBuffer(1,len,ctx.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=Math.random()*2-1;
    noiseBuffer=buf;
    bellFilter=ctx.createBiquadFilter(); bellFilter.type="bandpass"; bellFilter.frequency.value=6500; bellFilter.Q.value=2.2;
    const hp=ctx.createBiquadFilter(); hp.type="highpass"; hp.frequency.value=4500;
    bellFilter.connect(hp); hp.connect(masterGain);
  }
  if(ctx.state==="suspended") ctx.resume();
  return ctx;
}
function track(node,envGain){
  const entry={source:node,gain:envGain};
  activeNodes.add(entry);
  node.onended=()=>{ activeNodes.delete(entry); try{node.disconnect();}catch(e){} if(envGain){try{envGain.disconnect();}catch(e){}} };
  return node;
}
function cancelActiveNodes(){
  const now=ctx?ctx.currentTime:0;
  [...activeNodes].forEach(({source,gain})=>{
    try{
      if(gain && gain.gain){ gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(Math.max(0.0001,gain.gain.value),now); gain.gain.linearRampToValueAtTime(0.0001,now+0.03); }
    }catch(e){}
    try{ if(source.stop) source.stop(now+0.05); }catch(e){}
    try{ source.disconnect(); }catch(e){}
    try{ if(gain) gain.disconnect(); }catch(e){}
  });
  activeNodes.clear();
}
function makeEnv(gain,when,dur,peak,attack=0.01){
  gain.gain.setValueAtTime(0.0001,when);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001,peak),when+attack);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001,peak*0.55),when+Math.min(dur*0.4,0.12+attack));
  gain.gain.exponentialRampToValueAtTime(0.0001,when+dur);
  return gain;
}
function voice(freq,when,dur,peak,type){
  const g=ctx.createGain(); makeEnv(g,when,Math.max(dur,0.25),peak);
  const o=ctx.createOscillator(); o.type=type; o.frequency.value=freq;
  o.connect(g); g.connect(masterGain); track(o,g);
  o.start(when); o.stop(when+Math.max(dur,0.25)+0.05); return o;
}
function playNote(note,when,durBeats){
  when=Math.max(ctx.currentTime+0.005,when);
  const dur=durBeats*beatDur(), freq=NOTE_FREQ[note]; if(!freq) return;
  if(instrument==="bell"){
    voice(freq,when,dur,0.34,"sine"); voice(freq*2.756,when,dur,0.14,"sine");
    voice(freq*5.4,when,Math.min(dur,0.35),0.05,"sine");
  }else if(instrument==="piano"){
    const g=ctx.createGain(); makeEnv(g,when,dur+0.15,0.32);
    const lp=ctx.createBiquadFilter(); lp.type="lowpass"; lp.frequency.setValueAtTime(3200,when);
    lp.frequency.exponentialRampToValueAtTime(600,when+dur+0.15);
    const o1=ctx.createOscillator(); o1.type="triangle"; o1.frequency.value=freq;
    const o2=ctx.createOscillator(); o2.type="sine"; o2.frequency.value=freq*2;
    const g2=ctx.createGain(); g2.gain.value=0.25;
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(masterGain);
    track(o1,g); track(o2,g2);
    o1.start(when); o1.stop(when+dur+0.2); o2.start(when); o2.stop(when+dur+0.2);
  }else{ // warm pad: sine + soft fifth
    voice(freq,when,dur,0.28,"sine"); voice(freq*1.5,when,dur,0.10,"sine");
    voice(freq*2,when,dur,0.05,"triangle");
  }
}
function playBell(when,accent){
  when=Math.max(ctx.currentTime+0.005,when);
  const src=ctx.createBufferSource(); src.buffer=noiseBuffer; src.loop=true;
  const g=ctx.createGain(); g.gain.setValueAtTime(0.0001,when);
  g.gain.exponentialRampToValueAtTime(accent?0.20:0.12,when+0.008);
  g.gain.exponentialRampToValueAtTime(0.0001,when+(accent?0.22:0.14));
  src.connect(g); g.connect(bellFilter); track(src,g);
  src.start(when); src.stop(when+0.3);
}
function currentSongData(){
  return song==="full" ? {notes:VERSE.concat(CHORUS),chords:VERSE_CHORDS.concat(CHORUS_CHORDS)} : {notes:CHORUS,chords:CHORUS_CHORDS};
}
// Fix full-song lyric offset properly (VERSE + CHORUS shifted by 64)
function lyricFor(beat){
  const d=currentSongData();
  const lyr = song==="full" ? VERSE_LYRICS.concat(CHORUS_LYRICS.map(l=>[l[0]+64,l[1]+64,l[2]])) : CHORUS_LYRICS;
  const hit=lyr.find(l=>beat>=l[0] && beat<l[1]); return hit?hit[2]:"";
}
function scheduleChord(barBeat,when){
  when=Math.max(ctx.currentTime+0.005,when);
  const d=currentSongData();
  const bar=Math.floor(barBeat/4), chordName=d.chords[bar% d.chords.length]; if(!chordName) return;
  const notes=CHORDS[chordName]; if(!notes) return;
  const dur=beatDur()*3.5;
  notes.forEach((n,i)=>{ const g=ctx.createGain(); makeEnv(g,when,dur,0.07); const o=ctx.createOscillator(); o.type="triangle"; o.frequency.value=NOTE_FREQ[n]; o.connect(g); g.connect(masterGain); track(o,g); o.start(when); o.stop(when+dur+0.05); });
  const root=notes[0]; const g=ctx.createGain(); makeEnv(g,when,dur,0.16); const o=ctx.createOscillator(); o.type="sine"; o.frequency.value=NOTE_FREQ[root]/2||NOTE_FREQ[root]; o.connect(g); g.connect(masterGain); track(o,g); o.start(when); o.stop(when+dur+0.05);
}
function buildTimeline(){
  const d=currentSongData(), tl=[]; let b=0;
  d.notes.forEach(([note,dur])=>{ tl.push({beat:b,note,dur}); b+=dur; });
  return tl;
}
let timeline=[];
function beatToTime(b){ return Math.max(ctx.currentTime + 0.005, anchorTime + (b - anchorBeat) * beatDur()); }
function timeToBeat(t){ return Math.max(0, anchorBeat + (t - anchorTime) / beatDur()); }
function scheduler(){
  if(!playing||!ctx) return;
  const horizonBeat=timeToBeat(ctx.currentTime+scheduleAhead);
  if(horizonBeat>=totalBeats){
    if(loop){ // wrap seamlessly
      anchorBeat=0; currentBeat=0; anchorTime=ctx.currentTime+0.05; nextNoteIndex=0; nextBellBeat=0; timeline=buildTimeline();
    } else { stop(); return; }
  }
  while(nextBellBeat<=horizonBeat && nextBellBeat<totalBeats){
    if(bellsOn && nextBellBeat%0.5===0) playBell(beatToTime(nextBellBeat), nextBellBeat%2===0);
    nextBellBeat+=0.5;
  }
  while(nextNoteIndex<timeline.length){
    const ev=timeline[nextNoteIndex]; if(ev.beat>horizonBeat) break;
    if(ev.beat%4===0) scheduleChord(ev.beat,beatToTime(ev.beat));
    playNote(ev.note,beatToTime(ev.beat),ev.dur);
    // UI/beat callback via delayed setTimeout aligned to audio time
    const delay=Math.max(0,(beatToTime(ev.beat)-ctx.currentTime)*1000), seq=scheduledSeq;
    setTimeout(()=>{ if(seq!==scheduledSeq||!playing) return; onBeat(ev); },delay);
    nextNoteIndex++;
  }
}
function onBeat(ev){
  const lyric=lyricFor(ev.beat);
  if($("noteBadge")) $("noteBadge").textContent="♪ "+ev.note;
  if($("lyricLine") && lyric) $("lyricLine").textContent=lyric;
  if(typeof window.onMusicBeat==="function") window.onMusicBeat({note:ev.note,beat:ev.beat,totalBeats,lyric,enabled:lightsEnabled});
}
function fmt(sec){ sec=Math.max(0,Math.round(sec)); return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0"); }
function updateReadout(){
  const totalSec=totalBeats*beatDur(), curSec=currentBeat*beatDur();
  if($("progressFill")) $("progressFill").style.width=(totalBeats?currentBeat/totalBeats*100:0)+"%";
  if($("timeReadout")) $("timeReadout").textContent=fmt(curSec)+" / "+fmt(totalSec);
}
function tickUI(){
  if(playing&&ctx) currentBeat=Math.min(totalBeats,timeToBeat(ctx.currentTime));
  updateReadout(); rafId=requestAnimationFrame(tickUI);
}
function setPlayIcon(){ if($("playBtn")) $("playBtn").innerHTML=playing?"&#10074;&#10074; Pause":"&#9654; Play"; }
function clearTimer(){ if(timer){clearInterval(timer); timer=null;} }
function play(){
  ensureCtx(); if(playing) return;
  if(currentBeat>=totalBeats) currentBeat=0;
  if(currentBeat<0) currentBeat=0;
  timeline=buildTimeline();
  nextNoteIndex=timeline.findIndex(e=>e.beat>=currentBeat); if(nextNoteIndex<0) nextNoteIndex=timeline.length;
  nextBellBeat=Math.ceil(currentBeat*2)/2;
  anchorBeat=currentBeat; anchorTime=ctx.currentTime+0.06; paused=false; playing=true;
  clearTimer(); timer=setInterval(scheduler,25); scheduler();
  setPlayIcon(); if(!rafId) tickUI();
}
function pause(){
  if(!playing) return; currentBeat=Math.min(totalBeats,Math.max(0,timeToBeat(ctx.currentTime))); anchorBeat=currentBeat;
  clearTimer(); if(ctx) cancelActiveNodes(); playing=false; paused=true; scheduledSeq++;
  if(typeof window.onMusicBeat==="function") window.onMusicBeat(null);
  setPlayIcon(); updateReadout();
}
function stop(){
  clearTimer(); if(ctx) cancelActiveNodes(); scheduledSeq++;
  playing=false; paused=false; currentBeat=0; nextNoteIndex=0; nextBellBeat=0;
  if(typeof window.onMusicBeat==="function") window.onMusicBeat(null);
  if($("noteBadge")) $("noteBadge").textContent="♪ Ready";
  if($("lyricLine")) $("lyricLine").textContent="Press play to hear classic Jingle Bells in C major.";
  setPlayIcon(); updateReadout();
}
function setTempo(v){ tempo=Math.min(180,Math.max(72,+v||tempo)); if($("tempoVal")) $("tempoVal").textContent=tempo+" BPM"; if($("tempoSlider")) $("tempoSlider").value=tempo;
  if(playing&&ctx){ const b=timeToBeat(ctx.currentTime); tempo=Math.min(180,Math.max(72,+v||tempo)); currentBeat=b; anchorBeat=b; anchorTime=ctx.currentTime+0.02; cancelActiveNodes(); scheduledSeq++; timeline=buildTimeline(); nextNoteIndex=timeline.findIndex(e=>e.beat>=currentBeat); if(nextNoteIndex<0) nextNoteIndex=timeline.length; nextBellBeat=Math.ceil(currentBeat*2)/2; } updateReadout(); }
function setInstrument(v){ if(!["bell","piano","warm"].includes(v)) return; const was=instrument; instrument=v;
  document.querySelectorAll("#instSeg button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.inst===v)));
  if(playing&&ctx&&was!==v){ cancelActiveNodes(); scheduledSeq++; } }
function setSong(v){ if(!["chorus","full"].includes(v)) return; const wasPlaying=playing; song=v; totalBeats=v==="full"?128:64;
  document.querySelectorAll("#songSeg button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.song===v)));
  if(wasPlaying){ stop(); play(); } else { stop(); } }
function drawVisualizer(){
  const c=$("visualizer"); if(!c) return;
  const dpr=Math.min(2,window.devicePixelRatio||1), r=c.getBoundingClientRect();
  const h=Math.max(40,Math.round(r.height||74));
  if(r.width&& (c.width!==Math.round(r.width*dpr)||c.height!==Math.round(h*dpr))){ c.width=Math.round(r.width*dpr); c.height=Math.round(h*dpr); }
  const g=c.getContext("2d"); g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,r.width,h);
  g.fillStyle="#0b2447"; g.fillRect(0,0,r.width,h);
  if(!analyser) return;
  const data=new Uint8Array(analyser.frequencyBinCount); analyser.getByteFrequencyData(data);
  const bars=48, bw=r.width/bars;
  for(let i=0;i<bars;i++){ const v=data[Math.floor(i*data.length/bars)]/255, bh=Math.max(2,v*(h-6));
    g.fillStyle=`hsl(${190+i*2.5},85%,${55+v*20}%)`; g.fillRect(i*bw+1,h-bh,bw-2,bh); }
}
(function initViz(){ if(!document.getElementById("visualizer")) return;
  if(window.ResizeObserver) new ResizeObserver(drawVisualizer).observe(document.getElementById("visualizer"));
  (function loop(){ drawVisualizer(); requestAnimationFrame(loop); })();
})();
function bindUI(){
  if(!$("playBtn")) return;
  $("playBtn").addEventListener("click",()=>playing?pause():play());
  $("stopBtn").addEventListener("click",stop);
  $("muteBtn").addEventListener("click",e=>{ muted=!muted; ensureCtx(); masterGain.gain.value=muted?0:volume; e.currentTarget.textContent=muted?"Unmute":"Mute"; });
  $("volSlider").addEventListener("input",e=>{ volume=+e.target.value/100; if($("volVal")) $("volVal").textContent=e.target.value+"%"; if(masterGain&&!muted) masterGain.gain.value=volume; });
  $("tempoSlider").addEventListener("input",e=>setTempo(+e.target.value));
  document.querySelectorAll("#instSeg button").forEach(b=>b.addEventListener("click",()=>setInstrument(b.dataset.inst)));
  document.querySelectorAll("#songSeg button").forEach(b=>b.addEventListener("click",()=>setSong(b.dataset.song)));
  $("loopChk").addEventListener("change",e=>loop=e.target.checked);
  $("bellsChk").addEventListener("change",e=>bellsOn=e.target.checked);
  $("lightsChk").addEventListener("change",e=>lightsEnabled=e.target.checked);
  // Sync initial labels
  if($("volVal")) $("volVal").textContent=($("volSlider").value||75)+"%";
  if($("tempoVal")) $("tempoVal").textContent=($("tempoSlider").value||124)+" BPM";
  updateReadout();
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",bindUI); else bindUI();
window.HolidayAudio={CHORUS,VERSE,play,pause,stop,setTempo,setInstrument,setSong,
  getState:()=>({playing,paused,currentBeat:Number(currentBeat.toFixed(3)),totalBeats,tempo,instrument,song,audioContextState:ctx?ctx.state:"uninitialized",activeNodeCount:activeNodes.size})};
})();
