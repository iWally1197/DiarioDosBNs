/* Diário dos BNs — painéis retráteis dos laboratórios (componente único).

   Cada laboratório descreve as suas categorias em paineis/labs/<id>.js; este módulo cria, junto da cena:
     • um menu de categorias (ícone + nome curto) na borda esquerda da cena — no celular, uma faixa no alto da cena;
     • UM painel por vez, com título, botão de recolher e seções expansíveis (nível 1 aberto, nível 2 e
       "Avançado" recolhidos);
     • "Ocultar painéis" / "Mostrar painéis".

   Os controles existentes são MOVIDOS (não copiados) para as seções: mantêm id, eventos, valores e estado; não há
   controle duplicado e a simulação não é tocada. A reorganização roda no DOMContentLoaded, depois que o código do
   laboratório já pegou as suas referências (window.__labPronto, quando o laboratório é carregado por outro script). Ao abrir um painel ou seção, dispara "resize" para gráficos e cenas
   que se medem ao aparecer.

   Entrada nas páginas: o gerador (ferramentas/navegacao.mjs) grava a folha de estilo e
   <script type="module" src="/paineis/paineis.js?v=…" data-laboratorio="<id>"> onde existir paineis/labs/<id>.js.
   Integração com o tutorial: window.__paineisBNs.revelar(elemento) abre a categoria e a seção de um controle;
   instantaneo()/restaurar() devolvem os painéis ao estado anterior quando o tutorial termina. */

export const VERSAO = 'pnl-20261230-1';
export const ICONES = Object.freeze({
  experimento: 'M7 4v16l13-8z',
  objetos: 'M12 2 3 7v10l9 5 9-5V7l-9-5zm0 2.3 6.6 3.7L12 11.7 5.4 8 12 4.3zM5 9.7l6 3.4v6.6l-6-3.3V9.7zm8 10V13l6-3.4v6.7l-6 3.3z',
  configuracoes: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  visualizacao: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  dados: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  aprendizagem: 'M4 5c3-1.5 6-1.5 8 0v15c-2-1.5-5-1.5-8 0V5zm16 0c-3-1.5-6-1.5-8 0v15c2-1.5 5-1.5 8 0V5z',
  movimento: 'M3 12h14M13 7l5 5-5 5M3 18h6',
  comparar: 'M4 20V9h5v11M15 20V4h5v16M2 20h20',
  instrumentos: 'M12 13l4-4M4.9 19a9 9 0 1 1 14.2 0M12 13a1.5 1.5 0 1 0 0 .1',
  universo: 'M12 12m-2.5 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M3 12c0-2.5 4-4.5 9-4.5s9 2 9 4.5-4 4.5-9 4.5-9-2-9-4.5z',
  construcao: 'M12 5v14M5 12h14M4 4h4M16 4h4M4 20h4M16 20h4',
  propriedades: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  espaco: 'M3 7c6 3 12 3 18 0M3 12c6 4 12 4 18 0M3 17c6 3 12 3 18 0M7 4c1 6 1 12 0 17M17 4c-1 6-1 12 0 17',
  geodesica: 'M3 19c4-12 14-12 18-4M3 19h.01M21 15l-1-4-3 3',
  investigacao: 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM14.5 14.5 20 20',
  ferramentas: 'M14 6l4 4-9 9H5v-4l9-9zM12 8l4 4',
  operacoes: 'M12 5v14M5 12h14',
  campo: 'M4 12c0-4 3.5-7 8-7s8 3 8 7M4 12c0 4 3.5 7 8 7s8-3 8-7M12 5v14',
  ocultar: 'M4 4l16 16M9.9 5.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.1 6.1C3.7 7.8 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.2-1',
  mostrar: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'
});

/** Confere a forma de uma configuração; devolve a lista de problemas (vazia = válida). */
export function validarConfiguracao(c) {
  const e = [];
  if (!c || typeof c !== 'object') return ['configuração ausente'];
  if (!/^[a-z0-9-]+$/.test(c.id || '')) e.push('id inválido');
  if (!c.palco) e.push('sem palco');
  if (!Array.isArray(c.categorias) || c.categorias.length < 3) e.push('menos de 3 categorias');
  const ids = new Set();
  for (const cat of c.categorias || []) {
    if (!/^[a-z0-9-]+$/.test(cat.id || '') || ids.has(cat.id)) e.push(`categoria com id inválido ou repetido: ${cat.id}`);
    ids.add(cat.id);
    if (!cat.nome || cat.nome.length > 14) e.push(`${cat.id}: nome curto ausente ou longo (até 14 letras)`);
    if (!ICONES[cat.icone]) e.push(`${cat.id}: ícone desconhecido`);
    if (!Array.isArray(cat.secoes) || !cat.secoes.length) e.push(`${cat.id}: sem seções`);
    for (const s of cat.secoes || []) {
      if (!s.titulo) e.push(`${cat.id}: seção sem título`);
      if (!Array.isArray(s.itens) || !s.itens.length) e.push(`${cat.id}/${s.titulo}: sem itens`);
    }
  }
  return e;
}

/* ===================================================================== navegador */
if (typeof document !== 'undefined' && !window.__paineisBNs) {
  const tag = document.querySelector('script[src*="/paineis/paineis.js"][data-laboratorio]');
  const lab = tag?.dataset.laboratorio;
  if (lab && /^[a-z0-9-]+$/.test(lab)) {
    window.__paineisBNs = { carregando: true };
    const config = import(`./labs/${lab}.js?v=${VERSAO}`);
    const quandoPronto = (f) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', f, { once: true }) : f());
    // nos laboratórios de Química o módulo é carregado depois (laboratorio-quimica-acesso.js): espera por ele
    quandoPronto(() => Promise.all([config, window.__labPronto]).then(([m]) => montar(m.default)).catch((erro) => { console.warn('[painéis] configuração indisponível:', erro); delete window.__paineisBNs; }));
  }
}

function montar(C) {
  const problemas = validarConfiguracao(C);
  if (problemas.length) { console.warn('[painéis] configuração inválida:', problemas); return; }
  const palco = document.querySelector(C.palco);
  if (!palco) { console.warn('[painéis] palco não encontrado:', C.palco); return; }

  const svg = (nome) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONES[nome]); s.append(p);
    return s;
  };
  const el = (tag, props = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'texto') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...filhos.flat().filter(Boolean));
    return e;
  };

  const raiz = C.raiz ? document.querySelector(C.raiz) : palco;
  raiz?.classList.add('pnl-ativo', ...(C.classe ? [C.classe] : []));
  if (getComputedStyle(palco).position === 'static') palco.classList.add('pnl-palco-relativo');
  if (C.compacto) palco.classList.add('pnl-compacto'); // palco alto (cena + leituras): menu no alto, painel com altura limitada

  /* ---------- painel e seções (os controles são movidos para cá) ---------- */
  const trilho = el('nav', { class: 'pnl-trilho', 'aria-label': 'Painéis do laboratório' });
  const painel = el('section', { class: 'pnl-painel', id: `pnl-painel-${C.id}`, hidden: true, 'aria-labelledby': `pnl-titulo-${C.id}`, tabindex: '-1' });
  const titulo = el('h2', { class: 'pnl-titulo', id: `pnl-titulo-${C.id}` });
  const descricao = el('p', { class: 'pnl-descricao' });
  const corpo = el('div', { class: 'pnl-corpo' });
  const recolher = el('button', { type: 'button', class: 'pnl-x', 'aria-label': 'Recolher o painel', title: 'Recolher o painel (Esc)', onclick: () => fechar(true) }, el('span', { 'aria-hidden': 'true', texto: '×' }));
  painel.append(el('header', { class: 'pnl-cabeca' }, el('div', {}, titulo, descricao), recolher), corpo);
  const mostrarBotao = el('button', { type: 'button', class: 'pnl-mostrar', hidden: true, onclick: () => mostrarPaineis() }, svg('mostrar'), el('span', { texto: 'Mostrar painéis' }));

  const categorias = [];
  let nSecao = 0;
  for (const cat of C.categorias) {
    const grupo = el('div', { class: 'pnl-grupo', hidden: true, 'data-categoria': cat.id });
    const secoes = [];
    for (const s of cat.secoes) {
      const nos = s.itens.flatMap((sel) => [...document.querySelectorAll(sel)]).filter((n, i, a) => a.indexOf(n) === i && !a.some((m) => m !== n && m.contains(n)));
      if (!nos.length) continue;
      const id = `pnl-sec-${C.id}-${++nSecao}`;
      const aberta = s.aberta ?? (!s.avancada && secoes.length === 0);
      const conteudo = el('div', { class: 'pnl-secao-corpo', id, hidden: !aberta });
      const botao = el('button', { type: 'button', class: 'pnl-secao-botao', 'aria-expanded': String(aberta), 'aria-controls': id, onclick: () => alternarSecao(sec) },
        el('span', { class: 'pnl-secao-nome', texto: s.titulo }), s.avancada ? el('span', { class: 'pnl-selo', texto: 'Avançado' }) : null, el('span', { class: 'pnl-seta', 'aria-hidden': 'true' }));
      const sec = { botao, conteudo, aberta, avancada: Boolean(s.avancada) };
      for (const n of nos) conteudo.append(n);
      if (s.descricao) conteudo.prepend(el('p', { class: 'pnl-secao-descricao', texto: s.descricao }));
      grupo.append(el('section', { class: `pnl-secao${s.avancada ? ' is-avancada' : ''}` }, el('h3', { class: 'pnl-secao-titulo' }, botao), conteudo));
      secoes.push(sec);
    }
    if (!secoes.length) continue;
    const botao = el('button', { type: 'button', class: 'pnl-categoria', 'aria-expanded': 'false', 'aria-controls': painel.id, title: cat.titulo || cat.nome, 'data-categoria': cat.id, onclick: () => (atual?.id === cat.id ? fechar(true) : abrir(cat.id)) },
      svg(cat.icone), el('span', { texto: cat.nome }));
    trilho.append(botao);
    corpo.append(grupo);
    categorias.push({ ...cat, botao, grupo, secoes });
  }
  const ocultar = el('button', { type: 'button', class: 'pnl-categoria pnl-ocultar', title: 'Ocultar painéis e ampliar a cena', onclick: () => ocultarPaineis() }, svg('ocultar'), el('span', { texto: 'Ocultar painéis' }));
  trilho.append(ocultar);
  palco.append(trilho, painel, mostrarBotao);
  for (const sel of C.ocultar || []) document.querySelectorAll(sel).forEach((n) => { n.hidden = true; n.classList.add('pnl-esvaziado'); });

  /* palcos com botões no alto (C.abaixoDe): o painel começa depois deles, para não cobrir Iniciar, passos e Tela cheia */
  if (C.abaixoDe) {
    const medir = () => { const t = palco.getBoundingClientRect().top, y = Math.max(0, ...C.abaixoDe.flatMap((sel) => [...palco.querySelectorAll(sel)]).filter((n) => n.offsetHeight).map((n) => n.getBoundingClientRect().bottom - t)); palco.style.setProperty('--pnl-topo', `${Math.round(y) + 8}px`); };
    medir(); addEventListener('resize', medir);
    if (window.ResizeObserver) { const o = new ResizeObserver(medir); o.observe(palco); for (const sel of C.abaixoDe) palco.querySelectorAll(sel).forEach((n) => o.observe(n)); }
  }

  /* ---------- comportamento ---------- */
  let atual = null, sincronizar = () => {};
  const avisar = () => { requestAnimationFrame(() => window.dispatchEvent(new Event('resize'))); };
  function alternarSecao(sec, forcar) {
    sec.aberta = forcar ?? !sec.aberta;
    sec.conteudo.hidden = !sec.aberta;
    sec.botao.setAttribute('aria-expanded', String(sec.aberta));
    if (sec.aberta) avisar();
  }
  function abrir(id, { focar = true } = {}) {
    if (trilho.hidden) mostrarPaineis(false);
    const cat = categorias.find((c) => c.id === id);
    if (!cat) return;
    for (const c of categorias) { const sim = c === cat; c.grupo.hidden = !sim; c.botao.setAttribute('aria-expanded', String(sim)); c.botao.classList.toggle('is-ativa', sim); }
    atual = cat;
    titulo.textContent = cat.titulo || cat.nome;
    descricao.textContent = cat.descricao || ''; descricao.hidden = !cat.descricao;
    painel.classList.toggle('is-larga', cat.largura === 'larga');
    painel.hidden = false; palco.classList.add('pnl-com-painel');
    if (focar) painel.focus({ preventScroll: true });
    sincronizar(); avisar();
  }
  function fechar(devolverFoco = false) {
    if (!atual) return;
    const botao = atual.botao;
    painel.hidden = true; palco.classList.remove('pnl-com-painel');
    for (const c of categorias) { c.grupo.hidden = true; c.botao.setAttribute('aria-expanded', 'false'); c.botao.classList.remove('is-ativa'); }
    atual = null;
    if (devolverFoco) botao.focus({ preventScroll: true });
    sincronizar(); avisar();
  }
  function ocultarPaineis() {
    fechar(); trilho.hidden = true; mostrarBotao.hidden = false; palco.classList.add('pnl-oculto');
    mostrarBotao.focus({ preventScroll: true }); avisar();
  }
  function mostrarPaineis(focar = true) {
    trilho.hidden = false; mostrarBotao.hidden = true; palco.classList.remove('pnl-oculto');
    if (focar) categorias[0]?.botao.focus({ preventScroll: true }); avisar();
  }
  painel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(true); } });
  trilho.addEventListener('keydown', (e) => {
    const bs = [...trilho.querySelectorAll('.pnl-categoria')], i = bs.indexOf(document.activeElement);
    if (i < 0) return;
    const vertical = getComputedStyle(trilho).flexDirection === 'column';
    const prox = (vertical ? ['ArrowDown'] : ['ArrowRight']).includes(e.key) ? 1 : (vertical ? ['ArrowUp'] : ['ArrowLeft']).includes(e.key) ? -1 : 0;
    if (prox) { e.preventDefault(); bs[(i + prox + bs.length) % bs.length].focus(); }
  });

  /** Abre a categoria e a seção onde está um controle (usado pelo tutorial). Devolve true se precisou abrir algo. */
  function revelar(no) {
    if (!no || !painel.contains(no)) return false;
    const cat = categorias.find((c) => c.grupo.contains(no));
    if (!cat) return false;
    if (atual !== cat) abrir(cat.id, { focar: false });
    const sec = cat.secoes.find((s) => s.conteudo.contains(no));
    if (sec && !sec.aberta) alternarSecao(sec, true);
    return true;
  }
  const instantaneo = () => ({ atual: atual?.id || null, oculto: trilho.hidden, secoes: categorias.flatMap((c) => c.secoes.map((s) => s.aberta)) });
  function restaurar(st) {
    if (!st) return;
    let k = 0;
    for (const c of categorias) for (const s of c.secoes) { const a = st.secoes[k++]; if (a !== undefined && a !== s.aberta) alternarSecao(s, a); }
    if (st.atual) abrir(st.atual, { focar: false }); else fechar();
    if (st.oculto && !trilho.hidden) ocultarPaineis(); else if (!st.oculto && trilho.hidden) mostrarPaineis();
  }

  /* botão do próprio laboratório que abria o painel antigo (C.botaoAntigo), usado pela barra de tela cheia em "Parâmetros":
     o painel antigo ficou vazio, então ele passa a abrir e fechar o painel novo, e os dois ficam sempre no mesmo estado */
  const antigo = C.botaoAntigo ? document.querySelector(C.botaoAntigo) : null, abertoAntigo = () => antigo.getAttribute('aria-expanded') === 'true';
  sincronizar = () => { if (antigo && Boolean(atual) !== abertoAntigo()) antigo.click(); };
  if (antigo) new MutationObserver(() => { if (abertoAntigo() && !atual) abrir(categorias[0].id, { focar: false }); else if (!abertoAntigo() && atual && document.fullscreenElement) fechar(); }).observe(antigo, { attributes: true, attributeFilter: ['aria-expanded'] });

  try { C.ligar?.({ abrir, fechar, revelar }); } catch (erro) { console.warn('[painéis] ligação do laboratório falhou:', erro); }
  window.__paineisBNs = {
    config: C, abrir: (id) => abrir(id), fechar: () => fechar(), ocultar: ocultarPaineis, mostrar: mostrarPaineis, revelar, instantaneo, restaurar,
    get atual() { return atual?.id || null; }, get oculto() { return trilho.hidden; },
    categorias: () => categorias.map((c) => ({ id: c.id, nome: c.nome, secoes: c.secoes.length }))
  };
  document.dispatchEvent(new CustomEvent('paineis-prontos', { detail: { laboratorio: C.id } }));
}
