/* Testes da página do Laboratório de Construção Molecular (node --test) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { CHEM_EXPERIMENTS } from '../laboratorio-quimica-lista.js';
import { chemCardHtml } from '../laboratorio-quimica-catalogo.js';
import { EXPERIMENTOS } from './ui/experimentos.js';
import { MOLECULAS } from './quimica/biblioteca.js';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const VERSION = 'construcao-20261221-4';

test('as duas cópias da página são iguais e carregam o laboratório com a mesma versão', async () => {
  const a = await read('./index.html'), b = await read('../laboratorio-quimica-construcao-molecular.html');
  assert.equal(a, b);
  assert.match(a, new RegExp(`laboratorio\\.js\\?v=${VERSION}`));
  assert.match(a, new RegExp(`construcao\\.css\\?v=${VERSION}`));
  assert.match(a, /href="\/laboratorio-quimica\/"/);
  assert.doesNotMatch(a, /laboratorio-fisica/);
});

test('laboratório integrado: tabela à esquerda, bancada livre no centro, controles à direita e tela cheia', async () => {
  const html = await read('./index.html');
  const lab = html.slice(html.indexOf('<section class="cm-lab"'), html.indexOf('<section class="cm-sobre"'));
  const palco = lab.slice(lab.indexOf('<div class="cm-palco"'), lab.indexOf('<aside class="cm-lateral"'));
  for (const c of ['cm-seg', 'cm-icones', 'cm-exibir', 'cm-camera', 'cm-painel', 'cm-modos', 'cm-top-acoes']) assert.doesNotMatch(palco, new RegExp(`class="${c}`), `${c} fora da bancada`);
  assert.ok(lab.indexOf('cm-tabela-painel') < lab.indexOf('cm-palco') && lab.indexOf('cm-palco') < lab.indexOf('cm-lateral'));
  assert.match(lab, /id="cm-tela-cheia"/);
  assert.match(lab, /id="cm-tabela-toggle"[^>]*aria-expanded/);
  assert.match(lab, /id="cm-fantasma"/); // o átomo arrastado continua visível em tela cheia
  const css = await read('./construcao.css');
  assert.match(css, /\.cm-lab\.is-tela-cheia/);
  assert.match(css, /:fullscreen/);
});

test('todos os seletores por ID usados pela interface existem na página', async () => {
  const html = await read('./index.html');
  const ids = new Set();
  for (const f of ['laboratorio.js', 'ui/tabela.js']) for (const m of (await read(`./${f}`)).matchAll(/(?:\$\(|querySelector\()'#([\w-]+)/g)) ids.add(m[1]);
  assert.ok(ids.size > 25, `${ids.size} ids`);
  for (const id of ids) if (id !== 'cm-comparar') assert.match(html, new RegExp(`id="${id}"`), id);
});

test('importações internas com a mesma versão', async () => {
  const pastas = ['quimica', 'render', 'ui', 'vr'];
  const arquivos = ['laboratorio.js'];
  for (const p of pastas) for (const f of await readdir(new URL(`./${p}/`, import.meta.url))) if (f.endsWith('.js')) arquivos.push(`${p}/${f}`);
  for (const f of arquivos) {
    const src = await read(`./${f}`);
    for (const m of src.matchAll(/from '(\.{1,2}\/[\w./-]+\.js)(\?v=[\w-]+)?'/g)) {
      if (m[1].includes('cosmos/engine.js')) continue;
      assert.ok(m[2], `${f} importa ${m[1]} sem versão`);
      if (m[1].includes('laboratorio-3d/')) { assert.match(m[2], /^\?v=lab3d-/); continue; } // qualidade gráfica compartilhada pelos laboratórios 3D
      if (m[1].includes('tabela-periodica')) assert.equal(m[2], '?v=tabela-20261211-1');
      else if (m[1].includes('modelos-atomicos')) assert.equal(m[2], '?v=modelos-20261202-1');
      else assert.equal(m[2], `?v=${VERSION}`, `${f} → ${m[1]}`);
    }
  }
});

test('o catálogo de Química tem um cartão só para construção, geometria e polaridade', async () => {
  assert.equal(CHEM_EXPERIMENTS.filter((x) => x.destination === '/laboratorio-quimica-construcao-molecular/').length, 1);
  for (const id of ['ligacoes-quimicas']) {
    const e = CHEM_EXPERIMENTS.find((x) => x.id === id);
    assert.match(e.title, /análise molecular/);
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

test('ressonância do benzeno: convite, modos, σ/π e explicação de que não é movimento físico', async () => {
  const { painelRessonancia, svgRessonancia, LEGENDAS } = await import('./ui/ressonancia.js');
  assert.match(painelRessonancia(false), /data-acao="res-abrir"[^>]*>Visualizar ressonância/);
  const p = painelRessonancia(true, 'hibrido', true);
  for (const m of ['I', 'II', 'animar', 'hibrido']) assert.match(p, new RegExp(`data-modo="${m}"`));
  assert.match(p, /data-acao="res-sigmapi"/);
  assert.match(p, /não fica trocando/);
  assert.match(p, /139 pm/);
  assert.match(p, /4n \+ 2/);
  assert.match(svgRessonancia('hibrido'), /<circle[^>]*cm-rs-anel/);
  assert.match(LEGENDAS.troca, /não a molécula/);
  const html = await read('./index.html');
  for (const id of ['cm-res', 'cm-res-legenda', 'cm-res-sp', 'cm-res-x']) assert.match(html, new RegExp(`id="${id}"`));
  for (const m of ['I', 'II', 'animar', 'hibrido']) assert.match(html, new RegExp(`data-res="${m}"`));
});

test('todos os módulos do laboratório têm sintaxe válida (um erro derruba a bancada inteira)', async () => {
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const pasta = fileURLToPath(new URL('.', import.meta.url));
  const arquivos = (await readdir(pasta, { recursive: true })).filter((f) => f.endsWith('.js'));
  assert.ok(arquivos.length > 5);
  for (const f of arquivos) {
    const r = spawnSync(process.execPath, ['--check', pasta + f], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${f}: ${r.stderr.split('\n').slice(0, 4).join(' ')}`);
  }
});

test('barra de ferramentas de construção: os 9 comandos, com nome acessível e dica', async () => {
  const html = await read('./index.html');
  const barra = html.slice(html.indexOf('<nav class="cm-ferr"'), html.indexOf('</nav>', html.indexOf('<nav class="cm-ferr"')));
  for (const s of ['data-arrasto="estrutura"', 'data-arrasto="atomo"', 'data-arrasto="girar"', 'id="cm-desfazer"', 'id="cm-refazer"', 'id="cm-duplicar"', 'id="cm-separar"', 'id="cm-excluir"', 'id="cm-limpar"']) assert.ok(barra.includes(s), s);
  assert.equal((barra.match(/aria-label="/g) || []).length, 9 + 5); // 9 botões + barra + 4 grupos
  assert.equal((barra.match(/data-dica="/g) || []).length, 9);
});

test('modalidade: botão no topo, estilos do VR e módulo VR carregado só sob demanda', async () => {
  const html = await read('./index.html');
  assert.match(html, new RegExp(`vr/vr\\.css\\?v=${VERSION}`));
  assert.doesNotMatch(html, /id="cm-modalidade"/, 'o botão nasce pelo módulo, ao lado de "Ver tutorial", sem tirar altura da bancada');
  const lab = await read('./laboratorio.js');
  assert.match(lab, /import \{ ligarModalidade \} from '\.\/vr\/escolha\.js/);
  assert.doesNotMatch(lab, /from '\.\/vr\/vr\.js/, 'o modo VR não pode pesar no laboratório padrão');
  const escolha = await read('./vr/escolha.js');
  assert.match(escolha, /import\(`\.\/vr\.js\?v=\$\{VERSAO\}`\)/);
  assert.match(escolha, new RegExp(`const VERSAO = '${VERSION}'`));
  assert.match(escolha, /sessionStorage/);
  assert.doesNotMatch(escolha, /localStorage/, 'a escolha vale só para a visita');
  assert.match(escolha, /nav2-migalhas/);
});

test('modo VR: todos os módulos são pedidos de uma vez, sem faltar nenhum', async () => {
  const { MODULOS_VR } = await import('./vr/escolha.js');
  const usados = new Set(['vr']), fila = ['vr'];
  while (fila.length) for (const m of (await read(`./vr/${fila.pop()}.js`)).matchAll(/from '\.\/([\w-]+)\.js/g)) if (!usados.has(m[1])) { usados.add(m[1]); fila.push(m[1]); }
  assert.deepEqual([...MODULOS_VR].sort(), [...usados].sort());
});
