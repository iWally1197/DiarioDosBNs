/* Diário dos BNs — Laboratório de Pilhas: testes do guia de conceitos e dos desafios. node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { analisarPilha } from './pilha.js';
import { CONCEITOS, licao } from './conceitos.js';
import { DESAFIOS, verificar, responderAnodo } from './desafios.js';
import { diagnosticar, montagemDaniell, montagemVazia } from './montagem.js';

const pilha = (m1, m2, o = {}) => analisarPilha({ e1: { metal: m1, c: o.c1 ?? 1 }, e2: { metal: m2, c: o.c2 ?? 1 }, ponte: o.ponte || 'KNO3', T: 25, invertido: !!o.inv });

test('guia: as 9 lições pedidas, na ordem', () => {
  assert.deepEqual(CONCEITOS.map((c) => c.id), ['pilha', 'anodo', 'catodo', 'oxidacao', 'reducao', 'ponte', 'ddp', 'voltimetro', 'nernst']);
  for (const c of CONCEITOS) assert.ok(c.titulo && c.texto.length >= 2 && c.acao, c.id);
});

test('lições trazem exemplos com os números da pilha montada', () => {
  const p = pilha('Zn', 'Cu');
  assert.match(licao('anodo', p).exemplo, /zinco/i);
  assert.match(licao('catodo', p).exemplo, /cobre/i);
  assert.match(licao('oxidacao', p).exemplo, /Zn\(s\) → Zn²⁺\(aq\) \+ 2 e⁻/);
  assert.match(licao('ddp', p).exemplo, /\+0,34 − \(−0,76\) = \+1,10 V/);
  assert.match(licao('ponte', p).exemplo, /KNO₃/);
  const q = pilha('Mg', 'Ag', { c2: 0.01 });
  assert.match(licao('nernst', q).exemplo, /0,01/);
  assert.match(licao('anodo', pilha('Cu', 'Cu')).exemplo, /não há ânodo/i);
});

test('desafios: lista com os três exemplos do pedido', () => {
  const t = DESAFIOS.map((d) => d.titulo).join(' | ');
  assert.match(t, /potencial-padrão superior a 1,0 V/);
  assert.match(t, /maior potencial-padrão/);
  assert.match(t, /qual eletrodo funciona como ânodo/i);
  assert.ok(DESAFIOS.length >= 8);
});

test('desafio: pilha com E° > 1,0 V', () => {
  assert.equal(verificar('e0-1v', { res: pilha('Zn', 'Cu') }).feito, true);
  assert.equal(verificar('e0-1v', { res: pilha('Fe', 'Cu') }).feito, false);
});

test('desafio: maior potencial-padrão é Mg/Ag em qualquer ordem', () => {
  assert.equal(verificar('maior-e0', { res: pilha('Mg', 'Ag') }).feito, true);
  assert.equal(verificar('maior-e0', { res: pilha('Ag', 'Mg') }).feito, true);
  const r = verificar('maior-e0', { res: pilha('Al', 'Ag') });
  assert.equal(r.feito, false); assert.ok(r.dica);
});

test('desafio: identificar o ânodo pela resposta', () => {
  const p = pilha('Ag', 'Cu');           // ânodo é o eletrodo 2 (Cu)
  assert.equal(responderAnodo(p, 2).certo, true);
  const errado = responderAnodo(p, 1);
  assert.equal(errado.certo, false); assert.match(errado.explicacao, /menor potencial/);
});

test('desafios da simulação, da ponte, da concentração e da montagem livre', () => {
  assert.equal(verificar('leitura-negativa', { res: pilha('Ag', 'Cu') }).feito, true);
  assert.equal(verificar('leitura-negativa', { res: pilha('Ag', 'Cu', { inv: true }) }).feito, false);
  assert.equal(verificar('concentracao', { res: pilha('Zn', 'Zn', { c1: 0.01 }) }).feito, true);
  assert.equal(verificar('concentracao', { res: pilha('Zn', 'Zn', { c1: 0.5 }) }).feito, false);
  assert.equal(verificar('ponte-errada', { res: pilha('Zn', 'Ag', { ponte: 'KCl', c2: 0.1 }) }).feito, true);
  assert.equal(verificar('descarregar', { st: { fim: { motivo: 'cation-catodo' } } }).feito, true);
  assert.equal(verificar('descarregar', { st: { fim: null } }).feito, false);
  assert.equal(verificar('montagem-livre', { diag: diagnosticar(montagemDaniell()) }).feito, true);
  assert.equal(verificar('montagem-livre', { diag: diagnosticar(montagemVazia()) }).feito, false);
});
