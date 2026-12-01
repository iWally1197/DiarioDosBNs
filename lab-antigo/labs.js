/* Diário dos BNs — Laboratório Antigo: central dos laboratórios virtuais.
   Lista (tela de acesso rápido), mapa e objetos 3D usam a mesma lista e os mesmos endereços:
   os laboratórios da página /laboratorio/ (laboratorio-lista.js), filtrados pela mesma consulta
   de publicação do catálogo. Somente leitura: nada é gravado no banco. */
import { allowedExperiments, isPublishedCatalogExperiment, labUrl, labDiagramSvg, laboratoryPublicationSlugs } from '../laboratorio-lista.js?v=central-20261201-1';
import { supabaseConfig } from '../supabase-config.js';
import { stationLayout, LAB_ROOM } from './scene-labs.js';

const SHORT = { mru: 'MRU', muv: 'MRUV', projectile: 'Lançamento oblíquo', 'optics-mirrors': 'Espelhos', 'lens-diverging': 'Lente divergente', 'lab-magnetic-field': 'Ímãs e eletroímãs', 'lab-vectors': 'Vetores' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const decorate = (item) => ({ id: item.id, title: item.title, short: SHORT[item.id] || String(item.title).split(' — ')[0], category: item.category, description: item.description, url: labUrl(item), symbol: item.symbol || '•', svg: labDiagramSvg(item.id) });

/* mesma regra do catálogo: publicados no painel + vetores; se a consulta falhar, todos os liberados */
export async function loadLabs(timeout = 3500) {
  try {
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), timeout);
    let rows;
    try {
      const r = await fetch(`${supabaseConfig.url}/rest/v1/animations?select=slug&slug=in.(${laboratoryPublicationSlugs.join(',')})`, {
        headers: { apikey: supabaseConfig.publishableKey, Authorization: `Bearer ${supabaseConfig.publishableKey}`, Accept: 'application/json' },
        signal: ctrl.signal, credentials: 'omit'
      });
      if (!r.ok) throw new Error(`Resposta ${r.status}`);
      rows = await r.json();
    } finally { clearTimeout(timer); }
    const published = new Set((rows || []).map((row) => row.slug));
    return { state: 'ready', labs: allowedExperiments.filter((item) => isPublishedCatalogExperiment(item, published)).map(decorate) };
  } catch {
    return { state: 'fallback', labs: allowedExperiments.map(decorate) };
  }
}

/* janela da central: aba "Todos os laboratórios" e aba "Mapa dos laboratórios" */
export function createLabHub({ labs, state, parts, labsPart, onPart, onExplore, onClose, startupKey }) {
  const pos = stationLayout(labs.length), W = LAB_ROOM.x1 - LAB_ROOM.x0, D = LAB_ROOM.z1 - LAB_ROOM.z0;
  const root = document.createElement('div');
  root.className = 'ol-hub'; root.id = 'ol-hub'; root.hidden = true;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'ol-hub-title');
  const cards = labs.map((l) => `<li><a class="ol-lab-card" href="${esc(l.url)}" data-lab="${esc(l.id)}">
      <span class="ol-lab-art">${l.svg}</span>
      <span class="ol-lab-text"><b>${esc(l.short)}</b><span class="ol-lab-cat">${esc(l.category)}</span><span class="ol-lab-desc">${esc(l.description)}</span></span>
      <span class="ol-lab-go">Abrir laboratório <span aria-hidden="true">→</span></span></a></li>`).join('');
  const stations = labs.map((l, i) => `<a class="ol-map-station" href="${esc(l.url)}" data-lab="${esc(l.id)}" style="--x:${(((pos[i].x - LAB_ROOM.x0) / W) * 100).toFixed(1)}%;--y:${(((pos[i].z - LAB_ROOM.z0) / D) * 100).toFixed(1)}%" aria-label="Abrir o laboratório: ${esc(l.title)}">
      <span class="ol-map-icon">${l.svg}</span><span class="ol-map-name">${esc(l.short)}</span></a>`).join('');
  const route = parts.map((p, i) => `<li><button type="button" class="ol-map-part${i === labsPart ? ' is-labs' : ''}" data-part="${i}"><span class="ol-map-num">${i + 1}</span>${esc(p)}</button></li>`).join('');
  root.innerHTML = `<div class="ol-hub-panel">
    <div class="ol-hub-head">
      <div><p class="ol-kicker">Central científica</p><h2 id="ol-hub-title" tabindex="-1">Laboratórios virtuais</h2>
      <p class="ol-hub-sub">Escolha um laboratório para abrir a simulação. Os mesmos laboratórios estão no laboratório 3D, na sala da central: clique nos objetos para entrar.</p></div>
      <button type="button" class="ol-close" data-hub-close aria-label="Fechar a central dos laboratórios">×</button>
    </div>
    <div class="ol-hub-tabs" role="tablist" aria-label="Formas de ver os laboratórios">
      <button type="button" role="tab" id="ol-hub-tab-list" aria-controls="ol-hub-list" aria-selected="true">Todos os laboratórios</button>
      <button type="button" role="tab" id="ol-hub-tab-map" aria-controls="ol-hub-map" aria-selected="false" tabindex="-1">Mapa dos laboratórios</button>
    </div>
    <div class="ol-hub-body">
      <div role="tabpanel" id="ol-hub-list" aria-labelledby="ol-hub-tab-list">
        <ul class="ol-lab-grid">${cards}</ul>
        ${state === 'fallback' ? '<p class="ol-small">Não foi possível confirmar agora quais laboratórios estão publicados; a lista mostra todos os liberados no catálogo.</p>' : ''}
      </div>
      <div role="tabpanel" id="ol-hub-map" aria-labelledby="ol-hub-tab-map" hidden>
        <p class="ol-small">O caminho do laboratório 3D, parte por parte. Clique numa parte para ir até ela, ou num laboratório para abrir a simulação.</p>
        <ol class="ol-map-route">${route}</ol>
        <div class="ol-map-room" role="group" aria-label="Sala da central dos laboratórios (vista de cima)">
          <span class="ol-map-wall">vitrines históricas</span>
          <span class="ol-map-door ol-map-door--in">← vem da bancada experimental</span>
          <span class="ol-map-door ol-map-door--out">segue para a biblioteca →</span>
          ${stations}
          <span class="ol-map-here" hidden>você está aqui</span>
        </div>
      </div>
    </div>
    <div class="ol-hub-foot">
      <button type="button" class="ol-btn ol-btn--primary" data-hub-explore>Explorar o laboratório 3D</button>
      <label class="ol-hub-check"><input type="checkbox" data-hub-startup> Mostrar esta central ao entrar</label>
    </div>
  </div>`;
  document.body.append(root);

  const $ = (s) => root.querySelector(s), tabs = [$('#ol-hub-tab-list'), $('#ol-hub-tab-map')], panels = [$('#ol-hub-list'), $('#ol-hub-map')];
  const startup = $('[data-hub-startup]');
  const getStartup = () => { try { return localStorage.getItem(startupKey) !== '0'; } catch { return true; } };
  startup.checked = getStartup();
  startup.addEventListener('change', () => { try { localStorage.setItem(startupKey, startup.checked ? '1' : '0'); } catch {} });
  let opener = null, part = -1;
  const show = (i) => { tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; }); panels.forEach((p, k) => { p.hidden = k !== i; }); };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(i));
    t.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const j = (i + 1) % 2; show(j); tabs[j].focus(); e.preventDefault(); } });
  });
  const api = {
    el: root,
    get isOpen() { return !root.hidden; },
    get startup() { return getStartup(); },
    open(view = 'list', from = document.activeElement) {
      opener = from; show(view === 'map' ? 1 : 0); root.hidden = false; document.body.classList.add('ol-hub-open');
      requestAnimationFrame(() => root.classList.add('is-in'));
      (view === 'map' ? tabs[1] : $('#ol-hub-title')).focus({ preventScroll: true });
    },
    close() {
      if (root.hidden) return;
      root.classList.remove('is-in'); root.hidden = true; document.body.classList.remove('ol-hub-open');
      try { opener?.focus?.({ preventScroll: true }); } catch {}
      onClose?.();
    },
    setPart(i) {
      if (i === part) return; part = i;
      root.querySelectorAll('.ol-map-part').forEach((b) => { const on = +b.dataset.part === i; b.classList.toggle('is-here', on); if (on) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current'); });
      $('.ol-map-here').hidden = i !== labsPart;
    }
  };
  $('[data-hub-close]').addEventListener('click', () => api.close());
  $('[data-hub-explore]').addEventListener('click', () => { api.close(); onExplore?.(); });
  root.querySelectorAll('.ol-map-part').forEach((b) => b.addEventListener('click', () => { api.close(); onPart?.(+b.dataset.part); }));
  root.addEventListener('click', (e) => { if (e.target === root) api.close(); });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); api.close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...root.querySelectorAll('a[href], button, input')].filter((el) => !el.closest('[hidden]') && el.tabIndex !== -1);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
  });
  return api;
}
