// Studio UI renderer: top bar, floating HUD, parametric template picker, inspector (with mini 3D joint preview),
// collapsible Workshop Drawer (BOM, 2D Stock Cut Guide SVG, Export & JSON), and toast notifications.

import {
  FILAMENT_SWATCHES,
  JOINT_FAMILY_COLORS,
  getAllStockPresets,
  findMaterial,
  round1,
  round2
} from './constants.js';
import { TEMPLATE_CATALOG, buildTemplate } from './templates.js';
import { computeCutPlan, generateCutGuideSvg } from './nesting2d.js';
import { buildFitTestClipMesh, buildJointMesh } from './jointGeometry.js';
import {
  buildFullPrintPackZip,
  buildPlate3mf,
  estimateJointVolumeCm3,
  generateBomMarkdown,
  meshToBinaryStl
} from './exporter.js';
import { encodeProjectHash, slugifyName, triggerDownload } from './shareState.js';
import { JointPreviewMini } from './scene3d.js';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class StudioUI {
  constructor(store, studioScene, onToast) {
    this.store = store;
    this.studio = studioScene;
    this.onToast = onToast;
    this.jointMini = null;
    this._lastCutPlan = null;
    this._templateDraft = { id: 'a4-desk-caddy', params: {} };
    this._lastVolSig = '';
    this._lastVolCm3 = 0;

    this._cacheEls();
    this._bindStaticControls();
    this._renderFilamentSwatches();
    this._renderTemplateCards();
  }

  _cacheEls() {
    this.$projectName = document.getElementById('project-name');
    this.$btnTemplates = document.getElementById('btn-templates');
    this.$btnAddPanel = document.getElementById('btn-add-panel');
    this.$btnUndo = document.getElementById('btn-undo');
    this.$btnRedo = document.getElementById('btn-redo');
    this.$btnFitTest = document.getElementById('btn-fit-test');
    this.$btnSaveJson = document.getElementById('btn-save-json');
    this.$btnLoadJson = document.getElementById('btn-load-json');
    this.$fileJson = document.getElementById('file-json-input');
    this.$btnShare = document.getElementById('btn-share');
    this.$btnPrintPack = document.getElementById('btn-print-pack');

    // Floating HUD & Snap Bar
    this.$explodeSlider = document.getElementById('explode-slider');
    this.$explodeVal = document.getElementById('explode-val');
    this.$btnDims = document.getElementById('btn-dims');
    this.$btnBadges = document.getElementById('btn-badges');
    this.$btnXray = document.getElementById('btn-xray');
    this.$swatches = document.getElementById('filament-swatches');
    this.$snapBar = document.getElementById('snap-bar');
    this.$snapRole = document.getElementById('snap-role');
    this.$snapTilt = document.getElementById('snap-tilt');
    this.$snapTiltVal = document.getElementById('snap-tilt-val');
    this.$snapDone = document.getElementById('btn-snap-done');
    this.$warningBanner = document.getElementById('warning-banner');

    // Inspector
    this.$inspectorBody = document.getElementById('inspector-body');
    this.$inspectorTabs = document.querySelectorAll('.inspector-tab');
    this.$inspectorEl = document.getElementById('inspector');
    this.$btnToggleInspector = document.getElementById('btn-toggle-inspector');

    // Workshop drawer
    this.$drawer = document.getElementById('workshop-drawer');
    this.$drawerBody = document.getElementById('drawer-body');
    this.$drawerSummary = document.getElementById('drawer-summary');
    this.$drawerTabs = document.querySelectorAll('.drawer-tab');
    this.$btnToggleDrawer = document.getElementById('btn-toggle-drawer');

    // Template modal
    this.$modal = document.getElementById('template-modal');
    this.$btnCloseModal = document.getElementById('btn-close-modal');
    this.$templateGrid = document.getElementById('template-grid');
    this.$templateParams = document.getElementById('template-params');
    this.$btnApplyTemplate = document.getElementById('btn-apply-template');
  }

  _bindStaticControls() {
    this.$projectName.addEventListener('change', (e) => {
      const val = e.target.value.trim() || 'Untitled Organizer';
      this.store.mutateProject((d) => { d.name = val; }, 'meta', false);
    });

    this.$btnTemplates.addEventListener('click', () => {
      this._templateDraft.id = this.store.project.templateId === 'custom'
        ? 'a4-desk-caddy'
        : (TEMPLATE_CATALOG.some((t) => t.id === this.store.project.templateId) ? this.store.project.templateId : 'a4-desk-caddy');
      this._templateDraft.params = {};
      this.store.setUI({ templateModalOpen: true }, 'modal');
    });

    this.$btnCloseModal.addEventListener('click', () => {
      this.store.setUI({ templateModalOpen: false }, 'modal');
    });

    this.$modal.addEventListener('click', (e) => {
      if (e.target === this.$modal) this.store.setUI({ templateModalOpen: false }, 'modal');
    });

    this.$btnApplyTemplate.addEventListener('click', () => {
      const proj = buildTemplate(this._templateDraft.id, this._templateDraft.params);
      this.store.loadProject(proj, 'template');
      this.store.setUI({ templateModalOpen: false, explodeAmount: 0, activeTool: 'select' }, 'template');
      this.studio.fitCamera(this.store.solved.outerBounds, false);
      this.onToast(`Loaded template: ${proj.name}`);
    });

    this.$btnAddPanel.addEventListener('click', () => {
      const next = this.store.ui.activeTool === 'add-panel' ? 'select' : 'add-panel';
      this.store.setUI({ activeTool: next }, 'tool');
    });

    this.$snapDone.addEventListener('click', () => {
      this.store.setUI({ activeTool: 'select' }, 'tool');
    });
    this.$snapRole.addEventListener('change', (e) => {
      this.store.setUI({ addPanelRole: e.target.value }, 'tool');
    });
    this.$snapTilt.addEventListener('input', (e) => {
      const v = Number(e.target.value) || 0;
      this.$snapTiltVal.textContent = `${v}°`;
      this.store.setUI({ addPanelTiltDeg: v }, 'tool');
    });

    this.$btnUndo.addEventListener('click', () => {
      if (this.store.undo()) this.onToast('Undid last change');
    });
    this.$btnRedo.addEventListener('click', () => {
      if (this.store.redo()) this.onToast('Redid change');
    });

    this.$btnFitTest.addEventListener('click', () => this.downloadFitTestStl());
    this.$btnSaveJson.addEventListener('click', () => this.downloadJson());
    this.$btnLoadJson.addEventListener('click', () => this.$fileJson.click());
    this.$fileJson.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (!parsed || !Array.isArray(parsed.panels)) throw new Error('Invalid project JSON');
        this.store.loadProject(parsed, 'load');
        this.studio.fitCamera(this.store.solved.outerBounds, false);
        this.onToast(`Loaded ${f.name}`);
      } catch (err) {
        this.onToast(`Failed to load JSON: ${err.message}`, true);
      }
    });

    this.$btnShare.addEventListener('click', () => this.copyShareUrl());
    this.$btnPrintPack.addEventListener('click', () => this.downloadPrintPackZip());

    // View HUD
    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.cam;
        if (preset === 'fit') this.studio.fitCamera(this.store.solved.outerBounds, false);
        else this.studio.setCameraPreset(preset, this.store.solved.outerBounds);
      });
    });

    this.$explodeSlider.addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      this.$explodeVal.textContent = `${Math.round(v * 100)}%`;
      this.store.setUI({ explodeAmount: v }, 'view');
    });

    this.$btnDims.addEventListener('click', () => {
      this.store.setUI({ showDimensions: !this.store.ui.showDimensions }, 'view');
    });
    this.$btnBadges.addEventListener('click', () => {
      this.store.setUI({ showBadges: !this.store.ui.showBadges }, 'view');
    });
    this.$btnXray.addEventListener('click', () => {
      this.store.setUI({ xrayMode: !this.store.ui.xrayMode }, 'view');
    });

    // Inspector tabs & toggle
    this.$inspectorTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.store.setUI({ inspectorTab: btn.dataset.tab }, 'ui');
      });
    });
    this.$btnToggleInspector.addEventListener('click', () => {
      this.$inspectorEl.classList.toggle('collapsed');
      setTimeout(() => this.studio.resize(), 220);
    });

    // Drawer tabs & toggle
    this.$drawerTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.store.setUI({ drawerTab: btn.dataset.tab, drawerOpen: true }, 'ui');
      });
    });
    this.$btnToggleDrawer.addEventListener('click', () => {
      this.store.setUI({ drawerOpen: !this.store.ui.drawerOpen }, 'ui');
      setTimeout(() => this.studio.resize(), 220);
    });
  }

  _renderFilamentSwatches() {
    this.$swatches.innerHTML = FILAMENT_SWATCHES.map(
      (sw) =>
        `<button type="button" class="swatch-btn" data-color="${sw.color}" title="${esc(sw.name)} filament" style="--sw:${sw.color}"></button>`
    ).join('');
    this.$swatches.querySelectorAll('.swatch-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const col = btn.dataset.color;
        this.store.mutateProject((d) => { d.defaults.filamentColor = col; }, 'filament', false);
      });
    });
  }

  _renderTemplateCards() {
    this.$templateGrid.innerHTML = TEMPLATE_CATALOG.map((t) => `
      <button type="button" class="tpl-card" data-tpl="${t.id}">
        <div class="tpl-card-head">
          <strong>${esc(t.name)}</strong>
        </div>
        <p>${esc(t.tagline)}</p>
        <div class="tpl-tags">${t.highlights.map((h) => `<span>${esc(h)}</span>`).join('')}</div>
      </button>
    `).join('');

    this.$templateGrid.querySelectorAll('.tpl-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._templateDraft.id = btn.dataset.tpl;
        this._templateDraft.params = {};
        this._syncTemplateModal();
      });
    });
  }

  _syncTemplateModal() {
    this.$modal.classList.toggle('hidden', !this.store.ui.templateModalOpen);
    if (!this.store.ui.templateModalOpen) return;

    this.$templateGrid.querySelectorAll('.tpl-card').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tpl === this._templateDraft.id);
    });

    const meta = TEMPLATE_CATALOG.find((t) => t.id === this._templateDraft.id) || TEMPLATE_CATALOG[0];
    this.$templateParams.innerHTML = meta.params.map((p) => {
      const val = this._templateDraft.params[p.key] !== undefined ? this._templateDraft.params[p.key] : p.default;
      if (p.type === 'select') {
        return `
          <label class="tpl-param">
            <span>${esc(p.label)}</span>
            <select data-param="${p.key}">
              ${p.options.map((o) => `<option value="${o}" ${val === o ? 'selected' : ''}>${o}</option>`).join('')}
            </select>
          </label>`;
      }
      if (p.type === 'checkbox') {
        return `
          <label class="tpl-param tpl-param-check">
            <span>${esc(p.label)}</span>
            <input type="checkbox" data-param="${p.key}" ${val ? 'checked' : ''} />
          </label>`;
      }
      return `
        <label class="tpl-param">
          <span>${esc(p.label)} <em>${val}${p.unit || ''}</em></span>
          <input type="range" data-param="${p.key}" min="${p.min}" max="${p.max}" step="${p.step}" value="${val}" />
        </label>`;
    }).join('');

    this.$templateParams.querySelectorAll('[data-param]').forEach((el) => {
      const key = el.dataset.param;
      el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
        const v = el.type === 'checkbox' ? el.checked : (el.type === 'range' ? Number(el.value) : el.value);
        this._templateDraft.params[key] = v;
        if (el.type === 'range') {
          const metaP = meta.params.find((x) => x.key === key);
          const em = el.parentElement.querySelector('em');
          if (em) em.textContent = `${v}${metaP?.unit || ''}`;
        }
      });
    });
  }

  // -------------------------------------------------------------------------
  // Main Sync Entry Point
  // -------------------------------------------------------------------------

  render(reason = 'update') {
    const { project, solved, ui } = this.store;

    if (document.activeElement !== this.$projectName) {
      this.$projectName.value = project.name;
    }

    this.$btnUndo.disabled = !this.store.canUndo();
    this.$btnRedo.disabled = !this.store.canRedo();
    this.$btnAddPanel.classList.toggle('active', ui.activeTool === 'add-panel');
    this.$snapBar.classList.toggle('hidden', ui.activeTool !== 'add-panel');

    // View HUD state
    const expPct = Math.round((ui.explodeAmount || 0) * 100);
    if (Number(this.$explodeSlider.value) !== expPct) this.$explodeSlider.value = expPct;
    this.$explodeVal.textContent = `${expPct}%`;
    this.$btnDims.classList.toggle('active', ui.showDimensions);
    this.$btnBadges.classList.toggle('active', ui.showBadges);
    this.$btnXray.classList.toggle('active', ui.xrayMode);

    this.$swatches.querySelectorAll('.swatch-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.color.toLowerCase() === (project.defaults.filamentColor || '').toLowerCase());
    });

    // Collision Warning Banner
    if (solved.warnings.length > 0) {
      const w0 = solved.warnings[0];
      this.$warningBanner.classList.remove('hidden');
      this.$warningBanner.innerHTML = `
        <span class="warn-dot">!</span>
        <span>${esc(w0.message)}</span>
        ${w0.unlockPanelId ? `<button type="button" class="btn-warn-fix" data-unlock="${esc(w0.unlockPanelId)}">Unlock &amp; Auto-Split</button>` : ''}
      `;
      const fixBtn = this.$warningBanner.querySelector('[data-unlock]');
      if (fixBtn) {
        fixBtn.addEventListener('click', () => {
          this.store.unlockAndSplit(fixBtn.dataset.unlock);
          this.onToast('Unlocked stock panel & auto-split crossing');
        });
      }
    } else {
      this.$warningBanner.classList.add('hidden');
      this.$warningBanner.innerHTML = '';
    }

    // Cut plan cache
    this._lastCutPlan = computeCutPlan(project, solved, {
      targetStockId: ui.cutSheetStockId,
      kerfMm: project.defaults.kerfMm,
      customStocks: this.store.stockLibrary.customStocks
    });

    // Estimate volume lazily only when BOM signatures change
    const volSig = solved.bom.map((b) => `${b.skuKey}:${b.qty}`).join('|');
    if (volSig !== this._lastVolSig) {
      this._lastVolSig = volSig;
      try {
        this._lastVolCm3 = estimateJointVolumeCm3(solved.bom);
      } catch {
        this._lastVolCm3 = 0;
      }
    }

    // Tabs
    this.$inspectorTabs.forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.inspectorTab));
    this.$drawerTabs.forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.drawerTab));
    this.$drawer.classList.toggle('collapsed', !ui.drawerOpen);

    // Render Template Modal (always sync visibility so closing via template apply hides backdrop)
    this.$modal.classList.toggle('hidden', !ui.templateModalOpen);
    if (reason === 'modal' || ui.templateModalOpen) {
      this._syncTemplateModal();
    }

    // Summary bar always updated
    this._renderDrawerSummary();

    // Skip expensive inspector/drawer HTML rebuild on pure hover or view slider scrubs
    if (reason !== 'hover' && reason !== 'view') {
      this._renderInspector();
      this._renderDrawerBody();
    } else if (reason === 'hover') {
      this.$drawerBody.querySelectorAll('.bom-row').forEach((row) => {
        row.classList.toggle('hovered', row.dataset.sku === ui.hoveredBomSku);
      });
    }
  }

  _renderDrawerSummary() {
    const { solved } = this.store;
    const cp = this._lastCutPlan;
    const ob = solved.outerBounds;
    const ib = solved.innerBounds;
    const estGrams = round1(this._lastVolCm3 * 1.24 * 0.45);
    this.$drawerSummary.innerHTML = `
      <div class="sum-chip"><span>Outer</span><strong>${ob.sizeX}×${ob.sizeZ}×${ob.sizeY}mm</strong></div>
      <div class="sum-chip"><span>Inner</span><strong>${ib.sizeX}×${ib.sizeZ}mm</strong></div>
      <div class="sum-chip"><span>Sheets</span><strong>${cp.uncutTotalQty} uncut · ${cp.cutSheetCount} cut</strong></div>
      <div class="sum-chip"><span>Joints</span><strong>${solved.stats.jointCount} (${solved.stats.uniqueSkuCount} SKUs)</strong></div>
      <div class="sum-chip"><span>Vol</span><strong>${this._lastVolCm3}cm³ (~${estGrams}g)</strong></div>
    `;
  }

  // -------------------------------------------------------------------------
  // Right Inspector
  // -------------------------------------------------------------------------

  _disposeJointMini() {
    if (this.jointMini) {
      this.jointMini.dispose();
      this.jointMini = null;
    }
  }

  _renderInspector() {
    const { ui } = this.store;
    if (ui.inspectorTab === 'defaults') {
      this._disposeJointMini();
      this._renderDefaultsInspector();
    } else if (ui.inspectorTab === 'library') {
      this._disposeJointMini();
      this._renderLibraryInspector();
    } else {
      if (ui.selectedJointInstanceId) {
        this._renderJointInspector(ui.selectedJointInstanceId);
      } else if (ui.selectedPanelId) {
        this._disposeJointMini();
        this._renderPanelInspector(ui.selectedPanelId);
      } else {
        this._disposeJointMini();
        this._renderOverviewInspector();
      }
    }
  }

  _renderOverviewInspector() {
    const { project, solved } = this.store;
    const cp = this._lastCutPlan;
    const ob = solved.outerBounds;
    this.$inspectorBody.innerHTML = `
      <div class="insp-section">
        <div class="insp-title">Assembly Overview</div>
        <div class="kv-grid">
          <div class="kv"><span>Outer W×D×H</span><strong>${ob.sizeX} × ${ob.sizeZ} × ${ob.sizeY}</strong></div>
          <div class="kv"><span>Inner Clear</span><strong>${solved.innerBounds.sizeX} × ${solved.innerBounds.sizeZ}</strong></div>
          <div class="kv"><span>Printed Joints</span><strong>${solved.stats.jointCount} (${solved.stats.uniqueSkuCount} SKUs)</strong></div>
          <div class="kv"><span>Auto-Splits</span><strong>${solved.stats.splitCount} panel(s)</strong></div>
          <div class="kv"><span>Uncut Stock</span><strong>${cp.uncutTotalQty} sheet(s)</strong></div>
          <div class="kv"><span>Custom Cut</span><strong>${cp.totalCustomPanels} panel(s)</strong></div>
        </div>
        <p class="insp-hint">Click any <strong>panel</strong> or <strong>printed joint</strong> in 3D to edit dimensions, material, fit tolerance, tilt angle, or preview the print orientation. Press <kbd>A</kbd> to snap extra sheets.</p>
      </div>
      <div class="insp-section">
        <div class="insp-title">Panels (${project.panels.length})</div>
        <div class="part-list">
          ${project.panels.map((p) => {
            const mat = findMaterial(project, p.materialId);
            const splitInfo = solved.panels.filter((sp) => sp.sourcePanelId === p.id);
            const badges = splitInfo.map((sp) => sp.badge).join(', ');
            return `
              <button type="button" class="part-list-item" data-sel-panel="${esc(p.id)}">
                <span class="badge-mini">${esc(badges)}</span>
                <span class="part-list-name">${esc(p.name)}</span>
                <span class="part-list-meta">${round1(mat.thicknessMm)}mm${p.tiltDeg ? ` · ${p.tiltDeg}°` : ''}</span>
              </button>`;
          }).join('')}
        </div>
      </div>
    `;
    this.$inspectorBody.querySelectorAll('[data-sel-panel]').forEach((btn) => {
      btn.addEventListener('click', () => this.store.selectPanel(btn.dataset.selPanel));
    });
  }

  _renderPanelInspector(panelId) {
    const { project, solved } = this.store;
    const panel = project.panels.find((p) => p.id === panelId);
    if (!panel) return this._renderOverviewInspector();

    const mat = findMaterial(project, panel.materialId);
    const allStocks = getAllStockPresets(this.store.stockLibrary.customStocks);
    const splitParts = solved.panels.filter((sp) => sp.sourcePanelId === panel.id);
    const crossing = solved.crossings.find((c) => c.primaryId === panel.id || c.secondaryId === panel.id);
    const axisLabel = panel.orientation === 'XZ' ? 'Y (Height)' : panel.orientation === 'XY' ? 'Z (Depth)' : 'X (Pos)';
    const axisIdx = panel.orientation === 'XZ' ? 1 : panel.orientation === 'XY' ? 2 : 0;

    this.$inspectorBody.innerHTML = `
      <div class="insp-section">
        <div class="insp-header-row">
          <span class="badge-pill">${esc(splitParts.map((s) => s.badge).join(' + ') || 'P')}</span>
          <input id="pi-name" class="insp-input" type="text" value="${esc(panel.name)}" />
        </div>
        ${splitParts.length > 1 ? `<div class="insp-note">Auto-split into <strong>${splitParts.length} non-colliding sub-panels</strong>: ${splitParts.map((s) => `${s.badge} (${round1(s.widthMm)}×${round1(s.heightMm)})`).join(', ')}</div>` : ''}
      </div>

      <div class="insp-section">
        <div class="insp-title">Sheet Size &amp; Stock Lock</div>
        <label class="field">
          <span>Stock Preset</span>
          <select id="pi-stock">
            <option value="">Custom Cut-to-Fit</option>
            ${allStocks.map((s) => `<option value="${esc(s.id)}" ${panel.stockPreset === s.id ? 'selected' : ''}>${esc(s.name)} (${s.widthMm}×${s.heightMm})</option>`).join('')}
          </select>
        </label>
        <label class="field field-check">
          <span>Keep Uncut (Lock Size)</span>
          <input id="pi-lock" type="checkbox" ${panel.lockedStock ? 'checked' : ''} />
        </label>
        <div class="two-col">
          <label class="field">
            <span>Width (mm)</span>
            <input id="pi-w" type="number" step="0.5" min="15" max="1000" value="${round1(panel.widthMm)}" ${panel.lockedStock ? 'disabled' : ''} />
          </label>
          <label class="field">
            <span>Height / Depth</span>
            <input id="pi-h" type="number" step="0.5" min="15" max="1000" value="${round1(panel.heightMm)}" ${panel.lockedStock ? 'disabled' : ''} />
          </label>
        </div>
        <label class="field">
          <span>Position ${axisLabel} (mm)</span>
          <input id="pi-pos" type="number" step="1" value="${round1(panel.center[axisIdx])}" />
        </label>
        ${panel.role === 'shelf' ? `
          <label class="field">
            <span>Tilt Angle <em id="pi-tilt-lbl">${panel.tiltDeg || 0}°</em></span>
            <input id="pi-tilt" type="range" min="-45" max="45" step="5" value="${panel.tiltDeg || 0}" />
          </label>` : ''}
      </div>

      <div class="insp-section">
        <div class="insp-title">Material &amp; Slot Fit</div>
        <label class="field">
          <span>Material Override</span>
          <select id="pi-mat">
            <option value="">Project Default (${esc(findMaterial(project, null).shortName)})</option>
            ${project.materials.map((m) => `<option value="${esc(m.id)}" ${panel.materialId === m.id ? 'selected' : ''}>${esc(m.name)} (${m.thicknessMm}mm)</option>`).join('')}
          </select>
        </label>
        <div class="field">
          <span>Joint Fit Tolerance (${round1(mat.thicknessMm)}mm slot)</span>
          <div class="seg-group">
            <button type="button" class="seg-btn ${panel.fitMode === 'press' ? 'active' : ''}" data-fit="press">Press (+${project.defaults.pressClearanceMm})</button>
            <button type="button" class="seg-btn ${panel.fitMode === 'slide' ? 'active' : ''}" data-fit="slide">Slide (+${project.defaults.slideClearanceMm})</button>
          </div>
        </div>
      </div>

      <div class="insp-section insp-actions">
        ${crossing ? `<button type="button" id="pi-swap" class="btn-sec">${crossing.primaryId === panel.id ? 'Let Crossing Stay Continuous' : 'Make Continuous (Swap Priority)'}</button>` : ''}
        <div class="two-col">
          <button type="button" id="pi-dup" class="btn-sec">Duplicate (D)</button>
          <button type="button" id="pi-del" class="btn-danger">Delete (Del)</button>
        </div>
      </div>
    `;

    this.$inspectorBody.querySelector('#pi-name').addEventListener('change', (e) => {
      this.store.updatePanel(panel.id, { name: e.target.value.trim() || panel.name });
    });

    this.$inspectorBody.querySelector('#pi-stock').addEventListener('change', (e) => {
      const sid = e.target.value || null;
      if (!sid) {
        this.store.updatePanel(panel.id, { stockPreset: null, lockedStock: false });
      } else {
        const s = allStocks.find((x) => x.id === sid);
        if (s) {
          this.store.updatePanel(panel.id, {
            stockPreset: s.id,
            lockedStock: true,
            widthMm: s.widthMm,
            heightMm: s.heightMm
          });
        }
      }
    });

    this.$inspectorBody.querySelector('#pi-lock').addEventListener('change', (e) => {
      this.store.updatePanel(panel.id, { lockedStock: e.target.checked });
    });
    this.$inspectorBody.querySelector('#pi-w').addEventListener('change', (e) => {
      this.store.updatePanel(panel.id, { widthMm: Math.max(15, Number(e.target.value) || panel.widthMm), stockPreset: null });
    });
    this.$inspectorBody.querySelector('#pi-h').addEventListener('change', (e) => {
      this.store.updatePanel(panel.id, { heightMm: Math.max(15, Number(e.target.value) || panel.heightMm), stockPreset: null });
    });
    this.$inspectorBody.querySelector('#pi-pos').addEventListener('change', (e) => {
      const next = [...panel.center];
      next[axisIdx] = Number(e.target.value) || 0;
      this.store.updatePanel(panel.id, { center: next });
    });

    const tiltInput = this.$inspectorBody.querySelector('#pi-tilt');
    if (tiltInput) {
      tiltInput.addEventListener('input', (e) => {
        const v = Number(e.target.value) || 0;
        this.$inspectorBody.querySelector('#pi-tilt-lbl').textContent = `${v}°`;
        this.store.updatePanel(panel.id, { tiltDeg: v }, false);
      });
      tiltInput.addEventListener('change', (e) => {
        this.store.updatePanel(panel.id, { tiltDeg: Number(e.target.value) || 0 }, true);
      });
    }

    this.$inspectorBody.querySelector('#pi-mat').addEventListener('change', (e) => {
      this.store.updatePanel(panel.id, { materialId: e.target.value || null });
    });

    this.$inspectorBody.querySelectorAll('[data-fit]').forEach((b) => {
      b.addEventListener('click', () => {
        this.store.updatePanel(panel.id, { fitMode: b.dataset.fit });
      });
    });

    const swapBtn = this.$inspectorBody.querySelector('#pi-swap');
    if (swapBtn && crossing) {
      swapBtn.addEventListener('click', () => {
        this.store.swapCrossingPriority(crossing.primaryId, crossing.secondaryId);
        this.onToast('Swapped continuous crossing priority');
      });
    }

    this.$inspectorBody.querySelector('#pi-dup').addEventListener('click', () => {
      this.store.duplicatePanel(panel.id);
      this.onToast('Panel duplicated');
    });
    this.$inspectorBody.querySelector('#pi-del').addEventListener('click', () => {
      this.store.deletePanel(panel.id);
      this.onToast('Panel deleted');
    });
  }

  _renderJointInspector(instanceId) {
    const { project, solved } = this.store;
    const inst = solved.joints.find((j) => j.instanceId === instanceId);
    if (!inst) return this._renderOverviewInspector();
    const bom = solved.bom.find((b) => b.skuKey === inst.skuKey);
    const accent = JOINT_FAMILY_COLORS[inst.family] || '#f59e0b';

    this.$inspectorBody.innerHTML = `
      <div class="insp-section">
        <div class="insp-header-row">
          <span class="badge-pill" style="background:${accent};color:#0b0f17">${esc(inst.badge)}</span>
          <strong class="insp-joint-name">${esc(bom?.familyLabel || inst.family)}</strong>
        </div>
        <div class="joint-preview-wrap">
          <canvas id="joint-mini-canvas" width="260" height="155"></canvas>
          <span class="joint-preview-tag">Print orientation · flat on Z = 0</span>
        </div>
        <div class="kv-grid">
          <div class="kv"><span>Qty Needed</span><strong>${bom?.qty || 1} pcs</strong></div>
          <div class="kv"><span>Role</span><strong>${esc(inst.reason)}</strong></div>
          <div class="kv"><span>Wall</span><strong>${project.defaults.wallThicknessMm} mm</strong></div>
          <div class="kv"><span>Slot Depth</span><strong>${project.defaults.slotDepthMm} mm</strong></div>
        </div>
        <p class="insp-hint"><strong>Specs:</strong> ${esc(inst.description || bom?.description)}${inst.sideTag ? ` · Chiral pair (${inst.sideTag})` : ''}</p>
        <div class="two-col">
          <button type="button" id="ji-focus" class="btn-sec">Focus 3D</button>
          <button type="button" id="ji-stl" class="btn-primary">Download .STL</button>
        </div>
      </div>
    `;

    const canvas = this.$inspectorBody.querySelector('#joint-mini-canvas');
    this._disposeJointMini();
    this.jointMini = new JointPreviewMini(canvas);
    this.jointMini.showJoint(bom || inst, project.defaults.filamentColor || '#f59e0b');

    this.$inspectorBody.querySelector('#ji-focus').addEventListener('click', () => {
      this.studio.focusJoint(inst.instanceId);
    });
    this.$inspectorBody.querySelector('#ji-stl').addEventListener('click', () => {
      if (bom) this.downloadSingleJointStl(bom);
    });
  }

  _renderDefaultsInspector() {
    const { project } = this.store;
    const d = project.defaults;
    this.$inspectorBody.innerHTML = `
      <div class="insp-section">
        <div class="insp-title">Global Sheet Material</div>
        <label class="field">
          <span>Default Material</span>
          <select id="def-mat">
            ${project.materials.map((m) => `<option value="${esc(m.id)}" ${d.materialId === m.id ? 'selected' : ''}>${esc(m.name)} (${m.thicknessMm}mm)</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="insp-section">
        <div class="insp-title">Joint Fit Geometry (Hardware-Agnostic)</div>
        <label class="field">
          <span>Slot Depth <em>${d.slotDepthMm} mm</em></span>
          <input id="def-depth" type="range" min="8" max="22" step="1" value="${d.slotDepthMm}" />
        </label>
        <label class="field">
          <span>Wall Thickness <em>${d.wallThicknessMm} mm</em></span>
          <input id="def-wall" type="range" min="1.6" max="4.0" step="0.2" value="${d.wallThicknessMm}" />
        </label>
        <label class="field">
          <span>Clip Length <em>${d.clipLengthMm} mm</em></span>
          <input id="def-len" type="range" min="14" max="36" step="2" value="${d.clipLengthMm}" />
        </label>
        <div class="two-col">
          <label class="field">
            <span>Press +Clear (mm)</span>
            <input id="def-press" type="number" step="0.05" min="0" max="1" value="${d.pressClearanceMm}" />
          </label>
          <label class="field">
            <span>Slide +Clear (mm)</span>
            <input id="def-slide" type="number" step="0.05" min="0.1" max="1.5" value="${d.slideClearanceMm}" />
          </label>
        </div>
        <label class="field">
          <span>Mid-Span Stiffener Every (mm)</span>
          <input id="def-stiff" type="number" step="10" min="80" max="500" value="${d.stiffenerThresholdMm}" />
        </label>
        <label class="field field-check">
          <span>Stackable Corner Pins &amp; Recesses</span>
          <input id="def-stack" type="checkbox" ${d.stackableCorners ? 'checked' : ''} />
        </label>
        <p class="insp-hint">No printer or slicer profile needed — adjust clearance slightly if your test clip feels tight or loose, then export clean Z=0 watertight meshes.</p>
      </div>
    `;

    const bind = (id, key, isBool = false) => {
      const el = this.$inspectorBody.querySelector(id);
      if (!el) return;
      el.addEventListener('change', () => {
        const val = isBool ? el.checked : (el.tagName === 'SELECT' ? el.value : Number(el.value));
        this.store.mutateProject((draft) => { draft.defaults[key] = val; }, 'defaults', true);
      });
    };
    bind('#def-mat', 'materialId');
    bind('#def-depth', 'slotDepthMm');
    bind('#def-wall', 'wallThicknessMm');
    bind('#def-len', 'clipLengthMm');
    bind('#def-press', 'pressClearanceMm');
    bind('#def-slide', 'slideClearanceMm');
    bind('#def-stiff', 'stiffenerThresholdMm');
    bind('#def-stack', 'stackableCorners', true);
  }

  _renderLibraryInspector() {
    const { customStocks, customMaterials } = this.store.stockLibrary;
    this.$inspectorBody.innerHTML = `
      <div class="insp-section">
        <div class="insp-title">My Stock Sheet Sizes</div>
        <div class="lib-list">
          ${customStocks.length === 0 ? '<div class="insp-hint">No custom sheets saved yet.</div>' : customStocks.map((s) => `
            <div class="lib-item">
              <span><strong>${esc(s.name)}</strong> (${s.widthMm}×${s.heightMm})</span>
              <button type="button" class="btn-icon-del" data-del-stock="${esc(s.id)}">×</button>
            </div>`).join('')}
        </div>
        <div class="lib-add">
          <input id="lib-s-name" type="text" placeholder="e.g. Shelf Cut 400×200" />
          <div class="two-col">
            <input id="lib-s-w" type="number" placeholder="W (mm)" value="350" />
            <input id="lib-s-h" type="number" placeholder="H (mm)" value="250" />
          </div>
          <button type="button" id="lib-s-add" class="btn-sec">+ Save Stock Sheet</button>
        </div>
      </div>

      <div class="insp-section">
        <div class="insp-title">My Custom Materials</div>
        <div class="lib-list">
          ${customMaterials.length === 0 ? '<div class="insp-hint">Save your favorite local plexiglass, birch ply, or cardboard thicknesses here.</div>' : customMaterials.map((m) => `
            <div class="lib-item">
              <span><i class="dot" style="background:${m.color}"></i><strong>${esc(m.name)}</strong> (${m.thicknessMm}mm)</span>
              <button type="button" class="btn-icon-del" data-del-mat="${esc(m.id)}">×</button>
            </div>`).join('')}
        </div>
        <div class="lib-add">
          <input id="lib-m-name" type="text" placeholder="e.g. Birch Ply 3.2mm" />
          <div class="two-col">
            <input id="lib-m-t" type="number" step="0.1" min="1" max="12" value="3.2" />
            <select id="lib-m-type">
              <option value="acrylic-clear">Clear Acrylic</option>
              <option value="acrylic-frosted">Frosted Acrylic</option>
              <option value="matte">Wood / Board</option>
            </select>
          </div>
          <button type="button" id="lib-m-add" class="btn-sec">+ Save Material</button>
        </div>
      </div>
    `;

    this.$inspectorBody.querySelector('#lib-s-add').addEventListener('click', () => {
      const name = this.$inspectorBody.querySelector('#lib-s-name').value.trim();
      const widthMm = Number(this.$inspectorBody.querySelector('#lib-s-w').value) || 200;
      const heightMm = Number(this.$inspectorBody.querySelector('#lib-s-h').value) || 150;
      if (!name) return this.onToast('Enter a stock sheet name', true);
      this.store.addCustomStock({ name, widthMm, heightMm });
      this.onToast(`Saved stock preset: ${name}`);
    });
    this.$inspectorBody.querySelectorAll('[data-del-stock]').forEach((b) => {
      b.addEventListener('click', () => this.store.removeCustomStock(b.dataset.delStock));
    });

    this.$inspectorBody.querySelector('#lib-m-add').addEventListener('click', () => {
      const name = this.$inspectorBody.querySelector('#lib-m-name').value.trim();
      const thicknessMm = Number(this.$inspectorBody.querySelector('#lib-m-t').value) || 3;
      const type = this.$inspectorBody.querySelector('#lib-m-type').value;
      if (!name) return this.onToast('Enter a material name', true);
      const color = type === 'matte' ? '#d4a373' : '#cffafe';
      this.store.addCustomMaterial({ name, thicknessMm, type, color });
      this.onToast(`Saved material: ${name}`);
    });
    this.$inspectorBody.querySelectorAll('[data-del-mat]').forEach((b) => {
      b.addEventListener('click', () => this.store.removeCustomMaterial(b.dataset.delMat));
    });
  }

  // -------------------------------------------------------------------------
  // Workshop Drawer
  // -------------------------------------------------------------------------

  _renderDrawerBody() {
    const tab = this.store.ui.drawerTab;
    if (!this.store.ui.drawerOpen) return;
    if (tab === 'bom') this._renderBomTab();
    else if (tab === 'cut') this._renderCutGuideTab();
    else this._renderExportTab();
  }

  _renderBomTab() {
    const { solved, ui } = this.store;
    if (solved.bom.length === 0) {
      this.$drawerBody.innerHTML = `<div class="empty-msg">Add walls or dividers (press <kbd>A</kbd>) to automatically generate 3D-printed joints.</div>`;
      return;
    }
    this.$drawerBody.innerHTML = `
      <table class="bom-table">
        <thead>
          <tr><th>Code</th><th>Joint Type</th><th>Specs &amp; Chiral Side</th><th>Qty</th><th>Action</th></tr>
        </thead>
        <tbody>
          ${solved.bom.map((b) => `
            <tr class="bom-row ${ui.hoveredBomSku === b.skuKey ? 'hovered' : ''}" data-sku="${esc(b.skuKey)}">
              <td><span class="badge-pill" style="background:${JOINT_FAMILY_COLORS[b.family] || '#f59e0b'};color:#0b0f17">${esc(b.badge)}</span></td>
              <td><strong>${esc(b.familyLabel)}</strong></td>
              <td class="mono">${esc(b.description)}${b.sideTag ? ` <span class="chiral-tag">${esc(b.sideTag)}</span>` : ''}</td>
              <td><strong class="qty-pill">×${b.qty}</strong></td>
              <td><button type="button" class="btn-mini" data-dl-sku="${esc(b.skuKey)}">.STL</button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    `;

    this.$drawerBody.querySelectorAll('.bom-row').forEach((row) => {
      row.addEventListener('mouseenter', () => {
        this.store.setUI({ hoveredBomSku: row.dataset.sku }, 'hover');
      });
      row.addEventListener('mouseleave', () => {
        if (this.store.ui.hoveredBomSku === row.dataset.sku) {
          this.store.setUI({ hoveredBomSku: null }, 'hover');
        }
      });
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const bom = solved.bom.find((x) => x.skuKey === row.dataset.sku);
        if (bom?.instanceIds?.[0]) {
          this.store.selectJoint(bom.instanceIds[0]);
          this.studio.focusJoint(bom.instanceIds[0]);
        }
      });
    });

    this.$drawerBody.querySelectorAll('[data-dl-sku]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const bom = solved.bom.find((x) => x.skuKey === btn.dataset.dlSku);
        if (bom) this.downloadSingleJointStl(bom);
      });
    });
  }

  _renderCutGuideTab() {
    const cp = this._lastCutPlan;
    const allStocks = getAllStockPresets(this.store.stockLibrary.customStocks);
    const svgMarkup = generateCutGuideSvg(cp, 'dark', null, { layout: 'horizontal' });

    this.$drawerBody.innerHTML = `
      <div class="cut-toolbar">
        <label class="cut-ctl">
          <span>Target Stock Sheet:</span>
          <select id="cut-stock-sel">
            ${allStocks.map((s) => `<option value="${esc(s.id)}" ${cp.targetStock.id === s.id ? 'selected' : ''}>${esc(s.name)} (${s.widthMm}×${s.heightMm} mm)</option>`).join('')}
          </select>
        </label>
        <label class="cut-ctl">
          <span>Kerf (mm):</span>
          <input id="cut-kerf" type="number" step="0.1" min="0" max="5" value="${cp.kerfMm}" />
        </label>
        <div class="cut-uncut-chips">
          ${cp.uncutSheets.map((u) => `<span class="stock-chip"><strong>${u.qty}×</strong> Uncut ${esc(u.stockPreset)} (${esc(u.materialName)})</span>`).join('')}
          <span class="stock-chip cut-chip"><strong>${cp.cutSheetCount}×</strong> ${esc(cp.targetStock.id)} to cut (${cp.totalCustomPanels} pcs)</span>
        </div>
        <button type="button" id="btn-dl-svg" class="btn-sec">Download 1:1 .SVG</button>
      </div>
      ${cp.oversized.length > 0 ? `<div class="cut-warn">Oversized for ${esc(cp.targetStock.name)}: ${cp.oversized.map((o) => `${o.badge} (${esc(o.reason)})`).join('; ')}</div>` : ''}
      <div class="cut-svg-wrap">${svgMarkup}</div>
    `;

    this.$drawerBody.querySelector('#cut-stock-sel').addEventListener('change', (e) => {
      this.store.setUI({ cutSheetStockId: e.target.value }, 'ui');
    });
    this.$drawerBody.querySelector('#cut-kerf').addEventListener('change', (e) => {
      const val = Math.max(0, Number(e.target.value) || 0);
      this.store.mutateProject((d) => { d.defaults.kerfMm = val; }, 'defaults', false);
    });
    this.$drawerBody.querySelector('#btn-dl-svg').addEventListener('click', () => {
      const lightSvg = generateCutGuideSvg(cp, 'light');
      triggerDownload(lightSvg, `${slugifyName(this.store.project.name)}_CutGuide_1to1.svg`, 'image/svg+xml');
      this.onToast('Downloaded 1:1 physical-scale SVG');
    });
  }

  _renderExportTab() {
    this.$drawerBody.innerHTML = `
      <div class="export-grid">
        <div class="export-card">
          <strong>Complete Print Pack (.ZIP)</strong>
          <p>Individual SKU <code>.stl</code> files + <code>All_Joints_Plate.3mf</code> + <code>FitTestClip.stl</code> + <code>CutGuide_1to1.svg</code> + <code>BOM.md</code> + <code>project.json</code></p>
          <button type="button" id="exp-zip" class="btn-primary">Download .ZIP</button>
        </div>
        <div class="export-card">
          <strong>All Joints Build Plate (.3MF)</strong>
          <p>Every required joint quantity neatly laid flat at <code>Z = 0</code> ready to drag straight into any slicer.</p>
          <button type="button" id="exp-3mf" class="btn-sec">Download .3MF</button>
        </div>
        <div class="export-card">
          <strong>Calibration Fit Gauge (.STL)</strong>
          <p>Tiny ~2g test clip (1 notch = press, 2 notches = slide) for verifying your sheet thickness first.</p>
          <button type="button" id="exp-fit" class="btn-sec">Download FitTestClip.stl</button>
        </div>
        <div class="export-card">
          <strong>Project File &amp; Share Link</strong>
          <p>Save portable <code>.json</code> locally (or drag-and-drop onto canvas) or copy a compressed <code>#s=z...</code> URL.</p>
          <div class="two-col">
            <button type="button" id="exp-json" class="btn-sec">Save .JSON</button>
            <button type="button" id="exp-share" class="btn-sec">Copy URL</button>
          </div>
        </div>
      </div>
    `;

    this.$drawerBody.querySelector('#exp-zip').addEventListener('click', () => this.downloadPrintPackZip());
    this.$drawerBody.querySelector('#exp-3mf').addEventListener('click', () => this.downloadPlate3mf());
    this.$drawerBody.querySelector('#exp-fit').addEventListener('click', () => this.downloadFitTestStl());
    this.$drawerBody.querySelector('#exp-json').addEventListener('click', () => this.downloadJson());
    this.$drawerBody.querySelector('#exp-share').addEventListener('click', () => this.copyShareUrl());
  }

  // -------------------------------------------------------------------------
  // Export Actions
  // -------------------------------------------------------------------------

  downloadSingleJointStl(bomItem) {
    const { printMesh } = buildJointMesh(bomItem);
    const bytes = meshToBinaryStl(printMesh, `${bomItem.badge} ${bomItem.family} - units: mm`);
    triggerDownload(bytes, bomItem.fileName, 'application/sla');
    this.onToast(`Downloaded ${bomItem.fileName}`);
  }

  downloadFitTestStl() {
    const { project } = this.store;
    const mat = findMaterial(project, null);
    const { printMesh } = buildFitTestClipMesh({
      thicknessMm: mat.thicknessMm,
      pressClearanceMm: project.defaults.pressClearanceMm,
      slideClearanceMm: project.defaults.slideClearanceMm,
      wallThicknessMm: project.defaults.wallThicknessMm
    });
    const name = `FitTestClip_${mat.thicknessMm}mm.stl`;
    triggerDownload(meshToBinaryStl(printMesh, name), name, 'application/sla');
    this.onToast(`Downloaded ${name}`);
  }

  downloadPlate3mf() {
    const { project, solved } = this.store;
    const mat = findMaterial(project, null);
    const bytes = buildPlate3mf(solved.bom, true, {
      thicknessMm: mat.thicknessMm,
      pressClearanceMm: project.defaults.pressClearanceMm,
      slideClearanceMm: project.defaults.slideClearanceMm,
      wallThicknessMm: project.defaults.wallThicknessMm
    });
    const name = `${slugifyName(project.name)}_AllJoints.3mf`;
    triggerDownload(bytes, name, 'model/3mf');
    this.onToast(`Downloaded ${name}`);
  }

  downloadPrintPackZip() {
    const { project, solved } = this.store;
    const bytes = buildFullPrintPackZip(project, solved, {
      cutPlan: this._lastCutPlan,
      customStocks: this.store.stockLibrary.customStocks
    });
    const name = `${slugifyName(project.name)}_PrintPack.zip`;
    triggerDownload(bytes, name, 'application/zip');
    this.onToast(`Downloaded ${name} (${solved.stats.jointCount} joints + cut guide)`);
  }

  downloadJson() {
    const name = `${slugifyName(this.store.project.name)}.json`;
    triggerDownload(JSON.stringify(this.store.project, null, 2), name, 'application/json');
    this.onToast(`Saved ${name}`);
  }

  async copyShareUrl() {
    const hash = await encodeProjectHash(this.store.project);
    const url = `${window.location.origin}${window.location.pathname}#s=${hash}`;
    window.history.replaceState(null, '', `#s=${hash}`);
    try {
      await navigator.clipboard.writeText(url);
      this.onToast('Share URL copied to clipboard!');
    } catch {
      this.onToast('Share URL updated in address bar');
    }
  }
}
