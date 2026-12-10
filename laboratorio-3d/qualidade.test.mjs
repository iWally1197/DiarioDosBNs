import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizar, percentil, Adaptador, abaixo, acima, NIVEIS, ROTULOS } from './qualidade.js';

test('nomes antigos gravados no navegador continuam valendo', () => {
  assert.equal(normalizar('alta'), 'alto');
  assert.equal(normalizar('equilibrada'), 'medio');
  assert.equal(normalizar('leve'), 'baixo');
  assert.equal(normalizar('Médio'), 'auto'); // valor desconhecido volta ao automático
  assert.equal(normalizar(undefined), 'auto');
  for (const n of ['auto', ...NIVEIS]) assert.equal(normalizar(n), n);
});

test('rótulos Alto, Médio e Baixo', () => {
  assert.deepEqual([ROTULOS.alto, ROTULOS.medio, ROTULOS.baixo], ['Alto', 'Médio', 'Baixo']);
  assert.equal(abaixo('alto'), 'medio'); assert.equal(abaixo('baixo'), 'baixo');
  assert.equal(acima('baixo'), 'medio'); assert.equal(acima('alto'), 'alto');
});

test('percentil 95', () => {
  const v = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(percentil(v, 0.95), 96);
  assert.equal(percentil([], 0.95), 0);
});

test('adaptador baixa com quadros lentos e não oscila logo depois', () => {
  const a = new Adaptador({ janela: 10 });
  let t = 10000, r = null;
  for (let i = 0; i < 10; i++) r = a.registrar(60, t);
  assert.equal(r, 'baixar');
  // quadros rápidos logo depois da baixa: ainda não sobe (espera 8 s)
  t += 3000; for (let i = 0; i < 10; i++) r = a.registrar(16.7, t);
  assert.equal(r, null);
  t += 9000; for (let i = 0; i < 10; i++) r = a.registrar(16.7, t);
  assert.equal(r, 'subir');
});

test('adaptador ignora picos isolados abaixo do p95', () => {
  const a = new Adaptador({ janela: 100 });
  let r = null;
  for (let i = 0; i < 100; i++) r = a.registrar(i < 3 ? 200 : 17, 50000);
  assert.notEqual(r, 'baixar');
});

test('ControleQualidade: Baixo pula quadros acima de 30 por segundo e só mede quadros seguidos', async () => {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  globalThis.devicePixelRatio = 3; globalThis.matchMedia = () => ({ matches: false }); globalThis.innerWidth = 1280;
  const { ControleQualidade } = await import('./qualidade.js');
  const mudou = [];
  const q = new ControleQualidade({ chave: 't', inicial: 'baixo', aoMudar: (n) => mudou.push(n) });
  assert.equal(q.nivel, 'baixo'); assert.equal(q.dpr(), 1);
  assert.equal(q.esperar(0), false); q.desenhou(0, true);
  assert.equal(q.esperar(16.7), true); assert.equal(q.esperar(33.4), false);
  // pausa longa entre animações não conta como quadro lento
  q.desenhou(33.4, false); q.desenhou(5000, true); assert.equal(q.adaptador.custos.length, 0);
  q.escolher('equilibrada'); assert.equal(q.nivel, 'medio'); assert.equal(q.dpr(), 1.5); assert.equal(mem.get('t'), 'medio');
  assert.deepEqual(mudou, ['medio']);
  // automático baixa com quadros lentos seguidos
  q.escolher('auto'); q.trocar('alto');
  let t = 20000; for (let i = 0; i < 95; i++) { t += 60; q.desenhou(t, true); }
  assert.equal(q.nivel, 'medio');
});
