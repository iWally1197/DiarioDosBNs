/* Diário dos BNs — Laboratório Antigo: telas desenhadas a cada quadro (fósforo verde, Nixie, auditório). */
import { makeCanvas } from './geometry.js';
import { SERIF, SANS, MONO } from './textures.js';

const fmt = (x, d = 1) => x.toFixed(d).replace('.', ',');

/* ---------- monitor do lançamento oblíquo ----------
   Desenho claro em cores: cada grandeza tem uma cor (trajetória âmbar, v vermelho-alaranjado, vₓ azul,
   vᵧ verde) e as anotações ficam fora do caminho do projétil. Tamanho lógico 720×508 (proporção da tela
   do monitor); "scale" multiplica a resolução para a versão nítida sobreposta à cena. */
const CRT = { bg0: '#0d1a15', bg1: '#07100c', grid: 'rgba(185,222,202,0.11)', axis: '#ece4cc', tick: '#bccdc2', note: '#f3ead2',
  path: '#ffb13d', plan: 'rgba(236,228,204,0.5)', ball: '#fff6dc', ring: '#ff8a3d', v: '#ff5a3f', vx: '#5fc4ff', vy: '#7fe38d' };
/* "v" com índice desenhado em fonte menor (ex.: v + x → vₓ); align: left | center | right */
function vsub(g, sub, x, y, size, color, align = 'left', suffix = '') {
  g.fillStyle = color; g.textBaseline = 'middle';
  g.font = `700 ${size}px ${SANS}`; const wv = g.measureText('v').width;
  g.font = `700 ${Math.round(size * 0.7)}px ${SANS}`; const ws = g.measureText(sub).width;
  g.font = `600 ${size}px ${SANS}`; const wt = suffix ? g.measureText(suffix).width : 0;
  const w = wv + ws + wt; let x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  g.textAlign = 'left'; g.font = `700 ${size}px ${SANS}`; g.fillText('v', x0, y);
  g.font = `700 ${Math.round(size * 0.7)}px ${SANS}`; if (sub) g.fillText(sub, x0 + wv, y + size * 0.3);
  if (suffix) { g.font = `600 ${size}px ${SANS}`; g.fillText(suffix, x0 + wv + ws, y); }
  return w;
}
function niceStep(span) { for (const st of [1, 2, 5, 10, 20, 50]) if (span / st <= 7) return st; return 100; }
export class LaunchSim {
  constructor(scale = 1, canvas = null) {
    this.W = 720; this.H = 508; this.s = scale;
    this.c = canvas || makeCanvas(1, 1); this.c.width = Math.round(this.W * scale); this.c.height = Math.round(this.H * scale);
    this.g = this.c.getContext('2d');
  }
  draw(time, P) {
    const g = this.g, W = this.W, H = this.H, gr = 9.8;
    g.setTransform(this.s, 0, 0, this.s, 0, 0); g.setLineDash([]); g.shadowBlur = 0;
    const th = P.angle * Math.PI / 180, v = P.speed, vx = v * Math.cos(th), vy0 = v * Math.sin(th);
    const tf = 2 * vy0 / gr, R = vx * tf, Hm = vy0 * vy0 / (2 * gr);
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, CRT.bg0); bg.addColorStop(1, CRT.bg1);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // cabeçalho: título e dados do lançamento
    g.fillStyle = 'rgba(255,255,255,0.045)'; g.fillRect(0, 0, W, 48);
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = CRT.note; g.font = `700 23px ${SANS}`;
    g.fillText('Lançamento oblíquo', 20, 25);
    g.textAlign = 'right'; g.font = `500 16px ${MONO}`; g.fillStyle = CRT.tick;
    const gw = g.measureText(`   θ = ${P.angle}°   g = 9,8 m/s²`).width;
    g.fillText(`   θ = ${P.angle}°   g = 9,8 m/s²`, W - 20, 25);
    g.textAlign = 'right'; g.fillText(`${fmt(v)} m/s`, W - 20 - gw, 25);
    const w0 = g.measureText(`${fmt(v)} m/s`).width; g.font = `500 16px ${MONO}`; g.fillText('= ', W - 20 - gw - w0, 25);
    vsub(g, '0', W - 20 - gw - w0 - g.measureText('= ').width - 2, 25, 16, CRT.tick, 'right');
    // área do gráfico
    const L = 64, Rt = 26, T = 84, B = 86;
    const X = Math.max(R * 1.1, 8), Y = Math.max(Hm * 1.3, 4);
    const sc = Math.min((W - L - Rt) / X, (H - T - B) / Y);
    const px = (x) => L + x * sc, py = (y) => H - B - y * sc;
    const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    const st = niceStep(Math.max(X, Y));
    g.strokeStyle = CRT.grid; g.lineWidth = 1;
    for (let x = st; px(x) <= W - Rt; x += st) line(px(x), py(0), px(x), T - 8);
    for (let y = st; py(y) >= T - 8; y += st) line(px(0), py(y), W - Rt, py(y));
    // eixos
    g.strokeStyle = CRT.axis; g.fillStyle = CRT.axis; g.lineWidth = 2.5;
    line(px(0), py(0), W - Rt + 4, py(0)); line(px(0), py(0), px(0), T - 16);
    tri(g, W - Rt + 12, py(0), 0, 11); tri(g, px(0), T - 24, -Math.PI / 2, 11);
    g.font = `500 16px ${MONO}`; g.fillStyle = CRT.tick;
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (let x = st; px(x) <= W - Rt - 6; x += st) g.fillText(String(x), px(x), py(0) + 7);
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let y = st; py(y) >= T - 2; y += st) g.fillText(String(y), px(0) - 9, py(y));
    g.fillText('0', px(0) - 9, py(0) + 12);
    g.textAlign = 'left'; g.fillText('y (m)', px(0) + 12, T - 22);
    g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('x (m)', W - Rt, py(0) + 48);
    // trajetória prevista
    g.setLineDash([7, 7]); g.strokeStyle = CRT.plan; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= 64; i++) { const t = tf * i / 64; const x = vx * t, y = vy0 * t - gr * t * t / 2; i ? g.lineTo(px(x), py(y)) : g.moveTo(px(x), py(y)); }
    g.stroke(); g.setLineDash([]);
    // altura máxima e alcance
    g.strokeStyle = 'rgba(243,234,210,0.55)'; g.lineWidth = 1.5; g.setLineDash([4, 5]);
    line(px(0), py(Hm), px(R / 2), py(Hm)); line(px(R / 2), py(Hm), px(R / 2), py(0)); g.setLineDash([]);
    g.font = `600 18px ${SANS}`; g.fillStyle = CRT.note; g.textBaseline = 'bottom';
    // rótulo junto ao eixo y, acima da linha tracejada: longe do projétil quando ele passa pelo topo
    g.textAlign = 'left'; g.fillText(`altura máx. ${fmt(Hm)} m`, px(0) + 10, py(Hm) - 6);
    const yb = py(0) + 40;
    g.strokeStyle = CRT.note; g.lineWidth = 1.5; line(px(0), yb, px(R), yb); line(px(0), yb - 6, px(0), yb + 6); line(px(R), yb - 6, px(R), yb + 6);
    g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(`alcance ${fmt(R)} m`, px(R / 2), yb + 8);
    // ângulo de lançamento
    g.strokeStyle = CRT.note; g.lineWidth = 2; g.beginPath(); g.arc(px(0), py(0), 44, -th, 0); g.stroke();
    g.font = `600 17px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(`θ = ${P.angle}°`, px(0) + 54 * Math.cos(th / 2), py(0) - 54 * Math.sin(th / 2));
    // instante atual (o lançamento se repete depois de pousar)
    const cycle = tf + 1.6; const tc = Math.min(tf, ((time - (P.launchT0 || 0)) % cycle + cycle) % cycle);
    const bx = px(vx * tc), by = py(vy0 * tc - gr * tc * tc / 2), vyy = vy0 - gr * tc;
    // caminho percorrido
    g.strokeStyle = CRT.path; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i <= 48; i++) { const t = tc * i / 48; const xx = px(vx * t), yy = py(vy0 * t - gr * t * t / 2); i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
    g.stroke(); g.lineCap = 'butt';
    // vetores: o vetor inicial sempre mede 118 px; as componentes mostram vₓ constante e vᵧ mudando
    const landed = tc >= tf - 1e-6;
    const k = 118 / v;
    const arrow = (dx, dy, col, w, dash) => {
      if (Math.hypot(dx, dy) < 3) return;
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = w; if (dash) g.setLineDash([6, 4]);
      line(bx, by, bx + dx, by + dy); g.setLineDash([]); tri(g, bx + dx, by + dy, Math.atan2(dy, dx), w > 3 ? 13 : 11);
    };
    const ax = vx * k, ay = -vyy * k;
    if (!landed) {
      g.strokeStyle = 'rgba(243,234,210,0.35)'; g.lineWidth = 1; g.setLineDash([2, 4]);
      line(bx + ax, by, bx + ax, by + ay); line(bx, by + ay, bx + ax, by + ay); g.setLineDash([]);
      arrow(ax, 0, CRT.vx, 3.5, false); arrow(0, ay, CRT.vy, 3.5, false); arrow(ax, ay, CRT.v, 5, false);
      vsub(g, 'x', bx + ax / 2, by + (ay < 0 ? 18 : -18), 18, CRT.vx, 'center', ` ${fmt(vx)}`);
      if (Math.abs(ay) > 22) vsub(g, 'y', bx - 10, by + ay / 2, 18, CRT.vy, 'right', ` ${fmt(vyy)}`);
      vsub(g, '', bx + ax + 10, by + ay - 6, 19, CRT.v, 'left');
    }
    // projétil
    g.shadowColor = 'rgba(255,170,80,0.9)'; g.shadowBlur = 14; g.fillStyle = CRT.ball; g.beginPath(); g.arc(bx, by, 9.5, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0; g.strokeStyle = CRT.ring; g.lineWidth = 3; g.stroke();
    // legenda
    const lx = W - Rt - 186, ly = T - 2;
    g.fillStyle = 'rgba(4,10,8,0.62)'; g.fillRect(lx - 10, ly - 6, 190, 98);
    const item = (i, col, sub, label, dash) => {
      const y = ly + 10 + i * 22; g.strokeStyle = col; g.lineWidth = 3.5; if (dash) g.setLineDash([6, 5]); line(lx, y, lx + 26, y); g.setLineDash([]);
      let x = lx + 36; if (sub !== null) x += vsub(g, sub, x, y, 15, CRT.note) + 6;
      g.fillStyle = CRT.note; g.font = `500 15px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(label, x, y);
    };
    item(0, CRT.v, '', 'velocidade'); item(1, CRT.vx, 'x', 'horizontal (m/s)'); item(2, CRT.vy, 'y', 'vertical (m/s)'); item(3, CRT.plan, null, 'trajetória prevista', true);
    // vidro do monitor: brilho suave no canto e bordas escurecidas
    if (this.s > 1) {
      const r = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.72); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,0.38)');
      g.fillStyle = r; g.fillRect(0, 0, W, H);
      const s2 = g.createLinearGradient(0, 0, W * 0.5, H * 0.5); s2.addColorStop(0, 'rgba(255,255,255,0.06)'); s2.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = s2; g.fillRect(0, 0, W, H);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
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
    g.fillStyle = 'rgba(7,5,4,0.88)'; g.fillRect(cx - 390, cy - 80, 780, 160);
    g.fillStyle = '#f3e3c2'; g.textAlign = 'center'; g.font = `600 42px ${SERIF}`; g.fillText('Nenhuma transmissão no momento', cx, cy - 24);
    g.font = `400 30px ${SANS}`; g.fillStyle = '#e2d3b3'; g.fillText('A próxima transmissão aparecerá nesta tela.', cx, cy + 30);
    g.textAlign = 'left';
  }
  g.strokeStyle = 'rgba(210,164,87,0.5)'; g.strokeRect(px, py, pw, ph);
  // programação
  const lx = 1010; g.fillStyle = '#e0b462'; g.font = `700 30px ${SANS}`; g.fillText('PROGRAMAÇÃO DO AUDITÓRIO', lx, 205);
  const items = [['Transmissões científicas', 'antena'], ['Aulas ao vivo', 'quadro'], ['Apresentações de experimentos', 'frasco'], ['Palestras', 'tribuna'], ['Eventos educacionais', 'estrela'], ['Encontros da comunidade', 'pessoas']];
  items.forEach(([t, ic], i) => {
    const y = 262 + i * 72;
    g.strokeStyle = 'rgba(210,164,87,0.3)'; g.strokeRect(lx, y - 30, 530, 60);
    icon(g, ic, lx + 34, y);
    g.fillStyle = '#f6ead0'; let fs = 32; g.font = `600 ${fs}px ${SANS}`;
    while (g.measureText(t).width > 445 && fs > 22) { fs -= 1; g.font = `600 ${fs}px ${SANS}`; }
    g.fillText(t, lx + 72, y + 2);
  });
  // botão
  const bx = 60, by = 740, bw = 900, bh = 100;
  const bg = g.createLinearGradient(0, by, 0, by + bh); bg.addColorStop(0, '#e2b86a'); bg.addColorStop(1, '#9c7130');
  g.fillStyle = bg; g.fillRect(bx, by, bw, bh); g.strokeStyle = '#f6dc9a'; g.lineWidth = 3; g.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);
  g.fillStyle = '#1d1207'; g.font = `700 44px ${SANS}`; g.textAlign = 'center'; g.fillText('ENTRAR NO AO VIVO  →', bx + bw / 2, by + bh / 2 + 2); g.textAlign = 'left';
  g.fillStyle = '#d4bd92'; g.font = `500 27px ${SANS}`; g.fillText(on ? 'A transmissão está no ar agora.' : 'Aviso aqui quando começar.', lx, 740 + 30);
  g.fillText('Diário dos BNs · auditório', lx, 740 + 70);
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
