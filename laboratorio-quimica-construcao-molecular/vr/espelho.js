/* Diário dos BNs — Construção molecular VR: espelho dos painéis do laboratório.
   Dentro do óculos o HTML não aparece. Em vez de refazer a interface, este módulo LÊ os elementos do próprio
   laboratório (painel de propriedades, exibição, câmera, conceitos, menus, janela de ligação, avisos, vista 2D)
   e os desenha num painel 3D com a mesma organização e o mesmo estilo. Mirar um botão e apertar A clica
   no botão original: toda a lógica continua sendo a do laboratório padrão. Redesenha quando o HTML muda. */
import { curto, eCurto, maiusculas, TESTES_CURTOS } from './simples.js?v=construcao-20261221-4';
import { PainelTexto, pintarRealce, pontoNoPainel, retanguloArredondado, quebrar, FONTE } from './painel.js?v=construcao-20261221-4';

export const TEMAS = {
  claro: { fundo: '#fbf8f2', borda: 'rgba(21, 25, 42, 0.16)', texto: '#15192a', suave: '#545b6d', latao: '#8f5a0a', chip: '#ffffff', chipBorda: 'rgba(21, 25, 42, 0.2)', ativo: '#15192a', ativoTexto: '#fbf8f2', mira: '#e3b65e', ok: '#1f7a4a' },
  escuro: { fundo: '#121826', borda: 'rgba(236, 232, 223, 0.18)', texto: '#ece8df', suave: '#a3a9b8', latao: '#e3b65e', chip: 'rgba(255,255,255,0.06)', chipBorda: 'rgba(236, 232, 223, 0.25)', ativo: '#e3b65e', ativoTexto: '#15192a', mira: '#e3b65e', ok: '#6fcf97' }
};
/* tamanho mínimo das letras nos painéis (px da textura de 1024): ~0,95° de altura na distância dos painéis */
export const LETRA_MIN = 34;
/* o óculos tem pouca nitidez: tudo é desenhado nesta escala, e frases ficam de fora (simples.js) */
export const ESCALA_VR = 1.9;
const INTERATIVOS = new Set(['BUTTON', 'A', 'SUMMARY']);
const BLOCOS = new Set(['DIV', 'P', 'SECTION', 'HEADER', 'FOOTER', 'UL', 'OL', 'LI', 'DL', 'DT', 'DD', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'TBODY', 'TR', 'TD', 'TH', 'DETAILS', 'FIGURE', 'NAV', 'ARTICLE', 'ASIDE', 'FIELDSET', 'LABEL', 'FORM']);
const texto = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();

/** o laboratório esconde alguns controles conforme o modo (Polaridade, Forças) só por CSS */
function escondido(el, modo) {
  if (el.hidden || el.getAttribute?.('aria-hidden') === 'true' || el.classList?.contains('pnl-esvaziado')) return true;
  if (el.style?.display === 'none') return true;
  if (el.classList?.contains('cm-so-pol') && modo !== 'polaridade') return true;
  if (el.classList?.contains('cm-so-forcas') && modo !== 'forcas') return true;
  return false;
}
const interativo = (el) => INTERATIVOS.has(el.tagName) || ['tab', 'menuitem', 'button'].includes(el.getAttribute?.('role'));
const temEstrutura = (el) => !!el.querySelector?.('div,p,ul,ol,li,dl,h1,h2,h3,h4,h5,section,header,button,svg,table,details,a,img');

/* ícones e figuras SVG do laboratório viram imagens (sem foreignObject: não "suja" a textura) */
const imagens = new Map();
export function imagemSvg(svg, cor, aoCarregar) {
  const clone = svg.cloneNode(true);
  const vb = svg.getAttribute('viewBox') || `0 0 ${svg.getAttribute('width') || 24} ${svg.getAttribute('height') || 24}`;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', vb);
  const [, , vw, vh] = vb.split(/[\s,]+/).map(Number);
  clone.setAttribute('width', String(Math.round((vw || 24) * (vw < 60 ? 8 : 2))));
  clone.setAttribute('height', String(Math.round((vh || 24) * (vw < 60 ? 8 : 2))));
  if (cor) { // ícones de traço usam currentColor no site
    clone.setAttribute('color', cor);
    if (!clone.getAttribute('fill')) clone.setAttribute('fill', 'none');
    if (!clone.getAttribute('stroke')) clone.setAttribute('stroke', cor);
    clone.setAttribute('stroke-width', clone.getAttribute('stroke-width') || '1.7');
    clone.setAttribute('stroke-linecap', 'round'); clone.setAttribute('stroke-linejoin', 'round');
  }
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone).replace(/currentColor/g, cor || '#15192a'))}`;
  let im = imagens.get(src);
  if (!im) {
    im = new Image();
    im.decoding = 'async';
    im.onload = () => { im.pronta = true; im.aoCarregar?.forEach((f) => f()); };
    im.aoCarregar = [];
    im.src = src;
    imagens.set(src, im);
    if (imagens.size > 300) imagens.delete(imagens.keys().next().value);
  }
  if (!im.pronta && aoCarregar && !im.aoCarregar.includes(aoCarregar)) im.aoCarregar.push(aoCarregar);
  im.proporcao = (vh || 24) / (vw || 24);
  return im;
}

/** Desenha o conteúdo de um elemento do laboratório num canvas e devolve as regiões clicáveis. */
export function desenharDom(ctx, raiz, { x, y, w, tema = TEMAS.claro, mira = null, escala = 1, modo = 'construir', ignorarRaizEscondida = true, aoCarregar, passos = null } = {}) {
  const regs = [];
  const T = tema, k = escala;
  let cy = y, cx = x, linhaH = 0;
  const quebraLinha = () => { if (cx !== x) { cy += linhaH + 10 * k; cx = x; linhaH = 0; } };
  const trecho = (t, { tam = 27, peso = 500, cor = T.texto } = {}) => { // texto em linha, ao lado de selos e bolinhas
    t = String(t || '').replace(/\s+/g, ' ').trim();
    if (!t || !eCurto(t)) return;
    t = curto(t);
    ctx.font = `${peso} ${Math.round(Math.max(tam, LETRA_MIN) * k)}px ${FONTE}`;
    const tw = Math.min(ctx.measureText(t).width, w), h = 40 * k;
    if (cx !== x && cx + tw > x + w) quebraLinha();
    ctx.fillStyle = cor; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, cx, cy + h / 2, w);
    cx += tw + 12 * k; linhaH = Math.max(linhaH, h);
  };
  const paragrafo = (t, { tam = 28, peso = 500, cor = T.texto, recuo = 0, marcador = '' } = {}) => {
    if (!t) return;
    tam = Math.max(tam, LETRA_MIN); // no óculos, letra menor que ~1° de altura fica difícil de ler
    marcador = '';
    quebraLinha();
    ctx.font = `${peso} ${Math.round(tam * k)}px ${FONTE}`; ctx.fillStyle = cor; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    const linhas = quebrar(ctx, t, w - recuo).slice(0, 2);
    if (marcador) ctx.fillText(marcador, x + recuo, cy);
    for (const l of linhas) { ctx.fillText(l, x + recuo + (marcador ? 26 * k : 0), cy); cy += tam * k * 1.3; }
    cy += 8 * k;
  };
  const secao = (el) => { // botão de seção dos painéis (abre/fecha), como no computador: linha com seta
    quebraLinha();
    const aberta = el.getAttribute('aria-expanded') === 'true', naMira = mira === el, h = 64 * k;
    if (naMira) { retanguloArredondado(ctx, x - 12 * k, cy, w + 24 * k, h, 12 * k); ctx.fillStyle = T.mira; ctx.fill(); }
    ctx.fillStyle = T.texto; ctx.font = `700 ${Math.round(34 * k)}px ${FONTE}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(maiusculas(curto(texto(el.querySelector('.pnl-secao-nome') || el))), x, cy + h / 2, w - 60 * k);
    ctx.textAlign = 'right'; ctx.fillText(aberta ? '⌃' : '⌄', x + w, cy + h / 2 + (aberta ? 6 : -4) * k);
    regs.push({ x: x - 12 * k, y: cy, w: w + 24 * k, h, el });
    cy += h + 8 * k;
  };
  const botao = (el) => {
    if (el.classList.contains('pnl-secao-botao')) { secao(el); return; }
    const b = el.querySelector(':scope b'), sm = el.querySelector(':scope small');
    const duasLinhas = b && sm && (el.getAttribute('role') === 'menuitem' || el.classList.contains('cm-pop-op'));
    let principal = duasLinhas ? texto(b) : (texto(el) || el.getAttribute('aria-label') || el.title || '');
    let sub = duasLinhas ? texto(sm) : '';
    if (el.classList.contains('cm-pop-op')) { principal = curto(principal.replace(/\s*mais adequada/i, ' ★').replace(/^covalente /i, '')); sub = ''; }
    else principal = curto(principal);
    if (el.dataset?.exp) { sub = ''; principal = TESTES_CURTOS[el.dataset.exp] || principal; } // título e resumo longos
    else if (/^retículo/i.test(sub)) sub = 'Cristal';
    else if (/^formação/i.test(sub)) sub = 'Íons';
    else if (!eCurto(sub)) sub = '';
    principal = maiusculas(principal) === principal || /[₀-₉⁺⁻]|^[A-Z][a-z]?$/.test(principal) ? principal : maiusculas(principal);
    if (el.dataset?.ex && /[₀-₉]|^[A-Z][a-z]?$/.test(texto(b) || '')) principal = texto(b); // fórmulas e símbolos como são
    sub = maiusculas(sub);
    const icone = [...el.querySelectorAll(':scope > svg, :scope > span > svg')].find((s) => !s.closest('[hidden]'));
    const numero = el.querySelector('.cm-exp-n') ? texto(el.querySelector('.cm-exp-n')) : '';
    const ativo = el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'true' || el.classList.contains('is-atual');
    const desligado = el.disabled || el.getAttribute('aria-disabled') === 'true';
    const naMira = mira === el;
    if (principal === '×') principal = 'FECHAR';
    ctx.font = `700 ${Math.round(34 * k)}px ${FONTE}`;
    const larguraIcone = icone ? 34 * k : 0;
    const bw = duasLinhas ? w : Math.min(w, ctx.measureText(numero ? `${numero} ${principal}` : principal).width + 44 * k + larguraIcone);
    const bh = (duasLinhas ? (sub ? 112 : 84) : 72) * k;
    if (cx !== x && cx + bw > x + w) quebraLinha();
    const bx = cx, by = cy;
    retanguloArredondado(ctx, bx, by, bw, bh, duasLinhas ? 16 * k : bh / 2);
    ctx.fillStyle = naMira ? T.mira : ativo ? T.ativo : T.chip; ctx.fill();
    ctx.lineWidth = naMira ? 4 * k : 2 * k; ctx.strokeStyle = naMira ? T.texto : ativo ? T.ativo : T.chipBorda; ctx.stroke();
    ctx.globalAlpha = desligado ? 0.4 : 1;
    const corTxt = naMira ? '#15192a' : ativo ? T.ativoTexto : T.texto;
    let tx = bx + 22 * k;
    if (icone) { const im = imagemSvg(icone, corTxt, aoCarregar); if (im.pronta) ctx.drawImage(im, tx - 4 * k, by + bh / 2 - 13 * k, 26 * k, 26 * k); tx += larguraIcone; }
    if (numero) { ctx.fillStyle = T.latao; ctx.font = `700 ${Math.round(28 * k)}px ${FONTE}`; ctx.textBaseline = 'middle'; ctx.fillText(numero, tx, by + bh / 2); tx += 38 * k; }
    ctx.fillStyle = corTxt; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round((duasLinhas ? 40 : 34) * k)}px ${FONTE}`;
    ctx.fillText(principal, tx, sub ? by + 38 * k : by + bh / 2, bw - (tx - bx) - 16 * k);
    if (sub) { ctx.fillStyle = naMira ? '#3a2c08' : T.suave; ctx.font = `600 ${Math.round(32 * k)}px ${FONTE}`; ctx.fillText(sub, tx, by + 84 * k, bw - (tx - bx) - 16 * k); }
    ctx.globalAlpha = 1;
    regs.push({ x: bx, y: by, w: bw, h: bh, el, desligado });
    cx = bx + bw + 12 * k; linhaH = Math.max(linhaH, bh);
    if (duasLinhas) quebraLinha();
  };
  const figura = (svg) => {
    quebraLinha();
    const im = imagemSvg(svg, null, aoCarregar);
    const fw = Math.min(w, 520 * k), fh = fw * (im.proporcao || 0.6);
    if (im.pronta) { ctx.drawImage(im, x + (w - fw) / 2, cy, fw, fh); }
    cy += fh + 12 * k;
  };
  const andar = (el) => {
    if (el.nodeType === 3) return;
    if (el.nodeType !== 1 || escondido(el, modo)) return;
    const tag = el.tagName;
    if (tag === 'svg' || tag === 'SVG') { figura(el); return; }
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEMPLATE') return; // busca por teclado não existe no óculos
    if (interativo(el)) { botao(el); return; }
    /* textos longos do laboratório convencional não entram no óculos */
    if (tag === 'DETAILS' || el.classList.contains('sr-only')) return;
    if (el.classList.contains('cm-pop-aviso')) { if (!el.parentElement.querySelector('.cm-pop-op')) paragrafo('SEM LIGAÇÃO', { tam: 40, peso: 800 }); return; }
    if (el.classList.contains('cm-p-alerta')) { paragrafo('⚠ ATENÇÃO', { tam: 36, peso: 800, cor: T.latao }); return; }
    if (el.parentElement?.id === 'cm-aviso' && tag === 'P') { paragrafo('GEOMETRIA', { tam: 40, peso: 800 }); return; }
    if (tag === 'LI' && el.parentElement?.classList.contains('cm-p-check')) { // passo de experimento
      const i = [...el.parentElement.children].indexOf(el), feito = el.classList.contains('is-feito');
      paragrafo(`${feito ? '✓' : `${i + 1}.`} ${maiusculas(passos?.[i] || `Passo ${i + 1}`)}`, { tam: 38, peso: 800, cor: feito ? T.ok : T.texto });
      return;
    }
    if (el.classList.contains('cm-badge') || el.classList.contains('cm-chip')) {
      ctx.font = `700 ${Math.round(32 * k)}px ${FONTE}`;
      const t = maiusculas(curto(texto(el))), bw = ctx.measureText(t).width + 30 * k, bh = 40 * k;
      if (cx !== x && cx + bw > x + w) quebraLinha();
      retanguloArredondado(ctx, cx, cy, bw, bh, bh / 2);
      ctx.fillStyle = el.classList.contains('is-ok') ? 'rgba(31,122,74,0.14)' : 'rgba(143,90,10,0.12)'; ctx.fill();
      ctx.fillStyle = el.classList.contains('is-ok') ? T.ok : T.latao; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.fillText(t, cx + 15 * k, cy + bh / 2);
      cx += bw + 10 * k; linhaH = Math.max(linhaH, bh);
      return;
    }
    if (el.classList.contains('cm-bola')) { // bolinha colorida do átomo central (geometria)
      const r = 20 * k, cor = el.style.getPropertyValue('--el') || '#888';
      if (cx !== x && cx + 2 * r > x + w) quebraLinha();
      ctx.beginPath(); ctx.arc(cx + r, cy + r, r, 0, Math.PI * 2); ctx.fillStyle = cor.trim(); ctx.fill();
      ctx.lineWidth = 2 * k; ctx.strokeStyle = T.chipBorda; ctx.stroke();
      ctx.fillStyle = '#15192a'; ctx.font = `700 ${Math.round(20 * k)}px ${FONTE}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(texto(el), cx + r, cy + r + 1);
      cx += 2 * r + 12 * k; linhaH = Math.max(linhaH, 2 * r);
      return;
    }
    if (tag === 'DL') { for (const d of el.children) andar(d); return; }
    if (tag === 'DIV' && el.parentElement?.tagName === 'DL') { // linha "nome — valor"
      const dt = el.querySelector('dt'), dd = el.querySelector('dd');
      quebraLinha();
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      ctx.font = `500 ${Math.round(LETRA_MIN * k)}px ${FONTE}`; ctx.fillStyle = T.suave; ctx.fillText(maiusculas(curto(texto(dt))), x, cy + 2 * k, w * 0.44);
      ctx.font = `800 ${Math.round(36 * k)}px ${FONTE}`; ctx.fillStyle = T.texto;
      const linhas = quebrar(ctx, texto(dd).split(/\s*[(;—]/)[0], w * 0.52).slice(0, 2);
      linhas.forEach((l, i) => ctx.fillText(l, x + w * 0.48, cy + i * 42 * k, w * 0.52));
      cy += Math.max(1, linhas.length) * 42 * k + 12 * k;
      ctx.strokeStyle = T.borda; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, cy - 5 * k); ctx.lineTo(x + w, cy - 5 * k); ctx.stroke();
      return;
    }
    /* linha mista (ex.: bolinha do átomo + "Angular" + selo "sp³"): cada parte na ordem, lado a lado, como na tela */
    if (BLOCOS.has(tag) && el.querySelector(':scope > .cm-bola, :scope > .cm-chip, :scope > .cm-badge') && ![...el.children].some((c) => BLOCOS.has(c.tagName) || interativo(c))) {
      quebraLinha();
      for (const n of el.childNodes) {
        if (n.nodeType === 3) trecho(n.textContent, { peso: 500 });
        else if (n.nodeType === 1 && !escondido(n, modo)) {
          if (['cm-bola', 'cm-chip', 'cm-badge'].some((c) => n.classList.contains(c))) andar(n);
          else trecho(texto(n), { peso: /^(B|STRONG)$/.test(n.tagName) ? 700 : 500 });
        }
      }
      quebraLinha();
      return;
    }
    if (!BLOCOS.has(tag) && !temEstrutura(el)) { // trecho em linha: vira parte do parágrafo do pai
      return;
    }
    const soTexto = !temEstrutura(el);
    if (soTexto) {
      const t = texto(el);
      if (el.classList.contains('pnl-titulo')) paragrafo(maiusculas(curto(t)), { tam: 40, peso: 800, cor: T.latao });
      else if (/^H[1-6]$/.test(tag)) paragrafo(maiusculas(curto(t.replace(/^(construa|investigue|compare) (a |as |o |uma )?/i, '').replace(/\s*\(.*\)/, ''))), { tam: 44, peso: 800 });
      else if (el.classList.contains('cm-p-formula')) paragrafo(t, { tam: 48, peso: 800 });
      else if (!el.classList.contains('pnl-descricao') && !el.classList.contains('cm-p-nota') && eCurto(t)) paragrafo(maiusculas(curto(t)), { tam: 36, peso: 700 });
      return;
    }
    // bloco com estrutura: texto solto direto dentro dele vira parágrafo; filhos são percorridos em ordem
    const soltos = [...el.childNodes].filter((n) => n.nodeType === 3 || (n.nodeType === 1 && !BLOCOS.has(n.tagName) && !interativo(n) && !temEstrutura(n) && n.tagName !== 'svg' && !n.classList?.contains('cm-badge') && !n.classList?.contains('cm-chip') && !n.classList?.contains('cm-bola')));
    const t = soltos.map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
    if (t && eCurto(t)) paragrafo(maiusculas(curto(t)), { tam: 38, peso: 800 });
    const blocoDeBotoes = [...el.children].every((c) => interativo(c) || escondido(c, modo));
    for (const c of el.children) if (!soltos.includes(c)) andar(c);
    if (blocoDeBotoes || BLOCOS.has(tag)) quebraLinha();
  };
  if (raiz) {
    if (!ignorarRaizEscondida && escondido(raiz, modo)) return { regs, altura: 0 };
    for (const c of raiz.childNodes) andar(c);
  }
  quebraLinha();
  return { regs, altura: cy - y };
}

/** Painel 3D que espelha um elemento do laboratório. */
export class PainelEspelho {
  constructor(E, { fonte, px = [1024, 1024], metros = [1, 1], tema = 'claro', titulo = '', descricao = '', modo = () => 'construir', fechar = true, passos = () => null }) {
    this.passos = passos;
    this.fonte = fonte; this.tema = TEMAS[tema]; this.titulo = titulo; this.descricao = descricao; this.modo = modo; this.botaoFechar = fechar;
    this.p = new PainelTexto(E, { px, metros });
    this.regioes = []; this.mira = null; this.rolagem = 0; this.alturaConteudo = 0; this.sujo = true; this.visivel = false;
    this.c = [0, 0, 0]; this.direita = [1, 0, 0]; this.cima = [0, 1, 0];
    this.obs = new MutationObserver(() => { this.mudou = true; });
    this.raizObservada = null;
  }
  recriar(E) { this.p.recriar(E); this.sujo = true; }
  get metros() { return this.p.metros; }
  observar() {
    const r = this.fonte();
    if (r === this.raizObservada) return r;
    this.obs.disconnect();
    if (r) this.obs.observe(r, { subtree: true, childList: true, attributes: true, characterData: true });
    this.raizObservada = r; this.sujo = true;
    return r;
  }
  atualizar() {
    const r = this.observar();
    if (!this.visivel) return;
    if (this.mudou) { // o laboratório reescreve partes do painel de tempos em tempos: só redesenha se o conteúdo mudou mesmo
      this.mudou = false;
      const h = r ? `${r.hidden}${r.className}${r.innerHTML}` : '';
      // mesmo texto com botões novos (outra janela de ligação igual): as regiões precisam apontar para os botões atuais
      if (h !== this.html || this.regioes.some((g) => g.el && !g.el.isConnected)) { this.html = h; this.sujo = true; }
    }
    if (!this.sujo) return;
    this.sujo = false;
    const T = this.tema, [W, H] = this.p.px;
    this.p.desenhar((c) => {
      retanguloArredondado(c, 3, 3, W - 6, H - 6, 28);
      c.fillStyle = T.fundo; c.fill(); c.lineWidth = 3; c.strokeStyle = T.borda; c.stroke();
      let topo = 28;
      this.regioes = [];
      if (this.titulo) { // um título grande, sem descrição
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillStyle = T.latao; c.font = `800 56px ${FONTE}`; c.fillText(maiusculas(this.titulo), 34, 58, W - 160);
        topo = 116;
        if (this.botaoFechar) {
          const g = { x: W - 108, y: 14, w: 88, h: 88, id: 'fechar' };
          retanguloArredondado(c, g.x, g.y, g.w, g.h, 44); c.fillStyle = 'transparent'; c.fill();
          c.fillStyle = T.texto; c.font = `700 68px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('×', g.x + 44, g.y + 42);
          this.regioes.push(g);
        }
        c.strokeStyle = T.borda; c.lineWidth = 2; c.beginPath(); c.moveTo(20, topo - 8); c.lineTo(W - 20, topo - 8); c.stroke();
      }
      this.topo = topo;
      c.save(); c.beginPath(); c.rect(0, topo, W, H - topo - 10); c.clip();
      const { regs, altura } = desenharDom(c, r, { x: 34, y: topo + 14 - this.rolagem, w: W - 68, tema: T, mira: null, modo: this.modo(), escala: ESCALA_VR, passos: this.passos(), aoCarregar: () => { this.sujo = true; } });
      c.restore();
      this.alturaConteudo = altura + 28;
      for (const g of regs) if (g.y + g.h > topo && g.y < H - 10) this.regioes.push(g);
      // não coube: duas setas grandes (o controle de dois botões não tem como rolar)
      const util = H - topo - 10;
      if (this.alturaConteudo > util) {
        for (const [id, sinal, gy] of [['rolar:cima', '▲', H - 232], ['rolar:baixo', '▼', H - 120]]) {
          const g = { x: W - 126, y: gy, w: 108, h: 100, id };
          this.regioes = this.regioes.filter((r) => r.y + r.h <= g.y || r.x + r.w <= g.x || r.y >= g.y + g.h);
          retanguloArredondado(c, g.x, g.y, g.w, g.h, 26); c.fillStyle = T.ativo; c.fill();
          c.fillStyle = T.ativoTexto; c.font = `800 52px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sinal, g.x + 54, g.y + 52);
          this.regioes.unshift(g);
        }
      }
    });
  }
  /** joystick sobre o painel: rola o conteúdo */
  rolar(dy) {
    const util = this.p.px[1] - (this.topo || 0) - 10;
    const max = Math.max(0, this.alturaConteudo - util);
    const n = Math.max(0, Math.min(max, this.rolagem + dy));
    if (n !== this.rolagem) { this.rolagem = n; this.sujo = true; }
  }
  acertar(raio) {
    if (!this.visivel) return null;
    const a = pontoNoPainel(raio, { c: this.c, direita: this.direita, cima: this.cima, metros: this.metros });
    if (!a) return null;
    const x = a.u * this.p.px[0], y = a.v * this.p.px[1];
    const g = this.regioes.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h && !r.desligado);
    return { t: a.t, painel: this, regiao: g ? (g.el || g.id) : null };
  }
  marcarMira(m) { this.mira = m; }
  liberar() { this.p.liberar(); this.sujo = true; this.html = null; }
  pintar(olho) { if (this.visivel) { this.p.pintar(olho, this); pintarRealce(this, olho); } }
}
