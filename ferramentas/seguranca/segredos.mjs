/* Varredura de segredos do Diário dos BNs — sem dependências.
   Uso:
     node ferramentas/seguranca/segredos.mjs              → arquivos versionados do commit atual (+ alterações locais)
     node ferramentas/seguranca/segredos.mjs --historico  → todo o histórico do Git (cada blob uma vez)
   Sai com código 1 se encontrar algo grave (chave privada, chave secreta, token, senha em conexão).
   A chave publicável do Supabase (sb_publishable_… / JWT com role "anon") é pública por definição e
   aparece só como informação. Nunca imprime o segredo inteiro: mostra o começo e o fim. */
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/* ---------- padrões ---------- */
export const PADROES = [
  { id: 'chave-privada', grave: true, re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/g },
  { id: 'supabase-secret', grave: true, re: /\bsb_secret_[A-Za-z0-9_-]{16,}/g },
  { id: 'supabase-token-acesso', grave: true, re: /\bsbp_[a-f0-9]{40}\b/g },
  { id: 'jwt', grave: null, re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g },
  { id: 'conexao-postgres-com-senha', grave: true, re: /\bpostgres(?:ql)?:\/\/[^\s:@/'"`]+:(?!\[?(?:YOUR|SUA|SENHA|PASSWORD|\*+)\]?@)[^\s@'"`]{4,}@[^\s'"`]+/gi },
  { id: 'github-token', grave: true, re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/g },
  { id: 'aws-access-key', grave: true, re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: 'google-api-key', grave: true, re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { id: 'openai-key', grave: true, re: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}\b/g },
  { id: 'anthropic-key', grave: true, re: /\bsk-ant-[A-Za-z0-9_-]{24,}\b/g },
  { id: 'resend-key', grave: true, re: /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}\b/g },
  { id: 'stripe-key', grave: true, re: /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b/g },
  { id: 'mercadopago-token', grave: true, re: /\bAPP_USR-\d{6,}-\d{6}-[a-f0-9]{32}-\d{6,}\b/g },
  { id: 'slack-token', grave: true, re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g },
  { id: 'telegram-bot', grave: true, re: /\b\d{8,10}:AA[A-Za-z0-9_-]{33}\b/g },
  { id: 'discord-webhook', grave: true, re: /https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]{30,}/g },
  { id: 'smtp-senha', grave: true, re: /\bsmtp[_-]?(?:pass|password|senha)\s*[:=]\s*['"]?(?!\$\{|<|\*|your|sua)[^\s'"]{6,}/gi },
  { id: 'atribuicao-suspeita', grave: false, re: /\b(?:password|passwd|senha|secret|client_secret|api[_-]?key|access[_-]?token|auth[_-]?token|service[_-]?role[_-]?key)\b\s*[:=]\s*['"][^'"\s]{12,}['"]/gi },
  { id: 'supabase-publishable', grave: false, publica: true, re: /\bsb_publishable_[A-Za-z0-9_-]{16,}/g }
];

/* arquivos que nunca deveriam estar no repositório */
export const NOMES_PROIBIDOS = [/^\.env(\.(?!example$)[\w.-]+)?$/i, /\.pem$/i, /\.p12$/i, /\.pfx$/i, /\.key$/i, /^id_(rsa|ed25519|ecdsa)$/i, /\.sqlite3?$/i, /\.dump$/i, /credentials\.json$/i, /service[-_]?account.*\.json$/i, /\.kdbx$/i];

const BINARIO = /\.(png|jpe?g|gif|webp|avif|ico|mp4|webm|mov|mp3|ogg|wav|blend|glb|gltf|bin|woff2?|ttf|otf|pdf|zip|gz|7z|rar|wasm)$/i;

function decodificarJwt(token) {
  try {
    const p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(Buffer.from(p + '='.repeat((4 - p.length % 4) % 4), 'base64').toString('utf8'));
  } catch { return null; }
}

export const mascarar = (s) => (s.length <= 14 ? s.slice(0, 4) + '…' : `${s.slice(0, 10)}…${s.slice(-4)} (${s.length} caracteres)`);

/* procura segredos num texto; devolve achados {id, grave, publica, linha, amostra, detalhe} */
export function varrerTexto(texto, onde = '') {
  const achados = [];
  for (const p of PADROES) {
    p.re.lastIndex = 0;
    let m;
    while ((m = p.re.exec(texto))) {
      const valor = m[0];
      const linha = texto.slice(0, m.index).split('\n').length;
      let grave = p.grave, detalhe = '', publica = !!p.publica;
      if (p.id === 'jwt') {
        const carga = decodificarJwt(valor);
        if (!carga) continue;
        const papel = carga.role || '';
        if (papel === 'service_role' || papel === 'supabase_admin') { grave = true; detalhe = `JWT com papel ${papel}`; }
        else if (papel === 'anon') { grave = false; publica = true; detalhe = 'JWT anon (chave pública)'; }
        else if (carga.iss || carga.sub) { grave = true; detalhe = `JWT de sessão ou serviço (${papel || 'sem papel'})`; }
        else continue;
      }
      if (p.id === 'atribuicao-suspeita' && /placeholder|exemplo|example|changeme|xxxxx|\*\*\*|<|\$\{|process\.env|Deno\.env|["']env\(/i.test(valor)) continue;
      achados.push({ id: p.id, grave: Boolean(grave), publica, onde, linha, amostra: mascarar(valor), detalhe });
    }
  }
  return achados;
}

const git = (args, opts = {}) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1 << 28, ...opts });

/* arquivos versionados (e novos, ainda não ignorados) */
export function arquivosDoRepositorio() {
  const lista = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0').filter(Boolean);
  return lista.filter((f) => existsSync(path.join(RAIZ, f)));
}

export function varrerArquivos(lista = arquivosDoRepositorio()) {
  const achados = [], proibidos = [];
  for (const rel of lista) {
    const base = path.basename(rel);
    if (NOMES_PROIBIDOS.some((re) => re.test(base))) proibidos.push(rel);
    if (BINARIO.test(rel)) continue;
    const abs = path.join(RAIZ, rel);
    if (statSync(abs).size > 8 * 1024 * 1024) continue;
    achados.push(...varrerTexto(readFileSync(abs, 'utf8'), rel));
  }
  return { achados, proibidos, total: lista.length };
}

/* todo o histórico: cada blob uma única vez, lido em lote */
export async function varrerHistorico() {
  const objetos = git(['rev-list', '--all', '--objects']).split('\n').filter(Boolean).map((l) => {
    const i = l.indexOf(' ');
    return i < 0 ? { id: l, nome: '' } : { id: l.slice(0, i), nome: l.slice(i + 1) };
  });
  const tipos = git(['cat-file', '--batch-check=%(objectname) %(objecttype) %(objectsize)'], { input: objetos.map((o) => o.id).join('\n') }).split('\n');
  const nomes = new Map(objetos.map((o) => [o.id, o.nome]));
  const blobs = tipos.map((l) => l.split(' ')).filter(([, t, tam]) => t === 'blob' && Number(tam) < 8 * 1024 * 1024).map(([id]) => id)
    .filter((id) => !BINARIO.test(nomes.get(id) || ''));
  const achados = [], proibidos = new Set();
  for (const o of objetos) if (o.nome && NOMES_PROIBIDOS.some((re) => re.test(path.basename(o.nome)))) proibidos.add(o.nome);
  await new Promise((resolve, reject) => {
    const p = spawn('git', ['cat-file', '--batch'], { cwd: RAIZ });
    let buf = Buffer.alloc(0);
    p.stdout.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        const nl = buf.indexOf(10);
        if (nl < 0) return;
        const [id, , tam] = buf.slice(0, nl).toString().split(' ');
        const n = Number(tam);
        if (buf.length < nl + 1 + n + 1) return;
        const corpo = buf.slice(nl + 1, nl + 1 + n).toString('utf8');
        achados.push(...varrerTexto(corpo, `${nomes.get(id) || id} @${id.slice(0, 10)}`));
        buf = buf.slice(nl + 1 + n + 1);
      }
    });
    p.on('error', reject);
    p.on('close', resolve);
    p.stdin.end(blobs.join('\n') + '\n');
  });
  return { achados, proibidos: [...proibidos], total: blobs.length };
}

/* ---------- execução ---------- */
if (import.meta.url === `file://${process.argv[1]}`) {
  const historico = process.argv.includes('--historico');
  const r = historico ? await varrerHistorico() : varrerArquivos();
  const graves = r.achados.filter((a) => a.grave);
  const revisar = r.achados.filter((a) => !a.grave && !a.publica);
  const publicas = r.achados.filter((a) => a.publica);
  console.log(`Varredura de segredos (${historico ? 'histórico completo' : 'arquivos atuais'}): ${r.total} arquivos/blobs lidos.`);
  for (const a of graves) console.log(`GRAVE   ${a.id} em ${a.onde}:${a.linha} → ${a.amostra} ${a.detalhe}`);
  for (const a of revisar) console.log(`REVISAR ${a.id} em ${a.onde}:${a.linha} → ${a.amostra}`);
  const pubUnicas = [...new Set(publicas.map((a) => a.amostra))];
  if (pubUnicas.length) console.log(`Chaves públicas (esperadas no navegador): ${pubUnicas.join(', ')}`);
  for (const f of r.proibidos) console.log(`ARQUIVO PROIBIDO: ${f}`);
  console.log(graves.length || r.proibidos.length ? `${graves.length} achado(s) grave(s), ${r.proibidos.length} arquivo(s) proibido(s).` : 'Nenhum segredo encontrado.');
  if (graves.length || r.proibidos.length) process.exitCode = 1;
}
