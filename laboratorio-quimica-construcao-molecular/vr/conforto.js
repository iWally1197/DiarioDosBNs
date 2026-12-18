/* Diário dos BNs — Construção molecular VR: conforto e qualidade dentro do óculos.
   • QualidadeVR: a MESMA escolha de qualidade do laboratório (seletor "Qualidade gráfica" do painel Exibir), que no
     óculos se chama Econômico · Equilibrado · Alto. Metas de VR: quadros lentos dão enjoo, então o nível baixa
     antes (acima de ~24 ms por quadro) e só sobe com folga. Os níveis cortam EFEITOS antes de resolução: a imagem
     fica sempre perto da resolução real da tela (nada de imagem pequena ampliada, que embaça o texto); o que muda é
     o antisserrilhado da lente (MSAA), a filtragem dos painéis, o detalhe das esferas distantes e os rótulos.
     A correção da lente vale em todos os níveis (sem ela a imagem fica deformada no VR Box). A química nunca
     depende do nível. No VR não há limite de 30 quadros por segundo.
   • As configurações que o aluno muda sem tirar o óculos (menu D → Configurações): tamanho, andar, velocidade,
     bordas, estímulos, posição, brilho, qualidade e, no estéreo do site, as lentes. */
import { Adaptador, abaixo, acima } from '../../laboratorio-3d/qualidade.js?v=lab3d-20261209-2';
import { MODOS, NOMES_MODOS } from './locomocao.js?v=construcao-20261218-3';

/* dpr: densidade máxima do canvas (o celular tem ~2,6–3); escalaXR: fração da resolução do WebXR (nunca abaixo de 1);
   amostras: MSAA no caminho da lente; nitidez: amostras por pixel nos painéis de texto (4 = supersampling 2×2);
   aniso: filtragem anisotrópica; lod: quanto antes as esferas distantes perdem detalhe; foveacao: só no Quest */
export const NIVEIS_VR = {
  alto: { dpr: 3, escalaXR: 1.2, amostras: 4, nitidez: 4, aniso: 8, lod: 1, rotulos: 60, foveacao: 0 },
  medio: { dpr: 2.5, escalaXR: 1, amostras: 2, nitidez: 4, aniso: 4, lod: 1.4, rotulos: 40, foveacao: 0.5 },
  baixo: { dpr: 2, escalaXR: 1, amostras: 0, nitidez: 1, aniso: 2, lod: 2, rotulos: 24, foveacao: 1 }
};
export const NOMES_NIVEIS = { auto: 'Automática', alto: 'Alto', medio: 'Equilibrado', baixo: 'Econômico' };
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
  /* alívio: último recurso, só no Econômico automático quando ainda falta fluidez — a densidade desce de 2 para 1,6
     (ainda bem acima da imagem ampliada de antes) e volta assim que houver folga */
  get params() { return this.alivio ? { ...NIVEIS_VR.baixo, dpr: 1.6 } : NIVEIS_VR[this.nivel]; }
  /* a mesma interface que o palco e a sessão usam no laboratório */
  /** densidade do canvas: a do aparelho, até o teto do nível (o teto de 2 do palco vale só no computador) */
  dpr() { return Math.min(globalThis.devicePixelRatio || 1, this.params.dpr); }
  esperar() { return false; }
  desenhou(t) {
    if (this.ultimo != null && this.escolha === 'auto') {
      const d = this.adaptador.registrar(t - this.ultimo, t);
      if (d === 'baixar' && this.nivel !== 'baixo') this.trocar(abaixo(this.nivel));
      else if (d === 'baixar' && !this.alivio) { this.alivio = true; this.trocar('baixo', true); }
      else if (d === 'subir' && this.alivio) { this.alivio = false; this.trocar('baixo', true); }
      else if (d === 'subir' && this.nivel !== 'alto') this.trocar(acima(this.nivel));
    }
    this.ultimo = t;
  }
  /** escolha do aluno (fica salva no laboratório e aparece no seletor do painel Exibir) */
  escolher(valor) {
    this.alivio = false;
    this.lab?.escolher?.(valor);
    this.trocar(this.escolha === 'auto' ? (this.lab?.nivel || this.nivel) : this.escolha);
  }
  trocar(nivel, forcar = false) {
    if (!NIVEIS_VR[nivel]) return;
    const mudou = forcar || nivel !== this.nivel;
    this.nivel = nivel; this.adaptador.reiniciar(); this.ultimo = null;
    if (mudou) this.aoMudar?.(nivel);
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
  else if (['vinheta', 'reduzir', 'lente', 'sentado'].includes(k)) a[k] = !a[k];
  else if (k === 'dicas') a.dicas = a.dicas === false;
  else if (k === 'doisBotoes') a.doisBotoes = a.doisBotoes === false;
  else if (k === 'pegarA') a.pegarA = a.pegarA === 'segurar' ? 'alternar' : 'segurar';
  return a[k];
}

/** as linhas do painel Configurações; tipo 'passo' = botões − e +, 'trocar' = um botão com o valor */
export function linhasConfig(a, { modo, qualidade } = {}) {
  const sn = (v) => (v ? 'Sim' : 'Não');
  const linhas = [
    { k: 'tamanho', rotulo: 'Tamanho das moléculas', valor: `${Math.round(a.tamanho * 100)} cm por Å`, tipo: 'passo' },
    { k: 'andar', rotulo: 'Modo de andar', valor: NOMES_MODOS[a.andar] || a.andar, tipo: 'trocar' },
    { k: 'doisBotoes', rotulo: 'Botões do controle', valor: a.doisBotoes === false ? 'Completo (A, B, C, D…)' : 'Dois botões (A e Pular)', tipo: 'trocar', nota: 'A abre menus; Pular clica.' },
    { k: 'pegarA', rotulo: 'Pegar com o A', valor: a.pegarA === 'segurar' ? 'Segurar e soltar' : 'Apertar e apertar de novo', tipo: 'trocar' },
    { k: 'distSegurar', rotulo: 'Distância do átomo segurado', valor: nomeDistancia(+a.distSegurar || 0), tipo: 'trocar' },
    { k: 'dicas', rotulo: 'Dicas dos botões', valor: sn(a.dicas !== false), tipo: 'trocar', nota: 'Faixa discreta abaixo da visão.' },
    { k: 'velocidade', rotulo: 'Velocidade ao andar', valor: `${num(a.velocidade, 2).replace(/0$/, '')} m/s`, tipo: 'passo' },
    { k: 'vinheta', rotulo: 'Escurecer as bordas ao andar', valor: sn(a.vinheta), tipo: 'trocar' },
    { k: 'reduzir', rotulo: 'Reduzir estímulos visuais', valor: sn(a.reduzir), tipo: 'trocar', nota: 'Sem transições animadas.' },
    { k: 'sentado', rotulo: 'Posição', valor: a.sentado ? 'Sentado' : 'Em pé', tipo: 'trocar' },
    { k: 'luz', rotulo: 'Brilho do fundo', valor: `${Math.round(a.luz * 100)}%`, tipo: 'passo' },
    { k: 'qualidade', rotulo: 'Qualidade gráfica', valor: qualidade ? qualidade.descricao : '—', tipo: 'trocar' }
  ];
  if (modo === 'estereo') linhas.push(
    { k: 'lente', rotulo: 'Corrigir a curvatura da lente', valor: sn(a.lente), tipo: 'trocar' },
    { k: 'k1', rotulo: 'Intensidade da correção', valor: `${Math.round(a.k1 * 100)}`, tipo: 'passo' },
    { k: 'ipd', rotulo: 'Distância entre as lentes', valor: `${Math.round(a.ipd * 1000)} mm`, tipo: 'passo' }
  );
  return linhas;
}
