import * as THREE from 'three';
import { state, DIR_CYCLE } from './state.js';
import { createThreeLightObjects } from './lights.js';
import { playAnimation, replayCurrentAnimation } from './modelLoader.js';

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

export function startSurfacePick(lightId) {
  state.pickingLightId = lightId;
  document.getElementById('studio-overlay').classList.add('hidden');
  document.getElementById('pick-banner').classList.remove('hidden');
}

export function cancelSurfacePick() {
  state.pickingLightId = null;
  document.getElementById('pick-banner').classList.add('hidden');
}

export function setupPointerInteractions({ onToast, onLightsChanged, onStopAutoSpin }) {
  const canvas = state.renderer.domElement;
  let downX = 0, downY = 0, downTime = 0;
  let prevX = 0;
  let activePointerId = null;
  let lastTapTime = 0, lastTapX = 0, lastTapY = 0;
  let singleTapTimer = null;

  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    activePointerId = e.pointerId;
    state.isUserDragging = true;
    downX = e.clientX;
    downY = e.clientY;
    prevX = e.clientX;
    downTime = performance.now();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!state.isUserDragging || e.pointerId !== activePointerId || state.pickingLightId !== null) return;
    if (DIR_CYCLE[state.spinDirIdx] !== 0 && Math.hypot(e.clientX - downX, e.clientY - downY) > 4) {
      state.spinDirIdx = state.spinDirIdx === 0 ? 1 : 3;
      if (onStopAutoSpin) onStopAutoSpin();
    }
    const dx = e.clientX - prevX;
    prevX = e.clientX;
    if (dx === 0) return;

    const deltaRad = dx * 0.0085;
    if (state.targetObj) {
      state.modelPivot.rotation.y += deltaRad;
    }
    if (state.targetRig && !state.gyroEnabled) {
      state.lightRigGroup.rotation.y += deltaRad;
      const deg = Math.round(((THREE.MathUtils.radToDeg(state.lightRigGroup.rotation.y) % 360) + 360) % 360);
      document.getElementById('slider-rig-rot').value = deg;
      document.getElementById('val-rig-rot').textContent = `${deg}°`;
    }
  });

  const endDrag = (e) => {
    if (e.pointerId !== activePointerId) return;
    state.isUserDragging = false;
    activePointerId = null;
  };
  window.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerId !== activePointerId) return;
    state.isUserDragging = false;
    activePointerId = null;

    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    const dt = performance.now() - downTime;
    if (dist > 14 || dt > 380) return;

    // 1) Surface Pick mode for Ember
    if (state.pickingLightId !== null) {
      const rect = canvas.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, state.camera);

      const hits = raycaster.intersectObjects(state.loadedModelGroup.children, true);
      if (hits.length > 0) {
        const hit = hits[0];
        const normal = hit.face
          ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
          : new THREE.Vector3(0, 1, 0);
        const worldPt = hit.point.clone().addScaledVector(normal, 0.025);
        const localPt = state.emberContainer.worldToLocal(worldPt);

        const entry = state.sceneLights.find((x) => x.data.id === state.pickingLightId);
        if (entry) {
          entry.data.x = Number(localPt.x.toFixed(3));
          entry.data.y = Number(localPt.y.toFixed(3));
          entry.data.z = Number(localPt.z.toFixed(3));
          createThreeLightObjects(entry);
          if (onLightsChanged) onLightsChanged();
          if (onToast) onToast(`Ember placed at (${entry.data.x.toFixed(2)}, ${entry.data.y.toFixed(2)}, ${entry.data.z.toFixed(2)})`);
        }
        cancelSurfacePick();
        document.getElementById('studio-overlay').classList.remove('hidden');
      } else if (onToast) {
        onToast('Tap directly on the 3D model surface');
      }
      return;
    }

    // 2) Double-tap to cycle animation / Single-tap to replay when non-looping finished
    if (state.animClips.length > 0) {
      const now = performance.now();
      const tapGap = now - lastTapTime;
      const tapDist = Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY);

      if (tapGap < 320 && tapDist < 42) {
        clearTimeout(singleTapTimer);
        lastTapTime = 0;
        if (state.animClips.length > 1) {
          state.currentAnimIndex = (state.currentAnimIndex + 1) % state.animClips.length;
          playAnimation(state.currentAnimIndex, true, onToast);
        } else {
          replayCurrentAnimation(onToast);
        }
      } else {
        lastTapTime = now;
        lastTapX = e.clientX;
        lastTapY = e.clientY;
        if (!state.animLoopEnabled && state.animFinished) {
          clearTimeout(singleTapTimer);
          singleTapTimer = setTimeout(() => replayCurrentAnimation(onToast), 325);
        }
      }
    }
  });
}
