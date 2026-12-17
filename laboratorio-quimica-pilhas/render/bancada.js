/* Diário dos BNs — Laboratório de Pilhas: o palco 3D.
   Reaproveita a Cena do Laboratório de Modelos Atômicos (câmera orbital com inércia, toque, pinça, seleção por
   raio, rótulos HTML presos a pontos 3D, laço que para quando nada muda). Aqui: sem giro automático, alvo no
   centro da montagem, sem passar por baixo da mesa e vistas nomeadas (frente, topo, perspectiva). */
import { Cena } from '../../laboratorio-quimica-modelos-atomicos/cena.js?v=modelos-20261203-1';
import { create } from './pilha3d.js?v=pilhas-20261217-1';

export const VISTAS = {
  frente: { yaw: 0, pitch: 0.12, k: 0.95 },
  topo: { yaw: 0, pitch: 1.4, k: 1.05 },
  perspectiva: { yaw: 0.55, pitch: 0.42, k: 1 }
};

export class Bancada extends Cena {
  constructor(canvas, opts) {
    super(canvas, opts);
    this.autoRotate = false;
    this.playing = true;
  }
  montar(estado) {
    if (!this.ok) return;
    this.model?.dispose?.();
    this.model = create(this, estado);
    this.id = 'pilha';
    this.fit(true);
    this.dirty = true; this.kick();
  }
  atualizar(estado) { this.model?.atualizar(estado); }
  fit(resetAngles) {
    super.fit(resetAngles);
    this.target = this.model?.alvo?.() || [0, 0, 0];
    this.autoRotate = false;
    this.spin = 0;
  }
  updateCamera() {
    const lim = this.model?.limites?.() || [0.02, 1.42];
    this.pitch = Math.max(lim[0], Math.min(lim[1], this.pitch));
    super.updateCamera();
  }
  vista(nome) {
    const v = VISTAS[nome];
    if (!v || !this.model) return;
    this.flight = null;
    this.yaw = v.yaw; this.pitch = v.pitch; this.vyaw = this.vpitch = 0;
    this.target = this.model.alvo();
    this.dist = this.fitDist * v.k;
    this.dirty = true; this.kick();
  }
  /* aproxima a câmera de uma peça sem mudar o ângulo */
  focar(alvo, dist) { this.target = alvo.slice(); this.flyTo(dist, 0.9); }
}
