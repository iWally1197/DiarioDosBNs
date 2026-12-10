/* Diário dos BNs — laboratório de Movimento retilíneo (MRU e MRUV).
   Fonte única dos números: modelo.js. A cena, os indicadores (e, nas próximas etapas, gráficos e
   tabela) leem o mesmo estado no mesmo instante t. Desenha só quando algo muda. */
import * as M from './modelo.js?v=movimento-20261210-1';
import { Vista, FAIXA_PADRAO, FAIXA_MIN } from './vista.js?v=movimento-20261210-1';
import { Cena3D, corHex, linear, mistura } from './cena3d.js?v=movimento-20261210-1';
import { Cena2D } from './cena2d.js?v=movimento-20261210-1';
import { ControleQualidade } from '../laboratorio-3d/qualidade.js?v=lab3d-20261209-2';
import { criarGraficos } from './graficos.js?v=movimento-20261210-1';

const $ = (id) => document.getElementById(id);
const raiz = document.documentElement, body = document.body;
const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches || body.matches('.a11y-motion-reduced, .a11y-motion-minimal, .a11y-stimulation-minimal');

/* ---------------- formatação (pt-BR, sinal de menos tipográfico) ---------------- */
const formatos = new Map();
function fmt(n, casas = 2) {
  if (!formatos.has(casas)) formatos.set(casas, new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }));
  const v = Math.abs(n) < 0.5 * 10 ** -casas ? 0 : n;
  return formatos.get(casas).format(v).replace('-', '−');
}
const fmtCurto = (n) => fmt(n, Number.isInteger(Math.round(n * 100) / 100) ? 0 : Math.abs(n * 10 - Math.round(n * 10)) < 1e-9 ? 1 : 2);
const lerNumero = (txt) => { const s = String(txt).trim().replace(/\s/g, '').replace('−', '-').replace(',', '.'); return s === '' || s === '-' ? NaN : Number(s); };

/* ---------------- estado do experimento ---------------- */
const PADRAO = { tipo: 'mru', mru: { x0: -4, v0: 2, a: 0 }, mruv: { x0: -4, v0: 0, a: 1 }, duracao: 10, frenagem: false };
const S = {
  tipo: PADRAO.tipo, param: { mru: { ...PADRAO.mru }, mruv: { ...PADRAO.mruv } }, duracao: PADRAO.duracao, frenagem: false,
  t: 0, tocando: false, ritmo: 1, seguir: true, vetores: { v: true, a: true }
};
try { const m = new URLSearchParams(location.search).get('modo'); if (m === 'mru' || m === 'mruv') S.tipo = m; } catch {}

const movel = () => ({ id: 'A', tipo: S.tipo, ...S.param[S.tipo], a: S.tipo === 'mru' ? 0 : S.param.mruv.a });
const opcoes = () => ({ frenagem: S.tipo === 'mruv' && S.frenagem });
let ext = null; // extremos de x, v e a no experimento (escala das setas e enquadramento)
let graficos = null;
function recalcular() { ext = M.extremos(movel(), S.duracao, opcoes()); graficos?.reiniciar(); }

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
  const metal = mistura(papel, tinta, contraste ? 0.55 : 0.32);
  paleta = {
    fundo: papel, papel, linha: grade.c, forcaGrade: Math.min(0.75, grade.a * (contraste ? 3 : 3.2)),
    pista: linear(metal), trilho: linear(mistura(metal, [0, 0, 0], 0.45)), marca: linear(tinta), latao: linear(latao),
    roda: [0.012, 0.012, 0.015], ceu: linear(mistura(papel, [1, 1, 1], 0.55)).map((x) => x * 0.9), chaoLuz: linear(papel).map((x) => x * 0.6 + 0.02),
    setaV: linear(tinta), setaA: linear(claro ? mistura(lerCor('--bn-serie-5', [0.85, 0.4, 0.75]).c, tinta, 0.5) : lerCor('--bn-serie-5', [0.85, 0.4, 0.75]).c),
    cores: { A: linear(lerCor('--bn-serie-1', [0.36, 0.61, 0.94]).c), B: linear(lerCor('--bn-serie-2', [0.94, 0.58, 0.3]).c) }
  };
}

/* ---------------- quadro: avança o relógio, move a câmera e desenha ---------------- */
let raf = 0, tAnterior = 0, arrastando = null;
function kick() { if (!raf && !document.hidden) { tAnterior = performance.now(); raf = requestAnimationFrame(quadro); } }
function quadro(agora) {
  raf = 0;
  if (document.hidden) return; // volta pelo visibilitychange
  if (em3D && qualidade.esperar(agora)) { raf = requestAnimationFrame(quadro); return; }
  const dt = Math.min(0.1, Math.max(0, (agora - tAnterior) / 1000)); tAnterior = agora;
  if (S.tocando) {
    S.t = Math.min(S.duracao, S.t + dt * S.ritmo);
    if (S.t >= S.duracao) terminar();
  }
  const e = estado();
  if (S.seguir && !arrastando) {
    const avanco = Math.max(-0.22, Math.min(0.22, e.v * 0.06)) * vista.alvoFaixa;
    vista.alvoCx = e.x + avanco;
  }
  const camMexe = vista.passo(dt, reduzido());
  desenhar(e);
  atualizarLeituras(e);
  try { graficos?.atualizar(); } catch (erro) { console.error('[movimento] gráficos:', erro); } // um erro nos gráficos não para a pista
  const continua = S.tocando || camMexe || !!arrastando;
  if (em3D) qualidade.desenhou(agora, continua);
  if (continua) raf = requestAnimationFrame(quadro);
}
const estado = () => M.estado(movel(), S.t, opcoes());

function desenhar(e) {
  const esc = vista.esc;
  const vmax = Math.max(0.5, Math.abs(ext.v[0]), Math.abs(ext.v[1])), amax = Math.max(0.2, Math.abs(ext.a[0]), Math.abs(ext.a[1]));
  const m = { id: 'A', x: e.x, v: e.v, a: e.a, giro: e.x, kv: 1.6 * esc / vmax, ka: 1.15 * esc / amax };
  cena.desenhar({ vista, paleta, moveis: [m], vetores: S.vetores, passo: vista.passoMarcas() });
  posicionarRotulos(e, m);
}

/* ---------------- rótulos em HTML sobre o canvas (nítidos e legíveis) ---------------- */
const poolMarcas = [];
function rotulo(cls) { const el = document.createElement('span'); el.className = cls; rotulos.append(el); return el; }
const rotA = rotulo('mr-rot mr-rot-movel'), rotV = rotulo('mr-rot mr-rot-seta'), rotAc = rotulo('mr-rot mr-rot-seta mr-rot-seta-a'), rotOrigem = rotulo('mr-rot mr-rot-origem');
rotA.textContent = 'A';
function colocar(el, p, visivel = true) {
  if (!visivel || p.atras || p.x < -80 || p.x > vista.w + 80) { el.hidden = true; return; }
  el.hidden = false; el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
}
function posicionarRotulos(e, m) {
  const w = vista.w, h = vista.h, esc = vista.esc, alt = cena.alturas(esc), passo = vista.passoMarcas();
  const x0 = Math.ceil((vista.cx - vista.faixa * 0.6) / passo), x1 = Math.floor((vista.cx + vista.faixa * 0.6) / passo);
  let i = 0;
  for (let k = x0; k <= x1; k++, i++) {
    const el = poolMarcas[i] || (poolMarcas[i] = rotulo('mr-rot mr-rot-marca'));
    const x = k * passo, txt = fmtCurto(x);
    if (el.textContent !== txt) el.textContent = txt;
    colocar(el, cena.projetar([x, 0.03 * esc, alt.frente], w, h));
  }
  for (; i < poolMarcas.length; i++) poolMarcas[i].hidden = true;
  colocar(rotOrigem, cena.projetar([0, 0.03 * esc, alt.frente], w, h));
  colocar(rotA, cena.projetar([m.x, alt.topo + 0.08 * esc, 0], w, h));
  const tV = `v = ${fmt(m.v, 1)} m/s`, tA = `a = ${fmt(m.a, 1)} m/s²`;
  if (rotV.textContent !== tV) rotV.textContent = tV;
  if (rotAc.textContent !== tA) rotAc.textContent = tA;
  colocarSeta(rotV, cena.projetar([m.x + m.v * m.kv, alt.seta, 0], w, h), m.v < 0, S.vetores.v);
  colocarSeta(rotAc, cena.projetar([m.x + m.a * m.ka, alt.seta + alt.passo, 0], w, h), m.a < 0, S.vetores.a && S.tipo === 'mruv');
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
let classeAnterior = '';
function atualizarLeituras(e) {
  const pares = [[L.t, fmt(e.t)], [L.x, fmt(e.x)], [L.v, fmt(e.v)], [L.a, fmt(e.a)], [L.dx, fmt(e.deslocamento)], [L.d, fmt(e.distancia)]];
  for (const [el, txt] of pares) if (el.textContent !== txt) el.textContent = txt;
  $('mr-tempo').value = `t = ${fmt(e.t)} s`;
  const linha = $('mr-linha'); if (Math.abs(Number(linha.value) - S.t) > 0.004) linha.value = String(S.t);
  const c = classificar(e);
  if (c !== classeAnterior) { $('mr-classe').textContent = c; classeAnterior = c; }
}
function classificar(e) {
  if (e.fase === 'parado') return `Parado: o freio segurou o carrinho em t = ${fmt(e.tParada)} s.`;
  if (e.sentido === 'repouso') return S.tipo === 'mru' || Math.abs(e.a) < 1e-9 ? 'Repouso: a posição não muda.' : 'Repouso instantâneo: a velocidade está trocando de sinal.';
  const sentido = e.sentido === 'positivo' ? 'Progressivo (v > 0, para a direita)' : 'Retrógrado (v < 0, para a esquerda)';
  const modo = e.comportamento === 'uniforme' ? 'uniforme: a velocidade não muda' : e.comportamento === 'acelerado' ? 'acelerado: v e a têm o mesmo sinal, a rapidez aumenta' : 'retardado: v e a têm sinais opostos, a rapidez diminui';
  return `${sentido} e ${modo}.`;
}
let descTimer = 0;
function descrever(prefixo = '') {
  clearTimeout(descTimer);
  descTimer = setTimeout(() => {
    const e = estado();
    $('mr-descricao').textContent = `${prefixo}Instante ${fmt(e.t)} segundos. Carrinho A na posição ${fmt(e.x)} metros, velocidade ${fmt(e.v)} metros por segundo, aceleração ${fmt(e.a)} metros por segundo ao quadrado. ${classificar(e)}`;
  }, 350);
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
  S.tocando = true; rotuloTocar(); status('Movimento em andamento.'); kick();
}
function pausar(msg = 'Pausado.') { S.tocando = false; rotuloTocar(); status(msg); descrever(); kick(); }
function terminar() { S.t = S.duracao; S.tocando = false; rotuloTocar(); status(`Fim do experimento em t = ${fmt(S.duracao)} s.`); descrever('Fim do experimento. '); }
function reiniciar() { S.tocando = false; S.t = 0; rotuloTocar(); status('De volta ao instante zero.'); descrever(); kick(); }
function status(msg) { $('mr-status').textContent = msg; }

btTocar.addEventListener('click', () => (S.tocando ? pausar() : tocar()));
$('mr-reiniciar').addEventListener('click', reiniciar);
$('mr-ritmo').addEventListener('change', (ev) => { S.ritmo = Number(ev.target.value) || 1; });
$('mr-linha').addEventListener('input', (ev) => { S.tocando = false; S.t = Math.min(S.duracao, Math.max(0, Number(ev.target.value))); rotuloTocar(); descrever(); kick(); });

/* ---------------- tipo de movimento: MRU / MRUV ---------------- */
const botoesTipo = [...document.querySelectorAll('[data-mr-tipo]')];
function aplicarTipo(tipo, { foco = false } = {}) {
  S.tipo = tipo; S.tocando = false; S.t = 0;
  for (const b of botoesTipo) { const sel = b.dataset.mrTipo === tipo; b.setAttribute('aria-checked', String(sel)); b.tabIndex = sel ? 0 : -1; if (sel && foco) b.focus(); }
  $('mr').dataset.tipo = tipo;
  $('mr-a').disabled = $('mr-a-faixa').disabled = tipo === 'mru';
  $('mr-frenagem-campo').hidden = tipo === 'mru';
  $('mr-a-ajuda').textContent = tipo === 'mru' ? 'No MRU a aceleração é sempre zero.' : 'Mesmo sinal de v₀: a rapidez aumenta. Sinal oposto: diminui.';
  try { const u = new URL(location.href); u.searchParams.set('modo', tipo); history.replaceState(null, '', u); } catch {}
  preencherCampos(); recalcular(); equacoes(); rotuloTocar(); status(tipo === 'mru' ? 'MRU: velocidade constante e aceleração zero.' : 'MRUV: aceleração constante.'); descrever(); kick();
}
botoesTipo.forEach((b, i) => {
  b.addEventListener('click', () => aplicarTipo(b.dataset.mrTipo));
  b.addEventListener('keydown', (ev) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
    ev.preventDefault(); const j = (i + (ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : -1) + botoesTipo.length) % botoesTipo.length;
    aplicarTipo(botoesTipo[j].dataset.mrTipo, { foco: true });
  });
});

/* ---------------- condições iniciais: campo numérico + controle deslizante ---------------- */
const CAMPOS = {
  x0: { faixa: [-50, 50], limite: [-1000, 1000], casas: 1, rotulo: 'A posição inicial' },
  v0: { faixa: [-20, 20], limite: [-100, 100], casas: 1, rotulo: 'A velocidade inicial' },
  a: { faixa: [-5, 5], limite: [-20, 20], casas: 2, rotulo: 'A aceleração' },
  duracao: { faixa: [1, 60], limite: [0.5, 600], casas: 1, rotulo: 'A duração' }
};
const valorDe = (k) => (k === 'duracao' ? S.duracao : k === 'a' && S.tipo === 'mru' ? 0 : S.param[S.tipo][k]);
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
  if (k === 'duracao') S.duracao = v; else S.param[S.tipo][k] = v;
  try { recalcular(); } catch (erro) { erroCampo(k, erro.message); return false; }
  erroCampo(k, '');
  if (origem !== 'texto') $(`mr-${k}`).value = fmt(v, c.casas).replace('−', '-');
  if (origem !== 'faixa') $(`mr-${k}-faixa`).value = String(Math.min(c.faixa[1], Math.max(c.faixa[0], v)));
  if (k === 'v0') $('mr-kmh').textContent = `= ${fmt(M.msParaKmh(v), 1)} km/h`;
  if (k === 'duracao') $('mr-linha').max = String(S.duracao);
  // mudar uma condição inicial recomeça o experimento do instante zero
  S.tocando = false; S.t = 0; rotuloTocar(); equacoes(); descrever(); kick();
  return true;
}
for (const k of Object.keys(CAMPOS)) {
  $(`mr-${k}-faixa`).addEventListener('input', (ev) => definir(k, Number(ev.target.value), { origem: 'faixa' }));
  $(`mr-${k}`).addEventListener('change', (ev) => definir(k, lerNumero(ev.target.value), { origem: 'texto' }));
  $(`mr-${k}`).addEventListener('keydown', (ev) => { if (ev.key === 'Enter') definir(k, lerNumero(ev.target.value), { origem: 'texto' }); });
}
$('mr-inverter').addEventListener('click', () => {
  const p = S.param[S.tipo];
  p.v0 = -p.v0; if (S.tipo === 'mruv') p.a = -p.a;
  preencherCampos(); recalcular(); equacoes();
  S.tocando = false; S.t = 0; rotuloTocar(); status('Sentido invertido: o mesmo movimento, para o outro lado.'); descrever(); kick();
});
$('mr-frenagem').addEventListener('change', (ev) => { S.frenagem = ev.target.checked; recalcular(); S.tocando = false; S.t = 0; rotuloTocar(); equacoes(); descrever(); kick(); });
$('mr-restaurar').addEventListener('click', () => {
  S.param = { mru: { ...PADRAO.mru }, mruv: { ...PADRAO.mruv } }; S.duracao = PADRAO.duracao; S.frenagem = false; S.ritmo = 1; $('mr-ritmo').value = '1';
  preencherCampos(); recalcular(); equacoes(); reiniciar(); enquadrarPadrao(); status('Condições iniciais restauradas.');
});

/* ---------------- equações com os valores atuais (MathML) ---------------- */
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
  const { x0, v0 } = S.param[S.tipo], a = S.tipo === 'mru' ? 0 : S.param.mruv.a;
  const geral = $('mr-eq-geral'), num = $('mr-eq-num'), vel = $('mr-eq-vel');
  geral.replaceChildren(mm('mrow', mi('x'), mo('('), mi('t'), mo(')'), mo('='), sub('x', '0'), mo('+'), sub('v', '0'), mi('t'),
    ...(S.tipo === 'mruv' ? [mo('+'), mm('mfrac', mn(1), mn(2)), mi('a'), mm('msup', mi('t'), mn(2))] : [])));
  const ladoX = []; termo(ladoX, x0); termo(ladoX, v0, mi('t')); if (S.tipo === 'mruv') termo(ladoX, a / 2, mm('msup', mi('t'), mn(2)));
  if (!ladoX.length) ladoX.push(mn(0));
  num.replaceChildren(mm('mrow', mi('x'), mo('('), mi('t'), mo(')'), mo('='), ...ladoX));
  const ladoV = []; termo(ladoV, v0); if (S.tipo === 'mruv') termo(ladoV, a, mi('t'));
  if (!ladoV.length) ladoV.push(mn(0));
  vel.replaceChildren(mm('mrow', mi('v'), mo('('), mi('t'), mo(')'), mo('='), ...ladoV));
  $('mr-eq-nota').textContent = S.tipo === 'mru' ? 'x em metros, t em segundos. A velocidade é constante e a aceleração é zero.'
    : S.frenagem ? 'Com o freio, as equações valem até o carrinho parar; depois, x fica constante e v = 0.' : 'x em metros, t em segundos, v em m/s.';
}

/* ---------------- ferramentas do palco ---------------- */
const btSeguir = $('mr-seguir');
function definirSeguir(v) { S.seguir = v; btSeguir.setAttribute('aria-pressed', String(v)); kick(); }
btSeguir.addEventListener('click', () => definirSeguir(!S.seguir));
function enquadrarPadrao() { vista.alvoFaixa = FAIXA_PADRAO; definirSeguir(true); }
$('mr-enquadrar').addEventListener('click', () => {
  // mostra todo o percurso do experimento de uma vez
  const [xmin, xmax] = ext.x, largura = Math.max(FAIXA_MIN, (xmax - xmin) * 1.18 + 3);
  vista.alvoFaixa = largura; vista.alvoCx = (xmin + xmax) / 2; definirSeguir(false);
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

/* ---------------- arrastar o carrinho, mover a vista, zoom ---------------- */
const ponteiros = new Map();
let pinca = null;
const local = (ev) => { const r = palco.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
function sobreCarrinho(px, py) {
  const e = estado(), alt = cena.alturas(vista.esc);
  const c = cena.projetar([e.x, (alt.pista + alt.topo) / 2, 0], vista.w, vista.h);
  const meio = cena.projetar([e.x + 0.62 * vista.esc, (alt.pista + alt.topo) / 2, 0], vista.w, vista.h);
  const lx = Math.abs(meio.x - c.x) + 14, ly = Math.max(28, lx * 0.7);
  return Math.abs(px - c.x) <= lx && Math.abs(py - c.y) <= ly ? e : null;
}
tela().addEventListener('pointerdown', (ev) => {
  const [px, py] = local(ev);
  ponteiros.set(ev.pointerId, [px, py]);
  tela().setPointerCapture?.(ev.pointerId);
  if (ponteiros.size === 2) { const [a, b] = [...ponteiros.values()]; pinca = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), faixa: vista.alvoFaixa }; arrastando = null; return; }
  const e = sobreCarrinho(px, py);
  if (e) {
    const xp = cena.xNaTela(px, py, vista.w, vista.h);
    arrastando = { tipo: 'carrinho', desvio: xp - e.x, seguia: S.seguir };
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
    vista.alvoFaixa = vista.faixa = Math.min(600, Math.max(FAIXA_MIN, pinca.faixa * pinca.d / Math.max(20, d))); kick(); return;
  }
  if (!arrastando) { tela().style.cursor = sobreCarrinho(px, py) ? 'ew-resize' : 'grab'; return; }
  if (arrastando.tipo === 'carrinho') {
    const xp = cena.xNaTela(px, py, vista.w, vista.h);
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
  if (arrastando?.tipo === 'carrinho') { if (arrastando.seguia) definirSeguir(true); status(`Posição inicial: x₀ = ${fmt(S.param[S.tipo].x0)} m.`); descrever(); }
  arrastando = null; tela().classList.remove('is-arrastando'); kick();
}
tela().addEventListener('pointerup', soltar);
tela().addEventListener('pointercancel', soltar);
tela().addEventListener('wheel', (ev) => {
  ev.preventDefault();
  const [px, py] = local(ev), xp = cena.xNaTela(px, py, vista.w, vista.h) ?? vista.cx;
  const nova = Math.min(600, Math.max(FAIXA_MIN, vista.alvoFaixa * Math.exp(ev.deltaY * 0.0015)));
  vista.alvoFaixa = vista.faixa = nova;
  if (!S.seguir) vista.alvoCx = vista.cx = xp - (px - vista.w / 2) * nova / vista.w;
  kick();
}, { passive: false });
tela().addEventListener('keydown', (ev) => {
  const p = S.param[S.tipo], passo = ev.shiftKey ? 1 : 0.1;
  const acoes = {
    ArrowLeft: () => definir('x0', Math.round((p.x0 - passo) * 10) / 10), ArrowRight: () => definir('x0', Math.round((p.x0 + passo) * 10) / 10),
    '+': () => { vista.alvoFaixa /= 1.25; kick(); }, '=': () => { vista.alvoFaixa /= 1.25; kick(); }, '-': () => { vista.alvoFaixa *= 1.25; kick(); },
    ' ': () => (S.tocando ? pausar() : tocar()), Home: reiniciar, f: () => definirSeguir(!S.seguir), F: () => definirSeguir(!S.seguir), e: () => $('mr-enquadrar').click(), E: () => $('mr-enquadrar').click()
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
  obter: () => ({ movel: movel(), op: opcoes(), duracao: S.duracao, t: S.t, tipo: S.tipo }),
  irPara: (t) => { S.tocando = false; S.t = Math.min(S.duracao, Math.max(0, t)); rotuloTocar(); status(`Instante escolhido no gráfico: t = ${fmt(S.t)} s.`); descrever(); kick(); },
  avisar: status
});
lerPaleta(); recalcular(); ajustar(); mostrarQualidade();
aplicarTipo(S.tipo);
vista.cx = vista.alvoCx = estado().x;
$('mr').classList.add('is-pronto');

/* gancho para testes automatizados (somente leitura e ações da própria interface) */
window.__movimento = {
  get graficos() { return graficos.estado; },
  get estado() { const e = estado(); return { tipo: S.tipo, t: S.t, tocando: S.tocando, x: e.x, v: e.v, a: e.a, x0: S.param[S.tipo].x0, v0: S.param[S.tipo].v0, duracao: S.duracao, faixa: vista.faixa, cx: vista.cx, seguir: S.seguir, em3D, nivel: qualidade.nivel }; },
  irPara(t) { S.tocando = false; S.t = Math.min(S.duracao, Math.max(0, t)); rotuloTocar(); kick(); }
};
