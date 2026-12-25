// Raycasting selection (panels & joints), ghosted + Snap Panel placement, and keyboard shortcuts.

import * as THREE from 'three';

export class InteractionsController {
  constructor(store, studioScene, onToast) {
    this.store = store;
    this.studio = studioScene;
    this.onToast = onToast;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._downPos = { x: 0, y: 0 };
    this._hoveredSnapId = null;

    const el = studioScene.renderer.domElement;
    el.addEventListener('pointerdown', (e) => {
      this._downPos.x = e.clientX;
      this._downPos.y = e.clientY;
    });
    el.addEventListener('pointermove', (e) => this._onPointerMove(e));
    el.addEventListener('pointerup', (e) => this._onPointerUp(e));

    window.addEventListener('keydown', (e) => this._onKeyDown(e));
  }

  _updatePointer(e) {
    const rect = this.studio.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.studio.camera);
  }

  _onPointerMove(e) {
    const el = this.studio.renderer.domElement;
    if (this.store.ui.activeTool === 'add-panel') {
      this._updatePointer(e);
      const targets = this.studio.snapMeshes.map((s) => s.mesh);
      const hits = this.raycaster.intersectObjects(targets, false);
      const hitId = hits.length > 0 ? hits[0].object.userData.candidateId : null;
      if (hitId !== this._hoveredSnapId) {
        this._hoveredSnapId = hitId;
        this.studio.setHoveredSnap(hitId);
        el.style.cursor = hitId ? 'copy' : 'crosshair';
      }
      return;
    }

    // Subtle pointer cue over selectable parts
    this._updatePointer(e);
    const targets = [
      ...this.studio.jointMeshes.map((j) => j.mesh),
      ...this.studio.panelMeshes.map((p) => p.mesh)
    ];
    const hits = this.raycaster.intersectObjects(targets, false);
    el.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  }

  _onPointerUp(e) {
    if (e.button !== 0) return;
    // Distinguish click from camera orbit drag!
    if (Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y) > 5) return;

    this._updatePointer(e);

    if (this.store.ui.activeTool === 'add-panel') {
      const targets = this.studio.snapMeshes.map((s) => s.mesh);
      const hits = this.raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const cand = hits[0].object.userData.candidate;
        this.store.mutateProject((draft) => {
          draft.panels.push({
            id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            ...cand.panel
          });
        }, 'panel-add', true);
        if (this.onToast) this.onToast(`Added ${cand.panel.name}`);
      }
      return;
    }

    // Prefer joints on direct click (smaller targets), then panels
    const jointHits = this.raycaster.intersectObjects(
      this.studio.jointMeshes.map((j) => j.mesh),
      false
    );
    if (jointHits.length > 0) {
      const instId = jointHits[0].object.userData.instanceId;
      this.store.selectJoint(instId);
      return;
    }

    const panelHits = this.raycaster.intersectObjects(
      this.studio.panelMeshes.map((p) => p.mesh),
      false
    );
    if (panelHits.length > 0) {
      const pid = panelHits[0].object.userData.panelId;
      this.store.selectPanel(pid);
      return;
    }

    // Clicked empty backdrop -> deselect
    if (this.store.ui.selectedPanelId || this.store.ui.selectedJointInstanceId) {
      this.store.setUI({ selectedPanelId: null, selectedJointInstanceId: null }, 'selection');
    }
  }

  _onKeyDown(e) {
    const tag = (e.target?.tagName || '').toLowerCase();
    const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';
    const mod = e.ctrlKey || e.metaKey;

    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      if (isTyping) return;
      e.preventDefault();
      if (this.store.undo() && this.onToast) this.onToast('Undid last change');
      return;
    }
    if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
      if (isTyping) return;
      e.preventDefault();
      if (this.store.redo() && this.onToast) this.onToast('Redid change');
      return;
    }
    if (isTyping) return;

    if (e.key === 'Escape') {
      if (this.store.ui.templateModalOpen) {
        this.store.setUI({ templateModalOpen: false }, 'modal');
      } else if (this.store.ui.activeTool !== 'select') {
        this.store.setUI({ activeTool: 'select' }, 'tool');
      } else {
        this.store.setUI({ selectedPanelId: null, selectedJointInstanceId: null }, 'selection');
      }
      return;
    }

    if ((e.key === 'Delete' || e.key === 'Backspace') && this.store.ui.selectedPanelId) {
      e.preventDefault();
      this.store.deletePanel(this.store.ui.selectedPanelId);
      if (this.onToast) this.onToast('Panel deleted (Ctrl+Z to undo)');
      return;
    }

    if (e.key.toLowerCase() === 'd' && this.store.ui.selectedPanelId) {
      e.preventDefault();
      this.store.duplicatePanel(this.store.ui.selectedPanelId);
      if (this.onToast) this.onToast('Panel duplicated');
      return;
    }

    if (e.key.toLowerCase() === 'a') {
      e.preventDefault();
      const next = this.store.ui.activeTool === 'add-panel' ? 'select' : 'add-panel';
      this.store.setUI({ activeTool: next }, 'tool');
      return;
    }

    if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      this.studio.fitCamera(this.store.solved.outerBounds, false);
      return;
    }

    if (e.key.toLowerCase() === 'e') {
      e.preventDefault();
      const next = this.store.ui.explodeAmount > 0.1 ? 0 : 0.72;
      this.store.setUI({ explodeAmount: next }, 'view');
    }
  }
}
