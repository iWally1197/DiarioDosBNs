import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { CHEM_EXPERIMENTS } from '../laboratorio-quimica-lista.js';
import { chemCardHtml } from '../laboratorio-quimica-catalogo.js';
import { MODELS, EXPERIMENTS, PARTS, changesBetween } from './dados.js';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const VERSION = 'modelos-20261203-1', PAGINA = 'modelos-20261230-1'; // o motor (cena.js, gl.js) é importado por outros laboratórios com a versão própria

test('as duas cópias da página são iguais e carregam o laboratório com a mesma versão', async () => {
  const a = await read('./index.html'), b = await read('../laboratorio-quimica-modelos-atomicos.html');
  assert.equal(a, b);
  assert.match(a, new RegExp(`laboratorio\\.js\\?v=${PAGINA}`));
  assert.match(a, new RegExp(`modelos\\.css\\?v=${VERSION}`));
  assert.match(a, /href="\/laboratorio-quimica\/"/);
});

test('todos os seletores por ID usados pelo controlador existem na página', async () => {
  const html = await read('./index.html'), js = await read('./laboratorio.js');
  const ids = new Set([...js.matchAll(/\$\('#([\w-]+)/g)].map((m) => m[1]));
  assert.ok(ids.size > 25);
  for (const id of ids) if (id !== 'ma-simp') assert.match(html, new RegExp(`id="${id}"`), id);
});

test('um módulo por modelo, carregado sob demanda, e importações com a mesma versão', async () => {
  const files = (await readdir(new URL('./modelos/', import.meta.url))).filter((f) => f.endsWith('.js')).sort();
  assert.deepEqual(files, MODELS.map((m) => `${m.id}.js`).sort());
  const cena = await read('./cena.js');
  assert.match(cena, /import\(`\.\/modelos\/\$\{id\}\.js\?v=\$\{VERSION\}`\)/);
  assert.match(cena, new RegExp(`const VERSION = '${VERSION}'`));
  for (const f of ['laboratorio.js', 'cena.js', 'fisica.js', ...files.map((x) => `modelos/${x}`)]) {
    const src = await read(`./${f}`);
    for (const m of src.matchAll(/from '(\.{1,2}\/[\w/-]+\.js)(\?v=[\w-]+)?'/g)) {
      if (m[1].includes('cosmos/engine.js')) continue;
      assert.ok(m[2], `${f} importa ${m[1]} sem versão`);
      if (!m[1].includes('tabela-periodica')) assert.equal(m[2], `?v=${VERSION}`, `${f} → ${m[1]}`);
    }
  }
});

test('cada modelo tem a interface esperada e não depende do DOM ao ser importado', async () => {
  for (const m of MODELS) {
    const src = await read(`./modelos/${m.id}.js`);
    assert.match(src, /export function create\(cena/);
    for (const k of ['radius', 'controls', 'components', 'draw', 'pick', 'stats', 'dispose']) assert.match(src, new RegExp(`\\b${k}\\b`), `${m.id}.${k}`);
  }
});

test('as etapas das experiências são disparadas por algum evento do laboratório', async () => {
  const all = (await Promise.all(MODELS.map((m) => read(`./modelos/${m.id}.js`)))).join('\n') + await read('./laboratorio.js');
  for (const x of EXPERIMENTS) for (const s of x.steps) assert.match(all, new RegExp(`'${s.key}'`), `${x.id}: ${s.key}`);
  // as partes clicáveis devolvidas pelos modelos têm explicação
  for (const m of all.matchAll(/part: '([\w-]+)'/g)) assert.ok(PARTS[m[1]], m[1]);
});

test('linha do tempo: o que mudou entre os modelos', () => {
  assert.equal(changesBetween('dalton', 'thomson').length, 1);
  assert.equal(changesBetween('quantico', 'dalton').length, 5);
  assert.match(changesBetween('thomson', 'rutherford')[0], /lâmina de ouro/);
  assert.deepEqual(changesBetween('bohr', 'bohr'), []);
});

test('o cartão de Modelos atômicos abre a bancada no Laboratório de Química', async () => {
  const item = CHEM_EXPERIMENTS.find((e) => e.id === 'modelos-atomicos');
  assert.ok(item.available);
  assert.equal(item.destination, '/laboratorio-quimica-modelos-atomicos/');
  assert.match(chemCardHtml(item), /href="\/laboratorio-quimica-modelos-atomicos\/"/);
  await access(new URL('./index.html', import.meta.url));
  assert.match(await read('../sitemap.xml'), /laboratorio-quimica-modelos-atomicos\//);
});
