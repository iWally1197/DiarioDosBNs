/* Diário dos BNs — Laboratório de Pilhas: interface (etapas 1 e 2 — bancada, simulação no tempo, microscópico).
   Química em quimica/ (testada no Node), desenho em render/. Esta página só liga controles, simulação, cena e textos.
   Endereço: ?e1=Zn&e2=Cu&c1=1&c2=1&a1=sulfato&a2=sulfato&ponte=KNO3&T=25&R=10&modo=micro */
import { METAIS, ORDEM_METAIS, ANIONS, PONTES, ORDEM_PONTES, VOLUME_L, anionsPossiveis, sal, C_MIN, C_MAX } from './quimica/dados.js?v=pilhas-20261217-2';
import { analisarPilha, compatibilidade, fmt, fmtC } from './quimica/pilha.js?v=pilhas-20261217-2';
import { criarSimulacao } from './quimica/simulacao.js?v=pilhas-20261217-2';
import { ficha, fmtV } from './quimica/textos.js?v=pilhas-20261217-2';
import { Bancada } from './render/bancada.js?v=pilhas-20261217-2';
import { desenharGrafico, desenharSerie, desenharPares, unidadeTempo } from './render/graficos.js?v=pilhas-20261217-2';

export const VERSAO = 'pilhas-20261217-2';
const $ = (id) => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const cssCor = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
const NOMES_PECA = {
  eletrodo1: 'Eletrodo 1', eletrodo2: 'Eletrodo 2', solucao1: 'Solução 1', solucao2: 'Solução 2', ponte: 'Ponte salina', fio1: 'Fio do eletrodo 1', fio2: 'Fio do eletrodo 2', voltimetro: 'Voltímetro', carga: 'Carga e interruptor',
  'processo-oxidacao': 'Oxidação no ânodo', 'processo-reducao': 'Redução no cátodo', 'processo-eletrons': 'Elétrons no fio', 'processo-ponte': 'Íons da ponte salina', 'processo-solucao1': 'Íons da solução 1', 'processo-solucao2': 'Íons da solução 2'
};
const fmtR = (R) => (R >= 1000 ? `${fmt(R / 1000, R >= 10000 ? 0 : 1)} kΩ` : `${fmt(R, R < 10 ? 1 : 0)} Ω`);
const fmtI = (i) => (i >= 1e-3 ? `${fmt(i * 1e3, 2)} mA` : i > 0 ? `${fmt(i * 1e6, 1)} µA` : '0');
const fmtCv = (c) => (c >= 0.001 ? fmtC(c) : c > 0 ? c.toExponential(1).replace('.', ',').replace('e-', '·10⁻') : '0');
function fmtT(t) {
  if (t < 60) return `${fmt(t, 0)} s`;
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60);
  if (t >= 3.156e7) return `${fmt(t / 3.156e7, 2)} anos`;
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
}

/* ---------- estado ---------- */
const DANIELL = { e1: { metal: 'Zn', anion: 'sulfato', c: 1 }, e2: { metal: 'Cu', anion: 'sulfato', c: 1 }, ponte: 'KNO3', T: 25, invertido: false };
const q = new URLSearchParams(location.search);
const num = (v, d) => (v != null && v !== '' && Number.isFinite(+v) ? +v : d);
const estado = {
  e1: { metal: METAIS[q.get('e1')] ? q.get('e1') : 'Zn', anion: q.get('a1') || null, c: num(q.get('c1'), 1) },
  e2: { metal: METAIS[q.get('e2')] ? q.get('e2') : 'Cu', anion: q.get('a2') || null, c: num(q.get('c2'), 1) },
  ponte: PONTES[q.get('ponte')] ? q.get('ponte') : 'KNO3', T: num(q.get('T'), 25), invertido: false,
  fluxo: false, legendas: true, peca: 'resumo', graf: 'c2',
  R: Math.min(10000, Math.max(1, num(q.get('R'), 100))), ligado: false, vel: 2592000, modo: q.get('modo') === 'micro' ? 'micro' : 'macro'
};
for (const k of ['e1', 'e2']) {
  const e = estado[k];
  if (!anionsPossiveis(e.metal).includes(e.anion)) e.anion = METAIS[e.metal].solucao.padrao;
  e.c = Math.min(C_MAX, Math.max(C_MIN, e.c));
}
estado.T = Math.min(80, Math.max(0, estado.T));
const cfg = () => ({ e1: { ...estado.e1 }, e2: { ...estado.e2 }, ponte: estado.ponte, T: estado.T, invertido: estado.invertido });

/* simulação no tempo: recriada quando a montagem muda; interruptor, carga e cabos só ajustam */
let sim = criarSimulacao(cfg(), { R: estado.R, ligado: estado.ligado });
let st = sim.estado(), res = st.resultado;
const relogio = { rodando: false, raf: 0, ultimo: 0, ultimaUI: 0 };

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
const estadoCena = () => ({ resultado: res, simulacao: { ...st, rodando: relogio.rodando }, fluxo: estado.fluxo, legendas: estado.legendas });
if (!bancada.ok) $('pl-nogl').hidden = false;
else { bancada.montar(estadoCena(), estado.modo); bancada.setActive(true); }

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
    montarMetais(k); montarAnion(k); novaMontagem(); selecionar(`eletrodo${k}`);
  });
}
function montarAnion(k) {
  const s = $(`pl-anion${k}`), e = estado[`e${k}`];
  s.replaceChildren(...anionsPossiveis(e.metal).map((a) => { const o = el('option', null, `${ANIONS[a].nome} — ${sal(e.metal, a).formula}`); o.value = a; o.selected = a === e.anion; return o; }));
  s.disabled = anionsPossiveis(e.metal).length < 2;
  s.title = s.disabled ? 'Só o nitrato deste metal é bem solúvel.' : '';
  $(`pl-c${k}-rot`).textContent = `Concentração de ${sal(e.metal, e.anion).cation.formula}`;
}
function montarPontes() {
  botoesRadio($('pl-ponte'), ORDEM_PONTES.map((id) => {
    const ok = [estado.e1, estado.e2].every((e) => compatibilidade(id, e).ok);
    return {
      valor: id, cls: `pl-ponte-op${ok ? '' : ' is-ruim'}`, rotulo: `${PONTES[id].nome}${ok ? '' : ' (incompatível com estas soluções)'}`,
      montar: (b) => b.append(el('b', null, PONTES[id].formula), el('small', null, ok ? PONTES[id].nome : 'forma precipitado'))
    };
  }), estado.ponte, (id) => { estado.ponte = id; novaMontagem(); selecionar('ponte'); });
}
const cLog = (k) => $(`pl-c${k}`);
function sincronizarFaixas() {
  for (const k of [1, 2]) { cLog(k).value = String(Math.log10(estado[`e${k}`].c)); $(`pl-c${k}-out`).textContent = `${fmtC(estado[`e${k}`].c)} mol/L`; }
  $('pl-T').value = String(estado.T); $('pl-T-out').textContent = `${fmt(estado.T, 0)} °C`;
  $('pl-R').value = String(Math.log10(estado.R)); $('pl-R-out').textContent = fmtR(estado.R);
  $('pl-ligado').checked = estado.ligado;
  $('pl-inverter').setAttribute('aria-pressed', String(estado.invertido));
}
for (const k of [1, 2]) {
  cLog(k).addEventListener('input', () => {
    const lg = +cLog(k).value, c = Math.abs(lg) < 1e-9 ? 1 : +(10 ** lg).toPrecision(2);
    estado[`e${k}`].c = Math.min(C_MAX, Math.max(C_MIN, c)); novaMontagem();
  });
  cLog(k).addEventListener('change', () => { if (estado.peca === 'resumo' || estado.peca.startsWith('solucao')) selecionar(`solucao${k}`); });
  $(`pl-anion${k}`).addEventListener('change', (ev) => { estado[`e${k}`].anion = ev.target.value; montarAnion(k); novaMontagem(); selecionar(`solucao${k}`); });
}
$('pl-T').addEventListener('input', () => { estado.T = +$('pl-T').value; novaMontagem(); });
$('pl-inverter').addEventListener('click', () => { estado.invertido = !estado.invertido; sim.ajustar({ invertido: estado.invertido }); atualizar(); selecionar('voltimetro'); });
$('pl-padrao').addEventListener('click', () => { estado.e1.c = 1; estado.e2.c = 1; estado.T = 25; novaMontagem(); selecionar('resumo'); });
$('pl-daniell').addEventListener('click', () => {
  Object.assign(estado, structuredClone(DANIELL));
  montarMetais(1); montarMetais(2); montarAnion(1); montarAnion(2); novaMontagem(); selecionar('resumo'); bancada.vista?.('perspectiva');
});
$('pl-fluxo').addEventListener('change', (e) => { estado.fluxo = e.target.checked; bancada.atualizar({ fluxo: estado.fluxo }); });
$('pl-legendas').addEventListener('change', (e) => { estado.legendas = e.target.checked; bancada.atualizar({ legendas: estado.legendas }); });

/* ---------- circuito e simulação ---------- */
$('pl-ligado').addEventListener('change', (e) => {
  estado.ligado = e.target.checked; sim.ajustar({ ligado: estado.ligado }); atualizar();
  if (estado.peca === 'resumo' || estado.peca === 'carga') selecionar('carga');
});
$('pl-R').addEventListener('input', () => { estado.R = Math.round(10 ** +$('pl-R').value * 10) / 10; sim.ajustar({ R: estado.R }); atualizar(); });
$('pl-vel').addEventListener('change', (e) => { estado.vel = +e.target.value; });
$('pl-iniciar').addEventListener('click', () => {
  if (st.fim) { sim.reiniciar(); }
  if (!estado.ligado) avisoRapido('O interruptor está aberto: o tempo passa, mas sem corrente nada muda. Feche o interruptor para a pilha funcionar.');
  rodar(true);
});
$('pl-pausar').addEventListener('click', () => rodar(false));
$('pl-reiniciar').addEventListener('click', () => { rodar(false); sim.reiniciar(); atualizar(); });
function rodar(sim2) {
  relogio.rodando = sim2;
  $('pl-iniciar').disabled = sim2; $('pl-pausar').disabled = !sim2;
  $('pl-iniciar').textContent = st.t > 0 && !st.fim ? 'Continuar' : 'Iniciar';
  bancada.setPlaying(true);
  if (sim2) { relogio.ultimo = performance.now(); cancelAnimationFrame(relogio.raf); relogio.raf = requestAnimationFrame(laco); }
  atualizar();
}
function laco(agora) {
  if (!relogio.rodando) return;
  const dt = Math.min((agora - relogio.ultimo) / 1000, 0.1);
  relogio.ultimo = agora;
  sim.avancar(dt * estado.vel);
  st = sim.estado(); res = st.resultado;
  bancada.atualizar({ resultado: res, simulacao: { ...st, rodando: true } });
  if (agora - relogio.ultimaUI > 120) { relogio.ultimaUI = agora; atualizar({ leve: true }); }
  if (st.fim) { rodar(false); atualizar(); return; }
  relogio.raf = requestAnimationFrame(laco);
}
function novaMontagem() {
  const rodava = relogio.rodando;
  rodar(false);
  sim = criarSimulacao(cfg(), { R: estado.R, ligado: estado.ligado });
  atualizar();
  if (rodava) avisoRapido('A montagem mudou: a simulação voltou ao início (t = 0).');
}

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
  desenharFicha(ficha(estado.peca, res, st));
  bancada.atualizar({ selecionado: parteCena });
  if (estado.peca.startsWith('fio') && !estado.fluxo && res.anodo) { estado.fluxo = true; $('pl-fluxo').checked = true; bancada.atualizar({ fluxo: true }); }
  if (daCena) {
    abrirPainel('dir');
    if (estado.peca === 'voltimetro' && bancada.model?.layout) { const L = bancada.model.layout(); bancada.focar([L.x0, 5.5, -8], bancada.fitDist * 0.55); }
  }
}
for (const b of document.querySelectorAll('.pl-pecas .pl-peca')) b.addEventListener('click', () => selecionar(b.dataset.peca));

/* ---------- gráficos ---------- */
const NOTAS = {
  c1: 'Curva calculada pela equação de Nernst variando só a concentração da solução 1 (no estado atual da simulação). Cada fator 10 muda a leitura em 0,0592/z V a 25 °C.',
  c2: 'Curva calculada pela equação de Nernst variando só a concentração da solução 2. Cada fator 10 muda a leitura em 0,0592/z V a 25 °C.',
  T: 'Curva calculada variando só a temperatura. Com Q = 1 a curva é horizontal neste modelo, porque E° é tomado a 25 °C.',
  Et: 'Dados gerados pela simulação: força eletromotriz E (Nernst) e tensão nos terminais U = E − I·r, lida pelo voltímetro. Não são medições.',
  It: 'Dados gerados pela simulação: I = E/(R + r). A corrente cai junto com E, à medida que os reagentes se consomem.',
  ct: 'Dados gerados pela simulação (lei de Faraday): os íons do ânodo aumentam e os do cátodo diminuem, na proporção da reação global.',
  pares: 'E°pilha calculado com o metal do eletrodo 1 de um lado e cada metal do outro (condições-padrão). Barra dourada: o par atual. Valor negativo: o eletrodo 1 seria o cátodo.'
};
function grafico() {
  for (const b of document.querySelectorAll('.pl-graf-tipo .pl-peca')) b.setAttribute('aria-pressed', String(b.dataset.graf === estado.graf));
  const cv = $('pl-grafico'), g = estado.graf;
  let rot = '';
  if (g === 'Et') { desenharSerie(cv, sim.historico, [{ chave: 'E', nome: 'E (fem)' }, { chave: 'U', nome: 'U (voltímetro)' }], 'Tensão (V)'); rot = 'tensão em função do tempo'; }
  else if (g === 'It') { desenharSerie(cv, sim.historico, [{ chave: 'I', nome: 'I (mA)', k: 1000 }], 'Corrente (mA)'); rot = 'corrente em função do tempo'; }
  else if (g === 'ct') { desenharSerie(cv, sim.historico, [{ chave: 'c1', nome: `[${res.sais[1].cation.formula}] sol. 1` }, { chave: 'c2', nome: `[${res.sais[2].cation.formula}] sol. 2` }], 'Concentração (mol/L)'); rot = 'concentrações em função do tempo'; }
  else if (g === 'pares') {
    const m1 = estado.e1.metal;
    desenharPares(cv, ORDEM_METAIS.map((m) => ({ rotulo: m, E0: METAIS[m].E0 - METAIS[m1].E0, atual: m === estado.e2.metal })));
    rot = `E°pilha de ${m1} com cada metal`;
  } else {
    const d = desenharGrafico(cv, g, sim.config());
    if (d) rot = `leitura de ${fmt(d.pontos[0].y, 3)} V a ${fmt(d.pontos[d.pontos.length - 1].y, 3)} V; agora ${fmt(d.atual.y, 3)} V`;
  }
  $('pl-graf-nota').textContent = NOTAS[g];
  cv.setAttribute('aria-label', `Gráfico: ${rot}.`);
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
function dadosSimulacao() {
  const itens = [
    ['Tempo simulado', fmtT(st.t)], ['Interruptor', st.ligado ? `fechado · R = ${fmtR(st.R)}` : 'aberto'],
    ['E (fem)', fmtV(st.E, 3)], ['U (voltímetro)', fmtV(st.leitura, 3)], ['Corrente', fmtI(st.I)], ['Carga que passou', `${fmt(st.carga, st.carga < 10 ? 2 : 0)} C`],
    [`[${res.sais[1].cation.formula}] sol. 1`, `${fmtCv(st.c1)} mol/L`], [`[${res.sais[2].cation.formula}] sol. 2`, `${fmtCv(st.c2)} mol/L`]
  ];
  if (res.anodo) {
    const A = res.entrada[`e${res.anodo}`].metal, C = res.entrada[`e${res.catodo}`].metal;
    itens.push([`Ânodo (${A}) perdeu`, `${fmt(st.perdaAnodo * 100, 1)} % da parte mergulhada`], [`Cátodo (${C}) ganhou`, `${fmt(st.ganhoCatodo * 100, 1)} % de massa`]);
  }
  $('pl-simdados').replaceChildren(...itens.map(([k, v]) => { const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); return d; }));
  const fim = $('pl-fim'); fim.hidden = !st.fim; if (st.fim) fim.textContent = st.fim.texto;
  $('pl-relogio-t').textContent = `t = ${fmtT(st.t)}`;
  $('pl-relogio-i').textContent = st.ligado ? `circuito fechado · I = ${fmtI(st.I)} · U = ${fmtV(st.leitura, 3)}` : 'interruptor aberto · I = 0';
  $('pl-relogio').classList.toggle('is-ligado', !!st.ligado);
}
function atualizar({ leve = false } = {}) {
  st = sim.estado(); res = st.resultado;
  const leitura = $('pl-leitura');
  $('pl-leitura-v').textContent = `${st.leitura < 0 ? '−' : st.leitura > 0 ? '+' : ''}${fmt(Math.abs(st.leitura), 3)} V`;
  leitura.classList.toggle('is-duvida', !res.confiavel);
  dadosSimulacao();
  if (!leve) { sincronizarFaixas(); montarPontes(); mostrarAvisoPermanente(); }
  desenharFicha(ficha(estado.peca, res, st));
  bancada.atualizar(estadoCena());
  grafico();
  if (leve) return;
  const A = res.anodo ? METAIS[res.entrada[`e${res.anodo}`].metal].nome.toLowerCase() : null, C = res.catodo ? METAIS[res.entrada[`e${res.catodo}`].metal].nome.toLowerCase() : null;
  $('pl-resumo-sr').textContent = A ? `Pilha com ânodo de ${A} e cátodo de ${C}. Leitura calculada: ${fmtV(st.leitura, 3)}.` : `Sem diferença de potencial. Leitura: ${fmtV(st.leitura, 3)}.`;
  // grava a montagem no endereço sem apagar outros parâmetros (ex.: ?tutorial=1)
  const u = new URL(location.href);
  for (const [k, v] of Object.entries({ e1: estado.e1.metal, e2: estado.e2.metal, c1: estado.e1.c, c2: estado.e2.c, a1: estado.e1.anion, a2: estado.e2.anion, ponte: estado.ponte, T: estado.T, R: estado.R })) u.searchParams.set(k, String(v));
  history.replaceState(null, '', u);
}

/* ---------- modo: bancada × microscópico ---------- */
function mudarModo(modo) {
  estado.modo = modo;
  for (const b of document.querySelectorAll('[data-modo]')) b.setAttribute('aria-pressed', String(b.dataset.modo === modo));
  for (const b of document.querySelectorAll('[data-vista]')) b.disabled = modo === 'micro';
  $('pl-dica-3d').textContent = modo === 'micro'
    ? 'Visão microscópica (esquema fora de escala): clique na interface de um eletrodo, numa solução, na ponte ou no fio para ver o processo e a equação. Cada esfera de íon representa uma quantidade fixa de matéria.'
    : 'Clique num eletrodo, num béquer, na ponte salina, num fio, no voltímetro ou na carga para ver as informações ao lado.';
  bancada.montar(estadoCena(), modo);
  bancada.atualizar({ selecionado: null });
  if (estado.peca !== 'resumo' && !NOMES_PECA[estado.peca]) selecionar('resumo');
}
for (const b of document.querySelectorAll('[data-modo]')) b.addEventListener('click', () => mudarModo(b.dataset.modo));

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
document.addEventListener('visibilitychange', () => { if (document.hidden && relogio.rodando) rodar(false); });

/* ---------- início ---------- */
montarMetais(1); montarMetais(2); montarAnion(1); montarAnion(2);
$('pl-fluxo').checked = estado.fluxo;
$('pl-vel').value = String(estado.vel);
atualizar();
if (estado.modo === 'micro') mudarModo('micro');
selecionar('resumo');

/* ponte para testes automáticos e para o tutorial */
window.__pilhas = { versao: VERSAO, estado, resultado: () => res, simulacao: () => sim, estadoSim: () => st, bancada, selecionar, atualizar, mudarModo, rodar, VOLUME_L };
