import { STORAGE_KEY } from './state.js';

export const BUILTIN_PRESETS = [
  {
    id: 'sunrise',
    name: 'Soft Sunrise',
    desc: 'Peach dawn & cool lavender fill',
    swatches: ['#ffaa78', '#9ea4e8', '#2a2230'],
    bg: '#1c1822',
    envFill: 0.16,
    exposure: 1.05,
    bloomStr: 0.35,
    bloomThr: 1.05,
    contrast: 1.04,
    saturation: 1.08,
    rigRot: 0,
    lights: [
      { type: 'directional', color: '#ffb07c', intensity: 3.4, angle: 42, elev: 14, aimY: 0.9, castShadow: true },
      { type: 'directional', color: '#9ea4e8', intensity: 0.95, angle: 225, elev: 38, aimY: 1.0, castShadow: false }
    ]
  },
  {
    id: 'diorama',
    name: 'Winter Diorama',
    desc: 'Warm raking sun & cool snow fill',
    swatches: ['#ffdfb0', '#8bbcff', '#b8b0a8'],
    bg: '#b8b0a8',
    envFill: 0.34,
    exposure: 0.98,
    bloomStr: 0.22,
    bloomThr: 1.1,
    contrast: 1.02,
    saturation: 1.0,
    rigRot: 0,
    lights: [
      { type: 'directional', color: '#ffdfb0', intensity: 3.2, angle: 50, elev: 24, aimY: 0.8, castShadow: true },
      { type: 'directional', color: '#9ec5ff', intensity: 1.15, angle: 230, elev: 52, aimY: 0.8, castShadow: false }
    ]
  },
  {
    id: 'midday',
    name: 'Midday Sun',
    desc: 'Crisp high daylight',
    swatches: ['#fff9eb', '#a6d1ff', '#2c3645'],
    bg: '#232c3a',
    envFill: 0.38,
    exposure: 1.0,
    bloomStr: 0.18,
    bloomThr: 1.15,
    contrast: 1.05,
    saturation: 1.0,
    rigRot: 0,
    lights: [
      { type: 'directional', color: '#fff7e6', intensity: 3.8, angle: 35, elev: 68, aimY: 0.9, castShadow: true },
      { type: 'directional', color: '#a8d0ff', intensity: 0.85, angle: 215, elev: 25, aimY: 0.9, castShadow: false }
    ]
  },
  {
    id: 'golden',
    name: 'Golden Hour',
    desc: 'Low amber sun & violet shadow',
    swatches: ['#ff9e3d', '#58488a', '#1b141c'],
    bg: '#161118',
    envFill: 0.12,
    exposure: 1.08,
    bloomStr: 0.45,
    bloomThr: 1.0,
    contrast: 1.1,
    saturation: 1.12,
    rigRot: 0,
    lights: [
      { type: 'directional', color: '#ff9436', intensity: 4.5, angle: 65, elev: 12, aimY: 0.9, castShadow: true },
      { type: 'directional', color: '#6b63b5', intensity: 1.1, angle: 245, elev: 42, aimY: 1.0, castShadow: false }
    ]
  },
  {
    id: 'sunset',
    name: 'Crimson Sunset',
    desc: 'Deep red horizon & indigo sky',
    swatches: ['#ff4f38', '#3c4f99', '#120c14'],
    bg: '#110b13',
    envFill: 0.08,
    exposure: 1.12,
    bloomStr: 0.52,
    bloomThr: 0.95,
    contrast: 1.15,
    saturation: 1.15,
    rigRot: 0,
    lights: [
      { type: 'directional', color: '#ff4830', intensity: 4.8, angle: 78, elev: 8, aimY: 0.9, castShadow: true },
      { type: 'spot', color: '#4c66c4', intensity: 4.2, angle: 258, elev: 48, dist: 4.5, cone: 55, aimY: 1.0, castShadow: false }
    ]
  },
  {
    id: 'midnight',
    name: 'Midnight Moon',
    desc: 'Cold silver moonlight',
    swatches: ['#7aa7ff', '#1d2b4a', '#080c14'],
    bg: '#080c15',
    envFill: 0.04,
    exposure: 1.1,
    bloomStr: 0.42,
    bloomThr: 1.02,
    contrast: 1.12,
    saturation: 0.9,
    rigRot: 0,
    lights: [
      { type: 'directional', color: '#7ea8ff', intensity: 2.6, angle: 130, elev: 44, aimY: 1.0, castShadow: true },
      { type: 'spot', color: '#b4ceff', intensity: 3.5, angle: 315, elev: 28, dist: 4.2, cone: 48, aimY: 1.1, castShadow: false }
    ]
  },
  {
    id: 'ember',
    name: 'Nocturne Ember',
    desc: 'Dark silhouette + flickering ember',
    swatches: ['#ff4a14', '#4d79ff', '#06070c'],
    bg: '#06070c',
    envFill: 0.02,
    exposure: 1.12,
    bloomStr: 0.72,
    bloomThr: 1.05,
    contrast: 1.14,
    saturation: 1.08,
    rigRot: 0,
    lights: [
      { type: 'ember', color: '#ff4b14', intensity: 1.8, x: 0.36, y: 1.48, z: 0.42, distance: 2.2, bulbSize: 0.024, flicker: true, castShadow: true },
      { type: 'directional', color: '#5b8cff', intensity: 1.4, angle: 210, elev: 36, aimY: 1.1, castShadow: false }
    ]
  },
  {
    id: 'studio3',
    name: '3-Point Studio',
    desc: 'Key, cool fill & warm back rim',
    swatches: ['#fff3e0', '#b8d4ff', '#ffcf99'],
    bg: '#161920',
    envFill: 0.14,
    exposure: 1.0,
    bloomStr: 0.25,
    bloomThr: 1.05,
    contrast: 1.06,
    saturation: 1.0,
    rigRot: 0,
    lights: [
      { type: 'spot', color: '#fff2df', intensity: 11.0, angle: 40, elev: 35, dist: 4.5, cone: 46, aimY: 1.0, castShadow: true },
      { type: 'omni', color: '#b4d2ff', intensity: 3.5, angle: 305, elev: 20, dist: 3.8, castShadow: false },
      { type: 'directional', color: '#ffd9a8', intensity: 2.2, angle: 195, elev: 32, aimY: 1.2, castShadow: false }
    ]
  },
  {
    id: 'noir',
    name: 'Chiaroscuro Noir',
    desc: 'Single hard overhead spotlight',
    swatches: ['#ffffff', '#444444', '#050507'],
    bg: '#050507',
    envFill: 0.01,
    exposure: 1.1,
    bloomStr: 0.32,
    bloomThr: 1.05,
    contrast: 1.32,
    saturation: 0.15,
    rigRot: 0,
    lights: [
      { type: 'spot', color: '#fff8ec', intensity: 16.0, angle: 25, elev: 62, dist: 4.0, cone: 34, aimY: 1.0, castShadow: true }
    ]
  },
  {
    id: 'cyber',
    name: 'Cyber Rim',
    desc: 'Opposing magenta & cyan rims',
    swatches: ['#ff2a85', '#00e5ff', '#090714'],
    bg: '#080612',
    envFill: 0.03,
    exposure: 1.08,
    bloomStr: 0.65,
    bloomThr: 0.95,
    contrast: 1.15,
    saturation: 1.2,
    rigRot: 0,
    lights: [
      { type: 'spot', color: '#ff2a85', intensity: 12.0, angle: 110, elev: 24, dist: 3.6, cone: 52, aimY: 1.0, castShadow: true },
      { type: 'spot', color: '#00e5ff', intensity: 12.0, angle: 285, elev: 24, dist: 3.6, cone: 52, aimY: 1.0, castShadow: true }
    ]
  },
  {
    id: 'neon_tri',
    name: 'Neon Tri-Light',
    desc: 'Yellow omni, blue spot, pink key',
    swatches: ['#ffee00', '#5599ff', '#ff66cc'],
    bg: '#090b12',
    envFill: 0.02,
    exposure: 1.05,
    bloomStr: 0.48,
    bloomThr: 1.0,
    contrast: 1.12,
    saturation: 1.12,
    rigRot: 0,
    lights: [
      { type: 'omni', color: '#ffee00', intensity: 6.6, angle: 189, elev: -9, dist: 1.2, castShadow: true, showBulb: false },
      { type: 'spot', color: '#5599ff', intensity: 2.0, angle: 347, elev: 74, dist: 2.8, cone: 58, aimY: 0.9, castShadow: true, showBulb: false },
      { type: 'directional', color: '#ff66cc', intensity: 7.6, angle: 135, elev: 51, aimY: 0.9, castShadow: true }
    ]
  },
  {
    id: 'zero',
    name: 'Zero Lights',
    desc: 'Pitch black canvas — build your own',
    swatches: ['#111111', '#1c1c1c', '#000000'],
    bg: '#050609',
    envFill: 0.0,
    exposure: 1.0,
    bloomStr: 0.45,
    bloomThr: 1.05,
    contrast: 1.0,
    saturation: 1.0,
    rigRot: 0,
    lights: []
  }
];

export const STAGE_DEFS = [
  { id: 'none', name: 'None (Shadow)', desc: 'Subtle ground shadow' },
  { id: 'cyclorama', name: 'Studio Cyclorama', desc: 'Curved L-sweep backdrop' },
  { id: 'wetfloor', name: 'Wet Glossy Floor', desc: 'Reflective clearcoat disc' },
  { id: 'pedestal', name: 'Museum Pedestal', desc: 'Matte stone + brass bevel' },
  { id: 'snowy', name: 'Snowy Diorama', desc: 'Rocky rim + snow cap' }
];

export function loadCustomPresets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomPresets(list, onError) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    if (onError) onError('Could not save to storage');
  }
}

export function getAllPresets() {
  return [...BUILTIN_PRESETS, ...loadCustomPresets()];
}

export function getTimeOfDayPresetId() {
  const now = new Date();
  const h = now.getHours() + now.getMinutes() / 60;
  if (h >= 5 && h < 9) return 'sunrise';
  if (h >= 9 && h < 12) return 'diorama';
  if (h >= 12 && h < 16) return 'midday';
  if (h >= 16 && h < 18.5) return 'golden';
  if (h >= 18.5 && h < 20.5) return 'sunset';
  return 'midnight';
}
