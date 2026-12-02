/* Diário dos BNs — rótulos presos às estações 3D dos laboratórios virtuais: texto nítido em HTML, sempre
   legível; clicar no rótulo ou no objeto abre direto o laboratório. Para teclado e leitores de tela, os
   mesmos links estão nos cartões e na central, por isso os rótulos ficam fora da ordem de tabulação.
   O tamanho (normal, compacto ou compacto em duas alturas alternadas) é escolhido pelas larguras medidas
   e pelas posições finais, para nunca se sobreporem. */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function createLabTags({ host, stations, labs, onOpen, onHover, railSelector = '.ol-rail' }) {
  if (!host || !stations?.length) return null;
  const byId = new Map((labs || []).map((l) => [l.id, l]));
  const box = document.createElement('div'); box.className = 'ol-lab-tags'; box.setAttribute('aria-hidden', 'true');
  const items = stations.map((st, i) => {
    const lab = byId.get(st.id), a = document.createElement('a');
    a.className = 'ol-lab-tag'; a.href = lab.url; a.tabIndex = -1; a.dataset.lab = st.id; a.style.visibility = 'hidden';
    const b = document.createElement('b'); b.textContent = lab.short;
    const sp = document.createElement('span'); sp.textContent = 'Abrir';
    a.append(b, sp);
    a.addEventListener('pointerenter', () => onHover?.(st.id));
    a.addEventListener('pointerleave', () => onHover?.(null));
    a.addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); onOpen?.(lab, st); });
    box.append(a);
    return { a, st, i, on: false, hot: false, x: 0, y: 0, w: 0, wFull: 0, wCompact: 0, px: 0 };
  });
  host.append(box);
  const T = { box, items, shown: false, mode: null, edge: 0, widths: false };
  document.fonts?.ready?.then(() => { T.widths = false; });

  function update({ cam, show, hovered }) {
    if (show !== T.shown) { T.shown = show; box.classList.toggle('is-on', show); }
    if (!show) return;
    const W = innerWidth, H = innerHeight;
    // larguras dos rótulos nos dois tamanhos (medidas uma vez e de novo após redimensionar)
    if (!T.widths) {
      const keep = T.mode || '';
      box.classList.remove('is-compact', 'is-stagger'); items.forEach((it) => { it.wFull = it.a.offsetWidth; });
      box.classList.add('is-compact'); items.forEach((it) => { it.wCompact = it.a.offsetWidth; });
      box.classList.remove('is-compact'); if (keep) box.classList.add(...keep.split(' '));
      T.widths = true;
    }
    if (!T.edge) { const r = document.querySelector(railSelector)?.getBoundingClientRect(); T.edge = r && r.width ? r.left - 4 : W - 6; }
    const edge = T.edge, vis = [];
    for (const it of items) {
      const p = cam.project(it.st.anchor);
      it.x = (p.x * 0.5 + 0.5) * W; it.y = (0.5 - p.y * 0.5) * H;
      // estação na tela: rótulo visível; estação saindo de quadro ou atrás do trilho de partes: some
      // (margens diferentes para mostrar e esconder evitam o pisca-pisca na borda)
      const m = it.on ? 4 : 14, on = !p.behind && it.y > 64 && it.y < H - 8 && it.x > m && it.x < edge - m;
      if (on !== it.on) { it.on = on; it.a.style.visibility = on ? '' : 'hidden'; }
      if (on) vis.push(it);
    }
    // ordem na tela (da esquerda para a direita) para medir a distância entre vizinhos
    vis.sort((a, b) => a.x - b.x);
    const cxOf = (it, w) => clamp(it.x, w / 2 + 4, edge - w / 2);
    const fits = (key, pad) => vis.every((it, i) => i === 0 || cxOf(it, it[key]) - cxOf(vis[i - 1], vis[i - 1][key]) >= (it[key] + vis[i - 1][key]) / 2 + pad);
    const mode = fits('wFull', 12) ? '' : fits('wCompact', 8) ? 'is-compact' : 'is-compact is-stagger';
    if (mode !== T.mode) {
      box.classList.remove('is-compact', 'is-stagger'); if (mode) box.classList.add(...mode.split(' '));
      T.mode = mode;
    }
    // em duas alturas, a alternância segue a ordem na tela
    vis.forEach((it, i) => it.a.classList.toggle('is-up', mode.includes('is-stagger') && i % 2 === 1));
    for (const it of items) {
      it.w = mode ? it.wCompact : it.wFull;
      if (it.on) {
        const cx = cxOf(it, it.w), px = Math.round(clamp(it.x - cx, 8 - it.w / 2, it.w / 2 - 8));
        if (px !== it.px) { it.px = px; it.a.style.setProperty('--px', px + 'px'); }
        it.a.style.transform = `translate(${cx.toFixed(1)}px, ${it.y.toFixed(1)}px)`;
      }
      const hot = hovered === 'lab-' + it.st.id;
      if (hot !== it.hot) { it.hot = hot; it.a.classList.toggle('is-hot', hot); }
    }
  }
  return {
    update,
    resize() { T.edge = 0; T.widths = false; },
    get state() {
      return { shown: T.shown, mode: T.mode, tags: items.map((it) => { const r = it.a.getBoundingClientRect(); return { id: it.st.id, href: it.a.getAttribute('href'), on: it.on, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) }; }) };
    }
  };
}
