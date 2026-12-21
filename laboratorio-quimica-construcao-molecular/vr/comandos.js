/* Diário dos BNs — Construção molecular VR: a barra de comandos virtual (esquema de dois botões).
   Uma barra pequena e discreta à direita do aluno, com os comandos que antes ficavam nos botões físicos que não
   funcionam neste controle: visualização, construção e interface. Cada botão faz uma ação real; mirar com o ponto
   branco e apertar Pular aciona. Dá para esconder a barra: sobra um botão pequeno para reabri-la. */
import { PainelProprio, retanguloArredondado, FONTE } from './painel.js?v=construcao-20261221-2';
import { TEMAS } from './espelho.js?v=construcao-20261221-2';

const ES = TEMAS.escuro;

/* id → rótulo. `ativo(ctx)` destaca o botão enquanto o que ele controla está ligado */
export const GRUPOS = [
  { titulo: 'Visualização', itens: [
    { id: 'aproximar', texto: 'Aproximar' }, { id: 'afastar', texto: 'Afastar' },
    { id: 'girar-e', texto: 'Girar ◀' }, { id: 'girar-d', texto: 'Girar ▶' },
    { id: 'centralizar', texto: 'Centralizar' }, { id: 'reiniciar', texto: 'Reiniciar vista' }
  ] },
  { titulo: 'Construção', itens: [
    { id: 'adicionar', texto: 'Adicionar elemento' }, { id: 'remover', texto: 'Remover elemento' },
    { id: 'criar-lig', texto: 'Criar ligação' }, { id: 'remover-lig', texto: 'Remover ligação' },
    { id: 'tipo-lig', texto: 'Tipo da ligação' }, { id: 'desfazer', texto: 'Desfazer' },
    { id: 'refazer', texto: 'Refazer' }, { id: 'cancelar', texto: 'Cancelar', destaque: true }
  ] },
  { titulo: 'Interface', itens: [
    { id: 'tabela', texto: 'Tabela periódica', ativo: (p) => p.categoriaAtiva === 'elementos' },
    { id: 'ferramentas', texto: 'Ferramentas', ativo: (p) => !p.ferrOculta },
    { id: 'informacoes', texto: 'Informações', ativo: (p) => p.menuD.aberto === 'propriedades' || p.categoriaAtiva === 'molecula' },
    { id: 'geometria', texto: 'Geometria', ativo: (p) => p.modoAtual() === 'construir' },
    { id: 'polaridade', texto: 'Polaridade', ativo: (p) => p.modoAtual() === 'polaridade' },
    { id: 'menu', texto: 'Menu (A)', ativo: (p) => p.menuD.visivel },
    { id: 'esconder', texto: 'Esconder barra' }
  ] }
];

export const PX = [512, 1600], METROS = [0.4, 1.25];
const BH = 104, GAP = 10, TOPO = 24, TITULO = 52;

/** posição de cada botão no desenho (também usada nos testes): 2 colunas */
export function layout(W = PX[0]) {
  const regs = [];
  const cw = (W - 3 * 16) / 2;
  let y = TOPO;
  for (const g of GRUPOS) {
    const titulo = { y, titulo: g.titulo };
    y += TITULO;
    const itens = [];
    g.itens.forEach((it, i) => {
      itens.push({ ...it, x: 16 + (i % 2) * (cw + 16), y: y + Math.floor(i / 2) * (BH + GAP), w: cw, h: BH });
    });
    y += Math.ceil(g.itens.length / 2) * (BH + GAP) + 6;
    regs.push({ ...titulo, itens });
  }
  return { grupos: regs, altura: y };
}

export class ComandosVR {
  /** plat: a Plataforma (estado dos painéis); exec(id): executa o comando */
  constructor(E, plat, exec) {
    this.plat = plat; this.exec = exec; this.escondida = false;
    this.barra = new PainelProprio(E, { px: PX, metros: METROS, desenhar: (c, W, H, m) => this.desenharBarra(c, W, H, m) });
    this.chip = new PainelProprio(E, { px: [256, 112], metros: [0.2, 0.0875], desenhar: (c, W, H, m) => this.desenharChip(c, W, H, m) });
    this.barra.visivel = false; this.chip.visivel = false;
  }
  recriar(E) { this.barra.recriar(E); this.chip.recriar(E); }
  get paineis() { return [this.barra, this.chip]; }
  /** a barra aparece no esquema de dois botões; escondida, só o botão pequeno */
  mostrar(sim) { this.barra.visivel = sim && !this.escondida; this.chip.visivel = sim && this.escondida; }
  esconder(v) { this.escondida = v; this.barra.sujo = true; this.chip.sujo = true; }
  assinatura() {
    const p = this.plat;
    return GRUPOS.flatMap((g) => g.itens.map((i) => (i.ativo?.(p) ? 1 : 0))).join('') + (this.plat.ferrOculta ? 'f' : '');
  }
  atualizar() { this.barra.atualizar(this.assinatura()); this.chip.atualizar('c'); }
  acertar(raio) {
    const a = this.barra.acertar(raio) || this.chip.acertar(raio);
    return a ? { tipo: 'painel', ...a } : null;
  }
  marcar(mira) { for (const p of this.paineis) p.marcarMira(mira?.painel === p ? mira.regiao : null); }
  clicar(mira) {
    const r = mira.regiao;
    if (!r) return;
    if (r === 'abrir') { this.esconder(false); return; }
    if (r === 'esconder') { this.esconder(true); return; }
    this.exec(r);
  }
  pintar(olho) { for (const p of this.paineis) p.pintar(olho); }

  desenharBarra(c, W, H, mira) {
    const regs = [], L = layout(W);
    retanguloArredondado(c, 3, 3, W - 6, H - 6, 40); c.fillStyle = '#121620'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(236,232,223,0.18)'; c.stroke();
    c.textBaseline = 'middle';
    for (const g of L.grupos) {
      c.textAlign = 'left'; c.fillStyle = ES.mira; c.font = `700 28px ${FONTE}`;
      c.fillText(g.titulo.toUpperCase(), 24, g.y + TITULO / 2 + 4);
      for (const it of g.itens) {
        const naMira = mira === it.id, ativo = it.ativo?.(this.plat);
        retanguloArredondado(c, it.x, it.y, it.w, it.h, 24);
        c.fillStyle = naMira ? ES.mira : ativo ? 'rgba(227,182,94,0.2)' : it.destaque ? 'rgba(232,106,106,0.16)' : 'rgba(255,255,255,0.07)'; c.fill();
        c.lineWidth = naMira ? 6 : 3; c.strokeStyle = naMira ? '#ffe7b0' : ativo ? ES.mira : it.destaque ? '#e86a6a' : 'rgba(236,232,223,0.3)'; c.stroke();
        c.fillStyle = naMira ? '#15192a' : '#f3efe6'; c.font = `700 ${it.texto.length > 12 ? 29 : 33}px ${FONTE}`; c.textAlign = 'center';
        const sp = it.texto.length > 11 ? it.texto.indexOf(' ') : -1;
        if (sp > 0) { c.fillText(it.texto.slice(0, sp), it.x + it.w / 2, it.y + it.h / 2 - 17, it.w - 18); c.fillText(it.texto.slice(sp + 1), it.x + it.w / 2, it.y + it.h / 2 + 19, it.w - 18); }
        else c.fillText(it.texto, it.x + it.w / 2, it.y + it.h / 2 + 2, it.w - 18);
        regs.push({ x: it.x, y: it.y, w: it.w, h: it.h, id: it.id });
      }
    }
    return regs;
  }
  desenharChip(c, W, H, mira) {
    const naMira = mira === 'abrir';
    retanguloArredondado(c, 4, 4, W - 8, H - 8, 40);
    c.fillStyle = naMira ? ES.mira : '#121620'; c.fill(); c.lineWidth = 4; c.strokeStyle = naMira ? '#ffe7b0' : ES.mira; c.stroke();
    c.fillStyle = naMira ? '#15192a' : '#f3efe6'; c.font = `700 36px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Comandos', W / 2, H / 2 + 2, W - 24);
    return [{ x: 0, y: 0, w: W, h: H, id: 'abrir' }];
  }
}
