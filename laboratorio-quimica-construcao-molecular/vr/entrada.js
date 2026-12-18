/* Diário dos BNs — Construção molecular VR: BNS VR Controller.
   Junta todas as entradas que um aluno pode ter no VR Box e as traduz em ações do laboratório:
   • controle Bluetooth no modo jogo (Gamepad API) e controles do WebXR (Quest);
   • controle no modo teclado (muitos VR Box mandam teclas);
   • toque na tela (a alavanca/botão magnético do próprio VR Box toca a tela) e o "select" do WebXR.
   Cada entrada física vira um texto (gp:b3, gp:e1-, tk:Enter, toque…). O mapa diz quais entradas valem para
   cada ação; o aluno pode recalibrar e o mapa fica guardado por modelo de controle.
   O botão Power nunca é usado: ele não chega ao navegador e desliga o controle. */

export const ACOES = ['A', 'B', 'C', 'D', 'L1', 'R1', '@'];
export const DIRECOES = ['frente', 'tras', 'esquerda', 'direita'];
export const NOMES = { A: 'A', B: 'B', C: 'C', D: 'D', L1: 'L1', R1: 'R1', '@': '@', frente: 'joystick para a frente', tras: 'joystick para trás', esquerda: 'joystick para a esquerda', direita: 'joystick para a direita' };
export const FUNCOES = {
  A: 'segurar: pegar o átomo (ou elemento) na mira e levá-lo com a cabeça; soltar: ele fica onde está; toque rápido: selecionar', B: 'cancelar, voltar, fechar painéis', C: 'abrir e fechar a tabela periódica', D: 'abrir e fechar o menu do laboratório',
  L1: 'trocar a ferramenta de manipulação', R1: 'confirmar', '@': 'trocar o modo de andar (contínuo, teleporte, parado)',
  frente: 'botão 360°: andar para a frente', tras: 'botão 360°: andar para trás', esquerda: 'botão 360°: passo lateral para a esquerda', direita: 'botão 360°: passo lateral para a direita'
};
export const MAPA_PADRAO = Object.freeze({
  A: ['gp:b0', 'tk:Enter', 'tk:Space', 'toque', 'xr:select'],
  B: ['gp:b1', 'tk:Backspace', 'tk:KeyB', 'xr:squeeze', 'nav:voltar'],
  C: ['gp:b2', 'tk:KeyC', 'tk:KeyT'],
  D: ['gp:b3', 'tk:KeyM'],
  L1: ['gp:b4', 'tk:KeyQ'],
  R1: ['gp:b5', 'tk:KeyE'],
  '@': ['gp:b8', 'tk:KeyN'],
  frente: ['gp:e1-', 'gp:e3-', 'gp:b12', 'tk:ArrowUp', 'tk:KeyW'],
  tras: ['gp:e1+', 'gp:e3+', 'gp:b13', 'tk:ArrowDown', 'tk:KeyS'],
  esquerda: ['gp:e0-', 'gp:e2-', 'gp:b14', 'tk:ArrowLeft', 'tk:KeyA'],
  direita: ['gp:e0+', 'gp:e2+', 'gp:b15', 'tk:ArrowRight', 'tk:KeyD']
});
const CHAVE = 'diario-bns-vr-controle';
const tipo = (id) => id.split(':')[0];

/** Texto curto para mostrar ao aluno o que foi reconhecido. */
export function descrever(id) {
  if (!id) return '—';
  const [t, r] = id.split(':');
  if (t === 'gp' && r[0] === 'b') return `botão ${r.slice(1)} do controle`;
  if (t === 'gp' && r[0] === 'e') return `eixo ${r.slice(1, -1)} do controle (${r.endsWith('+') ? '+' : '−'})`;
  if (t === 'tk') return `tecla ${r.replace(/^Key/, '').replace(/^Arrow/, 'seta ')}`;
  if (t === 'toque') return 'toque na tela (botão do VR Box)';
  if (t === 'xr') return r === 'select' ? 'gatilho/toque do WebXR' : 'aperto lateral do WebXR';
  if (t === 'nav') return 'voltar do aparelho (B do controle no Android)';
  return id;
}

/** Entradas físicas ativas agora: id → intensidade (0..1). */
export function lerFisico(gamepads, teclas, extras, zona = 0.25) {
  const f = new Map();
  const pos = (id, v) => { if (v > (f.get(id) || 0)) f.set(id, v); };
  for (const g of gamepads || []) {
    if (!g || g.connected === false) continue;
    (g.buttons || []).forEach((b, i) => { const v = b.pressed ? 1 : (b.value || 0) > 0.5 ? b.value : 0; if (v) pos(`gp:b${i}`, v); });
    (g.axes || []).forEach((a, i) => { if (Math.abs(a) > zona) pos(`gp:e${i}${a > 0 ? '+' : '-'}`, Math.min(1, Math.abs(a))); });
  }
  for (const k of teclas || []) pos(`tk:${k}`, 1);
  for (const x of extras || []) pos(x, 1);
  return f;
}

export class Mapeador {
  constructor(mapa = MAPA_PADRAO) {
    this.mapa = {};
    for (const k of [...ACOES, ...DIRECOES]) this.mapa[k] = [...(mapa[k] || MAPA_PADRAO[k])];
    // mapas salvos antes da trava do "voltar": o voltar do aparelho vale como B se nenhuma ação o usa
    if (!Object.values(this.mapa).some((l) => l.includes('nav:voltar'))) this.mapa.B.push('nav:voltar');
  }
  valor(acao, fisico) { let m = 0; for (const id of this.mapa[acao] || []) m = Math.max(m, fisico.get(id) || 0); return m; }
  /** troca as entradas do mesmo tipo (controle ou teclado) da ação pelas novas e tira essas entradas das outras ações */
  aplicar(acao, ids) {
    const tipos = new Set(ids.map(tipo));
    for (const k in this.mapa) if (k !== acao) this.mapa[k] = this.mapa[k].filter((x) => !ids.includes(x));
    this.mapa[acao] = [...ids, ...this.mapa[acao].filter((x) => !tipos.has(tipo(x)) && !ids.includes(x))];
  }
}

/* Alguns controles têm eixos que ficam parados longe do zero (gatilhos analógicos em −1, eixos que o Android
   inventa). Lidos como joystick, eles "seguram" uma direção para sempre: o aluno anda sozinho, ou o empurrão
   para o lado oposto se anula e o boneco não anda. Um eixo que aparece já perto do fim do curso é ignorado até
   passar pelo centro uma vez (aí ele é um joystick de verdade que estava empurrado na hora da conexão). */
export class EixosParados {
  constructor() { this.fora = new Map(); }
  /** devolve cópias dos controles com os eixos parados zerados */
  filtrar(gamepads) {
    const out = [];
    for (const g of gamepads || []) {
      if (!g || g.connected === false || !g.axes) { out.push(g); continue; }
      const k = `${g.index ?? '?'}|${g.id}`;
      if (!this.fora.has(k)) this.fora.set(k, new Set([...g.axes].map((a, i) => (Math.abs(a) > 0.9 ? i : -1)).filter((i) => i >= 0)));
      const f = this.fora.get(k);
      if (!f.size) { out.push(g); continue; }
      for (const i of [...f]) if (Math.abs(g.axes[i]) < 0.2) f.delete(i);
      out.push({ id: g.id, index: g.index, connected: g.connected, mapping: g.mapping, buttons: g.buttons, axes: [...g.axes].map((a, i) => (f.has(i) ? 0 : a)) });
    }
    return out;
  }
  ignorados(g) { return g ? [...(this.fora.get(`${g.index ?? '?'}|${g.id}`) || [])] : []; }
}

export class Entrada {
  constructor({ store = globalThis.localStorage, gamepads = () => [...(globalThis.navigator?.getGamepads?.() || [])] } = {}) {
    this.store = store; this.gamepads = gamepads;
    this.teclas = new Set(); this.extras = new Set();
    this.recentes = new Set(); // toques mais rápidos que um quadro (controle no modo teclado) valem por um quadro
    this.ant = new Set();
    this.controle = '*';
    this.m = new Mapeador(this.carregar('*'));
    this.captura = null;
    this.ultimoFisico = new Map();
    this.eixos = new EixosParados();
    this.idControleAtual();
  }
  get mapa() { return this.m.mapa; }
  lerTudo() { try { return JSON.parse(this.store?.getItem(CHAVE) || '{}') || {}; } catch { return {}; } }
  carregar(id) { const t = this.lerTudo(); return { ...MAPA_PADRAO, ...(t[id] || {}) }; }
  idControleAtual() {
    const g = this.gamepads().find((x) => x && x.connected !== false);
    const id = g ? g.id : '*';
    if (id !== this.controle) { this.controle = id; this.m = new Mapeador(this.carregar(id)); }
    return g || null;
  }
  aplicar(acao, ids) { this.m.aplicar(acao, ids); }
  salvar() {
    const t = this.lerTudo();
    t[this.controle] = this.m.mapa;
    try { this.store?.setItem(CHAVE, JSON.stringify(t)); } catch {}
  }
  restaurar() {
    const t = this.lerTudo(); delete t[this.controle];
    try { this.store?.setItem(CHAVE, JSON.stringify(t)); } catch {}
    this.m = new Mapeador(MAPA_PADRAO);
  }

  /** teclado e toque (o select do WebXR chega por pressionarExtra/soltarExtra) */
  ligar(alvoToque, { toqueVale = () => true } = {}) {
    this.aoTecla = (e) => { if (e.repeat) return; if (e.type === 'keydown') { this.teclas.add(e.code); this.recentes.add(`tk:${e.code}`); } else this.teclas.delete(e.code); };
    this.aoPerderFoco = () => { this.teclas.clear(); this.extras.delete('toque'); };
    this.aoTocar = (e) => { if (e.pointerType === 'touch' && toqueVale()) { this.extras.add('toque'); this.recentes.add('toque'); } };
    this.aoSoltarToque = (e) => { if (e.pointerType === 'touch') this.extras.delete('toque'); };
    /* o "voltar" do navegador, segurado pela trava (trava-voltar.js), vira um toque curto de B */
    this.aoVoltar = () => { this.pressionarExtra('nav:voltar'); clearTimeout(this.tmVoltar); this.tmVoltar = setTimeout(() => this.soltarExtra('nav:voltar'), 150); };
    addEventListener('cmvr-voltar', this.aoVoltar);
    addEventListener('keydown', this.aoTecla, true);
    addEventListener('keyup', this.aoTecla, true);
    addEventListener('blur', this.aoPerderFoco);
    this.alvoToque = alvoToque;
    alvoToque?.addEventListener('pointerdown', this.aoTocar, true);
    addEventListener('pointerup', this.aoSoltarToque, true);
    addEventListener('pointercancel', this.aoSoltarToque, true);
  }
  desligar() {
    removeEventListener('keydown', this.aoTecla, true);
    removeEventListener('keyup', this.aoTecla, true);
    removeEventListener('blur', this.aoPerderFoco);
    this.alvoToque?.removeEventListener('pointerdown', this.aoTocar, true);
    removeEventListener('pointerup', this.aoSoltarToque, true);
    removeEventListener('pointercancel', this.aoSoltarToque, true);
    removeEventListener('cmvr-voltar', this.aoVoltar);
    clearTimeout(this.tmVoltar);
    this.teclas.clear(); this.extras.clear();
  }
  pressionarExtra(id) { this.extras.add(id); this.recentes.add(id); }
  soltarExtra(id) { this.extras.delete(id); }

  /** Lê tudo uma vez por quadro. `extrasGamepads`: controles do WebXR. */
  atualizar(extrasGamepads = []) {
    this.idControleAtual();
    const fisico = lerFisico([...this.eixos.filtrar(this.gamepads()), ...extrasGamepads], this.teclas, new Set([...this.extras, ...this.recentes]));
    this.recentes.clear();
    this.ultimoFisico = fisico; this.lido = true;
    if (this.captura) this.verificarCaptura(fisico);
    const segurando = new Set(), desceu = new Set(), subiu = new Set();
    for (const a of ACOES) if (this.m.valor(a, fisico) >= 0.5) segurando.add(a);
    if (!this.captura) {
      for (const a of segurando) if (!this.ant.has(a)) desceu.add(a);
      for (const a of this.ant) if (!segurando.has(a)) subiu.add(a);
      this.ant = segurando;
    } else { this.ant = new Set(); segurando.clear(); }
    const v = (k) => (this.captura ? 0 : this.m.valor(k, fisico));
    const mover = [Math.max(-1, Math.min(1, v('direita') - v('esquerda'))), Math.max(-1, Math.min(1, v('frente') - v('tras')))];
    return { desceu, subiu, segurando, mover, fisico };
  }

  /** Espera a próxima entrada nova (para a calibração). Ignora o que já estava pressionado no começo. */
  capturar() {
    if (this.captura) this.captura.resolve(null);
    // o que já está pressionado AGORA não conta (lido no último quadro); sem leitura ainda, espera o próximo quadro.
    // Assim um botão apertado logo que a tela abre é reconhecido na hora, sem precisar soltar e apertar de novo.
    return new Promise((resolve) => { this.captura = { resolve, base: this.lido ? new Set(this.ultimoFisico.keys()) : null }; });
  }
  cancelarCaptura() { if (this.captura) { this.captura.resolve(null); this.captura = null; } }
  verificarCaptura(fisico) {
    const c = this.captura;
    if (!c.base) { c.base = new Set(fisico.keys()); return; }
    for (const id of [...c.base]) if (!fisico.has(id)) c.base.delete(id); // soltou: pode valer de novo
    for (const [id, v] of fisico) {
      if (c.base.has(id)) continue;
      if (id.startsWith('gp:e') && v < 0.6) continue; // eixo só conta quando empurrado de verdade
      this.captura = null;
      c.resolve(id);
      return;
    }
  }
}
