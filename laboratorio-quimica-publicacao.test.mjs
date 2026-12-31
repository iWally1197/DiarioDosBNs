/* Publicação dos laboratórios de Química: registros, estado (individual + controle geral), entrada das páginas
   e a categoria Química do painel /admin-laboratorios/. Uso: npm run test:quimica-publicacao */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { CHEM_EXPERIMENTS } from './laboratorio-quimica-lista.js';
import {
  QUIMICA_PUBLICACAO, QUIMICA_SLUGS, CHAVE_GERAL_QUIMICA, MARCADOR_QUIMICA, ACOMPANHA_QUIMICA,
  registroQuimica, registroPorCaminho, montarEstado, estadoPadraoQuimica
} from './laboratorio-quimica-publicacao.js';
import { laboratoryPublicationSlugs } from './laboratorio-publicacao.js';

const ler = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const todos = (extra = []) => new Set([...QUIMICA_SLUGS, ...extra]);

test('cada bancada de Química existente tem um registro de publicação, sem colidir com os de Física', async () => {
  const comBancada = CHEM_EXPERIMENTS.filter((e) => e.available).map((e) => e.id);
  for (const id of comBancada) assert.ok(registroQuimica(id), `sem registro: ${id}`);
  for (const r of QUIMICA_PUBLICACAO) {
    assert.match(r.slug, /^lab-quimica-[a-z0-9-]+$/);
    await access(new URL(`.${r.pagina}index.html`, import.meta.url));
    await access(new URL(`.${r.pagina.replace(/\/$/, '')}.html`, import.meta.url));
    assert.equal(r.topic, 'Laboratório de Química');
  }
  assert.equal(new Set(QUIMICA_SLUGS).size, QUIMICA_SLUGS.length);
  for (const s of QUIMICA_SLUGS) assert.ok(!laboratoryPublicationSlugs.includes(s));
  assert.equal(registroQuimica('balanceamento')?.id, 'reacoes-quimicas');
  assert.equal(ACOMPANHA_QUIMICA.balanceamento, 'reacoes-quimicas');
  assert.equal(registroQuimica('estequiometria'), null, 'sem bancada, sem registro');
});

test('o caminho da página encontra o registro (pasta, .html e index.html)', () => {
  for (const c of ['/laboratorio-quimica-pilhas/', '/laboratorio-quimica-pilhas.html', '/laboratorio-quimica-pilhas/index.html', '/laboratorio-quimica-pilhas']) assert.equal(registroPorCaminho(c)?.id, 'pilhas', c);
  assert.equal(registroPorCaminho('/laboratorio-quimica/'), null);
});

test('estado padrão: os quatro que já estavam no ar continuam; reações e pilhas ficam fora', () => {
  const e = estadoPadraoQuimica();
  assert.equal(e.fonte, 'padrao'); assert.equal(e.suspensa, false);
  for (const id of ['tabela-periodica', 'modelos-atomicos', 'experimentos-atomicos', 'ligacoes-quimicas']) assert.equal(e.visivel(id), true, id);
  for (const id of ['reacoes-quimicas', 'balanceamento', 'pilhas', 'estequiometria']) assert.equal(e.visivel(id), false, id);
});

test('sem o marcador (registros ainda não preparados) vale o estado padrão, mesmo com outras linhas visíveis', () => {
  const e = montarEstado(new Set(['lab-quimica-pilhas']));
  assert.equal(e.fonte, 'padrao'); assert.equal(e.visivel('pilhas'), false); assert.equal(e.visivel('tabela-periodica'), true);
});

test('estado individual: retirar e reativar um laboratório não mexe nos outros', () => {
  const semPilhas = [...todos()].filter((s) => s !== 'lab-quimica-pilhas');
  const e = montarEstado(new Set(semPilhas));
  assert.equal(e.fonte, 'banco');
  assert.equal(e.visivel('pilhas'), false);
  assert.equal(e.visivel('reacoes-quimicas'), true);
  assert.equal(e.visivel('balanceamento'), true, 'balanceamento acompanha reações');
  const semReacoes = montarEstado(new Set([...todos()].filter((s) => s !== 'lab-quimica-reacoes-quimicas')));
  assert.equal(semReacoes.visivel('balanceamento'), false);
});

test('controle geral suspende todos e a reativação devolve exatamente os estados anteriores', () => {
  const individuais = new Set([MARCADOR_QUIMICA.slug, 'lab-quimica-tabela-periodica', 'lab-quimica-pilhas']); // os outros fora do ar
  const suspenso = montarEstado(individuais); // sem a chave geral
  assert.equal(suspenso.suspensa, true);
  for (const r of QUIMICA_PUBLICACAO) assert.equal(suspenso.visivel(r.id), false, r.id);
  assert.equal(suspenso.individual('pilhas'), true, 'o estado próprio continua guardado');
  const reativado = montarEstado(new Set([...individuais, CHAVE_GERAL_QUIMICA.slug]));
  assert.equal(reativado.suspensa, false);
  const visiveis = QUIMICA_PUBLICACAO.filter((r) => reativado.visivel(r.id)).map((r) => r.id).sort();
  assert.deepEqual(visiveis, ['pilhas', 'tabela-periodica']);
});

test('as 12 páginas de Química passam pela entrada, que carrega o módulo original sem mudanças', async () => {
  const entrada = await ler('./laboratorio-quimica-acesso.js') + await ler('./laboratorio-acesso.js') + await ler('./laboratorio-estado.js');
  for (const r of QUIMICA_PUBLICACAO) {
    for (const p of [`.${r.pagina}index.html`, `.${r.pagina.replace(/\/$/, '')}.html`]) {
      const html = await ler(p);
      const m = html.match(/<script type="module" src="laboratorio-quimica-acesso\.js\?v=pub-20261230-1" data-modulo="(laboratorio-quimica-[a-z0-9-]+\/[a-z0-9-]+\.js\?v=[a-z0-9-]+)"><\/script>/);
      assert.ok(m, p);
      assert.ok(m[1].startsWith(r.pagina.slice(1)), p);
      await access(new URL(`./${m[1].replace(/\?.*$/, '')}`, import.meta.url));
      assert.doesNotMatch(html, /laboratorio-em-otimizacao/);
    }
  }
  assert.match(entrada, /\['localhost', '127\.0\.0\.1', '\[::1\]'\]/, 'testes locais abrem sempre');
  assert.match(entrada, /eq\('role', 'admin'\)\.eq\('status', 'active'\)/, 'administrador vê o laboratório fora do ar');
  assert.doesNotMatch(entrada, /previa/, 'sem acesso por parâmetro no endereço');
  assert.doesNotMatch(entrada, /innerHTML/);
});

test('o menu, o rodapé, as novidades e a busca escondem os laboratórios de Química fora do ar', async () => {
  const nav = await ler('./navegacao/navegacao.js'), busca = await ler('./navegacao/busca.js');
  assert.match(nav, /async function ocultarForaDoAr\(\)/);
  assert.match(nav, /void ocultarForaDoAr\(\);/);
  assert.match(nav, /B\.ocultar\(fora\)/);
  assert.match(busca, /export function ocultar\(urls\)/);
  const B = await import('./navegacao/busca.js');
  B.acrescentar([{ t: 'Pilhas e eletroquímica 3D', u: '/laboratorio-quimica-pilhas/', c: 'laboratorio', d: '', k: 'pilha' }]);
  B.ocultar(['/laboratorio-quimica-pilhas/']);
  const json = JSON.parse(await ler('./navegacao/indice-busca.json'));
  assert.ok(json.some((x) => x.u === '/laboratorio-quimica-pilhas/'), 'o índice lista todos; o filtro é no navegador');
});

test('Gerenciar laboratórios: Física e Química na mesma página, em abas, sem nova entrada no menu do painel', async () => {
  const app = await ler('./src-app.js'), painel = await ler('./admin/painel/painel.js'), q = await ler('./admin/laboratorios-quimica.js');
  const pagina = app.slice(app.indexOf('async function renderAdminLaboratories'), app.indexOf('async function loadAdminLaboratoryRecords'));
  assert.match(pagina, /role="tablist"/);
  assert.match(pagina, /data-admin-labs-tab="fisica"/);
  assert.match(pagina, /data-admin-labs-tab="quimica"/);
  assert.match(pagina, /await loadAdminLaboratoryRecords\(root\)/, 'Física continua com o mesmo painel');
  assert.match(pagina, /montarQuimicaAdmin\(chemistryRoot/);
  assert.equal((painel.match(/id: 'laboratorios'/g) || []).length, 1, 'uma só aba de laboratórios no menu do painel');
  for (const c of ['dashboard-cards admin-lab-stats', 'account-section', 'admin-lab-visibility-guide', 'admin-lab-toolbar', 'admin-lab-actions', 'admin-lab-feedback', 'admin-table', 'admin-lab-state is-published', 'admin-lab-state is-unpublished', 'privacy-note']) assert.ok(q.includes(c), c);
  assert.match(q, /window\.confirm\(/);
  assert.match(q, /await gravarPublicacao\(supabase, slug, publicar\)/);
  assert.match(q, /data-qui-acao/);
  assert.match(q, /data-qui-geral/);
  assert.match(q, /CHAVE_GERAL_QUIMICA\.slug, reativar/, 'o controle geral grava só a própria linha');
  assert.match(q, /\.insert\(sementes\)/);
  assert.doesNotMatch(q, /\.delete\(/);
  for (const p of ['./admin-laboratorios.html', './admin-laboratorios/index.html']) assert.match(await ler(p), /src-app\.js\?v=pub-20261230-1/);
});
