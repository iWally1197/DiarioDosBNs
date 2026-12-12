/* Diário dos BNs — Construção Molecular 3D: fórmula estrutural 2D (SVG) de uma estrutura da bancada.
   A molécula é projetada no plano que melhor a contém (análise de componentes principais). Ligações que
   saem do plano aparecem como cunha (para a frente) ou tracejado (para trás); pares isolados como dois pontos. */
import { byZ, corHex } from '../quimica/dados.js?v=construcao-20261211-1';
import { supCarga } from '../quimica/biblioteca.js?v=construcao-20261211-1';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function eixos(P) {
  const n = P.length;
  const c = P.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]);
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of P) { const d = sub(p, c); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += d[i] * d[j]; }
  const mul = (v) => [0, 1, 2].map((i) => C[i][0] * v[0] + C[i][1] * v[1] + C[i][2] * v[2]);
  let e1 = [1, 0.31, 0.17];
  for (let k = 0; k < 40; k++) e1 = norm(mul(e1));
  let e2 = norm(cross(e1, [0.13, 1, 0.07]));
  for (let k = 0; k < 40; k++) { const m = mul(e2); e2 = norm(sub(m, e1.map((x) => x * dot(m, e1)))); }
  if (!isFinite(e1[0]) || Math.hypot(...e1) < 0.5) e1 = [1, 0, 0];
  if (!isFinite(e2[0]) || Math.abs(dot(e1, e2)) > 0.5) e2 = norm(cross(e1, Math.abs(e1[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  return { c, e1, e2, e3: cross(e1, e2) };
}

/* opts.livres(id): domínios não ligantes (pares isolados); opts.info(id): {L, f}; opts.compacto: sem pares */
export function svgEstrutural(b, ids, opts = {}) {
  const at = ids.map((id) => b.atomo(id)).filter(Boolean);
  if (!at.length) return '';
  const W = opts.largura || 280, H = opts.altura || 190, pad = 26;
  const { c, e1, e2, e3 } = eixos(at.map((a) => a.p));
  const pr = new Map(at.map((a) => { const d = sub(a.p, c); return [a.id, { x: dot(d, e1), y: dot(d, e2), z: dot(d, e3) }]; }));
  if (at.length === 1) pr.set(at[0].id, { x: 0, y: 0, z: 0 });
  let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity;
  for (const q of pr.values()) { mnx = Math.min(mnx, q.x); mxx = Math.max(mxx, q.x); mny = Math.min(mny, q.y); mxy = Math.max(mxy, q.y); }
  const esc2 = Math.min(64, (W - 2 * pad) / Math.max(0.6, mxx - mnx), (H - 2 * pad) / Math.max(0.6, mxy - mny));
  const cx = (mnx + mxx) / 2, cy = (mny + mxy) / 2;
  const X = (q) => W / 2 + (q.x - cx) * esc2, Y = (q) => H / 2 - (q.y - cy) * esc2;
  const set = new Set(ids);
  const partes = [];
  const rotR = 9;
  for (const l of b.ligacoes.values()) {
    if (!set.has(l.a) || !set.has(l.b) || l.tipo !== 'covalente') continue;
    const qa = pr.get(l.a), qb = pr.get(l.b);
    let x1 = X(qa), y1 = Y(qa), x2 = X(qb), y2 = Y(qb);
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    x1 += ux * rotR; y1 += uy * rotR; x2 -= ux * rotR; y2 -= uy * rotR;
    const nx = -uy, ny = ux;
    const L3 = Math.hypot(...sub(b.atomo(l.b).p, b.atomo(l.a).p)) || 1;
    const dz = (qb.z - qa.z) / L3;
    if (l.ordem === 1 && Math.abs(dz) > 0.45 && !opts.compacto) {
      const [ax, ay, bx, by] = dz > 0 ? [x1, y1, x2, y2] : [x2, y2, x1, y1];
      const frente = (b.vizinhos(l.a, 'covalente').length >= b.vizinhos(l.b, 'covalente').length) === (dz > 0);
      if (frente) partes.push(`<path class="cm-e-cunha" d="M${ax.toFixed(1)} ${ay.toFixed(1)} L${(bx + nx * 3.6).toFixed(1)} ${(by + ny * 3.6).toFixed(1)} L${(bx - nx * 3.6).toFixed(1)} ${(by - ny * 3.6).toFixed(1)} Z"/>`);
      else {
        let d = '';
        for (let k = 1; k <= 6; k++) { const s = k / 6, w = 3.6 * s, px = ax + (bx - ax) * s, py = ay + (by - ay) * s; d += `M${(px + nx * w).toFixed(1)} ${(py + ny * w).toFixed(1)} L${(px - nx * w).toFixed(1)} ${(py - ny * w).toFixed(1)} `; }
        partes.push(`<path class="cm-e-hash" d="${d}"/>`);
      }
      continue;
    }
    const offs = l.ordem === 1 ? [0] : l.ordem === 2 ? [-2.4, 2.4] : [-3.6, 0, 3.6];
    for (const o of offs) partes.push(`<line class="cm-e-lig" x1="${(x1 + nx * o).toFixed(1)}" y1="${(y1 + ny * o).toFixed(1)}" x2="${(x2 + nx * o).toFixed(1)}" y2="${(y2 + ny * o).toFixed(1)}"/>`);
  }
  for (const a of at) {
    const q = pr.get(a.id), x = X(q), y = Y(q);
    const s = byZ(a.z).symbol;
    const info = opts.info?.(a.id);
    // pares isolados
    if (!opts.compacto && info?.L) {
      const doms = (opts.livres?.(a.id) || []).filter((d) => d.tipo === 'par');
      const usados = [];
      const vizAng = b.vizinhos(a.id, 'covalente').filter((n) => set.has(n.id)).map((n) => { const p2 = pr.get(n.id); return Math.atan2(-(p2.y - q.y), p2.x - q.x); });
      for (let k = 0; k < info.L; k++) {
        let ang;
        const d = doms[k];
        if (d && Math.hypot(dot(d.u, e1), dot(d.u, e2)) > 0.35) ang = Math.atan2(-dot(d.u, e2), dot(d.u, e1));
        else {
          // ângulo livre: o mais longe dos vizinhos e dos pares já postos
          let melhor = 0, md = -1;
          for (let t = 0; t < 16; t++) { const g = t / 16 * Math.PI * 2; const dmin = Math.min(Math.PI, ...[...vizAng, ...usados].map((h) => Math.abs(Math.atan2(Math.sin(g - h), Math.cos(g - h))))); if (dmin > md) { md = dmin; melhor = g; } }
          ang = melhor;
        }
        for (const h of usados) if (Math.abs(Math.atan2(Math.sin(ang - h), Math.cos(ang - h))) < 0.5) ang += 0.9;
        usados.push(ang);
        const r = 14, px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r, tx = -Math.sin(ang) * 3, ty = Math.cos(ang) * 3;
        partes.push(`<circle class="cm-e-par" cx="${(px + tx).toFixed(1)}" cy="${(py + ty).toFixed(1)}" r="1.7"/><circle class="cm-e-par" cx="${(px - tx).toFixed(1)}" cy="${(py - ty).toFixed(1)}" r="1.7"/>`);
      }
    }
    const carga = b.vizinhos(a.id, 'covalente').length ? (info?.f || 0) : a.carga;
    const ion = !b.vizinhos(a.id, 'covalente').length && a.carga;
    const cor = `#${corHex(a.z)}`;
    partes.push(`<text class="cm-e-at" x="${x.toFixed(1)}" y="${(y + 4.6).toFixed(1)}" style="--el:${cor}">${ion && a.carga < 0 ? '[' : ''}${esc(s)}${ion && a.carga < 0 ? ']' : ''}</text>`);
    if (carga) partes.push(`<text class="cm-e-carga" x="${(x + 9 + (ion && a.carga < 0 ? 4 : 0)).toFixed(1)}" y="${(y - 5).toFixed(1)}">${esc(supCarga(carga).replace(/[⁺⁻]/, (m) => (m === '⁺' ? '+' : '−')).replace(/[¹²³⁴⁵⁶⁷⁸⁹]/g, (m) => '¹²³⁴⁵⁶⁷⁸⁹'.indexOf(m) + 1 + ''))}</text>`);
  }
  return `<svg class="cm-estrutural" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.rotulo || 'Fórmula estrutural')}">${partes.join('')}</svg>`;
}
