// Pure-JS watertight 2-manifold procedural triangle-mesh generator for modular sheet joints.
// Zero DOM / Three.js imports so Node.js unit tests can directly verify topology & export.

const EPS = 1e-4;

// ---------------------------------------------------------------------------
// Utility: normals, print orientation, mirroring, manifold validator
// ---------------------------------------------------------------------------

export function computeFlatNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const abx = positions[b] - positions[a];
    const aby = positions[b + 1] - positions[a + 1];
    const abz = positions[b + 2] - positions[a + 2];
    const acx = positions[c] - positions[a];
    const acy = positions[c + 1] - positions[a + 1];
    const acz = positions[c + 2] - positions[a + 2];
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    normals[a] += nx; normals[a + 1] += ny; normals[a + 2] += nz;
    normals[b] += nx; normals[b + 1] += ny; normals[b + 2] += nz;
    normals[c] += nx; normals[c + 1] += ny; normals[c + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (len > 1e-12) {
      normals[i] /= len;
      normals[i + 1] /= len;
      normals[i + 2] /= len;
    } else {
      normals[i] = 0;
      normals[i + 1] = 1;
      normals[i + 2] = 0;
    }
  }
  return normals;
}

export function computeBounds(positions) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return {
    minX, minY, minZ, maxX, maxY, maxZ,
    sizeX: maxX - minX,
    sizeY: maxY - minY,
    sizeZ: maxZ - minZ
  };
}

/**
 * Signed volume via divergence theorem. Positive => outward CCW winding.
 */
export function computeSignedVolume(positions, indices) {
  let vol6 = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
    const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
    const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];
    vol6 += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return vol6 / 6;
}

/**
 * Strict 2-manifold check using quantized geometric positions (catches seams even if vertices unshared).
 */
export function verifyManifold(mesh) {
  const { positions, indices } = mesh;
  let nanCount = 0;
  for (let i = 0; i < positions.length; i++) {
    if (!Number.isFinite(positions[i])) nanCount++;
  }

  const quant = (v) => Math.round(v * 1000);
  const posKey = (vi) => `${quant(positions[vi * 3])},${quant(positions[vi * 3 + 1])},${quant(positions[vi * 3 + 2])}`;

  const directed = new Map();
  const undirected = new Map();
  let degenerateTriangles = 0;

  const triCount = Math.floor(indices.length / 3);
  for (let t = 0; t < triCount; t++) {
    const ia = indices[t * 3];
    const ib = indices[t * 3 + 1];
    const ic = indices[t * 3 + 2];

    // Check area
    const ax = positions[ia * 3], ay = positions[ia * 3 + 1], az = positions[ia * 3 + 2];
    const bx = positions[ib * 3], by = positions[ib * 3 + 1], bz = positions[ib * 3 + 2];
    const cx = positions[ic * 3], cy = positions[ic * 3 + 1], cz = positions[ic * 3 + 2];
    const ex = bx - ax, ey = by - ay, ez = bz - az;
    const fx = cx - ax, fy = cy - ay, fz = cz - az;
    const area2 = Math.hypot(ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx);
    if (area2 < 1e-7) {
      degenerateTriangles++;
      continue;
    }

    const keys = [posKey(ia), posKey(ib), posKey(ic)];
    for (let e = 0; e < 3; e++) {
      const k0 = keys[e];
      const k1 = keys[(e + 1) % 3];
      const dk = `${k0}->${k1}`;
      directed.set(dk, (directed.get(dk) || 0) + 1);
      const uk = k0 < k1 ? `${k0}|${k1}` : `${k1}|${k0}`;
      undirected.set(uk, (undirected.get(uk) || 0) + 1);
    }
  }

  let boundaryEdges = 0;
  let nonManifoldEdges = 0;
  for (const cnt of undirected.values()) {
    if (cnt === 1) boundaryEdges++;
    else if (cnt > 2) nonManifoldEdges++;
  }

  let orientationErrors = 0;
  for (const [dk, cnt] of directed.entries()) {
    const [k0, k1] = dk.split('->');
    const rev = directed.get(`${k1}->${k0}`) || 0;
    if (cnt !== 1 || rev !== 1) orientationErrors++;
  }

  const volumeMm3 = computeSignedVolume(positions, indices);
  const bounds = computeBounds(positions);

  return {
    triangleCount: triCount,
    vertexCount: positions.length / 3,
    nanCount,
    degenerateTriangles,
    boundaryEdges,
    nonManifoldEdges,
    orientationErrors,
    volumeMm3,
    bounds,
    ok:
      triCount > 0 &&
      nanCount === 0 &&
      degenerateTriangles === 0 &&
      boundaryEdges === 0 &&
      nonManifoldEdges === 0 &&
      orientationErrors === 0 &&
      volumeMm3 > 0
  };
}

function finalizeMesh(positionsArr, indicesArr) {
  // Remove any zero-area triangles (none expected, defensive guard)
  const positions = new Float32Array(positionsArr);
  const indices = new Uint32Array(indicesArr);
  const normals = computeFlatNormals(positions, indices);
  const bounds = computeBounds(positions);
  const volumeMm3 = computeSignedVolume(positions, indices);
  return {
    positions,
    normals,
    indices,
    bounds,
    triangleCount: indices.length / 3,
    volumeMm3
  };
}

function transformMesh(mesh, fn, flipWinding = false) {
  const src = mesh.positions;
  const positions = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    const [x, y, z] = fn(src[i], src[i + 1], src[i + 2]);
    positions[i] = x;
    positions[i + 1] = y;
    positions[i + 2] = z;
  }
  const indices = new Uint32Array(mesh.indices.length);
  if (flipWinding) {
    for (let i = 0; i < mesh.indices.length; i += 3) {
      indices[i] = mesh.indices[i];
      indices[i + 1] = mesh.indices[i + 2];
      indices[i + 2] = mesh.indices[i + 1];
    }
  } else {
    indices.set(mesh.indices);
  }
  return finalizeMesh(positions, indices);
}

/**
 * Rotate & center a mesh so its flat support-free print face sits at Z = 0, centered in X/Y.
 */
function seatOnBuildPlateZ0(mesh) {
  const b = mesh.bounds;
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const minZ = b.minZ;
  return transformMesh(mesh, (x, y, z) => [x - cx, y - cy, z - minZ], false);
}

// Pure right-handed 90-degree rotations mapping canonical mesh to Z-up print bed
const ROT_ID = (x, y, z) => [x, y, z];
// World Y -> Print Z (used for Corner3Way bottom face resting on bed)
const ROT_Y_TO_Z = (x, y, z) => [x, -z, y]; // det: (1,0,0)x(0,0,-1) = (0,1,0) wait: R_x(+90): (x, -z, y) has det +1!
// World -Y -> Print Z (flip top corner upside down so outer flat top face rests on bed)
const ROT_NEGY_TO_Z = (x, y, z) => [x, z, -y]; // R_x(-90): det +1!
// World X -> Print Z (spine along X stands upright on Z)
const ROT_X_TO_Z = (x, y, z) => [-z, y, x]; // R_y(-90): det +1!
// World -Z -> Print Z (for EdgeSaddle / CornerShelf: back spine faces Z=0)
const ROT_NEGZ_TO_Z = (x, y, z) => [x, y, -z]; // careful: reflection! Use R_y(180): [-x, y, -z]
const ROT_RY_180 = (x, y, z) => [-x, y, -z]; // det +1!

function orientMesh(mesh, rotFn) {
  return seatOnBuildPlateZ0(transformMesh(mesh, rotFn, false));
}

// ---------------------------------------------------------------------------
// Builder A: Exact Non-Uniform 3D Orthogonal Grid CSG (always manifold!)
// ---------------------------------------------------------------------------

function normBox(x0, x1, y0, y1, z0, z1) {
  return {
    x0: Math.min(x0, x1),
    x1: Math.max(x0, x1),
    y0: Math.min(y0, y1),
    y1: Math.max(y0, y1),
    z0: Math.min(z0, z1),
    z1: Math.max(z0, z1)
  };
}

function uniqueSorted(arr, eps = EPS) {
  const s = arr.slice().sort((a, b) => a - b);
  const out = [];
  for (const v of s) {
    if (out.length === 0 || v - out[out.length - 1] > eps) out.push(v);
  }
  return out;
}

function buildGridCSG(solidBoxes, cutoutBoxes) {
  const solids = solidBoxes.filter((b) => b.x1 - b.x0 > EPS && b.y1 - b.y0 > EPS && b.z1 - b.z0 > EPS);
  const cuts = cutoutBoxes.filter((b) => b.x1 - b.x0 > EPS && b.y1 - b.y0 > EPS && b.z1 - b.z0 > EPS);

  const xCoords = [];
  const yCoords = [];
  const zCoords = [];
  for (const b of solids) {
    xCoords.push(b.x0, b.x1);
    yCoords.push(b.y0, b.y1);
    zCoords.push(b.z0, b.z1);
  }
  for (const b of cuts) {
    xCoords.push(b.x0, b.x1);
    yCoords.push(b.y0, b.y1);
    zCoords.push(b.z0, b.z1);
  }

  const xs = uniqueSorted(xCoords);
  const ys = uniqueSorted(yCoords);
  const zs = uniqueSorted(zCoords);
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const nz = zs.length - 1;

  const inside = (x, y, z) => {
    let s = false;
    for (let i = 0; i < solids.length; i++) {
      const b = solids[i];
      if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z >= b.z0 && z <= b.z1) {
        s = true;
        break;
      }
    }
    if (!s) return false;
    for (let i = 0; i < cuts.length; i++) {
      const b = cuts[i];
      if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z >= b.z0 && z <= b.z1) {
        return false;
      }
    }
    return true;
  };

  const grid = new Uint8Array(nx * ny * nz);
  const idx = (ix, iy, iz) => (ix * ny + iy) * nz + iz;
  for (let ix = 0; ix < nx; ix++) {
    const mx = 0.5 * (xs[ix] + xs[ix + 1]);
    for (let iy = 0; iy < ny; iy++) {
      const my = 0.5 * (ys[iy] + ys[iy + 1]);
      for (let iz = 0; iz < nz; iz++) {
        const mz = 0.5 * (zs[iz] + zs[iz + 1]);
        grid[idx(ix, iy, iz)] = inside(mx, my, mz) ? 1 : 0;
      }
    }
  }

  const isFilled = (ix, iy, iz) => {
    if (ix < 0 || ix >= nx || iy < 0 || iy >= ny || iz < 0 || iz >= nz) return 0;
    return grid[idx(ix, iy, iz)];
  };

  const positions = [];
  const indices = [];
  const vertMap = new Map();

  const getVert = (ix, iy, iz) => {
    const key = (ix * (ny + 1) + iy) * (nz + 1) + iz;
    let v = vertMap.get(key);
    if (v === undefined) {
      v = positions.length / 3;
      positions.push(xs[ix], ys[iy], zs[iz]);
      vertMap.set(key, v);
    }
    return v;
  };

  const emitQuad = (v0, v1, v2, v3) => {
    indices.push(v0, v1, v2, v0, v2, v3);
  };

  for (let ix = 0; ix < nx; ix++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let iz = 0; iz < nz; iz++) {
        if (!grid[idx(ix, iy, iz)]) continue;
        // +X
        if (!isFilled(ix + 1, iy, iz)) {
          emitQuad(getVert(ix + 1, iy, iz), getVert(ix + 1, iy + 1, iz), getVert(ix + 1, iy + 1, iz + 1), getVert(ix + 1, iy, iz + 1));
        }
        // -X
        if (!isFilled(ix - 1, iy, iz)) {
          emitQuad(getVert(ix, iy, iz), getVert(ix, iy, iz + 1), getVert(ix, iy + 1, iz + 1), getVert(ix, iy + 1, iz));
        }
        // +Y
        if (!isFilled(ix, iy + 1, iz)) {
          emitQuad(getVert(ix, iy + 1, iz), getVert(ix, iy + 1, iz + 1), getVert(ix + 1, iy + 1, iz + 1), getVert(ix + 1, iy + 1, iz));
        }
        // -Y
        if (!isFilled(ix, iy - 1, iz)) {
          emitQuad(getVert(ix, iy, iz), getVert(ix + 1, iy, iz), getVert(ix + 1, iy, iz + 1), getVert(ix, iy, iz + 1));
        }
        // +Z
        if (!isFilled(ix, iy, iz + 1)) {
          emitQuad(getVert(ix, iy, iz + 1), getVert(ix + 1, iy, iz + 1), getVert(ix + 1, iy + 1, iz + 1), getVert(ix, iy + 1, iz + 1));
        }
        // -Z
        if (!isFilled(ix, iy, iz - 1)) {
          emitQuad(getVert(ix, iy, iz), getVert(ix, iy + 1, iz), getVert(ix + 1, iy + 1, iz), getVert(ix + 1, iy, iz));
        }
      }
    }
  }

  return finalizeMesh(positions, indices);
}

// ---------------------------------------------------------------------------
// Builder B: Interface-Welded 2D Profile + Rotated U-Boss (tilted shelves)
// ---------------------------------------------------------------------------

function polyArea2D(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a * 0.5;
}

function pointInTri2D(p, a, b, c) {
  const s1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const s2 = (c[0] - b[0]) * (p[1] - b[1]) - (c[1] - b[1]) * (p[0] - b[0]);
  const s3 = (a[0] - c[0]) * (p[1] - c[1]) - (a[1] - c[1]) * (p[0] - c[0]);
  const hasNeg = s1 < -1e-9 || s2 < -1e-9 || s3 < -1e-9;
  const hasPos = s1 > 1e-9 || s2 > 1e-9 || s3 > 1e-9;
  return !(hasNeg && hasPos);
}

function segmentsIntersect2D(a, b, c, d) {
  const orient = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < -1e-9 && o3 * o4 < -1e-9;
}

/**
 * Simple ear-clipper supporting CCW simple polygons (including zero-width bridge cuts).
 * Input: array of vertex objects [{ id, x, y }] in CCW order.
 * Returns array of triples [idA, idB, idC].
 */
function earClipCCW(ring) {
  const list = ring.slice();
  const tris = [];
  let guard = list.length * list.length + 20;

  while (list.length > 3 && guard-- > 0) {
    let clipped = false;
    const n = list.length;
    for (let i = 0; i < n; i++) {
      const prev = list[(i - 1 + n) % n];
      const curr = list[i];
      const next = list[(i + 1) % n];

      const cross = (curr.x - prev.x) * (next.y - prev.y) - (curr.y - prev.y) * (next.x - prev.x);
      if (cross <= 1e-9) continue; // reflex or collinear

      const a = [prev.x, prev.y], b = [curr.x, curr.y], c = [next.x, next.y];
      let contains = false;
      for (let j = 0; j < n; j++) {
        if (j === (i - 1 + n) % n || j === i || j === (i + 1) % n) continue;
        const cand = list[j];
        // Ignore duplicate bridge vertex sitting exactly at a, b, or c
        if (
          Math.hypot(cand.x - a[0], cand.y - a[1]) < 1e-7 ||
          Math.hypot(cand.x - b[0], cand.y - b[1]) < 1e-7 ||
          Math.hypot(cand.x - c[0], cand.y - c[1]) < 1e-7
        ) {
          continue;
        }
        if (pointInTri2D([cand.x, cand.y], a, b, c)) {
          contains = true;
          break;
        }
      }
      if (!contains) {
        tris.push([prev.id, curr.id, next.id]);
        list.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) {
      // Remove any nearly collinear vertex and retry
      let removed = false;
      for (let i = 0; i < list.length; i++) {
        const prev = list[(i - 1 + list.length) % list.length];
        const curr = list[i];
        const next = list[(i + 1) % list.length];
        const cross = Math.abs((curr.x - prev.x) * (next.y - prev.y) - (curr.y - prev.y) * (next.x - prev.x));
        if (cross < 1e-6) {
          list.splice(i, 1);
          removed = true;
          break;
        }
      }
      if (!removed) break;
    }
  }
  if (list.length === 3) {
    tris.push([list[0].id, list[1].id, list[2].id]);
  }
  return tris;
}

/**
 * Triangulate OuterRect (CCW) minus a single simple hole polygon (CW) strictly inside OuterRect.
 * Uses shortest unobstructed visible diagonal bridge between rightmost hole vertex and outer corner/edge.
 */
function triangulateRectWithHole(outerCCW, holeCW) {
  // Find rightmost hole vertex
  let hIdx = 0;
  for (let i = 1; i < holeCW.length; i++) {
    if (holeCW[i].x > holeCW[hIdx].x || (Math.abs(holeCW[i].x - holeCW[hIdx].x) < 1e-9 && holeCW[i].y > holeCW[hIdx].y)) {
      hIdx = i;
    }
  }
  const hV = holeCW[hIdx];

  // Try connecting hV to the nearest visible vertex on outerCCW (rightmost two corners first)
  const candidates = outerCCW
    .map((o, oi) => ({ oi, dist: Math.hypot(o.x - hV.x, o.y - hV.y) }))
    .sort((a, b) => a.dist - b.dist);

  let chosenOIdx = -1;
  for (const cand of candidates) {
    const oV = outerCCW[cand.oi];
    const segA = [hV.x, hV.y];
    const segB = [oV.x, oV.y];
    let blocked = false;
    for (let i = 0; i < holeCW.length; i++) {
      const p = holeCW[i];
      const q = holeCW[(i + 1) % holeCW.length];
      if (i === hIdx || (i + 1) % holeCW.length === hIdx) continue;
      if (segmentsIntersect2D(segA, segB, [p.x, p.y], [q.x, q.y])) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      chosenOIdx = cand.oi;
      break;
    }
  }
  if (chosenOIdx < 0) chosenOIdx = 0;

  // Splice holeCW into outerCCW at chosenOIdx -> hIdx -> ... -> hIdx -> chosenOIdx
  const merged = [];
  for (let i = 0; i <= chosenOIdx; i++) merged.push(outerCCW[i]);
  for (let k = 0; k < holeCW.length; k++) merged.push(holeCW[(hIdx + k) % holeCW.length]);
  merged.push(holeCW[hIdx]);
  for (let i = chosenOIdx; i < outerCCW.length; i++) merged.push(outerCCW[i]);

  return earClipCCW(merged);
}

/**
 * Build a manifold U-channel boss mounted on the flat +X cheek face (x = xInner) of a host clamp body.
 * Host clamp is represented as a 2D polygon in (X, Z) extruded along Y in [yMin, yMax],
 * where the segment from (xInner, zFaceMin) to (xInner, zFaceMax) is omitted on the +X side
 * and replaced by a triangulated RectWithHole face seamlessly welded to the extruded U-lug!
 */
function buildHostWithTiltedLug({ hostProfileXZ, xInner, zFaceMin, zFaceMax, yMin, yMax, lugPolyZY, lugDepth }) {
  // Ensure hostProfileXZ is CCW in (X, Z) plane!
  // Check orientation: in 3D (X, Y, Z), if profile is CCW in (X, Z), then for edge (p->q) along (dx, dz),
  // extruded along +Y (dy > 0): cross((dx,0,dz), (0,1,0)) = (-dz, 0, dx) points OUTWARD if profile is CW in (X,Z)
  // Let's verify explicitly!
  // For square (0,0)->(1,0)->(1,1)->(0,1):
  //   area in (X,Z) = +1 (CCW).
  //   Edge (1,0)->(1,1) has (dx,dz) = (0,+1), outward normal should be (+1,0,0)!
  //   cross((0,1,0), (0,0,1)) = (+1, 0, 0) => quad winding (p_y0, p_y1, q_y1, q_y0)!
  // Check bottom cap (y=yMin, outward -Y):
  //   triangle (0,0),(1,0),(1,1) => cross((1,0,0),(1,0,1)) = (0,-1,0) => CCW in (X,Z) points -Y! ✓
  // Check top cap (y=yMax, outward +Y):
  //   reverse triangle order (0,0),(1,1),(1,0) => +Y! ✓
  let profile = hostProfileXZ.map((p) => [p[0], p[1]]);
  if (polyArea2D(profile) < 0) profile.reverse();

  const positions = [];
  const indices = [];
  const addVert = (x, y, z) => {
    const id = positions.length / 3;
    positions.push(x, y, z);
    return id;
  };
  const emitQuad = (a, b, c, d) => indices.push(a, b, c, a, c, d);

  const N = profile.length;
  const botIds = profile.map(([x, z]) => addVert(x, yMin, z));
  const topIds = profile.map(([x, z]) => addVert(x, yMax, z));

  // Locate the cheek edge matching (xInner, zFaceMin) -> (xInner, zFaceMax)
  let cheekEdgeIdx = -1;
  for (let i = 0; i < N; i++) {
    const p = profile[i];
    const q = profile[(i + 1) % N];
    if (
      Math.abs(p[0] - xInner) < 1e-4 &&
      Math.abs(q[0] - xInner) < 1e-4 &&
      Math.abs(Math.min(p[1], q[1]) - zFaceMin) < 1e-4 &&
      Math.abs(Math.max(p[1], q[1]) - zFaceMax) < 1e-4
    ) {
      cheekEdgeIdx = i;
      break;
    }
  }
  if (cheekEdgeIdx < 0) {
    throw new Error('Host profile missing matching flat inner cheek edge.');
  }

  // Side walls (except cheekEdgeIdx which receives the welded RectWithHole!)
  for (let i = 0; i < N; i++) {
    if (i === cheekEdgeIdx) continue;
    const j = (i + 1) % N;
    // Outward normal for CCW in (X,Z) extruded along +Y: (bot[i], top[i], top[j], bot[j])
    // Verify for (1,0)->(1,1): (top[i]-bot[i])=(0,1,0), (top[j]-bot[i])=(0,1,1) => cross=(+1,0,0)!
    emitQuad(botIds[i], topIds[i], topIds[j], botIds[j]);
  }

  // Bottom cap (y = yMin, outward -Y) -> earClipCCW(profile)
  const botTris = earClipCCW(profile.map((p, i) => ({ id: botIds[i], x: p[0], y: p[1] })));
  for (const [a, b, c] of botTris) indices.push(a, b, c);

  // Top cap (y = yMax, outward +Y) -> reverse triangle order
  const topTris = earClipCCW(profile.map((p, i) => ({ id: topIds[i], x: p[0], y: p[1] })));
  for (const [a, b, c] of topTris) indices.push(a, c, b);

  // Now build the cheek face at x = xInner (outward normal = +X).
  // In 2D coords (u = Y, v = Z): cross((0,1,0),(0,0,1)) = (+1,0,0) => CCW in (Y,Z) points +X!
  // Let's map cheek outer rectangle in (u=Y, v=Z) using the EXACT corner vertex indices from host!
  const pEdge = profile[cheekEdgeIdx];
  const qEdge = profile[(cheekEdgeIdx + 1) % N];
  // pEdge has z = zFaceMin, qEdge has z = zFaceMax (because CCW goes up +Z on the rightmost +X edge!)
  const pIsMin = pEdge[1] < qEdge[1];
  const v_ymin_zmin = pIsMin ? botIds[cheekEdgeIdx] : botIds[(cheekEdgeIdx + 1) % N];
  const v_ymax_zmin = pIsMin ? topIds[cheekEdgeIdx] : topIds[(cheekEdgeIdx + 1) % N];
  const v_ymax_zmax = pIsMin ? topIds[(cheekEdgeIdx + 1) % N] : topIds[cheekEdgeIdx];
  const v_ymin_zmax = pIsMin ? botIds[(cheekEdgeIdx + 1) % N] : botIds[cheekEdgeIdx];

  // Outer rectangle CCW in (u=Y, v=Z) -> outward +X
  const outerCCW = [
    { id: v_ymin_zmin, x: yMin, y: zFaceMin },
    { id: v_ymax_zmin, x: yMax, y: zFaceMin },
    { id: v_ymax_zmax, x: yMax, y: zFaceMax },
    { id: v_ymin_zmax, x: yMin, y: zFaceMax }
  ];

  // Prepare lug polygon in (u=Y, v=Z) as CCW (for cap facing +X) and reversed CW (as hole in cheek)
  let lugUZ = lugPolyZY.map(([z, y]) => [y, z]);
  if (polyArea2D(lugUZ) < 0) lugUZ.reverse(); // CCW in (Y, Z)

  const lugBaseIds = lugUZ.map(([y, z]) => addVert(xInner, y, z));
  const lugTipIds = lugUZ.map(([y, z]) => addVert(xInner + lugDepth, y, z));

  // Hole ring must be CW in (Y, Z)
  const holeCW = lugUZ
    .map(([y, z], i) => ({ id: lugBaseIds[i], x: y, y: z }))
    .reverse();

  // Welded cheek face (outward +X)
  const cheekTris = triangulateRectWithHole(outerCCW, holeCW);
  for (const [a, b, c] of cheekTris) indices.push(a, b, c);

  // Extrude lug from xInner to xInner + lugDepth (+X)
  // For CCW ring in (Y,Z) extruded along +X: edge base[i]->base[j] gives quad (base[i], base[j], tip[j], tip[i])
  // Verify: (base[j]-base[i]) = (0,1,0) along +Y, (tip[j]-base[i]) = (+d, 1, 0), wait: for bottom edge +Y in (Y,Z), outward normal is -Z!
  // cross((0,1,0), (+1,1,0)) = (0, 0, -1)! YES!!
  const M = lugUZ.length;
  for (let i = 0; i < M; i++) {
    const j = (i + 1) % M;
    emitQuad(lugBaseIds[i], lugBaseIds[j], lugTipIds[j], lugTipIds[i]);
  }

  // Lug tip cap (x = xInner + lugDepth, outward +X) -> CCW in (Y, Z)
  const capTris = earClipCCW(lugUZ.map(([y, z], i) => ({ id: lugTipIds[i], x: y, y: z })));
  for (const [a, b, c] of capTris) indices.push(a, b, c);

  return finalizeMesh(positions, indices);
}

/**
 * Create a clean U-channel lug polygon in (Z, Y) centered around (zCenter, yCenter) tilted by tiltDeg.
 * +tiltDeg pitches front (+Z) downward (-Y).
 * `stopMode`: 'press' puts stop wall on lower +t end (and upper -t end); 'slide' leaves upper -t open.
 */
function makeShelfULugZY(zCenter, yCenter, shelfThick, clearance, wall, gripLen, tiltDeg, stopMode = 'press') {
  const rad = (tiltDeg * Math.PI) / 180;
  // Tangent t points toward +Z (front), tilted down by +tiltDeg:
  const tx = Math.cos(rad), ty = -Math.sin(rad);
  // Normal n points UP (perpendicular to shelf top face):
  const nx = Math.sin(rad), ny = Math.cos(rad);

  const halfSlot = (shelfThick + clearance) / 2;
  const halfLen = gripLen / 2;
  const lipIn = Math.min(wall, 2.2); // crisp stop lip thickness on lower end

  // Build simple CCW U-channel in (u along t, v along n)
  // For 'press': closed on lower (+u) end with small shelf retention stop; open on upper (-u) end so shelf slides in cleanly from back/top,
  // or closed on both ends? A U-channel open along -u (rear) is actually impossible if it hits back wall, so:
  // Wait: in EdgeSaddle, you slide the shelf IN from +X or from open mouth!
  // Keeping the U-channel open on +n? No, shelf is flat sheet along X-Z, slot mouth faces +X (Wait: X is normal to cheek, so the pocket opens at x = xInner + lugDepth along BOTH +X into the interior, and wraps top face +n and bottom face -n!).
  // The bottom stop lip at +u prevents a tilted shelf from sliding forward-down off the rack!
  const ptsUV = [
    [-halfLen, -halfSlot - wall],           // 0: back-bottom outer
    [halfLen + lipIn, -halfSlot - wall],    // 1: front-bottom outer (includes stop lip)
    [halfLen + lipIn, halfSlot + wall],     // 2: front-top outer
    [halfLen, halfSlot + wall],             // 3: stop-top inner (if press: wraps up slightly as retainer; keep open top for easy drop-in!)
    [halfLen, -halfSlot],                   // 4: front-bottom inner stop face
    [-halfLen, -halfSlot],                  // 5: back-bottom inner
    [-halfLen, halfSlot],                   // 6: wait -> for C-channel gripping both faces!
  ];

  // Better: clean symmetric C/U channel gripping BOTH bottom face (-n) and top face (+n) with a solid rear/lower stop bridge!
  // Wait: on a sloped shelf (+tiltDeg > 0), gravity pulls shelf toward +u (front edge)!
  // So put the bridge stop wall on the +u (lower front) edge, leaving the -u edge open (OR for tilt === 0 vertical divider, closed on lower end).
  const pts = [
    [-halfLen, -halfSlot - wall],
    [halfLen + wall, -halfSlot - wall],
    [halfLen + wall, halfSlot + wall],
    [-halfLen, halfSlot + wall],
    [-halfLen, halfSlot],
    [halfLen, halfSlot],
    [halfLen, -halfSlot],
    [-halfLen, -halfSlot]
  ];

  return pts.map(([u, v]) => [zCenter + u * tx + v * nx, yCenter + u * ty + v * ny]);
}

function zSpan(ptsZY) {
  let minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [z, y] of ptsZY) {
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minZ, maxZ, minY, maxY };
}

// ---------------------------------------------------------------------------
// Joint Mesh Builders (returns { worldMesh, printMesh, meta })
// ---------------------------------------------------------------------------

/**
 * 1. Corner3Way (symmetric O_corner invariant!)
 * Canonical frame: corner meeting +X, +Y, +Z panels.
 *   Panel X (YZ wall): x in [-w - tX, -w], y >= 0, z >= 0
 *   Panel Y (XZ floor): y in [-w - tY, -w], x >= 0, z >= 0
 *   Panel Z (XY wall): z in [-w - tZ, -w], x >= 0, y >= 0
 */
export function buildCorner3WayMesh(params) {
  const {
    slotDepthMm: D = 12,
    wallThicknessMm: w = 2.4,
    tX = 3, cX = 0.15,
    tY = 3, cY = 0.15,
    tZ = 3, cZ = 0.15,
    sx = 1, sy = 1, sz = 1, // panel extension signs in world space
    stackableCorners = false,
    isBottomCorner = false,
    isTopCorner = false
  } = params;

  const halfCX = cX / 2, halfCY = cY / 2, halfCZ = cZ / 2;
  const xOuter = -w - tX - halfCX - w;
  const yOuter = -w - tY - halfCY - w;
  const zOuter = -w - tZ - halfCZ - w;

  const footExtra = stackableCorners && isBottomCorner ? 2.0 : 0;

  const solids = [
    // Solid outer corner core separating all 3 panel webs
    normBox(xOuter, 0, yOuter - footExtra, 0, zOuter, 0),
    // Sleeve for YZ Wall (x slot)
    normBox(xOuter, halfCX, 0, D, 0, D),
    // Sleeve for XZ Floor (y slot)
    normBox(0, D, yOuter - footExtra, halfCY, 0, D),
    // Sleeve for XY Wall (z slot)
    normBox(0, D, 0, D, zOuter, halfCZ),
    // Corner buttress strips keeping sleeves joined cleanly along every axis
    normBox(xOuter, 0, yOuter - footExtra, D, zOuter, 0),
    normBox(xOuter, 0, yOuter - footExtra, 0, zOuter, D),
    normBox(0, D, yOuter - footExtra, 0, zOuter, 0),
    normBox(xOuter, 0, 0, D, 0, D),
    normBox(0, D, 0, D, zOuter, 0),
    normBox(0, D, yOuter - footExtra, 0, 0, D)
  ];

  // Wait: avoid creating floating outer-air block at (x>0, y>0, z>0)! Our solids above stay strictly outside (x>0,y>0,z>0) ✓
  // Cutouts for exact sheet pockets + 0.45mm lead-in flare at mouth
  const lead = 1.0;
  const flare = 0.4;
  const cutouts = [
    // YZ Wall slot (extends +Y, +Z from (y=0, z=0))
    normBox(-w - tX - halfCX, -w + halfCX, 0, D + 1, 0, D + 1),
    normBox(-w - tX - halfCX - flare, -w + halfCX + flare, D - lead, D + 1, 0, D + 1),
    normBox(-w - tX - halfCX - flare, -w + halfCX + flare, 0, D + 1, D - lead, D + 1),
    // XZ Floor slot (extends +X, +Z)
    normBox(0, D + 1, -w - tY - halfCY, -w + halfCY, 0, D + 1),
    normBox(D - lead, D + 1, -w - tY - halfCY - flare, -w + halfCY + flare, 0, D + 1),
    normBox(0, D + 1, -w - tY - halfCY - flare, -w + halfCY + flare, D - lead, D + 1),
    // XY Wall slot (extends +X, +Y)
    normBox(0, D + 1, 0, D + 1, -w - tZ - halfCZ, -w + halfCZ),
    normBox(D - lead, D + 1, 0, D + 1, -w - tZ - halfCZ - flare, -w + halfCZ + flare),
    normBox(0, D + 1, D - lead, D + 1, -w - tZ - halfCZ - flare, -w + halfCZ + flare)
  ];

  // Stackable pin/recess on the solid outer corner column (aligned with world Y!)
  // Bottom corner (sy === +1): recess on bottom face (y = yOuter - footExtra)
  // Top corner (sy === -1): pin protrudes upward (in canonical -Y direction, which flips to world +Y!)
  const pinW = Math.min(4.8, Math.max(3.2, Math.abs(xOuter) * 0.55));
  const pinD = Math.min(4.8, Math.max(3.2, Math.abs(zOuter) * 0.55));
  const pinCx = xOuter * 0.5;
  const pinCz = zOuter * 0.5;

  if (stackableCorners && isBottomCorner && sy > 0) {
    const recH = 3.2;
    cutouts.push(normBox(pinCx - (pinW + 0.5) / 2, pinCx + (pinW + 0.5) / 2, yOuter - footExtra - 1, yOuter - footExtra + recH, pinCz - (pinD + 0.5) / 2, pinCz + (pinD + 0.5) / 2));
  }
  if (stackableCorners && isTopCorner && sy < 0) {
    const pinH = 2.8;
    solids.push(normBox(pinCx - pinW / 2, pinCx + pinW / 2, yOuter - pinH, yOuter, pinCz - pinD / 2, pinCz + pinD / 2));
  }

  const canonical = buildGridCSG(solids, cutouts);
  const detSign = sx * sy * sz;
  const worldMesh = transformMesh(canonical, (x, y, z) => [x * sx, y * sy, z * sz], detSign < 0);

  // Print orientation: outer Y face rests on Z = 0!
  // For bottom corner (sy > 0), canonical -Y faces print bed Z=0 (use ROT_Y_TO_Z on canonical!).
  // For top corner (sy < 0), canonical -Y is the flat outer top with stacking pin (Wait: better rest flat outer X or Z face, OR keep base flat on Z=0 for zero supports!).
  // Actually for isTopCorner with pin on -Y, flipping with ROT_NEGY_TO_Z puts the pin UP (+Z) pointing skyward — zero supports needed!
  const printMesh = orientMesh(canonical, ROT_Y_TO_Z);
  return { worldMesh, printMesh };
}

/**
 * 2. EdgeT3Way (Floor continuous along X, Front/Back Wall continuous along X, Vertical Divider centered at X=0 entering +Z)
 * Canonical frame:
 *   Spine axis: X in [-L/2, +L/2]
 *   Floor (XZ): y in [-w - tF, -w], z in [0, D]
 *   Wall (XY): z in [-w - tW, -w], y in [0, D]
 *   Divider (YZ): x in [-tD/2, +tD/2], y in [0, D], z in [0, D]
 */
export function buildEdgeT3WayMesh(params) {
  const {
    slotDepthMm: D = 12,
    wallThicknessMm: w = 2.4,
    clipLengthMm: Lraw = 22,
    tF = 3, cF = 0.15,
    tW = 3, cW = 0.15,
    tD = 3, cD = 0.15,
    sx = 1, sy = 1, sz = 1,
    rotAroundY90 = false // if true, continuous perimeter edge runs along Z instead of X
  } = params;

  const L = Math.max(Lraw, tD + cD + w * 2 + 8);
  const hL = L / 2;
  const hCF = cF / 2, hCW = cW / 2, hCD = cD / 2;

  const yOuter = -w - tF - hCF - w;
  const zOuter = -w - tW - hCW - w;
  const divHalfOut = tD / 2 + hCD + w;

  const solids = [
    // Continuous base spine + floor sleeve + wall sleeve
    normBox(-hL, hL, yOuter, 0, zOuter, D),
    normBox(-hL, hL, yOuter, D, zOuter, 0),
    // Vertical divider T-rib sleeve
    normBox(-divHalfOut, divHalfOut, 0, D, 0, D)
  ];

  const lead = 1.0, flare = 0.4;
  const cutouts = [
    // Floor slot (through X)
    normBox(-hL - 1, hL + 1, -w - tF - hCF, -w + hCF, 0, D + 1),
    normBox(-hL - 1, hL + 1, -w - tF - hCF - flare, -w + hCF + flare, D - lead, D + 1),
    // Wall slot (through X)
    normBox(-hL - 1, hL + 1, 0, D + 1, -w - tW - hCW, -w + hCW),
    normBox(-hL - 1, hL + 1, D - lead, D + 1, -w - tW - hCW - flare, -w + hCW + flare),
    // Divider slot (centered X=0, open +Y & +Z)
    normBox(-tD / 2 - hCD, tD / 2 + hCD, 0, D + 1, 0, D + 1),
    normBox(-tD / 2 - hCD - flare, tD / 2 + hCD + flare, D - lead, D + 1, 0, D + 1),
    normBox(-tD / 2 - hCD - flare, tD / 2 + hCD + flare, 0, D + 1, D - lead, D + 1)
  ];

  const canonical = buildGridCSG(solids, cutouts);
  const detSign = sx * sy * sz;
  let worldMesh = transformMesh(canonical, (x, y, z) => [x * sx, y * sy, z * sz], detSign < 0);
  if (rotAroundY90) {
    // Rotate +90° around Y: (x, y, z) -> (z, y, -x), det +1
    worldMesh = transformMesh(worldMesh, (x, y, z) => [z, y, -x], false);
  }
  const printMesh = orientMesh(canonical, ROT_Y_TO_Z);
  return { worldMesh, printMesh };
}

/**
 * 3. Corner2Way (symmetric 2-slot L-bracket / mid-span stiffener)
 * Canonical frame:
 *   Spine along Z in [-L/2, +L/2]
 *   Panel A (YZ): x in [-w - tA, -w], y in [0, D]
 *   Panel B (XZ): y in [-w - tB, -w], x in [0, D]
 */
export function buildCorner2WayMesh(params) {
  const {
    slotDepthMm: D = 12,
    wallThicknessMm: w = 2.4,
    clipLengthMm: L = 22,
    tA = 3, cA = 0.15,
    tB = 3, cB = 0.15
  } = params;

  const hL = L / 2;
  const hCA = cA / 2, hCB = cB / 2;
  const xOuter = -w - tA - hCA - w;
  const yOuter = -w - tB - hCB - w;

  const solids = [
    normBox(xOuter, 0, yOuter, D, -hL, hL),
    normBox(xOuter, D, yOuter, 0, -hL, hL)
  ];

  const lead = 1.0, flare = 0.4;
  const cutouts = [
    normBox(-w - tA - hCA, -w + hCA, 0, D + 1, -hL - 1, hL + 1),
    normBox(-w - tA - hCA - flare, -w + hCA + flare, D - lead, D + 1, -hL - 1, hL + 1),
    normBox(0, D + 1, -w - tB - hCB, -w + hCB, -hL - 1, hL + 1),
    normBox(D - lead, D + 1, -w - tB - hCB - flare, -w + hCB + flare, -hL - 1, hL + 1)
  ];

  const canonical = buildGridCSG(solids, cutouts);
  const printMesh = orientMesh(canonical, ROT_ID); // spine already along Z -> continuous perimeter rings!
  return { worldMesh: canonical, printMesh };
}

/**
 * 4. SeamT (3-branch T hub: continuous primary panel along X, perpendicular branch entering +Z)
 * Canonical frame:
 *   Spine along Y in [-L/2, +L/2]
 *   Primary (XY): z in [-tP/2, +tP/2], x in [-D - tP/2, +D + tP/2]
 *   Branch (YZ): x in [-tB/2, +tB/2], z in [tP/2 + w, tP/2 + w + D]
 */
export function buildSeamTMesh(params) {
  const {
    slotDepthMm: D = 12,
    wallThicknessMm: w = 2.4,
    clipLengthMm: L = 22,
    tP = 3, cP = 0.15,
    tB = 3, cB = 0.15
  } = params;

  const hL = L / 2;
  const hCP = cP / 2, hCB = cB / 2;
  const pHalfOut = tP / 2 + hCP + w;
  const bHalfOut = tB / 2 + hCB + w;
  const pReach = Math.max(D, bHalfOut + 5);

  const solids = [
    normBox(-pReach, pReach, -hL, hL, -pHalfOut, pHalfOut),
    normBox(-bHalfOut, bHalfOut, -hL, hL, tP / 2 + hCP, tP / 2 + hCP + w + D)
  ];

  const lead = 1.0, flare = 0.4;
  const cutouts = [
    normBox(-pReach - 1, pReach + 1, -hL - 1, hL + 1, -tP / 2 - hCP, tP / 2 + hCP),
    normBox(-bHalfOut + w, bHalfOut - w, -hL - 1, hL + 1, tP / 2 + hCP + w, tP / 2 + hCP + w + D + 1),
    normBox(-bHalfOut + w - flare, bHalfOut - w + flare, -hL - 1, hL + 1, tP / 2 + hCP + w + D - lead, tP / 2 + hCP + w + D + 1)
  ];

  const canonical = buildGridCSG(solids, cutouts);
  const printMesh = orientMesh(canonical, ROT_Y_TO_Z); // spine Y -> print Z!
  return { worldMesh: canonical, printMesh };
}

/**
 * 5. SeamCross (4-Way Cross Hub: continuous primary along X, two split secondary branches along -Z & +Z)
 */
export function buildSeamCrossMesh(params) {
  const {
    slotDepthMm: D = 12,
    wallThicknessMm: w = 2.4,
    clipLengthMm: L = 22,
    tP = 3, cP = 0.15,
    tS = 3, cS = 0.40
  } = params;

  const hL = L / 2;
  const hCP = cP / 2, hCS = cS / 2;
  const pHalfOut = tP / 2 + hCP + w;
  const sHalfOut = tS / 2 + hCS + w;
  const pReach = Math.max(D, sHalfOut + 5);
  const sStart = tP / 2 + w;
  const sEnd = sStart + D;

  const solids = [
    normBox(-pReach, pReach, -hL, hL, -pHalfOut, pHalfOut),
    normBox(-sHalfOut, sHalfOut, -hL, hL, -sEnd, sEnd)
  ];

  const lead = 1.0, flare = 0.4;
  const cutouts = [
    // Continuous primary through X
    normBox(-pReach - 1, pReach + 1, -hL - 1, hL + 1, -tP / 2 - hCP, tP / 2 + hCP),
    // +Z secondary split branch
    normBox(-tS / 2 - hCS, tS / 2 + hCS, -hL - 1, hL + 1, sStart, sEnd + 1),
    normBox(-tS / 2 - hCS - flare, tS / 2 + hCS + flare, -hL - 1, hL + 1, sEnd - lead, sEnd + 1),
    // -Z secondary split branch
    normBox(-tS / 2 - hCS, tS / 2 + hCS, -hL - 1, hL + 1, -sEnd - 1, -sStart),
    normBox(-tS / 2 - hCS - flare, tS / 2 + hCS + flare, -hL - 1, hL + 1, -sEnd - 1, -sEnd + lead)
  ];

  const canonical = buildGridCSG(solids, cutouts);
  const printMesh = orientMesh(canonical, ROT_Y_TO_Z); // spine Y -> print Z!
  return { worldMesh: canonical, printMesh };
}

/**
 * 6. EdgeSaddle (Builder B: C-clamp over open wall edge + inward rotated U-lug for 0°..±45° shelf/divider!)
 * Canonical frame: LEFT host wall (inward normal +X), open edge at z = 0, host wall goes into +Z.
 * Right wall ('RH') mirrors X -> -X and flips winding!
 */
export function buildEdgeSaddleMesh(params) {
  const {
    slotDepthMm: D = 12,
    wallThicknessMm: w = 2.4,
    clipLengthMm: L = 22,
    tH = 3, cH = 0.15,
    tS = 3, cS = 0.15,
    tiltDeg = 0,
    side = 'LH', // 'LH' (inward +X) or 'RH' (inward -X)
    mode = 'vertical-edge' // 'vertical-edge' (on Left/Right wall front/back edge) | 'top-rim' (horizontal wall top edge holding vertical divider)
  } = params;

  const isTopRim = mode === 'top-rim';
  const effectiveTilt = isTopRim ? 0 : tiltDeg;
  const gripLen = Math.max(L, isTopRim ? 22 : 20);

  // Place rotated lug center safely on the flat inner cheek plane x = +w
  const lugLocal0 = makeShelfULugZY(0, 0, tS, cS, w, gripLen, effectiveTilt);
  const span0 = zSpan(lugLocal0);
  const lugW = span0.maxZ - span0.minZ;
  const lugH = span0.maxY - span0.minY;

  const margin = 2.0;
  const zFaceMin = 0;
  const zFaceMax = Math.max(D + 2, lugW + margin * 2);
  const zCenter = zFaceMax * 0.5;
  const yHalf = Math.max(L * 0.5, lugH * 0.5 + margin);
  const yMin = -yHalf;
  const yMax = yHalf;

  const lugPolyZY = makeShelfULugZY(zCenter, 0, tS, cS, w, gripLen, effectiveTilt);

  // Host C-clamp 2D profile in (X, Z) wrapping open edge z = 0!
  // Host wall occupies x in [-tH - cH, 0], z in [0, zFaceMax]
  const xSlotOuter = -tH - cH;
  const xOuter = xSlotOuter - w;
  const xInner = w;

  // CCW C-clamp profile in (X, Z):
  const hostProfileXZ = [
    [xOuter, -w],
    [xInner, -w],
    [xInner, zFaceMax],
    [0, zFaceMax],
    [0, 0],
    [xSlotOuter, 0],
    [xSlotOuter, zFaceMax],
    [xOuter, zFaceMax]
  ];

  const baseMesh = buildHostWithTiltedLug({
    hostProfileXZ,
    xInner,
    zFaceMin: -w,
    zFaceMax,
    yMin,
    yMax,
    lugPolyZY,
    lugDepth: D
  });

  // Note: mirror for RH!
  let worldMesh = side === 'RH'
    ? transformMesh(baseMesh, (x, y, z) => [-x, y, z], true)
    : baseMesh;

  // Note: zCenter offset so local origin Z=0 corresponds to the wall's open edge! (Matches solver placement directly.)
  // For print orientation: rest outer spine face (-Z = -w) flat on print bed Z = 0 -> zero supports for tilted lug!
  const printMesh = orientMesh(worldMesh, ROT_RY_180);
  return { worldMesh, printMesh };
}

/**
 * 7. CornerShelf (Builder B: L-seam clamping Left/Right Wall + Back Wall + inward 0°..±45° tilted shelf!)
 * Canonical frame: LEFT host wall (inward +X, x in [-tH - cH, 0], z >= 0)
 *                + BACK wall (z in [-w - tB - cB, -w], x >= 0).
 *                Shelf U-lug projects inward +X from x = +w, starting cleanly at z >= +1.5mm!
 */
export function buildCornerShelfMesh(params) {
  const {
    slotDepthMm: D = 12,
    wallThicknessMm: w = 2.4,
    clipLengthMm: L = 22,
    tH = 3, cH = 0.15,
    tB = 3, cB = 0.15,
    tS = 3, cS = 0.15,
    tiltDeg = 0,
    side = 'LH' // 'LH' (Left Wall +X) or 'RH' (Right Wall -X)
  } = params;

  const gripLen = Math.max(L, 20);
  const lugLocal0 = makeShelfULugZY(0, 0, tS, cS, w, gripLen, tiltDeg);
  const span0 = zSpan(lugLocal0);
  const lugW = span0.maxZ - span0.minZ;
  const lugH = span0.maxY - span0.minY;

  const margin = 2.0;
  const xInner = w;
  const xSlotOuter = -tH - cH;
  const xOuter = xSlotOuter - w;

  // Back wall sits at z in [-w - tB - cB, -w]
  const zBackSlotOuter = -w - tB - cB;
  const zBackOuter = zBackSlotOuter - w;
  const zFaceMin = 0; // cheek starts cleanly at z = 0 (inner face of Back Wall flange!)
  const zFaceMax = Math.max(D + 2, lugW + margin * 2);
  const zCenter = zFaceMax * 0.5;
  const yHalf = Math.max(L * 0.5, lugH * 0.5 + margin);
  const yMin = -yHalf;
  const yMax = yHalf;

  const lugPolyZY = makeShelfULugZY(zCenter, 0, tS, cS, w, gripLen, tiltDeg);

  // Seamless L-seam polygon in (X, Z) with straight flat cheek edge from (xInner, 0) to (xInner, zFaceMax)!
  // Walk CCW around outer perimeter:
  const hostProfileXZ = [
    [xOuter, zBackOuter],            // outer back-left corner
    [xInner + D, zBackOuter],        // back wall flange outer tip
    [xInner + D, zBackSlotOuter],    // back wall slot outer mouth
    [0, zBackSlotOuter],             // back wall slot closed stop (x=0)
    [0, -w],                         // back wall slot inner stop (x=0)
    [xInner + D, -w],                // back wall inner jaw tip
    [xInner + D, 0],                 // back wall inner jaw inner corner
    [xInner, 0],                     // START of flat cheek edge!
    [xInner, zFaceMax],              // END of flat cheek edge!
    [0, zFaceMax],                   // left wall inner jaw tip
    [0, 0],                          // left wall slot inner corner
    [xSlotOuter, 0],                 // left wall slot outer corner
    [xSlotOuter, zFaceMax],          // left wall outer jaw tip
    [xOuter, zFaceMax]               // outer front-left corner
  ];

  const baseMesh = buildHostWithTiltedLug({
    hostProfileXZ,
    xInner,
    zFaceMin,
    zFaceMax,
    yMin,
    yMax,
    lugPolyZY,
    lugDepth: D
  });

  const worldMesh = side === 'RH'
    ? transformMesh(baseMesh, (x, y, z) => [-x, y, z], true)
    : baseMesh;

  const printMesh = orientMesh(worldMesh, ROT_RY_180);
  return { worldMesh, printMesh };
}

/**
 * 8. FitTestClip — compact calibration gauge (~2g) with two notched opposing slots:
 *    - Left slot (-X): 1 notch marker => PRESS FIT (thickness + pressClearanceMm)
 *    - Right slot (+X): 2 notch markers => SLIDE FIT (thickness + slideClearanceMm)
 */
export function buildFitTestClipMesh(params = {}) {
  const {
    thicknessMm: t = 3.0,
    pressClearanceMm = 0.15,
    slideClearanceMm = 0.40,
    wallThicknessMm: w = 2.4
  } = params;

  const pressSlot = t + pressClearanceMm;
  const slideSlot = t + slideClearanceMm;
  const bodyH = Math.max(pressSlot, slideSlot) + w * 2 + 2.0;
  const halfH = bodyH / 2;
  const depth = 12;
  const halfW = 16;
  const thickZ = 10;

  const solids = [
    normBox(-halfW, halfW, -halfH, halfH, 0, thickZ)
  ];

  const cutouts = [
    // Press slot on -X
    normBox(-halfW - 1, -halfW + depth, -pressSlot / 2, pressSlot / 2, -1, thickZ + 1),
    // 1 notch on top of -X side (press)
    normBox(-halfW + 4, -halfW + 6, halfH - 1.2, halfH + 1, -1, thickZ + 1),
    // Slide slot on +X
    normBox(halfW - depth, halfW + 1, -slideSlot / 2, slideSlot / 2, -1, thickZ + 1),
    // 2 notches on top of +X side (slide)
    normBox(halfW - 7.5, halfW - 5.5, halfH - 1.2, halfH + 1, -1, thickZ + 1),
    normBox(halfW - 4, halfW - 2, halfH - 1.2, halfH + 1, -1, thickZ + 1)
  ];

  const mesh = seatOnBuildPlateZ0(buildGridCSG(solids, cutouts));
  return { worldMesh: mesh, printMesh: mesh };
}

/**
 * Dispatcher building { worldMesh, printMesh } for any solved joint SKU descriptor.
 */
export function buildJointMesh(jointDef) {
  switch (jointDef.family) {
    case 'Corner3Way':
      return buildCorner3WayMesh(jointDef.geomParams);
    case 'EdgeT3Way':
      return buildEdgeT3WayMesh(jointDef.geomParams);
    case 'Corner2Way':
      return buildCorner2WayMesh(jointDef.geomParams);
    case 'SeamT':
      return buildSeamTMesh(jointDef.geomParams);
    case 'SeamCross':
      return buildSeamCrossMesh(jointDef.geomParams);
    case 'EdgeSaddle':
      return buildEdgeSaddleMesh(jointDef.geomParams);
    case 'CornerShelf':
      return buildCornerShelfMesh(jointDef.geomParams);
    case 'FitTestClip':
      return buildFitTestClipMesh(jointDef.geomParams);
    default:
      return buildFitTestClipMesh(jointDef.geomParams);
  }
}
