/* Diário dos BNs — Laboratório Antigo: telas desenhadas a cada quadro (fósforo verde, Nixie, auditório). */
import { makeCanvas } from './geometry.js';
import { SERIF, SANS, MONO } from './textures.js';

const fmt = (x, d = 1) => x.toFixed(d).replace('.', ',');

/* ---------- monitor do lançamento oblíquo ---------- */
export class LaunchSim {
  constructor(w = 640, h = 480) { this.c = makeCanvas(w, h); this.g = this.c.getContext('2d'); this.w = w; this.h = h; }
  draw(time, P) {
    const g = this.g, W = this.w, H = this.h, gr = 9.8;
    const th = P.angle * Math.PI / 180, v = P.speed, vx = v * Math.cos(th), vy0 = v * Math.sin(th);
    const tf = 2 * vy0 / gr, R = vx * tf, Hm = vy0 * vy0 / (2 * gr);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const L = 64, B = 62, Rt = 26, Tp = 74;
    const X = Math.max(R * 1.12, 8), Y = Math.max(Hm * 1.3, 4);
    const s = Math.min((W - L - Rt) / X, (H - B - Tp) / Y);
    const px = (x) => L + x * s, py = (y) => H - B - y * s;
    // grade
    const stepM = X > 30 ? 10 : X > 14 ? 5 : 2;
    g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 1;
    for (let x = 0; x <= X + 0.01; x += stepM) { g.beginPath(); g.moveTo(px(x), py(0)); g.lineTo(px(x), Tp - 10); g.stroke(); }
    for (let y = 0; y <= (H - B - Tp + 10) / s; y += stepM) { g.beginPath(); g.moveTo(px(0), py(y)); g.lineTo(W - Rt + 6, py(y)); g.stroke(); }
    // eixos
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.fillStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(px(0), Tp - 18); g.lineTo(px(0), py(0)); g.lineTo(W - Rt + 12, py(0)); g.stroke();
    tri(g, W - Rt + 16, py(0), 0); tri(g, px(0), Tp - 22, -Math.PI / 2);
    g.font = `500 15px ${MONO}`; g.textAlign = 'center';
    for (let x = stepM; x <= X + 0.01; x += stepM) g.fillText(String(x), px(x), py(0) + 20);
    g.textAlign = 'right';
    for (let y = stepM; y <= (H - B - Tp) / s; y += stepM) g.fillText(String(y), px(0) - 8, py(y) + 5);
    g.textAlign = 'left'; g.fillText('x (m)', W - 70, py(0) + 40); g.fillText('y (m)', 10, Tp - 26);
    // trajetória prevista (tracejada)
    g.setLineDash([6, 7]); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5; g.beginPath();
    for (let i = 0; i <= 60; i++) { const t = tf * i / 60; const x = vx * t, y = vy0 * t - gr * t * t / 2; i ? g.lineTo(px(x), py(y)) : g.moveTo(px(x), py(y)); }
    g.stroke(); g.setLineDash([]);
    // tempo da animação (reinicia após pousar)
    const cycle = tf + 1.6; const tc = Math.min(tf, ((time - (P.launchT0 || 0)) % cycle + cycle) % cycle);
    const x = vx * tc, y = vy0 * tc - gr * tc * tc / 2, vyy = vy0 - gr * tc;
    // altura máxima e alcance
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(px(0), py(Hm)); g.lineTo(px(R / 2), py(Hm)); g.lineTo(px(R / 2), py(0)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#fff'; g.font = `600 16px ${MONO}`; g.textAlign = 'left';
    g.fillText(`H máx = ${fmt(Hm)} m`, px(0) + 8, py(Hm) - 8);
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(px(0), py(0) + 34); g.lineTo(px(R), py(0) + 34); g.moveTo(px(0), py(0) + 28); g.lineTo(px(0), py(0) + 40); g.moveTo(px(R), py(0) + 28); g.lineTo(px(R), py(0) + 40); g.stroke();
    g.textAlign = 'center'; g.fillText(`alcance = ${fmt(R)} m`, px(R / 2), py(0) + 54);
    // rastro percorrido
    g.shadowColor = '#fff'; g.shadowBlur = 8; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath();
    for (let i = 0; i <= 50; i++) { const t = tc * i / 50; const xx = vx * t, yy = vy0 * t - gr * t * t / 2; i ? g.lineTo(px(xx), py(yy)) : g.moveTo(px(xx), py(yy)); }
    g.stroke();
    // ângulo de lançamento
    g.lineWidth = 2; g.beginPath(); g.arc(px(0), py(0), 46, -th, 0); g.stroke();
    g.shadowBlur = 0; g.font = `italic 600 18px ${SERIF}`; g.textAlign = 'left'; g.fillText(`θ = ${P.angle}°`, px(0) + 52, py(0) - 12);
    // vetores: v, vx, vy
    const k = 0.11 * s * Math.max(0.6, 12 / v);
    const arrow = (x0, y0, dx, dy, w, label, dash) => {
      if (Math.hypot(dx, dy) < 2) return;
      g.lineWidth = w; if (dash) g.setLineDash([5, 4]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + dx, y0 + dy); g.stroke(); g.setLineDash([]);
      tri(g, x0 + dx, y0 + dy, Math.atan2(dy, dx), w > 2 ? 11 : 8);
      if (label) { g.font = `italic 600 17px ${SERIF}`; g.fillText(label, x0 + dx + 8, y0 + dy - 6); }
    };
    const bx = px(x), by = py(y);
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.fillStyle = 'rgba(255,255,255,0.75)';
    arrow(bx, by, vx * k, 0, 2, 'vₓ', true);
    arrow(bx, by, 0, -vyy * k, 2, 'vᵧ', true);
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; arrow(bx, by, vx * k, -vyy * k, 3.5, 'v');
    // projétil
    g.shadowBlur = 16; g.beginPath(); g.arc(bx, by, 8, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
    // leituras
    g.font = `600 17px ${MONO}`; g.textAlign = 'left'; g.fillStyle = '#fff';
    g.fillText(`θ  ${String(P.angle).padStart(2, ' ')}°`, 18, 28); g.fillText(`v₀ ${fmt(v)} m/s`, 18, 50);
    g.fillText(`t  ${fmt(tc, 2)} s`, 190, 28); g.fillText(`vₓ ${fmt(vx)}  vᵧ ${fmt(vyy)}`, 190, 50);
    g.textAlign = 'right'; g.font = `700 18px ${MONO}`; g.fillText('LANÇAMENTO OBLÍQUO', W - 18, 28);
    g.font = `500 13px ${MONO}`; g.fillText('g = 9,8 m/s²', W - 18, 50);
    return this.c;
  }
}
function tri(g, x, y, a, s = 10) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.lineTo(-s, -s * 0.5); g.lineTo(-s, s * 0.5); g.closePath(); g.fill(); g.restore(); }

/* ---------- osciloscópio: figura de Lissajous ---------- */
export class Scope {
  constructor(n = 256) { this.c = makeCanvas(n, n); this.g = this.c.getContext('2d'); this.n = n; }
  draw(t) {
    const g = this.g, n = this.n;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, n, n);
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
    for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(i * n / 8, 0); g.lineTo(i * n / 8, n); g.moveTo(0, i * n / 8); g.lineTo(n, i * n / 8); g.stroke(); }
    g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.shadowColor = '#fff'; g.shadowBlur = 6; g.beginPath();
    for (let i = 0; i <= 240; i++) { const a = i / 240 * Math.PI * 2; const x = n / 2 + Math.sin(3 * a + t * 0.7) * n * 0.38, y = n / 2 + Math.sin(2 * a) * n * 0.38; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); g.shadowBlur = 0;
    return this.c;
  }
}

/* ---------- atlas das válvulas Nixie: 0–9 acesos (R), brilho (G) e malha/catodos apagados (B) na célula 10 ---------- */
export function nixieAtlas() {
  const cw = 128, ch = 192, c = makeCanvas(cw * 11, ch), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, ch);
  const digit = (d, x0, color, lw, blur) => {
    g.save(); g.translate(x0 + cw / 2, ch / 2 + 6); g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
    if (blur) g.filter = `blur(${blur}px)`;
    g.font = `300 150px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(String(d), 0, 0);
    g.restore();
  };
  g.globalCompositeOperation = 'lighter';
  for (let d = 0; d < 10; d++) { digit(d, d * cw, 'rgb(0,255,0)', 9, 9); digit(d, d * cw, 'rgb(255,0,0)', 4, 0); }
  // célula 10: catodos apagados empilhados e a malha hexagonal
  for (let d = 0; d < 10; d++) digit(d, 10 * cw, 'rgba(0,0,120,1)', 2.5, 0);
  g.strokeStyle = 'rgba(0,0,140,1)'; g.lineWidth = 1;
  for (let y = 0; y < ch; y += 10) for (let x = 0; x < cw; x += 12) { g.beginPath(); g.arc(10 * cw + x + (y / 10 % 2) * 6, y, 5, 0, Math.PI * 2); g.stroke(); }
  return c;
}

/* ---------- tela do auditório: programação e estado da transmissão ---------- */
export function drawLiveScreen(c, live, now = new Date()) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  g.fillStyle = '#070504'; g.fillRect(0, 0, W, H);
  const vg = g.createRadialGradient(W * 0.4, H * 0.45, 50, W * 0.5, H * 0.5, W * 0.75); vg.addColorStop(0, 'rgba(70,45,20,0.35)'); vg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  const on = Boolean(live?.enabled);
  // cabeçalho
  g.fillStyle = on ? '#ff4a2a' : '#5a2a20'; g.beginPath(); g.arc(78, 86, 20, 0, Math.PI * 2); g.fill();
  if (on) { g.strokeStyle = 'rgba(255,74,42,0.5)'; g.lineWidth = 6; g.beginPath(); g.arc(78, 86, 32, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = '#f3e3c2'; g.font = `700 64px ${SERIF}`; g.textBaseline = 'middle'; g.fillText('AO VIVO', 118, 88);
  g.font = `500 26px ${MONO}`; g.fillStyle = on ? '#ff8a6a' : '#b89a6a'; g.fillText(on ? '● NO AR AGORA' : '○ FORA DO AR', 430, 90);
  g.textAlign = 'right'; g.fillStyle = '#b89a6a'; g.fillText(now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), W - 70, 90); g.textAlign = 'left';
  g.strokeStyle = 'rgba(210,164,87,0.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(60, 150); g.lineTo(W - 60, 150); g.stroke();
  // área principal (onde o vídeo aparece quando há transmissão)
  const px = 60, py = 185, pw = 900, ph = 506;
  g.fillStyle = '#000'; g.fillRect(px, py, pw, ph);
  if (on) {
    g.fillStyle = '#1a0d08'; g.fillRect(px, py, pw, ph);
    g.fillStyle = '#f3e3c2'; g.font = `600 40px ${SERIF}`; wrap(g, live.title || 'Transmissão ao vivo', px + 40, py + 80, pw - 80, 48);
    g.font = `400 26px ${SANS}`; g.fillStyle = '#d8c7a4'; wrap(g, live.description || '', px + 40, py + 200, pw - 80, 34);
  } else { // cartão de teste antigo
    const cx = px + pw / 2, cy = py + ph / 2;
    const bars = ['#b8b0a0', '#b8a95a', '#5aa8a8', '#5a9a5a', '#9a5a9a', '#a85a5a', '#5a5aa8'];
    bars.forEach((col, i) => { g.fillStyle = col; g.globalAlpha = 0.35; g.fillRect(px + i * pw / 7, py, pw / 7 + 1, ph); });
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(px, py, pw, ph);
    g.strokeStyle = 'rgba(243,227,194,0.7)'; g.lineWidth = 3;
    for (const r of [220, 160, 100]) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(cx - 260, cy); g.lineTo(cx + 260, cy); g.moveTo(cx, cy - 240); g.lineTo(cx, cy + 240); g.stroke();
    g.fillStyle = 'rgba(7,5,4,0.85)'; g.fillRect(cx - 330, cy - 70, 660, 140);
    g.fillStyle = '#f3e3c2'; g.textAlign = 'center'; g.font = `600 36px ${SERIF}`; g.fillText('Nenhuma transmissão no momento', cx, cy - 22);
    g.font = `400 24px ${SANS}`; g.fillStyle = '#d8c7a4'; g.fillText('Quando houver uma transmissão, ela aparecerá nesta tela.', cx, cy + 26);
    g.textAlign = 'left';
  }
  g.strokeStyle = 'rgba(210,164,87,0.5)'; g.strokeRect(px, py, pw, ph);
  // programação
  const lx = 1010; g.fillStyle = '#d2a457'; g.font = `600 24px ${MONO}`; g.fillText('PROGRAMAÇÃO DO AUDITÓRIO', lx, 205);
  const items = [['Transmissões científicas', 'antena'], ['Aulas ao vivo', 'quadro'], ['Apresentações de experimentos', 'frasco'], ['Palestras', 'tribuna'], ['Eventos educacionais', 'estrela'], ['Encontros da comunidade', 'pessoas']];
  items.forEach(([t, ic], i) => {
    const y = 262 + i * 72;
    g.strokeStyle = 'rgba(210,164,87,0.3)'; g.strokeRect(lx, y - 30, 530, 60);
    icon(g, ic, lx + 34, y);
    g.fillStyle = '#f3e3c2'; g.font = `500 27px ${SANS}`; g.fillText(t, lx + 72, y + 2);
  });
  // botão
  const bx = 60, by = 740, bw = 900, bh = 100;
  const bg = g.createLinearGradient(0, by, 0, by + bh); bg.addColorStop(0, '#e2b86a'); bg.addColorStop(1, '#9c7130');
  g.fillStyle = bg; g.fillRect(bx, by, bw, bh); g.strokeStyle = '#f6dc9a'; g.lineWidth = 3; g.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);
  g.fillStyle = '#1d1207'; g.font = `700 44px ${SANS}`; g.textAlign = 'center'; g.fillText('ENTRAR NO AO VIVO  →', bx + bw / 2, by + bh / 2 + 2); g.textAlign = 'left';
  g.fillStyle = '#b89a6a'; g.font = `400 22px ${SANS}`; g.fillText(on ? 'A transmissão está acontecendo agora.' : 'Avisaremos aqui quando a próxima transmissão começar.', lx, 740 + 30);
  g.fillText('Diário dos BNs · auditório científico', lx, 740 + 66);
  return { player: [px / W, py / H, (px + pw) / W, (py + ph) / H], button: [bx / W, by / H, (bx + bw) / W, (by + bh) / H] };
}
function wrap(g, text, x, y, maxW, lh) { const words = String(text).split(/\s+/); let line = ''; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t; } if (line) g.fillText(line, x, y); }
function icon(g, kind, x, y) {
  g.save(); g.translate(x, y); g.strokeStyle = '#d2a457'; g.fillStyle = '#d2a457'; g.lineWidth = 2.5; g.beginPath();
  if (kind === 'antena') { g.moveTo(0, 16); g.lineTo(0, -6); g.arc(0, -10, 4, 0, Math.PI * 2); g.moveTo(-12, -16); g.arc(0, -10, 12, Math.PI * 1.15, Math.PI * 1.85); }
  else if (kind === 'quadro') { g.rect(-16, -12, 32, 22); g.moveTo(-8, 14); g.lineTo(-12, 20); g.moveTo(8, 14); g.lineTo(12, 20); }
  else if (kind === 'frasco') { g.moveTo(-5, -16); g.lineTo(-5, -4); g.lineTo(-15, 16); g.lineTo(15, 16); g.lineTo(5, -4); g.lineTo(5, -16); }
  else if (kind === 'tribuna') { g.moveTo(-12, 16); g.lineTo(-9, -2); g.lineTo(9, -2); g.lineTo(12, 16); g.closePath(); g.moveTo(0, -2); g.lineTo(0, -14); g.arc(0, -16, 3, 0, Math.PI * 2); }
  else if (kind === 'estrela') { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 7 : 16; i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }
  else { g.arc(-7, -6, 6, 0, Math.PI * 2); g.moveTo(13, -6); g.arc(7, -6, 6, 0, Math.PI * 2); g.moveTo(-17, 16); g.arc(-7, 16, 10, Math.PI, 0); g.moveTo(17, 16); g.arc(7, 16, 10, Math.PI, 0); }
  g.stroke(); g.restore();
}
