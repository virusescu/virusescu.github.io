import * as THREE from 'three';

export const STORAGE_KEY = 'studio_glb_custom_presets_v4';
export const ENV_MAX = 0.5;
export const ENV_GAMMA = 2.2;
export const DIR_CYCLE = [1, 0, -1, 0];

export const sliderToEnv = (t) => ENV_MAX * Math.pow(Math.max(0, Math.min(1, t)), ENV_GAMMA);
export const envToSlider = (v) => Math.pow(Math.max(0, Math.min(1, v / ENV_MAX)), 1 / ENV_GAMMA);

export const state = {
  // Engine refs
  scene: null,
  camera: null,
  renderer: null,
  composer: null,
  bloomPass: null,
  colorGradePass: null,
  controls: null,
  modelPivot: null,
  loadedModelGroup: null,
  lightRigGroup: null,
  emberContainer: null,
  stageGroup: null,
  particleSystem: null,
  pmremGenerator: null,
  currentEnvRT: null,
  clock: new THREE.Clock(),

  // Scene / preset / stage / HDRI state
  sceneLights: [],
  lightIdCounter: 1,
  currentPresetId: 'diorama',
  currentBgHex: '#0b0d14',
  modelRadius: 1.4,

  currentStageId: 'none',
  stageTintHex: '#242834',
  stageRoughness: 0.55,
  stageTintableMats: [],
  currentParticles: 'off',
  currentHdriId: 'brown_photostudio_02',
  showHdriBackdrop: false,
  hdriBlur: 0.25,
  hdriRotDeg: 0,

  // Interaction & spin state
  targetCam: true,
  targetObj: false,
  targetRig: false,
  spinDirIdx: 0,
  isUserDragging: false,
  individualSpeeds: false,
  speedAll: 0.7,
  speedCam: 0.7,
  speedObj: 0.7,
  speedRig: 0.7,
  gyroEnabled: false,
  gyroBaseAlpha: null,
  pickingLightId: null,

  // Post-FX & Environment state
  postFxEnabled: true,
  contrastValue: 1.0,
  saturationValue: 1.0,
  shadowsEnabled: true,
  envFillValue: 0.25,
  roughnessBias: 0.0,
  originalRoughnessMap: new WeakMap(),
  expandedColorCards: new Set(),

  // Animation state
  mixer: null,
  animClips: [],
  currentAnimIndex: 0,
  currentAction: null,
  animLoopEnabled: true,
  animFinished: false,

  // Capture & model metadata
  lastRenderBlob: null,
  lastRenderBlobUrl: null,
  currentModelMeta: null,
  pendingSharedState: null
};
