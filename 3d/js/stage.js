import * as THREE from 'three';
import { state } from './state.js';
import { STAGE_DEFS } from './presets.js';

function createWetFloorNormalTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#7070ff';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  for (let i = 0; i < 45; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 12 + Math.random() * 28;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(136,120,255,0.22)');
    g.addColorStop(1, 'rgba(128,128,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function clearStageGroup() {
  state.stageTintableMats = [];
  while (state.stageGroup.children.length > 0) {
    const obj = state.stageGroup.children[0];
    state.stageGroup.remove(obj);
    obj.traverse((child) => {
      if (child.isMesh) {
        if (child.geometry) child.geometry.dispose();
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (!m) return;
          if (m.normalMap) m.normalMap.dispose();
          m.dispose();
        });
      }
    });
  }
}

export function buildStage(stageId, onToast) {
  state.currentStageId = stageId;
  clearStageGroup();

  if (stageId === 'none') {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.ShadowMaterial({ opacity: 0.38 })
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0;
    plane.receiveShadow = true;
    state.stageGroup.add(plane);
  } else if (stageId === 'cyclorama') {
    const pts = [];
    pts.push(new THREE.Vector2(4.5, 0));
    pts.push(new THREE.Vector2(-1.4, 0));
    const r = 1.8;
    const segs = 18;
    for (let i = 1; i <= segs; i++) {
      const a = (i / segs) * (Math.PI / 2);
      pts.push(new THREE.Vector2(-1.4 - Math.sin(a) * r, r - Math.cos(a) * r));
    }
    pts.push(new THREE.Vector2(-1.4 - r, 6.2));

    const width = 12;
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i < pts.length; i++) {
      const z = pts[i].x;
      const y = pts[i].y;
      positions.push(-width / 2, y, z, width / 2, y, z);
      const v = i / (pts.length - 1);
      uvs.push(0, v, 1, v);
      if (i < pts.length - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(state.stageTintHex),
      roughness: state.stageRoughness,
      metalness: 0.04,
      side: THREE.DoubleSide
    });
    const cyc = new THREE.Mesh(geo, mat);
    cyc.receiveShadow = true;
    state.stageGroup.add(cyc);
    state.stageTintableMats.push(mat);
  } else if (stageId === 'wetfloor') {
    const normalTex = createWetFloorNormalTexture();
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(state.stageTintHex),
      roughness: Math.min(state.stageRoughness, 0.35),
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      normalMap: normalTex,
      normalScale: new THREE.Vector2(0.18, 0.18)
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.06, 64), mat);
    disc.position.y = -0.03;
    disc.receiveShadow = true;
    state.stageGroup.add(disc);
    state.stageTintableMats.push(mat);
  } else if (stageId === 'pedestal') {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(state.stageTintHex),
      roughness: state.stageRoughness,
      metalness: 0.12
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.42, 0.55, 56), stoneMat);
    plinth.position.y = -0.275;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    state.stageGroup.add(plinth);
    state.stageTintableMats.push(stoneMat);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a359,
      roughness: 0.26,
      metalness: 0.88
    });
    const bevel = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.025, 16, 64), brassMat);
    bevel.rotation.x = Math.PI / 2;
    bevel.position.y = -0.01;
    state.stageGroup.add(bevel);

    const shadowCatcher = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.ShadowMaterial({ opacity: 0.3 })
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.y = -0.55;
    shadowCatcher.receiveShadow = true;
    state.stageGroup.add(shadowCatcher);
  } else if (stageId === 'snowy') {
    const rockGeo = new THREE.CylinderGeometry(1.55, 1.42, 0.34, 48, 4);
    const pos = rockGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const rad = Math.hypot(x, z);
      if (rad > 1.2) {
        const n = Math.sin(x * 7.1 + y * 5.0) * 0.045 + Math.cos(z * 6.3 - y * 4.2) * 0.04;
        pos.setX(i, x * (1 + n));
        pos.setZ(i, z * (1 + n));
      }
    }
    rockGeo.computeVertexNormals();
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x4b423a, roughness: 0.92, metalness: 0.02 });
    const rockMesh = new THREE.Mesh(rockGeo, rockMat);
    rockMesh.position.y = -0.22;
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    state.stageGroup.add(rockMesh);

    const snowGeo = new THREE.CylinderGeometry(1.58, 1.56, 0.1, 48, 3);
    const spos = snowGeo.attributes.position;
    for (let i = 0; i < spos.count; i++) {
      const x = spos.getX(i);
      const y = spos.getY(i);
      const z = spos.getZ(i);
      const rad = Math.hypot(x, z);
      if (y > 0.02 && rad > 0.45) {
        const drift = Math.sin(x * 3.1) * Math.cos(z * 2.8) * 0.035;
        spos.setY(i, y + drift);
      }
    }
    snowGeo.computeVertexNormals();
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xeef3fa,
      roughness: 0.78,
      metalness: 0.02
    });
    const snowMesh = new THREE.Mesh(snowGeo, snowMat);
    snowMesh.position.y = -0.05;
    snowMesh.receiveShadow = true;
    state.stageGroup.add(snowMesh);
    state.stageTintableMats.push(snowMat);
  }

  const controlsWrap = document.getElementById('stage-controls');
  if (controlsWrap) controlsWrap.classList.toggle('hidden', stageId === 'none');
  const stageDef = STAGE_DEFS.find((s) => s.id === stageId);
  const labelEl = document.getElementById('stage-active-label');
  if (labelEl && stageDef) labelEl.textContent = stageDef.name;
  renderStagesUI(onToast);
}

export function updateStageMaterialProps() {
  state.stageTintableMats.forEach((m) => {
    m.color.set(state.stageTintHex);
    m.roughness = state.currentStageId === 'wetfloor' ? Math.min(state.stageRoughness, 0.4) : state.stageRoughness;
    m.needsUpdate = true;
  });
}

export function renderStagesUI(onToast) {
  const grid = document.getElementById('stage-grid');
  if (!grid) return;
  grid.innerHTML = '';
  STAGE_DEFS.forEach((st) => {
    const active = st.id === state.currentStageId;
    const btn = document.createElement('button');
    btn.className = `rounded-xl p-2 text-left border transition active:scale-[0.98] ${
      active ? 'bg-amber-500/20 border-amber-400/50 text-amber-200' : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
    }`;
    btn.innerHTML = `
      <div class="text-[11px] font-semibold truncate">${st.name}</div>
      <div class="text-[9px] opacity-70 truncate">${st.desc}</div>
    `;
    btn.addEventListener('click', () => {
      buildStage(st.id, onToast);
      if (onToast) onToast(`Stage: ${st.name}`);
    });
    grid.appendChild(btn);
  });
}

export function setParticles(mode) {
  state.currentParticles = mode;
  if (state.particleSystem) {
    state.scene.remove(state.particleSystem);
    state.particleSystem.geometry.dispose();
    state.particleSystem.material.dispose();
    state.particleSystem = null;
  }

  if (mode !== 'off') {
    const count = mode === 'snow' ? 420 : 220;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 7.5;
      positions[i * 3 + 1] = Math.random() * 4.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 7.5;
      speeds[i] = 0.25 + Math.random() * 0.75;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    const mat = new THREE.PointsMaterial({
      color: mode === 'snow' ? 0xeaf4ff : 0xffd29e,
      size: mode === 'snow' ? 0.036 : 0.024,
      transparent: true,
      opacity: mode === 'snow' ? 0.8 : 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    state.particleSystem = new THREE.Points(geo, mat);
    state.scene.add(state.particleSystem);
  }

  document.querySelectorAll('.particle-pill').forEach((btn) => {
    const active = btn.dataset.particles === mode;
    btn.className = `particle-pill py-1.5 rounded-xl text-[11px] font-semibold border transition ${
      active ? 'bg-amber-500/20 text-amber-300 border-amber-400/40' : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10'
    }`;
  });
}

export function updateParticles(dt, elapsed) {
  if (!state.particleSystem) return;
  const pos = state.particleSystem.geometry.attributes.position;
  const spd = state.particleSystem.geometry.attributes.aSpeed;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (state.currentParticles === 'snow') {
      y -= spd.getX(i) * dt * 0.65;
      x += Math.sin(elapsed * 1.1 + i) * dt * 0.12;
      if (y < 0) y = 4.5;
    } else {
      y += Math.sin(elapsed * 0.6 + i) * dt * 0.06;
      x += Math.cos(elapsed * 0.4 + i * 0.7) * dt * 0.05;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
}
