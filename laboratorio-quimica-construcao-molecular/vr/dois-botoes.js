/* Diário dos BNs — Construção molecular VR: o esquema de DOIS BOTÕES.
   Muitos controles de VR Box só entregam ao navegador dois botões de verdade. Neste esquema (padrão), só eles valem:
     • A     → abre e fecha os menus (nada mais: não pega, não solta, não cancela);
     • Pular → o clique universal na mira (o ponto branco do centro da visão): aciona o botão do painel que estiver
               na mira ou, não havendo botão, pega e solta (alternando) o átomo ou o elemento da tabela.
   Os outros comandos (cancelar, desfazer, aproximar, girar, ligações…) são botões virtuais da barra de comandos
   (comandos.js) e dos painéis do laboratório, todos acionados com o Pular.
   Dois cliques rápidos no Pular abrem a aba Ligações Químicas (ligacoes.js).
   O botão do VR Box que toca a tela (e o "select" do WebXR) vale como Pular: é o clique do aparelho.
   Este arquivo não depende do navegador: tudo aqui é lógica testável. */

export const PASSOS_DOIS = ['A', 'L1'];
export const NOMES_DOIS = { A: 'A', L1: 'Pular' };
export const FUNCOES_DOIS = { A: 'abre e fecha os menus', L1: 'clique: aciona o botão na mira, pega e solta átomos' };
/* entradas que vêm do aparelho (toque na tela, select do WebXR): fazem o papel do Pular, nunca do A */
export const ENTRADAS_CLIQUE = ['toque', 'xr:select'];
export const INTERVALO_MIN = 180; // ms: dois apertos mais próximos que isto valem como um só (trepidação do botão)
export const INTERVALO_CLIQUE = 80; // no Pular o filtro é menor: senão o segundo clique do duplo seria engolido
export const JANELA_DUPLO = 320; // ms entre os dois apertos para valer como duplo clique

/** ids físicos que valem para o botão A (menus) e para o Pular (clique), dado o mapa do controle */
export function idsDosBotoes(mapa) {
  const A = (mapa.A || []).filter((x) => !ENTRADAS_CLIQUE.includes(x));
  const L1 = [...new Set([...(mapa.L1 || []), ...ENTRADAS_CLIQUE])];
  return { A, L1 };
}

/** Lê os dois botões a cada quadro e devolve só as bordas (um clique por aperto). */
export class DoisBotoes {
  constructor({ intervalo = INTERVALO_MIN } = {}) { this.intervalo = intervalo; this.ant = { menu: false, clique: false }; this.ultimo = { menu: -1e9, clique: -1e9 }; }
  /** fisico: Map id → intensidade (Entrada.atualizar().fisico); agora em ms. */
  ler(fisico, mapa, agora) {
    const ids = idsDosBotoes(mapa), sai = { menu: false, clique: false, segurando: false };
    const pres = (l) => l.some((id) => (fisico?.get(id) || 0) >= 0.5);
    const atual = { menu: pres(ids.A), clique: pres(ids.L1) };
    for (const k of ['menu', 'clique']) {
      if (atual[k] && !this.ant[k] && agora - this.ultimo[k] >= (k === 'clique' ? Math.min(this.intervalo, INTERVALO_CLIQUE) : this.intervalo)) { sai[k] = true; this.ultimo[k] = agora; }
    }
    sai.segurando = atual.clique;
    this.ant = atual;
    return sai;
  }
  zerar() { this.ant = { menu: false, clique: false }; }
}

/** Separa o clique simples do duplo. O simples só é entregue quando a janela passa sem um segundo aperto;
    o duplo não entrega nenhum simples. `ctx` é o que estava na mira no momento do (primeiro) aperto. */
export class CliqueDuplo {
  constructor({ janela = JANELA_DUPLO } = {}) { this.janela = janela; this.limpar(); }
  limpar() { this.pendente = null; this.ignorarAte = -1e9; }
  get ctx() { return this.pendente?.ctx || null; }
  /** um aperto: { duplo: ctx } se completou um duplo; { simples: ctx } se havia um anterior já vencido */
  apertar(agora, ctx) {
    if (agora < this.ignorarAte) return {}; // um terceiro aperto colado no duplo não vira seleção
    const p = this.pendente;
    if (p && agora - p.t <= this.janela) { this.pendente = null; this.ignorarAte = agora + this.janela; return { duplo: p.ctx }; }
    this.pendente = { t: agora, ctx };
    return p ? { simples: p.ctx } : {};
  }
  /** o contexto do clique simples cuja janela acabou, ou null */
  vencido(agora) { return this.pendente && agora - this.pendente.t > this.janela ? this.descarregar() : null; }
  /** entrega já o clique pendente (o aluno fez outra coisa: A ou um botão de painel) */
  descarregar() { const c = this.ctx; this.pendente = null; return c; }
}

/** A: um aperto, uma ação. Fecha o que estiver aberto, do mais interno para o mais externo; sem nada aberto, abre o menu. */
export function alternarMenuA(plat) {
  const m = plat.menuD;
  if (plat.ligacoes?.aberta) { plat.ligacoes.fechar(); return 'fechou'; } // aba Ligações Químicas
  if (plat.menu) { plat.menu = null; return 'fechou'; } // Exemplos / Experimentos
  if (m.aberto) {
    if (m.aberto !== 'menu') { m.abrir('menu'); return 'voltou'; } // submenu → menu principal
    m.fechar(); return 'fechou';
  }
  if (plat.limpo && plat.fecharPaineis?.()) return 'fechou'; // visão limpa: a tabela ou a janela aberta também são menus
  plat.oculto = false;
  m.abrir('menu');
  return 'abriu';
}

/** o "est" que a interação de átomos (interacao.js) entende, vindo dos dois botões: o Pular faz o papel de "A" */
export function estParaInteracao(b, { cancelar = false } = {}) {
  return {
    desceu: new Set([...(b.clique ? ['A'] : []), ...(cancelar ? ['B'] : [])]),
    subiu: new Set(), segurando: new Set(b.segurando ? ['A'] : []), mover: [0, 0], fisico: new Map()
  };
}
