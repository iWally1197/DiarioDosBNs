/* Diário dos BNs — cursor, toque e objetos clicáveis da cena 3D (compartilhado pelo laboratório antigo
   e pelo laboratório de Física). Com o mouse, o clique acontece ao apertar o botão. No toque, o objeto
   só é acionado se o dedo sair sem arrastar: deslizar por cima de um objeto é rolar a página. */
import { v3 } from '../cosmos/engine.js';

export function createPointer({ canvas, tooltip, getWorld, getCam, showLabels = () => false }) {
  const st = { hovered: null, dragging: null, mouse: [0, 0] };
  let tapHit = null;
  const ndc = (e) => [(e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1];
  const sphereHit = (ray, c, r) => { const oc = v3.sub(ray.origin, c); const b = v3.dot(oc, ray.dir), cc = v3.dot(oc, oc) - r * r; const h = b * b - cc; if (h < 0) return -1; const t = -b - Math.sqrt(h); return t > 0 ? t : -1; };
  function pickAt(e) {
    const world = getWorld(), cam = getCam();
    if (!world) return null;
    const ray = cam.ray(...ndc(e)); const vis = world.visibleZones(cam.position);
    let best = null, bt = Infinity;
    for (const p of world.picks) {
      if (!vis.set.has(p.zone) || (p.enabled && !p.enabled())) continue;
      const t = p.hit ? p.hit(ray) : sphereHit(ray, typeof p.center === 'function' ? p.center() : p.center, p.radius);
      if (t >= 0 && t < bt) { bt = t; best = p; }
    }
    return best;
  }
  function move(e) {
    st.mouse = ndc(e);
    if (st.dragging) { st.dragging.drag?.(e.movementX || 0, e.movementY || 0); return; }
    if (e.pointerType !== 'mouse' || !getWorld()) return;
    const hit = e.target === canvas ? pickAt(e) : null;
    if (hit !== st.hovered) { st.hovered = hit; canvas.style.cursor = hit ? (hit.drag ? 'grab' : 'pointer') : ''; }
    if (tooltip) {
      const show = Boolean(hit && (showLabels() || hit.alwaysLabel) && hit.label);
      tooltip.hidden = !show;
      if (show) { tooltip.textContent = hit.label; tooltip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`; }
    }
  }
  function down(e) {
    if (e.target !== canvas) return;
    const hit = pickAt(e);
    if (hit?.drag) { st.dragging = hit; canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; e.preventDefault(); }
    else if (hit?.click) {
      if (e.pointerType === 'mouse') hit.click();
      else tapHit = { hit, id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    }
  }
  function up(e) {
    if (st.dragging) { st.dragging = null; canvas.style.cursor = st.hovered ? 'grab' : ''; }
    const tap = tapHit; tapHit = null;
    if (tap && e?.type === 'pointerup' && e.pointerId === tap.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12 && performance.now() - tap.t < 700) tap.hit.click();
  }
  function bind() {
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', down);
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  return { st, pickAt, move, down, up, bind };
}
