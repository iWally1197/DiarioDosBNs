/* Diário dos BNs — Movimento retilíneo: cena 2D de reserva (Canvas 2D), usada quando não há WebGL2.
   Mesma interface da Cena3D: desenhar(estado), projetar(p, w, h), xNaTela(px, py, w, h), alturas(e). */

const css = (c, a = 1) => `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;

export class Cena2D {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.v = null; }
  /* vista lateral ortográfica: a pista fica a 62 % da altura */
  _y(y, e) { return this.h * 0.62 - (y / e) * (this.h * 0.11); }
  _x(x) { return (x - this.v.cx) / this.v.faixa * this.w + this.w / 2; }
  desenhar(s) {
    const c = this.ctx, V = s.vista, P = s.paleta, e = V.esc, dpr = this.canvas.width / Math.max(1, V.w);
    this.v = V; this.w = V.w; this.h = V.h;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = css(P.papel); c.fillRect(0, 0, this.w, this.h);
    // papel quadriculado alinhado aos metros
    const passo = s.passo, sub = passo / 5, x0 = V.cx - V.faixa / 2 - passo, x1 = V.cx + V.faixa / 2 + passo;
    c.lineWidth = 1;
    for (let k = Math.ceil(x0 / sub); k * sub <= x1; k++) {
      const principal = Math.abs(k * sub / passo - Math.round(k * sub / passo)) < 1e-6;
      c.strokeStyle = css(P.linha, principal ? P.forcaGrade : P.forcaGrade * 0.5);
      const X = Math.round(this._x(k * sub)) + 0.5; c.beginPath(); c.moveTo(X, 0); c.lineTo(X, this.h); c.stroke();
    }
    const ladoPx = this.w / V.faixa * sub;
    for (let Y = this._y(0, e); Y > -ladoPx; Y -= ladoPx) { c.strokeStyle = css(P.linha, P.forcaGrade * 0.5); c.beginPath(); c.moveTo(0, Math.round(Y) + 0.5); c.lineTo(this.w, Math.round(Y) + 0.5); c.stroke(); }
    // pista e escala
    const yTopo = this._y(0.13 * e, e), yBase = this._y(0.04 * e, e);
    c.fillStyle = css(P.pista); c.fillRect(0, yTopo, this.w, yBase - yTopo);
    c.fillStyle = css(P.marca);
    for (let k = Math.ceil(x0 / sub); k * sub <= x1; k++) {
      const principal = Math.abs(k * sub / passo - Math.round(k * sub / passo)) < 1e-6, X = this._x(k * sub);
      c.fillRect(X - 0.5, yTopo + 2, 1, (yBase - yTopo) * (principal ? 0.8 : 0.4));
    }
    if (V.cx - V.faixa < 0 && V.cx + V.faixa > 0) { c.fillStyle = css(P.latao); c.fillRect(this._x(0) - 1.5, this._y(0.9 * e, e), 3, yTopo - this._y(0.9 * e, e)); }
    // carrinhos
    for (const m of s.moveis) {
      const cor = P.cores[m.id] || P.cores.A, L = this.w / V.faixa * 1.25 * e, X = this._x(m.x);
      const r = this.h * 0.11 * 0.11, yR = yTopo - r;
      c.fillStyle = css(cor); c.fillRect(X - L / 2, yR - this.h * 0.11 * 0.3, L, this.h * 0.11 * 0.3);
      c.fillStyle = css(P.roda);
      for (const sx of [-0.32, 0.32]) { c.beginPath(); c.arc(X + sx * L, yR, r, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = css(P.latao); c.fillRect(X - 1, yR - this.h * 0.11 * 0.3 - this.h * 0.11 * 0.36, 2, this.h * 0.11 * 0.36);
      const yS = this._y(this.alturas(e).seta, e);
      if (s.vetores.v && Math.abs(m.v) > 1e-6) this._seta(X, yS, m.v * m.kv / V.faixa * this.w, P.setaV);
      if (s.vetores.a && Math.abs(m.a) > 1e-6) this._seta(X, yS - this.h * 0.11 * 0.32, m.a * m.ka / V.faixa * this.w, P.setaA);
    }
  }
  _seta(x, y, comp, cor) {
    const c = this.ctx, d = Math.sign(comp), p = Math.min(12, Math.abs(comp) * 0.45);
    c.strokeStyle = c.fillStyle = css(cor); c.lineWidth = 3;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + comp - d * p, y); c.stroke();
    c.beginPath(); c.moveTo(x + comp, y); c.lineTo(x + comp - d * p, y - 6); c.lineTo(x + comp - d * p, y + 6); c.closePath(); c.fill();
  }
  projetar(p) { const e = this.v.esc; return { x: this._x(p[0]), y: this._y(p[1], e) + (p[2] || 0) / e * this.h * 0.11 * 0.35, atras: false }; }
  xNaTela(px) { return this.v.cx + (px - this.w / 2) / this.w * this.v.faixa; }
  alturas(e) { return { pista: 0.13 * e, frente: 0, topo: 1.05 * e, seta: 1.2 * e, passo: 0.32 * e }; }
  descartar() {}
}
