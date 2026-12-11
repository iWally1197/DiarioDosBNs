/* Diário dos BNs — biblioteca de experimentos e modo "Aprenda investigando" do Laboratório de Relatividade Geral.

   Abrir um experimento: cancela o que estiver em andamento (arraste, lançamento), esvazia o universo, monta o
   experimento (experimentos/catalogo.js), liga o instrumento no painel inferior e mostra o roteiro em três etapas
   (A. Compreender, B. Experimentar, C. Interpretar) no nível escolhido. O endereço ganha ?experimento=…&nivel=…
   para o professor compartilhar. Previsões, respostas e tarefas marcadas ficam só neste navegador. */

import { EXPERIMENTOS, NIVEIS, ETAPAS, experimentoPorId, parametrosIniciais, porTema } from '../experimentos/catalogo.js';
import { SELOS } from '../experimentos/comum.js';
import { textoMassa, textoDistancia } from '../nucleo/escala.js';
import { h, preencher, novoId } from './dom.js';
import { num } from './formatos.js';

const CHAVE = 'diario-bns-relatividade-aprender';
function ler() { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } }
function gravar(d) { try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch { /* sem armazenamento: segue só nesta visita */ } }

export const selo = (s) => h('span', { class: `rg-selo ${s === 'aprox' ? 'aprox' : s === 'analogia' ? 'analogia' : s === 'ilustr' ? 'ilustr' : s === 'medida' ? 'medida' : s === 'dado' ? 'dado' : 'exata'}`, texto: SELOS[s] || s });

export function criarExperimentos(ctx) {
  const { sim } = ctx;
  const raiz = document.querySelector('#rg-aprender');
  const dialogo = document.querySelector('#rg-biblioteca');
  const listaBib = document.querySelector('#rg-biblioteca-lista');
  const salvo = ler();
  const estado = { atual: null, ex: null, nivel: NIVEIS[salvo.nivel] ? salvo.nivel : 'basico', etapa: 'compreender', valores: {}, iniciais: [], ultimoResultado: '', aviso: '' };
  const dados = { previsoes: salvo.previsoes || {}, respostas: salvo.respostas || {}, tarefas: salvo.tarefas || {}, nivel: estado.nivel };
  const salvar = () => gravar(dados);

  /* ---------- contexto do experimento ---------- */
  function criarEx() {
    return {
      sim, registro: ctx.registro, estado: {},
      param: (id) => estado.valores[id],
      definirParam: (id, v) => { estado.valores[id] = v; },
      regiao: (id) => ctx.definirRegiao(id),
      modelo: (m) => ctx.definirModelo(m),
      malha: (m) => ctx.definirMalha(m),
      vista: (n) => { if (ctx.cena) { ctx.cena.camera.enquadrarTudo(); if (n !== 'tudo') ctx.cena.camera.vista(n); ctx.acordar(); } },
      focar: (id) => ctx.focar(id),
      selecionar: (id) => ctx.selecionar(id),
      toast: (t, tipo) => ctx.toast(t, tipo),
      acordar: () => ctx.acordar(),
      irParaConstrutor: () => mostrarAba('construtor')
    };
  }

  function montar() {
    const e = estado.atual;
    ctx.cancelarInteracoes();
    sim.limpar(); ctx.registro.limpar();
    ctx.ui.selecionado = null; ctx.ui.cenario = [];
    estado.ex = criarEx();
    estado.aviso = '';
    try { e.montar(estado.ex); } catch (erro) { estado.aviso = erro.message; console.warn('[relatividade] experimento', e.id, erro); }
    estado.iniciais = sim.mundo.lista().map((c) => ({ nome: c.nome, m: c.m, R: c.R, x: c.x.slice(), v: Math.hypot(...c.v), chi: c.chi }));
    ctx.aoMontarExperimento?.(e, estado.ex);
    ctx.refrescar(); ctx.acordar();
  }

  function abrir(id, { nivel = null, etapa = 'compreender', parametros = null } = {}) {
    const e = experimentoPorId(id);
    if (!e) return false;
    const daBiblioteca = Boolean(dialogo?.open);
    if (daBiblioteca) dialogo.close();
    estado.atual = e;
    if (nivel && NIVEIS[nivel]) { estado.nivel = nivel; dados.nivel = nivel; salvar(); }
    estado.etapa = etapa;
    estado.valores = { ...parametrosIniciais(e), ...(parametros || {}) };
    montar();
    render();
    mostrarAba('experimento');
    atualizarEndereco();
    ctx.dock?.definirExperimento(e, estado.ex);
    // quem escolheu na biblioteca (teclado ou leitor de tela) continua no experimento, não no botão que abriu o diálogo
    if (daBiblioteca) raiz.querySelector('.rg-exp-titulo')?.focus();
    return true;
  }
  function recomecar() { if (!estado.atual) return; montar(); render(); ctx.dock?.definirExperimento(estado.atual, estado.ex); ctx.toast('Experimento recomeçado.'); }
  function sair() {
    estado.atual = null; estado.ex = null;
    ctx.dock?.definirExperimento(null, null);
    render(); atualizarEndereco();
  }

  function atualizarEndereco() {
    try {
      const u = new URL(location.href);
      if (estado.atual) { u.searchParams.set('experimento', estado.atual.id); u.searchParams.set('nivel', estado.nivel); }
      else { u.searchParams.delete('experimento'); u.searchParams.delete('nivel'); }
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch { /* ambiente sem history */ }
  }

  /* ---------- abas do painel esquerdo ---------- */
  function mostrarAba(nome) {
    document.querySelectorAll('[data-aba-esq]').forEach((b) => {
      const ativo = b.dataset.abaEsq === nome;
      b.setAttribute('aria-selected', String(ativo)); b.tabIndex = ativo ? 0 : -1;
      const p = document.getElementById(b.getAttribute('aria-controls'));
      if (p) p.hidden = !ativo;
    });
    document.querySelector('#rg-abrir-aprender')?.setAttribute('aria-pressed', String(nome === 'experimento'));
  }

  /* ---------- biblioteca ---------- */
  function montarBiblioteca() {
    if (!listaBib) return;
    preencher(listaBib, porTema().map(([tema, lista]) => h('section', { class: 'rg-bib-tema' },
      h('h3', { texto: tema }),
      h('ul', { class: 'rg-bib-lista' }, lista.map((e) => h('li', { class: 'rg-bib-item' },
        h('span', { class: 'rg-bib-num', 'aria-hidden': 'true', texto: String(e.numero) }),
        h('div', {},
          h('button', { type: 'button', class: 'rg-link rg-bib-abrir', onclick: () => abrir(e.id), texto: `${e.numero}. ${e.titulo}` }),
          h('p', { class: 'rg-bib-resumo', texto: e.resumo }),
          h('p', { class: 'rg-bib-meta' }, selo(e.modelo.selo), ` ${e.tempo}`))))))));
  }
  function abrirBiblioteca() {
    montarBiblioteca();
    if (dialogo?.showModal) dialogo.showModal(); else if (dialogo) dialogo.setAttribute('open', '');
    dialogo?.querySelector('.rg-bib-abrir')?.focus();
  }

  /* ---------- painel "Aprenda investigando" ---------- */
  function seletorNivel() {
    const nome = novoId('nivel');
    return h('fieldset', { class: 'rg-nivel' }, h('legend', { texto: 'Nível' }),
      Object.entries(NIVEIS).map(([k, t]) => h('label', { class: 'rg-nivel-op' },
        h('input', { type: 'radio', name: nome, value: k, checked: estado.nivel === k, onchange: () => { estado.nivel = k; dados.nivel = k; salvar(); atualizarEndereco(); render(); } }), t)));
  }
  function abasEtapa() {
    return h('div', { class: 'rg-abas rg-etapas', role: 'tablist', 'aria-label': 'Etapas do roteiro' },
      Object.entries(ETAPAS).map(([k, t]) => h('button', {
        type: 'button', role: 'tab', id: `rg-etapa-${k}`, 'aria-controls': 'rg-exp-etapa', 'aria-selected': String(estado.etapa === k), tabindex: estado.etapa === k ? 0 : -1,
        onclick: () => { estado.etapa = k; render(); document.getElementById(`rg-etapa-${k}`)?.focus(); },
        onkeydown: (ev) => {
          const ks = Object.keys(ETAPAS), i = ks.indexOf(k), d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
          if (d) { ev.preventDefault(); estado.etapa = ks[(i + d + ks.length) % ks.length]; render(); document.getElementById(`rg-etapa-${estado.etapa}`)?.focus(); }
        },
        texto: t
      })));
  }
  const proxima = (etapa, texto) => h('button', { type: 'button', class: 'rg-btn rg-btn-largo', onclick: () => { estado.etapa = etapa; render(); raiz.querySelector('.rg-exp-etapa h3')?.focus(); }, texto });

  function compreender(e) {
    return [
      h('h3', { tabindex: '-1', texto: 'Objetivo' }), h('p', { texto: e.objetivo }),
      e.compreender[estado.nivel].map((t) => h('p', { class: 'rg-texto', rico: t })),
      h('p', { class: 'rg-modelo' }, h('b', { texto: 'Modelo usado: ' }), selo(e.modelo.selo), ' ', e.modelo.texto),
      proxima('experimentar', 'Ir para B. Experimentar →')
    ];
  }

  function controle(c) {
    const id = novoId('ctl'), saida = h('output', { for: id, class: 'rg-unidade' });
    const valor = estado.valores[c.id];
    const fmt = (v) => (c.formatar ? c.formatar(v) : String(v));
    if (c.tipo === 'select') {
      const opcoes = typeof c.opcoes === 'function' ? c.opcoes(estado.ex) : c.opcoes;
      return h('label', { class: 'rg-campo', for: id }, c.rotulo,
        h('select', { id, onchange: (ev) => mudar(c, ev.target.value) }, opcoes.map(([v, t]) => h('option', { value: v, selected: String(v) === String(valor), texto: t }))));
    }
    const log = !!c.log, paraSlider = (v) => (log ? Math.log10(v) : v), deSlider = (s) => (log ? 10 ** s : s);
    const entrada = h('input', {
      id, type: 'range', min: paraSlider(c.min), max: paraSlider(c.max), step: log ? 0.001 : (c.passo || 'any'), value: paraSlider(valor),
      'aria-valuetext': fmt(valor),
      oninput: (ev) => { const v = deSlider(Number(ev.target.value)); saida.textContent = fmt(v); ev.target.setAttribute('aria-valuetext', fmt(v)); if (c.reinicia === false) mudar(c, v, false); },
      onchange: (ev) => mudar(c, deSlider(Number(ev.target.value)))
    });
    saida.textContent = fmt(valor);
    return h('div', { class: 'rg-campo' }, h('label', { for: id, class: 'rg-campo-linha' }, h('span', { texto: c.rotulo }), saida), entrada);
  }
  function mudar(c, v, confirmar = true) {
    const valor = c.tipo === 'range' ? Number(v) : v;
    estado.valores[c.id] = valor;
    if (c.reinicia === false) {
      c.aplicar?.(estado.ex, valor);
      if (confirmar) { atualizarResultados(true); ctx.dock?.atualizarAgora(); ctx.acordar(); }
      else { atualizarResultados(true); ctx.dock?.atualizarAgora(); }
      return;
    }
    if (!confirmar) return;
    montar();
    ctx.dock?.definirExperimento(estado.atual, estado.ex);
    render();
    raiz.querySelector(`[data-controle="${c.id}"] input, [data-controle="${c.id}"] select`)?.focus();
  }

  function previsao(e) {
    const p = e.previsao, nome = novoId('prev'), feita = dados.previsoes[e.id];
    const msg = h('p', { class: 'rg-aviso', role: 'status' });
    const comparar = h('button', { type: 'button', class: 'rg-btn', hidden: feita == null, onclick: () => {
      const acertou = dados.previsoes[e.id] === p.certa;
      msg.classList.toggle('is-ok', acertou);
      msg.textContent = `${acertou ? 'Sua previsão se confirmou.' : `A resposta era: ${p.opcoes[p.certa]}.`} ${p.explicacao}`;
    }, texto: 'Comparar com o resultado' });
    const grupo = h('fieldset', { class: 'rg-previsao' }, h('legend', { texto: p.pergunta }),
      p.opcoes.map((t, i) => h('label', { class: 'rg-check' }, h('input', { type: 'radio', name: nome, value: String(i), checked: feita === i, disabled: feita != null }), t)));
    const registrar = h('button', { type: 'button', class: 'rg-btn rg-btn-primario', hidden: feita != null, onclick: () => {
      const marcado = grupo.querySelector('input:checked');
      if (!marcado) { msg.classList.remove('is-ok'); msg.textContent = 'Escolha uma opção antes de registrar.'; return; }
      dados.previsoes[e.id] = Number(marcado.value); salvar();
      grupo.querySelectorAll('input').forEach((x) => { x.disabled = true; });
      registrar.hidden = true; comparar.hidden = false; refazer.hidden = false;
      msg.classList.add('is-ok'); msg.textContent = 'Previsão registrada. Agora rode o experimento (▶) e observe.';
    }, texto: 'Registrar previsão' });
    const refazer = h('button', { type: 'button', class: 'rg-link', hidden: feita == null, onclick: () => { delete dados.previsoes[e.id]; salvar(); render(); }, texto: 'Refazer a previsão' });
    return [h('h3', { tabindex: '-1', texto: '1. Preveja' }), grupo, h('div', { class: 'rg-botoes' }, registrar, comparar, refazer), msg];
  }

  function tarefas(e) {
    const lista = e.tarefas[estado.nivel], feitas = new Set(dados.tarefas[`${e.id}:${estado.nivel}`] || []);
    return [h('h3', { texto: '3. Investigue' }), h('ul', { class: 'rg-tarefas' }, lista.map((t, i) => h('li', {},
      h('label', { class: 'rg-check' }, h('input', { type: 'checkbox', checked: feitas.has(i), onchange: (ev) => {
        if (ev.target.checked) feitas.add(i); else feitas.delete(i);
        dados.tarefas[`${e.id}:${estado.nivel}`] = [...feitas]; salvar();
      } }), t))))];
  }

  function iniciais() {
    if (!estado.iniciais.length) return null;
    return h('details', { class: 'rg-iniciais' }, h('summary', { texto: 'Parâmetros iniciais do universo' }),
      h('ul', {}, estado.iniciais.map((c) => h('li', { texto: `${c.nome}: ${textoMassa(c.m)}${c.R ? `, raio ${textoDistancia(c.R)}` : ''}${c.chi ? `, spin ${num(c.chi, 3)}` : ''}; a ${textoDistancia(Math.hypot(...c.x))} da origem; ${c.v > 0 ? `${num(c.v / 1e3, 4)} km/s` : 'parado'}.` }))));
  }

  const tabelaResultados = h('table', { class: 'rg-tabela rg-resultados' });
  const resultadosVivos = h('div', { 'aria-live': 'polite', class: 'rg-resultados-vivos' }, tabelaResultados);
  function atualizarResultados(forcar = false) {
    const e = estado.atual;
    if (!e || !estado.ex) return;
    let linhas;
    try { linhas = e.resultados(estado.ex); } catch (erro) { linhas = [{ rotulo: 'Erro no cálculo', valor: erro.message, selo: 'exata' }]; }
    const chave = JSON.stringify(linhas);
    if (!forcar && chave === estado.ultimoResultado) return;
    estado.ultimoResultado = chave;
    preencher(tabelaResultados, h('caption', { class: 'rg-sr', texto: `Resultados do experimento ${e.numero}` }),
      h('tbody', {}, linhas.map((l) => h('tr', {},
        h('th', { scope: 'row' }, l.rotulo, l.nota ? h('small', { class: 'rg-nota-linha', texto: l.nota }) : null),
        h('td', {}, l.valor, ' ', selo(l.selo))))));
  }

  function experimentar(e) {
    const msgAcao = h('p', { class: 'rg-aviso is-ok', role: 'status' });
    estado.ultimoResultado = '';
    atualizarResultados(true);
    return [
      estado.aviso ? h('p', { class: 'rg-aviso', role: 'alert', texto: estado.aviso }) : null,
      previsao(e),
      e.controles?.length || e.acoes?.length ? h('h3', { texto: '2. Ajuste e observe' }) : null,
      h('p', { class: 'rg-dica', texto: 'Mude uma coisa de cada vez. Aperte ▶ na barra de baixo para rodar; "Recomeçar experimento" volta ao início.' }),
      (e.controles || []).map((c) => h('div', { dataset: { controle: c.id } }, controle(c))),
      e.acoes?.length ? h('div', { class: 'rg-botoes' }, e.acoes.map((a) => h('button', { type: 'button', class: 'rg-btn', onclick: () => {
        const antes = sim.sondas.length;
        try {
          msgAcao.classList.add('is-ok');
          msgAcao.textContent = a.executar(estado.ex) + (sim.sondas.length !== antes && !sim.rodando ? ' Aperte ▶ para ver a trajetória.' : '');
        } catch (erro) { msgAcao.classList.remove('is-ok'); msgAcao.textContent = erro.message; }
        atualizarResultados(true); ctx.dock?.atualizarAgora(); ctx.acordar();
      }, texto: a.rotulo }))) : null,
      msgAcao,
      e.instrumento ? h('button', { type: 'button', class: 'rg-btn', onclick: () => ctx.dock?.abrir('instrumento'), texto: 'Abrir o instrumento deste experimento ▾' }) : null,
      tarefas(e),
      h('h3', { texto: 'Resultados' }), resultadosVivos,
      iniciais(),
      proxima('interpretar', 'Ir para C. Interpretar →')
    ];
  }

  function interpretar(e) {
    const chave = `${e.id}:${estado.nivel}`, resp = dados.respostas[chave] || {};
    const perguntas = e.perguntas[estado.nivel].map((q, i) => {
      const id = novoId('resp'), pista = h('p', { class: 'rg-pista', hidden: true, texto: `Pista: ${q.pista}` }), expl = h('p', { class: 'rg-explicacao', hidden: true, texto: q.resposta });
      return h('div', { class: 'rg-pergunta' },
        h('p', { class: 'rg-texto', rico: q.pergunta }),
        h('label', { for: id, class: 'rg-sr', texto: 'Sua resposta' }),
        h('textarea', { id, rows: 3, placeholder: 'Escreva sua resposta antes de ver a explicação.', value: resp[i] || '', oninput: (ev) => { resp[i] = ev.target.value; dados.respostas[chave] = resp; salvar(); } }),
        h('div', { class: 'rg-botoes' },
          h('button', { type: 'button', class: 'rg-btn', 'aria-expanded': 'false', onclick: (ev) => { pista.hidden = !pista.hidden; ev.target.setAttribute('aria-expanded', String(!pista.hidden)); }, texto: 'Ver pista' }),
          h('button', { type: 'button', class: 'rg-btn', 'aria-expanded': 'false', onclick: (ev) => { expl.hidden = !expl.hidden; ev.target.setAttribute('aria-expanded', String(!expl.hidden)); }, texto: 'Comparar com a explicação' })),
        pista, expl);
    });
    const fb = h('p', { class: 'rg-aviso', role: 'status' });
    return [
      h('h3', { tabindex: '-1', texto: 'Perguntas' }), perguntas,
      h('h3', { texto: 'Desafio' }), h('p', { texto: e.desafio.texto }), h('p', { class: 'rg-dica' }, h('b', { texto: 'Meta: ' }), e.desafio.meta),
      h('button', { type: 'button', class: 'rg-btn rg-btn-primario', onclick: () => {
        let r;
        try { r = e.desafio.conferir(estado.ex); } catch (erro) { r = { ok: false, mensagem: erro.message }; }
        fb.classList.toggle('is-ok', r.ok); fb.textContent = r.mensagem;
      }, texto: 'Conferir o desafio' }), fb,
      h('details', { class: 'rg-professor' }, h('summary', { texto: 'Para o professor' }),
        h('p', {}, h('b', { texto: 'Objetivo: ' }), e.objetivo),
        h('p', {}, h('b', { texto: 'Tempo estimado: ' }), e.tempo),
        h('p', {}, h('b', { texto: 'Sugestão e limitações: ' }), e.professor),
        h('p', {}, h('b', { texto: 'Endereço direto: ' }), `${location.origin}${location.pathname}?experimento=${e.id}&nivel=${estado.nivel}`))
    ];
  }

  function vazio() {
    return [
      h('h2', { class: 'rg-exp-titulo', texto: 'Aprenda investigando' }),
      h('p', { class: 'rg-dica', texto: 'Escolha um dos 15 experimentos. Cada um tem três etapas — Compreender, Experimentar e Interpretar — em três níveis: básico, intermediário e avançado.' }),
      seletorNivel(),
      h('button', { type: 'button', class: 'rg-btn rg-btn-primario rg-btn-largo', onclick: abrirBiblioteca, texto: 'Escolher um experimento' }),
      h('ol', { class: 'rg-bib-curta' }, EXPERIMENTOS.map((e) => h('li', {}, h('button', { type: 'button', class: 'rg-link', onclick: () => abrir(e.id), texto: e.titulo }))))
    ];
  }

  function render() {
    if (!raiz) return;
    const e = estado.atual;
    if (!e) { preencher(raiz, vazio()); return; }
    const conteudo = estado.etapa === 'compreender' ? compreender(e) : estado.etapa === 'experimentar' ? experimentar(e) : interpretar(e);
    preencher(raiz,
      h('p', { class: 'rg-exp-num', texto: `Experimento ${e.numero} de ${EXPERIMENTOS.length} · ${e.tema} · ${e.tempo}` }),
      h('h2', { class: 'rg-exp-titulo', tabindex: '-1', texto: e.titulo }),
      h('p', { class: 'rg-dica', texto: e.resumo }),
      seletorNivel(),
      h('div', { class: 'rg-botoes' },
        h('button', { type: 'button', class: 'rg-btn', onclick: recomecar, texto: '↺ Recomeçar experimento' }),
        h('button', { type: 'button', class: 'rg-btn', onclick: abrirBiblioteca, texto: 'Outro experimento' }),
        h('button', { type: 'button', class: 'rg-link', onclick: () => { sair(); mostrarAba('construtor'); }, texto: 'Sair para o modo livre' })),
      abasEtapa(),
      h('div', { class: 'rg-exp-etapa', id: 'rg-exp-etapa', role: 'tabpanel', 'aria-labelledby': `rg-etapa-${estado.etapa}` }, conteudo));
  }

  /* ---------- ligações ---------- */
  document.querySelectorAll('[data-aba-esq]').forEach((b) => b.addEventListener('click', () => mostrarAba(b.dataset.abaEsq)));
  document.querySelector('#rg-abas-esq')?.addEventListener('keydown', (ev) => {
    const abas = [...document.querySelectorAll('[data-aba-esq]')], i = abas.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (i < 0 || !d) return;
    ev.preventDefault(); const p = abas[(i + d + abas.length) % abas.length]; mostrarAba(p.dataset.abaEsq); p.focus();
  });
  document.querySelector('#rg-abrir-biblioteca')?.addEventListener('click', abrirBiblioteca);
  document.querySelector('#rg-abrir-aprender')?.addEventListener('click', () => {
    mostrarAba('experimento');
    if (matchMedia('(max-width: 900px)').matches) raiz?.scrollIntoView({ block: 'start' });
  });
  document.querySelector('#rg-fechar-biblioteca')?.addEventListener('click', () => dialogo?.close());
  dialogo?.addEventListener('click', (ev) => { if (ev.target === dialogo) dialogo.close(); });

  /** Mudança de parâmetro vinda de fora do painel (ex.: arrastar a fonte na bancada da lente). id = null: fim do
      arraste, sincroniza os controles na tela. */
  function mudarParametro(id, v) {
    if (id === null) { if (estado.etapa === 'experimentar') render(); return; }
    const c = estado.atual?.controles?.find((q) => q.id === id);
    if (!c) return;
    estado.valores[id] = v;
    c.aplicar?.(estado.ex, v);
    atualizarResultados(true);
  }

  render();
  return {
    abrir, recomecar, sair, render, abrirBiblioteca, mostrarAba, atualizarResultados, mudarParametro,
    get atual() { return estado.atual; }, get ex() { return estado.ex; }, get nivel() { return estado.nivel; },
    /** Linhas e marcadores extras que o experimento quer na cena (coordenadas físicas). */
    extras() { try { return estado.atual?.cena ? estado.atual.cena(estado.ex) : null; } catch { return null; } }
  };
}
