/* Diário dos BNs — Laboratório de Experimentos Atômicos: o palco 3D.
   Reaproveita a Cena do Laboratório de Modelos Atômicos (câmera orbital com inércia, toque, pinça, seleção por
   raio, rótulos HTML presos a pontos 3D, laço de desenho que para quando nada muda). Aqui ela carrega as
   estações de ./estacoes/<id>.js, não gira sozinha e mira o centro do equipamento. */
import { Cena } from '../laboratorio-quimica-modelos-atomicos/cena.js?v=modelos-20261203-1';

export const VERSION = 'atomicos-20261203-1';
const loaders = new Map();
export function carregarEstacao(id) {
  if (!loaders.has(id)) loaders.set(id, import(`./estacoes/${id}.js?v=${VERSION}`));
  return loaders.get(id);
}

export class Bancada extends Cena {
  constructor(canvas, opts) {
    super(canvas, opts);
    this.autoRotate = false;
  }
  async show(id, state = {}) {
    if (!this.ok) return;
    const token = (this.token = (this.token || 0) + 1);
    const mod = await carregarEstacao(id);
    if (token !== this.token) return;
    const troca = () => {
      this.model?.dispose?.();
      this.model = mod.create(this, state);
      this.id = id;
      this.time = 0;
      this.selected = null;
      this.clearLabels();
      this.fit(true);
      this.fade = 0; this.fadeDir = 1;
      this.onEvent({ type: 'model', id });
      this.dirty = true; this.kick();
    };
    if (this.model) { this.fadeDir = -1; this.pending = troca; this.kick(); } else troca();
  }
  fit(resetAngles) {
    super.fit(resetAngles);
    this.target = this.model?.alvo?.() || [0, 0, 0];
    this.autoRotate = false;
    this.spin = 0;
  }
  updateCamera() {
    const lim = this.model?.limites?.() || [-0.05, 1.3];
    this.pitch = Math.max(lim[0], Math.min(lim[1], this.pitch));
    super.updateCamera();
    // a sala é maior que o equipamento: o plano de fundo da câmera vai além das paredes
    this.camera.far = this.dist + 260;
    this.camera.update();
  }
  /* foco da câmera numa peça (sem mudar o ângulo) */
  focar(alvo, dist) {
    this.target = alvo.slice();
    this.flyTo(dist, 1.2);
  }
}
