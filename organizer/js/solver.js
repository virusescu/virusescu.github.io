// Pure-JS physical dimensional solver, crossing-divider auto-splitter, collision detector,
// and automatic joint placement / SKU deduplication engine.
// Zero DOM / Three.js imports so Node.js unit tests can directly verify correctness.

import {
  DEFAULT_PROJECT_DEFAULTS,
  JOINT_FAMILY_LABELS,
  findMaterial,
  round1,
  round2
} from './constants.js';

function getPanelDims(panel, project, defaults) {
  const mat = findMaterial(project, panel.materialId);
  const t = Number(mat.thicknessMm) || 3.0;
  const c = panel.fitMode === 'slide' ? Number(defaults.slideClearanceMm) : Number(defaults.pressClearanceMm);
  const [cx, cy, cz] = panel.center;
  const tilt = Number(panel.tiltDeg) || 0;
  const rad = (tilt * Math.PI) / 180;
  const hw = panel.widthMm / 2;
  const hh = panel.heightMm / 2;
  const ht = t / 2;

  let minX, maxX, minY, maxY, minZ, maxZ;

  if (panel.orientation === 'XZ') {
    const extY = Math.abs(hh * Math.sin(rad)) + Math.abs(ht * Math.cos(rad));
    const extZ = Math.abs(hh * Math.cos(rad)) + Math.abs(ht * Math.sin(rad));
    minX = cx - hw; maxX = cx + hw;
    minY = cy - extY; maxY = cy + extY;
    minZ = cz - extZ; maxZ = cz + extZ;
  } else if (panel.orientation === 'XY') {
    const extY = Math.abs(hh * Math.cos(rad)) + Math.abs(ht * Math.sin(rad));
    const extZ = Math.abs(hh * Math.sin(rad)) + Math.abs(ht * Math.cos(rad));
    minX = cx - hw; maxX = cx + hw;
    minY = cy - extY; maxY = cy + extY;
    minZ = cz - extZ; maxZ = cz + extZ;
  } else {
    // YZ: widthMm along Z, heightMm along Y, thickness along X
    const extY = Math.abs(hh * Math.cos(rad)) + Math.abs(ht * Math.sin(rad));
    const extX = Math.abs(hh * Math.sin(rad)) + Math.abs(ht * Math.cos(rad));
    minX = cx - extX; maxX = cx + extX;
    minY = cy - extY; maxY = cy + extY;
    minZ = cz - hw; maxZ = cz + hw;
  }

  return {
    ...panel,
    sourcePanelId: panel.id,
    material: mat,
    thicknessMm: t,
    clearanceMm: c,
    bounds: { minX, maxX, minY, maxY, minZ, maxZ }
  };
}

function overlap1D(a0, a1, b0, b1) {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

function approxEq(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

/**
 * Helper: build 3x3 orthonormal basis matrix (column vectors right, up, forward)
 * stored as a 9-element row-major array [rx,ux,fx, ry,uy,fy, rz,uz,fz] for easy application in Three.js or Node.
 */
function basisFromAxes(xAxis, yAxis, zAxis) {
  return [
    xAxis[0], yAxis[0], zAxis[0],
    xAxis[1], yAxis[1], zAxis[1],
    xAxis[2], yAxis[2], zAxis[2]
  ];
}

const IDENTITY_BASIS = basisFromAxes([1, 0, 0], [0, 1, 0], [0, 0, 1]);

/**
 * Canonical Corner2Way has:
 *   Panel A along (x = -w - tA, y in [0, D]) -> normalX = +1 (toward interior), edge in +Y
 *   Panel B along (y = -w - tB, x in [0, D]) -> normalY = +1 (toward interior), edge in +X
 *   Spine along Z.
 */
function rotBasisY(deg) {
  if (deg === 180) return basisFromAxes([-1, 0, 0], [0, 1, 0], [0, 0, -1]);
  if (deg === 90) return basisFromAxes([0, 0, -1], [0, 1, 0], [1, 0, 0]);
  if (deg === -90) return basisFromAxes([0, 0, 1], [0, 1, 0], [-1, 0, 0]);
  return IDENTITY_BASIS;
}

function addCrossAxisKey(val) {
  return round2(val).toFixed(2);
}

/**
 * Solve the full physical assembly:
 *  - Auto-split intersecting custom dividers (or emit collision warnings for locked stock)
 *  - Detect all 7 mechanical joint types
 *  - Deduplicate identical geometric signatures (including LH/RH chirality) into SKUs J1..Jn
 *  - Compute true outer envelope & clear interior compartment spans
 */
export function solveAssembly(project) {
  const defaults = { ...DEFAULT_PROJECT_DEFAULTS, ...(project.defaults || {}) };
  const w = Math.max(1.2, Number(defaults.wallThicknessMm) || 2.4);
  const D = Math.max(6, Number(defaults.slotDepthMm) || 12);
  const L = Math.max(12, Number(defaults.clipLengthMm) || 22);
  const stiffThreshold = Math.max(60, Number(defaults.stiffenerThresholdMm) || 200);
  const stackableCorners = Boolean(defaults.stackableCorners);

  const rawPanels = (project.panels || []).map((p) => getPanelDims(p, project, defaults));
  const warnings = [];
  const crossings = [];

  // -------------------------------------------------------------------------
  // 1. Detect crossing interior dividers (XY vs YZ) & split lower-priority custom panels
  // -------------------------------------------------------------------------
  const splitIntervalsByPanel = new Map(); // panelId -> [{ c, gap, primary }]

  const xyDivs = rawPanels.filter((p) => p.orientation === 'XY' && Math.abs(p.tiltDeg) < 0.1 && p.role === 'divider');
  const yzDivs = rawPanels.filter((p) => p.orientation === 'YZ' && Math.abs(p.tiltDeg) < 0.1 && p.role === 'divider');

  for (const a of xyDivs) {
    for (const b of yzDivs) {
      const ovY = overlap1D(a.bounds.minY, a.bounds.maxY, b.bounds.minY, b.bounds.maxY);
      if (ovY < 15) continue;

      const xCross = b.center[0];
      const zCross = a.center[2];
      const insideA = xCross > a.bounds.minX + 8 && xCross < a.bounds.maxX - 8;
      const insideB = zCross > b.bounds.minZ + 8 && zCross < b.bounds.maxZ - 8;
      if (!insideA || !insideB) continue;

      // Determine winner (higher priority stays continuous; tie -> earlier index)
      const aIdx = rawPanels.indexOf(a);
      const bIdx = rawPanels.indexOf(b);
      const aWins = (a.priority > b.priority) || (a.priority === b.priority && aIdx < bIdx);
      const primary = aWins ? a : b;
      const secondary = aWins ? b : a;

      if (secondary.lockedStock) {
        warnings.push({
          type: 'sheet-intersection',
          severity: 'error',
          panelIds: [primary.id, secondary.id],
          unlockPanelId: secondary.id,
          primaryId: primary.id,
          message: `"${primary.name}" and locked stock "${secondary.name}" pass through each other.`,
          intersectionBox: {
            minX: xCross - 5, maxX: xCross + 5,
            minY: Math.max(a.bounds.minY, b.bounds.minY),
            maxY: Math.min(a.bounds.maxY, b.bounds.maxY),
            minZ: zCross - 5, maxZ: zCross + 5
          }
        });
        continue;
      }

      const gap = primary.thicknessMm + 2 * w;
      const cutCenter = secondary.orientation === 'XY' ? xCross : zCross;
      if (!splitIntervalsByPanel.has(secondary.id)) splitIntervalsByPanel.set(secondary.id, []);
      splitIntervalsByPanel.get(secondary.id).push({
        cutCenter,
        gap,
        primary,
        crossX: xCross,
        crossZ: zCross,
        minY: Math.max(a.bounds.minY, b.bounds.minY),
        maxY: Math.min(a.bounds.maxY, b.bounds.maxY)
      });

      crossings.push({
        primaryId: primary.id,
        secondaryId: secondary.id,
        primary,
        secondary,
        x: xCross,
        z: zCross,
        minY: Math.max(a.bounds.minY, b.bounds.minY),
        maxY: Math.min(a.bounds.maxY, b.bounds.maxY)
      });
    }
  }

  // Build solved panel list (applying auto-splits!)
  const solvedPanels = [];
  for (const p of rawPanels) {
    const cuts = splitIntervalsByPanel.get(p.id);
    if (!cuts || cuts.length === 0) {
      solvedPanels.push({ ...p, isSplitPart: false, splitIndex: 0, splitTotal: 1 });
      continue;
    }

    cuts.sort((u, v) => u.cutCenter - v.cutCenter);
    const isXY = p.orientation === 'XY';
    const spanMin = isXY ? p.bounds.minX : p.bounds.minZ;
    const spanMax = isXY ? p.bounds.maxX : p.bounds.maxZ;

    const pieces = [];
    let cursor = spanMin;
    for (const cut of cuts) {
      const end = cut.cutCenter - cut.gap / 2;
      if (end - cursor > 10) pieces.push([cursor, end]);
      cursor = Math.max(cursor, cut.cutCenter + cut.gap / 2);
    }
    if (spanMax - cursor > 10) pieces.push([cursor, spanMax]);

    pieces.forEach(([s0, s1], idx) => {
      const len = round2(s1 - s0);
      const mid = round2((s0 + s1) / 2);
      const center = isXY ? [mid, p.center[1], p.center[2]] : [p.center[0], p.center[1], mid];
      const sub = getPanelDims(
        {
          ...p,
          id: `${p.id}_s${idx + 1}`,
          name: `${p.name} [${idx + 1}/${pieces.length}]`,
          center,
          widthMm: len
        },
        project,
        defaults
      );
      solvedPanels.push({
        ...sub,
        sourcePanelId: p.id,
        isSplitPart: true,
        splitIndex: idx + 1,
        splitTotal: pieces.length
      });
    });
  }

  // Also detect non-vertical divider vs locked panel collisions (e.g. a wall accidentally intersecting a floor)
  // Assign sequential badges P1, P2, ...
  solvedPanels.forEach((p, idx) => {
    p.badge = `P${idx + 1}`;
  });

  // -------------------------------------------------------------------------
  // 2. Partition panels by orientation for structural junction detection
  // -------------------------------------------------------------------------
  const tol = w + 4.5; // generous snap window matching wall thickness + sheet thickness variance
  const horiz = solvedPanels.filter((p) => p.orientation === 'XZ' && Math.abs(p.tiltDeg) < 0.1);
  const tilted = solvedPanels.filter((p) => p.orientation === 'XZ' && Math.abs(p.tiltDeg) >= 0.1);
  const xyPanels = solvedPanels.filter((p) => p.orientation === 'XY' && Math.abs(p.tiltDeg) < 0.1);
  const yzPanels = solvedPanels.filter((p) => p.orientation === 'YZ' && Math.abs(p.tiltDeg) < 0.1);

  const globalMinY = solvedPanels.length ? Math.min(...solvedPanels.map((p) => p.bounds.minY)) : 0;
  const globalMaxY = solvedPanels.length ? Math.max(...solvedPanels.map((p) => p.bounds.maxY)) : 0;

  const joints = [];
  const coveredEdgePoints = []; // { pairKey, axis, pos, x, y, z }
  const coveredDivCorners = new Set(); // `${panelId}|${endX/Z}|${yEnd}`
  const coveredWallEdgeSpots = []; // { wallId, x, y, z }

  const registerCoveredSpot = (wallId, x, y, z) => {
    coveredWallEdgeSpots.push({ wallId, x, y, z });
  };

  const isWallSpotCovered = (wallId, x, y, z, radius = 32) =>
    coveredWallEdgeSpots.some(
      (s) => s.wallId === wallId && Math.hypot(s.x - x, s.y - y, s.z - z) < radius
    );

  // Track which vertical edge pairs (YZ wall <-> XY wall) exist for CornerShelf vs EdgeSaddle distinction
  const joinedWallVerticalEdges = []; // { yzPanel, xyPanel, zEdge, xEdge, sx, sz, minY, maxY }
  for (const xw of yzPanels) {
    for (const zw of xyPanels) {
      const ovY = overlap1D(xw.bounds.minY, xw.bounds.maxY, zw.bounds.minY, zw.bounds.maxY);
      if (ovY < 20) continue;

      // Check both ends of xw in Z and both ends of zw in X
      for (const sx of [-1, 1]) {
        const xEdge = sx > 0 ? zw.bounds.minX : zw.bounds.maxX;
        const expectedXwCenter = xEdge - sx * (w + xw.thicknessMm / 2);
        if (!approxEq(xw.center[0], expectedXwCenter, tol)) continue;
        for (const sz of [-1, 1]) {
          const zEdge = sz > 0 ? xw.bounds.minZ : xw.bounds.maxZ;
          const expectedZwCenter = zEdge - sz * (w + zw.thicknessMm / 2);
          if (!approxEq(zw.center[2], expectedZwCenter, tol)) continue;

          joinedWallVerticalEdges.push({
            yzPanel: xw,
            xyPanel: zw,
            xEdge,
            zEdge,
            sx,
            sz,
            minY: Math.max(xw.bounds.minY, zw.bounds.minY),
            maxY: Math.min(xw.bounds.maxY, zw.bounds.maxY)
          });
        }
      }
    }
  }

  let jInstCounter = 1;
  const pushJoint = (family, position, basis, geomParams, panelIds, labelMeta = {}) => {
    const skuKey = makeSkuKey(family, geomParams);
    joints.push({
      instanceId: `ji_${jInstCounter++}`,
      skuKey,
      family,
      position: [round2(position[0]), round2(position[1]), round2(position[2])],
      basis,
      geomParams,
      panelIds,
      reason: labelMeta.reason || 'structural',
      explodeDir: labelMeta.explodeDir || [0, 0, 0],
      sideTag: labelMeta.sideTag || null,
      description: labelMeta.description || ''
    });
  };

  // -------------------------------------------------------------------------
  // A. Corner3Way (Floor/Deck + YZ Wall + XY Wall)
  // -------------------------------------------------------------------------
  for (const h of horiz) {
    for (const sx of [-1, 1]) {
      const xEdge = sx > 0 ? h.bounds.minX : h.bounds.maxX;
      for (const sz of [-1, 1]) {
        const zEdge = sz > 0 ? h.bounds.minZ : h.bounds.maxZ;
        for (const sy of [-1, 1]) {
          const yRef = sy > 0 ? h.bounds.maxY + w : h.bounds.minY - w;

          const xw = yzPanels.find(
            (p) =>
              approxEq(p.center[0], xEdge - sx * (w + p.thicknessMm / 2), tol) &&
              approxEq(sy > 0 ? p.bounds.minY : p.bounds.maxY, yRef, tol) &&
              approxEq(sz > 0 ? p.bounds.minZ : p.bounds.maxZ, zEdge, tol)
          );
          if (!xw) continue;

          const zw = xyPanels.find(
            (p) =>
              approxEq(p.center[2], zEdge - sz * (w + p.thicknessMm / 2), tol) &&
              approxEq(sy > 0 ? p.bounds.minY : p.bounds.maxY, yRef, tol) &&
              approxEq(sx > 0 ? p.bounds.minX : p.bounds.maxX, xEdge, tol)
          );
          if (!zw) continue;

          const isBottomCorner = sy > 0 && approxEq(h.bounds.minY, globalMinY, 6);
          const isTopCorner = sy < 0 && approxEq(h.bounds.maxY, globalMaxY, 6);

          let basis;
          let slotA;
          let slotB;
          if (sy > 0) {
            if (sx > 0 && sz > 0) {
              basis = basisFromAxes([1, 0, 0], [0, 1, 0], [0, 0, 1]);
              slotA = xw; slotB = zw;
            } else if (sx > 0 && sz < 0) {
              basis = basisFromAxes([0, 0, -1], [0, 1, 0], [1, 0, 0]);
              slotA = zw; slotB = xw;
            } else if (sx < 0 && sz < 0) {
              basis = basisFromAxes([-1, 0, 0], [0, 1, 0], [0, 0, -1]);
              slotA = xw; slotB = zw;
            } else {
              basis = basisFromAxes([0, 0, 1], [0, 1, 0], [-1, 0, 0]);
              slotA = zw; slotB = xw;
            }
          } else {
            if (sx > 0 && sz > 0) {
              basis = basisFromAxes([0, 0, 1], [0, -1, 0], [1, 0, 0]);
              slotA = zw; slotB = xw;
            } else if (sx > 0 && sz < 0) {
              basis = basisFromAxes([1, 0, 0], [0, -1, 0], [0, 0, -1]);
              slotA = xw; slotB = zw;
            } else if (sx < 0 && sz < 0) {
              basis = basisFromAxes([0, 0, -1], [0, -1, 0], [-1, 0, 0]);
              slotA = zw; slotB = xw;
            } else {
              basis = basisFromAxes([-1, 0, 0], [0, -1, 0], [0, 0, 1]);
              slotA = xw; slotB = zw;
            }
          }

          const stackRole = stackableCorners
            ? (isBottomCorner ? 'bottom-recess' : isTopCorner ? 'top-pin' : 'none')
            : 'none';

          const geomParams = {
            slotDepthMm: D,
            wallThicknessMm: w,
            tA: round2(slotA.thicknessMm),
            cA: round2(slotA.clearanceMm),
            tY: round2(h.thicknessMm),
            cY: round2(h.clearanceMm),
            tB: round2(slotB.thicknessMm),
            cB: round2(slotB.clearanceMm),
            stackableCorners,
            isBottomCorner,
            isTopCorner,
            stackRole
          };

          pushJoint(
            'Corner3Way',
            [xEdge, yRef, zEdge],
            basis,
            geomParams,
            [h.id, xw.id, zw.id],
            {
              reason: isBottomCorner && stackableCorners ? 'stackable-foot' : isTopCorner && stackableCorners ? 'stackable-top' : 'corner',
              explodeDir: [-sx * 1.1, -sy * 1.0, -sz * 1.1],
              description: `${round1(slotA.thicknessMm)}/${round1(h.thicknessMm)}/${round1(slotB.thicknessMm)}mm`
            }
          );

          registerCoveredSpot(xw.id, xEdge, yRef, zEdge);
          registerCoveredSpot(zw.id, xEdge, yRef, zEdge);
          registerCoveredSpot(h.id, xEdge, yRef, zEdge);
          coveredEdgePoints.push({ a: h.id, b: xw.id, x: xEdge, y: yRef, z: zEdge });
          coveredEdgePoints.push({ a: h.id, b: zw.id, x: xEdge, y: yRef, z: zEdge });
          coveredEdgePoints.push({ a: xw.id, b: zw.id, x: xEdge, y: yRef, z: zEdge });
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // B. EdgeT3Way (Floor/Deck + Perimeter Wall + Interior Vertical Divider)
  // -------------------------------------------------------------------------
  // Case B1: Floor + XY Wall (continuous along X) + YZ Divider (entering +Z/-Z)
  for (const h of horiz) {
    for (const zw of xyPanels) {
      if (zw.role !== 'wall') continue;
      for (const sz of [-1, 1]) {
        const zEdge = sz > 0 ? h.bounds.minZ : h.bounds.maxZ;
        if (!approxEq(zw.center[2], zEdge - sz * (w + zw.thicknessMm / 2), tol)) continue;
        for (const sy of [-1, 1]) {
          const yRef = sy > 0 ? h.bounds.maxY + w : h.bounds.minY - w;
          if (!approxEq(sy > 0 ? zw.bounds.minY : zw.bounds.maxY, yRef, tol)) continue;

          for (const dv of yzPanels) {
            if (dv.role !== 'divider') continue;
            if (dv.center[0] < h.bounds.minX + 12 || dv.center[0] > h.bounds.maxX - 12) continue;
            if (dv.center[0] < zw.bounds.minX + 12 || dv.center[0] > zw.bounds.maxX - 12) continue;
            if (!approxEq(sy > 0 ? dv.bounds.minY : dv.bounds.maxY, yRef, tol)) continue;
            if (!approxEq(sz > 0 ? dv.bounds.minZ : dv.bounds.maxZ, zEdge, tol)) continue;

            const basis = sy > 0
              ? (sz > 0 ? basisFromAxes([1, 0, 0], [0, 1, 0], [0, 0, 1]) : basisFromAxes([-1, 0, 0], [0, 1, 0], [0, 0, -1]))
              : (sz > 0 ? basisFromAxes([-1, 0, 0], [0, -1, 0], [0, 0, 1]) : basisFromAxes([1, 0, 0], [0, -1, 0], [0, 0, -1]));

            const geomParams = {
              slotDepthMm: D,
              wallThicknessMm: w,
              clipLengthMm: L,
              tF: round2(h.thicknessMm),
              cF: round2(h.clearanceMm),
              tW: round2(zw.thicknessMm),
              cW: round2(zw.clearanceMm),
              tD: round2(dv.thicknessMm),
              cD: round2(dv.clearanceMm)
            };

            pushJoint(
              'EdgeT3Way',
              [dv.center[0], yRef, zEdge],
              basis,
              geomParams,
              [h.id, zw.id, dv.id],
              {
                reason: 'divider-seam',
                explodeDir: [0, -sy * 0.9, -sz * 0.9],
                description: `F:${round1(h.thicknessMm)} W:${round1(zw.thicknessMm)} D:${round1(dv.thicknessMm)}mm${dv.fitMode === 'slide' ? ' (slide)' : ''}`
              }
            );
            registerCoveredSpot(zw.id, dv.center[0], yRef, zEdge);
            registerCoveredSpot(h.id, dv.center[0], yRef, zEdge);
            coveredDivCorners.add(`${dv.id}|${sz > 0 ? 'minZ' : 'maxZ'}|${sy > 0 ? 'minY' : 'maxY'}`);
          }
        }
      }
    }

    // Case B2: Floor + YZ Wall (continuous along Z) + XY Divider (entering +X/-X)
    for (const xw of yzPanels) {
      if (xw.role !== 'wall') continue;
      for (const sx of [-1, 1]) {
        const xEdge = sx > 0 ? h.bounds.minX : h.bounds.maxX;
        if (!approxEq(xw.center[0], xEdge - sx * (w + xw.thicknessMm / 2), tol)) continue;
        for (const sy of [-1, 1]) {
          const yRef = sy > 0 ? h.bounds.maxY + w : h.bounds.minY - w;
          if (!approxEq(sy > 0 ? xw.bounds.minY : xw.bounds.maxY, yRef, tol)) continue;

          for (const dv of xyPanels) {
            if (dv.role !== 'divider') continue;
            if (dv.center[2] < h.bounds.minZ + 12 || dv.center[2] > h.bounds.maxZ - 12) continue;
            if (dv.center[2] < xw.bounds.minZ + 12 || dv.center[2] > xw.bounds.maxZ - 12) continue;
            if (!approxEq(sy > 0 ? dv.bounds.minY : dv.bounds.maxY, yRef, tol)) continue;
            if (!approxEq(sx > 0 ? dv.bounds.minX : dv.bounds.maxX, xEdge, tol)) continue;

            const basis = sy > 0
              ? (sx > 0 ? basisFromAxes([0, 0, -1], [0, 1, 0], [1, 0, 0]) : basisFromAxes([0, 0, 1], [0, 1, 0], [-1, 0, 0]))
              : (sx > 0 ? basisFromAxes([0, 0, 1], [0, -1, 0], [1, 0, 0]) : basisFromAxes([0, 0, -1], [0, -1, 0], [-1, 0, 0]));

            const geomParams = {
              slotDepthMm: D,
              wallThicknessMm: w,
              clipLengthMm: L,
              tF: round2(h.thicknessMm),
              cF: round2(h.clearanceMm),
              tW: round2(xw.thicknessMm),
              cW: round2(xw.clearanceMm),
              tD: round2(dv.thicknessMm),
              cD: round2(dv.clearanceMm)
            };

            pushJoint(
              'EdgeT3Way',
              [xEdge, yRef, dv.center[2]],
              basis,
              geomParams,
              [h.id, xw.id, dv.id],
              {
                reason: 'divider-seam',
                explodeDir: [-sx * 0.9, -sy * 0.9, 0],
                description: `F:${round1(h.thicknessMm)} W:${round1(xw.thicknessMm)} D:${round1(dv.thicknessMm)}mm${dv.fitMode === 'slide' ? ' (slide)' : ''}`
              }
            );
            registerCoveredSpot(xw.id, xEdge, yRef, dv.center[2]);
            registerCoveredSpot(h.id, xEdge, yRef, dv.center[2]);
            coveredDivCorners.add(`${dv.id}|${sx > 0 ? 'minX' : 'maxX'}|${sy > 0 ? 'minY' : 'maxY'}`);
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // C. SeamCross (auto-split crossing interior dividers)
  // -------------------------------------------------------------------------
  for (const cr of crossings) {
    const height = cr.maxY - cr.minY;
    const clipYPositions = height > 85
      ? [cr.minY + L / 2 + 2, cr.maxY - L / 2 - 2]
      : [(cr.minY + cr.maxY) / 2];

    const rotY = cr.primary.orientation === 'YZ' ? 90 : 0;
    const geomParams = {
      slotDepthMm: D,
      wallThicknessMm: w,
      clipLengthMm: L,
      tP: round2(cr.primary.thicknessMm),
      cP: round2(cr.primary.clearanceMm),
      tS: round2(cr.secondary.thicknessMm),
      cS: round2(cr.secondary.clearanceMm)
    };

    for (const cy of clipYPositions) {
      pushJoint(
        'SeamCross',
        [cr.x, cy, cr.z],
        rotBasisY(rotY),
        geomParams,
        [cr.primary.id, cr.secondary.id],
        {
          reason: 'crossing',
          explodeDir: [0, cy > (cr.minY + cr.maxY) / 2 ? 0.65 : -0.4, 0],
          description: `P:${round1(cr.primary.thicknessMm)}mm × S:${round1(cr.secondary.thicknessMm)}mm${cr.secondary.fitMode === 'slide' ? ' (slide)' : ''}`
        }
      );
    }
  }

  // -------------------------------------------------------------------------
  // D. SeamT (flat/vertical panel ending cleanly at middle of a perpendicular continuous wall/partition)
  // -------------------------------------------------------------------------
  // Case D1: Mid-height flat shelf meeting an interior continuous vertical partition (e.g. Studio Tower spine)
  for (const sh of horiz) {
    if (sh.role !== 'shelf') continue;
    for (const part of yzPanels) {
      if (part.role !== 'divider') continue;
      // Does sh's X edge terminate against part's X face?
      for (const sx of [-1, 1]) {
        const xEdge = sx > 0 ? sh.bounds.minX : sh.bounds.maxX;
        const expectedEdge = part.center[0] + sx * (part.thicknessMm / 2 + w);
        if (!approxEq(xEdge, expectedEdge, tol)) continue;
        if (sh.center[1] <= part.bounds.minY + 12 || sh.center[1] >= part.bounds.maxY - 12) continue;
        const ovZ = overlap1D(sh.bounds.minZ, sh.bounds.maxZ, part.bounds.minZ, part.bounds.maxZ);
        if (ovZ < 30) continue;

        const zPositions = ovZ > 110
          ? [Math.max(sh.bounds.minZ, part.bounds.minZ) + 28, Math.min(sh.bounds.maxZ, part.bounds.maxZ) - 28]
          : [(Math.max(sh.bounds.minZ, part.bounds.minZ) + Math.min(sh.bounds.maxZ, part.bounds.maxZ)) / 2];

        const geomParams = {
          slotDepthMm: D,
          wallThicknessMm: w,
          clipLengthMm: L,
          tP: round2(part.thicknessMm),
          cP: round2(part.clearanceMm),
          tB: round2(sh.thicknessMm),
          cB: round2(sh.clearanceMm)
        };
        // Canonical SeamT: primary along X (normal Z), branch toward +Z.
        // We need primary along Z (normal X) and branch toward sx*X:
        //   basis X (primary tangent) = [0,0,1], basis Y (spine) = [0,0,?] -> wait: spine is along Z!
        //   Map canonical (X=primary, Y=spine, Z=branch) -> world (Y=primary vertical, Z=spine, X=branch)!
        const basis = sx > 0
          ? basisFromAxes([0, 1, 0], [0, 0, 1], [1, 0, 0]) // det: (0,1,0)x(0,0,1)=(1,0,0) ✓
          : basisFromAxes([0, -1, 0], [0, 0, 1], [-1, 0, 0]); // det: (0,-1,0)x(0,0,1)=(-1,0,0) ✓

        for (const zPos of zPositions) {
          pushJoint(
            'SeamT',
            [part.center[0], sh.center[1], zPos],
            basis,
            geomParams,
            [part.id, sh.id],
            {
              reason: 'shelf-partition',
              explodeDir: [-sx * 0.4, 0, 0],
              description: `P:${round1(part.thicknessMm)}mm → S:${round1(sh.thicknessMm)}mm`
            }
          );
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // E. EdgeSaddle (open top rim holding vertical dividers)
  // -------------------------------------------------------------------------
  for (const dv of yzPanels) {
    if (dv.role !== 'divider') continue;
    for (const zw of xyPanels) {
      if (zw.role !== 'wall') continue;
      for (const sz of [-1, 1]) {
        const zEdge = sz > 0 ? dv.bounds.minZ : dv.bounds.maxZ;
        const wallInner = zw.center[2] + sz * (zw.thicknessMm / 2);
        if (!approxEq(zEdge, wallInner + sz * w, tol)) continue;
        if (dv.center[0] < zw.bounds.minX + 10 || dv.center[0] > zw.bounds.maxX - 10) continue;

        // Top rim open edge of wall
        const yTop = zw.bounds.maxY;
        if (approxEq(dv.bounds.maxY, yTop, tol + 4) && !coveredDivCorners.has(`${dv.id}|${sz > 0 ? 'minZ' : 'maxZ'}|maxY`)) {
          if (!isWallSpotCovered(zw.id, dv.center[0], yTop, zEdge, 22)) {
            const geomParams = {
              slotDepthMm: D,
              wallThicknessMm: w,
              clipLengthMm: L,
              tH: round2(zw.thicknessMm),
              cH: round2(zw.clearanceMm),
              tS: round2(dv.thicknessMm),
              cS: round2(dv.clearanceMm),
              tiltDeg: 0,
              side: 'LH',
              mode: 'top-rim'
            };
            // Canonical EdgeSaddle:
            //   host wall normal X (slot [-tH, 0]), open edge at z=0, host wall extends +Z, lug extends +X, grip along Y.
            // Map to Top Rim of XY Wall (normal Z, open edge at y=yTop, wall extends -Y, lug extends sz*Z, grip along X):
            // sz > 0: X'=(0,0,1), Y'=(-1,0,0), Z'=(0,-1,0) => X'×Y' = (0,-1,0) = Z'! det +1!
            // sz < 0: X'=(0,0,-1), Y'=(1,0,0), Z'=(0,-1,0) => X'×Y' = (0,-1,0) = Z'! det +1!
            const rimBasis = sz > 0
              ? basisFromAxes([0, 0, 1], [-1, 0, 0], [0, -1, 0])
              : basisFromAxes([0, 0, -1], [1, 0, 0], [0, -1, 0]);

            pushJoint(
              'EdgeSaddle',
              [dv.center[0], yTop, wallInner],
              rimBasis,
              geomParams,
              [zw.id, dv.id],
              {
                reason: 'top-saddle',
                explodeDir: [0, 0.9, -sz * 0.4],
                description: `Top Rim W:${round1(zw.thicknessMm)} → D:${round1(dv.thicknessMm)}mm${dv.fitMode === 'slide' ? ' (slide)' : ''}`
              }
            );
            registerCoveredSpot(zw.id, dv.center[0], yTop, wallInner);
          }
        }
      }
    }
  }

  for (const dv of xyPanels) {
    if (dv.role !== 'divider') continue;
    for (const xw of yzPanels) {
      if (xw.role !== 'wall') continue;
      for (const sx of [-1, 1]) {
        const xEdge = sx > 0 ? dv.bounds.minX : dv.bounds.maxX;
        const wallInner = xw.center[0] + sx * (xw.thicknessMm / 2);
        if (!approxEq(xEdge, wallInner + sx * w, tol)) continue;
        if (dv.center[2] < xw.bounds.minZ + 10 || dv.center[2] > xw.bounds.maxZ - 10) continue;

        const yTop = xw.bounds.maxY;
        if (approxEq(dv.bounds.maxY, yTop, tol + 4) && !coveredDivCorners.has(`${dv.id}|${sx > 0 ? 'minX' : 'maxX'}|maxY`)) {
          if (!isWallSpotCovered(xw.id, xEdge, yTop, dv.center[2], 22)) {
            const geomParams = {
              slotDepthMm: D,
              wallThicknessMm: w,
              clipLengthMm: L,
              tH: round2(xw.thicknessMm),
              cH: round2(xw.clearanceMm),
              tS: round2(dv.thicknessMm),
              cS: round2(dv.clearanceMm),
              tiltDeg: 0,
              side: 'LH',
              mode: 'top-rim'
            };
            // Map canonical (X=lug inward, Y=grip along wall, Z=into wall downward):
            // sx > 0: X'=(1,0,0), Y'=(0,0,1), Z'=(0,-1,0) => X'×Y'=(0,-1,0)=Z'! det +1!
            // sx < 0: X'=(-1,0,0), Y'=(0,0,-1), Z'=(0,-1,0) => X'×Y'=(0,-1,0)=Z'! det +1!
            const rimBasis = sx > 0
              ? basisFromAxes([1, 0, 0], [0, 0, 1], [0, -1, 0])
              : basisFromAxes([-1, 0, 0], [0, 0, -1], [0, -1, 0]);

            pushJoint(
              'EdgeSaddle',
              [wallInner, yTop, dv.center[2]],
              rimBasis,
              geomParams,
              [xw.id, dv.id],
              {
                reason: 'top-saddle',
                explodeDir: [-sx * 0.4, 0.9, 0],
                description: `Top Rim W:${round1(xw.thicknessMm)} → D:${round1(dv.thicknessMm)}mm${dv.fitMode === 'slide' ? ' (slide)' : ''}`
              }
            );
            registerCoveredSpot(xw.id, wallInner, yTop, dv.center[2]);
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // F. Tilted & Flat Mid-Height Shelves -> EdgeSaddle (open front/back edge) OR CornerShelf (joined back edge)
  // -------------------------------------------------------------------------
  const allShelves = [
    ...tilted,
    ...horiz.filter((p) => p.role === 'shelf' && !approxEq(p.bounds.minY, globalMinY, 6) && !approxEq(p.bounds.maxY, globalMaxY, 6))
  ];

  for (const sh of allShelves) {
    const tilt = round1(sh.tiltDeg || 0);
    const rad = (tilt * Math.PI) / 180;
    const zShelfBack = sh.center[2] - (sh.heightMm / 2) * Math.cos(rad);
    const yShelfBack = sh.center[1] + (sh.heightMm / 2) * Math.sin(rad);
    const zShelfFront = sh.center[2] + (sh.heightMm / 2) * Math.cos(rad);
    const yShelfFront = sh.center[1] - (sh.heightMm / 2) * Math.sin(rad);

    for (const xw of yzPanels) {
      if (xw.role !== 'wall' && xw.role !== 'divider') continue;
      const isLeftSide = sh.center[0] > xw.center[0];
      const sx = isLeftSide ? 1 : -1;
      const xEdge = sx > 0 ? sh.bounds.minX : sh.bounds.maxX;
      const wallInner = xw.center[0] + sx * (xw.thicknessMm / 2);
      if (!approxEq(xEdge, wallInner + sx * w, tol)) continue;

      // Only clamp walls (or continuous partitions that reach open edges)
      if (sh.center[1] < xw.bounds.minY + 12 || sh.center[1] > xw.bounds.maxY - 12) continue;
      if (xw.role === 'divider') continue; // interior SeamT handled above

      // Check BACK edge (-Z) and FRONT edge (+Z) of xw
      const edgeDefs = [
        { end: 'back', zWallEdge: xw.bounds.minZ, yAt: yShelfBack, zShelf: zShelfBack, isFront: false },
        { end: 'front', zWallEdge: xw.bounds.maxZ, yAt: yShelfFront, zShelf: zShelfFront, isFront: true }
      ];

      for (const ed of edgeDefs) {
        const yClamped = Math.max(xw.bounds.minY + 16, Math.min(xw.bounds.maxY - 16, ed.yAt));
        // Check if this vertical edge of xw is joined to an XY Back/Front Wall
        const joinedCorner = joinedWallVerticalEdges.find(
          (j) =>
            j.yzPanel.id === xw.id &&
            approxEq(j.zEdge, ed.zWallEdge, tol) &&
            j.sx === sx
        );

        // Chiral mapping (from Section 3 analysis):
        //   Back + Left  (sx=+1, isFront=false): side='LH', effTilt=+tilt, rotY=0
        //   Back + Right (sx=-1, isFront=false): side='RH', effTilt=+tilt, rotY=0
        //   Front + Left (sx=+1, isFront=true):  side='RH', effTilt=-tilt, rotY=180
        //   Front + Right(sx=-1, isFront=true):  side='LH', effTilt=-tilt, rotY=180
        // When tilt === 0, always use canonical 'LH' + det=+1 180° rotation so flat shelves share 1 SKU!
        let side;
        let effTilt;
        let basis;
        if (Math.abs(tilt) <= 0.05) {
          side = 'LH';
          effTilt = 0;
          if (!ed.isFront && sx > 0) basis = IDENTITY_BASIS;
          else if (!ed.isFront && sx < 0) basis = basisFromAxes([-1, 0, 0], [0, -1, 0], [0, 0, 1]);
          else if (ed.isFront && sx > 0) basis = basisFromAxes([1, 0, 0], [0, -1, 0], [0, 0, -1]);
          else basis = rotBasisY(180);
        } else {
          side = ed.isFront ? (sx > 0 ? 'RH' : 'LH') : (sx > 0 ? 'LH' : 'RH');
          effTilt = ed.isFront ? -tilt : tilt;
          basis = rotBasisY(ed.isFront ? 180 : 0);
        }

        if (joinedCorner) {
          const zw = joinedCorner.xyPanel;
          const geomParams = {
            slotDepthMm: D,
            wallThicknessMm: w,
            clipLengthMm: L,
            tH: round2(xw.thicknessMm),
            cH: round2(xw.clearanceMm),
            tB: round2(zw.thicknessMm),
            cB: round2(zw.clearanceMm),
            tS: round2(sh.thicknessMm),
            cS: round2(sh.clearanceMm),
            tiltDeg: round1(effTilt),
            side
          };
          pushJoint(
            'CornerShelf',
            [wallInner, yClamped, ed.zWallEdge],
            basis,
            geomParams,
            [xw.id, zw.id, sh.id],
            {
              reason: 'shelf-corner',
              sideTag: Math.abs(tilt) > 0.1 ? side : null,
              explodeDir: [-sx * 0.75, 0, ed.isFront ? 0.75 : -0.75],
              description: `${Math.abs(tilt) > 0.1 ? `${side} ${tilt}°` : 'Flat'} W:${round1(xw.thicknessMm)} B:${round1(zw.thicknessMm)} → S:${round1(sh.thicknessMm)}mm`
            }
          );
          registerCoveredSpot(xw.id, wallInner, yClamped, ed.zWallEdge);
        } else {
          // Open vertical edge -> EdgeSaddle C-clamp!
          const geomParams = {
            slotDepthMm: D,
            wallThicknessMm: w,
            clipLengthMm: L,
            tH: round2(xw.thicknessMm),
            cH: round2(xw.clearanceMm),
            tS: round2(sh.thicknessMm),
            cS: round2(sh.clearanceMm),
            tiltDeg: round1(effTilt),
            side,
            mode: 'vertical-edge'
          };
          pushJoint(
            'EdgeSaddle',
            [wallInner, yClamped, ed.zWallEdge],
            basis,
            geomParams,
            [xw.id, sh.id],
            {
              reason: 'shelf-saddle',
              sideTag: Math.abs(tilt) > 0.1 ? side : null,
              explodeDir: [-sx * 0.7, 0, ed.isFront ? 0.8 : -0.8],
              description: `${Math.abs(tilt) > 0.1 ? `${side} ${tilt}°` : 'Flat'} W:${round1(xw.thicknessMm)} → S:${round1(sh.thicknessMm)}mm`
            }
          );
          registerCoveredSpot(xw.id, wallInner, yClamped, ed.zWallEdge);
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // G. Corner2Way (uncovered open corners + auto mid-span stiffeners > stiffenerThresholdMm)
  // -------------------------------------------------------------------------
  const isPairEndpointCovered = (idA, idB, x, y, z) =>
    coveredEdgePoints.some(
      (pt) =>
        ((pt.a === idA && pt.b === idB) || (pt.a === idB && pt.b === idA)) &&
        Math.hypot(pt.x - x, pt.y - y, pt.z - z) < 26
    );

  // G1: Vertical wall-to-wall edges (spine along Y)
  for (const e of joinedWallVerticalEdges) {
    const xw = e.yzPanel;
    const zw = e.xyPanel;
    const len = e.maxY - e.minY;
    if (len < 20) continue;

    const swap = xw.thicknessMm < zw.thicknessMm || (xw.thicknessMm === zw.thicknessMm && xw.clearanceMm < zw.clearanceMm);
    const slotA = swap ? zw : xw;
    const slotB = swap ? xw : zw;
    const basis = swap
      ? basisFromAxes([0, 0, e.sz], [e.sx, 0, 0], [0, e.sx * e.sz, 0])
      : basisFromAxes([e.sx, 0, 0], [0, 0, e.sz], [0, -e.sx * e.sz, 0]);

    const geomParams = {
      slotDepthMm: D,
      wallThicknessMm: w,
      clipLengthMm: L,
      tA: round2(slotA.thicknessMm),
      cA: round2(slotA.clearanceMm),
      tB: round2(slotB.thicknessMm),
      cB: round2(slotB.clearanceMm)
    };

    const topY = e.maxY - L / 2;
    const botY = e.minY + L / 2;

    if (!isPairEndpointCovered(xw.id, zw.id, e.xEdge, e.maxY, e.zEdge)) {
      pushJoint('Corner2Way', [e.xEdge, topY, e.zEdge], basis, geomParams, [xw.id, zw.id], {
        reason: 'corner',
        explodeDir: [-e.sx * 0.9, 0.5, -e.sz * 0.9],
        description: `Wall Corner ${round1(xw.thicknessMm)}/${round1(zw.thicknessMm)}mm`
      });
    }
    if (!isPairEndpointCovered(xw.id, zw.id, e.xEdge, e.minY, e.zEdge)) {
      pushJoint('Corner2Way', [e.xEdge, botY, e.zEdge], basis, geomParams, [xw.id, zw.id], {
        reason: 'corner',
        explodeDir: [-e.sx * 0.9, -0.5, -e.sz * 0.9],
        description: `Wall Corner ${round1(xw.thicknessMm)}/${round1(zw.thicknessMm)}mm`
      });
    }
    // Mid-span stiffeners along tall vertical seam
    if (len > stiffThreshold) {
      const nStiff = Math.floor(len / stiffThreshold);
      for (let k = 1; k <= nStiff; k++) {
        const yPos = e.minY + (len * k) / (nStiff + 1);
        if (!isWallSpotCovered(xw.id, e.xEdge, yPos, e.zEdge, 34)) {
          pushJoint('Corner2Way', [e.xEdge, yPos, e.zEdge], basis, geomParams, [xw.id, zw.id], {
            reason: 'stiffener',
            explodeDir: [-e.sx * 0.85, 0, -e.sz * 0.85],
            description: `Stiffener ${round1(xw.thicknessMm)}/${round1(zw.thicknessMm)}mm`
          });
        }
      }
    }
  }

  // G2: Horizontal Floor/Deck <-> XY Wall edges (spine along X)
  for (const h of horiz) {
    for (const zw of xyPanels) {
      if (zw.role !== 'wall') continue;
      for (const sz of [-1, 1]) {
        const zEdge = sz > 0 ? h.bounds.minZ : h.bounds.maxZ;
        if (!approxEq(zw.center[2], zEdge - sz * (w + zw.thicknessMm / 2), tol)) continue;
        for (const sy of [-1, 1]) {
          const yRef = sy > 0 ? h.bounds.maxY + w : h.bounds.minY - w;
          if (!approxEq(sy > 0 ? zw.bounds.minY : zw.bounds.maxY, yRef, tol)) continue;
          const xMin = Math.max(h.bounds.minX, zw.bounds.minX);
          const xMax = Math.min(h.bounds.maxX, zw.bounds.maxX);
          const len = xMax - xMin;
          if (len < 20) continue;

          const swap = zw.thicknessMm < h.thicknessMm || (zw.thicknessMm === h.thicknessMm && zw.clearanceMm < h.clearanceMm);
          const slotA = swap ? h : zw;
          const slotB = swap ? zw : h;
          const basis = swap
            ? basisFromAxes([0, sy, 0], [0, 0, sz], [sy * sz, 0, 0])
            : basisFromAxes([0, 0, sz], [0, sy, 0], [-sy * sz, 0, 0]);
          const geomParams = {
            slotDepthMm: D,
            wallThicknessMm: w,
            clipLengthMm: L,
            tA: round2(slotA.thicknessMm),
            cA: round2(slotA.clearanceMm),
            tB: round2(slotB.thicknessMm),
            cB: round2(slotB.clearanceMm)
          };

          // Open endpoints if uncovered
          if (!isPairEndpointCovered(h.id, zw.id, xMin, yRef, zEdge)) {
            pushJoint('Corner2Way', [xMin + L / 2, yRef, zEdge], basis, geomParams, [h.id, zw.id], {
              reason: 'corner',
              explodeDir: [-0.7, -sy * 0.6, -sz * 0.8],
              description: `Edge Corner ${round1(zw.thicknessMm)}/${round1(h.thicknessMm)}mm`
            });
          }
          if (!isPairEndpointCovered(h.id, zw.id, xMax, yRef, zEdge)) {
            pushJoint('Corner2Way', [xMax - L / 2, yRef, zEdge], basis, geomParams, [h.id, zw.id], {
              reason: 'corner',
              explodeDir: [0.7, -sy * 0.6, -sz * 0.8],
              description: `Edge Corner ${round1(zw.thicknessMm)}/${round1(h.thicknessMm)}mm`
            });
          }

          // Mid-span stiffeners along long edges (> stiffenerThresholdMm, e.g. 297mm A4!)
          if (len > stiffThreshold) {
            const nStiff = Math.floor(len / stiffThreshold);
            for (let k = 1; k <= nStiff; k++) {
              const xPos = xMin + (len * k) / (nStiff + 1);
              if (!isWallSpotCovered(zw.id, xPos, yRef, zEdge, 38) && !isWallSpotCovered(h.id, xPos, yRef, zEdge, 38)) {
                pushJoint('Corner2Way', [xPos, yRef, zEdge], basis, geomParams, [h.id, zw.id], {
                  reason: 'stiffener',
                  explodeDir: [0, -sy * 0.85, -sz * 0.85],
                  description: `Stiffener ${round1(zw.thicknessMm)}/${round1(h.thicknessMm)}mm`
                });
              }
            }
          }
        }
      }
    }

    // G3: Horizontal Floor/Deck <-> YZ Wall edges (spine along Z)
    for (const xw of yzPanels) {
      if (xw.role !== 'wall') continue;
      for (const sx of [-1, 1]) {
        const xEdge = sx > 0 ? h.bounds.minX : h.bounds.maxX;
        if (!approxEq(xw.center[0], xEdge - sx * (w + xw.thicknessMm / 2), tol)) continue;
        for (const sy of [-1, 1]) {
          const yRef = sy > 0 ? h.bounds.maxY + w : h.bounds.minY - w;
          if (!approxEq(sy > 0 ? xw.bounds.minY : xw.bounds.maxY, yRef, tol)) continue;
          const zMin = Math.max(h.bounds.minZ, xw.bounds.minZ);
          const zMax = Math.min(h.bounds.maxZ, xw.bounds.maxZ);
          const len = zMax - zMin;
          if (len < 20) continue;

          const swap = xw.thicknessMm < h.thicknessMm || (xw.thicknessMm === h.thicknessMm && xw.clearanceMm < h.clearanceMm);
          const slotA = swap ? h : xw;
          const slotB = swap ? xw : h;
          const basis = swap
            ? basisFromAxes([0, sy, 0], [sx, 0, 0], [0, 0, -sx * sy])
            : basisFromAxes([sx, 0, 0], [0, sy, 0], [0, 0, sx * sy]);
          const geomParams = {
            slotDepthMm: D,
            wallThicknessMm: w,
            clipLengthMm: L,
            tA: round2(slotA.thicknessMm),
            cA: round2(slotA.clearanceMm),
            tB: round2(slotB.thicknessMm),
            cB: round2(slotB.clearanceMm)
          };

          if (!isPairEndpointCovered(h.id, xw.id, xEdge, yRef, zMin)) {
            pushJoint('Corner2Way', [xEdge, yRef, zMin + L / 2], basis, geomParams, [h.id, xw.id], {
              reason: 'corner',
              explodeDir: [-sx * 0.8, -sy * 0.6, -0.7],
              description: `Edge Corner ${round1(xw.thicknessMm)}/${round1(h.thicknessMm)}mm`
            });
          }
          if (!isPairEndpointCovered(h.id, xw.id, xEdge, yRef, zMax)) {
            pushJoint('Corner2Way', [xEdge, yRef, zMax - L / 2], basis, geomParams, [h.id, xw.id], {
              reason: 'corner',
              explodeDir: [-sx * 0.8, -sy * 0.6, 0.7],
              description: `Edge Corner ${round1(xw.thicknessMm)}/${round1(h.thicknessMm)}mm`
            });
          }

          if (len > stiffThreshold) {
            const nStiff = Math.floor(len / stiffThreshold);
            for (let k = 1; k <= nStiff; k++) {
              const zPos = zMin + (len * k) / (nStiff + 1);
              if (!isWallSpotCovered(xw.id, xEdge, yRef, zPos, 38) && !isWallSpotCovered(h.id, xEdge, yRef, zPos, 38)) {
                pushJoint('Corner2Way', [xEdge, yRef, zPos], basis, geomParams, [h.id, xw.id], {
                  reason: 'stiffener',
                  explodeDir: [-sx * 0.85, -sy * 0.85, 0],
                  description: `Stiffener ${round1(xw.thicknessMm)}/${round1(h.thicknessMm)}mm`
                });
              }
            }
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. Deduplicate joints by canonical SKU signature -> J1, J2, ...
  // -------------------------------------------------------------------------
  const skuMap = new Map();
  for (const j of joints) {
    if (!skuMap.has(j.skuKey)) {
      skuMap.set(j.skuKey, {
        skuKey: j.skuKey,
        family: j.family,
        familyLabel: JOINT_FAMILY_LABELS[j.family] || j.family,
        geomParams: j.geomParams,
        sideTag: j.sideTag,
        description: j.description,
        qty: 0,
        instanceIds: []
      });
    }
    const entry = skuMap.get(j.skuKey);
    entry.qty++;
    entry.instanceIds.push(j.instanceId);
  }

  // Assign deterministic J1..Jn codes sorted by family order then qty descending
  const familyOrder = ['Corner3Way', 'EdgeT3Way', 'Corner2Way', 'SeamCross', 'SeamT', 'CornerShelf', 'EdgeSaddle'];
  const bom = Array.from(skuMap.values()).sort((a, b) => {
    const fa = familyOrder.indexOf(a.family);
    const fb = familyOrder.indexOf(b.family);
    if (fa !== fb) return fa - fb;
    if (b.qty !== a.qty) return b.qty - a.qty;
    return a.skuKey.localeCompare(b.skuKey);
  });

  const skuToBadge = new Map();
  bom.forEach((entry, idx) => {
    entry.badge = `J${idx + 1}`;
    entry.fileName = `${entry.badge}_${entry.family}${entry.sideTag ? '_' + entry.sideTag : ''}_x${entry.qty}.stl`;
    skuToBadge.set(entry.skuKey, entry.badge);
  });
  for (const j of joints) {
    j.badge = skuToBadge.get(j.skuKey);
  }

  // -------------------------------------------------------------------------
  // 4. Compute outer envelope (including jaw wall thicknesses!) & inner clear bounds
  // -------------------------------------------------------------------------
  const sheetBounds = computePanelsBounds(solvedPanels);
  const outerExtra = joints.length > 0 ? w + 0.2 : 0;
  const footExtra = stackableCorners && joints.some((j) => j.geomParams?.isBottomCorner) ? 2.0 : 0;
  const pinExtra = stackableCorners && joints.some((j) => j.geomParams?.isTopCorner) ? 2.8 : 0;

  const hasLeftWall = yzPanels.some((p) => p.role === 'wall' && p.center[0] < (sheetBounds.minX + sheetBounds.maxX) / 2);
  const hasRightWall = yzPanels.some((p) => p.role === 'wall' && p.center[0] > (sheetBounds.minX + sheetBounds.maxX) / 2);
  const hasBackWall = xyPanels.some((p) => p.role === 'wall' && p.center[2] < (sheetBounds.minZ + sheetBounds.maxZ) / 2);
  const hasFrontWall = xyPanels.some((p) => p.role === 'wall' && p.center[2] > (sheetBounds.minZ + sheetBounds.maxZ) / 2);

  const outerBounds = {
    minX: sheetBounds.minX - (hasLeftWall ? outerExtra : 0),
    maxX: sheetBounds.maxX + (hasRightWall ? outerExtra : 0),
    minY: sheetBounds.minY - (joints.length > 0 ? w + footExtra : 0),
    maxY: sheetBounds.maxY + (joints.length > 0 && pinExtra ? w + pinExtra : 0),
    minZ: sheetBounds.minZ - (hasBackWall ? outerExtra : 0),
    maxZ: sheetBounds.maxZ + (hasFrontWall ? outerExtra : 0)
  };
  outerBounds.sizeX = round1(outerBounds.maxX - outerBounds.minX);
  outerBounds.sizeY = round1(outerBounds.maxY - outerBounds.minY);
  outerBounds.sizeZ = round1(outerBounds.maxZ - outerBounds.minZ);

  // Clear wall-to-wall interior bounds
  const leftWalls = yzPanels.filter((p) => p.role === 'wall' && p.center[0] < 0);
  const rightWalls = yzPanels.filter((p) => p.role === 'wall' && p.center[0] > 0);
  const backWalls = xyPanels.filter((p) => p.role === 'wall' && p.center[2] < 0);
  const frontWalls = xyPanels.filter((p) => p.role === 'wall' && p.center[2] > 0);

  const innerMinX = leftWalls.length ? Math.max(...leftWalls.map((p) => p.bounds.maxX)) : sheetBounds.minX;
  const innerMaxX = rightWalls.length ? Math.min(...rightWalls.map((p) => p.bounds.minX)) : sheetBounds.maxX;
  const innerMinZ = backWalls.length ? Math.max(...backWalls.map((p) => p.bounds.maxZ)) : sheetBounds.minZ;
  const innerMaxZ = frontWalls.length ? Math.min(...frontWalls.map((p) => p.bounds.minZ)) : sheetBounds.maxZ;
  const floors = horiz.filter((p) => p.role === 'floor');
  const innerMinY = floors.length ? Math.max(...floors.map((p) => p.bounds.maxY)) : sheetBounds.minY;
  const innerMaxY = sheetBounds.maxY;

  const innerBounds = {
    minX: innerMinX,
    maxX: innerMaxX,
    minY: innerMinY,
    maxY: innerMaxY,
    minZ: innerMinZ,
    maxZ: innerMaxZ,
    sizeX: round1(Math.max(0, innerMaxX - innerMinX)),
    sizeY: round1(Math.max(0, innerMaxY - innerMinY)),
    sizeZ: round1(Math.max(0, innerMaxZ - innerMinZ))
  };

  return {
    panels: solvedPanels,
    joints,
    bom,
    warnings,
    crossings,
    sheetBounds,
    outerBounds,
    innerBounds,
    wallThicknessMm: w,
    slotDepthMm: D,
    stats: {
      panelCount: solvedPanels.length,
      logicalPanelCount: rawPanels.length,
      jointCount: joints.length,
      uniqueSkuCount: bom.length,
      warningCount: warnings.length,
      splitCount: solvedPanels.filter((p) => p.isSplitPart).length
    }
  };
}

function computePanelsBounds(panels) {
  if (!panels.length) {
    return { minX: -100, maxX: 100, minY: 0, maxY: 100, minZ: -100, maxZ: 100, sizeX: 200, sizeY: 100, sizeZ: 200 };
  }
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const p of panels) {
    const b = p.bounds;
    if (b.minX < minX) minX = b.minX;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxY > maxY) maxY = b.maxY;
    if (b.minZ < minZ) minZ = b.minZ;
    if (b.maxZ > maxZ) maxZ = b.maxZ;
  }
  return {
    minX, maxX, minY, maxY, minZ, maxZ,
    sizeX: round1(maxX - minX),
    sizeY: round1(maxY - minY),
    sizeZ: round1(maxZ - minZ)
  };
}

/**
 * Deterministic SKU signature key!
 * Note:
 *  - Corner3Way & EdgeT3Way ignore pure chirality flags if identical in mirror? Actually Corner3Way with stackable
 *    pin/recess separates top vs bottom; keeping sorted slot thicknesses preserves clean grouping while preserving chirality on angled clips!
 */
export function makeSkuKey(family, p) {
  const f = (n) => addCrossAxisKey(n);
  switch (family) {
    case 'Corner3Way': {
      const roleTag = p.stackRole || (p.stackableCorners ? (p.isBottomCorner ? 'bottom-recess' : p.isTopCorner ? 'top-pin' : 'none') : 'none');
      return `Corner3Way_${roleTag}_D${f(p.slotDepthMm)}_W${f(p.wallThicknessMm)}_A${f(p.tA)}+${f(p.cA)}_Y${f(p.tY)}+${f(p.cY)}_B${f(p.tB)}+${f(p.cB)}`;
    }
    case 'EdgeT3Way':
      return `EdgeT3Way_D${f(p.slotDepthMm)}_W${f(p.wallThicknessMm)}_L${f(p.clipLengthMm)}_F${f(p.tF)}+${f(p.cF)}_PW${f(p.tW)}+${f(p.cW)}_DV${f(p.tD)}+${f(p.cD)}`;
    case 'Corner2Way':
      return `Corner2Way_D${f(p.slotDepthMm)}_W${f(p.wallThicknessMm)}_L${f(p.clipLengthMm)}_A${f(p.tA)}+${f(p.cA)}_B${f(p.tB)}+${f(p.cB)}`;
    case 'SeamT':
      return `SeamT_D${f(p.slotDepthMm)}_W${f(p.wallThicknessMm)}_L${f(p.clipLengthMm)}_P${f(p.tP)}+${f(p.cP)}_B${f(p.tB)}+${f(p.cB)}`;
    case 'SeamCross':
      return `SeamCross_D${f(p.slotDepthMm)}_W${f(p.wallThicknessMm)}_L${f(p.clipLengthMm)}_P${f(p.tP)}+${f(p.cP)}_S${f(p.tS)}+${f(p.cS)}`;
    case 'EdgeSaddle': {
      const tilt = round1(p.tiltDeg || 0);
      return `EdgeSaddle_${p.mode}_${p.side}_T${tilt.toFixed(1)}_D${f(p.slotDepthMm)}_W${f(p.wallThicknessMm)}_L${f(p.clipLengthMm)}_H${f(p.tH)}+${f(p.cH)}_S${f(p.tS)}+${f(p.cS)}`;
    }
    case 'CornerShelf': {
      const tilt = round1(p.tiltDeg || 0);
      return `CornerShelf_${p.side}_T${tilt.toFixed(1)}_D${f(p.slotDepthMm)}_W${f(p.wallThicknessMm)}_L${f(p.clipLengthMm)}_H${f(p.tH)}+${f(p.cH)}_B${f(p.tB)}+${f(p.cB)}_S${f(p.tS)}+${f(p.cS)}`;
    }
    default:
      return `${family}_${JSON.stringify(p)}`;
  }
}

/**
 * Compute snap candidate slots for the interactive `+ Snap Panel` tool.
 */
export function computeSnapCandidates(project, solved, roleFilter = 'auto', tiltDeg = 0) {
  const w = solved.wallThicknessMm;
  const tDef = findMaterial(project, null).thicknessMm;
  const candidates = [];

  const floors = solved.panels.filter((p) => p.orientation === 'XZ' && p.role === 'floor');
  const mainFloor = floors[0];
  const leftWall = solved.panels.find((p) => p.orientation === 'YZ' && p.role === 'wall' && p.center[0] < 0);
  const rightWall = solved.panels.find((p) => p.orientation === 'YZ' && p.role === 'wall' && p.center[0] > 0);
  const backWall = solved.panels.find((p) => p.orientation === 'XY' && p.role === 'wall' && p.center[2] < 0);
  const frontWall = solved.panels.find((p) => p.orientation === 'XY' && p.role === 'wall' && p.center[2] > 0);

  const wallH = Math.max(
    60,
    leftWall?.heightMm || rightWall?.heightMm || backWall?.heightMm || frontWall?.heightMm || 105
  );

  // 1. Open perimeter walls around main floor
  if (mainFloor && (roleFilter === 'auto' || roleFilter === 'wall')) {
    const f = mainFloor;
    const wy = f.bounds.maxY + w + wallH / 2;
    if (!leftWall) {
      candidates.push({
        id: 'snap_wall_left',
        label: `Left Wall (${round1(f.heightMm)}×${round1(wallH)})`,
        panel: {
          name: 'Left Wall', role: 'wall', orientation: 'YZ',
          center: [round2(f.bounds.minX - w - tDef / 2), round2(wy), round2(f.center[2])],
          widthMm: f.heightMm, heightMm: wallH, tiltDeg: 0,
          stockPreset: null, lockedStock: false, materialId: null, fitMode: 'press', priority: 90
        }
      });
    }
    if (!rightWall) {
      candidates.push({
        id: 'snap_wall_right',
        label: `Right Wall (${round1(f.heightMm)}×${round1(wallH)})`,
        panel: {
          name: 'Right Wall', role: 'wall', orientation: 'YZ',
          center: [round2(f.bounds.maxX + w + tDef / 2), round2(wy), round2(f.center[2])],
          widthMm: f.heightMm, heightMm: wallH, tiltDeg: 0,
          stockPreset: null, lockedStock: false, materialId: null, fitMode: 'press', priority: 90
        }
      });
    }
    if (!backWall) {
      candidates.push({
        id: 'snap_wall_back',
        label: `Back Wall (${round1(f.widthMm)}×${round1(wallH)})`,
        panel: {
          name: 'Back Wall', role: 'wall', orientation: 'XY',
          center: [round2(f.center[0]), round2(wy), round2(f.bounds.minZ - w - tDef / 2)],
          widthMm: f.widthMm, heightMm: wallH, tiltDeg: 0,
          stockPreset: null, lockedStock: false, materialId: null, fitMode: 'press', priority: 90
        }
      });
    }
    if (!frontWall) {
      candidates.push({
        id: 'snap_wall_front',
        label: `Front Wall (${round1(f.widthMm)}×${round1(wallH)})`,
        panel: {
          name: 'Front Wall', role: 'wall', orientation: 'XY',
          center: [round2(f.center[0]), round2(wy), round2(f.bounds.maxZ + w + tDef / 2)],
          widthMm: f.widthMm, heightMm: wallH, tiltDeg: 0,
          stockPreset: null, lockedStock: false, materialId: null, fitMode: 'press', priority: 90
        }
      });
    }
  }

  // 2. Vertical dividers across Left/Right or Back/Front walls at 1/3, 1/2, 2/3
  if (roleFilter === 'auto' || roleFilter === 'divider') {
    if (leftWall && rightWall && mainFloor) {
      const spanX = (rightWall.bounds.minX - leftWall.bounds.maxX) - 2 * w;
      for (const frac of [0.25, 0.5, 0.75]) {
        const cx = round2(leftWall.bounds.maxX + w + spanX * frac);
        const occupied = solved.panels.some((p) => p.orientation === 'YZ' && p.role === 'divider' && Math.abs(p.center[0] - cx) < 18);
        if (!occupied) {
          candidates.push({
            id: `snap_div_yz_${frac}`,
            label: `Divider X=${Math.round(frac * 100)}% (${round1(mainFloor.heightMm)}×${round1(wallH)})`,
            panel: {
              name: `Cross Divider`, role: 'divider', orientation: 'YZ',
              center: [cx, round2(mainFloor.bounds.maxY + w + wallH / 2), round2(mainFloor.center[2])],
              widthMm: mainFloor.heightMm, heightMm: wallH, tiltDeg: 0,
              stockPreset: null, lockedStock: false, materialId: 'acrylic-frosted-3', fitMode: 'slide', priority: 10
            }
          });
        }
      }
    }
    if (backWall && frontWall && mainFloor) {
      const spanZ = (frontWall.bounds.minZ - backWall.bounds.maxZ) - 2 * w;
      for (const frac of [0.33, 0.5, 0.67]) {
        const cz = round2(backWall.bounds.maxZ + w + spanZ * frac);
        const occupied = solved.panels.some((p) => p.orientation === 'XY' && p.role === 'divider' && Math.abs(p.center[2] - cz) < 18);
        if (!occupied) {
          candidates.push({
            id: `snap_div_xy_${frac}`,
            label: `Divider Z=${Math.round(frac * 100)}% (${round1(mainFloor.widthMm)}×${round1(wallH)})`,
            panel: {
              name: `Long Divider`, role: 'divider', orientation: 'XY',
              center: [round2(mainFloor.center[0]), round2(mainFloor.bounds.maxY + w + wallH / 2), cz],
              widthMm: mainFloor.widthMm, heightMm: wallH, tiltDeg: 0,
              stockPreset: null, lockedStock: false, materialId: 'acrylic-frosted-3', fitMode: 'press', priority: 20
            }
          });
        }
      }
    }
  }

  // 3. Flat or tilted shelves between Left Wall & Right Wall
  if (leftWall && rightWall && mainFloor && (roleFilter === 'auto' || roleFilter === 'shelf')) {
    const innerSpanW = round2(rightWall.bounds.minX - leftWall.bounds.maxX - 2 * w);
    const tilt = Math.max(-45, Math.min(45, Number(tiltDeg) || 0));
    const rad = (tilt * Math.PI) / 180;
    const depth = round2(Math.min(mainFloor.heightMm, (mainFloor.heightMm - 10) / Math.max(0.5, Math.cos(rad))));
    for (const frac of [0.35, 0.5, 0.7]) {
      const cy = round2(mainFloor.bounds.maxY + w + wallH * frac);
      const occupied = solved.panels.some((p) => p.orientation === 'XZ' && p.role === 'shelf' && Math.abs(p.center[1] - cy) < 20);
      if (!occupied && innerSpanW > 30) {
        candidates.push({
          id: `snap_shelf_${frac}_${tilt}`,
          label: `${tilt ? `Tilted ${tilt}° ` : ''}Shelf Y=${Math.round(frac * 100)}%`,
          panel: {
            name: tilt ? `Tilted Shelf (${tilt}°)` : 'Shelf',
            role: 'shelf', orientation: 'XZ',
            center: [round2((leftWall.bounds.maxX + rightWall.bounds.minX) / 2), cy, round2(mainFloor.center[2])],
            widthMm: innerSpanW, heightMm: depth, tiltDeg: tilt,
            stockPreset: null, lockedStock: false, materialId: 'acrylic-frosted-3', fitMode: 'press', priority: 25
          }
        });
      }
    }
  }

  return candidates;
}
