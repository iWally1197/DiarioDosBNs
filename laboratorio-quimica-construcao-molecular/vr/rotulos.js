/* Diário dos BNs — Construção molecular VR: os rótulos do laboratório sobre a bancada.
   No computador, símbolos, cargas, ângulos e δ+/δ− são HTML posicionado sobre a cena (rotulos() em laboratorio.js).
   Dentro do óculos o HTML não aparece: aqui a MESMA lista de rótulos é desenhada num atlas (Canvas 2D → textura)
   e cada rótulo vira um pequeno cartaz voltado para o aluno, com o estilo de cada tipo. */
import { FONTE, programaVR, texturaVR, geometriaVR, AMOSTRA_NITIDA, NITIDEZ, anisotropia } from './painel.js?v=construcao-20261221-4';

/* um rótulo = uma instância: todos os de um tipo saem num desenho só (antes, um desenho por rótulo e por olho) */
const VS = `in vec2 aPos; in vec4 iC; in vec2 iT; in vec2 iUv; uniform mat4 uViewProj; uniform vec3 uOlho; uniform vec3 uR; uniform vec3 uU; uniform vec2 uCel; out vec2 vUv;
void main(){ vUv = iUv + (vec2(aPos.x, -aPos.y) * 0.5 + 0.5) * uCel;
  vec3 c = iC.xyz + normalize(uOlho - iC.xyz) * iC.w; // à frente da superfície do átomo
  gl_Position = uViewProj * vec4(c + uR * aPos.x * iT.x + uU * aPos.y * iT.y, 1.0); }`;
const FS = `in vec2 vUv; uniform sampler2D uTex; uniform float uAmostras; out vec4 o;
${AMOSTRA_NITIDA}
void main(){ vec4 c = amostraNitida(uTex, vUv, uAmostras); if (c.a < 0.02) discard; o = c; }`; // pré-multiplicada
const W = 1024, H = 2048, CW = 256, CH = 96, COLS = W / CW, ROWS = Math.floor(H / CH); // 4 × 21 rótulos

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
    this.canvas.width = CW; this.canvas.height = CH; // só uma célula: cada rótulo novo envia 0,1 MB, não o atlas inteiro
    this.ctx = this.canvas.getContext('2d');
    this.celulas = new Map();
    this.tex = texturaVR(E);
    const gl = E.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 6, gl.RGBA8, W, H); // até 1/32: menor que isso o rótulo já não se lê
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.geo = this.geo2 = null; this.cap = 0; this.n = [0, 0];
    this.sujo = true;
  }
  recriar(E) { this.criar(E); }
  celula(texto, cls) {
    const k = `${cls}|${texto}`;
    if (this.celulas.has(k)) return this.celulas.get(k);
    if (this.celulas.size >= COLS * ROWS) { this.celulas.clear(); this.recomecar = true; } // atlas cheio: recomeça (montar refaz o quadro)
    const i = this.celulas.size, X = (i % COLS) * CW, Y = Math.floor(i / COLS) * CH, x = 0, y = 0, c = this.ctx, e = estilo(cls), gl = this.E.gl;
    c.clearRect(0, 0, CW, CH);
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
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, X, Y, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const uv = { uv: [X / W, Y / H] };
    this.celulas.set(k, uv);
    this.sujo = true;
    return uv;
  }
  enviar() {
    const gl = this.E.gl;
    if (this.sujo) { gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.generateMipmap(gl.TEXTURE_2D); this.sujo = false; }
    if (this.aniso !== NITIDEZ.aniso) { anisotropia(gl, this.tex); this.aniso = NITIDEZ.aniso; }
  }
  /** monta as instâncias do quadro. itens: [{ texto, cls, p (mundo), r (m: raio do átomo para os símbolos), h (m: altura do rótulo) }] */
  montar(itens) {
    if (!this.geo || itens.length > this.cap) {
      this.cap = Math.max(64, itens.length * 2);
      if (this.geo) this.E.release(this.geo);
      this.d = { iC: new Float32Array(this.cap * 4), iT: new Float32Array(this.cap * 2), iUv: new Float32Array(this.cap * 2) };
      const quad = () => ({ data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 });
      const nova = () => geometriaVR(this.E, { attributes: { aPos: quad(), iC: { data: this.d.iC, size: 4, divisor: 1 }, iT: { data: this.d.iT, size: 2, divisor: 1 }, iUv: { data: this.d.iUv, size: 2, divisor: 1 } }, mode: this.E.gl.TRIANGLE_STRIP, count: 4 });
      this.geo = nova(); if (this.geo2) this.E.release(this.geo2); this.geo2 = nova();
    }
    this.recomecar = false;
    for (const it of itens) this.celula(it.texto, it.cls || '');
    if (this.recomecar) { this.recomecar = false; for (const it of itens) this.celula(it.texto, it.cls || ''); }
    const D = this.d, gl = this.E.gl;
    this.n = [0, 0];
    // símbolos (presos ao átomo, com profundidade) e os demais (ângulos, δ, e⁻: sempre à vista)
    for (const [k, geo] of [[0, this.geo], [1, this.geo2]]) {
      let n = 0;
      for (const it of itens) {
        if (!it.r === !k) continue;
        const uv = this.celula(it.texto, it.cls || '').uv, h = it.h / 2;
        D.iC[n * 4] = it.p[0]; D.iC[n * 4 + 1] = it.p[1]; D.iC[n * 4 + 2] = it.p[2]; D.iC[n * 4 + 3] = (it.r || 0) * 1.05;
        D.iT[n * 2] = h * (CW / CH); D.iT[n * 2 + 1] = h; D.iUv[n * 2] = uv[0]; D.iUv[n * 2 + 1] = uv[1]; n++;
      }
      this.n[k] = n;
      if (n) for (const [nome, t] of [['iC', 4], ['iT', 2], ['iUv', 2]]) { gl.bindBuffer(gl.ARRAY_BUFFER, geo.buffers[nome].buf); gl.bufferData(gl.ARRAY_BUFFER, D[nome].subarray(0, n * t), gl.DYNAMIC_DRAW); }
    }
    this.enviar();
  }
  pintar(olho, cabeca) {
    for (const [k, geo] of [[0, this.geo], [1, this.geo2]]) {
      if (!this.n?.[k]) continue;
      this.E.draw(geo, this.prog, { uViewProj: olho.viewProj, uOlho: olho.pos, uTex: this.tex, uR: cabeca.right, uU: cabeca.up, uCel: [CW / W, CH / H], uAmostras: NITIDEZ.amostras }, { blend: 'premul', depthTest: k === 0, depthWrite: false, cull: 'none', instances: this.n[k] });
    }
  }
}
