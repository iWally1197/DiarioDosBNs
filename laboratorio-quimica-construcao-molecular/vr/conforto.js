/* Diário dos BNs — Construção molecular VR: conforto e qualidade dentro do óculos.
   • QualidadeVR: a MESMA escolha de qualidade do laboratório (Automática, Alto, Médio, Baixo — o seletor
     "Qualidade gráfica" do painel Exibir), com metas mais exigentes no VR: quadros lentos dão enjoo, então o nível
     baixa antes (acima de ~24 ms por quadro) e só sobe com folga. Cada nível muda só a resolução, a correção da
     lente e o número de rótulos; a química nunca depende do nível. No Baixo o VR não limita a 30 quadros por
     segundo (no óculos isso incomoda mais que a resolução menor).
   • As configurações que o aluno muda sem tirar o óculos (menu D → Configurações): tamanho, andar, velocidade,
     bordas, estímulos, posição, brilho, qualidade e, no estéreo do site, as lentes. */
import { Adaptador, ROTULOS, abaixo, acima } from '../../laboratorio-3d/qualidade.js?v=lab3d-20261209-2';
import { MODOS, NOMES_MODOS } from './locomocao.js?v=construcao-20261215-5';

export const NIVEIS_VR = {
  alto: { escala: 1, dpr: 2, lente: true, rotulos: 60 },
  medio: { escala: 0.85, dpr: 1.5, lente: true, rotulos: 40 },
  baixo: { escala: 0.7, dpr: 1, lente: false, rotulos: 24 }
};
export const ESCOLHAS = ['auto', 'alto', 'medio', 'baixo'];

export class QualidadeVR {
  /** lab: o ControleQualidade do laboratório (escolha salva, nível de partida, seletor do painel Exibir) */
  constructor(lab, { adaptador } = {}) {
    this.lab = lab;
    this.nivel = lab?.escolha && lab.escolha !== 'auto' ? lab.escolha : (lab?.nivel || 'medio');
    this.adaptador = adaptador || new Adaptador({ baixarAcimaMs: 24, subirAbaixoMs: 14, intervaloMs: 3000, subirDepoisMs: 12000 });
    this.ultimo = null; this.aoMudar = null;
  }
  get escolha() { return this.lab?.escolha || 'auto'; }
  get params() { return NIVEIS_VR[this.nivel]; }
  /* a mesma interface que o palco e a sessão usam no laboratório */
  dpr(maximo = 2) { return Math.min(globalThis.devicePixelRatio || 1, this.params.dpr, maximo); }
  esperar() { return false; }
  desenhou(t) {
    if (this.ultimo != null && this.escolha === 'auto') {
      const d = this.adaptador.registrar(t - this.ultimo, t);
      if (d === 'baixar' && this.nivel !== 'baixo') this.trocar(abaixo(this.nivel));
      else if (d === 'subir' && this.nivel !== 'alto') this.trocar(acima(this.nivel));
    }
    this.ultimo = t;
  }
  /** escolha do aluno (fica salva no laboratório e aparece no seletor do painel Exibir) */
  escolher(valor) {
    this.lab?.escolher?.(valor);
    this.trocar(this.escolha === 'auto' ? (this.lab?.nivel || this.nivel) : this.escolha);
  }
  trocar(nivel) {
    if (!NIVEIS_VR[nivel]) return;
    const mudou = nivel !== this.nivel;
    this.nivel = nivel; this.adaptador.reiniciar(); this.ultimo = null;
    if (mudou) this.aoMudar?.(nivel);
  }
  get descricao() { return this.escolha === 'auto' ? `Automática · agora ${ROTULOS[this.nivel]}` : ROTULOS[this.nivel]; }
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

/** liga/desliga ou passa para a próxima opção */
export function trocarAjuste(a, k, { qualidade } = {}) {
  if (k === 'andar') a.andar = MODOS[(MODOS.indexOf(a.andar) + 1) % MODOS.length];
  else if (k === 'qualidade') qualidade?.escolher(ESCOLHAS[(ESCOLHAS.indexOf(qualidade.escolha) + 1) % ESCOLHAS.length]);
  else if (['vinheta', 'reduzir', 'lente', 'sentado'].includes(k)) a[k] = !a[k];
  return a[k];
}

/** as linhas do painel Configurações; tipo 'passo' = botões − e +, 'trocar' = um botão com o valor */
export function linhasConfig(a, { modo, qualidade } = {}) {
  const sn = (v) => (v ? 'Sim' : 'Não');
  const linhas = [
    { k: 'tamanho', rotulo: 'Tamanho das moléculas', valor: `${Math.round(a.tamanho * 100)} cm por Å`, tipo: 'passo' },
    { k: 'andar', rotulo: 'Modo de andar', valor: NOMES_MODOS[a.andar] || a.andar, tipo: 'trocar' },
    { k: 'velocidade', rotulo: 'Velocidade ao andar', valor: `${num(a.velocidade, 2).replace(/0$/, '')} m/s`, tipo: 'passo' },
    { k: 'vinheta', rotulo: 'Escurecer as bordas ao andar', valor: sn(a.vinheta), tipo: 'trocar' },
    { k: 'reduzir', rotulo: 'Reduzir estímulos visuais', valor: sn(a.reduzir), tipo: 'trocar', nota: 'Sem transições animadas.' },
    { k: 'sentado', rotulo: 'Posição', valor: a.sentado ? 'Sentado' : 'Em pé', tipo: 'trocar' },
    { k: 'luz', rotulo: 'Brilho do fundo', valor: `${Math.round(a.luz * 100)}%`, tipo: 'passo' },
    { k: 'qualidade', rotulo: 'Qualidade gráfica', valor: qualidade ? qualidade.descricao : '—', tipo: 'trocar' }
  ];
  if (modo === 'estereo') linhas.push(
    { k: 'lente', rotulo: 'Corrigir a curvatura da lente', valor: sn(a.lente), tipo: 'trocar', nota: qualidade?.nivel === 'baixo' ? 'Desligada no nível Baixo.' : '' },
    { k: 'k1', rotulo: 'Intensidade da correção', valor: `${Math.round(a.k1 * 100)}`, tipo: 'passo' },
    { k: 'ipd', rotulo: 'Distância entre as lentes', valor: `${Math.round(a.ipd * 1000)} mm`, tipo: 'passo' }
  );
  return linhas;
}
