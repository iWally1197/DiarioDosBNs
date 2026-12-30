/* Câmara de espalhamento — a barra discreta sobre a cena. Só peças que mudam a simulação ou a vista. */
import { ENERGIA } from './espalhamento.js?v=atomicos-20261230-1';
import { PASSOS_APROX } from './cena3d.js?v=atomicos-20261230-1';

const el = (tag, at = {}, ...f) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); } e.append(...f.filter((x) => x != null)); return e; };
const NS = 'http://www.w3.org/2000/svg', TRACO = { tocar: 'M6 4l10 6-10 6z', pausar: 'M7 4v12M13 4v12', reiniciar: 'M4 10a6 6 0 1 0 2-4.5M4 3v4h4', rastro: 'M2 14c5 0 6-1 8-4s3-6 8-6', mais: 'M10 4v12M4 10h12', menos: 'M4 10h12', mover: 'M10 2v16M2 10h16M7.500 4.500 10 2l2.500 2.500M7.500 15.500 10 18l2.500-2.500M4.500 7.500 2 10l2.500 2.500M15.500 7.500 18 10l-2.500 2.500', centro: 'M10 7.500a2.500 2.500 0 1 0 .01 0M10 2v3M10 15v3M2 10h3M15 10h3', ajustes: 'M3 6h8M15 6h2M3 14h2M9 14h8M13 4v4M7 12v4', cheia: 'M3.500 7.500v-4h4M12.500 3.500h4v4M16.500 12.500v4h-4M7.500 16.500h-4v-4' };
const icone = (n) => { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', TRACO[n]); s.append(p); return s; };
const num = (v, c = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });

export function criarInterface(palco, { cena, tocar, tocando, velocidade, telaCheia, vista }) {
  const m = () => cena.model?.camara, set = (k, v) => { cena.set(k, v); atualizar(); };
  const bt = (nome, ic, fn, at = {}) => el('button', { type: 'button', class: 'xc-b', 'aria-label': nome, title: nome, onclick: fn, ...at }, icone(ic));
  /* faixa deslizante com valor; escala log para grandezas que variam por fator */
  const faixa = (id, nome, { min, max, passo, log, texto, ler, por }) => {
    const de = (v) => (log ? Math.log(v) : v), pa = (v) => (log ? Math.exp(v) : v), i = el('input', { type: 'range', id: `xc-${id}`, min: de(min), max: de(max), step: log ? 'any' : passo }), o = el('output', { for: `xc-${id}` });
    const mostrar = (v) => { o.textContent = texto(v); i.setAttribute('aria-valuetext', o.textContent); }; i.addEventListener('input', () => { const v = passo ? Math.round(pa(+i.value) / passo) * passo : pa(+i.value); por(v); mostrar(v); });
    if (log) i.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); i.value = +i.value + d * (de(max) - de(min)) / 20; i.dispatchEvent(new Event('input')); } });
    return { e: el('label', { class: 'xc-f' }, el('span', {}, nome), i, o), atualizar: () => { const v = ler(); if (document.activeElement !== i || Math.abs(pa(+i.value) - v) > (passo || v * 0.02)) i.value = de(v); mostrar(v); } };
  };
  const grupo = (nome, itens, ler, por) => { const bs = itens.map(([k, t]) => el('button', { type: 'button', class: 'xc-s', 'data-k': k, onclick: () => por(k) }, t)); return { e: el('div', { class: 'xc-seg', role: 'group', 'aria-label': nome }, ...bs), atualizar: () => { for (const b of bs) b.setAttribute('aria-pressed', String(b.dataset.k === String(ler()))); } }; };

  let vel = 1, mover = false;
  const bTocar = bt('Pausar', 'pausar', () => tocar(!tocando()), { id: 'xc-tocar', class: 'xc-b is-forte' }), bRastro = bt('Trajetórias', 'rastro', () => set('trajetorias', !m().estado().trajetorias), { id: 'xc-rastros' });
  const bMover = bt('Mover a câmera ao arrastar', 'mover', () => { mover = cena.mover = !mover; atualizar(); }, { id: 'xc-mover' });
  const modos = grupo('Modo de observação', [['lamina', 'Lâmina'], ['nucleo', 'Núcleo']], () => m().estado().modo, (k) => set('modo', k));
  const fVel = faixa('velocidade', 'Velocidade', { min: 0.25, max: 3, passo: 0.25, texto: (v) => `${num(v, v % 1 ? 2 : 0)}×`, ler: () => vel, por: (v) => { vel = v; velocidade(v); } });
  const fTaxa = faixa('emissao', 'Emissão', { min: 5, max: 150, passo: 5, texto: (v) => `${num(v)}/s`, ler: () => m().estado().taxa, por: (v) => cena.set('taxa', v) });
  const fEnergia = faixa('energia', 'Energia', { min: ENERGIA.min, max: ENERGIA.max, passo: 0.1, texto: (v) => `${num(v, 1)} MeV`, ler: () => m().estado().energia, por: (v) => cena.set('energia', v) });
  const fVida = faixa('duracao', 'Duração dos rastros', { min: 1, max: 20, passo: 1, texto: (v) => `${num(v)} s`, ler: () => m().estado().persistencia, por: (v) => cena.set('persistencia', v) });
  const fAprox = faixa('aproximacao', 'Aproximação', { min: PASSOS_APROX.min, max: PASSOS_APROX.max, log: true, texto: (v) => `${num(v, 1)}×`, ler: () => m().estado().aproximacao, por: (v) => cena.set('aproximacao', v) });
  const gQtd = grupo('Partículas emitidas', [['Infinity', 'Contínua'], ['100', '100'], ['500', '500'], ['2000', '2 000']], () => m().estado().limite, (k) => set('limite', Number(k)));
  const gAtomo = grupo('Átomo', [['rutherford', 'Com núcleo'], ['thomson', 'Sem núcleo']], () => m().estado().atomo, (k) => set('atomo', k));
  const linha = (t, g) => el('div', { class: 'xc-l' }, el('span', {}, t), g.e);
  const ajustes = el('div', { class: 'xc-ajustes', id: 'xc-ajustes', hidden: true, role: 'group', 'aria-label': 'Ajustes' }, fAprox.e, fVida.e, linha('Partículas', gQtd), linha('Átomo', gAtomo), el('button', { type: 'button', class: 'xc-link', id: 'xc-aparelho', onclick: () => { abrir(false); vista('aparelho'); } }, 'Aparelho, medidas e gráfico'));
  const bAjustes = bt('Ajustes', 'ajustes', () => abrir(ajustes.hidden), { id: 'xc-b-ajustes', 'aria-expanded': 'false', 'aria-controls': 'xc-ajustes' });
  function abrir(on) { ajustes.hidden = !on; bAjustes.setAttribute('aria-expanded', String(on)); if (on) atualizar(); }
  const conta = el('p', { class: 'xc-conta', role: 'status', 'aria-live': 'off' }), sep = () => el('span', { class: 'xc-sep', 'aria-hidden': 'true' });
  const barra = el('div', { class: 'xc-barra', role: 'toolbar', 'aria-label': 'Controles da câmara' }, el('div', { class: 'xc-g' }, bTocar, bt('Reiniciar', 'reiniciar', () => { cena.action('reiniciar'); atualizar(); }, { id: 'xc-reiniciar' }), bRastro), modos.e, el('div', { class: 'xc-faixas' }, fEnergia.e, fTaxa.e, fVel.e), sep(), el('div', { class: 'xc-g' }, bt('Afastar', 'menos', () => cena.zoomBy(1.25), { id: 'xc-menos' }), bt('Aproximar', 'mais', () => cena.zoomBy(0.8), { id: 'xc-mais' }), bMover, bt('Centralizar', 'centro', () => cena.resetView(), { id: 'xc-centro' }), bAjustes, bt('Tela cheia', 'cheia', () => telaCheia(), { id: 'xc-cheia' })));
  const raiz = el('div', { class: 'xc', id: 'xc', hidden: true }, el('p', { class: 'xc-escala' }, 'Esquema fora de escala: núcleos e desvios ampliados'), conta, ajustes, barra); palco.append(raiz);
  document.addEventListener('pointerdown', (e) => { if (!ajustes.hidden && !ajustes.contains(e.target) && !bAjustes.contains(e.target)) abrir(false); }); raiz.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ajustes.hidden) { e.stopPropagation(); abrir(false); bAjustes.focus(); } });

  /* parado o ponteiro, a barra se apaga e sobra a cena; volta com movimento, toque ou teclado */
  let tSono = 0; const acordar = () => { raiz.classList.remove('is-quieta'); clearTimeout(tSono); tSono = setTimeout(() => { if (tocando() && ajustes.hidden && !barra.matches(':hover') && !raiz.contains(document.activeElement?.matches?.(':focus-visible') ? document.activeElement : null)) raiz.classList.add('is-quieta'); }, 4000); };
  for (const t of ['pointermove', 'pointerdown', 'keydown', 'focusin']) palco.addEventListener(t, acordar);
  let relogio = 0;
  function contar() {
    const e = m()?.estado(); if (!e) return; const c = e.contagem;
    conta.textContent = e.modo === 'nucleo' ? 'Feixe mirado num só núcleo; o tempo passa 10 vezes mais devagar' : c.total ? `${num(c.total)} partículas · ${num(c.medio)} desviadas mais de 10° · ${num(c.volta)} voltaram` : '';
    fAprox.atualizar();
  }
  function atualizar() {
    const e = m()?.estado(); if (!e || raiz.hidden) return; const on = tocando(), nome = on ? 'Pausar' : e.emitidas ? 'Continuar' : 'Iniciar';
    bTocar.replaceChildren(icone(on ? 'pausar' : 'tocar')); bTocar.setAttribute('aria-label', nome); bTocar.title = nome; bRastro.setAttribute('aria-pressed', String(e.trajetorias)); bMover.setAttribute('aria-pressed', String(mover));
    for (const x of [modos, fVel, fTaxa, fEnergia, fVida, fAprox, gQtd, gAtomo]) x.atualizar(); contar();
  }
  return { atualizar, mostrar(on) { raiz.hidden = !on; clearInterval(relogio); if (on) { relogio = setInterval(contar, 500); atualizar(); acordar(); } else { abrir(false); mover = cena.mover = false; } } };
}
