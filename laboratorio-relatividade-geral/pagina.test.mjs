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
  const ids = new Set([...js.matchAll(/\$\('#([\w-]+)'\)|getElementById\('([\w-]+)'\)|querySelector\('#([\w-]+)'\)/g)].map((m) => m[1] || m[2] || m[3]));
  const dinamicos = new Set(['rg-r-avancado']); // criado pelo Centro de Controle
  for (const id of ids) if (!dinamicos.has(id)) assert.match(pagina, new RegExp(`id="${id}"`), `#${id}`);
});

test('versões coerentes e módulos 3D compartilhados do site', () => {
  assert.match(pagina, /laboratorio-relatividade-geral\/app\.js\?v=rg-\d{8}-\d/);
  assert.match(pagina, /laboratorio-relatividade-geral\/estilo\.css\?v=rg-\d{8}-\d/);
  const app = readFileSync(path.join(AQUI, 'app.js'), 'utf8');
  assert.match(app, /laboratorio-3d\/qualidade\.js\?v=lab3d-/);
  assert.match(readFileSync(path.join(AQUI, 'cena/render.js'), 'utf8'), /cosmos\/engine\.js/);
  const experimentos = readdirSync(path.join(AQUI, 'experimentos')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(path.join(AQUI, 'experimentos', f), 'utf8')).join('\n');
  assert.doesNotMatch(js + experimentos + readFileSync(path.join(AQUI, 'cena/render.js'), 'utf8'), /three(\.module)?\.js|https?:\/\/|\bfetch\(/i, 'sem bibliotecas, origens externas nem rede');
});

test('textos de precisão conceitual presentes', () => {
  assert.match(pagina, /Não é uma membrana material/);
  assert.match(pagina, /analogia visual/);
  assert.match(pagina, /Einstein–Infeld–Hoffmann/);
});

test('etapa 3: biblioteca de experimentos, Aprenda Investigando e painel de instrumentos acessíveis', () => {
  assert.match(pagina, /<dialog[^>]*id="rg-biblioteca"[^>]*aria-labelledby="[\w-]+"/, 'biblioteca é um diálogo nativo com nome');
  assert.match(pagina, /id="rg-abrir-biblioteca"/);
  assert.match(pagina, /id="rg-abrir-aprender"/);
  assert.match(pagina, /role="tablist"[^>]*id="rg-abas-esq"|id="rg-abas-esq"[^>]*role="tablist"/, 'abas Experimento/Construtor');
  assert.match(pagina, /<section[^>]*id="rg-dock"[^>]*aria-labelledby="rg-dock-titulo"/, 'painel de instrumentos rotulado');
  assert.match(pagina, /aria-controls="rg-dock"/);
  assert.match(pagina, /Para o professor/);
  assert.match(pagina, /id="rg-reduzir"/, 'opção de movimento reduzido');
  // a fusão não é simulada e a malha é analogia: os textos dos experimentos não podem prometer o contrário
  const textos = readdirSync(path.join(AQUI, 'experimentos')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(path.join(AQUI, 'experimentos', f), 'utf8')).join('\n');
  assert.doesNotMatch(textos, /(?<!não )simula(mos)? a fusão|(?<!não )é simulada a fusão|fusão é simulada/i);
  assert.match(textos, /fusão não é simulada|não simula a fusão|fusão em si não é simulada/i);
});

test('etapa 3: laboratório integrado ao site (catálogo, publicação, menu, painel do professor, mapa e registro de uso)', async () => {
  const ler = (f) => readFileSync(path.join(RAIZ, f), 'utf8');
  const { experiments } = await import('../laboratorio-catalogo.js');
  const rg = experiments.find((x) => x.id === 'relatividade-geral');
  assert.ok(rg && rg.destination === '/laboratorio-relatividade-geral/' && rg.question && rg.equation && rg.assumptions, 'entrada completa no catálogo');
  const { laboratoryPublicationByExperimentId } = await import('../laboratorio-publicacao.js');
  assert.equal(laboratoryPublicationByExperimentId.get('relatividade-geral')?.slug, 'lab-relatividade-geral');
  assert.match(ler('navegacao/mapa-do-site.js'), /'relatividade-geral': \{ url: '\/laboratorio-relatividade-geral\/'[^\n]*labFisica: 'relatividade-geral'/);
  const nav = ler('navegacao/navegacao.js');
  assert.match(nav, /'relatividade-geral': 'universo'/);
  assert.match(ler('admin/painel/turmas.js'), /const LABS = \[[^\]]*'relatividade-geral'/);
  assert.match(ler('sitemap.xml'), /laboratorio-relatividade-geral\//);
  // o servidor só conta visitas de nomes da lista: a migração mais nova precisa aceitar todos os que o navegador envia
  const registrados = nav.match(/LABS_COM_REGISTRO = new Set\(\[([^\]]*)\]\)/)[1].match(/'([\w-]+)'/g).map((s) => s.slice(1, -1));
  assert.ok(registrados.includes('relatividade-geral'));
  const migracoes = readdirSync(path.join(RAIZ, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort()
    .filter((f) => /function public\.registrar_uso_laboratorio/.test(ler(`supabase/migrations/${f}`)));
  const ultima = ler(`supabase/migrations/${migracoes.at(-1)}`);
  for (const id of registrados) assert.match(ultima, new RegExp(`'${id}'`), `${id} aceito pela migração ${migracoes.at(-1)}`);
});

test('todos os módulos do laboratório têm sintaxe válida (um erro derruba a página inteira)', async () => {
  const { spawnSync } = await import('node:child_process');
  const { readdirSync } = await import('node:fs');
  const arquivos = [];
  const andar = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) andar(p); else if (/\.js$/.test(e.name)) arquivos.push(p); } };
  andar(AQUI);
  for (const f of arquivos) {
    const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${path.relative(AQUI, f)}: ${r.stderr.split('\n').slice(0, 4).join(' ')}`);
  }
});

test('miniaturas do catálogo: validação, nova tentativa e desenho de reserva (nunca imagem preta)', () => {
  const render = readFileSync(path.join(AQUI, 'cena/render.js'), 'utf8');
  const construtor = readFileSync(path.join(AQUI, 'ui/construtor.js'), 'utf8');
  const app = readFileSync(path.join(AQUI, 'app.js'), 'utf8');
  assert.match(render, /isContextLost\(\)/); assert.match(render, /checkFramebufferStatus/); assert.match(render, /colorMask\(true, true, true, false\)/);
  assert.match(render, /return null;/);
  assert.match(construtor, /function reserva\(/); assert.match(construtor, /addEventListener\('error'/);
  assert.match(app, /function gerarMiniaturas\(/); assert.match(app, /aoRestaurar: \(\) => \{[^}]*gerarMiniaturas\(\)/);
});
