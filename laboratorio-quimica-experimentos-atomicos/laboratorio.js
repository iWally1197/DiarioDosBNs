/* Diário dos BNs — Laboratório de Experimentos Atômicos: a página.
   Quatro estações independentes (Thomson, Millikan, Rutherford, Bohr), cada uma num módulo de ./estacoes/.
   O painel é montado a partir do que a estação informa: controles, leituras, gráfico, tabela e área extra.
   Estado na URL: ?experimento=thomson|millikan|rutherford|bohr */
import { Bancada, VERSION } from './palco.js?v=atomicos-20261230-1';
import { ESTACOES, estacao } from './dados.js?v=atomicos-20261230-1';
import { criarInterface } from './camara/interface.js?v=atomicos-20261230-1';
import { desenharGrafico } from './grafico.js?v=atomicos-20261230-1';

const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, casas = 0) => (+v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const lab = $('#xa-lab');
const state = { id: null, feitos: new Set(), playing: true };

/* ---------------- palco ---------------- */
const canvas = $('#xa-canvas');
const cena = new Bancada(canvas, {
  labels: $('#xa-labels'),
  onPick: (h) => { cena.model?.escolher?.(h); mostrarParte(h?.part); cena.selected = h?.part || null; },
  onHover: (h) => {
    const tip = $('#xa-tip'), p = h && estacao(state.id).partes[h.part];
    if (!p) { tip.hidden = true; return; }
    const r = $('#xa-palco').getBoundingClientRect();
    tip.textContent = p.title; tip.hidden = false;
    tip.style.transform = `translate(${h.x - r.left + 14}px, ${h.y - r.top + 14}px)`;
  },
  onEvent: (e) => {
    if (e.type === 'model') { marcarVista(e.id === 'rutherford' ? cena.model.vistaAtual() : ''); montarPainel(); }
    else if (e.type === 'leituras') agendar();
    else if (e.type === 'vista') marcarVista(e.vista);
    else if (e.type === 'camara') camara.atualizar();
    else if (e.type === 'controles') renderControles();
    else if (e.type === 'aviso') aviso(e.texto);
    else if (e.type === 'passo') marcarPasso(e.chave);
  }
});
/* câmara de espalhamento: ocupa a tela e traz só a sua barra; as outras vistas mantêm painel e medidas */
const camara = criarInterface($('#xa-palco'), { cena, tocar: (p) => setPlaying(p), tocando: () => state.playing, velocidade: (v) => { const r = $('#xa-vel'); r.value = v; r.dispatchEvent(new Event('input')); }, telaCheia: () => btTela.click(), vista: (v) => { cena.set('vista', v); renderControles(); renderLeituras(); } });
function marcarVista(v) {
  const antes = lab.dataset.vista; if (v) lab.dataset.vista = v; else delete lab.dataset.vista;
  document.documentElement.classList.toggle('xa-camara', v === 'camara'); camara.mostrar(v === 'camara'); $('#xa-parte').hidden = true; $('#xa-tip').hidden = true;
  if (state.id === 'rutherford' && antes) { const q = new URLSearchParams(location.search); if (v === 'camara') q.delete('vista'); else q.set('vista', v); history.replaceState(history.state, '', `${location.pathname}?${q}`); }
  requestAnimationFrame(() => { cena.resize(); cena.dirty = true; cena.kick(); });
}
if (!cena.ok) { $('#xa-nogl').hidden = false; canvas.hidden = true; }
new IntersectionObserver(([en]) => cena.setActive(en.isIntersecting)).observe(canvas);

/* ---------------- estações ---------------- */
$('#xa-estacoes').innerHTML = ESTACOES.map((e, i) => `<button type="button" role="tab" data-id="${e.id}" aria-selected="false" aria-controls="xa-lab"><span class="xa-num">${i + 1}</span><span><b>${esc(e.nome)}</b><small>${esc(e.cientista)} · ${e.ano}</small></span></button>`).join('');
$('#xa-estacoes').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) abrir(b.dataset.id, true); });
$('#xa-estacoes').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const i = ESTACOES.findIndex((x) => x.id === state.id), j = (i + (e.key === 'ArrowRight' ? 1 : -1) + ESTACOES.length) % ESTACOES.length;
  abrir(ESTACOES[j].id, true); $(`#xa-estacoes [data-id="${ESTACOES[j].id}"]`).focus();
});
function abrir(id, push) {
  const e = estacao(id);
  if (state.id === e.id) return;
  state.id = e.id; state.feitos = new Set();
  for (const b of document.querySelectorAll('#xa-estacoes [data-id]')) { b.setAttribute('aria-selected', String(b.dataset.id === e.id)); b.tabIndex = b.dataset.id === e.id ? 0 : -1; }
  lab.dataset.estacao = e.id;
  if (push) history.pushState({}, '', `${location.pathname}?experimento=${e.id}`);
  $('#xa-nome').textContent = e.nome;
  $('#xa-autor').textContent = `${e.cientista}, ${e.ano}`;
  $('#xa-resumo').textContent = e.resumo;
  $('#xa-parte').hidden = true;
  document.title = `${e.nome} (${e.cientista}) — Laboratório de Experimentos Atômicos — Diário dos BNs`;
  $('#xa-painel-corpo').classList.add('is-carregando');
  if (e.id !== 'rutherford') marcarVista('');
  cena.show(e.id, { vista: new URLSearchParams(location.search).get('vista') });
}
addEventListener('popstate', () => abrir(new URLSearchParams(location.search).get('experimento') || 'thomson', false));

/* ---------------- painel ---------------- */
function montarPainel() {
  const e = estacao(state.id), m = cena.model;
  $('#xa-painel-corpo').classList.remove('is-carregando');
  renderControles();
  const ex = $('#xa-extra');
  ex.innerHTML = m?.extraHtml?.() || ''; ex.hidden = !ex.innerHTML;
  const gs = m?.graficos?.() || [];
  $('#xa-graf-tipo').innerHTML = gs.map(([k, t]) => `<button type="button" data-g="${k}" aria-pressed="false">${esc(t)}</button>`).join('');
  $('#xa-graf-tipo').hidden = gs.length < 2;
  if (gs.length) marcarGrafico(m.estado?.().grafico || gs[0][0]);
  $('#xa-acontece').innerHTML = e.acontece.map((t) => `<li>${esc(t)}</li>`).join('');
  $('#xa-porque').textContent = e.porque;
  $('#xa-simpl').innerHTML = e.simplificacoes.map((t) => `<li>${esc(t)}</li>`).join('');
  $('#xa-roteiro').innerHTML = e.roteiro.map((p) => `<li data-chave="${p.chave}"><span class="xa-check" aria-hidden="true"></span>${esc(p.texto)}</li>`).join('');
  renderLeituras();
}
function grupoHtml(nome, itens) { return `<fieldset class="xa-grupo"><legend>${esc(nome)}</legend>${itens.join('')}</fieldset>`; }
function controleHtml(c) {
  const id = `xa-c-${c.key.replace(/[^a-z0-9]/gi, '-')}`;
  if (c.type === 'toggle') return `<label class="xa-toggle" for="${id}"><input type="checkbox" id="${id}" data-k="${c.key}" ${c.value ? 'checked' : ''}><span class="xa-sw" aria-hidden="true"></span><span>${esc(c.label)}</span></label>`;
  if (c.type === 'range') return `<div class="xa-range"><label for="${id}">${esc(c.label)}</label><output for="${id}" data-out="${c.key}">${num(c.value, c.casas || 0)}${c.unit ? ` ${c.unit}` : ''}</output><input type="range" id="${id}" data-k="${c.key}" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.value}" data-casas="${c.casas || 0}" data-unit="${esc(c.unit || '')}"${c.hint ? ` aria-describedby="${id}-h"` : ''}>${c.hint ? `<small id="${id}-h">${esc(c.hint)}</small>` : ''}</div>`;
  if (c.type === 'segmented') return `<div class="xa-seg-wrap"><span class="xa-seg-rot">${esc(c.label)}</span><div class="xa-seg" role="group" aria-label="${esc(c.label)}">${c.options.map(([v, t]) => `<button type="button" data-k="${c.key}" data-v="${esc(v)}" aria-pressed="${String(v) === String(c.value)}">${esc(t)}</button>`).join('')}</div></div>`;
  if (c.type === 'select') return `<label class="xa-select" for="${id}"><span>${esc(c.label)}</span><select id="${id}" data-k="${c.key}">${c.options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(c.value) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  if (c.type === 'button') return `<button type="button" class="xa-acao${c.destaque ? ' is-destaque' : ''}" data-acao="${c.key}"${c.disabled ? ' disabled' : ''}>${esc(c.label)}</button>`;
  return '';
}
function renderControles() {
  const m = cena.model;
  if (!m) return;
  const foco = document.activeElement?.dataset?.k || document.activeElement?.dataset?.acao;
  const grupos = new Map();
  for (const c of m.controls()) { const g = c.grupo || 'Controles'; if (!grupos.has(g)) grupos.set(g, { campos: [], botoes: [] }); (c.type === 'button' ? grupos.get(g).botoes : grupos.get(g).campos).push(controleHtml(c)); }
  $('#xa-controles').innerHTML = [...grupos].map(([g, { campos, botoes }]) => grupoHtml(g, [...campos, botoes.length ? `<div class="xa-acoes">${botoes.join('')}</div>` : ''])).join('');
  if (foco) $(`#xa-controles [data-k="${foco}"], #xa-controles [data-acao="${foco}"]`)?.focus();
}
$('#xa-controles').addEventListener('input', (e) => {
  const t = e.target;
  if (t.type === 'range') {
    const o = $(`#xa-controles [data-out="${t.dataset.k}"]`);
    if (o) o.textContent = `${num(t.value, +t.dataset.casas)}${t.dataset.unit ? ` ${t.dataset.unit}` : ''}`;
    cena.set(t.dataset.k, +t.value);
  }
});
$('#xa-controles').addEventListener('change', (e) => {
  const t = e.target;
  if (t.type === 'checkbox') cena.set(t.dataset.k, t.checked);
  else if (t.tagName === 'SELECT') { cena.set(t.dataset.k, t.value); renderControles(); }
});
$('#xa-controles').addEventListener('click', (e) => {
  const s = e.target.closest('[data-v]');
  if (s) { cena.set(s.dataset.k, s.dataset.v); renderControles(); return; }
  const a = e.target.closest('[data-acao]');
  if (a) { cena.action(a.dataset.acao); renderControles(); renderLeituras(); }
});
$('#xa-extra').addEventListener('click', (e) => { cena.model?.extraClique?.(e); cena.dirty = true; cena.kick(); });
$('#xa-extra').addEventListener('input', (e) => { cena.model?.extraClique?.(e); cena.dirty = true; cena.kick(); });

let agendado = 0;
function agendar() { if (!agendado) agendado = setTimeout(() => { agendado = 0; renderLeituras(); }, 120); }
function renderLeituras() {
  const m = cena.model;
  if (!m || lab.dataset.vista === 'camara') return;
  const L = m.leituras?.() || [];
  $('#xa-leituras').innerHTML = L.map(([k, v, nota]) => `<div class="xa-leitura"><dt>${esc(k)}</dt><dd>${esc(v)}${nota ? `<small>${esc(nota)}</small>` : ''}</dd></div>`).join('');
  $('#xa-resumo-sr').textContent = L.slice(0, 3).map(([k, v]) => `${k}: ${v}`).join('. ');
  const tb = m.tabela?.();
  const caixa = $('#xa-tabela');
  if (tb && tb.linhas.length) {
    caixa.hidden = false;
    caixa.innerHTML = `<table><thead><tr><th scope="col">#</th>${tb.colunas.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${tb.linhas.map((l, i) => `<tr><th scope="row">${i + 1}</th>${l.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>${tb.nota ? `<p class="xa-nota">${esc(tb.nota)}</p>` : ''}`;
  } else caixa.hidden = true;
  desenharGraficoAtual();
  m.extraAtualizar?.($('#xa-extra'));
}
function desenharGraficoAtual() {
  const m = cena.model, spec = m?.grafico?.();
  const box = $('#xa-grafico-card');
  box.hidden = !spec;
  if (!spec) return;
  $('#xa-graf-titulo').textContent = spec.titulo;
  desenharGrafico($('#xa-grafico'), spec);
  $('#xa-grafico').setAttribute('aria-label', `${spec.titulo}. ${spec.pontos?.length ? `${spec.pontos.length} medidas registradas.` : 'Ainda sem medidas registradas.'}`);
}
function marcarGrafico(k) {
  for (const b of document.querySelectorAll('#xa-graf-tipo [data-g]')) b.setAttribute('aria-pressed', String(b.dataset.g === k));
}
$('#xa-graf-tipo').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b) return; cena.set('grafico', b.dataset.g); marcarGrafico(b.dataset.g); desenharGraficoAtual(); });
new ResizeObserver(() => desenharGraficoAtual()).observe($('#xa-grafico'));

function marcarPasso(chave) {
  if (state.feitos.has(chave)) return;
  state.feitos.add(chave);
  const li = $(`#xa-roteiro [data-chave="${chave}"]`);
  if (li) li.classList.add('is-feito');
}
function mostrarParte(part) {
  const p = part && estacao(state.id).partes[part], box = $('#xa-parte');
  if (!p) { box.hidden = true; return; }
  $('#xa-parte-titulo').textContent = p.title; $('#xa-parte-texto').textContent = p.text; box.hidden = false;
}
$('#xa-parte-fechar').addEventListener('click', () => { $('#xa-parte').hidden = true; cena.selected = null; });
let avisoT = 0;
function aviso(t) { const a = $('#xa-aviso'); a.textContent = t; a.hidden = false; clearTimeout(avisoT); avisoT = setTimeout(() => { a.hidden = true; }, 5200); }

/* área extra (ocular do microscópio, níveis de energia, espectro): redesenhada a cada quadro */
function quadroExtra(t) {
  if (cena.model?.extraQuadro && !$('#xa-extra').hidden) cena.model.extraQuadro($('#xa-extra'), t);
  requestAnimationFrame(quadroExtra);
}
requestAnimationFrame(quadroExtra);

/* ---------------- barra do palco ---------------- */
function setPlaying(p) {
  state.playing = p; cena.setPlaying(p);
  const b = $('#xa-play');
  b.setAttribute('aria-pressed', String(p)); b.querySelector('span').textContent = p ? 'Pausar' : 'Continuar';
  b.classList.toggle('is-pausado', !p); camara.atualizar();
}
$('#xa-play').addEventListener('click', () => setPlaying(!state.playing));
$('#xa-reiniciar').addEventListener('click', () => { cena.action('reiniciar'); renderControles(); renderLeituras(); });
$('#xa-centro').addEventListener('click', () => cena.resetView());
$('#xa-mais').addEventListener('click', () => cena.zoomBy(0.8));
$('#xa-menos').addEventListener('click', () => cena.zoomBy(1.25));
$('#xa-vel').addEventListener('input', (e) => { cena.setSpeed(+e.target.value); $('#xa-vel-out').textContent = `${num(e.target.value, e.target.value % 1 ? 2 : 0)}×`; });
setPlaying(!matchMedia('(prefers-reduced-motion: reduce)').matches);

/* tela cheia (API do navegador ou só CSS) */
const btTela = $('#xa-tela');
const nativa = () => (document.fullscreenElement || document.webkitFullscreenElement) === lab;
function marcarTela(on) {
  document.documentElement.classList.toggle('xa-tela-cheia', on); lab.classList.toggle('is-tela-cheia', on);
  btTela.setAttribute('aria-pressed', String(on)); btTela.querySelector('span').textContent = on ? 'Sair da tela cheia' : 'Tela cheia';
  setTimeout(() => { cena.resize(); cena.dirty = true; cena.kick(); desenharGraficoAtual(); }, 60);
}
btTela.addEventListener('click', async () => {
  const on = !lab.classList.contains('is-tela-cheia');
  marcarTela(on);
  if (on) { const f = lab.requestFullscreen || lab.webkitRequestFullscreen; try { if (f) await f.call(lab); } catch {} }
  else if (nativa()) { try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch {} }
});
document.addEventListener('fullscreenchange', () => { if (!nativa() && lab.classList.contains('is-tela-cheia') && !document.fullscreenElement) marcarTela(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lab.classList.contains('is-tela-cheia') && !nativa()) marcarTela(false); });

/* ---------------- início ---------------- */
abrir(new URLSearchParams(location.search).get('experimento') || 'thomson', false);
window.__xa = { cena, estado: () => cena.model?.estado?.(), stats: () => cena.stats(), versao: VERSION, abrir: (id) => abrir(id, true) };
