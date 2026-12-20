import * as THREE from 'three';
import { state, DIR_CYCLE, sliderToEnv, envToSlider } from './state.js';
import { getAllPresets, loadCustomPresets, saveCustomPresets } from './presets.js';
import { buildStage, updateStageMaterialProps, setParticles } from './stage.js';
import { loadCustomHDRI, syncBackdropMode } from './hdri.js';
import { clearAllSceneLights, addLightToScene, createThreeLightObjects, disposeLightEntry, syncLightTransform } from './lights.js';
import { loadLocalGLB, applyRoughnessBias, frameCameraToObject, replayCurrentAnimation } from './modelLoader.js';
import { startSurfacePick, cancelSurfacePick } from './interactions.js';
import { toggleGyro, captureHighResRender } from './capture.js';
import { buildShareUrl } from './shareState.js';

let toastTimer = null;
export function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.style.opacity = '0';
  }, 2000);
}

export function copyTextFallback(text, successMsg = 'Copied to clipboard') {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    document.execCommand('copy');
    showToast(successMsg);
  } catch {
    showToast('Copy failed');
  }
  document.body.removeChild(ta);
}

export async function copyShareLink() {
  const url = await buildShareUrl();
  try {
    window.history.replaceState(null, '', url);
  } catch {}
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      showToast('Customized link copied!');
      return;
    } catch {
      // fallback below
    }
  }
  copyTextFallback(url, 'Customized link copied!');
}

export function applyPreset(preset) {
  state.currentPresetId = preset.id;
  state.currentBgHex = preset.bg || '#0b0d14';
  syncBackdropMode();

  state.envFillValue = Math.min(0.5, Math.max(0, preset.envFill ?? 0.15));
  state.scene.environmentIntensity = state.envFillValue;
  document.getElementById('slider-env-fill').value = envToSlider(state.envFillValue).toFixed(3);
  document.getElementById('val-env-fill').textContent = state.envFillValue.toFixed(3);

  const exp = preset.exposure ?? 1.0;
  state.renderer.toneMappingExposure = exp;
  document.getElementById('slider-exposure').value = exp;
  document.getElementById('val-exposure').textContent = exp.toFixed(2);

  const bStr = preset.bloomStr ?? 0.4;
  const bThr = preset.bloomThr ?? 1.05;
  state.bloomPass.strength = bStr;
  state.bloomPass.threshold = bThr;
  document.getElementById('slider-bloom-str').value = bStr;
  document.getElementById('val-bloom-str').textContent = bStr.toFixed(2);
  document.getElementById('slider-bloom-thr').value = bThr;
  document.getElementById('val-bloom-thr').textContent = bThr.toFixed(2);

  state.contrastValue = preset.contrast ?? 1.0;
  state.saturationValue = preset.saturation ?? 1.0;
  if (state.colorGradePass) {
    state.colorGradePass.uniforms.uContrast.value = state.contrastValue;
    state.colorGradePass.uniforms.uSaturation.value = state.saturationValue;
  }
  document.getElementById('slider-contrast').value = state.contrastValue;
  document.getElementById('val-contrast').textContent = state.contrastValue.toFixed(2);
  document.getElementById('slider-saturation').value = state.saturationValue;
  document.getElementById('val-saturation').textContent = state.saturationValue.toFixed(2);

  const rot = preset.rigRot ?? 0;
  state.lightRigGroup.rotation.y = THREE.MathUtils.degToRad(rot);
  document.getElementById('slider-rig-rot').value = rot;
  document.getElementById('val-rig-rot').textContent = `${rot}°`;

  if (preset.stage) buildStage(preset.stage, showToast);
  if (preset.particles) setParticles(preset.particles);

  clearAllSceneLights();
  (preset.lights || []).forEach((l) => addLightToScene(l));

  document.getElementById('active-preset-label').textContent = preset.name;
  renderPresetsUI();
  renderLightsUI();
}

export function renderPresetsUI() {
  const grid = document.getElementById('preset-grid');
  grid.innerHTML = '';
  getAllPresets().forEach((preset) => {
    const isActive = preset.id === state.currentPresetId;
    const isCustom = !!preset.isCustom;
    const card = document.createElement('div');
    card.className = `relative rounded-2xl p-2.5 border cursor-pointer transition active:scale-[0.98] ${
      isActive
        ? 'bg-amber-500/20 border-amber-400/60 shadow-lg'
        : 'bg-white/5 border-white/10 hover:bg-white/10'
    }`;

    const swatches = (preset.swatches || ['#f59e0b', '#60a5fa', '#111827'])
      .map((c) => `<span class="w-3.5 h-3.5 rounded-full border border-white/25 inline-block" style="background:${c}"></span>`)
      .join('');

    card.innerHTML = `
      <div class="flex items-center justify-between gap-1 mb-1.5">
        <div class="flex items-center -space-x-1">${swatches}</div>
        ${isCustom ? `<button class="del-preset-btn w-5 h-5 rounded-full bg-black/40 hover:bg-red-500/70 text-gray-300 hover:text-white text-[10px] flex items-center justify-center" title="Delete Preset">✕</button>` : ''}
      </div>
      <div class="text-xs font-semibold text-white truncate">${preset.name}</div>
      <div class="text-[10px] text-gray-400 truncate mt-0.5">${preset.desc || `${(preset.lights || []).length} lights`}</div>
    `;

    if (isCustom) {
      card.querySelector('.del-preset-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        saveCustomPresets(loadCustomPresets().filter((p) => p.id !== preset.id), showToast);
        renderPresetsUI();
        showToast(`Deleted "${preset.name}"`);
      });
    }

    card.addEventListener('click', () => {
      applyPreset(preset);
      document.getElementById('studio-overlay').classList.add('hidden');
      showToast(`Preset: ${preset.name}`);
    });

    grid.appendChild(card);
  });
}

function createLightCard(entry) {
  const d = entry.data;
  const isEmber = d.type === 'ember';
  const isSpot = d.type === 'spot';
  const isDir = d.type === 'directional';
  const isOmni = d.type === 'omni';

  const tmpColor = new THREE.Color(d.color);
  const hsl = { h: 0, s: 0, l: 0 };
  tmpColor.getHSL(hsl);
  let curH = Math.round(hsl.h * 360);
  let curS = Math.round(hsl.s * 100);
  let curL = Math.round(hsl.l * 100);
  const colorOpen = state.expandedColorCards.has(d.id);

  const card = document.createElement('div');
  card.className = `light-card rounded-2xl p-3 space-y-2.5 border ${
    isEmber ? 'bg-orange-950/35 border-orange-400/35' : 'bg-white/5 border-white/10'
  }`;

  card.innerHTML = `
    <div class="ghost-fade flex items-center gap-2">
      <button class="l-swatch-btn w-8 h-8 rounded-xl border-2 border-white/30 shrink-0 shadow-inner transition active:scale-95 relative" style="background:${d.color}" title="Edit Light Color (HSL)">
        <span class="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-black/80 border border-white/30 text-[8px] flex items-center justify-center text-white">${colorOpen ? '−' : '🎨'}</span>
      </button>
      <select class="l-type flex-1 min-w-0 bg-black/50 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-amber-400">
        <option value="omni" ${isOmni ? 'selected' : ''}>Omni (Point)</option>
        <option value="spot" ${isSpot ? 'selected' : ''}>Spot Light</option>
        <option value="directional" ${isDir ? 'selected' : ''}>Directional</option>
        <option value="ember" ${isEmber ? 'selected' : ''}>Ember (Flicker)</option>
      </select>
      <button class="l-delete w-8 h-8 rounded-xl flex items-center justify-center text-gray-400 hover:text-red-400 hover:bg-white/10 shrink-0" title="Delete Light">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
        </svg>
      </button>
    </div>

    <div class="l-hsl-panel ${colorOpen ? '' : 'hidden'} rounded-xl bg-black/35 border border-white/10 p-2.5 space-y-2">
      <div class="slider-row space-y-1">
        <div class="flex justify-between text-[10px]">
          <span class="text-gray-300">Hue</span>
          <span class="l-val-h font-mono text-amber-400">${curH}°</span>
        </div>
        <input type="range" class="l-h hsl-hue-track" min="0" max="360" step="1" value="${curH}" />
      </div>
      <div class="slider-row space-y-1">
        <div class="flex justify-between text-[10px]">
          <span class="text-gray-300">Saturation</span>
          <span class="l-val-s font-mono text-amber-400">${curS}%</span>
        </div>
        <input type="range" class="l-s" min="0" max="100" step="1" value="${curS}" style="background: linear-gradient(to right, hsl(${curH},0%,${curL}%), hsl(${curH},100%,${curL}%))" />
      </div>
      <div class="slider-row space-y-1">
        <div class="flex justify-between text-[10px]">
          <span class="text-gray-300">Lightness</span>
          <span class="l-val-l font-mono text-amber-400">${curL}%</span>
        </div>
        <input type="range" class="l-l" min="5" max="100" step="1" value="${curL}" style="background: linear-gradient(to right, #000, hsl(${curH},${curS}%,50%), #fff)" />
      </div>
    </div>

    <div class="slider-row space-y-1">
      <div class="flex justify-between text-[11px]">
        <span class="text-gray-300">${isEmber ? 'Ember Intensity' : 'Intensity'}</span>
        <span class="l-val-int font-mono text-amber-400">${d.intensity.toFixed(1)}</span>
      </div>
      <input type="range" class="l-int" min="0" max="${isEmber ? 6 : 25}" step="0.1" value="${d.intensity}" />
    </div>

    ${isEmber ? `
      <div class="grid grid-cols-3 gap-2">
        <div class="slider-row space-y-1">
          <div class="flex justify-between text-[10px]"><span class="text-gray-400">X</span><span class="l-val-x font-mono text-amber-400">${d.x.toFixed(2)}</span></div>
          <input type="range" class="l-x" min="-2.2" max="2.2" step="0.01" value="${d.x}" />
        </div>
        <div class="slider-row space-y-1">
          <div class="flex justify-between text-[10px]"><span class="text-gray-400">Y</span><span class="l-val-y font-mono text-amber-400">${d.y.toFixed(2)}</span></div>
          <input type="range" class="l-y" min="-0.2" max="3.0" step="0.01" value="${d.y}" />
        </div>
        <div class="slider-row space-y-1">
          <div class="flex justify-between text-[10px]"><span class="text-gray-400">Z</span><span class="l-val-z font-mono text-amber-400">${d.z.toFixed(2)}</span></div>
          <input type="range" class="l-z" min="-2.2" max="2.2" step="0.01" value="${d.z}" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div class="slider-row space-y-1">
          <div class="flex justify-between text-[11px]"><span class="text-gray-300">Tip Size</span><span class="l-val-size font-mono text-amber-400">${d.bulbSize.toFixed(3)}</span></div>
          <input type="range" class="l-size" min="0.008" max="0.12" step="0.002" value="${d.bulbSize}" />
        </div>
        <div class="slider-row space-y-1">
          <div class="flex justify-between text-[11px]"><span class="text-gray-300">Glow Reach</span><span class="l-val-reach font-mono text-amber-400">${d.distance.toFixed(1)}</span></div>
          <input type="range" class="l-reach" min="0.4" max="6.0" step="0.1" value="${d.distance}" />
        </div>
      </div>
      <div class="ghost-fade flex items-center justify-between gap-2 pt-0.5">
        <button class="l-pick px-2.5 py-1.5 rounded-xl bg-orange-500/25 hover:bg-orange-500/40 border border-orange-400/40 text-orange-200 text-[11px] font-semibold shrink-0 transition">
          🎯 Pick on Model
        </button>
        <button class="l-copy-xyz px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[10px] font-mono text-gray-200 truncate">
          new THREE.Vector3(${d.x.toFixed(2)}, ${d.y.toFixed(2)}, ${d.z.toFixed(2)})
        </button>
      </div>
    ` : `
      <div class="grid grid-cols-2 gap-2.5">
        <div class="slider-row space-y-1">
          <div class="flex justify-between text-[11px]"><span class="text-gray-300">Orbit Angle</span><span class="l-val-ang font-mono text-amber-400">${Math.round(d.angle)}°</span></div>
          <input type="range" class="l-ang" min="0" max="360" step="1" value="${d.angle}" />
        </div>
        <div class="slider-row space-y-1">
          <div class="flex justify-between text-[11px]"><span class="text-gray-300">Elevation</span><span class="l-val-elev font-mono text-amber-400">${Math.round(d.elev)}°</span></div>
          <input type="range" class="l-elev" min="-45" max="89" step="1" value="${d.elev}" />
        </div>
      </div>
      ${isOmni ? `
        <div class="slider-row space-y-1">
          <div class="flex justify-between text-[11px]"><span class="text-gray-300">Distance</span><span class="l-val-dist font-mono text-amber-400">${d.dist.toFixed(1)}</span></div>
          <input type="range" class="l-dist" min="0.5" max="10" step="0.1" value="${d.dist}" />
        </div>
      ` : ''}
      ${isSpot ? `
        <div class="grid grid-cols-2 gap-2.5">
          <div class="slider-row space-y-1">
            <div class="flex justify-between text-[11px]"><span class="text-gray-300">Distance</span><span class="l-val-dist font-mono text-amber-400">${d.dist.toFixed(1)}</span></div>
            <input type="range" class="l-dist" min="0.5" max="10" step="0.1" value="${d.dist}" />
          </div>
          <div class="slider-row space-y-1">
            <div class="flex justify-between text-[11px]"><span class="text-gray-300">Spot Cone</span><span class="l-val-cone font-mono text-amber-400">${Math.round(d.cone)}°</span></div>
            <input type="range" class="l-cone" min="10" max="85" step="1" value="${d.cone}" />
          </div>
        </div>
        <div class="slider-row space-y-1">
          <div class="flex justify-between text-[11px]"><span class="text-gray-300">Aim Height</span><span class="l-val-aim font-mono text-amber-400">${d.aimY.toFixed(1)}</span></div>
          <input type="range" class="l-aim" min="-0.5" max="2.5" step="0.1" value="${d.aimY}" />
        </div>
      ` : ''}
      ${isDir ? `
        <div class="slider-row space-y-1">
          <div class="flex justify-between text-[11px]"><span class="text-gray-300">Aim Height</span><span class="l-val-aim font-mono text-amber-400">${d.aimY.toFixed(1)}</span></div>
          <input type="range" class="l-aim" min="-0.5" max="2.5" step="0.1" value="${d.aimY}" />
        </div>
      ` : ''}
    `}

    <div class="ghost-fade flex items-center justify-between pt-1 text-[11px] text-gray-300">
      <label class="flex items-center gap-1.5 cursor-pointer">
        <input type="checkbox" class="l-shadow accent-amber-500 w-3.5 h-3.5" ${d.castShadow ? 'checked' : ''} />
        <span>Cast Shadow</span>
      </label>
      ${isEmber ? `
        <label class="flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" class="l-flicker accent-orange-500 w-3.5 h-3.5" ${d.flicker ? 'checked' : ''} />
          <span>Flicker</span>
        </label>
      ` : ''}
      ${isOmni || isSpot ? `
        <label class="flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" class="l-bulb accent-amber-500 w-3.5 h-3.5" ${d.showBulb ? 'checked' : ''} />
          <span>Show Bulb</span>
        </label>
      ` : ''}
    </div>
  `;

  const swatchBtn = card.querySelector('.l-swatch-btn');
  const hslPanel = card.querySelector('.l-hsl-panel');
  const hSlider = card.querySelector('.l-h');
  const sSlider = card.querySelector('.l-s');
  const lSlider = card.querySelector('.l-l');

  swatchBtn.addEventListener('click', () => {
    const isHidden = hslPanel.classList.toggle('hidden');
    if (isHidden) state.expandedColorCards.delete(d.id);
    else state.expandedColorCards.add(d.id);
    swatchBtn.querySelector('span').textContent = isHidden ? '🎨' : '−';
  });

  const applyHSL = () => {
    const c = new THREE.Color().setHSL(curH / 360, curS / 100, curL / 100);
    d.color = '#' + c.getHexString();
    swatchBtn.style.background = d.color;
    sSlider.style.background = `linear-gradient(to right, hsl(${curH},0%,${curL}%), hsl(${curH},100%,${curL}%))`;
    lSlider.style.background = `linear-gradient(to right, #000, hsl(${curH},${curS}%,50%), #fff)`;
    syncLightTransform(entry);
  };

  hSlider.addEventListener('input', (e) => {
    curH = parseInt(e.target.value, 10);
    card.querySelector('.l-val-h').textContent = `${curH}°`;
    applyHSL();
  });
  sSlider.addEventListener('input', (e) => {
    curS = parseInt(e.target.value, 10);
    card.querySelector('.l-val-s').textContent = `${curS}%`;
    applyHSL();
  });
  lSlider.addEventListener('input', (e) => {
    curL = parseInt(e.target.value, 10);
    card.querySelector('.l-val-l').textContent = `${curL}%`;
    applyHSL();
  });

  card.querySelector('.l-type').addEventListener('change', (e) => {
    const nextType = e.target.value;
    d.type = nextType;
    if (nextType === 'ember') {
      d.flicker = true;
      d.bulbSize = 0.024;
      d.distance = 2.2;
      if (d.intensity > 6) d.intensity = 1.8;
    } else {
      d.flicker = false;
      d.bulbSize = 0.08;
    }
    createThreeLightObjects(entry);
    renderLightsUI();
  });

  card.querySelector('.l-delete').addEventListener('click', () => {
    state.expandedColorCards.delete(d.id);
    disposeLightEntry(entry);
    state.sceneLights = state.sceneLights.filter((x) => x !== entry);
    renderLightsUI();
  });

  card.querySelector('.l-int').addEventListener('input', (e) => {
    d.intensity = parseFloat(e.target.value);
    card.querySelector('.l-val-int').textContent = d.intensity.toFixed(1);
    syncLightTransform(entry);
  });

  if (isEmber) {
    const updateCopyLabel = () => {
      const btn = card.querySelector('.l-copy-xyz');
      if (btn) btn.textContent = `new THREE.Vector3(${d.x.toFixed(2)}, ${d.y.toFixed(2)}, ${d.z.toFixed(2)})`;
    };
    card.querySelector('.l-x').addEventListener('input', (e) => {
      d.x = parseFloat(e.target.value);
      card.querySelector('.l-val-x').textContent = d.x.toFixed(2);
      updateCopyLabel();
      syncLightTransform(entry);
    });
    card.querySelector('.l-y').addEventListener('input', (e) => {
      d.y = parseFloat(e.target.value);
      card.querySelector('.l-val-y').textContent = d.y.toFixed(2);
      updateCopyLabel();
      syncLightTransform(entry);
    });
    card.querySelector('.l-z').addEventListener('input', (e) => {
      d.z = parseFloat(e.target.value);
      card.querySelector('.l-val-z').textContent = d.z.toFixed(2);
      updateCopyLabel();
      syncLightTransform(entry);
    });
    card.querySelector('.l-size').addEventListener('input', (e) => {
      d.bulbSize = parseFloat(e.target.value);
      card.querySelector('.l-val-size').textContent = d.bulbSize.toFixed(3);
      syncLightTransform(entry);
    });
    card.querySelector('.l-reach').addEventListener('input', (e) => {
      d.distance = parseFloat(e.target.value);
      card.querySelector('.l-val-reach').textContent = d.distance.toFixed(1);
      syncLightTransform(entry);
    });
    card.querySelector('.l-flicker').addEventListener('change', (e) => {
      d.flicker = e.target.checked;
      if (!d.flicker && entry.lightObj) entry.lightObj.intensity = d.intensity;
    });
    card.querySelector('.l-pick').addEventListener('click', () => startSurfacePick(d.id));
    card.querySelector('.l-copy-xyz').addEventListener('click', () => {
      copyTextFallback(`new THREE.Vector3(${d.x.toFixed(3)}, ${d.y.toFixed(3)}, ${d.z.toFixed(3)})`);
    });
  } else {
    card.querySelector('.l-ang').addEventListener('input', (e) => {
      d.angle = parseFloat(e.target.value);
      card.querySelector('.l-val-ang').textContent = `${Math.round(d.angle)}°`;
      syncLightTransform(entry);
    });
    card.querySelector('.l-elev').addEventListener('input', (e) => {
      d.elev = parseFloat(e.target.value);
      card.querySelector('.l-val-elev').textContent = `${Math.round(d.elev)}°`;
      syncLightTransform(entry);
    });
    const distEl = card.querySelector('.l-dist');
    if (distEl) {
      distEl.addEventListener('input', (e) => {
        d.dist = parseFloat(e.target.value);
        card.querySelector('.l-val-dist').textContent = d.dist.toFixed(1);
        syncLightTransform(entry);
      });
    }
    const coneEl = card.querySelector('.l-cone');
    if (coneEl) {
      coneEl.addEventListener('input', (e) => {
        d.cone = parseFloat(e.target.value);
        card.querySelector('.l-val-cone').textContent = `${Math.round(d.cone)}°`;
        syncLightTransform(entry);
      });
    }
    const aimEl = card.querySelector('.l-aim');
    if (aimEl) {
      aimEl.addEventListener('input', (e) => {
        d.aimY = parseFloat(e.target.value);
        card.querySelector('.l-val-aim').textContent = d.aimY.toFixed(1);
        syncLightTransform(entry);
      });
    }
  }

  card.querySelector('.l-shadow').addEventListener('change', (e) => {
    d.castShadow = e.target.checked;
    syncLightTransform(entry);
  });

  const bulbEl = card.querySelector('.l-bulb');
  if (bulbEl) {
    bulbEl.addEventListener('change', (e) => {
      d.showBulb = e.target.checked;
      syncLightTransform(entry);
    });
  }

  return card;
}

export function renderLightsUI() {
  const list = document.getElementById('lights-list');
  document.getElementById('lights-count-badge').textContent = `(${state.sceneLights.length})`;
  list.innerHTML = '';

  if (state.sceneLights.length === 0) {
    list.innerHTML = `
      <div class="ghost-fade rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-gray-400">
        No active lights.<br/>Tap <span class="text-amber-300 font-semibold">+ Add Light</span> or <span class="text-orange-300 font-semibold">+ Ember</span> above.
      </div>
    `;
    return;
  }

  state.sceneLights.forEach((entry) => list.appendChild(createLightCard(entry)));
}

export function styleTargetBtn(btn, isOn) {
  btn.className = `px-2 py-1.5 rounded-full flex flex-col items-center justify-center border active:scale-95 transition ${
    isOn
      ? 'bg-amber-500/25 text-amber-300 border-amber-400/40'
      : 'text-gray-400 hover:text-white hover:bg-white/10 border-transparent'
  }`;
}

export function syncSpinDirUI() {
  const btnDir = document.getElementById('btn-spin-dir');
  const lblDir = document.getElementById('label-spin-dir');
  if (!btnDir || !lblDir) return;
  const dir = DIR_CYCLE[state.spinDirIdx];
  if (dir === 1) {
    lblDir.textContent = '▶';
    btnDir.className = 'px-2.5 py-2 rounded-full flex items-center justify-center gap-1 bg-amber-500/25 text-amber-300 border border-amber-400/40 text-[10px] font-bold active:scale-95 transition min-w-[44px]';
  } else if (dir === -1) {
    lblDir.textContent = '◀';
    btnDir.className = 'px-2.5 py-2 rounded-full flex items-center justify-center gap-1 bg-amber-500/25 text-amber-300 border border-amber-400/40 text-[10px] font-bold active:scale-95 transition min-w-[44px]';
  } else {
    lblDir.textContent = 'Off';
    btnDir.className = 'px-2.5 py-2 rounded-full flex items-center justify-center gap-1 text-gray-400 hover:text-white hover:bg-white/10 border border-transparent text-[10px] font-bold active:scale-95 transition min-w-[44px]';
  }
}

export function setupUIEvents() {
  const fileInput = document.getElementById('file-input');
  const hdriInput = document.getElementById('hdri-input');
  const cogBtn = document.getElementById('btn-settings-cog');
  const popover = document.getElementById('settings-popover');

  const closePopover = () => popover.classList.add('hidden');

  cogBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    popover.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!popover.classList.contains('hidden') && !popover.contains(e.target) && !cogBtn.contains(e.target)) {
      closePopover();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePopover();
  });

  document.getElementById('btn-copy-link').addEventListener('click', () => {
    closePopover();
    copyShareLink();
  });

  document.getElementById('btn-load-glb').addEventListener('click', () => {
    closePopover();
    fileInput.click();
  });
  document.getElementById('btn-upload-hdri').addEventListener('click', () => hdriInput.click());

  fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      loadLocalGLB(e.target.files[0], showToast);
      fileInput.value = '';
    }
  });
  hdriInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      loadCustomHDRI(e.target.files[0], showToast);
      hdriInput.value = '';
    }
  });

  // Drag & Drop (still supported if user drops a local file)
  const dropZone = document.getElementById('drop-zone');
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    dropZone.classList.remove('hidden');
  });
  window.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragDepth--;
    if (dragDepth <= 0) {
      dragDepth = 0;
      dropZone.classList.add('hidden');
    }
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropZone.classList.add('hidden');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext === 'hdr' || ext === 'exr') loadCustomHDRI(file, showToast);
    else loadLocalGLB(file, showToast);
  });

  // Studio Overlay Open / Close / Tabs
  const overlay = document.getElementById('studio-overlay');
  document.getElementById('btn-open-studio').addEventListener('click', () => overlay.classList.toggle('hidden'));
  document.getElementById('btn-close-studio').addEventListener('click', () => overlay.classList.add('hidden'));
  document.getElementById('btn-cancel-pick').addEventListener('click', () => {
    cancelSurfacePick();
    overlay.classList.remove('hidden');
  });

  document.querySelectorAll('.studio-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.studio-tab-btn').forEach((b) => {
        const active = b.dataset.tab === target;
        b.className = `studio-tab-btn py-1.5 rounded-xl text-[11px] font-semibold transition ${
          active ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40' : 'text-gray-400 hover:text-white'
        }`;
      });
      document.getElementById('tab-presets').classList.toggle('hidden', target !== 'presets');
      document.getElementById('tab-lights').classList.toggle('hidden', target !== 'lights');
      document.getElementById('tab-stage').classList.toggle('hidden', target !== 'stage');
      document.getElementById('tab-postfx').classList.toggle('hidden', target !== 'postfx');
    });
  });

  // Auto-Ghost Overlay while dragging ANY range slider
  let activeRow = null;
  const startScrub = (e) => {
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'range') {
      activeRow = e.target.closest('.slider-row');
      if (activeRow) activeRow.classList.add('active-slider-row');
      document.body.classList.add('scrubbing');
    }
  };
  const endScrub = () => {
    if (activeRow) {
      activeRow.classList.remove('active-slider-row');
      activeRow = null;
    }
    document.body.classList.remove('scrubbing');
  };
  overlay.addEventListener('pointerdown', startScrub, true);
  window.addEventListener('pointerup', endScrub);
  window.addEventListener('pointercancel', endScrub);

  // Rig Rotation, Gyro & Speeds
  document.getElementById('slider-rig-rot').addEventListener('input', (e) => {
    const deg = parseFloat(e.target.value);
    state.lightRigGroup.rotation.y = THREE.MathUtils.degToRad(deg);
    document.getElementById('val-rig-rot').textContent = `${Math.round(deg)}°`;
  });
  document.getElementById('chk-gyro').addEventListener('change', (e) => toggleGyro(e.target.checked, showToast));

  document.getElementById('chk-indiv-speeds').addEventListener('change', (e) => {
    state.individualSpeeds = e.target.checked;
    document.getElementById('speed-unified-wrap').classList.toggle('hidden', state.individualSpeeds);
    document.getElementById('speed-indiv-wrap').classList.toggle('hidden', !state.individualSpeeds);
  });
  document.getElementById('slider-speed-all').addEventListener('input', (e) => {
    state.speedAll = parseFloat(e.target.value);
    document.getElementById('val-speed-all').textContent = `${state.speedAll.toFixed(2)}×`;
  });
  document.getElementById('slider-speed-cam').addEventListener('input', (e) => {
    state.speedCam = parseFloat(e.target.value);
    document.getElementById('val-speed-cam').textContent = `${state.speedCam.toFixed(2)}×`;
  });
  document.getElementById('slider-speed-obj').addEventListener('input', (e) => {
    state.speedObj = parseFloat(e.target.value);
    document.getElementById('val-speed-obj').textContent = `${state.speedObj.toFixed(2)}×`;
  });
  document.getElementById('slider-speed-rig').addEventListener('input', (e) => {
    state.speedRig = parseFloat(e.target.value);
    document.getElementById('val-speed-rig').textContent = `${state.speedRig.toFixed(2)}×`;
  });

  // Save Custom Preset
  document.getElementById('btn-save-preset').addEventListener('click', () => {
    const input = document.getElementById('input-preset-name');
    const name = (input.value || '').trim();
    if (!name) {
      showToast('Enter a preset name first');
      return;
    }
    const swatches = state.sceneLights.slice(0, 3).map((e) => e.data.color);
    while (swatches.length < 3) swatches.push(state.currentBgHex);

    const newPreset = {
      id: 'custom_' + Date.now(),
      name,
      desc: `${state.sceneLights.length} custom lights`,
      isCustom: true,
      swatches,
      bg: state.currentBgHex,
      stage: state.currentStageId,
      particles: state.currentParticles,
      envFill: Number(state.envFillValue.toFixed(3)),
      exposure: Number(state.renderer.toneMappingExposure.toFixed(2)),
      bloomStr: Number(state.bloomPass.strength.toFixed(2)),
      bloomThr: Number(state.bloomPass.threshold.toFixed(2)),
      contrast: Number(state.contrastValue.toFixed(2)),
      saturation: Number(state.saturationValue.toFixed(2)),
      rigRot: Math.round(((THREE.MathUtils.radToDeg(state.lightRigGroup.rotation.y) % 360) + 360) % 360),
      lights: state.sceneLights.map((e) => ({ ...e.data }))
    };

    const custom = loadCustomPresets();
    custom.push(newPreset);
    saveCustomPresets(custom, showToast);
    state.currentPresetId = newPreset.id;
    document.getElementById('active-preset-label').textContent = newPreset.name;
    input.value = '';
    renderPresetsUI();
    showToast(`Saved "${name}"`);
  });

  // Add Light / Ember
  document.getElementById('btn-add-light').addEventListener('click', () => {
    addLightToScene({
      type: 'omni',
      color: '#ffddaa',
      intensity: 5.0,
      angle: Math.round(Math.random() * 360),
      elev: 30,
      dist: 3.2,
      castShadow: true
    });
    renderLightsUI();
    showToast('Added Omni Light');
  });
  document.getElementById('btn-add-ember').addEventListener('click', () => {
    addLightToScene({
      type: 'ember',
      color: '#ff4b14',
      intensity: 1.8,
      x: 0.35,
      y: 1.4,
      z: 0.4,
      distance: 2.2,
      bulbSize: 0.024,
      flicker: true,
      castShadow: true
    });
    renderLightsUI();
    showToast('Added Ember Light');
  });

  // Stage Tint, Roughness, Particles & HDRI Controls
  document.querySelectorAll('.stage-tint-swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.stageTintHex = btn.dataset.tint;
      document.getElementById('input-stage-tint').value = state.stageTintHex;
      updateStageMaterialProps();
    });
  });
  document.getElementById('input-stage-tint').addEventListener('input', (e) => {
    state.stageTintHex = e.target.value;
    updateStageMaterialProps();
  });
  document.getElementById('slider-stage-rough').addEventListener('input', (e) => {
    state.stageRoughness = parseFloat(e.target.value);
    document.getElementById('val-stage-rough').textContent = state.stageRoughness.toFixed(2);
    updateStageMaterialProps();
  });

  document.querySelectorAll('.particle-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      setParticles(btn.dataset.particles);
      showToast(`Particles: ${btn.textContent}`);
    });
  });

  document.getElementById('chk-hdri-bg').addEventListener('change', (e) => {
    state.showHdriBackdrop = e.target.checked;
    syncBackdropMode();
  });
  document.getElementById('slider-hdri-blur').addEventListener('input', (e) => {
    state.hdriBlur = parseFloat(e.target.value);
    document.getElementById('val-hdri-blur').textContent = state.hdriBlur.toFixed(2);
    syncBackdropMode();
  });
  document.getElementById('slider-hdri-rot').addEventListener('input', (e) => {
    state.hdriRotDeg = parseFloat(e.target.value);
    document.getElementById('val-hdri-rot').textContent = `${Math.round(state.hdriRotDeg)}°`;
    syncBackdropMode();
  });

  // Post-FX Sliders
  document.getElementById('slider-exposure').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    state.renderer.toneMappingExposure = v;
    document.getElementById('val-exposure').textContent = v.toFixed(2);
  });
  document.getElementById('slider-env-fill').addEventListener('input', (e) => {
    state.envFillValue = sliderToEnv(parseFloat(e.target.value));
    state.scene.environmentIntensity = state.envFillValue;
    document.getElementById('val-env-fill').textContent = state.envFillValue.toFixed(3);
  });
  document.getElementById('slider-roughness').addEventListener('input', (e) => {
    state.roughnessBias = parseFloat(e.target.value);
    document.getElementById('val-roughness').textContent = (state.roughnessBias > 0 ? '+' : '') + state.roughnessBias.toFixed(2);
    applyRoughnessBias();
  });
  document.getElementById('chk-postfx').addEventListener('change', (e) => {
    state.postFxEnabled = e.target.checked;
  });
  document.getElementById('slider-contrast').addEventListener('input', (e) => {
    state.contrastValue = parseFloat(e.target.value);
    state.colorGradePass.uniforms.uContrast.value = state.contrastValue;
    document.getElementById('val-contrast').textContent = state.contrastValue.toFixed(2);
  });
  document.getElementById('slider-saturation').addEventListener('input', (e) => {
    state.saturationValue = parseFloat(e.target.value);
    state.colorGradePass.uniforms.uSaturation.value = state.saturationValue;
    document.getElementById('val-saturation').textContent = state.saturationValue.toFixed(2);
  });
  document.getElementById('slider-bloom-str').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    state.bloomPass.strength = v;
    document.getElementById('val-bloom-str').textContent = v.toFixed(2);
  });
  document.getElementById('slider-bloom-thr').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    state.bloomPass.threshold = v;
    document.getElementById('val-bloom-thr').textContent = v.toFixed(2);
  });
  document.getElementById('chk-shadows').addEventListener('change', (e) => {
    state.shadowsEnabled = e.target.checked;
    state.renderer.shadowMap.enabled = state.shadowsEnabled;
    state.sceneLights.forEach(syncLightTransform);
  });
  document.getElementById('btn-reset-cam-inner').addEventListener('click', () => {
    frameCameraToObject(state.loadedModelGroup);
    showToast('Camera reset');
  });

  // Bottom Dock: 3 Target Toggles (Cam, Obj, Rig) + 1 Direction Toggle
  const btnCam = document.getElementById('btn-target-cam');
  const btnObj = document.getElementById('btn-target-obj');
  const btnRig = document.getElementById('btn-target-rig');
  const btnDir = document.getElementById('btn-spin-dir');

  const announceTargets = () => {
    const active = [];
    if (state.targetCam) active.push('Cam');
    if (state.targetObj) active.push('Obj');
    if (state.targetRig) active.push('Rig');
    showToast(active.length ? `Rotate Target: ${active.join(' + ')}` : 'Rotate Target: None');
  };

  btnCam.addEventListener('click', () => {
    state.targetCam = !state.targetCam;
    state.controls.enableRotate = state.targetCam;
    styleTargetBtn(btnCam, state.targetCam);
    announceTargets();
  });
  btnObj.addEventListener('click', () => {
    state.targetObj = !state.targetObj;
    styleTargetBtn(btnObj, state.targetObj);
    announceTargets();
  });
  btnRig.addEventListener('click', () => {
    state.targetRig = !state.targetRig;
    styleTargetBtn(btnRig, state.targetRig);
    announceTargets();
  });

  btnDir.addEventListener('click', () => {
    state.spinDirIdx = (state.spinDirIdx + 1) % DIR_CYCLE.length;
    syncSpinDirUI();
    const dir = DIR_CYCLE[state.spinDirIdx];
    if (dir === 1) showToast('Auto-Spin: Right ▶');
    else if (dir === -1) showToast('Auto-Spin: Left ◀');
    else showToast('Auto-Spin: Off');
  });

  // Loop Animation Toggle (inside Settings Cog Popover)
  const btnLoop = document.getElementById('btn-loop-anim');
  const loopPill = document.getElementById('loop-anim-pill');
  btnLoop.addEventListener('click', () => {
    state.animLoopEnabled = !state.animLoopEnabled;
    if (loopPill) {
      loopPill.textContent = state.animLoopEnabled ? 'ON' : 'OFF';
      loopPill.className = state.animLoopEnabled
        ? 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-300 border border-amber-400/40'
        : 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-gray-400 border border-white/10';
    }
    if (state.currentAction) {
      state.currentAction.clampWhenFinished = !state.animLoopEnabled;
      state.currentAction.setLoop(state.animLoopEnabled ? THREE.LoopRepeat : THREE.LoopOnce, state.animLoopEnabled ? Infinity : 1);
      if (state.animLoopEnabled && state.animFinished) replayCurrentAnimation(showToast);
    }
    showToast(`Animation Loop: ${state.animLoopEnabled ? 'ON' : 'OFF (hold last frame)'}`);
  });

  // High-Res Render Modal (triggered from Settings Cog Popover)
  document.getElementById('btn-hi-res').addEventListener('click', () => {
    closePopover();
    captureHighResRender(showToast);
  });
  document.getElementById('btn-close-render').addEventListener('click', () => {
    document.getElementById('render-modal').classList.add('hidden');
  });
  document.getElementById('btn-download-render').addEventListener('click', () => {
    if (!state.lastRenderBlobUrl) return;
    const a = document.createElement('a');
    a.href = state.lastRenderBlobUrl;
    a.download = `${document.getElementById('model-title').textContent || 'studio-render'}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  });
  document.getElementById('btn-share-render').addEventListener('click', async () => {
    if (!state.lastRenderBlob) return;
    const fileName = `${document.getElementById('model-title').textContent || 'studio-render'}.png`;
    const file = new File([state.lastRenderBlob], fileName, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
      } catch {}
    } else {
      showToast('Open in Chrome/Safari to share or save');
    }
  });

  // Clean View Toggle + Restore Button
  document.getElementById('btn-hide-ui').addEventListener('click', () => {
    closePopover();
    document.body.classList.add('clean-view');
  });
  document.getElementById('btn-restore-ui').addEventListener('click', () => document.body.classList.remove('clean-view'));
}
