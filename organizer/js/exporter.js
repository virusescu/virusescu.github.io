// Pure-JS binary .STL, multi-object .3MF build plate, CRC32 .ZIP packager, and BOM formatters.
// Zero DOM / Three.js imports so Node.js unit tests can directly verify binary archives.

import { round1, round2, findMaterial } from './constants.js';
import { buildFitTestClipMesh, buildJointMesh } from './jointGeometry.js';
import { computeCutPlan, generateCutGuideSvg } from './nesting2d.js';

// ---------------------------------------------------------------------------
// CRC32 + Pure-JS ZIP Writer (STORE method 0 — fast, zero dependencies, universally valid)
// ---------------------------------------------------------------------------

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const textEncoder = new TextEncoder();

function toUint8(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return textEncoder.encode(String(data));
}

/**
 * Create a valid PKZIP binary archive (STORE, UTF-8 names) from [{ name, data }].
 */
export function buildZip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = textEncoder.encode(file.name);
    const dataBytes = toUint8(file.data);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + name)
    const lh = new ArrayBuffer(30 + nameBytes.length);
    const ldv = new DataView(lh);
    ldv.setUint32(0, 0x04034b50, true); // signature
    ldv.setUint16(4, 20, true);         // version needed (2.0)
    ldv.setUint16(6, 0x0800, true);     // UTF-8 filename flag
    ldv.setUint16(8, 0, true);          // method: STORE
    ldv.setUint16(10, 0, true);         // mod time
    ldv.setUint16(12, 0x5548, true);    // mod date
    ldv.setUint32(14, crc, true);
    ldv.setUint32(18, size, true);      // compressed
    ldv.setUint32(22, size, true);      // uncompressed
    ldv.setUint16(26, nameBytes.length, true);
    ldv.setUint16(28, 0, true);         // extra len
    new Uint8Array(lh).set(nameBytes, 30);

    localParts.push(new Uint8Array(lh), dataBytes);

    // Central directory header (46 bytes + name)
    const ch = new ArrayBuffer(46 + nameBytes.length);
    const cdv = new DataView(ch);
    cdv.setUint32(0, 0x02014b50, true); // signature
    cdv.setUint16(4, 20, true);         // version made by
    cdv.setUint16(6, 20, true);         // version needed
    cdv.setUint16(8, 0x0800, true);     // UTF-8
    cdv.setUint16(10, 0, true);         // STORE
    cdv.setUint16(12, 0, true);
    cdv.setUint16(14, 0x5548, true);
    cdv.setUint32(16, crc, true);
    cdv.setUint32(20, size, true);
    cdv.setUint32(24, size, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true);         // extra
    cdv.setUint16(32, 0, true);         // comment
    cdv.setUint16(34, 0, true);         // disk
    cdv.setUint16(36, 0, true);         // internal attrs
    cdv.setUint32(38, 0, true);         // external attrs
    cdv.setUint32(42, offset, true);    // local header offset
    new Uint8Array(ch).set(nameBytes, 46);

    centralParts.push(new Uint8Array(ch));
    offset += lh.byteLength + dataBytes.byteLength;
  }

  const centralSize = centralParts.reduce((a, b) => a + b.byteLength, 0);
  const eocd = new ArrayBuffer(22);
  const edv = new DataView(eocd);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(4, 0, true);
  edv.setUint16(6, 0, true);
  edv.setUint16(8, files.length, true);
  edv.setUint16(10, files.length, true);
  edv.setUint32(12, centralSize, true);
  edv.setUint32(16, offset, true);
  edv.setUint16(20, 0, true);

  const totalLen = offset + centralSize + 22;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.byteLength;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.byteLength;
  }
  out.set(new Uint8Array(eocd), pos);
  return out;
}

// ---------------------------------------------------------------------------
// Binary STL Serializer (exact 84 + 50 * triCount bytes)
// ---------------------------------------------------------------------------

export function meshToBinaryStl(mesh, headerText = 'Modular3D Organizer Joint - units: mm') {
  const { positions, indices } = mesh;
  const triCount = Math.floor(indices.length / 3);
  const buf = new ArrayBuffer(84 + triCount * 50);
  const bytes = new Uint8Array(buf);
  const hdr = textEncoder.encode(headerText.slice(0, 80));
  bytes.set(hdr, 0);

  const dv = new DataView(buf);
  dv.setUint32(80, triCount, true);

  let off = 84;
  for (let t = 0; t < triCount; t++) {
    const a = indices[t * 3] * 3;
    const b = indices[t * 3 + 1] * 3;
    const c = indices[t * 3 + 2] * 3;

    const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
    const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
    const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];

    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-12) {
      nx /= len; ny /= len; nz /= len;
    }

    dv.setFloat32(off, nx, true); dv.setFloat32(off + 4, ny, true); dv.setFloat32(off + 8, nz, true);
    dv.setFloat32(off + 12, ax, true); dv.setFloat32(off + 16, ay, true); dv.setFloat32(off + 20, az, true);
    dv.setFloat32(off + 24, bx, true); dv.setFloat32(off + 28, by, true); dv.setFloat32(off + 32, bz, true);
    dv.setFloat32(off + 36, cx, true); dv.setFloat32(off + 40, cy, true); dv.setFloat32(off + 44, cz, true);
    dv.setUint16(off + 48, 0, true);
    off += 50;
  }

  return bytes;
}

// ---------------------------------------------------------------------------
// 3MF Multi-Object Build Plate Serializer (pure JS, valid XML + ZIP)
// ---------------------------------------------------------------------------

function xmlEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildPlate3mf(bomItems, includeFitTest = false, fitTestParams = null) {
  const objectsXml = [];
  const itemsXml = [];

  // Build unique mesh objects
  const entries = bomItems.map((item) => {
    const built = buildJointMesh(item);
    return { item, mesh: built.printMesh };
  });

  if (includeFitTest) {
    const built = buildFitTestClipMesh(fitTestParams || {});
    entries.push({
      item: { badge: 'CAL', family: 'FitTestClip', qty: 1, description: 'Calibration Fit Gauge' },
      mesh: built.printMesh
    });
  }

  // Pack instances onto a simple horizontal grid resting at Z = 0 with 8mm padding
  const spacing = 8;
  const maxRowW = 240; // purely visual spread so parts never overlap on import
  let curX = 0;
  let curY = 0;
  let rowDepth = 0;

  entries.forEach((entry, idx) => {
    const objId = idx + 1;
    const { mesh, item } = entry;
    const verts = [];
    for (let i = 0; i < mesh.positions.length; i += 3) {
      verts.push(
        `        <vertex x="${mesh.positions[i].toFixed(3)}" y="${mesh.positions[i + 1].toFixed(3)}" z="${mesh.positions[i + 2].toFixed(3)}"/>`
      );
    }
    const tris = [];
    for (let i = 0; i < mesh.indices.length; i += 3) {
      tris.push(
        `        <triangle v1="${mesh.indices[i]}" v2="${mesh.indices[i + 1]}" v3="${mesh.indices[i + 2]}"/>`
      );
    }

    const name = `${item.badge}_${item.family}${item.sideTag ? '_' + item.sideTag : ''}`;
    objectsXml.push(
      `    <object id="${objId}" name="${xmlEsc(name)}" type="model">\n` +
      `      <mesh>\n` +
      `        <vertices>\n${verts.join('\n')}\n        </vertices>\n` +
      `        <triangles>\n${tris.join('\n')}\n        </triangles>\n` +
      `      </mesh>\n` +
      `    </object>`
    );

    const w = mesh.bounds.sizeX;
    const d = mesh.bounds.sizeY;
    for (let q = 0; q < item.qty; q++) {
      if (curX > 0 && curX + w > maxRowW) {
        curX = 0;
        curY += rowDepth + spacing;
        rowDepth = 0;
      }
      const tx = curX + w / 2;
      const ty = curY + d / 2;
      itemsXml.push(
        `    <item objectid="${objId}" transform="1 0 0 0 1 0 0 0 1 ${tx.toFixed(3)} ${ty.toFixed(3)} 0"/>`
      );
      curX += w + spacing;
      if (d > rowDepth) rowDepth = d;
    }
  });

  const modelXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n` +
    `  <metadata name="Title">Modular3D Organizer Joints</metadata>\n` +
    `  <resources>\n${objectsXml.join('\n')}\n  </resources>\n` +
    `  <build>\n${itemsXml.join('\n')}\n  </build>\n` +
    `</model>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n` +
    `  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n` +
    `  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n` +
    `</Types>`;

  const relsXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n` +
    `  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n` +
    `</Relationships>`;

  return buildZip([
    { name: '[Content_Types].xml', data: contentTypesXml },
    { name: '_rels/.rels', data: relsXml },
    { name: '3D/3dmodel.model', data: modelXml }
  ]);
}

// ---------------------------------------------------------------------------
// BOM Markdown & Full Print Pack .ZIP
// ---------------------------------------------------------------------------

export function generateBomMarkdown(project, solved, cutPlan) {
  const lines = [];
  lines.push(`# ${project.name} — Bill of Materials & Cut List`);
  lines.push('');
  lines.push(`- **True Outer Footprint:** ${solved.outerBounds.sizeX} × ${solved.outerBounds.sizeZ} × ${solved.outerBounds.sizeY} mm (W × D × H)`);
  lines.push(`- **Clear Inner Space:** ${solved.innerBounds.sizeX} × ${solved.innerBounds.sizeZ} × ${solved.innerBounds.sizeY} mm`);
  lines.push(`- **Joint Wall / Slot Depth:** ${project.defaults.wallThicknessMm} mm wall · ${project.defaults.slotDepthMm} mm slot depth`);
  lines.push(`- **Slot Clearances:** Press +${project.defaults.pressClearanceMm} mm · Slide +${project.defaults.slideClearanceMm} mm`);
  lines.push(`- **Total Panels:** ${solved.panels.length} (${cutPlan.uncutTotalQty} uncut stock, ${cutPlan.totalCustomPanels} cut-to-fit)`);
  lines.push(`- **Total 3D-Printed Joints:** ${solved.stats.jointCount} pcs (${solved.stats.uniqueSkuCount} unique SKUs)`);
  lines.push('');

  lines.push('## 1. 3D-Printed Joints (Print Oriented Flat on Z = 0)');
  lines.push('');
  lines.push('| Code | Type | Specs | Qty | STL File |');
  lines.push('|---|---|---|---|---|');
  for (const item of solved.bom) {
    lines.push(`| ${item.badge} | ${item.familyLabel} | ${item.description} | ${item.qty} | \`${item.fileName}\` |`);
  }
  lines.push(`| CAL | Fit Test Gauge | 1 notch = press, 2 notches = slide | 1 | \`FitTestClip.stl\` |`);
  lines.push('');

  lines.push('## 2. Flat Sheets & Cut List');
  lines.push('');
  if (cutPlan.uncutSheets.length > 0) {
    lines.push('### Uncut Stock Sheets');
    for (const u of cutPlan.uncutSheets) {
      lines.push(`- **${u.qty}×** ${u.stockPreset} (${u.widthMm} × ${u.heightMm} mm) — ${u.materialName} [${u.badges.join(', ')}]`);
    }
    lines.push('');
  }

  lines.push(`### Custom-Cut Panels (Packed onto ${cutPlan.targetStock.name} — ${cutPlan.cutSheetCount} sheet(s) needed)`);
  lines.push('| Badge | Panel Name | Material | W × H (mm) | Fit |');
  lines.push('|---|---|---|---|---|');
  for (const p of solved.panels) {
    if (p.lockedStock && p.stockPreset) continue;
    const m = findMaterial(project, p.materialId);
    lines.push(`| ${p.badge} | ${p.name} | ${m.shortName || m.name} (${m.thicknessMm}mm) | ${round1(p.widthMm)} × ${round1(p.heightMm)} | ${p.fitMode} |`);
  }
  lines.push('');
  lines.push('> Tip: Print `FitTestClip.stl` first to check press vs. slide fit with your actual sheets before printing the full batch.');
  return lines.join('\n');
}

export function buildFullPrintPackZip(project, solved, options = {}) {
  const cutPlan = options.cutPlan || computeCutPlan(project, solved, {
    targetStockId: options.targetStockId || project.defaults?.cutSheetStockId || 'A4',
    customStocks: options.customStocks || []
  });

  const baseMat = findMaterial(project, null);
  const fitParams = {
    thicknessMm: baseMat.thicknessMm,
    pressClearanceMm: project.defaults.pressClearanceMm,
    slideClearanceMm: project.defaults.slideClearanceMm,
    wallThicknessMm: project.defaults.wallThicknessMm
  };

  const files = [];
  // Individual STL files per SKU
  for (const item of solved.bom) {
    const { printMesh } = buildJointMesh(item);
    files.push({
      name: `stl/${item.fileName}`,
      data: meshToBinaryStl(printMesh, `${item.badge} ${item.family} x${item.qty} - units: mm`)
    });
  }

  // Calibration fit clip
  const { printMesh: fitMesh } = buildFitTestClipMesh(fitParams);
  files.push({
    name: 'stl/FitTestClip.stl',
    data: meshToBinaryStl(fitMesh, `FitTestClip ${baseMat.thicknessMm}mm - units: mm`)
  });

  // Combined 3MF build plate
  files.push({
    name: 'All_Joints_Plate.3mf',
    data: buildPlate3mf(solved.bom, true, fitParams)
  });

  // Cut guide SVG + BOM + project JSON
  files.push({
    name: 'CutGuide_1to1.svg',
    data: generateCutGuideSvg(cutPlan, 'light')
  });
  files.push({
    name: 'BOM.md',
    data: generateBomMarkdown(project, solved, cutPlan)
  });
  files.push({
    name: 'project.json',
    data: JSON.stringify(project, null, 2)
  });

  return buildZip(files);
}

export function estimateJointVolumeCm3(bomItems) {
  let totalMm3 = 0;
  for (const item of bomItems) {
    const { printMesh } = buildJointMesh(item);
    totalMm3 += Math.max(0, printMesh.volumeMm3) * item.qty;
  }
  return round1(totalMm3 / 1000);
}
