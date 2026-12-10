/* Diário dos BNs — Movimento retilíneo: cena 2D de reserva (Canvas 2D), usada quando não há WebGL2.
   Mesma interface da Cena3D: desenhar(estado), projetar(p, w, h), xNaTela(px, py, w, h), alturas(e, nF), zFaixa(f, n, e).
   Vista lateral: com duas faixas, a faixa B fica acima da faixa A. */

const css = (c, a = 1) => `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;
const UNID = 0.11; // fração da altura do palco por "unidade visual" (vista.esc)

export class Cena2D {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.v = null; this.nF = 1; }
  zFaixa(f, n, e) { return n < 2 ? 0 : (f === 0 ? 0.36 : -0.36) * e; }
  /* linha de base (topo da pista) de cada faixa, em px */
  _base(z) { return this.nF < 2 || z >= 0 ? this.h * 0.7 : this.h * 0.4; }
  _y(y, e, z = 0) { return this._base(z) - (y / e) * (this.h * UNID) * (this.nF < 2 ? 1 : 0.8); }
  _x(x) { return (x - this.v.cx) / this.v.faixa * this.w + this.w / 2; }
  desenhar(s) {
    const c = this.ctx, V = s.vista, P = s.paleta, e = V.esc, dpr = this.canvas.width / Math.max(1, V.w);
    this.v = V; this.w = V.w; this.h = V.h; this.nF = s.faixas || 1;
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
    for (let Y = this.h * 0.7; Y > -ladoPx; Y -= ladoPx) { c.strokeStyle = css(P.linha, P.forcaGrade * 0.5); c.beginPath(); c.moveTo(0, Math.round(Y) + 0.5); c.lineTo(this.w, Math.round(Y) + 0.5); c.stroke(); }
    // pistas e escala (na faixa da frente)
    for (let f = 0; f < this.nF; f++) {
      const z = this.zFaixa(f, this.nF, e), yT = this._base(z), yB = yT + this.h * UNID * 0.5;
      c.fillStyle = css(P.pista); c.fillRect(0, yT, this.w, yB - yT);
      if (f > 0) continue;
      c.fillStyle = css(P.marca);
      for (let k = Math.ceil(x0 / sub); k * sub <= x1; k++) {
        const principal = Math.abs(k * sub / passo - Math.round(k * sub / passo)) < 1e-6, X = this._x(k * sub);
        c.fillRect(X - 0.5, yT + 2, 1, (yB - yT) * (principal ? 0.8 : 0.4));
      }
    }
    if (V.cx - V.faixa < 0 && V.cx + V.faixa > 0) { c.fillStyle = css(P.latao); const yTop = this._y(0.9 * e, e, this.zFaixa(this.nF - 1, this.nF, e)); c.fillRect(this._x(0) - 1.5, yTop, 3, this.h * 0.7 - yTop); }
    if (s.chegada !== null && s.chegada !== undefined) { c.fillStyle = css(P.marca); c.fillRect(this._x(s.chegada) - 1.5, this.h * 0.18, 3, this.h * 0.62); }
    for (const xs of s.sensores || []) { c.strokeStyle = css(P.setaA); c.lineWidth = 2; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(this._x(xs), this.h * 0.3); c.lineTo(this._x(xs), this.h * 0.78); c.stroke(); c.setLineDash([]); }
    for (const en of s.encontros || []) { c.fillStyle = css(P.latao); c.fillRect(this._x(en.x) - 1, this.h * 0.36, 2, this.h * 0.4); }
    // carrinhos
    for (const m of s.moveis) {
      const z = this.zFaixa(m.faixa || 0, this.nF, e), cor = P.cores[m.id] || P.cores.A, L = this.w / V.faixa * 1.25 * e, X = this._x(m.x);
      const u = this.h * UNID * (this.nF < 2 ? 1 : 0.8), r = u * 0.11, yR = this._base(z) - r;
      c.fillStyle = css(cor); c.fillRect(X - L / 2, yR - u * 0.3, L, u * 0.3);
      c.fillStyle = css(P.roda);
      for (const sx of [-0.32, 0.32]) { c.beginPath(); c.arc(X + sx * L, yR, r, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = css(P.latao); c.fillRect(X - 1, yR - u * 0.66, 2, u * 0.36);
      const yS = this._y(this.alturas(e).seta, e, z);
      if (s.vetores.v && Math.abs(m.v) > 1e-6) this._seta(X, yS, m.v * m.kv / V.faixa * this.w, P.setaV);
      if (s.vetores.a && Math.abs(m.a) > 1e-6) this._seta(X, yS - u * 0.3, m.a * m.ka / V.faixa * this.w, P.setaA);
    }
  }
  _seta(x, y, comp, cor) {
    const c = this.ctx, d = Math.sign(comp), p = Math.min(12, Math.abs(comp) * 0.45);
    c.strokeStyle = c.fillStyle = css(cor); c.lineWidth = 3;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + comp - d * p, y); c.stroke();
    c.beginPath(); c.moveTo(x + comp, y); c.lineTo(x + comp - d * p, y - 6); c.lineTo(x + comp - d * p, y + 6); c.closePath(); c.fill();
  }
  projetar(p) { const e = this.v.esc, z = p[2] || 0; return { x: this._x(p[0]), y: this._y(p[1], e, z < -0.05 * e ? -1 : 0), atras: false }; }
  xNaTela(px) { return this.v.cx + (px - this.w / 2) / this.w * this.v.faixa; }
  alturas(e, nF = 1) { const zf = this.zFaixa(0, nF, e), zb = this.zFaixa(nF - 1, nF, e); return { pista: 0.13 * e, frente: zf + 0.001, topo: 1.05 * e, seta: 1.2 * e, passo: 0.32 * e, zFaixas: [zf, zb], fundo: zb }; }
  descartar() {}
}
