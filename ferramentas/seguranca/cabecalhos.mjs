/* Cabeçalhos de segurança das páginas do Diário dos BNs.
   O GitHub Pages não deixa configurar cabeçalhos HTTP, então a política de conteúdo (CSP) e a
   política de referência vão em <meta> no começo de cada <head>, dentro do bloco
   <!-- seg:start --> … <!-- seg:end -->. Este módulo:
     • move <meta charset> para o primeiro lugar do <head> e põe o bloco logo depois, antes de qualquer script;
     • calcula o hash SHA-256 de cada script inline da página e só esses scripts podem rodar;
     • troca os atributos inline (onload das fontes, onsubmit) por comportamento em /seguranca/pagina.js;
     • nas páginas de conta e administração, esconde a página se ela for aberta dentro de um iframe
       de outro site (proteção contra clickjacking) e não envia o endereço como referência.
   Uso: node ferramentas/seguranca/cabecalhos.mjs [--verificar]
   (também roda no fim de `node ferramentas/navegacao.mjs`). */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const VERSAO_SEG = 'seg-20261203-1';
export const SUPABASE = 'https://glzerebxnlkdtsbrwbhh.supabase.co';

/* origens externas autorizadas (allowlist). Qualquer outra é bloqueada pelo navegador. */
export const ORIGENS = Object.freeze({
  script: ['https://esm.sh'],                     // supabase-js 2.120.0 (versão fixa)
  style: ['https://fonts.googleapis.com'],
  font: ['https://fonts.gstatic.com'],
  img: [SUPABASE],                                // imagens das questões e arquivos do Storage
  media: ['https:'],                              // vídeos .mp4 escolhidos pelo administrador
  connect: [SUPABASE, 'wss://glzerebxnlkdtsbrwbhh.supabase.co'],
  frame: ['https://www.youtube-nocookie.com', 'https://www.youtube.com']
});

/* páginas de conta e administração: anti-moldura e sem referência */
export const SENSIVEIS = ['login', 'acessar-conta', 'auth', 'cadastro', 'criar-perfil', 'recuperar-senha', 'recuperar senha',
  'auth-callback', 'conta', 'perfil', 'minha-area', 'aluno', 'professor', 'escola', 'admin', 'admin-laboratorios', 'turma', 'turmas'];

export function slugDe(arquivo) {
  const rel = arquivo.split(path.sep).join('/');
  return rel.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
}
export const ehSensivel = (arquivo) => {
  const slug = slugDe(arquivo);
  return SENSIVEIS.some((s) => slug === s || slug.startsWith(s + '/'));
};

/* scripts inline executáveis (exclui blocos de dados como application/ld+json) */
export function scriptsInline(html) {
  const out = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[1];
    if (/\bsrc\s*=/.test(attrs)) continue;
    const tipo = (attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1]?.toLowerCase() || '';
    if (tipo && !['module', 'importmap', 'text/javascript', 'application/javascript'].includes(tipo)) continue;
    out.push({ attrs, corpo: m[2] });
  }
  return out;
}

/* o navegador normaliza CR LF para LF antes de calcular o hash */
export const hashDe = (corpo) => `'sha256-${createHash('sha256').update(corpo.replace(/\r\n?/g, '\n'), 'utf8').digest('base64')}'`;

export function politica(html) {
  const hashes = [...new Set(scriptsInline(html).map((s) => hashDe(s.corpo)))].sort();
  const d = [
    "default-src 'self'",
    `script-src 'self' ${ORIGENS.script.join(' ')}${hashes.length ? ' ' + hashes.join(' ') : ''}`,
    `style-src 'self' 'unsafe-inline' ${ORIGENS.style.join(' ')}`,
    `font-src 'self' data: ${ORIGENS.font.join(' ')}`,
    `img-src 'self' data: blob: ${ORIGENS.img.join(' ')}`,
    `media-src 'self' blob: ${ORIGENS.media.join(' ')}`,
    `connect-src 'self' ${ORIGENS.connect.join(' ')}`,
    `frame-src ${ORIGENS.frame.join(' ')}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests'
  ];
  return d.join('; ');
}

const FONTE_ANTIGA = /<link rel="preload" as="style" href="(https:\/\/fonts\.googleapis\.com\/[^"]+)" onload="this\.onload=null;this\.rel='stylesheet'">/g;

export function aplicarSeguranca(html, arquivo) {
  let out = html;
  const sensivel = ehSensivel(arquivo);
  // 1. sai o bloco anterior (o novo é calculado do zero)
  out = out.replace(/<!-- seg:start -->[\s\S]*?<!-- seg:end -->/g, '');
  // 2. atributos inline trocados por comportamento em /seguranca/pagina.js
  out = out.replace(FONTE_ANTIGA, '<link rel="stylesheet" href="$1" media="print" data-fonte-assincrona>');
  out = out.replace(/ onsubmit="return false"/g, ' data-sem-envio');
  // 3. páginas de conta: escondidas até o script confirmar que não estão num iframe de outro site
  out = out.replace(/<html\b([^>]*)>/i, (tag, attrs) => {
    const limpo = attrs.replace(/\s+data-protecao-moldura(="[^"]*")?/g, '');
    return `<html${limpo}${sensivel ? ' data-protecao-moldura' : ''}>`;
  });
  // 4. <meta charset> primeiro
  out = out.replace(/\n[ \t]*<meta charset="utf-8">[ \t]*(?=\n)/i, '');
  out = out.replace(/<meta charset="utf-8">/i, '');
  const head = out.match(/<head\b[^>]*>/i);
  if (!head) return out;
  // 5. bloco de segurança logo depois do charset, antes de qualquer script
  const csp = politica(out);
  const bloco = [
    '<!-- seg:start -->',
    `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
    `<meta name="referrer" content="${sensivel ? 'no-referrer' : 'strict-origin-when-cross-origin'}">`,
    sensivel ? `<style>html[data-protecao-moldura] body{display:none!important}</style><script src="/seguranca/moldura.js?v=${VERSAO_SEG}"></script>` : '',
    `<script defer src="/seguranca/pagina.js?v=${VERSAO_SEG}"></script>`,
    '<!-- seg:end -->'
  ].filter(Boolean).join('');
  out = out.replace(head[0], `${head[0]}<meta charset="utf-8">${bloco}`);
  return out;
}

/* todas as páginas .html do site (sem .git, node_modules e arquivos de teste) */
export function paginas(dir = RAIZ, base = '') {
  const lista = [];
  for (const nome of readdirSync(dir)) {
    if (nome.startsWith('.') || nome === 'node_modules') continue;
    const abs = path.join(dir, nome), rel = base ? `${base}/${nome}` : nome;
    const st = statSync(abs);
    if (st.isDirectory()) lista.push(...paginas(abs, rel));
    else if (nome.endsWith('.html')) lista.push(rel);
  }
  return lista.sort();
}

export function aplicarEmTodas({ verificar = false } = {}) {
  let mudados = 0;
  const desatualizados = [];
  for (const rel of paginas()) {
    const abs = path.join(RAIZ, rel);
    const antes = readFileSync(abs, 'utf8');
    const depois = aplicarSeguranca(antes, rel);
    if (antes !== depois) {
      mudados++;
      desatualizados.push(rel);
      if (!verificar) writeFileSync(abs, depois);
    }
  }
  return { mudados, desatualizados };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const verificar = process.argv.includes('--verificar');
  const r = aplicarEmTodas({ verificar });
  console.log(verificar ? `${r.mudados} página(s) com cabeçalho de segurança desatualizado` : `${r.mudados} página(s) atualizada(s)`);
  if (verificar && r.mudados) { console.log(r.desatualizados.slice(0, 20).join('\n')); process.exitCode = 1; }
}
