/* Diário dos BNs — Movimento retilíneo: cena 3D da bancada (motor WebGL2 do site, /cosmos/engine.js).
   Só desenha o estado que recebe (posições e velocidades vêm de modelo.js); não calcula física.
   Escala: x em metros; alturas e larguras multiplicadas por vista.esc (ver vista.js). */
import { Engine, Camera, m4 } from '../cosmos/engine.js?v=movimento-20261210-3';

/* ---------------- shaders ---------------- */
const COMUM = `
uniform vec3 uCam, uLuz, uCeu, uChao, uNevoa;
uniform float uNevoaIni, uNevoaFim;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 saida(vec3 c, vec3 w) {   // uNevoa já está em sRGB (cor do fundo do tema)
  float n = smoothstep(uNevoaIni, uNevoaFim, length(uCam - w));
  return mix(pow(aces(c), vec3(1.0 / 2.2)), uNevoa, n);
}`;
const LUZ = `
vec3 luz(vec3 base, vec3 n, vec3 w, float brilho, float aspereza) {
  vec3 l = normalize(uLuz), v = normalize(uCam - w), h = normalize(l + v);
  float dif = max(dot(n, l), 0.0);
  vec3 amb = mix(uChao, uCeu, n.y * 0.5 + 0.5);
  float esp = pow(max(dot(n, h), 0.0), mix(110.0, 10.0, aspereza)) * brilho;
  float borda = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.18;
  return base * (amb + dif * vec3(1.05, 1.0, 0.94)) + esp + borda * uCeu;
}`;
const VS_MALHA = `
in vec3 aPos; in vec3 aNormal;
uniform mat4 uVP, uModelo;
out vec3 vN; out vec3 vW;
void main() { vec4 w = uModelo * vec4(aPos, 1.0); vW = w.xyz; vN = mat3(uModelo) * aNormal; gl_Position = uVP * w; }`;
const VS_INST = `
in vec3 aPos; in vec3 aNormal; in vec2 aOff;   // aOff.x = posição x, aOff.y = altura relativa
uniform mat4 uVP; uniform vec3 uTam, uBase;
out vec3 vN; out vec3 vW;
void main() {
  vec3 p = aPos * vec3(uTam.x, uTam.y * aOff.y, uTam.z) + vec3(aOff.x, uTam.y * aOff.y * 0.5, 0.0) + uBase;
  vW = p; vN = aNormal; gl_Position = uVP * vec4(p, 1.0);
}`;
const FS_MALHA = `
in vec3 vN; in vec3 vW;
uniform vec3 uCor; uniform float uBrilho, uAspereza, uEmissao;
out vec4 o;
${COMUM}${LUZ}
void main() {
  vec3 n = normalize(vN);
  vec3 c = luz(uCor, n, vW, uBrilho, uAspereza) + uCor * uEmissao;
  o = vec4(saida(c, vW), 1.0);
}`;
const VS_PLANO = `
in vec2 aPos;
uniform mat4 uVP; uniform vec4 uRet;  // retângulo no plano y = uRet.w: centro x, meia-largura, meia-profundidade
out vec3 vW;
uniform float uZ;
void main() { vW = vec3(uRet.x + aPos.x * uRet.y, uRet.w, aPos.y * uRet.z + uZ); gl_Position = uVP * vec4(vW, 1.0); }`;
/* papel quadriculado da bancada: linhas finas a cada passo/5 e linhas principais a cada passo da escala */
const FS_PAPEL = `
in vec3 vW;
uniform vec3 uPapel, uLinha; uniform float uPasso, uForca;
out vec4 o;
${COMUM}
float grade(vec2 p, float s) { vec2 q = p / s; vec2 g = abs(fract(q - 0.5) - 0.5) / max(fwidth(q), vec2(1e-4)); return 1.0 - min(min(g.x, g.y), 1.0); }
void main() {
  float fina = grade(vW.xz, uPasso / 5.0) * 0.32, grossa = grade(vW.xz, uPasso) * 0.8;
  vec3 c = mix(uPapel, uLinha, max(fina, grossa) * uForca);
  float n = smoothstep(uNevoaIni, uNevoaFim, length(uCam - vW));
  o = vec4(mix(c, uNevoa, n), 1.0);   // já em sRGB: o papel tem a cor exata do tema
}`;
const FS_SOMBRA = `
in vec3 vW;
uniform vec4 uRet; uniform float uForca, uZ;
out vec4 o;
void main() {
  vec2 q = vec2((vW.x - uRet.x) / uRet.y, (vW.z - uZ) / uRet.z);
  float a = smoothstep(1.0, 0.15, length(q)) * uForca;
  o = vec4(0.0, 0.0, 0.0, a);
}`;

/* ---------------- geometrias ---------------- */
function caixa() {
  const P = [], N = [], I = [];
  const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [0, 0, -1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
  for (const [n, u, v] of faces) {
    const b = P.length / 3;
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      P.push((n[0] + u[0] * su + v[0] * sv) * 0.5, (n[1] + u[1] * su + v[1] * sv) * 0.5, (n[2] + u[2] * su + v[2] * sv) * 0.5);
      N.push(...n);
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { P, N, I };
}
/* cilindro de raio 1 e comprimento 1 ao longo de z, centrado na origem (rodas) */
function cilindro(seg = 28) {
  const P = [], N = [], I = [];
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    P.push(c, s, -0.5, c, s, 0.5); N.push(c, s, 0, c, s, 0);
  }
  for (let i = 0; i < seg; i++) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  for (const z of [-0.5, 0.5]) {
    const b = P.length / 3; P.push(0, 0, z); N.push(0, 0, Math.sign(z));
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; P.push(Math.cos(a), Math.sin(a), z); N.push(0, 0, Math.sign(z)); }
    for (let i = 0; i < seg; i++) z > 0 ? I.push(b, b + 1 + i, b + 2 + i) : I.push(b, b + 2 + i, b + 1 + i);
  }
  return { P, N, I };
}
/* cone ao longo de +x: base de raio 1 em x = 0, ponta em x = 1 (ponta das setas) */
function cone(seg = 24) {
  const P = [], N = [], I = [], k = 1 / Math.SQRT2;
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    P.push(0, c, s, 1, 0, 0); N.push(k, c * k, s * k, k, c * k, s * k);
  }
  for (let i = 0; i < seg; i++) { const j = i * 2; I.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
  const b = P.length / 3; P.push(0, 0, 0); N.push(-1, 0, 0);
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; P.push(0, Math.cos(a), Math.sin(a)); N.push(-1, 0, 0); }
  for (let i = 0; i < seg; i++) I.push(b, b + 1 + i, b + 2 + i);
  return { P, N, I };
}

/* ---------------- cores ---------------- */
const linear = (c) => c.map((x) => Math.pow(x, 2.2));
const mistura = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

export class Cena3D {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas, { aoPerder, aoRecuperar } = {}) {
    // pede o contexto com antialiasing antes do motor (que pede sem): o navegador devolve o primeiro
    canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, powerPreference: 'high-performance' });
    this.canvas = canvas;
    this.E = new Engine(canvas, {
      onLost: () => { this.perdido = true; aoPerder?.(); },
      onRestored: () => { this.perdido = false; this.criarRecursos(); aoRecuperar?.(); }
    });
    this.cam = new Camera();
    this.criarRecursos();
    this.marcas = new Float32Array(2 * 512);
  }
  criarRecursos() {
    const E = this.E, gl = E.gl;
    const malha = ({ P, N, I }) => E.geometry({ attributes: { aPos: { data: new Float32Array(P), size: 3 }, aNormal: { data: new Float32Array(N), size: 3 } }, index: I });
    this.P = {
      malha: E.program(VS_MALHA, FS_MALHA), inst: E.program(VS_INST, FS_MALHA),
      papel: E.program(VS_PLANO, FS_PAPEL), sombra: E.program(VS_PLANO, FS_SOMBRA)
    };
    const cx = caixa();
    this.G = { caixa: malha(cx), roda: malha(cilindro()), cone: malha(cone()) };
    this.G.plano = E.geometry({ attributes: { aPos: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 } }, mode: gl.TRIANGLE_STRIP, count: 4 });
    // marcas da escala: uma caixa instanciada; o buffer de deslocamentos é reescrito a cada quadro
    this.G.marcas = E.geometry({
      attributes: { aPos: { data: new Float32Array(cx.P), size: 3 }, aNormal: { data: new Float32Array(cx.N), size: 3 }, aOff: { data: new Float32Array(2 * 512), size: 2, divisor: 1 } },
      index: cx.I, instanceCount: 0
    });
  }

  /**
   * @param {object} s estado da cena:
   *  vista (Vista), paleta { papel, linha, forcaGrade, pista, trilho, marca, latao, tinta, roda, cores: {A, B}, setaV, setaA, fundo },
   *  moveis [{ id, x, v, a, giro, kv, ka, faixa }], vetores { v, a }, passo (m),
   *  faixas: quantas faixas de pista (1 ou 2; faixa 0 na frente), chegada: x da linha de chegada ou null,
   *  encontros: [{ x }] já acontecidos
   */
  desenhar(s) {
    if (this.perdido) return;
    const E = this.E, gl = E.gl, V = s.vista, e = V.esc, P = s.paleta;
    V.aplicar(this.cam);
    const cam = this.cam, vp = cam.viewProj;
    E.bind(null);
    gl.clearColor(...P.fundo, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const dist = Math.hypot(cam.position[1] - cam.target[1], cam.position[2]);
    const comum = {
      uVP: vp, uCam: cam.position, uLuz: [-0.45, 0.85, 0.55],
      uCeu: P.ceu, uChao: P.chaoLuz, uNevoa: P.fundo, uNevoaIni: dist * 1.1, uNevoaFim: dist * 3.2
    };
    const meiaLarg = V.faixa * 1.6, xEsq = V.cx - meiaLarg, xDir = V.cx + meiaLarg;

    // bancada: papel quadriculado em y = 0
    E.draw(this.G.plano, this.P.papel, { ...comum, uRet: [V.cx, meiaLarg * 1.6, V.faixa * 2.2, 0], uPapel: P.papel, uLinha: P.linha, uPasso: s.passo, uForca: P.forcaGrade }, { cull: 'none' });

    const peca = (pos, tam, cor, { brilho = 0.25, aspereza = 0.6, emissao = 0, rotX = 0, rotZ = 0, geo = this.G.caixa } = {}) =>
      E.draw(geo, this.P.malha, { ...comum, uModelo: m4.compose(pos, 0, rotX, tam, rotZ), uCor: cor, uBrilho: brilho, uAspereza: aspereza, uEmissao: emissao });

    // pista: perfil de alumínio com duas canaletas, apoiada em pés; com dois carrinhos, duas faixas paralelas
    const hP = 0.09 * e, zP = 0.34 * e, nF = s.faixas || 1;
    for (let f = 0; f < nF; f++) {
      const zc = this.zFaixa(f, nF, e);
      peca([V.cx, hP / 2 + 0.04 * e, zc], [meiaLarg * 2, hP, zP], P.pista, { brilho: 0.55, aspereza: 0.35 });
      for (const z of [-0.09 * e, 0.09 * e]) peca([V.cx, hP + 0.04 * e + 0.002 * e, zc + z], [meiaLarg * 2, 0.006 * e, 0.035 * e], P.trilho, { brilho: 0.2, aspereza: 0.7 });
      peca([V.cx, 0.02 * e, zc], [meiaLarg * 2, 0.04 * e, zP * 0.6], P.trilho, { brilho: 0.1 });
    }
    const zFrente = this.zFaixa(0, nF, e), zFundo = this.zFaixa(nF - 1, nF, e);

    // escala na face frontal da pista: marcas principais (altura 1) e intermediárias (0,5)
    const passo = s.passo, sub = passo / 5;
    let n = 0;
    const ini = Math.ceil(xEsq / sub), fim = Math.floor(xDir / sub);
    for (let k = ini; k <= fim && n < 512; k++) {
      const x = k * sub, principal = Math.abs(x / passo - Math.round(x / passo)) < 1e-6;
      this.marcas[n * 2] = x; this.marcas[n * 2 + 1] = principal ? 1 : 0.45; n++;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.G.marcas.buffers.aOff.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.marcas.subarray(0, n * 2), gl.DYNAMIC_DRAW);
    if (n > 0) E.draw(this.G.marcas, this.P.inst, { ...comum, uTam: [0.012 * e, hP * 0.8, 0.004 * e], uBase: [0, 0.04 * e + hP * 0.1, zFrente + zP / 2 + 0.002 * e], uCor: P.marca, uBrilho: 0, uAspereza: 1, uEmissao: 0.2 }, { instances: n });

    // origem: poste de latão atrás da pista em x = 0
    if (0 > xEsq && 0 < xDir) {
      peca([0, 0.45 * e, zFundo - zP * 0.9], [0.05 * e, 0.9 * e, 0.05 * e], P.latao, { brilho: 0.9, aspereza: 0.25 });
      peca([0, 0.9 * e, zFundo - zP * 0.9], [0.14 * e, 0.03 * e, 0.14 * e], P.latao, { brilho: 0.9, aspereza: 0.25 });
      for (let f = 0; f < nF; f++) peca([0, hP + 0.045 * e, this.zFaixa(f, nF, e)], [0.012 * e, 0.012 * e, zP * 1.02], P.latao, { brilho: 0.6, aspereza: 0.3, emissao: 0.25 });
    }
    // linha de chegada: pórtico de tinta sobre as faixas, com faixa quadriculada no chão da pista
    if (s.chegada !== null && s.chegada !== undefined && s.chegada > xEsq && s.chegada < xDir) {
      const xc = s.chegada, zA = zFrente + zP * 0.62, zB = zFundo - zP * 0.62, alto = 1.25 * e;
      for (const z of [zA, zB]) peca([xc, alto / 2, z], [0.035 * e, alto, 0.035 * e], P.marca, { brilho: 0.2, aspereza: 0.6 });
      peca([xc, alto, (zA + zB) / 2], [0.035 * e, 0.035 * e, zA - zB], P.marca, { brilho: 0.2, aspereza: 0.6 });
      for (let f = 0; f < nF; f++) for (let k = 0; k < 6; k++) {
        const z = this.zFaixa(f, nF, e) - zP / 2 + (k + 0.5) * zP / 6;
        peca([xc + (k % 2 ? 0.03 : -0.03) * e, hP + 0.04 * e + 0.006 * e, z], [0.06 * e, 0.004 * e, zP / 6], k % 2 ? P.marca : P.pista, { brilho: 0.1, aspereza: 0.8 });
      }
    }
    // sensores de passagem: dois postes finos, um de cada lado da pista, e o feixe entre eles
    for (const xs of s.sensores || []) if (xs > xEsq && xs < xDir) {
      const zA = zFrente + zP * 0.75, zB = zFundo - zP * 0.75, alto = 0.62 * e, yF = hP + 0.04 * e + 0.32 * e;
      for (const z of [zA, zB]) {
        peca([xs, alto / 2, z], [0.04 * e, alto, 0.04 * e], P.trilho, { brilho: 0.4, aspereza: 0.4 });
        peca([xs, alto, z], [0.07 * e, 0.07 * e, 0.07 * e], P.latao, { brilho: 0.7, aspereza: 0.3, emissao: 0.2 });
      }
      for (let k = 0; k < 7; k++) { // feixe tracejado (não depende só da cor para ser visto)
        const z = zA + (zB - zA) * (k + 0.5) / 7;
        peca([xs, yF, z], [0.012 * e, 0.012 * e, (zA - zB) / 14], P.setaA, { brilho: 0, aspereza: 1, emissao: 0.6 });
      }
    }
    // encontros já acontecidos: poste fino de latão entre as faixas
    for (const en of s.encontros || []) if (en.x > xEsq && en.x < xDir) {
      peca([en.x, 0.55 * e, (zFrente + zFundo) / 2], [0.025 * e, 1.1 * e, 0.025 * e], P.latao, { brilho: 0.8, aspereza: 0.3, emissao: 0.3 });
    }

    // sombras suaves dos carrinhos (antes dos carrinhos, sem escrever profundidade)
    const L = 1.25 * e;
    for (const m of s.moveis) E.draw(this.G.plano, this.P.sombra, { uVP: vp, uRet: [m.x, L * 0.6, zP * 0.5, hP + 0.04 * e + 0.007 * e], uForca: 0.35, uZ: this.zFaixa(m.faixa || 0, nF, e) }, { blend: 'alpha', depthWrite: false, cull: 'none' });

    for (const m of s.moveis) {
      const z = this.zFaixa(m.faixa || 0, nF, e);
      const pecaZ = (pos, tam, cor, op) => peca([pos[0], pos[1], pos[2] + z], tam, cor, op);
      this.carrinho(m, s, pecaZ, comum, e, hP, zP, L);
    }
  }
  /** centro (z) de cada faixa da pista: com uma, z = 0; com duas, A na frente e B atrás */
  zFaixa(f, n, e) { return n < 2 ? 0 : (f === 0 ? 0.36 : -0.36) * e; }

  carrinho(m, s, peca, comum, e, hP, zP, L) {
    const P = s.paleta, cor = P.cores[m.id] || P.cores.A, y0 = hP + 0.04 * e;
    const r = 0.1 * e, hC = 0.2 * e, yC = y0 + r * 1.2;
    const escura = mistura(cor, [0.02, 0.02, 0.03], 0.6), clara = mistura(cor, [1, 1, 1], 0.18);
    // chassi, carroceria, faixa clara e tampa
    peca([m.x, yC, 0], [L, hC * 0.45, zP * 0.92], P.roda, { brilho: 0.15, aspereza: 0.8 });
    peca([m.x, yC + hC * 0.6, 0], [L * 0.97, hC, zP * 0.84], cor, { brilho: 0.5, aspereza: 0.28 });
    peca([m.x, yC + hC * 0.62, zP * 0.42 + 0.001 * e], [L * 0.86, hC * 0.18, 0.004 * e], clara, { brilho: 0.4, aspereza: 0.3 });
    peca([m.x, yC + hC * 1.13, 0], [L * 0.92, hC * 0.1, zP * 0.78], escura, { brilho: 0.35, aspereza: 0.45 });
    // para-choques
    for (const sx of [-1, 1]) peca([m.x + sx * L * 0.5, yC + hC * 0.35, 0], [0.04 * e, hC * 0.7, zP * 0.7], P.roda, { brilho: 0.2, aspereza: 0.6 });
    // bandeira da fotocélula (placa metálica fina no centro): também marca o ponto de referência
    peca([m.x, yC + hC * 1.18 + 0.16 * e, 0], [0.022 * e, 0.32 * e, zP * 0.46], P.latao, { brilho: 0.9, aspereza: 0.25 });
    // rodas: giram de acordo com a distância percorrida (ângulo = s / r)
    for (const sx of [-0.32, 0.32]) for (const sz of [-1, 1]) {
      const p = [m.x + sx * L, y0 + r, sz * zP * 0.47];
      peca(p, [r, r, 0.06 * e], P.roda, { geo: this.G.roda, brilho: 0.2, aspereza: 0.7, rotZ: -m.giro / r });
      peca([p[0], p[1], p[2] + sz * 0.031 * e], [r * 0.45, r * 0.45, 0.004 * e], P.trilho, { geo: this.G.roda, brilho: 0.8, aspereza: 0.3, rotZ: -m.giro / r });
    }
    // ponto de referência sobre a pista (onde x é medido)
    peca([m.x, y0 + 0.004 * e, zP * 0.52], [0.03 * e, 0.008 * e, 0.06 * e], P.latao, { brilho: 0.6, emissao: 0.5 });

    // setas: velocidade (acima) e aceleração (um pouco mais acima); comprimento proporcional ao valor
    const ySeta = yC + hC * 1.18 + 0.48 * e;
    if (s.vetores.v && Math.abs(m.v) > 1e-6) this.seta(m.x, ySeta, m.v * m.kv, P.setaV, peca, e);
    if (s.vetores.a && Math.abs(m.a) > 1e-6) this.seta(m.x, ySeta + 0.3 * e, m.a * m.ka, P.setaA, peca, e);
  }
  seta(x, y, comp, cor, peca, e) {
    const dir = Math.sign(comp), tam = Math.abs(comp), ponta = Math.min(0.32 * e, tam * 0.45);
    const haste = Math.max(0, tam - ponta);
    if (haste > 0) peca([x + dir * haste / 2, y, 0], [haste, 0.05 * e, 0.05 * e], cor, { brilho: 0.3, aspereza: 0.5, emissao: 0.35 });
    peca([x + dir * haste, y, 0], [ponta, 0.11 * e, 0.11 * e], cor, { geo: this.G.cone, brilho: 0.3, aspereza: 0.5, emissao: 0.35, rotZ: dir < 0 ? Math.PI : 0 });
  }

  /** posição na tela (px CSS) de um ponto do mundo */
  projetar(p, w, h) { const c = this.cam.project(p); return { x: (c.x * 0.5 + 0.5) * w, y: (0.5 - c.y * 0.5) * h, atras: c.behind }; }
  /** x da pista sob o ponteiro (interseção do raio com o plano vertical z = 0) */
  xNaTela(px, py, w, h, z = 0) {
    const r = this.cam.ray(px / w * 2 - 1, 1 - py / h * 2);
    if (Math.abs(r.dir[2]) < 1e-6) return null;
    const t = (z - r.origin[2]) / r.dir[2];
    return r.origin[0] + r.dir[0] * t;
  }
  /** altura de referência do topo do carrinho (para rótulos) */
  alturas(e, nF = 1) { const zf = this.zFaixa(0, nF, e), zb = this.zFaixa(nF - 1, nF, e); return { ...this._alturas(e), frente: zf + 0.34 * e / 2, zFaixas: [zf, zb], fundo: zb }; }
  _alturas(e) { const hP = 0.09 * e, y0 = hP + 0.04 * e, r = 0.1 * e, hC = 0.2 * e, yC = y0 + r * 1.2; return { pista: y0, frente: 0.34 * e / 2, topo: yC + hC * 1.18 + 0.32 * e, seta: yC + hC * 1.18 + 0.48 * e, passo: 0.3 * e }; }
  descartar() { try { this.E.dispose(); } catch {} }
}

/* converte '#rrggbb' para [r, g, b] (0–1) */
export const corHex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim()); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255) : null; };
export { linear, mistura };
