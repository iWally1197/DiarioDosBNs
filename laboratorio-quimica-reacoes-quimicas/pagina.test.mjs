/* Diário dos BNs — Reações Químicas 3D: testes da página (sem navegador). node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { CHEM_EXPERIMENTS } from '../laboratorio-quimica-lista.js';

const VERSION = 'reacoes-20261216-1';
const ler = (p) => readFile(new URL(p, import.meta.url), 'utf8');

test('as duas cópias da página são iguais e carregam a versão atual', async () => {
  const a = await ler('./index.html'), b = await ler('../laboratorio-quimica-reacoes-quimicas.html');
  assert.equal(a, b);
  assert.match(a, new RegExp(`laboratorio\\.js\\?v=${VERSION}`));
  assert.match(a, new RegExp(`reacoes\\.css\\?v=${VERSION}`));
  assert.match(a, /data-laboratorio="reacoes-quimicas"/);
});

test('todas as importações internas usam a mesma versão', async () => {
  const arquivos = ['laboratorio.js', 'render/vistas.js', ...(await readdir(new URL('./quimica/', import.meta.url))).filter((f) => f.endsWith('.js')).map((f) => 'quimica/' + f)];
  for (const f of arquivos) {
    const s = await ler('./' + f);
    for (const m of s.matchAll(/from '(\.{1,2}\/[^']+)'/g)) {
      const caminho = m[1];
      if (caminho.includes('laboratorio-quimica-construcao-molecular')) assert.match(caminho, /\?v=construcao-20261218-2$/, `${f}: ${caminho}`);
      else if (caminho.includes('laboratorio-quimica-tabela-periodica')) assert.match(caminho, /\?v=tabela-20261211-1$/, `${f}: ${caminho}`);
      else if (caminho.includes('modelos-atomicos')) assert.match(caminho, /\?v=modelos-20261202-1$/, `${f}: ${caminho}`);
      else if (caminho.includes('cosmos/')) continue;
      else assert.match(caminho, new RegExp(`\\?v=${VERSION}$`), `${f}: ${caminho}`);
    }
  }
  assert.match(await ler('./laboratorio.js'), new RegExp(`VERSAO = '${VERSION}'`));
});

test('a página tem os controles da especificação', async () => {
  const html = await ler('./index.html');
  for (const id of ['rq-formula', 'rq-add', 'rq-lista', 'rq-categoria', 'rq-tipo', 'rq-iniciar', 'rq-equacao', 'rq-reagentes', 'rq-produtos', 'rq-eq-texto', 'rq-coefs', 'rq-verificar', 'rq-balancear', 'rq-atomos', 'rq-info', 'rq-explicacao', 'rq-status'])
    assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /Verificar meu balanceamento/);
  assert.match(html, /Balancear equação automaticamente/);
  assert.doesNotMatch(html, /\son[a-z]+="/, 'sem atributos de evento no HTML');
});

test('o catálogo de Química leva ao laboratório (reações e balanceamento)', () => {
  const r = CHEM_EXPERIMENTS.find((e) => e.id === 'reacoes-quimicas'), b = CHEM_EXPERIMENTS.find((e) => e.id === 'balanceamento');
  assert.equal(r.available, true);
  assert.equal(r.destination, '/laboratorio-quimica-reacoes-quimicas/');
  assert.equal(b.destination, '/laboratorio-quimica-reacoes-quimicas/?aba=balanceamento');
});

test('o laboratório não usa innerHTML com dados (tudo por textContent)', async () => {
  const s = await ler('./laboratorio.js') + await ler('./render/vistas.js');
  assert.doesNotMatch(s, /innerHTML|insertAdjacentHTML|outerHTML/);
});
