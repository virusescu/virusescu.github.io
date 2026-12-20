import * as THREE from 'three';
import { state, envToSlider } from './state.js';
import { getAllPresets } from './presets.js';
import { buildStage, updateStageMaterialProps, setParticles } from './stage.js';
import { renderHdriUI, loadBuiltinHDRI, syncBackdropMode } from './hdri.js';
import { clearAllSceneLights, addLightToScene, syncLightTransform } from './lights.js';
import { applyRoughnessBias, playAnimation } from './modelLoader.js';

const TYPE_TO_CODE = { omni: 'o', spot: 's', directional: 'd', ember: 'e' };
const CODE_TO_TYPE = { o: 'omni', s: 'spot', d: 'directional', e: 'ember' };

const r2 = (n) => Math.round(Number(n) * 100) / 100;
const r3 = (n) => Math.round(Number(n) * 1000) / 1000;

function toBase64Url(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function readStreamBytes(stream) {
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

export async function encodeState(obj) {
  const json = JSON.stringify(obj);
  const rawBytes = new TextEncoder().encode(json);
  if (typeof CompressionStream === 'function') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(rawBytes);
      writer.close();
      const compressed = await readStreamBytes(cs.readable);
      return 'z.' + toBase64Url(compressed);
    } catch {
      // Fall back to uncompressed base64url
    }
  }
  return 'j.' + toBase64Url(rawBytes);
}

export async function decodeState(str) {
  if (!str || typeof str !== 'string') return null;
  try {
    if (str.startsWith('z.')) {
      if (typeof DecompressionStream !== 'function') return null;
      const bytes = fromBase64Url(str.slice(2));
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const decompressed = await readStreamBytes(ds.readable);
      return JSON.parse(new TextDecoder().decode(decompressed));
    }
    if (str.startsWith('j.')) {
      const bytes = fromBase64Url(str.slice(2));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    return null;
  } catch (err) {
    console.warn('Could not decode shared state:', err);
    return null;
  }
}

export function captureSceneState() {
  const lights = state.sceneLights.map(({ data: d }) => {
    const base = {
      t: TYPE_TO_CODE[d.type] || 'o',
      c: d.color,
      i: r2(d.intensity),
      sh: d.castShadow ? 1 : 0
    };
    if (d.type === 'ember') {
      base.x = r3(d.x);
      base.y = r3(d.y);
      base.z = r3(d.z);
      base.ds = r2(d.distance);
      base.bs = r3(d.bulbSize);
      base.fl = d.flicker ? 1 : 0;
      base.sb = d.showBulb ? 1 : 0;
    } else {
      base.a = Math.round(d.angle);
      base.e = Math.round(d.elev);
      if (d.type !== 'directional') {
        base.d = r2(d.dist);
        base.sb = d.showBulb ? 1 : 0;
      }
      if (d.type === 'spot') {
        base.co = Math.round(d.cone);
      }
      if (d.type === 'spot' || d.type === 'directional') {
        base.ay = r2(d.aimY);
      }
    }
    return base;
  });

  const hdriId = state.currentHdriId === 'custom' ? 'brown_photostudio_02' : state.currentHdriId;

  return {
    v: 1,
    pr: state.currentPresetId,
    bg: state.currentBgHex,
    cam: {
      p: [r3(state.camera.position.x), r3(state.camera.position.y), r3(state.camera.position.z)],
      t: [r3(state.controls.target.x), r3(state.controls.target.y), r3(state.controls.target.z)]
    },
    piv: r3(state.modelPivot.rotation.y),
    rig: r3(state.lightRigGroup.rotation.y),
    lights,
    st: {
      id: state.currentStageId,
      tc: state.stageTintHex,
      rg: r2(state.stageRoughness),
      pt: state.currentParticles
    },
    hd: {
      id: hdriId,
      bg: state.showHdriBackdrop ? 1 : 0,
      bl: r2(state.hdriBlur),
      rt: Math.round(state.hdriRotDeg)
    },
    fx: {
      on: state.postFxEnabled ? 1 : 0,
      ex: r2(state.renderer.toneMappingExposure),
      ef: r3(state.envFillValue),
      rb: r2(state.roughnessBias),
      ct: r2(state.contrastValue),
      sa: r2(state.saturationValue),
      bs: r2(state.bloomPass.strength),
      bt: r2(state.bloomPass.threshold),
      sh: state.shadowsEnabled ? 1 : 0
    },
    sp: {
      tc: state.targetCam ? 1 : 0,
      to: state.targetObj ? 1 : 0,
      tr: state.targetRig ? 1 : 0,
      dr: state.spinDirIdx,
      iv: state.individualSpeeds ? 1 : 0,
      al: r2(state.speedAll),
      sc: r2(state.speedCam),
      so: r2(state.speedObj),
      sr: r2(state.speedRig)
    },
    an: {
      lp: state.animLoopEnabled ? 1 : 0,
      i: state.currentAnimIndex
    }
  };
}

export async function buildShareUrl() {
  const encoded = await encodeState(captureSceneState());
  const url = new URL(window.location.href);
  url.searchParams.delete('thumb');
  url.searchParams.delete('clean');
  url.hash = `s=${encoded}`;
  return url.toString();
}

export async function readSharedStateFromHash() {
  const rawHash = window.location.hash || '';
  if (!rawHash.startsWith('#')) return null;
  const hashParams = new URLSearchParams(rawHash.slice(1));
  const encoded = hashParams.get('s');
  if (!encoded) return null;
  const data = await decodeState(encoded);
  if (!data || data.v !== 1) return null;
  return data;
}

export function applySharedSceneSettings(shared, { showToast, renderPresetsUI, renderLightsUI, syncSpinDirUI, styleTargetBtn }) {
  if (!shared) return;

  // Background & Preset Label
  if (typeof shared.bg === 'string') {
    state.currentBgHex = shared.bg;
  }
  state.currentPresetId = shared.pr || 'custom';
  const matchedPreset = getAllPresets().find((p) => p.id === state.currentPresetId);
  const presetLabelEl = document.getElementById('active-preset-label');
  if (presetLabelEl) presetLabelEl.textContent = matchedPreset ? matchedPreset.name : 'Custom';

  // Post-FX & Tone
  if (shared.fx) {
    const fx = shared.fx;
    state.envFillValue = Math.min(0.5, Math.max(0, fx.ef ?? 0.25));
    state.scene.environmentIntensity = state.envFillValue;
    document.getElementById('slider-env-fill').value = envToSlider(state.envFillValue).toFixed(3);
    document.getElementById('val-env-fill').textContent = state.envFillValue.toFixed(3);

    const exp = fx.ex ?? 1.0;
    state.renderer.toneMappingExposure = exp;
    document.getElementById('slider-exposure').value = exp;
    document.getElementById('val-exposure').textContent = exp.toFixed(2);

    state.roughnessBias = fx.rb ?? 0.0;
    document.getElementById('slider-roughness').value = state.roughnessBias;
    document.getElementById('val-roughness').textContent = (state.roughnessBias > 0 ? '+' : '') + state.roughnessBias.toFixed(2);

    state.postFxEnabled = fx.on !== 0;
    document.getElementById('chk-postfx').checked = state.postFxEnabled;

    state.contrastValue = fx.ct ?? 1.0;
    state.saturationValue = fx.sa ?? 1.0;
    if (state.colorGradePass) {
      state.colorGradePass.uniforms.uContrast.value = state.contrastValue;
      state.colorGradePass.uniforms.uSaturation.value = state.saturationValue;
    }
    document.getElementById('slider-contrast').value = state.contrastValue;
    document.getElementById('val-contrast').textContent = state.contrastValue.toFixed(2);
    document.getElementById('slider-saturation').value = state.saturationValue;
    document.getElementById('val-saturation').textContent = state.saturationValue.toFixed(2);

    const bStr = fx.bs ?? 0.4;
    const bThr = fx.bt ?? 1.05;
    state.bloomPass.strength = bStr;
    state.bloomPass.threshold = bThr;
    document.getElementById('slider-bloom-str').value = bStr;
    document.getElementById('val-bloom-str').textContent = bStr.toFixed(2);
    document.getElementById('slider-bloom-thr').value = bThr;
    document.getElementById('val-bloom-thr').textContent = bThr.toFixed(2);

    state.shadowsEnabled = fx.sh !== 0;
    state.renderer.shadowMap.enabled = state.shadowsEnabled;
    document.getElementById('chk-shadows').checked = state.shadowsEnabled;
  }

  // Light Rig Rotation
  if (typeof shared.rig === 'number' && Number.isFinite(shared.rig)) {
    state.lightRigGroup.rotation.y = shared.rig;
    const deg = Math.round(((THREE.MathUtils.radToDeg(shared.rig) % 360) + 360) % 360);
    document.getElementById('slider-rig-rot').value = deg;
    document.getElementById('val-rig-rot').textContent = `${deg}°`;
  }

  // Lights
  if (Array.isArray(shared.lights)) {
    clearAllSceneLights();
    shared.lights.forEach((l) => {
      addLightToScene({
        type: CODE_TO_TYPE[l.t] || 'omni',
        color: l.c,
        intensity: l.i,
        castShadow: l.sh !== 0,
        x: l.x,
        y: l.y,
        z: l.z,
        distance: l.ds,
        bulbSize: l.bs,
        flicker: l.fl !== 0,
        angle: l.a,
        elev: l.e,
        dist: l.d,
        showBulb: l.sb !== undefined ? l.sb !== 0 : undefined,
        cone: l.co,
        aimY: l.ay
      });
    });
    state.sceneLights.forEach(syncLightTransform);
  }
  if (renderPresetsUI) renderPresetsUI();
  if (renderLightsUI) renderLightsUI();

  // Stage & Particles
  if (shared.st) {
    state.stageTintHex = shared.st.tc || '#242834';
    state.stageRoughness = shared.st.rg ?? 0.55;
    document.getElementById('input-stage-tint').value = state.stageTintHex;
    document.getElementById('slider-stage-rough').value = state.stageRoughness;
    document.getElementById('val-stage-rough').textContent = state.stageRoughness.toFixed(2);
    buildStage(shared.st.id || 'none', showToast);
    updateStageMaterialProps();
    setParticles(shared.st.pt || 'off');
  } else {
    buildStage('none', showToast);
  }

  // HDRI
  if (shared.hd) {
    state.currentHdriId = shared.hd.id || 'brown_photostudio_02';
    state.showHdriBackdrop = !!shared.hd.bg;
    state.hdriBlur = shared.hd.bl ?? 0.25;
    state.hdriRotDeg = shared.hd.rt ?? 0;

    document.getElementById('chk-hdri-bg').checked = state.showHdriBackdrop;
    document.getElementById('slider-hdri-blur').value = state.hdriBlur;
    document.getElementById('val-hdri-blur').textContent = state.hdriBlur.toFixed(2);
    document.getElementById('slider-hdri-rot').value = state.hdriRotDeg;
    document.getElementById('val-hdri-rot').textContent = `${Math.round(state.hdriRotDeg)}°`;
  }
  renderHdriUI(showToast);
  loadBuiltinHDRI(state.currentHdriId, false, showToast);
  syncBackdropMode();

  // Spin & Targets
  if (shared.sp) {
    const sp = shared.sp;
    state.targetCam = sp.tc !== 0;
    state.targetObj = !!sp.to;
    state.targetRig = !!sp.tr;
    state.controls.enableRotate = state.targetCam;

    if (styleTargetBtn) {
      styleTargetBtn(document.getElementById('btn-target-cam'), state.targetCam);
      styleTargetBtn(document.getElementById('btn-target-obj'), state.targetObj);
      styleTargetBtn(document.getElementById('btn-target-rig'), state.targetRig);
    }

    if (typeof sp.dr === 'number') state.spinDirIdx = sp.dr;
    if (syncSpinDirUI) syncSpinDirUI();

    state.individualSpeeds = !!sp.iv;
    document.getElementById('chk-indiv-speeds').checked = state.individualSpeeds;
    document.getElementById('speed-unified-wrap').classList.toggle('hidden', state.individualSpeeds);
    document.getElementById('speed-indiv-wrap').classList.toggle('hidden', !state.individualSpeeds);

    state.speedAll = sp.al ?? 0.7;
    state.speedCam = sp.sc ?? 0.7;
    state.speedObj = sp.so ?? 0.7;
    state.speedRig = sp.sr ?? 0.7;

    document.getElementById('slider-speed-all').value = state.speedAll;
    document.getElementById('val-speed-all').textContent = `${state.speedAll.toFixed(2)}×`;
    document.getElementById('slider-speed-cam').value = state.speedCam;
    document.getElementById('val-speed-cam').textContent = `${state.speedCam.toFixed(2)}×`;
    document.getElementById('slider-speed-obj').value = state.speedObj;
    document.getElementById('val-speed-obj').textContent = `${state.speedObj.toFixed(2)}×`;
    document.getElementById('slider-speed-rig').value = state.speedRig;
    document.getElementById('val-speed-rig').textContent = `${state.speedRig.toFixed(2)}×`;
  }

  // Animation Loop Pill
  if (shared.an) {
    state.animLoopEnabled = shared.an.lp !== 0;
    const loopPill = document.getElementById('loop-anim-pill');
    if (loopPill) {
      loopPill.textContent = state.animLoopEnabled ? 'ON' : 'OFF';
      loopPill.className = state.animLoopEnabled
        ? 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-300 border border-amber-400/40'
        : 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-gray-400 border border-white/10';
    }
  }
}

export function applySharedModelView(shared, onToast) {
  if (!shared) return;

  if (typeof shared.piv === 'number' && Number.isFinite(shared.piv)) {
    state.modelPivot.rotation.y = shared.piv;
  }

  if (shared.cam && Array.isArray(shared.cam.p) && shared.cam.p.length === 3) {
    state.camera.position.set(shared.cam.p[0], shared.cam.p[1], shared.cam.p[2]);
  }
  if (shared.cam && Array.isArray(shared.cam.t) && shared.cam.t.length === 3) {
    state.controls.target.set(shared.cam.t[0], shared.cam.t[1], shared.cam.t[2]);
  }
  state.controls.update();

  applyRoughnessBias();

  if (shared.an && typeof shared.an.i === 'number' && state.animClips.length > 0) {
    const idx = Math.max(0, Math.min(state.animClips.length - 1, shared.an.i));
    if (idx !== state.currentAnimIndex) {
      state.currentAnimIndex = idx;
      playAnimation(idx, false, onToast);
    }
  }
}
