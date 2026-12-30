/* Diário dos BNs — lente divergente: a cena em SVG (desenho, câmera e arraste). Não calcula óptica: recebe o resultado de
   resolver() e raiosNotaveis() e desenha. A ferramenta ativa (api.ferramenta) decide o que o arraste faz; o que está
   selecionado (e.sel) só ganha destaque. Mundo em cm, y para cima; a mesma escala nos dois eixos (os ângulos são os reais). */
import { MEIA_LENTE, LIMITES, reta, recortar, perfilLente, arredondar } from './optica.js?v=lente-20261229-1';
import { cm, num } from './formato.js?v=lente-20261229-1';

const NS = 'http://www.w3.org/2000/svg';
export function s(tag, at = {}, ...filhos) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(at)) if (v != null) e.setAttribute(k, v);
  e.append(...filhos.flat().filter((f) => f != null)); return e;
}
const por = (e, at) => { for (const k in at) { const v = typeof at[k] === 'number' ? Math.round(at[k] * 100) / 100 : at[k]; if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v); } };
const ver = (e, v) => { if (v) e.removeAttribute('display'); else e.setAttribute('display', 'none'); };
const txt = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const ZOOM = { min: 1.6, max: 60 };           // px por cm
const PASSOS = [1, 2, 5, 10, 20, 50, 100];
/* linhas de texto abaixo do eixo (px): cada tipo de rótulo tem a sua, para nunca se sobreporem */
const LINHA = { escala: 17, focos: 35, imagem: 55, p: 80, pl: 106, f: 132 };
const FUNDO = 144;

export function criarCena(svg, api) {
  const g = (cls, ...f) => s('g', { class: cls }, ...f);
  const grade = s('path', { class: 'ld-grade' }), gradeForte = s('path', { class: 'ld-grade ld-grade-f' });
  const eixo = s('line', { class: 'ld-eixo' }), marcas = s('path', { class: 'ld-marcas' }), escala = g('ld-escala');
  const plano = s('line', { class: 'ld-plano' }), corpoLente = s('path', { class: 'ld-lente' });
  const linha = (cls) => s('line', { class: cls });
  const raios = [1, 2, 3].map((n) => {
    const r = { n, a: linha(`ld-raio ld-c${n}`), b: linha(`ld-raio ld-c${n}`), tras: linha(`ld-pro ld-c${n}`), frente: linha(`ld-pro ld-mira ld-c${n}`), sa: s('path', { class: `ld-seta ld-c${n}`, d: 'M-6-5 6 0-6 5z' }), sb: s('path', { class: `ld-seta ld-c${n}`, d: 'M-6-5 6 0-6 5z' }) };
    r.selo = s('g', { class: `ld-selo ld-c${n}` }, s('circle', { r: 9 }), s('text', { y: 4 }, String(n)));
    r.pro = g('ld-pros', r.tras, r.frente); r.g = g('ld-raio-g', r.a, r.b, r.sa, r.sb, r.selo); return r;
  });
  const seta = (cls) => ({ haste: s('line', { class: `${cls}-h` }), ponta: s('path', { class: `${cls}-p` }) });
  const obj = seta('ld-obj'), img = seta('ld-img');
  const alvoCorpo = s('line', { class: 'ld-alvo ld-alvo-h', 'data-pega': 'corpo' }), alca = s('circle', { class: 'ld-alca', r: 7 }), alvoPonta = s('circle', { class: 'ld-alvo', r: 22, 'data-pega': 'ponta' });
  const alcaBase = s('rect', { class: 'ld-alca-b', width: 14, height: 6, rx: 2 }), alvoBase = s('circle', { class: 'ld-alvo ld-alvo-base', r: 13, 'data-pega': 'base' });
  const comp = s('path', { class: 'ld-comp' });
  const rotObj = s('text', { class: 'ld-rot ld-rot-obj' }), rotImg = s('text', { class: 'ld-rot ld-rot-img' }), guiaImg = s('line', { class: 'ld-guia' });
  const pega = (cls, rotulo, ...f) => s('g', { class: `ld-pega ${cls}`, tabindex: '0', role: 'slider', 'aria-label': rotulo }, ...f);
  const gObj = pega('ld-objeto', 'Objeto: setas para os lados mudam a distância; para cima e para baixo, a altura', obj.haste, obj.ponta, alvoCorpo, alca, alcaBase, alvoPonta, alvoBase);
  const alvoImg = s('line', { class: 'ld-alvo ld-alvo-h ld-alvo-img', 'data-pega': 'imagem' });
  const gImg = g('ld-imagem', guiaImg, img.haste, img.ponta, alvoImg, rotImg);
  const alvoLente = s('rect', { class: 'ld-alvo', 'data-pega': 'lente' });
  const gLente = s('g', { class: 'ld-lente-g' }, corpoLente, plano, alvoLente);
  const foco = (id, t, nome) => { const c = s('circle', { class: 'ld-foco', r: 5 }), l = s('text', { class: 'ld-rot-f' }, t), a = s('circle', { class: 'ld-alvo', r: 20, 'data-pega': id }); const e = nome ? pega('ld-foco-g', nome, c, l, a) : g('ld-foco-g', c, l); if (!nome) c.setAttribute('r', 3.5); return { e, c, l, a }; };
  const F = { Fi: foco('Fi', 'F′', 'Foco F′: setas para os lados mudam a distância focal'), Fo: foco('Fo', 'F', 'Foco F: setas para os lados mudam a distância focal'), Fi2: foco(null, '2F′'), Fo2: foco(null, '2F') };
  const centroO = foco(null, 'O');
  const cota = (cls, r) => { const l = s('path', { class: `ld-cota ${cls}` }), t = s('text', { class: `ld-cota-t ${cls}` }); return { e: g('', l, t), l, t, nome: r }; };
  const cotas = { p: cota('ld-ct-p', 'p'), pl: cota('ld-ct-pl', 'p′'), f: cota('ld-ct-f', 'f') };
  const gCotas = g('ld-cotas', cotas.p.e, cotas.pl.e, cotas.f.e);
  const ponto = (id, nome) => pega('ld-regua-p', nome, s('circle', { r: 6, class: 'ld-regua-b' }), s('circle', { class: 'ld-alvo', r: 20, 'data-pega': id }));
  const reguaCorpo = s('path', { class: 'ld-regua-c' }), reguaAlvo = s('line', { class: 'ld-alvo ld-alvo-h', 'data-pega': 'regua' }), reguaT = s('text', { class: 'ld-regua-t' }), rA = ponto('ra', 'Régua, ponta A: use as setas'), rB = ponto('rb', 'Régua, ponta B: use as setas');
  const gRegua = g('ld-regua', reguaCorpo, reguaAlvo, reguaT, rA, rB);
  const gMarcas = g('ld-g-marcas');
  svg.replaceChildren(g('ld-g-grade', grade, gradeForte), eixo, marcas, escala, gLente, g('ld-g-pro', ...raios.map((r) => r.pro)), g('ld-g-raio', ...raios.map((r) => r.g)), gCotas, gMarcas, centroO.e, F.Fi2.e, F.Fo2.e, gImg, comp, F.Fi.e, F.Fo.e, rotObj, gObj, gRegua);

  /* medições e marcadores: um grupo por item, criado e removido conforme a lista do estado */
  const nos = new Map();
  function itemNo(m) {
    const at = { 'data-id': m.id, tabindex: '0', role: 'button' };
    if (m.tipo === 'med') { const q = { e: s('g', { class: 'ld-med', ...at }), l: s('path', { class: 'ld-med-l' }), t: s('text', { class: 'ld-med-t' }), al: s('line', { class: 'ld-alvo ld-alvo-h', 'data-pega': 'item' }), a: s('circle', { class: 'ld-alvo', r: 16, 'data-pega': 'item-a' }), b: s('circle', { class: 'ld-alvo', r: 16, 'data-pega': 'item-b' }) }; q.e.append(q.l, q.t, q.al, q.a, q.b); return q; }
    const q = { e: s('g', { class: 'ld-mar', ...at }), p: s('path', { d: 'M0 0C-3-7-9-11-9-18a9 9 0 0 1 18 0C9-11 3-7 0 0Z' }), t: s('text', { y: -14, class: 'ld-mar-n' }), v: s('text', { y: 17, class: 'ld-mar-v' }), al: s('rect', { x: -18, y: -36, width: 36, height: 42, class: 'ld-alvo', 'data-pega': 'item' }) }; q.e.append(q.p, q.t, q.v, q.al); return q;
  }
  function desenharMarcas(lista, sel, r) {
    for (const [id, q] of nos) if (!lista.some((m) => m.id === id)) { q.e.remove(); nos.delete(id); }
    for (const m of lista) {
      let q = nos.get(m.id); if (!q) { q = itemNo(m); nos.set(m.id, q); gMarcas.append(q.e); } q.e.classList.toggle('is-sel', sel === m.id);
      if (m.tipo === 'med') {
        const ax = X(m.a.x), ay = Y(m.a.y), bx = X(m.b.x), by = Y(m.b.y), L = Math.hypot(m.b.x - m.a.x, m.b.y - m.a.y), Lp = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / Lp, uy = (by - ay) / Lp, n = (x, y) => `M${(x + uy * 7).toFixed(1)} ${(y - ux * 7).toFixed(1)}L${(x - uy * 7).toFixed(1)} ${(y + ux * 7).toFixed(1)}`, lado = ux >= 0 ? 1 : -1;
        por(q.l, { d: `M${ax} ${ay}L${bx} ${by}${n(ax, ay)}${n(bx, by)}` }); por(q.al, { x1: ax, y1: ay, x2: bx, y2: by }); por(q.a, { cx: ax, cy: ay }); por(q.b, { cx: bx, cy: by });
        por(q.t, { x: (ax + bx) / 2 + uy * 30 * lado, y: (ay + by) / 2 - Math.abs(ux) * 11 + 4 }); txt(q.t, cm(L)); por(q.e, { 'aria-label': `Medição de ${cm(L)}. Setas movem; Delete apaga.` });
      } else { por(q.e, { transform: `translate(${X(m.x).toFixed(1)} ${Y(m.y).toFixed(1)})`, 'aria-label': `Marcador ${m.nome}, a ${cm(Math.abs(m.x - r.xL))} da lente e ${cm(m.y)} do eixo. Setas movem; Delete apaga.` }); txt(q.t, m.nome); txt(q.v, sel === m.id ? `${cm(Math.abs(m.x - r.xL))} da lente · altura ${cm(m.y)}` : ''); }
    }
  }

  /* ---------- câmera ---------- */
  const cam = { x: 0, y: 0, z: 8 }; let z0 = 8;   // z0: escala do enquadramento, que vale 100%
  let W = 900, H = 540, pronto = false, e = null, regua = { a: { x: -30, y: 18 }, b: { x: -10, y: 18 } }, reguaTocada = false;
  const X = (x) => W / 2 + (x - cam.x) * cam.z, Y = (y) => H / 2 - (y - cam.y) * cam.z;
  const MX = (px) => cam.x + (px - W / 2) / cam.z, MY = (py) => cam.y - (py - H / 2) / cam.z;
  const caixa = () => svg.getBoundingClientRect();
  const mundo = (ev) => { const b = caixa(); return { x: MX(ev.clientX - b.left), y: MY(ev.clientY - b.top) }; };
  function medir() { const b = caixa(); if (b.width < 10 || b.height < 10) return false; const mudou = b.width !== W || b.height !== H; W = b.width; H = b.height; if (mudou) por(svg, { viewBox: `0 0 ${W} ${H}` }); return mudou; }
  /* ajustar: enquadra objeto, lente e focos (essa escala vale 100%) */
  function ajustar() {
    if (!e) return; medir();
    const r = e.r, af = Math.abs(r.f), esq = Math.max(r.p, Math.min(2 * af, r.p * 1.6 + 20), 24), dir = Math.min(Math.max(af * 1.25, 26), 80), folga = 46;
    const abaixo = e.ver.medidas ? FUNDO : 66, z = Math.min((W - 2 * folga) / (esq + dir), (H - 44) / (2 * MEIA_LENTE), (H - 34 - abaixo) / MEIA_LENTE);
    cam.z = Math.max(ZOOM.min, Math.min(ZOOM.max, z));
    cam.x = r.xL + (dir - esq) / 2;
    /* sobra embaixo do eixo o maior entre a lente e as linhas de medida */
    const baixo = Math.max(MEIA_LENTE * cam.z, abaixo), cima = MEIA_LENTE * cam.z;
    cam.y = (cima - baixo) / 2 / cam.z;
    if (!reguaTocada) { const a = Math.min(18, MEIA_LENTE - 4); regua = { a: { x: r.objeto.x, y: a }, b: { x: r.objeto.x + 20, y: a } }; }
    z0 = cam.z; api.vista(1); desenhar();
  }
  /* centralizar: traz a lente para o meio, sem mudar o zoom */
  function centralizar() { if (!e) return; cam.x = e.r.xL; cam.y = 0; desenhar(); }
  function zoom(k, px = W / 2, py = H / 2) {
    const mx = MX(px), my = MY(py); cam.z = Math.max(ZOOM.min, Math.min(ZOOM.max, cam.z * k));
    cam.x = mx - (px - W / 2) / cam.z; cam.y = my + (py - H / 2) / cam.z; prender(); api.vista(cam.z / z0); desenhar();
  }
  /* a bancada nunca some da tela */
  function prender() { const mx = W / 2 / cam.z, my = H / 2 / cam.z; cam.x = Math.max(-220 - mx / 2, Math.min(220 + mx / 2, cam.x)); cam.y = Math.max(-30 - my / 2, Math.min(30 + my / 2, cam.y)); }

  /* ---------- desenho ---------- */
  const trecho = (l, t) => { ver(l, t); if (t) por(l, { x1: X(t.x1), y1: Y(t.y1), x2: X(t.x2), y2: Y(t.y2) }); };
  const seta0 = (el, t, k) => { const ok = t && Math.hypot(t.x2 - t.x1, t.y2 - t.y1) * cam.z > 34; ver(el, ok); if (ok) { const x = X(t.x1 + (t.x2 - t.x1) * k), y = Y(t.y1 + (t.y2 - t.y1) * k), a = Math.atan2(t.y1 - t.y2, t.x2 - t.x1) * 180 / Math.PI; por(el, { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(2)})` }); } };
  function flecha(o, x, base, topo) { const y0 = Y(base), y1 = Y(topo), h = Math.min(13, (y0 - y1) * 0.6), l = h * 0.55; por(o.haste, { x1: x, y1: y0, x2: x, y2: y1 + h * 0.8 }); por(o.ponta, { d: `M${x} ${y1}L${x - l} ${y1 + h}H${x + l}Z` }); }
  function desenhar() {
    if (!e) return;
    const { r, raios: R, ver: v, oculto, sel } = e, esq = MX(0), dir = MX(W), topo = MY(0), base = MY(H), y0 = Y(0), xL = X(r.xL);
    /* grade e escala: o zero acompanha a lente, como numa bancada óptica */
    const passo = PASSOS.find((p) => p * cam.z >= 38) || 100, fino = passo / 5, mostraFino = fino * cam.z >= 7;
    let d1 = '', d2 = '', dm = ''; const rot = [];
    const k0 = Math.ceil((esq - r.xL) / fino), k1 = Math.floor((dir - r.xL) / fino);
    for (let k = k0; k <= k1; k++) {
      const x = X(r.xL + k * fino).toFixed(1), forte = k % 5 === 0;
      if (forte) { d2 += `M${x} 0V${H}`; if (k) rot.push([x, Math.abs(k * fino)]); } else if (mostraFino) d1 += `M${x} 0V${H}`;
      if (forte || mostraFino) dm += `M${x} ${(y0 - (forte ? 5 : 2.5)).toFixed(1)}v${forte ? 10 : 5}`;
    }
    for (let k = Math.ceil(base / fino); k <= topo / fino; k++) { if (!k) continue; const y = Y(k * fino).toFixed(1); if (k % 5 === 0) d2 += `M0 ${y}H${W}`; else if (mostraFino) d1 += `M0 ${y}H${W}`; }
    ver(grade.parentNode, v.grade); por(grade, { d: d1 || 'M0 0' }); por(gradeForte, { d: d2 || 'M0 0' });
    ver(marcas, v.escala); ver(escala, v.escala); por(eixo, { x1: 0, x2: W, y1: y0, y2: y0 }); por(marcas, { d: dm || 'M0 0' });
    while (escala.childElementCount < rot.length) escala.append(s('text'));
    [...escala.children].forEach((t, i) => { ver(t, rot[i]); if (rot[i]) { por(t, { x: rot[i][0], y: y0 + LINHA.escala }); txt(t, num(rot[i][1], 0)); } });

    /* lente: fina no centro, grossa nas bordas (a espessura é ilustrativa; os raios dobram no plano tracejado) */
    const { centro, borda } = perfilLente(e.fDesenho), H2 = MEIA_LENTE, c = Math.max(centro * cam.z, 2), b = borda * cam.z, t = Y(H2), u = Y(-H2);
    por(corpoLente, { d: `M${xL - b} ${t}H${xL + b}Q${xL + 2 * c - b} ${y0} ${xL + b} ${u}H${xL - b}Q${xL - 2 * c + b} ${y0} ${xL - b} ${t}Z` });
    ver(plano, v.plano); por(plano, { x1: xL, x2: xL, y1: t, y2: u }); por(alvoLente, { x: xL - Math.max(b, 16), y: t, width: 2 * Math.max(b, 16), height: u - t });
    gLente.classList.toggle('is-solta', e.lenteSolta); gLente.classList.toggle('is-sel', sel === 'lente'); if (e.lenteSolta) { por(gLente, { tabindex: '0', role: 'slider', 'aria-label': 'Lente: setas para os lados movem', 'aria-valuemin': LIMITES.xL.min, 'aria-valuemax': LIMITES.xL.max, 'aria-valuenow': r.xL, 'aria-valuetext': `posição ${cm(r.xL)}` }); } else for (const a of ['tabindex', 'role', 'aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext']) gLente.removeAttribute(a);

    /* raios: tudo sai das alturas na lente e das inclinações calculadas em optica.js */
    const ox = r.objeto.x, longe = Math.max(dir, r.xL + 1), i = v.intensidade / 100;
    por(svg, { style: `--ld-forca:${(0.15 + 0.85 * i).toFixed(3)};--ld-grossura:${v.espessura}px` });
    raios.forEach((q, k) => {
      const R1 = R[k], on = v[`r${q.n}`]; ver(q.g, on); ver(q.pro, on && v.prolong); if (!on) return;
      const ent = reta(r.objeto.x, r.objeto.y, R1.entrada), sai = reta(r.xL, R1.yLente, R1.saida);
      const A = recortar(ent, ox, r.xL, base, topo), B = recortar(sai, r.xL, longe, base, topo);
      trecho(q.a, A); trecho(q.b, B); seta0(q.sa, A, 0.55); seta0(q.sb, B, 0.42);
      const perto = B && (B.x2 - B.x1) * cam.z > 70; ver(q.selo, perto);
      if (perto) { /* o número sai de cima dos rótulos do eixo */
        const pos = (t) => [X(B.x1 + (B.x2 - B.x1) * t), Y(B.y1 + (B.y2 - B.y1) * t)], livre2 = ([x, y]) => y < y0 - 14 || y > y0 + LINHA.focos + 14 || (Math.abs(x - X(r.focoObjeto)) > 26 && Math.abs(x - X(2 * r.focoObjeto - r.xL)) > 30 && y > y0 + LINHA.escala + 12), k2 = [0.66, 0.8, 0.92, 0.54].find((t) => livre2(pos(t))) ?? 0.66, [sx, sy] = pos(k2);
        por(q.selo, { transform: `translate(${sx.toFixed(1)} ${sy.toFixed(1)})` });
      }
      if (!v.prolong) return;
      /* para trás: raio 1 até F′; raio 3 até passar um pouco da imagem; o raio 2 não desvia e já passa pela ponta da imagem */
      trecho(q.tras, q.n === 1 ? recortar(sai, r.focoImagem, r.xL, base, topo) : q.n === 3 ? recortar(sai, r.imagem.x - Math.max(3, Math.abs(r.pl) * 0.25), r.xL, base, topo) : null);
      /* para a frente: a direção do raio 3, que miraria F */
      trecho(q.frente, q.n === 3 ? recortar(ent, r.xL, r.focoObjeto, base, topo) : null);
    });

    /* objeto e imagem */
    const xo = X(ox), yo = Y(r.objeto.y), yb = Y(r.objeto.base); flecha(obj, xo, r.objeto.base, r.objeto.y); por(alvoCorpo, { x1: xo, x2: xo, y1: yb, y2: yo });
    gObj.classList.toggle('is-sel', sel === 'objeto'); por(alcaBase, { x: xo - 7, y: yb - 3 }); por(alvoBase, { cx: xo, cy: yb }); ver(alvoBase, sel === 'objeto' && e.baseLivre); ver(alcaBase, sel === 'objeto' && e.baseLivre); for (const q of [alca, alvoPonta]) por(q, { cx: xo, cy: yo });
    por(rotObj, { x: Math.max(66, Math.min(W - 66, xo)), y: yo - 15 }); ver(rotObj, xo > -40 && xo < W + 40); txt(rotObj, v.medidas ? `Objeto · ${cm(r.o)}` : 'Objeto');
    por(gObj, { 'aria-valuemin': LIMITES.p.min, 'aria-valuemax': LIMITES.p.max, 'aria-valuenow': r.p, 'aria-valuetext': `distância ${cm(r.p)}, altura ${cm(r.o)}` });
    const xi = X(r.imagem.x); ver(gImg, v.imagem); flecha(img, xi, r.imagem.base, r.imagem.y); por(alvoImg, { x1: xi, x2: xi, y1: Y(r.imagem.base), y2: Y(r.imagem.y) }); gImg.classList.toggle('is-sel', sel === 'imagem');
    por(rotImg, { x: Math.min(xi, xL + 60), y: y0 + LINHA.imagem }); txt(rotImg, v.medidas && !oculto.i ? `Imagem virtual · ${cm(r.i)}` : 'Imagem virtual');
    por(guiaImg, { x1: xi, x2: xi, y1: y0 + 4, y2: y0 + LINHA.imagem - 13 });

    /* comparar: a altura da imagem repetida ao lado do objeto, na mesma escala */
    ver(comp, v.comparar && !oculto.i); por(comp, { d: `M${xo - 19} ${yb}h10M${xo - 19} ${Y(r.objeto.base + r.i)}h10M${xo - 14} ${yb}V${Y(r.objeto.base + r.i)}` });

    /* focos: 2F só quando cabe o rótulo; em lente sem etiqueta, somem */
    const af = Math.abs(r.f) * cam.z, foc = v.focos && !oculto.f;
    for (const [q, x, on, valor] of [[F.Fi, r.focoImagem, foc, r.f], [F.Fo, r.focoObjeto, foc, r.f], [F.Fi2, r.xL + 2 * r.f, foc && af > 24, 0], [F.Fo2, r.xL - 2 * r.f, foc && af > 24, 0], [centroO, r.xL, v.centro, 0]]) {
      ver(q.e, on); if (!on) continue; por(q.c, { cx: X(x), cy: y0 }); por(q.l, { x: X(x), y: y0 + LINHA.focos });
      if (valor) { por(q.a, { cx: X(x), cy: y0 + 8 }); por(q.e, { 'aria-valuemin': LIMITES.f.min, 'aria-valuemax': LIMITES.f.max, 'aria-valuenow': r.f, 'aria-valuetext': `f = ${cm(r.f)}` }); }
    }

    /* cotas: uma linha para cada distância */
    ver(gCotas, v.medidas);
    if (v.medidas) for (const [k, x1, valor, on] of [['p', ox, r.p, true], ['pl', r.imagem.x, r.pl, v.imagem && !oculto.pl], ['f', r.focoImagem, r.f, foc]]) {
      const q = cotas[k]; ver(q.e, on); if (!on) continue;
      const y = y0 + LINHA[k], a = X(x1), largo = xL - a; txt(q.t, `${q.nome} = ${cm(valor)}`);
      por(q.l, { d: `M${a} ${y - 5}v10M${xL} ${y - 5}v10M${a} ${y}H${xL}${largo > 22 ? `M${a + 6} ${y - 3}l-6 3 6 3M${xL - 6} ${y - 3}l6 3-6 3` : ''}` });
      const cabe = largo > 104; por(q.t, { x: cabe ? (a + xL) / 2 : a - 8, y: cabe ? y - 5 : y + 4, style: `text-anchor:${cabe ? 'middle' : 'end'}` });
    }

    desenharMarcas(e.marcas, sel, r);

    /* régua */
    ver(gRegua, v.regua);
    if (v.regua) {
      const { a, b: q } = regua, ax = X(a.x), ay = Y(a.y), bx = X(q.x), by = Y(q.y), L = Math.hypot(q.x - a.x, q.y - a.y), Lp = L * cam.z || 1, ux = (bx - ax) / Lp, uy = (by - ay) / Lp;
      let d = `M${ax} ${ay}L${bx} ${by}`; const st = PASSOS.find((p) => p * cam.z >= 6) || 100;
      for (let k = 0; k * st <= L + 1e-9; k++) { const m = k * st * cam.z, l = k % 5 ? 5 : 10; d += `M${(ax + ux * m).toFixed(1)} ${(ay + uy * m).toFixed(1)}l${(uy * l).toFixed(1)} ${(-ux * l).toFixed(1)}`; }
      por(reguaCorpo, { d }); por(reguaAlvo, { x1: ax, y1: ay, x2: bx, y2: by }); txt(reguaT, cm(L));
      /* o texto fica do lado de cima da régua, fora dos traços */
      const lado = ux >= 0 ? 1 : -1; por(reguaT, { x: (ax + bx) / 2 + uy * 24 * lado, y: (ay + by) / 2 - Math.abs(ux) * 18 + 4 });
      [[rA, ax, ay, a], [rB, bx, by, q]].forEach(([p, x, y, m]) => { for (const c2 of p.children) por(c2, { cx: x, cy: y }); por(p, { 'aria-valuenow': arredondar(L), 'aria-valuetext': `régua com ${cm(L)}; ponta a ${cm(m.x - r.xL)} da lente` }); });
    }
  }

  /* ---------- arraste, roda, pinça e teclado ---------- */
  const dedos = new Map(); let acao = null, pinca = null, velha = null;
  const pontosIma = () => { const r = e.r, l = [[r.objeto.x, r.objeto.base], [r.objeto.x, r.objeto.y], [r.xL, 0]]; if (r.objeto.base) l.push([r.objeto.x, 0]); if (e.ver.imagem) l.push([r.imagem.x, 0], [r.imagem.x, r.imagem.base], [r.imagem.x, r.imagem.y]); if (e.ver.focos && !e.oculto.f) l.push([r.focoImagem, 0], [r.focoObjeto, 0]); return l; };
  const ima = (p) => { for (const [x, y] of pontosIma()) if (Math.hypot(p.x - x, p.y - y) * cam.z < 12) return { x, y }; if (Math.abs(p.y) * cam.z < 7) return { x: arredondar(p.x), y: 0 }; return { x: arredondar(p.x), y: arredondar(p.y) }; };
  svg.addEventListener('pointerdown', (ev) => {
    if (ev.button) return;
    dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); try { svg.setPointerCapture(ev.pointerId); } catch { /* ponteiro sintético */ }
    if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (acao) api.fim(); acao = null; svg.classList.remove('is-movendo'); return; }
    const m = mundo(ev), r = e.r, f = api.ferramenta(), item = ev.target.closest('[data-id]')?.dataset.id; let q = ev.target.closest('[data-pega]')?.dataset.pega || 'fundo';
    /* cada ferramenta tem uma ação própria; em "selecionar", vale o que está sob o ponteiro */
    if (f === 'zoom') q = 'zoom';
    else if (f === 'lente') q = 'lente';
    else if (f === 'objeto' && !['ponta', 'base'].includes(q)) q = 'corpo';
    else if (f === 'regua' && !['ra', 'rb', 'regua'].includes(q)) { velha = regua; reguaTocada = true; const p = ima(m); regua = { a: p, b: { ...p } }; q = 'rb'; desenhar(); }
    else if (f === 'medir' && !q.startsWith('item')) { q = 'nova'; }
    else if (f === 'marcador' && !(item && q === 'item')) { api.marcar(ima(m)); q = 'nada'; }
    else if (f === 'selecionar' && q === 'lente' && !e.lenteSolta) { api.selecionar('lente'); q = 'vista'; }
    const alvoSel = { corpo: 'objeto', ponta: 'objeto', base: 'objeto', lente: 'lente', imagem: 'imagem', Fi: 'foco', Fo: 'foco' }[q] || (q.startsWith('item') ? item : null);
    if (alvoSel) api.selecionar(alvoSel); else if (q === 'fundo') api.selecionar(null);
    acao = { q, f, item, m, px: ev.clientX, py: ev.clientY, ini: ima(m), cam: { ...cam }, r, dx: m.x - r.objeto.x, dy: m.y - r.o, dl: m.x - r.xL, regua: structuredClone(regua), marca: structuredClone(e.marcas.find((x) => x.id === item) || null) };
    const alvo = ev.target.closest('.ld-pega,.ld-lente-g[tabindex],[data-id]'); (alvo && !['zoom', 'nova', 'nada'].includes(q) ? alvo : svg).focus({ preventScroll: true });
    svg.classList.add('is-movendo'); if (ev.pointerType === 'mouse') ev.preventDefault();
  });
  svg.addEventListener('pointermove', (ev) => {
    if (!dedos.has(ev.pointerId)) return; dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinca && dedos.size === 2) {
      const [a, b] = [...dedos.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, c = caixa();
      cam.x -= (x - pinca.x) / cam.z; cam.y += (y - pinca.y) / cam.z; zoom(d / (pinca.d || 1), x - c.left, y - c.top); pinca = { d, x, y }; return;
    }
    if (!acao) return; const m = mundo(ev), { q } = acao;
    if (q === 'corpo') api.mudar({ p: acao.r.xL - (m.x - acao.dx) }, 'p');
    else if (q === 'ponta') { const h = Math.abs(ev.clientY - acao.py), l = Math.abs(ev.clientX - acao.px); if (h + l > 2) api.mudar({ p: acao.r.xL - (m.x - acao.dx), o: m.y - acao.dy }, h > l ? 'o' : 'p'); }
    else if (q === 'base') { const y = acao.r.b + m.y - acao.m.y; api.mudar({ b: Math.abs(y) * cam.z < 8 ? 0 : y }, 'b'); }
    else if (q === 'lente') api.moverLente(m.x - acao.dl);
    else if (q === 'nova') { const p = ima(m); if (acao.id) api.moverMarca(acao.id, { b: p }); else if (Math.hypot(ev.clientX - acao.px, ev.clientY - acao.py) > 8) acao.id = api.medir(acao.ini, p); }
    else if (q.startsWith('item')) { const k = acao.marca, dx = m.x - acao.m.x, dy = m.y - acao.m.y, d = (p) => ({ x: arredondar(p.x + dx), y: arredondar(p.y + dy) }); if (q === 'item-a') api.moverMarca(k.id, { a: ima(m) }); else if (q === 'item-b') api.moverMarca(k.id, { b: ima(m) }); else if (k.tipo === 'med') api.moverMarca(k.id, { a: d(k.a), b: d(k.b) }); else api.moverMarca(k.id, ima({ x: k.x + dx, y: k.y + dy })); }
    else if (q === 'nada' || q === 'imagem') return;
    else if (q === 'Fi' || q === 'Fo') api.mudar({ f: q === 'Fi' ? Math.min(m.x - acao.r.xL, LIMITES.f.max) : Math.min(acao.r.xL - m.x, LIMITES.f.max) }, 'f');
    else if (q === 'ra' || q === 'rb') { reguaTocada = true; regua[q === 'ra' ? 'a' : 'b'] = ima(m); desenhar(); }
    else if (q === 'regua') { reguaTocada = true; const dx = m.x - acao.m.x, dy = m.y - acao.m.y, o = acao.regua; regua = { a: { x: o.a.x + dx, y: o.a.y + dy }, b: { x: o.b.x + dx, y: o.b.y + dy } }; desenhar(); }
    else { cam.x = acao.cam.x - (ev.clientX - acao.px) / cam.z; cam.y = acao.cam.y + (ev.clientY - acao.py) / cam.z; prender(); desenhar(); }
  });
  const soltar = (ev) => { if (!dedos.delete(ev.pointerId)) return; if (dedos.size < 2) pinca = null; if (!dedos.size) { svg.classList.remove('is-movendo'); if (acao?.q === 'zoom' && ev.type === 'pointerup' && Math.hypot(ev.clientX - acao.px, ev.clientY - acao.py) < 6) { const c = caixa(); zoom(ev.shiftKey || ev.altKey ? 1 / 1.5 : 1.5, ev.clientX - c.left, ev.clientY - c.top); } else if (acao && !['fundo', 'vista', 'zoom', 'nada'].includes(acao.q)) api.fim(); acao = null; if (velha && Math.hypot(regua.a.x - regua.b.x, regua.a.y - regua.b.y) < 0.3) regua = velha; velha = null; desenhar(); } };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(n, soltar);
  svg.addEventListener('wheel', (ev) => { ev.preventDefault(); const b = caixa(); zoom(Math.exp(-Math.max(-120, Math.min(120, ev.deltaY * (ev.deltaMode ? 30 : 1))) * 0.0016), ev.clientX - b.left, ev.clientY - b.top); }, { passive: false });
  svg.addEventListener('keydown', (ev) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key]; if (!dir || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const t = ev.target.closest('.ld-pega,.ld-lente-g,[data-id]'), r = e.r, k = ev.shiftKey ? 5 : 0.5, [x, y] = dir; ev.preventDefault();
    if (!t) { cam.x += x * 40 / cam.z; cam.y += y * 40 / cam.z; prender(); desenhar(); return; }
    if (t.dataset.id) { const m = e.marcas.find((q) => q.id === t.dataset.id), d = (p) => ({ x: arredondar(p.x + x * k), y: arredondar(p.y + y * k) }); if (m) api.moverMarca(m.id, m.tipo === 'med' ? { a: d(m.a), b: d(m.b) } : d(m)); return; }
    if (t === gObj) api.mudar(x ? { p: r.p - x * k } : { o: r.o + y * k }, x ? 'p' : 'o');
    else if (t === gLente && x) api.moverLente(r.xL + x * k);
    else if (t === F.Fi.e) api.mudar({ f: Math.min(r.f + (x || y) * k, LIMITES.f.max) }, 'f');
    else if (t === F.Fo.e) api.mudar({ f: Math.min(r.f - (x || y) * k, LIMITES.f.max) }, 'f');
    else if (t === rA || t === rB) { reguaTocada = true; const q = regua[t === rA ? 'a' : 'b']; q.x = arredondar(q.x + x * k); q.y = arredondar(q.y + y * k); desenhar(); }
    if (t !== rA && t !== rB) api.fim();
  });
  /* mudança grande de tamanho (tela cheia, painel recolhido, giro do tablet) reenquadra; mudança pequena mantém a vista */
  svg.addEventListener('focusin', (ev) => { const t = ev.target; if (!t.matches?.(':focus-visible')) return; const id = t.dataset?.id || (t === gObj ? 'objeto' : t === gLente ? 'lente' : t === F.Fi.e || t === F.Fo.e ? 'foco' : null); if (id) api.selecionar(id, true); });
  new ResizeObserver(() => { const w = W, h = H, novo = !pronto; if (!medir() && !novo) return; pronto = true; if (novo || Math.abs(W - w) > 40 || Math.abs(H - h) > 60) ajustar(); else desenhar(); }).observe(svg);

  return {
    mostrar(novo) { e = novo; desenhar(); }, ajustar, centralizar, zoom: (k) => zoom(k), zoomPara: (k) => zoom(k * z0 / cam.z), nivel: () => cam.z / z0, pontos: () => ({ centro: { x: arredondar(cam.x), y: arredondar(cam.y) }, focar: (id) => nos.get(id)?.e.focus({ preventScroll: true }) }),
    foraDaVista() { if (!e) return false; const x = X(e.r.objeto.x), f = X(e.r.focoObjeto), l = X(e.r.xL); return x < 20 || x > W - 20 || l < 20 || l > W - 20 || f > W + 400; }, reiniciarRegua() { reguaTocada = false; }, regua: () => structuredClone(regua),
    paraTela(x, y) { const b = caixa(); return { x: b.left + X(x), y: b.top + Y(y) }; }, camera: () => ({ ...cam })
  };
}
