/* Diário dos BNs — Construção molecular VR: andar pelo espaço digital com conforto.
   • Contínuo: o joystick (botão 360° do VR Box) move na direção do olhar (só no plano da grade), com aceleração
     suave e freada rápida.
   • Teleporte: olhar para um ponto da grade e pressionar A (também vale sem joystick); o joystick continua andando.
   • Parado: nada se move (bom para usar sentado); @ volta a andar.
   O aluno anda sobre a grade da bancada, sem sair da área onde ela existe (raio em metros, no centro dela). */

export const MODOS = ['continuo', 'teleporte', 'parado'];
export const NOMES_MODOS = { continuo: 'Andar com o joystick', teleporte: 'Joystick e teleporte pelo olhar', parado: 'Parado' };
export const LIMITE = { centro: [0, 0, -3], raio: 12 };

/** posição permitida mais próxima (dentro do círculo da grade) */
export function limitar(p, lim = LIMITE) {
  const dx = p[0] - lim.centro[0], dz = p[2] - lim.centro[2], d = Math.hypot(dx, dz);
  if (d <= lim.raio) return [p[0], p[1], p[2]];
  return [lim.centro[0] + dx / d * lim.raio, p[1], lim.centro[2] + dz / d * lim.raio];
}

export class Locomocao {
  constructor(corpo, { velocidade = 1, modo = 'continuo', limite = LIMITE } = {}) {
    this.corpo = corpo; this.velocidade = velocidade; this.modo = MODOS.includes(modo) ? modo : 'continuo';
    this.limite = limite;
    this.vel = [0, 0, 0];
  }
  alternarModo() { this.modo = MODOS[(MODOS.indexOf(this.modo) + 1) % MODOS.length]; this.vel = [0, 0, 0]; return this.modo; }

  /** um quadro de deslocamento; devolve a fração da velocidade máxima (para a vinheta) */
  passo(dt, mover, cabeca) {
    let alvo = [0, 0, 0];
    if (this.modo !== 'parado' && (mover[0] || mover[1])) {
      const f = [cabeca.fwd[0], 0, cabeca.fwd[2]], L = Math.hypot(f[0], f[2]);
      if (L > 1e-4) {
        f[0] /= L; f[2] /= L;
        const r = [-f[2], 0, f[0]];
        const m = Math.min(1, Math.hypot(mover[0], mover[1]));
        const k = this.velocidade * m / (Math.hypot(mover[0], mover[1]) || 1);
        alvo = [(f[0] * mover[1] + r[0] * mover[0]) * k, 0, (f[2] * mover[1] + r[2] * mover[0]) * k];
      }
    }
    // acelera em ≈ 0,25 s e freia mais depressa (≈ 0,1 s): deslizar depois de soltar o joystick enjoa
    const parando = !alvo[0] && !alvo[2];
    const a = 1 - Math.exp(-dt / (parando ? 0.1 : 0.25));
    for (let i = 0; i < 3; i++) this.vel[i] += (alvo[i] - this.vel[i]) * a;
    if (parando && Math.hypot(...this.vel) < 0.02) { this.vel = [0, 0, 0]; return 0; }
    const c = this.corpo;
    const livre = [c.pos[0] + this.vel[0] * dt, c.pos[1], c.pos[2] + this.vel[2] * dt];
    const novo = limitar(livre, this.limite);
    if (novo[0] !== livre[0] || novo[2] !== livre[2]) this.vel = [0, 0, 0]; // chegou à borda da grade
    c.pos = novo;
    return Math.min(1, Math.hypot(...this.vel) / Math.max(0.1, this.velocidade));
  }

  /** ponto da grade na mira; null se não der para ir até lá */
  alvoTeleporte(raio, maxDist = 14) {
    if (this.modo === 'parado' || raio.dir[1] > -0.05) return null;
    const t = -raio.origin[1] / raio.dir[1];
    if (t <= 0 || t > maxDist) return null;
    const p = [raio.origin[0] + raio.dir[0] * t, 0, raio.origin[2] + raio.dir[2] * t];
    const L = this.limite;
    if (Math.hypot(p[0] - L.centro[0], p[2] - L.centro[2]) > L.raio) return null;
    return { p, ponto: null };
  }
  /** leva o corpo até p; com rumo, gira para que a direção do olhar atual vire esse rumo */
  teleportar(p, rumo = null, yawCabecaLocal = 0) {
    this.corpo.pos = limitar([p[0], 0, p[2]], this.limite);
    if (rumo != null) this.corpo.rumo = rumo - yawCabecaLocal;
    this.vel = [0, 0, 0];
  }
}
