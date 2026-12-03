import test from 'node:test';
import assert from 'node:assert/strict';
import { energyH, transitionH, radiusH, bohrShells, sommerfeldOrbit, keplerPosition, thomsonEquilibrium, thomsonForces, deflectionRutherford, deflectionThomson, sizeRatio, radialNodes, radialDistribution, psi, contourThreshold, Y_NORM, colorName, A0_PM } from './fisica.js';
import { MODELS, PARTS, EXPERIMENTS, PAIRS, modelById } from './dados.js';
import { ORBITALS } from '../laboratorio-quimica-tabela-periodica/orbitais.js';

const near = (a, b, tol) => Math.abs(a - b) <= tol;

test('Bohr: energias e linhas do hidrogênio', () => {
  assert.ok(near(energyH(1), -13.598, 1e-9));
  assert.ok(near(energyH(2), -3.3995, 1e-3));
  assert.equal(energyH(Infinity), 0);
  assert.equal(radiusH(3), 9);
  const ha = transitionH(3, 2);
  assert.equal(ha.kind, 'emissao'); assert.equal(ha.series, 'Balmer');
  assert.ok(near(ha.lambda, 656.5, 0.5), String(ha.lambda)); assert.equal(ha.colorName, 'vermelho');
  assert.ok(near(transitionH(4, 2).lambda, 486.3, 0.5)); assert.equal(transitionH(4, 2).colorName, 'azul-esverdeado');
  assert.ok(near(transitionH(5, 2).lambda, 434.2, 0.5));
  assert.ok(near(transitionH(6, 2).lambda, 410.3, 0.5));
  const ly = transitionH(2, 1);
  assert.ok(near(ly.lambda, 121.6, 0.3)); assert.equal(ly.region, 'ultravioleta'); assert.equal(ly.series, 'Lyman');
  assert.ok(near(transitionH(1, 2).energy, 10.2, 0.01)); assert.equal(transitionH(1, 2).kind, 'absorcao');
  assert.ok(near(transitionH(4, 3).lambda, 1875, 2)); assert.equal(transitionH(4, 3).region, 'infravermelho');
  assert.ok(near(transitionH(1, Infinity).energy, 13.598, 1e-6)); // ionização
  assert.ok(near(A0_PM, 52.9, 0.05));
});

test('camadas de Bohr–Bury e órbitas de Sommerfeld', () => {
  assert.deepEqual(bohrShells(1), [1]); assert.deepEqual(bohrShells(11), [2, 8, 1]); assert.deepEqual(bohrShells(20), [2, 8, 8, 2]);
  const c = sommerfeldOrbit(3, 3); assert.equal(c.e, 0); assert.equal(c.a, 9); assert.equal(c.b, 9);
  const s = sommerfeldOrbit(3, 1); assert.equal(s.letter, 's'); assert.equal(s.b, 3); assert.ok(near(s.e, Math.sqrt(8 / 9), 1e-12));
  // Kepler: no periélio (M = 0) o elétron está a a(1 − e) do foco; no afélio, a(1 + e)
  const [x0] = keplerPosition(9, s.e, 0); assert.ok(near(-x0, -9 * (1 - s.e), 1e-9) || near(x0, 9 * (1 - s.e), 1e-9));
  const [x1, y1] = keplerPosition(9, s.e, Math.PI); assert.ok(near(Math.hypot(x1, y1), 9 * (1 + s.e), 1e-9));
  // 2ª lei de Kepler: tempos iguais varrem áreas iguais (velocidade maior perto do foco)
  const p = (M) => keplerPosition(9, s.e, M), dM = 0.01;
  const v = (M) => Math.hypot(...p(M + dM).map((q, i) => q - p(M)[i])) / dM;
  assert.ok(v(0) > 5 * v(Math.PI));
});

test('Thomson: 2 elétrons ficam a R/2 do centro; equilíbrio sem força', () => {
  const pos = thomsonEquilibrium(2, 1);
  for (const i of [0, 1]) assert.ok(near(Math.hypot(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), 0.5, 1e-3));
  for (const N of [1, 3, 6, 10]) {
    const p = thomsonEquilibrium(N, 1);
    const F = thomsonForces(p, N, 1);
    assert.ok(Math.max(...F.map(Math.abs)) < 1e-3, `N=${N}`);
    for (let i = 0; i < N; i++) assert.ok(Math.hypot(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]) <= 1 + 1e-6, 'dentro da esfera');
  }
});

test('Rutherford x Thomson: só o núcleo concentrado desvia muito', () => {
  const d = 0.08;
  assert.ok(near(deflectionRutherford(d / 2, d), Math.PI / 2, 1e-12)); // b = d/2 → 90°
  assert.ok(deflectionRutherford(0.001, d) > 3);
  let maxT = 0;
  for (let b = 0; b < 1; b += 0.001) maxT = Math.max(maxT, deflectionThomson(b, d, 1));
  assert.ok(near(maxT, d / 2, 1e-4)); // máximo d/(2R)
  assert.ok(maxT * 180 / Math.PI < 3);
  assert.ok(sizeRatio(144, 197) > 15000 && sizeRatio(144, 197) < 25000);
});

test('orbitais do hidrogênio: nós, raio mais provável e normalização dos harmônicos', () => {
  assert.deepEqual(radialNodes(1, 0), []);
  const n2s = radialNodes(2, 0); assert.equal(n2s.length, 1); assert.ok(near(n2s[0], 2, 1e-6));
  const n3s = radialNodes(3, 0); assert.ok(near(n3s[0], 1.9019, 1e-3) && near(n3s[1], 7.0981, 1e-3));
  assert.equal(radialNodes(3, 1).length, 1); assert.equal(radialNodes(3, 2).length, 0);
  assert.ok(near(radialDistribution(1, 0, { samples: 2000 }).rPeak, 1, 0.01)); // 1s: raio mais provável = a₀
  assert.ok(near(radialDistribution(2, 1, { samples: 2000 }).rPeak, 4, 0.02));
  // soma dos quadrados dos harmônicos reais de um subnível = 2l + 1 (subnível completo é esférico)
  for (const l of [1, 2, 3]) {
    for (const [x, y, z] of [[1, 0, 0], [0.3, 0.5, Math.sqrt(1 - 0.34)], [0.6, -0.48, 0.64]]) {
      const s = ORBITALS[l].reduce((a, o) => a + (Y_NORM[o.key] * o.f(x, y, z)) ** 2, 0);
      assert.ok(near(s, 2 * l + 1, 1e-9), `l=${l}`);
    }
  }
  assert.ok(psi(2, 1, 'pz', 0, 0, 2) > 0 && psi(2, 1, 'pz', 0, 0, -2) < 0); // lobos com fases opostas
  const c = contourThreshold(1, 0, 's', { N: 24 });
  assert.ok(c.threshold > 0 && c.threshold < c.max);
});

test('conteúdo: 6 modelos completos, partes, experiências e pares', () => {
  assert.deepEqual(MODELS.map((m) => m.id), ['dalton', 'thomson', 'rutherford', 'bohr', 'sommerfeld', 'quantico']);
  for (const m of MODELS) {
    for (const k of ['scientist', 'context', 'idea', 'year', 'nucleus', 'electron']) assert.ok(m[k]?.length > 2, `${m.id}.${k}`);
    for (const k of ['evidence', 'contributions', 'limitations', 'simplifications']) assert.ok(m[k].length >= 2, `${m.id}.${k}`);
  }
  assert.ok(Object.keys(PARTS).length >= 20);
  assert.equal(EXPERIMENTS.length, 4);
  for (const e of EXPERIMENTS) { assert.ok(modelById(e.model)); assert.ok(e.steps.length >= 3); }
  for (const [a, b] of PAIRS) assert.ok(modelById(a) && modelById(b));
  assert.equal(colorName(410), 'violeta');
});
