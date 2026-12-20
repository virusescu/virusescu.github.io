import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { state } from './state.js';
import { applySharedModelView } from './shareState.js';

const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
gltfLoader.setDRACOLoader(dracoLoader);

export function clearCurrentModel() {
  if (state.mixer) {
    state.mixer.stopAllAction();
    state.mixer = null;
  }
  state.animClips = [];
  state.currentAction = null;
  state.currentAnimIndex = 0;
  state.animFinished = false;

  while (state.loadedModelGroup.children.length > 0) {
    const obj = state.loadedModelGroup.children[0];
    state.loadedModelGroup.remove(obj);
    obj.traverse((child) => {
      if (child.isMesh) {
        if (child.geometry) child.geometry.dispose();
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (!m) return;
          for (const k in m) {
            if (m[k] && m[k].isTexture) m[k].dispose();
          }
          m.dispose();
        });
      }
    });
  }
  state.modelPivot.rotation.set(0, 0, 0);
}

export function applyRoughnessBias() {
  state.loadedModelGroup.traverse((child) => {
    if (child.isMesh && child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (m && typeof m.roughness === 'number') {
          const base = state.originalRoughnessMap.get(m) ?? 0.5;
          m.roughness = THREE.MathUtils.clamp(base + state.roughnessBias, 0.02, 1.0);
          m.needsUpdate = true;
        }
      });
    }
  });
}

export function cacheOriginalRoughness(root) {
  root.traverse((child) => {
    if (child.isMesh && child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (m && typeof m.roughness === 'number' && !state.originalRoughnessMap.has(m)) {
          state.originalRoughnessMap.set(m, m.roughness);
        }
      });
    }
  });
  applyRoughnessBias();
}

export function frameCameraToObject(obj) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.5);
  state.modelRadius = Math.max(1.2, maxDim * 0.85);
  const dist = maxDim * 1.95;
  state.controls.target.set(center.x, center.y, center.z);
  state.camera.position.set(center.x, center.y + maxDim * 0.18, center.z + dist);
  state.controls.update();

  state.sceneLights.forEach((entry) => {
    if (entry.data.type === 'directional' && entry.lightObj) {
      const s = state.modelRadius * 1.45;
      entry.lightObj.shadow.camera.left = -s;
      entry.lightObj.shadow.camera.right = s;
      entry.lightObj.shadow.camera.top = s;
      entry.lightObj.shadow.camera.bottom = -s;
      entry.lightObj.shadow.camera.updateProjectionMatrix();
    }
  });
}

export function playAnimation(index, showFeedback = true, onToast) {
  if (!state.mixer || state.animClips.length === 0) return;
  const clip = state.animClips[index];
  const nextAction = state.mixer.clipAction(clip);
  nextAction.reset();
  nextAction.clampWhenFinished = !state.animLoopEnabled;
  nextAction.setLoop(state.animLoopEnabled ? THREE.LoopRepeat : THREE.LoopOnce, state.animLoopEnabled ? Infinity : 1);

  if (state.currentAction && state.currentAction !== nextAction) {
    nextAction.play();
    state.currentAction.crossFadeTo(nextAction, 0.3, false);
  } else {
    nextAction.play();
  }
  state.currentAction = nextAction;
  state.animFinished = false;

  if (showFeedback && onToast) {
    const label = clip.name ? clip.name : `Clip ${index + 1}`;
    onToast(`Anim ${index + 1}/${state.animClips.length}: ${label}`);
  }
}

export function replayCurrentAnimation(onToast) {
  if (!state.currentAction) return;
  state.currentAction.reset();
  state.currentAction.clampWhenFinished = !state.animLoopEnabled;
  state.currentAction.setLoop(state.animLoopEnabled ? THREE.LoopRepeat : THREE.LoopOnce, state.animLoopEnabled ? Infinity : 1);
  state.currentAction.play();
  state.animFinished = false;
  if (onToast) onToast('Replaying animation');
}

function finalizeLoadedGltf(gltf, { displayName, sizeMB }, onToast) {
  clearCurrentModel();

  const root = gltf.scene || gltf.scenes[0];
  let meshCount = 0;
  let triCount = 0;

  root.traverse((child) => {
    if (child.isMesh) {
      meshCount++;
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.geometry) {
        const idx = child.geometry.index;
        const pos = child.geometry.attributes.position;
        if (idx) triCount += idx.count / 3;
        else if (pos) triCount += pos.count / 3;
      }
    }
  });

  // Normalize scale to ~2.2 units height resting on y = 0
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);

  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 2.2 / maxDim;
  root.scale.setScalar(scale);

  const scaledBox = new THREE.Box3().setFromObject(root);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  root.position.x -= scaledCenter.x;
  root.position.z -= scaledCenter.z;
  root.position.y -= scaledBox.min.y;

  state.loadedModelGroup.add(root);
  cacheOriginalRoughness(root);
  frameCameraToObject(state.loadedModelGroup);

  document.getElementById('model-title').textContent = displayName;
  document.title = `${displayName} — 3D Studio`;
  const sizePart = sizeMB ? `${sizeMB} MB • ` : '';
  document.getElementById('model-stats').textContent = `${sizePart}${meshCount} meshes • ${(triCount / 1000).toFixed(1)}k tris`;

  if (gltf.animations && gltf.animations.length > 0) {
    state.mixer = new THREE.AnimationMixer(root);
    state.mixer.addEventListener('finished', () => {
      state.animFinished = true;
    });
    state.animClips = gltf.animations;
    const idleIdx = state.animClips.findIndex((c) => /idle/i.test(c.name || ''));
    state.currentAnimIndex = idleIdx >= 0 ? idleIdx : 0;
    playAnimation(state.currentAnimIndex, false, onToast);
    if (onToast) onToast(`Loaded • ${state.animClips.length} anims (double-tap to cycle)`);
  } else if (onToast) {
    onToast(`Loaded ${displayName}`);
  }

  if (state.pendingSharedState) {
    applySharedModelView(state.pendingSharedState, onToast);
    state.pendingSharedState = null;
  }

  window.__STUDIO_MODEL_READY = true;
  window.dispatchEvent(new CustomEvent('studio:model-ready', { detail: { name: displayName } }));
}

export function buildDefaultSculpture() {
  clearCurrentModel();

  const group = new THREE.Group();

  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1e28,
    roughness: 0.34,
    metalness: 0.2,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xdca854,
    roughness: 0.24,
    metalness: 0.92
  });
  const alabasterMat = new THREE.MeshStandardMaterial({
    color: 0xeae4d9,
    roughness: 0.42,
    metalness: 0.05
  });

  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.98, 0.16, 48), obsidianMat);
  base1.position.y = 0.08;
  base1.castShadow = true;
  base1.receiveShadow = true;
  group.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.14, 48), obsidianMat);
  base2.position.y = 0.23;
  base2.castShadow = true;
  base2.receiveShadow = true;
  group.add(base2);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.71, 0.022, 16, 64), goldMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.3;
  ring.castShadow = true;
  group.add(ring);

  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.46, 0.145, 160, 28, 2, 3), alabasterMat);
  knot.position.y = 1.15;
  knot.castShadow = true;
  knot.receiveShadow = true;
  group.add(knot);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.018, 16, 64), goldMat);
  halo.position.set(0, 1.15, 0);
  halo.rotation.set(Math.PI / 3.2, Math.PI / 5, 0);
  halo.castShadow = true;
  group.add(halo);

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 32), goldMat);
  orb.position.set(0.52, 1.62, 0.28);
  orb.castShadow = true;
  orb.receiveShadow = true;
  group.add(orb);

  state.loadedModelGroup.add(group);
  cacheOriginalRoughness(group);
  state.modelRadius = 1.4;
  frameCameraToObject(state.loadedModelGroup);
  if (state.pendingSharedState) {
    applySharedModelView(state.pendingSharedState);
    state.pendingSharedState = null;
  }
  window.__STUDIO_MODEL_READY = true;
}

export function loadLocalGLB(file, onToast) {
  if (!file) return;
  window.__STUDIO_MODEL_READY = false;
  const loadingEl = document.getElementById('loading-overlay');
  document.getElementById('loading-text').textContent = `Loading ${file.name}...`;
  loadingEl.classList.remove('hidden');

  const objectUrl = URL.createObjectURL(file);
  gltfLoader.load(
    objectUrl,
    (gltf) => {
      URL.revokeObjectURL(objectUrl);
      const cleanName = file.name.replace(/\.(glb|gltf)$/i, '');
      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
      finalizeLoadedGltf(gltf, { displayName: cleanName, sizeMB }, onToast);
      loadingEl.classList.add('hidden');
    },
    undefined,
    (err) => {
      URL.revokeObjectURL(objectUrl);
      loadingEl.classList.add('hidden');
      console.error(err);
      if (onToast) onToast('Failed to load GLB file');
    }
  );
}

export function loadGLBFromUrl(url, options = {}, onToast) {
  if (!url) return;
  window.__STUDIO_MODEL_READY = false;
  const displayName = options.displayName || url.split('/').pop().replace(/\.(glb|gltf)$/i, '');
  const loadingEl = document.getElementById('loading-overlay');
  const loadingTextEl = document.getElementById('loading-text');
  loadingTextEl.textContent = `Loading ${displayName}...`;
  loadingEl.classList.remove('hidden');

  gltfLoader.load(
    url,
    (gltf) => {
      finalizeLoadedGltf(gltf, { displayName, sizeMB: options.sizeMB }, onToast);
      loadingEl.classList.add('hidden');
    },
    (xhr) => {
      if (xhr && xhr.lengthComputable && xhr.total > 0) {
        const pct = Math.min(100, Math.round((xhr.loaded / xhr.total) * 100));
        loadingTextEl.textContent = `Loading ${displayName} (${pct}%)...`;
      } else if (xhr && xhr.loaded > 0) {
        const mb = (xhr.loaded / (1024 * 1024)).toFixed(1);
        loadingTextEl.textContent = `Loading ${displayName} (${mb} MB)...`;
      }
    },
    (err) => {
      loadingEl.classList.add('hidden');
      console.error(err);
      if (onToast) onToast(`Failed to load ${displayName}`);
      buildDefaultSculpture();
    }
  );
}
