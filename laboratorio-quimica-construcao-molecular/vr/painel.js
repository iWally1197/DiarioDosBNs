/* Diário dos BNs — Construção molecular VR: painéis de texto dentro do óculos.
   O HTML não aparece no headset: o texto é desenhado com Canvas 2D numa textura e mostrado num retângulo
   no mundo (metros). Redesenha só quando o conteúdo muda. */

const VS = `in vec2 aPos; uniform mat4 uViewProj; uniform vec3 uC; uniform vec3 uR; uniform vec3 uU; out vec2 vUv;
void main(){ vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = uViewProj * vec4(uC + uR * aPos.x + uU * aPos.y, 1.0); }`;
/* textura pré-multiplicada (sem franjas escuras nas bordas dos mipmaps). Com uAmostras = 4: supersampling 2×2 em
   grade girada, cada amostra um nível de mipmap mais fino — o texto fica tão nítido quanto numa textura do tamanho
   certo, sem serrilhar quando a cabeça se move. */
export const AMOSTRA_NITIDA = `
vec4 amostraNitida(sampler2D t, vec2 uv, float n){
  if (n < 1.5) return texture(t, uv, -0.5); // meio nível mais fino: letra mais nítida pelo mesmo preço
  vec2 dx = dFdx(uv), dy = dFdy(uv), hx = dx * 0.5, hy = dy * 0.5;
  if (n < 2.5) return 0.5 * (textureGrad(t, uv + 0.25 * dx + 0.25 * dy, hx * 1.1, hy * 1.1) + textureGrad(t, uv - 0.25 * dx - 0.25 * dy, hx * 1.1, hy * 1.1)); // Equilibrado: metade das leituras
  return 0.25 * (textureGrad(t, uv + 0.125 * dx + 0.375 * dy, hx, hy) + textureGrad(t, uv - 0.375 * dx + 0.125 * dy, hx, hy)
               + textureGrad(t, uv + 0.375 * dx - 0.125 * dy, hx, hy) + textureGrad(t, uv - 0.125 * dx - 0.375 * dy, hx, hy));
}`;
const FS = `in vec2 vUv; uniform sampler2D uTex; uniform float uAlfa; uniform float uAmostras; out vec4 o;
${AMOSTRA_NITIDA}
void main(){ o = amostraNitida(uTex, vUv, uAmostras) * uAlfa; if (o.a < 0.004) discard; }`;

/* nitidez dos painéis (definida pelo nível de qualidade): amostras por pixel e filtragem anisotrópica */
export const NITIDEZ = { amostras: 4, aniso: 4 };
export function definirNitidez({ nitidez, aniso }) { NITIDEZ.amostras = nitidez; NITIDEZ.aniso = aniso; }
/** envia um canvas 2D como textura pré-multiplicada, com mipmaps e anisotropia. A memória é reservada uma vez
    (texStorage2D); os envios seguintes só trocam os pixels */
const reservadas = new WeakSet();
export function enviarTextura(gl, tex, canvas) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  if (!reservadas.has(tex)) { gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(canvas.width, canvas.height))) + 1, gl.RGBA8, canvas.width, canvas.height); reservadas.add(tex); }
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return anisotropia(gl, tex);
}
/** aplica a anisotropia do nível atual (sem reenviar a textura); devolve o valor aplicado */
export function anisotropia(gl, tex, atual) {
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (!ext) return 1;
  const v = Math.min(NITIDEZ.aniso, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1);
  if (v === atual) return v;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, v);
  return v;
}

/* Recursos de GPU do VR. Cada programa é compilado uma vez por motor (os painéis o compartilham) e toda textura
   ou programa criado pelo VR é liberado ao sair: sem isso, cada ida ao VR deixaria dezenas de MB na placa de vídeo. */
const recursos = new Set();
let programas = new WeakMap(); // motor → (fontes → programa)
export function programaVR(E, vs, fs) {
  if (!programas.has(E)) programas.set(E, new Map());
  const m = programas.get(E), k = vs + '\u0000' + fs;
  if (!m.has(k)) { const p = E.program(vs, fs); m.set(k, p); recursos.add({ E, prog: p }); }
  return m.get(k);
}
export function texturaVR(E) { const tex = E.gl.createTexture(); recursos.add({ E, tex }); return tex; }
export function soltarTexturaVR(tex) { for (const r of recursos) if (r.tex === tex) { try { r.E.gl.deleteTexture(tex); } catch {} recursos.delete(r); return; } }
export function geometriaVR(E, dados) { const g = E.geometry(dados); recursos.add({ E, prog: g }); return g; }
/* Envio de texturas: no máximo uma por quadro, e só enquanto se desenha o primeiro olho (os dois olhos veem sempre
   a mesma textura). Vários painéis mudando juntos deixam de travar um quadro inteiro. */
const envio = { resta: 1 };
export function comecarQuadroPaineis() { envio.resta = 1; }
export function fecharEnvios() { envio.resta = 0; }

/* realce do botão na mira: um retângulo por cima do painel. Antes, olhar para outro botão redesenhava o painel
   inteiro e reenviava a textura (até 5 MB): era o tranco ao passar o olhar pelos menus */
const REALCE_VS = `in vec2 aPos; uniform mat4 uViewProj; uniform vec3 uC; uniform vec3 uR; uniform vec3 uU; out vec2 vP;
void main(){ vP = aPos; gl_Position = uViewProj * vec4(uC + uR * aPos.x + uU * aPos.y, 1.0); }`;
const REALCE_FS = `in vec2 vP; uniform vec2 uTam; uniform float uAlfa; out vec4 o;
void main(){
  vec2 q = abs(vP) * uTam - (uTam - 34.0); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 34.0;
  float aa = max(fwidth(d), 0.6), fora = clamp(0.5 - d / aa, 0.0, 1.0);
  float ouro = clamp(0.5 - (d + 5.0) / aa, 0.0, 1.0), dentro = clamp(0.5 - (d + 17.0) / aa, 0.0, 1.0);
  vec4 c = mix(vec4(0.06, 0.07, 0.11, 1.0), vec4(0.95, 0.72, 0.28, 1.0), ouro);
  c = mix(c, vec4(0.95, 0.72, 0.28, 0.26), dentro);
  float a = c.a * fora * uAlfa; if (a < 0.01) discard; o = vec4(c.rgb * a, a);
}`;
/** algum canto do retângulo dentro do campo de visão? (folga de 20%: vale para os dois olhos) */
export function noCampo(vp, c, r, u) {
  let e = 0, d = 0, b = 0, t = 0, f = 0;
  for (let k = 0; k < 4; k++) {
    const sx = k & 1 ? 1 : -1, sy = k & 2 ? 1 : -1;
    const x = c[0] + r[0] * sx + u[0] * sy, y = c[1] + r[1] * sx + u[1] * sy, z = c[2] + r[2] * sx + u[2] * sy;
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15], W = Math.abs(w) * 1.2;
    const X = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], Y = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
    if (w <= 0) f++;
    if (X < -W) e++; if (X > W) d++; if (Y < -W) b++; if (Y > W) t++;
  }
  return !(f === 4 || (f === 0 && (e === 4 || d === 4 || b === 4 || t === 4)));
}
/** apaga tudo o que o VR criou na GPU (chamado ao sair do VR) */
export function liberarRecursosVR() {
  for (const r of recursos) {
    try {
      if (r.E.gl.isContextLost()) continue;
      if (r.tex) r.E.gl.deleteTexture(r.tex);
      if (r.prog) r.E.release(r.prog);
    } catch {}
  }
  const n = recursos.size;
  recursos.clear(); programas = new WeakMap();
  return n;
}

export const FONTE = "'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
export const CORES = { fundo: 'rgba(14, 18, 30, 0.9)', borda: '#e3b65e', texto: '#f3efe6', suave: '#b9bfcc', latao: '#e3b65e' };

export class PainelTexto {
  /** px: tamanho da textura (potências de 2); metros: largura × altura no mundo */
  constructor(E, { px = [1024, 256], metros = [0.8, 0.2] } = {}) {
    this.px = px; this.metros = metros; this._r = new Float32Array(3); this._u = new Float32Array(3);
    this.criar(E);
  }
  criar(E) {
    this.E = E;
    this.prog = programaVR(E, VS, FS); this.pRealce = programaVR(E, REALCE_VS, REALCE_FS);
    this.tex = null; this.sujo = true;
  }
  recriar(E) { this.criar(E); }
  /* canvas e textura só existem depois que o painel é usado; um painel fechado há tempo devolve os dois */
  abrirCanvas() {
    if (this.canvas) return;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.px[0]; this.canvas.height = this.px[1];
    this.ctx = this.canvas.getContext('2d');
  }
  get ocupado() { return !!(this.canvas || this.tex); }
  liberar() {
    if (this.tex) { soltarTexturaVR(this.tex); this.tex = null; }
    if (this.canvas) { this.canvas.width = this.canvas.height = 0; this.canvas = this.ctx = null; }
    this.sujo = true;
  }
  /** fn(ctx, largura, altura) desenha o conteúdo; a textura é enviada no próximo quadro */
  desenhar(fn) { this.abrirCanvas(); const c = this.ctx; c.clearRect(0, 0, this.px[0], this.px[1]); fn(c, this.px[0], this.px[1]); this.sujo = true; }
  /** devolve false enquanto não há imagem para mostrar */
  enviar() {
    const gl = this.E.gl;
    if (this.sujo && this.canvas && envio.resta > 0) {
      envio.resta--;
      if (!this.tex) this.tex = texturaVR(this.E);
      enviarTextura(gl, this.tex, this.canvas); this.aniso = NITIDEZ.aniso; this.sujo = false;
    } else if (this.tex && this.aniso !== NITIDEZ.aniso) { anisotropia(gl, this.tex); this.aniso = NITIDEZ.aniso; }
    return !!this.tex;
  }
  /** centro c e eixos do painel no mundo (direita e cima, unitários) */
  pintar(olho, { c, direita, cima, alfa = 1, profundidade = false }) {
    if (alfa <= 0.01) return;
    const w = this.metros[0] / 2, h = this.metros[1] / 2, R = this._r, U = this._u;
    for (let i = 0; i < 3; i++) { R[i] = direita[i] * w; U[i] = cima[i] * h; }
    if (!noCampo(olho.viewProj, c, R, U) || !this.enviar()) return; // fora da visão: nem textura, nem desenho
    this.E.draw(this.E.quad, this.prog, { uViewProj: olho.viewProj, uTex: this.tex, uC: c, uR: R, uU: U, uAlfa: alfa, uAmostras: NITIDEZ.amostras }, { blend: 'premul', depthTest: profundidade, depthWrite: false, cull: 'none' });
  }
  /** destaca uma região (em pixels do painel) sem redesenhar nada */
  realcar(olho, { c, direita, cima, alfa = 1 }, g) {
    if (!g || !this.tex) return;
    const [W, H] = this.px, [mw, mh] = this.metros, folga = 7, w = g.w / 2 + folga, h = g.h / 2 + folga;
    const u = ((g.x + g.w / 2) / W - 0.5) * mw, v = (0.5 - (g.y + g.h / 2) / H) * mh, sx = w / W * mw, sy = h / H * mh, C = [0, 0, 0], R = this._r, U = this._u;
    for (let i = 0; i < 3; i++) { C[i] = c[i] + direita[i] * u + cima[i] * v; R[i] = direita[i] * sx; U[i] = cima[i] * sy; }
    this.E.draw(this.E.quad, this.pRealce, { uViewProj: olho.viewProj, uC: C, uR: R, uU: U, uTam: [w, h], uAlfa: alfa }, { blend: 'premul', depthTest: false, depthWrite: false, cull: 'none' });
  }
}

/** quebra o texto em linhas que cabem em `largura` px */
export function quebrar(ctx, texto, largura) {
  const linhas = [];
  for (const par of String(texto).split('\n')) {
    let atual = '';
    for (const p of par.split(/\s+/)) {
      const t = atual ? `${atual} ${p}` : p;
      if (ctx.measureText(t).width > largura && atual) { linhas.push(atual); atual = p; } else atual = t;
    }
    linhas.push(atual);
  }
  return linhas;
}
export function retanguloArredondado(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** eixos (direita, cima) de um painel cuja frente aponta para n (unitário, do painel para quem olha) */
export function eixosVoltadosPara(n) {
  let d = [n[2], 0, -n[0]];
  const L = Math.hypot(d[0], d[2]);
  d = L > 1e-4 ? [d[0] / L, 0, d[2] / L] : [1, 0, 0];
  return { direita: d, cima: [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]] };
}

/** Aviso curto que aparece um pouco abaixo do centro da visão e segue a cabeça com calma. */
export class Aviso {
  constructor(E) { this.p = new PainelTexto(E, { px: [1024, 256], metros: [0.86, 0.215] }); this.ate = 0; this.alfa = 0; this.pos = null; }
  recriar(E) { this.p.recriar(E); this.p.sujo = true; }
  mostrar(titulo, texto = '', ms = 2600) {
    this.texto = `${titulo}\n${texto}`;
    this.p.desenhar((c, W, H) => {
      retanguloArredondado(c, 6, 6, W - 12, H - 12, 34);
      c.fillStyle = CORES.fundo; c.fill();
      c.lineWidth = 5; c.strokeStyle = CORES.borda; c.stroke();
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = CORES.texto; c.font = `800 ${texto ? 62 : 104}px ${FONTE}`;
      if (texto) {
        c.fillText(titulo, W / 2, 86, W - 60);
        c.fillStyle = CORES.suave; c.font = `500 48px ${FONTE}`;
        quebrar(c, texto, W - 80).slice(0, 2).forEach((l, i) => c.fillText(l, W / 2, 156 + i * 52, W - 50));
      } else c.fillText(titulo, W / 2, H / 2, W - 60);
    });
    this.ate = performance.now() + ms;
  }
  esconder() { this.ate = 0; }
  /** posição: 1,1 m à frente, 14° abaixo do centro (não cobre o ponto branco) */
  atualizar(dt, cab) {
    const vivo = performance.now() < this.ate;
    this.alfa += ((vivo ? 1 : 0) - this.alfa) * Math.min(1, dt * 8);
    const f = cab.fwd, u = cab.up;
    const alvo = [0, 1, 2].map((i) => cab.pos[i] + (f[i] * Math.cos(0.245) - u[i] * Math.sin(0.245)) * 1.1);
    if (!this.pos || this.alfa < 0.02) this.pos = alvo;
    else { const k = 1 - Math.exp(-dt / 0.35); this.pos = this.pos.map((x, i) => x + (alvo[i] - x) * k); }
    const d = this.pos.map((x, i) => cab.pos[i] - x), L = Math.hypot(...d) || 1;
    this.eixos = { c: this.pos, ...eixosVoltadosPara(d.map((x) => x / L)) };
  }
  pintar(olho) { if (this.eixos && this.alfa > 0.02) this.p.pintar(olho, { ...this.eixos, alfa: this.alfa }); }
}

/** Faixa discreta com os comandos que valem agora. Fica bem abaixo do centro da visão (não cobre as moléculas
    nem o ponto branco), segue a cabeça com calma e pode ser desligada nas configurações. */
export const DICA_MS = 6000; // a mesma dica some depois deste tempo e volta quando o que está na mira muda
export class Dicas {
  constructor(E) { this.E = E; this.paineis = new Map(); this.p = null; this.alfa = 0; this.pos = null; this.texto = null; this.desde = 0; }
  /** texto = null esconde; fixo = não some sozinha (levando um átomo) */
  atualizar(dt, cab, texto, fixo = false) {
    const agora = performance.now();
    if (texto && texto !== this.texto) {
      this.texto = texto; this.desde = agora;
      // são poucas frases: cada uma é desenhada uma vez e guardada
      this.p = this.paineis.get(texto);
      if (!this.p) { if (this.paineis.size > 16) { for (const x of this.paineis.values()) x.liberar(); this.paineis.clear(); } this.paineis.set(texto, this.p = new PainelTexto(this.E, { px: [1024, 128], metros: [0.72, 0.09] }));
      this.p.desenhar((c, W, H) => {
        retanguloArredondado(c, 4, 4, W - 8, H - 8, 40);
        c.fillStyle = 'rgba(14, 18, 30, 0.72)'; c.fill();
        c.fillStyle = '#ffffff'; c.font = `800 82px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(texto, W / 2, H / 2 + 2, W - 60);
      }); }
    }
    if (texto && !fixo && agora - this.desde > DICA_MS) texto = null;
    this.alfa += ((texto ? 0.9 : 0) - this.alfa) * Math.min(1, dt * 6);
    const f = cab.fwd, u = cab.up, ang = 0.5; // ≈ 29° abaixo do centro
    const alvo = [0, 1, 2].map((i) => cab.pos[i] + (f[i] * Math.cos(ang) - u[i] * Math.sin(ang)) * 1.3);
    if (!this.pos || this.alfa < 0.02) this.pos = alvo;
    else { const k = 1 - Math.exp(-dt / 0.3); this.pos = this.pos.map((x, i) => x + (alvo[i] - x) * k); }
    const d = this.pos.map((x, i) => cab.pos[i] - x), L = Math.hypot(...d) || 1;
    this.eixos = { c: this.pos, ...eixosVoltadosPara(d.map((x) => x / L)) };
  }
  pintar(olho) { if (this.eixos && this.alfa > 0.02) this.p.pintar(olho, { ...this.eixos, alfa: this.alfa }); }
}

/** Onde um raio acerta um painel retangular: u (0 = esquerda → 1) e v (0 = topo → 1), t = distância. */
export function pontoNoPainel(raio, { c, direita, cima, metros }) {
  const n = [direita[1] * cima[2] - direita[2] * cima[1], direita[2] * cima[0] - direita[0] * cima[2], direita[0] * cima[1] - direita[1] * cima[0]];
  const den = raio.dir[0] * n[0] + raio.dir[1] * n[1] + raio.dir[2] * n[2];
  if (Math.abs(den) < 1e-6) return null;
  const t = ((c[0] - raio.origin[0]) * n[0] + (c[1] - raio.origin[1]) * n[1] + (c[2] - raio.origin[2]) * n[2]) / den;
  if (t <= 0) return null;
  const p = [0, 1, 2].map((i) => raio.origin[i] + raio.dir[i] * t - c[i]);
  const x = p[0] * direita[0] + p[1] * direita[1] + p[2] * direita[2], y = p[0] * cima[0] + p[1] * cima[1] + p[2] * cima[2];
  const u = x / metros[0] + 0.5, v = 0.5 - y / metros[1];
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  return { u, v, t };
}

/** Painel com botões que se escolhem pelo olhar + A. `montar(ctx, W, H, estado)` desenha e devolve as regiões
    [{ id, x, y, w, h }] em pixels; o painel redesenha quando o botão na mira muda. */
export class PainelInterativo {
  constructor(E, { px = [1024, 512], metros = [0.5, 0.25], montar }) {
    this.p = new PainelTexto(E, { px, metros });
    this.montar = montar; this.regioes = []; this.mira = null; this.dados = null;
    this.aberto = false; this.c = [0, 0, 0]; this.direita = [1, 0, 0]; this.cima = [0, 1, 0];
  }
  recriar(E) { this.p.recriar(E); this.redesenhar(); }
  get metros() { return this.p.metros; }
  abrir(dados, onde) { this.dados = dados; this.aberto = true; this.mira = null; if (onde) Object.assign(this, onde); this.redesenhar(); }
  fechar() { this.aberto = false; this.mira = null; }
  redesenhar() { this.p.desenhar((ctx, W, H) => { this.regioes = this.montar(ctx, W, H, { dados: this.dados, mira: this.mira }) || []; }); }
  /** região na mira (ou null); t = distância até o painel */
  acertar(raio) {
    if (!this.aberto) return null;
    const a = pontoNoPainel(raio, { c: this.c, direita: this.direita, cima: this.cima, metros: this.metros });
    if (!a) return null;
    const x = a.u * this.p.px[0], y = a.v * this.p.px[1];
    const r = this.regioes.find((g) => x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h && !g.desligado);
    return { t: a.t, regiao: r?.id ?? null, painel: this };
  }
  marcarMira(id) { if (id !== this.mira) { this.mira = id; this.redesenhar(); } }
  pintar(olho) { if (this.aberto) this.p.pintar(olho, { c: this.c, direita: this.direita, cima: this.cima }); }
}

/** realce do botão na mira, para qualquer painel com regioes */
export function pintarRealce(painel, olho) {
  if (painel.mira == null) return;
  const g = painel.regioes.find((r) => (r.el || r.id) === painel.mira && !r.desligado);
  if (g) painel.p.realcar(olho, painel, g);
}

/** Painel desenhado pelo VR (barra, doca, ferramentas, menu) com regiões clicáveis.
    desenhar(ctx, W, H, mira) devolve [{ x, y, w, h, el | id, desligado? }]; redesenha quando a assinatura ou a mira mudam. */
export class PainelProprio {
  constructor(E, { px, metros, desenhar }) { this.p = new PainelTexto(E, { px, metros }); this.fn = desenhar; this.regioes = []; this.mira = null; this.assinatura = ''; this.visivel = true; this.c = [0, 0, 0]; this.direita = [1, 0, 0]; this.cima = [0, 1, 0]; }
  get metros() { return this.p.metros; }
  recriar(E) { this.p.recriar(E); this.assinatura = ''; }
  liberar() { this.p.liberar(); this.assinatura = ''; }
  atualizar(assinatura) { // a mira não entra: o realce é desenhado por cima
    const a = String(assinatura);
    if (a === this.assinatura && !this.sujo) return;
    this.assinatura = a; this.sujo = false;
    this.p.desenhar((c, W, H) => { this.regioes = this.fn(c, W, H, null) || []; });
  }
  acertar(raio) {
    if (!this.visivel) return null;
    const a = pontoNoPainel(raio, { c: this.c, direita: this.direita, cima: this.cima, metros: this.metros });
    if (!a) return null;
    const x = a.u * this.p.px[0], y = a.v * this.p.px[1];
    const g = this.regioes.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h && !r.desligado);
    return { t: a.t, painel: this, regiao: g ? (g.el || g.id) : null, info: g };
  }
  marcarMira(m) { this.mira = m; }
  pintar(olho) { if (this.visivel) { this.p.pintar(olho, this); pintarRealce(this, olho); } }
}

/** botão desenhado num painel (estilo do site: latão no destaque) */
export function botao(ctx, { x, y, w, h, texto, sub = '', mira = false, principal = false, perigo = false, desligado = false }) {
  retanguloArredondado(ctx, x, y, w, h, Math.min(26, h / 3));
  ctx.fillStyle = mira ? 'rgba(227, 182, 94, 0.95)' : principal ? 'rgba(236, 232, 223, 0.16)' : 'rgba(255, 255, 255, 0.06)';
  ctx.fill();
  ctx.lineWidth = mira ? 6 : 3;
  ctx.strokeStyle = perigo ? '#e86a6a' : mira ? '#ffe7b0' : principal ? CORES.latao : 'rgba(236, 232, 223, 0.35)';
  ctx.stroke();
  ctx.globalAlpha = desligado ? 0.4 : 1;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = mira ? '#1a1406' : perigo ? '#ff9c9c' : CORES.texto;
  ctx.font = `700 ${Math.round(h * (sub ? 0.32 : 0.4))}px ${FONTE}`;
  ctx.fillText(texto, x + 28, y + (sub ? h * 0.36 : h / 2), w - 50);
  if (sub) { ctx.fillStyle = mira ? '#3a2c08' : CORES.suave; ctx.font = `500 ${Math.round(h * 0.22)}px ${FONTE}`; ctx.fillText(sub, x + 28, y + h * 0.72, w - 50); }
  ctx.globalAlpha = 1;
}
