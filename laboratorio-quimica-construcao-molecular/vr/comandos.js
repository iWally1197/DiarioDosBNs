/* Diário dos BNs — Construção molecular VR: a barra de comandos virtual (esquema de dois botões).
   Uma barra pequena e discreta à direita do aluno, com os comandos que antes ficavam nos botões físicos que não
   funcionam neste controle: visualização, construção e interface. Cada botão faz uma ação real; mirar com o ponto
   branco e apertar Pular aciona. Dá para esconder a barra: sobra um botão pequeno para reabri-la. */
import { PainelProprio, retanguloArredondado, FONTE } from './painel.js?v=construcao-20261221-4';
import { TEMAS } from './espelho.js?v=construcao-20261221-4';

const ES = TEMAS.escuro;

/* id → rótulo curto. Só uma aba aparece por vez; Desfazer e Cancelar ficam sempre à vista.
   `ativo(ctx)` destaca o botão enquanto o que ele controla está ligado */
export const GRUPOS = [
  { id: 'ver', titulo: 'VER', itens: [
    { id: 'aproximar', texto: 'PERTO' }, { id: 'afastar', texto: 'LONGE' },
    { id: 'girar-e', texto: '◀ GIRAR' }, { id: 'girar-d', texto: 'GIRAR ▶' },
    { id: 'centralizar', texto: 'CENTRO' }, { id: 'reiniciar', texto: 'INÍCIO' }
  ] },
  { id: 'editar', titulo: 'EDITAR', itens: [
    { id: 'adicionar', texto: 'ÁTOMOS' }, { id: 'remover', texto: 'REMOVER' },
    { id: 'criar-lig', texto: 'LIGAR' }, { id: 'remover-lig', texto: 'DESLIGAR' },
    { id: 'tipo-lig', texto: 'TIPO' }, { id: 'refazer', texto: 'REFAZER' }
  ] },
  { id: 'tela', titulo: 'TELA', itens: [
    { id: 'tabela', texto: 'TABELA', ativo: (p) => p.categoriaAtiva === 'elementos' },
    { id: 'informacoes', texto: 'DADOS', ativo: (p) => p.menuD.aberto === 'propriedades' || p.categoriaAtiva === 'molecula' },
    { id: 'geometria', texto: 'FORMA', ativo: (p) => p.modoAtual() === 'construir' },
    { id: 'polaridade', texto: 'POLAR', ativo: (p) => p.modoAtual() === 'polaridade' },
    { id: 'ferramentas', texto: 'BARRA', ativo: (p) => p.ferrAVista },
    { id: 'menu', texto: 'MENU', ativo: (p) => p.menuD.visivel },
    { id: 'esconder', texto: 'OCULTAR' }
  ] }
];
export const FIXOS = [{ id: 'desfazer', texto: 'DESFAZER' }, { id: 'cancelar', texto: 'CANCELAR', destaque: true }];
/** em que aba está o comando (null: está sempre à vista) */
export const abaDe = (id) => GRUPOS.find((g) => g.itens.some((i) => i.id === id))?.id || null;

export const PX = [560, 1120], METROS = [0.74, 1.48];
const BH = 150, GAP = 14, TOPO = 20, ABA = 110, M = 16;

/** posição de cada botão da aba (também usada nos testes): abas em cima, 2 colunas, fixos embaixo */
export function layout(aba = GRUPOS[0].id, W = PX[0]) {
  const cw = (W - 3 * M) / 2, aw = (W - 4 * M) / 3;
  const abas = GRUPOS.map((g, i) => ({ id: `aba:${g.id}`, texto: g.titulo, x: M + i * (aw + M), y: TOPO, w: aw, h: ABA, atual: g.id === aba }));
  const g = GRUPOS.find((x) => x.id === aba) || GRUPOS[0], y0 = TOPO + ABA + 24;
  const itens = g.itens.map((it, i) => ({ ...it, x: M + (i % 2) * (cw + M), y: y0 + Math.floor(i / 2) * (BH + GAP), w: cw, h: BH }));
  const yf = y0 + 4 * (BH + GAP) + 10;
  const fixos = FIXOS.map((it, i) => ({ ...it, x: M + i * (cw + M), y: yf, w: cw, h: BH }));
  return { abas, itens, fixos, altura: yf + BH + 20 };
}

export class ComandosVR {
  /** plat: a Plataforma (estado dos painéis); exec(id): executa o comando */
  constructor(E, plat, exec) {
    this.plat = plat; this.exec = exec; this.escondida = false; this.aba = 'ver';
    this.barra = new PainelProprio(E, { px: PX, metros: METROS, desenhar: (c, W, H, m) => this.desenharBarra(c, W, H, m) });
    this.chip = new PainelProprio(E, { px: [384, 144], metros: [0.36, 0.135], desenhar: (c, W, H, m) => this.desenharChip(c, W, H, m) });
    this.barra.visivel = false; this.chip.visivel = false;
  }
  recriar(E) { this.barra.recriar(E); this.chip.recriar(E); }
  get paineis() { return [this.barra, this.chip]; }
  /** a barra aparece no esquema de dois botões; escondida, só o botão pequeno */
  mostrar(sim) { this.barra.visivel = sim && !this.escondida; this.chip.visivel = sim && this.escondida; }
  /** visão limpa: a barra só aparece quando pedida no menu; levando um átomo sem ela, o botão pequeno é o CANCELAR */
  mostrarLimpo(aberta, levando) { this.barra.visivel = aberta; this.chip.visivel = levando && !aberta; this.cancelando = levando; }
  esconder(v) { if (this.plat.limpo) { this.plat.comandosAbertos = !v; return; } this.escondida = v; this.barra.sujo = true; this.chip.sujo = true; }
  assinatura() {
    const p = this.plat;
    return this.aba + GRUPOS.flatMap((g) => g.itens.map((i) => (i.ativo?.(p) ? 1 : 0))).join('');
  }
  atualizar() { if (this.barra.visivel) this.barra.atualizar(this.assinatura()); if (this.chip.visivel) this.chip.atualizar(this.plat.limpo ? 'x' : 'c'); }
  acertar(raio) {
    const a = this.barra.acertar(raio) || this.chip.acertar(raio);
    return a ? { tipo: 'painel', ...a } : null;
  }
  marcar(mira) { for (const p of this.paineis) p.marcarMira(mira?.painel === p ? mira.regiao : null); }
  clicar(mira) {
    const r = mira.regiao;
    if (!r) return;
    if (r.startsWith('aba:')) { this.aba = r.slice(4); this.barra.sujo = true; return; }
    if (r === 'abrir') { this.esconder(false); return; }
    if (r === 'esconder') { this.esconder(true); return; }
    this.exec(r);
  }
  pintar(olho) { for (const p of this.paineis) p.pintar(olho); }

  desenharBarra(c, W, H, mira) {
    const regs = [], L = layout(this.aba, W);
    retanguloArredondado(c, 3, 3, W - 6, H - 6, 40); c.fillStyle = '#121620'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(236,232,223,0.18)'; c.stroke();
    c.textBaseline = 'middle'; c.textAlign = 'center';
    for (const it of [...L.abas, ...L.itens, ...L.fixos]) {
      const naMira = mira === it.id, ativo = it.atual || it.ativo?.(this.plat);
      retanguloArredondado(c, it.x, it.y, it.w, it.h, 24);
      c.fillStyle = naMira ? ES.mira : it.atual ? '#f3efe6' : ativo ? '#5a4720' : it.destaque ? '#5c2224' : '#2a3040'; c.fill();
      c.lineWidth = naMira ? 8 : 4; c.strokeStyle = naMira ? '#ffe7b0' : ativo ? ES.mira : it.destaque ? '#ff8a8a' : '#6b7286'; c.stroke();
      c.fillStyle = naMira || it.atual ? '#15192a' : '#ffffff'; c.font = `800 ${it.atual !== undefined ? 40 : 46}px ${FONTE}`;
      c.fillText(it.texto, it.x + it.w / 2, it.y + it.h / 2 + 3, it.w - 18);
      regs.push({ x: it.x, y: it.y, w: it.w, h: it.h, id: it.id });
    }
    return regs;
  }
  desenharChip(c, W, H, mira) {
    retanguloArredondado(c, 4, 4, W - 8, H - 8, 40);
    const canc = this.plat.limpo;
    c.fillStyle = canc ? '#5c2224' : '#121620'; c.fill(); c.lineWidth = 5; c.strokeStyle = canc ? '#ff8a8a' : ES.mira; c.stroke();
    c.fillStyle = '#ffffff'; c.font = `800 62px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(canc ? 'CANCELAR' : 'BOTÕES', W / 2, H / 2 + 2, W - 24);
    return [{ x: 8, y: 8, w: W - 16, h: H - 16, id: canc ? 'cancelar' : 'abrir' }];
  }
}
