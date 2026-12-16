/* Diário dos BNs — Reações Químicas 3D: testes da química (sem desenho). node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerFormula, massaMolar, formatar } from './formula.js';

const obj = (m) => Object.fromEntries([...m].sort());

test('fórmula: índices simples e subscritos Unicode', () => {
  assert.deepEqual(obj(lerFormula('H2O').contagem), { H: 2, O: 1 });
  assert.deepEqual(obj(lerFormula('H₂O').contagem), { H: 2, O: 1 });
  assert.equal(lerFormula('H2O').bonita, 'H₂O');
  assert.equal(lerFormula(' NaCl ').normal, 'NaCl');
});

test('fórmula: parênteses, colchetes e hidratos', () => {
  assert.deepEqual(obj(lerFormula('Ca(OH)2').contagem), { Ca: 1, H: 2, O: 2 });
  assert.deepEqual(obj(lerFormula('Al2(SO4)3').contagem), { Al: 2, O: 12, S: 3 });
  assert.deepEqual(obj(lerFormula('K4[Fe(CN)6]').contagem), { C: 6, Fe: 1, K: 4, N: 6 });
  assert.deepEqual(obj(lerFormula('CuSO4·5H2O').contagem), { Cu: 1, H: 10, O: 9, S: 1 });
  assert.deepEqual(obj(lerFormula('CuSO4.5H2O').contagem), { Cu: 1, H: 10, O: 9, S: 1 });
  assert.deepEqual(obj(lerFormula('CH3COOH').contagem), { C: 2, H: 4, O: 2 });
});

test('fórmula: elemento inexistente', () => {
  const r = lerFormula('Xx2');
  assert.equal(r.ok, false);
  assert.match(r.erro, /inexistente/);
  assert.equal(r.posicao, 0);
});

test('fórmula: minúscula ambígua ganha sugestão, nunca interpretação silenciosa', () => {
  const r = lerFormula('co2');
  assert.equal(r.ok, false);
  assert.equal(r.sugestao, 'CO₂');
  const n = lerFormula('nacl');
  assert.equal(n.ok, false);
  assert.equal(n.sugestao, 'NaCl');
});

test('fórmula: erros de estrutura', () => {
  assert.equal(lerFormula('').ok, false);
  assert.match(lerFormula('H2O)').erro, /parêntese/);
  assert.match(lerFormula('(OH').erro, /parêntese/);
  assert.match(lerFormula('H0').erro, /índice/);
  assert.match(lerFormula('H2O!').erro, /caractere/);
  assert.match(lerFormula('2H2O').erro, /coeficiente/);
});

test('fórmula: massa molar e formatação', () => {
  assert.ok(Math.abs(massaMolar(lerFormula('H2O').contagem) - 18.015) < 0.01);
  assert.ok(Math.abs(massaMolar(lerFormula('CaCO3').contagem) - 100.09) < 0.02);
  assert.equal(formatar('Al2(SO4)3'), 'Al₂(SO₄)₃');
});
