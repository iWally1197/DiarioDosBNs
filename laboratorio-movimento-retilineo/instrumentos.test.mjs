import test from 'node:test';
import assert from 'node:assert/strict';
import { configParaParametros, parametrosParaConfig, montarCSV } from './instrumentos.js';

const BASE = {
  modo: 'comparar', duracao: 12, frenagem: true, chegada: 40, sensores: [0, 10],
  carros: { A: { tipo: 'mru', mru: { x0: 0, v0: 4 }, mruv: { x0: 1, v0: 2, a: 3 } }, B: { tipo: 'mruv', mru: { x0: 0, v0: 3 }, mruv: { x0: -3, v0: 0, a: 1.5 } } }
};

test('link do experimento: ida e volta preserva a configuração', () => {
  const p = configParaParametros(BASE);
  assert.equal(p.get('a'), 'mru:0:4'); assert.equal(p.get('b'), 'mruv:-3:0:1.5'); assert.equal(p.get('aba'), 'comparar');
  const c = parametrosParaConfig('?' + p.toString());
  assert.deepEqual(c, { carros: { A: { tipo: 'mru', valores: { x0: 0, v0: 4 } }, B: { tipo: 'mruv', valores: { x0: -3, v0: 0, a: 1.5 } } }, modo: 'comparar', duracao: 12, frenagem: true, chegada: 40, sensores: [0, 10] });
});

test('no modo Explorar o link leva só o carrinho A', () => {
  const p = configParaParametros({ ...BASE, modo: 'explorar' });
  assert.equal(p.has('b'), false); assert.equal(p.has('aba'), false); assert.equal(p.has('c'), false);
});

test('valores fora das faixas ou malformados são ignorados', () => {
  const c = parametrosParaConfig('?a=mruv:0:500:1&b=voo:1:2&d=9999&c=abc&s=1:x&f=0');
  assert.deepEqual(c, {});
  assert.deepEqual(parametrosParaConfig('?a=mruv:1:2&d=0.5').carros.A, { tipo: 'mruv', valores: { x0: 1, v0: 2, a: 0 } });
});

test('CSV em pt-BR: BOM, ponto e vírgula e quebra de linha do Windows', () => {
  const t = montarCSV([['t (s)', 'x (m)'], ['0,000', '-4,000']]);
  assert.ok(t.startsWith('﻿'));
  assert.equal(t.slice(1), 't (s);x (m)\r\n0,000;-4,000\r\n');
});
