/* Diário dos BNs — Construção molecular VR: andar pela sala com conforto.
   • Contínuo: o joystick move na direção do olhar (só no plano do piso), com aceleração suave.
   • Teleporte: olhar para um ponto do piso e pressionar A (também vale sem joystick); pontos marcados no chão
     viram o aluno de frente para a mesa.
   • Parado: nada se move (bom para usar sentado).
   O aluno nunca sai da sala nem entra na mesa. */
import { MESA } from './cena.js?v=construcao-20261215-2';

export const LIMITES = { xMin: -2.9, xMax: 2.9, zMin: -3.1, zMax: 2.1 };
export const FOLGA_MESA = 0.25;
export const MODOS = ['continuo', 'teleporte', 'parado'];
export const NOMES_MODOS = { continuo: 'Andar com o joystick', teleporte: 'Teleporte pelo olhar', parado: 'Parado' };
/** pontos marcados no chão; rumo = para onde o aluno fica olhando (0 = −z, para a mesa) */
export const PONTOS = [
  { id: 'frente', nome: 'Frente da mesa', p: [0, 0, 0], rumo: 0 },
  { id: 'esquerda', nome: 'Lado esquerdo da mesa', p: [-1.3, 0, MESA.z], rumo: -Math.PI / 2 },
  { id: 'direita', nome: 'Lado direito da mesa', p: [1.3, 0, MESA.z], rumo: Math.PI / 2 }
];

const dentroMesa = (p, folga) => Math.abs(p[0]) < MESA.largura / 2 + folga && Math.abs(p[2] - MESA.z) < MESA.profundidade / 2 + folga;

/** posição permitida mais próxima (dentro da sala, fora da mesa com folga) */
export function limitar(p, folga = FOLGA_MESA) {
  const q = [Math.min(LIMITES.xMax, Math.max(LIMITES.xMin, p[0])), p[1], Math.min(LIMITES.zMax, Math.max(LIMITES.zMin, p[2]))];
  if (dentroMesa(q, folga)) {
    const hx = MESA.largura / 2 + folga, hz = MESA.profundidade / 2 + folga, dz = q[2] - MESA.z;
    const px = hx - Math.abs(q[0]), pz = hz - Math.abs(dz);
    if (px < pz) q[0] = Math.sign(q[0] || 1) * hx; else q[2] = MESA.z + Math.sign(dz || 1) * hz;
  }
  return q;
}

export class Locomocao {
  constructor(corpo, { velocidade = 1, modo = 'continuo' } = {}) {
    this.corpo = corpo; this.velocidade = velocidade; this.modo = MODOS.includes(modo) ? modo : 'continuo';
    this.vel = [0, 0, 0];
  }
  alternarModo() { this.modo = MODOS[(MODOS.indexOf(this.modo) + 1) % MODOS.length]; this.vel = [0, 0, 0]; return this.modo; }

  /** um quadro de deslocamento; devolve a fração da velocidade máxima (para a vinheta) */
  passo(dt, mover, cabeca) {
    let alvo = [0, 0, 0];
    if (this.modo === 'continuo' && (mover[0] || mover[1])) {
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
    const novo = limitar([c.pos[0] + this.vel[0] * dt, c.pos[1], c.pos[2] + this.vel[2] * dt]);
    // encostou: a componente bloqueada da velocidade some (sem "empurrar a parede")
    for (const i of [0, 2]) if (Math.abs(novo[i] - (c.pos[i] + this.vel[i] * dt)) > 1e-9) this.vel[i] = 0;
    c.pos = novo;
    return Math.min(1, Math.hypot(...this.vel) / Math.max(0.1, this.velocidade));
  }

  /** ponto do piso na mira (ou um ponto marcado perto dele); null se não der para ir até lá */
  alvoTeleporte(raio, maxDist = 7) {
    if (this.modo === 'parado' || raio.dir[1] > -0.05) return null;
    const t = -raio.origin[1] / raio.dir[1];
    if (t <= 0 || t > maxDist) return null;
    const p = [raio.origin[0] + raio.dir[0] * t, 0, raio.origin[2] + raio.dir[2] * t];
    for (const pt of PONTOS) if (Math.hypot(p[0] - pt.p[0], p[2] - pt.p[2]) < 0.4) return { p: [...pt.p], ponto: pt };
    if (p[0] < LIMITES.xMin || p[0] > LIMITES.xMax || p[2] < LIMITES.zMin || p[2] > LIMITES.zMax || dentroMesa(p, FOLGA_MESA)) return null;
    return { p, ponto: null };
  }
  /** leva o corpo até p; com rumo, gira para que a direção do olhar atual vire esse rumo */
  teleportar(p, rumo = null, yawCabecaLocal = 0) {
    this.corpo.pos = limitar([p[0], 0, p[2]]);
    if (rumo != null) this.corpo.rumo = rumo - yawCabecaLocal;
    this.vel = [0, 0, 0];
  }
}
