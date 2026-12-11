import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K, comprimentoGeometrico } from './constantes.js';
import * as S from './schwarzschild.js';
import * as Kr from './kerr.js';

const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''}: ${a} ≠ ${b} (tol ${tol})`);
const rel = (a, b, tol, msg) => perto(a / b, 1, tol, msg);

test('Schwarzschild: raios característicos do Sol', () => {
  rel(S.raioSchwarzschild(K.M_sol), 2953.2501, 1e-7, 'r_s');
  rel(S.raioEsferaFotons(K.M_sol), 1.5 * 2953.2501, 1e-7, 'esfera de fótons 3GM/c²');
  rel(S.raioISCO(K.M_sol), 3 * 2953.2501, 1e-7, 'ISCO 6GM/c²');
  rel(S.parametroImpactoCritico(K.M_sol), 3 * Math.sqrt(3) * 1476.62505, 1e-7, 'b crítico 3√3 GM/c²');
});

test('Schwarzschild: relógios e desvio para o vermelho', () => {
  // superfície da Terra: GM/(c²R) = 3,986004e14 / (299792458² × 6,3781e6) = 6,95352·10⁻¹⁰
  // (o relógio atrasa cerca de 60 μs por dia em relação a um relógio muito longe)
  perto(1 - S.taxaRelogioEstatico(K.M_terra, K.R_terra), 6.95352e-10, 2e-15, 'Terra');
  // superfície de uma estrela de nêutrons de 1,4 M☉ e 12 km: √(1 − 0,3446) = 0,8096
  perto(S.taxaRelogioEstatico(1.4 * K.M_sol, 12e3), Math.sqrt(1 - 2 * 1.4 * K.GM_sol / K.c ** 2 / 12e3), 1e-12);
  // órbita circular na ISCO: √(1 − 1/2)
  perto(S.taxaRelogioCircular(K.M_sol, S.raioISCO(K.M_sol)), Math.SQRT1_2, 1e-12);
  perto(S.velocidadeLocalCircular(K.M_sol, S.raioISCO(K.M_sol)), 0.5, 1e-12, 'v local na ISCO = c/2');
  assert.throws(() => S.taxaRelogioEstatico(K.M_sol, 2000), RangeError, 'dentro do horizonte');
  assert.throws(() => S.taxaRelogioCircular(K.M_sol, 4000), RangeError, 'dentro da esfera de fótons');
});

test('Schwarzschild: órbitas circulares (ISCO: E = √(8/9), L = 2√3) e potenciais efetivos', () => {
  const o = S.orbitaCircular(6);
  perto(o.E, Math.sqrt(8 / 9), 1e-14); perto(o.L, 2 * Math.sqrt(3), 1e-14); assert.equal(o.estavel, true);
  // a órbita circular está no extremo do potencial efetivo: dV/dr = 0
  for (const r of [7, 10, 25]) {
    const { L } = S.orbitaCircular(r), h = 1e-5;
    perto((S.potencialEfetivo(L, r + h) - S.potencialEfetivo(L, r - h)) / (2 * h), 0, 1e-10, `dV/dr r=${r}`);
    perto(S.potencialEfetivo(L, r), S.orbitaCircular(r).E ** 2, 1e-13, 'E² = V');
  }
  perto(S.potencialEfetivoFoton(3), 1 / 27, 1e-15, 'máximo dos fótons em r = 3M');
  assert.throws(() => S.orbitaCircular(2.9), RangeError);
});

test('Schwarzschild: sombra (Synge), maré, Kretschmann e superfície de Flamm', () => {
  const M = 10 * K.M_sol, m = comprimentoGeometrico(M);
  perto(S.raioAngularSombra(M, 3 * m), Math.PI / 2, 1e-12, 'na esfera de fótons a sombra ocupa meio céu');
  rel(S.raioAngularSombra(M, 1e6 * m), 3 * Math.sqrt(3) / 1e6, 1e-5, 'longe: 3√3 M / r');
  const t = S.mare(K.M_terra, K.R_terra, 1);
  rel(t.radial, 2 * K.GM_terra / K.R_terra ** 3, 1e-12); rel(t.transversal, -K.GM_terra / K.R_terra ** 3, 1e-12);
  rel(S.kretschmannSchwarzschild(M, 7 * m), 48 / (7 ** 6 * m ** 4), 1e-12);
  // Flamm: buraco negro começa em z = 0 no horizonte; estrela tem interior finito e inclinação contínua em r = R
  const rs = 2 * m;
  perto(S.alturaFlamm(M, 0, rs), 0, 1e-9);
  const R = 3 * rs, h = 1e-6 * R;
  const dentro = (S.alturaFlamm(M, R, R) - S.alturaFlamm(M, R, R - h)) / h;
  const fora = (S.alturaFlamm(M, R, R + h) - S.alturaFlamm(M, R, R)) / h;
  rel(dentro, fora, 1e-4, 'inclinação contínua na superfície');
  rel(fora, Math.sqrt(rs / (R - rs)), 1e-4, 'dz/dr = √(r_s/(r − r_s))');
  assert.ok(Number.isFinite(S.alturaFlamm(M, R, 0)));
  assert.throws(() => S.alturaFlamm(M, 0, 0.5 * rs), RangeError);
});

test('Kerr: horizontes, ergosfera e arrasto', () => {
  const h = Kr.horizontes(0.6);
  perto(h.externo, 1.8, 1e-14); perto(h.interno, 0.2, 1e-14);
  perto(Kr.raioErgosfera(0.6, 0), h.externo, 1e-14, 'nos polos a ergosfera toca o horizonte');
  perto(Kr.raioErgosfera(0.6, Math.PI / 2), 2, 1e-14, 'no equador fica em r = 2M');
  // longe: ω ≈ 2J/r³ = 2χ/r³ (Lense–Thirring)
  rel(Kr.omegaArrasto(0.6, 1e4, 1), 2 * 0.6 / 1e12, 1e-3);
  assert.throws(() => Kr.horizontes(1), RangeError);
});

test('Kerr: órbitas de fótons e ISCO (Bardeen, Press & Teukolsky 1972)', () => {
  perto(Kr.raioISCOKerr(0, 'progrado'), 6, 1e-12); perto(Kr.raioFotonEquatorial(0, 'retrogrado'), 3, 1e-12);
  perto(Kr.raioISCOKerr(0.9, 'progrado'), 2.3209, 1e-4); perto(Kr.raioISCOKerr(0.9, 'retrogrado'), 8.7174, 1e-4);
  perto(Kr.raioISCOKerr(0.999999, 'progrado'), 1, 0.03); perto(Kr.raioISCOKerr(0.999999, 'retrogrado'), 9, 1e-4);
  perto(Kr.raioFotonEquatorial(0.999999, 'progrado'), 1, 0.01); perto(Kr.raioFotonEquatorial(0.999999, 'retrogrado'), 4, 1e-5);
  perto(Kr.raioISCOKerr(-0.9, 'progrado'), 2.3209, 1e-4, 'progrado é relativo à rotação do buraco');
  // conferência independente: energia das órbitas circulares (BPT eq. 2.12) tem mínimo na ISCO
  // e o denominador zera na órbita de fótons
  for (const [chi, s] of [[0.5, 1], [0.5, -1], [0.95, 1], [0.95, -1]]) {
    const E = (r) => (r ** 1.5 - 2 * r ** 0.5 + s * chi) / (r ** 0.75 * Math.sqrt(r ** 1.5 - 3 * r ** 0.5 + 2 * s * chi));
    const sent = s > 0 ? 'progrado' : 'retrogrado', ri = Kr.raioISCOKerr(chi, sent), h = 1e-5;
    perto((E(ri + h) - E(ri - h)) / (2 * h), 0, 1e-8, `dE/dr na ISCO χ=${chi} ${sent}`);
    const rp = Kr.raioFotonEquatorial(chi, sent);
    perto(rp ** 1.5 - 3 * rp ** 0.5 + 2 * s * chi, 0, 1e-12, `fótons χ=${chi} ${sent}`);
  }
});

test('Kerr: silhueta da sombra (Bardeen 1973)', () => {
  const quase = Kr.silhuetaSombra(1e-3, Math.PI / 2, 400);
  for (const p of quase) perto(Math.hypot(p.alfa, p.beta), 3 * Math.sqrt(3), 0.01, 'χ → 0: círculo de raio 3√3 M');
  const ext = Kr.silhuetaSombra(0.999, Math.PI / 2, 800), alfas = ext.map((p) => p.alfa);
  const max = Math.max(...alfas), min = Math.min(...alfas);
  assert.ok(max > 6.95 && max <= 7.0, `borda retrógrada ${max} (extremo: 7M)`);
  assert.ok(min > -2.3 && min < -1.9, `borda prógrada ${min} (extremo: −2M)`);
  // cada ponto vem de uma órbita esférica de fótons: R(r) = 0 e R'(r) = 0
  const chi = 0.7;
  for (const r of [2.0, 2.5, 3.2]) {
    const { xi, eta } = Kr.constantesOrbitaFotons(chi, r);
    const R = (x) => (x * x + chi * chi - chi * xi) ** 2 - (x * x - 2 * x + chi * chi) * (eta + (xi - chi) ** 2);
    perto(R(r), 0, 1e-9, 'R(r)'); perto((R(r + 1e-6) - R(r - 1e-6)) / 2e-6, 0, 1e-6, "R'(r)");
  }
  const raios = Kr.raiosKerrSI(K.M_sol, 0);
  rel(raios.horizonteExterno, 2953.2501, 1e-7, 'χ = 0 recupera r_s');
});
