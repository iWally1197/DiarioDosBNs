/* Diário dos BNs — Construção molecular VR: o menu do laboratório (botão D).
   Um painel claro no estilo do laboratório, com as 9 opções:
     Tabela periódica · Elementos disponíveis · Moléculas construídas · Ferramentas químicas ·
     Propriedades dos elementos · Configurações · Calibração do controle · Tutorial · Sair do VR.
   Nada aqui refaz o laboratório: a tabela e as moléculas são os painéis do próprio laboratório; as ferramentas
   são os botões originais (A clica neles); as propriedades vêm dos mesmos dados da tabela lateral. O que é só do
   VR (configurações, calibração, tutorial) fica aqui. Mirar + A escolhe; B volta; D fecha. */
import { curto, maiusculas } from './simples.js?v=construcao-20261221-4';
import { ELEMENTS, byZ, CATEGORIES, eletronsValencia } from '../quimica/dados.js?v=construcao-20261221-4';
import { massaTexto, MAIS_USADOS } from '../ui/tabela.js?v=construcao-20261221-4';
import { PainelProprio, retanguloArredondado, FONTE } from './painel.js?v=construcao-20261221-4';
import { TEMAS, imagemSvg } from './espelho.js?v=construcao-20261221-4';
import { linhasConfig, passoAjuste, trocarAjuste } from './conforto.js?v=construcao-20261221-4';
import { CalibracaoVR } from './calibracao.js?v=construcao-20261221-4';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
const CL = TEMAS.claro;

/* ícones próprios do menu (constantes deste arquivo); os demais vêm dos botões do laboratório */
const SVG = {
  disponiveis: '<svg viewBox="0 0 20 20"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><path d="M14 11.5v5M11.5 14h5"/></svg>',
  ferramentas: '<svg viewBox="0 0 20 20"><path d="M12.5 3.5a3.5 3.5 0 0 0-3.3 4.6L3.8 13.5a1.6 1.6 0 0 0 2.3 2.3l5.4-5.4a3.5 3.5 0 0 0 4.6-3.3l-2 2-2.2-.6-.6-2.2Z"/></svg>',
  propriedades: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7"/><path d="M10 9v5M10 6.2v.1"/></svg>',
  config: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="2.6"/><path d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M4.7 15.3l1.6-1.6M13.7 6.3l1.6-1.6"/></svg>',
  calib: '<svg viewBox="0 0 20 20"><path d="M6 6.5h8a3.5 3.5 0 0 1 3.4 4.3l-.8 3.4a1.8 1.8 0 0 1-3 .8L12 13.5H8l-1.6 1.5a1.8 1.8 0 0 1-3-.8l-.8-3.4A3.5 3.5 0 0 1 6 6.5Z"/><path d="M6.5 9v2.6M5.2 10.3h2.6M13.2 9.4v.1M14.6 10.8v.1"/></svg>',
  sair: '<svg viewBox="0 0 20 20"><path d="M8 3.5H4.5v13H8M12 6.5 15.5 10 12 13.5M15.5 10H7.5"/></svg>'
};
const svgs = new Map();
function svgDe(chave) {
  if (!svgs.has(chave)) svgs.set(chave, new DOMParser().parseFromString(SVG[chave], 'image/svg+xml').documentElement);
  return svgs.get(chave);
}
const svgCategoria = (id) => $(`.pnl-trilho .pnl-categoria[data-categoria="${id}"] svg`);

export const OPCOES = [
  { id: 'tabela', titulo: 'TABELA', icone: () => svgCategoria('elementos') },
  { id: 'disponiveis', titulo: 'ÁTOMOS', icone: () => svgDe('disponiveis') },
  { id: 'moleculas', titulo: 'MOLÉCULAS', icone: () => svgCategoria('molecula') },
  { id: 'exibir', titulo: 'EXIBIR', icone: () => svgCategoria('exibir') },
  { id: 'ex', titulo: 'EXEMPLOS', icone: () => $('#cm-bt-ex svg') },
  { id: 'exp', titulo: 'TESTES', icone: () => $('#cm-bt-exp svg') || svgDe('disponiveis') },
  { id: 'ferramentas', titulo: 'FERRAMENTAS', icone: () => svgDe('ferramentas') },
  { id: 'comandos', titulo: 'BOTÕES', icone: () => svgDe('calib') },
  { id: 'propriedades', titulo: 'DADOS', icone: () => svgDe('propriedades') },
  { id: 'config', titulo: 'AJUSTES', icone: () => svgDe('config') },
  { id: 'tutorial', titulo: 'TUTORIAL', icone: () => svgCategoria('aprender') },
  { id: 'sair', titulo: 'SAIR', icone: () => svgDe('sair') }
];
const TITULOS = { disponiveis: 'ÁTOMOS', ferramentas: 'FERRAMENTAS', propriedades: 'DADOS', config: 'AJUSTES', calib: 'CONTROLE' };
/* rótulos das configurações (conforto.js) em uma ou duas palavras */
const AJUSTES = { tamanho: 'TAMANHO', andar: 'ANDAR', pegarA: 'PEGAR', distSegurar: 'DISTÂNCIA', dicas: 'DICAS', velocidade: 'VELOCIDADE', vinheta: 'BORDAS', reduzir: 'CALMO', sentado: 'POSIÇÃO', luz: 'BRILHO', qualidade: 'QUALIDADE', lente: 'LENTE', k1: 'CURVATURA', ipd: 'OLHOS', paineis: 'PAINÉIS' };
const POR_PAGINA = 8; // ajustes por página: quatro linhas de duas colunas, letras grandes

/* cor clara da família (a mesma mistura do painel Elementos) */
function clara(hex, f = 0.24) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return `rgb(${Math.round(255 - (255 - r) * f)}, ${Math.round(255 - (255 - g) * f)}, ${Math.round(255 - (255 - b) * f)})`;
}
const COR_CAT = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.color]));

export class MenuVR {
  /** ctx: { api, plat, anunciar, sair, entrada, ajustes, aplicarAjuste(k), qualidade, modo(), alvo(), iniciarTutorial() } */
  constructor(E, ctx) {
    this.ctx = ctx; this.aberto = null; this.calib = null; this.zFicha = null;
    this.rapidos = MAIS_USADOS.map((s) => ELEMENTS.find((e) => e.symbol === s)?.z).filter(Boolean);
    this.criar(E);
  }
  criar(E) {
    this.painel = new PainelProprio(E, { px: [1300, 1100], metros: [1.8, 1.523], desenhar: (c, W, H, m) => this.desenhar(c, W, H, m) });
    this.painel.visivel = false;
  }
  get visivel() { return !!this.aberto; }
  get calibrando() { return !!(this.calib && !this.calib.fim); }
  abrir(v = 'menu') {
    if (!this.aberto) this.ctx.plat?.()?.ancorar?.('menu'); // abre onde o aluno está olhando
    if (this.calibrando && v !== 'calib') this.calib.cancelar();
    if (v === 'config' && this.aberto !== 'config') this.pagina = 0;
    if (v === 'calib' && !this.calibrando) this.calib = new CalibracaoVR(this.ctx.entrada, { dois: !!this.ctx.ajustes.doisBotoes });
    this.aberto = v; this.painel.sujo = true;
  }
  fechar() { if (this.calibrando) this.calib.cancelar(); this.aberto = null; }
  alternar() { if (this.aberto) this.fechar(); else this.abrir('menu'); return !!this.aberto; }
  /** B: volta ao menu a partir de uma opção; no menu, fecha */
  voltar() {
    if (!this.aberto) return false;
    if (this.aberto === 'menu') this.fechar(); else this.abrir('menu');
    return true;
  }

  /* ---------- quadro a quadro ---------- */
  atualizar(colocar) {
    this.painel.visivel = !!this.aberto;
    if (!this.aberto) return;
    colocar(this.painel);
    if (this.calib && !this.calib.fim) this.calib.passo();
    // propriedades: o átomo ou o elemento na mira; sem nada na mira, o átomo selecionado; senão, o último
    if (this.aberto === 'propriedades') {
      const a = this.ctx.alvo(), { b, S } = this.ctx.api;
      const z = a?.tipo === 'tabela' ? a.z : a?.tipo === 'atomo' ? b.atomo(a.id)?.z : S.sel.size === 1 ? b.atomo([...S.sel][0])?.z : null;
      if (z) this.zFicha = z;
    }
    this.painel.atualizar(this.assinatura());
  }
  assinatura() {
    const v = this.aberto;
    if (v === 'propriedades') return `p|${this.zFicha}`;
    if (v === 'config') return `c|${this.pagina || 0}|${linhasConfig(this.ctx.ajustes, { modo: this.ctx.modo(), qualidade: this.ctx.qualidade }).map((l) => l.valor + (l.nota || '')).join('|')}`;
    if (v === 'calib') { const c = this.calib; return `k|${c.i}|${c.reconhecido}|${c.fim}|${Math.ceil(c.restante / 1000)}`; }
    if (v === 'ferramentas') return `f|${$$('#cm-ferramentas button, .cm-modos [data-modo], #cm-vista, #cm-estilo').map((b) => `${b.getAttribute('aria-pressed')}${b.getAttribute('aria-selected')}${b.disabled}`).join()}`;
    if (v === 'disponiveis') return `d|${this.ctx.pego?.() || ''}`;
    return v;
  }
  acertar(raio) {
    if (!this.aberto) return null;
    const a = this.painel.acertar(raio);
    if (!a) return null;
    if (a.info?.z) return { tipo: 'tabela', z: a.info.z, t: a.t, fonte: this, painel: this.painel, regiao: a.regiao };
    return { tipo: 'painel', ...a };
  }
  marcar(mira) { this.painel.marcarMira(mira?.painel === this.painel ? mira.regiao : null); }
  /** centro de uma casa de "Elementos disponíveis" no mundo (o átomo sai dali) */
  centroMundo(z) {
    const g = this.painel.regioes.find((r) => r.z === z), P = this.painel;
    if (!g) return P.c;
    const u = (g.x + g.w / 2) / P.p.px[0] - 0.5, v = 0.5 - (g.y + g.h / 2) / P.p.px[1];
    return [0, 1, 2].map((i) => P.c[i] + P.direita[i] * u * P.metros[0] + P.cima[i] * v * P.metros[1]);
  }
  pintar(olho) { this.painel.pintar(olho); }

  /* ---------- A num botão ---------- */
  clicar(mira) {
    const r = mira.regiao, { ctx } = this, plat = ctx.plat();
    if (!r) return;
    if (typeof r !== 'string') { // botão original do laboratório (Ferramentas químicas)
      r.click();
      return;
    }
    if (r === 'fechar') { this.fechar(); return; }
    if (r === 'menu') { this.abrir('menu'); return; }
    if (r === 'ex' || r === 'exp') { this.fechar(); plat.menu = r; return; }
    if (r === 'comandos') { this.fechar(); if (plat.limpo) { plat.comandosAbertos = !plat.comandosAbertos; plat.ancorar('cmd', -36); } else plat.comandos.esconder(!plat.comandos.escondida); return; }
    if (r === 'exibir') { this.fechar(); plat.oculto = false; plat.abrirCategoria('exibir'); return; }
    if (r === 'pag:1' || r === 'pag:-1') { this.pagina = (this.pagina || 0) + Number(r.slice(4)); return; }
    if (r === 'tabela') { this.fechar(); plat.oculto = false; plat.abrirCategoria('elementos'); ctx.anunciar('Tabela periódica', ctx.ajustes.doisBotoes ? 'Olhe para um elemento e use Pular para pegá-lo.' : 'Olhe para um elemento e aperte A para pegá-lo. C abre e fecha.'); return; }
    if (r === 'moleculas') {
      this.fechar(); plat.oculto = false; plat.abrirCategoria('molecula');
      ctx.anunciar('Moléculas construídas', ctx.api.b.vazia ? 'A bancada está vazia: monte uma molécula ou escolha um exemplo.' : 'O painel Molécula mostra a análise do que está na bancada.');
      return;
    }
    if (r === 'tutorial') { this.fechar(); ctx.iniciarTutorial(); return; }
    if (r === 'sair') { this.fechar(); ctx.sair(); return; }
    if (['disponiveis', 'ferramentas', 'propriedades', 'config', 'calib'].includes(r)) { this.abrir(r); return; }
    if (r === 'calib:padrao') { ctx.entrada.restaurar(); this.calib = null; this.abrir('menu'); ctx.anunciar('Mapa padrão do controle', 'Botões 0 a 5 e joystick, como na primeira vez.'); return; }
    if (r === 'calib:de-novo') { this.calib = null; this.abrir('calib'); return; }
    const m = r.match(/^cfg:(\w+):([-+t])$/);
    if (m) {
      const [, k, op] = m;
      if (op === 't') trocarAjuste(ctx.ajustes, k, { qualidade: ctx.qualidade });
      else passoAjuste(ctx.ajustes, k, op === '+' ? 1 : -1);
      ctx.aplicarAjuste(k);
      this.painel.sujo = true;
    }
  }

  /* ---------- desenho ---------- */
  desenhar(c, W, H, mira) {
    const regs = [];
    retanguloArredondado(c, 3, 3, W - 6, H - 6, 40); c.fillStyle = CL.fundo; c.fill(); c.lineWidth = 3; c.strokeStyle = CL.borda; c.stroke();
    const v = this.aberto;
    const topo = this.cabecalho(c, W, regs, mira, v === 'menu' ? 'MENU' : TITULOS[v], v !== 'menu');
    const corpo = { menu: this.desenharMenu, disponiveis: this.desenharDisponiveis, ferramentas: this.desenharFerramentas, propriedades: this.desenharPropriedades, config: this.desenharConfig, calib: this.desenharCalib }[v];
    corpo?.call(this, c, W, H, topo, regs, mira);
    return regs;
  }
  chip(c, regs, mira, { x, y, w, h, texto, id = null, el = null, icone = null, ativo = false, desligado = false, principal = false, tam = 32 }) {
    const naMira = !desligado && mira != null && (mira === el || mira === id);
    retanguloArredondado(c, x, y, w, h, Math.min(h / 2, 30));
    c.fillStyle = naMira ? CL.mira : ativo || principal ? CL.ativo : CL.chip; c.fill();
    c.lineWidth = 3; c.strokeStyle = naMira ? CL.texto : CL.chipBorda; c.stroke();
    c.globalAlpha = desligado ? 0.38 : 1;
    const cor = naMira ? '#15192a' : ativo || principal ? CL.ativoTexto : CL.texto;
    let tx = x + 26;
    if (icone) { const im = imagemSvg(icone, cor, () => { this.painel.sujo = true; }); if (im.pronta) c.drawImage(im, tx, y + h / 2 - 22, 44, 44); tx += 58; }
    c.fillStyle = cor; c.font = `800 ${tam}px ${FONTE}`; c.textBaseline = 'middle'; c.textAlign = icone ? 'left' : 'center';
    c.fillText(texto, icone ? tx : x + w / 2, y + h / 2 + 2, w - (icone ? tx - x + 20 : 40));
    c.globalAlpha = 1;
    regs.push({ x, y, w, h, el, id, desligado });
  }
  cabecalho(c, W, regs, mira, titulo, voltar) {
    let x = 56;
    if (voltar) { this.chip(c, regs, mira, { x: 40, y: 30, w: 270, h: 112, texto: '◀ MENU', id: 'menu', tam: 48 }); x = 350; }
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillStyle = CL.latao; c.font = `800 80px ${FONTE}`; c.fillText(titulo, x, 90, W - x - 180);
    this.chip(c, regs, mira, { x: W - 152, y: 30, w: 112, h: 112, texto: '×', id: 'fechar', tam: 80 });
    c.strokeStyle = CL.borda; c.lineWidth = 2; c.beginPath(); c.moveTo(48, 158); c.lineTo(W - 48, 158); c.stroke();
    return 180;
  }
  desenharMenu(c, W, H, y0, regs, mira) {
    const L = Math.ceil(OPCOES.length / 3), gap = 20, cw = (W - 80 - 2 * gap) / 3, ch = (H - y0 - 30 - (L - 1) * gap) / L;
    OPCOES.forEach((o, i) => {
      const x = 40 + (i % 3) * (cw + gap), y = y0 + Math.floor(i / 3) * (ch + gap);
      const naMira = mira === o.id;
      retanguloArredondado(c, x, y, cw, ch, 30);
      c.fillStyle = naMira ? CL.mira : CL.chip; c.fill();
      c.lineWidth = naMira ? 8 : 4; c.strokeStyle = naMira ? CL.texto : CL.chipBorda; c.stroke();
      const ic = o.icone();
      if (ic) { const im = imagemSvg(ic, naMira ? '#15192a' : CL.latao, () => { this.painel.sujo = true; }); if (im.pronta) c.drawImage(im, x + cw / 2 - 54, y + 16, 108, 108); }
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = CL.texto; c.font = `800 56px ${FONTE}`;
      c.fillText(o.titulo, x + cw / 2, y + ch - 42, cw - 28);
      regs.push({ x, y, w: cw, h: ch, id: o.id });
    });
  }
  desenharDisponiveis(c, W, H, y0, regs, mira) {
    const cols = 6, gap = 18, s = (W - 96 - (cols - 1) * gap) / cols, pego = this.ctx.pego?.();
    this.rapidos.forEach((z, i) => {
      const e = byZ(z), x = 48 + (i % cols) * (s + gap), y = y0 + Math.floor(i / cols) * (s + gap);
      const naMira = mira === `z:${z}`;
      retanguloArredondado(c, x, y, s, s, 22);
      c.fillStyle = naMira ? CL.mira : clara(COR_CAT[e.category] || '#999999'); c.fill();
      c.lineWidth = naMira ? 6 : 3; c.strokeStyle = naMira ? CL.texto : 'rgba(21,25,42,0.22)'; c.stroke();
      c.globalAlpha = pego === z ? 0.35 : 1;
            c.fillStyle = CL.texto; c.font = `800 92px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e.symbol, x + s / 2, y + s * 0.4);
      c.font = `800 30px ${FONTE}`; c.fillText(maiusculas(e.name), x + s / 2, y + s * 0.8, s - 10);
      c.globalAlpha = 1;
      regs.push({ x, y, w: s, h: s, id: `z:${z}`, z });
    });
    const yb = y0 + Math.ceil(this.rapidos.length / cols) * (s + gap) + 6;
    this.chip(c, regs, mira, { x: 48, y: yb, w: 520, h: 100, texto: 'TABELA', id: 'tabela', icone: svgCategoria('elementos'), tam: 52 });
  }
  desenharFerramentas(c, W, H, y0, regs, mira) {
    const itens = [
      ...$$('#cm-ferramentas button').map((b) => ({ el: b, texto: b.getAttribute('aria-label') || txt(b), ativo: b.getAttribute('aria-pressed') === 'true', desligado: b.disabled })),
      ...$$('.cm-modos [data-modo]').map((b) => ({ el: b, texto: txt(b), ativo: b.getAttribute('aria-selected') === 'true' })),
      ...['#cm-vista', '#cm-estilo'].map((s) => $(s)).filter(Boolean).map((b) => ({ el: b, texto: b.id === 'cm-vista' ? 'Fórmulas 2D' : txt(b), ativo: b.getAttribute('aria-pressed') === 'true' })),
      { id: 'ex', texto: 'Exemplos', icone: $('#cm-bt-ex svg') }
    ];
    const cols = 2, gap = 16, cw = (W - 80 - (cols - 1) * gap) / cols, linhas = Math.ceil(itens.length / cols), h = Math.min(150, (H - y0 - 30) / linhas - gap);
    itens.forEach((o, i) => {
      const x = 40 + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (h + gap);
      this.chip(c, regs, mira, { x, y, w: cw, h, texto: maiusculas(curto(o.texto)), el: o.el || null, id: o.id || null, ativo: o.ativo, desligado: o.desligado, tam: 52 });
    });
  }
  desenharPropriedades(c, W, H, y0) {
    const z = this.zFicha;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (!z) { c.fillStyle = CL.texto; c.font = `800 96px ${FONTE}`; c.fillText('MIRE UM ÁTOMO', W / 2, H / 2, W - 80); return; }
    const e = byZ(z), s = 360, x0 = (W - s) / 2, y = y0 + 10;
    retanguloArredondado(c, x0, y, s, s, 36); c.fillStyle = clara(COR_CAT[e.category] || '#999999'); c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(21,25,42,0.3)'; c.stroke();
    c.fillStyle = CL.texto; c.font = `800 210px ${FONTE}`; c.fillText(e.symbol, W / 2, y + s / 2 + 8, s - 30);
    c.font = `800 110px ${FONTE}`; c.fillText(maiusculas(e.name), W / 2, y + s + 90, W - 80);
    const dados = [['NÚMERO', String(z)], ['MASSA', massaTexto(e)], ['VALÊNCIA', String(eletronsValencia(z))]];
    const cw = (W - 80) / 3;
    dados.forEach(([k, v], i) => {
      const cx = 40 + i * cw + cw / 2;
      c.fillStyle = CL.suave; c.font = `800 48px ${FONTE}`; c.fillText(k, cx, y + s + 220, cw - 20);
      c.fillStyle = CL.texto; c.font = `800 100px ${FONTE}`; c.fillText(v, cx, y + s + 320, cw - 20);
    });
  }
  desenharConfig(c, W, H, y0, regs, mira) {
    const linhas = linhasConfig(this.ctx.ajustes, { modo: this.ctx.modo(), qualidade: this.ctx.qualidade });
    // duas colunas: nome grande em cima, botão grande embaixo; o que não cabe vai para a outra página
    const itens = [...linhas, { k: 'calib', tipo: 'abrir' }], paginas = Math.ceil(itens.length / POR_PAGINA);
    const pg = this.pagina = Math.min(paginas - 1, Math.max(0, this.pagina || 0));
    const gap = 28, cw = (W - 80 - gap) / 2, ch = (H - y0 - 130) / (POR_PAGINA / 2), h = 104;
    itens.slice(pg * POR_PAGINA, (pg + 1) * POR_PAGINA).forEach((L, i) => {
      const x = 40 + (i % 2) * (cw + gap), y = y0 + Math.floor(i / 2) * ch, by = y + 68;
      const nome = L.tipo === 'abrir' ? 'CONTROLE' : AJUSTES[L.k] || maiusculas(L.rotulo);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = CL.texto; c.font = `800 54px ${FONTE}`; c.fillText(nome, x + cw / 2, y + 34, cw - 12);
      if (L.tipo === 'abrir') { this.chip(c, regs, mira, { x, y: by, w: cw, h, texto: 'CALIBRAR', id: 'calib', tam: 62 }); return; }
      const auto = L.k === 'qualidade' && String(L.valor).match(/agora (\S+)/);
      const valor = auto ? `AUTO: ${maiusculas(auto[1])}` : maiusculas(String(L.valor).split(/\s*[(·—]/)[0])
        .replace('ANDAR COM O JOYSTICK', 'JOYSTICK').replace('ONDE ELE ESTAVA', 'MANTER').replace('AUTOMÁTICA', 'AUTO').replace(' POR Å', '');
      if (L.tipo === 'passo') {
        this.chip(c, regs, mira, { x, y: by, w: 150, h, texto: '−', id: `cfg:${L.k}:-`, tam: 80 });
        this.chip(c, regs, mira, { x: x + cw - 150, y: by, w: 150, h, texto: '+', id: `cfg:${L.k}:+`, tam: 80 });
        c.fillStyle = CL.texto; c.font = `800 64px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(valor, x + cw / 2, by + h / 2, cw - 320);
      } else this.chip(c, regs, mira, { x, y: by, w: cw, h, texto: valor, id: `cfg:${L.k}:t`, tam: 62 });
    });
    const y = H - 122;
    if (pg > 0) this.chip(c, regs, mira, { x: 40, y, w: 260, h: 92, texto: '◀', id: 'pag:-1', tam: 60 });
    if (pg < paginas - 1) this.chip(c, regs, mira, { x: W - 300, y, w: 260, h: 92, texto: '▶', id: 'pag:1', tam: 60 });
    c.fillStyle = CL.texto; c.font = `800 54px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${pg + 1}/${paginas}`, W / 2, y + 46);
  }
  desenharCalib(c, W, H, y0, regs, mira) {
    const k = this.calib;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (!k) return;
    const nome = (a) => maiusculas(a === 'L1' ? 'Pular' : a);
    if (!k.fim) {
      const a = k.acao, rec = k.reconhecido, dir = !['A', 'B', 'C', 'D', 'L1', 'R1', '@'].includes(a);
      c.fillStyle = CL.suave; c.font = `800 64px ${FONTE}`; c.fillText(`${k.i + 1}/${k.passos.length}`, W / 2, y0 + 50);
      c.fillStyle = CL.texto; c.font = `800 110px ${FONTE}`; c.fillText(dir ? 'EMPURRE' : 'APERTE', W / 2, y0 + 180);
      c.fillStyle = CL.latao; c.font = `800 260px ${FONTE}`; c.fillText(nome(a), W / 2, y0 + 420, W - 80);
      c.fillStyle = rec ? CL.ok : CL.texto; c.font = `800 120px ${FONTE}`;
      c.fillText(rec ? '✓ OK' : `${Math.ceil(k.restante / 1000)} s`, W / 2, y0 + 660);
      if (!rec) { c.fillStyle = CL.latao; c.fillRect(80, y0 + 760, (W - 160) * (k.restante / k.espera), 24); }
      return;
    }
    c.fillStyle = CL.texto; c.font = `800 90px ${FONTE}`; c.fillText(k.cancelada ? 'CANCELADO' : 'PRONTO ✓', W / 2, y0 + 60);
    const lista = k.resumo(), passo = Math.min(120, 560 / lista.length);
    lista.forEach((L, i) => {
      c.fillStyle = L.novo ? CL.ok : CL.texto; c.font = `800 ${Math.min(72, passo - 14)}px ${FONTE}`;
      c.fillText(`${nome(L.acao)}  ✓`, W / 2, y0 + 180 + i * passo);
    });
    const yb = H - 170;
    this.chip(c, regs, mira, { x: 40, y: yb, w: 390, h: 130, texto: 'OK', id: 'menu', principal: true, tam: 56 });
    this.chip(c, regs, mira, { x: 455, y: yb, w: 390, h: 130, texto: 'REPETIR', id: 'calib:de-novo', tam: 56 });
    this.chip(c, regs, mira, { x: 870, y: yb, w: 390, h: 130, texto: 'PADRÃO', id: 'calib:padrao', tam: 56 });
  }
}
