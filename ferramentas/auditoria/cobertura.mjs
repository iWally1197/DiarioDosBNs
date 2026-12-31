/* Cobertura: em cada laboratório e em vários tamanhos de tela, com os painéis fechados e com cada um aberto, confere se
   algum controle visível está debaixo de outro elemento (painel, menu, cabeçalho, camada invisível) ou fora do alcance.
   Uso: node ferramentas/auditoria/cobertura.mjs [--so=trecho] [--telas=1440x900,820x1180,390x844]   (npm i --no-save playwright) */
import { preparar, enderecos } from './interatividade.mjs';
const arg = (n, p) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? p, pw = await import(process.env.PLAYWRIGHT || 'playwright'), { chromium } = pw.default || pw;
const TELAS = arg('telas', '1920x1080,1366x768,1180x820,820x1180,390x844').split(',').map((t) => t.split('x').map(Number)), fila = enderecos.flatMap((u) => TELAS.map((t) => [u, t])); let telas = 0, vistos = 0, ruins = 0;
const VER = async () => {
  const modal = [...document.querySelectorAll('dialog:modal, #ol-hub.is-in')].pop(), out = []; let n = 0;
  for (const e of document.querySelectorAll('button, input:not([type=hidden]), select, textarea, summary, main a[href], [role=button], [role=tab]')) {
    if (!e.checkVisibility({ checkVisibilityCSS: true }) || e.closest('.site-header, .site-footer, .a11y-panel, .a11y-guide, .tut-raiz, [inert], [aria-hidden=true]') || e.id === 'a11y-launcher' || modal && !modal.contains(e) || e.closest('svg')) continue;
    const c = getComputedStyle(e); if (c.opacity === '0' || c.pointerEvents === 'none' || e.offsetWidth < 3) continue; n++;
    const tentar = (block) => { e.scrollIntoView({ block, inline: 'center', behavior: 'instant' }); const r = e.getClientRects()[0]; if (!r) return ''; const x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y); if (!t) return `fora da tela (${Math.round(x)}, ${Math.round(y)})`; return e === t || e.contains(t) || [...(e.labels || [])].some((l) => l.contains(t)) ? null : `${t.tagName.toLowerCase()}#${t.id}.${String(t.className?.baseVal ?? t.className).slice(0, 50)}`; };
    const p = tentar('center'); if (p === null) continue; const q = tentar('nearest'); if (q === null || tentar('end') === null || tentar('start') === null) continue;
    out.push(`${e.id ? `#${e.id}` : ''} "${(e.getAttribute('aria-label') || e.textContent || e.type).trim().replace(/\s+/g, ' ').slice(0, 40)}" ← ${p}`);
  }
  return { n, out };
};
const nav = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all(Array.from({ length: +arg('paralelo', 3) }, async () => { while (fila.length) {
  const [u, [w, h]] = fila.shift(), c = await nav.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1200 }); await preparar(c); const p = await c.newPage(), achados = new Set();
  try {
    await p.goto(`https://diariodosbns.com.br${u}${u.includes('?') ? '&' : '?'}tutorial=0`, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(2000); await p.waitForFunction(() => { const l = document.querySelector('#ol-loader'); return !l || !l.checkVisibility() || getComputedStyle(l).opacity === '0'; }, null, { timeout: 90000 }).catch(() => {}); await p.addStyleTag({ content: '* { scroll-behavior: auto !important; }' });
    const olhar = async (quando) => { const r = await p.evaluate(VER); vistos += r.n; for (const x of r.out) achados.add(`${x}${quando}`); };
    await olhar(''); for (const id of await p.evaluate(() => window.__paineisBNs?.categorias?.().map((x) => x.id) || [])) { await p.evaluate((id) => window.__paineisBNs.abrir(id), id); await p.waitForTimeout(150);
      /* com o painel aberto por cima da cena, só interessam os controles do próprio painel e do menu */
      const r = await p.evaluate(VER); vistos += r.n; for (const x of r.out) if (!/\.pnl-|dentro/.test(x.split('←')[1])) achados.add(`${x} [painel ${id}]`); else if (w > 720 && !achados.has(x)) achados.add(`${x} [atrás do painel ${id}]`); }
    const estoura = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (estoura > 2) achados.add(`rolagem horizontal de ${estoura}px`);
  } catch (e) { achados.add(`não abriu: ${e.message.split('\n')[0]}`); }
  telas++; if (achados.size) { ruins += achados.size; console.log(`\n${u} ${w}×${h}`); for (const a of achados) console.log('  ', a); } await c.close();
} }));
console.log(`\n${telas} telas, ${vistos} conferências, ${ruins} achado(s)`); await nav.close(); process.exit(ruins ? 1 : 0);
