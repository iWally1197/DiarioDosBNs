/* Diário dos BNs — Laboratório de Experimentos Atômicos: o palco 3D.
   Reaproveita a Cena do Laboratório de Modelos Atômicos (câmera orbital com inércia, toque, pinça, seleção por
   raio, rótulos HTML presos a pontos 3D, laço de desenho que para quando nada muda). Aqui ela carrega as
   estações de ./estacoes/<id>.js, não gira sozinha e mira o centro do equipamento. */
import { Cena } from '../laboratorio-quimica-modelos-atomicos/cena.js?v=modelos-20261203-1';

export const VERSION = 'atomicos-20261230-1';
const loaders = new Map();
export function carregarEstacao(id) {
  if (!loaders.has(id)) loaders.set(id, import(`./estacoes/${id}.js?v=${VERSION}`));
  return loaders.get(id);
}

export class Bancada extends Cena {
  constructor(canvas, opts) {
    super(canvas, opts);
    this.autoRotate = false;
    this.mover = false;                      // arrastar desloca a câmera em vez de girar (só onde a estação permite)
    this.ligarDeslocamento(canvas);
  }
  /* Deslocar a câmera: botão direito ou do meio, Shift + arrastar, dois dedos, ou o modo “Mover”. */
  ligarDeslocamento(cv) {
    const dedos = new Map(); let arrasto = null; const pode = () => this.model?.podeMover;
    const meio = () => { const l = [...dedos.values()]; return [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2]; };
    let ultMeio = null;
    cv.addEventListener('contextmenu', (e) => { if (pode()) e.preventDefault(); });
    cv.addEventListener('pointerdown', (e) => {
      if (!pode()) return; this.model.interromper?.(); dedos.set(e.pointerId, [e.clientX, e.clientY]); ultMeio = dedos.size === 2 ? meio() : null;
      if (dedos.size === 1 && (e.button > 0 || e.shiftKey || this.mover)) { arrasto = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture?.(e.pointerId); e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    cv.addEventListener('pointermove', (e) => {
      if (dedos.has(e.pointerId)) dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (arrasto?.id === e.pointerId) { this.deslocar(e.clientX - arrasto.x, e.clientY - arrasto.y); arrasto.x = e.clientX; arrasto.y = e.clientY; e.stopImmediatePropagation(); }
      else if (ultMeio && dedos.size === 2 && pode()) { const m = meio(); this.deslocar(m[0] - ultMeio[0], m[1] - ultMeio[1]); ultMeio = m; }
    }, true);
    for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, (e) => { dedos.delete(e.pointerId); ultMeio = null; if (arrasto?.id === e.pointerId) { arrasto = null; e.stopImmediatePropagation(); } }, true);
    cv.addEventListener('wheel', () => { if (pode()) this.model.interromper?.(); }, { capture: true, passive: true });
  }
  deslocar(dx, dy) {
    if (!this.right) return; this.model?.soltar?.(); const k = 2 * Math.tan(this.camera.fov / 2) * this.dist / Math.max(1, this.canvas.clientHeight), lim = 14;
    this.target = this.target.map((x, i) => Math.max(-lim, Math.min(lim, x - (this.right[i] * dx - this.up[i] * dy) * k))); this.dirty = true; this.kick();
  }
  zoomBy(f) {
    if (!this.model?.maxDist) { super.zoomBy(f); return; }
    this.model.interromper?.(); this.dist = Math.min(Math.max(this.dist * f, this.model.minDist()), this.model.maxDist()); this.dirty = true; this.kick();
  }
  resetView() { if (this.model?.podeMover) this.action('centralizar'); else super.resetView(); }
  /* câmara escura: fundo preto, sem a sala nem o degradê do palco */
  draw() {
    if (!this.model?.escuro || !this.ok || this.lost) { super.draw(); return; }
    const gl = this.E.gl; this.E.bind(null); gl.clearColor(0, 0, 0, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.updateCamera(); const r = this.ctx(); r.common.uBg = [0, 0, 0]; this.lastCtx = r; this.model.draw(r); this.placeLabels(r);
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
    if (this.model?.enquadrar) this.fitDist = this.dist = this.model.enquadrar();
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
