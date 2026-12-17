/* Diário dos BNs — Laboratório de Pilhas: interface (etapa 1 — bancada e pilha de Daniell).
   Química em quimica/ (testada no Node), desenho em render/. Esta página só liga controles, cena e textos.
   Endereço: ?e1=Zn&e2=Cu&c1=1&c2=1&a1=sulfato&a2=sulfato&ponte=KNO3&T=25 */
import { METAIS, ORDEM_METAIS, ANIONS, PONTES, ORDEM_PONTES, anionsPossiveis, sal, C_MIN, C_MAX } from './quimica/dados.js?v=pilhas-20261217-1';
import { analisarPilha, compatibilidade, fmt, fmtC } from './quimica/pilha.js?v=pilhas-20261217-1';
import { ficha, fmtV } from './quimica/textos.js?v=pilhas-20261217-1';
import { Bancada } from './render/bancada.js?v=pilhas-20261217-1';
import { desenharGrafico } from './render/graficos.js?v=pilhas-20261217-1';

export const VERSAO = 'pilhas-20261217-1';
const $ = (id) => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const cssCor = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
const NOMES_PECA = { eletrodo1: 'Eletrodo 1', eletrodo2: 'Eletrodo 2', solucao1: 'Solução 1', solucao2: 'Solução 2', ponte: 'Ponte salina', fio1: 'Fio do eletrodo 1', fio2: 'Fio do eletrodo 2', voltimetro: 'Voltímetro' };

/* ---------- estado ---------- */
const DANIELL = { e1: { metal: 'Zn', anion: 'sulfato', c: 1 }, e2: { metal: 'Cu', anion: 'sulfato', c: 1 }, ponte: 'KNO3', T: 25, invertido: false };
const q = new URLSearchParams(location.search);
const num = (v, d) => (v != null && v !== '' && Number.isFinite(+v) ? +v : d);
const estado = {
  e1: { metal: METAIS[q.get('e1')] ? q.get('e1') : 'Zn', anion: q.get('a1') || null, c: num(q.get('c1'), 1) },
  e2: { metal: METAIS[q.get('e2')] ? q.get('e2') : 'Cu', anion: q.get('a2') || null, c: num(q.get('c2'), 1) },
  ponte: PONTES[q.get('ponte')] ? q.get('ponte') : 'KNO3', T: num(q.get('T'), 25), invertido: false,
  fluxo: false, legendas: true, peca: 'resumo', graf: 'c2'
};
for (const k of ['e1', 'e2']) {
  const e = estado[k];
  if (!anionsPossiveis(e.metal).includes(e.anion)) e.anion = METAIS[e.metal].solucao.padrao;
  e.c = Math.min(C_MAX, Math.max(C_MIN, e.c));
}
estado.T = Math.min(80, Math.max(0, estado.T));
const cfg = () => ({ e1: { ...estado.e1 }, e2: { ...estado.e2 }, ponte: estado.ponte, T: estado.T, invertido: estado.invertido });
let res = analisarPilha(cfg());

/* ---------- cena ---------- */
const canvas = $('pl-canvas'), tip = $('pl-tip');
const bancada = new Bancada(canvas, {
  labels: $('pl-labels'),
  onPick: (h) => { if (h?.parte) selecionar(h.parte, { daCena: true }); },
  onHover: (h) => {
    if (!h) { tip.hidden = true; return; }
    const r = $('pl-palco').getBoundingClientRect();
    tip.textContent = NOMES_PECA[h.parte] || '';
    tip.hidden = !tip.textContent;
    tip.style.transform = `translate(${h.x - r.left + 14}px, ${h.y - r.top + 12}px)`;
  }
});
if (!bancada.ok) $('pl-nogl').hidden = false;
else { bancada.montar({ resultado: res, fluxo: estado.fluxo, legendas: estado.legendas }); bancada.setActive(true); }

/* ---------- seletores ---------- */
function botoesRadio(box, itens, atual, aoEscolher) {
  box.replaceChildren();
  for (const it of itens) {
    const b = el('button', it.cls);
    b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.valor = it.valor;
    b.setAttribute('aria-checked', String(it.valor === atual)); b.tabIndex = it.valor === atual ? 0 : -1;
    b.setAttribute('aria-label', it.rotulo);
    it.montar(b);
    b.addEventListener('click', () => aoEscolher(it.valor));
    b.addEventListener('keydown', (e) => {
      const lista = [...box.querySelectorAll('[role="radio"]')], i = lista.indexOf(b);
      const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!passo) return;
      e.preventDefault();
      const prox = lista[(i + passo + lista.length) % lista.length];
      prox.focus(); prox.click();
    });
    box.append(b);
  }
}
function montarMetais(k) {
  const chave = `e${k}`;
  botoesRadio($(`pl-metal${k}`), ORDEM_METAIS.map((s) => ({
    valor: s, cls: 'pl-metal', rotulo: `${METAIS[s].nome}, E° ${fmtV(METAIS[s].E0)}`,
    montar: (b) => { b.style.setProperty('--metal', cssCor(METAIS[s].cor3d)); b.append(el('b', null, s), el('i'), el('small', null, fmtV(METAIS[s].E0).replace(' V', ''))); b.title = `${METAIS[s].nome}: E° = ${fmtV(METAIS[s].E0)}`; }
  })), estado[chave].metal, (s) => {
    const e = estado[chave];
    if (e.metal === s) return;
    e.metal = s;
    if (!anionsPossiveis(s).includes(e.anion)) {
      const antigo = ANIONS[e.anion].nome; e.anion = METAIS[s].solucao.padrao;
      avisoRapido(`${METAIS[s].nome}: o ${antigo} não serve (sal insolúvel ou pouco solúvel); a solução ${k} passou a ${ANIONS[e.anion].nome}.`);
    }
    montarMetais(k); montarAnion(k); atualizar(); selecionar(`eletrodo${k}`);
  });
}
function montarAnion(k) {
  const s = $(`pl-anion${k}`), e = estado[`e${k}`];
  s.replaceChildren(...anionsPossiveis(e.metal).map((a) => { const o = el('option', null, `${ANIONS[a].nome} — ${sal(e.metal, a).formula}`); o.value = a; o.selected = a === e.anion; return o; }));
  s.disabled = anionsPossiveis(e.metal).length < 2;
  s.title = s.disabled ? 'Só o nitrato deste metal é bem solúvel.' : '';
}
function montarPontes() {
  botoesRadio($('pl-ponte'), ORDEM_PONTES.map((id) => {
    const ok = [estado.e1, estado.e2].every((e) => compatibilidade(id, e).ok);
    return {
      valor: id, cls: `pl-ponte-op${ok ? '' : ' is-ruim'}`, rotulo: `${PONTES[id].nome}${ok ? '' : ' (incompatível com estas soluções)'}`,
      montar: (b) => b.append(el('b', null, PONTES[id].formula), el('small', null, ok ? PONTES[id].nome : 'forma precipitado'))
    };
  }), estado.ponte, (id) => { estado.ponte = id; atualizar(); selecionar('ponte'); });
}
const cLog = (k) => $(`pl-c${k}`);
function sincronizarFaixas() {
  for (const k of [1, 2]) { cLog(k).value = String(Math.log10(estado[`e${k}`].c)); $(`pl-c${k}-out`).textContent = `${fmtC(estado[`e${k}`].c)} mol/L`; }
  $('pl-T').value = String(estado.T); $('pl-T-out').textContent = `${fmt(estado.T, 0)} °C`;
  $('pl-inverter').setAttribute('aria-pressed', String(estado.invertido));
}
for (const k of [1, 2]) {
  cLog(k).addEventListener('input', () => {
    const lg = +cLog(k).value, c = Math.abs(lg) < 1e-9 ? 1 : +(10 ** lg).toPrecision(2);
    estado[`e${k}`].c = Math.min(C_MAX, Math.max(C_MIN, c)); atualizar();
  });
  cLog(k).addEventListener('change', () => { if (estado.peca === 'resumo' || estado.peca.startsWith('solucao')) selecionar(`solucao${k}`); });
  $(`pl-anion${k}`).addEventListener('change', (ev) => { estado[`e${k}`].anion = ev.target.value; atualizar(); selecionar(`solucao${k}`); });
}
$('pl-T').addEventListener('input', () => { estado.T = +$('pl-T').value; atualizar(); });
$('pl-inverter').addEventListener('click', () => { estado.invertido = !estado.invertido; atualizar(); selecionar('voltimetro'); });
$('pl-padrao').addEventListener('click', () => { estado.e1.c = 1; estado.e2.c = 1; estado.T = 25; atualizar(); selecionar('resumo'); });
$('pl-daniell').addEventListener('click', () => {
  Object.assign(estado, structuredClone(DANIELL));
  montarMetais(1); montarMetais(2); montarAnion(1); montarAnion(2); atualizar(); selecionar('resumo'); bancada.vista?.('perspectiva');
});
$('pl-fluxo').addEventListener('change', (e) => { estado.fluxo = e.target.checked; bancada.atualizar({ fluxo: estado.fluxo }); });
$('pl-legendas').addEventListener('change', (e) => { estado.legendas = e.target.checked; bancada.atualizar({ legendas: estado.legendas }); });

/* ---------- fichas ---------- */
function desenharFicha(f) {
  const box = $('pl-ficha'), out = [el('h3', null, f.titulo)];
  if (f.subtitulo) out.push(el('p', 'pl-ficha-sub', f.subtitulo));
  for (const b of f.blocos) {
    if (b.tipo === 'dl') { const dl = el('dl'); for (const [k, v] of b.itens) { const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); dl.append(d); } out.push(dl); }
    else if (b.tipo === 'p') out.push(el('p', null, b.texto));
    else if (b.tipo === 'eq') { const fig = el('figure', 'pl-eq'); fig.append(el('code', null, b.texto)); if (b.legenda) fig.append(el('figcaption', null, b.legenda)); out.push(fig); }
    else if (b.tipo === 'lista' || b.tipo === 'passos') { const l = el(b.tipo === 'passos' ? 'ol' : 'ul'); for (const t of b.itens) l.append(el('li', null, t)); out.push(l); }
    else if (b.tipo === 'aviso') { const d = el('div', `pl-av is-${b.nivel}`); d.setAttribute('role', b.nivel === 'incompativel' ? 'alert' : 'note'); d.append(el('b', null, b.titulo), el('span', null, b.texto)); if (b.equacao) d.append(el('code', null, b.equacao)); out.push(d); }
  }
  box.replaceChildren(...out);
}
function selecionar(peca, { daCena = false } = {}) {
  estado.peca = peca || 'resumo';
  const parteCena = estado.peca === 'resumo' ? null : estado.peca;
  for (const b of document.querySelectorAll('.pl-pecas .pl-peca')) {
    const alvo = b.dataset.peca;
    b.setAttribute('aria-pressed', String(alvo === estado.peca || (alvo === 'fio1' && estado.peca === 'fio2')));
  }
  desenharFicha(ficha(estado.peca, res));
  bancada.atualizar({ selecionado: parteCena });
  if (estado.peca.startsWith('fio') && !estado.fluxo && res.anodo) { estado.fluxo = true; $('pl-fluxo').checked = true; bancada.atualizar({ fluxo: true }); }
  if (daCena) {
    abrirPainel('dir');
    if (estado.peca === 'voltimetro' && bancada.model) { const L = bancada.model.layout(); bancada.focar([L.x0, 5.5, -8], bancada.fitDist * 0.55); }
  }
}
for (const b of document.querySelectorAll('.pl-pecas .pl-peca')) b.addEventListener('click', () => selecionar(b.dataset.peca));

/* ---------- gráfico de Nernst ---------- */
const NOTAS = {
  c1: 'Curva calculada pela equação de Nernst variando só a concentração da solução 1 (o resto fica como está). Cada fator 10 muda a leitura em 0,0592/z V a 25 °C.',
  c2: 'Curva calculada pela equação de Nernst variando só a concentração da solução 2. Cada fator 10 muda a leitura em 0,0592/z V a 25 °C.',
  T: 'Curva calculada variando só a temperatura. Com Q = 1 (concentrações que se compensam) a curva é horizontal neste modelo, porque E° é tomado a 25 °C.'
};
function grafico() {
  for (const b of document.querySelectorAll('.pl-graf-tipo .pl-peca')) b.setAttribute('aria-pressed', String(b.dataset.graf === estado.graf));
  const d = desenharGrafico($('pl-grafico'), estado.graf, cfg());
  $('pl-graf-nota').textContent = NOTAS[estado.graf];
  if (d) $('pl-grafico').setAttribute('aria-label', `Gráfico calculado: leitura do voltímetro de ${fmt(d.pontos[0].y, 3)} V a ${fmt(d.pontos[d.pontos.length - 1].y, 3)} V; agora ${fmt(d.atual.y, 3)} V.`);
}
for (const b of document.querySelectorAll('.pl-graf-tipo .pl-peca')) b.addEventListener('click', () => { estado.graf = b.dataset.graf; grafico(); });

/* ---------- atualização geral ---------- */
let avisoTimer = 0;
function avisoRapido(texto) {
  const a = $('pl-aviso'); a.textContent = texto; a.hidden = false; a.classList.add('is-rapido');
  clearTimeout(avisoTimer); avisoTimer = setTimeout(() => { a.classList.remove('is-rapido'); mostrarAvisoPermanente(); }, 5000);
}
function mostrarAvisoPermanente() {
  const a = $('pl-aviso');
  if (a.classList.contains('is-rapido')) return;
  const inc = res.avisos.find((x) => x.nivel === 'incompativel');
  a.hidden = !inc;
  if (inc) a.textContent = `${inc.titulo}: ${inc.equacao}. A leitura deixa de ser confiável — clique na ponte salina para ver o motivo.`;
}
function atualizar() {
  res = analisarPilha(cfg());
  sincronizarFaixas();
  montarPontes();
  const leitura = $('pl-leitura');
  $('pl-leitura-v').textContent = `${res.leituraV < 0 ? '−' : res.leituraV > 0 ? '+' : ''}${fmt(Math.abs(res.leituraV), 3)} V`;
  leitura.classList.toggle('is-duvida', !res.confiavel);
  mostrarAvisoPermanente();
  desenharFicha(ficha(estado.peca, res));
  bancada.atualizar({ resultado: res });
  grafico();
  const A = res.anodo ? METAIS[res.entrada[`e${res.anodo}`].metal].nome.toLowerCase() : null, C = res.catodo ? METAIS[res.entrada[`e${res.catodo}`].metal].nome.toLowerCase() : null;
  $('pl-resumo-sr').textContent = A ? `Pilha com ânodo de ${A} e cátodo de ${C}. Leitura calculada: ${fmtV(res.leituraV, 3)}.` : `Sem diferença de potencial. Leitura: ${fmtV(res.leituraV, 3)}.`;
  // grava a montagem no endereço sem apagar outros parâmetros (ex.: ?tutorial=1)
  const u = new URL(location.href);
  for (const [k, v] of Object.entries({ e1: estado.e1.metal, e2: estado.e2.metal, c1: estado.e1.c, c2: estado.e2.c, a1: estado.e1.anion, a2: estado.e2.anion, ponte: estado.ponte, T: estado.T })) u.searchParams.set(k, String(v));
  history.replaceState(null, '', u);
}

/* ---------- painéis recolhíveis ---------- */
const grade = $('pl-grade');
function abrirPainel(lado, abrir = true) {
  grade.dataset[lado] = abrir ? 'aberto' : 'fechado';
  $(`pl-alt-${lado}`).setAttribute('aria-expanded', String(abrir));
  dispatchEvent(new Event('resize'));
  requestAnimationFrame(grafico);
}
for (const b of document.querySelectorAll('[data-recolher]')) b.addEventListener('click', () => { abrirPainel(b.dataset.recolher, false); document.querySelector(`[data-reabrir="${b.dataset.recolher}"]`).focus(); });
for (const b of document.querySelectorAll('[data-reabrir]')) b.addEventListener('click', () => abrirPainel(b.dataset.reabrir, true));
for (const lado of ['esq', 'dir']) $(`pl-alt-${lado}`).addEventListener('click', () => abrirPainel(lado, grade.dataset[lado] !== 'aberto'));

/* ---------- câmera e tela cheia ---------- */
for (const b of document.querySelectorAll('[data-vista]')) b.addEventListener('click', () => bancada.vista(b.dataset.vista));
$('pl-mais').addEventListener('click', () => bancada.zoomBy(0.85));
$('pl-menos').addEventListener('click', () => bancada.zoomBy(1.18));
$('pl-centro').addEventListener('click', () => bancada.resetView());
const lab = $('pl-lab');
$('pl-tela').addEventListener('click', async () => {
  const cheio = document.fullscreenElement === lab || lab.classList.contains('is-tela-cheia');
  if (cheio) { if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); lab.classList.remove('is-tela-cheia'); }
  else { try { await lab.requestFullscreen(); } catch { lab.classList.add('is-tela-cheia'); } }
  $('pl-tela').setAttribute('aria-pressed', String(!cheio));
  setTimeout(() => { dispatchEvent(new Event('resize')); grafico(); }, 60);
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { lab.classList.remove('is-tela-cheia'); $('pl-tela').setAttribute('aria-pressed', 'false'); } });
let rz = 0;
addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(grafico); });

/* ---------- início ---------- */
montarMetais(1); montarMetais(2); montarAnion(1); montarAnion(2);
$('pl-fluxo').checked = estado.fluxo;
atualizar();
selecionar('resumo');

/* ponte para testes automáticos e para o tutorial */
window.__pilhas = { versao: VERSAO, estado, resultado: () => res, bancada, selecionar, atualizar, montarMetais, montarAnion };
