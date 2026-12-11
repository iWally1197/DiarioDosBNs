/* Diário dos BNs — câmera orbital do Laboratório de Relatividade Geral (girar, aproximar, deslocar, focar).
   Movimento suave por amortecimento; com movimento reduzido, as mudanças são imediatas. */

import { Camera, v3 } from '../../cosmos/engine.js';

const LIM = { distMin: 0.25, distMax: 90, pitchMin: -1.48, pitchMax: 1.48, alvoMax: 40 };

export class ControleCamera {
  constructor() {
    this.cam = new Camera();
    this.cam.near = 0.01; this.cam.far = 3000;
    this.yaw = 0.6; this.pitch = 0.72; this.dist = 30; this.alvo = [0, -0.5, 0];
    this.meta = { yaw: this.yaw, pitch: this.pitch, dist: this.dist, alvo: this.alvo.slice() };
    this.seguir = null;      // função que devolve o ponto a acompanhar (corpo centralizado)
    this.reduzido = false;
    this.atualizar(1, 1);
  }
  orbitar(dx, dy) { this.meta.yaw -= dx * 0.006; this.meta.pitch = Math.min(LIM.pitchMax, Math.max(LIM.pitchMin, this.meta.pitch + dy * 0.006)); }
  aproximar(fator) { this.meta.dist = Math.min(LIM.distMax, Math.max(LIM.distMin, this.meta.dist * fator)); }
  deslocar(dx, dy) {
    this.seguir = null;
    const k = this.meta.dist * 0.0016;
    const dir = v3.norm(v3.sub(this.cam.target, this.cam.position));
    const direita = v3.norm(v3.cross(dir, [0, 1, 0])), cima = v3.cross(direita, dir);
    this.meta.alvo = this.meta.alvo.map((q, i) => Math.max(-LIM.alvoMax, Math.min(LIM.alvoMax, q - direita[i] * dx * k + cima[i] * dy * k)));
  }
  vista(nome) {
    const v = { cima: [this.meta.yaw, 1.45], perspectiva: [0.6, 0.72], lado: [this.meta.yaw, 0.04] }[nome];
    if (v) { this.meta.yaw = v[0]; this.meta.pitch = v[1]; }
  }
  /** Centraliza (e passa a acompanhar) um ponto; raio controla a aproximação. */
  focar(obterPonto, raio = 1) {
    this.seguir = obterPonto;
    this.meta.dist = Math.min(LIM.distMax, Math.max(LIM.distMin, raio * 7));
  }
  enquadrarTudo() { this.seguir = null; this.meta.alvo = [0, -0.5, 0]; this.meta.dist = 30; }
  /** Aplica o amortecimento; devolve true enquanto a câmera ainda se move. */
  atualizar(dt, aspecto) {
    if (this.seguir) { const p = this.seguir(); if (p) this.meta.alvo = p.slice(); else this.seguir = null; }
    const k = this.reduzido ? 1 : 1 - Math.exp(-dt * 9);
    const antes = [this.yaw, this.pitch, this.dist, ...this.alvo];
    this.yaw += (this.meta.yaw - this.yaw) * k;
    this.pitch += (this.meta.pitch - this.pitch) * k;
    this.dist += (this.meta.dist - this.dist) * k;
    this.alvo = this.alvo.map((q, i) => q + (this.meta.alvo[i] - q) * k);
    const cp = Math.cos(this.pitch);
    this.cam.target = this.alvo.slice();
    this.cam.position = [this.alvo[0] + this.dist * cp * Math.sin(this.yaw), this.alvo[1] + this.dist * Math.sin(this.pitch), this.alvo[2] + this.dist * cp * Math.cos(this.yaw)];
    this.cam.aspect = aspecto;
    this.cam.update();
    const depois = [this.yaw, this.pitch, this.dist, ...this.alvo];
    return antes.some((q, i) => Math.abs(q - depois[i]) > 1e-5 * (1 + Math.abs(q)));
  }
  /** Raio do mundo pelo ponto (clientX, clientY) do elemento `el`. */
  raio(el, x, y) {
    const r = el.getBoundingClientRect();
    return this.cam.ray((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2);
  }
}
