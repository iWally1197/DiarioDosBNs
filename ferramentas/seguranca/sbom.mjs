/* SBOM (CycloneDX 1.5, JSON) do Diário dos BNs.
   O site não tem dependências npm: o que roda de terceiros é a biblioteca do Supabase (via esm.sh),
   o GSAP copiado em vendor/ e serviços externos (Supabase, Google Fonts, YouTube, GitHub Pages).
   Uso: node ferramentas/seguranca/sbom.mjs [--verificar]  → grava/confere seguranca/sbom.cdx.json */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORIGENS, SUPABASE } from './cabecalhos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SAIDA = path.join(RAIZ, 'seguranca/sbom.cdx.json');

const hashes = (rel) => {
  const buf = readFileSync(path.join(RAIZ, rel));
  return [
    { alg: 'SHA-256', content: createHash('sha256').update(buf).digest('hex') },
    { alg: 'SHA-512', content: createHash('sha512').update(buf).digest('hex') }
  ];
};

function versaoSupabase() {
  const fonte = readFileSync(path.join(RAIZ, 'src-supabase.js'), 'utf8');
  const m = fonte.match(/esm\.sh\/@supabase\/supabase-js@(\d+\.\d+\.\d+)/);
  if (!m) throw new Error('Não encontrei a versão do supabase-js em src-supabase.js');
  return m[1];
}

function versaoArquivo(rel, nome) {
  const m = readFileSync(path.join(RAIZ, rel), 'utf8').slice(0, 400).match(new RegExp(`${nome} (\\d+\\.\\d+\\.\\d+)`));
  return m ? m[1] : 'desconhecida';
}

export function gerarSbom() {
  const pkg = JSON.parse(readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  const sb = versaoSupabase();
  const gsap = versaoArquivo('vendor/gsap/gsap.min.js', 'GSAP');
  const st = versaoArquivo('vendor/gsap/ScrollTrigger.min.js', 'ScrollTrigger');
  const componentes = [
    {
      type: 'library', 'bom-ref': `pkg:npm/%40supabase/supabase-js@${sb}`, name: '@supabase/supabase-js', version: sb,
      purl: `pkg:npm/%40supabase/supabase-js@${sb}`, scope: 'required', licenses: [{ license: { id: 'MIT' } }],
      description: 'Cliente do Supabase (login, banco e arquivos), carregado em tempo de execução.',
      externalReferences: [{ type: 'distribution', url: `https://esm.sh/@supabase/supabase-js@${sb}` }, { type: 'vcs', url: 'https://github.com/supabase/supabase-js' }]
    },
    {
      type: 'library', 'bom-ref': `pkg:npm/gsap@${gsap}#gsap.min.js`, name: 'gsap', version: gsap, purl: `pkg:npm/gsap@${gsap}`, scope: 'required',
      licenses: [{ license: { name: 'GSAP Standard License', url: 'https://gsap.com/standard-license' } }],
      description: 'Animações (cópia local em vendor/gsap/gsap.min.js).', hashes: hashes('vendor/gsap/gsap.min.js')
    },
    {
      type: 'library', 'bom-ref': `pkg:npm/gsap@${st}#ScrollTrigger.min.js`, name: 'gsap/ScrollTrigger', version: st, purl: `pkg:npm/gsap@${st}`, scope: 'required',
      licenses: [{ license: { name: 'GSAP Standard License', url: 'https://gsap.com/standard-license' } }],
      description: 'Plugin de rolagem do GSAP (cópia local em vendor/gsap/ScrollTrigger.min.js).', hashes: hashes('vendor/gsap/ScrollTrigger.min.js')
    }
  ];
  const servicos = [
    { 'bom-ref': 'svc:supabase', provider: { name: 'Supabase' }, name: 'Supabase (Auth, PostgREST, Storage)', endpoints: [SUPABASE, ...ORIGENS.connect.filter((o) => o.startsWith('wss:'))], authenticated: true, 'x-trust-boundary': true },
    { 'bom-ref': 'svc:esm', provider: { name: 'esm.sh' }, name: 'esm.sh (CDN de módulos JavaScript)', endpoints: ORIGENS.script, authenticated: false, 'x-trust-boundary': true },
    { 'bom-ref': 'svc:fonts', provider: { name: 'Google' }, name: 'Google Fonts', endpoints: [...ORIGENS.style, ...ORIGENS.font], authenticated: false, 'x-trust-boundary': true },
    { 'bom-ref': 'svc:youtube', provider: { name: 'Google' }, name: 'YouTube (vídeos incorporados, modo nocookie)', endpoints: ORIGENS.frame, authenticated: false, 'x-trust-boundary': true },
    { 'bom-ref': 'svc:pages', provider: { name: 'GitHub' }, name: 'GitHub Pages (hospedagem)', endpoints: ['https://diariodosbns.com.br'], authenticated: false, 'x-trust-boundary': false }
  ];
  return {
    bomFormat: 'CycloneDX', specVersion: '1.5', version: 1,
    metadata: {
      component: { type: 'application', 'bom-ref': 'diario-dos-bns', name: pkg.name || 'diario-dos-bns', version: pkg.version || '0.0.0', description: 'Site educacional Diário dos BNs (estático, GitHub Pages + Supabase)' },
      tools: { components: [{ type: 'application', name: 'ferramentas/seguranca/sbom.mjs' }] }
    },
    components: componentes,
    services: servicos,
    dependencies: [{ ref: 'diario-dos-bns', dependsOn: [...componentes.map((c) => c['bom-ref']), ...servicos.map((s) => s['bom-ref'])] }]
  };
}

export const textoSbom = () => JSON.stringify(gerarSbom(), null, 1) + '\n';

if (import.meta.url === `file://${process.argv[1]}`) {
  const texto = textoSbom();
  if (process.argv.includes('--verificar')) {
    const atual = existsSync(SAIDA) ? readFileSync(SAIDA, 'utf8') : '';
    if (atual !== texto) { console.log('SBOM desatualizado: rode node ferramentas/seguranca/sbom.mjs'); process.exitCode = 1; }
    else console.log('SBOM em dia.');
  } else {
    writeFileSync(SAIDA, texto);
    console.log(`SBOM gravado em seguranca/sbom.cdx.json (${gerarSbom().components.length} componentes, ${gerarSbom().services.length} serviços).`);
  }
}
