/* Diário dos BNs — sistema universal de tutoriais dos laboratórios.

   Um só motor para todos os laboratórios; cada laboratório tem o seu roteiro em tutoriais/labs/<id>.js, com os
   controles reais da página (seletores verificados em tutoriais/tutoriais.test.mjs e no navegador).

   Como entra numa página: o gerador da navegação (ferramentas/navegacao.mjs) grava
   <script type="module" src="/tutoriais/tutorial.js?v=…" data-laboratorio="<id>"> nas páginas com roteiro.

   O tutorial só LÊ a página: não reinicia a simulação, não cria nem remove objetos e não muda parâmetros.
   As ações pedidas ao estudante são feitas por ele, nos próprios controles do laboratório; o motor apenas
   percebe que aconteceram (evento no controle ou condição observável).

   Preferências (por laboratório e por pessoa, no armazenamento local do navegador):
     diario-bns-tutorial:<id da conta ou "visitante">:<laboratório> → { nunca, concluido, visto }
   "Nunca mais mostrar o tutorial" vale só para aquele laboratório; "Ver tutorial" funciona sempre. */

export const VERSAO = 'tut-20261211-2';
export const CHAVE_BASE = 'diario-bns-tutorial';
export const TIPOS_ACAO = Object.freeze(['clique', 'mudar', 'arrastar', 'roda', 'condicao']);

/** Chave da preferência de um laboratório para uma pessoa (contas diferentes não se misturam). */
export function chavePreferencia(lab, usuario) {
  if (!/^[a-z0-9-]+$/.test(lab || '')) throw new RangeError('Identificador de laboratório inválido.');
  const quem = /^[\w-]{1,80}$/.test(usuario || '') ? usuario : 'visitante';
  return `${CHAVE_BASE}:${quem}:${lab}`;
}

/** Abre sozinho na entrada? Não se a pessoa marcou "nunca mais" ou já concluiu; ?tutorial=0 / =1 forçam. */
export function deveAbrirSozinho(pref = {}, busca = '') {
  const p = new URLSearchParams(busca);
  if (p.get('tutorial') === '0') return false;
  if (p.get('tutorial') === '1') return true;
  return !pref?.nunca && !pref?.concluido;
}

/** Confere a forma de um roteiro; devolve a lista de problemas (vazia = válido). */
export function validarRoteiro(r) {
  const erros = [];
  if (!r || typeof r !== 'object') return ['roteiro ausente'];
  if (!/^[a-z0-9-]+$/.test(r.id || '')) erros.push('id inválido');
  if (!r.nome) erros.push('sem nome');
  if (!r.resumo) erros.push('sem resumo');
  if (!Array.isArray(r.passos) || r.passos.length < 4) erros.push('menos de 4 passos');
  (r.passos || []).forEach((p, i) => {
    if (!p.titulo || !p.texto) erros.push(`passo ${i + 1} sem título ou texto`);
    if (p.texto && p.texto.length > 320) erros.push(`passo ${i + 1} com texto longo demais (uma tarefa por etapa)`);
    if (p.acao) {
      if (!TIPOS_ACAO.includes(p.acao.tipo)) erros.push(`passo ${i + 1}: ação desconhecida`);
      if (p.acao.tipo === 'condicao' && typeof p.acao.condicao !== 'function') erros.push(`passo ${i + 1}: condição sem função`);
      if (p.acao.tipo !== 'condicao' && !(p.acao.alvo || p.alvo)) erros.push(`passo ${i + 1}: ação sem alvo`);
      if (!p.feito) erros.push(`passo ${i + 1}: ação sem explicação do resultado`);
    }
  });
  if (!(r.passos || []).some((p) => p.acao)) erros.push('nenhuma atividade prática');
  return erros;
}

/* ===================================================================== navegador */
const NO_NAVEGADOR = typeof document !== 'undefined' && typeof window !== 'undefined';
if (NO_NAVEGADOR && !window.__tutorialBNs) {
  const tag = document.querySelector('script[src*="/tutoriais/tutorial.js"][data-laboratorio]');
  const lab = tag?.dataset.laboratorio;
  if (lab && /^[a-z0-9-]+$/.test(lab)) {
    window.__tutorialBNs = { carregando: true };
    import(`./labs/${lab}.js?v=${VERSAO}`)
      .then((m) => iniciar(m.default))
      .catch((erro) => { console.warn('[tutorial] roteiro indisponível:', erro); delete window.__tutorialBNs; });
  }
}

function iniciar(R) {
  const problemas = validarRoteiro(R);
  if (problemas.length) { console.warn('[tutorial] roteiro inválido:', problemas); return; }

  /* ---------- estilo (uma vez) ---------- */
  if (!document.querySelector('link[data-tutorial-css]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = `/tutoriais/tutorial.css?v=${VERSAO}`; l.dataset.tutorialCss = '';
    document.head.append(l);
  }

  /* ---------- preferências ---------- */
  const usuario = () => window.diarioSessaoGuardada?.user?.id || 'visitante';
  const chave = () => chavePreferencia(R.id, usuario());
  const chaveCalmo = () => `${CHAVE_BASE}:${usuario()}:__calmo`;
  const ler = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento: vale só nesta visita */ } };
  const pref = () => ler(chave());
  const mudarPref = (m) => gravar(chave(), { ...pref(), ...m });

  /* ---------- elementos (criados uma vez e reaproveitados) ---------- */
  const el = (tag, props = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'texto') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...filhos.flat().filter(Boolean));
    return e;
  };
  const raiz = el('div', { class: 'tut-raiz', hidden: true });
  const veu = el('div', { class: 'tut-veu', 'aria-hidden': 'true' });
  const foco = el('div', { class: 'tut-foco', 'aria-hidden': 'true' });
  const seta = el('div', { class: 'tut-seta', 'aria-hidden': 'true' });
  const painel = el('section', { class: 'tut-painel', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'tut-titulo', 'aria-describedby': 'tut-texto' });
  const anuncio = el('p', { class: 'tut-sr', 'aria-live': 'polite' });
  raiz.append(veu, foco, seta, painel, anuncio);
  document.body.append(raiz);

  const st = { aberto: false, tela: 'passo', i: 0, feitos: new Set(), limpar: [], quadro: 0, retorno: null, base: undefined, sondagem: 0 };

  /* ---------- botão permanente "Ver tutorial" ---------- */
  const botaoVer = el('button', { type: 'button', class: 'tut-botao-ver', 'aria-haspopup': 'dialog', onclick: () => abrir('passo', 0) },
    el('span', { class: 'tut-botao-ver-icone', 'aria-hidden': 'true', texto: '?' }), el('span', { texto: 'Ver tutorial' }));
  function colocarBotao() {
    const b = R.botao || {};
    const alvo = b.seletor && document.querySelector(b.seletor);
    if (alvo && b.onde === 'antes') alvo.before(botaoVer);
    else if (alvo && b.onde === 'depois') alvo.after(botaoVer);
    else if (alvo) alvo.append(botaoVer);
    else if (!b.fixo && document.querySelector('main .nav2-migalhas')) document.querySelector('main .nav2-migalhas').append(botaoVer);
    else { botaoVer.classList.add('is-fixo'); document.body.append(botaoVer); }
  }
  colocarBotao();

  /* ---------- modo de baixo estímulo ---------- */
  const calmoAuto = () => matchMedia('(prefers-reduced-motion: reduce)').matches
    || ['a11y-motion-reduced', 'a11y-motion-minimal', 'a11y-stimulation-minimal'].some((c) => document.body.classList.contains(c));
  const calmo = () => Boolean(ler(chaveCalmo()).ligado) || calmoAuto();

  /* ---------- utilidades de alvo ---------- */
  const visivel = (e) => { if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; if (e.checkVisibility && !e.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none'; };
  const achar = (sel) => { if (!sel) return null; const lista = [...document.querySelectorAll(sel)]; return lista.find(visivel) || null; };
  const passo = () => R.passos[st.i];

  /* ---------- montagem das telas ---------- */
  const caixaNunca = () => el('label', { class: 'tut-nunca' },
    el('input', { type: 'checkbox', checked: Boolean(pref().nunca), onchange: (e) => mudarPref({ nunca: e.target.checked }) }),
    el('span', { texto: 'Nunca mais mostrar o tutorial' }));
  const caixaCalmo = () => el('label', { class: 'tut-nunca' },
    el('input', { type: 'checkbox', checked: calmo(), disabled: calmoAuto(), onchange: (e) => { gravar(chaveCalmo(), { ligado: e.target.checked }); aplicarCalmo(); posicionar(true); } }),
    el('span', { texto: calmoAuto() ? 'Menos efeitos visuais (ligado pela acessibilidade)' : 'Menos efeitos visuais' }));
  const fechar = () => el('button', { type: 'button', class: 'tut-x', 'aria-label': 'Fechar o tutorial', title: 'Fechar o tutorial', onclick: () => fecharTutorial() }, el('span', { 'aria-hidden': 'true', texto: '×' }));
  const trocar = (...filhos) => painel.replaceChildren(...filhos.flat().filter(Boolean));
  const titulo = (t) => el('h2', { id: 'tut-titulo', class: 'tut-titulo', tabindex: '-1', texto: t });

  function telaBoasVindas() {
    painel.className = 'tut-painel is-centro';
    trocar(
      el('div', { class: 'tut-cabeca' }, el('p', { class: 'tut-kicker', texto: 'Tutorial do laboratório' }), fechar()),
      titulo(R.nome),
      el('p', { id: 'tut-texto', class: 'tut-texto', texto: R.resumo }),
      el('p', { class: 'tut-texto tut-suave', texto: `Em ${R.passos.length} passos curtos você conhece os principais controles, usando o próprio laboratório. Dá para sair a qualquer momento pelo X.` }),
      el('div', { class: 'tut-botoes' },
        el('button', { type: 'button', class: 'tut-btn tut-btn-primario', onclick: () => mostrarPasso(0), texto: 'Começar tutorial' }),
        el('button', { type: 'button', class: 'tut-btn', onclick: () => fecharTutorial(), texto: 'Explorar sozinho' })),
      caixaNunca());
  }

  function telaConclusao() {
    mudarPref({ concluido: true });
    painel.className = 'tut-painel is-centro';
    trocar(
      el('div', { class: 'tut-cabeca' }, el('p', { class: 'tut-kicker', texto: `Tutorial concluído · ${R.passos.length} de ${R.passos.length} passos` }), fechar()),
      el('p', { class: 'tut-selo', 'aria-hidden': 'true', texto: '✓' }),
      titulo('Parabéns! Você concluiu o tutorial.'),
      el('p', { id: 'tut-texto', class: 'tut-texto', texto: R.conclusao || 'Agora você já conhece os principais controles deste laboratório. Explore, experimente e descubra novos fenômenos!' }),
      el('div', { class: 'tut-progresso', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(R.passos.length), 'aria-valuenow': String(R.passos.length), 'aria-label': 'Progresso do tutorial' }, el('span', { style: 'width:100%' })),
      el('div', { class: 'tut-botoes' },
        el('button', { type: 'button', class: 'tut-btn tut-btn-primario', onclick: () => fecharTutorial(), texto: 'Começar a experimentar' }),
        el('button', { type: 'button', class: 'tut-btn', onclick: () => mostrarPasso(0), texto: 'Refazer tutorial' })),
      caixaNunca());
  }

  function telaPasso() {
    const p = passo(), n = R.passos.length, feito = st.feitos.has(st.i), pratico = Boolean(p.acao);
    const alvo = achar(p.alvo || p.acao?.alvo);
    painel.className = 'tut-painel';
    const estado = el('p', { class: `tut-estado${feito ? ' is-feito' : ''}`, role: 'status' });
    if (pratico) estado.textContent = feito ? `✓ Feito! ${p.feito}` : `Sua vez: ${p.acao.pedido || 'faça a ação no laboratório.'}`;
    const aviso = (p.alvo || p.acao?.alvo) && !alvo ? el('p', { class: 'tut-texto tut-suave', texto: p.seNaoVisivel || 'Este controle não está visível agora (ele pode estar em outra aba, ou recolhido). Você pode pular esta etapa.' }) : null;
    const proximo = el('button', { type: 'button', class: 'tut-btn tut-btn-primario', onclick: () => avancar(), texto: st.i === n - 1 ? 'Concluir' : 'Próximo' });
    if (pratico && !feito) { proximo.disabled = true; proximo.title = 'Faça a atividade ou use "Pular etapa".'; }
    trocar(
      el('div', { class: 'tut-cabeca' }, el('p', { class: 'tut-kicker', texto: `Passo ${st.i + 1} de ${n}` }), fechar()),
      el('div', { class: 'tut-progresso', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(n), 'aria-valuenow': String(st.i + 1), 'aria-label': `Passo ${st.i + 1} de ${n}` },
        el('span', { style: `width:${((st.i + 1) / n * 100).toFixed(1)}%` })),
      titulo(p.titulo),
      el('p', { id: 'tut-texto', class: 'tut-texto', texto: p.texto }),
      aviso, pratico ? estado : null,
      el('div', { class: 'tut-botoes' },
        el('button', { type: 'button', class: 'tut-btn', disabled: st.i === 0, onclick: () => mostrarPasso(st.i - 1), texto: 'Anterior' }),
        pratico && !feito ? el('button', { type: 'button', class: 'tut-btn tut-btn-discreto', onclick: () => avancar(true), texto: 'Pular etapa' }) : null,
        proximo),
      el('div', { class: 'tut-rodape' }, caixaNunca(), caixaCalmo()));
  }

  /* ---------- detecção das ações ---------- */
  function desligarEscuta() { st.limpar.forEach((f) => f()); st.limpar = []; clearInterval(st.sondagem); st.sondagem = 0; }
  function concluirAcao() {
    if (st.feitos.has(st.i)) return;
    st.feitos.add(st.i);
    desligarEscuta();
    const p = passo();
    // atualiza só o estado e os botões, sem roubar o foco de quem está mexendo no controle
    const est = painel.querySelector('.tut-estado');
    if (est) { est.classList.add('is-feito'); est.textContent = `✓ Feito! ${p.feito}`; }
    const prox = [...painel.querySelectorAll('.tut-btn-primario')].at(-1);
    if (prox) { prox.disabled = false; prox.removeAttribute('title'); }
    painel.querySelector('.tut-btn-discreto')?.remove();
    anuncio.textContent = `Feito! ${p.feito}`;
  }
  function escutar() {
    desligarEscuta();
    const p = passo(), a = p.acao;
    if (!a || st.feitos.has(st.i)) return;
    const sel = a.alvo || p.alvo;
    const ouvir = (tipo, f, opc = true) => { document.addEventListener(tipo, f, opc); st.limpar.push(() => document.removeEventListener(tipo, f, opc)); };
    const noAlvo = (e) => e.target instanceof Element && e.target.closest(sel) && !e.target.closest('.tut-raiz');
    if (a.tipo === 'clique') ouvir('click', (e) => { if (noAlvo(e)) setTimeout(concluirAcao, 0); });
    else if (a.tipo === 'mudar') { const f = (e) => { if (noAlvo(e)) concluirAcao(); }; ouvir('input', f); ouvir('change', f); }
    else if (a.tipo === 'roda') ouvir('wheel', (e) => { if (noAlvo(e)) concluirAcao(); }, { capture: true, passive: true });
    else if (a.tipo === 'arrastar') {
      let ini = null;
      ouvir('pointerdown', (e) => { ini = noAlvo(e) ? [e.clientX, e.clientY] : null; });
      ouvir('pointermove', (e) => { if (ini && Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) > 12) ini.movido = true; });
      ouvir('pointerup', () => { if (ini?.movido) setTimeout(concluirAcao, 0); ini = null; });
      if (a.teclado) ouvir('keydown', (e) => { if (noAlvo(e) && a.teclado.includes(e.key)) concluirAcao(); });
    }
    if (a.tipo === 'condicao' || a.condicao) {
      let base;
      try { base = a.antes?.(); } catch { base = undefined; }
      st.sondagem = setInterval(() => { let ok = false; try { ok = Boolean(a.condicao(base)); } catch { ok = false; } if (ok) concluirAcao(); }, 300);
    }
  }

  /* ---------- posição do destaque e do painel ---------- */
  let ultimo = '';
  function aplicarCalmo() { raiz.classList.toggle('is-calmo', calmo()); }
  function posicionar(forcar = false) {
    if (!st.aberto) return;
    const vw = innerWidth, vh = innerHeight, celular = vw < 640;
    const p = st.tela === 'passo' ? passo() : null;
    const alvo = p ? achar(p.alvo || p.acao?.alvo) : null;
    const r = alvo?.getBoundingClientRect();
    const pr = painel.getBoundingClientRect();
    const assinatura = [vw, vh, st.tela, st.i, r && [r.left, r.top, r.width, r.height].map(Math.round).join(','), Math.round(pr.height), raiz.className].join('|');
    if (!forcar && assinatura === ultimo) return;
    ultimo = assinatura;
    veu.hidden = Boolean(r) || st.tela === 'passo';
    foco.hidden = !r; seta.hidden = true;
    if (r) {
      const m = 6;
      Object.assign(foco.style, { left: `${r.left - m}px`, top: `${r.top - m}px`, width: `${r.width + 2 * m}px`, height: `${r.height + 2 * m}px` });
    }
    if (st.tela !== 'passo' || painel.classList.contains('is-centro')) { painel.style.left = ''; painel.style.top = ''; return; }
    painel.classList.toggle('is-base', celular);
    if (celular) { painel.style.left = ''; painel.style.top = ''; return; }
    const w = pr.width, h = pr.height, gap = 16;
    const prender = (x, y) => [Math.max(8, Math.min(vw - w - 8, x)), Math.max(8, Math.min(vh - h - 8, y))];
    const cobre = (x, y) => r && x < r.right + 6 && x + w > r.left - 6 && y < r.bottom + 6 && y + h > r.top - 6;
    let top, left, lado = null;
    if (!r) { [left, top] = prender(vw - w - 20, vh - h - 20); }
    else {
      // o painel nunca cobre o controle destacado: tenta abaixo, acima, à direita e à esquerda; senão, o canto mais longe
      const cx = r.left + r.width / 2 - w / 2, cy = r.top + r.height / 2 - h / 2;
      const opcoes = [[cx, r.bottom + gap, 'cima'], [cx, r.top - gap - h, 'baixo'], [r.right + gap, cy, 'esquerda'], [r.left - gap - w, cy, 'direita']];
      const boa = opcoes.map(([x, y, l]) => [...prender(x, y), l]).find(([x, y]) => !cobre(x, y));
      if (boa) [left, top, lado] = boa;
      else {
        const cantos = [[8, 8], [vw - w - 8, 8], [8, vh - h - 8], [vw - w - 8, vh - h - 8]];
        const dist = ([x, y]) => Math.hypot(x + w / 2 - (r.left + r.width / 2), y + h / 2 - (r.top + r.height / 2));
        const grande = r.width * r.height > vw * vh * 0.4; // alvo enorme (a cena): canto de baixo à direita, longe do menu de painéis
        [left, top] = prender(...(grande ? cantos[3] : cantos.sort((p1, p2) => dist(p2) - dist(p1))[0]));
      }
    }
    painel.style.left = `${left}px`; painel.style.top = `${top}px`;
    if (r && lado) {
      seta.hidden = false; seta.dataset.lado = lado;
      const sx = lado === 'cima' || lado === 'baixo' ? Math.max(left + 16, Math.min(left + w - 16, r.left + r.width / 2)) : (lado === 'esquerda' ? left : left + w);
      const sy = lado === 'cima' ? top : lado === 'baixo' ? top + h : Math.max(top + 16, Math.min(top + h - 16, r.top + r.height / 2));
      seta.style.left = `${sx}px`; seta.style.top = `${sy}px`;
    }
  }
  function laco() { if (!st.aberto) return; posicionar(); st.quadro = requestAnimationFrame(laco); }

  /* ---------- navegação entre telas ---------- */
  function focarTitulo() { requestAnimationFrame(() => painel.querySelector('.tut-titulo')?.focus({ preventScroll: true })); }
  function mostrarPasso(i) {
    if (i < 0 || i >= R.passos.length) return;
    if (i === 0 && st.tela !== 'passo') st.feitos.clear();
    st.tela = 'passo'; st.i = i;
    // controle guardado num painel retrátil (paineis/paineis.js): abre a categoria e a seção certas
    const selPasso = R.passos[i].alvo || R.passos[i].acao?.alvo, P = window.__paineisBNs;
    if (selPasso && !achar(selPasso) && P?.revelar) { for (const n of document.querySelectorAll(selPasso)) if (P.revelar(n)) break; }
    else if (selPasso && P?.restaurar && !achar(selPasso)?.closest('.pnl-painel')) P.restaurar(st.paineis); // controle fora dos painéis: fecha o que o tutorial abriu
    telaPasso(); escutar();
    const p = passo(), alvo = achar(p.alvo || p.acao?.alvo);
    if (alvo) {
      const r = alvo.getBoundingClientRect();
      const baseCel = innerWidth < 640 ? innerHeight * 0.5 : innerHeight;
      // fora da tela, sob o cabeçalho fixo ou coberto por outra camada da página: rola até o controle aparecer
      const meio = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 20));
      const coberto = meio && !alvo.contains(meio) && !meio.contains(alvo) && !raiz.contains(meio);
      if (r.top < 70 || r.bottom > baseCel - 10 || coberto) alvo.scrollIntoView({ block: innerWidth < 640 ? 'start' : 'center', behavior: calmo() ? 'auto' : 'smooth' });
    }
    anuncio.textContent = `Passo ${i + 1} de ${R.passos.length}: ${p.titulo}`;
    mudarPref({ visto: true });
    posicionar(true); focarTitulo();
  }
  function avancar(pulou = false) {
    if (!pulou && passo().acao && !st.feitos.has(st.i)) return;
    if (st.i < R.passos.length - 1) mostrarPasso(st.i + 1);
    else { st.tela = 'fim'; desligarEscuta(); telaConclusao(); posicionar(true); focarTitulo(); }
  }
  function abrir(tela = 'boas-vindas', i = 0) {
    if (!st.aberto) { st.retorno = document.activeElement; st.paineis = window.__paineisBNs?.instantaneo?.(); }
    const alvoTela = document.fullscreenElement && document.fullscreenElement.tagName !== 'CANVAS' ? document.fullscreenElement : document.body;
    if (raiz.parentElement !== alvoTela) alvoTela.append(raiz);
    st.aberto = true; raiz.hidden = false; aplicarCalmo();
    botaoVer.setAttribute('aria-expanded', 'true');
    if (tela === 'boas-vindas') { st.tela = 'boas-vindas'; telaBoasVindas(); posicionar(true); focarTitulo(); }
    else { st.feitos.clear(); st.tela = 'inicio'; mostrarPasso(i); }
    cancelAnimationFrame(st.quadro); st.quadro = requestAnimationFrame(laco);
  }
  function fecharTutorial() {
    if (!st.aberto) return;
    st.aberto = false; raiz.hidden = true;
    desligarEscuta(); cancelAnimationFrame(st.quadro);
    // não deixa abertos os painéis que o próprio tutorial abriu
    try { window.__paineisBNs?.restaurar?.(st.paineis); } catch { /* sem painéis */ }
    botaoVer.setAttribute('aria-expanded', 'false');
    const volta = st.retorno && st.retorno.isConnected && st.retorno !== document.body ? st.retorno : botaoVer;
    volta.focus?.({ preventScroll: true });
  }

  /* ---------- teclado, tela cheia e acessibilidade ---------- */
  document.addEventListener('keydown', (e) => {
    if (!st.aberto || e.key !== 'Escape') return;
    if (raiz.contains(document.activeElement) || st.tela !== 'passo') { e.preventDefault(); fecharTutorial(); }
  });
  document.addEventListener('fullscreenchange', () => { if (st.aberto) { const a = document.fullscreenElement && document.fullscreenElement.tagName !== 'CANVAS' ? document.fullscreenElement : document.body; a.append(raiz); posicionar(true); } });
  new MutationObserver(() => { if (st.aberto) aplicarCalmo(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  window.__tutorialBNs = {
    roteiro: R, abrir: (tela) => abrir(tela), fechar: fecharTutorial, get aberto() { return st.aberto; }, get tela() { return st.tela; }, get passo() { return st.i; },
    preferencia: () => pref(), chave: () => chave()
  };

  /* ---------- abertura automática na entrada ---------- */
  if (deveAbrirSozinho(pref(), location.search)) {
    const tentar = (n = 0) => {
      // espera o laboratório terminar de montar e nenhum outro diálogo estar aberto
      if (document.querySelector('dialog[open]') && n < 20) { setTimeout(() => tentar(n + 1), 700); return; }
      if (!st.aberto && document.visibilityState === 'visible') abrir('boas-vindas');
      else if (!st.aberto) document.addEventListener('visibilitychange', () => { if (!st.aberto && document.visibilityState === 'visible') abrir('boas-vindas'); }, { once: true });
    };
    const comecar = () => setTimeout(tentar, R.atraso ?? 900);
    if (document.readyState === 'complete') comecar(); else addEventListener('load', comecar, { once: true });
  }
}
