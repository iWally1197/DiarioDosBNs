/* Diário dos BNs — Construção molecular VR: tutorial dentro do óculos (menu D → Tutorial).
   Segue a ordem do tutorial do laboratório (tutoriais/labs/construcao-molecular.js) — escolher um elemento,
   colocar na bancada, ligar, girar, exemplos, painel da molécula — com os gestos do óculos. Cada passo avança
   sozinho quando o aluno faz o que ele pede; "Pular" e "Sair" ficam no cartão (mirar + A). */
import { PainelProprio, retanguloArredondado, FONTE } from './painel.js?v=construcao-20261221-3';
import { TEMAS } from './espelho.js?v=construcao-20261221-3';

const CL = TEMAS.claro;
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** c = contexto do quadro: { acao(x), atomos(), ligacoes(), arrastou(), pos(), alvo(), menuEx(), categoria(), menuD() } */
export const PASSOS_TUTORIAL = [
  { titulo: 'A mira', texto: 'O ponto branco no centro da visão é a mira. Olhe para um painel, um átomo ou a grade no chão.', feito: 'Tudo o que fica sob o ponto branco pode ser escolhido com A.', cond: (c) => !!c.alvo() },
  { titulo: 'Painel Elementos', texto: 'Aperte C para abrir ou fechar a tabela periódica.', feito: 'C abre e fecha a tabela; ela fica à sua esquerda.', cond: (c) => c.acao('C') },
  { titulo: 'Escolha um elemento', texto: 'Abra a tabela (C), mire o O, aperte A, leve até a grade e aperte A de novo.', feito: 'O átomo entrou na bancada, o mesmo do laboratório do computador.', cond: (c, i) => c.atomos() > i.atomos },
  { titulo: 'Faça uma ligação', texto: 'Leve um H e solte sobre o átomo da bancada. Na janela de ligação, R1 escolhe a opção mais adequada.', feito: 'Ligação feita. O painel Molécula mostra o nome e a geometria.', cond: (c, i) => c.ligacoes() > i.ligacoes },
  { titulo: 'Mova e gire', texto: 'Aperte A sobre um átomo, vire a cabeça e aperte A de novo. L1 troca entre Mover, Ajustar átomo e Girar.', feito: 'Os ângulos seguem a repulsão dos pares de elétrons.', cond: (c) => c.acao('L1') || c.arrastou() },
  { titulo: 'Exemplos prontos', texto: 'Na barra de cima, mire Exemplos e aperte A: água, metano, gás carbônico e outros.', feito: 'Escolher um exemplo coloca a molécula pronta na bancada.', cond: (c) => c.menuEx() },
  { titulo: 'Painel Molécula', texto: 'Na doca à esquerda, mire Molécula e aperte A: fórmula, nome, massa, geometria e polaridade.', feito: 'É o mesmo painel do computador.', cond: (c) => c.categoria() === 'molecula' },
  { titulo: 'Andar', texto: 'Use o joystick para andar em volta das moléculas. @ troca entre contínuo, teleporte e parado.', feito: 'Com o teleporte, olhe para a grade e aperte A.', cond: (c, i) => dist2(c.pos(), i.pos) > 0.6 || c.acao('@') },
  { titulo: 'Menu D', texto: 'Aperte D: o menu tem configurações, calibração do controle, ferramentas e este tutorial.', feito: 'Tutorial concluído. Bom trabalho!', cond: (c) => c.acao('D') || c.menuD() }
];

/* esquema de dois botões: A abre e fecha menus; Pular é o clique na mira; o resto está na barra de comandos */
export const PASSOS_TUTORIAL_DOIS = [
  { titulo: 'MIRE', texto: '◎ PONTO', feito: '✓ FEITO', cond: (c) => !!c.alvo() },
  { titulo: 'MENU', texto: 'APERTE  A', feito: '✓ FEITO', cond: (c) => c.menuD() },
  { titulo: 'ÁTOMO', texto: 'O → PULAR → GRADE', feito: '✓ FEITO', cond: (c, i) => c.atomos() > i.atomos },
  { titulo: 'LIGAÇÃO', texto: 'H SOBRE O', feito: '✓ FEITO', cond: (c, i) => c.ligacoes() > i.ligacoes },
  { titulo: 'MOVER', texto: 'PULAR → PULAR', feito: '✓ FEITO', cond: (c) => c.arrastou() },
  { titulo: 'BOTÕES', texto: 'À DIREITA →', feito: '✓ FEITO', cond: (c) => c.acao('A') && c.alvo()?.tipo === 'painel' },
  { titulo: 'EXEMPLOS', texto: 'BARRA DE CIMA', feito: '✓ FEITO', cond: (c) => c.menuEx() },
  { titulo: 'MOLÉCULA', texto: '← ESQUERDA', feito: '✓ FEITO', cond: (c) => c.categoria() === 'molecula' },
  { titulo: 'ANDAR', texto: 'CHÃO + PULAR', feito: '✓ FEITO', cond: (c, i) => dist2(c.pos(), i.pos) > 0.6 }
];

export class TutorialVR {
  constructor(E, { passos = PASSOS_TUTORIAL, agora = () => performance.now() } = {}) {
    this.passos = passos; this.agora = agora;
    this.ativo = false; this.i = 0; this.feitoAte = 0; this.acoes = new Set(); this.inicio = null;
    if (E) this.criar(E);
  }
  criar(E) {
    this.painel = new PainelProprio(E, { px: [1216, 512], metros: [1.38, 0.581], desenhar: (c, W, H, m) => this.desenhar(c, W, H, m) });
    this.painel.visivel = false;
  }
  iniciar(c) { this.ativo = true; this.concluido = false; this.i = 0; this.comecarPasso(c); }
  sair() { this.ativo = false; if (this.painel) this.painel.visivel = false; }
  comecarPasso(c) { this.acoes = new Set(); this.feitoAte = 0; this.inicio = { atomos: c.atomos(), ligacoes: c.ligacoes(), pos: [...c.pos()] }; }
  get passo() { return this.passos[this.i] || null; }
  get emFeito() { return this.feitoAte > 0; }
  /** a cada quadro: ações apertadas neste quadro + o contexto */
  atualizar(desceu, c) {
    if (!this.ativo) return;
    for (const a of desceu || []) this.acoes.add(a);
    const ctx = { ...c, acao: (a) => this.acoes.has(a) };
    if (this.feitoAte) {
      if (this.agora() < this.feitoAte) return;
      this.i++;
      if (this.i >= this.passos.length) { this.concluido = true; this.sair(); return; }
      this.comecarPasso(c);
      return;
    }
    if (this.passo.cond(ctx, this.inicio)) this.feitoAte = this.agora() + 1800;
  }
  pular(c) { if (!this.ativo) return; this.feitoAte = 0; this.i++; if (this.i >= this.passos.length) { this.concluido = true; this.sair(); } else this.comecarPasso(c); }
  assinatura() { return `${this.i}|${this.emFeito}`; }

  desenhar(c, W, H, mira) {
    const regs = [], p = this.passo;
    if (!p) return regs;
    retanguloArredondado(c, 3, 3, W - 6, H - 6, 36); c.fillStyle = CL.fundo; c.fill(); c.lineWidth = 4; c.strokeStyle = CL.latao; c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillStyle = CL.latao; c.font = `800 80px ${FONTE}`; c.fillText(p.titulo, 44, 108, W - 280);
    c.textAlign = 'right'; c.fillStyle = CL.suave; c.font = `800 56px ${FONTE}`; c.fillText(`${this.i + 1}/${this.passos.length}`, W - 44, 104);
    c.textAlign = 'center'; c.fillStyle = this.emFeito ? CL.ok : CL.texto; c.font = `800 92px ${FONTE}`;
    c.fillText(this.emFeito ? p.feito : p.texto, W / 2, 272, W - 88);
    const chip = (x, w, texto, id) => {
      const naMira = mira === id, y = H - 144, h = 112;
      retanguloArredondado(c, x, y, w, h, 40); c.fillStyle = naMira ? CL.mira : CL.chip; c.fill(); c.lineWidth = 4; c.strokeStyle = naMira ? CL.texto : CL.chipBorda; c.stroke();
      c.fillStyle = CL.texto; c.font = `800 56px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, x + w / 2, y + h / 2 + 3);
      regs.push({ x, y, w, h, id });
    };
    chip(44, 520, 'PRÓXIMO', 'tut:pular');
    chip(652, 520, 'SAIR', 'tut:sair');
    return regs;
  }
}
