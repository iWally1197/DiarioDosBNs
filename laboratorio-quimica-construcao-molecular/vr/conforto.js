/* Diário dos BNs — Construção molecular VR: conforto e qualidade dentro do óculos.
   • QualidadeVR: a MESMA escolha de qualidade do laboratório (seletor "Qualidade gráfica" do painel Exibir), que no
     óculos se chama Econômico · Equilibrado · Qualidade. Metas de VR: quadros lentos dão enjoo, então o nível baixa
     antes (acima de ~24 ms por quadro) e só sobe com folga. Os níveis cortam EFEITOS antes de resolução: a imagem
     fica sempre perto da resolução real da tela (nada de imagem pequena ampliada, que embaça o texto); o que muda é
     o antisserrilhado da lente (MSAA), a filtragem dos painéis, o detalhe das esferas distantes e os rótulos.
     A correção da lente vale em todos os níveis (sem ela a imagem fica deformada no VR Box). A química nunca
     depende do nível. No VR não há limite de 30 quadros por segundo.
   • As configurações que o aluno muda sem tirar o óculos (menu D → Configurações): tamanho, andar, velocidade,
     bordas, estímulos, posição, brilho, qualidade e, no estéreo do site, as lentes. */
import { MODOS, NOMES_MODOS } from './locomocao.js?v=construcao-20261221-4';

/* dpr: densidade máxima do canvas (o celular tem ~2,6–3); escalaXR: fração da resolução do WebXR (nunca abaixo de 1);
   amostras: MSAA no caminho da lente; nitidez: amostras por pixel nos painéis de texto (4 = supersampling 2×2);
   aniso: filtragem anisotrópica; lod: quanto antes as esferas distantes perdem detalhe; foveacao: só no Quest */
export const NIVEIS_VR = {
  alto: { dpr: 3, escalaXR: 1.2, amostras: 4, nitidez: 4, aniso: 8, lod: 1, rotulos: 60, foveacao: 0, sombras: Infinity },
  medio: { dpr: 2.5, escalaXR: 1, amostras: 2, nitidez: 2, aniso: 4, lod: 1.4, rotulos: 40, foveacao: 0.5, sombras: 120 },
  baixo: { dpr: 2, escalaXR: 1, amostras: 0, nitidez: 1, aniso: 4, lod: 2, rotulos: 24, foveacao: 1, sombras: 40 }
};
export const NOMES_NIVEIS = { auto: 'Automática', alto: 'Qualidade', medio: 'Equilibrado', baixo: 'Econômico' };
export const ESCOLHAS = ['auto', 'alto', 'medio', 'baixo'];

/* A escada do modo automático, do mais caro ao mais leve. O alívio gradual do Econômico só encolhe a imagem dos olhos
   (nunca abaixo de ~1,5 px por px da página). `custo`: quanto a placa de vídeo trabalha, relativo ao Econômico cheio */
export const DEGRAUS = [
  { nivel: 'alto', escala: 1, custo: 3.2 }, { nivel: 'medio', escala: 1, custo: 1.9 },
  { nivel: 'baixo', escala: 1, custo: 1 }, { nivel: 'baixo', escala: 0.88, custo: 0.8 }, { nivel: 'baixo', escala: 0.76, custo: 0.62 }
];
const CHAVE_NIVEL = 'diario-bns-vr-nivel';

/** Observa o ritmo dos quadros e diz quando aliviar ou caprichar.
    A tela só entrega quadros no ritmo dela (16,7 ms a 60 Hz): um aparelho com folga também marca 16,7 ms. Por isso
    "folga" aqui é manter o ritmo da tela, e não ficar abaixo dele. Subir é uma tentativa: se os quadros piorarem logo
    depois, volta e espera o dobro do tempo antes de tentar de novo (o aparelho esquenta, o limite é real). */
export class Ritmo {
  constructor({ janela = 90, janelaMs = 2000, minimo = 15, baixarDepoisMs = 2500, subirDepoisMs = 10000, provaMs = 12000 } = {}) {
    Object.assign(this, { janela, janelaMs, minimo, baixarDepoisMs, subirDepoisMs, provaMs });
    this.espera = subirDepoisMs; this.periodo = 1000 / 60; this.gpuMs = 0; this.desde = null; this.subiuEm = -Infinity; this.reiniciar();
  }
  reiniciar() { this.v = []; this.inicio = null; }
  gpu(ms) { if (ms > 0 && ms < 200) this.gpuMs = this.gpuMs ? this.gpuMs * 0.8 + ms * 0.2 : ms; }
  /** depois de mudar de degrau */
  mudou(agora, subiu, razaoCusto = 1) { this.desde = agora; if (subiu) this.subiuEm = agora; this.gpuMs *= razaoCusto; this.reiniciar(); }
  registrar(ms, agora, custoAcima = Infinity) {
    if (this.desde == null) this.desde = agora;
    if (ms > 250) { this.reiniciar(); return null; } // voltou de outra aba ou abriu algo do sistema: não é lentidão
    if (this.inicio == null) this.inicio = agora;
    this.v.push(ms);
    if (this.v.length < this.janela && !(agora - this.inicio >= this.janelaMs && this.v.length >= this.minimo)) return null;
    const o = this.v.sort((a, b) => a - b), p90 = o[Math.floor(o.length * 0.9)], p20 = o[Math.floor(o.length * 0.2)];
    this.reiniciar();
    this.p90 = p90; this.fps = 1000 / o[o.length >> 1];
    this.periodo = Math.min(1000 / 60, Math.max(1000 / 144, p20)); // telas de 90 e 120 Hz também contam 60 quadros como bom
    const alvo = 1000 / 60, parado = agora - this.desde;
    if (p90 > alvo * 1.45 && parado > this.baixarDepoisMs) {
      if (agora - this.subiuEm < this.provaMs) this.espera = Math.min(120000, this.espera * 2); // a tentativa falhou
      return 'baixar';
    }
    const cabe = this.gpuMs ? this.gpuMs * custoAcima < alvo * 0.8 : true;
    if (p90 <= alvo * 1.2 && parado > this.espera && cabe) return 'subir';
    return null;
  }
}

export class QualidadeVR {
  /** lab: o ControleQualidade do laboratório (escolha salva, nível de partida, seletor do painel Exibir) */
  constructor(lab, { ritmo, store = globalThis.localStorage } = {}) {
    this.lab = lab; this.store = store;
    let salvo = null;
    try { salvo = store?.getItem(CHAVE_NIVEL); } catch {} // o nível que este aparelho sustentou da última vez
    const nivel = lab?.escolha && lab.escolha !== 'auto' ? lab.escolha : (NIVEIS_VR[salvo] ? salvo : lab?.nivel || 'medio');
    this.i = DEGRAUS.findIndex((d) => d.nivel === nivel);
    this.ritmo = ritmo || new Ritmo();
    this.ultimo = null; this.aoMudar = null;
  }
  get escolha() { return this.lab?.escolha || 'auto'; }
  get nivel() { return DEGRAUS[this.i].nivel; }
  /** aliviado: o Econômico automático reduziu a imagem dos olhos porque ainda faltava fluidez */
  get alivio() { return DEGRAUS[this.i].escala < 1; }
  get params() {
    if (this._pi !== this.i) { this._pi = this.i; this._p = { ...NIVEIS_VR[this.nivel], escalaOlho: DEGRAUS[this.i].escala }; }
    return this._p;
  }
  /* a mesma interface que o palco e a sessão usam no laboratório */
  /** densidade do canvas: a do aparelho, até o teto do nível (o teto de 2 do palco vale só no computador) */
  dpr() { return Math.min(globalThis.devicePixelRatio || 1, this.params.dpr); }
  esperar() { return false; }
  gpu(ms) { this.ritmo.gpu(ms); }
  desenhou(t) {
    if (this.ultimo != null) {
      const acima = DEGRAUS[this.i - 1];
      const d = this.ritmo.registrar(t - this.ultimo, t, acima ? acima.custo / DEGRAUS[this.i].custo : Infinity);
      if (this.escolha === 'auto') {
        if (d === 'baixar' && this.i < DEGRAUS.length - 1) this.irPara(this.i + 1, t);
        else if (d === 'subir' && this.i > 0) this.irPara(this.i - 1, t);
        else if (d === null && this.guardado !== this.nivel && this.ritmo.desde != null && t - this.ritmo.desde > this.ritmo.provaMs) { this.guardado = this.nivel; try { this.store?.setItem(CHAVE_NIVEL, this.nivel); } catch {} }
      }
    }
    this.ultimo = t;
  }
  irPara(i, t = this.ultimo ?? 0) {
    const de = this.i;
    if (i === de) return;
    this.i = i;
    this.ritmo.mudou(t, i < de, DEGRAUS[i].custo / DEGRAUS[de].custo); this.ultimo = null;
    this.aoMudar?.(this.nivel);
  }
  /** escolha do aluno (fica salva no laboratório e aparece no seletor do painel Exibir) */
  escolher(valor) {
    this.lab?.escolher?.(valor);
    const n = this.escolha === 'auto' ? (this.lab?.nivel || this.nivel) : this.escolha;
    this.ritmo.espera = this.ritmo.subirDepoisMs;
    this.irPara(DEGRAUS.findIndex((d) => d.nivel === n));
  }
  get descricao() { return this.escolha === 'auto' ? `Automática · agora ${NOMES_NIVEIS[this.nivel]}${this.alivio ? ' (aliviado)' : ''}` : NOMES_NIVEIS[this.nivel]; }
}

/* ---------- configurações ---------- */
export const LIMITES = {
  tamanho: [0.15, 0.8, 0.05],
  velocidade: [0.5, 2, 0.25],
  luz: [0.6, 1.6, 0.2],
  k1: [0, 0.6, 0.04],
  ipd: [0.05, 0.08, 0.002]
};
const num = (v, d = 1) => v.toFixed(d).replace('.', ',');

/** muda um ajuste numérico um passo para cima (+1) ou para baixo (−1), sem sair dos limites */
export function passoAjuste(a, k, sinal) {
  const [lo, hi, d] = LIMITES[k];
  const v = Math.min(hi, Math.max(lo, Math.round(((+a[k] || lo) + sinal * d) / d) * d));
  a[k] = +v.toFixed(4);
  if (k === 'k1') a.k2 = +(a.k1 * 0.45).toFixed(4);
  return a[k];
}

/* distância do átomo segurado (m); 0 = a distância em que ele estava quando foi pego */
export const DISTANCIAS = [0, 0.75, 1, 1.5, 2, 3];
const nomeDistancia = (d) => (d ? `${num(d, d % 1 ? 2 : 0).replace(/0$/, '')} m` : 'Onde ele estava');

/** liga/desliga ou passa para a próxima opção */
export function trocarAjuste(a, k, { qualidade } = {}) {
  if (k === 'andar') a.andar = MODOS[(MODOS.indexOf(a.andar) + 1) % MODOS.length];
  else if (k === 'qualidade') qualidade?.escolher(ESCOLHAS[(ESCOLHAS.indexOf(qualidade.escolha) + 1) % ESCOLHAS.length]);
  else if (k === 'distSegurar') a.distSegurar = DISTANCIAS[(DISTANCIAS.indexOf(+a.distSegurar || 0) + 1) % DISTANCIAS.length];
  else if (['vinheta', 'reduzir', 'lente', 'sentado', 'paineis'].includes(k)) a[k] = !a[k];
  else if (k === 'dicas') a.dicas = a.dicas === false;
  else if (k === 'pegarA') a.pegarA = a.pegarA === 'segurar' ? 'alternar' : 'segurar';
  return a[k];
}

/** as linhas do painel Configurações; tipo 'passo' = botões − e +, 'trocar' = um botão com o valor */
export function linhasConfig(a, { modo, qualidade } = {}) {
  const sn = (v) => (v ? 'Sim' : 'Não');
  const linhas = [
    { k: 'tamanho', rotulo: 'Tamanho das moléculas', valor: `${Math.round(a.tamanho * 100)} cm por Å`, tipo: 'passo' },
    { k: 'qualidade', rotulo: 'Qualidade gráfica', valor: qualidade ? qualidade.descricao : '—', tipo: 'trocar' },
    a.doisBotoes && { k: 'paineis', rotulo: 'Painéis sempre à vista', valor: sn(a.paineis), tipo: 'trocar', nota: 'Não: os menus só aparecem com o A.' },
    { k: 'andar', rotulo: 'Modo de andar', valor: NOMES_MODOS[a.andar] || a.andar, tipo: 'trocar' },
    !a.doisBotoes && { k: 'pegarA', rotulo: 'Pegar com o A', valor: a.pegarA === 'segurar' ? 'Segurar e soltar' : 'Apertar e apertar de novo', tipo: 'trocar' },
    { k: 'distSegurar', rotulo: 'Distância do átomo segurado', valor: nomeDistancia(+a.distSegurar || 0), tipo: 'trocar' },
    { k: 'dicas', rotulo: 'Dicas dos botões', valor: sn(a.dicas !== false), tipo: 'trocar', nota: 'Faixa discreta abaixo da visão.' },
    { k: 'velocidade', rotulo: 'Velocidade ao andar', valor: `${num(a.velocidade, 2).replace(/0$/, '')} m/s`, tipo: 'passo' },
    { k: 'vinheta', rotulo: 'Escurecer as bordas ao andar', valor: sn(a.vinheta), tipo: 'trocar' },
    { k: 'reduzir', rotulo: 'Reduzir estímulos visuais', valor: sn(a.reduzir), tipo: 'trocar', nota: 'Sem transições animadas.' },
    { k: 'sentado', rotulo: 'Posição', valor: a.sentado ? 'Sentado' : 'Em pé', tipo: 'trocar' },
    { k: 'luz', rotulo: 'Brilho do fundo', valor: `${Math.round(a.luz * 100)}%`, tipo: 'passo' }
  ];
  if (modo === 'estereo') linhas.push(
    { k: 'lente', rotulo: 'Corrigir a curvatura da lente', valor: sn(a.lente), tipo: 'trocar' },
    { k: 'k1', rotulo: 'Intensidade da correção', valor: `${Math.round(a.k1 * 100)}`, tipo: 'passo' },
    { k: 'ipd', rotulo: 'Distância entre as lentes', valor: `${Math.round(a.ipd * 1000)} mm`, tipo: 'passo' }
  );
  return linhas.filter(Boolean);
}
