let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.style.opacity = '0';
  }, 2000);
}

async function copyUrl(url) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      showToast('Share link copied!');
      return;
    } catch {
      // fallback below
    }
  }
  const ta = document.createElement('textarea');
  ta.value = url;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    document.execCommand('copy');
    showToast('Share link copied!');
  } catch {
    showToast('Could not copy link');
  }
  document.body.removeChild(ta);
}

async function loadGallery() {
  const grid = document.getElementById('gallery-grid');
  const empty = document.getElementById('gallery-empty');

  try {
    const res = await fetch('models.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const models = await res.json();

    if (!Array.isArray(models) || models.length === 0) {
      empty.classList.remove('hidden');
      return;
    }

    models.forEach((m) => {
      const targetHref = `./?model=${encodeURIComponent(m.id)}`;
      const fullShareUrl = new URL(targetHref, window.location.href).href;

      const card = document.createElement('article');
      card.className = 'group glass rounded-3xl overflow-hidden border border-white/10 hover:border-amber-400/40 transition-all duration-200 flex flex-col shadow-xl';

      card.innerHTML = `
        <a href="${targetHref}" class="relative block aspect-[4/3] bg-[#0f131c] overflow-hidden">
          <img
            src="${m.thumbnail}"
            alt="${m.name} 3D preview"
            loading="lazy"
            class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-80"></div>
          ${m.sizeMB ? `<span class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[10px] font-mono text-gray-200">${m.sizeMB} MB</span>` : ''}
        </a>
        <div class="p-4 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <a href="${targetHref}" class="block text-base font-bold text-white group-hover:text-amber-300 transition truncate">${m.name}</a>
            <div class="text-[11px] text-gray-400 truncate">Draco GLB • Interactive Studio</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" class="copy-link-btn w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-gray-300 hover:text-amber-300 flex items-center justify-center transition active:scale-95" title="Copy share link">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
            </button>
            <a href="${targetHref}" class="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 text-xs font-semibold transition active:scale-95">
              Open
            </a>
          </div>
        </div>
      `;

      card.querySelector('.copy-link-btn').addEventListener('click', () => copyUrl(fullShareUrl));
      grid.appendChild(card);
    });
  } catch (err) {
    console.error('Failed to load models.json:', err);
    empty.classList.remove('hidden');
  }
}

window.addEventListener('DOMContentLoaded', loadGallery);
