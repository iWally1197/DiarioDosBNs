import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..');
const pagina = readFileSync(path.join(AQUI, 'index.html'), 'utf8');
const js = ['app.js', ...readdirSync(path.join(AQUI, 'ui')).map((f) => `ui/${f}`)].map((f) => readFileSync(path.join(AQUI, f), 'utf8')).join('\n');

test('as duas cópias da página são idênticas', () => {
  assert.equal(readFileSync(path.join(RAIZ, 'laboratorio-relatividade-geral.html'), 'utf8'), pagina);
});

test('cabeçalho de segurança, navegação gerada e nenhum script inline novo', () => {
  assert.match(pagina, /<!-- seg:start --><meta http-equiv="Content-Security-Policy"/);
  assert.match(pagina, /class="nav nav2"/, 'menu gravado pelo gerador');
  assert.match(pagina, /class="breadcrumbs nav2-migalhas"/);
  assert.match(pagina, /<footer class="site-footer/);
  const inline = [...pagina.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(inline.every((s) => s.includes("localStorage.getItem('diario-bns-theme')")), 'só o script de tema do sistema de design');
});

test('todo id usado pelo JavaScript existe na página', () => {
  const ids = new Set([...js.matchAll(/\$\('#([\w-]+)'\)|getElementById\('([\w-]+)'\)/g)].map((m) => m[1] || m[2]));
  const dinamicos = new Set(['rg-r-avancado']); // criado pelo Centro de Controle
  for (const id of ids) if (!dinamicos.has(id)) assert.match(pagina, new RegExp(`id="${id}"`), `#${id}`);
});

test('versões coerentes e módulos 3D compartilhados do site', () => {
  assert.match(pagina, /laboratorio-relatividade-geral\/app\.js\?v=rg-\d{8}-\d/);
  assert.match(pagina, /laboratorio-relatividade-geral\/estilo\.css\?v=rg-\d{8}-\d/);
  const app = readFileSync(path.join(AQUI, 'app.js'), 'utf8');
  assert.match(app, /laboratorio-3d\/qualidade\.js\?v=lab3d-/);
  assert.match(readFileSync(path.join(AQUI, 'cena/render.js'), 'utf8'), /cosmos\/engine\.js/);
  assert.doesNotMatch(js + readFileSync(path.join(AQUI, 'cena/render.js'), 'utf8'), /three(\.module)?\.js|https?:\/\//i, 'sem bibliotecas nem origens externas');
});

test('textos de precisão conceitual presentes', () => {
  assert.match(pagina, /Não é uma membrana material/);
  assert.match(pagina, /analogia visual/);
  assert.match(pagina, /Einstein–Infeld–Hoffmann/);
});
