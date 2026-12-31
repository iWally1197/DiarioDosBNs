/* Diário dos BNs — Tabela Periódica 3D: controlador da página.
   Tabela (hover, legenda, busca, teclado) → átomo 3D (painel, camadas, navegação) → comparação.
   O estado vai na URL (?z=26, ?comparar=26-29), então o botão Voltar do navegador funciona. */
import { ELEMENTS, CATEGORIES, byZ, categoryOf, massText, groupText, phaseText, oxText, enText, isotopeText, searchElements, oldGroup } from './elementos.js?v=tabela-20261211-1';
import { analyze, shellInfo, hundBoxes, subLabel, sup, SHELL_LETTERS, unpairedIn, orbitalsIn, slaterZeff } from './eletrosfera.js?v=tabela-20261211-1';
import { ORBITALS, nodes } from './orbitais.js?v=tabela-20261211-1';
import { AtomView, COLORS } from './atomo-3d.js?v=tabela-20261211-1';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (x, d = 1) => Number(x).toLocaleString('pt-BR', { maximumFractionDigits: d });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const state = {
  view: 'table', z: null, mode: 'camadas', shell: null,
  cmp: [null, null], cmpMode: 'camadas',
  playing: !reduced, speed: reduced ? 0.5 : 1, valence: true, subColors: false
};

/* ---------------- utilidades ---------------- */
function resolve(q) {
  const s = String(q ?? '').trim();
  if (!s) return null;
  const m = s.match(/—\s*(\d{1,3})\s*$/);
  if (m && byZ(+m[1])) return byZ(+m[1]);
  return searchElements(s)[0] || null;
}
const blockOf = (el) => (el.series ? 'f' : el.z === 2 || el.group <= 2 ? 's' : el.group <= 12 ? 'd' : 'p');
const catColor = (el) => categoryOf(el.category).color;
const shellsText = (shells) => shells.map((c, i) => `${SHELL_LETTERS[i]} ${c}`).join(' · ');
const subsText = (subs) => subs.map((s) => `${subLabel(s)}${sup(s.e)}`).join(' ');
const sortShell = (subs) => [...subs].sort((a, b) => a.n - b.n || a.l - b.l);

function boxesHtml(subs) {
  return subs.map((s) => {
    const boxes = hundBoxes(s.l, s.e).map(([u, d]) => `<span class="box">${u ? '↑' : ''}${d ? '↓' : ''}</span>`).join('');
    return `<figure><figcaption>${subLabel(s)}${sup(s.e)}</figcaption><div class="row" role="img" aria-label="${subLabel(s)}: ${s.e} elétrons em ${orbitalsIn(s.l)} orbitais, ${unpairedIn(s.l, s.e)} desemparelhados">${boxes}</div></figure>`;
  }).join('');
}

/* ---------------- tabela ---------------- */
const grid = $('#pt-grid');
let tiles = [];
const cellMap = new Map();

function buildTable() {
  const html = [];
  for (let g = 1; g <= 18; g++) html.push(`<div class="pt-label is-group" data-g="${g}" style="grid-area:1/${g + 1}" aria-hidden="true"><span>${g}</span><small>${oldGroup(g)}</small></div>`);
  for (let p = 1; p <= 7; p++) html.push(`<div class="pt-label is-period" data-p="${p}" style="grid-area:${p + 1}/1" aria-hidden="true">${p}</div>`);
  html.push('<div class="pt-series-mark" style="grid-area:10/1" aria-hidden="true">6</div><div class="pt-series-mark" style="grid-area:11/1" aria-hidden="true">7</div>');
  html.push('<div class="pt-series-slot" data-series="lantanideo" style="grid-area:7/4" title="Lantanídeos: veja a linha de baixo"><span>57–71</span><b>La–Lu</b></div>');
  html.push('<div class="pt-series-slot" data-series="actinideo" style="grid-area:8/4" title="Actinídeos: veja a linha de baixo"><span>89–103</span><b>Ac–Lr</b></div>');
  html.push('<div class="pt-spot is-idle" id="pt-spot" aria-hidden="true"></div>');
  for (const e of ELEMENTS) {
    const cat = categoryOf(e.category);
    html.push(`<button type="button" class="pt-el${e.predicted ? ' is-predicted' : ''}" data-z="${e.z}" data-cat="${e.category}" tabindex="${e.z === 1 ? 0 : -1}" style="--cat:${cat.color};grid-area:${e.row + 1}/${e.col + 1}" aria-label="${esc(`${e.name}, ${e.symbol}, número atômico ${e.z}, ${cat.one.toLowerCase()}${e.predicted ? ', propriedades previstas' : ''}`)}"><span class="pt-el-z">${e.z}</span><span class="pt-el-sym">${e.symbol}</span><span class="pt-el-name">${esc(e.name)}</span><span class="pt-el-mass">${massText(e)}</span></button>`);
    cellMap.set(`${e.row},${e.col}`, e.z);
  }
  grid.innerHTML = html.join('');
  tiles = $$('.pt-el', grid);
  showSpot(null);

  $('#pt-legend').innerHTML = CATEGORIES.map((c) => `<button type="button" class="pt-chip" data-cat="${c.key}" style="--cat:${c.color}" aria-pressed="false"><i></i>${esc(c.name)}</button>`).join('')
    + '<button type="button" class="pt-chip is-pattern" data-cat="previsto" aria-pressed="false"><i></i>Propriedades previstas</button>';
  $('#pt-list').innerHTML = ELEMENTS.map((e) => `<option value="${esc(`${e.name} (${e.symbol}) — ${e.z}`)}"></option>`).join('');
}
const tileOf = (z) => tiles[z - 1];

function showSpot(el) {
  const spot = $('#pt-spot');
  if (!spot) return;
  spot.classList.toggle('is-idle', !el);
  if (!el) {
    spot.innerHTML = '<div class="pt-spot-badge"><span>Z</span><b>?</b><small>massa</small></div><div class="pt-spot-body"><h3>Escolha um elemento</h3><p class="pt-spot-cat">Cada quadro mostra o número atômico (Z), o símbolo, o nome e a massa atômica relativa.</p><p class="pt-spot-help">Clique para ver o átomo em 3D.</p></div>';
    return;
  }
  const a = analyze(el), cat = categoryOf(el.category);
  spot.style.setProperty('--cat', cat.color);
  spot.innerHTML = `<div class="pt-spot-badge" style="--cat:${cat.color}"><span>${el.z}</span><b>${el.symbol}</b><small>${massText(el)}</small></div>
    <div class="pt-spot-body"><h3>${esc(el.name)}</h3><p class="pt-spot-cat" style="--cat:${cat.color}"><i></i>${esc(cat.one)} · ${el.series ? (el.series === 'lantanideo' ? 'lantanídeos' : 'actinídeos') : `grupo ${el.group}`} · ${el.period}º período</p>
    <p class="pt-spot-cfg">${a.shortText}</p>
    <ul class="pt-spot-shells">${a.shells.map((c, i) => `<li>${SHELL_LETTERS[i]} <b>${c}</b></li>`).join('')}</ul></div>
    <p class="pt-spot-help">Clique para abrir o átomo em 3D · ${el.z} prótons, ${a.neutrons} nêutrons e ${el.z} elétrons</p>`;
}

function highlightAxes(el) {
  $$('.pt-label.is-on', grid).forEach((l) => l.classList.remove('is-on'));
  $$('.pt-series-slot.is-on', grid).forEach((l) => l.classList.remove('is-on'));
  if (!el) return;
  if (el.group) $(`.pt-label[data-g="${el.group}"]`, grid)?.classList.add('is-on');
  $(`.pt-label[data-p="${el.period}"]`, grid)?.classList.add('is-on');
  if (el.series) $(`.pt-series-slot[data-series="${el.series}"]`, grid)?.classList.add('is-on');
}

let hovered = null, tiltRaf = 0, tiltEvt = null;
function hoverTile(t) {
  if (hovered && hovered !== t) unhoverTile(hovered);
  hovered = t;
  t.classList.add('is-hover');
  const el = byZ(+t.dataset.z);
  showSpot(el); highlightAxes(el);
}
function unhoverTile(t) {
  t.classList.remove('is-hover');
  t.style.removeProperty('--rx'); t.style.removeProperty('--ry'); t.style.removeProperty('--mx'); t.style.removeProperty('--my');
  if (hovered === t) { hovered = null; if (!grid.contains(document.activeElement) || !document.activeElement.classList.contains('pt-el')) { showSpot(null); highlightAxes(null); } }
}
function applyTilt() {
  tiltRaf = 0;
  const e = tiltEvt, t = hovered;
  if (!e || !t || reduced) return;
  const r = t.getBoundingClientRect();
  const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
  t.style.setProperty('--ry', `${((px - 0.5) * 16).toFixed(2)}deg`);
  t.style.setProperty('--rx', `${((0.5 - py) * 16).toFixed(2)}deg`);
  t.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
  t.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
}

function setFocusCat(key, lock) {
  if (lock !== undefined) grid.dataset.lockCat = lock ? key : '';
  const k = key || grid.dataset.lockCat || '';
  if (k) grid.dataset.focusCat = k; else delete grid.dataset.focusCat;
  tiles.forEach((t) => t.classList.toggle('is-fam', !!k && (k === 'previsto' ? t.classList.contains('is-predicted') : t.dataset.cat === k)));
  $$('.pt-chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.cat === grid.dataset.lockCat)));
}

function moveFocus(from, key) {
  const el = byZ(+from.dataset.z);
  let { row, col } = el;
  const rows = [1, 2, 3, 4, 5, 6, 7, 9, 10];
  const go = (r, c) => cellMap.get(`${r},${c}`);
  let z = null;
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    const d = key === 'ArrowRight' ? 1 : -1;
    for (let c = col + d; c >= 1 && c <= 18 && !z; c += d) z = go(row, c);
  } else if (key === 'ArrowDown' || key === 'ArrowUp') {
    const d = key === 'ArrowDown' ? 1 : -1;
    for (let i = rows.indexOf(row) + d; i >= 0 && i < rows.length && !z; i += d) z = go(rows[i], col);
  } else if (key === 'Home') { for (let c = 1; c <= 18 && !z; c++) z = go(row, c); }
  else if (key === 'End') { for (let c = 18; c >= 1 && !z; c--) z = go(row, c); }
  if (!z) return;
  const t = tileOf(z);
  tiles.forEach((x) => { x.tabIndex = -1; });
  t.tabIndex = 0;
  t.focus();
}

function bindTable() {
  grid.addEventListener('pointerover', (e) => { const t = e.target.closest('.pt-el'); if (t && e.pointerType !== 'touch') hoverTile(t); });
  grid.addEventListener('pointerout', (e) => { const t = e.target.closest('.pt-el'); if (t && !t.contains(e.relatedTarget)) unhoverTile(t); });
  grid.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || !hovered) return; tiltEvt = e; if (!tiltRaf) tiltRaf = requestAnimationFrame(applyTilt); });
  grid.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('.pt-el');
    if (!t || e.pointerType === 'mouse') return;
    tiles.forEach((x) => x.classList.remove('is-pressed'));
    t.classList.add('is-pressed');
    const el = byZ(+t.dataset.z); showSpot(el); highlightAxes(el);
  });
  const release = () => setTimeout(() => tiles.forEach((x) => x.classList.remove('is-pressed')), 380);
  grid.addEventListener('pointerup', release);
  grid.addEventListener('pointercancel', release);
  grid.addEventListener('click', (e) => {
    const t = e.target.closest('.pt-el');
    if (!t) return;
    const go = () => showAtom(+t.dataset.z, { from: t });
    if (t.classList.contains('is-pressed') && !reduced) setTimeout(go, 160); // deixa ver o destaque do toque
    else go();
  });
  grid.addEventListener('focusin', (e) => { const t = e.target.closest('.pt-el'); if (t) { const el = byZ(+t.dataset.z); showSpot(el); highlightAxes(el); } });
  grid.addEventListener('focusout', (e) => { if (!grid.contains(e.relatedTarget) && !hovered) { showSpot(null); highlightAxes(null); } });
  grid.addEventListener('keydown', (e) => {
    const t = e.target.closest('.pt-el');
    if (t && ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) { e.preventDefault(); moveFocus(t, e.key); }
  });
  grid.addEventListener('pointerover', (e) => { const s = e.target.closest('.pt-series-slot'); if (s) setFocusCat(s.dataset.series); });
  grid.addEventListener('pointerout', (e) => { const s = e.target.closest('.pt-series-slot'); if (s && !s.contains(e.relatedTarget)) setFocusCat(''); });

  const legend = $('#pt-legend');
  legend.addEventListener('pointerover', (e) => { const c = e.target.closest('.pt-chip'); if (c && e.pointerType === 'mouse') setFocusCat(c.dataset.cat); });
  legend.addEventListener('pointerout', (e) => { const c = e.target.closest('.pt-chip'); if (c && !c.contains(e.relatedTarget)) setFocusCat(''); });
  legend.addEventListener('focusin', (e) => { const c = e.target.closest('.pt-chip'); if (c) setFocusCat(c.dataset.cat); });
  legend.addEventListener('focusout', () => setFocusCat(''));
  legend.addEventListener('click', (e) => {
    const c = e.target.closest('.pt-chip');
    if (!c) return;
    const locked = grid.dataset.lockCat === c.dataset.cat;
    setFocusCat(locked ? '' : c.dataset.cat, !locked);
  });

  // busca da página inicial: destaca enquanto digita, Enter abre
  const search = $('#pt-search'), zIn = $('#pt-z'), msg = $('#pt-finder-msg');
  search.addEventListener('input', () => {
    const q = search.value.trim();
    const exact = /—\s*\d+$/.test(q) ? [resolve(q)].filter(Boolean) : searchElements(q);
    grid.classList.toggle('has-query', !!q);
    tiles.forEach((t) => t.classList.toggle('is-match', exact.some((e) => e.z === +t.dataset.z)));
    msg.textContent = q ? (exact.length ? `${plural(exact.length, 'elemento encontrado', 'elementos encontrados')} — Enter abre ${exact[0].name}.` : 'Nenhum elemento com esse nome, símbolo ou número.') : '';
  });
  $('#pt-finder').addEventListener('submit', (e) => {
    e.preventDefault();
    const el = zIn.value ? byZ(+zIn.value) : resolve(search.value);
    if (!el) { msg.textContent = zIn.value ? 'Digite um número atômico de 1 a 118.' : 'Digite o nome, o símbolo ou o número atômico de um elemento.'; return; }
    search.value = ''; zIn.value = '';
    grid.classList.remove('has-query'); tiles.forEach((t) => t.classList.remove('is-match')); msg.textContent = '';
    showAtom(el.z, { from: tileOf(el.z) });
  });
}

/* ---------------- átomo ---------------- */
let view = null;
function ensureView() {
  if (view) return view;
  view = new AtomView($('#pt-canvas'), {
    onHover: (h) => showTip($('#pt-tip'), h, byZ(state.z)),
    onPick: (h) => { if (h?.type === 'shell') setShell(state.shell === h.n ? null : h.n); else if (!h) setShell(null); else if (h.type === 'nucleus') flashCard('#pt-card-nucleo'); },
    onChange: (c) => { if (c.type === 'frame' && state.mode === 'orbital') placeAxisLabels(); }
  });
  if (!view.ok) $('#pt-nogl').hidden = false;
  view.setPlaying(state.playing); view.setSpeed(state.speed);
  return view;
}

function showTip(tip, h, el) {
  if (!h || !el) { tip.hidden = true; return; }
  const a = analyze(el);
  if (h.type === 'shell') {
    const s = shellInfo(a.subshells, h.n);
    tip.innerHTML = `<b>Camada ${s.letter}</b> (n = ${s.n}) · ${plural(s.electrons, 'elétron', 'elétrons')}<br>${subsText(s.subshells)} — clique para destacar`;
  } else tip.innerHTML = `<b>Núcleo</b>: ${el.z} prótons e ${a.neutrons} nêutrons (${el.name}-${el.isotope.A})<br>Fora de escala: o núcleo real é ~100 000 vezes menor que o átomo.`;
  tip.style.left = `${h.x}px`; tip.style.top = `${h.y}px`;
  tip.hidden = false;
}

function flashCard(sel) {
  const c = $(sel);
  if (!c) return;
  c.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  c.animate?.([{ boxShadow: '0 0 0 2px var(--gold)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1200 });
}

function showViews(which) {
  $('#pt-table-view').hidden = which !== 'table';
  $('#pt-atom-view').hidden = which !== 'atom';
  $('#pt-compare-view').hidden = which !== 'compare';
  $('.pt-hero').hidden = which !== 'table';
  $('#conteudo').dataset.view = which;
  state.view = which;
  view?.setActive(which === 'atom' && stageVisible.atom);
  cmpViews.forEach((v, i) => v?.setActive(which === 'compare' && stageVisible[`c${i}`] !== false));
  // a migalha gerada pela navegação substituiu a antiga: atualiza o item atual, se existir
  const crumb = $('.pt-head .breadcrumbs > span:last-child') || document.querySelector('.nav2-migalhas [aria-current="page"]');
  const el = state.z ? byZ(state.z) : null;
  if (crumb) crumb.textContent = which === 'atom' && el ? `Tabela periódica 3D · ${el.name}` : which === 'compare' ? 'Tabela periódica 3D · comparação' : 'Tabela periódica 3D';
}

function withTransition(update, setNames, clearNames) {
  if (!document.startViewTransition || reduced) { update(); return false; }
  setNames?.();
  const vt = document.startViewTransition(() => { clearNames?.('old'); update(); });
  vt.finished.finally(() => clearNames?.('new'));
  return true;
}

function showAtom(z, { push = true, from = null, keepFocus = false } = {}) {
  const el = byZ(z);
  if (!el) return;
  const badge = $('#pt-title-badge');
  const apply = () => {
    state.z = z;
    showViews('atom');
    renderAtom(el);
    if (push) history.pushState({ z }, '', `${location.pathname}?z=${z}`);
    if (from) window.scrollTo({ top: 0, behavior: 'auto' });
    if (!keepFocus) $('#pt-atom-title').focus({ preventScroll: true });
  };
  const wasTable = state.view === 'table';
  if (from && wasTable) {
    const used = withTransition(() => { apply(); badge.style.viewTransitionName = 'pt-focus'; },
      () => { from.style.viewTransitionName = 'pt-focus'; },
      (phase) => { if (phase === 'old') from.style.viewTransitionName = ''; else badge.style.viewTransitionName = ''; });
    if (!used) $('#pt-atom-view').classList.remove('pt-enter'), void $('#pt-atom-view').offsetWidth, $('#pt-atom-view').classList.add('pt-enter');
  } else apply();
}

function backToTable({ push = true } = {}) {
  const z = state.z;
  const t = z ? tileOf(z) : null;
  const badge = $('#pt-title-badge');
  const apply = () => {
    showViews('table');
    if (push) history.pushState({}, '', location.pathname);
    document.title = 'Tabela periódica 3D — Laboratórios de Química do Diário dos BNs';
    if (t) { tiles.forEach((x) => { x.tabIndex = -1; }); t.tabIndex = 0; t.scrollIntoView({ block: 'center', inline: 'center' }); t.focus({ preventScroll: true }); }
  };
  if (t && state.view === 'atom') {
    withTransition(() => { apply(); t.style.viewTransitionName = 'pt-focus'; },
      () => { badge.style.viewTransitionName = 'pt-focus'; },
      (phase) => { if (phase === 'old') badge.style.viewTransitionName = ''; else t.style.viewTransitionName = ''; });
  } else apply();
}

function renderAtom(el) {
  const a = analyze(el), cat = categoryOf(el.category);
  document.title = `${el.name} (${el.symbol}) — Tabela periódica 3D — Diário dos BNs`;
  const badge = $('#pt-title-badge');
  badge.style.setProperty('--cat', cat.color);
  $('#pt-title-sym').textContent = el.symbol;
  $('#pt-title-name').textContent = el.name;
  $('#pt-title-z').textContent = `Z = ${el.z} · ${cat.one}`;
  const prev = byZ(el.z - 1), next = byZ(el.z + 1);
  $('#pt-prev').disabled = !prev; $('#pt-next').disabled = !next;
  $('#pt-prev-label').textContent = prev ? `${prev.z} ${prev.symbol}` : '';
  $('#pt-next-label').textContent = next ? `${next.z} ${next.symbol}` : '';
  $('#pt-prev').setAttribute('aria-label', prev ? `Elemento anterior: ${prev.name}` : 'Sem elemento anterior');
  $('#pt-next').setAttribute('aria-label', next ? `Próximo elemento: ${next.name}` : 'Sem próximo elemento');
  state.shell = null;
  renderInfo(el, a);
  renderShellChips(a);
  const v = ensureView();
  if (v.ok) { v.setActive(stageVisible.atom); v.setElement(el); v.selectShell(null); v.setMode(state.mode); }
  renderOrbitalPicker();
  renderStageChrome();
}

function renderInfo(el, a) {
  const cat = categoryOf(el.category), iso = isotopeText(el), v = a.valence;
  const phase = phaseText(el);
  const nucleons = `${el.z} + ${a.neutrons}`;
  const massNote = el.mass
    ? `O número de massa (A = ${el.isotope.A}) conta os prótons e nêutrons de um isótopo. A massa atômica relativa (${massText(el)}) é a média ponderada dos isótopos naturais — por isso não é um número inteiro.`
    : `Este elemento não tem massa atômica-padrão (não há composição isotópica natural característica). O valor entre colchetes, ${massText(el)}, é o número de massa do isótopo de referência — não uma média.`;
  const shellButtons = a.shells.map((c, i) => `<button type="button" data-shell="${i + 1}" aria-pressed="false" class="${v.subshells.some((s) => s.n === i + 1) ? 'is-valence' : ''}" aria-label="Camada ${SHELL_LETTERS[i]}, n = ${i + 1}, ${c} elétrons">${SHELL_LETTERS[i]}<small>${c}</small></button>`).join('');
  $('#pt-info').innerHTML = `
    <section class="pt-card pt-idcard" style="--cat:${cat.color}">
      <div class="pt-idbadge"><span>${el.z}</span><b>${el.symbol}</b><small>${massText(el)}</small></div>
      <div><h3>${esc(el.name)}</h3><div class="pt-tags"><span class="pt-tag" style="--cat:${cat.color}"><i></i>${esc(cat.one)}</span><span class="pt-tag">${phase === 'Não determinado' ? 'Estado físico não determinado' : `${phase} a 25 °C`}</span>${el.predicted ? '<span class="pt-tag is-warn">Propriedades previstas</span>' : ''}</div></div>
    </section>
    <section class="pt-card" id="pt-card-eletrons"><h3>Distribuição eletrônica</h3>
      <p class="pt-config">${a.shortText}</p>
      <span class="pt-mini-label">Completa, na ordem de energia (diagrama de Linus Pauling)</span>
      <p class="pt-config-long">${a.energyText}</p>
      <span class="pt-mini-label">Elétrons por camada — clique numa camada para destacá-la no modelo</span>
      <div class="pt-shell-row" role="group" aria-label="Camadas eletrônicas">${shellButtons}</div>
      ${a.exception ? `<p class="pt-note"><b>Exceção à regra:</b> pelo diagrama seria ${a.madelungText}, mas o estado fundamental medido é ${a.shortText} — ${esc(a.exception.reason)}.</p>` : ''}
      ${a.predicted ? `<p class="pt-note is-soft">Configuração prevista por cálculos teóricos${el.z === 103 ? ', compatível com a energia de ionização medida' : ''}; não foi medida diretamente. ${esc(a.predictionNote || '')}</p>` : ''}
      <div id="pt-shell-detail" aria-live="polite"></div>
    </section>
    <section class="pt-card" id="pt-card-valencia"><h3>Elétrons de valência</h3>
      <div class="pt-val"><strong>${v.count}</strong><span>${subsText(v.subshells)}</span></div>
      <p>Camada mais externa: <b>${v.outer.letter} (n = ${v.outer.n})</b>, com ${plural(v.outer.count, 'elétron', 'elétrons')}. O átomo tem ${plural(el.z, 'elétron', 'elétrons')} no total.</p>
      ${v.note ? `<p class="pt-note is-soft">${esc(v.note)}</p>` : ''}
      <span class="pt-mini-label">Diagrama de orbitais (regra de Hund)</span>
      <div class="pt-boxes">${boxesHtml(v.subshells)}</div>
      <span class="pt-mini-label">No modelo de camadas, os elétrons de valência aparecem em dourado.</span>
    </section>
    <section class="pt-card" id="pt-card-nucleo"><h3>Núcleo do modelo</h3>
      <div class="pt-nucleus"><span><i style="--c:${COLORS.proton}"></i>${el.z} prótons</span><span><i style="--c:${COLORS.neutron}"></i>${a.neutrons} nêutrons</span><span><i style="--c:${COLORS.electron}"></i>${el.z} elétrons</span></div>
      <p><b>${esc(iso.label)}</b> (A = ${el.isotope.A} = ${nucleons}): ${esc(iso.why)}.</p>
      <p class="pt-note is-soft">${esc(massNote)}</p>
    </section>
    <section class="pt-card"><h3>Posição e propriedades</h3>
      <dl class="pt-dl">
        <dt>Número atômico</dt><dd>${el.z}</dd>
        <dt>Massa atômica relativa</dt><dd>${massText(el)}${el.mass ? '' : '<small>sem valor-padrão: número de massa do isótopo de referência</small>'}</dd>
        <dt>Grupo / família</dt><dd>${esc(groupText(el))}</dd>
        <dt>Período</dt><dd>${el.period}º${a.shells.length !== el.period ? `<small>Só ${a.shells.length} camadas ocupadas: a configuração ${a.shortText} não tem elétrons na ${el.period}ª camada.</small>` : ''}</dd>
        <dt>Bloco</dt><dd>${blockOf(el)}</dd>
        <dt>Classificação</dt><dd>${esc(cat.one)}${el.notes.catNote ? `<small>${esc(el.notes.catNote)}</small>` : ''}</dd>
        <dt>Estado físico<br><small>25 °C e 1 atm</small></dt><dd>${phase}${el.notes.phaseNote ? `<small>${esc(el.notes.phaseNote)}</small>` : !el.phase ? '<small>Produzido só átomo a átomo: nunca houve amostra visível.</small>' : ''}</dd>
        <dt>Eletronegatividade<br><small>escala de Pauling</small></dt><dd>${esc(enText(el))}</dd>
        <dt>Estados de oxidação comuns</dt><dd>${esc(oxText(el))}${el.notes.oxNote ? `<small>${esc(el.notes.oxNote)}</small>` : ''}</dd>
      </dl>
    </section>
    <section class="pt-card"><h3>Sobre o elemento</h3><p>${esc(el.description)}</p></section>`;
  $$('#pt-info .pt-shell-row button').forEach((b) => b.addEventListener('click', () => setShell(state.shell === +b.dataset.shell ? null : +b.dataset.shell)));
}

function renderShellChips(a) {
  $('#pt-shells').innerHTML = a.shells.map((c, i) => `<button type="button" class="pt-shell-btn" data-shell="${i + 1}" aria-pressed="false" aria-label="Destacar a camada ${SHELL_LETTERS[i]} (n = ${i + 1}, ${c} elétrons)">${SHELL_LETTERS[i]}<small>${c}</small></button>`).join('');
}

function setShell(n) {
  state.shell = n;
  view?.selectShell(n);
  $$('[data-shell]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.shell === n)));
  const box = $('#pt-shell-detail');
  if (!box) return;
  if (!n) { box.innerHTML = ''; updateSummary(); return; }
  const el = byZ(state.z), a = analyze(el);
  const s = shellInfo(a.subshells, n);
  const valIn = a.valence.subshells.filter((x) => x.n === n).reduce((acc, x) => acc + x.e, 0);
  const possible = ['s', 'p', 'd', 'f'].slice(0, s.possibleSubshells).map((l) => `${n}${l}`).join(', ');
  box.innerHTML = `<div class="pt-shell-detail"><h4>Camada ${s.letter} · n = ${n}</h4>
    <dl class="pt-dl">
      <dt>Número quântico principal</dt><dd>n = ${n}</dd>
      <dt>Capacidade máxima teórica</dt><dd>2n² = ${s.capacity} elétrons${n >= 5 ? '<small>O valor inclui subníveis (g, h…) que nenhum elemento conhecido ocupa.</small>' : ''}</dd>
      <dt>Elétrons nesta camada</dt><dd>${s.electrons}${valIn ? ` <small>${plural(valIn, 'deles é de valência', 'deles são de valência')}</small>` : ''}</dd>
      <dt>Subníveis ocupados</dt><dd>${subsText(s.subshells)}<small>Subníveis possíveis nos elementos conhecidos: ${possible}</small></dd>
    </dl>
    <div class="pt-boxes">${boxesHtml(s.subshells)}</div></div>`;
  updateSummary();
}

function renderOrbitalPicker() {
  const box = $('#pt-orbital-pick');
  if (state.mode !== 'orbital' || !view?.orbital || !state.z) { box.hidden = true; return; }
  const el = byZ(state.z), a = analyze(el), o = view.orbital;
  const subs = sortShell(a.subshells);
  const cur = a.subshells.find((s) => s.n === o.n && s.l === o.l);
  const def = ORBITALS[o.l].find((x) => x.key === o.key);
  const nd = nodes(o.n, o.l);
  const zeff = slaterZeff(el.z, a.subshells, o.n, o.l);
  box.innerHTML = `<div class="pt-orb-row" role="group" aria-label="Subnível"><span>Subnível</span>${subs.map((s) => `<button type="button" data-sub="${s.n},${s.l}" aria-pressed="${s.n === o.n && s.l === o.l}">${subLabel(s)}</button>`).join('')}</div>
    <div class="pt-orb-row" role="group" aria-label="Orbital"><span>Orbital</span>${ORBITALS[o.l].map((x) => `<button type="button" data-orb="${x.key}" aria-pressed="${x.key === o.key}" aria-label="Orbital ${o.n}${x.label}">${o.n}${x.html}</button>`).join('')}</div>
    <p class="pt-orb-info">Orbital ${o.n}${def.html}: ${plural(nd.radial, 'nó radial', 'nós radiais')} e ${plural(nd.angular, 'superfície nodal angular', 'superfícies nodais angulares')}. O subnível ${subLabel(o)} ${el.z === 1 ? 'do hidrogênio' : `de ${el.name.toLowerCase()}`} tem ${plural(cur.e, 'elétron', 'elétrons')} em ${plural(orbitalsIn(o.l), 'orbital', 'orbitais')} (${plural(unpairedIn(o.l, cur.e), 'desemparelhado', 'desemparelhados')}). Z* ≈ ${fmt(zeff, 2)} (Slater).</p>`;
  box.hidden = false;
}

const MODE_NOTES = {
  camadas: 'Modelo didático de camadas (Bohr): as órbitas circulares organizam os elétrons, mas não são o movimento real deles — no modelo quântico, elétrons ocupam orbitais. Núcleo fora de escala.',
  nuvem: 'Densidade eletrônica total: onde há mais pontos, é mais provável encontrar um elétron; não há trajetórias. Distância ao núcleo em escala comprimida (raiz quadrada) para que as camadas internas apareçam. Aproximação hidrogenoide (Slater); núcleo fora de escala.',
  orbital: 'Um orbital é uma região de probabilidade, não uma órbita: os pontos mostram onde está cerca de 85% da chance de encontrar o elétron. Azul e laranja indicam o sinal (fase) da função de onda, não carga elétrica. Aproximação hidrogenoide com Z* de Slater.'
};
function renderStageChrome() {
  const m = state.mode;
  $$('#pt-modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  $('#pt-model-note').textContent = MODE_NOTES[m];
  $('#pt-shells').hidden = m === 'orbital';
  $('#pt-valence-wrap').hidden = m !== 'camadas';
  $('#pt-subcolors-wrap').hidden = m !== 'camadas';
  $('#pt-axis-labels').hidden = m !== 'orbital';
  const key = [];
  const dot = (c, t) => `<span><i style="--c:${c}"></i>${t}</span>`;
  if (m === 'camadas') {
    key.push(dot(COLORS.proton, 'próton'), dot(COLORS.neutron, 'nêutron'));
    if (state.subColors) {
      const ls = new Set(analyze(byZ(state.z)).subshells.map((s) => s.l));
      ['s', 'p', 'd', 'f'].forEach((l, i) => { if (ls.has(i)) key.push(dot(COLORS.sub[i], `elétron ${l}`)); });
    } else key.push(dot(COLORS.electron, 'elétron'));
    if (state.valence) key.push(dot(COLORS.valence, state.subColors ? 'halo: valência' : 'elétron de valência'));
  } else if (m === 'nuvem') {
    const ls = new Set(analyze(byZ(state.z)).subshells.map((s) => s.l));
    ['s', 'p', 'd', 'f'].forEach((l, i) => { if (ls.has(i)) key.push(dot(COLORS.sub[i], `subnível ${l}`)); });
  } else key.push(dot(COLORS.plus, 'fase +'), dot(COLORS.minus, 'fase −'));
  $('#pt-key').innerHTML = key.join('');
  updateSummary();
}

function updateSummary() {
  if (!state.z) return;
  const el = byZ(state.z), a = analyze(el);
  const mode = { camadas: 'modelo de camadas', nuvem: 'nuvem eletrônica', orbital: 'orbital' }[state.mode];
  let t = `${el.name}: ${el.z} prótons, ${a.neutrons} nêutrons e ${el.z} elétrons em ${a.shells.length} camadas (${shellsText(a.shells)}). Representação: ${mode}.`;
  if (state.shell) t += ` Camada ${SHELL_LETTERS[state.shell - 1]} destacada.`;
  $('#pt-stage-summary').textContent = t;
}

function placeAxisLabels() {
  const ax = view?.axisScreen();
  const box = $('#pt-axis-labels');
  if (!ax || box.hidden) return;
  const r = $('#pt-stage').getBoundingClientRect();
  for (const k of ['x', 'y', 'z']) {
    const s = box.querySelector(`[data-ax="${k}"]`);
    s.style.left = `${ax[k].x - r.left}px`; s.style.top = `${ax[k].y - r.top}px`;
  }
}

function setMode(m) {
  state.mode = m;
  setShell(null);
  if (view?.ok) view.setMode(m);
  renderOrbitalPicker();
  renderStageChrome();
}

function bindAtom() {
  $('#pt-back').addEventListener('click', () => backToTable());
  $('#pt-prev').addEventListener('click', () => showAtom(state.z - 1, { keepFocus: true }));
  $('#pt-next').addEventListener('click', () => showAtom(state.z + 1, { keepFocus: true }));
  $('#pt-mini-finder').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#pt-search2'), el = resolve(inp.value);
    if (!el) { inp.setCustomValidity('Elemento não encontrado'); inp.reportValidity(); inp.addEventListener('input', () => inp.setCustomValidity(''), { once: true }); setTimeout(() => inp.setCustomValidity(''), 1500); return; }
    inp.value = '';
    showAtom(el.z);
  });
  $('#pt-modes').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });
  $('#pt-shells').addEventListener('click', (e) => { const b = e.target.closest('[data-shell]'); if (b) setShell(state.shell === +b.dataset.shell ? null : +b.dataset.shell); });
  $('#pt-orbital-pick').addEventListener('click', (e) => {
    const sub = e.target.closest('[data-sub]'), orb = e.target.closest('[data-orb]');
    if (!view) return;
    if (sub) { const [n, l] = sub.dataset.sub.split(',').map(Number); view.setOrbital({ n, l, key: ORBITALS[l][l === 1 ? 2 : l === 2 ? 4 : 0].key }); }
    else if (orb) view.setOrbital({ ...view.orbital, key: orb.dataset.orb });
    else return;
    renderOrbitalPicker();
  });
  const play = $('#pt-play');
  play.addEventListener('click', () => setPlaying(!state.playing));
  const speed = $('#pt-speed');
  speed.value = state.speed;
  const showSpeed = () => { $('#pt-speed-out').textContent = `${fmt(state.speed, 2)}×`; };
  speed.addEventListener('input', () => { state.speed = +speed.value; view?.setSpeed(state.speed); cmpViews.forEach((v) => v?.setSpeed(state.speed)); showSpeed(); });
  showSpeed();
  $('#pt-valence').addEventListener('change', (e) => { state.valence = e.target.checked; view?.setValence(state.valence); renderStageChrome(); });
  $('#pt-subcolors').addEventListener('change', (e) => { state.subColors = e.target.checked; view?.setSubshellColors(state.subColors); renderStageChrome(); });
  $('#pt-reset').addEventListener('click', () => view?.resetView());
  const stage = $('#pt-stage'), full = $('#pt-full');
  full.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage);
  });
  document.addEventListener('fullscreenchange', () => full.setAttribute('aria-pressed', String(document.fullscreenElement === stage)));
  $('#pt-compare-open').addEventListener('click', () => openCompare(state.z, suggestPartner(state.z)));

  document.addEventListener('keydown', (e) => {
    if (state.view !== 'atom' || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    const typing = t.closest?.('input, textarea, select, [contenteditable="true"]');
    if (typing) return;
    const onCanvas = t.id === 'pt-canvas';
    if (e.key === 'Escape' && !document.fullscreenElement) { e.preventDefault(); backToTable(); }
    else if (!onCanvas && e.key === 'ArrowLeft' && state.z > 1) { e.preventDefault(); showAtom(state.z - 1, { keepFocus: true }); }
    else if (!onCanvas && e.key === 'ArrowRight' && state.z < 118) { e.preventDefault(); showAtom(state.z + 1, { keepFocus: true }); }
    else if (e.key === ' ' && (onCanvas || t === document.body || t.id === 'pt-atom-title')) { e.preventDefault(); setPlaying(!state.playing); }
  });
}

function setPlaying(p) {
  state.playing = p;
  view?.setPlaying(p);
  cmpViews.forEach((v) => v?.setPlaying(p));
  const b = $('#pt-play');
  b.setAttribute('aria-pressed', String(p));
  b.setAttribute('aria-label', p ? 'Pausar a animação' : 'Reproduzir a animação');
  const cb = $('#pt-cmp-play');
  cb.setAttribute('aria-pressed', String(p));
  cb.textContent = p ? 'Pausar' : 'Reproduzir';
}

/* ---------------- comparação ---------------- */
const cmpViews = [null, null];
function suggestPartner(z) {
  const el = byZ(z);
  if (el.group && !el.series) {
    const below = ELEMENTS.find((e) => e.group === el.group && e.period === el.period + 1 && !e.series);
    if (below) return below.z;
    const above = ELEMENTS.find((e) => e.group === el.group && e.period === el.period - 1 && !e.series);
    if (above) return above.z;
  }
  return z < 118 ? z + 1 : z - 1;
}

function ensureCmpViews() {
  $$('.pt-cmp-col').forEach((col, i) => {
    if (cmpViews[i]) return;
    const tip = $('.pt-tip', col);
    cmpViews[i] = new AtomView($('canvas', col), { onHover: (h) => showTip(tip, h, byZ(state.cmp[i])), onPick: () => {} });
    cmpViews[i].setPlaying(state.playing); cmpViews[i].setSpeed(state.speed);
    if (!cmpViews[i].ok) $('.pt-stage', col).insertAdjacentHTML('beforeend', '<div class="pt-nogl"><p>Modelo 3D indisponível neste navegador (sem WebGL 2).</p></div>');
  });
}

function syncCmpFrames() {
  if (!cmpViews.every((v) => v?.ok && v.el)) return;
  cmpViews.forEach((v) => v.useFrame(null));
  const nat = cmpViews.map((v) => v.naturalFrame());
  const frame = { radius: Math.max(nat[0].radius, nat[1].radius), cloudScale: Math.min(nat[0].cloudScale, nat[1].cloudScale) };
  cmpViews.forEach((v) => v.useFrame(frame));
}

function openCompare(a, b, { push = true } = {}) {
  state.cmp = [a, b];
  showViews('compare');
  ensureCmpViews();
  renderCompare();
  if (push) history.pushState({ cmp: [a, b] }, '', `${location.pathname}?comparar=${a}-${b}`);
  window.scrollTo({ top: 0 });
  requestAnimationFrame(() => $('#pt-cmp-title').focus({ preventScroll: true }));
}

function setCmpSlot(i, z) {
  state.cmp[i] = z;
  renderCompare();
  history.replaceState({ cmp: state.cmp }, '', `${location.pathname}?comparar=${state.cmp[0]}-${state.cmp[1]}`);
}

function renderCompare() {
  const els = state.cmp.map(byZ);
  const infos = els.map(analyze);
  document.title = `${els[0].name} × ${els[1].name} — Tabela periódica 3D — Diário dos BNs`;
  $$('#pt-cmp-modes button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.mode === state.cmpMode)));
  $$('.pt-cmp-col').forEach((col, i) => {
    const el = els[i], cat = categoryOf(el.category), a = infos[i];
    $('.pt-cmp-head', col).innerHTML = `<span class="pt-title-badge" style="--cat:${cat.color}"><b>${el.symbol}</b></span><div><h3>${esc(el.name)}</h3><p>Z = ${el.z} · ${esc(cat.one)} · ${shellsText(a.shells)}</p></div>`;
    const v = cmpViews[i];
    if (v?.ok) { v.setActive(stageVisible[`c${i}`] !== false); v.setElement(el); v.setMode(state.cmpMode); }
  });
  syncCmpFrames();

  const [A, B] = els, [ia, ib] = infos;
  const rows = [
    ['Prótons (Z)', (e) => e.z, (e) => e.z],
    ['Nêutrons do isótopo do modelo', (e, a) => `${a.neutrons} (${e.name}-${e.isotope.A})`, (e, a) => a.neutrons],
    ['Elétrons (átomo neutro)', (e) => e.z, (e) => e.z],
    ['Massa atômica relativa', (e) => massText(e), (e) => (e.mass ? parseFloat(e.mass) : e.isotope.A)],
    ['Distribuição eletrônica', (e, a) => a.shortText],
    ['Camadas ocupadas', (e, a) => `${a.shells.length} (${shellsText(a.shells)})`, (e, a) => a.shells.length],
    ['Elétrons de valência', (e, a) => `${a.valence.count} (${subsText(a.valence.subshells)})`, (e, a) => a.valence.count],
    ['Família / grupo', (e) => groupText(e)],
    ['Período', (e) => `${e.period}º`],
    ['Classificação', (e) => categoryOf(e.category).one],
    ['Eletronegatividade (Pauling)', (e) => enText(e), (e) => e.en],
    ['Estados de oxidação comuns', (e) => oxText(e)],
    ['Estado físico (25 °C, 1 atm)', (e) => phaseText(e)]
  ];
  const body = rows.map(([label, text, num]) => {
    let ca = '', cb = '';
    if (num) {
      const x = num(A, ia), y = num(B, ib);
      if (x != null && y != null && x !== y) { if (x > y) ca = ' class="is-more"'; else cb = ' class="is-more"'; }
    }
    return `<tr><th scope="row">${esc(label)}</th><td${ca}>${esc(text(A, ia))}</td><td${cb}>${esc(text(B, ib))}</td></tr>`;
  }).join('');
  $('#pt-cmp-table').innerHTML = `<caption class="sr-only">Comparação entre ${esc(A.name)} e ${esc(B.name)}</caption><thead><tr><th scope="col">Propriedade</th><th scope="col">${esc(A.name)} (${A.symbol})</th><th scope="col">${esc(B.name)} (${B.symbol})</th></tr></thead><tbody>${body}</tbody>`;

  let insight;
  if (A.z === B.z) insight = 'Os dois lados mostram o mesmo elemento: escolha outro para comparar.';
  else if (A.group && A.group === B.group && !A.series && !B.series) {
    const [lo, hi] = A.period < B.period ? [A, B] : [B, A];
    const [ilo, ihi] = A.period < B.period ? [ia, ib] : [ib, ia];
    insight = `Mesmo grupo (${groupText(A).replace(/ \(família.*?\)/, '')}): os dois têm ${ilo.valence.count === ihi.valence.count ? `${plural(ilo.valence.count, 'elétron', 'elétrons')} de valência` : 'a mesma organização dos elétrons externos'}, por isso têm comportamento químico parecido. ${hi.name} tem ${plural(ihi.shells.length - ilo.shells.length, 'camada ocupada', 'camadas ocupadas')} a mais que ${lo.name.toLowerCase()}, e seus elétrons externos ficam mais longe do núcleo.`;
  } else if (A.period === B.period) {
    const [lo, hi] = A.z < B.z ? [A, B] : [B, A];
    insight = `Mesmo período (${A.period}º): os elétrons mais externos dos dois estão na mesma camada principal. ${hi.name} tem ${plural(hi.z - lo.z, 'próton', 'prótons')} a mais no núcleo — e o mesmo número de elétrons a mais —, o que muda a configuração da última camada e as propriedades.`;
  } else insight = `Grupos e períodos diferentes: compare a última camada (${ia.shortText} × ${ib.shortText}) para entender por que os dois se comportam de modo diferente.`;
  $('#pt-cmp-insight').textContent = insight;
  $$('.pt-cmp-pick input').forEach((inp, i) => { inp.placeholder = `${els[i].name} (${els[i].symbol}) — troque por outro elemento`; });
}

function bindCompare() {
  $('#pt-cmp-back').addEventListener('click', () => showAtom(state.cmp[0]));
  $('#pt-cmp-table-btn').addEventListener('click', () => { state.z = state.cmp[0]; backToTable(); });
  $('#pt-cmp-play').addEventListener('click', () => setPlaying(!state.playing));
  $('#pt-cmp-modes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    state.cmpMode = b.dataset.mode;
    $$('#pt-cmp-modes button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    cmpViews.forEach((v) => v?.ok && v.setMode(state.cmpMode));
    syncCmpFrames();
  });
  $$('.pt-cmp-pick').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('input', f), el = resolve(inp.value);
    if (!el) { inp.setCustomValidity('Elemento não encontrado'); inp.reportValidity(); inp.addEventListener('input', () => inp.setCustomValidity(''), { once: true }); setTimeout(() => inp.setCustomValidity(''), 1500); return; }
    inp.value = '';
    setCmpSlot(+f.dataset.slot, el.z);
  }));
}

/* só desenha quando o palco está visível na tela (economiza bateria ao rolar o painel) */
const stageVisible = { atom: true, c0: true, c1: true };
function watchStages() {
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const key = en.target.dataset.watch;
      stageVisible[key] = en.isIntersecting;
      if (key === 'atom') view?.setActive(state.view === 'atom' && en.isIntersecting);
      else cmpViews[+key.slice(1)]?.setActive(state.view === 'compare' && en.isIntersecting);
    }
  });
  const st = $('#pt-stage'); st.dataset.watch = 'atom'; io.observe(st);
  $$('.pt-stage-cmp').forEach((s, i) => { s.dataset.watch = `c${i}`; io.observe(s); });
}

/* ---------------- rotas ---------------- */
function route({ push = false } = {}) {
  const p = new URLSearchParams(location.search);
  const cmp = (p.get('comparar') || '').split('-').map(Number);
  const z = +p.get('z');
  if (cmp.length === 2 && cmp.every((x) => byZ(x))) openCompare(cmp[0], cmp[1], { push });
  else if (byZ(z)) showAtom(z, { push });
  else if (state.view !== 'table') backToTable({ push });
  else showViews('table');
}

buildTable();
bindTable();
bindAtom();
bindCompare();
watchStages();
route();
addEventListener('popstate', () => route());

/* ganchos para os testes automáticos */
window.__pt = {
  state, get view() { return view; }, cmpViews, showAtom, backToTable, openCompare, setShell, setMode, setPlaying,
  tileOf, analyze: (z) => analyze(byZ(z))
};
