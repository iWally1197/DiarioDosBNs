/* Página da óptica da visão: cópias iguais, versões, entrada no site e separação entre física e interface. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { experiments } from '../laboratorio-catalogo.js';
import { allowedExperiments, labUrl } from '../laboratorio-lista.js';
import { PAGINAS } from '../navegacao/mapa-do-site.js';
import { convoluir, fft2, grade, N } from './retina.js?v=visao-20261230-1';

const aqui = (f) => readFileSync(new URL(f, import.meta.url), 'utf8'), VERSAO = 'visao-20261230-1', html = aqui('./index.html');

test('as duas cópias da página são iguais e as versões batem, inclusive as das peças da lente divergente', () => {
  assert.equal(html, aqui('../laboratorio-optica-visao.html')); const lente = aqui('../laboratorio-lente-divergente/index.html').match(/app\.js\?v=(lente-[\w-]+)/)[1]; let n = 0;
  for (const f of readdirSync(new URL('.', import.meta.url)).filter((x) => /\.(m?js|html)$/.test(x))) for (const [, v] of aqui(`./${f}`).matchAll(/\?v=((?:visao|lente)-\d[\w-]+)/g)) { n++; assert.equal(v, v.startsWith('visao') ? VERSAO : lente, f); }
  assert.ok(n > 15);
});
test('entrada no site: catálogo, menu, sitemap, painel e tópicos', () => {
  const item = experiments.find((x) => x.id === 'optica-visao'); assert.equal(labUrl(item), '/laboratorio-optica-visao/'); assert.ok(allowedExperiments.some((x) => x.id === item.id)); assert.equal(PAGINAS['optica-visao'].labFisica, 'optica-visao'); assert.match(aqui('../sitemap.xml'), /laboratorio-optica-visao\//);
  const t = JSON.parse(aqui('../physics-topics.json')), l = Array.isArray(t) ? t : t.topics; assert.equal(l.filter((x) => x.linkedExperimentId === 'optica-visao').length, 5);
});
test('física separada: optica, modulos e conteudo sem DOM; o desenho não resolve o olho; nada de HTML montado', () => {
  for (const f of ['optica.js', 'modulos.js', 'conteudo.js']) assert.doesNotMatch(aqui(`./${f}`), /document\.|window\.|querySelector/, f);
  assert.doesNotMatch(aqui('./desenho.js'), /avaliar\(|refracaoOcular/); for (const f of ['app.js', 'desenho.js', 'retina.js']) assert.doesNotMatch(aqui(`./${f}`), /innerHTML|insertAdjacentHTML/, f);
});
test('aviso de uso didático e diálogos usados existem', () => { assert.match(html, /não faz diagnóstico/); for (const [, id] of aqui('./app.js').matchAll(/dialogo\('(\w+)'\)/g)) assert.ok(html.includes(`id="ov-d-${id}"`), id); assert.equal((html.match(/<h1/g) || []).length, 1); });
test('imagem na retina: a convolução por FFT dá o mesmo que a soma direta, e a mancha tem soma 1', () => {
  const m = new Float32Array([0, 0, 3, 1.5, -2.25, 0.75, 6, -4.5]), g = grade(m); assert.ok(Math.abs(g.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const re = new Float64Array(N * N), im = new Float64Array(N * N), f = new Float64Array(N * N); for (const [x, y, v] of [[100, 90, 1], [101, 90, 0.5], [140, 160, 2]]) f[y * N + x] = re[y * N + x] = v; fft2(re, im); const r = convoluir({ re, im }, m);
  for (const [x, y] of [[100, 90], [104, 92], [97, 91], [140, 160], [148, 154], [10, 10]]) { let s = 0; for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) s += g[((j + N) % N) * N + ((i + N) % N)] * (f[(y - j) * N + x - i] || 0); assert.ok(Math.abs(s - r[y * N + x]) < 1e-9, `${x},${y}`); }
});
