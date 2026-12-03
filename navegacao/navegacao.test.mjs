/* Testes da navegação (node --test): mapa do site, páginas geradas e links internos */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGINAS, MENU, RODAPE, trilha, paginaDoCaminho } from './mapa-do-site.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const existe = (url) => {
  const limpo = decodeURIComponent(url.split(/[?#]/)[0]);
  if (limpo === '/' || limpo === '') return existsSync(path.join(RAIZ, 'index.html'));
  const p = path.join(RAIZ, limpo);
  return existsSync(path.join(p, 'index.html')) || (existsSync(p) && statSync(p).isFile());
};

test('todas as páginas do mapa existem e as migalhas chegam ao Início', () => {
  for (const [id, p] of Object.entries(PAGINAS)) {
    assert.ok(existe(p.url), `${id}: ${p.url}`);
    if (p.pai) assert.equal(trilha(id)[0], 'inicio', id);
  }
  for (const m of MENU) for (const g of m.grupos || []) for (const i of g.itens || []) assert.ok(PAGINAS[i], `${m.id} → ${i}`);
  for (const c of RODAPE) for (const i of c.itens) assert.ok(PAGINAS[i], i);
  assert.equal(paginaDoCaminho('/laboratorio-mru.html'), 'mru');
  assert.equal(paginaDoCaminho('/admin/questoes/'), 'admin-questoes');
});

test('as páginas geradas estão em dia com o mapa (node ferramentas/navegacao.mjs --verificar)', () => {
  execFileSync(process.execPath, [path.join(RAIZ, 'ferramentas/navegacao.mjs'), '--verificar'], { stdio: 'pipe' });
});

test('menu, migalhas e rodapé não apontam para endereços quebrados nem para o laboratório de acesso exclusivo', () => {
  const html = readdirSync(RAIZ).filter((f) => f.endsWith('.html')).map((f) => path.join(RAIZ, f))
    .concat(readdirSync(RAIZ).filter((d) => existsSync(path.join(RAIZ, d, 'index.html'))).map((d) => path.join(RAIZ, d, 'index.html')));
  let vistos = 0;
  for (const arq of html) {
    const s = readFileSync(arq, 'utf8');
    const blocos = [...s.matchAll(/<header class="site-header" data-nav="2">[\s\S]*?<\/header>|<nav class="breadcrumbs nav2-migalhas"[\s\S]*?<\/nav>|<footer class="site-footer nav2-rodape">[\s\S]*?<\/footer>/g)].map((m) => m[0]);
    for (const b of blocos) {
      assert.doesNotMatch(b, /laboratorio-fisica/, arq);
      for (const [, href] of b.matchAll(/href="(\/[^"]*)"/g)) { vistos++; assert.ok(existe(href), `${path.relative(RAIZ, arq)} → ${href}`); }
    }
  }
  assert.ok(vistos > 1000, `${vistos} links`);
});

test('índice da busca tem páginas, laboratórios, tópicos, elementos e moléculas', () => {
  const idx = JSON.parse(readFileSync(path.join(RAIZ, 'navegacao/indice-busca.json'), 'utf8'));
  for (const c of ['pagina', 'laboratorio', 'assunto', 'topico', 'elemento', 'molecula']) assert.ok(idx.some((x) => x.c === c), c);
  assert.equal(idx.filter((x) => x.c === 'elemento').length, 118);
  assert.ok(!idx.some((x) => x.u.includes('laboratorio-fisica')));
});
