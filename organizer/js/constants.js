// Pure-JS constants & built-in libraries (no DOM or Three.js imports)

export const STOCK_PRESETS = [
  { id: 'A4', name: 'A4 Sheet', widthMm: 297, heightMm: 210, description: 'Standard ISO A4' },
  { id: 'A5', name: 'A5 Sheet', widthMm: 210, heightMm: 148, description: 'Half A4' },
  { id: 'A6', name: 'A6 Sheet', widthMm: 148, heightMm: 105, description: 'Quarter A4' },
  { id: '300x200', name: '300 × 200', widthMm: 300, heightMm: 200, description: 'Craft acrylic sheet' },
  { id: '200x200', name: '200 × 200', widthMm: 200, heightMm: 200, description: 'Square craft sheet' },
  { id: '300x300', name: '300 × 300', widthMm: 300, heightMm: 300, description: 'Large square sheet' }
];

export const DEFAULT_MATERIALS = [
  {
    id: 'acrylic-clear-3',
    name: 'Clear Plexiglass 3mm',
    shortName: 'Clear 3mm',
    type: 'acrylic-clear',
    thicknessMm: 3.0,
    color: '#d9f4ff',
    edgeColor: '#67e8f9',
    opacity: 0.34,
    roughness: 0.08,
    ior: 1.49
  },
  {
    id: 'acrylic-frosted-3',
    name: 'Frosted Acrylic 3mm',
    shortName: 'Frosted 3mm',
    type: 'acrylic-frosted',
    thicknessMm: 3.0,
    color: '#e2e8f0',
    edgeColor: '#f1f5f9',
    opacity: 0.64,
    roughness: 0.55,
    ior: 1.49
  },
  {
    id: 'acrylic-smoked-3',
    name: 'Smoked Acrylic 3mm',
    shortName: 'Smoked 3mm',
    type: 'acrylic-smoked',
    thicknessMm: 3.0,
    color: '#334155',
    edgeColor: '#94a3b8',
    opacity: 0.58,
    roughness: 0.12,
    ior: 1.49
  },
  {
    id: 'acrylic-clear-4',
    name: 'Clear Plexiglass 4mm',
    shortName: 'Clear 4mm',
    type: 'acrylic-clear',
    thicknessMm: 4.0,
    color: '#bae6fd',
    edgeColor: '#38bdf8',
    opacity: 0.38,
    roughness: 0.08,
    ior: 1.49
  },
  {
    id: 'mdf-3',
    name: 'MDF Board 3mm',
    shortName: 'MDF 3mm',
    type: 'matte',
    thicknessMm: 3.0,
    color: '#c89b6e',
    edgeColor: '#8d6540',
    opacity: 1.0,
    roughness: 0.86,
    ior: 1.0
  },
  {
    id: 'mdf-4',
    name: 'MDF Board 4mm',
    shortName: 'MDF 4mm',
    type: 'matte',
    thicknessMm: 4.0,
    color: '#b8895c',
    edgeColor: '#7a5432',
    opacity: 1.0,
    roughness: 0.88,
    ior: 1.0
  },
  {
    id: 'cardboard-2',
    name: 'Kraft Board 2mm',
    shortName: 'Kraft 2mm',
    type: 'matte',
    thicknessMm: 2.0,
    color: '#c69f6c',
    edgeColor: '#8b6b43',
    opacity: 1.0,
    roughness: 0.92,
    ior: 1.0
  },
  {
    id: 'foamboard-5',
    name: 'Foamboard 5mm',
    shortName: 'Foam 5mm',
    type: 'matte',
    thicknessMm: 5.0,
    color: '#f1f5f9',
    edgeColor: '#94a3b8',
    opacity: 1.0,
    roughness: 0.9,
    ior: 1.0
  }
];

export const FILAMENT_SWATCHES = [
  { id: 'amber', name: 'Signal Amber', color: '#f59e0b' },
  { id: 'charcoal', name: 'Matte Charcoal', color: '#333b48' },
  { id: 'orange', name: 'Safety Orange', color: '#f97316' },
  { id: 'teal', name: 'Studio Teal', color: '#14b8a6' },
  { id: 'blue', name: 'CAD Blue', color: '#3b82f6' },
  { id: 'stone', name: 'Stone White', color: '#e2e8f0' }
];

export const DEFAULT_PROJECT_DEFAULTS = {
  materialId: 'acrylic-clear-3',
  slotDepthMm: 12,
  wallThicknessMm: 2.4,
  clipLengthMm: 22,
  pressClearanceMm: 0.15,
  slideClearanceMm: 0.40,
  stiffenerThresholdMm: 200,
  stackableCorners: false,
  filamentColor: '#f59e0b',
  kerfMm: 0.5,
  cutSheetStockId: 'A4'
};

export const JOINT_FAMILY_LABELS = {
  Corner3Way: '3-Way Corner',
  EdgeT3Way: '3-Plane Floor/Wall/Div T',
  Corner2Way: '2-Way Corner / Stiffener',
  SeamT: 'Seam T-Joint',
  SeamCross: '4-Way Cross Hub',
  EdgeSaddle: 'Edge-Wrap Saddle Clip',
  CornerShelf: 'Corner Shelf Lug',
  FitTestClip: 'Fit Test Gauge'
};

export const JOINT_FAMILY_COLORS = {
  Corner3Way: '#f59e0b',
  EdgeT3Way: '#fb923c',
  Corner2Way: '#38bdf8',
  SeamT: '#34d399',
  SeamCross: '#a78bfa',
  EdgeSaddle: '#f472b6',
  CornerShelf: '#facc15',
  FitTestClip: '#94a3b8'
};

export const SCHEMA_VERSION = 1;
export const AUTOSAVE_KEY = 'organizer_autosave_v1';
export const STOCK_LIB_KEY = 'organizer_stock_lib_v1';

export function getAllStockPresets(customStocks = []) {
  return [...STOCK_PRESETS, ...(customStocks || [])];
}

export function findStockPreset(id, customStocks = []) {
  if (!id) return null;
  return getAllStockPresets(customStocks).find((s) => s.id === id) || null;
}

export function findMaterial(project, materialId) {
  const mats = project.materials || DEFAULT_MATERIALS;
  const id = materialId || project.defaults?.materialId || DEFAULT_MATERIALS[0].id;
  return mats.find((m) => m.id === id) || mats[0] || DEFAULT_MATERIALS[0];
}

export function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

export function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}

export function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function makeId(prefix = 'p') {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}
