import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS, CATEGORIES, byZ, positionOf, massText, isotopeText, searchElements, oxText, enText, abundanceText, groupText } from './elementos.js';
import { analyze, groundConfig, madelungConfig, formatConfig, shellInfo, hundBoxes, unpairedIn, slaterZeff, capacity, MADELUNG, EXCEPTIONS } from './eletrosfera.js';
import { laguerre, radial, meanRadius, sampleRadius, sampleOrbital, sampleDensity, ORBITALS, nodes } from './orbitais.js';

const rng = (seed = 7) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

test('os 118 elementos estão na ordem, com símbolo e nome únicos e categoria conhecida', () => {
  assert.equal(ELEMENTS.length, 118);
  ELEMENTS.forEach((e, i) => assert.equal(e.z, i + 1));
  assert.equal(new Set(ELEMENTS.map((e) => e.symbol)).size, 118);
  assert.equal(new Set(ELEMENTS.map((e) => e.name)).size, 118);
  for (const e of ELEMENTS) {
    assert.ok(CATEGORIES.some((c) => c.key === e.category), e.symbol);
    assert.ok(e.description.length > 60, e.symbol);
    assert.match(e.symbol, /^[A-Z][a-z]?$/);
  }
});

test('posições: períodos, grupos e séries f seguem a tabela oficial', () => {
  const cases = { 1: [1, 1], 2: [1, 18], 3: [2, 1], 10: [2, 18], 13: [3, 13], 21: [4, 3], 26: [4, 8], 36: [4, 18], 55: [6, 1], 56: [6, 2], 72: [6, 4], 80: [6, 12], 86: [6, 18], 87: [7, 1], 104: [7, 4], 118: [7, 18] };
  for (const [z, [p, g]] of Object.entries(cases)) { const pos = positionOf(+z); assert.equal(pos.period, p, z); assert.equal(pos.group, g, z); }
  assert.equal(positionOf(57).series, 'lantanideo'); assert.equal(positionOf(71).col, 17); assert.equal(positionOf(89).row, 10);
  assert.equal(ELEMENTS.filter((e) => e.series === 'lantanideo').length, 15);
  assert.equal(ELEMENTS.filter((e) => e.series === 'actinideo').length, 15);
  // nenhuma célula repetida na grade
  assert.equal(new Set(ELEMENTS.map((e) => `${e.row},${e.col}`)).size, 118);
  // famílias pedidas
  const fam = (k) => ELEMENTS.filter((e) => e.category === k).map((e) => e.symbol).join(' ');
  assert.equal(fam('alcalino'), 'Li Na K Rb Cs Fr');
  assert.equal(fam('alcalino-terroso'), 'Be Mg Ca Sr Ba Ra');
  assert.equal(fam('halogenio'), 'F Cl Br I At Ts');
  assert.equal(fam('gas-nobre'), 'He Ne Ar Kr Xe Rn Og');
  assert.equal(fam('semimetal'), 'B Si Ge As Sb Te');
});

test('massa atômica relativa ≠ número de massa: sem massa-padrão, mostra [A] do isótopo', () => {
  assert.equal(massText(byZ(26)), '55,845');
  assert.equal(massText(byZ(10)), '20,180');
  assert.equal(massText(byZ(43)), '[98]');
  assert.equal(massText(byZ(92)), '238,03');
  for (const e of ELEMENTS) {
    assert.ok(e.isotope.A >= e.z, e.symbol);
    if (e.mass) {
      // a massa atômica média fica perto do número de massa do isótopo mais abundante (exceto misturas equilibradas)
      assert.ok(Math.abs(parseFloat(e.mass) - e.isotope.A) < 3, e.symbol);
      assert.ok(e.isotope.abundance > 0, e.symbol);
    } else assert.equal(e.isotope.abundance, null, e.symbol);
  }
  assert.match(isotopeText(byZ(26)).why, /mais abundante/);
  assert.match(isotopeText(byZ(9)).why, /único isótopo estável/);
  assert.match(isotopeText(byZ(92)).why, /radioativo/);
  assert.match(isotopeText(byZ(43)).why, /não há isótopos estáveis/);
  assert.equal(isotopeText(byZ(6)).label, 'Carbono-12');
  assert.equal(abundanceText(98.93), '≈ 98,9 %');
  assert.equal(abundanceText(91.75), '≈ 92 %');
});

test('a configuração gerada tem exatamente Z elétrons e respeita as capacidades', () => {
  assert.equal(MADELUNG.reduce((a, s) => a + [2, 6, 10, 14][s.l], 0), 118);
  for (const e of ELEMENTS) {
    const { subshells } = groundConfig(e.z);
    assert.equal(subshells.reduce((a, s) => a + s.e, 0), e.z, e.symbol);
    for (const s of subshells) assert.ok(s.e >= 1 && s.e <= [2, 6, 10, 14][s.l], `${e.symbol} ${s.n}${s.l}`);
    const a = analyze(e);
    a.shells.forEach((c, i) => assert.ok(c <= capacity(i + 1), e.symbol));
    assert.equal(a.protons, e.z); assert.equal(a.electrons, e.z); assert.ok(a.neutrons >= 0);
  }
});

test('exceções conhecidas: Cr, Cu, Pd, Ag, Au, La, Gd, Th, Lr', () => {
  const short = (z) => analyze(byZ(z)).shortText;
  assert.equal(short(24), '[Ar] 3d⁵ 4s¹');
  assert.equal(short(29), '[Ar] 3d¹⁰ 4s¹');
  assert.equal(short(46), '[Kr] 4d¹⁰');
  assert.equal(short(47), '[Kr] 4d¹⁰ 5s¹');
  assert.equal(short(79), '[Xe] 4f¹⁴ 5d¹⁰ 6s¹');
  assert.equal(short(57), '[Xe] 5d¹ 6s²');
  assert.equal(short(64), '[Xe] 4f⁷ 5d¹ 6s²');
  assert.equal(short(90), '[Rn] 6d² 7s²');
  assert.equal(short(103), '[Rn] 5f¹⁴ 7s² 7p¹');
  // regra aplicada sem exceção
  assert.equal(short(26), '[Ar] 3d⁶ 4s²');
  assert.equal(short(74), '[Xe] 4f¹⁴ 5d⁴ 6s²');
  assert.equal(analyze(byZ(24)).madelungText, '[Ar] 3d⁴ 4s²');
  assert.equal(analyze(byZ(26)).exception, null);
  assert.equal(Object.keys(EXCEPTIONS).length, 20);
  // ordem energética (diagrama de Pauling) x ordem por camadas
  assert.equal(analyze(byZ(26)).energyText, '1s² 2s² 2p⁶ 3s² 3p⁶ 4s² 3d⁶');
  assert.equal(analyze(byZ(26)).shellText, '1s² 2s² 2p⁶ 3s² 3p⁶ 3d⁶ 4s²');
  assert.deepEqual(analyze(byZ(26)).shells, [2, 8, 14, 2]);
  assert.deepEqual(analyze(byZ(55)).shells, [2, 8, 18, 18, 8, 1]);
  assert.ok(analyze(byZ(110)).predicted && analyze(byZ(110)).predictionNote);
});

test('elétrons de valência: não confunde com elétrons totais', () => {
  const v = (z) => analyze(byZ(z)).valence;
  assert.equal(v(1).count, 1); assert.equal(v(2).count, 2); assert.equal(v(8).count, 6); assert.equal(v(10).count, 8);
  assert.equal(v(11).count, 1); assert.equal(v(17).count, 7); assert.equal(v(31).count, 3); assert.equal(v(82).count, 4);
  assert.equal(v(26).count, 8); assert.equal(v(26).outer.count, 2); assert.equal(v(26).outer.letter, 'N');
  assert.equal(v(46).count, 10); assert.equal(v(30).count, 12); assert.match(v(30).note, /2 elétrons s/);
  assert.equal(v(57).count, 3); assert.equal(v(70).count, 2); assert.equal(v(71).count, 3);
  for (const e of ELEMENTS) assert.ok(v(e.z).count < e.z || e.z <= 2, e.symbol);
});

test('camadas: capacidade 2n², elétrons presentes e subníveis ocupados', () => {
  const fe = analyze(byZ(26)).subshells;
  const m = shellInfo(fe, 3);
  assert.equal(m.letter, 'M'); assert.equal(m.capacity, 18); assert.equal(m.electrons, 14);
  assert.deepEqual(m.subshells.map((s) => `${s.n}${'spdf'[s.l]}${s.e}`), ['3s2', '3p6', '3d6']);
  assert.equal(shellInfo(fe, 4).capacity, 32);
  assert.deepEqual(hundBoxes(2, 6), [[true, true], [true, false], [true, false], [true, false], [true, false]]);
  assert.equal(unpairedIn(2, 6), 4); assert.equal(unpairedIn(1, 3), 3); assert.equal(unpairedIn(1, 4), 2);
});

test('carga nuclear efetiva (Slater) cresce ao longo do período', () => {
  const zeff = (z, n, l) => slaterZeff(z, analyze(byZ(z)).subshells, n, l);
  assert.ok(Math.abs(zeff(1, 1, 0) - 1) < 1e-9);
  assert.ok(Math.abs(zeff(11, 3, 0) - 2.2) < 1e-9); // Na 3s: 11 − (8·0,85 + 2·1)
  assert.ok(Math.abs(zeff(8, 2, 1) - 4.55) < 1e-9); // O 2p: 8 − (5·0,35 + 2·0,85)
  assert.ok(zeff(17, 3, 1) > zeff(11, 3, 0));
});

test('textos: estados de oxidação, eletronegatividade e grupo', () => {
  assert.equal(oxText(byZ(26)), '+2, +3');
  assert.equal(oxText(byZ(17)), '−1, +1, +3, +5, +7');
  assert.match(oxText(byZ(10)), /Não forma/);
  assert.match(oxText(byZ(115)), /Não determinados/);
  assert.equal(enText(byZ(9)), '3,98');
  assert.equal(enText(byZ(1)), '2,2');
  assert.match(enText(byZ(2)), /Não definida/);
  assert.match(enText(byZ(110)), /Não determinada/);
  assert.equal(groupText(byZ(17)), 'Grupo 17 (família 7A) — halogênios');
  assert.match(groupText(byZ(60)), /lantanídeos/);
});

test('busca por número, símbolo e nome (sem acento)', () => {
  assert.equal(searchElements('26')[0].symbol, 'Fe');
  assert.equal(searchElements('fe')[0].symbol, 'Fe');
  assert.equal(searchElements('Ouro')[0].symbol, 'Au');
  assert.equal(searchElements('helio')[0].symbol, 'He');
  assert.equal(searchElements('nitro')[0].symbol, 'N');
  assert.equal(searchElements('').length, 0);
  assert.equal(searchElements('xyzw').length, 0);
});

test('funções hidrogenoides: Laguerre, nós radiais e raio médio', () => {
  assert.equal(laguerre(0, 3, 2), 1);
  assert.ok(Math.abs(laguerre(2, 1, 1.5) - (0.5 * 1.5 ** 2 - 3 * 1.5 + 3)) < 1e-12);
  for (const [n, l] of [[1, 0], [2, 0], [3, 0], [3, 1], [4, 2], [5, 3], [4, 0]]) {
    let changes = 0, prev = radial(n, l, 1, 0.01);
    for (let r = 0.02; r < 80; r += 0.01) { const v = radial(n, l, 1, r); if (Math.sign(v) !== Math.sign(prev) && v !== 0) changes++; prev = v; }
    assert.equal(changes, nodes(n, l).radial, `${n}${l}`);
  }
  const R = rng(3);
  for (const [n, l, z] of [[1, 0, 1], [2, 1, 1], [3, 2, 2.5]]) {
    let acc = 0; const N = 40000;
    for (let i = 0; i < N; i++) acc += sampleRadius(n, l, z, R());
    assert.ok(Math.abs(acc / N - meanRadius(n, l, z)) / meanRadius(n, l, z) < 0.02, `${n}${l}`);
  }
});

test('amostragem de orbitais: formato e fase', () => {
  const R = rng(11);
  const { pos, sign } = sampleOrbital({ n: 2, l: 1, key: 'pz', zeff: 1, count: 4000, rng: R });
  let concordam = 0;
  for (let i = 0; i < 4000; i++) if (Math.sign(pos[i * 3 + 2]) === sign[i]) concordam++;
  assert.equal(concordam, 4000); // o lobo +z tem fase positiva
  let sx = 0, sz = 0;
  for (let i = 0; i < 4000; i++) { sx += Math.abs(pos[i * 3]); sz += Math.abs(pos[i * 3 + 2]); }
  assert.ok(sz > sx * 1.6, 'p_z se alonga no eixo z');
  const d = sampleDensity({ subshells: analyze(byZ(10)).subshells, zeffOf: () => 3, count: 1000, rng: R });
  assert.ok(Math.abs(d.count - 1000) <= 3);
  assert.equal(ORBITALS[3].length, 7);
});
