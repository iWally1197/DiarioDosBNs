/* Tutoriais dos laboratórios: roteiros, preferências por laboratório e por pessoa, e presença em todas as páginas.
   O comportamento no navegador (abertura, X, "Nunca mais mostrar", "Ver tutorial", atividades) é conferido com
   Playwright; ver CONTINUIDADE_PROJETO.md. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chavePreferencia, deveAbrirSozinho, validarRoteiro, VERSAO } from './tutorial.js';
import { PAGINAS } from '../navegacao/mapa-do-site.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
const ROTEIROS = Object.fromEntries(await Promise.all(readdirSync(path.join(AQUI, 'labs')).filter((f) => f.endsWith('.js'))
  .map(async (f) => [f.slice(0, -3), (await import(`./labs/${f}`)).default])));
const LABORATORIOS = ['movimento-retilineo', 'relatividade-geral', 'queda-livre', 'espelhos', 'magnetismo', 'magnetismo-completo', 'faraday',
  'vetores', 'vetores-avancado', 'experimento', 'tabela-periodica', 'modelos-atomicos', 'experimentos-atomicos', 'construcao-molecular', 'lab-antigo', 'lab-digital', 'reacoes-quimicas', 'pilhas', 'lente-divergente', 'optica-visao'];
const arquivosDaPagina = (id) => {
  const url = PAGINAS[id].url.replace(/^\/|\/$/g, '');
  return [`${url}/index.html`, `${url}.html`].filter((f) => existsSync(path.join(RAIZ, f)));
};

test('todo laboratório tem um roteiro próprio e válido', () => {
  assert.deepEqual(Object.keys(ROTEIROS).sort(), [...LABORATORIOS].sort());
  for (const [arquivo, r] of Object.entries(ROTEIROS)) {
    assert.equal(r.id, arquivo, `${arquivo}: id igual ao nome do arquivo`);
    assert.deepEqual(validarRoteiro(r), [], `${arquivo}: ${validarRoteiro(r).join('; ')}`);
  }
  const resumos = Object.values(ROTEIROS).map((r) => r.resumo);
  assert.equal(new Set(resumos).size, resumos.length, 'nenhum tutorial genérico repetido');
});

test('cada página de laboratório carrega o motor com o seu roteiro (nas duas cópias)', () => {
  for (const id of LABORATORIOS) {
    const arquivos = arquivosDaPagina(id);
    assert.ok(arquivos.length, `${id}: página existe`);
    for (const f of arquivos) {
      const html = readFileSync(path.join(RAIZ, f), 'utf8');
      const tags = html.match(/<script type="module" src="\/tutoriais\/tutorial\.js\?v=[\w-]+" data-laboratorio="([\w-]+)"><\/script>/g) || [];
      assert.equal(tags.length, 1, `${f}: um só tutorial`);
      assert.match(tags[0], new RegExp(`v=${VERSAO}" data-laboratorio="${id}"`), `${f}: roteiro ${id} na versão atual`);
    }
  }
});

test('os controles citados nos roteiros existem no laboratório (ids conferidos no código da página)', () => {
  const fontes = (id) => {
    const html = arquivosDaPagina(id).map((f) => readFileSync(path.join(RAIZ, f), 'utf8')).join('\n');
    const scripts = [...html.matchAll(/src="\/?([\w/.-]+\.js)(?:\?[^"]*)?"/g)].map((m) => m[1]).filter((f) => !f.startsWith('tutoriais/'));
    for (const [, l] of html.matchAll(/data-modulo(?:-lab)?="([^"]+)"/g)) for (const m of l.split(' ')) scripts.push(m.replace(/\?.*$/, '')); // carregados pela entrada (laboratorio-*-acesso.js)
    const pastas = new Set(scripts.map((f) => path.dirname(f)).filter((d) => d !== '.'));
    let texto = html;
    for (const f of scripts) if (existsSync(path.join(RAIZ, f))) texto += readFileSync(path.join(RAIZ, f), 'utf8');
    for (const d of pastas) for (const f of readdirSync(path.join(RAIZ, d), { recursive: true })) if (String(f).endsWith('.js') && !String(f).includes('test')) texto += readFileSync(path.join(RAIZ, d, String(f)), 'utf8');
    return texto;
  };
  for (const [id, r] of Object.entries(ROTEIROS)) {
    const texto = fontes(id);
    for (const p of r.passos) for (const sel of [p.alvo, p.acao?.alvo].filter(Boolean)) {
      const ids = [...sel.matchAll(/#([\w-]+)/g)].map((m) => m[1]);
      const alternativas = sel.split(',');
      const algum = alternativas.some((alt) => [...alt.matchAll(/#([\w-]+)/g)].every((m) => texto.includes(m[1])));
      if (ids.length) assert.ok(algum, `${id} · "${p.titulo}": ${sel} não aparece no código da página`);
    }
  }
});

test('preferência por laboratório e por pessoa; abertura automática só na entrada', () => {
  assert.equal(chavePreferencia('magnetismo', 'abc-123'), 'diario-bns-tutorial:abc-123:magnetismo');
  assert.notEqual(chavePreferencia('magnetismo', 'abc'), chavePreferencia('vetores', 'abc'), 'laboratórios diferentes, chaves diferentes');
  assert.notEqual(chavePreferencia('magnetismo', 'aluno-1'), chavePreferencia('magnetismo', 'aluno-2'), 'contas diferentes não se misturam');
  assert.equal(chavePreferencia('magnetismo'), 'diario-bns-tutorial:visitante:magnetismo');
  assert.equal(chavePreferencia('magnetismo', 'x"><script>'), 'diario-bns-tutorial:visitante:magnetismo', 'identificador estranho vira visitante');
  assert.throws(() => chavePreferencia('../x'), RangeError);
  assert.equal(deveAbrirSozinho({}), true, 'primeira visita');
  assert.equal(deveAbrirSozinho({ visto: true }), true, 'fechou pelo X sem marcar: pode abrir de novo');
  assert.equal(deveAbrirSozinho({ nunca: true }), false, 'nunca mais mostrar');
  assert.equal(deveAbrirSozinho({ concluido: true }), false, 'já concluiu');
  assert.equal(deveAbrirSozinho({ nunca: true }, '?tutorial=1'), true);
  assert.equal(deveAbrirSozinho({}, '?tutorial=0'), false);
});

test('o motor só lê a página: sem HTML montado, sem rede e sem mexer na simulação', () => {
  const motor = readFileSync(path.join(AQUI, 'tutorial.js'), 'utf8');
  assert.doesNotMatch(motor, /innerHTML|insertAdjacentHTML|outerHTML\s*=|\bfetch\(|https?:\/\//);
  assert.match(motor, /'Nunca mais mostrar o tutorial'/);
  assert.match(motor, /'Ver tutorial'/);
  assert.match(motor, /'Parabéns! Você concluiu o tutorial\.'/);
  for (const r of Object.values(ROTEIROS)) for (const p of r.passos) if (p.acao?.condicao) {
    assert.doesNotMatch(String(p.acao.condicao) + String(p.acao.antes || ''), /(?<![=!<>])=(?![=>])|\.(click|dispatchEvent|reiniciar|limpar|inserir)\(/, `${r.id}: condição só observa`);
  }
});
