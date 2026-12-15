/* Diário dos BNs — Construção molecular VR: painéis de texto dentro do óculos.
   O HTML não aparece no headset: o texto é desenhado com Canvas 2D numa textura e mostrado num retângulo
   no mundo (metros). Redesenha só quando o conteúdo muda. */

const VS = `in vec2 aPos; uniform mat4 uViewProj; uniform vec3 uC; uniform vec3 uR; uniform vec3 uU; out vec2 vUv;
void main(){ vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = uViewProj * vec4(uC + uR * aPos.x + uU * aPos.y, 1.0); }`;
const FS = `in vec2 vUv; uniform sampler2D uTex; uniform float uAlfa; out vec4 o;
void main(){ vec4 c = texture(uTex, vUv); o = vec4(c.rgb, c.a * uAlfa); if (o.a < 0.01) discard; }`;

export const FONTE = "'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
export const CORES = { fundo: 'rgba(14, 18, 30, 0.9)', borda: '#e3b65e', texto: '#f3efe6', suave: '#b9bfcc', latao: '#e3b65e' };

export class PainelTexto {
  /** px: tamanho da textura (potências de 2); metros: largura × altura no mundo */
  constructor(E, { px = [1024, 256], metros = [0.8, 0.2] } = {}) {
    this.px = px; this.metros = metros;
    this.canvas = document.createElement('canvas');
    this.canvas.width = px[0]; this.canvas.height = px[1];
    this.ctx = this.canvas.getContext('2d');
    this.criar(E);
  }
  criar(E) {
    this.E = E;
    const gl = E.gl;
    this.prog = E.program(VS, FS);
    this.tex = gl.createTexture();
    this.sujo = true;
  }
  recriar(E) { this.criar(E); }
  /** fn(ctx, largura, altura) desenha o conteúdo; a textura é enviada no próximo quadro */
  desenhar(fn) { const c = this.ctx; c.clearRect(0, 0, this.px[0], this.px[1]); fn(c, this.px[0], this.px[1]); this.sujo = true; }
  enviar() {
    if (!this.sujo) return;
    const gl = this.E.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.sujo = false;
  }
  /** centro c e eixos do painel no mundo (direita e cima, unitários) */
  pintar(olho, { c, direita, cima, alfa = 1, profundidade = false }) {
    if (alfa <= 0.01) return;
    this.enviar();
    const w = this.metros[0] / 2, h = this.metros[1] / 2;
    this.E.draw(this.E.quad, this.prog, { uViewProj: olho.viewProj, uTex: this.tex, uC: c, uR: direita.map((x) => x * w), uU: cima.map((x) => x * h), uAlfa: alfa }, { blend: 'alpha', depthTest: profundidade, depthWrite: false, cull: 'none' });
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
      c.fillStyle = CORES.texto; c.font = `700 62px ${FONTE}`;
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
