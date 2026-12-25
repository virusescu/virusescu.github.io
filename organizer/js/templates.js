// Pure-JS parametric starter templates (no DOM or Three.js imports)

import {
  DEFAULT_MATERIALS,
  DEFAULT_PROJECT_DEFAULTS,
  SCHEMA_VERSION,
  STOCK_PRESETS,
  deepClone,
  findStockPreset,
  round2
} from './constants.js';

export const TEMPLATE_CATALOG = [
  {
    id: 'a4-desk-caddy',
    name: 'A4 Desk Caddy',
    tagline: 'Uncut A4 floor + perimeter walls + auto-split cross dividers',
    highlights: ['Uncut A4', 'Auto-Split Cross', 'Mid-Span Stiffener'],
    params: [
      { key: 'stockId', label: 'Base Sheet', type: 'select', options: ['A4', 'A5', '300x200'], default: 'A4' },
      { key: 'wallHeightMm', label: 'Wall Height', type: 'range', min: 55, max: 180, step: 5, default: 105, unit: 'mm' },
      { key: 'cols', label: 'Length Dividers', type: 'range', min: 0, max: 3, step: 1, default: 1 },
      { key: 'rows', label: 'Cross Dividers', type: 'range', min: 0, max: 3, step: 1, default: 2 }
    ]
  },
  {
    id: 'sloped-pen-rack',
    name: 'Sloped Pen & Paint Rack',
    tagline: '30° tilted shelves on mechanical C-clips & corner shelf lugs',
    highlights: ['30° Tilted', 'LH / RH Chiral Clips', 'Zero Cutting'],
    params: [
      { key: 'widthMm', label: 'Rack Width', type: 'range', min: 150, max: 297, step: 1, default: 210, unit: 'mm' },
      { key: 'depthMm', label: 'Side Depth', type: 'range', min: 110, max: 210, step: 2, default: 148, unit: 'mm' },
      { key: 'wallHeightMm', label: 'Rack Height', type: 'range', min: 150, max: 297, step: 3, default: 210, unit: 'mm' },
      { key: 'tiers', label: 'Tilted Tiers', type: 'range', min: 2, max: 4, step: 1, default: 3 },
      { key: 'tiltDeg', label: 'Shelf Tilt', type: 'range', min: 15, max: 45, step: 5, default: 30, unit: '°' }
    ]
  },
  {
    id: 'stackable-a4-cubby',
    name: 'Stackable A4 Cubby',
    tagline: 'Open-front horizontal paper tray with interlocking corner pins',
    highlights: ['Uncut A4', 'Stackable Pins', 'Mid-Span Stiffeners'],
    params: [
      { key: 'stockId', label: 'Tray Sheet', type: 'select', options: ['A4', '300x200', 'A5'], default: 'A4' },
      { key: 'bayHeightMm', label: 'Bay Height', type: 'range', min: 65, max: 140, step: 5, default: 90, unit: 'mm' },
      { key: 'includeTop', label: 'Top Shelf Deck', type: 'checkbox', default: true }
    ]
  },
  {
    id: 'mixed-drawer-grid',
    name: 'Mixed Drawer Grid',
    tagline: '3mm clear plexiglass frame + 2mm removable slide-in dividers',
    highlights: ['Mixed 3mm + 2mm', 'Removable Slide Fit', 'Drawer Friendly'],
    params: [
      { key: 'stockId', label: 'Base Sheet', type: 'select', options: ['A4', 'A5', '300x200'], default: 'A4' },
      { key: 'wallHeightMm', label: 'Height', type: 'range', min: 45, max: 100, step: 5, default: 65, unit: 'mm' },
      { key: 'cols', label: 'Cols', type: 'range', min: 2, max: 4, step: 1, default: 3 },
      { key: 'rows', label: 'Rows', type: 'range', min: 2, max: 3, step: 1, default: 2 }
    ]
  },
  {
    id: 'studio-tower',
    name: 'Studio Combo Tower',
    tagline: 'Tall vertical file slot, horizontal cubby & tilted top tray',
    highlights: ['Multi-Zone', 'Mixed Heights', 'Tilted Top'],
    params: [
      { key: 'wallHeightMm', label: 'Tower Height', type: 'range', min: 180, max: 280, step: 5, default: 220, unit: 'mm' },
      { key: 'tiltDeg', label: 'Top Tray Tilt', type: 'range', min: 15, max: 40, step: 5, default: 25, unit: '°' }
    ]
  },
  {
    id: 'blank',
    name: 'Blank A4 Base',
    tagline: 'Single uncut A4 sheet — snap your own walls & dividers from scratch',
    highlights: ['Start Fresh', 'Uncut A4'],
    params: [
      { key: 'stockId', label: 'Base Sheet', type: 'select', options: ['A4', 'A5', 'A6', '200x200', '300x200'], default: 'A4' }
    ]
  }
];

function makeBaseProject(name, templateId, defaultOverrides = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    name,
    templateId,
    defaults: { ...DEFAULT_PROJECT_DEFAULTS, ...defaultOverrides },
    materials: deepClone(DEFAULT_MATERIALS),
    panels: [],
    jointOverrides: {}
  };
}

function getStockSize(stockId, fallbackW = 297, fallbackH = 210) {
  const s = findStockPreset(stockId, STOCK_PRESETS);
  return s ? { id: s.id, w: s.widthMm, h: s.heightMm } : { id: null, w: fallbackW, h: fallbackH };
}

export function buildTemplate(templateId, paramOverrides = {}) {
  const meta = TEMPLATE_CATALOG.find((t) => t.id === templateId) || TEMPLATE_CATALOG[0];
  const params = {};
  for (const p of meta.params) {
    params[p.key] = paramOverrides[p.key] !== undefined ? paramOverrides[p.key] : p.default;
  }

  switch (meta.id) {
    case 'sloped-pen-rack':
      return buildSlopedPenRack(params);
    case 'stackable-a4-cubby':
      return buildStackableCubby(params);
    case 'mixed-drawer-grid':
      return buildMixedDrawerGrid(params);
    case 'studio-tower':
      return buildStudioTower(params);
    case 'blank':
      return buildBlank(params);
    case 'a4-desk-caddy':
    default:
      return buildA4DeskCaddy(params);
  }
}

function buildA4DeskCaddy({ stockId = 'A4', wallHeightMm = 105, cols = 1, rows = 2 }) {
  const proj = makeBaseProject(`${stockId} Desk Caddy`, 'a4-desk-caddy', {
    materialId: 'acrylic-clear-3',
    stackableCorners: false,
    filamentColor: '#f59e0b'
  });
  const w = proj.defaults.wallThicknessMm;
  const t = 3.0;
  const { w: W, h: D, id: basePreset } = getStockSize(stockId);
  const H = Number(wallHeightMm) || 105;
  const wallCenterY = t + w + H / 2;

  // Uncut base + 4 perimeter walls
  proj.panels.push(
    {
      id: 'p_floor',
      name: `Base (${basePreset || 'Custom'})`,
      role: 'floor',
      orientation: 'XZ',
      center: [0, t / 2, 0],
      widthMm: W,
      heightMm: D,
      tiltDeg: 0,
      stockPreset: basePreset,
      lockedStock: Boolean(basePreset),
      materialId: null,
      fitMode: 'press',
      priority: 100
    },
    {
      id: 'p_left',
      name: 'Left Wall',
      role: 'wall',
      orientation: 'YZ',
      center: [-W / 2 - w - t / 2, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: D === 210 && H === 148 ? 'A5' : null,
      lockedStock: false,
      materialId: null,
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_right',
      name: 'Right Wall',
      role: 'wall',
      orientation: 'YZ',
      center: [W / 2 + w + t / 2, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: D === 210 && H === 148 ? 'A5' : null,
      lockedStock: false,
      materialId: null,
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_back',
      name: 'Back Wall',
      role: 'wall',
      orientation: 'XY',
      center: [0, wallCenterY, -D / 2 - w - t / 2],
      widthMm: W,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: null,
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_front',
      name: 'Front Wall',
      role: 'wall',
      orientation: 'XY',
      center: [0, wallCenterY, D / 2 + w + t / 2],
      widthMm: W,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: null,
      fitMode: 'press',
      priority: 90
    }
  );

  // Continuous lengthwise XY dividers (priority 20)
  const nCols = Math.max(0, Math.round(cols));
  const nRows = Math.max(0, Math.round(rows));
  for (let i = 0; i < nCols; i++) {
    // Slightly asymmetric default for 1 divider to make a nice desk caddy layout
    const frac = nCols === 1 ? 0.44 : (i + 1) / (nCols + 1);
    const cz = round2(-D / 2 + D * frac);
    proj.panels.push({
      id: `p_div_x_${i + 1}`,
      name: `Long Divider ${i + 1}`,
      role: 'divider',
      orientation: 'XY',
      center: [0, wallCenterY, cz],
      widthMm: W,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-frosted-3',
      fitMode: 'press',
      priority: 20
    });
  }

  // Secondary cross YZ dividers (priority 10 -> auto-split around Long Dividers!)
  for (let j = 0; j < nRows; j++) {
    const frac = nRows === 2 ? (j === 0 ? 0.36 : 0.70) : (j + 1) / (nRows + 1);
    const cx = round2(-W / 2 + W * frac);
    proj.panels.push({
      id: `p_div_z_${j + 1}`,
      name: `Cross Divider ${j + 1}`,
      role: 'divider',
      orientation: 'YZ',
      center: [cx, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-frosted-3',
      fitMode: 'slide',
      priority: 10
    });
  }

  return proj;
}

function buildSlopedPenRack({ widthMm = 210, depthMm = 148, wallHeightMm = 210, tiers = 3, tiltDeg = 30 }) {
  const proj = makeBaseProject('Sloped Pen & Paint Rack', 'sloped-pen-rack', {
    materialId: 'acrylic-clear-3',
    filamentColor: '#14b8a6',
    stackableCorners: false
  });
  const w = proj.defaults.wallThicknessMm;
  const t = 3.0;
  const W = Number(widthMm) || 210;
  const D = Number(depthMm) || 148;
  const H = Number(wallHeightMm) || 210;
  const wallCenterY = t + w + H / 2;
  const isA5Side = D === 148 && H === 210;

  proj.panels.push(
    {
      id: 'p_floor',
      name: 'Base Sheet',
      role: 'floor',
      orientation: 'XZ',
      center: [0, t / 2, 0],
      widthMm: W,
      heightMm: D,
      tiltDeg: 0,
      stockPreset: W === 210 && D === 148 ? 'A5' : null,
      lockedStock: W === 210 && D === 148,
      materialId: null,
      fitMode: 'press',
      priority: 100
    },
    {
      id: 'p_left',
      name: isA5Side ? 'Left Wall (A5)' : 'Left Wall',
      role: 'wall',
      orientation: 'YZ',
      center: [-W / 2 - w - t / 2, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: isA5Side ? 'A5' : null,
      lockedStock: isA5Side,
      materialId: null,
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_right',
      name: isA5Side ? 'Right Wall (A5)' : 'Right Wall',
      role: 'wall',
      orientation: 'YZ',
      center: [W / 2 + w + t / 2, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: isA5Side ? 'A5' : null,
      lockedStock: isA5Side,
      materialId: null,
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_back',
      name: 'Back Wall',
      role: 'wall',
      orientation: 'XY',
      center: [0, wallCenterY, -D / 2 - w - t / 2],
      widthMm: W,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-smoked-3',
      fitMode: 'press',
      priority: 90
    }
  );

  const count = Math.max(2, Math.min(4, Math.round(tiers)));
  const angle = Math.max(15, Math.min(45, Number(tiltDeg) || 30));
  const rad = (angle * Math.PI) / 180;
  // Make each tilted shelf span cleanly from near the back wall to near the open front edge
  const shelfDepth = round2((D - 10) / Math.cos(rad));
  const verticalRise = shelfDepth * Math.sin(rad);
  const yStart = t + w + verticalRise / 2 + 12;
  const yEnd = t + w + H - verticalRise / 2 - 14;

  for (let i = 0; i < count; i++) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const cy = round2(yStart + (yEnd - yStart) * frac);
    proj.panels.push({
      id: `p_shelf_${i + 1}`,
      name: `Tilted Shelf ${i + 1} (${angle}°)`,
      role: 'shelf',
      orientation: 'XZ',
      center: [0, cy, 0],
      widthMm: W,
      heightMm: Math.min(shelfDepth, 165),
      tiltDeg: angle,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-frosted-3',
      fitMode: 'press',
      priority: 25
    });
  }

  return proj;
}

function buildStackableCubby({ stockId = 'A4', bayHeightMm = 90, includeTop = true }) {
  const proj = makeBaseProject(`Stackable ${stockId} Cubby`, 'stackable-a4-cubby', {
    materialId: 'acrylic-clear-3',
    stackableCorners: true,
    filamentColor: '#3b82f6'
  });
  const w = proj.defaults.wallThicknessMm;
  const t = 3.0;
  const { w: W, h: D, id: basePreset } = getStockSize(stockId);
  const H = Number(bayHeightMm) || 90;
  const wallCenterY = t + w + H / 2;

  proj.panels.push(
    {
      id: 'p_floor',
      name: `Bottom Deck (${basePreset || 'Custom'})`,
      role: 'floor',
      orientation: 'XZ',
      center: [0, t / 2, 0],
      widthMm: W,
      heightMm: D,
      tiltDeg: 0,
      stockPreset: basePreset,
      lockedStock: Boolean(basePreset),
      materialId: null,
      fitMode: 'press',
      priority: 100
    },
    {
      id: 'p_left',
      name: 'Left Wall',
      role: 'wall',
      orientation: 'YZ',
      center: [-W / 2 - w - t / 2, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-smoked-3',
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_right',
      name: 'Right Wall',
      role: 'wall',
      orientation: 'YZ',
      center: [W / 2 + w + t / 2, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-smoked-3',
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_back',
      name: 'Back Wall',
      role: 'wall',
      orientation: 'XY',
      center: [0, wallCenterY, -D / 2 - w - t / 2],
      widthMm: W,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-frosted-3',
      fitMode: 'press',
      priority: 90
    }
  );

  if (includeTop) {
    proj.panels.push({
      id: 'p_top',
      name: `Top Deck (${basePreset || 'Custom'})`,
      role: 'shelf',
      orientation: 'XZ',
      center: [0, t + w + H + w + t / 2, 0],
      widthMm: W,
      heightMm: D,
      tiltDeg: 0,
      stockPreset: basePreset,
      lockedStock: Boolean(basePreset),
      materialId: null,
      fitMode: 'press',
      priority: 100
    });
  }

  return proj;
}

function buildMixedDrawerGrid({ stockId = 'A4', wallHeightMm = 65, cols = 3, rows = 2 }) {
  const proj = makeBaseProject(`Mixed ${cols}×${rows} Drawer Grid`, 'mixed-drawer-grid', {
    materialId: 'acrylic-clear-3',
    filamentColor: '#f97316',
    stackableCorners: false
  });
  const w = proj.defaults.wallThicknessMm;
  const t = 3.0;
  const { w: W, h: D, id: basePreset } = getStockSize(stockId);
  const H = Number(wallHeightMm) || 65;
  const wallCenterY = t + w + H / 2;

  proj.panels.push(
    {
      id: 'p_floor',
      name: `Base (${basePreset || 'Custom'})`,
      role: 'floor',
      orientation: 'XZ',
      center: [0, t / 2, 0],
      widthMm: W,
      heightMm: D,
      tiltDeg: 0,
      stockPreset: basePreset,
      lockedStock: Boolean(basePreset),
      materialId: 'acrylic-clear-3',
      fitMode: 'press',
      priority: 100
    },
    {
      id: 'p_left',
      name: 'Left Wall (3mm)',
      role: 'wall',
      orientation: 'YZ',
      center: [-W / 2 - w - t / 2, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-clear-3',
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_right',
      name: 'Right Wall (3mm)',
      role: 'wall',
      orientation: 'YZ',
      center: [W / 2 + w + t / 2, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-clear-3',
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_back',
      name: 'Back Wall (3mm)',
      role: 'wall',
      orientation: 'XY',
      center: [0, wallCenterY, -D / 2 - w - t / 2],
      widthMm: W,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-clear-3',
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_front',
      name: 'Front Wall (3mm)',
      role: 'wall',
      orientation: 'XY',
      center: [0, wallCenterY, D / 2 + w + t / 2],
      widthMm: W,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-clear-3',
      fitMode: 'press',
      priority: 90
    }
  );

  // 2mm Kraft cardboard removable slide-fit dividers
  const nRows = Math.max(1, Math.round(rows) - 1);
  const nCols = Math.max(1, Math.round(cols) - 1);

  for (let r = 0; r < nRows; r++) {
    const cz = round2(-D / 2 + (D * (r + 1)) / (nRows + 1));
    proj.panels.push({
      id: `p_row_${r + 1}`,
      name: `Kraft Row Div ${r + 1} (2mm Slide)`,
      role: 'divider',
      orientation: 'XY',
      center: [0, wallCenterY, cz],
      widthMm: W,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'cardboard-2',
      fitMode: 'slide',
      priority: 20
    });
  }

  for (let c = 0; c < nCols; c++) {
    const cx = round2(-W / 2 + (W * (c + 1)) / (nCols + 1));
    proj.panels.push({
      id: `p_col_${c + 1}`,
      name: `Kraft Col Div ${c + 1} (2mm Slide)`,
      role: 'divider',
      orientation: 'YZ',
      center: [cx, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'cardboard-2',
      fitMode: 'slide',
      priority: 10
    });
  }

  return proj;
}

function buildStudioTower({ wallHeightMm = 220, tiltDeg = 25 }) {
  const proj = makeBaseProject('Studio Combo Tower', 'studio-tower', {
    materialId: 'acrylic-clear-3',
    filamentColor: '#f59e0b',
    stackableCorners: false
  });
  const w = proj.defaults.wallThicknessMm;
  const t = 3.0;
  const W = 297;
  const D = 210;
  const H = Number(wallHeightMm) || 220;
  const wallCenterY = t + w + H / 2;

  // Uncut A4 floor, left/right/back walls, central vertical partition creating tall file slot + shelf bay
  proj.panels.push(
    {
      id: 'p_floor',
      name: 'Base Deck (A4)',
      role: 'floor',
      orientation: 'XZ',
      center: [0, t / 2, 0],
      widthMm: W,
      heightMm: D,
      tiltDeg: 0,
      stockPreset: 'A4',
      lockedStock: true,
      materialId: 'acrylic-smoked-3',
      fitMode: 'press',
      priority: 100
    },
    {
      id: 'p_left',
      name: 'Left Wall',
      role: 'wall',
      orientation: 'YZ',
      center: [-W / 2 - w - t / 2, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-clear-3',
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_right',
      name: 'Right Wall',
      role: 'wall',
      orientation: 'YZ',
      center: [W / 2 + w + t / 2, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-clear-3',
      fitMode: 'press',
      priority: 90
    },
    {
      id: 'p_back',
      name: 'Back Wall',
      role: 'wall',
      orientation: 'XY',
      center: [0, wallCenterY, -D / 2 - w - t / 2],
      widthMm: W,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'mdf-3',
      fitMode: 'press',
      priority: 90
    },
    // Vertical spine divider splitting Left (82mm tall file bay) from Right (210mm A5 shelf bay)
    {
      id: 'p_spine',
      name: 'Center Partition',
      role: 'divider',
      orientation: 'YZ',
      center: [-64, wallCenterY, 0],
      widthMm: D,
      heightMm: H,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'mdf-3',
      fitMode: 'press',
      priority: 40
    },
    // Flat mid shelf in right bay (exact 210mm width spans -64 + t/2 + w to +148.5)
    {
      id: 'p_right_shelf',
      name: 'Mid Cubby Shelf',
      role: 'shelf',
      orientation: 'XZ',
      center: [round2((-64 + t / 2 + w + W / 2) / 2), round2(t + w + H * 0.42), 0],
      widthMm: round2(W / 2 - (-64 + t / 2 + w)),
      heightMm: D,
      tiltDeg: 0,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-frosted-3',
      fitMode: 'press',
      priority: 25
    },
    // Tilted top display tray spanning the right bay
    {
      id: 'p_right_tilted',
      name: `Tilted Top Tray (${tiltDeg}°)`,
      role: 'shelf',
      orientation: 'XZ',
      center: [round2((-64 + t / 2 + w + W / 2) / 2), round2(t + w + H * 0.78), 0],
      widthMm: round2(W / 2 - (-64 + t / 2 + w)),
      heightMm: round2(Math.min(185, (D - 18) / Math.cos((tiltDeg * Math.PI) / 180))),
      tiltDeg: Number(tiltDeg) || 25,
      stockPreset: null,
      lockedStock: false,
      materialId: 'acrylic-clear-3',
      fitMode: 'press',
      priority: 25
    }
  );

  return proj;
}

function buildBlank({ stockId = 'A4' }) {
  const proj = makeBaseProject(`Custom ${stockId} Organizer`, 'blank', {
    materialId: 'acrylic-clear-3',
    filamentColor: '#f59e0b'
  });
  const t = 3.0;
  const { w: W, h: D, id: basePreset } = getStockSize(stockId);
  proj.panels.push({
    id: 'p_floor',
    name: `Base (${basePreset || 'Custom'})`,
    role: 'floor',
    orientation: 'XZ',
    center: [0, t / 2, 0],
    widthMm: W,
    heightMm: D,
    tiltDeg: 0,
    stockPreset: basePreset,
    lockedStock: Boolean(basePreset),
    materialId: null,
    fitMode: 'press',
    priority: 100
  });
  return proj;
}
