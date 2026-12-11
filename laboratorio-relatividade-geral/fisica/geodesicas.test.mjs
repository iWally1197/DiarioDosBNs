import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K, radParaArcsec } from './constantes.js';
import { kerrSchild } from './metricas.js';
import { estadoInicialEstatico, integrarGeodesica, constantes, tempoBL, coordenadasBL } from './geodesicas.js';
import { orbitaCircular } from './schwarzschild.js';
import { omegaArrasto } from './kerr.js';
import {
  orbitaLigada, precessaoExataGeom, precessaoCampoFraco, precessaoExata, anguloVarridoFoton,
  aproximacaoMaximaFoton, desvioLuzExatoGeom, desvioLuzExato, desvioLuzCampoFraco
} from './orbitas.js';

const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''}: ${a} ≠ ${b} (tol ${tol})`);
const sch = kerrSchild(0);
const mod2pi = (x) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

test('órbita circular em r = 8M continua circular por 3 voltas; observador estático dá o mesmo estado', () => {
  const r = 8, { E, L } = orbitaCircular(r), ut = E / (1 - 2 / r);
  const montado = estadoInicialEstatico(sch, [0, r, 0, 0], [0, Math.sqrt(1 / (r - 2)), 0]);
  const esperado = [ut, 0, L / r, 0];
  for (let k = 0; k < 4; k++) perto(montado.u[k], esperado[k], 1e-13, `u[${k}] pela base do observador`);
  const tau = 3 * 2 * Math.PI * r ** 1.5 / ut;
  const res = integrarGeodesica(sch, montado, { lambdaMax: tau, rMax: 1e3 });
  assert.equal(res.fim, 'limite');
  for (const p of res.pontos) perto(p.r, r, 1e-8, 'raio');
  const c0 = constantes(sch, montado.x, montado.u), c1 = constantes(sch, res.estado.x, res.estado.u);
  // tolerâncias: DP5 com tol = 1e-11 em milhares de passos; deriva medida ≈ 3e-11
  perto(c1.E, c0.E, 1e-9, 'E'); perto(c1.Lz, c0.Lz, 1e-8, 'L'); perto(c1.N, -1, 1e-9, 'u·u = −1');
});

test('precessão do periastro: integração numérica = integral elíptica exata (rp = 20M, ra = 60M)', () => {
  const rp = 20, ra = 60, { E, L } = orbitaLigada(rp, ra);
  const est = { x: [0, ra, 0, 0], u: [E / (1 - 2 / ra), 0, L / ra, 0], tipo: 'temporal' };
  const res = integrarGeodesica(sch, est, { lambdaMax: 3.2 * 2 * Math.PI * 40 ** 1.5, rMax: 1e3, eventos: ['periastro'], guardar: false });
  const peri = res.eventos.filter((e) => e.tipo === 'periastro');
  assert.ok(peri.length >= 2, `periastros: ${peri.length}`);
  for (const p of peri) perto(p.r, rp, 1e-8, 'raio do periastro');
  const medida = mod2pi(peri[1].fi - peri[0].fi);
  perto(medida, precessaoExataGeom(rp, ra), 1e-8, 'avanço por volta');
});

test('precessão exata tende a 6πM/p em campo fraco; Mercúrio avança 42,98″ por século', () => {
  const rp = 1000, ra = 3000, p = 2 * rp * ra / (rp + ra);
  perto(precessaoExataGeom(rp, ra) / (6 * Math.PI / p), 1, 5e-3);
  // Mercúrio (elementos J2000): a = 0,38709893 UA, e = 0,20563069, período 87,9691 dias
  const a = 0.38709893 * K.UA, e = 0.20563069, voltas = 36525 / 87.9691;
  const fraco = radParaArcsec(precessaoCampoFraco(K.M_sol, a, e) * voltas);
  const exato = radParaArcsec(precessaoExata(K.M_sol, a * (1 - e), a * (1 + e)) * voltas);
  perto(fraco, 42.98, 0.01, 'campo fraco'); perto(exato / fraco, 1, 1e-6, 'exato ≈ campo fraco para Mercúrio');
  assert.throws(() => orbitaLigada(4, 10), RangeError, 'periastro instável');
});

test('desvio da luz: integração numérica = quadratura exata; tende a 4M/b; Sol desvia 1,75″', () => {
  const b = 10, u0 = aproximacaoMaximaFoton(b), r0 = 1 / u0;
  const est = { x: [0, r0, 0, 0], u: [1 / (1 - 2 / r0), 0, b / r0, 0], tipo: 'nula' };
  const res = integrarGeodesica(sch, est, { rAlvo: 1000, lambdaMax: 1e5, rMax: 1e4, guardar: false });
  assert.equal(res.fim, 'alvo');
  perto(Math.atan2(res.estado.x[2], res.estado.x[1]), anguloVarridoFoton(b, 1000), 1e-9, 'ângulo varrido até r = 1000M');
  perto(constantes(sch, res.estado.x, res.estado.u).N, 0, 1e-10, 'k·k = 0');
  // 2ª ordem: α = 4M/b + (15π/4)(M/b)² + …
  const B = 1000;
  perto((desvioLuzExatoGeom(B) - 4 / B) / (15 * Math.PI / 4 / B ** 2), 1, 0.01, '2ª ordem');
  perto(radParaArcsec(desvioLuzCampoFraco(K.M_sol, K.R_sol)), 1.7512, 5e-4, 'Sol');
  perto(desvioLuzExato(K.M_sol, K.R_sol) / desvioLuzCampoFraco(K.M_sol, K.R_sol), 1, 1e-5);
});

test('fótons: capturados abaixo de b = 3√3 M, escapam acima', () => {
  for (const [b, fim] of [[5.0, 'capturada'], [5.4, 'escapou']]) {
    const est = estadoInicialEstatico(sch, [0, -400, b, 0], [1, 0, 0], 'nula');
    const c = constantes(sch, est.x, est.u);
    perto(c.Lz / c.E, -b, 0.02, 'parâmetro de impacto lançado');
    const res = integrarGeodesica(sch, est, { rMax: 500, guardar: false });
    assert.equal(res.fim, fim, `b = ${b}`);
  }
});

test('queda radial a partir do repouso: tempo próprio da cicloide, atravessando o horizonte', () => {
  const r0 = 10, est = estadoInicialEstatico(sch, [0, r0, 0, 0], [0, 0, 0]);
  for (const r of [2, 1]) {
    const eta = Math.acos(2 * r / r0 - 1);
    const tau = Math.sqrt(r0 ** 3 / 8) * (eta + Math.sin(eta));
    const res = integrarGeodesica(sch, est, { rAlvo: r, guardar: false });
    assert.equal(res.fim, 'alvo');
    perto(res.lambda / tau, 1, 1e-9, `τ até r = ${r}M`);
  }
});

test('Kerr (χ = 0,9): órbitas circulares prógrada (r = 5M) e retrógrada (r = 10M) continuam circulares', () => {
  const a = 0.9, ks = kerrSchild(a);
  for (const [r, s] of [[5, 1], [10, -1]]) {
    const den = r ** 0.75 * Math.sqrt(r ** 1.5 - 3 * Math.sqrt(r) + 2 * s * a);
    const ut = (r ** 1.5 + s * a) / den, uf = s / den;
    const est = { x: [0, r, a, 0], u: [ut, -a * uf, r * uf, 0], tipo: 'temporal' };
    perto(constantes(ks, est.x, est.u).N, -1, 1e-12, 'normalização');
    const T = 2 * Math.PI * (r ** 1.5 + s * a);
    const res = integrarGeodesica(ks, est, { lambdaMax: 2 * T / ut });
    for (const p of res.pontos) perto(p.r, r, 1e-8, `r (s = ${s})`);
  }
});

test('Kerr (χ = 0,9): órbita inclinada em 3D conserva E, L_z, Q e u·u', () => {
  const ks = kerrSchild(0.9);
  const est = estadoInicialEstatico(ks, [0, 8, 0, 3], [0.05, 0.3, 0.1]);
  const res = integrarGeodesica(ks, est, { lambdaMax: 3000 });
  assert.equal(res.fim, 'limite');
  const zs = res.pontos.map((p) => p.x[3]);
  assert.ok(Math.min(...zs) < -1 && Math.max(...zs) > 1, 'a órbita sai do plano equatorial');
  const c0 = constantes(ks, est.x, est.u), c1 = constantes(ks, res.estado.x, res.estado.u);
  assert.ok(c0.Q > 1, `Q = ${c0.Q}`);
  // deriva medida ≈ 1e-9 em ~3000 M de tempo próprio
  perto(c1.E, c0.E, 1e-8, 'E'); perto(c1.Lz, c0.Lz, 1e-7, 'Lz'); perto(c1.Q / c0.Q, 1, 1e-7, 'Q'); perto(c1.N, -1, 1e-8, 'N');
});

test('Kerr: partícula sem momento angular é arrastada e gira com ω do arrasto (dφ/dt = ω)', () => {
  const a = 0.9, ks = kerrSchild(a), x0 = [0, 6, a, 0];
  const Lz = (vy) => { const e = estadoInicialEstatico(ks, x0, [0, vy, 0]); return constantes(ks, e.x, e.u).Lz; };
  let lo = -0.5, hi = 0.5;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (Math.sign(Lz(m)) === Math.sign(Lz(lo))) lo = m; else hi = m; }
  const est = estadoInicialEstatico(ks, x0, [0, lo, 0]);
  perto(constantes(ks, est.x, est.u).Lz, 0, 1e-12, 'L_z = 0');
  const res = integrarGeodesica(ks, est, { rAlvo: 2.2 });
  const n = res.pontos.length, P = res.pontos[n - 2], Q = res.pontos[n - 3];
  const bl = (p) => coordenadasBL(a, p.x);
  const A = bl(P), B = bl(Q);
  const w = (A.fi - B.fi) / (A.t - B.t), rm = (A.r + B.r) / 2;
  perto(w / omegaArrasto(a, rm, Math.PI / 2), 1, 2e-3, 'dφ/dt = ω');
  assert.ok(bl(res.pontos[n - 1]).fi - bl(res.pontos[0]).fi > 0.1, 'gira no sentido da rotação');
  perto(tempoBL(0, 5, 3) - (5 - 2 * Math.log(1)), 0, 1e-12, 'a = 0: t = t̃ − 2M ln(r/2M − 1)');
});

test('corpo com superfície: a geodésica para ao atingir a superfície', () => {
  const est = estadoInicialEstatico(sch, [0, 50, 0, 0], [0, 0, 0]);
  const res = integrarGeodesica(sch, est, { rSuperficie: 10, guardar: false });
  assert.equal(res.fim, 'colidiu');
  assert.ok(Math.hypot(...res.estado.x.slice(1)) < 10.5);
});

test('entradas fora da física são recusadas', () => {
  const ks = kerrSchild(0.9);
  assert.throws(() => estadoInicialEstatico(ks, [0, 1.8, 0, 0], [0, 0, 0]), RangeError, 'ergosfera');
  assert.throws(() => estadoInicialEstatico(sch, [0, 10, 0, 0], [1, 0, 0]), RangeError, '|v| = c');
  assert.throws(() => aproximacaoMaximaFoton(5), RangeError);
});
