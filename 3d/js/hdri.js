import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { state } from './state.js';

export const HDRI_DEFS = [
  { id: 'brown_photostudio_02', name: 'Brown Photo Studio', file: 'hdr/brown_photostudio_02_2k.hdr' },
  { id: 'ferndale_studio_06', name: 'Ferndale Studio 06', file: 'hdr/ferndale_studio_06_2k.hdr' },
  { id: 'ferndale_studio_12', name: 'Ferndale Studio 12', file: 'hdr/ferndale_studio_12_2k.hdr' },
  { id: 'bellapais_abbey_cloister', name: 'Bellapais Abbey', file: 'hdr/bellapais_abbey_cloister_2k.hdr' },
  { id: 'ladybrand_heritage_house', name: 'Heritage House', file: 'hdr/ladybrand_heritage_house_2k.hdr' },
  { id: 'symmetrical_garden_02', name: 'Symmetrical Garden', file: 'hdr/symmetrical_garden_02_2k.hdr' }
];

const pmremCache = new Map();
let customEnvRT = null;
let loadToken = 0;

export function syncBackdropMode() {
  if (state.showHdriBackdrop && state.currentEnvRT) {
    state.scene.background = state.currentEnvRT.texture;
    state.scene.backgroundBlurriness = state.hdriBlur;
  } else {
    state.scene.background = new THREE.Color(state.currentBgHex);
  }
  const rad = THREE.MathUtils.degToRad(state.hdriRotDeg);
  if (state.scene.environmentRotation) state.scene.environmentRotation.y = rad;
  if (state.scene.backgroundRotation) state.scene.backgroundRotation.y = rad;
}

export function applyEnvTexture(rt, label, id) {
  state.currentEnvRT = rt;
  state.currentHdriId = id;
  state.scene.environment = rt.texture;
  state.scene.environmentIntensity = state.envFillValue;
  syncBackdropMode();

  const nameEl = document.getElementById('hdri-active-name');
  if (nameEl) nameEl.textContent = label;

  document.querySelectorAll('.hdri-btn').forEach((btn) => {
    const active = btn.dataset.hdri === id;
    btn.className = `hdri-btn py-1.5 px-2 rounded-xl text-[11px] font-medium border transition text-left truncate ${
      active ? 'bg-amber-500/20 text-amber-300 border-amber-400/40' : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10'
    }`;
  });
}

export function renderHdriUI(onToast) {
  const grid = document.getElementById('hdri-grid');
  if (!grid) return;
  grid.innerHTML = '';
  HDRI_DEFS.forEach((def) => {
    const active = def.id === state.currentHdriId;
    const btn = document.createElement('button');
    btn.dataset.hdri = def.id;
    btn.className = `hdri-btn py-1.5 px-2 rounded-xl text-[11px] font-medium border transition text-left truncate ${
      active ? 'bg-amber-500/20 text-amber-300 border-amber-400/40' : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10'
    }`;
    btn.textContent = def.name;
    btn.addEventListener('click', () => loadBuiltinHDRI(def.id, true, onToast));
    grid.appendChild(btn);
  });
}

export function loadBuiltinHDRI(id, notify = true, onToast) {
  const def = HDRI_DEFS.find((d) => d.id === id) || HDRI_DEFS[0];
  const token = ++loadToken;

  if (pmremCache.has(def.id)) {
    applyEnvTexture(pmremCache.get(def.id), def.name, def.id);
    if (notify && onToast) onToast(`HDRI: ${def.name}`);
    return;
  }

  const loadingEl = document.getElementById('loading-overlay');
  const loadingTextEl = document.getElementById('loading-text');
  if (notify && loadingEl && loadingTextEl) {
    loadingTextEl.textContent = `Loading ${def.name}...`;
    loadingEl.classList.remove('hidden');
  }

  const loader = new RGBELoader();
  loader.load(
    def.file,
    (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const rt = state.pmremGenerator.fromEquirectangular(tex);
      tex.dispose();
      pmremCache.set(def.id, rt);

      if (notify && loadingEl) loadingEl.classList.add('hidden');
      if (token !== loadToken) return;

      applyEnvTexture(rt, def.name, def.id);
      if (notify && onToast) onToast(`HDRI: ${def.name}`);
    },
    undefined,
    (err) => {
      if (notify && loadingEl) loadingEl.classList.add('hidden');
      console.error(`Failed to load HDRI ${def.file}:`, err);
      if (notify && onToast) onToast(`Failed to load ${def.name}`);
    }
  );
}

export function loadCustomHDRI(file, onToast) {
  if (!file) return;
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const loadingEl = document.getElementById('loading-overlay');
  document.getElementById('loading-text').textContent = `Processing ${file.name}...`;
  loadingEl.classList.remove('hidden');

  const token = ++loadToken;
  const url = URL.createObjectURL(file);
  const loader = ext === 'exr' ? new EXRLoader() : new RGBELoader();
  loader.load(
    url,
    (tex) => {
      URL.revokeObjectURL(url);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const rt = state.pmremGenerator.fromEquirectangular(tex);
      tex.dispose();

      if (customEnvRT) customEnvRT.dispose();
      customEnvRT = rt;

      loadingEl.classList.add('hidden');
      if (token !== loadToken) return;

      applyEnvTexture(rt, file.name, 'custom');
      if (onToast) onToast(`Loaded HDRI: ${file.name}`);
    },
    undefined,
    (err) => {
      URL.revokeObjectURL(url);
      loadingEl.classList.add('hidden');
      console.error(err);
      if (onToast) onToast('Failed to load HDR/EXR');
    }
  );
}
