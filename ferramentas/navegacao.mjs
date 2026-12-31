#!/usr/bin/env node
/* Diário dos BNs — grava a navegação (cabeçalho, migalhas e rodapé) em todas as páginas e gera o índice da
   busca, a partir de navegacao/mapa-do-site.js. Rode na raiz do repositório:  node ferramentas/navegacao.mjs
   É idempotente: rodar de novo só troca os mesmos blocos. Não altera endereços nem o conteúdo das páginas. */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSAO = 'nav-20261230-2';
const DS_ANTIGA = /caderno-2026120[23]-1/g, DS_NOVA = 'caderno-20261204-1';
const M = await import(path.join(RAIZ, 'navegacao/mapa-do-site.js'));
const { PAGINAS, MENU, RODAPE, ICONES, AREAS, NOVIDADES, trilha } = M;

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const svg = (nome, cls = 'nav2-svg') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONES[nome] || ICONES.livro}</svg>`;
const SETA = '<svg class="nav2-seta" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const cor = (p) => AREAS[p.area]?.cor || '#8f97a8';
const secaoDe = (id) => PAGINAS[id]?.secao;
/* assuntos com animações (topicos.js define window.DIARIO_TOPICS) */
const ASSUNTOS = (() => { const g = { window: {} }; new Function('window', readFileSync(path.join(RAIZ, 'topicos.js'), 'utf8'))(g.window); return g.window.DIARIO_TOPICS || []; })();

/* ---------- blocos ---------- */
function itemMenu(id, atual) {
  const p = PAGINAS[id];
  const cur = id === atual ? ' aria-current="page"' : '';
  const prof = p.apenasProfessor ? ' data-teacher-only hidden' : '';
  return `<li${prof}><a class="nav2-link" href="${p.url}" style="--area:${cor(p)}"${cur}><span class="nav2-ic">${svg(p.icone)}</span><span class="nav2-txt"><b>${esc(p.titulo)}</b><small>${esc(p.curta || '')}</small></span></a></li>`;
}
export function cabecalho(atual) {
  const secao = secaoDe(atual);
  const lis = MENU.map((m) => {
    const ativo = m.id === secao;
    if (!m.grupos) {
      const cur = m.url === PAGINAS[atual]?.url ? ' aria-current="page"' : ativo ? ' aria-current="true"' : '';
      return `<li class="nav2-li"><a class="nav2-topo${ativo ? ' is-atual' : ''}" href="${m.url}"${cur}>${esc(m.rotulo)}</a></li>`;
    }
    const grupos = m.grupos.map((g) => {
      if (g.assuntos) {
        // atalhos diretos para os assuntos com animações (topicos.js)
        return `<div class="nav2-grupo nav2-grupo-assuntos"><p class="nav2-grupo-titulo">${esc(g.titulo)}</p><ul class="nav2-chips" role="list">${ASSUNTOS.map((t) => `<li><a href="/topico/?topico=${encodeURIComponent(t.id)}">${esc(t.name)}</a></li>`).join('')}</ul></div>`;
      }
      const prof = g.apenasProfessor ? ' data-teacher-only hidden' : '';
      const area = g.area ? ` style="--area:${AREAS[g.area].cor}"` : '';
      const titulo = g.url ? `<a class="nav2-grupo-titulo" href="${g.url}"${PAGINAS[atual]?.url === g.url ? ' aria-current="page"' : ''}>${esc(g.titulo)}</a>` : `<p class="nav2-grupo-titulo">${esc(g.titulo)}</p>`;
      const todos = g.todos ? `<li class="nav2-todos-grupo"><a href="${g.url}">${esc(g.todos)} <span aria-hidden="true">→</span></a></li>` : '';
      return `<div class="nav2-grupo"${prof}${area}${g.dinamico ? ` data-dinamico="${g.dinamico}"` : ''}>${titulo}<ul class="nav2-itens" role="list">${g.itens.map((i) => itemMenu(i, atual)).join('')}${todos}</ul></div>`;
    }).join('');
    const todos = m.todos ? `<a class="nav2-todos" href="${m.url}">${esc(m.todos)} <span aria-hidden="true">→</span></a>` : '';
    return `<li class="nav2-li nav2-tem-painel${ativo ? ' is-atual' : ''}" data-secao="${m.id}"><button type="button" class="nav2-topo${ativo ? ' is-atual' : ''}" aria-expanded="false" aria-controls="nav2-painel-${m.id}"${ativo ? ' aria-current="true"' : ''}>${esc(m.rotulo)}${SETA}</button><div class="nav2-painel" id="nav2-painel-${m.id}"><p class="nav2-resumo">${esc(m.resumo || '')}</p><div class="nav2-grupos nav2-g${m.grupos.length}">${grupos}</div>${todos}</div></li>`;
  }).join('');
  return `<header class="site-header" data-nav="2">
    <a class="brand" href="/" aria-label="Diário dos BNs, página inicial"><img class="brand-logo" src="/assets-diario-dos-bns-logo.jpeg" alt="" width="34" height="34"><span>Diário dos <b>BNs</b></span></a>
    <nav class="nav nav2" id="primary-nav" aria-label="Navegação principal"><ul class="nav2-lista" role="list">${lis}</ul><div class="nav-account nav-account-links" data-area-menu><a data-account-link data-area-login href="/login/">Entrar</a><a data-account-link data-area-signup href="/cadastro/">Criar conta</a></div></nav>
    <button type="button" class="nav2-busca-botao" data-abrir-busca aria-label="Buscar no site" title="Buscar no site (atalho: /)">${svg('busca')}<span class="nav2-busca-rotulo">Buscar</span><kbd aria-hidden="true">/</kbd></button>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav" data-diario-menu-bound="true"><span class="sr-only">Abrir menu</span><span></span><span></span><span></span></button>
    <button class="theme-toggle" type="button" aria-label="Ativar modo claro"><span class="theme-icon" aria-hidden="true">☼</span><span class="theme-label">Modo claro</span></button>
  </header>`;
}
export function migalhas(atual) {
  const t = trilha(atual);
  if (t.length < 2) return '';
  const partes = t.map((id, i) => {
    const p = PAGINAS[id];
    const nome = id === 'inicio' ? 'Início' : p.titulo;
    return i === t.length - 1 ? `<span aria-current="page">${esc(nome)}</span>` : `<a href="${p.url}">${esc(nome)}</a>`;
  });
  return `<nav class="breadcrumbs nav2-migalhas" aria-label="Você está em">${partes.join('<span aria-hidden="true">/</span>')}</nav>`;
}
const CONTATO = `<section class="footer-contact" id="contato" aria-labelledby="footer-contact-title"><div class="footer-contact-copy"><div class="section-kicker">CONTATO</div><h2 id="footer-contact-title">Fale com o Diário dos BNs</h2><p>Envie dúvidas, sugestões ou mensagens sobre o projeto.</p></div><a class="footer-contact-link" href="mailto:diariodosbns@gmail.com">diariodosbns@gmail.com</a></section>`;
export function rodape(atual) {
  const p = PAGINAS[atual];
  const rel = (p.relacionados || []).filter((id) => PAGINAS[id]);
  const relacionados = rel.length ? `<section class="nav2-rel" aria-labelledby="nav2-rel-titulo"><h2 id="nav2-rel-titulo" class="nav2-rel-titulo">Continue explorando</h2><div class="nav2-cartoes">${rel.map((id) => cartao(PAGINAS[id])).join('')}</div></section>` : '';
  const mapa = RODAPE.map((c) => `<div><p>${esc(c.titulo)}</p><ul role="list">${c.itens.map((id) => `<li><a href="${PAGINAS[id].url}">${esc(PAGINAS[id].tituloLongo && PAGINAS[id].titulo.length < 9 ? PAGINAS[id].tituloLongo : PAGINAS[id].titulo)}</a></li>`).join('')}</ul></div>`).join('');
  const voltar = `${p.url === '/' ? '/' : p.url}#conteudo`;
  return `<footer class="site-footer nav2-rodape">${relacionados}<div class="footer-top"><a class="brand" href="/"><img class="brand-logo" src="/assets-diario-dos-bns-logo.jpeg" alt="" width="34" height="34"><span>Diário dos <b>BNs</b></span></a><p>Física e Química para visualizar o invisível.</p><a class="back-top" href="${voltar}">Voltar ao topo ↑</a></div>${atual === 'inicio' ? CONTATO : ''}<nav class="nav2-mapa" aria-label="Mapa do site">${mapa}</nav><div class="footer-bottom"><span>© <span class="year">2026</span> Diário dos BNs</span><span>Materiais adaptáveis para diferentes estudantes.</span><a href="/busca/">Buscar no site</a><a href="mailto:diariodosbns@gmail.com">Contato</a></div></footer>`;
}

/* cartão de uma página do mapa (mesmo desenho dos cartões montados pelo navegacao.js) */
export function cartao(r, { meta = '', texto = '' } = {}) {
  return `<a class="nav2-cartao" href="${r.url}" style="--area:${cor(r)}"><span class="nav2-cartao-ic">${svg(r.icone)}</span><span class="nav2-cartao-txt"><b>${esc(r.tituloLongo || r.titulo)}</b><span>${esc(texto || r.curta || r.descricao || '')}</span>${meta ? `<span class="nav2-cartao-meta">${esc(meta)}</span>` : ''}</span><span class="nav2-cartao-ir" aria-hidden="true">→</span></a>`;
}
/* blocos da página inicial (entre <!-- nav2:inicio:start --> e <!-- nav2:inicio:end -->) */
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dataCurta = (iso) => { const [a, m, d] = iso.split('-').map(Number); return `${d} ${MESES[m - 1]} ${a}`; };
export function blocoInicio() {
  const labs = ['lab-fisica', 'vetores', 'tabela-periodica', 'modelos-atomicos', 'construcao-molecular', 'lab-antigo'];
  const novos = new Set(NOVIDADES.slice(0, 1).map((n) => n.pagina));
  return `<!-- nav2:inicio:start -->
    <section class="nav2-inicio-secao" data-nav2-recentes hidden aria-labelledby="nav2-recentes-titulo">
      <div class="nav2-hub-tit"><h2 id="nav2-recentes-titulo">Continue de onde parou</h2><p>As últimas páginas que você abriu neste navegador.</p></div>
      <div class="nav2-cartoes" data-nav2-recentes-lista></div>
    </section>
    <section class="nav2-inicio-secao" aria-labelledby="nav2-labs-titulo">
      <div class="nav2-hub-tit"><div><div class="section-kicker">§ 02 · Atalhos</div><h2 id="nav2-labs-titulo">Direto para os <span>laboratórios</span></h2></div><p><a href="/laboratorios/">Ver todos os laboratórios →</a></p></div>
      <div class="nav2-cartoes">${labs.map((id) => cartao(PAGINAS[id], { meta: novos.has(id) ? 'Novo' : AREAS[PAGINAS[id].area]?.nome })).join('')}</div>
    </section>
    <section class="nav2-inicio-secao" aria-labelledby="nav2-novidades-titulo">
      <div class="nav2-hub-tit"><div><div class="section-kicker">§ 03 · Novidades</div><h2 id="nav2-novidades-titulo">O que há de <span>novo</span></h2></div></div>
      <ul class="nav2-novidades" role="list">${NOVIDADES.map((n) => { const r = PAGINAS[n.pagina]; return `<li><time datetime="${n.data}">${dataCurta(n.data)}</time><div><a href="${r.url}">${esc(r.tituloLongo || r.titulo)}</a><p>${esc(n.texto)}</p></div></li>`; }).join('')}</ul>
    </section>
    <!-- nav2:inicio:end -->`;
}

/* ---------- arquivos de cada página ---------- */
export function arquivosDe(id) {
  const p = PAGINAS[id];
  if (id === 'inicio') return ['index.html', 'site.html', 'site/index.html'];
  const slug = p.url.replace(/^\/|\/$/g, '');
  const out = [];
  if (!slug.includes('/') && existsSync(path.join(RAIZ, `${slug}.html`))) out.push(`${slug}.html`);
  if (existsSync(path.join(RAIZ, slug, 'index.html'))) out.push(`${slug}/index.html`);
  if (id === 'recuperar-senha' && existsSync(path.join(RAIZ, 'recuperar senha.html'))) out.push('recuperar senha.html');
  return out;
}

const ASSETS = `<link rel="stylesheet" href="/navegacao/navegacao.css?v=${VERSAO}"><script type="module" src="/navegacao/navegacao.js?v=${VERSAO}"></script>`;
/* tutoriais dos laboratórios: um roteiro em tutoriais/labs/<id>.js liga o motor tutoriais/tutorial.js na página */
const { VERSAO: VERSAO_TUTORIAL } = await import(path.join(RAIZ, 'tutoriais/tutorial.js'));
export const TUTORIAIS = new Set(readdirSync(path.join(RAIZ, 'tutoriais/labs')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)));
/* painéis retráteis: uma configuração em paineis/labs/<id>.js liga o componente paineis/paineis.js na página */
const { VERSAO: VERSAO_PAINEIS } = await import(path.join(RAIZ, 'paineis/paineis.js'));
export const PAINEIS = new Set(readdirSync(path.join(RAIZ, 'paineis/labs')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)));
/* "Tela cheia" por CSS onde o navegador não tem a API (iPhone): só nos laboratórios que não trazem alternativa própria */
const VERSAO_TELA = 'tela-20261230-1';
export const TELA_CHEIA = new Set(['modelos-atomicos', 'tabela-periodica', 'movimento-retilineo', 'queda-livre', 'faraday', 'magnetismo-completo', 'vetores-avancado', 'experimento', 'lente-divergente', 'optica-visao']);
export function comTutorial(html, id) {
  let limpo = html.replace(/<script type="module" src="\/tutoriais\/tutorial\.js\?v=[\w-]+" data-laboratorio="[\w-]+"><\/script>/g, '')
    .replace(/<link rel="stylesheet" href="\/paineis\/paineis\.css\?v=[\w-]+"><script type="module" src="\/paineis\/paineis\.js\?v=[\w-]+" data-laboratorio="[\w-]+"><\/script>/g, '')
    .replace(/<script src="\/tela-cheia\.js\?v=[\w-]+" defer><\/script>/g, '');
  if (TELA_CHEIA.has(id)) limpo = limpo.replace('<!-- ds:end -->', `<script src="/tela-cheia.js?v=${VERSAO_TELA}" defer></script><!-- ds:end -->`);
  if (PAINEIS.has(id)) limpo = limpo.replace('<!-- ds:end -->', `<link rel="stylesheet" href="/paineis/paineis.css?v=${VERSAO_PAINEIS}"><script type="module" src="/paineis/paineis.js?v=${VERSAO_PAINEIS}" data-laboratorio="${id}"></script><!-- ds:end -->`);
  if (TUTORIAIS.has(id)) limpo = limpo.replace('<!-- ds:end -->', `<script type="module" src="/tutoriais/tutorial.js?v=${VERSAO_TUTORIAL}" data-laboratorio="${id}"></script><!-- ds:end -->`);
  return limpo;
}
export function aplicar(html, id) {
  const p = PAGINAS[id];
  let out = html;
  // cabeçalho
  const h = out.match(/<header class="site-header"[\s\S]*?<\/header>/);
  if (h) out = out.replace(h[0], cabecalho(id));
  // migalhas
  if (p.gerar === 'completo') {
    const m = migalhas(id);
    const velha = out.match(/<nav class="breadcrumbs[^"]*"[^>]*>[\s\S]*?<\/nav>/);
    if (velha) out = out.replace(velha[0], m);
    else out = out.replace(/(<main\b[^>]*>)/, `$1\n    ${m}`);
  }
  // rodapé
  const f = out.match(/<footer class="site-footer[^"]*"[\s\S]*?<\/footer>/);
  if (f) out = out.replace(f[0], rodape(id));
  else if (p.gerar === 'completo' || p.gerar === 'inicio') out = out.replace(/<\/main>/, `</main>\n  ${rodape(id)}`);
  // blocos da página inicial
  if (id === 'inicio') out = out.replace(/<!-- nav2:inicio:start -->[\s\S]*?<!-- nav2:inicio:end -->/, blocoInicio());
  // versões e arquivos da navegação (no bloco do sistema visual)
  out = out.replace(DS_ANTIGA, DS_NOVA);
  out = out.replace(/quick-menu\.js\?v=[\w-]+/g, `quick-menu.js?v=${VERSAO}`);
  out = out.replace(/clean-links\.js\?v=[\w-]+/g, `clean-links.js?v=${VERSAO}`);
  out = out.replace(/<link rel="stylesheet" href="\/navegacao\/navegacao\.css\?v=[\w-]+"><script type="module" src="\/navegacao\/navegacao\.js\?v=[\w-]+"><\/script>/g, '');
  out = out.replace('<!-- ds:end -->', `${ASSETS}<!-- ds:end -->`);
  return comTutorial(out, id);
}

/* ---------- índice da busca ---------- */
async function indice() {
  const itens = [];
  for (const [id, p] of Object.entries(PAGINAS)) {
    if (!p.busca || p.labFisica) continue;
    const cat = p.secao === 'laboratorios' ? 'laboratorio' : p.secao === 'conta' ? 'conta' : 'pagina';
    itens.push({ t: p.tituloLongo || p.titulo, u: p.url, c: cat, d: p.descricao || '', k: p.palavras || '', i: p.icone || 'livro', a: p.area || 'sobre' });
  }
  // assuntos com animações (topicos.js define window.DIARIO_TOPICS)
  for (const t of ASSUNTOS) {
    itens.push({ t: t.name, u: `/topico/?topico=${encodeURIComponent(t.id)}`, c: 'assunto', d: `Animações 3D de ${t.name.toLowerCase()} para assistir e abrir no Blender (com conta).`, k: t.animations.map((a) => a[0]).join(' · '), i: 'play', a: 'aprender' });
  }
  // 480 tópicos da biblioteca
  const topicos = JSON.parse(readFileSync(path.join(RAIZ, 'physics-topics.json'), 'utf8'));
  for (const t of topicos) {
    itens.push({ t: t.title, u: `/biblioteca-fisica/?busca=${encodeURIComponent(t.title)}`, c: 'topico', d: `Tópico ${t.number} · ${t.category}${t.subcategory ? ' · ' + t.subcategory : ''}${t.linkedExperimentId ? ' · tem experimento' : ''}`, k: '', i: 'livro', a: 'biblioteca' });
  }
  // elementos e moléculas (dos laboratórios de Química)
  const { ELEMENTS, categoryOf } = await import(path.join(RAIZ, 'laboratorio-quimica-tabela-periodica/elementos.js'));
  for (const e of ELEMENTS) itens.push({ t: `${e.name} (${e.symbol})`, u: `/laboratorio-quimica-tabela-periodica/?z=${e.z}`, c: 'elemento', d: `Elemento ${e.z} · ${categoryOf(e.category).one} — o átomo em 3D na tabela periódica`, k: `${e.symbol} z${e.z} ${e.z}`, i: 'tabela', a: 'quimica' });
  const { MOLECULAS, IONICOS } = await import(path.join(RAIZ, 'laboratorio-quimica-construcao-molecular/quimica/biblioteca.js'));
  for (const m of MOLECULAS) if (!m.ion) itens.push({ t: `${m.nome} (${m.f})`, u: `/laboratorio-quimica-construcao-molecular/?exemplo=${m.id}`, c: 'molecula', d: `Modelo 3D na Construção molecular${m.pe != null ? ` · ebulição ${String(m.pe).replace('.', ',')} °C` : ''}`, k: m.f.replace(/[₀-₉]/g, (d) => '₀₁₂₃₄₅₆₇₈₉'.indexOf(d)), i: 'molecula', a: 'quimica' });
  for (const x of IONICOS) itens.push({ t: `${x.nome} (${x.f})`, u: `/laboratorio-quimica-construcao-molecular/?exemplo=${x.id}`, c: 'molecula', d: 'Retículo cristalino na Construção molecular', k: x.f.replace(/[₀-₉]/g, (d) => '₀₁₂₃₄₅₆₇₈₉'.indexOf(d)) + ' iônico cristal', i: 'molecula', a: 'quimica' });
  return itens;
}

/* ---------- execução ---------- */
const soVerificar = process.argv.includes('--verificar');
if (import.meta.url === `file://${process.argv[1]}`) {
  let mudados = 0;
  for (const [id, p] of Object.entries(PAGINAS)) {
    if (p.virtual || p.gerar === 'nenhum') continue;
    for (const arq of arquivosDe(id)) {
      const caminho = path.join(RAIZ, arq);
      const antes = readFileSync(caminho, 'utf8');
      const depois = aplicar(antes, id);
      if (antes !== depois) { mudados++; if (!soVerificar) writeFileSync(caminho, depois); }
    }
  }
  // páginas com interface própria: só as versões dos arquivos compartilhados
  for (const [id, p] of Object.entries(PAGINAS)) {
    if (p.gerar !== 'nenhum') continue;
    for (const arq of arquivosDe(id)) {
      const caminho = path.join(RAIZ, arq);
      const antes = readFileSync(caminho, 'utf8');
      const depois = comTutorial(antes.replace(DS_ANTIGA, DS_NOVA).replace(/\/navegacao\/navegacao\.(css|js)\?v=[\w-]+/g, `/navegacao/navegacao.$1?v=${VERSAO}`).replace(/quick-menu\.js\?v=[\w-]+/g, `quick-menu.js?v=${VERSAO}`).replace(/clean-links\.js\?v=[\w-]+/g, `clean-links.js?v=${VERSAO}`), id);
      if (antes !== depois) { mudados++; if (!soVerificar) writeFileSync(caminho, depois); }
    }
  }
  const idx = JSON.stringify(await indice());
  const arqIdx = path.join(RAIZ, 'navegacao/indice-busca.json');
  if (!existsSync(arqIdx) || readFileSync(arqIdx, 'utf8') !== idx) { mudados++; if (!soVerificar) writeFileSync(arqIdx, idx); }
  // cabeçalhos de segurança (CSP com hashes dos scripts inline): sempre por último, depois de qualquer mudança no HTML
  const { aplicarEmTodas } = await import(path.join(RAIZ, 'ferramentas/seguranca/cabecalhos.mjs'));
  mudados += aplicarEmTodas({ verificar: soVerificar }).mudados;
  console.log(soVerificar ? `${mudados} arquivo(s) desatualizado(s)` : `${mudados} arquivo(s) atualizado(s)`);
  if (soVerificar && mudados) process.exitCode = 1;
}
