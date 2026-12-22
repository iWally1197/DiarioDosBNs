/* Diário dos BNs — Construção molecular VR: linhas finas na placa de vídeo.
   No computador, cada traço de uma linha tracejada é montado no processador a cada quadro (Ribbon). No óculos isso
   era o maior custo dos cristais e das forças intermoleculares. Aqui cada segmento é UMA instância: a placa de vídeo
   abre a faixa voltada para o olho e recorta os traços. Mesma interface da Ribbon (begin, line, draw), mais `traco`. */
import { programaVR, geometriaVR } from './painel.js?v=construcao-20261221-4';

const VS = `in vec2 aPos; in vec3 iA; in vec3 iB; in vec4 iCA; in vec4 iCB; in vec3 iFx;
uniform mat4 uViewProj; uniform vec3 uCam; uniform float uPix; out vec4 vCor; out float vY; out float vS; flat out vec2 vT;
void main(){
  float s = aPos.x * 0.5 + 0.5; vec3 p = mix(iA, iB, s); vec3 v = uCam - p;
  vec3 lado = cross(iB - iA, v); lado /= max(length(lado), 1e-6);
  float min1 = length(v) * uPix, w = max(iFx.x, min1); // nunca mais fina que ~1 pixel: não cintila; fica mais clara
  vCor = mix(iCA, iCB, s); vCor.a *= iFx.x / w;
  vY = aPos.y; vS = s * iFx.y; vT = iFx.yz;
  gl_Position = uViewProj * vec4(p + lado * w * aPos.y, 1.0);
}`;
const FS = `in vec4 vCor; in float vY; in float vS; flat in vec2 vT; out vec4 o;
void main(){
  float a = clamp((1.0 - abs(vY)) / max(fwidth(vY), 1e-4), 0.0, 1.0);
  if (vT.x > 0.0) { float x = vS - vT.y; if (x < 0.0 || fract(x) > 0.55) discard; }
  o = vec4(vCor.rgb, vCor.a * a);
}`;

const TAM = { iA: 3, iB: 3, iCA: 4, iCB: 4, iFx: 3 };
export class TracosVR {
  constructor(E, max = 1024) { this.E = E; this.P = programaVR(E, VS, FS); this.n = 0; this.pix = 0.001; this.crescer(max); }
  crescer(max) {
    const antes = this.d;
    if (this.geo) this.E.release(this.geo);
    this.max = max; this.d = {};
    const attributes = { aPos: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 } };
    for (const k in TAM) { this.d[k] = new Float32Array(max * TAM[k]); if (antes) this.d[k].set(antes[k]); attributes[k] = { data: this.d[k], size: TAM[k], divisor: 1 }; }
    this.geo = geometriaVR(this.E, { attributes, mode: this.E.gl.TRIANGLE_STRIP, count: 4 });
  }
  begin() { this.n = 0; }
  segmento(a, b, ca, cb, w, tracos = 0, fase = 0) {
    if (this.n >= this.max) this.crescer(this.max * 2);
    const i = this.n++, d = this.d, j = i * 3, k = i * 4;
    d.iA[j] = a[0]; d.iA[j + 1] = a[1]; d.iA[j + 2] = a[2];
    d.iB[j] = b[0]; d.iB[j + 1] = b[1]; d.iB[j + 2] = b[2];
    d.iCA[k] = ca[0]; d.iCA[k + 1] = ca[1]; d.iCA[k + 2] = ca[2]; d.iCA[k + 3] = ca[3];
    d.iCB[k] = cb[0]; d.iCB[k + 1] = cb[1]; d.iCB[k + 2] = cb[2]; d.iCB[k + 3] = cb[3];
    d.iFx[j] = w; d.iFx[j + 1] = tracos; d.iFx[j + 2] = fase;
  }
  /** linha contínua por vários pontos (a mesma chamada da Ribbon) */
  line(_r, pts, cols, larguras) {
    const u = cols.length - 1;
    for (let i = 0; i < pts.length - 1; i++) this.segmento(pts[i], pts[i + 1], cols[Math.min(i, u)], cols[Math.min(i + 1, u)], Array.isArray(larguras) ? larguras[i] : larguras);
  }
  /** linha tracejada inteira numa instância só: n traços, cada um ocupando 55% do passo */
  traco(a, b, cor, w, n, fase = 0) { this.segmento(a, b, cor, cor, w, n, fase); }
  enviar() {
    const gl = this.E.gl;
    for (const k in TAM) { gl.bindBuffer(gl.ARRAY_BUFFER, this.geo.buffers[k].buf); gl.bufferData(gl.ARRAY_BUFFER, this.d[k].subarray(0, this.n * TAM[k]), gl.DYNAMIC_DRAW); }
  }
  draw(r, { enviar = true } = {}) {
    if (!this.n) return;
    if (enviar) this.enviar();
    this.E.draw(this.geo, this.P, { uViewProj: r.common.uViewProj, uCam: r.common.uCam, uPix: this.pix }, { blend: 'alpha', depthWrite: false, cull: 'none', instances: this.n });
  }
}
