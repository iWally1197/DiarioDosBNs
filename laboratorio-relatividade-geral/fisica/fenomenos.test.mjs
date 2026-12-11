import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K } from './constantes.js';
import * as R from './relogios.js';
import * as L from './lente.js';
import * as O from './ondas.js';
import { integrarAdaptativo } from './integradores.js';

const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''}: ${a} ≠ ${b} (tol ${tol})`);
const rel = (a, b, tol, msg) => perto(a / b, 1, tol, msg);
const mas = Math.PI / 180 / 3600 / 1000;

test('GPS: o relógio do satélite adianta 4,4647·10⁻¹⁰ (Ashby 2003) ≈ 38,6 μs por dia', () => {
  // Ashby (2003), eq. 33: Φ0/c² = −6,96927·10⁻¹⁰ no geoide em rotação; a = 26 561,75 km; GM = 3,986004418·10¹⁴
  const GM = 3.986004418e14, a = 2.656175e7, M = GM / K.G;
  const satelite = R.taxaRelogioCircular(M, a), solo = R.taxaRelogioCampoFraco(-6.96927e-10 * K.c ** 2);
  perto(satelite / solo - 1, 4.4647e-10, 1e-14, 'desvio fracionário');
  perto((satelite - solo) * K.dia * 1e6, 38.575, 0.002, 'μs por dia');
  // Terra esférica girando no equador (465,1 m/s): ≈ 38,5 μs/dia (sem o achatamento J2)
  const esferica = (R.taxaRelogioCircular(K.M_terra, a) - R.taxaRelogioMovel(K.M_terra, K.R_terra, 465.1)) * K.dia * 1e6;
  perto(esferica, 38.5, 0.2, 'modelo esférico');
});

test('relógios: campo fraco = Schwarzschild exato na Terra; diferença acumulada', () => {
  perto(R.taxaRelogioCampoFraco(-K.GM_terra / K.R_terra), R.taxaRelogioEstatico(K.M_terra, K.R_terra), 1e-15); // diferença real ~ (GM/c²R)² ≈ 5e-19, abaixo da precisão de 1 ulp
  perto(R.taxaOrbitaCircularCampoFraco(K.M_terra, 7e6), R.taxaRelogioCircular(K.M_terra, 7e6), 1e-15);
  perto(R.diferencaAcumulada(1, 0.5, 10), 5, 0);
  // relógio a 0,6c: fator de Lorentz 0,8 vezes a taxa do relógio parado no mesmo lugar
  perto(R.taxaRelogioMovel(K.M_sol, 1e9, 0.6 * K.c), 0.8 * R.taxaRelogioEstatico(K.M_sol, 1e9), 1e-15);
  assert.throws(() => R.taxaRelogioMovel(K.M_terra, K.R_terra, K.c), RangeError);
});

test('lente: raio de Einstein = 0,9024 mas·√(M/M☉)·√(10 kpc/D_L)·√(1 − D_L/D_S)', () => {
  const kpc = 1e3 * K.pc;
  rel(L.raioEinstein(K.M_sol, 4 * kpc, 8 * kpc) / mas, 0.9024 * Math.sqrt(10 / 4) * Math.sqrt(0.5), 1e-3);
  rel(L.raioEinstein(4 * K.M_sol, 4 * kpc, 8 * kpc) / L.raioEinstein(K.M_sol, 4 * kpc, 8 * kpc), 2, 1e-12, '√M');
  assert.throws(() => L.raioEinstein(K.M_sol, 8 * kpc, 4 * kpc), RangeError);
});

test('lente: imagens obedecem à equação da lente; ampliação = 1/|det J|; anel quando β = 0', () => {
  const tE = 1, beta = 0.4, { mais, menos } = L.posicoesImagens(beta, tE);
  for (const th of [mais, menos]) perto(L.mapaLente([th, 0], tE)[0], beta, 1e-14, 'β = θ − θ_E²/θ');
  const amp = L.ampliacoes(beta / tE), h = 1e-6;
  const detJ = (th) => {
    const f = (x, y) => L.mapaLente([x, y], tE);
    const a = f(th + h, 0), b = f(th - h, 0), c = f(th, h), d = f(th, -h);
    return ((a[0] - b[0]) / (2 * h)) * ((c[1] - d[1]) / (2 * h)) - ((a[1] - b[1]) / (2 * h)) * ((c[0] - d[0]) / (2 * h));
  };
  rel(1 / Math.abs(detJ(mais)), amp.mais, 1e-7, 'μ+'); rel(1 / Math.abs(detJ(menos)), amp.menos, 1e-7, 'μ−');
  rel(amp.total, (0.16 + 2) / (0.4 * Math.sqrt(0.16 + 4)), 1e-14, 'μ total');
  const anel = L.posicoesImagens(0, tE);
  perto(anel.mais, 1, 1e-15); perto(anel.menos, -1, 1e-15);
  assert.throws(() => L.ampliacoes(0), RangeError);
});

test('ondas: Ṗ do pulsar de Hulse–Taylor = −2,40263·10⁻¹² (Weisberg & Huang 2016)', () => {
  // P_b = 0,322997448918 d, e = 0,6171340, m_p = 1,438 M☉, m_c = 1,390 M☉
  const Pdot = O.derivadaPeriodo(1.438 * K.M_sol, 1.390 * K.M_sol, 0.322997448918 * K.dia, 0.6171340);
  rel(Pdot, -2.40263e-12, 2e-3);
  perto(O.fatorExcentricidade(0), 1, 0);
});

test('ondas: a(t) fechada = integração numérica de da/dt; frequência e fase coerentes', () => {
  const m1 = 30 * K.M_sol, m2 = 25 * K.M_sol, a0 = 2e6;
  const tc = O.tempoCoalescencia(m1, m2, a0), t = 0.9 * tc;
  const r = integrarAdaptativo((y) => [O.taxaSeparacao(m1, m2, y[0])], [a0], { ate: t, tol: 1e-13, h0: tc * 1e-4 });
  rel(r.y[0], O.separacao(m1, m2, a0, t), 1e-9, 'a(t)');
  const Mc = O.massaChirp(m1, m2);
  rel(O.frequenciaOndas(m1, m2, O.separacao(m1, m2, a0, t)), O.frequenciaPorTempoRestante(Mc, tc - t), 1e-10, 'f(a) = f(τ)');
  // dφ/dt = Ω = π f_onda
  const tau = 0.05 * tc, h = tau * 1e-6;
  rel((O.faseOrbital(Mc, tc, tau - h) - O.faseOrbital(Mc, tc, tau + h)) / (2 * h), Math.PI * O.frequenciaPorTempoRestante(Mc, tau), 1e-8, 'Ω');
  rel(O.massaChirp(K.M_sol, K.M_sol), 2 ** -0.2 * K.M_sol, 1e-13, 'ℳ de massas iguais');
  assert.throws(() => O.separacao(m1, m2, a0, 1.01 * tc), RangeError);
});

test('ondas: amplitude do evento GW150914 é da ordem de 10⁻²¹', () => {
  // ℳ ≈ 30 M☉ (referencial do detector), D ≈ 410 Mpc, f ≈ 150 Hz perto do pico
  const h = O.amplitudeOndas(30 * K.M_sol, 150, 410e6 * K.pc);
  assert.ok(h > 3e-22 && h < 3e-21, `h = ${h}`);
});
