import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { CHEM_EXPERIMENTS } from '../laboratorio-quimica-lista.js';
import { chemCardHtml } from '../laboratorio-quimica-catalogo.js';
import { packNucleus } from './nucleo.js';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const VERSION = 'tabela-20261211-1', PAGINA = 'tabela-20261230-1'; // os dados e desenhos são importados por outros laboratórios com a versão própria

test('as duas cópias da página são iguais e carregam o módulo com a mesma versão', async () => {
  const a = await read('./index.html'), b = await read('../laboratorio-quimica-tabela-periodica.html');
  assert.equal(a, b);
  assert.match(a, new RegExp(`tabela\\.js\\?v=${PAGINA}`));
  assert.match(a, new RegExp(`tabela\\.css\\?v=${PAGINA}`));
  assert.match(a, /href="\/laboratorio-quimica\/"/);
});

test('todos os seletores por ID usados pelo controlador existem na página', async () => {
  const html = await read('./index.html'), js = await read('./tabela.js');
  const ids = new Set([...js.matchAll(/\$\('#([\w-]+)/g)].map((m) => m[1]));
  assert.ok(ids.size > 30);
  for (const id of ids) {
    if (['pt-spot', 'pt-shell-detail', 'pt-card-nucleo'].includes(id)) continue; // criados pelo próprio script
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
});

test('os módulos importam uns aos outros com a mesma versão (uma só instância de cada)', async () => {
  for (const f of ['tabela.js', 'atomo-3d.js']) {
    const src = await read(`./${f}`);
    for (const m of src.matchAll(/from '(\.\/[\w-]+\.js)(\?v=[\w-]+)?'/g)) assert.equal(m[2], `?v=${VERSION}`, `${f} → ${m[1]}`);
  }
});

test('o cartão da Tabela periódica 3D abre a bancada no Laboratório de Química', async () => {
  const item = CHEM_EXPERIMENTS.find((e) => e.id === 'tabela-periodica');
  assert.ok(item.available);
  assert.equal(item.destination, '/laboratorio-quimica-tabela-periodica/');
  assert.match(chemCardHtml(item), /href="\/laboratorio-quimica-tabela-periodica\/"/);
  await access(new URL('./index.html', import.meta.url));
  const sitemap = await read('../sitemap.xml');
  assert.match(sitemap, /laboratorio-quimica-tabela-periodica\//);
});

test('núcleo: número certo de prótons e nêutrons, compacto e sem sobreposição grande', () => {
  for (const [p, n] of [[1, 0], [2, 2], [26, 30], [118, 176]]) {
    const r = packNucleus(p, n, 0.085);
    assert.equal(r.count, p + n);
    assert.equal([...r.kinds].filter((k) => k === 0).length, p);
    let minD = Infinity;
    for (let i = 0; i < r.count; i++) for (let j = i + 1; j < r.count; j++) {
      minD = Math.min(minD, Math.hypot(r.pos[i * 3] - r.pos[j * 3], r.pos[i * 3 + 1] - r.pos[j * 3 + 1], r.pos[i * 3 + 2] - r.pos[j * 3 + 2]));
    }
    if (r.count > 1) assert.ok(minD > 0.17 * 0.9, `${p + n}: ${minD}`);
    assert.ok(r.radius < 0.085 * 1.6 * Math.cbrt(r.count) + 0.1, `${p + n}: raio ${r.radius}`);
  }
  // determinístico: o mesmo núcleo sempre igual
  assert.deepEqual([...packNucleus(26, 30, 0.085).pos], [...packNucleus(26, 30, 0.085).pos]);
});
