/* Testes da página do Laboratório de Construção Molecular (node --test) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { CHEM_EXPERIMENTS } from '../laboratorio-quimica-lista.js';
import { chemCardHtml } from '../laboratorio-quimica-catalogo.js';
import { EXPERIMENTOS } from './ui/experimentos.js';
import { MOLECULAS } from './quimica/biblioteca.js';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const VERSION = 'construcao-20261203-1';

test('as duas cópias da página são iguais e carregam o laboratório com a mesma versão', async () => {
  const a = await read('./index.html'), b = await read('../laboratorio-quimica-construcao-molecular.html');
  assert.equal(a, b);
  assert.match(a, new RegExp(`laboratorio\\.js\\?v=${VERSION}`));
  assert.match(a, new RegExp(`construcao\\.css\\?v=${VERSION}`));
  assert.match(a, /href="\/laboratorio-quimica\/"/);
  assert.doesNotMatch(a, /laboratorio-fisica/);
});

test('todos os seletores por ID usados pela interface existem na página', async () => {
  const html = await read('./index.html');
  const ids = new Set();
  for (const f of ['laboratorio.js', 'ui/tabela.js']) for (const m of (await read(`./${f}`)).matchAll(/(?:\$\(|querySelector\()'#([\w-]+)/g)) ids.add(m[1]);
  assert.ok(ids.size > 25, `${ids.size} ids`);
  for (const id of ids) if (id !== 'cm-comparar') assert.match(html, new RegExp(`id="${id}"`), id);
});

test('importações internas com a mesma versão', async () => {
  const pastas = ['quimica', 'render', 'ui'];
  const arquivos = ['laboratorio.js'];
  for (const p of pastas) for (const f of await readdir(new URL(`./${p}/`, import.meta.url))) if (f.endsWith('.js')) arquivos.push(`${p}/${f}`);
  for (const f of arquivos) {
    const src = await read(`./${f}`);
    for (const m of src.matchAll(/from '(\.{1,2}\/[\w./-]+\.js)(\?v=[\w-]+)?'/g)) {
      if (m[1].includes('cosmos/engine.js')) continue;
      assert.ok(m[2], `${f} importa ${m[1]} sem versão`);
      if (m[1].includes('tabela-periodica')) assert.equal(m[2], '?v=tabela-20261202-2');
      else if (m[1].includes('modelos-atomicos')) assert.equal(m[2], '?v=modelos-20261202-1');
      else assert.equal(m[2], `?v=${VERSION}`, `${f} → ${m[1]}`);
    }
  }
});

test('o catálogo de Química abre a bancada de construção molecular', async () => {
  for (const id of ['ligacoes-quimicas', 'geometria-molecular']) {
    const e = CHEM_EXPERIMENTS.find((x) => x.id === id);
    assert.equal(e.available, true);
    assert.equal(e.destination, '/laboratorio-quimica-construcao-molecular/');
    assert.match(chemCardHtml(e), /href="\/laboratorio-quimica-construcao-molecular\/"/);
  }
  const mapa = await readFile(new URL('../sitemap.xml', import.meta.url), 'utf8');
  assert.match(mapa, /laboratorio-quimica-construcao-molecular\//);
});

test('seis experimentos guiados com passos verificáveis, perguntas e conclusão', () => {
  assert.equal(EXPERIMENTOS.length, 6);
  for (const e of EXPERIMENTOS) {
    assert.ok(e.passos.length >= 3 && e.passos.every((p) => typeof p.ok === 'function' && p.texto));
    assert.ok(e.perguntas.length >= 2 && e.desafios.length >= 1 && e.conclusao.length > 80);
  }
  for (const id of ['h2o', 'nh3', 'hcl', 'co2', 'ch4']) assert.ok(MOLECULAS.some((m) => m.id === id), id);
});
