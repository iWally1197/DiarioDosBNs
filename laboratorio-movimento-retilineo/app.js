/* Diário dos BNs — laboratório de Movimento retilíneo (MRU e MRUV).
   Fonte única dos números: modelo.js. A pista, as leituras, os gráficos e a tabela leem o mesmo estado
   no mesmo instante t. Modos: Explorar (carrinho A) e Comparar (carrinhos A e B, cada um com seu tipo
   de movimento). Desenha só quando algo muda. */
import * as M from './modelo.js?v=movimento-20261210-6';
import { Vista, FAIXA_PADRAO, FAIXA_MIN } from './vista.js?v=movimento-20261210-6';
import { Cena3D, corHex, linear, mistura } from './cena3d.js?v=movimento-20261210-6';
import { Cena2D } from './cena2d.js?v=movimento-20261210-6';
import { ControleQualidade } from '../laboratorio-3d/qualidade.js?v=lab3d-20261209-2';
import { criarGraficos } from './graficos.js?v=movimento-20261210-6';
import { criarInstrumentos, parametrosParaConfig } from './instrumentos.js?v=movimento-20261210-6';
import { criarAprendizagem } from './aprendizagem.js?v=movimento-20261210-6';

const $ = (id) => document.getElementById(id);
const raiz = document.documentElement, body = document.body;
const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches || body.matches('.a11y-motion-reduced, .a11y-motion-minimal, .a11y-stimulation-minimal');

/* ---------------- formatação (pt-BR, sinal de menos tipográfico) ---------------- */
const formatos = new Map();
export function fmt(n, casas = 2) {
  if (!formatos.has(casas)) formatos.set(casas, new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }));
  const v = Math.abs(n) < 0.5 * 10 ** -casas ? 0 : n;
  return formatos.get(casas).format(v).replace('-', '−');
}
const fmtCurto = (n) => fmt(n, Number.isInteger(Math.round(n * 100) / 100) ? 0 : Math.abs(n * 10 - Math.round(n * 10)) < 1e-9 ? 1 : 2);
const lerNumero = (txt) => { const s = String(txt).trim().replace(/\s/g, '').replace('−', '-').replace(',', '.'); return s === '' || s === '-' ? NaN : Number(s); };
const copia = (o) => JSON.parse(JSON.stringify(o));

/* ---------------- estado do experimento ---------------- */
const PADRAO = {
  carros: {
    A: { tipo: 'mru', mru: { x0: -4, v0: 2 }, mruv: { x0: -4, v0: 0, a: 1 } },
    B: { tipo: 'mruv', mru: { x0: -3, v0: 3 }, mruv: { x0: -3, v0: 0, a: 1 } } // B parte do repouso logo à frente de A: A ultrapassa e depois é ultrapassado
  },
  duracao: 10, frenagem: false, chegada: 30, sensores: [0, 10]
};
const S = {
  modo: 'explorar', editando: 'A', carros: copia(PADRAO.carros), duracao: PADRAO.duracao, frenagem: false, chegada: PADRAO.chegada,
  guiado: false, pararEm: null, sensores: PADRAO.sensores.slice(), verSensores: true, unidade: 'ms', repetir: false,
  t: 0, tocando: false, ritmo: 1, seguir: true, vetores: { v: true, a: true }
};
/** aplica uma configuração já validada (do endereço, do link ou do salvo no dispositivo) */
function carregarConfig(c) {
  for (const [id, r] of Object.entries(c.carros || {})) { S.carros[id].tipo = r.tipo; Object.assign(S.carros[id][r.tipo], r.valores); }
  if (c.modo) S.modo = c.modo;
  if (c.duracao) S.duracao = c.duracao;
  if (c.frenagem !== undefined) S.frenagem = c.frenagem;
  if (c.chegada !== undefined) S.chegada = c.chegada;
  if (c.sensores) S.sensores = c.sensores.slice();
}
try {
  const q = new URLSearchParams(location.search), m = q.get('modo');
  if (m === 'mru' || m === 'mruv') S.carros.A.tipo = m; // endereços antigos /laboratorio-mru/ e /laboratorio-mruv/
  carregarConfig(parametrosParaConfig(location.search));
} catch {}
const configAtual = () => ({ modo: S.modo, carros: copia(S.carros), duracao: S.duracao, frenagem: S.frenagem, chegada: S.chegada, sensores: S.sensores.slice() });

/* velocidade nas leituras: m/s (SI) ou km/h */
const vel = {
  fmt: (v, casas = 2) => fmt(S.unidade === 'kmh' ? M.msParaKmh(v) : v, S.unidade === 'kmh' ? Math.min(casas, 1) : casas),
  unidade: () => (S.unidade === 'kmh' ? 'km/h' : 'm/s')
};

const ids = () => (S.modo === 'comparar' ? ['A', 'B'] : ['A']);
function movel(id) { const c = S.carros[id], p = c[c.tipo]; return { id, tipo: c.tipo, x0: p.x0, v0: p.v0, a: c.tipo === 'mru' ? 0 : p.a }; }
const moveis = () => ids().map(movel);
const ed = () => S.carros[S.editando];
const opcoes = () => ({ frenagem: S.frenagem && moveis().some((m) => m.tipo === 'mruv') });
const estadoDe = (id, t = S.t) => M.estado(movel(id), t, opcoes());

let ext = null, enc = null, graficos = null, instrumentos = null, aprendizagem = null;
/* extremos (escala comum das setas e enquadramento) e encontros: mudam só com o experimento */
function recalcular() {
  const op = opcoes(), es = moveis().map((m) => M.extremos(m, S.duracao, op));
  const junta = (k) => [Math.min(...es.map((e) => e[k][0])), Math.max(...es.map((e) => e[k][1]))];
  ext = { x: junta('x'), v: junta('v'), a: junta('a') };
  enc = S.modo === 'comparar' ? M.encontros(movel('A'), movel('B'), S.duracao, op) : null;
  graficos?.reiniciar();
}

/* ---------------- palco: cena 3D, ou 2D se não houver WebGL2 ---------------- */
const canvas = $('mr-canvas'), palco = $('mr-palco'), rotulos = $('mr-rotulos');
const vista = new Vista();
let cena = null, em3D = true;
const qualidade = new ControleQualidade({ chave: 'diario-bns-movimento-qualidade', aoMudar: () => { ajustar(); mostrarQualidade(); kick(); } });
try {
  cena = new Cena3D(canvas, {
    aoPerder: () => { $('mr-aviso-3d').hidden = false; $('mr-aviso-3d-texto').textContent = 'A cena 3D foi pausada pelo navegador. Tentando recuperar…'; },
    aoRecuperar: () => { $('mr-aviso-3d').hidden = true; kick(); }
  });
} catch (erro) {
  em3D = false;
  const novo = canvas.cloneNode(false); canvas.replaceWith(novo); // um canvas que já pediu webgl2 não aceita 2d
  cena = new Cena2D(novo);
  $('mr-aviso-3d').hidden = false;
  $('mr-aviso-3d-texto').textContent = 'Seu navegador não oferece WebGL 2: a pista aparece em 2D. Os números e o movimento são os mesmos.';
  $('mr-qualidade-campo').hidden = true;
}
const tela = () => cena.canvas;

function ajustar() {
  const r = palco.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  const dpr = em3D ? qualidade.dpr(2) : Math.min(devicePixelRatio || 1, 2);
  vista.w = w; vista.h = h;
  const W = Math.round(w * dpr), H = Math.round(h * dpr);
  if (tela().width !== W || tela().height !== H) { tela().width = W; tela().height = H; }
}

/* ---------------- paleta lida dos tokens do sistema de design (temas e alto contraste) ---------------- */
let paleta = null;
function lerCor(nome, reserva) {
  const v = getComputedStyle(raiz).getPropertyValue(nome).trim();
  const h = corHex(v); if (h) return { c: h, a: 1 };
  const m = /rgba?\(([^)]+)\)/.exec(v);
  if (m) { const p = m[1].split(',').map((x) => parseFloat(x)); return { c: p.slice(0, 3).map((x) => x / 255), a: p[3] ?? 1 }; }
  return { c: reserva, a: 1 };
}
function lerPaleta() {
  const papel = lerCor('--bn-fundo-2', [0.06, 0.08, 0.13]).c, tinta = lerCor('--bn-texto', [0.92, 0.9, 0.87]).c;
  const grade = lerCor('--bn-grade', [0.54, 0.64, 1]), latao = lerCor('--bn-destaque', [0.89, 0.71, 0.37]).c;
  const contraste = body.classList.contains('a11y-high-contrast'), claro = raiz.dataset.theme === 'light' && !contraste;
  const metal = mistura(papel, tinta, contraste ? 0.55 : 0.32), serie5 = lerCor('--bn-serie-5', [0.85, 0.4, 0.75]).c;
  paleta = {
    fundo: papel, papel, linha: grade.c, forcaGrade: Math.min(0.75, grade.a * (contraste ? 3 : 3.2)),
    pista: linear(metal), trilho: linear(mistura(metal, [0, 0, 0], 0.45)), marca: linear(tinta), latao: linear(latao),
    roda: [0.012, 0.012, 0.015], ceu: linear(mistura(papel, [1, 1, 1], 0.55)).map((x) => x * 0.9), chaoLuz: linear(papel).map((x) => x * 0.6 + 0.02),
    setaV: linear(tinta), setaA: linear(claro ? mistura(serie5, tinta, 0.5) : serie5),
    cores: { A: linear(lerCor('--bn-serie-1', [0.36, 0.61, 0.94]).c), B: linear(lerCor('--bn-serie-2', [0.94, 0.58, 0.3]).c) }
  };
}

/* ---------------- quadro: avança o relógio, move a câmera e desenha ---------------- */
let raf = 0, tAnterior = 0, arrastando = null, faixaBase = FAIXA_PADRAO; // faixaBase: aproximação escolhida por quem usa
function kick() { if (!raf && !document.hidden) { tAnterior = performance.now(); raf = requestAnimationFrame(quadro); } }
function quadro(agora) {
  raf = 0;
  if (document.hidden) return; // volta pelo visibilitychange
  if (em3D && qualidade.esperar(agora)) { raf = requestAnimationFrame(quadro); return; }
  const dt = Math.min(0.1, Math.max(0, (agora - tAnterior) / 1000)); tAnterior = agora;
  if (S.tocando) {
    S.t = Math.min(S.duracao, S.t + dt * S.ritmo);
    if (S.pararEm !== null && S.t >= S.pararEm) { S.t = S.pararEm; S.pararEm = null; pausar(`Parado em t = ${fmt(S.t)} s.`); }
    else if (S.t >= S.duracao) { if (S.repetir) S.t = 0; else terminar(); }
  }
  const es = Object.fromEntries(ids().map((id) => [id, estadoDe(id)]));
  if (S.seguir && !arrastando) seguir(es);
  const camMexe = vista.passo(dt, reduzido());
  desenhar(es);
  atualizarLeituras(es);
  try { graficos?.atualizar(); } catch (erro) { console.error('[movimento] gráficos:', erro); } // um erro nos gráficos não para a pista
  try { instrumentos?.atualizar(); } catch (erro) { console.error('[movimento] sensores:', erro); }
  const continua = S.tocando || camMexe || !!arrastando;
  if (em3D) qualidade.desenhou(agora, continua);
  if (continua) raf = requestAnimationFrame(quadro);
}
function seguir(es) {
  if (S.modo !== 'comparar') {
    const e = es.A, avanco = Math.max(-0.22, Math.min(0.22, e.v * 0.06)) * vista.alvoFaixa;
    vista.alvoCx = e.x + avanco; return;
  }
  // dois carrinhos: a câmera fica entre eles e se afasta o bastante para mostrar os dois
  const xa = es.A.x, xb = es.B.x, precisa = (Math.abs(xa - xb) + 3) * 1.3;
  vista.alvoCx = (xa + xb) / 2;
  vista.alvoFaixa = Math.min(600, Math.max(faixaBase, precisa));
}

function desenhar(es) {
  const esc = vista.esc;
  const vmax = Math.max(0.5, Math.abs(ext.v[0]), Math.abs(ext.v[1])), amax = Math.max(0.2, Math.abs(ext.a[0]), Math.abs(ext.a[1]));
  const ms = ids().map((id, i) => ({ id, x: es[id].x, v: es[id].v, a: es[id].a, giro: es[id].x, kv: 1.6 * esc / vmax, ka: 1.15 * esc / amax, faixa: i }));
  const encontros = enc && !enc.mesmaTrajetoria ? enc.lista.filter((e) => e.t <= S.t + 1e-9) : [];
  const sensores = S.verSensores ? S.sensores : [];
  cena.desenhar({ vista, paleta, moveis: ms, vetores: S.vetores, passo: vista.passoMarcas(), faixas: ms.length, chegada: S.modo === 'comparar' ? S.chegada : null, encontros, sensores });
  posicionarRotulos(ms, encontros, sensores);
}

/* texto que muda a cada quadro: troca o conteúdo do nó de texto (characterData) em vez de recriá-lo,
   porque a troca de filhos aciona os observadores de mutação do site (ds.js refaz buscas na página a cada uma) */
function texto(el, txt) {
  if (!el) return;
  const n = el.firstChild;
  if (n && n.nodeType === 3 && !n.nextSibling) { if (n.data !== txt) n.data = txt; }
  else if (el.textContent !== txt) el.textContent = txt;
}

/* ---------------- rótulos em HTML sobre o canvas (nítidos e legíveis) ---------------- */
const poolMarcas = [];
function rotulo(cls) { const el = document.createElement('span'); el.className = cls; rotulos.append(el); return el; }
const rot = {};
for (const id of ['A', 'B']) {
  rot[id] = { chip: rotulo(`mr-rot mr-rot-movel mr-rot-${id}`), v: rotulo('mr-rot mr-rot-seta'), a: rotulo('mr-rot mr-rot-seta mr-rot-seta-a') };
  rot[id].chip.textContent = id;
}
const rotOrigem = rotulo('mr-rot mr-rot-origem'), rotChegada = rotulo('mr-rot mr-rot-chegada');
const rotSensores = [rotulo('mr-rot mr-rot-sensor'), rotulo('mr-rot mr-rot-sensor')];
rotSensores.forEach((el, i) => { el.textContent = `S${i + 1}`; });
rotChegada.textContent = 'chegada';
const rotEncontros = [];
function colocar(el, p, visivel = true) {
  if (!visivel || p.atras || p.x < -80 || p.x > vista.w + 80) { el.hidden = true; return; }
  el.hidden = false; el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
}
function posicionarRotulos(ms, encontros, sensores) {
  const w = vista.w, h = vista.h, esc = vista.esc, nF = ms.length, alt = cena.alturas(esc, nF), passo = vista.passoMarcas();
  const x0 = Math.ceil((vista.cx - vista.faixa * 0.6) / passo), x1 = Math.floor((vista.cx + vista.faixa * 0.6) / passo);
  let i = 0;
  for (let k = x0; k <= x1; k++, i++) {
    const el = poolMarcas[i] || (poolMarcas[i] = rotulo('mr-rot mr-rot-marca'));
    const x = k * passo, txt = fmtCurto(x);
    texto(el, txt);
    colocar(el, cena.projetar([x, 0.03 * esc, alt.frente], w, h));
  }
  for (; i < poolMarcas.length; i++) poolMarcas[i].hidden = true;
  colocar(rotOrigem, cena.projetar([0, 0.03 * esc, alt.frente], w, h));
  colocar(rotChegada, cena.projetar([S.chegada, 1.3 * esc, alt.fundo], w, h), S.modo === 'comparar');
  rotSensores.forEach((el, i) => {
    const x = S.sensores[i], ativo = ms.some((m) => Math.abs(m.x - x) < 0.35 * esc); // carrinho sob o feixe
    el.classList.toggle('is-ativo', ativo);
    colocar(el, cena.projetar([x, 1.02 * esc, alt.fundo], w, h), sensores.length > 0);
  });
  encontros.forEach((en, k) => {
    const el = rotEncontros[k] || (rotEncontros[k] = rotulo('mr-rot mr-rot-encontro'));
    const txt = `encontro · t = ${fmt(en.t)} s`; texto(el, txt);
    colocar(el, cena.projetar([en.x, 1.15 * esc, (alt.zFaixas[0] + alt.zFaixas[1]) / 2], w, h));
  });
  for (let k = encontros.length; k < rotEncontros.length; k++) rotEncontros[k].hidden = true;
  for (const id of ['A', 'B']) {
    const m = ms.find((x) => x.id === id), r = rot[id];
    if (!m) { r.chip.hidden = r.v.hidden = r.a.hidden = true; continue; }
    const z = cena.zFaixa(m.faixa, nF, esc), nome = nF > 1 ? id : '';
    colocar(r.chip, cena.projetar([m.x, alt.topo + 0.08 * esc, z], w, h));
    const tV = `v${nome} = ${vel.fmt(m.v, 1)} ${vel.unidade()}`, tA = `a${nome} = ${fmt(m.a, 1)} m/s²`;
    texto(r.v, tV); texto(r.a, tA);
    colocarSeta(r.v, cena.projetar([m.x + m.v * m.kv, alt.seta, z], w, h), m.v < 0, S.vetores.v);
    colocarSeta(r.a, cena.projetar([m.x + m.a * m.ka, alt.seta + alt.passo, z], w, h), m.a < 0, S.vetores.a && movel(id).tipo === 'mruv');
  }
}
/* etiqueta ao lado da ponta da seta, sempre dentro do palco */
function colocarSeta(el, p, esquerda, visivel) {
  if (!visivel || p.atras) { el.hidden = true; return; }
  el.hidden = false;
  const larg = el.textContent.length * 7.3 + 14; // fonte mono de 12 px: estimar evita medir (que forçaria o layout a cada quadro)
  let x = esquerda ? p.x - 12 - larg : p.x + 12;
  x = Math.max(4, Math.min(vista.w - larg - 4, x));
  el.style.transform = `translate(${Math.round(x)}px, ${Math.round(p.y)}px)`;
}

/* ---------------- leituras e descrição ---------------- */
const L = { t: $('mr-l-t'), x: $('mr-l-x'), v: $('mr-l-v'), a: $('mr-l-a'), dx: $('mr-l-dx'), d: $('mr-l-d') };

function atualizarLeituras(es) {
  const e = es.A;
  if (S.modo === 'comparar') {
    for (const id of ['A', 'B']) {
      const x = es[id];
      for (const [k, v] of [['x', fmt(x.x)], ['v', vel.fmt(x.v)], ['a', fmt(x.a)], ['dx', fmt(x.deslocamento)], ['d', fmt(x.distancia)]]) texto($(`mr-c-${k}-${id}`), v);
    }
    texto($('mr-c-t'), fmt(S.t));
    texto($('mr-c-sep'), fmt(es.B.x - es.A.x));
    texto($('mr-classe'), `A: ${classificar(es.A, 'A')} B: ${classificar(es.B, 'B')}`);
  } else {
    for (const [el, txt] of [[L.t, fmt(e.t)], [L.x, fmt(e.x)], [L.v, vel.fmt(e.v)], [L.a, fmt(e.a)], [L.dx, fmt(e.deslocamento)], [L.d, fmt(e.distancia)]]) texto(el, txt);
    texto($('mr-classe'), classificar(e, 'A'));
  }
  texto($('mr-tempo'), `t = ${fmt(S.t)} s`);
  const linha = $('mr-linha'); if (Math.abs(Number(linha.value) - S.t) > 0.004) linha.value = String(S.t);
}
function classificar(e, id) {
  if (e.fase === 'parado') return `Parado: o freio segurou o carrinho em t = ${fmt(e.tParada)} s.`;
  if (e.sentido === 'repouso') return movel(id).tipo === 'mru' || Math.abs(e.a) < 1e-9 ? 'Repouso: a posição não muda.' : 'Repouso instantâneo: a velocidade está trocando de sinal.';
  const sentido = e.sentido === 'positivo' ? 'Progressivo (v > 0, para a direita)' : 'Retrógrado (v < 0, para a esquerda)';
  const modo = e.comportamento === 'uniforme' ? 'uniforme: a velocidade não muda' : e.comportamento === 'acelerado' ? 'acelerado: v e a têm o mesmo sinal, a rapidez aumenta' : 'retardado: v e a têm sinais opostos, a rapidez diminui';
  return `${sentido} e ${modo}.`;
}
let descTimer = 0;
function descrever(prefixo = '') {
  clearTimeout(descTimer);
  descTimer = setTimeout(() => {
    const partes = ids().map((id) => { const e = estadoDe(id); return `Carrinho ${id} na posição ${fmt(e.x)} metros, velocidade ${fmt(e.v)} metros por segundo, aceleração ${fmt(e.a)} metros por segundo ao quadrado. ${classificar(e, id)}`; });
    $('mr-descricao').textContent = `${prefixo}Instante ${fmt(S.t)} segundos. ${partes.join(' ')}`;
  }, 350);
}

/* ---------------- comparação: encontros e linha de chegada ---------------- */
function resumoComparacao() {
  if (S.modo !== 'comparar') return;
  const op = opcoes(), lista = $('mr-c-encontros');
  const itens = enc.mesmaTrajetoria ? ['Os dois carrinhos fazem exatamente o mesmo movimento: estão sempre juntos.']
    : enc.lista.length ? enc.lista.map((e) => (e.t < 1e-9 ? `Em t = 0 os dois partem juntos, de x = ${fmt(e.x)} m.` : `Encontro em t = ${fmt(e.t)} s, na posição x = ${fmt(e.x)} m.`))
      : [`Os carrinhos não se encontram até t = ${fmt(S.duracao)} s.`];
  lista.replaceChildren(...itens.map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));
  const tA = M.tempoAte(movel('A'), S.chegada, S.duracao, op), tB = M.tempoAte(movel('B'), S.chegada, S.duracao, op);
  const quando = (t) => (t === null ? 'não chega até o fim do experimento' : `chega em t = ${fmt(t)} s`);
  let txt = `Marca x = ${fmt(S.chegada)} m: A ${quando(tA)}; B ${quando(tB)}.`;
  if (tA !== null && tB !== null) txt += Math.abs(tA - tB) < 0.005 ? ' Chegam juntos.' : ` ${tA < tB ? 'A' : 'B'} chega primeiro, ${fmt(Math.abs(tA - tB))} s antes.`;
  else if (tA !== null || tB !== null) txt += ` Só ${tA !== null ? 'A' : 'B'} chega.`;
  $('mr-c-chegada-res').textContent = txt;
}

/* ---------------- relógio ---------------- */
const btTocar = $('mr-tocar');
function rotuloTocar() {
  const fim = S.t >= S.duracao - 1e-9;
  const txt = S.tocando ? 'Pausar' : fim ? 'Repetir' : S.t > 0 ? 'Continuar' : 'Iniciar';
  btTocar.querySelector('span').textContent = txt;
  btTocar.setAttribute('aria-pressed', String(S.tocando));
  btTocar.querySelector('.mr-ic-tocar').hidden = S.tocando; btTocar.querySelector('.mr-ic-pausar').hidden = !S.tocando;
}
function tocar() {
  if (S.t >= S.duracao - 1e-9) S.t = 0;
  S.pararEm = null; S.tocando = true; rotuloTocar(); status('Movimento em andamento.'); kick();
}
function pausar(msg = 'Pausado.') { S.tocando = false; S.pararEm = null; rotuloTocar(); status(msg); descrever(); kick(); }
function terminar() { S.t = S.duracao; S.tocando = false; rotuloTocar(); status(`Fim do experimento em t = ${fmt(S.duracao)} s.`); descrever('Fim do experimento. '); }
function reiniciar() { S.tocando = false; S.pararEm = null; S.t = 0; rotuloTocar(); status('De volta ao instante zero.'); descrever(); kick(); }
function irPara(t, msg) { S.tocando = false; S.pararEm = null; S.t = Math.min(S.duracao, Math.max(0, t)); rotuloTocar(); if (msg) status(msg); descrever(); kick(); }
function status(msg) { $('mr-status').textContent = msg; }
/** depois de mudar o experimento: volta ao instante zero e atualiza tudo que depende dele */
function experimentoMudou() { S.tocando = false; S.t = 0; recalcular(); rotuloTocar(); equacoes(); resumoComparacao(); instrumentos?.reiniciar(); descrever(); kick(); }

btTocar.addEventListener('click', () => (S.tocando ? pausar() : tocar()));
$('mr-reiniciar').addEventListener('click', reiniciar);
$('mr-ritmo').addEventListener('change', (ev) => { S.ritmo = Number(ev.target.value) || 1; });
$('mr-linha').addEventListener('input', (ev) => irPara(Number(ev.target.value)));
const passoTempo = (d) => irPara(Math.round((S.t + d) * 100) / 100, `t = ${fmt(Math.min(S.duracao, Math.max(0, S.t + d)))} s`);
$('mr-recuar').addEventListener('click', () => passoTempo(-0.1));
$('mr-avancar').addEventListener('click', () => passoTempo(0.1));
$('mr-repetir').addEventListener('click', (ev) => { S.repetir = !S.repetir; ev.currentTarget.setAttribute('aria-pressed', String(S.repetir)); status(S.repetir ? 'Repetição ligada: ao terminar, o experimento recomeça.' : 'Repetição desligada.'); });
$('mr-sensores-ver').addEventListener('click', (ev) => { S.verSensores = !S.verSensores; ev.currentTarget.setAttribute('aria-pressed', String(S.verSensores)); kick(); });

/* ---------------- grupos de escolha com setas do teclado (role="radio" / "tab") ---------------- */
function grupoEscolha(botoes, atributo, aoEscolher) {
  const marcar = (valor, foco) => {
    for (const b of botoes) {
      const sel = b.dataset[atributo] === valor;
      b.setAttribute(b.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-checked', String(sel)); b.tabIndex = sel ? 0 : -1;
      if (sel && foco) b.focus();
    }
  };
  botoes.forEach((b, i) => {
    b.addEventListener('click', () => aoEscolher(b.dataset[atributo]));
    b.addEventListener('keydown', (ev) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
      ev.preventDefault(); const j = (i + (ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : -1) + botoes.length) % botoes.length;
      aoEscolher(botoes[j].dataset[atributo], { foco: true });
    });
  });
  return marcar;
}
const marcarTipo = grupoEscolha([...document.querySelectorAll('[data-mr-tipo]')], 'mrTipo', (v, o) => aplicarTipo(v, o));
const marcarEditando = grupoEscolha([...document.querySelectorAll('[data-mr-editar]')], 'mrEditar', (v, o) => editar(v, o));
const marcarUnidade = grupoEscolha([...document.querySelectorAll('[data-mr-unidade]')], 'mrUnidade', (v, o) => {
  S.unidade = v; marcarUnidade(v, o?.foco);
  $('mr-l-v-un').textContent = $('mr-c-v-un').textContent = vel.unidade();
  instrumentos?.unidadeMudou(); kick(); status(`Velocidades nas leituras em ${vel.unidade()}.`);
});
const marcarModo = grupoEscolha([...document.querySelectorAll('[data-mr-modo]')], 'mrModo', (v, o) => aplicarModo(v, o));

/* ---------------- modo: Explorar / Comparar ---------------- */
/** escolha nas abas do topo: Explorar, Comparar ou Experimentos guiados */
function aplicarModo(modo, { foco = false, inicial = false, exp } = {}) {
  marcarModo(modo, foco);
  if (modo === 'guiado') {
    S.guiado = true; mostrarGuia();
    aprendizagem.abrir(exp); // carrega o experimento, que decide se há um ou dois carrinhos
    if (!inicial) $('mr-guia').scrollIntoView({ block: 'nearest' });
    return;
  }
  const vinhaDoGuia = S.guiado;
  S.guiado = false; aprendizagem?.fechar(); mostrarGuia();
  if (vinhaDoGuia && modo === 'explorar' && S.modo === 'comparar') S.carros = copia(PADRAO.carros);
  S.modo = modo; aplicarLab();
  try { const u = new URL(location.href); if (modo === 'comparar') u.searchParams.set('aba', 'comparar'); else u.searchParams.delete('aba'); history.replaceState(null, '', u); } catch {}
  if (!inicial) { enquadrarPadrao(); status(modo === 'comparar' ? 'Comparar: os carrinhos A e B andam ao mesmo tempo, em faixas paralelas da pista.' : 'Explorar: um carrinho na pista.'); }
}
function mostrarGuia() { for (const el of document.querySelectorAll('[data-so-guiado]')) el.hidden = !S.guiado; $('mr').dataset.guiado = String(S.guiado); }
/** mostra um ou dois carrinhos conforme S.modo e recomeça o experimento */
function aplicarLab() {
  const comparar = S.modo === 'comparar';
  $('mr').dataset.modo = S.modo;
  for (const el of document.querySelectorAll('[data-so-comparar]')) el.hidden = !comparar;
  for (const el of document.querySelectorAll('[data-so-explorar]')) el.hidden = comparar;
  if (!comparar && S.editando === 'B') editar('A');
  experimentoMudou(); atualizarEditando();
}
function editar(id, { foco = false } = {}) {
  S.editando = id; marcarEditando(id, foco); atualizarEditando();
}
function atualizarEditando() {
  const id = S.editando, comparar = S.modo === 'comparar';
  texto($('mr-cond-movel'), `Carrinho ${id}`);
  $('mr-cond-movel').dataset.carro = id;
  texto($('mr-tipo-rotulo'), comparar ? `Movimento do carrinho ${id}` : 'Tipo de movimento');
  texto($('mr-eq-t'), comparar ? `Equações do carrinho ${id}` : 'Equações deste movimento');
  marcarTipo(ed().tipo); aplicarTipoUI(); preencherCampos(); equacoes();
}

/* ---------------- tipo de movimento do carrinho em edição: MRU / MRUV ---------------- */
function aplicarTipo(tipo, { foco = false } = {}) {
  ed().tipo = tipo; marcarTipo(tipo, foco); aplicarTipoUI();
  if (S.editando === 'A') try { const u = new URL(location.href); u.searchParams.set('modo', tipo); history.replaceState(null, '', u); } catch {}
  preencherCampos(); experimentoMudou();
  status(`${S.modo === 'comparar' ? `Carrinho ${S.editando}: ` : ''}${tipo === 'mru' ? 'MRU, velocidade constante e aceleração zero.' : 'MRUV, aceleração constante.'}`);
}
function aplicarTipoUI() {
  const mru = ed().tipo === 'mru';
  $('mr').dataset.tipo = S.carros.A.tipo;
  $('mr-a').disabled = $('mr-a-faixa').disabled = mru;
  $('mr-frenagem-campo').hidden = !moveis().some((m) => m.tipo === 'mruv');
  $('mr-a-ajuda').textContent = mru ? 'No MRU a aceleração é sempre zero.' : 'Mesmo sinal de v₀: a rapidez aumenta. Sinal oposto: diminui.';
}

/* ---------------- condições iniciais: campo numérico + controle deslizante ---------------- */
const CAMPOS = {
  x0: { faixa: [-50, 50], limite: [-1000, 1000], casas: 1, rotulo: 'A posição inicial' },
  v0: { faixa: [-20, 20], limite: [-100, 100], casas: 1, rotulo: 'A velocidade inicial' },
  a: { faixa: [-5, 5], limite: [-20, 20], casas: 2, rotulo: 'A aceleração' },
  duracao: { faixa: [1, 60], limite: [0.5, 600], casas: 1, rotulo: 'A duração' },
  chegada: { faixa: [-50, 100], limite: [-1000, 1000], casas: 1, rotulo: 'A posição da chegada' }
};
const valorDe = (k) => (k === 'duracao' ? S.duracao : k === 'chegada' ? S.chegada : k === 'a' && ed().tipo === 'mru' ? 0 : ed()[ed().tipo][k] ?? 0);
function preencherCampos() {
  for (const k of Object.keys(CAMPOS)) {
    const v = valorDe(k);
    $(`mr-${k}`).value = fmt(v, CAMPOS[k].casas).replace('−', '-');
    $(`mr-${k}-faixa`).value = String(Math.min(CAMPOS[k].faixa[1], Math.max(CAMPOS[k].faixa[0], v)));
    erroCampo(k, '');
  }
  $('mr-kmh').textContent = `= ${fmt(M.msParaKmh(valorDe('v0')), 1)} km/h`;
  $('mr-frenagem').checked = S.frenagem;
  $('mr-linha').max = String(S.duracao);
}
function erroCampo(k, msg) {
  const campo = $(`mr-${k}`), erro = $(`mr-${k}-erro`);
  campo.setAttribute('aria-invalid', msg ? 'true' : 'false');
  erro.hidden = !msg; erro.querySelector('span').textContent = msg;
}
function definir(k, v, { origem } = {}) {
  const c = CAMPOS[k];
  if (!Number.isFinite(v)) { erroCampo(k, `${c.rotulo} precisa ser um número (use vírgula para decimais).`); return false; }
  if (v < c.limite[0] || v > c.limite[1]) { erroCampo(k, `${c.rotulo} deve ficar entre ${fmtCurto(c.limite[0])} e ${fmtCurto(c.limite[1])}.`); return false; }
  const antes = copia({ carros: S.carros, duracao: S.duracao, chegada: S.chegada });
  if (k === 'duracao') S.duracao = v; else if (k === 'chegada') S.chegada = v; else ed()[ed().tipo][k] = v;
  try { recalcular(); } catch (erro) { Object.assign(S, antes); recalcular(); erroCampo(k, erro.message); return false; }
  erroCampo(k, '');
  if (origem !== 'texto') $(`mr-${k}`).value = fmt(v, c.casas).replace('−', '-');
  if (origem !== 'faixa') $(`mr-${k}-faixa`).value = String(Math.min(c.faixa[1], Math.max(c.faixa[0], v)));
  if (k === 'v0') $('mr-kmh').textContent = `= ${fmt(M.msParaKmh(v), 1)} km/h`;
  if (k === 'duracao') $('mr-linha').max = String(S.duracao);
  if (k === 'chegada') { resumoComparacao(); kick(); return true; } // a chegada não muda o movimento
  experimentoMudou(); // mudar uma condição inicial recomeça o experimento do instante zero
  return true;
}
for (const k of Object.keys(CAMPOS)) {
  $(`mr-${k}-faixa`).addEventListener('input', (ev) => definir(k, Number(ev.target.value), { origem: 'faixa' }));
  $(`mr-${k}`).addEventListener('change', (ev) => definir(k, lerNumero(ev.target.value), { origem: 'texto' }));
  $(`mr-${k}`).addEventListener('keydown', (ev) => { if (ev.key === 'Enter') definir(k, lerNumero(ev.target.value), { origem: 'texto' }); });
}
$('mr-inverter').addEventListener('click', () => {
  const c = ed(), p = c[c.tipo];
  p.v0 = -p.v0; if (c.tipo === 'mruv') p.a = -p.a;
  preencherCampos(); experimentoMudou(); status('Sentido invertido: o mesmo movimento, para o outro lado.');
});
$('mr-frenagem').addEventListener('change', (ev) => { S.frenagem = ev.target.checked; experimentoMudou(); });
$('mr-restaurar').addEventListener('click', () => {
  S.carros = copia(PADRAO.carros); S.duracao = PADRAO.duracao; S.frenagem = false; S.chegada = PADRAO.chegada; S.sensores = PADRAO.sensores.slice(); S.ritmo = 1; $('mr-ritmo').value = '1';
  atualizarEditando(); experimentoMudou(); enquadrarPadrao(); status('Condições iniciais restauradas.');
});
$('mr-c-exemplo').addEventListener('click', () => {
  // exemplo de livro: A em MRU a 4 m/s e B partindo do repouso com 1 m/s², lado a lado na origem
  S.carros.A.tipo = 'mru'; S.carros.A.mru = { x0: 0, v0: 4 };
  S.carros.B.tipo = 'mruv'; S.carros.B.mruv = { x0: 0, v0: 0, a: 1 };
  S.duracao = 12; S.chegada = 40; S.frenagem = false;
  atualizarEditando(); experimentoMudou(); enquadrarPadrao();
  status('Exemplo carregado: A em MRU a 4 m/s; B parte do repouso com aceleração de 1 m/s². Quem chega primeiro aos 40 m?');
});

/* ---------------- equações do carrinho em edição (MathML) ---------------- */
const MML = 'http://www.w3.org/1998/Math/MathML';
function mm(tag, ...filhos) { const el = document.createElementNS(MML, tag); for (const f of filhos) el.append(typeof f === 'string' ? document.createTextNode(f) : f); return el; }
const mi = (t) => mm('mi', t), mn = (n) => mm('mn', fmtCurto(Math.abs(n)));
const mo = (t) => { const el = mm('mo', t); if (t === '(' || t === ')') el.setAttribute('stretchy', 'false'); return el; };
const sub = (b, i) => mm('msub', mi(b), mn(i));
function termo(lista, coef, ...fator) { // acrescenta " ± |coef|·fator" omitindo termos nulos
  if (Math.abs(coef) < 1e-12) return;
  lista.push(mo(lista.length ? (coef < 0 ? '−' : '+') : (coef < 0 ? '−' : '')));
  lista.push(mn(coef)); if (fator.length) lista.push(...fator);
}
function equacoes() {
  const m = movel(S.editando), { x0, v0, a, tipo } = m;
  const geral = $('mr-eq-geral'), num = $('mr-eq-num'), vel = $('mr-eq-vel');
  geral.replaceChildren(mm('mrow', mi('x'), mo('('), mi('t'), mo(')'), mo('='), sub('x', '0'), mo('+'), sub('v', '0'), mi('t'),
    ...(tipo === 'mruv' ? [mo('+'), mm('mfrac', mn(1), mn(2)), mi('a'), mm('msup', mi('t'), mn(2))] : [])));
  const ladoX = []; termo(ladoX, x0); termo(ladoX, v0, mi('t')); if (tipo === 'mruv') termo(ladoX, a / 2, mm('msup', mi('t'), mn(2)));
  if (!ladoX.length) ladoX.push(mn(0));
  num.replaceChildren(mm('mrow', mi('x'), mo('('), mi('t'), mo(')'), mo('='), ...ladoX));
  const ladoV = []; termo(ladoV, v0); if (tipo === 'mruv') termo(ladoV, a, mi('t'));
  if (!ladoV.length) ladoV.push(mn(0));
  vel.replaceChildren(mm('mrow', mi('v'), mo('('), mi('t'), mo(')'), mo('='), ...ladoV));
  $('mr-eq-nota').textContent = tipo === 'mru' ? 'x em metros, t em segundos. A velocidade é constante e a aceleração é zero.'
    : opcoes().frenagem ? 'Com o freio, as equações valem até o carrinho parar; depois, x fica constante e v = 0.' : 'x em metros, t em segundos, v em m/s.';
}

/* ---------------- ferramentas do palco ---------------- */
const btSeguir = $('mr-seguir');
function definirSeguir(v) { S.seguir = v; btSeguir.setAttribute('aria-pressed', String(v)); kick(); }
btSeguir.addEventListener('click', () => definirSeguir(!S.seguir));
function enquadrarPadrao() { vista.alvoFaixa = faixaBase = FAIXA_PADRAO; definirSeguir(true); }
$('mr-enquadrar').addEventListener('click', () => {
  // mostra todo o percurso do experimento (e a chegada, no modo Comparar) de uma vez
  let [xmin, xmax] = ext.x;
  if (S.modo === 'comparar') { xmin = Math.min(xmin, S.chegada); xmax = Math.max(xmax, S.chegada); }
  vista.alvoFaixa = Math.max(FAIXA_MIN, (xmax - xmin) * 1.18 + 3); vista.alvoCx = (xmin + xmax) / 2; definirSeguir(false);
  status('Enquadramento: todo o percurso do experimento.');
});
for (const [id, k] of [['mr-vetor-v', 'v'], ['mr-vetor-a', 'a']]) {
  $(id).addEventListener('click', (ev) => { S.vetores[k] = !S.vetores[k]; ev.currentTarget.setAttribute('aria-pressed', String(S.vetores[k])); kick(); });
}
const figura = $('mr-figura');
$('mr-tela-cheia').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen?.(); else figura.requestFullscreen?.().catch(() => status('Não foi possível abrir em tela cheia neste navegador.'));
});
document.addEventListener('fullscreenchange', () => { $('mr-tela-cheia').setAttribute('aria-pressed', String(document.fullscreenElement === figura)); ajustar(); kick(); });
function mostrarQualidade() { const s = $('mr-qualidade'); if (s) { s.value = qualidade.escolha; s.title = qualidade.descricao; } }
$('mr-qualidade')?.addEventListener('change', (ev) => qualidade.escolher(ev.target.value));

/* ---------------- arrastar um carrinho, mover a vista, zoom ---------------- */
const ponteiros = new Map();
let pinca = null;
const local = (ev) => { const r = palco.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
function sobreCarrinho(px, py) {
  const nF = ids().length, alt = cena.alturas(vista.esc, nF);
  let melhor = null;
  ids().forEach((id, i) => {
    const e = estadoDe(id), z = cena.zFaixa(i, nF, vista.esc);
    const c = cena.projetar([e.x, (alt.pista + alt.topo) / 2, z], vista.w, vista.h);
    const meio = cena.projetar([e.x + 0.62 * vista.esc, (alt.pista + alt.topo) / 2, z], vista.w, vista.h);
    const lx = Math.abs(meio.x - c.x) + 14, ly = Math.max(24, lx * 0.6), dist = Math.hypot((px - c.x) / lx, (py - c.y) / ly);
    if (dist <= 1 && (!melhor || dist < melhor.dist)) melhor = { id, e, z, dist };
  });
  return melhor;
}
tela().addEventListener('pointerdown', (ev) => {
  const [px, py] = local(ev);
  ponteiros.set(ev.pointerId, [px, py]);
  tela().setPointerCapture?.(ev.pointerId);
  if (ponteiros.size === 2) { const [a, b] = [...ponteiros.values()]; pinca = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), faixa: vista.alvoFaixa }; arrastando = null; return; }
  const alvo = sobreCarrinho(px, py);
  if (alvo) {
    if (alvo.id !== S.editando) editar(alvo.id);
    const xp = cena.xNaTela(px, py, vista.w, vista.h, alvo.z);
    arrastando = { tipo: 'carrinho', id: alvo.id, z: alvo.z, desvio: xp - alvo.e.x, seguia: S.seguir };
    S.seguir = false; if (S.tocando) pausar();
    tela().classList.add('is-arrastando');
  } else arrastando = { tipo: 'vista', ultimo: px };
  kick();
});
tela().addEventListener('pointermove', (ev) => {
  const [px, py] = local(ev);
  if (ponteiros.has(ev.pointerId)) ponteiros.set(ev.pointerId, [px, py]);
  if (pinca && ponteiros.size === 2) {
    const [a, b] = [...ponteiros.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    vista.alvoFaixa = vista.faixa = faixaBase = Math.min(600, Math.max(FAIXA_MIN, pinca.faixa * pinca.d / Math.max(20, d))); kick(); return;
  }
  if (!arrastando) { tela().style.cursor = sobreCarrinho(px, py) ? 'ew-resize' : 'grab'; return; }
  if (arrastando.tipo === 'carrinho') {
    const xp = cena.xNaTela(px, py, vista.w, vista.h, arrastando.z);
    if (xp === null) return;
    const passo = ev.shiftKey ? 1 : 0.1;
    definir('x0', Math.round((xp - arrastando.desvio) / passo) * passo);
  } else {
    const dx = px - arrastando.ultimo; arrastando.ultimo = px;
    if (Math.abs(dx) > 0) { if (S.seguir) definirSeguir(false); vista.cx = vista.alvoCx = vista.cx - dx * vista.mPorPx; kick(); }
  }
});
function soltar(ev) {
  ponteiros.delete(ev.pointerId);
  if (ponteiros.size < 2) pinca = null;
  if (arrastando?.tipo === 'carrinho') { if (arrastando.seguia) definirSeguir(true); status(`Carrinho ${arrastando.id}: posição inicial x₀ = ${fmt(movel(arrastando.id).x0)} m.`); descrever(); }
  arrastando = null; tela().classList.remove('is-arrastando'); kick();
}
tela().addEventListener('pointerup', soltar);
tela().addEventListener('pointercancel', soltar);
tela().addEventListener('wheel', (ev) => {
  ev.preventDefault();
  const [px, py] = local(ev), xp = cena.xNaTela(px, py, vista.w, vista.h) ?? vista.cx;
  const nova = Math.min(600, Math.max(FAIXA_MIN, vista.alvoFaixa * Math.exp(ev.deltaY * 0.0015)));
  vista.alvoFaixa = vista.faixa = faixaBase = nova;
  if (!S.seguir) vista.alvoCx = vista.cx = xp - (px - vista.w / 2) * nova / vista.w;
  kick();
}, { passive: false });
tela().addEventListener('keydown', (ev) => {
  const p = ed()[ed().tipo], passo = ev.shiftKey ? 1 : 0.1;
  const acoes = {
    ArrowLeft: () => definir('x0', Math.round((p.x0 - passo) * 10) / 10), ArrowRight: () => definir('x0', Math.round((p.x0 + passo) * 10) / 10),
    '+': () => { faixaBase = vista.alvoFaixa /= 1.25; kick(); }, '=': () => { faixaBase = vista.alvoFaixa /= 1.25; kick(); }, '-': () => { faixaBase = vista.alvoFaixa *= 1.25; kick(); },
    ' ': () => (S.tocando ? pausar() : tocar()), Home: reiniciar, r: () => $('mr-registrar').click(), R: () => $('mr-registrar').click(), f: () => definirSeguir(!S.seguir), F: () => definirSeguir(!S.seguir), e: () => $('mr-enquadrar').click(), E: () => $('mr-enquadrar').click()
  };
  const acao = acoes[ev.key]; if (!acao) return;
  ev.preventDefault(); acao();
});

/* ---------------- ciclo de vida ---------------- */
new ResizeObserver(() => { ajustar(); kick(); }).observe(palco);
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
const aoMudarTema = () => { lerPaleta(); graficos?.tema(); kick(); };
new MutationObserver(aoMudarTema).observe(raiz, { attributes: true, attributeFilter: ['data-theme', 'class'] });
new MutationObserver(aoMudarTema).observe(body, { attributes: true, attributeFilter: ['class'] });
addEventListener('pagehide', () => { cancelAnimationFrame(raf); raf = 0; });

graficos = criarGraficos({
  obter: () => ({ moveis: moveis(), op: opcoes(), duracao: S.duracao, t: S.t, foco: S.editando }),
  irPara: (t) => irPara(t, `Instante escolhido no gráfico: t = ${fmt(Math.min(S.duracao, Math.max(0, t)))} s.`),
  avisar: status
});
instrumentos = criarInstrumentos({
  obter: () => ({ moveis: moveis(), op: opcoes(), duracao: S.duracao, t: S.t, modo: S.modo }),
  config: configAtual,
  aplicarConfig: (c) => aplicarConfig(c),
  sensores: () => S.sensores, definirSensores: (s) => { S.sensores = s; kick(); },
  vel, fmt, avisar: status
});
/** carrega uma configuração completa (salvo, experimento guiado, desafio ou exemplo); o que faltar volta ao padrão */
function aplicarConfig(c, { editar: id = 'A' } = {}) {
  Object.assign(S, { carros: copia(PADRAO.carros), duracao: PADRAO.duracao, frenagem: false, chegada: PADRAO.chegada, sensores: PADRAO.sensores.slice(), pararEm: null });
  carregarConfig(c);
  if (!S.guiado) { marcarModo(S.modo); try { const u = new URL(location.href); if (S.modo === 'comparar') u.searchParams.set('aba', 'comparar'); else u.searchParams.delete('aba'); history.replaceState(null, '', u); } catch {} }
  aplicarLab(); editar(S.modo === 'comparar' ? id : 'A'); enquadrarPadrao();
}
aprendizagem = criarAprendizagem({
  aplicarConfig,
  leitura: () => ({ moveis: moveis(), op: opcoes(), duracao: S.duracao, sensores: S.sensores.slice() }),
  rodarAte: (t) => { S.t = 0; S.pararEm = Math.min(t, S.duracao); if (S.pararEm >= S.duracao) S.pararEm = null; S.tocando = true; rotuloTocar(); status('Movimento em andamento.'); kick(); },
  mostrarCompleta: (v) => graficos.mostrarCompleta(v),
  avisar: status
});
lerPaleta(); ajustar(); mostrarQualidade();
{ const q = new URLSearchParams(location.search); if (q.get('aba') === 'guiado') aplicarModo('guiado', { inicial: true, exp: q.get('exp') }); else aplicarModo(S.modo, { inicial: true }); }
vista.cx = vista.alvoCx = estadoDe('A').x;
$('mr').classList.add('is-pronto');

/* gancho para testes automatizados (somente leitura e ações da própria interface) */
window.__movimento = {
  get graficos() { return graficos.estado; },
  get estado() {
    const e = estadoDe('A'), c = movel('A');
    const B = S.modo === 'comparar' ? (() => { const b = estadoDe('B'), m = movel('B'); return { tipo: m.tipo, x: b.x, v: b.v, a: b.a, x0: m.x0, v0: m.v0 }; })() : null;
    return { modo: S.modo, guiado: S.guiado, guia: aprendizagem.estado, editando: S.editando, sensores: S.sensores.slice(), unidade: S.unidade, repetir: S.repetir, registro: instrumentos.registro, tipo: c.tipo, t: S.t, tocando: S.tocando, x: e.x, v: e.v, a: e.a, x0: c.x0, v0: c.v0, duracao: S.duracao, chegada: S.chegada, B, encontros: enc?.lista ?? [], faixa: vista.faixa, cx: vista.cx, seguir: S.seguir, em3D, nivel: qualidade.nivel };
  },
  irPara(t) { irPara(t); }
};
