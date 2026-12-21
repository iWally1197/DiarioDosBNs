/* Diário dos BNs — Construção molecular VR: o menu do laboratório (botão D).
   Um painel claro no estilo do laboratório, com as 9 opções:
     Tabela periódica · Elementos disponíveis · Moléculas construídas · Ferramentas químicas ·
     Propriedades dos elementos · Configurações · Calibração do controle · Tutorial · Sair do VR.
   Nada aqui refaz o laboratório: a tabela e as moléculas são os painéis do próprio laboratório; as ferramentas
   são os botões originais (A clica neles); as propriedades vêm dos mesmos dados da tabela lateral. O que é só do
   VR (configurações, calibração, tutorial) fica aqui. Mirar + A escolhe; B volta; D fecha. */
import { ELEMENTS, byZ, categoryOf, CATEGORIES, eletronsValencia } from '../quimica/dados.js?v=construcao-20261221-2';
import { comportamento, massaTexto, MAIS_USADOS } from '../ui/tabela.js?v=construcao-20261221-2';
import { groundConfig, formatConfig } from '../../laboratorio-quimica-tabela-periodica/eletrosfera.js?v=tabela-20261211-1';
import { PainelProprio, retanguloArredondado, quebrar, FONTE } from './painel.js?v=construcao-20261221-2';
import { TEMAS, imagemSvg } from './espelho.js?v=construcao-20261221-2';
import { linhasConfig, passoAjuste, trocarAjuste } from './conforto.js?v=construcao-20261221-2';
import { CalibracaoVR } from './calibracao.js?v=construcao-20261221-2';
import { descrever as descreverId } from './entrada.js?v=construcao-20261221-2';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
const CL = TEMAS.claro;
const SERIF = 'Fraunces, Georgia, serif';
const num = (v, d = 2) => Number(v).toFixed(d).replace('.', ',');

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
  { id: 'tabela', titulo: 'Tabela periódica', texto: 'Os 118 elementos no painel Elementos.', icone: () => svgCategoria('elementos') },
  { id: 'disponiveis', titulo: 'Elementos disponíveis', texto: 'Os mais usados, em casas grandes para mirar.', icone: () => svgDe('disponiveis') },
  { id: 'moleculas', titulo: 'Moléculas construídas', texto: 'Fórmula, nome, geometria e polaridade.', icone: () => svgCategoria('molecula') },
  { id: 'ferramentas', titulo: 'Ferramentas químicas', texto: 'Mover, desfazer, duplicar, separar, limpar, modos.', icone: () => svgDe('ferramentas') },
  { id: 'propriedades', titulo: 'Propriedades dos elementos', texto: 'A ficha do átomo ou elemento na mira.', icone: () => svgDe('propriedades') },
  { id: 'config', titulo: 'Configurações', texto: 'Tamanho, andar, conforto, lentes, qualidade.', icone: () => svgDe('config') },
  { id: 'calib', titulo: 'Calibração do controle', texto: 'Escolha o botão de cada ação, sem tirar o óculos.', icone: () => svgDe('calib') },
  { id: 'tutorial', titulo: 'Tutorial', texto: 'Passo a passo: mirar, pegar, ligar, andar.', icone: () => svgCategoria('aprender') },
  { id: 'sair', titulo: 'Sair do VR', texto: 'Volta ao laboratório do computador.', icone: () => svgDe('sair') }
];
const TITULOS = { disponiveis: 'Elementos disponíveis', ferramentas: 'Ferramentas químicas', propriedades: 'Propriedades dos elementos', config: 'Configurações', calib: 'Calibração do controle' };
const DESCRICOES = {
  menu: 'Mire uma opção e aperte A. B volta · D fecha.',
  disponiveis: 'Aperte A numa casa, leve o átomo até a bancada e aperte A de novo.',
  ferramentas: 'Os mesmos botões do laboratório. A aciona.',
  propriedades: 'Mire um átomo da bancada ou um elemento da tabela.',
  config: 'Ficam guardadas neste aparelho.',
  calib: 'Cada passo avança sozinho; sem pressionar nada, a ação fica como está.'
};

const DESCRICOES_DOIS = {
  menu: 'Mire uma opção e use Pular. A volta e fecha o menu.',
  disponiveis: 'Use Pular numa casa, aperte A para ver a bancada, leve o átomo e use Pular de novo.',
  ferramentas: 'Os mesmos botões do laboratório. Pular aciona.',
  propriedades: DESCRICOES.propriedades,
  config: DESCRICOES.config,
  calib: 'Aperte A, depois Pular, quando a tela pedir. Sem apertar nada, o passo avança.'
};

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
    this.painel = new PainelProprio(E, { px: [1300, 1100], metros: [1.3, 1.1], desenhar: (c, W, H, m) => this.desenhar(c, W, H, m) });
    this.painel.visivel = false;
  }
  get visivel() { return !!this.aberto; }
  get calibrando() { return !!(this.calib && !this.calib.fim); }
  abrir(v = 'menu') {
    if (this.calibrando && v !== 'calib') this.calib.cancelar();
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
    if (v === 'config') return `c|${linhasConfig(this.ctx.ajustes, { modo: this.ctx.modo(), qualidade: this.ctx.qualidade }).map((l) => l.valor + (l.nota || '')).join('|')}`;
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

  /** o texto de ajuda de cada tela do menu (muda com o esquema de botões) */
  descricao(v) { return (this.ctx.ajustes.doisBotoes ? DESCRICOES_DOIS[v] : DESCRICOES[v]) || ''; }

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
    if (r === 'ex') { this.fechar(); plat.menu = 'ex'; return; }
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
    const topo = this.cabecalho(c, W, regs, mira, v === 'menu' ? 'Menu do laboratório' : TITULOS[v], this.descricao(v), v !== 'menu');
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
    c.fillStyle = cor; c.font = `600 ${tam}px ${FONTE}`; c.textBaseline = 'middle'; c.textAlign = icone ? 'left' : 'center';
    c.fillText(texto, icone ? tx : x + w / 2, y + h / 2 + 2, w - (icone ? tx - x + 20 : 40));
    c.globalAlpha = 1;
    regs.push({ x, y, w, h, el, id, desligado });
  }
  cabecalho(c, W, regs, mira, titulo, descricao, voltar) {
    let x = 56;
    if (voltar) { this.chip(c, regs, mira, { x: 48, y: 40, w: 170, h: 72, texto: '← Menu', id: 'menu', tam: 30 }); x = 246; }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillStyle = CL.latao; c.font = `700 30px ${FONTE}`; c.fillText(titulo.toUpperCase(), x, 70, W - x - 160);
    c.fillStyle = CL.suave; c.font = `500 26px ${FONTE}`; c.fillText(descricao, x, 110, W - x - 160);
    this.chip(c, regs, mira, { x: W - 120, y: 40, w: 72, h: 72, texto: '×', id: 'fechar', tam: 44 });
    c.strokeStyle = CL.borda; c.lineWidth = 2; c.beginPath(); c.moveTo(48, 144); c.lineTo(W - 48, 144); c.stroke();
    return 170;
  }
  desenharMenu(c, W, H, y0, regs, mira) {
    const gap = 22, cw = (W - 96 - 2 * gap) / 3, ch = 268;
    OPCOES.forEach((o, i) => {
      const x = 48 + (i % 3) * (cw + gap), y = y0 + Math.floor(i / 3) * (ch + gap);
      const naMira = mira === o.id;
      retanguloArredondado(c, x, y, cw, ch, 26);
      c.fillStyle = naMira ? CL.mira : o.id === 'sair' ? '#f3ede2' : CL.chip; c.fill();
      c.lineWidth = naMira ? 5 : 3; c.strokeStyle = naMira ? CL.texto : CL.chipBorda; c.stroke();
      const ic = o.icone();
      if (ic) { const im = imagemSvg(ic, naMira ? '#15192a' : CL.latao, () => { this.painel.sujo = true; }); if (im.pronta) c.drawImage(im, x + 30, y + 28, 68, 68); }
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillStyle = CL.texto; c.font = `700 36px ${FONTE}`;
      quebrar(c, o.titulo, cw - 56).slice(0, 2).forEach((l, k) => c.fillText(l, x + 30, y + 140 + k * 40, cw - 50));
      const tl = quebrar(c, o.titulo, cw - 56).length > 1 ? 40 : 0;
      c.fillStyle = naMira ? '#3a2c08' : CL.suave; c.font = `500 25px ${FONTE}`;
      quebrar(c, o.texto, cw - 56).slice(0, tl ? 1 : 2).forEach((l, k) => c.fillText(l, x + 30, y + 186 + tl + k * 32, cw - 50));
      regs.push({ x, y, w: cw, h: ch, id: o.id });
    });
    c.fillStyle = CL.suave; c.font = `500 26px ${FONTE}`; c.textAlign = 'center';
    c.fillText(this.ctx.ajustes.doisBotoes ? 'Pular escolhe · A abre e fecha o menu' : 'A escolhe · B volta · D abre e fecha o menu', W / 2, H - 34);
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
      c.fillStyle = CL.suave; c.font = `600 24px ${FONTE}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(String(z), x + 16, y + 34);
      c.fillStyle = CL.texto; c.font = `700 76px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e.symbol, x + s / 2, y + s / 2 + 4);
      c.font = `500 23px ${FONTE}`; c.fillText(e.name, x + s / 2, y + s - 24, s - 16);
      c.globalAlpha = 1;
      regs.push({ x, y, w: s, h: s, id: `z:${z}`, z });
    });
    const yb = y0 + Math.ceil(this.rapidos.length / cols) * (s + gap) + 6;
    this.chip(c, regs, mira, { x: 48, y: yb, w: 520, h: 80, texto: 'Tabela periódica completa', id: 'tabela', icone: svgCategoria('elementos') });
  }
  desenharFerramentas(c, W, H, y0, regs, mira) {
    const secao = (t, y) => { c.fillStyle = CL.latao; c.font = `700 26px ${FONTE}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(t.toUpperCase(), 56, y); return y + 22; };
    let y = secao('Construção', y0 + 10);
    const cw = (W - 96 - 20) / 2, h = 78;
    $$('#cm-ferramentas button').forEach((b, i) => {
      const x = 48 + (i % 2) * (cw + 20), yy = y + Math.floor(i / 2) * (h + 14);
      this.chip(c, regs, mira, { x, y: yy, w: cw, h, texto: b.getAttribute('aria-label') || txt(b), el: b, icone: b.querySelector('svg'), ativo: b.getAttribute('aria-pressed') === 'true', desligado: b.disabled, tam: 30 });
    });
    y += Math.ceil($$('#cm-ferramentas button').length / 2) * (h + 14) + 30;
    y = secao('Análise e visualização', y);
    const outros = [...$$('.cm-modos [data-modo]').map((b) => ({ el: b, texto: txt(b), ativo: b.getAttribute('aria-selected') === 'true' })),
      ...['#cm-vista', '#cm-estilo'].map((s) => $(s)).filter(Boolean).map((b) => ({ el: b, texto: b.id === 'cm-vista' ? 'Fórmulas 2D' : txt(b), ativo: b.getAttribute('aria-pressed') === 'true' })),
      { id: 'ex', texto: 'Exemplos', icone: $('#cm-bt-ex svg') }];
    outros.forEach((o, i) => {
      const x = 48 + (i % 2) * (cw + 20), yy = y + Math.floor(i / 2) * (h + 14);
      this.chip(c, regs, mira, { x, y: yy, w: cw, h, texto: o.texto, el: o.el || null, id: o.id || null, icone: o.icone || o.el?.querySelector('svg'), ativo: o.ativo, tam: 30 });
    });
  }
  desenharPropriedades(c, W, H, y0, regs, mira) {
    const z = this.zFicha;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    if (!z) {
      c.fillStyle = CL.texto; c.font = `600 34px ${FONTE}`;
      quebrar(c, 'Mire um átomo da bancada ou um elemento da tabela: a ficha dele aparece aqui.', W - 140).forEach((l, i) => c.fillText(l, 64, y0 + 60 + i * 44));
      return;
    }
    const e = byZ(z), cat = categoryOf(e.category), s = 250, x0 = 56, y = y0 + 6;
    retanguloArredondado(c, x0, y, s, s, 26); c.fillStyle = clara(COR_CAT[e.category] || '#999999'); c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(21,25,42,0.22)'; c.stroke();
    c.fillStyle = CL.suave; c.font = `600 30px ${FONTE}`; c.fillText(String(z), x0 + 20, y + 44);
    c.fillStyle = CL.texto; c.font = `700 110px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e.symbol, x0 + s / 2, y + s / 2 + 6);
    c.font = `500 26px ${FONTE}`; c.fillText(massaTexto(e), x0 + s / 2, y + s - 30);
    const x = x0 + s + 40, wv = W - x - 56;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillStyle = CL.texto; c.font = `700 56px ${SERIF}`; c.fillText(e.name, x, y + 56, wv);
    c.fillStyle = CL.latao; c.font = `600 28px ${FONTE}`; c.fillText(cat?.one || cat?.name || '', x, y + 98, wv);
    let conf = '';
    try { conf = formatConfig(groundConfig(z).subshells, { abbreviated: true, z }); } catch {}
    const linhas = [
      ['Número atômico', String(z)],
      ['Massa atômica', `${massaTexto(e)} u`],
      ['Eletronegatividade', e.en != null ? `${num(e.en)} (Pauling)` : '—'],
      ['Elétrons de valência', String(eletronsValencia(z))],
      ['Configuração eletrônica', conf || '—'],
      ['Nox mais comuns', e.ox?.length ? e.ox.map((n) => (n > 0 ? `+${n}` : String(n).replace('-', '−'))).join(', ') : '—']
    ];
    let yy = y + 146;
    for (const [k, v] of linhas) {
      c.fillStyle = CL.suave; c.font = `500 27px ${FONTE}`; c.fillText(k, x, yy);
      c.fillStyle = CL.texto; c.font = `600 29px ${FONTE}`; c.textAlign = 'right'; c.fillText(v, W - 56, yy, wv * 0.56); c.textAlign = 'left';
      yy += 44;
    }
    yy = Math.max(yy, y + s) + 34;
    c.strokeStyle = CL.borda; c.lineWidth = 2; c.beginPath(); c.moveTo(48, yy - 18); c.lineTo(W - 48, yy - 18); c.stroke();
    c.fillStyle = CL.latao; c.font = `700 26px ${FONTE}`; c.fillText('NA BANCADA', 56, yy + 16); yy += 54;
    c.fillStyle = CL.texto; c.font = `500 29px ${FONTE}`;
    for (const l of quebrar(c, comportamento(z), W - 112).slice(0, 3)) { c.fillText(l, 56, yy); yy += 38; }
    yy += 20;
    c.fillStyle = CL.suave; c.font = `500 27px ${FONTE}`;
    for (const l of quebrar(c, e.description || '', W - 112).slice(0, Math.max(0, Math.floor((H - 40 - yy) / 36)))) { c.fillText(l, 56, yy); yy += 36; }
  }
  desenharConfig(c, W, H, y0, regs, mira) {
    const linhas = linhasConfig(this.ctx.ajustes, { modo: this.ctx.modo(), qualidade: this.ctx.qualidade });
    const gap = 10, h = Math.max(48, Math.min(66, Math.floor((H - y0 - 48) / linhas.length) - gap)); // cabe sempre no painel
    let y = y0;
    for (const L of linhas) {
      c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillStyle = CL.texto; c.font = `600 30px ${FONTE}`; c.fillText(L.rotulo, 56, y + (L.nota ? h / 2 - 12 : h / 2), 470);
      if (L.nota) { c.fillStyle = CL.suave; c.font = `500 22px ${FONTE}`; c.fillText(L.nota, 56, y + h / 2 + 18, 470); }
      if (L.tipo === 'passo') {
        c.fillStyle = CL.texto; c.font = `600 30px ${FONTE}`; c.textAlign = 'right'; c.fillText(L.valor, W - 270, y + h / 2, 380);
        this.chip(c, regs, mira, { x: W - 240, y, w: 86, h, texto: '−', id: `cfg:${L.k}:-`, tam: 42 });
        this.chip(c, regs, mira, { x: W - 134, y, w: 86, h, texto: '+', id: `cfg:${L.k}:+`, tam: 42 });
      } else this.chip(c, regs, mira, { x: W - 560, y, w: 512, h, texto: L.valor, id: `cfg:${L.k}:t`, tam: 29 });
      y += h + gap;
    }
    if (this.ctx.modo() === 'webxr') { c.fillStyle = CL.suave; c.font = `500 24px ${FONTE}`; c.textAlign = 'left'; c.fillText('No WebXR, o navegador ajusta as lentes.', 56, y + 24); }
  }
  desenharCalib(c, W, H, y0, regs, mira) {
    const k = this.calib;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    if (!k) return;
    if (!k.fim) {
      const a = k.acao, dir = !['A', 'B', 'C', 'D', 'L1', 'R1', '@'].includes(a), r = k.resumo().find((x) => x.acao === a);
      c.fillStyle = CL.latao; c.font = `700 28px ${FONTE}`; c.fillText(`PASSO ${k.i + 1} DE ${k.passos.length}`, 56, y0 + 40);
      c.fillStyle = CL.texto; c.font = `700 56px ${SERIF}`;
      quebrar(c, dir ? `Empurre o ${r.nome}` : `Pressione o botão para ${r.nome}`, W - 112).slice(0, 2).forEach((l, i) => c.fillText(l, 56, y0 + 118 + i * 64));
      c.fillStyle = CL.suave; c.font = `500 30px ${FONTE}`; c.fillText(`Função: ${r.funcao}.`, 56, y0 + 250, W - 112);
      const rec = k.reconhecido;
      retanguloArredondado(c, 56, y0 + 300, W - 112, 96, 24); c.fillStyle = rec ? '#e3f2e8' : CL.chip; c.fill(); c.lineWidth = 3; c.strokeStyle = rec ? CL.ok : CL.chipBorda; c.stroke();
      c.fillStyle = rec ? CL.ok : CL.texto; c.font = `600 34px ${FONTE}`; c.textBaseline = 'middle';
      c.fillText(rec ? `Reconhecido: ${descreverId(rec)}` : `Esperando… ${Math.ceil(k.restante / 1000)} s`, 84, y0 + 348, W - 170);
      if (!rec) { const f = k.restante / k.espera; c.fillStyle = CL.latao; c.fillRect(56, y0 + 410, (W - 112) * f, 8); }
      c.textBaseline = 'alphabetic'; c.fillStyle = CL.suave; c.font = `500 27px ${FONTE}`;
      quebrar(c, 'Sem pressionar nada, o passo avança e a ação continua com o botão de antes. Não use o botão Power: ele desliga o controle. Esc no teclado sai do VR.', W - 112).forEach((l, i) => c.fillText(l, 56, y0 + 480 + i * 36));
      return;
    }
    c.fillStyle = CL.texto; c.font = `700 46px ${SERIF}`; c.fillText(k.cancelada ? 'Calibração interrompida' : 'Seu controle ficou assim', 56, y0 + 50);
    const lista = k.resumo();
    lista.forEach((L, i) => {
      const col = i % 2, x = 56 + col * ((W - 112) / 2), y = y0 + 100 + Math.floor(i / 2) * 58;
      c.fillStyle = CL.texto; c.font = `700 28px ${FONTE}`; c.fillText(L.nome.replace('joystick para ', 'joystick '), x, y, 230);
      c.fillStyle = L.novo ? CL.ok : CL.suave; c.font = `500 25px ${FONTE}`; c.fillText(L.texto, x + 240, y, (W - 112) / 2 - 260);
    });
    const yb = y0 + 100 + Math.ceil(lista.length / 2) * 58 + 20;
    this.chip(c, regs, mira, { x: 48, y: yb, w: 300, h: 80, texto: 'Concluir', id: 'menu', principal: true });
    this.chip(c, regs, mira, { x: 368, y: yb, w: 330, h: 80, texto: 'Calibrar de novo', id: 'calib:de-novo' });
    this.chip(c, regs, mira, { x: 718, y: yb, w: 360, h: 80, texto: 'Restaurar o padrão', id: 'calib:padrao' });
  }
}
