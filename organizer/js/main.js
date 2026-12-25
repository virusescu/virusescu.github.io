// Application entry point: wires store, Three.js viewport, dimensions overlay, interactions,
// UI panels, URL hash loading, autosave recovery, and drag-and-drop JSON loading.

import { OrganizerStore } from './state.js';
import { buildTemplate } from './templates.js';
import { computeSnapCandidates } from './solver.js';
import { StudioScene3D } from './scene3d.js';
import { DimensionsOverlay } from './dimensions.js';
import { InteractionsController } from './interactions.js';
import { StudioUI } from './ui.js';
import { loadProjectFromUrlHash, wireDragDropJson } from './shareState.js';

function showToast(msg, isError = false) {
  const host = document.getElementById('toast-host');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast${isError ? ' error' : ''}`;
  el.textContent = msg;
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

async function boot() {
  // Priority: URL hash (#s=z...) -> localStorage autosave -> rich A4 Desk Caddy default template!
  let initialProject = null;
  try {
    initialProject = await loadProjectFromUrlHash();
  } catch {
    initialProject = null;
  }
  if (!initialProject) {
    initialProject = OrganizerStore.loadAutosave();
  }
  if (!initialProject) {
    initialProject = buildTemplate('a4-desk-caddy');
  }

  const store = new OrganizerStore(initialProject);
  const studio = new StudioScene3D(document.getElementById('viewport'));
  const dims = new DimensionsOverlay(studio);
  new InteractionsController(store, studio, showToast);
  const ui = new StudioUI(store, studio, showToast);

  // Sync CSS2D badge positions smoothly during exploded view animation frames
  studio.onExplodeTick(() => dims.syncPositions());

  const refreshSnapGhosts = () => {
    if (store.ui.activeTool === 'add-panel') {
      const cands = computeSnapCandidates(store.project, store.solved, store.ui.addPanelRole, store.ui.addPanelTiltDeg);
      studio.setSnapCandidates(cands);
    } else {
      studio.setSnapCandidates([]);
    }
  };

  store.subscribe((_, reason) => {
    if (reason === 'hover') {
      studio.updateHighlights(store.ui, store.project.defaults.filamentColor);
      dims.rebuild(store.solved, store.ui);
      ui.render(reason);
      return;
    }
    if (reason === 'view') {
      studio.updateHighlights(store.ui, store.project.defaults.filamentColor);
      dims.rebuild(store.solved, store.ui);
      ui.render(reason);
      return;
    }
    if (reason === 'modal' || reason === 'ui') {
      ui.render(reason);
      return;
    }
    if (reason === 'selection') {
      if (window.innerWidth <= 900 && inspectorEl && (store.ui.selectedPanelId || store.ui.selectedJointInstanceId)) {
        inspectorEl.classList.remove('collapsed');
      }
      studio.updateHighlights(store.ui, store.project.defaults.filamentColor);
      dims.rebuild(store.solved, store.ui);
      ui.render(reason);
      return;
    }
    if (reason === 'tool') {
      refreshSnapGhosts();
      ui.render(reason);
      return;
    }

    // Structural project / template / undo / redo / filament change
    studio.rebuildAssembly(store.project, store.solved, store.ui);
    dims.rebuild(store.solved, store.ui);
    refreshSnapGhosts();
    ui.render(reason);
  });

  const inspectorEl = document.getElementById('inspector');
  if (window.innerWidth <= 900 && inspectorEl) {
    inspectorEl.classList.add('collapsed');
  }

  // Initial render & framing
  studio.rebuildAssembly(store.project, store.solved, store.ui);
  dims.rebuild(store.solved, store.ui);
  ui.render('init');
  studio.fitCamera(store.solved.outerBounds, true);

  // Drag & drop .json loading
  wireDragDropJson(
    document.getElementById('drop-overlay'),
    (parsed, fileName) => {
      store.loadProject(parsed, 'load');
      studio.fitCamera(store.solved.outerBounds, false);
      showToast(`Imported ${fileName}`);
    },
    (err) => showToast(err.message || 'Invalid JSON file', true)
  );

  // Expose tiny read-only debug hook for headless checks
  window.__organizer = {
    store,
    getStats: () => ({ ...store.solved.stats, outer: store.solved.outerBounds, inner: store.solved.innerBounds })
  };
}

boot().catch((err) => {
  console.error('Organizer startup failed:', err);
  showToast('Failed to start 3D organizer: ' + err.message, true);
});
