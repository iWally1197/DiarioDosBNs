/* Câmara de espalhamento — física pura (sem DOM nem desenho), testada em espalhamento.test.mjs.
   Evolução da antiga vista “Lâmina de ouro” do laboratório de Modelos Atômicos (commit 19b3830).

   O que é simulado: partículas alfa (carga +2e) lançadas contra átomos de ouro (núcleo +79e, fixo). Dentro do átomo a alfa
   sente a repulsão de Coulomb do núcleo, F = k·q₁q₂/r²; fora dele o átomo é neutro e a força é zero (os elétrons, na borda,
   anulam a carga). Cada trajetória é integrada numericamente: nenhum desvio é sorteado nem animado à parte.
   No átomo de Thomson, a mesma carga fica espalhada pela esfera: F = k·q₁q₂·r/R³.

   Escala: 1 unidade = raio do átomo. ESQUEMÁTICA: com o átomo no tamanho real (144 pm), a distância de máxima aproximação
   de uma alfa de 5,3 MeV é de 43 fm, ou 0,0003 raio atômico. Aqui ela vale D0 = 0,075 — cerca de 250 vezes mais —, para
   que os desvios possam ser vistos com poucas partículas. A relação entre os ângulos (∝ 1/sen⁴) não muda com isso.
   Desprezados: recuo do núcleo (49 vezes mais pesado), perda de energia nos elétrons, força nuclear. */

export const E0 = 5.3;                         // MeV (polônio-210)
export const D0 = 0.075;                       // máxima aproximação num choque frontal com E0 (raios atômicos)
export const V0 = 4;                           // velocidade com E0 (unidades por segundo de simulação)
export const FORCA = D0 * V0 * V0 / 2;         // k·q₁q₂/m: m·v²/2 = k·q₁q₂/d
export const ENERGIA = Object.freeze({ min: 2, max: 8 });
export const X_FONTE = -9, RAIO_FEIXE = 2.3, ALCANCE = 13;
export const R_NUCLEO = 0.034;                 // raio desenhado: sempre menor que a máxima aproximação (0,047 a 8 MeV)

export const velocidade = (E) => V0 * Math.sqrt(E / E0);              // E = m·v²/2
export const maximaAproximacao = (E) => D0 * E0 / E;                  // d = k·q₁q₂/E
/** Desvio previsto pela fórmula de Rutherford para o parâmetro de impacto b: θ = 2·arctg(d/2b). */
export const desvioRutherford = (b, E) => 2 * Math.atan(maximaAproximacao(E) / (2 * Math.max(b, 1e-12)));

/** Rede cúbica de faces centradas (a do ouro), com átomos que se tocam: três planos (100) atravessados pelo feixe. */
export const ATOMOS = (() => {
  const l = [], p = Math.SQRT2;
  for (const x of [-p, p]) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) l.push([x, 2 * i, 2 * j]);
  for (let i = -3; i <= 3; i += 2) for (let j = -3; j <= 3; j += 2) l.push([0, i, j]);
  return Object.freeze(l.map(Object.freeze));
})();
/** Núcleo observado de perto: o do centro da primeira camada. */
export const ALVO = ATOMOS.findIndex((a) => a[0] < 0 && a[1] === 0 && a[2] === 0);

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* aceleração devida ao núcleo do átomo c (carga concentrada ou espalhada) */
function acelera(p, c, thomson, out) {
  const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], r = Math.hypot(x, y, z);
  const k = r >= 1 ? 0 : thomson ? FORCA : FORCA / Math.max(r * r * r, 1e-9);
  out[0] = x * k; out[1] = y * k; out[2] = z * k; return r;
}
/* energia por unidade de massa; o potencial é contínuo e nulo na borda do átomo */
export function energia(a, atomos = ATOMOS, thomson = false) {
  let U = 0; for (const c of atomos) { const r = Math.hypot(a.p[0] - c[0], a.p[1] - c[1], a.p[2] - c[2]); if (r < 1) U += thomson ? FORCA * (1 - r * r) / 2 : FORCA * (1 / r - 1); }
  return (a.v[0] ** 2 + a.v[1] ** 2 + a.v[2] ** 2) / 2 + U;
}

/** Em linha reta, quanto tempo até entrar num átomo. Guarda a resposta na partícula: fora dos átomos nada a desvia. */
function preverEntrada(a, atomos) {
  const { p, v } = a, v2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; a.falta = Infinity; a.prox = -1;
  for (let i = 0; i < atomos.length; i++) {
    const c = atomos[i], x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], b = x * v[0] + y * v[1] + z * v[2], q = x * x + y * y + z * z - 1;
    if (b >= 0) continue; const h = b * b - v2 * q; if (h <= 0) continue;
    const t = Math.max(0, (-b - Math.sqrt(h)) / v2); if (t < a.falta) { a.falta = t; a.prox = i; }
  }
}
export function novaAlfa(p, E, dir = [1, 0, 0]) {
  const s = velocidade(E); return { p: p.slice(), v: dir.map((x) => x * s), s, dir, atomo: -1, falta: 0, prox: -1, previsto: false, vida: 0, rMin: Infinity, ult: p.slice(), dirUlt: dir.slice(), viva: true };
}
export const anguloDe = (a) => { const n = Math.hypot(...a.v); return Math.acos(Math.max(-1, Math.min(1, (a.v[0] * a.dir[0] + a.v[1] * a.dir[1] + a.v[2] * a.dir[2]) / n))); };

const A = [0, 0, 0];
/**
 * Avança uma partícula dt segundos. Dentro do átomo: Verlet de velocidade com passo proporcional à distância ao núcleo
 * (curto onde a força muda depressa). Fora: reta exata até a borda do próximo átomo. rastro(p0, p1, ângulo) recebe os
 * trechos percorridos, mais curtos onde a trajetória curva.
 */
export function avancar(a, dt, { atomos = ATOMOS, thomson = false, rastro = null, eta = 0.02 } = {}) {
  let resta = dt; const { p, v } = a; a.vida += dt;
  while (resta > 1e-12) {
    if (a.atomo < 0) {
      if (!a.previsto) { preverEntrada(a, atomos); a.previsto = true; }
      const h = Math.min(resta, a.falta); for (let i = 0; i < 3; i++) p[i] += v[i] * h; resta -= h; a.falta -= h;
      if (a.falta <= 1e-12) { a.atomo = a.prox; a.previsto = false; }
      if (rastro) registrar(a, rastro, 0.4);
      continue;
    }
    const c = atomos[a.atomo], r = acelera(p, c, thomson, A), h = Math.min(resta, eta * Math.max(r, 0.004) / a.s);
    if (r < a.rMin) a.rMin = r;
    for (let i = 0; i < 3; i++) { v[i] += A[i] * h / 2; p[i] += v[i] * h; }
    const r2 = acelera(p, c, thomson, A); for (let i = 0; i < 3; i++) v[i] += A[i] * h / 2; resta -= h;
    if (rastro) registrar(a, rastro, 0.12);
    if (r2 >= 1 && (p[0] - c[0]) * v[0] + (p[1] - c[1]) * v[1] + (p[2] - c[2]) * v[2] > 0) { a.atomo = -1; a.previsto = false; }
  }
}
function registrar(a, rastro, passo) {
  const { p, v, ult, dirUlt } = a, d = Math.hypot(p[0] - ult[0], p[1] - ult[1], p[2] - ult[2]); if (d < 1e-4) return;
  const n = Math.hypot(...v) || 1, giro = (v[0] * dirUlt[0] + v[1] * dirUlt[1] + v[2] * dirUlt[2]) / n;
  if (d < passo && giro > 0.9986) return;                    // 3°
  rastro(ult, p, anguloDe(a)); for (let i = 0; i < 3; i++) { ult[i] = p[i]; dirUlt[i] = v[i] / n; }
}

/** A fonte e o conjunto de partículas. Tudo o que é visto e contado sai daqui. */
export class Espalhamento {
  constructor(semente = 1909) { this.sorte = rng(semente); this.E = E0; this.taxa = 30; this.limite = Infinity; this.thomson = false; this.alvo = -1; this.rastro = null; this.zerar(); }
  zerar() { this.alfas = []; this.acum = 0; this.emitidas = 0; this.t = 0; this.fila = 0; this.contagem = { total: 0, pequeno: 0, medio: 0, volta: 0 }; }
  /** Feixe largo e paralelo; com um alvo, mira num só núcleo (parâmetros de impacto de 0 a 0,26, para os desvios grandes aparecerem). */
  emitir() {
    const r = this.sorte, t = 2 * Math.PI * r(); let p;
    if (this.alvo >= 0) { const c = ATOMOS[this.alvo], b = 0.26 * ((this.fila++ * 0.61803398875 + 0.08) % 1); p = [c[0] - 1.25, c[1] + b * Math.cos(t), c[2] + b * Math.sin(t)]; }
    else { const q = RAIO_FEIXE * Math.sqrt(r()); p = [X_FONTE, q * Math.cos(t), q * Math.sin(t)]; }
    const a = novaAlfa(p, this.E); a.perto = this.alvo >= 0; this.alfas.push(a); this.emitidas++; return a;
  }
  avancar(dt) {
    if (!(dt > 0)) return; const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
    for (let k = 0; k < n; k++) {
      this.t += h; this.acum += this.taxa * h; while (this.acum >= 1) { this.acum--; if (this.emitidas < this.limite && this.alfas.length < 700) this.emitir(); }
      for (const a of this.alfas) { avancar(a, h, { thomson: this.thomson, rastro: this.rastro && ((p, q, ang) => this.rastro(p, q, this.t, ang)) }); }
    }
    this.alfas = this.alfas.filter((a) => {
      const c = a.perto ? ATOMOS[ALVO] : [0, 0, 0], lim = a.perto ? 3.2 : ALCANCE, fora = a.atomo < 0 && Math.hypot(a.p[0] - c[0], a.p[1] - c[1], a.p[2] - c[2]) > lim && (a.p[0] - c[0]) * a.v[0] + (a.p[1] - c[1]) * a.v[1] + (a.p[2] - c[2]) * a.v[2] > 0;
      if (!fora) return true; if (!a.perto) this.contar(anguloDe(a)); return false;
    });
  }
  contar(ang) { const g = ang * 180 / Math.PI, c = this.contagem; c.total++; if (g < 10) c.pequeno++; else if (g < 90) c.medio++; else c.volta++; }
  get terminou() { return this.emitidas >= this.limite && !this.alfas.length; }
}
