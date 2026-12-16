/* Diário dos BNs — Construção molecular VR: os rótulos do laboratório sobre a bancada.
   No computador, símbolos, cargas, ângulos e δ+/δ− são HTML posicionado sobre a cena (rotulos() em laboratorio.js).
   Dentro do óculos o HTML não aparece: aqui a MESMA lista de rótulos é desenhada num atlas (Canvas 2D → textura)
   e cada rótulo vira um pequeno cartaz voltado para o aluno, com o estilo de cada tipo. */
import { FONTE, programaVR, texturaVR } from './painel.js?v=construcao-20261215-6';

const VS = `in vec2 aPos; uniform mat4 uViewProj; uniform vec3 uC; uniform vec3 uR; uniform vec3 uU; uniform vec4 uUv; out vec2 vUv;
void main(){ vUv = uUv.xy + (vec2(aPos.x, -aPos.y) * 0.5 + 0.5) * uUv.zw; gl_Position = uViewProj * vec4(uC + uR * aPos.x + uU * aPos.y, 1.0); }`;
const FS = `in vec2 vUv; uniform sampler2D uTex; out vec4 o; void main(){ vec4 c = texture(uTex, vUv); if (c.a < 0.04) discard; o = c; }`;
const W = 2048, CW = 256, CH = 96, COLS = W / CW, ROWS = Math.floor(W / CH); // 8 × 21 rótulos

/* estilo de cada tipo de rótulo (como em construcao.css) */
function estilo(cls) {
  if (cls.includes('is-ang')) return { fundo: 'rgba(20,24,36,0.92)', borda: '#e3b65e', cor: '#ffe7b0', tam: 50, mono: true };
  if (cls.includes('is-dmais')) return { fundo: 'rgba(60,20,12,0.85)', borda: '#ff9a6a', cor: '#ffc4a8', tam: 44 };
  if (cls.includes('is-dmenos')) return { fundo: 'rgba(12,24,60,0.85)', borda: '#7aa8ff', cor: '#c4d8ff', tam: 44 };
  if (cls.includes('is-eletron')) return { cor: '#bfe6ff', tam: 56, contorno: true };
  return { cor: '#ffffff', tam: 62, contorno: true, sel: cls.includes('is-sel') }; // símbolo do átomo
}

export class RotulosVR {
  constructor(E) { this.criar(E); }
  criar(E) {
    this.E = E;
    this.prog = programaVR(E, VS, FS);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = W;
    this.ctx = this.canvas.getContext('2d');
    this.celulas = new Map();
    this.tex = texturaVR(E);
    this.sujo = true;
  }
  recriar(E) { this.criar(E); }
  celula(texto, cls) {
    const k = `${cls}|${texto}`;
    if (this.celulas.has(k)) return this.celulas.get(k);
    if (this.celulas.size >= COLS * ROWS) { this.celulas.clear(); this.ctx.clearRect(0, 0, W, W); }
    const i = this.celulas.size, x = (i % COLS) * CW, y = Math.floor(i / COLS) * CH, c = this.ctx, e = estilo(cls);
    c.font = `${e.mono ? '700' : '800'} ${e.tam}px ${e.mono ? "'JetBrains Mono', monospace" : FONTE}`;
    const tw = Math.min(CW - 16, c.measureText(texto).width);
    if (e.fundo) {
      const bw = tw + 30, bh = e.tam + 18, bx = x + (CW - bw) / 2, by = y + (CH - bh) / 2, r = bh / 2;
      c.beginPath(); c.moveTo(bx + r, by); c.arcTo(bx + bw, by, bx + bw, by + bh, r); c.arcTo(bx + bw, by + bh, bx, by + bh, r); c.arcTo(bx, by + bh, bx, by, r); c.arcTo(bx, by, bx + bw, by, r); c.closePath();
      c.fillStyle = e.fundo; c.fill(); c.lineWidth = 4; c.strokeStyle = e.borda; c.stroke();
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (e.contorno) { c.lineWidth = 12; c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,10,16,0.9)'; c.strokeText(texto, x + CW / 2, y + CH / 2 + 2, CW - 16); }
    c.fillStyle = e.sel ? '#ffe7b0' : e.cor; c.fillText(texto, x + CW / 2, y + CH / 2 + 2, CW - 16);
    const uv = { uv: [x / W, y / W, CW / W, CH / W], largura: (e.fundo ? tw + 30 : tw) / CH };
    this.celulas.set(k, uv);
    this.sujo = true;
    return uv;
  }
  enviar() {
    if (!this.sujo) return;
    const gl = this.E.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.sujo = false;
  }
  /** itens: [{ texto, cls, p (mundo), r (m: raio do átomo para os símbolos), h (m: altura do rótulo) }] */
  pintar(olho, itens, cabeca) {
    if (!itens.length) return;
    for (const it of itens) it.cel = this.celula(it.texto, it.cls || '');
    this.enviar();
    const E = this.E;
    for (const it of itens) {
      const d = [0, 1, 2].map((i) => olho.pos[i] - it.p[i]), L = Math.hypot(...d) || 1;
      const c = [0, 1, 2].map((i) => it.p[i] + d[i] / L * (it.r || 0) * 1.05);
      const h = it.h / 2, w = h * (CW / CH);
      E.draw(E.quad, this.prog, { uViewProj: olho.viewProj, uTex: this.tex, uC: c, uR: cabeca.right.map((x) => x * w), uU: cabeca.up.map((x) => x * h), uUv: it.cel.uv }, { blend: 'alpha', depthTest: !!it.r, depthWrite: false, cull: 'none' });
    }
  }
}
