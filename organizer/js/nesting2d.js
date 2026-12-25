// Pure-JS 2D Guillotine Bin-Packer & 1:1 physical-scale SVG cut template generator
// Zero DOM / Three.js dependencies so Node.js tests can import directly.

import { findMaterial, findStockPreset, round1, round2 } from './constants.js';

/**
 * Compute uncut stock counts and guillotine-pack custom panels onto targetStockId sheets.
 */
export function computeCutPlan(project, solved, options = {}) {
  const targetStockId = options.targetStockId || project.defaults?.cutSheetStockId || 'A4';
  const kerfMm = Math.max(0, Number(options.kerfMm ?? project.defaults?.kerfMm ?? 0.5));
  const marginMm = Math.max(0, Number(options.marginMm ?? 0));
  const customStocks = options.customStocks || [];

  const targetStock = findStockPreset(targetStockId, customStocks) || {
    id: 'A4',
    name: 'A4 Sheet',
    widthMm: 297,
    heightMm: 210
  };
  const sheetW = targetStock.widthMm;
  const sheetH = targetStock.heightMm;

  const uncutByStock = new Map();
  const customItems = [];

  for (const panel of solved.panels) {
    const mat = findMaterial(project, panel.materialId);
    const isExactLockedStock = Boolean(panel.lockedStock && panel.stockPreset);
    if (isExactLockedStock) {
      const key = `${panel.stockPreset}__${mat.id}`;
      if (!uncutByStock.has(key)) {
        uncutByStock.set(key, {
          stockPreset: panel.stockPreset,
          materialId: mat.id,
          materialName: mat.name,
          thicknessMm: mat.thicknessMm,
          widthMm: round1(panel.widthMm),
          heightMm: round1(panel.heightMm),
          qty: 0,
          badges: []
        });
      }
      const entry = uncutByStock.get(key);
      entry.qty++;
      entry.badges.push(panel.badge);
    } else {
      customItems.push({
        id: panel.id,
        badge: panel.badge,
        name: panel.name,
        materialId: mat.id,
        materialName: mat.shortName || mat.name,
        thicknessMm: mat.thicknessMm,
        color: mat.color,
        widthMm: round2(panel.widthMm),
        heightMm: round2(panel.heightMm)
      });
    }
  }

  // Group custom cut panels by material so we never mix 2mm kraft and 3mm acrylic on the same cut sheet!
  const byMaterial = new Map();
  for (const item of customItems) {
    if (!byMaterial.has(item.materialId)) {
      byMaterial.set(item.materialId, {
        materialId: item.materialId,
        materialName: item.materialName,
        thicknessMm: item.thicknessMm,
        color: item.color,
        items: []
      });
    }
    byMaterial.get(item.materialId).items.push(item);
  }

  const sheets = [];
  const oversized = [];

  for (const group of byMaterial.values()) {
    // Sort largest area / max side descending for better packing density
    const sorted = [...group.items].sort((a, b) => {
      const maxA = Math.max(a.widthMm, a.heightMm);
      const maxB = Math.max(b.widthMm, b.heightMm);
      if (maxB !== maxA) return maxB - maxA;
      return b.widthMm * b.heightMm - a.widthMm * a.heightMm;
    });

    const matSheets = [];

    const createSheet = () => {
      const s = {
        index: sheets.length + matSheets.length + 1,
        stockId: targetStock.id,
        stockName: targetStock.name,
        sheetW,
        sheetH,
        materialId: group.materialId,
        materialName: group.materialName,
        thicknessMm: group.thicknessMm,
        placements: [],
        freeRects: [
          {
            x: marginMm,
            y: marginMm,
            w: Math.max(0, sheetW - marginMm * 2),
            h: Math.max(0, sheetH - marginMm * 2)
          }
        ],
        usedAreaMm2: 0,
        utilizationPct: 0
      };
      matSheets.push(s);
      return s;
    };

    for (const item of sorted) {
      const usableW = sheetW - marginMm * 2;
      const usableH = sheetH - marginMm * 2;
      const fitsNormal = item.widthMm <= usableW + 0.01 && item.heightMm <= usableH + 0.01;
      const fitsRotated = item.heightMm <= usableW + 0.01 && item.widthMm <= usableH + 0.01;

      if (!fitsNormal && !fitsRotated) {
        oversized.push({
          ...item,
          reason: `${round1(item.widthMm)}×${round1(item.heightMm)} mm exceeds ${targetStock.name} (${sheetW}×${sheetH} mm)`
        });
        continue;
      }

      let bestChoice = null;
      for (const sheet of matSheets) {
        const choice = findBestPlacement(sheet.freeRects, item.widthMm, item.heightMm, kerfMm);
        if (choice && (!bestChoice || choice.score < bestChoice.score)) {
          bestChoice = { ...choice, sheet };
        }
      }

      if (!bestChoice) {
        const sheet = createSheet();
        const choice = findBestPlacement(sheet.freeRects, item.widthMm, item.heightMm, kerfMm);
        bestChoice = { ...choice, sheet };
      }

      const { sheet, rectIdx, rotated, w, h } = bestChoice;
      const fr = sheet.freeRects[rectIdx];

      sheet.placements.push({
        badge: item.badge,
        name: item.name,
        id: item.id,
        x: round2(fr.x),
        y: round2(fr.y),
        w: round2(w),
        h: round2(h),
        origW: item.widthMm,
        origH: item.heightMm,
        rotated
      });
      sheet.usedAreaMm2 += w * h;

      // Guillotine split remaining free rectangle (pick split maximizing larger leftover rectangle)
      sheet.freeRects.splice(rectIdx, 1);
      const pw = Math.min(fr.w, w + kerfMm);
      const ph = Math.min(fr.h, h + kerfMm);
      const remW = fr.w - pw;
      const remH = fr.h - ph;

      if (remW > 1 || remH > 1) {
        // Horizontal vs vertical cut heuristic (split along shorter leftover axis)
        if (remW * fr.h > remH * fr.w) {
          // Vertical split: right strip gets full height
          if (remW > 0.5) sheet.freeRects.push({ x: fr.x + pw, y: fr.y, w: remW, h: fr.h });
          if (remH > 0.5) sheet.freeRects.push({ x: fr.x, y: fr.y + ph, w: Math.min(pw, fr.w), h: remH });
        } else {
          // Horizontal split: bottom strip gets full width
          if (remH > 0.5) sheet.freeRects.push({ x: fr.x, y: fr.y + ph, w: fr.w, h: remH });
          if (remW > 0.5) sheet.freeRects.push({ x: fr.x + pw, y: fr.y, w: remW, h: Math.min(ph, fr.h) });
        }
      }
    }

    for (const s of matSheets) {
      s.utilizationPct = sheetW * sheetH > 0
        ? round1((s.usedAreaMm2 / (sheetW * sheetH)) * 100)
        : 0;
      sheets.push(s);
    }
  }

  // Re-index cleanly
  sheets.forEach((s, i) => {
    s.index = i + 1;
    delete s.freeRects;
  });

  const uncutSheets = Array.from(uncutByStock.values());
  const uncutTotalQty = uncutSheets.reduce((acc, s) => acc + s.qty, 0);

  return {
    targetStock,
    kerfMm,
    marginMm,
    uncutSheets,
    uncutTotalQty,
    cutSheets: sheets,
    cutSheetCount: sheets.length,
    totalCustomPanels: customItems.length,
    oversized
  };
}

function findBestPlacement(freeRects, itemW, itemH, kerfMm) {
  let best = null;
  for (let i = 0; i < freeRects.length; i++) {
    const fr = freeRects[i];
    // Try normal
    if (itemW <= fr.w + 0.01 && itemH <= fr.h + 0.01) {
      const shortSide = Math.min(fr.w - itemW, fr.h - itemH);
      const longSide = Math.max(fr.w - itemW, fr.h - itemH);
      const score = shortSide * 10000 + longSide;
      if (!best || score < best.score) {
        best = { rectIdx: i, rotated: false, w: itemW, h: itemH, score, kerfMm };
      }
    }
    // Try rotated 90°
    if (Math.abs(itemW - itemH) > 0.01 && itemH <= fr.w + 0.01 && itemW <= fr.h + 0.01) {
      const shortSide = Math.min(fr.w - itemH, fr.h - itemW);
      const longSide = Math.max(fr.w - itemH, fr.h - itemW);
      const score = shortSide * 10000 + longSide + 1; // tiny preference for unrotated
      if (!best || score < best.score) {
        best = { rectIdx: i, rotated: true, w: itemH, h: itemW, score, kerfMm };
      }
    }
  }
  return best;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generate a 1:1 physical-millimeter SVG containing all cut sheets.
 * For dark inline drawer preview, pass options `{ layout: 'horizontal' }` so multiple sheets sit side-by-side cleanly!
 */
export function generateCutGuideSvg(cutPlan, theme = 'light', singleSheetIndex = null, options = {}) {
  const isDark = theme === 'dark';
  const isHoriz = options.layout === 'horizontal';
  const sheets = singleSheetIndex !== null
    ? cutPlan.cutSheets.filter((s) => s.index === singleSheetIndex)
    : cutPlan.cutSheets;

  const sheetW = cutPlan.targetStock.widthMm;
  const sheetH = cutPlan.targetStock.heightMm;
  const pad = 10;
  const gap = 14;
  const headerH = 12;
  const sheetBlockH = sheetH + headerH + 6;
  const count = Math.max(1, sheets.length);
  const totalW = isHoriz && sheets.length > 0
    ? pad * 2 + count * sheetW + (count - 1) * gap
    : sheetW + pad * 2;
  const totalH = isHoriz
    ? sheetBlockH + pad * 2
    : (sheets.length > 0 ? sheets.length * (sheetBlockH + 8) + pad : sheetH + 40);

  const bg = isDark ? '#0d111a' : '#ffffff';
  const sheetFill = isDark ? '#141b28' : '#f8fafc';
  const sheetStroke = isDark ? '#475569' : '#0f172a';
  const partFill = isDark ? 'rgba(6,182,212,0.18)' : 'rgba(14,165,233,0.10)';
  const partStroke = isDark ? '#38bdf8' : '#0284c7';
  const textMain = isDark ? '#e2e8f0' : '#0f172a';
  const textSub = isDark ? '#94a3b8' : '#475569';

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}mm" height="${totalH}mm" viewBox="0 0 ${totalW} ${totalH}">`
  );
  parts.push(`<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${bg}"/>`);

  if (sheets.length === 0) {
    parts.push(
      `<text x="${totalW / 2}" y="${totalH / 2}" text-anchor="middle" font-family="sans-serif" font-size="8" fill="${textSub}">All panels use uncut stock sheets — no custom cutting required!</text>`
    );
  }

  sheets.forEach((sheet, idx) => {
    const ox = isHoriz ? pad + idx * (sheetW + gap) : pad;
    const oy = isHoriz ? pad + headerH : pad + idx * (sheetBlockH + 8) + headerH;

    parts.push(
      `<text x="${ox}" y="${oy - 3.5}" font-family="monospace" font-size="6.0" font-weight="bold" fill="${textMain}">Sheet #${sheet.index} · ${escapeXml(sheet.stockName)} (${sheet.sheetW}×${sheet.sheetH}) · ${escapeXml(sheet.materialName)} · ${sheet.utilizationPct}%</text>`
    );

    // 50mm calibration scale bar on top-right of first sheet
    if (idx === 0 && sheetW >= 120) {
      const rx = ox + sheetW - 50;
      const ry = oy - 6.5;
      parts.push(`<line x1="${rx}" y1="${ry}" x2="${rx + 50}" y2="${ry}" stroke="${textMain}" stroke-width="0.6"/>`);
      parts.push(`<line x1="${rx}" y1="${ry - 1.5}" x2="${rx}" y2="${ry + 1.5}" stroke="${textMain}" stroke-width="0.6"/>`);
      parts.push(`<line x1="${rx + 50}" y1="${ry - 1.5}" x2="${rx + 50}" y2="${ry + 1.5}" stroke="${textMain}" stroke-width="0.6"/>`);
      parts.push(
        `<text x="${rx + 25}" y="${ry - 1.8}" text-anchor="middle" font-family="monospace" font-size="3.4" fill="${textSub}">50 mm scale check</text>`
      );
    }

    parts.push(
      `<rect x="${ox}" y="${oy}" width="${sheet.sheetW}" height="${sheet.sheetH}" fill="${sheetFill}" stroke="${sheetStroke}" stroke-width="0.5"/>`
    );

    for (const pl of sheet.placements) {
      const px = ox + pl.x;
      const py = oy + pl.y;
      const cx = px + pl.w / 2;
      const cy = py + pl.h / 2;
      const fontSize = Math.max(3.2, Math.min(6.5, Math.min(pl.w, pl.h) * 0.14));

      parts.push(
        `<rect x="${px}" y="${py}" width="${pl.w}" height="${pl.h}" fill="${partFill}" stroke="${partStroke}" stroke-width="0.35"/>`
      );
      parts.push(
        `<text x="${cx}" y="${cy - fontSize * 0.2}" text-anchor="middle" dominant-baseline="middle" font-family="monospace" font-size="${round1(fontSize)}" font-weight="bold" fill="${textMain}">${escapeXml(pl.badge)}${pl.rotated ? ' ↻' : ''}</text>`
      );
      if (pl.h >= 20 && pl.w >= 34) {
        parts.push(
          `<text x="${cx}" y="${cy + fontSize * 0.95}" text-anchor="middle" dominant-baseline="middle" font-family="monospace" font-size="${round1(fontSize * 0.72)}" fill="${textSub}">${round1(pl.origW)}×${round1(pl.origH)} mm</text>`
        );
      }
      if (pl.h >= 34 && pl.w >= 54) {
        const shortName = pl.name.length > 20 ? pl.name.slice(0, 19) + '…' : pl.name;
        parts.push(
          `<text x="${cx}" y="${cy + fontSize * 1.9}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="${round1(fontSize * 0.58)}" fill="${textSub}">${escapeXml(shortName)}</text>`
        );
      }
    }
  });

  parts.push('</svg>');
  return parts.join('\n');
}
