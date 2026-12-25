// JSON save/load, full-window drag-and-drop, and compressed #s=z... URL sharing
// Mirrors the deflate-raw base64url pattern from 3d/js/shareState.js.

function toBase64Url(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function readStreamBytes(stream) {
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

export async function encodeProjectHash(project) {
  const json = JSON.stringify(project);
  const raw = new TextEncoder().encode(json);
  if (typeof CompressionStream === 'function') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(raw);
      writer.close();
      const compressed = await readStreamBytes(cs.readable);
      return 'z.' + toBase64Url(compressed);
    } catch {
      // Fallback below
    }
  }
  return 'j.' + toBase64Url(raw);
}

export async function decodeProjectHash(str) {
  if (!str || typeof str !== 'string') return null;
  try {
    if (str.startsWith('z.')) {
      if (typeof DecompressionStream !== 'function') return null;
      const bytes = fromBase64Url(str.slice(2));
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const raw = await readStreamBytes(ds.readable);
      return JSON.parse(new TextDecoder().decode(raw));
    }
    if (str.startsWith('j.')) {
      const raw = fromBase64Url(str.slice(2));
      return JSON.parse(new TextDecoder().decode(raw));
    }
    return null;
  } catch (err) {
    console.warn('Could not decode share hash:', err);
    return null;
  }
}

export async function loadProjectFromUrlHash() {
  const h = window.location.hash || '';
  const m = h.match(/(?:^#|&)s=([^&]+)/);
  if (!m) return null;
  return decodeProjectHash(decodeURIComponent(m[1]));
}

export function triggerDownload(data, fileName, mimeType = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1500);
}

export function slugifyName(name) {
  return String(name || 'organizer')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'organizer';
}

export function wireDragDropJson(overlayEl, onProjectLoaded, onError) {
  let depth = 0;

  window.addEventListener('dragenter', (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    depth++;
    overlayEl.classList.remove('hidden');
  });

  window.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
  });

  window.addEventListener('dragleave', (e) => {
    e.preventDefault();
    depth = Math.max(0, depth - 1);
    if (depth === 0) overlayEl.classList.add('hidden');
  });

  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    depth = 0;
    overlayEl.classList.add('hidden');
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.panels)) {
        throw new Error('File is not a valid organizer project (.json missing "panels").');
      }
      onProjectLoaded(parsed, file.name);
    } catch (err) {
      if (onError) onError(err);
    }
  });
}
