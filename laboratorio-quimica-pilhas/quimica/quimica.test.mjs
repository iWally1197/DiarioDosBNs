/* Diário dos BNs — Laboratório de Pilhas: testes do modelo eletroquímico. node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { METAIS, ORDEM_METAIS, ANIONS, PONTES, sal, R, F } from './dados.js';
import { potencialMeia, analisarPilha, compatibilidade, contarEquacao } from './pilha.js';

const cel = (m1, m2, o = {}) => ({
  e1: { metal: m1, anion: o.a1 || METAIS[m1].solucao.padrao, c: o.c1 ?? 1 },
  e2: { metal: m2, anion: o.a2 || METAIS[m2].solucao.padrao, c: o.c2 ?? 1 },
  ponte: o.ponte || 'KNO3', T: o.T ?? 25, invertido: o.invertido || false
});
const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} esperado ${b}, obtido ${a}`);

test('dados: 8 metais com E° tabelados, Z e massa vindos da tabela periódica', () => {
  assert.deepEqual(ORDEM_METAIS, ['Zn', 'Cu', 'Fe', 'Mg', 'Al', 'Ag', 'Pb', 'Ni']);
  const E0 = { Mg: -2.372, Al: -1.662, Zn: -0.7618, Fe: -0.447, Ni: -0.257, Pb: -0.1262, Cu: 0.3419, Ag: 0.7996 };
  const Z = { Mg: 12, Al: 13, Fe: 26, Ni: 28, Cu: 29, Zn: 30, Ag: 47, Pb: 82 };
  const carga = { Mg: 2, Al: 3, Zn: 2, Fe: 2, Ni: 2, Pb: 2, Cu: 2, Ag: 1 };
  for (const s of ORDEM_METAIS) {
    assert.equal(METAIS[s].E0, E0[s], s);
    assert.equal(METAIS[s].z, Z[s], s);
    assert.equal(METAIS[s].carga, carga[s], s);
    assert.ok(METAIS[s].massa > 20, s);
  }
  assert.equal(Object.keys(PONTES).length, 5);
  assert.deepEqual(Object.keys(ANIONS).sort(), ['cloreto', 'nitrato', 'sulfato']);
  perto(R, 8.314462618, 1e-9); perto(F, 96485.33212, 1e-5);
});

test('sais: fórmulas certas e sais impossíveis recusados', () => {
  assert.equal(sal('Zn', 'sulfato').formula, 'ZnSO₄');
  assert.equal(sal('Al', 'sulfato').formula, 'Al₂(SO₄)₃');
  assert.equal(sal('Ag', 'nitrato').formula, 'AgNO₃');
  assert.equal(sal('Pb', 'nitrato').formula, 'Pb(NO₃)₂');
  assert.equal(sal('Cu', 'cloreto').formula, 'CuCl₂');
  assert.throws(() => sal('Ag', 'sulfato'), /pouco solúvel|insolúvel/);
  assert.throws(() => sal('Ag', 'cloreto'), /insolúvel/);
  assert.throws(() => sal('Pb', 'sulfato'), /insolúvel/);
  assert.deepEqual(METAIS.Ag.solucao.anions, ['nitrato']);
  assert.deepEqual(METAIS.Pb.solucao.anions, ['nitrato']);
});

test('Daniell Zn/Cu a 1 mol/L e 25 °C: 1,10 V, Zn ânodo (−), Cu cátodo (+)', () => {
  const p = analisarPilha(cel('Zn', 'Cu'));
  perto(p.E0, 1.1037, 1e-4); perto(p.E, 1.1037, 1e-4);
  assert.equal(p.anodo, 1); assert.equal(p.catodo, 2); assert.equal(p.n, 2);
  assert.deepEqual(p.polos, { 1: '−', 2: '+' });
  perto(p.leituraV, 1.1037, 1e-4);
  assert.equal(p.semi.oxidacao, 'Zn(s) → Zn²⁺(aq) + 2 e⁻');
  assert.equal(p.semi.reducao, 'Cu²⁺(aq) + 2 e⁻ → Cu(s)');
  assert.equal(p.global, 'Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)');
  assert.equal(p.espontanea, true);
  assert.ok(p.dG0 < 0);
  perto(p.dG0, -2 * F * 1.1037, 50);
});

test('voltímetro com sinal: Ag no COM e Cu no V lê negativo; inverter cabos troca o sinal', () => {
  const p = analisarPilha(cel('Ag', 'Cu'));
  perto(p.leituraV, -(0.7996 - 0.3419), 1e-4);
  assert.equal(p.catodo, 1);
  const q = analisarPilha(cel('Ag', 'Cu', { invertido: true }));
  perto(q.leituraV, 0.7996 - 0.3419, 1e-4);
});

test('n pelo mínimo múltiplo comum e reação global balanceada', () => {
  const a = analisarPilha(cel('Mg', 'Ag'));
  assert.equal(a.n, 2);
  assert.equal(a.global, 'Mg(s) + 2 Ag⁺(aq) → Mg²⁺(aq) + 2 Ag(s)');
  const b = analisarPilha(cel('Al', 'Cu'));
  assert.equal(b.n, 6);
  assert.equal(b.global, '2 Al(s) + 3 Cu²⁺(aq) → 2 Al³⁺(aq) + 3 Cu(s)');
  const c = analisarPilha(cel('Al', 'Ag'));
  assert.equal(c.n, 3);
  assert.equal(c.global, 'Al(s) + 3 Ag⁺(aq) → Al³⁺(aq) + 3 Ag(s)');
});

test('os 64 pares conservam massa e carga na reação global', () => {
  for (const a of ORDEM_METAIS) for (const b of ORDEM_METAIS) {
    const p = analisarPilha(cel(a, b, a === b ? { c1: 0.01, c2: 1 } : {}));
    const k = contarEquacao(p.reacao);
    assert.deepEqual(k.esquerda.atomos, k.direita.atomos, `${a}/${b} átomos`);
    assert.equal(k.esquerda.carga, k.direita.carga, `${a}/${b} carga`);
    assert.equal(k.eletronsCedidos, p.n, `${a}/${b} elétrons cedidos = n`);
    assert.equal(k.eletronsRecebidos, p.n, `${a}/${b} elétrons recebidos = n`);
  }
});

test('Nernst: soma das meias-células = E° − (RT/nF) ln Q', () => {
  for (const [m1, m2, c1, c2, T] of [['Zn', 'Cu', 0.01, 0.5, 50], ['Al', 'Ag', 0.2, 0.003, 10], ['Mg', 'Ni', 1, 0.001, 80]]) {
    const p = analisarPilha(cel(m1, m2, { c1, c2, T }));
    const TK = T + 273.15;
    const pelaQ = p.E0 - R * TK / (p.n * F) * Math.log(p.Q);
    const pelasMeias = Math.abs(potencialMeia(m2, c2, T) - potencialMeia(m1, c1, T));
    perto(p.E, pelaQ, 1e-9, `${m1}/${m2} Q`);
    perto(p.E, pelasMeias, 1e-9, `${m1}/${m2} meias`);
  }
  perto(potencialMeia('Cu', 0.01, 25), 0.3419 + 8.314462618 * 298.15 / (2 * 96485.33212) * Math.log(0.01), 1e-12);
});

test('Daniell diluindo Cu²⁺ diminui a tensão; diluindo Zn²⁺ aumenta', () => {
  const base = analisarPilha(cel('Zn', 'Cu')).E;
  assert.ok(analisarPilha(cel('Zn', 'Cu', { c2: 0.01 })).E < base);
  assert.ok(analisarPilha(cel('Zn', 'Cu', { c1: 0.01 })).E > base);
  perto(analisarPilha(cel('Zn', 'Cu', { c2: 0.01 })).E, 1.1037 - 0.05916, 2e-4);
});

test('metais iguais: sem diferença de potencial padrão; concentrações diferentes = pilha de concentração', () => {
  const igual = analisarPilha(cel('Zn', 'Zn'));
  assert.equal(igual.E0, 0); assert.equal(igual.E, 0);
  assert.equal(igual.anodo, null); assert.equal(igual.catodo, null);
  assert.equal(igual.espontanea, false);
  assert.equal(igual.leituraV, 0);
  const conc = analisarPilha(cel('Zn', 'Zn', { c1: 0.01, c2: 1 }));
  assert.equal(conc.concentracao, true); assert.equal(conc.E0, 0);
  perto(conc.E, 0.05916, 2e-4);
  assert.equal(conc.anodo, 1);
  assert.equal(conc.global, 'Zn(s) + Zn²⁺(aq, 1 mol/L) → Zn²⁺(aq, 0,01 mol/L) + Zn(s)');
});

test('o cátodo é escolhido pelo E de Nernst; a ordem dos E° só inverte se a diferença couber no termo de concentração', () => {
  // Pb (−0,126) / Ni (−0,257): ΔE° = 0,131 V; o termo de concentração na faixa 0,001–1 mol/L vale no máximo 0,089 V
  const p = analisarPilha(cel('Pb', 'Ni', { c1: 0.001, c2: 1 }));
  assert.equal(p.invertida, false); assert.equal(p.catodo, 1);
  perto(p.E, 0.257 - 0.1262 - 0.08874, 3e-4);
  // a regra em si: com E de cada lado dados, o maior é o cátodo e a inversão é avisada
  const q = analisarPilha({ ...cel('Pb', 'Ni', { c1: 1e-6, c2: 1 }), semLimites: true });
  assert.equal(q.invertida, true); assert.equal(q.catodo, 2);
  assert.ok(q.avisos.some((a) => /invert/i.test(a.titulo + a.texto)));
});

test('temperatura só entra no termo de Nernst (E° fixo)', () => {
  const a = analisarPilha(cel('Zn', 'Cu', { T: 80 }));
  perto(a.E0, 1.1037, 1e-4); perto(a.E, 1.1037, 1e-4);
  const b = analisarPilha(cel('Zn', 'Cu', { c2: 0.01, T: 80 }));
  perto(b.E, 1.1037 - 8.314462618 * 353.15 / (2 * 96485.33212) * Math.log(100), 1e-6);
});

test('ponte salina: Ksp decide a compatibilidade', () => {
  const kcl = compatibilidade('KCl', { metal: 'Ag', anion: 'nitrato', c: 0.1 });
  assert.equal(kcl.ok, false);
  assert.match(kcl.problemas[0].equacao, /Ag⁺\(aq\) \+ Cl⁻\(aq\) → AgCl\(s\)/);
  assert.ok(kcl.problemas[0].Q > kcl.problemas[0].Ksp);
  const pb = compatibilidade('Na2SO4', { metal: 'Pb', anion: 'nitrato', c: 0.1 });
  assert.equal(pb.ok, false); assert.match(pb.problemas[0].equacao, /PbSO₄/);
  assert.equal(compatibilidade('KCl', { metal: 'Pb', anion: 'nitrato', c: 0.1 }).ok, false); // PbCl₂
  assert.equal(compatibilidade('Na2SO4', { metal: 'Ag', anion: 'nitrato', c: 0.1 }).ok, false); // Ag₂SO₄
  assert.equal(compatibilidade('Na2SO4', { metal: 'Ag', anion: 'nitrato', c: 0.001 }).ok, true); // Q 1e-6 < 1,2e-5
  for (const ponte of Object.keys(PONTES)) for (const m of ['Zn', 'Cu', 'Fe', 'Mg', 'Al', 'Ni'])
    assert.equal(compatibilidade(ponte, { metal: m, anion: METAIS[m].solucao.padrao, c: 1 }).ok, true, `${ponte} ${m}`);
  for (const m of ORDEM_METAIS) assert.equal(compatibilidade('KNO3', { metal: m, anion: METAIS[m].solucao.padrao, c: 1 }).ok, true);
});

test('pilha com ponte incompatível traz aviso de nível "incompativel"', () => {
  const p = analisarPilha(cel('Zn', 'Ag', { ponte: 'KCl' }));
  assert.ok(p.avisos.some((a) => a.nivel === 'incompativel' && /AgCl/.test(a.equacao)));
});

test('avisos de limitação para Mg e Al', () => {
  assert.ok(analisarPilha(cel('Mg', 'Cu')).avisos.some((a) => a.nivel === 'limitacao' && /água/.test(a.texto)));
  assert.ok(analisarPilha(cel('Al', 'Cu')).avisos.some((a) => a.nivel === 'limitacao' && /óxido|Al₂O₃/.test(a.texto)));
});

test('constante de equilíbrio e energia livre coerentes', () => {
  const p = analisarPilha(cel('Zn', 'Cu'));
  perto(Math.log10(p.K), 2 * 96485.33212 * 1.1037 / (8.314462618 * 298.15 * Math.LN10), 0.05);
  const q = analisarPilha(cel('Zn', 'Cu', { c1: 0.5, c2: 0.2 }));
  perto(q.dG, -q.n * F * q.E, 1e-6);
});

test('entradas fora da faixa são limitadas (concentração e temperatura)', () => {
  const p = analisarPilha(cel('Zn', 'Cu', { c1: 0, c2: 50, T: 500 }));
  assert.equal(p.entrada.e1.c, 0.001); assert.equal(p.entrada.e2.c, 1); assert.equal(p.entrada.T, 80);
  assert.ok(Number.isFinite(p.E));
});
