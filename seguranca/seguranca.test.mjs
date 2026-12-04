/* Testes de segurança do Diário dos BNs (rodam com `node --test`, junto com os outros testes). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { paginas, aplicarSeguranca, politica, scriptsInline, hashDe, ehSensivel, VERSAO_SEG, ORIGENS } from '../ferramentas/seguranca/cabecalhos.mjs';
import { origensForaDaLista, handlersInline, sinksPerigosos, htmlDinamico, linhaDeBase } from '../ferramentas/seguranca/auditar.mjs';
import { varrerArquivos, varrerTexto } from '../ferramentas/seguranca/segredos.mjs';
import { textoSbom } from '../ferramentas/seguranca/sbom.mjs';
import { mensagemSegura } from './erros.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel) => readFileSync(path.join(RAIZ, rel), 'utf8');
const PAGINAS = paginas();

test('todas as páginas têm a CSP atualizada logo no começo do <head>, antes de qualquer script', () => {
  assert.ok(PAGINAS.length >= 100, `${PAGINAS.length} páginas`);
  for (const rel of PAGINAS) {
    const html = ler(rel);
    assert.equal(aplicarSeguranca(html, rel), html, `${rel}: rode node ferramentas/navegacao.mjs`);
    const head = html.match(/<head\b[^>]*>/i);
    const depois = html.slice(head.index + head[0].length);
    assert.ok(depois.startsWith('<meta charset="utf-8"><!-- seg:start --><meta http-equiv="Content-Security-Policy"'), `${rel}: CSP fora do lugar`);
    const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)[1];
    assert.equal(csp, politica(html.replace(/<!-- seg:start -->[\s\S]*?<!-- seg:end -->/, '')), `${rel}: CSP não corresponde aos scripts`);
    const scriptSrc = csp.split('; ').find((d) => d.startsWith('script-src'));
    assert.ok(!/unsafe-inline|unsafe-eval|unsafe-hashes|\*/.test(scriptSrc), `${rel}: script-src permissivo: ${scriptSrc}`);
    for (const diretiva of ["object-src 'none'", "base-uri 'self'", "form-action 'self'", "default-src 'self'", 'upgrade-insecure-requests']) assert.ok(csp.includes(diretiva), `${rel}: falta ${diretiva}`);
    for (const s of scriptsInline(html)) assert.ok(csp.includes(hashDe(s.corpo)), `${rel}: script inline sem hash`);
    assert.ok(!/frame-ancestors|report-uri/.test(csp), `${rel}: diretiva ignorada em <meta>`);
  }
});

test('nenhum atributo de evento inline nem URL javascript: nas páginas', () => {
  assert.deepEqual(handlersInline(), []);
});

test('páginas de conta e administração: anti-moldura, sem referência e scripts do bloco de segurança', () => {
  const sensiveis = PAGINAS.filter(ehSensivel);
  assert.ok(sensiveis.length >= 30, `${sensiveis.length} páginas sensíveis`);
  for (const rel of PAGINAS) {
    const html = ler(rel);
    assert.match(html, new RegExp(`<script defer src="/seguranca/pagina\\.js\\?v=${VERSAO_SEG}"></script>`), rel);
    if (ehSensivel(rel)) {
      assert.match(html, /<html\b[^>]*\sdata-protecao-moldura[\s>]/, `${rel}: sem data-protecao-moldura`);
      assert.match(html, new RegExp(`<script src="/seguranca/moldura\\.js\\?v=${VERSAO_SEG}"></script>`), `${rel}: sem moldura.js`);
      assert.match(html, /<meta name="referrer" content="no-referrer">/, rel);
    } else {
      assert.doesNotMatch(html, /data-protecao-moldura/, `${rel}: não deveria ficar escondida em iframes (laboratórios podem ser incorporados)`);
      assert.match(html, /<meta name="referrer" content="strict-origin-when-cross-origin">/, rel);
    }
  }
  for (const rel of ['login/index.html', 'admin/index.html', 'admin/questoes/index.html', 'professor/index.html', 'recuperar-senha/index.html', 'auth-callback/index.html', 'conta/index.html']) assert.ok(ehSensivel(rel), rel);
  for (const rel of ['index.html', 'laboratorio-fisica.html', 'questoes/index.html', 'sobre/index.html']) assert.ok(!ehSensivel(rel), rel);
});

test('o site só carrega código e conteúdo das origens autorizadas', () => {
  assert.deepEqual(origensForaDaLista(), []);
  assert.deepEqual(ORIGENS.script, ['https://esm.sh'], 'origem de script nova precisa de revisão de segurança');
});

test('sem eval, new Function, document.write ou timers com texto no código do site', () => {
  assert.deepEqual(sinksPerigosos(), []);
});

test('HTML dinâmico sem escape não aumenta (linha de base por arquivo)', () => {
  const base = linhaDeBase(), atual = htmlDinamico();
  const subiu = Object.entries(atual).filter(([f, n]) => n > (base[f] || 0)).map(([f, n]) => `${f}: ${n} > ${base[f] || 0}`);
  assert.deepEqual(subiu, [], 'use esc()/safeText() ao montar HTML com dados ou atualize a linha de base depois de revisar');
});

test('nenhum segredo nem arquivo proibido no repositório', () => {
  const r = varrerArquivos();
  assert.deepEqual(r.achados.filter((a) => a.grave).map((a) => `${a.onde}:${a.linha} ${a.id}`), []);
  assert.deepEqual(r.proibidos, []);
  const gi = ler('.gitignore');
  for (const p of ['.env', '.env.*', '*.pem', '*.key', 'backups/']) assert.ok(gi.split('\n').includes(p), `.gitignore sem ${p}`);
});

test('o detector de segredos reconhece chaves perigosas e aceita a chave publicável', () => {
  const corpo = Buffer.from(JSON.stringify({ role: 'service_role', iss: 'supabase' })).toString('base64url');
  const jwt = `eyJhbGciOiJIUzI1NiJ9.${corpo}.assinaturaFalsaDeTeste123`;
  assert.ok(varrerTexto(`const k = "${jwt}"`).some((a) => a.grave && a.id === 'jwt'));
  // montados em pedaços para que este arquivo não contenha nada parecido com um segredo
  assert.ok(varrerTexto('chave sb_' + 'secret_abcdefghijklmnopqrstuv').some((a) => a.grave));
  assert.ok(varrerTexto('-----BEGIN OPENSSH ' + 'PRIVATE KEY-----').some((a) => a.grave));
  assert.ok(varrerTexto('postgresql://postgres:' + 'senhaForte123@db.x.supabase.co:5432/postgres').some((a) => a.grave));
  const pub = varrerTexto(ler('supabase-config.js'));
  assert.ok(pub.every((a) => !a.grave), 'a chave publicável não é segredo');
});

test('SBOM CycloneDX em dia e com a versão fixa do supabase-js', () => {
  assert.equal(ler('seguranca/sbom.cdx.json'), textoSbom(), 'rode node ferramentas/seguranca/sbom.mjs');
  const sbom = JSON.parse(ler('seguranca/sbom.cdx.json'));
  assert.equal(sbom.bomFormat, 'CycloneDX');
  const sb = sbom.components.find((c) => c.name === '@supabase/supabase-js');
  assert.match(sb.version, /^\d+\.\d+\.\d+$/, 'versão do supabase-js precisa ser fixa');
  assert.match(ler('src-supabase.js'), new RegExp(`esm\\.sh/@supabase/supabase-js@${sb.version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`));
});

test('política de divulgação: SECURITY.md e security.txt válido', () => {
  assert.ok(existsSync(path.join(RAIZ, 'SECURITY.md')));
  const txt = ler('.well-known/security.txt');
  assert.match(txt, /^Contact: https:\/\//m);
  const exp = new Date(txt.match(/^Expires: (.+)$/m)[1]);
  assert.ok(exp > new Date(), 'security.txt expirado: atualize o campo Expires');
  assert.ok(exp - new Date() < 400 * 24 * 3600 * 1000, 'Expires deve ficar a menos de um ano');
  assert.match(txt, /^Canonical: https:\/\/diariodosbns\.com\.br\/\.well-known\/security\.txt$/m);
});

test('mensagens de erro técnicas não chegam ao público', () => {
  assert.equal(mensagemSegura({ message: 'new row violates row-level security policy for table "activities"', code: '42501' }), 'Você não tem permissão para fazer isso com esta conta.');
  assert.equal(mensagemSegura({ message: 'relation "public.x" does not exist', code: '42P01' }), 'Não foi possível concluir. Tente de novo em instantes. (código 42P01)');
  assert.equal(mensagemSegura({ message: 'Código de turma inválido.' }), 'Código de turma inválido.');
  assert.equal(mensagemSegura({ message: 'Muitas tentativas com código inválido. Aguarde 15 minutos e tente de novo.' }), 'Muitas tentativas com código inválido. Aguarde 15 minutos e tente de novo.');
  assert.doesNotMatch(mensagemSegura({ message: 'TypeError: Cannot read properties of null (reading "auth") at https://diariodosbns.com.br/src-app.js:12:3' }), /TypeError|src-app/);
  for (const arquivo of ['src-app.js', 'features.js']) {
    const fonte = ler(arquivo);
    assert.doesNotMatch(fonte, /\$\{error\.message\}|\+ ?error\.message/, `${arquivo}: mostra error.message ao público`);
  }
});

test('verificação em duas etapas: módulo sem innerHTML e ligado ao login, ao painel e ao perfil', () => {
  const mfa = ler('seguranca/mfa.js');
  assert.doesNotMatch(mfa, /innerHTML|insertAdjacentHTML|outerHTML/);
  for (const f of ['getAuthenticatorAssuranceLevel', 'challengeAndVerify', 'enroll', 'unenroll', 'listFactors']) assert.match(mfa, new RegExp(f));
  assert.match(ler('account-system.js'), /precisaSegundoFator\(client\)[\s\S]*pedirSegundoFator/);
  const app = ler('src-app.js');
  assert.match(app, /exigirSegundoFatorSePreciso\(\)\)\)return;\s*if\(route==='\/perfil'\)/);
  assert.match(app, /montarPainel\(document\.querySelector\('#mfa-painel'\)/);
});

test('código de turma errado devolve vazio e o site trata como código inválido', () => {
  assert.match(ler('account-system.js'), /if \(!turma\) throw new Error\('Código de turma inválido\.'\);/);
  assert.match(ler('src-app.js'), /const error=joinError\|\|\(joined\?null:\{message:'Código de turma inválido\.'\}\);/);
});

test('migrações de segurança versionadas e reversão documentada', () => {
  const base = ler('supabase/migrations/20261204174442_seguranca_base.sql');
  const corr = ler('supabase/migrations/20261204174556_seguranca_correcoes.sql');
  assert.match(base, /create table if not exists seguranca\.auditoria/);
  assert.match(base, /auditoria_somente_inclusao/);
  assert.match(corr, /public\.has_active_role\('admin'::public\.account_role\) and public\.mfa_ok\(\)/);
  assert.match(corr, /revoke execute on function public\.is_admin\(\) from public, anon;/);
  assert.doesNotMatch(base + corr, /\bdrop\s+table\b|\btruncate\s+(?:table\s+)?public\.|\bdelete\s+from\s+public\./i, 'migração de segurança não pode apagar dados');
  const volta = ler('seguranca/rollback/2026-12-03-antes-da-blindagem.sql');
  assert.match(volta, /CREATE OR REPLACE FUNCTION public\.is_admin\(\)/);
  assert.match(ler('seguranca/testes-banco.sql'), /raise exception 'RESULTADO/);
});
