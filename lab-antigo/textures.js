/* Diário dos BNs — Laboratório Antigo: texturas desenhadas por código em canvas 2D
   (mostradores, placas de latão gravadas, cartazes, papéis, mapa do globo). */
import { makeCanvas } from './geometry.js';

export const SERIF = 'Fraunces, Georgia, "Times New Roman", serif';
export const SANS = '"DM Sans", system-ui, sans-serif';
export const MONO = '"JetBrains Mono", ui-monospace, monospace';

function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/* papel envelhecido de fundo */
export function agedPaper(g, w, h, seed = 3, base = [226, 212, 178]) {
  const r = rng(seed);
  g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 140; i++) {
    const x = r() * w, y = r() * h, rad = (0.05 + r() * 0.25) * Math.max(w, h);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${120 + r() * 40},${90 + r() * 30},${50},${0.03 + r() * 0.04})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  const ed = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  ed.addColorStop(0, 'rgba(0,0,0,0)'); ed.addColorStop(1, 'rgba(90,55,20,0.45)');
  g.fillStyle = ed; g.fillRect(0, 0, w, h);
}

/* placa de latão com texto gravado */
export function plaque(lines, { w = 1024, h = 256, size = 92, sub = null, subSize = 44, dark = false, font = SERIF } = {}) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, w, h);
  if (dark) { gr.addColorStop(0, '#1a1410'); gr.addColorStop(1, '#0c0907'); }
  else { gr.addColorStop(0, '#c99c4e'); gr.addColorStop(0.45, '#e9c47a'); gr.addColorStop(0.55, '#b98b3e'); gr.addColorStop(1, '#8a6228'); }
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rng(w + h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${dark ? 255 : 60},${dark ? 230 : 40},${dark ? 200 : 10},${r() * 0.05})`; g.fillRect(r() * w, r() * h, 1 + r() * 30, 1); }
  g.strokeStyle = dark ? 'rgba(201,156,78,0.8)' : 'rgba(70,45,15,0.65)'; g.lineWidth = h * 0.025; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  for (const [x, y] of [[0.1, 0.5], [w / h - 0.1, 0.5]]) { // parafusos
    const cx = x * h, cy = y * h; const sg = g.createRadialGradient(cx - 4, cy - 4, 1, cx, cy, h * 0.06);
    sg.addColorStop(0, '#f6dc9a'); sg.addColorStop(1, '#6b4a1c'); g.fillStyle = sg; g.beginPath(); g.arc(cx, cy, h * 0.05, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(40,25,8,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - h * 0.035, cy); g.lineTo(cx + h * 0.035, cy); g.stroke();
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const engrave = (text, y, px, weight = 600) => {
    g.font = `${weight} ${px}px ${font}`;
    let fpx = px; while (g.measureText(text).width > w * 0.8 && fpx > 10) { fpx -= 2; g.font = `${weight} ${fpx}px ${font}`; }
    g.fillStyle = dark ? 'rgba(0,0,0,0.6)' : 'rgba(255,235,180,0.55)'; g.fillText(text, w / 2 + 2, y + 2);
    g.fillStyle = dark ? '#e7c27a' : '#2b1b08'; g.fillText(text, w / 2, y);
  };
  const L = Array.isArray(lines) ? lines : [lines];
  const total = L.length * size + (sub ? subSize * 1.3 : 0);
  let y = h / 2 - total / 2 + size / 2;
  L.forEach((t) => { engrave(t, y, size); y += size; });
  if (sub) engrave(sub, y + subSize * 0.25, subSize, 500);
  return c;
}

/* mostrador de relógio (os ponteiros são peças 3D) */
export function clockFace(size = 512) {
  const c = makeCanvas(size, size), g = c.getContext('2d'), R = size / 2;
  agedPaper(g, size, size, 9, [232, 220, 192]);
  g.translate(R, R);
  g.strokeStyle = '#2a1a0c'; g.lineWidth = size * 0.012; g.beginPath(); g.arc(0, 0, R * 0.95, 0, Math.PI * 2); g.stroke();
  g.lineWidth = size * 0.004; g.beginPath(); g.arc(0, 0, R * 0.78, 0, Math.PI * 2); g.stroke();
  const roman = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  g.fillStyle = '#1e140a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${size * 0.085}px ${SERIF}`;
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2; const big = i % 5 === 0;
    g.lineWidth = big ? size * 0.008 : size * 0.003;
    g.beginPath(); g.moveTo(Math.sin(a) * R * 0.92, -Math.cos(a) * R * 0.92); g.lineTo(Math.sin(a) * R * (big ? 0.84 : 0.88), -Math.cos(a) * R * (big ? 0.84 : 0.88)); g.stroke();
  }
  roman.forEach((t, i) => { const a = i / 12 * Math.PI * 2; g.save(); g.translate(Math.sin(a) * R * 0.66, -Math.cos(a) * R * 0.66); g.rotate(a); g.fillText(t, 0, 0); g.restore(); });
  g.font = `italic 500 ${size * 0.05}px ${SERIF}`; g.fillText('Diário dos BNs', 0, R * 0.32);
  g.font = `500 ${size * 0.032}px ${SERIF}`; g.fillText('LABORATÓRIO · MDCCCXCVI', 0, R * 0.42);
  return c;
}

/* cartaz científico antigo (diagramas desenhados a traço) */
export function chartPoster(kind = 'movimento', w = 768, h = 1024) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  agedPaper(g, w, h, kind.length * 7);
  g.strokeStyle = '#3a2614'; g.fillStyle = '#2a1a0c'; g.lineWidth = 3; g.strokeRect(24, 24, w - 48, h - 48); g.lineWidth = 1; g.strokeRect(34, 34, w - 68, h - 68);
  g.textAlign = 'center';
  if (kind === 'movimento') {
    g.font = `700 54px ${SERIF}`; g.fillText('LEIS DO MOVIMENTO', w / 2, 112);
    g.font = `italic 500 28px ${SERIF}`; g.fillText('segundo Isaac Newton · Principia, 1687', w / 2, 156);
    g.lineWidth = 2.4;
    // plano inclinado com bloco e vetores
    g.beginPath(); g.moveTo(110, 520); g.lineTo(650, 520); g.lineTo(110, 300); g.closePath(); g.stroke();
    g.save(); g.translate(330, 390); g.rotate(-Math.atan2(220, 540)); g.strokeRect(-50, -62, 100, 62);
    g.beginPath(); g.moveTo(0, -31); g.lineTo(0, -150); g.moveTo(-8, -138); g.lineTo(0, -150); g.lineTo(8, -138); g.stroke(); g.restore();
    g.beginPath(); g.moveTo(330, 360); g.lineTo(330, 480); g.moveTo(322, 468); g.lineTo(330, 480); g.lineTo(338, 468); g.stroke();
    g.font = `italic 600 30px ${SERIF}`; g.fillText('P', 352, 470); g.fillText('N', 262, 268);
    g.beginPath(); g.arc(650, 520, 90, Math.PI, Math.PI + Math.atan2(220, 540), false); g.stroke(); g.fillText('θ', 530, 500);
    // pêndulo
    g.beginPath(); g.moveTo(560, 600); g.lineTo(640, 600); g.moveTo(600, 600); g.lineTo(520, 790); g.stroke();
    g.beginPath(); g.arc(520, 802, 18, 0, Math.PI * 2); g.fill();
    g.setLineDash([6, 6]); g.beginPath(); g.moveTo(600, 600); g.lineTo(600, 820); g.stroke(); g.beginPath(); g.arc(600, 600, 205, Math.PI / 2, Math.PI / 2 + 0.4); g.stroke(); g.setLineDash([]);
    g.font = `500 26px ${SERIF}`; g.textAlign = 'left';
    ['I. Todo corpo continua em seu estado de repouso', 'ou de movimento uniforme em linha reta.', 'II. A mudança de movimento é proporcional', 'à força motora imprimida.', 'III. A toda ação há sempre uma reação igual.'].forEach((t, i) => g.fillText(t, 80, 640 + i * 38 + (i > 1 ? 14 : 0) + (i > 3 ? 14 : 0)));
    g.textAlign = 'center'; g.font = `italic 600 46px ${SERIF}`; g.fillText('F = m · a', w / 2, 930);
  } else if (kind === 'optica') {
    g.font = `700 52px ${SERIF}`; g.fillText('DA LUZ E DAS CORES', w / 2, 112);
    g.font = `italic 500 28px ${SERIF}`; g.fillText('experimento do prisma · Óptica, 1704', w / 2, 156);
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(300, 560); g.lineTo(460, 560); g.lineTo(380, 420); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(80, 520); g.lineTo(350, 495); g.stroke();
    const cols = ['#8e2b1a', '#b0612a', '#b39a2c', '#3d6b2e', '#2c4d78', '#4b2f6e'];
    cols.forEach((cl, i) => { g.strokeStyle = cl; g.lineWidth = 5; g.beginPath(); g.moveTo(420, 505 + i * 3); g.lineTo(700, 450 + i * 34); g.stroke(); });
    g.strokeStyle = '#3a2614'; g.fillStyle = '#2a1a0c'; g.font = `500 26px ${SERIF}`; g.textAlign = 'left';
    ['A luz branca é composta por todas as cores.', 'Cada cor se desvia num ângulo diferente', 'ao atravessar o vidro: é a dispersão.'].forEach((t, i) => g.fillText(t, 80, 700 + i * 40));
    g.textAlign = 'center'; g.font = `italic 600 44px ${SERIF}`; g.fillText('n₁ sen θ₁ = n₂ sen θ₂', w / 2, 920);
  }
  return c;
}

/* mapa-múndi estilizado para o globo (projeção equiretangular) */
export function globeMap(w = 1024, h = 512) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  agedPaper(g, w, h, 21, [214, 196, 152]);
  // continentes aproximados por elipses de contorno irregular (cartografia antiga e estilizada)
  const blobs = [[0.27, 0.3, 0.12, 0.12], [0.31, 0.6, 0.06, 0.16], [0.52, 0.28, 0.12, 0.09], [0.53, 0.55, 0.07, 0.14], [0.7, 0.32, 0.16, 0.12], [0.83, 0.68, 0.06, 0.05], [0.2, 0.18, 0.09, 0.05], [0.6, 0.12, 0.2, 0.05]];
  const r = rng(5);
  blobs.forEach(([x, y, rx, ry]) => {
    g.beginPath();
    for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; const k = 0.8 + 0.3 * Math.sin(a * 3 + x * 20) + 0.15 * r(); const px = (x + Math.cos(a) * rx * k) * w, py = (y + Math.sin(a) * ry * k) * h; i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.closePath(); g.fillStyle = 'rgba(150,110,60,0.55)'; g.fill(); g.strokeStyle = 'rgba(70,45,20,0.8)'; g.lineWidth = 2; g.stroke();
  });
  g.strokeStyle = 'rgba(80,50,25,0.35)'; g.lineWidth = 1;
  for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(i / 12 * w, 0); g.lineTo(i / 12 * w, h); g.stroke(); }
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i / 6 * h); g.lineTo(w, i / 6 * h); g.stroke(); }
  return c;
}

/* páginas de livro com texto e figura (para livros abertos) */
export function bookPages(w = 1024, h = 640, seed = 4) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  agedPaper(g, w, h, seed, [228, 214, 182]);
  const r = rng(seed);
  g.fillStyle = 'rgba(40,25,10,0.18)'; g.fillRect(w / 2 - 6, 0, 12, h);
  for (const side of [0, 1]) {
    const x0 = side ? w / 2 + 50 : 50, x1 = side ? w - 50 : w / 2 - 50;
    for (let y = 70; y < h - 60; y += 22) {
      if (side === 0 && y > 210 && y < 420) continue;
      let x = x0; while (x < x1 - 20) { const ww = 12 + r() * 50; g.fillStyle = 'rgba(40,26,12,0.55)'; g.fillRect(x, y, Math.min(ww, x1 - x), 3); x += ww + 8; }
    }
    if (side === 0) { // figura: elipses de órbita
      g.strokeStyle = 'rgba(40,26,12,0.7)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(w / 4, 315, 150, 80, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(w / 4 - 60, 315, 9, 0, Math.PI * 2); g.fill();
    }
  }
  return c;
}

/* cartão de papel com título e texto (painel de escolha, placas de vitrine) */
export function paperCard(title, text, { w = 1024, h = 288, titleSize = 64, textSize = 34, seed = 7, align = 'center' } = {}) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  agedPaper(g, w, h, seed, [232, 220, 190]);
  g.strokeStyle = 'rgba(70,45,20,0.6)'; g.lineWidth = 3; g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = '#26170a'; g.textAlign = align; g.textBaseline = 'top';
  const x = align === 'center' ? w / 2 : 40;
  g.font = `700 ${titleSize}px ${SERIF}`;
  let ts = titleSize; while (g.measureText(title).width > w - 70 && ts > 20) { ts -= 2; g.font = `700 ${ts}px ${SERIF}`; }
  g.fillText(title, x, 30);
  g.font = `italic 500 ${textSize}px ${SERIF}`; g.fillStyle = '#3a2614';
  const words = text.split(' '); let line = '', y = 30 + ts + 18;
  for (const word of words) { const t = line ? line + ' ' + word : word; if (g.measureText(t).width > w - 80 && line) { g.fillText(line, x, y); y += textSize * 1.25; line = word; } else line = t; }
  if (line) g.fillText(line, x, y);
  return c;
}

/* mural de cortiça com papéis presos (tópicos reais do site) */
export function corkBoard(c, topics) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  const r = rng(77);
  g.fillStyle = '#7a5530'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${40 + r() * 80},${25 + r() * 50},${10 + r() * 20},${0.25 + r() * 0.3})`; g.fillRect(r() * W, r() * H, 2 + r() * 4, 2 + r() * 4); }
  const list = (topics && topics.length) ? topics.slice(0, 8) : [];
  if (!list.length) {
    g.fillStyle = 'rgba(240,225,190,0.9)'; g.font = `italic 600 64px ${SERIF}`; g.textAlign = 'center'; g.fillText('Carregando os assuntos publicados…', W / 2, H / 2); return c;
  }
  const cols = 4, cw = W / cols, ch = H / 2;
  list.forEach((t, i) => {
    const x = (i % cols) * cw + cw / 2, y = Math.floor(i / cols) * ch + ch / 2;
    g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.12);
    const pw = cw * 0.82, ph = ch * 0.78;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-pw / 2 + 10, -ph / 2 + 12, pw, ph);
    const p = makeCanvas(Math.round(pw), Math.round(ph)); agedPaper(p.getContext('2d'), p.width, p.height, 30 + i, [234, 222, 194]); g.drawImage(p, -pw / 2, -ph / 2);
    g.fillStyle = '#7a4a1c'; g.font = `600 30px ${MONO}`; g.textAlign = 'left'; g.fillText(String(t.area).toUpperCase(), -pw / 2 + 34, -ph / 2 + 70);
    g.fillStyle = '#22140a'; g.font = `700 50px ${SERIF}`;
    wrapText(g, t.name, -pw / 2 + 34, -ph / 2 + 135, pw - 68, 56, 2);
    g.fillStyle = '#3a2614'; g.font = `italic 400 30px ${SERIF}`;
    wrapText(g, t.intro, -pw / 2 + 34, -ph / 2 + 260, pw - 68, 38, 4);
    g.fillStyle = '#7a4a1c'; g.font = `500 26px ${MONO}`; g.fillText(`${t.count} animações →`, -pw / 2 + 34, ph / 2 - 36);
    const pin = g.createRadialGradient(-6, -ph / 2 + 22, 2, 0, -ph / 2 + 28, 22); pin.addColorStop(0, '#ff8a7a'); pin.addColorStop(1, '#7a0d06');
    g.fillStyle = pin; g.beginPath(); g.arc(0, -ph / 2 + 28, 20, 0, Math.PI * 2); g.fill();
    g.restore();
  });
  return c;
}
function wrapText(g, text, x, y, maxW, lh, maxLines) {
  const words = String(text || '').split(/\s+/); let line = '', n = 0;
  for (let k = 0; k < words.length; k++) {
    const t = line ? line + ' ' + words[k] : words[k];
    if (g.measureText(t).width > maxW && line) { if (++n >= maxLines) { g.fillText(line + '…', x, y); return; } g.fillText(line, x, y); y += lh; line = words[k]; } else line = t;
  }
  if (line) g.fillText(line, x, y);
}

/* jornal aberto na tribuna */
export function newspaper(topics, w = 1024, h = 683) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  agedPaper(g, w, h, 61, [228, 218, 192]);
  g.fillStyle = '#1e1309'; g.textAlign = 'center';
  g.font = `700 86px ${SERIF}`; g.fillText('Diário Científico', w / 2, 105);
  g.font = `500 22px ${MONO}`; g.fillText(`${new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).toUpperCase()} · DIÁRIO DOS BNs`, w / 2, 145);
  g.fillRect(40, 160, w - 80, 3); g.fillRect(40, 168, w - 80, 1);
  g.font = `700 40px ${SERIF}`; g.fillText('Visualizando o invisível', w / 2, 225);
  g.font = `italic 400 24px ${SERIF}`; g.fillText('assuntos publicados nesta edição', w / 2, 260);
  const list = (topics || []).slice(0, 6); g.textAlign = 'left';
  list.forEach((t, i) => {
    const x = 50 + (i % 3) * ((w - 100) / 3), y = 310 + Math.floor(i / 3) * 175;
    g.font = `700 28px ${SERIF}`; g.fillStyle = '#1e1309'; g.fillText(t.name.length > 22 ? t.name.slice(0, 21) + '…' : t.name, x, y);
    g.fillStyle = 'rgba(40,26,12,0.45)'; for (let k = 0; k < 4; k++) g.fillRect(x, y + 22 + k * 22, (w - 100) / 3 - 30 - (k === 3 ? 60 : 0), 6);
  });
  return c;
}
