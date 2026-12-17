/* Diário dos BNs — Laboratório de Pilhas: testes da comparação e do diagnóstico da montagem livre. node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { compararPilhas } from './comparacao.js';
import { diagnosticar, montagemVazia, montagemDaniell } from './montagem.js';

const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} esperado ${b}, obtido ${a}`);
const codigos = (d) => d.problemas.map((p) => p.codigo);

test('comparação: Zn/Cu × Mg/Cu — tensões, maior e diferença', () => {
  const r = compararPilhas([{ e1: { metal: 'Zn', c: 1 }, e2: { metal: 'Cu', c: 1 } }, { e1: { metal: 'Mg', c: 1 }, e2: { metal: 'Cu', c: 1 } }], { ponte: 'KNO3', T: 25 });
  assert.deepEqual(r.linhas.map((l) => l.letra), ['A', 'B']);
  perto(r.linhas[0].pilha.E, 1.1037, 1e-4); perto(r.linhas[1].pilha.E, 2.7139, 1e-4);
  assert.equal(r.maior, 'B'); assert.equal(r.menor, 'A');
  assert.ok(r.diferencas.some((t) => /B/.test(t) && /1,61 V a mais que A/.test(t)), r.diferencas.join(' | '));
  assert.equal(r.linhas[1].pilha.anodo, 1);
});

test('comparação: aceita de 2 a 4 montagens', () => {
  const c = { e1: { metal: 'Zn', c: 1 }, e2: { metal: 'Cu', c: 1 } };
  assert.throws(() => compararPilhas([c], {}), /2 a 4/);
  assert.throws(() => compararPilhas([c, c, c, c, c], {}), /2 a 4/);
  assert.equal(compararPilhas([c, c, c, c], {}).linhas.length, 4);
});

test('montagem certa (Daniell) vira pilha com leitura calculada', () => {
  const d = diagnosticar(montagemDaniell());
  assert.equal(d.estado, 'pilha'); assert.equal(d.problemas.filter((p) => p.nivel === 'erro').length, 0);
  perto(d.leitura, 1.1037, 1e-4);
  assert.equal(d.pilha.anodo, 1);
});

test('montagem vazia: lista o que falta, na ordem de montar', () => {
  const d = diagnosticar(montagemVazia());
  assert.equal(d.estado, 'incompleta'); assert.equal(d.leitura, null);
  const c = codigos(d);
  for (const k of ['eletrodo-fora', 'sem-ponte', 'sem-voltimetro']) assert.ok(c.includes(k), k);
  assert.ok(c.indexOf('eletrodo-fora') < c.indexOf('sem-voltimetro'));
  for (const p of d.problemas) assert.ok(p.correcao, `${p.codigo} sem orientação`);
});

test('eletrodo num béquer vazio, sem ponte e fio solto: três erros ao mesmo tempo', () => {
  const m = montagemDaniell();
  m.bequer.B = null; m.ponte = null; m.fios[1] = false;
  const c = codigos(diagnosticar(m));
  for (const k of ['bequer-vazio', 'sem-ponte', 'fio-solto']) assert.ok(c.includes(k), `${k} em ${c}`);
});

test('não convencionais: reação direta × eletrodo sem o próprio íon × água destilada', () => {
  const zn = montagemDaniell(); zn.bequer.A = { metal: 'Cu', anion: 'sulfato', c: 1 };       // Zn em CuSO₄
  const a = diagnosticar(zn);
  assert.equal(a.estado, 'nao-convencional'); assert.equal(a.leitura, null);
  const ra = a.problemas.find((p) => p.codigo === 'reacao-direta');
  assert.ok(ra && /Zn\(s\) \+ Cu²⁺\(aq\) → Zn²⁺\(aq\) \+ Cu\(s\)/.test(ra.texto), ra?.texto);
  const cu = montagemDaniell(); cu.bequer.B = { metal: 'Zn', anion: 'sulfato', c: 1 };       // Cu em ZnSO₄
  const b = diagnosticar(cu);
  assert.ok(codigos(b).includes('sem-ion-proprio')); assert.equal(b.leitura, null);
  const ag = montagemDaniell(); ag.bequer.A = { agua: true };
  const c = diagnosticar(ag);
  assert.ok(codigos(c).includes('agua')); assert.equal(c.leitura, null);
});

test('os dois eletrodos no mesmo béquer: não convencional, sem leitura', () => {
  const m = montagemDaniell(); m.eletrodos[1].local = 'A';
  const d = diagnosticar(m);
  assert.ok(codigos(d).includes('mesmo-bequer')); assert.equal(d.leitura, null);
});

test('ponte incompatível: a pilha existe, mas com aviso', () => {
  const m = montagemDaniell(); m.eletrodos[1].metal = 'Ag'; m.bequer.B = { metal: 'Ag', anion: 'nitrato', c: 0.1 }; m.ponte = 'KCl';
  const d = diagnosticar(m);
  assert.equal(d.estado, 'pilha');
  assert.ok(d.problemas.some((p) => p.codigo === 'ponte-incompativel' && p.nivel === 'atencao'));
  assert.equal(d.pilha.confiavel, false);
});

test('mesmo metal e mesma concentração: pilha montada certa, 0 V', () => {
  const m = montagemDaniell(); m.eletrodos[1].metal = 'Zn'; m.bequer.B = { metal: 'Zn', anion: 'sulfato', c: 1 };
  const d = diagnosticar(m);
  assert.equal(d.estado, 'pilha'); assert.equal(d.leitura, 0);
});

test('solução com sal impossível é recusada', () => {
  const m = montagemDaniell(); m.eletrodos[1].metal = 'Ag'; m.bequer.B = { metal: 'Ag', anion: 'cloreto', c: 0.1 };
  assert.ok(codigos(diagnosticar(m)).includes('sal-impossivel'));
});
