/* Diário dos BNs — Laboratório de Pilhas: testes da linha do tempo histórica. node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HISTORIA, contarFormula, conferirEquacao, textoEquacao } from './historia.js';

test('10 modelos, em ordem cronológica e com ids únicos', () => {
  assert.equal(HISTORIA.length, 10);
  const anos = HISTORIA.map((h) => h.anoOrdem);
  assert.deepEqual(anos, [...anos].sort((a, b) => a - b));
  assert.equal(new Set(HISTORIA.map((h) => h.id)).size, 10);
  assert.deepEqual(HISTORIA.map((h) => h.id), ['volta', 'daniell', 'grove', 'plante', 'leclanche', 'nicd', 'alcalina', 'nimh', 'ionlitio', 'atuais']);
});

test('datas e pessoas conferidas', () => {
  const por = Object.fromEntries(HISTORIA.map((h) => [h.id, h]));
  assert.equal(por.volta.ano, '1800'); assert.match(por.volta.pessoas, /Alessandro Volta/);
  assert.equal(por.daniell.ano, '1836'); assert.match(por.daniell.pessoas, /John Frederic Daniell/);
  assert.equal(por.grove.ano, '1839'); assert.match(por.grove.pessoas, /William Robert Grove/);
  assert.equal(por.plante.ano, '1859'); assert.match(por.plante.pessoas, /Gaston Planté/);
  assert.equal(por.leclanche.ano, '1866'); assert.match(por.leclanche.pessoas, /Georges Leclanché/);
  assert.equal(por.nicd.ano, '1899'); assert.match(por.nicd.pessoas, /Waldemar Jungner/);
  assert.match(por.alcalina.ano, /1957/); assert.match(por.alcalina.ano, /1959/); assert.match(por.alcalina.pessoas, /Lewis Urry/);
  assert.match(por.nimh.ano, /1967/); assert.match(por.nimh.ano, /1989/);
  assert.match(por.ionlitio.ano, /1991/); assert.match(por.ionlitio.pessoas, /Goodenough/); assert.match(por.ionlitio.pessoas, /Whittingham/); assert.match(por.ionlitio.pessoas, /Yoshino/);
});

test('todas as fichas têm os campos pedidos', () => {
  for (const h of HISTORIA) {
    assert.match(h.ano, /\d{4}/, `${h.id}.ano`);
    for (const k of ['nome', 'pessoas', 'contexto', 'funcionamento', 'tensao', 'importancia']) assert.ok(typeof h[k] === 'string' && h[k].length > 10, `${h.id}.${k}`);
    assert.ok(Array.isArray(h.pecas) && h.pecas.length >= 4, `${h.id}.pecas`);
    for (const k of ['materiais', 'aplicacoes', 'reacoes', 'fontes']) assert.ok(Array.isArray(h[k]) && h[k].length >= 1, `${h.id}.${k}`);
    for (const f of h.fontes) assert.match(f.url, /^https:\/\//, `${h.id} fonte`);
  }
});

test('contagem de átomos e carga de fórmulas', () => {
  assert.deepEqual(contarFormula('Cd(OH)2'), { atomos: { Cd: 1, O: 2, H: 2 }, carga: 0 });
  assert.deepEqual(contarFormula('NH4^+'), { atomos: { N: 1, H: 4 }, carga: 1 });
  assert.deepEqual(contarFormula('Zn^2+'), { atomos: { Zn: 1 }, carga: 2 });
  assert.deepEqual(contarFormula('e^-'), { atomos: {}, carga: -1 });
  assert.deepEqual(contarFormula('VO2^+'), { atomos: { V: 1, O: 2 }, carga: 1 });
});

test('toda equação global está balanceada em átomos e carga', () => {
  let n = 0;
  for (const h of HISTORIA) for (const r of h.reacoes) {
    const c = conferirEquacao(r.eq);
    assert.ok(c.ok, `${h.id} — ${r.rotulo}: ${JSON.stringify(c)}`);
    n++;
  }
  assert.ok(n >= 25, `poucas equações: ${n}`);
});

test('texto das equações com subscritos e cargas', () => {
  assert.equal(textoEquacao({ esq: [[1, 'Zn'], [1, 'Cu^2+']], dir: [[1, 'Zn^2+'], [1, 'Cu']] }), 'Zn + Cu²⁺ → Zn²⁺ + Cu');
  assert.equal(textoEquacao({ esq: [[1, 'Pb'], [1, 'PbO2'], [2, 'H2SO4']], dir: [[2, 'PbSO4'], [2, 'H2O']] }), 'Pb + PbO₂ + 2 H₂SO₄ → 2 PbSO₄ + 2 H₂O');
});

test('cada modelo 3D tem exatamente as peças nomeadas na ficha, e cada peça desenha algo', async () => {
  const { MODELOS } = await import('../render/historia3d.js');
  const { Malha } = await import('../../laboratorio-quimica-experimentos-atomicos/malha.js');
  for (const h of HISTORIA) {
    assert.ok(MODELOS[h.id], `falta o modelo 3D de ${h.id}`);
    const m = MODELOS[h.id]();
    const ids = m.pecas.map((p) => p.id).filter(Boolean).sort();
    assert.deepEqual(ids, h.pecas.map((p) => p[0]).sort(), h.id);
    for (const p of m.pecas.filter((q) => q.id)) {
      const a = new Malha(), b = new Malha(); p.desenhar?.(a, b, 0);
      assert.ok(a.I.length + b.I.length > 0 || (p.liq || []).length > 0, `${h.id}/${p.id} vazio`);
      assert.equal(p.explode.length, 3);
    }
  }
});
