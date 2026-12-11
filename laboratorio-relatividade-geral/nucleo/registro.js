/* Diário dos BNs — registro de dados da simulação para os gráficos do Laboratório de Relatividade Geral.

   Guarda amostras em buffers circulares de tamanho fixo (Float64Array): instante, energia total e, para cada corpo,
   posição, velocidade e o atraso acumulado de um relógio levado pelo corpo. Não desenha nada: os gráficos pedem
   séries prontas (em SI) e convertem as unidades na tela.

   Relógio levado pelo corpo (campo fraco, aproximação identificada na tela):
       dτ/dt ≈ 1 + Φ/c² − v²/(2c²)
   Φ soma o potencial newtoniano dos outros corpos no centro do corpo e, se o corpo tem superfície, o dele próprio
   na superfície (−Gm/R): é um relógio na superfície. Para buracos negros fica só o dos outros corpos.
   v é a velocidade no referencial da simulação (o das estrelas distantes). */

import { K } from '../fisica/constantes.js';
import { azimuteAcumulado, precessaoPorVolta } from '../fisica/orbitas.js';

const CAMPOS = 7; // x, y, z, vx, vy, vz, atraso acumulado (s)

export class Registrador {
  constructor({ capacidade = 4000, amostrasPorSegundo = 40 } = {}) {
    this.cap = capacidade;
    this.amostrasPorSegundo = amostrasPorSegundo;
    this.limpar();
  }

  limpar() {
    this.t = new Float64Array(this.cap);
    this.E = new Float64Array(this.cap);
    this.k = 0;               // amostras escritas desde o início (a posição no buffer é k % cap)
    this.corpos = new Map();  // id → { nome, dados: Float64Array(cap·CAMPOS), existe: Uint8Array(cap), atraso }
    this.E0 = null;
    this.tUltimo = -Infinity;
    this.versao = 0;          // muda a cada amostra: os gráficos só redesenham quando há dado novo
  }

  get n() { return Math.min(this.k, this.cap); }
  /** Índices das amostras guardadas, da mais antiga à mais nova. */
  *indices() { for (let j = Math.max(0, this.k - this.cap); j < this.k; j++) yield j % this.cap; }

  /** Guarda uma amostra se já passou o intervalo mínimo de tempo de simulação (ou se `forcar`). */
  amostrar(sim, { forcar = false } = {}) {
    const t = sim.tempo, intervalo = sim.escalaTempo / this.amostrasPorSegundo;
    if (!forcar && t - this.tUltimo < intervalo * 0.999) return false;
    if (t < this.tUltimo) this.limpar(); // o tempo voltou (reiniciar): começa outra série
    const corpos = sim.mundo.lista();
    if (!corpos.length) return false;
    const i = this.k % this.cap, dt = Number.isFinite(this.tUltimo) ? t - this.tUltimo : 0;
    this.t[i] = t;
    const E = corpos.length > 1 ? sim.mundo.energia() : NaN;
    this.E[i] = E;
    if (this.E0 === null && Number.isFinite(E)) this.E0 = E;
    for (const reg of this.corpos.values()) reg.existe[i] = 0;
    for (const c of corpos) {
      let reg = this.corpos.get(c.id);
      if (!reg) { reg = { nome: c.nome, dados: new Float64Array(this.cap * CAMPOS), existe: new Uint8Array(this.cap), atraso: 0 }; this.corpos.set(c.id, reg); }
      reg.nome = c.nome;
      const desvio = 1 - this.ritmoRelogio(c, corpos);
      if (dt > 0) reg.atraso += desvio * dt;
      reg.dados.set([c.x[0], c.x[1], c.x[2], c.v[0], c.v[1], c.v[2], reg.atraso], i * CAMPOS);
      reg.existe[i] = 1;
    }
    this.k++; this.tUltimo = t; this.versao++;
    return true;
  }

  /** dτ/dt (campo fraco) de um relógio levado pelo corpo c, no meio dos outros corpos. */
  ritmoRelogio(c, corpos) {
    let Phi = 0;
    for (const o of corpos) {
      if (o.id === c.id) continue;
      const r = Math.hypot(c.x[0] - o.x[0], c.x[1] - o.x[1], c.x[2] - o.x[2]);
      if (r > 0) Phi -= K.G * o.m / r;
    }
    if (c.classe !== 'buraco-negro' && c.R > 0) Phi -= K.G * c.m / c.R;
    const v2 = c.v[0] ** 2 + c.v[1] ** 2 + c.v[2] ** 2;
    return 1 + Phi / (K.c * K.c) - v2 / (2 * K.c * K.c);
  }

  /**
   * Série de uma grandeza, em SI. opções: { corpo, referencia, componente: 0 | 1 | 2 }.
   * grandezas: 'x' (componente da posição relativa), 'distancia', 'velocidade' (módulo, relativa à referência),
   * 'energia' (variação relativa (E − E₀)/|E₀|), 'atraso' (relógio do corpo − relógio distante, s),
   * 'trajetoria' (x e y relativos: devolve também `y2`).
   * Devolve { t: Float64Array, y: Float64Array, y2?: Float64Array, n }.
   */
  serie(grandeza, { corpo = null, referencia = null, componente = 0 } = {}) {
    const n = this.n, T = new Float64Array(n), Y = new Float64Array(n), Y2 = grandeza === 'trajetoria' ? new Float64Array(n) : null;
    const A = corpo ? this.corpos.get(corpo) : null, B = referencia ? this.corpos.get(referencia) : null;
    let m = 0;
    for (const i of this.indices()) {
      if (grandeza === 'energia') {
        if (!Number.isFinite(this.E[i]) || !this.E0) continue;
        T[m] = this.t[i]; Y[m] = (this.E[i] - this.E0) / Math.abs(this.E0); m++; continue;
      }
      if (!A || !A.existe[i] || (B && !B.existe[i])) continue;
      const a = A.dados.subarray(i * CAMPOS, i * CAMPOS + CAMPOS), b = B ? B.dados.subarray(i * CAMPOS, i * CAMPOS + CAMPOS) : null;
      const rx = a[0] - (b ? b[0] : 0), ry = a[1] - (b ? b[1] : 0), rz = a[2] - (b ? b[2] : 0);
      let y;
      if (grandeza === 'x') y = [rx, ry, rz][componente];
      else if (grandeza === 'distancia') y = Math.hypot(rx, ry, rz);
      else if (grandeza === 'velocidade') y = Math.hypot(a[3] - (b ? b[3] : 0), a[4] - (b ? b[4] : 0), a[5] - (b ? b[5] : 0));
      else if (grandeza === 'atraso') y = a[6] - (b ? b[6] : 0);
      else if (grandeza === 'trajetoria') { y = rx; Y2[m] = ry; }
      else throw new RangeError(`Grandeza desconhecida: ${grandeza}.`);
      T[m] = this.t[i]; Y[m] = y; m++;
    }
    const out = { t: T.subarray(0, m), y: Y.subarray(0, m), n: m };
    if (Y2) out.y2 = Y2.subarray(0, m);
    return out;
  }

  /**
   * Periastros do corpo em volta da referência: mínimos locais da distância, refinados por uma parábola.
   * Devolve { lista: [{ t, fi (rad, acumulado), r }], precessao (rad por volta ou null), excentricidade }.
   */
  periastros(corpo, referencia) {
    const tr = this.serie('trajetoria', { corpo, referencia });
    if (tr.n < 5) return { lista: [], precessao: null, excentricidade: null };
    const pts = Array.from({ length: tr.n }, (_, i) => [tr.y[i], tr.y2[i]]);
    const az = azimuteAcumulado(pts), d = pts.map(([x, y]) => Math.hypot(x, y));
    const lista = [];
    for (let i = 1; i < tr.n - 1; i++) {
      if (!(d[i] < d[i - 1] && d[i] <= d[i + 1])) continue;
      // parábola pelos três pontos (em função do índice) para o instante e o ângulo do mínimo
      const den = d[i - 1] - 2 * d[i] + d[i + 1];
      const s = den > 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (d[i - 1] - d[i + 1]) / den)) : 0;
      const interp = (f) => f(i) + s * (f(i + 1) - f(i - 1)) / 2 + s * s * (f(i + 1) - 2 * f(i) + f(i - 1)) / 2;
      lista.push({ t: interp((j) => tr.t[j]), fi: interp((j) => az[j]), r: interp((j) => d[j]) });
    }
    const rMin = Math.min(...d), rMax = Math.max(...d);
    return { lista, precessao: precessaoPorVolta(lista.map((p) => p.fi)), excentricidade: (rMax - rMin) / (rMax + rMin) };
  }

  /** Período orbital médio (s): tempo entre passagens sucessivas pelo mesmo azimute (interpolado). null se < 1 volta. */
  periodo(corpo, referencia) {
    const tr = this.serie('trajetoria', { corpo, referencia });
    if (tr.n < 3) return null;
    const az = azimuteAcumulado(Array.from({ length: tr.n }, (_, i) => [tr.y[i], tr.y2[i]]));
    const sentido = Math.sign(az[tr.n - 1] - az[0]) || 1, voltas = Math.floor(Math.abs(az[tr.n - 1] - az[0]) / (2 * Math.PI));
    if (voltas < 1) return null;
    const instantes = [];
    for (let k = 0, j = 1; k <= voltas; k++) {
      const alvo = az[0] + sentido * 2 * Math.PI * k;
      while (j < tr.n && sentido * (az[j] - alvo) < 0) j++;
      if (j >= tr.n) break;
      const f = (alvo - az[j - 1]) / (az[j] - az[j - 1] || 1);
      instantes.push(k === 0 ? tr.t[0] : tr.t[j - 1] + f * (tr.t[j] - tr.t[j - 1]));
    }
    return instantes.length > 1 ? (instantes[instantes.length - 1] - instantes[0]) / (instantes.length - 1) : null;
  }
}
