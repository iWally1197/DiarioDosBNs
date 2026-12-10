import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const ler = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const VERSAO = 'movimento-20261210-4';
const ARQUIVOS = ['app.js', 'cena3d.js', 'cena2d.js', 'vista.js', 'modelo.js', 'grafico.js', 'graficos.js', 'instrumentos.js', 'aprendizagem.js'];

test('as duas cópias da página são iguais e carregam o laboratório na versão atual', async () => {
  const a = await ler('./index.html'), b = await ler('../laboratorio-movimento-retilineo.html');
  assert.equal(a, b);
  assert.match(a, new RegExp(`laboratorio-movimento-retilineo/app\\.js\\?v=${VERSAO}`));
  assert.match(a, new RegExp(`laboratorio-movimento-retilineo/estilo\\.css\\?v=${VERSAO}`));
  assert.match(a, /\/design\/tokens\.css/); assert.match(a, /\/design\/componentes\.css/);
  assert.doesNotMatch(a, /laboratorio-fisica\//, 'sem link para /laboratorio-fisica/ fora da bancada');
});

test('importações internas com a mesma versão', async () => {
  for (const f of ARQUIVOS) {
    const src = await ler(`./${f}`);
    for (const m of src.matchAll(/from '(\.{1,2}\/[\w./-]+\.js)(\?v=[\w-]+)?'/g)) {
      assert.ok(m[2], `${f} importa ${m[1]} sem versão`);
      if (m[1].includes('laboratorio-3d/')) assert.match(m[2], /^\?v=lab3d-/);
      else assert.equal(m[2], `?v=${VERSAO}`, `${f} → ${m[1]}`);
    }
  }
});

test('todo id usado pelo app existe na página', async () => {
  const html = await ler('./index.html'), app = (await ler('./app.js')) + (await ler('./graficos.js')) + (await ler('./instrumentos.js')) + (await ler('./aprendizagem.js'));
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const usados = new Set([...app.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  for (const k of ['x0', 'v0', 'a', 'duracao', 'chegada']) for (const suf of ['', '-faixa', '-erro']) usados.add(`mr-${k}${suf}`);
  for (const k of ['s1', 's2']) for (const suf of ['', '-erro']) usados.add(`mr-${k}${suf}`);
  for (const d of ['parar', 'alcancar', 'horario']) for (const suf of ['carregar', 'conferir', 'res']) usados.add(`mr-des-${d}-${suf}`);
  for (const id of usados) assert.ok(ids.has(id), `#${id} não existe no HTML`);
});

test('sem HTML dinâmico: textos e equações montados com textContent e MathML', async () => {
  for (const f of ARQUIVOS) {
    const src = await ler(`./${f}`);
    assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, f);
  }
});

test('acessibilidade básica: rótulos, região viva e instruções do teclado', async () => {
  const html = await ler('./index.html');
  assert.match(html, /<canvas id="mr-canvas" tabindex="0" role="img" aria-label="[^"]+"/);
  assert.match(html, /id="mr-descricao" aria-live="polite"/);
  assert.match(html, /id="mr-instrucoes"/);
  assert.match(html, /role="radiogroup" aria-label="Modo do laboratório"/);
  assert.match(html, /role="radiogroup" aria-labelledby="mr-tipo-rotulo"/);
  assert.match(html, /role="radiogroup" aria-labelledby="mr-editar-rotulo"/);
  for (const id of ['mr-x0', 'mr-v0', 'mr-a', 'mr-duracao', 'mr-chegada']) assert.match(html, new RegExp(`<label[^>]*for="${id}"`));
});

test('modo Comparar: leituras de A e B, encontros e chegada existem na página', async () => {
  const html = await ler('./index.html');
  for (const k of ['x', 'v', 'a', 'dx', 'd']) for (const c of ['A', 'B']) assert.match(html, new RegExp(`id="mr-c-${k}-${c}"`));
  for (const id of ['mr-c-t', 'mr-c-sep', 'mr-c-encontros', 'mr-c-chegada-res', 'mr-c-exemplo', 'mr-tabela-cabeca']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /data-mr-modo="comparar"/);
  assert.equal((html.match(/data-mr-editar="[AB]"/g) || []).length, 2);
});

test('estilo usa só tokens do sistema de design (sem cores fixas)', async () => {
  const css = await ler('./estilo.css');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, 'cor fixa no CSS');
  assert.doesNotMatch(css, /!important/);
});
