// 3D CAD dimension lines (True Outer Footprint + Clear Inner Space) & CSS2D part badges (P1/J1...)

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { JOINT_FAMILY_COLORS, round1 } from './constants.js';

function createDimLine(pA, pB, colorHex, labelText, offsetVec) {
  const group = new THREE.Group();
  const a = new THREE.Vector3(...pA).add(offsetVec);
  const b = new THREE.Vector3(...pB).add(offsetVec);

  const lineMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
  const extMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.35 });

  // Main dimension line
  const mainGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
  group.add(new THREE.Line(mainGeo, lineMat));

  // Extension lines
  const a0 = new THREE.Vector3(...pA);
  const b0 = new THREE.Vector3(...pB);
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a0, a]), extMat));
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([b0, b]), extMat));

  // End tick marks perpendicular to line
  const dir = new THREE.Vector3().subVectors(b, a).normalize();
  const tickDir = Math.abs(dir.y) > 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const tickLen = 4.5;
  group.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([a.clone().addScaledVector(tickDir, -tickLen), a.clone().addScaledVector(tickDir, tickLen)]),
    lineMat
  ));
  group.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([b.clone().addScaledVector(tickDir, -tickLen), b.clone().addScaledVector(tickDir, tickLen)]),
    lineMat
  ));

  // Label pill
  const div = document.createElement('div');
  div.className = 'cad-dim-label';
  div.textContent = labelText;
  const label = new CSS2DObject(div);
  label.position.copy(a).add(b).multiplyScalar(0.5);
  group.add(label);

  return group;
}

export class DimensionsOverlay {
  constructor(studioScene) {
    this.studio = studioScene;
    this.badgeItems = []; // { cssObj, targetObj, type }
  }

  _clear(group) {
    while (group.children.length) {
      const c = group.children.pop();
      c.traverse((node) => {
        if (node.element && node.element.parentNode) {
          node.element.parentNode.removeChild(node.element);
        }
        if (node.geometry) node.geometry.dispose();
        if (node.material) node.material.dispose();
      });
    }
  }

  rebuild(solved, uiState) {
    this._clear(this.studio.dimensionGroup);
    this._clear(this.studio.badgeGroup);
    this.badgeItems = [];

    if (uiState.showDimensions && solved.panels.length > 0) {
      const ob = solved.outerBounds;
      const ib = solved.innerBounds;

      // Outer Width (front bottom)
      this.studio.dimensionGroup.add(
        createDimLine(
          [ob.minX, ob.minY, ob.maxZ],
          [ob.maxX, ob.minY, ob.maxZ],
          '#22d3ee',
          `OUTER W ${ob.sizeX} mm`,
          new THREE.Vector3(0, 0, 28)
        )
      );

      // Outer Depth (right bottom)
      this.studio.dimensionGroup.add(
        createDimLine(
          [ob.maxX, ob.minY, ob.minZ],
          [ob.maxX, ob.minY, ob.maxZ],
          '#22d3ee',
          `OUTER D ${ob.sizeZ} mm`,
          new THREE.Vector3(28, 0, 0)
        )
      );

      // Outer Height (front-right vertical, offset cleanly past corner joint)
      this.studio.dimensionGroup.add(
        createDimLine(
          [ob.maxX, ob.minY, ob.maxZ],
          [ob.maxX, ob.maxY, ob.maxZ],
          '#22d3ee',
          `H ${ob.sizeY} mm`,
          new THREE.Vector3(44, 0, 28)
        )
      );

      // Inner Clear Width (hovering above top rim so it stays readable across dividers)
      if (ib.sizeX > 30 && Math.abs(ob.sizeX - ib.sizeX) > 2) {
        this.studio.dimensionGroup.add(
          createDimLine(
            [ib.minX, ob.maxY, ib.minZ + (ib.maxZ - ib.minZ) * 0.5],
            [ib.maxX, ob.maxY, ib.minZ + (ib.maxZ - ib.minZ) * 0.5],
            '#f59e0b',
            `CLEAR ${ib.sizeX} mm`,
            new THREE.Vector3(0, 24, 0)
          )
        );
      }

      // Highlight selected panel exact raw sheet dimensions
      if (uiState.selectedPanelId) {
        const sp = solved.panels.find((p) => p.sourcePanelId === uiState.selectedPanelId || p.id === uiState.selectedPanelId);
        if (sp) {
          const el = document.createElement('div');
          el.className = 'cad-dim-label cad-dim-selected';
          el.textContent = `${sp.badge}: ${round1(sp.widthMm)} × ${round1(sp.heightMm)} × ${round1(sp.thicknessMm)} mm${sp.tiltDeg ? ` · ${sp.tiltDeg}°` : ''}`;
          const lbl = new CSS2DObject(el);
          lbl.position.set(sp.center[0], sp.bounds.maxY + 14, sp.center[2]);
          this.studio.dimensionGroup.add(lbl);
        }
      }
    }

    if (uiState.showBadges) {
      // Panel badges (P1, P2...)
      for (const pm of this.studio.panelMeshes) {
        const p = pm.panel;
        const div = document.createElement('div');
        div.className = `cad-badge cad-badge-panel${uiState.selectedPanelId === p.sourcePanelId ? ' active' : ''}`;
        div.textContent = p.badge;
        const cssObj = new CSS2DObject(div);
        cssObj.position.copy(pm.mesh.position);
        this.studio.badgeGroup.add(cssObj);
        this.badgeItems.push({ cssObj, targetObj: pm.mesh, yOffset: 0 });
      }

      // Joint badges (deduplicated slightly visually: show all when exploded > 0.15 or hovered/selected; otherwise 1 representative per SKU + selected!)
      const seenSku = new Set();
      for (const jm of this.studio.jointMeshes) {
        const j = jm.joint;
        const isBomHover = uiState.hoveredBomSku === j.skuKey;
        const isSel = uiState.selectedJointInstanceId === j.instanceId;
        const showAll = uiState.explodeAmount > 0.15 || isBomHover;
        if (!showAll && !isSel && seenSku.has(j.skuKey)) continue;
        seenSku.add(j.skuKey);

        const div = document.createElement('div');
        div.className = `cad-badge cad-badge-joint${isSel || isBomHover ? ' active' : ''}`;
        div.style.setProperty('--badge-accent', JOINT_FAMILY_COLORS[j.family] || '#f59e0b');
        div.textContent = j.badge;
        const cssObj = new CSS2DObject(div);
        cssObj.position.copy(jm.mesh.position);
        this.studio.badgeGroup.add(cssObj);
        this.badgeItems.push({ cssObj, targetObj: jm.mesh, yOffset: 8 });
      }
    }
  }

  syncPositions() {
    for (const item of this.badgeItems) {
      item.cssObj.position.copy(item.targetObj.position);
      item.cssObj.position.y += item.yOffset;
    }
  }
}
