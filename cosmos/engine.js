/* Diário dos BNs — motor WebGL2 mínimo do Modo Interativo.
   Sem dependências externas: programas, geometrias, instancing, alvos HDR e câmera. */

/* ---------------- Matemática ---------------- */
export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
};

export const m4 = {
  identity: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  },
  lookAt(eye, target, up) {
    const z = v3.norm(v3.sub(eye, target));
    let x = v3.cross(up, z);
    if (v3.len(x) < 1e-6) x = v3.cross([0, 0, 1], z);
    x = v3.norm(x);
    const y = v3.cross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -v3.dot(x, eye), -v3.dot(y, eye), -v3.dot(z, eye), 1
    ]);
  },
  multiply(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  },
  invert(m) {
    const o = new Float32Array(16);
    const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return m4.identity();
    det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  },
  /* modelo = translação · rotação Y · rotação X · escala */
  compose(pos = [0, 0, 0], rotY = 0, rotX = 0, scale = 1, rotZ = 0) {
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX), cz = Math.cos(rotZ), sz = Math.sin(rotZ);
    const mul = (A, B) => A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j]));
    const Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
    const Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]];
    const Rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
    const R = mul(mul(Ry, Rx), Rz); // linha-maior: R[linha][coluna]
    const o = new Float32Array(16);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 4 + r] = R[r][c] * s[c];
    o[12] = pos[0]; o[13] = pos[1]; o[14] = pos[2]; o[15] = 1;
    return o;
  },
  transformPoint(m, p) {
    const x = p[0], y = p[1], z = p[2];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w];
  }
};

/* Gerador pseudoaleatório determinístico: o universo é o mesmo a cada visita. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------------- Câmera ---------------- */
export class Camera {
  constructor() {
    this.position = [0, 0, 10];
    this.target = [0, 0, 0];
    this.up = [0, 1, 0];
    this.fov = 55 * Math.PI / 180;
    this.near = 0.5;
    this.far = 60000;
    this.aspect = 1;
    this.update();
  }
  update() {
    this.view = m4.lookAt(this.position, this.target, this.up);
    this.proj = m4.perspective(this.fov, this.aspect, this.near, this.far);
    this.viewProj = m4.multiply(this.proj, this.view);
    this.invViewProj = m4.invert(this.viewProj);
  }
  /* raio do mundo a partir de coordenadas normalizadas da tela (-1..1) */
  ray(nx, ny) {
    const a = m4.transformPoint(this.invViewProj, [nx, ny, -1]);
    const b = m4.transformPoint(this.invViewProj, [nx, ny, 1]);
    return { origin: this.position.slice(), dir: v3.norm(v3.sub(b, a)) };
  }
  project(p) {
    const c = m4.transformPoint(this.viewProj, p);
    return { x: c[0], y: c[1], z: c[2], behind: c[3] <= 0 };
  }
}

export function raySphere(ray, center, radius) {
  const oc = v3.sub(ray.origin, center);
  const b = v3.dot(oc, ray.dir), c = v3.dot(oc, oc) - radius * radius;
  const h = b * b - c;
  if (h < 0) return -1;
  const t = -b - Math.sqrt(h);
  return t > 0 ? t : (-b + Math.sqrt(h) > 0 ? 0 : -1);
}

/* ---------------- Contexto e recursos ---------------- */
const HEADER = `#version 300 es
precision highp float;
precision highp int;
`;

export class Engine {
  constructor(canvas, { onLost, onRestored } = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 indisponível');
    this.gl = gl;
    this.floatRT = Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.linearFloat = Boolean(gl.getExtension('OES_texture_float_linear'));
    this.resources = new Set();
    this.lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.resources.clear(); onRestored?.(); });
    this.quad = this.geometry({ attributes: { aPos: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 } }, mode: gl.TRIANGLE_STRIP, count: 4 });
  }

  program(vs, fs) {
    const gl = this.gl;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, HEADER + src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh);
        const lines = (HEADER + src).split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n');
        console.error('[cosmos] erro de shader:', log, '\n', lines.slice(0, 6000));
        throw new Error('Falha ao compilar shader: ' + log);
      }
      return sh;
    };
    const prog = gl.createProgram();
    const v = compile(gl.VERTEX_SHADER, vs), f = compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(prog, v); gl.attachShader(prog, f);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('Falha ao ligar programa: ' + gl.getProgramInfoLog(prog));
    gl.deleteShader(v); gl.deleteShader(f);
    const uniforms = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    let unit = 0;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      const name = info.name.replace(/\[0\]$/, '');
      const loc = gl.getUniformLocation(prog, info.name);
      uniforms[name] = { loc, type: info.type, size: info.size, unit: (info.type === gl.SAMPLER_2D) ? unit++ : -1 };
    }
    const p = { prog, uniforms, kind: 'program' };
    this.resources.add(p);
    return p;
  }

  setUniforms(p, values) {
    const gl = this.gl;
    for (const name in values) {
      const u = p.uniforms[name];
      if (!u) continue;
      const v = values[name];
      switch (u.type) {
        case gl.FLOAT: u.size > 1 ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(u.loc, v | 0); break;
        case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.loc, u.unit); break;
        default: break;
      }
    }
  }

  /* attributes: { nome: { data, size, divisor } } — localizações ligadas por nome a cada programa */
  geometry({ attributes, index, mode, count, instanceCount = 0 }) {
    const gl = this.gl;
    const g = { kind: 'geometry', buffers: {}, index: null, mode: mode ?? gl.TRIANGLES, count, instanceCount, vaos: new Map() };
    for (const name in attributes) {
      const a = attributes[name];
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, a.data, gl.STATIC_DRAW);
      g.buffers[name] = { buf, size: a.size, divisor: a.divisor || 0 };
      if (g.count === undefined && !a.divisor) g.count = a.data.length / a.size;
    }
    if (index) {
      g.index = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.index);
      const arr = index.length > 65535 ? new Uint32Array(index) : new Uint16Array(index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      g.indexType = arr instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      g.count = index.length;
    }
    this.resources.add(g);
    return g;
  }

  vao(g, p) {
    let vao = g.vaos.get(p);
    if (vao) return vao;
    const gl = this.gl;
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    for (const name in g.buffers) {
      const loc = gl.getAttribLocation(p.prog, name);
      if (loc < 0) continue;
      const b = g.buffers[name];
      gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, b.size, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(loc, b.divisor);
    }
    if (g.index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.index);
    gl.bindVertexArray(null);
    g.vaos.set(p, vao);
    return vao;
  }

  draw(g, p, uniforms, { blend = 'none', depthTest = true, depthWrite = true, cull = 'back', count, instances } = {}) {
    const gl = this.gl;
    gl.useProgram(p.prog);
    this.setUniforms(p, uniforms);
    if (blend === 'add') { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); }
    else if (blend === 'alpha') { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    else if (blend === 'premul') { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    else gl.disable(gl.BLEND);
    depthTest ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
    gl.depthMask(depthWrite);
    if (cull === 'none') gl.disable(gl.CULL_FACE);
    else { gl.enable(gl.CULL_FACE); gl.cullFace(cull === 'front' ? gl.FRONT : gl.BACK); }
    gl.bindVertexArray(this.vao(g, p));
    const n = count ?? g.count;
    const inst = instances ?? g.instanceCount;
    if (g.index) inst ? gl.drawElementsInstanced(g.mode, n, g.indexType, 0, inst) : gl.drawElements(g.mode, n, g.indexType, 0);
    else inst ? gl.drawArraysInstanced(g.mode, 0, n, inst) : gl.drawArrays(g.mode, 0, n);
    gl.bindVertexArray(null);
  }

  target(w, h, { depth = false, hdr = true } = {}) {
    const gl = this.gl;
    const t = { kind: 'target', w, h, depth, hdr };
    t.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    const useHalf = hdr && this.floatRT;
    gl.texImage2D(gl.TEXTURE_2D, 0, useHalf ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, useHalf ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    t.fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    if (depth) {
      t.rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, t.rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.rb);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.resources.add(t);
    return t;
  }

  bind(t) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    gl.viewport(0, 0, t ? t.w : this.canvas.width, t ? t.h : this.canvas.height);
  }

  release(r) {
    if (!r || !this.resources.has(r)) return;
    const gl = this.gl;
    if (r.kind === 'geometry') {
      Object.values(r.buffers).forEach((b) => gl.deleteBuffer(b.buf));
      if (r.index) gl.deleteBuffer(r.index);
      r.vaos.forEach((v) => gl.deleteVertexArray(v));
    } else if (r.kind === 'program') gl.deleteProgram(r.prog);
    else if (r.kind === 'target') { gl.deleteTexture(r.tex); gl.deleteFramebuffer(r.fb); if (r.rb) gl.deleteRenderbuffer(r.rb); }
    this.resources.delete(r);
  }

  dispose() {
    [...this.resources].forEach((r) => this.release(r));
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

/* ---------------- Geometrias procedurais ---------------- */
export function sphereGeometry(engine, seg = 48, ring = 32) {
  const pos = [], uv = [], idx = [];
  for (let y = 0; y <= ring; y++) {
    const v = y / ring, th = v * Math.PI;
    for (let x = 0; x <= seg; x++) {
      const u = x / seg, ph = u * Math.PI * 2;
      pos.push(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
      uv.push(u, v);
    }
  }
  for (let y = 0; y < ring; y++) for (let x = 0; x < seg; x++) {
    const a = y * (seg + 1) + x, b = a + seg + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return engine.geometry({ attributes: { aPos: { data: new Float32Array(pos), size: 3 }, aUv: { data: new Float32Array(uv), size: 2 } }, index: idx });
}

export function ringGeometry(engine, inner, outer, seg = 160) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pos.push(c * inner, 0, s * inner, c * outer, 0, s * outer);
    uv.push(i / seg, 0, i / seg, 1);
  }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return engine.geometry({ attributes: { aPos: { data: new Float32Array(pos), size: 3 }, aUv: { data: new Float32Array(uv), size: 2 } }, index: idx });
}

/* icosfera de baixo polígono para asteroides instanciados */
export function rockGeometry(engine) {
  const t = (1 + Math.sqrt(5)) / 2;
  let verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v3.norm);
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const mid = {}; const getMid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (mid[k] !== undefined) return mid[k]; verts.push(v3.norm(v3.scale(v3.add(verts[a], verts[b]), 0.5))); return (mid[k] = verts.length - 1); };
  const nf = []; faces.forEach(([a, b, c]) => { const ab = getMid(a, b), bc = getMid(b, c), ca = getMid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }); faces = nf;
  const pos = []; faces.forEach((f) => f.forEach((i) => pos.push(...verts[i])));
  return pos;
}
