/* Página do laboratório de circuitos: acesso restrito, cópias iguais, versões e exemplos. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { TIPOS, GRUPOS, EXEMPLOS, faixas } from './componentes.js';
import { DESAFIOS, conferir } from './desafios.js';
import { resolver, associacao, avisos } from './circuito.js';
import { laboratoryPublicationRecords } from '../laboratorio-publicacao.js';
import { medida, visor } from './formato.js';

const aqui = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const VERSAO = 'circuitos-20261230-1';
const html = aqui('./index.html');
const montar = (ex) => { const comps = ex.c.map(([id, tipo, x, y, rot, p]) => ({ id, tipo, x, y, rot, props: { ...TIPOS[tipo].props, ...p } })); return { comps, fios: ex.f.map(([a, ta, b, tb, cor], i) => ({ id: `f${i}`, a: [a, ta], b: [b, tb], cor })) }; };

test('acesso restrito: só acesso.js entra na página, seguindo o painel e sem depender do código da bancada', () => {
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /laboratorio-circuitos-eletricos\/acesso\.js\?v=/);
  assert.doesNotMatch(html, /laboratorio-circuitos-eletricos\/(app|bancada|circuito)\.js/);
  const a = aqui('./acesso.js');
  assert.match(a, /lerPublicados\(\)\)\.publicados\?\.has\(REGISTRO\)/); // sem resposta do banco = fora do ar
  assert.equal(laboratoryPublicationRecords.find((r) => r.slug === 'lab-circuitos-eletricos').is_published, undefined);
  assert.match(a, /catch \{ pode = false; \}/);
  assert.match(a, /contaAdministradora\(\)/);
});
test('fora do ar: não aparece no HTML do menu, do rodapé, da busca nem do sitemap', () => {
  for (const f of ['../sitemap.xml', '../navegacao/indice-busca.json', '../index.html', '../laboratorios.html', '../robots.txt', '../llms.txt']) assert.doesNotMatch(aqui(f), /circuitos-eletricos/, f);
});
test('as duas cópias da página são iguais e todas as versões batem', () => {
  assert.equal(html, aqui('../laboratorio-circuitos-eletricos.html'));
  for (const f of readdirSync(new URL('.', import.meta.url)).filter((x) => /\.(js|html)$/.test(x))) for (const [, v] of aqui(`./${f}`).matchAll(/\?v=(circuitos-[\w-]+)/g)) assert.equal(v, VERSAO, f);
  assert.match(aqui('./acesso.js'), new RegExp(`VERSAO = '${VERSAO}'`));
});
test('todos os componentes pedidos existem, com desenho e símbolo', () => {
  const l = GRUPOS.flatMap((g) => g.tipos);
  for (const t of ['pilha', 'bateria', 'fonte', 'lampada', 'resistor', 'potenciometro', 'led', 'motor', 'campainha', 'capacitor', 'interruptor', 'fusivel', 'amperimetro', 'voltimetro', 'multimetro']) assert.ok(l.includes(t), t);
  for (const [t, d] of Object.entries(TIPOS)) assert.ok(d.arte && d.simb && d.dica && d.term.length === (t === 'no' ? 1 : 2), t);
});
test('os exemplos prontos funcionam: associação esperada e nenhum aviso', () => {
  const alvo = { simples: 'unica', serie: 'serie', paralelo: 'paralelo', misto: 'mista', led: 'serie', motor: 'unica', rc: 'serie' };
  for (const [k, e] of Object.entries(EXEMPLOS)) { const c = montar(e), s = resolver(c, undefined, { dt: 1 / 240 }); assert.equal(associacao(c), alvo[k], k); assert.deepEqual(avisos(c, s), [], k); }
});
test('exemplo misto: 60 Ω em série com 60 ∥ 120 em 12 V → 120 mA e 4,8 V no paralelo', () => {
  const s = resolver(montar(EXEMPLOS.misto)); assert.ok(Math.abs(s.comp.get('r').i) - 0.12 < 2e-4); assert.equal(visor(s.comp.get('v').u, 'V'), '4,80 V');
});
test('são 8 desafios e os exemplos montados cumprem os seus', () => {
  assert.equal(DESAFIOS.length, 8);
  for (const d of DESAFIOS) {
    assert.ok(d.dicas.length && d.explicacao && d.passos.length >= 3, d.id);
    const vazio = { circ: { comps: [], fios: [] }, estados: new Map(), ligada: true, memo: {} }; vazio.sol = resolver(vazio.circ); assert.ok(conferir(d, vazio).every((p) => !p.ok), `${d.id} vazio`);
    if (!d.exemplo || d.id === 'led') continue;
    const circ = montar(EXEMPLOS[d.exemplo]); assert.ok(conferir(d, { circ, sol: resolver(circ), estados: new Map(), ligada: true, memo: {} }).every((p) => p.ok), d.id);
  }
});
test('formatos e faixas de cores', () => {
  assert.equal(medida(0.00342, 'A'), '3,42 mA'); assert.equal(medida(1500, 'Ω'), '1,5 kΩ'); assert.equal(medida(1e-3, 'F'), '1 mF'); assert.equal(medida(0, 'A'), '0 A'); assert.equal(medida(100, 'Ω'), '100 Ω');
  assert.equal(visor(-0.12, 'A'), '−120 mA'); assert.equal(visor(Infinity, 'Ω'), 'OL');
  assert.deepEqual(faixas(4700), ['#e8c21c', '#8a4fc4', '#cc2f2a']); assert.deepEqual(faixas(1), ['#7a4a21', '#1b1b1b', '#c9a227']);
});
