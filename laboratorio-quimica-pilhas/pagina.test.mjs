/* Diário dos BNs — Laboratório de Pilhas: testes da página (sem navegador). node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { CHEM_EXPERIMENTS, CHEM_AREAS } from '../laboratorio-quimica-lista.js';

const VERSION = 'pilhas-20261217-4';
const ler = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const lista = async (pasta) => (await readdir(new URL(pasta, import.meta.url))).filter((f) => f.endsWith('.js')).map((f) => pasta + f);

test('as duas cópias da página são iguais e carregam a versão atual', async () => {
  const a = await ler('./index.html'), b = await ler('../laboratorio-quimica-pilhas.html');
  assert.equal(a, b);
  assert.match(a, new RegExp(`laboratorio-quimica-pilhas/laboratorio\\.js\\?v=${VERSION}`));
  assert.match(a, new RegExp(`laboratorio-quimica-pilhas/pilhas\\.css\\?v=${VERSION}`));
  assert.match(a, /data-laboratorio="pilhas"/);
});

test('todas as importações internas usam a versão atual; as externas, as versões vigentes', async () => {
  const arquivos = ['./laboratorio.js', './evolucao.js', './aprender.js', ...(await lista('./quimica/')), ...(await lista('./render/'))];
  for (const f of arquivos) {
    const s = await ler(f);
    for (const m of s.matchAll(/from '(\.{1,2}\/[^']+)'/g)) {
      const c = m[1];
      if (c.includes('cosmos/')) continue;
      if (c.includes('laboratorio-quimica-modelos-atomicos')) assert.match(c, /\?v=modelos-20261203-1$/, `${f}: ${c}`);
      else if (c.includes('laboratorio-quimica-experimentos-atomicos')) assert.match(c, /\?v=atomicos-20261203-1$/, `${f}: ${c}`);
      else if (c.includes('laboratorio-quimica-tabela-periodica')) assert.match(c, /\?v=tabela-20261211-1$/, `${f}: ${c}`);
      else assert.match(c, new RegExp(`\\?v=${VERSION}$`), `${f}: ${c}`);
    }
  }
  assert.match(await ler('./laboratorio.js'), new RegExp(`VERSAO = '${VERSION}'`));
});

test('a página tem as três regiões e os controles da especificação', async () => {
  const html = await ler('./index.html');
  for (const id of ['pl-esq', 'pl-dir', 'pl-palco', 'pl-canvas', 'pl-metal1', 'pl-metal2', 'pl-anion1', 'pl-anion2', 'pl-c1', 'pl-c2', 'pl-ponte', 'pl-T', 'pl-inverter', 'pl-fluxo', 'pl-leitura', 'pl-ficha', 'pl-grafico', 'pl-tela', 'pl-ligado', 'pl-R', 'pl-iniciar', 'pl-pausar', 'pl-reiniciar', 'pl-vel', 'pl-relogio', 'pl-simdados'])
    assert.match(html, new RegExp(`id="${id}"`), id);
  for (const g of ['Et', 'It', 'ct', 'pares', 'c1', 'c2', 'T']) assert.match(html, new RegExp(`data-graf="${g}"`), g);
  assert.match(html, /data-modo="micro"/);
  for (const lab of ['bancada', 'comparar', 'livre', 'historia']) { assert.match(html, new RegExp(`data-lab="${lab}"`), lab); assert.match(html, new RegExp(`data-so="${lab}"`), lab); }
  for (const id of ['pl-cmp-lista', 'pl-cmp-add', 'pl-cmp-tabela', 'pl-cmp-grafico', 'pl-lv-solA', 'pl-lv-solB', 'pl-lv-m1', 'pl-lv-l1', 'pl-lv-ponte', 'pl-lv-volt', 'pl-lv-f1', 'pl-lv-problemas', 'pl-lv-levar']) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const p of ['resumo', 'eletrodo1', 'eletrodo2', 'solucao1', 'solucao2', 'ponte', 'fio1', 'voltimetro', 'carga']) assert.match(html, new RegExp(`data-peca="${p}"`), p);
  for (const id of ['pl-hi-lista', 'pl-hi-ficha', 'pl-hi-ant', 'pl-hi-prox', 'pl-abrir-aprender', 'pl-aprender', 'pl-ap-corpo', 'pl-ap-fechar', 'pl-ap-progresso']) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const v of ['inteiro', 'transparente', 'explodido']) assert.match(html, new RegExp(`data-interior="${v}"`), v);
  for (const a of ['conceitos', 'desafios']) assert.match(html, new RegExp(`data-ap-aba="${a}"`), a);
  assert.match(html, /Evolução das pilhas — da primeira célula às baterias modernas/);
  assert.match(html, /valor calculado pelo modelo ideal/);
  assert.match(html, /data-recolher="esq"/); assert.match(html, /data-recolher="dir"/);
  assert.doesNotMatch(html, /\son[a-z]+="/, 'sem atributos de evento no HTML');
});

test('o catálogo de Química tem a área Eletroquímica e o cartão leva ao laboratório', () => {
  assert.ok(CHEM_AREAS.some((a) => a.key === 'ele' && a.name === 'Eletroquímica'));
  const c = CHEM_EXPERIMENTS.find((e) => e.id === 'pilhas');
  assert.equal(c.available, true);
  assert.equal(c.destination, '/laboratorio-quimica-pilhas/');
  assert.equal(c.area, 'ele');
});

test('a interface não usa innerHTML com dados (tudo por textContent)', async () => {
  const s = await ler('./laboratorio.js') + await ler('./evolucao.js') + await ler('./aprender.js') + await ler('./render/historia3d.js') + await ler('./render/pilha3d.js') + await ler('./render/graficos.js') + await ler('./render/micro3d.js') + await ler('./render/comparacao3d.js') + await ler('./render/livre3d.js');
  assert.doesNotMatch(s, /innerHTML|insertAdjacentHTML|outerHTML/);
});
