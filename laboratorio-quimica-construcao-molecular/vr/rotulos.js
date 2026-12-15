/* Diário dos BNs — Construção molecular VR: símbolo químico sobre cada átomo da bancada.
   No modo padrão os rótulos são HTML; dentro do óculos o HTML não aparece, então os símbolos são desenhados
   num atlas (Canvas 2D → textura) e colocados na frente de cada esfera, voltados para o aluno. */
import { byZ } from '../quimica/dados.js?v=construcao-20261215-3';
import { FONTE } from './painel.js?v=construcao-20261215-3';

const VS = `in vec2 aPos; uniform mat4 uViewProj; uniform vec3 uC; uniform vec3 uR; uniform vec3 uU; uniform vec4 uUv; out vec2 vUv;
void main(){ vUv = uUv.xy + (vec2(aPos.x, -aPos.y) * 0.5 + 0.5) * uUv.zw; gl_Position = uViewProj * vec4(uC + uR * aPos.x + uU * aPos.y, 1.0); }`;
const FS = `in vec2 vUv; uniform sampler2D uTex; out vec4 o; void main(){ vec4 c = texture(uTex, vUv); if (c.a < 0.05) discard; o = c; }`;
const N = 8, CEL = 128; // atlas 1024 × 1024 com 64 símbolos

export class RotulosVR {
  constructor(E) { this.criar(E); }
  criar(E) {
    this.E = E;
    this.prog = E.program(VS, FS);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = N * CEL;
    this.ctx = this.canvas.getContext('2d');
    this.celulas = new Map();
    this.tex = E.gl.createTexture();
    this.sujo = true;
  }
  recriar(E) { this.criar(E); }
  celula(z, carga = 0) {
    const k = `${z}:${carga}`;
    if (this.celulas.has(k)) return this.celulas.get(k);
    if (this.celulas.size >= N * N) return null;
    const i = this.celulas.size, x = (i % N) * CEL, y = Math.floor(i / N) * CEL, c = this.ctx;
    const t = byZ(z).symbol + (carga ? (Math.abs(carga) > 1 ? Math.abs(carga) : '') + (carga > 0 ? '+' : '−') : '');
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${t.length > 3 ? 46 : 62}px ${FONTE}`;
    c.lineWidth = 12; c.strokeStyle = 'rgba(8, 10, 16, 0.92)'; c.lineJoin = 'round';
    c.strokeText(t, x + CEL / 2, y + CEL / 2, CEL - 10);
    c.fillStyle = '#ffffff'; c.fillText(t, x + CEL / 2, y + CEL / 2, CEL - 10);
    const uv = [x / (N * CEL), y / (N * CEL), CEL / (N * CEL), CEL / (N * CEL)];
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
  /** itens: [{ z, carga, p (mundo), r (m) }]; cabeca: { right, up, pos } */
  pintar(olho, itens, cabeca) {
    if (!itens.length) return;
    for (const it of itens) it.uv = this.celula(it.z, it.carga);
    this.enviar();
    const E = this.E;
    for (const it of itens) {
      if (!it.uv) continue;
      const d = [0, 1, 2].map((i) => olho.pos[i] - it.p[i]), L = Math.hypot(...d) || 1;
      const c = [0, 1, 2].map((i) => it.p[i] + d[i] / L * it.r * 1.04);
      const s = Math.max(it.r * 0.85, 0.009);
      E.draw(E.quad, this.prog, { uViewProj: olho.viewProj, uTex: this.tex, uC: c, uR: cabeca.right.map((x) => x * s), uU: cabeca.up.map((x) => x * s), uUv: it.uv }, { blend: 'alpha', depthTest: true, depthWrite: false, cull: 'none' });
    }
  }
}
