/* Diário dos BNs — Construção molecular VR: o painel "Elementos" do laboratório, no óculos.
   Mesma organização do painel do computador: cabeçalho ELEMENTOS, "Mais usados" (a mesma lista de ui/tabela.js)
   e "Tabela periódica completa" (os 118 elementos de elementos.js, na disposição tradicional, com as cores claras
   por família). Mirar uma casa destaca o elemento e mostra a ficha; segurar A leva o átomo à bancada. */
import { ELEMENTS, CATEGORIES, byZ, categoryOf } from '../quimica/dados.js?v=construcao-20261221-2';
import { comportamento, massaTexto, MAIS_USADOS } from '../ui/tabela.js?v=construcao-20261221-2';
import { PainelTexto, FONTE, pontoNoPainel, retanguloArredondado, quebrar, programaVR } from './painel.js?v=construcao-20261221-2';
import { TEMAS } from './espelho.js?v=construcao-20261221-2';

const MARGEM = 0.3, CABECALHO = 1.1, VAO_F = 0.45, CASA = 0.9;

/** Disposição tradicional (sem desenho), em unidades de casa: onde fica cada casa e qual casa está num ponto. */
export class LayoutTabela {
  constructor() {
    this.passo = 1;
    this.largura = 18 + 2 * MARGEM;
    this.altura = MARGEM + CABECALHO + 7 + VAO_F + 2 + MARGEM;
    this.grade = new Map();
    for (const e of ELEMENTS) this.grade.set(`${e.row},${e.col}`, e.z);
  }
  retangulo(z) {
    const e = byZ(z);
    return { x: MARGEM + (e.col - 1) + (1 - CASA) / 2, y: this.topoLinha(e.row) + (1 - CASA) / 2, w: CASA, h: CASA };
  }
  topoLinha(row) { return MARGEM + CABECALHO + (row <= 7 ? row - 1 : 7 + VAO_F + (row - 9)); }
  /** a fresta entre casas conta para a casa (área de seleção ampliada) */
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
  float borda = smoothstep(0.8 - aa, 0.8 + aa, b) * (1.0 - smoothstep(1.0 - aa, 1.0, b));
  float a = max(borda, uMiolo * (1.0 - smoothstep(0.8 - aa, 0.8 + aa, b))) * uCor.a; if (a < 0.01) discard; o = vec4(uCor.rgb, a); }`;

const COR_CAT = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.color]));
const T = TEMAS.claro;
/* cor clara da casa: a cor da família misturada ao branco (como no painel do computador) */
function clara(hex, f = 0.24) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return `rgb(${Math.round(255 - (255 - r) * f)}, ${Math.round(255 - (255 - g) * f)}, ${Math.round(255 - (255 - b) * f)})`;
}

/* medidas do painel em pixels (textura 2048 de largura) */
const PX_W = 2048, PAD = 64, CAB = 178, RAPIDO = 122, RAPIDO_GAP = 14;

export class TabelaVR {
  constructor(E, { larguraM = 2.0 } = {}) {
    this.L = new LayoutTabela();
    this.passoPx = (PX_W - 2 * PAD) / this.L.largura; // pixels por unidade da grade
    this.rapidos = MAIS_USADOS.map((s) => ELEMENTS.find((e) => e.symbol === s)?.z).filter(Boolean);
    this.porLinha = Math.floor((PX_W - 2 * PAD + RAPIDO_GAP) / (RAPIDO + RAPIDO_GAP));
    const linhasRapidos = Math.ceil(this.rapidos.length / this.porLinha);
    this.yRapidos = CAB + 64;
    this.yGrade = this.yRapidos + linhasRapidos * (RAPIDO + RAPIDO_GAP) + 70;
    const altura = Math.round(this.yGrade + this.L.altura * this.passoPx + 24);
    this.px = [PX_W, altura];
    this.metros = [larguraM, larguraM * altura / PX_W];
    this.visivel = false; this.alfa = 0;
    this.mira = null; this.miraFechar = false; this.pego = null;
    this.c = [0, 0, 0]; this.direita = [1, 0, 0]; this.cima = [0, 1, 0]; this.normal = [0, 0, 1];
    this.criar(E);
  }
  criar(E) {
    this.E = E;
    this.painel = new PainelTexto(E, { px: this.px, metros: this.metros });
    this.redesenhar();
    this.ficha = new PainelTexto(E, { px: [1024, 384], metros: [0.9, 0.3375] });
    this.fichaZ = null;
    this.pHl = programaVR(E, HL_VS, HL_FS);
  }
  recriar(E) { this.criar(E); }
  redesenhar() { this.painel.desenhar((c, W, H) => this.desenhar(c, W, H)); }

  /* ---------- posições ---------- */
  pxParaMundo(x, y, frente = 0) {
    const u = x / this.px[0] - 0.5, v = 0.5 - y / this.px[1];
    return [0, 1, 2].map((i) => this.c[i] + this.direita[i] * u * this.metros[0] + this.cima[i] * v * this.metros[1] + this.normal[i] * frente);
  }
  retanguloPx(z) {
    const r = this.L.retangulo(z);
    return { x: PAD + r.x * this.passoPx, y: this.yGrade + r.y * this.passoPx, w: r.w * this.passoPx, h: r.h * this.passoPx };
  }
  rapidoPx(i) { return { x: PAD + (i % this.porLinha) * (RAPIDO + RAPIDO_GAP), y: this.yRapidos + Math.floor(i / this.porLinha) * (RAPIDO + RAPIDO_GAP), w: RAPIDO, h: RAPIDO }; }
  centroMundo(z) { const r = this.retanguloPx(z); return this.pxParaMundo(r.x + r.w / 2, r.y + r.h / 2); }
  centroRapidoMundo(z) { const i = this.rapidos.indexOf(z); if (i < 0) return this.centroMundo(z); const r = this.rapidoPx(i); return this.pxParaMundo(r.x + r.w / 2, r.y + r.h / 2); }
  /** o que está na mira: { z } (casa ou "mais usado"), { fechar: true } ou nada; t = distância */
  acertar(raio) {
    if (!this.visivel) return null;
    const a = pontoNoPainel(raio, { c: this.c, direita: this.direita, cima: this.cima, metros: this.metros });
    if (!a) return null;
    const x = a.u * this.px[0], y = a.v * this.px[1];
    if (x > PX_W - 120 && y < 120) return { t: a.t, fechar: true };
    if (y >= this.yRapidos - RAPIDO_GAP / 2 && y < this.yGrade - 60) { // "mais usados" (a fresta também conta)
      const col = Math.floor((x - PAD + RAPIDO_GAP / 2) / (RAPIDO + RAPIDO_GAP)), lin = Math.floor((y - this.yRapidos + RAPIDO_GAP / 2) / (RAPIDO + RAPIDO_GAP));
      const z = col >= 0 && col < this.porLinha ? this.rapidos[lin * this.porLinha + col] : null;
      return { t: a.t, z: z ?? null, rapido: true };
    }
    return { t: a.t, z: this.L.elementoEm((x - PAD) / this.passoPx, (y - this.yGrade) / this.passoPx) };
  }

  /* ---------- desenho (igual ao painel do computador: fundo claro, títulos em latão) ---------- */
  desenhar(c, W) {
    const H = this.px[1];
    retanguloArredondado(c, 3, 3, W - 6, H - 6, 36);
    c.fillStyle = T.fundo; c.fill(); c.lineWidth = 4; c.strokeStyle = T.borda; c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillStyle = T.latao; c.font = `700 40px ${FONTE}`; c.fillText('ELEMENTOS', PAD, 40);
    c.fillStyle = T.suave; c.font = `500 34px ${FONTE}`; c.fillText('Olhe para um elemento e aperte A para levá-lo à bancada; A de novo coloca. Sobre outro átomo, liga.', PAD, 96, W - 2 * PAD - 120);
    retanguloArredondado(c, W - 106, 28, 76, 76, 38); c.fillStyle = this.miraFechar ? T.mira : 'rgba(0,0,0,0)'; c.fill();
    c.fillStyle = T.texto; c.font = `500 64px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('×', W - 68, 62);
    c.strokeStyle = T.borda; c.lineWidth = 3; c.beginPath(); c.moveTo(30, CAB - 6); c.lineTo(W - 30, CAB - 6); c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'top'; c.fillStyle = T.texto; c.font = `700 38px ${FONTE}`; c.fillText('Mais usados', PAD, CAB + 8);
    this.rapidos.forEach((z, i) => { const r = this.rapidoPx(i); this.casa(c, byZ(z), r.x, r.y, r.w, r.h, true); });
    c.textAlign = 'left'; c.textBaseline = 'top'; c.fillStyle = T.texto; c.font = `700 38px ${FONTE}`; c.fillText('Tabela periódica completa', PAD, this.yGrade - 50);
    for (const e of ELEMENTS) { const r = this.retanguloPx(e.z); this.casa(c, e, r.x, r.y, r.w, r.h, false); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = T.suave; c.font = `600 ${Math.round(this.passoPx * 0.2)}px ${FONTE}`;
    for (const [row, txt] of [[6, '57–71'], [7, '89–103']]) {
      const x = PAD + (MARGEM + 2 + 0.05) * this.passoPx, y = this.yGrade + (this.L.topoLinha(row) + 0.05) * this.passoPx, s = 0.9 * this.passoPx;
      c.setLineDash([8, 7]); c.lineWidth = 2; c.strokeStyle = T.chipBorda; retanguloArredondado(c, x, y, s, s, 10); c.stroke(); c.setLineDash([]);
      c.fillText(txt, x + s / 2, y + s / 2, s * 0.9);
    }
  }
  casa(c, e, x, y, w, h, grande) {
    const cor = COR_CAT[e.category] || '#8890a0';
    retanguloArredondado(c, x, y, w, h, 12);
    c.fillStyle = clara(cor, grande ? 0.28 : 0.24); c.fill();
    c.lineWidth = grande ? 3 : 2.5; c.strokeStyle = cor; c.stroke();
    c.fillStyle = '#15192a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${Math.round(h * (grande ? 0.4 : 0.38))}px ${FONTE}`; c.fillText(e.symbol, x + w / 2, y + h * (grande ? 0.5 : 0.52), w * 0.9);
    c.textAlign = 'left'; c.fillStyle = '#3d4354'; c.font = `600 ${Math.round(h * 0.18)}px ${FONTE}`; c.fillText(String(e.z), x + w * 0.08, y + h * 0.16);
    if (!grande) { c.textAlign = 'center'; c.fillStyle = '#3d4354'; c.font = `500 ${Math.round(h * 0.12)}px ${FONTE}`; c.fillText(e.name, x + w / 2, y + h * 0.85, w * 0.94); }
  }

  /* ficha do elemento (no computador ela aparece embaixo da tabela) */
  desenharFicha(z) {
    if (this.fichaZ === z) return;
    this.fichaZ = z;
    const e = byZ(z), cat = categoryOf(e.category), cor = COR_CAT[e.category] || '#8890a0';
    this.ficha.desenhar((c, W, H) => {
      retanguloArredondado(c, 4, 4, W - 8, H - 8, 26); c.fillStyle = T.fundo; c.fill(); c.lineWidth = 5; c.strokeStyle = cor; c.stroke();
      retanguloArredondado(c, 28, 28, 170, 170, 18); c.fillStyle = clara(cor, 0.34); c.fill(); c.lineWidth = 4; c.strokeStyle = cor; c.stroke();
      c.fillStyle = '#15192a'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `700 30px ${FONTE}`; c.fillText(String(e.z), 44, 58);
      c.textAlign = 'center'; c.font = `800 86px ${FONTE}`; c.fillText(e.symbol, 113, 128);
      c.textAlign = 'left'; c.fillStyle = T.texto; c.font = `700 54px ${FONTE}`; c.fillText(e.name, 224, 62, W - 250);
      c.fillStyle = T.suave; c.font = `500 30px ${FONTE}`; c.fillText(`Número atômico ${e.z} · massa ${massaTexto(e)} u`, 224, 118, W - 250);
      c.fillStyle = T.latao; c.font = `700 30px ${FONTE}`; c.fillText(cat?.one || e.category, 224, 166, W - 250);
      c.fillStyle = T.texto; c.font = `500 28px ${FONTE}`;
      quebrar(c, comportamento(z), W - 60).slice(0, 4).forEach((l, i) => c.fillText(l, 30, 238 + i * 36, W - 60));
    });
  }

  atualizar(dt) { this.alfa += ((this.visivel ? 1 : 0) - this.alfa) * Math.min(1, dt * 8); }
  marcar(mira) {
    const f = !!mira?.fechar;
    if (f !== this.miraFechar) { this.miraFechar = f; this.redesenhar(); }
    this.mira = mira?.z ?? null;
  }
  pintar(olho) {
    if (this.alfa < 0.02) return;
    this.painel.pintar(olho, { c: this.c, direita: this.direita, cima: this.cima, alfa: this.alfa });
    const z = this.pego ?? this.mira;
    if (!z) return;
    const pego = this.pego != null;
    const rects = [this.retanguloPx(z)];
    const i = this.rapidos.indexOf(z);
    if (i >= 0) rects.push(this.rapidoPx(i));
    for (const q of rects) {
      const ctr = this.pxParaMundo(q.x + q.w / 2, q.y + q.h / 2, 0.004);
      const s = (q.w / this.px[0]) * this.metros[0] / 2 * 1.14;
      this.E.draw(this.E.quad, this.pHl, { uViewProj: olho.viewProj, uC: ctr, uR: this.direita.map((x) => x * s), uU: this.cima.map((x) => x * s), uCor: pego ? [0.89, 0.71, 0.37, 1] : [0.08, 0.1, 0.16, 0.95], uMiolo: pego ? 0.3 : 0.08 }, { blend: 'alpha', depthTest: false, depthWrite: false, cull: 'none' });
    }
    if (!pego) { // ficha logo abaixo do painel
      this.desenharFicha(z);
      const base = this.pxParaMundo(this.px[0] / 2, this.px[1], 0.02);
      const cc = [0, 1, 2].map((k) => base[k] - this.cima[k] * (this.ficha.metros[1] / 2 + 0.04));
      this.ficha.pintar(olho, { c: cc, direita: this.direita, cima: this.cima, alfa: this.alfa });
    }
  }
}
