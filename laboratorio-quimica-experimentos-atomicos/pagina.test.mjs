import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { ESTACOES } from './dados.js';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const VERSION = 'atomicos-20261203-1';

test('as duas cópias da página são iguais e carregam o laboratório com a mesma versão', async () => {
  const a = await read('./index.html'), b = await read('../laboratorio-quimica-experimentos-atomicos.html');
  assert.equal(a, b);
  assert.match(a, new RegExp(`laboratorio\\.js\\?v=${VERSION}`));
  assert.match(a, new RegExp(`experimentos\\.css\\?v=${VERSION}`));
  assert.ok(!a.includes('/laboratorio-fisica/'), 'sem link para o laboratório de física (acesso exclusivo)');
});

test('todos os IDs usados pelo controlador existem na página', async () => {
  const html = await read('./index.html'), js = await read('./laboratorio.js');
  const ids = new Set([...js.matchAll(/\$\('#([\w-]+)/g)].map((m) => m[1]));
  assert.ok(ids.size > 15, `${ids.size}`);
  for (const id of ids) assert.match(html, new RegExp(`id="${id}"`), id);
});

test('uma estação por arquivo, com a interface esperada e importações com versão', async () => {
  const files = (await readdir(new URL('./estacoes/', import.meta.url))).filter((f) => f.endsWith('.js')).sort();
  assert.deepEqual(files, ESTACOES.map((e) => `${e.id}.js`).sort());
  assert.match(await read('./palco.js'), new RegExp(`const VERSION = '${VERSION}'`));
  for (const f of ['laboratorio.js', 'palco.js', 'fisica.js', 'malha.js', 'grafico.js', ...files.map((x) => `estacoes/${x}`)]) {
    const src = await read(`./${f}`);
    for (const m of src.matchAll(/from '(\.{1,2}\/[\w/.-]+\.js)(\?v=[\w-]+)?'/g)) {
      if (m[1].includes('cosmos/engine.js')) continue;
      assert.ok(m[2], `${f} importa ${m[1]} sem versão`);
      if (!m[1].includes('..') || m[1].startsWith('../fisica') || m[1].startsWith('../malha') || m[1].startsWith('../grafico')) assert.equal(m[2], `?v=${VERSION}`, `${f} → ${m[1]}`);
    }
  }
  for (const e of ESTACOES) {
    const src = await read(`./estacoes/${e.id}.js`);
    assert.match(src, /export function create\(cena/);
    for (const k of ['radius', 'alvo', 'controls', 'set', 'action', 'update', 'draw', 'labels', 'pick', 'leituras', 'grafico', 'estado', 'dispose']) assert.match(src, new RegExp(`\\b${k}\\b`), `${e.id}.${k}`);
  }
});

test('cada estação explica o que acontece, por que e quais simplificações faz', () => {
  assert.deepEqual(ESTACOES.map((e) => e.id), ['thomson', 'millikan', 'rutherford', 'bohr']);
  for (const e of ESTACOES) {
    assert.ok(e.acontece.length >= 2 && e.porque && e.simplificacoes.length >= 2, e.id);
    assert.ok(e.roteiro.length >= 4, e.id);
  }
});

test('as etapas do roteiro são disparadas pela estação e as peças clicáveis têm explicação', async () => {
  for (const e of ESTACOES) {
    const src = await read(`./estacoes/${e.id}.js`);
    for (const p of e.roteiro) assert.match(src, new RegExp(`chave: '${p.chave}'`), `${e.id}: ${p.chave}`);
    for (const m of src.matchAll(/\['([\w-]+)', \[/g)) if (!/^\d/.test(m[1])) assert.ok(e.partes[m[1]], `${e.id}: peça ${m[1]} sem explicação`);
  }
});
