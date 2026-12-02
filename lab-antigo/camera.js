/* Diário dos BNs — câmera guiada pela rolagem (compartilhada pelo laboratório antigo e pelo
   laboratório de Física). Cada chave tem um capítulo c e uma posição local u (0..1) e:
   - um alvo, uma direção (do alvo para a câmera) e a área que precisa caber na tela (fit, em metros); ou
   - uma posição e um alvo explícitos (passagens por portas e arcos).
   O enquadramento usa o espaço livre medido na página (layout): à direita do cartão no paisagem,
   entre o cabeçalho e o cartão no retrato. */
import { v3 } from '../cosmos/engine.js';
import { clamp, lerp } from './world.js';

export function keyCam(k, aspect, layout) {
  if (k.pos) return { pos: k.pos, tgt: k.tgt, fov: k.fov };
  const land = aspect >= 1.15, mobile = innerWidth < 760;
  if (k.portrait && !(land && !mobile)) k = { ...k, ...k.portrait }; // enquadramento próprio para tela em pé
  // com cartão de texto, o assunto ocupa o espaço livre (à direita do cartão no paisagem, entre o
  // cabeçalho e o cartão no retrato); sem cartão, só se desconta o cabeçalho
  const side = k.card && k.card !== 'wide' && land && !mobile;
  const band = side || !k.card ? [layout.top, 1] : [layout.top, k.card === 'wide' && land && !mobile ? layout.wideBottom : layout.bottom];
  const rail = side && k.rail ? layout.rail || 0 : 0;
  const fw = side ? k.fit[0] / (1 - layout.side - rail) : k.fit[0], fh = k.fit[1] / (band[1] - band[0]);
  let fov = k.fov * Math.PI / 180;
  const need = (f) => { const th = Math.tan(f / 2); return Math.max(fh / 2 / th, fw / 2 / (th * aspect)) * 1.06; };
  let d = need(fov);
  while (d > k.max && fov < 1.35) { fov += 0.02; d = need(fov); }
  d = Math.min(Math.max(d, k.min || 0), k.max);
  const l = Math.hypot(...k.dir); const dir = k.dir.map((x) => x / l);
  let pos = v3.add(k.tgt, v3.scale(dir, d)), tgt = k.tgt;
  {
    const fwd = v3.scale(dir, -1), right = v3.norm(v3.cross(fwd, [0, 1, 0])), up = v3.cross(right, fwd);
    const th = Math.tan(fov / 2);
    // o assunto vai para o centro da faixa livre: na vertical a câmera só inclina (mover a câmera
    // podia levá-la para baixo do chão no celular); na horizontal ela desliza para o lado do cartão
    tgt = v3.add(tgt, v3.scale(up, d * th * ((band[0] + band[1]) - 1)));
    if (side) { const off = v3.scale(right, -d * th * aspect * (layout.side - rail)); pos = v3.add(pos, off); tgt = v3.add(tgt, off); }
  }
  return { pos, tgt, fov: fov * 180 / Math.PI };
}

/* Hermite com tangentes proporcionais aos trechos: duas chaves iguais = câmera parada (sem "escorregar") */
export function catmull(p0, p1, p2, p3, t) {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const l01 = d(p0, p1), l12 = d(p1, p2), l23 = d(p2, p3);
  const k1 = l12 / Math.max(1e-6, l01 + l12), k2 = l12 / Math.max(1e-6, l12 + l23);
  const t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
  return [0, 1, 2].map((i) => h00 * p1[i] + h10 * (p2[i] - p0[i]) * k1 + h01 * p2[i] + h11 * (p3[i] - p1[i]) * k2);
}

/* posição da câmera no progresso p, a partir das chaves já resolvidas ({ p, pos, tgt, fov }) */
export function sampleKeys(K, p) {
  const i = K.findIndex((k) => k.p >= p);
  if (i <= 0) return i === 0 ? K[0] : K[K.length - 1];
  const a = K[i - 1], b = K[i], t = clamp((p - a.p) / Math.max(1e-6, b.p - a.p), 0, 1);
  const e = t * t * (3 - 2 * t) * 0.5 + t * 0.5;
  const k0 = K[Math.max(0, i - 2)], k3 = K[Math.min(K.length - 1, i + 1)];
  return { pos: catmull(k0.pos, a.pos, b.pos, k3.pos, e), tgt: catmull(k0.tgt, a.tgt, b.tgt, k3.tgt, e), fov: lerp(a.fov, b.fov, e) };
}

/* espaço livre da tela, medido na página (cartões, barra de botões e trilho de partes) */
export function measureLayout(layout, $, $$) {
  const cards = $$('.ol-card:not(.ol-card--ghost)');
  const normal = cards.find((c) => !c.classList.contains('ol-card--wide')), wide = cards.find((c) => c.classList.contains('ol-card--wide'));
  if (normal) {
    const r = normal.getBoundingClientRect();
    layout.side = clamp((r.left + r.width + 14) / innerWidth, 0.16, 0.5);
    const mh = parseFloat(getComputedStyle(normal).maxHeight);
    if (Number.isFinite(mh)) layout.bottom = clamp(1 - mh / innerHeight - 0.03, 0.4, 0.75);
  }
  if (wide) layout.wideBottom = clamp(1 - (wide.scrollHeight + 24) / innerHeight, 0.35, 0.8);
  const dock = $('.ol-dock'); layout.top = dock ? clamp((dock.getBoundingClientRect().bottom + 6) / innerHeight, 0.06, 0.22) : 0.13;
  // trilho de partes à direita: as paradas marcadas com rail: true deixam esse espaço livre
  const rail = $('.ol-rail')?.getBoundingClientRect();
  layout.rail = rail && rail.width ? clamp((innerWidth - rail.left + 10) / innerWidth, 0, 0.12) : 0;
  return layout;
}
