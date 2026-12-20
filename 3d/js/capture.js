import * as THREE from 'three';
import { state } from './state.js';

function handleDeviceOrientation(e) {
  if (!state.gyroEnabled || e.alpha === null) return;
  if (state.gyroBaseAlpha === null) state.gyroBaseAlpha = e.alpha;
  const delta = e.alpha - state.gyroBaseAlpha;
  const deg = ((delta % 360) + 360) % 360;
  state.lightRigGroup.rotation.y = THREE.MathUtils.degToRad(deg);
  document.getElementById('slider-rig-rot').value = Math.round(deg);
  document.getElementById('val-rig-rot').textContent = `${Math.round(deg)}°`;
}

export async function toggleGyro(enabled, onToast) {
  if (enabled) {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          document.getElementById('chk-gyro').checked = false;
          if (onToast) onToast('Gyro permission denied');
          return;
        }
      }
      state.gyroBaseAlpha = null;
      state.gyroEnabled = true;
      window.addEventListener('deviceorientation', handleDeviceOrientation);
      if (onToast) onToast('Gyro light rig enabled');
    } catch {
      document.getElementById('chk-gyro').checked = false;
      if (onToast) onToast('Gyro not available on this device');
    }
  } else {
    state.gyroEnabled = false;
    window.removeEventListener('deviceorientation', handleDeviceOrientation);
  }
}

export function captureHighResRender(onToast) {
  try {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const scale = Math.min(2.0, 2560 / Math.max(w, h));
    const targetW = Math.round(w * scale);
    const targetH = Math.round(h * scale);

    const prevPR = state.renderer.getPixelRatio();
    state.renderer.setPixelRatio(1);
    state.renderer.setSize(targetW, targetH, false);
    state.composer.setSize(targetW, targetH);
    state.bloomPass.setSize(targetW, targetH);

    if (state.postFxEnabled) state.composer.render();
    else state.renderer.render(state.scene, state.camera);

    state.renderer.domElement.toBlob((blob) => {
      state.renderer.setPixelRatio(prevPR);
      state.renderer.setSize(w, h, false);
      state.composer.setSize(w, h);
      state.bloomPass.setSize(w, h);

      if (!blob) {
        if (onToast) onToast('Capture failed');
        return;
      }
      if (state.lastRenderBlobUrl) URL.revokeObjectURL(state.lastRenderBlobUrl);
      state.lastRenderBlob = blob;
      state.lastRenderBlobUrl = URL.createObjectURL(blob);

      document.getElementById('render-preview-img').src = state.lastRenderBlobUrl;
      document.getElementById('render-meta').textContent = `${targetW} × ${targetH} PNG • Clean Render`;
      document.getElementById('render-modal').classList.remove('hidden');
    }, 'image/png');
  } catch (err) {
    console.error(err);
    if (onToast) onToast('Could not capture render');
  }
}
