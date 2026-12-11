import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K } from './constantes.js';
import { cromaticidade, corDeCorpoNegro } from './cor.js';
import { criarCorpo, propriedades, raioAnaBranca, validarCorpo, M_CHANDRASEKHAR, CATALOGO } from './corpos.js';
import { MundoFisico, velocidadeCircular, binariaCircular, decomporVelocidade, velocidadeRadialTangencial } from './mundo.js';

const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''}: ${a} ≠ ${b} (tol ${tol})`);
const rel = (a, b, tol, msg) => perto(a / b, 1, tol, msg);

test('cor de corpo negro: cromaticidade do locus de Planck (CIE 1931) e tons esperados', () => {
  // Iluminante A da CIE (Planck, 2856 K): (0,4476; 0,4074). Planck a 6500 K: (0,3135; 0,3236).
  const A = cromaticidade(2856), D = cromaticidade(6500);
  perto(A.x, 0.4476, 0.002, 'x 2856 K'); perto(A.y, 0.4074, 0.002, 'y 2856 K');
  perto(D.x, 0.3135, 0.002, 'x 6500 K'); perto(D.y, 0.3236, 0.002, 'y 6500 K');
  const frio = corDeCorpoNegro(1500).rgb, quente = corDeCorpoNegro(30000).rgb;
  assert.ok(frio[0] === 1 && frio[2] < 0.15, `1500 K avermelhada ${frio}`);
  assert.ok(quente[2] === 1 && quente[0] < 1, `30 000 K azulada ${quente}`);
  assert.match(corDeCorpoNegro(5772).hex, /^#[0-9a-f]{6}$/);
});

test('estrelas: luminosidade do Sol por Stefan–Boltzmann (L☉ nominal, 0,1 %)', () => {
  rel(propriedades(criarCorpo('ana-amarela')).luminosidade, K.L_sol, 1e-3);
  rel(propriedades(criarCorpo('ana-amarela')).densidade, 1408, 2e-3, 'densidade média do Sol (kg/m³)');
});

test('anãs brancas: relação massa–raio de Nauenberg e limite de Chandrasekhar', () => {
  rel(raioAnaBranca(1.02 * K.M_sol) / K.R_sol, 0.008098, 0.05, 'Sirius B (Bond et al. 2017: 0,008098 R☉)');
  assert.ok(raioAnaBranca(0.999 * M_CHANDRASEKHAR) < 0.05 * 0.0112 * K.R_sol, 'raio → 0 no limite');
  assert.ok(raioAnaBranca(0.6 * K.M_sol) > raioAnaBranca(1.0 * K.M_sol), 'mais massa, menor raio');
  assert.throws(() => criarCorpo('ana-branca', { m: 1.5 * K.M_sol }), RangeError);
  const wd = criarCorpo('ana-branca', { m: 0.6 * K.M_sol });
  rel(wd.R, raioAnaBranca(0.6 * K.M_sol), 1e-15, 'raio segue a massa');
});

test('corpos compactos e limites físicos', () => {
  const ns = criarCorpo('estrela-neutrons');
  perto(propriedades(ns).compacidade, K.G * 1.4 * K.M_sol / (12e3 * K.c ** 2), 1e-15);
  assert.throws(() => criarCorpo('estrela-neutrons', { m: 2.5 * K.M_sol }), RangeError, 'acima da massa máxima');
  assert.throws(() => criarCorpo('ana-amarela', { R: 2000 }), RangeError, 'dentro do raio de Schwarzschild');
  assert.throws(() => criarCorpo('estrela-neutrons', { R: 4200 }), RangeError, 'limite de Buchdahl');
  const bn = criarCorpo('bn-kerr');
  rel(bn.R, (1 + Math.sqrt(1 - 0.81)) * K.G * bn.m / K.c ** 2, 1e-14, 'raio do buraco negro = horizonte externo');
  assert.throws(() => criarCorpo('bn-kerr', { chi: 1 }), RangeError);
  assert.ok(validarCorpo({ ...criarCorpo('gigante-gasoso'), m: 20 * 1.898e27 }).some((a) => a.nivel === 'aviso'), 'anã marrom');
  assert.equal(criarCorpo('galaxia').cenario, true);
  for (const tipo of Object.keys(CATALOGO)) assert.doesNotThrow(() => criarCorpo(tipo), tipo);
});

/* ---------- mundo físico: o contrato "posicionar não é inserir" ---------- */

const Sol = () => ({ id: 'sol', classe: 'estrela', m: K.M_sol, R: K.R_sol, x: [0, 0, 0], v: [0, 0, 0] });
const Terra = () => ({ id: 'terra', classe: 'planeta', m: K.M_terra, R: 6.371e6, x: [K.UA, 0, 0], v: [0, 29784.7, 0] });
const Marte = () => ({ id: 'marte', classe: 'planeta', m: 6.417e23, R: 3.39e6, x: [0, -1.524 * K.UA, 0], v: [24130, 0, 0] });
const mundoCom = (...specs) => { const w = new MundoFisico(); specs.forEach((s) => w.adicionar(s)); return w; };
const mesmoEstado = (a, b) => assert.deepStrictEqual(a.instantaneo(), b.instantaneo());

test('um objeto em posicionamento não altera nada: evolução bit a bit igual', () => {
  const com = mundoCom(Sol(), Terra()), sem = mundoCom(Sol(), Terra());
  const fantasma = { m: 50 * K.M_sol, x: [0.5 * K.UA, 0, 0], v: [0, 0, 0] }; // vive só na interface
  for (let i = 0; i < 20; i++) {
    fantasma.x[1] += 1e9; // o estudante arrasta
    com.avancar(K.dia); sem.avancar(K.dia);
  }
  mesmoEstado(com, sem);
  const l = com.lista(); l[0].x[0] = 123; l[0].m = 1;
  assert.notEqual(com.obter('sol').m, 1, 'listas são cópias');
});

test('inserção vale a partir do passo seguinte e atualiza a versão da distribuição de massa', () => {
  const w = mundoCom(Sol()), v0 = w.versao;
  w.avancar(K.dia);
  w.adicionar(Terra());
  assert.equal(w.versao, v0 + 1);
  assert.deepStrictEqual(w.obter('sol').v, [0, 0, 0], 'nenhuma força aplicada no momento da inserção');
  w.avancar(K.dia);
  assert.ok(w.obter('sol').v[0] > 0, 'depois do passo, o Sol sente a Terra');
});

test('editar retira o corpo da física; cancelar devolve o estado exato; concluir não duplica', () => {
  const w = mundoCom(Sol(), Terra(), Marte()), semTerra = mundoCom(Sol(), Marte());
  const b = w.iniciarEdicao('terra');
  assert.equal(w.quantidade, 2); assert.equal(w.emEdicao('terra'), true);
  w.avancar(10 * K.dia); semTerra.avancar(10 * K.dia);
  mesmoEstado(w, semTerra);
  // cancelar: tudo volta como antes, e a evolução seguinte é a mesma de quem nunca editou
  const x = mundoCom(Sol(), Terra(), Marte()), y = mundoCom(Sol(), Terra(), Marte());
  const bx = x.iniciarEdicao('terra');
  assert.equal(x.cancelarEdicao(bx), true);
  assert.equal(x.cancelarEdicao(bx), false, 'segundo cancelamento sem efeito');
  mesmoEstado(x, y);
  assert.deepStrictEqual(x.obter('terra'), y.obter('terra'), 'o corpo volta com o mesmo id');
  assert.doesNotThrow(() => x.cancelarEdicao(x.iniciarEdicao('terra')), 'pode ser editado de novo');
  x.avancar(30 * K.dia); y.avancar(30 * K.dia);
  mesmoEstado(x, y);
  // concluir: devolve uma vez só, na nova posição
  assert.equal(w.concluirEdicao(b, { x: [0, 2 * K.UA, 0] }), true);
  assert.equal(w.concluirEdicao(b, { x: [0, 3 * K.UA, 0] }), false, 'sem duplicar');
  assert.equal(w.cancelarEdicao(b), false);
  assert.equal(w.quantidade, 3);
  assert.deepStrictEqual(w.obter('terra').x, [0, 2 * K.UA, 0]);
  assert.equal(new Set(w.lista().map((c) => c.id)).size, 3, 'ids únicos');
});

test('posição inválida: sobreposição é recusada e, numa edição, o corpo original volta', () => {
  const w = mundoCom(Sol(), Terra());
  assert.throws(() => w.adicionar({ ...Marte(), x: [1e8, 0, 0] }), RangeError);
  const b = w.iniciarEdicao('terra');
  assert.throws(() => w.concluirEdicao(b, { x: [1e8, 0, 0] }), RangeError);
  assert.equal(w.quantidade, 2);
  assert.deepStrictEqual(w.obter('terra').x, [K.UA, 0, 0]);
  assert.throws(() => w.adicionar({ ...criarCorpo('nebulosa'), x: [0, 0, 0] }), RangeError, 'cenário não entra');
  assert.throws(() => w.adicionar({ m: 1, x: [0, NaN, 0] }), RangeError);
});

test('colisão: fusão conserva massa e momento; o buraco negro prevalece', () => {
  const bn = criarCorpo('bn-schwarzschild'), est = criarCorpo('ana-amarela');
  const w = new MundoFisico();
  w.adicionar({ ...bn, id: 'bn', x: [0, 0, 0], v: [0, 0, 0] });
  w.adicionar({ ...est, id: 'sol', x: [5e9, 0, 0], v: [-2e5, 1e4, 0] });
  const P0 = w.momento(), M0 = bn.m + est.m;
  let eventos = [];
  for (let i = 0; i < 200 && w.quantidade > 1; i++) eventos.push(...w.avancar(600).eventos);
  assert.equal(w.quantidade, 1);
  assert.equal(eventos[0].ficou, 'bn');
  const f = w.obter('bn');
  rel(f.m, M0, 1e-15, 'massa');
  for (let k = 0; k < 2; k++) perto(w.momento()[k], P0[k], 1e-9 * Math.hypot(...P0), `momento ${k}`);
  rel(f.R, 2 * K.G * M0 / K.c ** 2, 1e-12, 'novo horizonte');
});

test('velocidades iniciais: órbita circular, componentes e binária', () => {
  const sol = { m: K.M_sol, x: [0, 0, 0], v: [0, 0, 0] };
  const v = velocidadeCircular(sol, [K.UA, 0, 0]);
  rel(Math.hypot(...v), 29784.7, 1e-5, 'Terra: 29,78 km/s'); assert.ok(v[1] > 0, 'anti-horário em torno de +z');
  const d = decomporVelocidade(sol, [K.UA, 0, 0], velocidadeRadialTangencial(sol, [K.UA, 0, 0], 1000, 2000));
  perto(d.radial, 1000, 1e-9); perto(d.tangencial, 2000, 1e-9);
  const [A, B] = binariaCircular(K.M_sol, 0.5 * K.M_sol, 0.2 * K.UA);
  const w = new MundoFisico();
  w.adicionar({ id: 'a', classe: 'estrela', m: K.M_sol, R: K.R_sol, ...A });
  w.adicionar({ id: 'b', classe: 'estrela', m: 0.5 * K.M_sol, R: 0.5 * K.R_sol, ...B });
  for (const q of w.momento()) perto(q, 0, 1e15, 'momento total nulo');
  const T = 2 * Math.PI * Math.sqrt((0.2 * K.UA) ** 3 / (K.G * 1.5 * K.M_sol));
  const E0 = w.energia();
  for (let i = 0; i < 200; i++) {
    w.avancar(T / 10);
    const [a, b] = w.lista();
    // o Verlet transforma o círculo numa elipse de excentricidade ~(ωh)²: oscilação ≈ 1e-5 da separação
    rel(Math.hypot(...a.x.map((q, k) => q - b.x[k])), 0.2 * K.UA, 3e-5, 'separação constante');
  }
  rel(w.energia(), E0, 1e-12, 'energia em 20 órbitas (medido: ~1e-14)');
});

test('mundo 1PN e limite de subpassos por chamada', () => {
  const w = new MundoFisico({ modelo: '1pn', maxSubpassos: 5 });
  w.adicionar(Sol()); w.adicionar(Terra());
  const r = w.avancar(365 * K.dia);
  assert.equal(r.atrasado, true, 'avisa quando não deu para avançar tudo');
  assert.ok(r.avancou > 0 && r.avancou < 365 * K.dia);
  assert.throws(() => w.definirModelo('einstein'), RangeError);
});
