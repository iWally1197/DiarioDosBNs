/* Diário dos BNs — Laboratório de Pilhas: o palco 3D.
   Reaproveita a Cena do Laboratório de Modelos Atômicos (câmera orbital com inércia, toque, pinça, seleção por
   raio, rótulos HTML presos a pontos 3D, laço que para quando nada muda). Aqui: sem giro automático, alvo no
   centro da montagem, sem passar por baixo da mesa e vistas nomeadas (frente, topo, perspectiva). */
import { Cena } from '../../laboratorio-quimica-modelos-atomicos/cena.js?v=modelos-20261203-1';
import { create as criarMacro } from './pilha3d.js?v=pilhas-20261217-4';
import { create as criarMicro } from './micro3d.js?v=pilhas-20261217-4';
import { create as criarComparacao } from './comparacao3d.js?v=pilhas-20261217-4';
import { create as criarLivre } from './livre3d.js?v=pilhas-20261217-4';
import { create as criarHistoria } from './historia3d.js?v=pilhas-20261217-4';
const CRIAR = { macro: criarMacro, micro: criarMicro, comparar: criarComparacao, livre: criarLivre, historia: criarHistoria };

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
  /* modos: 'macro' (bancada), 'micro' (visão microscópica), 'comparar' (2 a 4 pilhas), 'livre' (montagem livre) e 'historia' (modelos da evolução das pilhas);
     o estado químico vem de fora (laboratorio.js) */
  montar(estado, modo = this.modo || 'macro') {
    if (!this.ok) return;
    this.model?.dispose?.();
    this.clearLabels();
    this.modo = modo;
    this.model = CRIAR[modo](this, estado);
    this.id = modo;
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
