/* Diário dos BNs — Laboratório de Modelos Atômicos: controlador da página.
   Linha do tempo → palco 3D (Cena) → painel (explorar, peças, história) → experiências guiadas → comparação.
   Estado na URL: ?modelo=bohr, ?experiencia=3, ?comparar=bohr-sommerfeld. */
import { Cena } from './cena.js?v=modelos-20261202-1';
import { MODELS, PARTS, EXPERIMENTS, PAIRS, COMPARE_ROWS, modelById, modelIndex, changesBetween } from './dados.js?v=modelos-20261202-1';
import { energyH, transitionH, wavelengthToRGB, A0_PM } from './fisica.js?v=modelos-20261202-1';
import { sommerfeldOrbit } from './fisica.js?v=modelos-20261202-1';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (x, d = 1) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = { view: 'lab', id: 'dalton', exp: null, done: new Set(), spectrum: [], lastTr: null, cmp: ['bohr', 'sommerfeld'], playing: !reduced, speed: 1 };

/* ---------------- palco principal ---------------- */
const cena = new Cena($('#ma-canvas'), {
  labels: $('#ma-labels'),
  onPick: (h) => handlePick(h),
  onHover: (h) => showTip(h),
  onEvent: (e) => handleEvent(e)
});
if (!cena.ok) $('#ma-nogl').hidden = false;
cena.setPlaying(state.playing);

function handlePick(h) {
  const m = cena.model;
  // Bohr: com o elétron selecionado, clicar numa órbita escolhe o nível de destino
  if (cena.id === 'bohr' && h?.part === 'orbita' && m?.state?.().selected) { transition(h.n); return; }
  cena.selected = h ? (h.id || h.part) : null;
  if (cena.id === 'bohr' && h?.part === 'eletron-bohr' && m.state().isH) m.action('select', true);
  else if (cena.id === 'bohr' && !h) m?.action?.('select', false);
  if (h?.part === 'esfera-positiva') step('parte-esfera');
  showPart(h?.part);
  cena.dirty = true; cena.kick();
}
function showPart(part, box = $('#ma-part')) {
  const p = part && PARTS[part];
  if (!p) { box.hidden = true; return; }
  $('b', box).textContent = p.title;
  $('p', box).textContent = p.text;
  box.hidden = false;
}
$('#ma-part-close').addEventListener('click', () => { $('#ma-part').hidden = true; cena.selected = null; cena.dirty = true; cena.kick(); });
function showTip(h) {
  const tip = $('#ma-tip');
  if (!h || !PARTS[h.part]) { tip.hidden = true; return; }
  tip.textContent = `${PARTS[h.part].title} — clique para saber mais`;
  tip.style.left = `${h.x}px`; tip.style.top = `${h.y}px`;
  tip.hidden = false;
}

function handleEvent(e) {
  if (e.type === 'model') { renderModel(); }
  else if (e.type === 'controls') renderControls();
  else if (e.type === 'state') { renderExtra(); renderControls(); }
  else if (e.type === 'transition') { state.lastTr = e.tr; if (e.tr.kind === 'emissao' && e.tr.lambda !== Infinity) state.spectrum.push(e.tr); renderExtra(); }
  else if (e.type === 'step') step(e.key);
  else if (e.type === 'stats') scheduleStats();
  else if (e.type === 'flight-end') renderExtra();
}

/* ---------------- modelo atual ---------------- */
function showModel(id, { push = true, preset = {} } = {}) {
  if (!modelById(id)) return;
  const changed = id !== state.id || !cena.model;
  state.id = id;
  state.lastTr = null;
  if (id !== 'bohr') state.spectrum = [];
  $('#ma-part').hidden = true;
  cena.selected = null;
  renderTimeline();
  renderHistory();
  const m = modelById(id);
  $('#ma-model-name').textContent = m.title;
  $('#ma-model-sub').textContent = `${m.nickname} · ${m.year}`;
  if (changed || Object.keys(preset).length) cena.show(id, preset);
  if (push) history.pushState({}, '', `${location.pathname}?modelo=${id}${state.exp ? `&experiencia=${state.exp}` : ''}`);
  document.title = `${m.title} — Modelos atômicos 3D — Diário dos BNs`;
}
function renderModel() {
  renderControls();
  renderExtra();
  const m = modelById(state.id);
  $('#ma-summary').textContent = `${m.title} (${m.year}): ${m.idea}`;
  startReadout();
}

function renderTimeline() {
  const i0 = modelIndex(state.id);
  $('#ma-timeline').innerHTML = MODELS.map((m, i) => `<li><button type="button" data-id="${m.id}" aria-current="${m.id === state.id ? 'step' : 'false'}" class="${i < i0 ? 'is-past' : ''}"><b>${esc(m.name)}</b><small>${m.year}</small></button></li>`).join('');
  $('#ma-prev').disabled = i0 === 0; $('#ma-next').disabled = i0 === MODELS.length - 1;
}
$('#ma-timeline').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) showModel(b.dataset.id); });
$('#ma-prev').addEventListener('click', () => { const i = modelIndex(state.id); if (i > 0) showModel(MODELS[i - 1].id); });
$('#ma-next').addEventListener('click', () => { const i = modelIndex(state.id); if (i < MODELS.length - 1) showModel(MODELS[i + 1].id); });

function renderHistory() {
  const m = modelById(state.id);
  const list = (a) => `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  $('#ma-history').innerHTML = `<h3>${esc(m.title)} · ${m.period}</h3><p class="ma-scientist">${esc(m.scientist)}</p>
    <details open><summary>Ideia central</summary><p>${esc(m.idea)}</p></details>
    <details><summary>Contexto</summary><p>${esc(m.context)}</p></details>
    <details><summary>Experimentos e evidências</summary>${list(m.evidence)}</details>
    <details><summary>Contribuições</summary>${list(m.contributions)}</details>
    <details><summary>Limitações</summary>${list(m.limitations)}</details>
    <details id="ma-simp"><summary>Simplificações desta visualização</summary>${list(m.simplifications)}</details>`;
}
$('#ma-badge').addEventListener('click', () => { const d = $('#ma-simp'); if (d) { d.open = true; d.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' }); } });

/* controles gerados a partir do modelo */
function controlHtml(c) {
  if (c.hidden) return '';
  const id = `ma-c-${c.key}`;
  if (c.type === 'segmented') return `<div class="ma-field"><span class="ma-flabel">${esc(c.label)}</span><div class="ma-seg" role="group" aria-label="${esc(c.label)}">${c.options.map(([v, t]) => `<button type="button" data-key="${c.key}" data-value="${esc(v)}" aria-pressed="${String(v) === String(c.value)}">${c.html ? t : esc(t)}</button>`).join('')}</div></div>`;
  if (c.type === 'select') return `<label class="ma-field"><span class="ma-flabel">${esc(c.label)}</span><select data-key="${c.key}" id="${id}">${c.options.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(c.value) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  if (c.type === 'range') return `<label class="ma-field"><span class="ma-flabel">${esc(c.label)} <output>${fmt(c.value, c.step < 1 ? 2 : 0)}</output></span><input type="range" data-key="${c.key}" id="${id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.value}"></label>`;
  if (c.type === 'toggle') return `<label class="ma-check"><input type="checkbox" data-key="${c.key}" id="${id}"${c.value ? ' checked' : ''}><span>${esc(c.label)}</span></label>`;
  if (c.type === 'button') return `<button type="button" class="ma-btn ma-action" data-action="${c.key}">${esc(c.label)}</button>`;
  return '';
}
function renderControls() {
  const m = cena.model;
  if (!m || cena.id !== state.id) { $('#ma-controls').innerHTML = ''; $('#ma-components').innerHTML = ''; return; }
  const ctr = m.controls?.() || [];
  const buttons = ctr.filter((c) => c.type === 'button');
  $('#ma-controls').innerHTML = ctr.filter((c) => c.type !== 'button').map(controlHtml).join('') + (buttons.length ? `<div class="ma-actions">${buttons.map(controlHtml).join('')}</div>` : '');
  const comps = m.components?.() || [];
  $('#ma-components').innerHTML = comps.length ? `<div class="ma-field"><span class="ma-flabel">Mostrar / ocultar</span><div class="ma-checks">${comps.map(([k, t, on]) => `<label class="ma-check"><input type="checkbox" data-key="show:${k}"${on ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></div>` : '';
}
$('#ma-explore').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-key]');
  if (b) { if (b.dataset.key === 'view') { $('#ma-part').hidden = true; cena.selected = null; } cena.set(b.dataset.key, isNaN(+b.dataset.value) || b.dataset.value === '' ? b.dataset.value : +b.dataset.value); renderControls(); renderExtra(); return; }
  const a = e.target.closest('button[data-action]');
  if (a) { cena.action(a.dataset.action); renderExtra(); }
});
$('#ma-explore').addEventListener('change', (e) => {
  const t = e.target;
  if (!t.dataset.key) return;
  if (t.type === 'checkbox') cena.set(t.dataset.key, t.checked);
  else if (t.tagName === 'SELECT') cena.set(t.dataset.key, t.value);
  renderControls(); renderExtra();
});
$('#ma-explore').addEventListener('input', (e) => {
  const t = e.target;
  if (t.type !== 'range' || !t.dataset.key) return;
  cena.set(t.dataset.key, +t.value);
  const out = t.closest('.ma-field')?.querySelector('output');
  if (out) out.textContent = fmt(+t.value, +t.step < 1 ? 2 : 0);
});

/* ---------------- painéis próprios de cada modelo ---------------- */
function renderExtra() {
  const box = $('#ma-extra'), m = cena.model, id = cena.id; // o modelo que está de fato na tela
  if (!m || id !== state.id) { box.hidden = true; return; }
  let html = '';
  if (id === 'bohr') html = bohrPanel(m);
  else if (id === 'rutherford') html = rutherfordPanel(m);
  else if (id === 'quantico') html = quantumPanel(m);
  else if (id === 'sommerfeld') html = sommerfeldPanel(m);
  else if (id === 'thomson') { const n = m.stats().N; html = `<h3>Carga elétrica</h3><p class="ma-big">+${n} <small>(esfera)</small> − ${n} <small>(elétrons)</small> = 0</p><p>O átomo é neutro: a carga positiva da esfera cancela a dos ${n} elétrons. Com 2 elétrons, cada um fica exatamente a meio caminho entre o centro e a borda.</p>`; }
  else if (id === 'dalton') html = `<h3>Lei das proporções múltiplas</h3><p>Massas de oxigênio que reagem com 12 g de carbono: <b>16 g</b> no monóxido (CO) e <b>32 g</b> no dióxido (CO₂). A razão 16 : 32 = 1 : 2 é de números inteiros, como prevê a ideia de átomos que se combinam inteiros.</p>`;
  box.innerHTML = html;
  box.hidden = !html;
}

function bohrPanel(m) {
  const st = m.state();
  if (!st.isH) return `<h3>Camadas eletrônicas</h3><p>${st.shells.map((k, i) => `<b>${'KLMN'[i]}</b> ${k}`).join(' · ')} — distribuição em camadas dos livros (2, 8, 8, 2). O modelo de Bohr só calcula energias exatas para o hidrogênio: escolha o <b>hidrogênio</b> para fazer transições.</p>`;
  // diagrama de energia (escala vertical em raiz quadrada da energia, para separar os níveis)
  const W = 300, H = 236, y = (E) => 16 + Math.sqrt(-E / 13.598) * (H - 40);
  const levels = Array.from({ length: st.maxN }, (_, i) => i + 1);
  let svg = `<svg viewBox="0 0 ${W} ${H}" class="ma-diagram" role="img" aria-label="Diagrama de níveis de energia do hidrogênio">`;
  svg += `<line x1="70" y1="${y(0)}" x2="${W - 10}" y2="${y(0)}" class="lv-inf"/><text x="4" y="${y(0) + 4}" class="lv-t">n = ∞ · 0 eV</text>`;
  for (const n of levels) {
    const yy = y(energyH(n)), cur = !st.ionized && st.level === n;
    svg += `<g class="lv${cur ? ' is-cur' : ''}" data-n="${n}" role="button" tabindex="0" aria-label="Levar o elétron para n = ${n}"><rect x="0" y="${yy - 8}" width="${W}" height="16" fill="transparent"/><line x1="70" y1="${yy}" x2="${W - 10}" y2="${yy}"/><text x="4" y="${yy + 4}" class="lv-t">n = ${n} · ${fmt(energyH(n), n === 1 ? 1 : 2)} eV</text>${cur ? `<circle cx="${W - 40}" cy="${yy}" r="6" class="lv-e"/>` : ''}</g>`;
  }
  const tr = state.lastTr;
  if (tr && tr.to !== Infinity && tr.from !== Infinity) {
    const y1 = y(energyH(tr.from)), y2 = y(energyH(tr.to)), up = tr.kind === 'absorcao';
    const c = up ? '#7fb2ff' : `rgb(${tr.rgb.map((v) => Math.round(v * 255)).join(',')})`;
    svg += `<defs><marker id="ma-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="${c}"/></marker></defs><line x1="${W - 80}" y1="${y1}" x2="${W - 80}" y2="${y2 + (up ? 6 : -6)}" stroke="${c}" stroke-width="3" marker-end="url(#ma-arrow)"/>`;
  }
  svg += `</svg>`;
  const busy = st.busy;
  const btn = (n, label) => `<button type="button" class="ma-lvl" data-level="${n}"${!st.selected || busy || (!st.ionized && n === st.level) ? ' disabled' : ''}>${label}</button>`;
  const targets = st.ionized
    ? levels.map((n) => btn(n, `n = ${n}`)).join('')
    : levels.map((n) => btn(n, `n = ${n}`)).join('') + btn('inf', '∞ ionizar');
  let trHtml = '';
  if (tr) {
    const up = tr.kind === 'absorcao';
    trHtml = `<div class="ma-tr ${up ? 'is-abs' : 'is-emi'}"><b>${up ? 'Absorção' : 'Emissão'}</b> ${tr.from === Infinity ? 'elétron livre' : `n = ${tr.from}`} → ${tr.to === Infinity ? 'elétron livre (ionização)' : `n = ${tr.to}`}<br>
      Fóton de <b>${fmt(tr.energy, 2)} eV</b>${tr.lambda !== Infinity ? ` · λ = <b>${fmt(tr.lambda, 1)} nm</b> · ${esc(tr.colorName)}` : ''}${tr.series ? ` · série de ${tr.series}` : ''}<br>
      <small>${up ? 'O átomo absorveu exatamente a diferença de energia entre os níveis.' : 'O átomo emitiu a diferença de energia como luz.'}</small></div>`;
  }
  // espectro observado (linhas de emissão)
  const vis = state.spectrum.filter((t) => t.region === 'visível');
  const other = state.spectrum.filter((t) => t.region !== 'visível');
  const stops = [380, 420, 450, 480, 500, 530, 570, 600, 640, 700, 750].map((l) => `<stop offset="${(l - 380) / 370}" stop-color="rgb(${wavelengthToRGB(l).map((v) => Math.round(v * 255)).join(',')})" stop-opacity=".22"/>`).join('');
  const spec = `<svg viewBox="0 0 300 44" class="ma-spectrum" role="img" aria-label="Espectro de emissão observado"><defs><linearGradient id="ma-vis">${stops}</linearGradient></defs><rect x="0" y="4" width="300" height="26" fill="url(#ma-vis)" rx="3"/>${[...new Set(vis.map((t) => t.lambda.toFixed(1)))].map((l) => `<line x1="${(l - 380) / 370 * 300}" x2="${(l - 380) / 370 * 300}" y1="4" y2="30" stroke="rgb(${wavelengthToRGB(+l).map((v) => Math.round(v * 255)).join(',')})" stroke-width="3"/>`).join('')}<text x="0" y="42" class="lv-t">380 nm</text><text x="300" y="42" text-anchor="end" class="lv-t">750 nm</text></svg>`;
  const otherList = [...new Map(other.map((t) => [t.lambda.toFixed(1), t])).values()].map((t) => `<span class="ma-chip">${fmt(t.lambda, 1)} nm · ${t.region}${t.series ? ` (${t.series})` : ''}</span>`).join('');
  return `<h3>Transições no hidrogênio</h3>
    <p class="ma-hint">${st.selected ? (busy ? 'Transição em andamento…' : 'Escolha o nível de destino (ou clique numa órbita).') : 'Clique no elétron para selecioná-lo.'}</p>
    ${svg}<p class="ma-note">Escala vertical comprimida (raiz quadrada da energia) para que os níveis caibam; os valores em eV são os reais.</p>
    <div class="ma-levels" role="group" aria-label="Nível de destino">${st.selected ? '' : `<button type="button" class="ma-btn ma-select-e">Selecionar o elétron</button>`}${targets}</div>
    ${trHtml}
    <h4>Espectro de emissão observado</h4>${spec}${otherList ? `<div class="ma-chips">${otherList}</div>` : ''}
    <p class="ma-note">${state.spectrum.length ? 'Cada emissão acrescenta uma linha. As visíveis formam o espectro do hidrogênio (série de Balmer).' : 'As emissões que você provocar aparecem aqui como linhas.'}</p>`;
}
function transition(n) {
  const tr = cena.action('transition', n === 'inf' ? Infinity : +n);
  if (tr) { state.lastTr = tr; renderExtra(); }
}
$('#ma-extra').addEventListener('click', (e) => {
  const b = e.target.closest('[data-level]');
  if (b && !b.disabled) { transition(b.dataset.level); return; }
  const g = e.target.closest('.lv[data-n]');
  if (g && cena.model?.state?.().selected) { transition(+g.dataset.n); return; }
  if (e.target.closest('.ma-select-e')) { cena.model.action('select', true); cena.selected = 'e0'; renderExtra(); }
  if (e.target.closest('.ma-clear-foil')) cena.action('zerar');
});
$('#ma-extra').addEventListener('keydown', (e) => { const g = e.target.closest('.lv[data-n]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (cena.model?.state?.().selected) transition(+g.dataset.n); } });

function rutherfordPanel(m) {
  const i = m.scaleInfo();
  if (i.view === 'lamina') {
    const s = i.stats, pc = (x) => (s.total ? `${fmt(100 * x / s.total, 2)} %` : '—');
    return `<h3>Lâmina de ouro</h3><table class="ma-stats"><tr><th>Partículas simuladas</th><td>${s.total.toLocaleString('pt-BR')}</td></tr>
      <tr><th>Quase sem desvio (&lt; 10°)</th><td>${pc(s.small)}</td></tr><tr><th>Desvio de 10° a 90°</th><td>${pc(s.mid)}</td></tr><tr><th>Voltaram (&gt; 90°)</th><td><b>${s.back.toLocaleString('pt-BR')}</b>${s.back ? ` · 1 em cada ${Math.round(s.total / s.back).toLocaleString('pt-BR')}` : ''}</td></tr></table>
      <p>${i.foilAtoms === 'thomson' ? 'Com a carga positiva espalhada, a força sobre a partícula alfa é fraca: o desvio máximo é de poucos graus e nenhuma volta.' : 'Com a carga concentrada num núcleo minúsculo, quem passa muito perto dele é fortemente repelido; algumas partículas voltam.'}</p>
      <p class="ma-note">Para ser visível, a lâmina usa forças e chances de grande desvio exageradas. No experimento real (1909), cerca de 1 em cada 8 000 partículas voltava.</p>`;
  }
  return `<h3>Escala do átomo</h3><table class="ma-stats"><tr><th>Raio do átomo</th><td>≈ ${i.atomPm} pm</td></tr><tr><th>Raio do núcleo</th><td>≈ ${fmt(i.nucFm, 1)} fm</td></tr><tr><th>O átomo é maior</th><td><b>≈ ${Math.round(i.ratio / 1000) * 1000 >= 1000 ? (Math.round(i.ratio / 1000) * 1000).toLocaleString('pt-BR') : Math.round(i.ratio)} vezes</b></td></tr></table>
    <p>${i.scale === 'real' ? 'Em proporção real o núcleo não aparece: use a viagem até o núcleo para chegar até ele.' : `Na escala ilustrativa o núcleo está ampliado cerca de ${Math.round(i.enlarge).toLocaleString('pt-BR')} vezes.`} Se o átomo fosse um estádio de futebol, o núcleo seria uma bolinha de gude no centro do gramado (1 pm = 1 000 fm).</p>`;
}

function quantumPanel(m) {
  const q = m.info();
  const W = 300, H = 120, pts = q.dist.points, R = q.dist.rMax;
  const path = pts.map(([r, v], i) => `${i ? 'L' : 'M'}${(r / R * (W - 20) + 10).toFixed(1)} ${(H - 18 - v * (H - 34)).toFixed(1)}`).join(' ');
  const xr = (r) => r / R * (W - 20) + 10;
  const nodes = q.radialNodes.map((r) => `<line x1="${xr(r)}" x2="${xr(r)}" y1="10" y2="${H - 18}" class="rd-node"/>`).join('');
  const peak = `<line x1="${xr(q.dist.rPeak)}" x2="${xr(q.dist.rPeak)}" y1="12" y2="${H - 18}" class="rd-peak"/>`;
  const svg = `<svg viewBox="0 0 ${W} ${H}" class="ma-radial" role="img" aria-label="Probabilidade radial do orbital ${esc(q.label)}"><path d="${path}" class="rd-curve"/>${nodes}${peak}<line x1="10" x2="${W - 10}" y1="${H - 18}" y2="${H - 18}" class="rd-axis"/><text x="10" y="${H - 4}" class="lv-t">0</text><text x="${W - 10}" y="${H - 4}" text-anchor="end" class="lv-t">${fmt(R * A0_PM, 0)} pm</text></svg>`;
  const nl = `n = ${q.n}, l = ${q.l}`;
  return `<h3>Orbital ${esc(q.label)}</h3>
    <p>${nl}. ${q.sum ? 'Todos os orbitais do subnível juntos formam uma distribuição esférica.' : `${q.radialNodes.length ? `${q.radialNodes.length} nó${q.radialNodes.length > 1 ? 's' : ''} radial(is) (esfera${q.radialNodes.length > 1 ? 's' : ''} em ${q.radialNodes.map((r) => `${fmt(r * A0_PM, 0)} pm`).join(' e ')})` : 'Nenhum nó radial'}; ${q.angularNodes.length ? `nós angulares: ${q.angularNodes.join('; ')}` : 'nenhum nó angular'}.`}</p>
    <h4>Probabilidade de encontrar o elétron a cada distância</h4>${svg}
    <p class="ma-note">Curva r²·R²(r). A linha dourada marca a distância mais provável (${fmt(q.dist.rPeak * A0_PM, 0)} pm)${q.n === 1 && q.l === 0 ? ' — no 1s ela coincide com o raio de Bohr, 52,9 pm' : ''}; as tracejadas, os nós radiais.</p>`;
}

function sommerfeldPanel(m) {
  const n = m.stats().n;
  const rows = Array.from({ length: n }, (_, i) => sommerfeldOrbit(n, i + 1)).map((o) => `<tr><td>k = ${o.k}</td><td>${o.letter}</td><td>${fmt(o.b / o.a, 2)}</td><td>${fmt(o.e, 2)}</td></tr>`).join('');
  return `<h3>Órbitas do nível n = ${n}</h3><table class="ma-stats"><tr><th>k</th><th>subnível</th><th>b/a</th><th>excentricidade</th></tr>${rows}</table>
    <p>Todas têm o mesmo semieixo maior (a = n²·a₀ = ${n * n}·a₀), o mesmo período e, sem a relatividade, a mesma energia. Com a correção relativística de Sommerfeld, elas se separam um pouco: essa é a estrutura fina das linhas.</p>`;
}

/* leitura de escala durante a viagem ao núcleo */
let readoutTimer = 0;
function startReadout() {
  clearInterval(readoutTimer);
  const box = $('#ma-readout');
  box.hidden = true;
  if (state.id !== 'rutherford') return;
  readoutTimer = setInterval(() => {
    const m = cena.model;
    if (!m?.scaleInfo || state.id !== 'rutherford') { box.hidden = true; return; }
    const i = m.scaleInfo();
    if (i.view !== 'atomo' || i.scale !== 'real') { box.hidden = true; return; }
    const widthUnits = 2 * cena.dist * Math.tan(cena.camera.fov / 2) * (cena.canvas.clientWidth / Math.max(cena.canvas.clientHeight, 1));
    const pm = widthUnits / i.RA * i.atomPm;
    box.textContent = `Largura da vista: ${pm >= 1 ? `${fmt(pm, pm < 10 ? 1 : 0)} pm` : `${fmt(pm * 1000, pm * 1000 < 10 ? 1 : 0)} fm`}`;
    box.hidden = false;
  }, 120);
}
let statsRaf = 0;
function scheduleStats() { if (!statsRaf) statsRaf = setTimeout(() => { statsRaf = 0; if (state.id === 'rutherford') renderExtra(); }, 400); }

/* ---------------- barra do palco ---------------- */
function setPlaying(p) {
  state.playing = p;
  cena.setPlaying(p); cmp.forEach((c) => c?.setPlaying(p));
  const b = $('#ma-play'); b.setAttribute('aria-pressed', String(p)); b.setAttribute('aria-label', p ? 'Pausar a animação' : 'Reproduzir a animação');
  const cb = $('#ma-cmp-play'); cb.setAttribute('aria-pressed', String(p)); cb.textContent = p ? 'Pausar' : 'Reproduzir';
}
$('#ma-play').addEventListener('click', () => setPlaying(!state.playing));
$('#ma-speed').addEventListener('input', (e) => { state.speed = +e.target.value; cena.setSpeed(state.speed); cmp.forEach((c) => c?.setSpeed(state.speed)); $('#ma-speed-out').textContent = `${fmt(state.speed, state.speed % 1 ? 2 : 0)}×`; });
$('#ma-reset').addEventListener('click', () => cena.resetView());
$('#ma-full').addEventListener('click', () => { const st = $('#ma-stage'); if (document.fullscreenElement) document.exitFullscreen?.(); else (st.requestFullscreen || st.webkitRequestFullscreen)?.call(st); });
document.addEventListener('fullscreenchange', () => $('#ma-full').setAttribute('aria-pressed', String(!!document.fullscreenElement)));
document.addEventListener('keydown', (e) => {
  if (state.view !== 'lab' || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target;
  if (t.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  const onCanvas = t.id === 'ma-canvas';
  if (e.key === 'Escape') { $('#ma-part').hidden = true; $('#ma-exp-menu').hidden = true; }
  else if (!onCanvas && e.key === 'ArrowRight') { const i = modelIndex(state.id); if (i < MODELS.length - 1) { e.preventDefault(); showModel(MODELS[i + 1].id); } }
  else if (!onCanvas && e.key === 'ArrowLeft') { const i = modelIndex(state.id); if (i > 0) { e.preventDefault(); showModel(MODELS[i - 1].id); } }
  else if (e.key === ' ' && (onCanvas || t === document.body)) { e.preventDefault(); setPlaying(!state.playing); }
});

/* ---------------- experiências guiadas ---------------- */
const menu = $('#ma-exp-menu');
menu.innerHTML = EXPERIMENTS.map((x) => `<button type="button" data-exp="${x.id}"><b>${x.id}. ${esc(x.title)}</b><small>${esc(modelById(x.model).title)}</small></button>`).join('');
$('#ma-exp-open').addEventListener('click', () => { menu.hidden = !menu.hidden; $('#ma-exp-open').setAttribute('aria-expanded', String(!menu.hidden)); });
menu.addEventListener('click', (e) => { const b = e.target.closest('[data-exp]'); if (b) { menu.hidden = true; $('#ma-exp-open').setAttribute('aria-expanded', 'false'); startExperiment(+b.dataset.exp); } });
document.addEventListener('click', (e) => { if (!menu.hidden && !e.target.closest('.ma-menu-wrap')) { menu.hidden = true; $('#ma-exp-open').setAttribute('aria-expanded', 'false'); } });
const PRESETS = { 1: { N: 6 }, 2: { z: 79 }, 3: { z: 1 }, 4: { n: 1, l: 0, key: 's' } };
function startExperiment(id, { push = true } = {}) {
  state.exp = id; state.done = new Set();
  if (state.view !== 'lab') showLab(false);
  const x = EXPERIMENTS.find((e) => e.id === id);
  state.id = null; // força recarregar com o estado inicial da experiência
  showModel(x.model, { push, preset: PRESETS[id] });
  renderExperiment();
  $('#ma-exp').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
}
function renderExperiment() {
  const box = $('#ma-exp');
  const x = EXPERIMENTS.find((e) => e.id === state.exp);
  if (!x) { box.hidden = true; return; }
  const all = x.steps.every((s) => state.done.has(s.key));
  box.innerHTML = `<div class="ma-exp-head"><span>Experiência ${x.id}</span><button type="button" class="ma-exp-close" aria-label="Sair da experiência">×</button></div><h3>${esc(x.title)}</h3><p>${esc(x.intro)}</p>
    <ol class="ma-steps">${x.steps.map((s) => `<li class="${state.done.has(s.key) ? 'is-done' : ''}"><span aria-hidden="true">${state.done.has(s.key) ? '✓' : ''}</span>${esc(s.text)}<span class="sr-only">${state.done.has(s.key) ? ' (feito)' : ''}</span></li>`).join('')}</ol>
    ${all ? `<p class="ma-conclusion"><b>Conclusão:</b> ${esc(x.conclusion)}</p>` : ''}`;
  box.hidden = false;
}
function step(key) {
  const x = EXPERIMENTS.find((e) => e.id === state.exp);
  if (!x || x.model !== state.id || !x.steps.some((s) => s.key === key) || state.done.has(key)) return;
  state.done.add(key);
  renderExperiment();
}
$('#ma-exp').addEventListener('click', (e) => { if (e.target.closest('.ma-exp-close')) { state.exp = null; renderExperiment(); history.replaceState({}, '', `${location.pathname}?modelo=${state.id}`); } });

/* ---------------- comparação ---------------- */
const cmp = [null, null];
function showLab(push = true) {
  state.view = 'lab';
  $('#ma-lab').hidden = false; $('.ma-top').hidden = false; $('#ma-compare').hidden = true;
  $('#conteudo').dataset.view = 'lab';
  cena.setActive(stageVisible.main);
  cmp.forEach((c) => c?.setActive(false));
  if (push) history.pushState({}, '', `${location.pathname}?modelo=${state.id}`);
}
function openCompare(a, b, { push = true } = {}) {
  state.view = 'compare'; state.cmp = [a, b];
  $('#ma-lab').hidden = true; $('.ma-top').hidden = true; $('#ma-compare').hidden = false;
  $('#conteudo').dataset.view = 'compare';
  cena.setActive(false);
  $$('.ma-cmp-col').forEach((col, i) => {
    if (!cmp[i]) {
      cmp[i] = new Cena($('canvas', col), { labels: $('.ma-labels', col), compact: true, onPick: (h) => { cmp[i].selected = h ? (h.id || h.part) : null; showPart(h?.part, $('.ma-part', col)); } });
      cmp[i].setPlaying(state.playing); cmp[i].setSpeed(state.speed);
      const sel = $('select', col);
      sel.innerHTML = MODELS.map((m) => `<option value="${m.id}">${esc(m.title)} (${m.year})</option>`).join('');
      sel.addEventListener('change', () => { state.cmp[i] = sel.value; renderCompare(); history.replaceState({}, '', `${location.pathname}?comparar=${state.cmp.join('-')}`); });
      $('.ma-cmp-open', col).addEventListener('click', () => { showLab(false); showModel(state.cmp[i]); });
    }
    cmp[i].setActive(true);
  });
  renderCompare();
  if (push) history.pushState({}, '', `${location.pathname}?comparar=${a}-${b}`);
  document.title = `${modelById(a).name} × ${modelById(b).name} — Modelos atômicos 3D — Diário dos BNs`;
  window.scrollTo({ top: 0 });
  $('#ma-cmp-title').focus({ preventScroll: true });
}
function renderCompare() {
  const [a, b] = state.cmp.map(modelById);
  $$('.ma-cmp-col').forEach((col, i) => { $('select', col).value = state.cmp[i]; $('.ma-part', col).hidden = true; if (cmp[i] && cmp[i].id !== state.cmp[i]) cmp[i].show(state.cmp[i]); });
  $('#ma-pairs').innerHTML = PAIRS.map(([x, y]) => `<button type="button" data-pair="${x}-${y}" aria-pressed="${x === state.cmp[0] && y === state.cmp[1]}">${modelById(x).name} × ${modelById(y).name}</button>`).join('');
  const ch = changesBetween(state.cmp[0], state.cmp[1]);
  const [early, late] = modelIndex(state.cmp[0]) < modelIndex(state.cmp[1]) ? [a, b] : [b, a];
  $('#ma-cmp-change').innerHTML = ch.length ? `<b>De ${esc(early.name)} (${early.year}) a ${esc(late.name)} (${late.year}):</b> ${ch.map(esc).join(' ')}` : 'Os dois lados mostram o mesmo modelo: escolha outro para comparar.';
  $('#ma-cmp-table').innerHTML = `<caption class="sr-only">Comparação entre ${esc(a.title)} e ${esc(b.title)}</caption><thead><tr><th scope="col"></th><th scope="col">${esc(a.title)}</th><th scope="col">${esc(b.title)}</th></tr></thead><tbody>${COMPARE_ROWS.map(([label, f]) => `<tr><th scope="row">${esc(label)}</th><td>${esc(f(a))}</td><td>${esc(f(b))}</td></tr>`).join('')}</tbody>`;
}
$('#ma-compare-open').addEventListener('click', () => { const i = modelIndex(state.id); const pair = i < MODELS.length - 1 ? [state.id, MODELS[i + 1].id] : [MODELS[i - 1].id, state.id]; openCompare(...pair); });
$('#ma-cmp-back').addEventListener('click', () => showLab());
$('#ma-cmp-swap').addEventListener('click', () => { state.cmp.reverse(); renderCompare(); history.replaceState({}, '', `${location.pathname}?comparar=${state.cmp.join('-')}`); });
$('#ma-cmp-play').addEventListener('click', () => setPlaying(!state.playing));
$('#ma-pairs').addEventListener('click', (e) => { const b = e.target.closest('[data-pair]'); if (b) { state.cmp = b.dataset.pair.split('-'); renderCompare(); history.replaceState({}, '', `${location.pathname}?comparar=${state.cmp.join('-')}`); } });

/* só desenha o palco visível */
const stageVisible = { main: true };
if ('IntersectionObserver' in window) {
  new IntersectionObserver((en) => { for (const x of en) { stageVisible.main = x.isIntersecting; cena.setActive(state.view === 'lab' && x.isIntersecting); } }).observe($('#ma-stage'));
}

/* ---------------- rotas ---------------- */
function route() {
  const p = new URLSearchParams(location.search);
  const c = (p.get('comparar') || '').split('-');
  if (c.length === 2 && c.every(modelById)) { openCompare(c[0], c[1], { push: false }); return; }
  const exp = +p.get('experiencia');
  if (state.view !== 'lab') showLab(false);
  if (EXPERIMENTS.some((x) => x.id === exp)) { startExperiment(exp, { push: false }); return; }
  showModel(modelById(p.get('modelo')) ? p.get('modelo') : (state.id || 'dalton'), { push: false });
}
cena.setActive(true);
state.id = null;
route();
addEventListener('popstate', route);

/* ganchos para os testes automáticos */
window.__ma = { state, cena, cmp, showModel, startExperiment, openCompare, transition };
