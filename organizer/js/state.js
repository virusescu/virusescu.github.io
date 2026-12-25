// Central reactive store with Undo/Redo snapshot history & localStorage persistence

import {
  AUTOSAVE_KEY,
  STOCK_LIB_KEY,
  deepClone,
  DEFAULT_MATERIALS,
  DEFAULT_PROJECT_DEFAULTS,
  makeId
} from './constants.js';
import { solveAssembly } from './solver.js';

const MAX_HISTORY = 50;

function safeLocalStorageGet(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalStorageSet(key, val) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, val);
  } catch {
    // Ignore storage quota / sandbox issues
  }
}

export function loadStockLibrary() {
  const raw = safeLocalStorageGet(STOCK_LIB_KEY);
  if (!raw) return { customStocks: [], customMaterials: [] };
  try {
    const parsed = JSON.parse(raw);
    return {
      customStocks: Array.isArray(parsed.customStocks) ? parsed.customStocks : [],
      customMaterials: Array.isArray(parsed.customMaterials) ? parsed.customMaterials : []
    };
  } catch {
    return { customStocks: [], customMaterials: [] };
  }
}

export function saveStockLibrary(lib) {
  safeLocalStorageSet(STOCK_LIB_KEY, JSON.stringify(lib));
}

export function normalizeProject(raw) {
  const base = deepClone(raw || {});
  const defaults = { ...DEFAULT_PROJECT_DEFAULTS, ...(base.defaults || {}) };
  const materials = Array.isArray(base.materials) && base.materials.length > 0
    ? base.materials
    : deepClone(DEFAULT_MATERIALS);

  // Ensure any built-in material referenced isn't missing
  const matIds = new Set(materials.map((m) => m.id));
  for (const dm of DEFAULT_MATERIALS) {
    if (!matIds.has(dm.id)) materials.push(deepClone(dm));
  }

  const panels = Array.isArray(base.panels)
    ? base.panels.map((p, idx) => ({
        id: p.id || makeId('p'),
        name: p.name || `Panel ${idx + 1}`,
        role: p.role || 'divider',
        orientation: ['XZ', 'XY', 'YZ'].includes(p.orientation) ? p.orientation : 'XY',
        center: Array.isArray(p.center) && p.center.length === 3
          ? [Number(p.center[0]) || 0, Number(p.center[1]) || 0, Number(p.center[2]) || 0]
          : [0, 0, 0],
        widthMm: Math.max(15, Number(p.widthMm) || 100),
        heightMm: Math.max(15, Number(p.heightMm) || 100),
        tiltDeg: Math.max(-45, Math.min(45, Number(p.tiltDeg) || 0)),
        stockPreset: p.stockPreset || null,
        lockedStock: Boolean(p.lockedStock),
        materialId: p.materialId || null,
        fitMode: p.fitMode === 'slide' ? 'slide' : 'press',
        priority: Number.isFinite(Number(p.priority)) ? Number(p.priority) : 10
      }))
    : [];

  return {
    schemaVersion: 1,
    name: typeof base.name === 'string' && base.name.trim() ? base.name.trim() : 'Untitled Organizer',
    templateId: base.templateId || 'custom',
    defaults,
    materials,
    panels,
    jointOverrides: base.jointOverrides && typeof base.jointOverrides === 'object' ? base.jointOverrides : {}
  };
}

export class OrganizerStore {
  constructor(initialProject) {
    this.stockLibrary = loadStockLibrary();
    this.project = normalizeProject(initialProject);
    // Merge user custom materials from persistent library if absent
    const matIds = new Set(this.project.materials.map((m) => m.id));
    for (const cm of this.stockLibrary.customMaterials) {
      if (!matIds.has(cm.id)) this.project.materials.push(deepClone(cm));
    }

    this.solved = solveAssembly(this.project);

    this.history = [deepClone(this.project)];
    this.historyIndex = 0;

    this.ui = {
      selectedPanelId: null,
      selectedJointInstanceId: null,
      hoveredBomSku: null,
      activeTool: 'select', // 'select' | 'add-panel'
      addPanelRole: 'auto', // 'auto' | 'wall' | 'divider' | 'shelf'
      addPanelTiltDeg: 0,
      explodeAmount: 0,
      showDimensions: true,
      showBadges: true,
      xrayMode: false,
      drawerTab: 'bom', // 'bom' | 'cut' | 'export'
      drawerOpen: true,
      inspectorTab: 'selection', // 'selection' | 'defaults' | 'library'
      templateModalOpen: false,
      cutSheetStockId: this.project.defaults.cutSheetStockId || 'A4'
    };

    this.listeners = new Set();
    this._autosaveTimer = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(reason = 'update') {
    for (const fn of this.listeners) {
      try {
        fn(this, reason);
      } catch (err) {
        console.error('Store listener error:', err);
      }
    }
  }

  _scheduleAutosave() {
    clearTimeout(this._autosaveTimer);
    this._autosaveTimer = setTimeout(() => {
      safeLocalStorageSet(AUTOSAVE_KEY, JSON.stringify(this.project));
    }, 250);
  }

  static loadAutosave() {
    const raw = safeLocalStorageGet(AUTOSAVE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.panels) && parsed.panels.length >= 0) {
        return normalizeProject(parsed);
      }
    } catch {
      return null;
    }
    return null;
  }

  _commitProject(nextProject, pushHistory = true, reason = 'project') {
    this.project = normalizeProject(nextProject);
    this.solved = solveAssembly(this.project);

    if (pushHistory) {
      if (this.historyIndex < this.history.length - 1) {
        this.history = this.history.slice(0, this.historyIndex + 1);
      }
      this.history.push(deepClone(this.project));
      if (this.history.length > MAX_HISTORY) {
        this.history.shift();
      } else {
        this.historyIndex++;
      }
    }

    // Clear stale selection
    if (this.ui.selectedPanelId && !this.project.panels.some((p) => p.id === this.ui.selectedPanelId)) {
      this.ui.selectedPanelId = null;
    }
    if (
      this.ui.selectedJointInstanceId &&
      !this.solved.joints.some((j) => j.instanceId === this.ui.selectedJointInstanceId)
    ) {
      this.ui.selectedJointInstanceId = null;
    }

    this._scheduleAutosave();
    this.emit(reason);
  }

  loadProject(rawProject, reason = 'load') {
    const normalized = normalizeProject(rawProject);
    // Keep custom library materials accessible
    const matIds = new Set(normalized.materials.map((m) => m.id));
    for (const cm of this.stockLibrary.customMaterials) {
      if (!matIds.has(cm.id)) normalized.materials.push(deepClone(cm));
    }
    this.ui.selectedPanelId = null;
    this.ui.selectedJointInstanceId = null;
    this.ui.hoveredBomSku = null;
    this.ui.cutSheetStockId = normalized.defaults.cutSheetStockId || 'A4';
    this.history = [deepClone(normalized)];
    this.historyIndex = 0;
    this._commitProject(normalized, false, reason);
  }

  mutateProject(mutator, reason = 'project', pushHistory = true) {
    const draft = deepClone(this.project);
    mutator(draft);
    this._commitProject(draft, pushHistory, reason);
  }

  canUndo() {
    return this.historyIndex > 0;
  }

  canRedo() {
    return this.historyIndex < this.history.length - 1;
  }

  undo() {
    if (!this.canUndo()) return false;
    this.historyIndex--;
    const snap = deepClone(this.history[this.historyIndex]);
    this._commitProject(snap, false, 'undo');
    return true;
  }

  redo() {
    if (!this.canRedo()) return false;
    this.historyIndex++;
    const snap = deepClone(this.history[this.historyIndex]);
    this._commitProject(snap, false, 'redo');
    return true;
  }

  setUI(patch, reason = 'ui') {
    Object.assign(this.ui, patch);
    if (patch.selectedPanelId) {
      this.ui.selectedJointInstanceId = null;
      this.ui.inspectorTab = 'selection';
    } else if (patch.selectedJointInstanceId) {
      this.ui.selectedPanelId = null;
      this.ui.inspectorTab = 'selection';
    }
    this.emit(reason);
  }

  selectPanel(panelId) {
    this.ui.selectedPanelId = panelId || null;
    this.ui.selectedJointInstanceId = null;
    if (panelId) this.ui.inspectorTab = 'selection';
    this.emit('selection');
  }

  selectJoint(instanceId) {
    this.ui.selectedJointInstanceId = instanceId || null;
    this.ui.selectedPanelId = null;
    if (instanceId) this.ui.inspectorTab = 'selection';
    this.emit('selection');
  }

  addCustomStock(stock) {
    const clean = {
      id: stock.id || makeId('stk'),
      name: stock.name.trim(),
      widthMm: Math.max(20, Number(stock.widthMm) || 200),
      heightMm: Math.max(20, Number(stock.heightMm) || 150),
      description: stock.description || 'Saved custom stock'
    };
    this.stockLibrary.customStocks.push(clean);
    saveStockLibrary(this.stockLibrary);
    this.emit('library');
    return clean;
  }

  removeCustomStock(id) {
    this.stockLibrary.customStocks = this.stockLibrary.customStocks.filter((s) => s.id !== id);
    saveStockLibrary(this.stockLibrary);
    this.emit('library');
  }

  addCustomMaterial(mat) {
    const clean = {
      id: mat.id || makeId('mat'),
      name: mat.name.trim(),
      shortName: mat.shortName || mat.name.trim().slice(0, 14),
      type: mat.type || 'matte',
      thicknessMm: Math.max(1, Math.min(12, Number(mat.thicknessMm) || 3)),
      color: mat.color || '#cbd5e1',
      edgeColor: mat.edgeColor || mat.color || '#94a3b8',
      opacity: mat.type?.startsWith('acrylic') ? (mat.type === 'acrylic-clear' ? 0.36 : 0.62) : 1.0,
      roughness: mat.type === 'acrylic-clear' ? 0.08 : mat.type === 'acrylic-frosted' ? 0.55 : 0.85,
      ior: mat.type?.startsWith('acrylic') ? 1.49 : 1.0
    };
    this.stockLibrary.customMaterials.push(clean);
    saveStockLibrary(this.stockLibrary);
    this.mutateProject((draft) => {
      draft.materials.push(deepClone(clean));
    }, 'library', false);
    return clean;
  }

  removeCustomMaterial(id) {
    this.stockLibrary.customMaterials = this.stockLibrary.customMaterials.filter((m) => m.id !== id);
    saveStockLibrary(this.stockLibrary);
    this.emit('library');
  }

  updatePanel(panelId, patch, pushHistory = true) {
    this.mutateProject((draft) => {
      const p = draft.panels.find((x) => x.id === panelId);
      if (!p) return;
      Object.assign(p, patch);
    }, 'panel-update', pushHistory);
  }

  deletePanel(panelId) {
    this.mutateProject((draft) => {
      draft.panels = draft.panels.filter((p) => p.id !== panelId);
    }, 'panel-delete', true);
  }

  duplicatePanel(panelId) {
    const orig = this.project.panels.find((p) => p.id === panelId);
    if (!orig) return null;
    const copy = deepClone(orig);
    copy.id = makeId('p');
    copy.name = `${orig.name} Copy`;
    // Offset perpendicular to panel plane so it doesn't overlap identically
    const offset = 40;
    if (copy.orientation === 'XZ') copy.center[1] += offset;
    else if (copy.orientation === 'XY') copy.center[2] += offset;
    else copy.center[0] += offset;
    this.mutateProject((draft) => {
      draft.panels.push(copy);
    }, 'panel-add', true);
    this.selectPanel(copy.id);
    return copy;
  }

  swapCrossingPriority(panelAId, panelBId) {
    this.mutateProject((draft) => {
      const a = draft.panels.find((p) => p.id === panelAId);
      const b = draft.panels.find((p) => p.id === panelBId);
      if (!a || !b) return;
      const pa = a.priority ?? 10;
      const pb = b.priority ?? 10;
      if (pa === pb) {
        a.priority = pb + 1;
        b.priority = pa;
      } else {
        a.priority = pb;
        b.priority = pa;
      }
    }, 'priority-swap', true);
  }

  unlockAndSplit(panelId) {
    this.mutateProject((draft) => {
      const p = draft.panels.find((x) => x.id === panelId);
      if (p) {
        p.lockedStock = false;
        p.stockPreset = null;
      }
    }, 'panel-unlock', true);
  }
}
