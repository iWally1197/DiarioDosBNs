/* Laboratório VR de Química — testes no navegador (Chrome sem tela; GPU por software, SwiftShader).
   Sobe o servidor do site numa porta livre, roda os roteiros 1-…5-… desta pasta e soma o resultado.
   Uso: npm run test:vr-navegador
   O Playwright não faz parte do site (o site não tem dependências npm). Para rodar, instale-o só no ambiente de
   testes: npm i --no-save playwright && npx playwright install chromium
   As capturas de tela e os resultados de cada roteiro ficam numa pasta temporária (mostrada no fim). */
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '../../..');

try { await import('playwright'); } catch {
  console.error('Estes testes usam o Playwright, que não faz parte do site.\nInstale só no ambiente de testes: npm i --no-save playwright && npx playwright install chromium');
  process.exit(2);
}

const portaLivre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
/* espera a porta do servidor local aceitar conexões (TCP, sem requisição web) */
const aceita = (porta) => new Promise((ok) => { const c = net.connect(porta, '127.0.0.1'); c.once('connect', () => { c.end(); ok(true); }); c.once('error', () => ok(false)); });
const esperarServidor = async (porta) => {
  for (let i = 0; i < 100; i++) { if (await aceita(porta)) return; await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('o servidor do site não respondeu');
};

const porta = await portaLivre();
const servidor = spawn(process.execPath, ['server.mjs'], { cwd: RAIZ, env: { ...process.env, PORT: String(porta) }, stdio: 'ignore' });
const saida = mkdtempSync(path.join(tmpdir(), 'vr-navegador-'));
let total = 0, falhas = 0;
try {
  await esperarServidor(porta);
  const roteiros = readdirSync(AQUI).filter((f) => /^\d-.+\.mjs$/.test(f)).sort();
  for (const r of roteiros) {
    const texto = await new Promise((ok) => {
      let s = '';
      const p = spawn(process.execPath, [path.join(AQUI, r)], { cwd: saida, env: { ...process.env, PORTA: String(porta) } });
      p.stdout.on('data', (d) => { s += d; });
      p.stderr.on('data', (d) => { s += d; });
      p.on('close', (codigo) => ok(codigo === 0 ? s : `${s}\nOK 0 · FALHAS 1\n✗ o roteiro terminou com erro (código ${codigo})`));
    });
    const m = texto.match(/OK (\d+) · FALHAS (\d+)/);
    const n = m ? +m[1] : 0, f = m ? +m[2] : 1;
    total += n + f; falhas += f;
    console.log(`${f ? '✗' : '✓'} ${r}: ${n} ok, ${f} falha(s)`);
    for (const l of texto.split('\n')) if (l.startsWith('✗') || (!m && /Error|erro/i.test(l))) console.log(`   ${l}`);
  }
} finally { servidor.kill(); }
console.log(`\nTotal: ${total} verificações, ${falhas} falha(s). Capturas e resultados em ${saida}`);
process.exit(falhas ? 1 : 0);
