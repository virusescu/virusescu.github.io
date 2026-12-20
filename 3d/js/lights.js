import * as THREE from 'three';
import { state } from './state.js';

export function normalizeLightData(raw) {
  const type = raw.type || 'omni';
  const isEmber = type === 'ember';
  return {
    id: raw.id || state.lightIdCounter++,
    type,
    color: raw.color || (isEmber ? '#ff4b14' : '#fff2df'),
    intensity: raw.intensity !== undefined ? raw.intensity : (isEmber ? 1.8 : 4.0),
    angle: raw.angle !== undefined ? raw.angle : 45,
    elev: raw.elev !== undefined ? raw.elev : 35,
    dist: raw.dist !== undefined ? raw.dist : 3.5,
    cone: raw.cone !== undefined ? raw.cone : 48,
    aimY: raw.aimY !== undefined ? raw.aimY : 0.9,
    x: raw.x !== undefined ? raw.x : 0.36,
    y: raw.y !== undefined ? raw.y : 1.45,
    z: raw.z !== undefined ? raw.z : 0.42,
    distance: raw.distance !== undefined ? raw.distance : (isEmber ? 2.2 : 0),
    bulbSize: raw.bulbSize !== undefined ? raw.bulbSize : (isEmber ? 0.024 : 0.08),
    flicker: raw.flicker !== undefined ? raw.flicker : isEmber,
    showBulb: raw.showBulb !== undefined ? raw.showBulb : isEmber,
    castShadow: raw.castShadow !== undefined ? raw.castShadow : true,
    phase: Math.random() * Math.PI * 2
  };
}

export function disposeLightEntry(entry) {
  if (entry.lightObj && entry.lightObj.parent) entry.lightObj.parent.remove(entry.lightObj);
  if (entry.targetObj && entry.targetObj.parent) entry.targetObj.parent.remove(entry.targetObj);
  if (entry.bulbMesh) {
    if (entry.bulbMesh.parent) entry.bulbMesh.parent.remove(entry.bulbMesh);
    entry.bulbMesh.geometry.dispose();
    entry.bulbMesh.material.dispose();
  }
  if (entry.haloMesh) {
    if (entry.haloMesh.parent) entry.haloMesh.parent.remove(entry.haloMesh);
    entry.haloMesh.geometry.dispose();
    entry.haloMesh.material.dispose();
  }
}

export function clearAllSceneLights() {
  state.sceneLights.forEach(disposeLightEntry);
  state.sceneLights = [];
  state.expandedColorCards.clear();
}

export function syncLightTransform(entry) {
  const d = entry.data;
  const light = entry.lightObj;
  if (!light) return;

  light.color.set(d.color);
  light.intensity = d.intensity;
  light.castShadow = state.shadowsEnabled && d.castShadow;

  if (d.type === 'spot') {
    light.angle = THREE.MathUtils.degToRad(d.cone);
  } else if (d.type === 'ember') {
    light.distance = d.distance;
  }

  if (d.type === 'ember') {
    light.position.set(d.x, d.y, d.z);
  } else {
    const radAz = THREE.MathUtils.degToRad(d.angle);
    const radEl = THREE.MathUtils.degToRad(d.elev);
    const r = d.type === 'directional' ? 6.5 : d.dist;
    const y = Math.sin(radEl) * r + 0.9;
    const horiz = Math.cos(radEl) * r;
    light.position.set(Math.sin(radAz) * horiz, y, Math.cos(radAz) * horiz);
  }

  if (entry.targetObj) {
    entry.targetObj.position.set(0, d.aimY, 0);
  }

  if (entry.bulbMesh) {
    entry.bulbMesh.visible = d.type === 'ember' ? true : !!d.showBulb;
    entry.bulbMesh.position.copy(light.position);
    entry.bulbMesh.scale.setScalar(d.bulbSize);
    entry.bulbMesh.material.color.set(d.color);
    if (d.type === 'ember' && entry.bulbMesh.material.emissive) {
      entry.bulbMesh.material.emissive.set(d.color);
    }
  }
  if (entry.haloMesh) {
    entry.haloMesh.visible = true;
    entry.haloMesh.position.copy(light.position);
    entry.haloMesh.scale.setScalar(d.bulbSize);
    entry.haloMesh.material.color.set(d.color);
  }
}

export function createThreeLightObjects(entry) {
  disposeLightEntry(entry);
  const d = entry.data;
  const parent = d.type === 'ember' ? state.emberContainer : state.lightRigGroup;

  let lightObj;
  let targetObj = null;

  if (d.type === 'directional') {
    lightObj = new THREE.DirectionalLight(d.color, d.intensity);
    lightObj.shadow.mapSize.set(2048, 2048);
    lightObj.shadow.camera.near = 0.2;
    lightObj.shadow.camera.far = 18;
    const s = state.modelRadius * 1.45;
    lightObj.shadow.camera.left = -s;
    lightObj.shadow.camera.right = s;
    lightObj.shadow.camera.top = s;
    lightObj.shadow.camera.bottom = -s;
    lightObj.shadow.bias = -0.0005;
    lightObj.shadow.normalBias = 0.018;
    targetObj = new THREE.Object3D();
    parent.add(targetObj);
    lightObj.target = targetObj;
  } else if (d.type === 'spot') {
    lightObj = new THREE.SpotLight(d.color, d.intensity, 18, THREE.MathUtils.degToRad(d.cone), 0.45, 1.5);
    lightObj.shadow.mapSize.set(1024, 1024);
    lightObj.shadow.bias = -0.0004;
    lightObj.shadow.normalBias = 0.018;
    targetObj = new THREE.Object3D();
    parent.add(targetObj);
    lightObj.target = targetObj;
  } else if (d.type === 'ember') {
    lightObj = new THREE.PointLight(d.color, d.intensity, d.distance, 2.0);
    lightObj.shadow.mapSize.set(512, 512);
    lightObj.shadow.bias = -0.0005;
    lightObj.shadow.normalBias = 0.02;
  } else {
    lightObj = new THREE.PointLight(d.color, d.intensity, 0, 1.6);
    lightObj.shadow.mapSize.set(512, 512);
    lightObj.shadow.bias = -0.0005;
    lightObj.shadow.normalBias = 0.02;
  }

  parent.add(lightObj);
  entry.lightObj = lightObj;
  entry.targetObj = targetObj;

  if (d.type !== 'directional') {
    const bulbMat = d.type === 'ember'
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(d.color),
          emissive: new THREE.Color(d.color),
          emissiveIntensity: 4.5,
          roughness: 0.2,
          toneMapped: false
        })
      : new THREE.MeshBasicMaterial({
          color: new THREE.Color(d.color),
          toneMapped: false
        });
    const bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 16), bulbMat);
    parent.add(bulbMesh);
    entry.bulbMesh = bulbMesh;

    if (d.type === 'ember') {
      const haloMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(d.color),
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const haloMesh = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 16), haloMat);
      parent.add(haloMesh);
      entry.haloMesh = haloMesh;
    }
  }

  syncLightTransform(entry);
}

export function addLightToScene(rawData) {
  const entry = {
    data: normalizeLightData(rawData),
    lightObj: null,
    targetObj: null,
    bulbMesh: null,
    haloMesh: null
  };
  createThreeLightObjects(entry);
  state.sceneLights.push(entry);
  return entry;
}

export function updateEmberFlicker(elapsed) {
  for (let i = 0; i < state.sceneLights.length; i++) {
    const entry = state.sceneLights[i];
    const d = entry.data;
    if (d.type === 'ember' && d.flicker && entry.lightObj) {
      const wave =
        Math.sin(elapsed * 3.1 + d.phase) * 0.12 +
        Math.sin(elapsed * 7.7 + d.phase * 1.7) * 0.06 +
        Math.sin(elapsed * 15.3 + d.phase) * 0.03;
      const mult = Math.max(0.55, 1.0 + wave);
      entry.lightObj.intensity = d.intensity * mult;
      if (entry.haloMesh) {
        entry.haloMesh.scale.setScalar(d.bulbSize * (0.95 + wave * 0.6));
      }
    }
  }
}
