/* Etapas guiadas e desafios: cada um tem solução dentro das faixas e não vem resolvido. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ETAPAS, DESAFIOS, LENTES_MISTERIO, contexto, explicarImagem } from './roteiro.js';
import { resolver, LIMITES, PADRAO } from './optica.js';

const dentro = (e) => { for (const k of ['f', 'p', 'o']) assert.ok(e[k] >= LIMITES[k].min && e[k] <= LIMITES[k].max, `${k} = ${e[k]}`); };
test('etapas: previsão com uma certa, começo não cumprido, no máximo uma variável livre (menos a última)', () => {
  assert.equal(ETAPAS.length, 6);
  ETAPAS.forEach((e, i) => {
    dentro(e.inicio); assert.ok(e.previsao.opcoes[e.previsao.certa]); assert.ok(e.explica(resolver(e.inicio)).length > 40);
    assert.equal(e.feito({ ...e.inicio, inicio: e.inicio, ver: { ...e.ver } }), false, `${e.id} não começa feita`);
    if (i < ETAPAS.length - 1) assert.ok(e.livre.length <= 1, e.id);
  });
});
test('etapas: dá para cumprir cada uma mexendo só no que está livre', () => {
  const faz = { paralelo: { o: 16, ver: { prolong: true } }, cruzamento: { ver: { r1: true, r2: true, r3: true, imagem: true } }, distancia: { p: 80 }, focal: { f: -45 }, altura: { o: 16 }, sempre: { p: 5 } };
  for (const e of ETAPAS) { const m = faz[e.id]; assert.ok(Object.keys(m).every((k) => k === 'ver' || e.livre.includes(k)), e.id); assert.equal(e.feito({ ...e.inicio, inicio: e.inicio, ver: e.ver, ...m }), true, e.id); }
});
test('desafios: não vêm prontos, a solução é aceita e usa só o que está livre', () => {
  for (const d of DESAFIOS) {
    const ini = { ...d.inicio, f: d.inicio.f ?? -24 }; dentro(ini);
    if (d.misterio) continue;
    const antes = d.conferir(resolver(ini), ini); assert.equal(antes.ok, false, d.id); assert.ok(antes.dica);
    assert.ok(Object.keys(d.solucao).every((k) => d.livre.includes(k)), d.id); dentro({ ...ini, ...d.solucao });
    const r = resolver({ ...ini, ...d.solucao }); assert.equal(d.conferir(r, ini).ok, true, d.id); assert.ok(d.explica(r).length > 20);
    assert.doesNotMatch(antes.dica + d.pede, new RegExp(`(?<![−\\d])${Object.values(d.solucao)[0]} cm\\b`), `${d.id} não entrega a resposta`);
  }
});
test('lente sem etiqueta: aceita 4%, recusa sinal trocado e texto', () => {
  const d = DESAFIOS.find((x) => x.misterio);
  for (const f of LENTES_MISTERIO) {
    const ini = { ...d.inicio, f }; dentro(ini); const r = resolver(ini);
    assert.equal(d.conferir(r, ini, f * 1.03).ok, true); assert.equal(d.conferir(r, ini, f * 1.1).ok, false); assert.match(d.conferir(r, ini, -f).dica, /sinal/); assert.match(d.conferir(r, ini, NaN).dica, /número/);
  }
});
test('explicações de contexto: curtas, para todas as ações e coerentes com o sentido da mudança', () => {
  const a = resolver(PADRAO), longe = resolver({ ...PADRAO, p: 90 }), forte = resolver({ ...PADRAO, f: -8 });
  for (const t of ['p', 'f', 'o', 'prolong', 'comparar', 'xL', 'regua', '']) assert.ok(contexto(t, a, a).length < 190, t);
  assert.match(contexto('p', longe, a), /afastou.*F′ e diminuiu/); assert.ok(longe.i < a.i && Math.abs(longe.pl) > Math.abs(a.pl));
  assert.match(contexto('p', a, longe), /aproximou.*lente e aumentou/); assert.match(contexto('f', forte, a), /abre mais.*menor e mais perto/); assert.ok(forte.i < a.i && Math.abs(forte.pl) < Math.abs(a.pl));
  assert.match(contexto('f', a, forte), /abre menos/); assert.match(explicarImagem(a), /13,3 cm/);
});
