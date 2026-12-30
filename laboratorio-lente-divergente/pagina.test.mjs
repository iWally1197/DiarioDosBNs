/* Página da lente divergente: cópias iguais, versões, entrada no site e separação entre física e desenho. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { experiments } from '../laboratorio-catalogo.js';
import { allowedExperiments, labUrl } from '../laboratorio-lista.js';
import { PAGINAS } from '../navegacao/mapa-do-site.js';

const aqui = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const VERSAO = 'lente-20261229-1', html = aqui('./index.html');

test('as duas cópias da página são iguais e todas as versões batem', () => {
  assert.equal(html, aqui('../laboratorio-lente-divergente.html')); let n = 0;
  for (const f of readdirSync(new URL('.', import.meta.url)).filter((x) => /\.(js|html)$/.test(x))) for (const [, v] of aqui(`./${f}`).matchAll(/\?v=(lente-[\w-]+)/g)) { n++; assert.equal(v, VERSAO, f); }
  assert.ok(n >= 9);
  for (const f of ['app.js', 'cena.js', 'ui.js', 'roteiro.js']) for (const [, i] of aqui(`./${f}`).matchAll(/from '(\.[^']+)'/g)) assert.match(i, /\?v=/, `${f}: ${i}`);
});
test('entrada no site: catálogo, menu, sitemap, biblioteca e modelo explícito na página', () => {
  const item = experiments.find((x) => x.id === 'lens-diverging'); assert.equal(labUrl(item), '/laboratorio-lente-divergente/'); assert.ok(allowedExperiments.some((x) => x.id === item.id));
  assert.equal(PAGINAS['lente-divergente'].labFisica, 'lens-diverging'); assert.match(aqui('../sitemap.xml'), /laboratorio-lente-divergente\//);
  assert.equal(JSON.parse(aqui('../physics-topics.json'))[162].linkedExperimentId, 'lens-diverging');
  assert.match(html, /Lente delgada/); assert.match(html, /Aproximação paraxial/); assert.doesNotMatch(html, /noindex/);
});
test('física separada: optica.js e roteiro.js sem DOM; a cena não resolve a lente; nada de HTML montado', () => {
  for (const f of ['optica.js', 'roteiro.js', 'formato.js']) assert.doesNotMatch(aqui(`./${f}`), /document|window|querySelector/, f);
  assert.doesNotMatch(aqui('./cena.js'), /1 \/ \(1 \/|resolver\(e/);
  for (const f of ['app.js', 'cena.js', 'ui.js', 'icones.js']) assert.doesNotMatch(aqui(`./${f}`), /innerHTML|insertAdjacentHTML/, f);
});
test('interface: as cinco abas, os cinco menus, as ferramentas e os diálogos de ajuda pedidos existem', () => {
  const a = aqui('./app.js');
  for (const [id, nome] of [['objeto', 'Objeto'], ['lente', 'Lente'], ['raios', 'Raios'], ['resultados', 'Resultados'], ['aparencia', 'Aparência']]) assert.ok(a.includes(`['${id}', '${nome}'`), nome);
  for (const m of ['Arquivo', 'Experimento', 'Visualização', 'Ferramentas', 'Ajuda']) assert.ok(a.includes(`nome: '${m}'`), m);
  for (const f of ['selecionar', 'objeto', 'lente', 'regua', 'medir', 'marcador', 'zoom']) assert.ok(a.includes(`{ id: '${f}', nome:`), f);
  for (const [, id] of a.matchAll(/dialogo\('(\w+)'\)/g)) assert.ok(html.includes(`id="ld-d-${id}"`), id);
  assert.equal((html.match(/<h1/g) || []).length, 1);
});
