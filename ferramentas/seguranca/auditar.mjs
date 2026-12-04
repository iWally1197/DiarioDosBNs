/* Auditoria estática do código do Diário dos BNs (SAST leve, sem dependências).
   Uso: node ferramentas/seguranca/auditar.mjs            → relatório no terminal
        node ferramentas/seguranca/auditar.mjs --base     → regrava a linha de base de HTML dinâmico
   O que verifica:
     • origens externas carregadas por scripts, folhas de estilo, iframes, import() e fetch();
     • atributos de evento inline (onclick=, onload=…) e URLs javascript:;
     • sinks perigosos: eval, new Function, document.write, setTimeout com texto;
     • HTML montado com ${…} sem passar por uma função de escape (linha de base por arquivo:
       o número só pode cair — cada aumento precisa ser revisado);
     • links target="_blank" sem rel="noopener". */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORIGENS } from './cabecalhos.mjs';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BASE_HTML = path.join(RAIZ, 'seguranca/linha-de-base-html-dinamico.json');

export function arquivos(padroes) {
  return execFileSync('git', ['ls-files', '-z', ...padroes], { cwd: RAIZ, encoding: 'utf8' })
    .split('\0').filter(Boolean)
    .filter((f) => existsSync(path.join(RAIZ, f)));
}
const ler = (f) => readFileSync(path.join(RAIZ, f), 'utf8');
const doSite = (f) => !f.startsWith('ferramentas/') && !f.startsWith('seguranca/testes/') && !/\.test\.m?js$/.test(f) && f !== 'server.mjs';

const origemDe = (url) => { try { const u = new URL(url); return `${u.protocol}//${u.host}`; } catch { return null; } };

/* origens externas que o site carrega e executa ou exibe */
export function origensExternas() {
  const usos = [];
  for (const f of arquivos(['*.html'])) {
    const s = ler(f);
    for (const [re, tipo] of [
      [/<script\b[^>]*\bsrc\s*=\s*["'](https?:\/\/[^"']+)/gi, 'script'],
      [/<link\b[^>]*\brel\s*=\s*["'](?:stylesheet|preload|modulepreload)["'][^>]*\bhref\s*=\s*["'](https?:\/\/[^"']+)/gi, 'style'],
      [/<link\b[^>]*\bhref\s*=\s*["'](https?:\/\/[^"']+)["'][^>]*\brel\s*=\s*["'](?:stylesheet|preload|modulepreload)["']/gi, 'style'],
      [/<iframe\b[^>]*\bsrc\s*=\s*["'](https?:\/\/[^"']+)/gi, 'frame'],
      [/<(?:img|video|audio|source)\b[^>]*\bsrc\s*=\s*["'](https?:\/\/[^"']+)/gi, 'img']
    ]) for (const m of s.matchAll(re)) usos.push({ arquivo: f, tipo, url: m[1], origem: origemDe(m[1]) });
  }
  for (const f of arquivos(['*.js', '*.mjs']).filter(doSite)) {
    const s = ler(f);
    for (const [re, tipo] of [
      [/\bimport\s*\(\s*["'`](https?:\/\/[^"'`]+)/g, 'script'],
      [/\bfrom\s+["'](https?:\/\/[^"']+)/g, 'script'],
      [/\bfetch\s*\(\s*["'`](https?:\/\/[^"'`$]+)/g, 'connect'],
      [/new\s+(?:Worker|SharedWorker|WebSocket|EventSource)\s*\(\s*["'`]((?:https?|wss?):\/\/[^"'`]+)/g, 'connect'],
      [/\bsrc\s*=\s*\\?["'](https:\/\/www\.youtube(?:-nocookie)?\.com\/[^"'\\]*)/g, 'frame'],
      [/["'`](https:\/\/(?:esm\.sh|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|cdn\.skypack\.dev|ga\.jspm\.io|deno\.land)\/[^"'`\s]*)/g, 'script']
    ]) for (const m of s.matchAll(re)) usos.push({ arquivo: f, tipo, url: m[1], origem: origemDe(m[1]) });
  }
  return usos;
}

export function origensForaDaLista() {
  const permitidas = {
    script: new Set(ORIGENS.script), style: new Set([...ORIGENS.style, ...ORIGENS.font]), frame: new Set(ORIGENS.frame),
    connect: new Set(ORIGENS.connect), img: new Set(ORIGENS.img)
  };
  return origensExternas().filter((u) => !u.origem || !permitidas[u.tipo]?.has(u.origem));
}

export function handlersInline() {
  const achados = [];
  for (const f of arquivos(['*.html'])) {
    const s = ler(f);
    for (const m of s.matchAll(/<[a-z][\w-]*\b[^>]*\s(on[a-z]+)\s*=\s*["'][^"']*["'][^>]*>/gi)) achados.push({ arquivo: f, atributo: m[1] });
    for (const m of s.matchAll(/\b(?:href|src|action|formaction)\s*=\s*["']\s*javascript:/gi)) achados.push({ arquivo: f, atributo: 'javascript:' });
  }
  return achados;
}

export function sinksPerigosos() {
  const achados = [];
  for (const f of arquivos(['*.js', '*.mjs', '*.html']).filter(doSite)) {
    const s = ler(f);
    for (const [re, nome] of [
      [/(?<![\w$.])eval\s*\(/g, 'eval'],
      [/\bnew\s+Function\s*\(/g, 'new Function'],
      [/\bdocument\.write(?:ln)?\s*\(/g, 'document.write'],
      [/\bset(?:Timeout|Interval)\s*\(\s*["'`]/g, 'timer com texto'],
      [/\.createContextualFragment\s*\(/g, 'createContextualFragment']
    ]) for (const m of s.matchAll(re)) achados.push({ arquivo: f, sink: nome, linha: s.slice(0, m.index).split('\n').length });
  }
  return achados;
}

/* ${…} dentro de innerHTML/insertAdjacentHTML/outerHTML que não passa por escape nem é número */
const SEGURO = /^\s*(?:esc|escapeHtml|escapar|safeText|encodeURIComponent|Number|Math\.|fmt|formatar|plural|String\(Number|\(?\s*\d|parseInt|parseFloat|JSON\.stringify)/;
export function htmlDinamico() {
  const porArquivo = {};
  for (const f of arquivos(['*.js', '*.mjs']).filter(doSite)) {
    const s = ler(f);
    let n = 0;
    for (const m of s.matchAll(/(innerHTML\s*[+]?=|insertAdjacentHTML\s*\(|outerHTML\s*=)/g)) {
      const trecho = s.slice(m.index, m.index + 4000);
      let fim = trecho.length, nivel = 0, crase = false;
      for (let i = 0; i < trecho.length; i++) {
        const c = trecho[i];
        if (c === '`') crase = !crase;
        if (!crase && c === ';' && nivel <= 0) { fim = i; break; }
        if ('([{'.includes(c)) nivel++;
        if (')]}'.includes(c)) nivel--;
      }
      for (const x of trecho.slice(0, fim).matchAll(/\$\{([^}]*)\}/g)) if (!SEGURO.test(x[1])) n++;
    }
    if (n) porArquivo[f] = n;
  }
  return porArquivo;
}

export const linhaDeBase = () => (existsSync(BASE_HTML) ? JSON.parse(readFileSync(BASE_HTML, 'utf8')) : {});

export function alvoEmBlank() {
  const achados = [];
  for (const f of arquivos(['*.html', '*.js', '*.mjs']).filter(doSite)) {
    const s = ler(f);
    for (const m of s.matchAll(/<a\b[^>]*target\s*=\s*\\?["']_blank\\?["'][^>]*>/gi)) if (!/\brel\s*=\s*\\?["'][^"'\\]*noopener/i.test(m[0])) achados.push({ arquivo: f, trecho: m[0].slice(0, 90) });
  }
  return achados;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--base')) {
    const atual = htmlDinamico();
    writeFileSync(BASE_HTML, JSON.stringify(Object.fromEntries(Object.entries(atual).sort()), null, 1) + '\n');
    console.log(`Linha de base gravada: ${Object.keys(atual).length} arquivo(s), ${Object.values(atual).reduce((a, b) => a + b, 0)} interpolação(ões) sem escape para revisar.`);
  } else {
    const fora = origensForaDaLista();
    const handlers = handlersInline();
    const sinks = sinksPerigosos();
    const base = linhaDeBase(), atual = htmlDinamico();
    const subiu = Object.entries(atual).filter(([f, n]) => n > (base[f] || 0));
    const blank = alvoEmBlank();
    const origens = [...new Set(origensExternas().map((u) => `${u.tipo} ${u.origem}`))].sort();
    console.log('Origens externas carregadas:\n  ' + origens.join('\n  '));
    console.log(`Origens fora da lista permitida: ${fora.length}`); for (const u of fora) console.log(`  ${u.arquivo}: ${u.tipo} ${u.url}`);
    console.log(`Atributos de evento inline e javascript: ${handlers.length}`); for (const h of handlers.slice(0, 20)) console.log(`  ${h.arquivo}: ${h.atributo}`);
    console.log(`Sinks perigosos: ${sinks.length}`); for (const x of sinks) console.log(`  ${x.arquivo}:${x.linha} ${x.sink}`);
    console.log(`HTML dinâmico sem escape: ${Object.values(atual).reduce((a, b) => a + b, 0)} em ${Object.keys(atual).length} arquivo(s); acima da linha de base: ${subiu.length}`);
    for (const [f, n] of subiu) console.log(`  ${f}: ${n} (base ${base[f] || 0})`);
    console.log(`Links target=_blank sem noopener: ${blank.length}`);
    if (fora.length || handlers.length || sinks.length || subiu.length) process.exitCode = 1;
  }
}
