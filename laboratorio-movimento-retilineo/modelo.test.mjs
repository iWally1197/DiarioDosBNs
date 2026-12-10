import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITES, kmhParaMs, msParaKmh, parametros, estado, tempoParada, tempoInversao, distanciaEntre, medias, torricelli,
  cruzamentos, tempoAte, encontros, comparar, instantesAmostra, serie, extremos, validarExperimento
} from './modelo.js';

const perto = (obtido, esperado, tol = 1e-9) => assert.ok(Math.abs(obtido - esperado) <= tol, `${obtido} ≠ ${esperado}`);
const MRU = (x0, v0) => ({ tipo: 'mru', x0, v0 });
const MRUV = (x0, v0, a) => ({ tipo: 'mruv', x0, v0, a });
const FREIO = { frenagem: true };

/* ---------- casos do antigo laboratorio-mru-core.test.js ---------- */
test('MRU: x(t) = x₀ + vt', () => {
  perto(estado(MRU(0, 2), 5).x, 10);
  perto(estado(MRU(5, -3), 2).x, -1);
});
test('MRU: repouso mantém a posição e a aceleração é sempre zero', () => {
  perto(estado(MRU(-4, 0), 0).x, estado(MRU(-4, 0), 123.5).x);
  perto(estado(MRU(-4, 0), 123.5).a, 0);
});
test('MRU: deslocamento com sinal e distância não negativa', () => {
  const s = estado(MRU(5, -3), 2);
  perto(s.deslocamento, -6); perto(s.distancia, 6); assert.equal(s.sentido, 'negativo');
});
test('MRU: médias usam os mesmos estados das extremidades', () => {
  const r = medias(MRU(10, -2), 1, 4);
  perto(r.deslocamento, -6); perto(r.distancia, 6); perto(r.velocidadeMedia, -2); perto(r.rapidezMedia, 2); perto(r.aceleracaoMedia, 0);
});
test('MRU: fotocélula — sentido e sensor inalcançável', () => {
  perto(tempoAte(MRU(0, 2), 10), 5);
  perto(tempoAte(MRU(5, -3), -1), 2);
  assert.equal(tempoAte(MRU(0, 0), 3), null);
  assert.equal(tempoAte(MRU(5, 1), 0), null);
});
test('MRU: encontro analítico e restrito à duração; mesma trajetória', () => {
  const e = encontros({ id: 'a', ...MRU(0, 2) }, { id: 'b', ...MRU(10, 0) }, 8);
  perto(e.lista[0].t, 5); perto(e.lista[0].x, 10);
  assert.equal(encontros(MRU(0, 2), MRU(10, 0), 4).lista.length, 0);
  assert.equal(encontros(MRU(0, 1), MRU(0, 1), 5).mesmaTrajetoria, true);
});
test('amostras incluem o início e o instante final', () => { assert.deepEqual(instantesAmostra(5, 2), [0, 2, 4, 5]); });
test('valores não finitos e configurações inválidas são rejeitados', () => {
  assert.throws(() => estado(MRU(Infinity, 2), 1), /finito/);
  assert.throws(() => estado(MRU(0, 2), -1), /negativo/);
  assert.throws(() => instantesAmostra(5, 0), /positivo/);
  assert.throws(() => validarExperimento({ duracao: 5, intervalo: 1, moveis: [] }), /um ou dois/);
});

/* ---------- casos do antigo laboratorio-mruv-core.test.js ---------- */
test('A: partida do repouso', () => { const s = estado(MRUV(0, 0, 2), 4); perto(s.x, 16); perto(s.v, 8); });
test('B: velocidade inicial não nula', () => { const s = estado(MRUV(0, 2, 1), 3); perto(s.x, 10.5); perto(s.v, 5); });
test('C: parada instantânea', () => { const s = estado(MRUV(0, 10, -2), 5); perto(s.x, 25); perto(s.v, 0); assert.equal(s.sentido, 'repouso'); });
test('D: MRUV estrito inverte o sentido depois de parar', () => { const s = estado(MRUV(0, 10, -2), 6); perto(s.x, 24); perto(s.v, -2); assert.equal(s.sentido, 'negativo'); });
test('E: aceleração zero reproduz o MRU', () => { const s = estado(MRUV(-3, 2.5, 0), 4); perto(s.x, 7); perto(s.v, 2.5); perto(s.a, 0); assert.equal(s.comportamento, 'uniforme'); });
test('velocidade e aceleração negativas: retrógrado acelerado', () => {
  const s = estado(MRUV(4, -2, -1), 2); perto(s.x, -2); perto(s.v, -4);
  assert.equal(s.sentido, 'negativo'); assert.equal(s.comportamento, 'acelerado');
});
test('distância total difere do deslocamento quando há inversão', () => { const s = estado(MRUV(0, 10, -2), 7); perto(s.x, 21); perto(s.deslocamento, 21); perto(s.distancia, 29); });
test('frenagem até parar: depois da parada v = 0 e a = 0', () => {
  const s = estado(MRUV(0, 10, -2), 7, FREIO); perto(s.x, 25); perto(s.v, 0); perto(s.a, 0); assert.equal(s.fase, 'parado'); perto(s.distancia, 25);
});
test('fotocélula registra o instante em que o móvel para exatamente sobre ela', () => { assert.deepEqual(cruzamentos(MRUV(0, 10, -2), 25, 8, FREIO), [5]); });
test('Torricelli não escolhe sinal; v² negativo marca posição inalcançável', () => {
  perto(torricelli(MRUV(0, 10, -2), 25).v2, 0);
  const t = torricelli(MRUV(0, 10, -2), 30); perto(t.v2, -20); assert.equal(t.alcancavel, false);
});
test('fotocélula detecta passagens antes e depois da inversão', () => { assert.deepEqual(cruzamentos(MRUV(0, 10, -2), 20, 8), [2.7639320225, 7.2360679775]); });
test('encontro com duas soluções', () => {
  const e = encontros(MRUV(0, 10, -2), MRU(20, 0), 8);
  assert.equal(e.lista.length, 2); perto(e.lista[0].t, 2.7639320225); perto(e.lista[1].t, 7.2360679775);
});
test('encontro com frenagem calculado por trechos', () => {
  const e = encontros(MRUV(0, 10, -2), MRU(25, 0), 8, FREIO);
  assert.ok(e.lista.some((x) => Math.abs(x.t - 5) < 1e-9));
});
test('médias num intervalo com inversão', () => { const m = medias(MRUV(0, 10, -2), 0, 7); perto(m.velocidadeMedia, 3); perto(m.rapidezMedia, 29 / 7); perto(m.aceleracaoMedia, -2); });
test('o estado depende só do instante, não da ordem das consultas', () => {
  const m = MRUV(-3, 2.5, 1.25), ts = [0, .25, .5, 1, 2, 3.75, 6];
  const ida = ts.map((t) => estado(m, t)); ts.slice().reverse().forEach((t) => estado(m, t));
  assert.deepEqual(ts.map((t) => estado(m, t)), ida);
});
test('configuração: um ou dois móveis, identificadores únicos, faixas', () => {
  assert.equal(validarExperimento({ duracao: 12, intervalo: 1, moveis: [{ id: 'A', ...MRU(0, 1) }] }).moveis.length, 1);
  assert.throws(() => validarExperimento({ duracao: 3, intervalo: 1, moveis: [{ id: 'A', ...MRU(0, 1) }, { id: 'A', ...MRU(1, 1) }] }), /único/);
  assert.throws(() => validarExperimento({ duracao: 3, intervalo: 1, moveis: [{ id: 'A', ...MRU(0, 101) }] }), /velocidade inicial/);
  assert.throws(() => validarExperimento({ duracao: 3, intervalo: 1, moveis: [{ id: 'A', ...MRU(0, 1) }, { id: 'B', ...MRU(0, 1) }, { id: 'C', ...MRU(0, 1) }] }), /um ou dois/);
  assert.throws(() => validarExperimento({ duracao: 0, intervalo: 1, moveis: [{ id: 'A', ...MRU(0, 1) }] }), /duração/);
  assert.throws(() => validarExperimento({ duracao: 5, intervalo: 6, moveis: [{ id: 'A', ...MRU(0, 1) }] }), /intervalo/);
});

/* ---------- casos novos ---------- */
test('MRU ignora qualquer aceleração informada', () => { const p = parametros({ tipo: 'mru', x0: 0, v0: 3, a: 5 }); assert.equal(p.a, 0); perto(estado({ tipo: 'mru', x0: 0, v0: 3, a: 5 }, 2).x, 6); });
test('campo vazio é recusado com mensagem clara (não vira zero)', () => { assert.throws(() => parametros({ tipo: 'mru', x0: '', v0: 1 }), /informada/); });
test('limites da faixa são aceitos; um pouco além, recusados', () => {
  assert.doesNotThrow(() => parametros(MRUV(-LIMITES.x0, -LIMITES.v0, -LIMITES.a)));
  assert.throws(() => parametros(MRUV(0, 0, 20.001)), /aceleração/);
});
test('conversão de unidades: 72 km/h = 20 m/s, ida e volta', () => {
  perto(kmhParaMs(72), 20); perto(msParaKmh(20), 72); perto(msParaKmh(kmhParaMs(37.3)), 37.3);
});
test('exemplo de livro: MRU a 10 m/s alcança o MRUV que parte do repouso com 2 m/s² em t = 10 s', () => {
  const e = encontros(MRU(0, 10), MRUV(0, 0, 2), 20);
  // t = 0 (partem juntos) e t = 10 s, x = 100 m
  assert.equal(e.lista.length, 2); perto(e.lista[0].t, 0); perto(e.lista[1].t, 10); perto(e.lista[1].x, 100);
});
test('comparação A × B resume posições, distâncias e encontros', () => {
  const c = comparar(MRU(0, 10), MRUV(0, 0, 2), 12);
  perto(c.A.xFinal, 120); perto(c.B.xFinal, 144); perto(c.B.vFinal, 24); perto(c.separacaoFinal, 24);
  perto(c.A.distancia, 120); perto(c.B.distancia, 144); assert.equal(c.encontros.lista.length, 2);
});
test('classificação: progressivo/retrógrado e acelerado/retardado', () => {
  const m = MRUV(0, 6, -2);
  assert.deepEqual([estado(m, 1).sentido, estado(m, 1).comportamento], ['positivo', 'retardado']);
  assert.deepEqual([estado(m, 3).sentido, estado(m, 3).comportamento], ['repouso', 'repouso']);
  assert.deepEqual([estado(m, 5).sentido, estado(m, 5).comportamento], ['negativo', 'acelerado']);
  perto(tempoInversao(m), 3); perto(tempoParada(m), 3);
  assert.equal(tempoInversao(MRUV(0, 2, 1)), null); assert.equal(tempoInversao(MRU(0, 2)), null);
});
test('consistência: derivada numérica de x é v e de v é a, em vários instantes', () => {
  const m = MRUV(-7, 4.2, -1.3), h = 1e-5;
  for (const t of [0.5, 1.7, 3.23, 6.1, 9.9]) {
    perto((estado(m, t + h).x - estado(m, t - h).x) / (2 * h), estado(m, t).v, 1e-6);
    perto((estado(m, t + h).v - estado(m, t - h).v) / (2 * h), estado(m, t).a, 1e-6);
  }
});
test('distância percorrida nunca diminui com o tempo e é ≥ |deslocamento|', () => {
  for (const [m, op] of [[MRUV(3, -5, 1.5), {}], [MRUV(0, 10, -2), FREIO], [MRU(2, -1), {}]]) {
    let antes = 0;
    for (let t = 0; t <= 12; t += 0.37) { const s = estado(m, t, op); assert.ok(s.distancia >= antes - 1e-12); assert.ok(s.distancia >= Math.abs(s.deslocamento) - 1e-12); antes = s.distancia; }
  }
});
test('série inclui o vértice exato da parábola; extremos batem com o vértice', () => {
  const m = MRUV(0, 10, -2), s = serie(m, 0, 8, 7);
  const i = s.t.findIndex((t) => Math.abs(t - 5) < 1e-12);
  assert.ok(i > 0); perto(s.x[i], 25); perto(s.v[i], 0);
  const e = extremos(m, 8); perto(e.x[1], 25); perto(e.x[0], 0); perto(e.v[0], -6); perto(e.v[1], 10);
  assert.equal(s.t.length, s.x.length); assert.ok(s.t.every((t, k) => k === 0 || t >= s.t[k - 1]));
});
test('nenhum NaN nas faixas da interface', () => {
  for (const x0 of [-50, 0, 50]) for (const v0 of [-30, -0.5, 0, 0.5, 30]) for (const a of [-5, -0.1, 0, 0.1, 5]) for (const op of [{}, FREIO]) {
    const m = MRUV(x0, v0, a), s = estado(m, 7.3, op);
    for (const k of ['x', 'v', 'a', 'distancia', 'deslocamento']) assert.ok(Number.isFinite(s[k]), `${k} em ${JSON.stringify(m)}`);
    const sr = serie(m, 0, 10, 50, op); assert.ok([...sr.x, ...sr.v, ...sr.a].every(Number.isFinite));
  }
});
