/* Diário dos BNs — Reações Químicas 3D: testes da química (sem desenho). node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerFormula, massaMolar, formatar, textoContagem } from './formula.js';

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

/* ---------- Task 2: base de substâncias e modelos 3D ---------- */
import { SUBSTANCIAS, substancia, reconhecer, porId } from './substancias.js';
import { solubilidade } from './ions.js';
import { estrutura } from './estrutura.js';

const centro = (id) => estrutura(porId(id)).centros[0];
const contar = (m) => { const c = new Map(); for (const a of m.atomos) c.set(a.s, (c.get(a.s) || 0) + 1); return c; };

test('base: reconhecimento pela fórmula digitada', () => {
  assert.equal(reconhecer('H2O').sub.nome, 'Água');
  assert.equal(reconhecer('NaCl').sub.nome, 'Cloreto de sódio');
  assert.equal(reconhecer('Al2(SO4)3').sub.nome, 'Sulfato de alumínio');
  assert.equal(reconhecer('CH3COOH').sub.classe, 'acido');
  assert.equal(reconhecer('Ca(OH)2').sub.classe, 'base');
  const oct = reconhecer('C8H18');
  assert.equal(oct.ok, true);
  assert.equal(oct.sub, null);
  assert.match(oct.aviso, /não está na base/);
  assert.equal(reconhecer('xx').ok, false);
  assert.equal(substancia('AgOH'), null); // não existe como sólido estável
});

test('base: toda substância tem fórmula legível, nome e estado', () => {
  assert.ok(SUBSTANCIAS.length >= 120);
  const chaves = new Set();
  for (const s of SUBSTANCIAS) {
    const r = lerFormula(s.formula);
    assert.ok(r.ok, s.formula);
    assert.equal(s.chave, textoContagem(r.contagem), s.formula);
    assert.ok(!chaves.has(s.chave), 'duplicada ' + s.chave);
    chaves.add(s.chave);
    assert.ok(s.nome && ['g', 'l', 's', 'aq'].includes(s.estado), s.formula);
  }
});

test('modelo 3D: geometrias do VSEPR (obrigatórias)', () => {
  const agua = centro('h2o');
  assert.equal(agua.nome, 'Angular');
  assert.ok(Math.abs(agua.angulos[0] - 104.5) < 1.5);
  assert.equal(centro('co2').nome, 'Linear');
  assert.ok(Math.abs(centro('co2').angulos[0] - 180) < 1);
  assert.equal(centro('ch4').nome, 'Tetraédrica');
  assert.ok(centro('ch4').angulos.every((a) => Math.abs(a - 109.5) < 1));
  assert.equal(centro('nh3').nome, 'Piramidal trigonal');
  assert.ok(Math.abs(centro('nh3').angulos[0] - 107) < 1.5);
});

test('modelo 3D: íons poliatômicos e compostos iônicos', () => {
  const m = estrutura(reconhecer('Na2CO3').sub);
  const c = m.centros.find((x) => m.atomos[x.i].s === 'C');
  assert.equal(c.nome, 'Trigonal plana');
  assert.ok(Math.abs(c.angulos.reduce((s, a) => s + a, 0) - 360) < 1.5);
  const nacl = estrutura(porId('NaCl'));
  assert.equal(nacl.atomos.length, 2);
  assert.equal(nacl.ions.length, 2);
  assert.ok(nacl.ligacoes.some((l) => l.tipo === 'ionica'));
  assert.equal(estrutura(reconhecer('CaCO3').sub).atomos.length, 5);
});

test('modelo 3D: polaridade', () => {
  assert.equal(estrutura(porId('h2o')).polar.polar, true);
  assert.equal(estrutura(porId('co2')).polar.polar, false);
  assert.equal(estrutura(porId('ch4')).polar.polar, false);
  assert.equal(estrutura(porId('nh3')).polar.polar, true);
});

test('modelo 3D: o modelo tem exatamente os átomos da fórmula (todas as substâncias)', () => {
  for (const s of SUBSTANCIAS) {
    const m = estrutura(s);
    assert.deepEqual(obj(contar(m)), obj(lerFormula(s.formula).contagem), s.formula);
  }
});

test('solubilidade em água (regras de solubilidade)', () => {
  assert.equal(solubilidade('Ag', 'Cl'), 'insoluvel');
  assert.equal(solubilidade('Na', 'NO3'), 'soluvel');
  assert.equal(solubilidade('Ba', 'SO4'), 'insoluvel');
  assert.equal(solubilidade('Ca', 'CO3'), 'insoluvel');
  assert.equal(solubilidade('K', 'OH'), 'soluvel');
  assert.equal(solubilidade('Pb', 'I'), 'insoluvel');
});
