/* Diário dos BNs — escala do Construtor do Universo: região física ↔ cena 3D.

   - A física trabalha em metros, com o plano de referência (equador) em z = 0 e "para cima" = +z.
   - A cena usa y para cima: cena = (x, z, −y)·s, com s = 10/L (a malha vai de −10 a 10 unidades de cena).
     A troca preserva a orientação: uma órbita anti-horária em torno de +z continua anti-horária vista de cima.
   - Distâncias ficam SEMPRE na proporção real. Só os raios dos corpos (e a profundidade da malha) são ampliados,
     por um fator mostrado na tela. Corpos que ficariam menores que RAIO_MINIMO aparecem com esse tamanho
     mínimo, e a tela avisa. */

import { K } from '../fisica/constantes.js';

export const METADE = 10;          // meia largura da malha em unidades de cena
export const ALTURA_MAX = 5;       // limite vertical do posicionamento 3D (unidades de cena)
export const RAIO_MINIMO = 0.06;   // menor raio desenhado (unidades de cena)

export const REGIOES = Object.freeze([
  { id: 'ua50', nome: '50 UA — sistema planetário inteiro', L: 50 * K.UA },
  { id: 'ua5', nome: '5 UA — planetas internos e Júpiter', L: 5 * K.UA },
  { id: 'ua15', nome: '1,5 UA — a órbita da Terra', L: 1.5 * K.UA },
  { id: 'ua05', nome: '0,5 UA — perto de uma estrela', L: 0.5 * K.UA },
  { id: 'mkm5', nome: '5 milhões de km — planetas colados às suas estrelas', L: 5e9 },
  { id: 'mkm', nome: '1,5 milhão de km — binárias próximas', L: 0.01 * K.UA },
  { id: 'km4e4', nome: '40 000 km — a Terra e os satélites', L: 4e7 },
  { id: 'km1e4', nome: '10 000 km — em torno de uma anã branca', L: 1e7 },
  { id: 'km2000', nome: '2 000 km — binárias de objetos compactos', L: 2e6 },
  { id: 'km500', nome: '500 km — perto de um buraco negro estelar', L: 5e5 },
  { id: 'km50', nome: '50 km — perto de uma estrela de nêutrons', L: 5e4 }
]);

export function regiao(id) {
  const r = REGIOES.find((x) => x.id === id);
  if (!r) throw new RangeError(`Região desconhecida: ${id}.`);
  return r;
}

export class Escala {
  constructor(idRegiao = 'ua5') { this.definir(idRegiao); this.ampliacao = 1; }
  definir(idRegiao) { this.regiao = regiao(idRegiao); this.L = this.regiao.L; this.s = METADE / this.L; }
  /** física (m, z para cima) → cena (y para cima) */
  cena(p) { return [p[0] * this.s, p[2] * this.s, -p[1] * this.s]; }
  /** cena → física */
  fisica(q) { return [q[0] / this.s, -q[2] / this.s, q[1] / this.s]; }
  /** vetor (velocidade, direção): mesma troca de eixos, sem escala */
  vetorCena(v) { return [v[0], v[2], -v[1]]; }
  vetorFisica(w) { return [w[0], -w[2], w[1]]; }
  /** raio desenhado (unidades de cena) e se ficou no mínimo */
  raioVisual(R) {
    const r = R * this.s * this.ampliacao;
    return r >= RAIO_MINIMO ? { r, minimo: false } : { r: RAIO_MINIMO, minimo: true };
  }
  /** Fator de ampliação automático: o maior valor da série 1, 2, 5, 10, 20… que deixa o maior corpo com até 0,4 unidade. */
  ampliacaoAutomatica(raios) {
    const Rmax = Math.max(0, ...raios.filter((x) => x > 0));
    if (!Rmax) return 1;
    const f = 0.4 / (Rmax * this.s);
    if (f <= 1) return 1;
    const d = 10 ** Math.floor(Math.log10(f)), m = f / d;
    return d * (m >= 5 ? 5 : m >= 2 ? 2 : 1);
  }
  /** O ponto da física está dentro da região do construtor? */
  dentro(p) {
    const q = this.cena(p);
    return Math.abs(q[0]) <= METADE && Math.abs(q[2]) <= METADE && Math.abs(q[1]) <= ALTURA_MAX;
  }
}

/**
 * Escala de tempo automática (segundos simulados por segundo real): uma órbita circular na metade da região,
 * em torno da massa total M, dura cerca de 30 s na tela. Sem massa, usa a de um Sol.
 */
export function escalaTempoAutomatica(L, M = K.M_sol) {
  const r = L / 2;
  return 2 * Math.PI * Math.sqrt(r ** 3 / (K.G * M)) / 30;
}

/** Texto curto de duração ("12,4 dias", "3,1 anos", "0,52 s"). */
export function textoDuracao(s) {
  const f = (x) => x.toLocaleString('pt-BR', { maximumFractionDigits: x < 10 ? 2 : 1 });
  const a = Math.abs(s);
  if (a === 0) return '0 s';
  if (a >= K.ano) return `${f(s / K.ano)} ${a >= 2 * K.ano ? 'anos' : 'ano'}`;
  if (a >= K.dia) return `${f(s / K.dia)} ${a >= 2 * K.dia ? 'dias' : 'dia'}`;
  if (a >= 3600) return `${f(s / 3600)} h`;
  if (a >= 60) return `${f(s / 60)} min`;
  if (a >= 1) return `${f(s)} s`;
  if (a >= 1e-3) return `${f(s * 1e3)} ms`;
  return `${f(s * 1e6)} μs`;
}

/** Texto de distância com a unidade mais legível. */
export function textoDistancia(m) {
  const f = (x) => x.toLocaleString('pt-BR', { maximumFractionDigits: x < 10 ? 3 : 1 });
  const a = Math.abs(m);
  if (a >= 0.01 * K.UA) return `${f(m / K.UA)} UA`;
  if (a >= 1e3) return `${f(m / 1e3)} km`;
  return `${f(m)} m`;
}

/** Texto de massa em massas solares, terrestres ou kg. */
export function textoMassa(kg) {
  const f = (x) => x.toLocaleString('pt-BR', { maximumSignificantDigits: 4 });
  if (kg >= 0.01 * K.M_sol) return `${f(kg / K.M_sol)} M☉`;
  if (kg >= 0.001 * K.M_terra) return `${f(kg / K.M_terra)} M⊕`;
  return `${kg.toExponential(2).replace('.', ',').replace('e+', ' × 10^')} kg`;
}
