import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

import { state, DIR_CYCLE } from './state.js';
import { ColorGradeShader } from './shaders.js';
import { BUILTIN_PRESETS, getAllPresets, getTimeOfDayPresetId } from './presets.js';
import { buildStage, renderStagesUI, updateParticles } from './stage.js';
import { renderHdriUI, loadBuiltinHDRI } from './hdri.js';
import { updateEmberFlicker } from './lights.js';
import { buildDefaultSculpture, loadGLBFromUrl } from './modelLoader.js';
import { setupPointerInteractions } from './interactions.js';
import { showToast, applyPreset, renderPresetsUI, renderLightsUI, setupUIEvents, syncSpinDirUI, styleTargetBtn } from './ui.js';
import { readSharedStateFromHash, applySharedSceneSettings } from './shareState.js';

const _orbitOffset = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

function onWindowResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  state.camera.aspect = w / h;
  state.camera.updateProjectionMatrix();
  state.renderer.setSize(w, h);
  state.composer.setSize(w, h);
  state.bloomPass.setSize(w, h);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(state.clock.getDelta(), 0.1);
  const elapsed = state.clock.elapsedTime;

  const spinDir = DIR_CYCLE[state.spinDirIdx];
  if (spinDir !== 0 && !state.isUserDragging) {
    if (state.targetCam) {
      const camOmega = (state.individualSpeeds ? state.speedCam : state.speedAll) * 0.6;
      _orbitOffset.copy(state.camera.position).sub(state.controls.target);
      _orbitOffset.applyAxisAngle(_yAxis, spinDir * camOmega * dt);
      state.camera.position.copy(state.controls.target).add(_orbitOffset);
    }
    if (state.targetObj) {
      const objOmega = (state.individualSpeeds ? state.speedObj : state.speedAll) * 0.6;
      state.modelPivot.rotation.y += spinDir * objOmega * dt;
    }
    if (state.targetRig && !state.gyroEnabled) {
      const rigOmega = (state.individualSpeeds ? state.speedRig : state.speedAll) * 0.6;
      state.lightRigGroup.rotation.y += spinDir * rigOmega * dt;
      const deg = Math.round(((THREE.MathUtils.radToDeg(state.lightRigGroup.rotation.y) % 360) + 360) % 360);
      const slider = document.getElementById('slider-rig-rot');
      if (slider && !document.body.classList.contains('scrubbing')) {
        slider.value = deg;
        document.getElementById('val-rig-rot').textContent = `${deg}°`;
      }
    }
  }

  state.controls.update();
  if (state.mixer) state.mixer.update(dt);

  updateParticles(dt, elapsed);
  updateEmberFlicker(elapsed);

  if (state.postFxEnabled) state.composer.render();
  else state.renderer.render(state.scene, state.camera);
}

async function resolveInitialModel(modelParam) {
  if (!modelParam) {
    buildDefaultSculpture();
    return;
  }

  try {
    const res = await fetch('models.json', { cache: 'no-cache' });
    if (res.ok) {
      const models = await res.json();
      const needle = modelParam.toLowerCase();
      const found = models.find(
        (m) =>
          (m.id && m.id.toLowerCase() === needle) ||
          (m.file && m.file.split('/').pop().toLowerCase() === needle)
      );
      if (found) {
        state.currentModelMeta = found;
        loadGLBFromUrl(found.file, { displayName: found.name, sizeMB: found.sizeMB }, showToast);
        return;
      }
    }
  } catch (err) {
    console.warn('Could not load models.json:', err);
  }

  // Fallback for direct safe relative filename (e.g. ?model=adina.glb)
  if (/^[a-zA-Z0-9._-]+$/.test(modelParam) && /\.(glb|gltf)$/i.test(modelParam)) {
    loadGLBFromUrl(`models/${modelParam}`, { displayName: modelParam.replace(/\.(glb|gltf)$/i, '') }, showToast);
    return;
  }

  showToast(`Model "${modelParam}" not found`);
  buildDefaultSculpture();
}

async function initEngine() {
  RectAreaLightUniformsLib.init();
  const container = document.getElementById('canvas-container');

  state.scene = new THREE.Scene();
  state.scene.background = new THREE.Color(state.currentBgHex);

  state.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.05, 100);
  state.camera.position.set(0, 1.5, 4.6);

  state.renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true
  });
  state.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  state.renderer.setSize(window.innerWidth, window.innerHeight);
  state.renderer.toneMapping = THREE.AgXToneMapping;
  state.renderer.toneMappingExposure = 1.0;
  state.renderer.shadowMap.enabled = true;
  state.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(state.renderer.domElement);

  state.pmremGenerator = new THREE.PMREMGenerator(state.renderer);
  state.pmremGenerator.compileEquirectangularShader();

  const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    samples: 4
  });
  state.composer = new EffectComposer(state.renderer, rt);
  state.composer.addPass(new RenderPass(state.scene, state.camera));

  state.bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.4,
    0.42,
    1.05
  );
  state.composer.addPass(state.bloomPass);
  state.composer.addPass(new OutputPass());

  state.colorGradePass = new ShaderPass(ColorGradeShader);
  state.composer.addPass(state.colorGradePass);

  state.controls = new OrbitControls(state.camera, state.renderer.domElement);
  state.controls.enableDamping = true;
  state.controls.dampingFactor = 0.06;
  state.controls.autoRotate = false;
  state.controls.enableRotate = state.targetCam;
  state.controls.target.set(0, 1.0, 0);
  state.controls.minDistance = 0.5;
  state.controls.maxDistance = 18;
  state.controls.update();

  state.modelPivot = new THREE.Group();
  state.scene.add(state.modelPivot);

  state.loadedModelGroup = new THREE.Group();
  state.modelPivot.add(state.loadedModelGroup);

  state.emberContainer = new THREE.Group();
  state.modelPivot.add(state.emberContainer);

  state.lightRigGroup = new THREE.Group();
  state.scene.add(state.lightRigGroup);

  state.stageGroup = new THREE.Group();
  state.scene.add(state.stageGroup);

  // URL Query Parameters
  const params = new URLSearchParams(window.location.search);
  const modelParam = params.get('model');
  const presetParam = params.get('preset');
  const spinParam = params.get('spin');
  const thumbParam = params.get('thumb');
  const cleanParam = params.get('clean');

  if (thumbParam === '1') {
    document.body.classList.add('thumb-mode');
  } else if (cleanParam === '1') {
    document.body.classList.add('clean-view');
  }

  const shared = await readSharedStateFromHash();
  if (shared) {
    state.pendingSharedState = shared;
    applySharedSceneSettings(shared, { showToast, renderPresetsUI, renderLightsUI, syncSpinDirUI, styleTargetBtn });
  } else {
    renderHdriUI(showToast);
    loadBuiltinHDRI(state.currentHdriId, false, showToast);
    buildStage('none', showToast);

    const startId = presetParam || getTimeOfDayPresetId();
    const startPreset = getAllPresets().find((p) => p.id === startId) || BUILTIN_PRESETS[1];
    applyPreset(startPreset);
  }

  if (spinParam === '0') {
    state.spinDirIdx = 1; // Off
  }

  renderStagesUI(showToast);
  window.addEventListener('resize', onWindowResize);
  setupPointerInteractions({ onToast: showToast, onLightsChanged: renderLightsUI, onStopAutoSpin: syncSpinDirUI });
  setupUIEvents();
  syncSpinDirUI();

  resolveInitialModel(modelParam);
  animate();
}

window.addEventListener('DOMContentLoaded', initEngine);
