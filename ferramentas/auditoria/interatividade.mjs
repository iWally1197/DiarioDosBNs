/* Auditoria de interatividade: abre cada laboratório num navegador de verdade, como no site publicado (mesma origem, servida
   dos arquivos do repositório), e aciona um por um os controles visíveis. Para cada um, registra:
     efeito   — algo mudou na página (texto, estado, URL, armazenamento, tela cheia, foco levado a outro lugar…);
     ligado   — um ouvinte do laboratório recebeu o evento, sem mudança no DOM (caso normal de botões que só mexem no canvas);
     morto    — ninguém recebeu o evento e nada mudou;
     escolhido — opção que já estava marcada;
     coberto  — outro elemento está por cima do ponto de clique;
     erro     — a ação gerou erro no console.
   Uso: node ferramentas/auditoria/interatividade.mjs [--so=trecho-do-endereco] [--tela=1440x900] [--cheia=1 (audita em tela cheia)] [--json=saida.json]
   Playwright só no ambiente de testes: npm i --no-save playwright */
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), ORIGEM = 'https://diariodosbns.com.br';
const arg = (n, p) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? p;
let pw; try { pw = await import(process.env.PLAYWRIGHT || 'playwright'); } catch { console.error('Instale o Playwright: npm i --no-save playwright'); process.exit(2); }
const { chromium } = pw.default || pw;
const { PAGINAS } = await import(path.join(RAIZ, 'navegacao/mapa-do-site.js'));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const [W, H] = arg('tela', '1440x900').split('x').map(Number), SO = arg('so', ''), CHEIA = arg('cheia', '') === '1';
/* páginas auditadas: todos os laboratórios do mapa do site, com as variantes de endereço que mostram interfaces diferentes */
const EXTRA = { '/laboratorio-experimento/': ['?topico=pendulum', '?topico=projectile', '?topico=spring', '?topico=wave', '?topico=ohm', '?topico=lens', '?topico=lens-diverging', '?topico=optics-reflection', '?topico=optics-refraction', '?topico=optics-concave-mirror', '?topico=field'], '/laboratorio-quimica-experimentos-atomicos/': ['?experimento=thomson', '?experimento=millikan', '?experimento=rutherford', '?experimento=rutherford&vista=aparelho', '?experimento=bohr'], '/laboratorio-quimica-modelos-atomicos/': ['?modelo=dalton', '?modelo=thomson', '?modelo=rutherford', '?modelo=bohr', '?modelo=sommerfeld', '?modelo=quantico', '?experiencia=3', '?comparar=bohr-sommerfeld'], '/laboratorio-optica-visao/': ['', '?lab=miopia', '?lab=hipermetropia', '?lab=astigmatismo', '?lab=presbiopia', '?lab=anisometropia', '?lab=afacia', '?lab=ceratocone'], '/laboratorio-quimica-pilhas/': ['', '?lab=comparacao', '?lab=montagem', '?lab=historia'] };
export const enderecos = Object.values(PAGINAS).map((p) => p.url).filter((u) => /^\/laboratori/.test(u) && !/\/laboratorio-mruv?\//.test(u)).flatMap((u) => (EXTRA[u] || ['']).map((q) => u + q)).filter((u) => SO.split('|').some((t) => u.includes(t)));

/* roda antes de qualquer script da página: conta ouvintes chamados, mudanças no DOM e efeitos fora dele */
const SONDA = () => {
  const S = window.__sonda = { ouvintes: [], muda: new Map(), fora: [], ouvindo: false }, add = EventTarget.prototype.addEventListener, tira = EventTarget.prototype.removeEventListener, mapa = new WeakMap(), TIPOS = /^(click|dblclick|input|change|pointerdown|pointerup|mousedown|touchstart|keydown|toggle)$/;
  EventTarget.prototype.addEventListener = function (t, f, o) { if (!TIPOS.test(t) || !f) return add.call(this, t, f, o); let e = mapa.get(f); if (!e) { e = function (ev) { if (S.ouvindo && this instanceof Element && this !== document.body && this !== document.documentElement) S.ouvintes.push(`${t}@${this.id || this.className || this.tagName}`); return (typeof f === 'function' ? f : f.handleEvent).call(typeof f === 'function' ? this : f, ev); }; mapa.set(f, e); } return add.call(this, t, e, o); };
  EventTarget.prototype.removeEventListener = function (t, f, o) { tira.call(this, t, f, o); if (f && mapa.has(f)) tira.call(this, t, mapa.get(f), o); };
  const fora = (obj, n, nome) => { if (!obj?.[n]) return; const v = obj[n]; obj[n] = function (...a) { S.fora.push(nome); return v.apply(this, a); }; };
  fora(History.prototype, 'pushState', 'historico'); fora(History.prototype, 'replaceState', 'historico'); fora(Element.prototype, 'requestFullscreen', 'tela-cheia'); fora(Document.prototype, 'exitFullscreen', 'tela-cheia'); fora(HTMLDialogElement.prototype, 'showModal', 'dialogo'); fora(HTMLDialogElement.prototype, 'close', 'dialogo'); fora(URL, 'createObjectURL', 'arquivo'); fora(Element.prototype, 'scrollIntoView', 'rolagem'); fora(window, 'scrollTo', 'rolagem'); fora(Storage.prototype, 'setItem', 'armazenamento'); fora(Storage.prototype, 'removeItem', 'armazenamento'); fora(window, 'print', 'impressao'); fora(window, 'open', 'janela');
  try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { S.fora.push('copiar'); } } }); } catch { /* ok */ }
  /* sem placa de vídeo o desenho 3D leva segundos por quadro; aqui interessa a lógica, então só o traçado final é pulado */
  for (const G of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (G) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) if (G.prototype[n]) G.prototype[n] = () => {};
  delete Document.prototype.startViewTransition; /* a transição cobre a página toda por instantes e aqui, sem placa de vídeo, por segundos */
  /* menos quadros por segundo: a máquina de testes desenha por software */
  const quadro = window.requestAnimationFrame.bind(window), espera = new Map(); let nq = 0;
  window.requestAnimationFrame = (f) => { const id = ++nq; espera.set(id, setTimeout(() => { espera.delete(id); quadro(f); }, 90)); return id; };
  window.cancelAnimationFrame = (id) => { clearTimeout(espera.get(id)); espera.delete(id); };
  const chave = (n) => { const e = n.nodeType === 1 ? n : n.parentElement; return e ? `${e.tagName}#${e.id}.${typeof e.className === 'string' ? e.className.split(' ')[0] : ''}` : '?'; };
  const ver = () => new MutationObserver((l) => { for (const m of l) { const dono = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (dono?.closest?.('.site-header, .tut-raiz, #ma-tip, #xa-tip') || /-tip$/.test(dono?.id || '')) continue; const k = chave(m.target) + (m.type === 'attributes' ? `@${m.attributeName}` : ''); S.muda.set(k, (S.muda.get(k) || 0) + 1); } }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true }); if (document.documentElement) ver(); else add.call(document, 'readystatechange', ver, { once: true });
};
/* lista os controles visíveis, com uma chave estável */
const LISTAR = (jaVistos) => {
  const modal = [...document.querySelectorAll('dialog:modal, #ol-hub.is-in')].pop();
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && e.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true }) && !e.closest('[inert]') && (!modal || modal.contains(e)); }, vistos = new Set(jaVistos), out = [], cont = {};
  /* disponível: só falta abrir o painel retrátil que o contém */
  const disp = (e) => { for (let n = e; n && n.tagName !== 'BODY'; n = n.parentElement) { if (n.classList.contains('pnl-secao-corpo')) return true; if (getComputedStyle(n).display === 'none') return false; } return vis(e); };
  for (const e of document.querySelectorAll('button, input, select, textarea, summary, a[href], [role=button], [role=tab], [role=slider], [role=separator][tabindex], [role=menuitem], [role=switch], [contenteditable=true]')) {
    if (e.closest('header.site-header, footer.site-footer, .nav2-migalhas, .skip-link, .tut-raiz, .a11y-panel, #a11y-dialog') || e.id === 'a11y-launcher' || (location.pathname !== '/laboratorios/' && (e.closest('a[data-lab]') || Object.keys(e.dataset).some((k) => /^guide|^close$/.test(k)))) || e.matches('.skip-link, .tut-botao-ver')) continue;
    const cam = (() => { let n = e, s = ''; for (let i = 0; i < 4 && n && n.tagName !== 'BODY'; i++, n = n.parentElement) { if (n.id && !/\d{3,}/.test(n.id)) { s = `#${n.id}>${s}`; break; } } return s; })();
    const nome = (e.getAttribute('aria-label') || e.labels?.[0]?.textContent || e.textContent || e.title || e.placeholder || e.name || '').trim().replace(/\s+/g, ' ').slice(0, 60), dados = Object.entries(e.dataset).filter(([k]) => !/^(sonda|dica|out)/.test(k)).map(([k, v]) => `${k}=${v}`).join(','), base = `${cam}${e.tagName.toLowerCase()}${e.type ? `:${e.type}` : ''}|${e.id}|${dados}|${e.id || /\d/.test(nome) ? '' : nome}`; cont[base] = (cont[base] || 0) + 1; const k = `${base}|${cont[base]}`;
    if (vistos.has(k)) continue; e.dataset.sondaK = k; out.push({ k, nome, tag: e.tagName, tipo: e.type || e.getAttribute('role') || '', vis: vis(e), disp: disp(e), ctrl: e.getAttribute('aria-controls'), off: e.disabled || e.getAttribute('aria-disabled') === 'true', href: e.getAttribute('href') });
  }
  /* em tela cheia só interessa o que está dentro dela; seções de outro tópico da mesma página ficam de fora */
  const cheio = document.fullscreenElement; return out.filter((x) => { const e = document.querySelector(`[data-sonda-k=${JSON.stringify(x.k)}]`); return (!cheio || cheio.contains(e)) && !e?.closest('main > section[hidden], #priority-lab[hidden], #lab-topic-not-found'); });
};
const cache = new Map(); const arquivo = (u) => { let p = path.join(RAIZ, decodeURIComponent(u.pathname)); if (!p.startsWith(RAIZ)) return null; if (existsSync(p) && statSync(p).isDirectory()) p = path.join(p, 'index.html'); return existsSync(p) ? p : null; };
/* cliente de mentira: ninguém entrou na conta e todo laboratório perguntado está publicado */
const SUPABASE = `export const createClient = () => { const consulta = () => { let l = null, um = false; const q = new Proxy({}, { get: (_, n) => n === 'then' ? (ok, ruim) => Promise.resolve({ data: um ? (l?.[0] ?? null) : (l || []), error: null }).then(ok, ruim) : (...a) => { if (n === 'in' && a[0] === 'slug') l = a[1].map((slug) => ({ slug, is_published: true })); if (n === 'eq' && a[0] === 'slug') l = [{ slug: a[1], is_published: true }]; if (/ingle$/.test(n)) um = true; return q; } }); return q; };
  const canal = { on: () => canal, subscribe: () => canal, unsubscribe() {} };
  return { from: consulta, rpc: async () => ({ data: null, error: null }), channel: () => canal, removeChannel() {}, auth: { getSession: async () => ({ data: { session: null }, error: null }), getUser: async () => ({ data: { user: null }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }; };`;
export async function preparar(contexto) {
  await contexto.addInitScript(SONDA); await contexto.addInitScript(() => { try { localStorage.setItem('diario-bns-theme', 'dark'); sessionStorage.setItem('diario-bns-construcao-modalidade', 'padrao'); /* já escolheu entre bancada e VR */ } catch { /* ok */ } });
  await contexto.route('**/*', async (rota) => {
    const u = new URL(rota.request().url());
    if (u.origin === ORIGEM) { const f = arquivo(u); if (!f) return rota.fulfill({ status: 404, body: '' }); if (!cache.has(f)) cache.set(f, readFileSync(f)); if (f.endsWith('laboratorio-circuitos-eletricos/acesso.js')) return rota.fulfill({ status: 200, contentType: 'text/javascript', body: String(cache.get(f)).replace('PUBLICO = false', 'PUBLICO = true') }); /* só no teste: a bancada é restrita à administração */ return rota.fulfill({ status: 200, contentType: TIPOS[path.extname(f)] || 'application/octet-stream', body: cache.get(f) }); }
    /* banco: responde que todo laboratório consultado está publicado */
    if (u.hostname.endsWith('.supabase.co')) { const l = [...decodeURIComponent(u.search).matchAll(/lab-[a-z0-9-]+/g)].map((m) => ({ slug: m[0], is_published: true })); return rota.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(l) }); }
    if (u.hostname === 'esm.sh' && u.pathname.includes('supabase-js')) return rota.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: SUPABASE });
    return rota.abort();
  });
}
/* o que fecha, esconde ou troca de vista fica para o fim */
const TARDE = /fechar|recolher|ocultar|tela cheia|comparar|voltar|sair|reiniciar|limpar|apagar|zerar|remover|excluir|^×$|secao$/i, SEL = (k) => `[data-sonda-k=${JSON.stringify(k)}]`;
async function auditar(navegador, url) {
  const contexto = await navegador.newContext({ viewport: { width: W, height: H }, hasTouch: W < 1100, acceptDownloads: true }); await preparar(contexto); contexto.setDefaultTimeout(1500); const p = await contexto.newPage(); let erros = [];
  p.on('pageerror', (e) => erros.push(`${e.name}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load|Content Security|esm\.sh|supabase/i.test(m.text())) erros.push(m.text().slice(0, 200)); }); p.on('dialog', (d) => d.accept().catch(() => {}));
  const alvo = ORIGEM + url + (url.includes('?') ? '&' : '?') + 'tutorial=0', abrir = async () => { await p.goto(alvo, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(1800); await p.waitForFunction(() => { const l = document.querySelector('#ol-loader'); return !l || !l.checkVisibility() || getComputedStyle(l).opacity === '0'; }, null, { timeout: 90000 }).catch(() => {}); await p.addStyleTag({ content: 'html, body, * { scroll-behavior: auto !important; }' }).catch(() => {}); if (CHEIA) { await p.evaluate(LISTAR, []); const b = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => /tela cheia/i.test(e.getAttribute('aria-label') || e.textContent) && !/sair/i.test(e.textContent) && e.checkVisibility()); return b?.dataset.sondaK; }); if (b) { await p.locator(SEL(b)).first().click({ timeout: 2500 }).catch(() => {}); await p.waitForTimeout(500); } } };
  const listar = () => p.evaluate(LISTAR, []).catch(() => []);
  await abrir(); const res = new Map(), vistos = new Set(), inicio = [...erros], abriu = new Map(), t0 = Date.now(), limite = Number(arg('tempo', 420)) * 1000;
  /* aciona um controle e devolve o resultado */
  const testar = async (c) => {
    if (c.tag === 'A') { const h = new URL(c.href, p.url()); if (h.pathname !== new URL(p.url()).pathname) { const ok = h.origin !== ORIGEM || arquivo(h); return { ...c, st: ok ? 'link' : 'morto', nota: ok ? '' : 'página inexistente' }; } }
    const el = p.locator(SEL(c.k)).first(); erros = [];
    const antes = await el.evaluate((e) => { e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const l = e.labels?.[0], r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y), ok = t && (e === t || e.contains(t) || t.contains(e) && t.tagName === 'LABEL' || l?.contains(t)); return { x, y, ok, rotulo: Boolean(l), quem: t ? `${t.tagName.toLowerCase()}#${t.id}.${String(t.className?.baseVal ?? t.className).slice(0, 40)}` : 'fora da tela', valor: e.value, marcado: e.checked }; }).catch(() => null);
    if (!antes) return { ...c, st: 'sumiu' };
    if (c.tipo === 'radio' && antes.marcado) return { ...c, st: 'escolhido', nota: 'já era a opção marcada' };
    const alvoOculto = !antes.ok && ['checkbox', 'radio'].includes(c.tipo);           // caixa nativa invisível com rótulo desenhado
    if (!antes.ok && !alvoOculto) return { ...c, st: 'coberto', nota: antes.quem };
    const base = await p.evaluate(async () => { const S = window.__sonda; S.muda.clear(); await new Promise((r) => setTimeout(r, 170)); const b = [...S.muda.keys()]; S.muda.clear(); S.ouvintes.length = 0; S.fora.length = 0; S.ouvindo = true; return { b, url: location.href, rol: scrollY }; }).catch(() => ({ b: [], url: '' }));
    try {
      if (c.tag === 'SELECT') { const v = await el.evaluate((e) => [...e.options].find((o) => !o.selected && !o.disabled)?.value); if (v == null) return { ...c, st: 'ligado', nota: 'só uma opção' }; await el.selectOption(v, { timeout: 3000 }); }
      else if (c.tipo === 'range') { await el.focus(); const meio = await el.evaluate((e) => +e.value >= +e.max); await p.keyboard.press(meio ? 'ArrowLeft' : 'ArrowRight'); await p.keyboard.press(meio ? 'ArrowLeft' : 'ArrowRight'); }
      else if (['text', 'number', 'search', 'textarea', 'tel'].includes(c.tipo)) { if (await el.evaluate((e) => e.readOnly)) return { ...c, st: 'ligado', nota: 'campo só de leitura' }; const v = String(antes.valor ?? ''), n = parseFloat(v.replace(',', '.').replace('−', '-')); const novo = c.tipo === 'number' ? await el.evaluate((e) => { const passo = +e.step || 1, atual = e.value === '' ? +(e.min || 0) : +e.value; return String(e.max !== '' && atual + passo > +e.max ? +(atual - passo).toFixed(6) : +(atual + passo).toFixed(6)); }) : Number.isFinite(n) ? String(n + 1).replace('.', ',') : 'H2'; await el.fill(novo, { timeout: 3000 }); await p.keyboard.press(c.tipo === 'textarea' ? 'Tab' : 'Enter'); }
      else if (c.tipo === 'color') await el.evaluate((e) => { e.value = '#33aa77'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
      else if (c.tipo === 'file') return { ...c, st: 'ligado', nota: 'escolha de arquivo' };
      else if (alvoOculto) await el.evaluate((e) => (e.labels?.[0] || e).click()); else await p.mouse.click(antes.x, antes.y);
    } catch (e) { return { ...c, st: 'coberto', nota: e.message.split('\n')[0].slice(0, 120) }; }
    await p.waitForTimeout(230);
    const d = await p.evaluate(({ b, url, rol }) => { const S = window.__sonda; S.ouvindo = false; const base = new Set(b), ruido = /@(style|data-sonda-k|tabindex|data-focus)/, novo = [...S.muda.keys()].filter((k) => !base.has(k) && !ruido.test(k)); return { novo: novo.slice(0, 6), ouv: [...new Set(S.ouvintes)].slice(0, 6), fora: [...new Set(S.fora)], url: location.href !== url, rol: Math.abs(scrollY - rol) > 4 }; }, base).catch(() => ({ novo: ['navegou'], ouv: [], fora: ['navegou'], url: true }));
    const st = erros.length ? 'erro' : d.novo.length || d.fora.length || d.url || d.rol ? 'efeito' : d.ouv.length ? 'ligado' : c.tag === 'SUMMARY' ? 'efeito' : 'morto';
    if (new URL(p.url()).pathname !== new URL(alvo).pathname) await abrir(); else if (!CHEIA) await p.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); }).catch(() => {});
    if (await p.evaluate(() => Boolean(document.querySelector('.tut-raiz:not([hidden]) .tut-painel, .a11y-panel:not([hidden])'))).catch(() => false)) await p.keyboard.press('Escape');
    return { ...c, st, nota: erros[0] || [d.novo.join(' '), d.fora.join(' '), d.ouv.length ? `ouvintes ${d.ouv.join(' ')}` : ''].filter(Boolean).join(' · ').slice(0, 260) };
  };
  const BOM = new Set(['efeito', 'ligado', 'link', 'escolhido']), livre = (x) => x.vis && !x.off;
  /* 1ª passada: aciona tudo o que está à vista e anota quem fez aparecer (ou habilitou) os outros */
  let lista = await listar(), voltasFim = 0;
  for (let volta = 0; volta < 600 && Date.now() - t0 < limite * 0.6; volta++) {
    const livres = lista.filter((x) => livre(x) && !vistos.has(x.k)), c = livres.find((x) => !TARDE.test(x.nome) && !/pnl-sec/.test(x.ctrl || '')) || livres[0];
    if (!c) { if ((await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) { d.close(); return true; } const h = document.querySelector('#ol-hub.is-in'); if (!h) return false; (h.querySelector('[data-close-labs], [aria-label*=echar]') || h.querySelector('button')).click(); return true; }).catch(() => false)) && voltasFim++ < 8) { lista = await listar(); if (lista.some((x) => livre(x) && !vistos.has(x.k))) continue; } break; }
    vistos.add(c.k); const era = new Set(lista.filter((x) => x.disp && !x.off).map((x) => x.k)); res.set(c.k, await testar(c)); lista = await listar();
    for (const x of lista) if (x.disp && !x.off && !era.has(x.k) && !abriu.has(x.k) && x.k !== c.k) abriu.set(x.k, c.k);
  }
  /* 2ª passada: o que ficou coberto, sem resposta, escondido ou desligado é refeito numa página nova, repetindo o caminho até ele */
  for (const x of lista) if (!res.has(x.k)) res.set(x.k, { ...x, st: x.off ? 'desligado' : 'escondido' });
  const revelar = async (k, prof = 0) => {
    const e = p.locator(SEL(k)).first(); if ((await listar()).find((x) => x.k === k && livre(x))) return true;
    await e.evaluate((x) => { window.__paineisBNs?.revelar?.(x); for (let d = x.closest('details:not([open])'); d; d = d.parentElement.closest('details:not([open])')) d.open = true; }).catch(() => {});
    if ((await listar()).find((x) => x.k === k && livre(x))) return true;
    const porta = abriu.get(k); if (!porta || prof > 4 || !await revelar(porta, prof + 1)) return false;
    const c = (await listar()).find((x) => x.k === porta); if (c) await testar(c); await e.evaluate((x) => window.__paineisBNs?.revelar?.(x)).catch(() => {}); return Boolean((await listar()).find((x) => x.k === k && livre(x)));
  };
  for (const r of [...res.values()].filter((x) => !BOM.has(x.st))) {
    if (Date.now() - t0 > limite) break;
    await abrir().catch(() => {}); await listar(); if (!await revelar(r.k)) continue;
    const c = (await listar()).find((x) => x.k === r.k), n = await testar(c); if (n.st !== 'sumiu') res.set(r.k, { ...n, refeito: true });
  }
  await contexto.close(); return { url, inicio, tempo: Math.round((Date.now() - t0) / 1000), res: [...res.values()] };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lancar = () => chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), fila = [...enderecos], tudo = [];
  await Promise.all(Array.from({ length: Number(arg('paralelo', 4)) }, async () => { while (fila.length) { const u = fila.shift(); let r, nav; try { nav = await lancar(); r = await auditar(nav, u); } catch (e) { r = { url: u, inicio: [`auditoria interrompida: ${e.message.split('\n')[0]}`], res: [] }; } await nav?.close().catch(() => {}); if (arg('pasta')) writeFileSync(path.join(arg('pasta'), `${u.replace(/[^a-z0-9]+/gi, '_')}.json`), JSON.stringify([r])); tudo.push(r); const n = {}; for (const x of r.res) n[x.st] = (n[x.st] || 0) + 1; console.log(u, JSON.stringify(n), r.inicio.length ? `ERROS AO ABRIR: ${[...new Set(r.inicio)].slice(0, 3).join(' | ')}` : ''); } }));
  if (arg('json')) writeFileSync(arg('json'), JSON.stringify(tudo, null, 1));
  const ruins = tudo.flatMap((r) => r.res.filter((x) => ['morto', 'coberto', 'erro'].includes(x.st)).map((x) => ({ url: r.url, ...x }))); console.log(`\n${tudo.length} telas, ${tudo.reduce((a, r) => a + r.res.length, 0)} controles, ${ruins.length} suspeitos`); if (!arg('json')) for (const r of ruins) console.log(r.st.padEnd(8), r.url, '·', r.k.slice(0, 90), '·', r.nota || '');
  process.exit(0);
}
