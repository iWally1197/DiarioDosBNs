/* Diário dos BNs — testes da física acrescentada na Etapa 3 (medidas sobre trajetórias, Newton, queda radial,
   relógios por situação, inspiral no tempo, limite de Roche e geometria da lente).
   Cada resultado é conferido contra uma referência independente: fórmula fechada × integrador, ou valor publicado. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K, comprimentoGeometrico } from './constantes.js';
import { kerrSchild } from './metricas.js';
import { estadoInicialEstatico, integrarGeodesica, constantes, tempoBL } from './geodesicas.js';
import * as O from './orbitas.js';
import * as N from './newton.js';
import * as S from './schwarzschild.js';
import * as R from './relogios.js';
import * as W from './ondas.js';
import { limiteRoche } from './campo.js';
import * as L from './lente.js';

const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''}: ${a} ≠ ${b} (tol ${tol})`);
const rel = (a, b, tol, msg) => perto(a / b, 1, tol, msg);
const xy = (pontos) => pontos.map((p) => [p.x[1], p.x[2]]);

function orbitaGeodesica(rp, ra, voltas = 6) {
  const m = kerrSchild(0), v = O.velocidadeLocalPeriastro(rp, ra), a = (rp + ra) / 2;
  const est = estadoInicialEstatico(m, [0, rp, 0, 0], [0, v, 0], 'temporal');
  return integrarGeodesica(m, est, { lambdaMax: voltas * 2 * Math.PI * a ** 1.5 * 1.6, rMax: 1e5, tol: 1e-11, maxPassos: 2e5, eventos: ['periastro', 'apoastro'] });
}

test('órbita: velocidade no periastro — limite circular e limite newtoniano', () => {
  perto(O.velocidadeLocalPeriastro(10, 10), 1 / Math.sqrt(8), 1e-13, 'circular em r = 10M: 1/√(r − 2)');
  // longe do buraco negro vale a vis-viva de Newton: v² = 2·ra/(rp(rp + ra))
  rel(O.velocidadeLocalPeriastro(1e6, 3e6), Math.sqrt(2 * 3e6 / (1e6 * 4e6)), 3e-6, 'vis-viva');
});

test('precessão medida na geodésica integrada = integral elíptica exata (rp = 10M, ra = 30M)', () => {
  const res = orbitaGeodesica(10, 30);
  const az = O.azimuteAcumulado(xy(res.pontos));
  const fis = res.eventos.filter((e) => e.tipo === 'periastro').map((e) => {
    const i = res.pontos.findIndex((p) => p.lambda >= e.lambda);
    return O.desenrolarAngulo(e.fi, az[Math.max(0, i)]);
  });
  assert.ok(fis.length >= 4, `periastros encontrados: ${fis.length}`);
  rel(O.precessaoPorVolta(fis), O.precessaoExataGeom(10, 30), 1e-6, 'precessão por volta');
  for (const e of res.eventos.filter((q) => q.tipo === 'apoastro')) rel(e.r, 30, 1e-7, 'apoastro');
  for (const e of res.eventos.filter((q) => q.tipo === 'periastro')) rel(e.r, 10, 1e-7, 'periastro');
});

test('precessão forte (rp = 6,5M) passa de meia volta e continua certa', () => {
  const res = orbitaGeodesica(6.5, 12, 4);
  const az = O.azimuteAcumulado(xy(res.pontos));
  const fis = res.eventos.filter((e) => e.tipo === 'periastro').map((e) => O.desenrolarAngulo(e.fi, az[res.pontos.findIndex((p) => p.lambda >= e.lambda)]));
  const exata = O.precessaoExataGeom(6.5, 12);
  assert.ok(exata > Math.PI, `a precessão exata (${exata}) deveria passar de π`);
  rel(O.precessaoPorVolta(fis), exata, 1e-6);
});

test('desvio da luz medido na geodésica = quadratura exata (fraco, forte e com volta completa)', () => {
  const m = kerrSchild(0), r0 = 1e4;
  for (const b of [30, 10, 6, 5.25]) {
    const X = Math.sqrt(r0 * r0 - b * b);
    const est = estadoInicialEstatico(m, [0, -X, b, 0], [1, 0, 0], 'nula');
    const c = constantes(m, est.x, est.u), bEf = Math.abs(c.Lz / c.E);
    const res = integrarGeodesica(m, est, { rMax: r0 * 1.0001, tol: 1e-12, maxPassos: 2e5, lambdaMax: 1e7 });
    assert.equal(res.fim, 'escapou', `b = ${b}`);
    const exato = O.desvioLuzExatoGeom(bEf);
    perto(O.desvioAcumulado(xy(res.pontos)), exato, 2e-6 + 1e-5 * exato, `b = ${b}M`);
  }
  // com b = 5,25M o fóton dá mais de uma volta em torno do buraco negro antes de escapar
  assert.ok(O.desvioLuzExatoGeom(5.25) > Math.PI);
});

test('Newton: órbita circular fecha, conserva energia e momento angular', () => {
  const r = 100, v = Math.sqrt(1 / r), T = 2 * Math.PI * r ** 1.5;
  const res = N.trajetoriaNewtoniana({ x0: [r, 0, 0], v0: [0, v, 0], tMax: 10 * T, rMax: 1e5 });
  const fim = res.pontos[res.pontos.length - 1];
  rel(fim.t, 10 * T, 1e-12, 'tempo final');
  perto(Math.hypot(fim.x[0] - r, fim.x[1]), 0, 1e-6 * r, 'volta ao ponto de partida depois de 10 períodos');
  const E0 = N.energiaNewton([r, 0, 0], [0, v, 0]);
  perto(N.energiaNewton(fim.x, fim.v) / E0, 1, 1e-9, 'energia');
  perto(N.momentoAngularNewton(fim.x, fim.v)[2] / (r * v), 1, 1e-9, 'momento angular');
});

test('Newton: elipse de Kepler não precessa e reproduz rp e ra', () => {
  const rp = 10, ra = 30, vp = Math.sqrt(2 * ra / (rp * (rp + ra)));
  const res = N.trajetoriaNewtoniana({ x0: [rp, 0, 0], v0: [0, vp, 0], tMax: 6 * 2 * Math.PI * 20 ** 1.5, rMax: 1e5, eventos: ['periastro', 'apoastro'] });
  const az = O.azimuteAcumulado(res.pontos.map((p) => p.x));
  const fis = res.eventos.filter((e) => e.tipo === 'periastro').map((e) => O.desenrolarAngulo(e.fi, az[res.pontos.findIndex((p) => p.t >= e.t)]));
  assert.ok(fis.length >= 4);
  perto(O.precessaoPorVolta(fis), 0, 1e-8, 'sem precessão');
  for (const e of res.eventos.filter((q) => q.tipo === 'apoastro')) rel(e.r, ra, 1e-8, 'apoastro');
  // a cônica analítica bate com o integrador
  const con = O.conicaNewtoniana(rp, ra, 4);
  perto(Math.hypot(...con[0]), rp, 1e-12); perto(Math.hypot(...con[2]), ra, 1e-12);
});

test('queda radial: Newton (integrador × cicloide) e Schwarzschild (geodésica × MTW 31.10)', () => {
  const nt = N.trajetoriaNewtoniana({ x0: [100, 0, 0], v0: [0, 0, 0], rMin: 10, tMax: 1e6 });
  assert.equal(nt.fim, 'colidiu');
  rel(nt.t, N.tempoQuedaNewton(100, 10), 1e-8, 'tempo de Newton');
  // geodésica radial a partir do repouso em r0 = 10M até r = 3M
  const m = kerrSchild(0), r0 = 10;
  const est = estadoInicialEstatico(m, [0, r0, 0, 0], [0, 0, 0], 'temporal');
  const res = integrarGeodesica(m, est, { rAlvo: 3, tol: 1e-12, lambdaMax: 1e4 });
  assert.equal(res.fim, 'alvo');
  rel(res.lambda, S.tempoProprioQuedaRadial(r0, 3), 1e-8, 'tempo próprio');
  const tLonge = tempoBL(0, res.estado.x[0], 3) - tempoBL(0, 0, r0);
  rel(tLonge, S.tempoCoordenadoQuedaRadial(r0, 3), 1e-7, 'tempo de quem está longe');
  // o tempo próprio tem a mesma fórmula do tempo de Newton; o de longe diverge no horizonte
  perto(S.tempoProprioQuedaRadial(r0, 2.5), N.tempoQuedaNewton(r0, 2.5), 1e-12);
  assert.ok(S.tempoCoordenadoQuedaRadial(r0, 2 + 1e-9) > S.tempoCoordenadoQuedaRadial(r0, 2 + 1e-3) + 20);
  assert.throws(() => S.tempoCoordenadoQuedaRadial(r0, 2), /fora do horizonte/);
  perto(S.tempoProprioQuedaRadial(r0, 0), Math.PI * Math.sqrt(r0 ** 3 / 8), 1e-12, 'chega ao centro em tempo próprio finito');
});

test('relógios: Terra, GPS, estrela de nêutrons e limites', () => {
  perto(R.desvioRitmo({ tipo: 'estatico', M: K.M_terra, r: K.R_terra }), 6.95352e-10, 2e-15, 'superfície da Terra');
  // GPS (sem a rotação da Terra): estático no chão × órbita circular de 26 561,75 km ≈ 38,5 μs por dia
  const chao = { tipo: 'estatico', M: K.M_terra, r: K.R_terra }, gps = { tipo: 'orbita', M: K.M_terra, r: 26561.75e3 };
  const dif = (R.atrasoPorDia(chao) - R.atrasoPorDia(gps)) * 1e6;
  assert.ok(dif > 38.3 && dif < 38.8, `GPS adianta ${dif} μs/dia`);
  perto(R.taxaRelogioSituacao({ tipo: 'estatico', M: 1.4 * K.M_sol, r: 12e3 }), S.taxaRelogioEstatico(1.4 * K.M_sol, 12e3), 1e-15);
  perto(R.taxaRelogioSituacao({ tipo: 'orbita', M: K.M_sol, r: S.raioISCO(K.M_sol) }), Math.SQRT1_2, 1e-15);
  assert.equal(R.desvioRitmo({ tipo: 'distante' }), 0);
  assert.throws(() => R.desvioRitmo({ tipo: 'estatico', M: K.M_sol, r: 2000 }), /horizonte/);
  assert.throws(() => R.desvioRitmo({ tipo: 'orbita', M: K.M_sol, r: 4000 }), /esfera de fótons/);
  // desvio para o vermelho em km/s: anã branca de 1 M☉ e 5 800 km. Com x = GM/(Rc²), z = x + (3/2)x² + O(x³)
  const vz = R.desvioVermelhoVelocidade(K.M_sol, 5.8e6), x = K.GM_sol / (5.8e6 * K.c ** 2);
  rel(vz, K.c * (x + 1.5 * x * x), 1e-6, 'c·z pela série até 2ª ordem');
  rel(vz, K.c * (1 / Math.sqrt(1 - 2 * K.GM_sol / (K.c ** 2 * 5.8e6)) - 1), 1e-9, 'forma estável = forma direta');
});

test('inspiral no tempo: identidades de Peters–Mathews e fim do modelo', () => {
  const m1 = 36 * K.M_sol, m2 = 29 * K.M_sol, a0 = 2e6, D = 410e6 * K.pc;
  const aFim = W.separacaoFinalModelo(m1, m2);
  rel(aFim, 6 * K.G * (m1 + m2) / K.c ** 2, 1e-14);
  const tFim = W.tempoAteSeparacao(m1, m2, a0, aFim), Mc = W.massaChirp(m1, m2);
  for (const t of [0, 0.3 * tFim, 0.9 * tFim, 0.999 * tFim]) {
    const e = W.estadoInspiral(m1, m2, a0, t, { D, aFim });
    rel(e.fOnda, W.frequenciaPorTempoRestante(Mc, e.tau), 1e-12, 'f por a = f por τ');
    rel(e.fOnda, W.frequenciaOndas(m1, m2, e.a), 1e-12);
    // a fase cresce com dΦ/dt = 2π f_órbita
    const h = 1e-6 * tFim, mais = W.estadoInspiral(m1, m2, a0, Math.min(t + h, tFim), { aFim }), menos = W.estadoInspiral(m1, m2, a0, Math.max(t - h, 0), { aFim });
    rel((mais.fase - menos.fase) / (mais.t - menos.t), 2 * Math.PI * e.fOrbita, 1e-5, 'dΦ/dt');
    assert.ok(e.hMais <= e.h0 && e.h0 > 1e-23 && e.h0 < 1e-19, `h0 = ${e.h0}`);
  }
  const fim = W.estadoInspiral(m1, m2, a0, 2 * tFim, { aFim });
  assert.equal(fim.terminado, true);
  rel(fim.a, aFim, 1e-12, 'para na separação final');
  // frequência das ondas na separação final 6GM/c²: c³/(6^{3/2} π G M)
  rel(fim.fOnda, K.c ** 3 / (6 ** 1.5 * Math.PI * K.G * (m1 + m2)), 1e-12);
  // ciclos = ∫ f dt (Simpson em τ)
  const n = 2000, tau0 = W.tempoCoalescencia(m1, m2, a0), tauF = tau0 - tFim;
  let s = 0;
  for (let i = 0; i <= n; i++) { const tau = tauF + (tau0 - tauF) * i / n; s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * W.frequenciaPorTempoRestante(Mc, tau); }
  rel(W.ciclosOnda(m1, m2, a0, aFim), s * (tau0 - tauF) / (3 * n), 1e-6, 'ciclos');
  // centro de massa parado na origem e separação correta
  const e = W.estadoInspiral(m1, m2, a0, 0.5 * tFim, { aFim }), c = W.corposInspiral(m1, m2, e);
  for (let k = 0; k < 3; k++) perto(m1 * c.x1[k] + m2 * c.x2[k], 0, 1e-6 * a0 * (m1 + m2));
  rel(Math.hypot(...c.x1.map((q, k) => q - c.x2[k])), e.a, 1e-12);
  // estrelas de nêutrons se tocam antes de 6GM/c² quando os raios somam mais
  rel(W.separacaoFinalModelo(1.4 * K.M_sol, 1.4 * K.M_sol, 13e3, 13e3), 26e3, 1e-12);
});

test('limite de Roche: Terra–Lua (satélite fluido ≈ 18 400 km; rígido ≈ 9 500 km)', () => {
  const mLua = 7.342e22, RLua = 1.7374e6;
  rel(limiteRoche(K.M_terra, mLua, RLua), 1.837e7, 5e-3, 'fluido');
  rel(limiteRoche(K.M_terra, mLua, RLua, 'rigido'), 9.49e6, 5e-3, 'rígido');
  assert.throws(() => limiteRoche(K.M_terra, mLua, RLua, 'gasoso'));
});

test('lente: microlente na Via Láctea, anel e foco mínimo do Sol', () => {
  const kpc = 1e3 * K.pc, g = L.geometriaLente({ M: 0.3 * K.M_sol, DL: 4 * kpc, DS: 8 * kpc, beta: 0 });
  rel(g.thetaE * 180 / Math.PI * 3600e3, 0.5527, 2e-3, 'θ_E ≈ 0,55 milissegundo de arco');
  assert.equal(g.ampliacoes, null, 'fonte alinhada: anel');
  const g1 = L.geometriaLente({ M: 0.3 * K.M_sol, DL: 4 * kpc, DS: 8 * kpc, beta: g.thetaE });
  rel(g1.ampliacoes.total, 3 / Math.sqrt(5), 1e-12, 'u = 1 → μ = 3/√5');
  rel(g1.RE / K.UA, g.thetaE * 4 * kpc / K.UA, 1e-12);
  const d = L.distanciaFocalMinima(K.M_sol, K.R_sol) / K.UA;
  assert.ok(d > 540 && d < 555, `foco mínimo do Sol: ${d} UA`);
  assert.throws(() => L.geometriaLente({ M: K.M_sol, DL: 2, DS: 1 }));
});

test('azimute acumulado e desvio acumulado em curvas conhecidas', () => {
  const espiral = Array.from({ length: 601 }, (_, i) => { const f = 6 * Math.PI * i / 600; return [Math.cos(f) * (1 + i / 600), Math.sin(f) * (1 + i / 600)]; });
  const az = O.azimuteAcumulado(espiral);
  perto(az[600] - az[0], 6 * Math.PI, 1e-12, 'três voltas');
  const reta = [[-5, 1], [0, 1], [5, 1]];
  perto(O.desvioAcumulado(reta), 0, 1e-15, 'reta não desvia');
  assert.equal(O.precessaoPorVolta([1]), null);
  perto(comprimentoGeometrico(K.M_sol), 1476.6250, 1e-3);
});
