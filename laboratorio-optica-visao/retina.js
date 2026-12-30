/* Diário dos BNs — óptica da visão: imagem na retina.
   A figura não é "desfocada" por um efeito: cada ponto dela é espalhado pela mancha que os raios calculados em optica.js
   deixam na retina (convolução feita por FFT). A escala é angular: 1 pixel = PX minutos de arco. */
import { potenciaLocal } from './optica.js?v=visao-20261230-1';

export const N = 256, PX = 0.75, LADO = 200;                // campo visível: 200 px × 0,75′ = 150′ = 2,5°

/* FFT radix-2 no lugar; inv = 1 ou −1 */
const COS = new Float64Array(N / 2), SEN = new Float64Array(N / 2), REV = new Uint16Array(N), BITS = Math.log2(N);
for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SEN[i] = Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < BITS; b++) if (i & (1 << b)) r |= 1 << (BITS - 1 - b); REV[i] = r; }
function linhaFft(re, im, o, passo, inv) {
  for (let i = 0; i < N; i++) { const j = REV[i]; if (j > i) { const a = o + i * passo, b = o + j * passo; let t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t; } }
  for (let t = 2; t <= N; t <<= 1) { const m = t >> 1, k = N / t; for (let i = 0; i < N; i += t) for (let j = 0; j < m; j++) { const c = COS[j * k], s = -inv * SEN[j * k], a = o + (i + j) * passo, b = a + m * passo, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
export function fft2(re, im, inv = 1) { for (let y = 0; y < N; y++) linhaFft(re, im, y * N, 1, inv); for (let x = 0; x < N; x++) linhaFft(re, im, x, N, inv); }

/** Espalha a mancha (minutos de arco) numa grade N × N centrada em (0, 0), com soma 1. */
export function grade(m) {
  const g = new Float64Array(N * N), n = m.length / 2, p = 1 / n;
  for (let i = 0; i < n; i++) { const x = m[2 * i] / PX, y = m[2 * i + 1] / PX, x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0; for (const [dx, dy, w] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) g[((y0 + dy) & (N - 1)) * N + ((x0 + dx) & (N - 1))] += p * w; }
  return g;
}
/** Convolução circular de uma figura real pela mancha. */
export function convoluir(espectro, m) {
  const re = grade(m), im = new Float64Array(N * N); fft2(re, im);
  for (let i = 0; i < re.length; i++) { const a = re[i] * espectro.re[i] - im[i] * espectro.im[i]; im[i] = re[i] * espectro.im[i] + im[i] * espectro.re[i]; re[i] = a; }
  fft2(re, im, -1); const k = 1 / (N * N); for (let i = 0; i < re.length; i++) re[i] *= k; return re;
}

/* ---------- figuras (canvas) ---------- */
export const FIGURAS = Object.freeze([['letras', 'Letras'], ['relogio', 'Mostrador radial'], ['ponto', 'Ponto de luz']]);
function tracarFigura(c, tipo, escala) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = tipo === 'ponto' ? '#000' : '#fff'; c.fillRect(0, 0, N, N); c.translate(N / 2, N / 2); c.scale(escala, escala); c.fillStyle = c.strokeStyle = tipo === 'ponto' ? '#fff' : '#000';
  if (tipo === 'ponto') { c.beginPath(); c.arc(0, 0, 2.2, 0, 7); c.fill(); return; }
  if (tipo === 'relogio') { c.lineWidth = 2; for (let i = 0; i < 12; i++) { const t = i * Math.PI / 12, x = Math.cos(t), y = Math.sin(t); c.beginPath(); for (const s of [1, -1]) { c.moveTo(s * 16 * x, s * 16 * y); c.lineTo(s * 74 * x, s * 74 * y); } c.stroke(); } return; }
  /* optótipos simples em grade 5 × 5, com 50′, 25′ e 12,5′ de altura */
  const G = { E: ['#####', '#....', '####.', '#....', '#####'], F: ['#####', '#....', '####.', '#....', '#....'], H: ['#...#', '#...#', '#####', '#...#', '#...#'], L: ['#....', '#....', '#....', '#....', '#####'], T: ['#####', '..#..', '..#..', '..#..', '..#..'], N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'], P: ['#####', '#...#', '#####', '#....', '#....'] };
  const linha = (txt, alt, y) => { const u = alt / PX / 5, passo = 7 * u, x0 = -(txt.length * passo - 2 * u) / 2; [...txt].forEach((l, i) => G[l].forEach((r, j) => [...r].forEach((q, k) => { if (q === '#') c.rect(x0 + i * passo + k * u, y + j * u, u + 0.4, u + 0.4); }))); };
  c.beginPath();
  linha('EF', 50, -72); linha('HTL', 25, 13); linha('PNEH', 12.5, 56); c.fill();
}
let quadro = null; const espectros = new Map();
function espectroDe(tipo, escala) {
  const chave = `${tipo}:${escala.toFixed(3)}`; if (espectros.has(chave)) return espectros.get(chave);
  quadro ||= Object.assign(document.createElement('canvas'), { width: N, height: N }); const c = quadro.getContext('2d', { willReadFrequently: true }); tracarFigura(c, tipo, escala);
  const d = c.getImageData(0, 0, N, N).data, re = new Float64Array(N * N), im = new Float64Array(N * N); for (let i = 0; i < re.length; i++) re[i] = d[4 * i] / 255; fft2(re, im);
  if (espectros.size > 12) espectros.delete(espectros.keys().next().value); espectros.set(chave, { re, im }); return espectros.get(chave);
}
/** Desenha no canvas a figura como o olho avaliado a recebe (já desinvertida, como o cérebro a interpreta). */
export function pintarImagem(canvas, av, tipo) {
  if (canvas.width !== LADO) canvas.width = canvas.height = LADO;
  const r = convoluir(espectroDe(tipo, av.escala), av.mancha), c = canvas.getContext('2d'), img = c.createImageData(LADO, LADO), o = (N - LADO) / 2;
  /* o ponto de luz é realçado (raiz do brilho relativo ao máximo) para a forma da mancha aparecer */
  let max = 1; if (tipo === 'ponto') { max = 0; for (const v of r) if (v > max) max = v; }
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) { let v = Math.max(0, r[(y + o) * N + x + o]) / max; if (tipo === 'ponto') v = Math.sqrt(v); const i = 4 * (y * LADO + x); img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, v * 255); img.data[i + 3] = 255; }
  c.putImageData(img, 0, 0);
}

/* ---------- mapa de potência da córnea ---------- */
/* escala sequencial de claridade crescente (azul-escuro → verde → amarelo): legível sem distinguir matizes */
const CORES = [[38, 28, 98], [46, 84, 150], [34, 138, 141], [66, 186, 112], [168, 219, 52], [253, 231, 37]];
export const MAPA = Object.freeze({ min: 36, max: 60, raio: 3.6e-3 });
export function corMapa(P) { const t = Math.min(1, Math.max(0, (P - MAPA.min) / (MAPA.max - MAPA.min))) * (CORES.length - 1), i = Math.min(CORES.length - 2, Math.floor(t)), f = t - i; return CORES[i].map((v, k) => Math.round(v + (CORES[i + 1][k] - v) * f)); }
export function pintarMapa(canvas, olho) {
  const L = 150; if (canvas.width !== L) canvas.width = canvas.height = L; const c = canvas.getContext('2d'), img = c.createImageData(L, L);
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    const x = (i + 0.5 - L / 2) / (L / 2), y = -(j + 0.5 - L / 2) / (L / 2), r = Math.hypot(x, y), k = 4 * (j * L + i); if (r > 1) continue;
    /* faixas de 1,5 di, como nos mapas de topografia */
    const [R, G, B] = corMapa(Math.floor(potenciaLocal(olho, x * MAPA.raio, y * MAPA.raio) / 1.5) * 1.5 + 0.75); img.data[k] = R; img.data[k + 1] = G; img.data[k + 2] = B; img.data[k + 3] = Math.min(255, (1 - r) * L * 2 * 255 / 2);
  }
  c.putImageData(img, 0, 0);
}
