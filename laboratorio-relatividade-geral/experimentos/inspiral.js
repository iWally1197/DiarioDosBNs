/* Diário dos BNs — roteiro do inspiral de uma binária compacta (buracos negros e/ou estrelas de nêutrons).

   Modelo (aproximação, identificada na tela): órbita circular que encolhe por emissão de ondas gravitacionais,
   fórmulas fechadas de Peters & Mathews (1963) em fisica/ondas.js. Os dois corpos do mundo são movidos pela
   solução fechada, no lugar do integrador de N corpos (Simulacao.definirDinamica).
   - O modelo termina em max(6GM/c², R₁ + R₂): a fusão e o "ringdown" exigem relatividade numérica e NÃO são simulados.
   - Escala de tempo adaptativa: cada volta dura ~segundosPorVolta na tela. Conforme a órbita encolhe, o tempo físico
     passa cada vez mais devagar na tela (câmera lenta); o relógio sempre mostra o tempo físico.
   - O histórico guarda a fase em passos fixos (24 amostras por volta), qualquer que seja a velocidade da tela,
     para que o gráfico de h(t) não seja deformado por amostragem. */

import { K } from '../fisica/constantes.js';
import { estadoInspiral, corposInspiral, separacaoFinalModelo, tempoAteSeparacao, massaChirp, amplitudeOndas, polarizacoes } from '../fisica/ondas.js';

const AMOSTRAS_POR_VOLTA = 24;

export class RoteiroInspiral {
  /**
   * id1, id2: corpos do mundo; a0 (m): separação inicial; D (m) e iota (rad): distância e inclinação de quem
   * observa as ondas (só mudam h, não o movimento).
   */
  constructor({ id1, id2, a0, D = 410e6 * K.pc, iota = 0, segundosPorVolta = 1.2, capacidade = 9000 }) {
    if (!(a0 > 0)) throw new RangeError('A separação inicial precisa ser positiva.');
    Object.assign(this, { id1, id2, a0Pedido: a0, D, iota, segundosPorVolta, cap: capacidade });
    this.nome = 'Inspiral de Peters–Mathews (órbita circular, ondas na aproximação quadrupolar)';
    this.historico = { t: new Float64Array(capacidade), a: new Float64Array(capacidade), f: new Float64Array(capacidade), fase: new Float64Array(capacidade), h0D: new Float64Array(capacidade), k: 0 };
    this.estado = null;
  }

  /** Lê massas e raios do mundo e coloca os corpos na separação inicial. */
  iniciar(mundo) {
    const A = mundo.obter(this.id1), B = mundo.obter(this.id2);
    if (!A || !B) throw new RangeError('A binária precisa dos dois corpos no universo.');
    this.m1 = A.m; this.m2 = B.m;
    const R = (c) => (c.classe === 'buraco-negro' ? 0 : c.R || 0);
    this.aFim = separacaoFinalModelo(this.m1, this.m2, R(A), R(B));
    if (!(this.a0Pedido > this.aFim * 1.0001)) throw new RangeError('A separação inicial precisa ser maior que a do fim do modelo (6GM/c² ou o contato das superfícies).');
    this.a0 = this.a0Pedido;
    this.tFim = tempoAteSeparacao(this.m1, this.m2, this.a0, this.aFim);
    this.t = 0; this.tOffset = 0; this.faseBase = 0;
    this.historico.k = 0;
    this.ultimaFase = -Infinity;
    this.#aplicar(mundo, 0);
    this.#gravar(0, true);
  }
  reiniciar(mundo) { this.iniciar(mundo); }

  get terminado() { return this.t >= this.tFim; }
  get massaChirp() { return massaChirp(this.m1, this.m2); }
  /** Tempo físico desde o começo do roteiro (s). */
  get tempo() { return this.tOffset + this.t; }
  /** Amplitude de h₊ agora, medida na Terra (distância D, inclinação ι). */
  get hAgora() { return this.estado ? amplitudeOndas(this.massaChirp, this.estado.fOnda, this.D) * (1 + Math.cos(this.iota) ** 2) / 2 : 0; }

  escalaTempo() {
    const f = this.estado ? this.estado.fOrbita : 1;
    return 1 / (f * this.segundosPorVolta);
  }

  #estadoEm(t) { return estadoInspiral(this.m1, this.m2, this.a0, t, { aFim: this.aFim, fase0: this.faseBase }); }

  #aplicar(mundo, t) {
    const e = this.#estadoEm(t);
    const c = corposInspiral(this.m1, this.m2, e);
    mundo.definirEstado(this.id1, { x: c.x1, v: c.v1 });
    mundo.definirEstado(this.id2, { x: c.x2, v: c.v2 });
    this.estado = e;
    return e;
  }

  #gravar(t, forcar = false) {
    const e = t === this.t && this.estado ? this.estado : this.#estadoEm(t);
    if (!forcar && e.fase - this.ultimaFase < 0.5 * 2 * Math.PI / AMOSTRAS_POR_VOLTA) return;
    const H = this.historico, i = H.k % this.cap;
    H.t[i] = this.tOffset + t; H.a[i] = e.a; H.f[i] = e.fOnda; H.fase[i] = e.fase;
    H.h0D[i] = amplitudeOndas(this.massaChirp, e.fOnda, 1); // h₀ a 1 m; divide-se por D na hora de mostrar
    H.k++;
    this.ultimaFase = e.fase;
  }

  avancar(mundo, dt) {
    const A = mundo.obter(this.id1), B = mundo.obter(this.id2);
    if (!A || !B) return { eventos: [], fim: true, encerrar: true, texto: 'Um dos corpos saiu do universo: o roteiro da binária parou.' };
    if (A.m !== this.m1 || B.m !== this.m2) { // massa editada: recomeça o inspiral da separação atual
      const aAtual = this.estado ? this.estado.a : this.a0;
      this.tOffset += this.t; this.faseBase = this.estado ? this.estado.fase : 0;
      this.m1 = A.m; this.m2 = B.m;
      const R = (c) => (c.classe === 'buraco-negro' ? 0 : c.R || 0);
      this.aFim = separacaoFinalModelo(this.m1, this.m2, R(A), R(B));
      this.a0 = Math.max(aAtual, this.aFim * 1.001);
      this.tFim = tempoAteSeparacao(this.m1, this.m2, this.a0, this.aFim);
      this.t = 0;
    }
    if (this.terminado) { mundo.tempo = this.tempo; return { eventos: [], fim: true, texto: this.textoFim() }; }
    const t0 = this.t, t1 = Math.min(this.tFim, this.t + dt);
    // amostras do histórico a passos fixos de fase entre t0 e t1
    const fase0 = this.estado ? this.estado.fase : 0, fase1 = this.#estadoEm(t1).fase;
    const nSub = Math.min(600, Math.max(1, Math.ceil((fase1 - fase0) / (2 * Math.PI / AMOSTRAS_POR_VOLTA))));
    for (let j = 1; j <= nSub; j++) this.#gravar(t0 + (t1 - t0) * j / nSub);
    this.t = t1;
    this.#aplicar(mundo, t1);
    mundo.tempo = this.tempo;
    if (this.terminado) { this.#gravar(t1, true); return { eventos: [], fim: true, texto: this.textoFim() }; }
    return { eventos: [] };
  }

  textoFim() {
    const km = (this.aFim / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
    return `Fim do modelo: separação de ${km} km. Daqui em diante os corpos se fundem, e isso exige relatividade numérica — a fusão não é simulada aqui.`;
  }

  /** Série do histórico para os gráficos: 'h' (h₊ medido a D, com a inclinação ι), 'f' (Hz), 'a' (m). */
  serie(qual) {
    const H = this.historico, n = Math.min(H.k, this.cap), T = new Float64Array(n), Y = new Float64Array(n);
    let m = 0;
    for (let j = Math.max(0, H.k - this.cap); j < H.k; j++) {
      const i = j % this.cap;
      T[m] = H.t[i];
      if (qual === 'h') Y[m] = polarizacoes(H.h0D[i] / this.D, this.iota, 2 * H.fase[i]).mais;
      else if (qual === 'envoltoria') Y[m] = H.h0D[i] / this.D * (1 + Math.cos(this.iota) ** 2) / 2;
      else if (qual === 'f') Y[m] = H.f[i];
      else if (qual === 'a') Y[m] = H.a[i];
      else throw new RangeError(`Série desconhecida: ${qual}.`);
      m++;
    }
    return { t: T, y: Y, n: m };
  }
}
