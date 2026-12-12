/* Painéis retráteis: configurações válidas, controles que existem e presença nas páginas. O comportamento
   (abrir, recolher, seções, ocultar/mostrar, tutorial, celular) é conferido no navegador com Playwright. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarConfiguracao, VERSAO, ICONES } from './paineis.js';
import { PAGINAS } from '../navegacao/mapa-do-site.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
const CONFIGS = Object.fromEntries(await Promise.all(readdirSync(path.join(AQUI, 'labs')).filter((f) => f.endsWith('.js'))
  .map(async (f) => [f.slice(0, -3), (await import(`./labs/${f}`)).default])));
const paginas = (id) => { const u = PAGINAS[id].url.replace(/^\/|\/$/g, ''); return [`${u}/index.html`, `${u}.html`].filter((f) => existsSync(path.join(RAIZ, f))); };

test('configurações válidas, uma por laboratório, com categorias próprias', () => {
  assert.ok(Object.keys(CONFIGS).length >= 3);
  for (const [id, c] of Object.entries(CONFIGS)) {
    assert.equal(c.id, id);
    assert.deepEqual(validarConfiguracao(c), [], `${id}: ${validarConfiguracao(c).join('; ')}`);
    assert.ok(PAGINAS[id], `${id} existe no mapa do site`);
  }
  const conjuntos = Object.values(CONFIGS).map((c) => c.categorias.map((k) => k.id).join(','));
  assert.equal(new Set(conjuntos).size, conjuntos.length, 'cada laboratório tem a sua organização');
  assert.deepEqual(validarConfiguracao({ id: 'x', palco: '#p', categorias: [{ id: 'a', nome: 'Um nome comprido demais', icone: 'nada', secoes: [] }] }).length > 2, true);
  for (const nome of Object.keys(ICONES)) assert.match(ICONES[nome], /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/, `ícone ${nome}`);
});

test('cada página com configuração carrega o componente (nas duas cópias)', () => {
  for (const id of Object.keys(CONFIGS)) for (const f of paginas(id)) {
    const html = readFileSync(path.join(RAIZ, f), 'utf8');
    assert.equal((html.match(/\/paineis\/paineis\.js\?v=/g) || []).length, 1, `${f}: um só componente`);
    assert.ok(html.includes(`paineis.css?v=${VERSAO}`) && html.includes(`paineis.js?v=${VERSAO}" data-laboratorio="${id}"`), `${f}: versão e laboratório`);
  }
});

test('os controles movidos para os painéis existem na página (ids e classes conferidos no HTML)', () => {
  for (const [id, c] of Object.entries(CONFIGS)) {
    const html = paginas(id).map((f) => readFileSync(path.join(RAIZ, f), 'utf8')).join('\n');
    const seletores = [c.palco, c.raiz, ...(c.ocultar || []), ...c.categorias.flatMap((k) => k.secoes.flatMap((s) => s.itens))].filter(Boolean);
    for (const sel of seletores) {
      for (const [, nome] of sel.matchAll(/#([\w-]+)/g)) assert.match(html, new RegExp(`id="${nome}"`), `${id}: #${nome}`);
      for (const [, classe] of sel.matchAll(/\.([a-z][\w-]*)/g)) assert.match(html, new RegExp(`class="[^"]*\\b${classe}\\b`), `${id}: .${classe}`);
    }
  }
});

test('o componente move, não copia: sem HTML montado e sem clonar controles', () => {
  const js = readFileSync(path.join(AQUI, 'paineis.js'), 'utf8');
  assert.doesNotMatch(js, /innerHTML|insertAdjacentHTML|outerHTML\s*=|cloneNode|\bfetch\(/);
  assert.match(js, /'Ocultar painéis'/);
  assert.match(js, /'Mostrar painéis'/);
});
