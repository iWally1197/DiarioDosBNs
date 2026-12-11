import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K, comprimentoGeometrico, tempoGeometrico, radParaArcsec } from './constantes.js';
import * as D from './dual.js';
import { passoDP5, integrarAdaptativo } from './integradores.js';

const perto = (a, b, tolRel, msg) => assert.ok(Math.abs(a - b) <= tolRel * Math.abs(b), `${msg ?? ''} ${a} ≠ ${b} (tol ${tolRel})`);

test('constantes: raio de Schwarzschild do Sol = 2953,25 m (2GM☉/c²)', () => {
  // 2 × 1,3271244e20 / 299792458² = 2953,2501 m
  assert.ok(Math.abs(2 * comprimentoGeometrico(K.M_sol) - 2953.2501) < 0.001);
  perto(tempoGeometrico(K.M_sol), 4.925490e-6, 1e-6, 'GM☉/c³');
  perto(K.pc, 3.0856775814913673e16, 1e-15, 'parsec');
  perto(radParaArcsec(Math.PI / 180), 3600, 1e-15);
});

test('constantes: massas não positivas são recusadas', () => {
  assert.throws(() => comprimentoGeometrico(0), RangeError);
  assert.throws(() => comprimentoGeometrico(-1), RangeError);
  assert.throws(() => comprimentoGeometrico(NaN), RangeError);
});

test('duais: derivadas parciais exatas iguais às diferenças finitas', () => {
  const f = (x, y) => D.div(D.mul(D.sin(x), D.sqrt(y)), D.add(x, D.mul(D.pow(y, 2), D.cos(x))));
  const fn = (x, y) => Math.sin(x) * Math.sqrt(y) / (x + y * y * Math.cos(x));
  const x0 = 0.7, y0 = 1.3, h = 1e-6;
  const r = f(D.variavel(x0, 0, 2), D.variavel(y0, 1, 2));
  perto(r[0], fn(x0, y0), 1e-15);
  perto(r[1], (fn(x0 + h, y0) - fn(x0 - h, y0)) / (2 * h), 1e-8, '∂f/∂x');
  perto(r[2], (fn(x0, y0 + h) - fn(x0, y0 - h)) / (2 * h), 1e-8, '∂f/∂y');
  assert.equal(D.add(2, 3), 5, 'números comuns continuam números');
});

test('DP5: oscilador harmônico em 10 períodos com erro < 1e-9', () => {
  const f = (y) => [y[1], -y[0]];
  const T = 20 * Math.PI;
  const r = integrarAdaptativo(f, [1, 0], { ate: T, tol: 1e-12, h0: 0.01 });
  assert.equal(r.motivo, 'fim');
  assert.ok(Math.abs(r.y[0] - 1) < 1e-9 && Math.abs(r.y[1]) < 1e-9, `${r.y}`);
});

test('DP5: ordem de convergência ≈ 5 (erro cai ~32× com metade do passo)', () => {
  const f = (y) => [y[1], -y[0]];
  const erroCom = (n) => {
    let y = [1, 0]; const h = 2 * Math.PI / n;
    for (let i = 0; i < n; i++) y = passoDP5(f, y, h).y;
    return Math.hypot(y[0] - 1, y[1]);
  };
  const razao = erroCom(20) / erroCom(40);
  assert.ok(razao > 25 && razao < 45, `razão ${razao}`);
});
