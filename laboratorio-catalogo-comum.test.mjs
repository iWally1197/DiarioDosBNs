/* As páginas de laboratórios de Física (/laboratorio/) e de Química (/laboratorio-quimica/) são a mesma interface:
   mesma estrutura, mesmo topo (Voltar e Física | Química), mesmos filtros e cartões (laboratorio-catalogo-comum.js).
   Uso: npm run test:labs-catalogo */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cartaoHtml, corresponde, textoResumo, textoContagem, chipsHtml, SITUACOES } from './laboratorio-catalogo-comum.js';

const ler = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const principal = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
/* esqueleto da página: tags com classe "lab-*"/ids, na ordem, sem textos */
const esqueleto = (html) => [...principal(html).matchAll(/<(\w+)([^>]*)>/g)]
  .map(([, tag, attrs]) => {
    const cls = (attrs.match(/class="([^"]*)"/)?.[1] || '').split(/\s+/).filter((c) => /^lab-|^lab$|^breadcrumbs/.test(c)).join('.');
    const id = attrs.match(/\bid="([^"]*)"/)?.[1];
    return cls || id || /data-lab-voltar/.test(attrs) ? `${tag}${cls ? '.' + cls : ''}${id ? '#' + id : ''}${/data-lab-voltar/.test(attrs) ? '[voltar]' : ''}` : null;
  }).filter(Boolean);

test('Física e Química têm a mesma estrutura, nas duas cópias de cada página', async () => {
  const f = await ler('./laboratorio/index.html'), q = await ler('./laboratorio-quimica/index.html');
  assert.deepEqual(esqueleto(q), esqueleto(f));
  assert.deepEqual(esqueleto(await ler('./laboratorio.html')), esqueleto(f));
  assert.deepEqual(esqueleto(await ler('./laboratorio-quimica.html')), esqueleto(q));
  for (const html of [f, q]) {
    assert.match(html, /laboratorio-catalogo\.css\?v=labs-20261220-1/);
    assert.match(principal(html), /<div class="lab-hub-topo">\s*<a class="lab-voltar" href="\/laboratorios\/" data-lab-voltar><svg[^>]*>.*?<\/svg>Voltar<\/a>/s);
    assert.match(principal(html), /<nav class="lab-subject-switch" aria-label="Laboratórios por disciplina"><a href="\/laboratorio\/"[^>]*>Física<\/a><a href="\/laboratorio-quimica\/"[^>]*>Química<\/a><\/nav>/);
    assert.ok(principal(html).indexOf('lab-hub-topo') < principal(html).indexOf('lab-hub-hero'), 'topo antes da abertura');
  }
  assert.match(f, /href="\/laboratorio\/" aria-current="page">Física/);
  assert.match(q, /href="\/laboratorio-quimica\/" aria-current="page">Química/);
});

test('as duas páginas usam o mesmo módulo comum, e Química não repete estilos da Física', async () => {
  const ui = await ler('./laboratorio-catalogo-ui.js'), qui = await ler('./laboratorio-quimica-catalogo.js'), css = await ler('./laboratorio-quimica.css');
  for (const s of [ui, qui]) {
    assert.match(s, /laboratorio-catalogo-comum\.js\?v=labs-20261220-1/);
    for (const fn of ['cartaoHtml', 'desenharGrade', 'textoResumo', 'textoContagem', 'corresponde', 'chipsHtml', 'iniciarTopo']) assert.match(s, new RegExp(`\\b${fn}\\b`), fn);
    assert.doesNotMatch(s, /<a class="lab-card"/, 'o cartão vem só do módulo comum');
  }
  assert.doesNotMatch(css, /lab-subject-switch|lab-card-soon|is-soon/);
});

test('cartão: disponível abre a rota; desligado ou em preparação fica visível, sem link e sem botão', () => {
  const base = { href: '/laboratorio-vetores/', area: 'vec', categoria: 'Vetores', titulo: 'Vetores <3', descricao: 'd', meta: '2D' };
  const aberto = cartaoHtml(base);
  assert.match(aberto, /^<a class="lab-card" href="\/laboratorio-vetores\/"/);
  assert.match(aberto, /data-situacao="disponivel">Disponível</);
  assert.match(aberto, /Abrir laboratório/);
  assert.match(aberto, /Vetores &lt;3/);
  for (const situacao of ['indisponivel', 'preparacao']) {
    const c = cartaoHtml({ ...base, situacao });
    assert.match(c, /^<article class="lab-card is-indisponivel"/);
    assert.doesNotMatch(c, /<a |href=|Abrir laboratório/);
    assert.match(c, new RegExp(`>${SITUACOES[situacao]}<`));
  }
  assert.equal(SITUACOES.indisponivel, 'Temporariamente indisponível');
});

test('pesquisa sem diferenciar maiúsculas e acentos, com todas as palavras', () => {
  assert.ok(corresponde('Tabela periódica 3D', 'TABELA periodica'));
  assert.ok(corresponde('Ímãs e eletroímãs', 'imas'));
  assert.ok(!corresponde('Tabela periódica 3D', 'tabela pilha'));
  assert.ok(corresponde('qualquer coisa', '   '));
});

test('mesmos textos de contagem e mesmos filtros nas duas disciplinas', () => {
  assert.equal(textoResumo(7, 5), '7 laboratórios em 5 áreas');
  assert.equal(textoResumo(13, 7, 4), '13 laboratórios em 7 áreas · 4 disponíveis');
  assert.equal(textoResumo(1, 1), '1 laboratório em 1 área');
  assert.equal(textoContagem(7, 7), '7 laboratórios.');
  assert.equal(textoContagem(2, 7, 'Cinemática'), '2 de 7 laboratórios em Cinemática.');
  assert.equal(textoContagem(0, 7), '');
  const chips = chipsHtml([{ valor: 'ele', chave: 'ele', nome: 'Eletroquímica', n: 1 }], 'ele', 13);
  assert.match(chips, /data-area-key="all" data-area="" aria-pressed="false">Todos<small>13<\/small>/);
  assert.match(chips, /data-area="ele" aria-pressed="true">Eletroquímica<small>1<\/small>/);
});

test('Voltar: só endereços do próprio site; trocar de disciplina não empilha histórico', async () => {
  const s = await ler('./laboratorio-catalogo-comum.js');
  assert.match(s, /r\.origin === location\.origin/);
  assert.match(s, /\/\^\\\/\(\?!\\\/\)\//, 'recusa "//host"');
  assert.match(s, /location\.replace\(a\.href\)/);
  assert.match(s, /"\/laboratorios\/"/);
});
