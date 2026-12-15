/* Diário dos BNs — Construção molecular VR: a tabela periódica como painel físico sobre a mesa.
   Os 118 elementos vêm da mesma fonte do site (elementos.js, via quimica/dados.js): símbolo, nome, número atômico,
   categoria e cor da família. O painel fica preso à borda de trás da mesa, inclinado para o aluno; não segue a
   cabeça. Olhar para uma casa destaca o elemento e mostra o cartão; segurar A leva o átomo à bancada.
   Unidades do desenho: 1 = distância entre casas vizinhas. */
import { ELEMENTS, CATEGORIES, byZ, categoryOf, corHex } from '../quimica/dados.js?v=construcao-20261215-3';
import { comportamento, massaTexto } from '../ui/tabela.js?v=construcao-20261215-3';
import { PainelTexto, FONTE, CORES, pontoNoPainel, retanguloArredondado, quebrar } from './painel.js?v=construcao-20261215-3';
import { MESA } from './cena.js?v=construcao-20261215-3';

const MARGEM = 0.3, CABECALHO = 1.1, VAO_F = 0.45, CASA = 0.9;

/** Disposição tradicional (sem desenho): onde fica cada casa e qual casa está num ponto. */
export class LayoutTabela {
  constructor() {
    this.passo = 1;
    this.largura = 18 + 2 * MARGEM;
    this.altura = MARGEM + CABECALHO + 7 + VAO_F + 2 + MARGEM;
    this.grade = new Map();
    for (const e of ELEMENTS) this.grade.set(`${e.row},${e.col}`, e.z);
  }
  /** retângulo da casa do elemento z (unidades; y cresce para baixo) */
  retangulo(z) {
    const e = byZ(z);
    return { x: MARGEM + (e.col - 1) + (1 - CASA) / 2, y: this.topoLinha(e.row) + (1 - CASA) / 2, w: CASA, h: CASA };
  }
  topoLinha(row) { return MARGEM + CABECALHO + (row <= 7 ? row - 1 : 7 + VAO_F + (row - 9)); }
  /** elemento na posição (u, v); a fresta entre casas conta para a casa (área de seleção ampliada) */
  elementoEm(u, v) {
    const col = Math.floor(u - MARGEM) + 1;
    if (col < 1 || col > 18) return null;
    const y = v - MARGEM - CABECALHO;
    let row = null;
    if (y >= 0 && y < 7) row = Math.floor(y) + 1;
    else if (y >= 7 + VAO_F && y < 7 + VAO_F + 2) row = 9 + Math.floor(y - 7 - VAO_F);
    if (row == null) return null;
    return this.grade.get(`${row},${col}`) ?? null;
  }
}

const HL_VS = `in vec2 aPos; uniform mat4 uViewProj; uniform vec3 uC; uniform vec3 uR; uniform vec3 uU; out vec2 vP;
void main(){ vP = aPos; gl_Position = uViewProj * vec4(uC + uR * aPos.x + uU * aPos.y, 1.0); }`;
const HL_FS = `in vec2 vP; uniform vec4 uCor; uniform float uMiolo; out vec4 o;
void main(){ vec2 d = abs(vP); float b = max(d.x, d.y); float aa = fwidth(b) * 1.5;
  float borda = smoothstep(0.84 - aa, 0.84 + aa, b) * (1.0 - smoothstep(1.0 - aa, 1.0, b));
  float a = max(borda, uMiolo * (1.0 - smoothstep(0.84 - aa, 0.84 + aa, b))) * uCor.a; if (a < 0.01) discard; o = vec4(uCor.rgb, a); }`;

const COR_CAT = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.color]));
const num = (x, d = 3) => Number(x).toLocaleString('pt-BR', { maximumFractionDigits: d });

export class TabelaVR {
  constructor(E, { larguraM = 1.5 } = {}) {
    this.L = new LayoutTabela();
    this.m = larguraM / this.L.largura; // metros por unidade
    this.metros = [larguraM, this.L.altura * this.m];
    this.px = [2048, Math.round(2048 * this.L.altura / this.L.largura)];
    this.aberta = true; this.alfa = 1;
    this.mira = null; this.pego = null;
    this.criar(E);
  }
  criar(E) {
    this.E = E;
    this.painel = new PainelTexto(E, { px: this.px, metros: this.metros });
    this.painel.desenhar((c, W, H) => this.desenharTabela(c, W, H));
    this.cartao = new PainelTexto(E, { px: [1024, 512], metros: [0.46, 0.23] });
    this.cartaoZ = null;
    this.pHl = E.program(HL_VS, HL_FS);
  }
  recriar(E) { this.criar(E); }

  /** prende o painel à borda de trás da mesa, inclinado 22° para trás */
  posicionar(alturaMesa) {
    const a = 22 * Math.PI / 180;
    this.cima = [0, Math.cos(a), -Math.sin(a)];
    this.normal = [0, Math.sin(a), Math.cos(a)];
    this.direita = [1, 0, 0];
    const base = [0, alturaMesa + 0.035, MESA.z - MESA.profundidade / 2 + 0.04];
    this.c = base.map((x, i) => x + this.cima[i] * this.metros[1] / 2);
    this.altura = alturaMesa;
  }
  /** ponto (unidades do layout) → mundo (m) */
  mundo(u, v, frente = 0) {
    const x = (u - this.L.largura / 2) * this.m, y = (this.L.altura / 2 - v) * this.m;
    return [0, 1, 2].map((i) => this.c[i] + this.direita[i] * x + this.cima[i] * y + this.normal[i] * frente);
  }
  centroMundo(z) { const r = this.L.retangulo(z); return this.mundo(r.x + r.w / 2, r.y + r.h / 2); }
  /** elemento na mira: { z, t } ou null */
  acertar(raio) {
    if (!this.aberta || this.alfa < 0.5) return null;
    const a = pontoNoPainel(raio, { c: this.c, direita: this.direita, cima: this.cima, metros: this.metros });
    if (!a) return null;
    return { z: this.L.elementoEm(a.u * this.L.largura, a.v * this.L.altura), t: a.t };
  }
  alternar() { this.aberta = !this.aberta; if (!this.aberta) this.mira = null; return this.aberta; }
  atualizar(dt) { this.alfa += ((this.aberta ? 1 : 0) - this.alfa) * Math.min(1, dt * 7); }

  desenharTabela(c, W, H) {
    const k = W / this.L.largura; // pixels por unidade
    retanguloArredondado(c, 4, 4, W - 8, H - 8, 40);
    c.fillStyle = 'rgba(11, 15, 25, 0.94)'; c.fill();
    c.lineWidth = 6; c.strokeStyle = CORES.latao; c.stroke();
    // título e instrução
    c.textBaseline = 'middle'; c.textAlign = 'left';
    c.fillStyle = CORES.texto; c.font = `700 ${Math.round(k * 0.58)}px ${FONTE}`;
    c.fillText('Tabela periódica', MARGEM * k + 6, (MARGEM + 0.5) * k);
    c.textAlign = 'right'; c.fillStyle = CORES.suave; c.font = `500 ${Math.round(k * 0.3)}px ${FONTE}`;
    c.fillText('Olhe para um elemento e segure A para levá-lo à bancada · C fecha a tabela', W - MARGEM * k - 6, (MARGEM + 0.5) * k, W * 0.6);
    // legenda das famílias no vão acima dos metais de transição
    const lx = (MARGEM + 2.25) * k, ly = (MARGEM + CABECALHO + 0.12) * k, colW = 5 * k, linH = 0.52 * k;
    c.textAlign = 'left'; c.font = `600 ${Math.round(k * 0.3)}px ${FONTE}`;
    CATEGORIES.forEach((cat, i) => {
      const x = lx + Math.floor(i / 5) * colW, y = ly + (i % 5) * linH;
      retanguloArredondado(c, x, y + linH * 0.18, linH * 0.64, linH * 0.64, 8);
      c.fillStyle = cat.color; c.fill();
      c.fillStyle = CORES.texto; c.fillText(cat.name, x + linH * 0.85, y + linH / 2, colW - linH);
    });
    // casas
    for (const e of ELEMENTS) {
      const r = this.L.retangulo(e.z), x = r.x * k, y = r.y * k, w = r.w * k, h = r.h * k;
      const cor = COR_CAT[e.category] || '#8890a0';
      retanguloArredondado(c, x, y, w, h, 12);
      c.fillStyle = '#151b2a'; c.fill();
      c.globalAlpha = 0.34; c.fillStyle = cor; c.fill(); c.globalAlpha = 1;
      c.lineWidth = 3; c.strokeStyle = cor; c.stroke();
      c.textAlign = 'left'; c.fillStyle = '#d9dde6'; c.font = `600 ${Math.round(h * 0.2)}px ${FONTE}`;
      c.fillText(String(e.z), x + w * 0.09, y + h * 0.17);
      c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.font = `700 ${Math.round(h * 0.42)}px ${FONTE}`;
      c.fillText(e.symbol, x + w / 2, y + h * 0.53, w * 0.9);
      c.fillStyle = '#e6e9f0'; c.font = `500 ${Math.round(h * 0.135)}px ${FONTE}`;
      c.fillText(e.name, x + w / 2, y + h * 0.84, w * 0.92);
    }
    // indicação das séries f
    c.textAlign = 'center'; c.fillStyle = CORES.suave; c.font = `600 ${Math.round(k * 0.22)}px ${FONTE}`;
    for (const [row, txt] of [[6, '57–71'], [7, '89–103']]) {
      const x = (MARGEM + 2 + 0.05) * k, y = (this.L.topoLinha(row) + 0.05) * k, w = 0.9 * k, h = 0.9 * k;
      c.setLineDash([10, 8]); c.lineWidth = 2; c.strokeStyle = CORES.suave;
      retanguloArredondado(c, x, y, w, h, 12); c.stroke(); c.setLineDash([]);
      c.fillText(txt, x + w / 2, y + h / 2, w * 0.9);
    }
  }

  desenharCartao(z) {
    if (this.cartaoZ === z) return;
    this.cartaoZ = z;
    const e = byZ(z), cat = categoryOf(e.category), cor = COR_CAT[e.category] || '#8890a0';
    this.cartao.desenhar((c, W, H) => {
      retanguloArredondado(c, 6, 6, W - 12, H - 12, 34);
      c.fillStyle = 'rgba(12, 16, 27, 0.96)'; c.fill();
      c.lineWidth = 6; c.strokeStyle = cor; c.stroke();
      // quadrado do elemento
      retanguloArredondado(c, 34, 34, 200, 200, 22); c.fillStyle = cor; c.fill();
      c.fillStyle = '#10131c'; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.font = `700 34px ${FONTE}`; c.fillText(String(e.z), 52, 66);
      c.textAlign = 'center'; c.font = `800 104px ${FONTE}`; c.fillText(e.symbol, 134, 152);
      c.textAlign = 'left'; c.fillStyle = CORES.texto; c.font = `700 64px ${FONTE}`;
      c.fillText(e.name, 262, 82, W - 290);
      c.fillStyle = CORES.suave; c.font = `500 36px ${FONTE}`;
      c.fillText(`Número atômico ${e.z} · massa ${massaTexto(e)} u`, 262, 146, W - 290);
      c.fillStyle = cor; c.font = `700 36px ${FONTE}`;
      c.fillText(cat?.one || e.category, 262, 200, W - 290);
      c.fillStyle = CORES.texto; c.font = `500 32px ${FONTE}`;
      quebrar(c, comportamento(z), W - 80).slice(0, 4).forEach((l, i) => c.fillText(l, 40, 290 + i * 42, W - 80));
      c.fillStyle = CORES.latao; c.font = `700 30px ${FONTE}`;
      c.fillText('Segure A para levar à bancada', 40, H - 46, W - 80);
    });
  }

  /** desenha painel, destaque e cartão para um olho */
  pintar(olho) {
    if (this.alfa < 0.02) return;
    this.painel.pintar(olho, { c: this.c, direita: this.direita, cima: this.cima, alfa: this.alfa, profundidade: true });
    const z = this.pego ?? this.mira;
    if (!z) return;
    const r = this.L.retangulo(z);
    const ctr = this.mundo(r.x + r.w / 2, r.y + r.h / 2, 0.004);
    const s = (r.w * this.m / 2) * 1.12;
    const pego = this.pego != null;
    this.E.draw(this.E.quad, this.pHl, { uViewProj: olho.viewProj, uC: ctr, uR: this.direita.map((x) => x * s), uU: this.cima.map((x) => x * s), uCor: pego ? [0.95, 0.78, 0.4, 1] : [1, 1, 1, 0.95], uMiolo: pego ? 0.35 : 0.12 }, { blend: 'alpha', depthTest: true, depthWrite: false, cull: 'none' });
    if (!pego) {
      this.desenharCartao(z);
      // cartão logo acima da casa, um pouco à frente do painel (sempre por cima)
      const cc = this.mundo(r.x + r.w / 2, r.y - 1.55, 0.05);
      this.cartao.pintar(olho, { c: cc, direita: this.direita, cima: this.cima, alfa: this.alfa });
    }
  }
}
