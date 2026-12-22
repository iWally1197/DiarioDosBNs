/* Diário dos BNs — Laboratório de circuitos elétricos: interface.
   circuito.js calcula, bancada.js desenha, desafios.js confere; aqui ficam o estado, os painéis e o relógio. */
import { Simulacao, FONTES, CARGAS, OHMICOS, K, associacao, avisos, medirResistencia, varrerResistencia, correnteLed, numTerminais } from './circuito.js?v=circuitos-20261222-1';
import { TIPOS, GRUPOS, CORES_FIO, CORES_LED, EXEMPLOS } from './componentes.js?v=circuitos-20261222-1';
import { criarBancada, posTerminal, s, texto } from './bancada.js?v=circuitos-20261222-1';
import { DESAFIOS, ARRANJOS, conferir } from './desafios.js?v=circuitos-20261222-1';
import { desenharGrafico } from './graficos.js?v=circuitos-20261222-1';
import { medida, num, visor } from './formato.js?v=circuitos-20261222-1';

/* cria um elemento: h('button', { class, onclick, … }, filhos…); textos entram como texto, nunca como HTML */
function h(tag, at = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.flat().filter((f) => f != null && f !== false));
  return e;
}
const TRACOS = {
  desfazer: 'M8 6 4 10l4 4M4 10h10a5 5 0 0 1 0 10h-3', refazer: 'm16 6 4 4-4 4M20 10H10a5 5 0 0 0 0 10h3', energia: 'M12 3v9M6.5 7a8 8 0 1 0 11 0', pausar: 'M9 5v14M15 5v14', tocar: 'm8 5 11 7-11 7z',
  mais: 'M12 5v14M5 12h14', menos: 'M5 12h14', enquadrar: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', som: 'M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11', limpar: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  girar: 'M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5', duplicar: 'M9 9h11v11H9zM5 15H4V4h11v1', ramo: 'M4 12h16M12 12v8', fechar: 'M6 6l12 12M18 6 6 18', recolher: 'm14 6-6 6 6 6', certo: 'm5 12.5 4.5 4.5L19 7.5', ajuda: 'M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7v.5M12 17.5h.01'
};
const icone = (k) => s('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, s('path', { d: TRACOS[k] }));
const botao = (rot, ic, fn, at = {}) => h('button', { type: 'button', class: 'bn-botao-icone', 'aria-label': rot, title: rot, onclick: fn, ...at }, icone(ic));
const ler = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };
const CH_CIRC = 'diario-bns-circuitos-bancada', CH_DES = 'diario-bns-circuitos-desafios';
const grandeza = (t, sub) => h('var', {}, t, sub ? h('sub', {}, sub) : null);

export function iniciar(raiz, { restrito = false } = {}) {
  /* ================= estado ================= */
  let circ = { comps: [], fios: [] }, prox = 1, sel = null, pontoFio = null;
  let corFio = 'vermelho', pausado = false, som = false;
  const sim = new Simulacao(circ), passado = [], futuro = [];
  let ultimaChave = null, ultimaHora = 0, avs = [], sujo = true;
  const comp = (id) => circ.comps.find((c) => c.id === id), fio = (id) => circ.fios.find((f) => f.id === id);
  const foto = () => JSON.stringify({ circ, prox });
  /* toda mudança no circuito passa por aqui: guarda o desfazer (junta as seguidas de mesma chave) e recalcula */
  function editar(fn, ch = null) {
    const agora = performance.now();
    if (!(ch && ch === ultimaChave && agora - ultimaHora < 900)) { passado.push(foto()); if (passado.length > 80) passado.shift(); }
    ultimaChave = ch; ultimaHora = agora; futuro.length = 0;
    const r = fn(); aplicar(); return r;
  }
  let salvarEm = 0;
  function aplicar({ painel = true } = {}) {
    sim.trocar(circ); sujo = true;
    if (sel && !comp(sel) && !fio(sel)) sel = null;
    bancada.sincronizar(circ, sel);
    clearTimeout(salvarEm); salvarEm = setTimeout(() => gravar(CH_CIRC, { circ, prox }), 400);
    bDesfazer.disabled = !passado.length; bRefazer.disabled = !futuro.length;
    vazio.hidden = circ.comps.length > 0;
    if (painel) montarPainel();
    atualizar(0);
  }
  const voltar = (a, b) => { if (!a.length) return; b.push(foto()); const f = JSON.parse(a.pop()); circ = f.circ; prox = Math.max(prox, f.prox); ultimaChave = null; aplicar(); };
  /* identificadores nunca se repetem na sessão: o desenho e o estado de cada componente são guardados por eles */
  function carregar(novo) { editar(() => { circ = novo.circ; prox = Math.max(prox, novo.prox); }); sim.zerar(); hist.length = 0; sel = null; aplicar(); bancada.enquadrar(); }
  function deExemplo(ex) {
    const n = {}, id = {}; let k = prox;
    const comps = ex.c.map(([ch, tipo, x, y, rot, p]) => { n[tipo] = (n[tipo] || 0) + 1; id[ch] = `c${k++}`; return { id: id[ch], tipo, n: n[tipo], x, y, rot, props: { ...TIPOS[tipo].props, ...p } }; });
    return { circ: { comps, fios: ex.f.map(([a, ta, b, tb, cor]) => ({ id: `f${k++}`, a: [id[a], ta], b: [id[b], tb], cor, trajeto: 'auto' })) }, prox: k };
  }
  const novoComp = (tipo, x, y, props = {}) => {
    let n = 1; while (circ.comps.some((c) => c.tipo === tipo && c.n === n)) n++;
    const c = { id: `c${prox++}`, tipo, n, x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10, rot: 0, props: { ...structuredClone(TIPOS[tipo].props), ...props } };
    circ.comps.push(c); return c;
  };
  const igual = (a, b) => a[0] === b[0] && a[1] === b[1];
  const novoFio = (a, b, cor = corFio) => {
    if (igual(a, b) || circ.fios.some((f) => (igual(f.a, a) && igual(f.b, b)) || (igual(f.a, b) && igual(f.b, a)))) return null;
    const f = { id: `f${prox++}`, a, b, cor, trajeto: 'auto' }; circ.fios.push(f); return f;
  };
  function adicionar(tipo, x, y) {
    if (x == null) {
      const c = bancada.centro(); x = c.x; y = c.y;
      for (let i = 0; i < 160 && !bancada.livre(x, y); i++) { const a = i * 0.9, r = 60 + i * 8; x = c.x + Math.cos(a) * r; y = c.y + Math.sin(a) * r; }
    }
    const c = editar(() => { const n = novoComp(tipo, x, y); encostar(n); sel = n.id; return n; });
    dizer(`${TIPOS[tipo].nome} ${c.n} na bancada.`);
    return c;
  }
  /* liga de verdade o que foi solto encostado: terminal com terminal, terminal em fio, ou no meio de um fio (em série) */
  function encostar(c) {
    const e = bancada.encostos(c); if (!e) return false;
    if (e.serie) { const f = fio(e.serie), p = e.primeiro; circ.fios = circ.fios.filter((g) => g !== f); novoFio(f.a, [c.id, p], f.cor); novoFio([c.id, 1 - p], f.b, f.cor); return true; }
    for (const q of e.ts) {
      if (q.term) novoFio(q.term, [c.id, q.t]);
      else if (fio(q.fio)) { const cor = fio(q.fio).cor, n = partir(q.fio, q.x, q.y); novoFio([n.id, 0], [c.id, q.t], cor); }
    }
    return true;
  }
  function remover(id) {
    if (!id) return;
    editar(() => { const c = comp(id); if (c) { circ.comps = circ.comps.filter((x) => x !== c); circ.fios = circ.fios.filter((f) => f.a[0] !== id && f.b[0] !== id); } else circ.fios = circ.fios.filter((f) => f.id !== id); sel = null; });
    dizer('Removido.');
  }
  const girar = (id) => { const c = comp(id); if (c && c.tipo !== 'no') editar(() => { c.rot = (c.rot + 90) % 360; }); };
  const duplicar = (id) => { const c = comp(id); if (c) editar(() => { const n = novoComp(c.tipo, c.x + 40, c.y + 90, structuredClone(c.props)); n.rot = c.rot; sel = n.id; }); };
  const alternar = (c) => { editar(() => { c.props.fechado = !c.props.fechado; }); dizer(`Interruptor ${c.n} ${c.props.fechado ? 'fechado' : 'aberto'}.`); };
  /* parte um fio em dois com um ponto de ligação no meio */
  function partir(id, x, y) { const f = fio(id), n = novoComp('no', x, y); circ.fios = circ.fios.filter((g) => g !== f); novoFio(f.a, [n.id, 0], f.cor); novoFio([n.id, 0], f.b, f.cor); return n; }

  /* ================= página ================= */
  const vivo = h('p', { class: 'sr-only', 'aria-live': 'polite' });
  const dizer = (t) => { vivo.textContent = t; };
  const svg = s('svg', { class: 'ce-svg', role: 'group', 'aria-label': 'Bancada de circuitos. Tab percorre os componentes e fios; setas movem; R gira; Delete remove.' });
  const vazio = h('div', { class: 'ce-vazio' }, h('strong', {}, 'Bancada vazia'), h('p', {}, 'Arraste uma pilha e uma lâmpada para cá. Depois puxe um fio de um terminal ao outro.'));
  const dicaFio = h('p', { class: 'ce-dica-fio', hidden: true }, 'Clique em outro terminal ou num fio para ligar. No vazio, cria um ponto. Esc cancela.');
  const zoomTxt = h('output', { class: 'ce-zoom-v' }, '100%');
  const bancada = criarBancada(svg, {
    corFio: () => corFio,
    vista: (z) => { zoomTxt.textContent = `${Math.round(z * 100)}%`; },
    fiando: (on) => { dicaFio.hidden = !on; },
    selecionar, clicar: (id) => { const c = comp(id); if (c?.tipo === 'interruptor') alternar(c); },
    mover: (id, x, y) => { const c = comp(id); if (ultimaChave !== `mover${id}`) passado.push(foto()); ultimaChave = `mover${id}`; ultimaHora = performance.now(); futuro.length = 0; c.x = x; c.y = y; bancada.sincronizar(circ, sel); atualizar(0); },
    fimMover: (id) => { ultimaChave = null; const c = comp(id), ligou = c && encostar(c); if (ligou) dizer('Ligado ao soltar.'); aplicar({ painel: Boolean(ligou) }); },
    ligar: (a, b) => { const f = editar(() => novoFio(a, b)); if (f) { dizer(`Fio ligado: ${bancada.descrever(a)} a ${bancada.descrever(b)}.`); } else { passado.pop(); aplicar(); } },
    ligarNoFio: (a, id, x, y) => editar(() => { const n = partir(id, x, y); novoFio(a, [n.id, 0]); }),
    ligarNoVazio: (a, x, y) => editar(() => { const n = novoComp('no', x, y); novoFio(a, [n.id, 0]); return [n.id, 0]; }),
    ramificar: (id, x, y) => { editar(() => { sel = partir(id, x, y).id; }); dizer('Ramificação criada.'); }
  });
  function selecionar(id, abrir, ponto = null) {
    pontoFio = ponto;
    if (sel === id) return;
    sel = id; bancada.sincronizar(circ, sel);
    if (abrir || id) montarPainel();
    if (id && abrir && raiz.classList.contains('sem-painel') && innerWidth > 899) recolher('painel', false);
    if (id && comp(id)?.tipo !== 'no') { alvoGraf = comp(id) ? id : alvoGraf; }
    atualizar(0);
  }

  const bDesfazer = botao('Desfazer (Ctrl+Z)', 'desfazer', () => voltar(passado, futuro), { disabled: true });
  const bRefazer = botao('Refazer (Ctrl+Y)', 'refazer', () => voltar(futuro, passado), { disabled: true });
  const bEnergia = h('button', { type: 'button', class: 'bn-botao bn-botao--secundario bn-botao--pequeno ce-energia', 'aria-pressed': 'true', onclick: () => { sim.ligada = !sim.ligada; sim.mudou(); sujo = true; bEnergia.setAttribute('aria-pressed', String(sim.ligada)); texto(bEnergia.lastChild, sim.ligada ? 'Alimentação ligada' : 'Alimentação desligada'); montarPainel(); atualizar(0); } }, icone('energia'), h('span', {}, 'Alimentação ligada'));
  const bPausa = botao('Pausar o tempo', 'pausar', () => { pausado = !pausado; bPausa.setAttribute('aria-pressed', String(pausado)); const t = pausado ? 'Continuar o tempo' : 'Pausar o tempo'; bPausa.title = t; bPausa.setAttribute('aria-label', t); bPausa.replaceChildren(icone(pausado ? 'tocar' : 'pausar')); }, { 'aria-pressed': 'false' });
  let audio = null;
  const bSom = botao('Som da campainha', 'som', () => { som = !som; bSom.setAttribute('aria-pressed', String(som)); if (som && !audio) { try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = 880; g.gain.value = 0; o.connect(g).connect(c.destination); o.start(); audio = { c, g }; } catch { audio = null; } } audio?.c.resume(); }, { 'aria-pressed': 'false' });
  const seg = (rot, ops, atual, fn) => { const g = h('div', { class: 'bn-segmentado', role: 'group', 'aria-label': rot }, ops.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === atual), onclick: (e) => { for (const b of g.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); fn(v); } }, t))); return g; };
  const liga = (rot, fn, on = false) => h('button', { type: 'button', class: 'ce-chave', 'aria-pressed': String(on), onclick: (e) => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(v)); fn(v); } }, rot);
  const selEx = h('select', { class: 'ce-select', 'aria-label': 'Abrir um exemplo pronto', onchange: () => { const e = EXEMPLOS[selEx.value]; selEx.value = ''; if (e) { carregar(deExemplo(e)); dizer(`Exemplo aberto: ${e.nome}.`); } } }, h('option', { value: '' }, 'Exemplos'), Object.entries(EXEMPLOS).map(([k, e]) => h('option', { value: k }, e.nome)));
  const barra = h('div', { class: 'ce-barra', role: 'toolbar', 'aria-label': 'Ferramentas da bancada' },
    bDesfazer, bRefazer, h('span', { class: 'ce-sep' }), bEnergia, bPausa, bSom, h('span', { class: 'ce-sep' }),
    seg('Aparência dos componentes', [['arte', 'Desenho'], ['simb', 'Símbolo']], 'arte', (v) => { bancada.aparencia(v); atualizar(0); }),
    liga('Nomes', (v) => { bancada.opcoes({ rotulos: v }); atualizar(0); }, true), liga('U e I em tudo', (v) => { bancada.opcoes({ medidas: v }); atualizar(0); }),
    h('span', { class: 'bn-espaco' }), selEx, botao('Limpar a bancada', 'limpar', () => { if (circ.comps.length) { carregar({ circ: { comps: [], fios: [] }, prox: 1 }); dizer('Bancada limpa. Use Desfazer para voltar.'); } }));
  const zooms = h('div', { class: 'ce-zoom', role: 'group', 'aria-label': 'Zoom' }, botao('Afastar', 'menos', () => bancada.zoom(1 / 1.2)), zoomTxt, botao('Aproximar', 'mais', () => bancada.zoom(1.2)), botao('Enquadrar o circuito', 'enquadrar', () => bancada.enquadrar()));

  /* biblioteca de componentes */
  const itemBib = (tipo) => {
    const d = TIPOS[tipo], mini = s('svg', { viewBox: '-62 -40 124 80', class: 'ce-mini', 'aria-hidden': 'true' }); mini.innerHTML = d.arte;
    const t = mini.querySelector('.d-valor'); if (t) t.textContent = d.valor(d.props);
    if (tipo === 'led') for (const e of mini.querySelectorAll('.d-corled')) { e.setAttribute('fill', CORES_LED.vermelho.cor); e.setAttribute('stroke', CORES_LED.vermelho.cor); }
    if (tipo === 'resistor') ['#7a4a21', '#1b1b1b', '#7a4a21'].forEach((c, i) => mini.querySelector(`.d-f${i + 1}`).setAttribute('fill', c));
    if (tipo === 'fusivel') mini.querySelector('.d-rompido').remove();
    if (tipo === 'interruptor') mini.querySelector('.d-alavanca').setAttribute('transform', 'rotate(-28 -28 0)');
    const b = h('button', { type: 'button', class: 'ce-item', 'data-tipo': tipo, title: d.dica }, mini, h('span', {}, d.rotuloMenu || d.nome));
    let fant = null, ini = null, moveu = false;
    b.addEventListener('pointerdown', (e) => { if (e.button) return; ini = e; moveu = false; b.setPointerCapture(e.pointerId); });
    b.addEventListener('pointermove', (e) => {
      if (!ini) return;
      if (!fant && Math.hypot(e.clientX - ini.clientX, e.clientY - ini.clientY) > 6) { moveu = true; fant = mini.cloneNode(true); fant.classList.add('ce-fantasma'); raiz.append(fant); }
      if (fant) { fant.style.left = `${e.clientX}px`; fant.style.top = `${e.clientY}px`; fant.classList.toggle('is-dentro', bancada.dentro(e.clientX, e.clientY)); }
    });
    const fim = (e) => { if (!ini) return; ini = null; if (fant) { fant.remove(); fant = null; if (e.type === 'pointerup' && bancada.dentro(e.clientX, e.clientY)) { const p = bancada.paraMundo(e.clientX, e.clientY); adicionar(tipo, p.x, p.y); } } };
    b.addEventListener('pointerup', fim); b.addEventListener('pointercancel', fim);
    b.addEventListener('click', () => { if (moveu) { moveu = false; return; } adicionar(tipo); });
    return b;
  };
  const coresFio = h('div', { class: 'ce-cores', role: 'group', 'aria-label': 'Cor dos próximos fios' }, Object.entries(CORES_FIO).map(([k, [n, c]]) => h('button', { type: 'button', class: 'ce-cor', style: `--cor:${c}`, 'aria-pressed': String(k === corFio), 'aria-label': `Fio ${n.toLowerCase()}`, title: n, onclick: (e) => { corFio = k; for (const b of coresFio.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } })));
  const bib = h('aside', { class: 'ce-bib', id: 'ce-bib', 'aria-label': 'Componentes' }, GRUPOS.map((g) => h('section', {}, h('h2', {}, g.nome), g.nome === 'Conexões' ? [h('p', { class: 'ce-ajuda' }, 'Puxe o fio de um terminal. Cor dos próximos fios:'), coresFio] : null, h('div', { class: 'ce-itens' }, g.tipos.map(itemBib)))));
  const painel = h('aside', { class: 'ce-painel', id: 'ce-painel', 'aria-label': 'Propriedades' });
  const faixa = h('section', { class: 'ce-faixa', 'aria-label': 'Desafio em andamento', hidden: true });
  const recBib = h('button', { type: 'button', class: 'ce-rec ce-rec-e', 'aria-expanded': 'true', 'aria-controls': 'ce-bib', 'aria-label': 'Recolher ou abrir os componentes', title: 'Componentes', onclick: () => recolher('bib') }, icone('recolher'));
  const recPainel = h('button', { type: 'button', class: 'ce-rec ce-rec-d', 'aria-expanded': 'true', 'aria-controls': 'ce-painel', 'aria-label': 'Recolher ou abrir as propriedades', title: 'Propriedades', onclick: () => recolher('painel') }, icone('recolher'));
  function recolher(q, v = !raiz.classList.contains(`sem-${q}`)) { raiz.classList.toggle(`sem-${q}`, v); (q === 'bib' ? recBib : recPainel).setAttribute('aria-expanded', String(!v)); }
  const palco = h('div', { class: 'ce-palco' }, svg, vazio, dicaFio, zooms, recBib, recPainel);

  /* abas de baixo */
  const abaDes = h('div', { role: 'tabpanel', id: 'ce-ab-des', 'aria-labelledby': 'ce-t-des' }), abaAn = h('div', { role: 'tabpanel', id: 'ce-ab-an', 'aria-labelledby': 'ce-t-an', hidden: true }), abaMod = h('div', { role: 'tabpanel', id: 'ce-ab-mod', 'aria-labelledby': 'ce-t-mod', hidden: true });
  const abas = h('div', { class: 'bn-abas', role: 'tablist', 'aria-label': 'Aprender e analisar' });
  let aba = 'des';
  const trocarAba = (k, foco) => { aba = k; for (const b of abas.children) { const on = b.dataset.k === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && foco) b.focus(); } abaDes.hidden = k !== 'des'; abaAn.hidden = k !== 'an'; abaMod.hidden = k !== 'mod'; if (k === 'an') { sujoGraf = true; desenharAnalise(true); } };
  const listaAbas = [['des', 'Desafios'], ['an', 'Análise'], ['mod', 'Sobre o modelo']];
  listaAbas.forEach(([k, t], i) => abas.append(h('button', { type: 'button', role: 'tab', id: `ce-t-${k}`, 'data-k': k, 'aria-controls': `ce-ab-${k}`, 'aria-selected': String(!i), tabindex: i ? '-1' : '0', onclick: () => trocarAba(k), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); trocarAba(listaAbas[(i + d + 3) % 3][0], true); } } }, t)));

  raiz.replaceChildren(
    h('header', { class: 'ce-topo' }, h('div', {}, h('span', { class: 'bn-area bn-area--fisica' }, 'Física · Eletrodinâmica'), h('h1', {}, 'Circuitos elétricos')), h('p', {}, 'Monte um circuito, ligue a alimentação e meça o que acontece.'), restrito ? h('span', { class: 'bn-etiqueta bn-etiqueta--aviso' }, 'Só administradores veem esta página') : null),
    faixa, h('div', { class: 'ce-lab' }, barra, h('div', { class: 'ce-area' }, bib, palco, painel)), h('section', { class: 'ce-baixo' }, abas, abaDes, abaAn, abaMod), vivo);

  /* ================= painel de propriedades ================= */
  let vivos = [];                      // funções que atualizam as leituras do painel
  const leitura = (rot, fn) => { const dd = h('dd', {}, '—'); vivos.push(() => texto(dd, fn())); return h('div', {}, h('dt', {}, rot), dd); };
  function campo(c, f) {
    if (f.tipo === 'sel') {
      return h('div', { class: 'bn-campo' }, h('span', { class: 'bn-campo-rotulo' }, f.rotulo),
        f.op.length <= 3 && f.k !== 'cor' ? seg(f.rotulo, f.op.map(([v, t]) => [v, t]), c.props[f.k], (v) => editar(() => { c.props[f.k] = v; }))
          : h('select', { 'aria-label': f.rotulo, onchange: (e) => editar(() => { c.props[f.k] = e.target.value; if (f.k === 'cor') c.props.Vf = CORES_LED[e.target.value].Vf; }) }, f.op.map(([v, t]) => h('option', { value: v, selected: v === c.props[f.k] }, t))));
    }
    const esc = f.esc || 1, id = `ce-c-${c.id}-${f.k}`;
    const paraBarra = (v) => (f.log ? 1000 * Math.log(v / f.min) / Math.log(f.max / f.min) : v), daBarra = (b) => { if (!f.log) return b; const v = f.min * (f.max / f.min) ** (b / 1000), p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.max(f.min, Math.min(f.max, Math.round(v / p) * p)); };
    const n = h('input', { type: 'number', id, min: String(f.min), max: String(f.max), step: 'any', inputmode: 'decimal' }), r = h('input', { type: 'range', min: String(f.log ? 0 : f.min), max: String(f.log ? 1000 : f.max), step: String(f.log ? 1 : f.passo), 'aria-label': `${f.rotulo} (${f.un})` });
    const v0 = () => Number((c.props[f.k] / esc).toPrecision(6));
    const mostra = () => { n.value = String(v0()); r.value = String(paraBarra(v0())); r.setAttribute('aria-valuetext', `${num(v0())} ${f.un}`); };
    const poe = (v) => { if (!Number.isFinite(v)) return mostra(); v = Math.max(f.min, Math.min(f.max, v)); editarProp(c, () => { c.props[f.k] = Number((v * esc).toPrecision(8)); }, `${c.id}.${f.k}`); mostra(); };
    r.addEventListener('input', () => poe(Number(daBarra(Number(r.value)).toPrecision(6))));
    n.addEventListener('change', () => poe(n.valueAsNumber));
    mostra();
    return h('div', { class: 'bn-campo ce-num' }, h('label', { for: id }, f.rotulo), h('div', {}, r, n, h('span', {}, f.un)));
  }
  /* muda um valor sem recriar o painel (o controle continua na mão do usuário) */
  function editarProp(c, fn, ch) {
    const agora = performance.now();
    if (!(ch === ultimaChave && agora - ultimaHora < 900)) { passado.push(foto()); if (passado.length > 80) passado.shift(); }
    ultimaChave = ch; ultimaHora = agora; futuro.length = 0; fn(); aplicar({ painel: false });
  }
  const outros = (ref) => circ.comps.flatMap((c) => Array.from({ length: numTerminais(c.tipo) }, (_, t) => [c.id, t])).filter((r) => r[0] !== ref[0]);
  function conexoes(c) {
    return h('details', { class: 'ce-con' }, h('summary', {}, 'Conexões'), TIPOS[c.tipo].term.map((nome, t) => {
      const ref = [c.id, t], fs = circ.fios.filter((f) => igual(f.a, ref) || igual(f.b, ref));
      const selec = h('select', { 'aria-label': `Ligar ${nome} a`, onchange: () => { const [id, k] = selec.value.split(':'); if (id) editar(() => novoFio(ref, [id, Number(k)])); } }, h('option', { value: '' }, 'Ligar a…'), outros(ref).map((r) => h('option', { value: r.join(':') }, bancada.descrever(r))));
      return h('div', { class: 'ce-con-t' }, h('strong', {}, nome), fs.length ? h('ul', {}, fs.map((f) => { const o = igual(f.a, ref) ? f.b : f.a; return h('li', {}, h('i', { style: `--cor:${CORES_FIO[f.cor][1]}` }), h('span', {}, bancada.descrever(o)), botao(`Desligar de ${bancada.descrever(o)}`, 'fechar', () => { editar(() => { circ.fios = circ.fios.filter((g) => g !== f); }); })); })) : h('p', {}, 'Sem fio.'), selec);
    }));
  }
  const listaAvisos = h('ul', { class: 'ce-avisos', role: 'status' });
  function montarPainel() {
    vivos = [];
    const c = comp(sel), f = fio(sel);
    if (c) {
      const d = TIPOS[c.tipo], r = () => sim.sol.comp.get(c.id), e = () => sim.estado(c.id), L = [];
      if (c.tipo !== 'no' && c.tipo !== 'caixa') {
        const med = ['amperimetro', 'voltimetro', 'multimetro'].includes(c.tipo);
        if (med) L.push(leitura('Leitura', () => visorDe(c)));
        else {
          L.push(leitura('Tensão', () => medida(Math.abs(r().u), 'V', { zero: 1e-4 })), leitura('Corrente', () => medida(Math.abs(r().i), 'A')), leitura(FONTES.has(c.tipo) ? 'Potência fornecida' : 'Potência', () => medida(FONTES.has(c.tipo) ? -r().p : Math.abs(r().p), 'W')), leitura(FONTES.has(c.tipo) ? 'Energia fornecida' : c.tipo === 'capacitor' ? 'Energia armazenada' : 'Energia consumida', () => medida(c.tipo === 'capacitor' ? c.props.C * r().u ** 2 / 2 : FONTES.has(c.tipo) ? -e().E : e().E, 'J')));
          if (c.tipo === 'lampada') L.push(leitura('Luz (P ÷ P nominal)', () => `${num(100 * Math.abs(r().p) / c.props.Pn)}%`));
          if (c.tipo === 'led') L.push(leitura('Luz (I ÷ 20 mA)', () => `${num(100 * Math.max(0, r().i) / K.Inominal)}%`));
          if (c.tipo === 'motor') L.push(leitura('Rotação', () => `${num(Math.abs(e().w) * 60 / (2 * Math.PI))} rpm`));
          if (c.tipo === 'capacitor') L.push(leitura('Carga', () => medida(c.props.C * Math.abs(r().u), 'C', { zero: 1e-9 })));
          if (FONTES.has(c.tipo)) L.push(leitura('U ÷ I na fonte', () => (Math.abs(r().i) > 1e-6 ? medida(Math.abs(r().u / r().i), 'Ω') : 'aberto')));
        }
      }
      const acoes = h('div', { class: 'ce-acoes' }, c.tipo !== 'no' ? botao('Girar 90° (R)', 'girar', () => girar(c.id)) : null, c.tipo !== 'no' && c.tipo !== 'caixa' ? botao('Duplicar', 'duplicar', () => duplicar(c.id)) : null, botao('Remover (Delete)', 'limpar', () => remover(c.id)));
      painel.replaceChildren(...[
        h('div', { class: 'ce-p-topo' }, h('h2', {}, `${d.nome} ${c.n}`), acoes), h('p', { class: 'ce-ajuda' }, d.dica), listaAvisos,
        c.tipo === 'fusivel' && e().queimado ? h('button', { type: 'button', class: 'bn-botao bn-botao--primario bn-botao--pequeno', onclick: () => { Object.assign(sim.estado(c.id), { queimado: false, calor: 0 }); aplicar(); } }, 'Trocar o fusível') : null,
        c.tipo === 'capacitor' ? h('button', { type: 'button', class: 'bn-botao bn-botao--secundario bn-botao--pequeno', onclick: () => { sim.estado(c.id).vC = 0; sim.mudou(); atualizar(0); } }, 'Descarregar') : null,
        ...d.campos.map((k) => campo(c, k)), L.length ? h('dl', { class: 'bn-leitura' }, L) : null, OHMICOS.has(c.tipo) && c.tipo !== 'caixa' ? contaOhm(c) : null, conexoes(c)
      ].filter(Boolean));
    } else if (f) {
      painel.replaceChildren(
        h('div', { class: 'ce-p-topo' }, h('h2', {}, 'Fio'), h('div', { class: 'ce-acoes' }, botao('Remover (Delete)', 'limpar', () => remover(f.id)))),
        h('p', { class: 'ce-ajuda' }, `De ${bancada.descrever(f.a)} a ${bancada.descrever(f.b)}.`), h('dl', { class: 'bn-leitura' }, leitura('Corrente', () => medida(Math.abs(sim.sol.fio.get(f.id) || 0), 'A'))),
        h('div', { class: 'bn-campo' }, h('span', { class: 'bn-campo-rotulo' }, 'Cor'), h('div', { class: 'ce-cores' }, Object.entries(CORES_FIO).map(([k, [n, cor]]) => h('button', { type: 'button', class: 'ce-cor', style: `--cor:${cor}`, 'aria-pressed': String(k === f.cor), 'aria-label': n, title: n, onclick: () => editar(() => { f.cor = k; }) })))),
        h('div', { class: 'bn-campo' }, h('span', { class: 'bn-campo-rotulo' }, 'Trajeto'), h('select', { 'aria-label': 'Trajeto do fio', onchange: (e) => editar(() => { f.trajeto = e.target.value; }) }, [['auto', 'Automático'], ['hv', 'Horizontal, depois vertical'], ['vh', 'Vertical, depois horizontal'], ['reto', 'Reto']].map(([v, t]) => h('option', { value: v, selected: v === f.trajeto }, t)))),
        h('button', { type: 'button', class: 'bn-botao bn-botao--secundario bn-botao--pequeno', onclick: () => { const p = pontoFio || bancada.pontoDoFio(f.id); editar(() => { sel = partir(f.id, p.x, p.y).id; }); } }, icone('ramo'), 'Criar ramificação'));
    } else {
      const fs = () => circ.comps.filter((x) => FONTES.has(x.tipo)), res = (x) => sim.sol.comp.get(x.id);
      const forn = () => fs().reduce((t, x) => t - res(x).p, 0);
      painel.replaceChildren(h('div', { class: 'ce-p-topo' }, h('h2', {}, 'Circuito')), listaAvisos,
        h('dl', { class: 'bn-leitura' },
          leitura('Associação das cargas', () => ({ serie: 'em série', paralelo: 'em paralelo', mista: 'mista', unica: 'uma carga' })[associacao(circ, sim.estados)] || 'sem malha fechada'),
          leitura('Corrente total', () => (fs().length === 1 ? medida(Math.abs(res(fs()[0]).i), 'A') : fs().length ? 'veja cada fonte' : '—')),
          leitura('Resistência equivalente', () => { if (fs().length !== 1) return '—'; const r = res(fs()[0]); return Math.abs(r.i) > 1e-6 ? medida(Math.abs(r.u / r.i), 'Ω') : 'circuito aberto'; }),
          leitura('Potência total', () => medida(forn(), 'W')), leitura('Energia fornecida', () => medida(fs().reduce((t, x) => t - sim.estado(x.id).E, 0), 'J')), leitura('Tempo', () => `${sim.t.toFixed(1).replace('.', ',')} s`)),
        h('p', { class: 'ce-ajuda' }, 'A resistência equivalente é a que a fonte “enxerga”: tensão nos polos dividida pela corrente. Selecione um componente para ver e mudar as propriedades.'),
        h('button', { type: 'button', class: 'bn-botao bn-botao--secundario bn-botao--pequeno', onclick: () => { for (const e of sim.estados.values()) e.E = 0; sim.t = 0; hist.length = 0; atualizar(0); } }, 'Zerar tempo e energia'));
    }
  }
  function contaOhm(c) {
    const a = h('span', {}, ''), b = h('span', {}, '');
    vivos.push(() => { const r = sim.sol.comp.get(c.id); texto(a, ` = ${medida(Math.abs(r.u), 'V', { zero: 1e-4 })} ÷ ${medida(c.props.R, 'Ω')} = ${medida(Math.abs(r.i), 'A')}`); texto(b, ` = ${medida(Math.abs(r.u), 'V', { zero: 1e-4 })} × ${medida(Math.abs(r.i), 'A')} = ${medida(Math.abs(r.p), 'W')}`); });
    return h('div', { class: 'ce-conta' }, h('p', {}, grandeza('I'), ' = ', grandeza('U'), ' ÷ ', grandeza('R'), a), h('p', {}, grandeza('P'), ' = ', grandeza('U'), ' × ', grandeza('I'), b));
  }

  /* ================= leituras e aparência ================= */
  function visorDe(c) {
    const r = sim.sol.comp.get(c.id), modo = c.tipo === 'amperimetro' ? 'A' : c.tipo === 'voltimetro' ? 'V' : c.props.modo;
    if (modo === 'V') return visor(r.u, 'V');
    if (modo === 'A') return visor(r.i, 'A');
    const m = medirResistencia(circ, sim.estados, c.id, sim.ligada);
    return m.erro ? 'Erro' : visor(m.R, 'Ω');
  }
  let campainhaTocando = false;
  function info() {
    const vis = new Map(); campainhaTocando = false;
    const nivel = new Map(); for (const a of avs) if (a.id && a.nivel !== 'info' && nivel.get(a.id) !== 'erro') nivel.set(a.id, a.nivel);
    for (const c of circ.comps) {
      const r = sim.sol.comp.get(c.id); if (!r) continue;
      const v = { nivel: nivel.get(c.id) || null }, e = sim.estados.get(c.id);
      if (c.tipo === 'lampada') { const x = Math.abs(r.p) / c.props.Pn; v.brilho = x < 1e-4 ? 0 : Math.min(1, x ** 0.4); }
      else if (c.tipo === 'led') { const x = Math.max(0, r.i) / K.Inominal; v.brilho = x < 1e-3 ? 0 : Math.min(1, x ** 0.5); }
      else if (c.tipo === 'resistor') v.excesso = Math.abs(r.p) / c.props.Pn;
      else if (c.tipo === 'motor') v.giro = Math.max(-540, Math.min(540, (e?.w || 0) * 180 / Math.PI / 12));
      else if (c.tipo === 'campainha') { v.toca = Math.abs(r.u) >= c.props.Vmin; if (v.toca) campainhaTocando = true; }
      else if (c.tipo === 'capacitor') v.carga = r.u / Math.max(1, ...circ.comps.filter((x) => FONTES.has(x.tipo)).map((x) => x.props.V));
      else if (c.tipo === 'fusivel') v.queimado = Boolean(e?.queimado);
      else if (['amperimetro', 'voltimetro', 'multimetro'].includes(c.tipo)) v.visor = visorDe(c);
      vis.set(c.id, v);
    }
    return { sol: sim.sol, vis };
  }
  let chaveAvisos = '';
  function mostrarAvisos() {
    avs = avisos(circ, sim.sol, sim.estados, sim.ligada);
    for (const c of circ.comps) if (c.tipo === 'multimetro' && c.props.modo === 'R' && medirResistencia(circ, sim.estados, c.id, sim.ligada).erro) avs.push({ id: c.id, nivel: 'erro', texto: 'Resistência só se mede com o circuito desligado. Desligue a alimentação (e descarregue os capacitores).' });
    const daqui = sel && comp(sel) ? avs.filter((a) => a.id === sel) : avs.filter((a) => a.nivel !== 'info');
    const ch = daqui.map((a) => a.id + a.texto).join('|') + sel;
    if (ch === chaveAvisos) return;
    chaveAvisos = ch;
    listaAvisos.replaceChildren(...daqui.map((a) => h('li', { class: `is-${a.nivel}` }, sel || !a.id ? null : h('button', { type: 'button', class: 'ce-lig', onclick: () => { selecionar(a.id, true); bancada.focar(a.id); } }, `${TIPOS[comp(a.id).tipo].nome} ${comp(a.id).n}`), h('span', {}, a.texto))));
  }

  /* ================= desafios ================= */
  const prog = { feitos: {}, ...(ler(CH_DES) || {}) };
  let desafio = null, memo = {}, dicasVistas = 0, prevista = null, chFaixa = '';
  function listarDesafios() {
    const n = DESAFIOS.filter((d) => prog.feitos[d.id]).length;
    abaDes.replaceChildren(h('p', { class: 'ce-ajuda' }, n ? `${n} de ${DESAFIOS.length} concluídos neste navegador.` : 'Escolha um desafio. Os passos são conferidos no circuito que você montar.'),
      h('ol', { class: 'ce-desafios' }, DESAFIOS.map((d, i) => h('li', {}, h('button', { type: 'button', class: prog.feitos[d.id] ? 'is-feito' : '', 'aria-current': desafio === d ? 'true' : null, onclick: () => comecar(d) }, h('span', { class: 'ce-d-n' }, prog.feitos[d.id] ? icone('certo') : String(i + 1)), h('span', {}, h('b', {}, d.titulo), h('small', {}, d.objetivo)))))));
  }
  function sortearCaixa() {
    const k = Object.keys(ARRANJOS), a = k[Math.floor(Math.random() * k.length)];
    memo = {};
    carregar(deExemplo({ c: [['x', 'caixa', 0, -40, 0, { arranjo: a, R: ARRANJOS[a] }], ['m', 'multimetro', 0, 100, 0, {}]], f: [] }));
  }
  function comecar(d) {
    desafio = d; memo = {}; dicasVistas = 0; prevista = null; chFaixa = '';
    if (d.preparar) sortearCaixa();
    listarDesafios(); mostrarDesafio(); faixa.scrollIntoView({ block: 'start', behavior: reduzido() ? 'auto' : 'smooth' });
  }
  const contexto = () => ({ circ, sol: sim.sol, estados: sim.estados, ligada: sim.ligada, memo });
  function mostrarDesafio() {
    if (!desafio) { faixa.hidden = true; return; }
    const d = desafio, ps = conferir(d, contexto()), fim = ps.every((p) => p.ok);
    const ch = JSON.stringify([d.id, ps, dicasVistas, prevista, memo.resposta]);
    if (ch === chFaixa) return;
    const antes = chFaixa; chFaixa = ch;
    if (fim && !prog.feitos[d.id]) { prog.feitos[d.id] = true; gravar(CH_DES, prog); listarDesafios(); }
    if (fim && antes) dizer('Desafio concluído.');
    const focado = document.activeElement?.dataset?.f, i = DESAFIOS.indexOf(d);
    const op = (l, atual, certa, fn) => h('div', { class: 'ce-ops' }, l.map(([v, t]) => h('button', { type: 'button', 'data-f': `op${v}`, 'aria-pressed': String(atual === v), class: certa != null && atual === v ? (v === certa ? 'is-certa' : 'is-errada') : '', onclick: () => fn(v) }, t)));
    const acoes = h('div', { class: 'ce-f-acoes' },
      !fim && dicasVistas < d.dicas.length ? h('button', { type: 'button', 'data-f': 'dica', class: 'bn-botao bn-botao--secundario bn-botao--pequeno', onclick: () => { dicasVistas++; mostrarDesafio(); } }, dicasVistas ? 'Outra dica' : 'Ver uma dica') : null,
      !fim && d.exemplo && dicasVistas >= d.dicas.length ? h('button', { type: 'button', class: 'bn-botao bn-botao--discreto bn-botao--pequeno', onclick: () => carregar(deExemplo(EXEMPLOS[d.exemplo])) }, 'Abrir um exemplo montado') : null,
      d.preparar ? h('button', { type: 'button', class: 'bn-botao bn-botao--secundario bn-botao--pequeno', onclick: () => { dicasVistas = 0; sortearCaixa(); mostrarDesafio(); } }, 'Sortear outra caixa') : null,
      fim && DESAFIOS[i + 1] ? h('button', { type: 'button', class: 'bn-botao bn-botao--primario bn-botao--pequeno', onclick: () => comecar(DESAFIOS[i + 1]) }, 'Próximo desafio') : null);
    faixa.hidden = false;
    faixa.replaceChildren(...[
      h('div', { class: 'ce-f-topo' }, h('div', {}, h('h2', {}, `Desafio ${i + 1}: ${d.titulo}`), h('p', {}, d.objetivo, d.contexto ? ` ${d.contexto}` : '')), acoes, botao('Fechar o desafio', 'fechar', () => { desafio = null; mostrarDesafio(); listarDesafios(); })),
      d.previsao ? h('div', { class: 'ce-prev' }, h('p', {}, h('b', {}, 'Antes de montar: '), d.previsao.p), op(d.previsao.op.map((t, k) => [k, t]), prevista, fim ? d.previsao.certa : null, (v) => { if (!fim) { prevista = v; mostrarDesafio(); } })) : null,
      h('ol', { class: 'ce-passos' }, ps.map((p) => h('li', { class: p.ok ? 'is-ok' : '' }, h('span', { class: 'ce-marca', role: 'img', 'aria-label': p.ok ? 'feito' : 'a fazer' }, p.ok ? icone('certo') : ''), h('span', {}, p.t)))),
      d.pergunta && ps[1].ok ? op(d.pergunta.op, memo.resposta, comp1('caixa')?.props.arranjo, (v) => { memo.resposta = v; mostrarDesafio(); }) : null,
      dicasVistas ? h('ul', { class: 'ce-dicas' }, d.dicas.slice(0, dicasVistas).map((t) => h('li', {}, t))) : null,
      fim ? h('div', { class: 'ce-explica' }, h('strong', {}, 'Concluído'), h('p', {}, d.previsao ? (prevista == null ? '' : prevista === d.previsao.certa ? 'Sua previsão estava certa. ' : `Sua previsão foi diferente do que aconteceu: a resposta é “${d.previsao.op[d.previsao.certa].toLowerCase()}”. `) : '', d.explicacao)) : null
    ].filter(Boolean));
    if (focado) faixa.querySelector(`[data-f="${CSS.escape(focado)}"]`)?.focus({ preventScroll: true });
  }
  const comp1 = (t) => circ.comps.find((c) => c.tipo === t);

  /* ================= análise ================= */
  let alvoGraf = null, sujoGraf = true, medidos = [], chMed = '', varredura = null;
  const hist = [];                     // { t, total, p: Map } amostras de potência
  const JANELA = 30;
  const selGraf = h('select', { class: 'ce-select', id: 'ce-alvo', onchange: () => { alvoGraf = selGraf.value; sujoGraf = true; desenharAnalise(true); } });
  const cv = () => h('canvas', { role: 'img' }), gUI = cv(), gRI = cv(), gPt = cv(), tUI = h('p', {}), tRI = h('p', {}), tPt = h('p', {});
  const tabela = h('div', { class: 'ce-tabela' });
  const figura = (t, c, p, leg) => h('figure', { class: 'ce-graf' }, h('figcaption', {}, h('h3', {}, t), leg), c, p);
  abaAn.append(h('div', { class: 'ce-an-topo' }, h('label', { for: 'ce-alvo' }, 'Componente'), selGraf, h('span', { class: 'bn-espaco' }), h('button', { type: 'button', class: 'bn-botao bn-botao--secundario bn-botao--pequeno', onclick: baixar }, 'Baixar potência (CSV)')),
    h('div', { class: 'ce-grafs' }, figura('Tensão × corrente', gUI, tUI, h('p', { class: 'ce-leg' }, h('i', { class: 'c1' }), 'modelo', h('i', { class: 'p' }), 'medido')), figura('Resistência × corrente', gRI, tRI, h('p', { class: 'ce-leg' }, h('i', { class: 'c1' }), 'neste circuito', h('i', { class: 'p' }), 'agora')), figura('Potência no tempo', gPt, tPt, h('p', { class: 'ce-leg' }, h('i', { class: 'c1' }), 'componente', h('i', { class: 'c2' }), 'total das fontes'))), tabela);
  function baixar() {
    const b = (v) => String(Number(v.toPrecision(6))).replace('.', ','), l = ['Tempo (s);Potência do componente (W);Potência total das fontes (W)', ...hist.map((q) => `${b(q.t)};${b(q.p.get(alvoGraf) || 0)};${b(q.total)}`)];
    const a = h('a', { href: URL.createObjectURL(new Blob([`\ufeff${l.join('\r\n')}`], { type: 'text/csv;charset=utf-8' })), download: 'circuito-potencia.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function corrMax(v) { return v > 0 ? v * 1.25 : 1e-3; }
  function curvaUI(c, um) {
    const p = c.props, n = 80, v = (a, b, f) => Array.from({ length: n + 1 }, (_, i) => { const u = a + (b - a) * i / n; return [u, f(u)]; });
    if (OHMICOS.has(c.tipo)) return v(0, um, (u) => u / p.R);
    if (c.tipo === 'led') return v(-Math.min(um, 3), p.Vf + 0.25, (u) => correnteLed(u, p.Vf));
    if (FONTES.has(c.tipo)) return v(0, p.V, (u) => (p.V - u) / p.r);
    return null;
  }
  let chTab = '';
  function desenharAnalise(tudo = false) {
    if (aba !== 'an' || !sim.sol) return;
    const lista = circ.comps.filter((c) => !['no', 'caixa', 'amperimetro', 'voltimetro', 'multimetro', 'interruptor', 'fusivel'].includes(c.tipo));
    if (!lista.some((c) => c.id === alvoGraf)) { alvoGraf = (lista.find((c) => CARGAS.has(c.tipo)) || lista[0])?.id || null; sujoGraf = true; }
    const chs = lista.map((c) => c.id).join();
    if (selGraf.dataset.ch !== chs) { selGraf.dataset.ch = chs; selGraf.replaceChildren(...lista.map((c) => h('option', { value: c.id }, `${TIPOS[c.tipo].nome} ${c.n}`))); }
    selGraf.disabled = !lista.length; if (alvoGraf) selGraf.value = alvoGraf;
    const c = comp(alvoGraf);
    if (!c) { for (const g of [gUI, gRI, gPt]) desenharGrafico(g, { vazio: 'Monte um circuito para ver os gráficos.' }); for (const t of [tUI, tRI, tPt]) t.textContent = ''; tabela.replaceChildren(); return; }
    const r = sim.sol.comp.get(c.id), fonte = FONTES.has(c.tipo), sg = fonte && !c.props.inv ? -1 : 1;
    const U = c.tipo === 'led' || c.tipo === 'capacitor' || c.tipo === 'motor' ? r.u : fonte ? sg * r.u : Math.abs(r.u), I = c.tipo === 'led' || c.tipo === 'capacitor' || c.tipo === 'motor' ? r.i : fonte ? (c.props.inv ? -r.i : r.i) : Math.abs(r.i);
    const nome = `${TIPOS[c.tipo].nome} ${c.n}`;
    // pontos medidos: guardados quando o valor muda; recomeçam ao trocar de componente ou da própria característica dele
    const ch = `${c.id}|${JSON.stringify(c.props)}`;
    if (chMed !== ch) { chMed = ch; medidos = []; }
    const ult = medidos[medidos.length - 1];
    if (!ult || Math.abs(ult[0] - U) > 0.02 * (Math.abs(U) + 0.05) || Math.abs(ult[1] - I) > 0.02 * (Math.abs(I) + 1e-5)) { medidos.push([U, I]); if (medidos.length > 200) medidos.shift(); }
    const um = corrMax(Math.max(...medidos.map((m) => Math.abs(m[0])), 0.5)), curva = curvaUI(c, um);
    const im = corrMax(Math.max(...medidos.map((m) => Math.abs(m[1])), 1e-4)), neg = medidos.some((m) => m[0] < -0.05), negI = medidos.some((m) => m[1] < -1e-5);
    desenharGrafico(gUI, { x: { g: 'U', un: 'V', min: neg ? -um : 0, max: fonte ? Math.max(c.props.V * 1.1, 0.5) : c.tipo === 'led' ? c.props.Vf + 0.5 : um }, y: { g: 'I', un: 'A', min: negI ? -im : 0, max: im }, curvas: curva ? [{ p: curva, cor: '--bn-serie-1' }] : [{ p: medidos, cor: '--bn-serie-1' }], pontos: [...medidos.slice(0, -1).map(([x, y]) => ({ x, y, cor: '--bn-serie-2', vazado: true })), { x: U, y: I, cor: '--bn-serie-2' }] });
    texto(tUI, `${nome}: ${medida(U, 'V', { zero: 1e-4 })} e ${medida(I, 'A')}. ${OHMICOS.has(c.tipo) ? 'A reta mostra um componente ôhmico; a inclinação é 1/R.' : c.tipo === 'led' ? 'A corrente dispara perto da tensão típica do LED.' : fonte ? 'A tensão nos polos cai quando a corrente aumenta: U = ε − r·I.' : 'Sem curva fixa: a relação depende do tempo.'}`);
    if (tudo || sujoGraf) {
      if (OHMICOS.has(c.tipo)) {
        const f = TIPOS[c.tipo].campos.find((k) => k.k === 'R'), mx = Math.min(f.max, Math.max(c.props.R * 2.5, 50)), mn = Math.max(f.min, mx / 60);
        varredura = { mx, p: varrerResistencia(circ, sim.estados, c.id, Array.from({ length: 61 }, (_, i) => mn + (mx - mn) * i / 60), sim.ligada).map((q) => [q.R, q.i]) };
      } else varredura = null;
      sujoGraf = false;
    }
    if (varredura) {
      const perm = varrerResistencia(circ, sim.estados, c.id, [c.props.R], sim.ligada)[0].i, topo = corrMax(Math.min(Math.max(...varredura.p.map((q) => q[1])), Math.max(perm * 6, 1e-6)));
      desenharGrafico(gRI, { x: { g: 'R', un: 'Ω', min: 0, max: varredura.mx }, y: { g: 'I', un: 'A', min: 0, max: topo }, curvas: [{ p: varredura.p, cor: '--bn-serie-1' }], pontos: [{ x: c.props.R, y: perm, cor: '--bn-serie-2' }] });
      texto(tRI, `Se só a resistência de ${nome} mudasse: com ${medida(c.props.R, 'Ω')}, ${medida(perm, 'A')}${sim.temMemoria() ? ' em regime permanente' : ''}.`);
    } else { desenharGrafico(gRI, { vazio: 'Escolha um resistor, uma lâmpada ou uma campainha para variar a resistência.' }); texto(tRI, ' '); }
    if (hist.length > 1) {
      const t1 = hist[hist.length - 1].t, t0 = Math.max(0, t1 - JANELA), q = hist.filter((x) => x.t >= t0), a = q.map((x) => [x.t, x.p.get(c.id) || 0]), b = q.map((x) => [x.t, x.total]);
      const mx = Math.max(...a.map((x) => x[1]), ...b.map((x) => x[1]), 1e-4), mn = Math.min(0, ...a.map((x) => x[1]), ...b.map((x) => x[1]));
      desenharGrafico(gPt, { x: { g: 't', un: 's', min: t0, max: Math.max(t0 + JANELA, t1) }, y: { g: 'P', un: 'W', min: mn * 1.15, max: mx * 1.15 }, curvas: [{ p: b, cor: '--bn-serie-2', tracejada: true }, { p: a, cor: '--bn-serie-1' }] });
      texto(tPt, `Agora: ${medida(a[a.length - 1][1], 'W')} em ${nome}; ${medida(b[b.length - 1][1], 'W')} no total. A área sob a curva é a energia.`);
    } else desenharGrafico(gPt, { vazio: 'O tempo está parado.' });
    montarTabela();
  }
  let celulas = [];
  function montarTabela() {
    const l = circ.comps.filter((c) => c.tipo !== 'no' && c.tipo !== 'caixa'), ch = l.map((c) => c.id).join();
    if (ch !== chTab || !tabela.firstChild) {
      chTab = ch;
      tabela.replaceChildren(h('table', {}, h('caption', {}, 'Valores de todos os componentes agora'), h('thead', {}, h('tr', {}, ['Componente', 'Tensão', 'Corrente', 'Potência', 'Energia'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, l.map((c) => h('tr', { 'data-id': c.id }, h('th', { scope: 'row' }, `${TIPOS[c.tipo].nome} ${c.n}`), h('td', {}), h('td', {}), h('td', {}), h('td', {}))))));
      celulas = [...tabela.querySelectorAll('tbody tr')].map((tr) => [tr.dataset.id, tr.querySelectorAll('td')]);
    }
    for (const [id, td] of celulas) { const r = sim.sol.comp.get(id), v = [medida(Math.abs(r.u), 'V', { zero: 1e-4 }), medida(Math.abs(r.i), 'A'), medida(Math.abs(r.p), 'W'), medida(Math.abs(sim.estado(id).E), 'J')]; v.forEach((x, i) => texto(td[i], x)); }
  }

  /* ================= sobre o modelo ================= */
  abaMod.append(h('div', { class: 'ce-mod' },
    h('div', {}, h('h3', {}, 'Como o cálculo é feito'), h('p', {}, 'A cada mudança, o laboratório monta e resolve as equações do circuito inteiro (análise nodal): em cada nó, a soma das correntes é zero, e em cada componente vale a relação entre tensão e corrente dele. O brilho, o giro, as setas e os visores saem dessa solução.'), h('p', {}, 'As setas e os pontos seguem o sentido convencional, do polo + para o polo −. A velocidade dos pontos cresce com a corrente, mas em escala comprimida, para que miliampères e ampères apareçam na mesma tela.')),
    h('div', {}, h('h3', {}, 'O que o modelo simplifica'), h('ul', {}, ['Fios não têm resistência.', 'A resistência da lâmpada é constante. Numa lâmpada real de filamento ela aumenta com a temperatura.', 'O LED segue a equação do diodo, sem aquecimento. Correntes altas geram aviso, mas ele não queima.', 'Amperímetro: 0,01 Ω. Voltímetro: 10 MΩ. São valores próximos dos aparelhos reais.', 'O fusível abre mais depressa quanto maior o excesso de corrente.', 'As fontes não descarregam.'].map((t) => h('li', {}, t)))),
    h('div', {}, h('h3', {}, 'Atalhos do teclado'), h('ul', {}, ['Tab: passar por componentes e fios. Enter: selecionar; no interruptor, abrir e fechar.', 'Setas: mover. R: girar. Delete: remover. Ctrl+D: duplicar.', 'Ctrl+Z e Ctrl+Y: desfazer e refazer. Esc: cancelar o fio.', 'Sem mouse, ligue os fios em Conexões, no painel de propriedades.'].map((t) => h('li', {}, t))), h('h3', {}, 'Na vida real'), h('p', {}, 'Nunca faça experiências com a tomada. Para montar de verdade, use pilhas e baterias e a orientação de um professor.'))));

  /* ================= teclado ================= */
  svg.addEventListener('keydown', (e) => {
    const g = e.target.closest?.('[data-id],[data-fio]'), id = g?.dataset.id || g?.dataset.fio, c = comp(id);
    if (e.key === 'Escape') { bancada.cancelarFio(); return; }
    if (!id) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (sel === id && c?.tipo === 'interruptor') alternar(c); else selecionar(id, true); return; }
    const m = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (m && c) { e.preventDefault(); sel = id; editarProp(c, () => { c.x += m[0]; c.y += m[1]; }, `teclado${id}`); return; }
    if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'd' && c) { e.preventDefault(); duplicar(id); } return; }
    if (e.key.toLowerCase() === 'r' && c) girar(id);
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remover(id); svg.querySelector('[tabindex]')?.focus({ preventScroll: true }); }
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input,select,textarea,[contenteditable]')) return;
    if (e.key === 'Escape' && bancada.fiando()) bancada.cancelarFio();
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); voltar(passado, futuro); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); voltar(futuro, passado); }
  });

  /* ================= relógio ================= */
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const reduzido = () => mq.matches || /a11y-motion-(reduced|minimal)/.test(document.body.className);
  let antes = 0, ultPainel = 0, ultHist = -1;
  function atualizar(dt) {
    if (!sim.sol) sim.resolver();
    const forcado = dt === 0;
    if (forcado) { mostrarAvisos(); for (const f of vivos) f(); if (desafio) mostrarDesafio(); if (sujo) { sujoGraf = true; sujo = false; } }
    bancada.quadro(info(), dt, { reduzido: reduzido() });
    if (audio) audio.g.gain.setTargetAtTime(som && campainhaTocando && !pausado && !document.hidden ? 0.05 : 0, audio.c.currentTime, 0.02);
  }
  function quadro(agora) {
    requestAnimationFrame(quadro);
    const dt = Math.min(0.1, (agora - antes) / 1000); antes = agora;
    if (!pausado && dt > 0) {
      const ev = sim.avancar(dt);
      if (ev.length) { sujo = true; montarPainel(); atualizar(0); dizer('O fusível abriu.'); }
      if (sim.t - ultHist > 0.1 || sim.t < ultHist) { ultHist = sim.t; const p = new Map(); let total = 0; for (const c of circ.comps) { const r = sim.sol.comp.get(c.id); if (!r) continue; if (FONTES.has(c.tipo)) { p.set(c.id, -r.p); total -= r.p; } else p.set(c.id, r.p); } hist.push({ t: sim.t, total, p }); if (hist.length > 1200) hist.splice(0, 200); }
    }
    atualizar(pausado ? 1e-9 : dt);
    if (agora - ultPainel > 180) { ultPainel = agora; mostrarAvisos(); for (const f of vivos) f(); if (desafio) mostrarDesafio(); desenharAnalise(); }
  }

  /* ================= início ================= */
  const salvo = ler(CH_CIRC);
  const valido = salvo && Array.isArray(salvo.circ?.comps) && Array.isArray(salvo.circ?.fios) && salvo.circ.comps.every((c) => TIPOS[c.tipo] && Number.isFinite(c.x) && Number.isFinite(c.y) && c.props) && salvo.circ.fios.every((f) => [f.a, f.b].every((t) => salvo.circ.comps.some((c) => c.id === t?.[0])) && CORES_FIO[f.cor]);
  if (valido && salvo.circ.comps.length) { circ = salvo.circ; prox = salvo.prox || 1000; }
  else { const e = deExemplo(EXEMPLOS.simples); circ = e.circ; prox = e.prox; }
  listarDesafios(); aplicar();
  requestAnimationFrame((t) => { antes = t; bancada.enquadrar(); quadro(t); });
  if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__circuitos = { get circ() { return circ; }, sim, bancada, posTerminal, exemplo: (k) => carregar(deExemplo(EXEMPLOS[k])), limpar: () => carregar({ circ: { comps: [], fios: [] }, prox: 1 }) };
}
