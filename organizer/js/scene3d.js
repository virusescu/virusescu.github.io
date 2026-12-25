// Three.js studio viewport, procedural studio PMREM environment, PBR acrylic/MDF/filament rendering,
// Exploded View animation, collision highlight boxes, and Joint Close-Up mini renderer.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { buildJointMesh } from './jointGeometry.js';
import { JOINT_FAMILY_COLORS } from './constants.js';

function createProceduralStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#0f1626');

  // Overhead softbox
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8f2ff').multiplyScalar(1.8), side: THREE.DoubleSide })
  );
  top.position.set(0, 12, 0);
  top.rotation.x = Math.PI / 2;
  envScene.add(top);

  // Warm key strip (left-front)
  const key = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2dd').multiplyScalar(1.4), side: THREE.DoubleSide })
  );
  key.position.set(-14, 6, 12);
  key.lookAt(0, 0, 0);
  envScene.add(key);

  // Cool cyan rim strip (right-back)
  const rim = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#7dd3fc').multiplyScalar(1.35), side: THREE.DoubleSide })
  );
  rim.position.set(14, 5, -12);
  rim.lookAt(0, 0, 0);
  envScene.add(rim);

  // Subtle floor bounce
  const bounce = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 32),
    new THREE.MeshBasicMaterial({ color: '#1e293b', side: THREE.DoubleSide })
  );
  bounce.position.set(0, -8, 0);
  bounce.rotation.x = -Math.PI / 2;
  envScene.add(bounce);

  const rt = pmrem.fromScene(envScene, 0.03);
  pmrem.dispose();
  return rt.texture;
}

function createGrainTexture(baseHex, streakHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = streakHex;
  for (let i = 0; i < 160; i++) {
    ctx.globalAlpha = 0.06 + Math.random() * 0.1;
    ctx.lineWidth = 0.6 + Math.random() * 1.4;
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (Math.random() - 0.5) * 6, 170, y + (Math.random() - 0.5) * 6, 256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function rawMeshToBufferGeometry(raw) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(raw.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(raw.normals, 3));
  geo.setIndex(new THREE.BufferAttribute(raw.indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

function basisToMatrix4(basis) {
  const m = new THREE.Matrix4();
  m.set(
    basis[0], basis[1], basis[2], 0,
    basis[3], basis[4], basis[5], 0,
    basis[6], basis[7], basis[8], 0,
    0, 0, 0, 1
  );
  return m;
}

export class StudioScene3D {
  constructor(containerEl) {
    this.container = containerEl;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#090d16');
    this.scene.fog = new THREE.Fog('#090d16', 900, 2600);

    const w = Math.max(1, containerEl.clientWidth);
    const h = Math.max(1, containerEl.clientHeight);

    this.camera = new THREE.PerspectiveCamera(36, w / h, 1, 5000);
    this.camera.position.set(360, 290, 440);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: false });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    containerEl.appendChild(this.renderer.domElement);

    // CSS2D overlay (STRICTLY pointer-events: none so it never intercepts orbit/raycasting!)
    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(w, h);
    this.labelRenderer.domElement.style.position = 'absolute';
    this.labelRenderer.domElement.style.inset = '0';
    this.labelRenderer.domElement.style.pointerEvents = 'none';
    this.labelRenderer.domElement.style.overflow = 'hidden';
    containerEl.appendChild(this.labelRenderer.domElement);

    // Attach OrbitControls strictly to WebGL canvas
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 60;
    this.controls.maxDistance = 1800;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.target.set(0, 60, 0);

    this.scene.environment = createProceduralStudioEnv(this.renderer);

    this._setupLights();
    this._setupFloorAndGrid();

    this.assemblyGroup = new THREE.Group();
    this.panelsGroup = new THREE.Group();
    this.jointsGroup = new THREE.Group();
    this.warningsGroup = new THREE.Group();
    this.snapGroup = new THREE.Group();
    this.dimensionGroup = new THREE.Group();
    this.badgeGroup = new THREE.Group();

    this.assemblyGroup.add(
      this.panelsGroup,
      this.jointsGroup,
      this.warningsGroup,
      this.snapGroup,
      this.dimensionGroup,
      this.badgeGroup
    );
    this.scene.add(this.assemblyGroup);

    // Lookup caches
    this.panelMeshes = [];   // { mesh, edgeLine, panel, basePos, explodeVec }
    this.jointMeshes = [];   // { mesh, edgeLine, joint, basePos, explodeVec }
    this.snapMeshes = [];    // { mesh, candidate }
    this.skuGeoCache = new Map();
    this.grainCache = new Map();

    // Camera transition state
    this._camAnim = null;
    this._onFrameCallbacks = [];
    this._currentExplode = 0;
    this._targetExplode = 0;
    this._highlightState = { selectedPanelId: null, selectedJointInstanceId: null, hoveredBomSku: null, xrayMode: false };
    this._filamentColor = '#f59e0b';
    this._liftY = 0;

    this._onResizeBound = () => this.resize();
    window.addEventListener('resize', this._onResizeBound);

    this._rafId = 0;
    this._lastTime = performance.now();
    this._animate();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight('#c8dcff', '#1e293b', 0.65);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff8ed', 2.0);
    key.position.set(280, 460, 320);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 60;
    key.shadow.camera.far = 1400;
    const d = 320;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    key.shadow.radius = 2.5;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight('#38bdf8', 0.9);
    rim.position.set(-340, 220, -280);
    this.scene.add(rim);

    const fill = new THREE.DirectionalLight('#94a3b8', 0.45);
    fill.position.set(-200, 120, 260);
    this.scene.add(fill);
  }

  _setupFloorAndGrid() {
    // Tabletop shadow receiver
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 2400),
      new THREE.MeshStandardMaterial({ color: '#0c111d', roughness: 0.92, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Subtle 10mm minor grid & 50mm major grid
    const minorGrid = new THREE.GridHelper(1000, 100, '#1e293b', '#131b2c');
    minorGrid.position.y = 0;
    this.scene.add(minorGrid);

    const majorGrid = new THREE.GridHelper(1000, 20, '#334155', '#233044');
    majorGrid.position.y = 0.08;
    this.scene.add(majorGrid);

    // Dashed A4 (297×210 mm) reference outline on the desk!
    const w = 297 / 2;
    const d = 210 / 2;
    const pts = [
      new THREE.Vector3(-w, 0.25, -d),
      new THREE.Vector3(w, 0.25, -d),
      new THREE.Vector3(w, 0.25, d),
      new THREE.Vector3(-w, 0.25, d),
      new THREE.Vector3(-w, 0.25, -d)
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const lineMat = new THREE.LineDashedMaterial({
      color: '#06b6d4',
      transparent: true,
      opacity: 0.32,
      dashSize: 8,
      gapSize: 5
    });
    const a4Outline = new THREE.Line(lineGeo, lineMat);
    a4Outline.computeLineDistances();
    this.scene.add(a4Outline);
  }

  _getGrainTex(baseHex, streakHex) {
    const k = `${baseHex}|${streakHex}`;
    if (!this.grainCache.has(k)) {
      this.grainCache.set(k, createGrainTexture(baseHex, streakHex));
    }
    return this.grainCache.get(k);
  }

  _makePanelMaterial(matDef, isSelected, isXray) {
    const isAcrylic = matDef.type?.startsWith('acrylic');
    const opacity = isXray ? 0.14 : (isAcrylic ? matDef.opacity : 1.0);
    if (isAcrylic) {
      return new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(isSelected ? '#38bdf8' : matDef.color),
        transparent: true,
        opacity,
        roughness: matDef.roughness ?? 0.1,
        metalness: 0.02,
        clearcoat: matDef.type === 'acrylic-clear' ? 1.0 : 0.35,
        clearcoatRoughness: matDef.type === 'acrylic-clear' ? 0.05 : 0.35,
        envMapIntensity: 1.4,
        depthWrite: opacity > 0.75,
        side: THREE.DoubleSide
      });
    }
    const tex = matDef.id.includes('mdf')
      ? this._getGrainTex(matDef.color, '#7a5432')
      : matDef.id.includes('cardboard')
      ? this._getGrainTex(matDef.color, '#84623c')
      : null;
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(isSelected ? '#38bdf8' : (tex ? '#ffffff' : matDef.color)),
      map: tex || null,
      transparent: isXray,
      opacity,
      roughness: matDef.roughness ?? 0.88,
      metalness: 0.02,
      emissive: isSelected ? new THREE.Color('#0284c7') : new THREE.Color('#000000'),
      emissiveIntensity: isSelected ? 0.25 : 0
    });
  }

  _clearGroup(group, disposeGeo = true) {
    while (group.children.length) {
      const c = group.children.pop();
      c.traverse((node) => {
        if (disposeGeo && node.geometry && !this._isCachedGeo(node.geometry)) node.geometry.dispose();
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((m) => m.dispose());
        }
      });
    }
  }

  _isCachedGeo(geo) {
    for (const v of this.skuGeoCache.values()) {
      if (v.worldGeo === geo) return true;
    }
    return false;
  }

  rebuildAssembly(project, solved, uiState) {
    this._filamentColor = project.defaults?.filamentColor || '#f59e0b';
    this._highlightState = {
      selectedPanelId: uiState.selectedPanelId,
      selectedJointInstanceId: uiState.selectedJointInstanceId,
      hoveredBomSku: uiState.hoveredBomSku,
      xrayMode: uiState.xrayMode
    };
    this._targetExplode = Number(uiState.explodeAmount) || 0;

    // Seat entire assembly flush on tabletop Y = 0
    this._liftY = -(solved.outerBounds?.minY ?? 0);
    this.assemblyGroup.position.y = this._liftY;

    this._clearGroup(this.panelsGroup, true);
    this._clearGroup(this.jointsGroup, true);
    this._clearGroup(this.warningsGroup, true);
    this.panelMeshes = [];
    this.jointMeshes = [];

    // Compute assembly center for natural outward explode vectors
    const sb = solved.sheetBounds;
    const cx = (sb.minX + sb.maxX) / 2;
    const cy = (sb.minY + sb.maxY) / 2;
    const cz = (sb.minZ + sb.maxZ) / 2;

    // 1. Build sheet panel meshes
    for (const p of solved.panels) {
      const t = p.thicknessMm;
      let geo;
      if (p.orientation === 'XZ') geo = new THREE.BoxGeometry(p.widthMm, t, p.heightMm);
      else if (p.orientation === 'XY') geo = new THREE.BoxGeometry(p.widthMm, p.heightMm, t);
      else geo = new THREE.BoxGeometry(t, p.heightMm, p.widthMm);

      const isSelected = uiState.selectedPanelId === p.sourcePanelId || uiState.selectedPanelId === p.id;
      const mat = this._makePanelMaterial(p.material, isSelected, uiState.xrayMode);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = !p.material.type?.startsWith('acrylic');
      mesh.receiveShadow = true;

      const rad = ((Number(p.tiltDeg) || 0) * Math.PI) / 180;
      if (p.orientation === 'XZ' || p.orientation === 'XY') mesh.rotation.x = rad;
      else mesh.rotation.z = rad;

      const basePos = new THREE.Vector3(p.center[0], p.center[1], p.center[2]);
      mesh.position.copy(basePos);
      mesh.userData = { kind: 'panel', panelId: p.sourcePanelId, solvedId: p.id, badge: p.badge };

      // Crisp edge-piping lines (acrylic laser-cut rim look!)
      const edgeGeo = new THREE.EdgesGeometry(geo, 20);
      const edgeMat = new THREE.LineBasicMaterial({
        color: isSelected ? '#38bdf8' : (p.material.edgeColor || '#67e8f9'),
        transparent: true,
        opacity: isSelected ? 1.0 : (p.material.type?.startsWith('acrylic') ? 0.72 : 0.35)
      });
      const edgeLine = new THREE.LineSegments(edgeGeo, edgeMat);
      mesh.add(edgeLine);

      // Compute outward explode vector
      const explodeVec = new THREE.Vector3(0, 0, 0);
      if (p.role === 'floor') explodeVec.set(0, -55, 0);
      else if (p.role === 'wall') {
        if (p.orientation === 'YZ') explodeVec.set(p.center[0] < cx ? -85 : 85, 0, 0);
        else explodeVec.set(0, 0, p.center[2] < cz ? -85 : 85);
      } else if (p.role === 'shelf') {
        explodeVec.set(0, p.center[1] > cy ? 65 : 22, p.tiltDeg ? 26 : 0);
      } else {
        // Divider lifts cleanly upward out of slots!
        explodeVec.set(0, 88 + (p.isSplitPart ? 18 : 0), 0);
      }

      this.panelsGroup.add(mesh);
      this.panelMeshes.push({ mesh, edgeLine, panel: p, basePos, explodeVec });
    }

    // 2. Build 3D-printed joint meshes (cached by SKU!)
    for (const j of solved.joints) {
      let cached = this.skuGeoCache.get(j.skuKey);
      if (!cached) {
        const built = buildJointMesh(j);
        const worldGeo = rawMeshToBufferGeometry(built.worldMesh);
        const edgeGeo = new THREE.EdgesGeometry(worldGeo, 28);
        cached = { worldGeo, edgeGeo, printMesh: built.printMesh };
        this.skuGeoCache.set(j.skuKey, cached);
      }

      const isSelected = uiState.selectedJointInstanceId === j.instanceId;
      const isBomHover = uiState.hoveredBomSku && uiState.hoveredBomSku === j.skuKey;
      const familyColor = JOINT_FAMILY_COLORS[j.family] || this._filamentColor;

      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(isBomHover ? '#22d3ee' : isSelected ? '#fde047' : this._filamentColor),
        roughness: 0.48,
        metalness: 0.08,
        emissive: isBomHover ? new THREE.Color('#06b6d4') : isSelected ? new THREE.Color('#f59e0b') : new THREE.Color('#000000'),
        emissiveIntensity: isBomHover ? 0.55 : isSelected ? 0.35 : 0
      });

      const mesh = new THREE.Mesh(cached.worldGeo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const rotMat = basisToMatrix4(j.basis);
      mesh.quaternion.setFromRotationMatrix(rotMat);

      const basePos = new THREE.Vector3(j.position[0], j.position[1], j.position[2]);
      mesh.position.copy(basePos);
      mesh.userData = { kind: 'joint', instanceId: j.instanceId, skuKey: j.skuKey, badge: j.badge };

      const edgeMat = new THREE.LineBasicMaterial({
        color: isSelected ? '#ffffff' : isBomHover ? '#cffafe' : familyColor,
        transparent: true,
        opacity: isSelected || isBomHover ? 0.95 : 0.25
      });
      const edgeLine = new THREE.LineSegments(cached.edgeGeo, edgeMat);
      mesh.add(edgeLine);

      const ex = j.explodeDir || [0, 0, 0];
      const explodeVec = new THREE.Vector3(ex[0] * 60, ex[1] * 60, ex[2] * 60);

      this.jointsGroup.add(mesh);
      this.jointMeshes.push({ mesh, edgeLine, joint: j, basePos, explodeVec });
    }

    // 3. Collision Warning highlight boxes (if locked stock intersects)
    for (const w of solved.warnings) {
      if (!w.intersectionBox) continue;
      const b = w.intersectionBox;
      const geo = new THREE.BoxGeometry(b.maxX - b.minX + 6, b.maxY - b.minY + 6, b.maxZ - b.minZ + 6);
      const mat = new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      });
      const box = new THREE.Mesh(geo, mat);
      box.position.set((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);
      const wire = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: '#f87171' })
      );
      box.add(wire);
      this.warningsGroup.add(box);
    }

    // Immediately apply current explode factor so redraws don't snap back to 0
    this._applyExplode(this._currentExplode);
  }

  updateHighlights(uiState, filamentColor) {
    this._filamentColor = filamentColor || this._filamentColor;
    this._highlightState = {
      selectedPanelId: uiState.selectedPanelId,
      selectedJointInstanceId: uiState.selectedJointInstanceId,
      hoveredBomSku: uiState.hoveredBomSku,
      xrayMode: uiState.xrayMode
    };
    this._targetExplode = Number(uiState.explodeAmount) || 0;

    for (const pm of this.panelMeshes) {
      const p = pm.panel;
      const isSelected = uiState.selectedPanelId === p.sourcePanelId || uiState.selectedPanelId === p.id;
      const isAcrylic = p.material.type?.startsWith('acrylic');
      pm.mesh.material.color.set(isSelected ? '#38bdf8' : (isAcrylic ? p.material.color : (pm.mesh.material.map ? '#ffffff' : p.material.color)));
      pm.mesh.material.opacity = uiState.xrayMode ? 0.14 : (isAcrylic ? p.material.opacity : 1.0);
      pm.mesh.material.transparent = uiState.xrayMode || isAcrylic;
      if (!isAcrylic && pm.mesh.material.emissive) {
        pm.mesh.material.emissive.set(isSelected ? '#0284c7' : '#000000');
        pm.mesh.material.emissiveIntensity = isSelected ? 0.25 : 0;
      }
      pm.edgeLine.material.color.set(isSelected ? '#38bdf8' : (p.material.edgeColor || '#67e8f9'));
      pm.edgeLine.material.opacity = isSelected ? 1.0 : (isAcrylic ? 0.72 : 0.35);
    }

    for (const jm of this.jointMeshes) {
      const j = jm.joint;
      const isSelected = uiState.selectedJointInstanceId === j.instanceId;
      const isBomHover = uiState.hoveredBomSku && uiState.hoveredBomSku === j.skuKey;
      const dim = uiState.hoveredBomSku && !isBomHover;
      jm.mesh.material.color.set(isBomHover ? '#22d3ee' : isSelected ? '#fde047' : this._filamentColor);
      jm.mesh.material.transparent = dim;
      jm.mesh.material.opacity = dim ? 0.22 : 1.0;
      jm.mesh.material.emissive.set(isBomHover ? '#06b6d4' : isSelected ? '#f59e0b' : '#000000');
      jm.mesh.material.emissiveIntensity = isBomHover ? 0.65 : isSelected ? 0.4 : 0;
      const familyColor = JOINT_FAMILY_COLORS[j.family] || this._filamentColor;
      jm.edgeLine.material.color.set(isSelected ? '#ffffff' : isBomHover ? '#cffafe' : familyColor);
      jm.edgeLine.material.opacity = isSelected || isBomHover ? 0.95 : (dim ? 0.08 : 0.25);
    }
  }

  setSnapCandidates(candidates, hoveredId = null) {
    this._clearGroup(this.snapGroup, true);
    this.snapMeshes = [];
    for (const c of candidates) {
      const p = c.panel;
      const t = 3.0;
      let geo;
      if (p.orientation === 'XZ') geo = new THREE.BoxGeometry(p.widthMm, t, p.heightMm);
      else if (p.orientation === 'XY') geo = new THREE.BoxGeometry(p.widthMm, p.heightMm, t);
      else geo = new THREE.BoxGeometry(t, p.heightMm, p.widthMm);

      const active = hoveredId === c.id;
      const mat = new THREE.MeshBasicMaterial({
        color: active ? '#22d3ee' : '#38bdf8',
        transparent: true,
        opacity: active ? 0.42 : 0.14,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      const rad = ((Number(p.tiltDeg) || 0) * Math.PI) / 180;
      if (p.orientation === 'XZ' || p.orientation === 'XY') mesh.rotation.x = rad;
      else mesh.rotation.z = rad;
      mesh.position.set(p.center[0], p.center[1], p.center[2]);
      mesh.userData = { kind: 'snap', candidateId: c.id, candidate: c };

      const edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({
          color: active ? '#67e8f9' : '#38bdf8',
          transparent: true,
          opacity: active ? 1.0 : 0.55
        })
      );
      mesh.add(edge);

      this.snapGroup.add(mesh);
      this.snapMeshes.push({ mesh, edge, candidate: c });
    }
  }

  setHoveredSnap(candidateId) {
    for (const s of this.snapMeshes) {
      const active = s.candidate.id === candidateId;
      s.mesh.material.opacity = active ? 0.44 : 0.12;
      s.mesh.material.color.set(active ? '#22d3ee' : '#38bdf8');
      s.edge.material.opacity = active ? 1.0 : 0.48;
    }
  }

  _applyExplode(factor) {
    for (const pm of this.panelMeshes) {
      pm.mesh.position.copy(pm.basePos).addScaledVector(pm.explodeVec, factor);
    }
    for (const jm of this.jointMeshes) {
      jm.mesh.position.copy(jm.basePos).addScaledVector(jm.explodeVec, factor);
    }
    for (const cb of this._onFrameCallbacks) cb(factor);
  }

  onExplodeTick(cb) {
    this._onFrameCallbacks.push(cb);
  }

  fitCamera(outerBounds, instant = false) {
    const cx = (outerBounds.minX + outerBounds.maxX) / 2;
    const cy = (outerBounds.minY + outerBounds.maxY) / 2 + this._liftY;
    const cz = (outerBounds.minZ + outerBounds.maxZ) / 2;
    const maxDim = Math.max(outerBounds.sizeX || 200, (outerBounds.sizeY || 120) * 1.35, outerBounds.sizeZ || 200);
    const dist = maxDim * 1.72;
    const target = new THREE.Vector3(cx, cy, cz);
    const pos = new THREE.Vector3(cx + dist * 0.68, cy + dist * 0.58, cz + dist * 0.90);
    this._moveCamera(pos, target, instant);
  }

  setCameraPreset(preset, outerBounds) {
    const cx = (outerBounds.minX + outerBounds.maxX) / 2;
    const cy = (outerBounds.minY + outerBounds.maxY) / 2 + this._liftY;
    const cz = (outerBounds.minZ + outerBounds.maxZ) / 2;
    const maxDim = Math.max(outerBounds.sizeX || 200, outerBounds.sizeY || 120, outerBounds.sizeZ || 200);
    const dist = maxDim * 1.55;
    const target = new THREE.Vector3(cx, cy, cz);

    let pos;
    switch (preset) {
      case 'front':
        pos = new THREE.Vector3(cx, cy + 12, cz + dist);
        break;
      case 'top':
        pos = new THREE.Vector3(cx, cy + dist * 1.15, cz + 18);
        break;
      case 'side':
        pos = new THREE.Vector3(cx + dist, cy + 18, cz);
        break;
      case 'iso':
      default:
        pos = new THREE.Vector3(cx + dist * 0.72, cy + dist * 0.62, cz + dist * 0.92);
        break;
    }
    this._moveCamera(pos, target, false);
  }

  focusJoint(jointInstanceId) {
    const jm = this.jointMeshes.find((x) => x.joint.instanceId === jointInstanceId);
    if (!jm) return;
    const worldPos = jm.mesh.position.clone();
    worldPos.y += this._liftY;
    // Push camera outward away from assembly center horizontally so walls never block close-up
    const dir = new THREE.Vector3(jm.joint.position[0] || 1, 0, jm.joint.position[2] || 1).normalize();
    if (dir.lengthSq() < 0.01) dir.set(0.7, 0, 0.7);
    const offset = dir.multiplyScalar(110).add(new THREE.Vector3(0, 62, 0));
    this._moveCamera(worldPos.clone().add(offset), worldPos, false);
  }

  _moveCamera(pos, target, instant = false) {
    if (instant) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      this._camAnim = null;
      return;
    }
    this._camAnim = {
      t: 0,
      dur: 0.42,
      startPos: this.camera.position.clone(),
      endPos: pos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: target.clone()
    };
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
  }

  _animate() {
    this._rafId = requestAnimationFrame(() => this._animate());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this._lastTime) / 1000);
    this._lastTime = now;

    // Smooth explode transition
    if (Math.abs(this._targetExplode - this._currentExplode) > 0.001) {
      this._currentExplode += (this._targetExplode - this._currentExplode) * Math.min(1, dt * 10);
      if (Math.abs(this._targetExplode - this._currentExplode) < 0.002) {
        this._currentExplode = this._targetExplode;
      }
      this._applyExplode(this._currentExplode);
    }

    // Smooth camera preset transition
    if (this._camAnim) {
      this._camAnim.t += dt;
      const u = Math.min(1, this._camAnim.t / this._camAnim.dur);
      const ease = 1 - Math.pow(1 - u, 3);
      this.camera.position.lerpVectors(this._camAnim.startPos, this._camAnim.endPos, ease);
      this.controls.target.lerpVectors(this._camAnim.startTarget, this._camAnim.endTarget, ease);
      if (u >= 1) this._camAnim = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._onResizeBound);
    this.renderer.dispose();
  }
}

/**
 * Mini 3D turntable preview showing a selected Joint SKU resting flat at Z = 0 (its print orientation!).
 */
export class JointPreviewMini {
  constructor(canvasEl) {
    this.canvas = canvasEl;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1220');

    this.camera = new THREE.PerspectiveCamera(34, 240 / 150, 0.5, 400);
    this.camera.position.set(40, 32, 48);

    this.renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(canvasEl.clientWidth || 240, canvasEl.clientHeight || 150, false);

    this.scene.add(new THREE.HemisphereLight('#e2e8f0', '#1e293b', 0.9));
    const key = new THREE.DirectionalLight('#fff8ed', 1.6);
    key.position.set(30, 50, 40);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight('#38bdf8', 0.9);
    rim.position.set(-40, 20, -30);
    this.scene.add(rim);

    // Mini Z=0 print bed grid
    const grid = new THREE.GridHelper(60, 12, '#334155', '#1e293b');
    this.scene.add(grid);

    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this._currentKey = null;

    this._raf = 0;
    this._loop();
  }

  showJoint(jointDef, filamentColor = '#f59e0b') {
    const key = `${jointDef?.skuKey}|${filamentColor}`;
    if (key === this._currentKey) return;
    this._currentKey = key;

    while (this.pivot.children.length) {
      const c = this.pivot.children.pop();
      c.geometry?.dispose();
      c.material?.dispose();
    }
    if (!jointDef) return;

    const { printMesh } = buildJointMesh(jointDef);
    const geo = rawMeshToBufferGeometry(printMesh);
    // Print mesh is Z-up (resting at minZ=0); map print Z -> mini preview Y so grid represents bed!
    geo.rotateX(-Math.PI / 2);
    geo.computeBoundingBox();

    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(filamentColor),
      roughness: 0.44,
      metalness: 0.08
    });
    const mesh = new THREE.Mesh(geo, mat);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 28),
      new THREE.LineBasicMaterial({ color: '#0f172a', transparent: true, opacity: 0.4 })
    );
    mesh.add(edges);
    this.pivot.add(mesh);

    const b = geo.boundingBox;
    const size = b.getSize(new THREE.Vector3());
    const maxS = Math.max(size.x, size.y, size.z, 18);
    const center = b.getCenter(new THREE.Vector3());
    this.pivot.position.set(0, 0, 0);
    mesh.position.set(-center.x, -b.min.y, -center.z);
    this.camera.position.set(maxS * 1.45, maxS * 1.15, maxS * 1.55);
    this.camera.lookAt(0, size.y * 0.45, 0);
  }

  _loop() {
    this._raf = requestAnimationFrame(() => this._loop());
    if (!this.canvas.isConnected) return;
    if (this.pivot.children.length > 0) {
      this.pivot.rotation.y += 0.008;
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this.renderer.dispose();
  }
}
