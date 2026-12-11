/* Diário dos BNs — gráficos interativos em <canvas> 2D do Laboratório de Relatividade Geral.

   Estende o padrão de laboratorio-quimica-experimentos-atomicos/grafico.js (spec com eixos, curvas, pontos e
   linhas de referência; passos "bonitos" 1–2–5 × 10ⁿ; números em pt-BR) com o que os experimentos pedem:
   zoom (roda, pinça, botões, teclado), deslocar arrastando, "ver tudo" (duplo clique ou 0), leitura do ponto mais
   próximo (anunciada a leitores de tela), escala logarítmica, mesma escala em x e y (trajetórias) e faixa automática
   com histerese (os eixos não ficam pulando enquanto os dados chegam). O gráfico só desenha: os números vêm do modelo.

   spec = {
     chave,                                   // muda → zoom e faixas voltam ao automático
     x: { simbolo, unidade, min, max, log, crescente },  y: { simbolo, unidade, min, max, log, zero },
     curvas: [{ x, y, n, rotulo, cor, traco: 0..4, largura, marcadores }],   // x e y: arrays ou typed arrays
     pontos: [{ x, y, rotulo, cor }], linhasH: [{ y, rotulo }], linhasV: [{ x, rotulo }],
     igualEscala, vazio: 'texto', legenda: true
   } */

import { num } from './formatos.js';

export const CORES = ['#5fd4ff', '#ffc061', '#b49cff', '#5fe0b0', '#ff8fa3'];
export const TRACOS = [[], [8, 4], [2, 3], [9, 3, 2, 3], [4, 2]];
const COR = { texto: '#c9d4ea', suave: '#8f9fbd', grade: 'rgba(143,159,189,.16)', eixo: '#5a6b90', ref: 'rgba(180,156,255,.75)', mira: 'rgba(255,255,255,.55)' };
const M = { l: 66, r: 14, t: 12, b: 42 };
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

export function passoBonito(span, n = 5) {
  if (!(span > 0)) return 1;
  const bruto = span / n, mag = 10 ** Math.floor(Math.log10(bruto)), r = bruto / mag;
  return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
}
/** Marca de eixo: decimal curto em pt-BR ou 1,5 × 10⁻²¹ quando o número é muito grande ou pequeno. */
export function textoMarca(v, passo) {
  if (v === 0) return '0';
  const a = Math.max(Math.abs(v), Math.abs(passo));
  if (a >= 1e-3 && a < 1e5) {
    const casas = Math.max(0, Math.min(6, -Math.floor(Math.log10(passo) + 1e-9)));
    return v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  }
  const e = Math.floor(Math.log10(Math.abs(v)) + 1e-9), m = v / 10 ** e;
  const ms = Math.abs(m - Math.round(m)) < 1e-6 ? String(Math.round(m)) : m.toFixed(1).replace('.', ',');
  return `${ms === '1' ? '' : `${ms.replace('-', '−')} × `}10${String(e).split('').map((c) => SUP[c]).join('')}`;
}
const potencia10 = (e) => `10${String(e).split('').map((c) => SUP[c]).join('')}`;

function extremos(curvas, eixo, log) {
  let lo = Infinity, hi = -Infinity;
  for (const c of curvas) {
    const v = eixo === 'x' ? c.x : c.y, n = Math.min(c.n ?? v.length, v.length);
    for (let i = 0; i < n; i++) { const q = v[i]; if (Number.isFinite(q) && (!log || q > 0)) { if (q < lo) lo = q; if (q > hi) hi = q; } }
  }
  return [lo, hi];
}

export class Grafico {
  /** aoLer(texto): chamada com a leitura do ponto (para uma região aria-live). */
  constructor(canvas, { aoLer = null } = {}) {
    this.canvas = canvas; this.aoLer = aoLer;
    this.spec = null; this.vista = null; this.faixa = { x: null, y: null }; this.leitura = null; this.t = null;
    this.controle = new AbortController();
    const op = { signal: this.controle.signal };
    const toques = new Map();
    let arraste = null, pinca = null;
    canvas.tabIndex = 0;
    canvas.addEventListener('wheel', (e) => { if (!this.t) return; e.preventDefault(); this.#zoom(e.deltaY > 0 ? 1.2 : 1 / 1.2, e.offsetX, e.offsetY); }, { ...op, passive: false });
    canvas.addEventListener('pointerdown', (e) => {
      toques.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      try { canvas.setPointerCapture(e.pointerId); } catch { /* sem captura */ }
      if (toques.size === 2) { const [a, b] = [...toques.values()]; pinca = { d: Math.hypot(a.x - b.x, a.y - b.y) }; arraste = null; return; }
      arraste = { x: e.offsetX, y: e.offsetY, x0: e.offsetX, y0: e.offsetY, movido: false };
    }, op);
    canvas.addEventListener('pointermove', (e) => {
      if (toques.has(e.pointerId)) toques.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      if (pinca && toques.size === 2) {
        const [a, b] = [...toques.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > 0 && pinca.d > 0) this.#zoom(pinca.d / d, (a.x + b.x) / 2, (a.y + b.y) / 2);
        pinca.d = d; return;
      }
      if (arraste) {
        if (!arraste.movido && Math.hypot(e.offsetX - arraste.x0, e.offsetY - arraste.y0) > 4) arraste.movido = true;
        if (arraste.movido) { this.#deslocar(e.offsetX - arraste.x, e.offsetY - arraste.y); arraste.x = e.offsetX; arraste.y = e.offsetY; }
        return;
      }
      if (e.pointerType === 'mouse') this.#ler(e.offsetX, e.offsetY, false);
    }, op);
    const soltar = (e) => {
      toques.delete(e.pointerId);
      if (toques.size < 2) pinca = null;
      if (arraste && !arraste.movido) this.#ler(e.offsetX, e.offsetY, true);
      arraste = null;
    };
    canvas.addEventListener('pointerup', soltar, op);
    canvas.addEventListener('pointercancel', (e) => { toques.delete(e.pointerId); arraste = null; pinca = null; }, op);
    canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !arraste) { this.leitura = null; this.desenhar(); } }, op);
    canvas.addEventListener('dblclick', () => this.verTudo(), op);
    canvas.addEventListener('keydown', (e) => {
      if (!this.t) return;
      const W = this.t.pw, H = this.t.ph, cx = M.l + W / 2, cy = M.t + H / 2;
      const k = { '+': () => this.#zoom(0.8, cx, cy), '=': () => this.#zoom(0.8, cx, cy), '-': () => this.#zoom(1.25, cx, cy),
        ArrowLeft: () => this.#deslocar(W * 0.1, 0), ArrowRight: () => this.#deslocar(-W * 0.1, 0), ArrowUp: () => this.#deslocar(0, H * 0.1), ArrowDown: () => this.#deslocar(0, -H * 0.1),
        0: () => this.verTudo(), Home: () => this.verTudo(), Enter: () => this.lerUltimo() }[e.key];
      if (k) { e.preventDefault(); k(); }
    }, op);
  }

  destruir() { this.controle.abort(); }

  definir(spec) {
    if (!this.spec || spec.chave !== this.spec.chave) { this.vista = null; this.faixa = { x: null, y: null }; this.leitura = null; }
    this.spec = spec;
    this.desenhar();
  }
  ampliar() { if (this.t) this.#zoom(0.7, M.l + this.t.pw / 2, M.t + this.t.ph / 2); }
  reduzir() { if (this.t) this.#zoom(1 / 0.7, M.l + this.t.pw / 2, M.t + this.t.ph / 2); }
  verTudo() { this.vista = null; this.faixa = { x: null, y: null }; this.desenhar(); }
  get ampliado() { return !!this.vista; }

  /* faixa automática com histerese, em espaço linear ou log10 */
  #faixaAuto(eixo, lo, hi) {
    const ax = this.spec[eixo], log = !!ax.log;
    let a = log ? Math.log10(lo) : lo, b = log ? Math.log10(hi) : hi;
    if (!ax.log && ax.zero) { a = Math.min(a, 0); b = Math.max(b, 0); }
    if (!(b > a)) { const d = log ? 0.5 : Math.abs(a) * 0.1 || 1; a -= d; b += d; }
    const f = this.faixa[eixo], span = b - a;
    if (f && a >= f[0] && b <= f[1] && span >= 0.3 * (f[1] - f[0])) return f;
    const folgaFim = eixo === 'x' && ax.crescente ? 0.25 : 0.06;
    let na = a - 0.06 * span, nb = b + folgaFim * span;
    if (!log && ax.zero && a >= 0) na = Math.max(0, na);
    if (!log) { const p = passoBonito(nb - na); na = Math.floor(na / p) * p; nb = Math.ceil(nb / p) * p; }
    else { na = Math.floor(na); nb = Math.ceil(nb); }
    this.faixa[eixo] = [na, nb];
    return this.faixa[eixo];
  }

  #transformacao(W, H) {
    const s = this.spec, pw = Math.max(10, W - M.l - M.r), ph = Math.max(10, H - M.t - M.b);
    const curvas = (s.curvas || []).filter((c) => c && c.x && c.y);
    const extra = { x: [...(s.pontos || []).map((p) => p.x), ...(s.linhasV || []).map((l) => l.x)], y: [...(s.pontos || []).map((p) => p.y), ...(s.linhasH || []).map((l) => l.y)] };
    const faixas = {};
    let temDados = false;
    for (const eixo of ['x', 'y']) {
      const ax = s[eixo];
      let [lo, hi] = extremos(curvas, eixo, ax.log);
      for (const q of extra[eixo]) if (Number.isFinite(q) && (!ax.log || q > 0)) { lo = Math.min(lo, q); hi = Math.max(hi, q); }
      if (Number.isFinite(lo)) temDados = true;
      if (this.vista) faixas[eixo] = this.vista[eixo];
      else if (Number.isFinite(ax.min) && Number.isFinite(ax.max)) faixas[eixo] = ax.log ? [Math.log10(ax.min), Math.log10(ax.max)] : [ax.min, ax.max];
      else if (Number.isFinite(lo)) faixas[eixo] = this.#faixaAuto(eixo, lo, hi);
      else faixas[eixo] = [0, 1];
    }
    if (s.igualEscala && !this.vista) {
      const kx = (faixas.x[1] - faixas.x[0]) / pw, ky = (faixas.y[1] - faixas.y[0]) / ph, k = Math.max(kx, ky);
      const cx = (faixas.x[0] + faixas.x[1]) / 2, cy = (faixas.y[0] + faixas.y[1]) / 2;
      faixas.x = [cx - k * pw / 2, cx + k * pw / 2]; faixas.y = [cy - k * ph / 2, cy + k * ph / 2];
    }
    const lx = !!s.x.log, ly = !!s.y.log;
    const u = (v, log) => (log ? (v > 0 ? Math.log10(v) : NaN) : v);
    const X = (v) => M.l + (u(v, lx) - faixas.x[0]) / (faixas.x[1] - faixas.x[0]) * pw;
    const Y = (v) => M.t + (1 - (u(v, ly) - faixas.y[0]) / (faixas.y[1] - faixas.y[0])) * ph;
    const invX = (px) => { const q = faixas.x[0] + (px - M.l) / pw * (faixas.x[1] - faixas.x[0]); return lx ? 10 ** q : q; };
    const invY = (py) => { const q = faixas.y[0] + (1 - (py - M.t) / ph) * (faixas.y[1] - faixas.y[0]); return ly ? 10 ** q : q; };
    return { pw, ph, faixas, X, Y, invX, invY, curvas, temDados, W, H };
  }

  #zoom(f, px, py) {
    if (!this.t) return;
    const { faixas, pw, ph } = this.t;
    const fx = (px - M.l) / pw, fy = 1 - (py - M.t) / ph;
    const cx = faixas.x[0] + fx * (faixas.x[1] - faixas.x[0]), cy = faixas.y[0] + fy * (faixas.y[1] - faixas.y[0]);
    this.vista = { x: faixas.x.map((q) => cx + (q - cx) * f), y: faixas.y.map((q) => cy + (q - cy) * f) };
    this.desenhar();
  }
  #deslocar(dx, dy) {
    if (!this.t) return;
    const { faixas, pw, ph } = this.t;
    const kx = (faixas.x[1] - faixas.x[0]) / pw, ky = (faixas.y[1] - faixas.y[0]) / ph;
    this.vista = { x: faixas.x.map((q) => q - dx * kx), y: faixas.y.map((q) => q + dy * ky) };
    this.desenhar();
  }

  #texto(curva, i) {
    const s = this.spec, fx = (v) => num(v, 4), q = (ax) => `${ax.simbolo}${ax.unidade ? '' : ''}`;
    return `${curva?.rotulo ? `${curva.rotulo}: ` : ''}${q(s.x)} = ${fx(curva.x[i])}${s.x.unidade ? ` ${s.x.unidade}` : ''}; ${q(s.y)} = ${fx(curva.y[i])}${s.y.unidade ? ` ${s.y.unidade}` : ''}`;
  }

  #ler(px, py, anunciar) {
    if (!this.t || !this.t.temDados) return;
    const { X, Y, curvas } = this.t;
    let melhor = null, dMin = Infinity;
    for (const c of curvas) {
      const n = Math.min(c.n ?? c.x.length, c.x.length), passo = Math.max(1, Math.floor(n / 4000));
      for (let i = 0; i < n; i += passo) {
        const d = Math.hypot(X(c.x[i]) - px, Y(c.y[i]) - py);
        if (d < dMin) { dMin = d; melhor = { c, i }; }
      }
    }
    if (!melhor || dMin > 60) { this.leitura = null; this.desenhar(); return; }
    this.leitura = { x: melhor.c.x[melhor.i], y: melhor.c.y[melhor.i], texto: this.#texto(melhor.c, melhor.i), cor: melhor.c.cor };
    this.desenhar();
    if (anunciar && this.aoLer) this.aoLer(this.leitura.texto);
  }
  /** Anuncia o último ponto da primeira curva (teclado: Enter). */
  lerUltimo() {
    const c = (this.spec?.curvas || []).find((q) => q && (q.n ?? q.x.length) > 0);
    if (!c) { this.aoLer?.('Ainda não há dados neste gráfico.'); return; }
    const i = Math.min(c.n ?? c.x.length, c.x.length) - 1;
    this.leitura = { x: c.x[i], y: c.y[i], texto: this.#texto(c, i), cor: c.cor };
    this.desenhar();
    this.aoLer?.(this.leitura.texto);
  }

  desenhar() {
    const cv = this.canvas, s = this.spec;
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    const W = cv.clientWidth || 320, H = cv.clientHeight || 200;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!s) return;
    const t = this.t = this.#transformacao(W, H);
    const { pw, ph, faixas, X, Y, curvas } = t;
    g.font = '11px "JetBrains Mono", ui-monospace, monospace';
    g.lineWidth = 1;
    // grade e marcas
    const marcas = (eixo) => {
      const [a, b] = faixas[eixo];
      if (s[eixo].log) { const lista = []; for (let e = Math.ceil(a); e <= Math.floor(b); e++) lista.push(e); return { lista: lista.length > 8 ? lista.filter((e) => e % Math.ceil(lista.length / 6) === 0) : lista, log: true }; }
      const p = passoBonito(b - a), lista = [];
      for (let v = Math.ceil(a / p) * p; v <= b + p * 1e-9; v += p) lista.push(Math.abs(v) < p * 1e-9 ? 0 : v);
      return { lista, p };
    };
    const mx = marcas('x'), my = marcas('y');
    g.strokeStyle = COR.grade; g.fillStyle = COR.suave; g.textAlign = 'center'; g.textBaseline = 'top';
    for (const v of mx.lista) {
      const x = mx.log ? M.l + (v - faixas.x[0]) / (faixas.x[1] - faixas.x[0]) * pw : X(v);
      g.beginPath(); g.moveTo(x, M.t); g.lineTo(x, M.t + ph); g.stroke();
      g.fillText(mx.log ? potencia10(v) : textoMarca(v, mx.p), x, M.t + ph + 5);
    }
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const v of my.lista) {
      const y = my.log ? M.t + (1 - (v - faixas.y[0]) / (faixas.y[1] - faixas.y[0])) * ph : Y(v);
      g.beginPath(); g.moveTo(M.l, y); g.lineTo(M.l + pw, y); g.stroke();
      g.fillText(my.log ? potencia10(v) : textoMarca(v, my.p), M.l - 6, y);
    }
    g.strokeStyle = COR.eixo; g.strokeRect(M.l + 0.5, M.t + 0.5, pw, ph);
    if (!s.y.log && faixas.y[0] < 0 && faixas.y[1] > 0) { g.strokeStyle = 'rgba(200,212,234,.35)'; g.beginPath(); g.moveTo(M.l, Y(0)); g.lineTo(M.l + pw, Y(0)); g.stroke(); }
    // rótulos dos eixos: grandeza em itálico + unidade
    const rotulo = (ax, x, y, girar) => {
      g.save(); g.translate(x, y); if (girar) g.rotate(-Math.PI / 2);
      const sim = ax.simbolo || '', uni = ax.unidade ? ` (${ax.unidade})` : '';
      g.font = 'italic 13px Fraunces, Georgia, serif'; const w1 = g.measureText(sim).width;
      g.font = '12px "DM Sans", system-ui, sans-serif'; const w2 = g.measureText(uni).width;
      g.fillStyle = COR.texto; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.font = 'italic 13px Fraunces, Georgia, serif'; g.fillText(sim, -(w1 + w2) / 2, 0);
      g.font = '12px "DM Sans", system-ui, sans-serif'; g.fillText(uni, -(w1 + w2) / 2 + w1, 0);
      g.restore();
    };
    rotulo(s.x, M.l + pw / 2, H - 11, false);
    rotulo(s.y, 13, M.t + ph / 2, true);
    g.save(); g.beginPath(); g.rect(M.l, M.t, pw, ph); g.clip();
    // linhas de referência
    g.setLineDash([5, 4]); g.strokeStyle = COR.ref; g.fillStyle = COR.ref; g.font = '11px "DM Sans", system-ui, sans-serif';
    for (const L of s.linhasH || []) { const y = Y(L.y); if (!Number.isFinite(y)) continue; g.beginPath(); g.moveTo(M.l, y); g.lineTo(M.l + pw, y); g.stroke(); if (L.rotulo) { g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText(L.rotulo, M.l + 4, y - 2); } }
    for (const L of s.linhasV || []) { const x = X(L.x); if (!Number.isFinite(x)) continue; g.beginPath(); g.moveTo(x, M.t); g.lineTo(x, M.t + ph); g.stroke(); if (L.rotulo) { g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(L.rotulo, x + 3, M.t + 3); } }
    g.setLineDash([]);
    // curvas (com redução por coluna de pixel quando há muitos pontos)
    curvas.forEach((c, k) => {
      const n = Math.min(c.n ?? c.x.length, c.x.length, c.y.length);
      if (!n) return;
      g.strokeStyle = c.cor || CORES[k % CORES.length]; g.lineWidth = c.largura || 2; g.setLineDash(TRACOS[(c.traco ?? k) % TRACOS.length]);
      g.beginPath();
      let ant = null, colAtual = null, yMin = 0, yMax = 0, comecou = false;
      const reduzir = n > 3 * pw && !s.igualEscala;
      for (let i = 0; i < n; i++) {
        const x = X(c.x[i]), y = Y(c.y[i]);
        if (!Number.isFinite(x) || !Number.isFinite(y)) { comecou = false; continue; }
        if (reduzir) {
          const col = Math.round(x);
          if (col === colAtual) { yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); continue; }
          if (colAtual !== null) { g.lineTo(colAtual, yMin); g.lineTo(colAtual, yMax); }
          colAtual = col; yMin = yMax = y;
          if (!comecou) { g.moveTo(x, y); comecou = true; } else g.lineTo(x, y);
        } else if (!comecou) { g.moveTo(x, y); comecou = true; } else g.lineTo(x, y);
        ant = [x, y];
      }
      if (reduzir && colAtual !== null) { g.lineTo(colAtual, yMin); g.lineTo(colAtual, yMax); }
      g.stroke(); g.setLineDash([]);
      if (c.marcadores) { g.fillStyle = g.strokeStyle; for (let i = 0; i < n; i++) { const x = X(c.x[i]), y = Y(c.y[i]); if (Number.isFinite(x) && Number.isFinite(y)) { g.beginPath(); g.arc(x, y, 3.2, 0, 2 * Math.PI); g.fill(); } } }
      void ant;
    });
    // pontos isolados
    g.font = '11px "DM Sans", system-ui, sans-serif';
    for (const p of s.pontos || []) {
      const x = X(p.x), y = Y(p.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      g.fillStyle = p.cor || '#ffffff'; g.beginPath(); g.arc(x, y, 4, 0, 2 * Math.PI); g.fill();
      if (p.rotulo) { g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText(p.rotulo, x + 6, y - 3); }
    }
    // leitura
    if (this.leitura) {
      const x = X(this.leitura.x), y = Y(this.leitura.y);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        g.strokeStyle = COR.mira; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, M.t); g.lineTo(x, M.t + ph); g.moveTo(M.l, y); g.lineTo(M.l + pw, y); g.stroke(); g.setLineDash([]);
        g.fillStyle = this.leitura.cor || '#fff'; g.beginPath(); g.arc(x, y, 4.5, 0, 2 * Math.PI); g.fill();
      }
    }
    g.restore();
    if (!t.temDados && s.vazio) { g.fillStyle = COR.suave; g.font = '13px "DM Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.vazio, M.l + pw / 2, M.t + ph / 2); }
    // legenda (traço + nome: a cor nunca é a única pista)
    const leg = curvas.filter((c) => c.rotulo);
    if (s.legenda !== false && leg.length) {
      g.font = '12px "DM Sans", system-ui, sans-serif';
      const larg = Math.max(...leg.map((c) => g.measureText(c.rotulo).width)) + 40, alt = leg.length * 17 + 6;
      const x0 = M.l + pw - larg - 6, y0 = M.t + 6;
      g.fillStyle = 'rgba(5,9,20,.78)'; g.fillRect(x0, y0, larg, alt);
      leg.forEach((c) => {
        const k = curvas.indexOf(c), y = y0 + 12 + leg.indexOf(c) * 17;
        g.strokeStyle = c.cor || CORES[k % CORES.length]; g.lineWidth = c.largura || 2; g.setLineDash(TRACOS[(c.traco ?? k) % TRACOS.length]);
        if ((c.largura ?? 2) >= 0.5) { g.beginPath(); g.moveTo(x0 + 6, y); g.lineTo(x0 + 30, y); g.stroke(); }
        g.setLineDash([]);
        if (c.marcadores) { g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(x0 + 18, y, 3.2, 0, 2 * Math.PI); g.fill(); }
        g.fillStyle = COR.texto; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(c.rotulo, x0 + 35, y);
      });
    }
    // caixa da leitura (fora do recorte, para caber inteira)
    if (this.leitura) {
      const x = X(this.leitura.x), y = Y(this.leitura.y);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        g.font = '12px "JetBrains Mono", ui-monospace, monospace';
        const w = Math.min(W - 8, g.measureText(this.leitura.texto).width + 12);
        const bx = Math.max(4, Math.min(W - w - 4, x + 10)), by = Math.max(4, Math.min(H - 26, y - 30));
        g.fillStyle = 'rgba(5,12,28,.94)'; g.fillRect(bx, by, w, 22);
        g.strokeStyle = COR.eixo; g.strokeRect(bx + 0.5, by + 0.5, w - 1, 21);
        g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(this.leitura.texto, bx + 6, by + 11, w - 12);
      }
    }
  }
}
