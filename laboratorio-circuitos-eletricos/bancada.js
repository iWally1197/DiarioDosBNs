/* Diário dos BNs — circuitos elétricos: a bancada em SVG (desenho, arraste, fios, zoom e animação da corrente).
   Não calcula nada de física: lê a solução do modelo e mostra. As mudanças no circuito passam por "ao" (app.js). */
import { TIPOS, CORES_LED, CORES_FIO, faixas } from './componentes.js?v=circuitos-20261222-1';
import { medida } from './formato.js?v=circuitos-20261222-1';

const NS = 'http://www.w3.org/2000/svg';
export const GRADE = 10;
const encaixe = (v) => Math.round(v / GRADE) * GRADE;
export const s = (tag, at = {}, ...filhos) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(at)) e.setAttribute(k, v);
  e.append(...filhos);
  return e;
};
/* troca o texto sem recriar o nó (o observador do site não é acordado a cada quadro) */
export const texto = (el, t) => { if (!el) return; if (el.firstChild) { if (el.firstChild.data !== t) el.firstChild.data = t; } else el.append(t); };
const at = (el, k, v) => { if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); };

export function posTerminal(c, t) {
  if (c.tipo === 'no') return { x: c.x, y: c.y, dx: 0, dy: 0 };
  const a = c.rot * Math.PI / 180, l = t ? 1 : -1, dx = Math.round(Math.cos(a) * l), dy = Math.round(Math.sin(a) * l);
  return { x: c.x + dx * 60, y: c.y + dy * 60, dx, dy };
}
/* caminho do fio: reto, em L ou em Z, o mais curto que não volta por dentro do componente */
export function caminho(A, B, trajeto = 'auto') {
  const X = B.x - A.x, Y = B.y - A.y;
  if (trajeto === 'reto') return [A, B];
  const hv = [A, { x: B.x, y: A.y }, B], vh = [A, { x: A.x, y: B.y }, B];
  if (trajeto === 'hv') return hv;
  if (trajeto === 'vh') return vh;
  const op = [hv, vh];
  const mx = encaixe(A.x + X / 2), my = encaixe(A.y + Y / 2);
  op.push([A, { x: mx, y: A.y }, { x: mx, y: B.y }, B], [A, { x: A.x, y: my }, { x: B.x, y: my }, B]);
  for (const d of [40, -40]) {
    const ex = d > 0 ? Math.max(A.x, B.x) + d : Math.min(A.x, B.x) + d, ey = d > 0 ? Math.max(A.y, B.y) + d : Math.min(A.y, B.y) + d;
    op.push([A, { x: ex, y: A.y }, { x: ex, y: B.y }, B], [A, { x: A.x, y: ey }, { x: B.x, y: ey }, B]);
  }
  let melhor = null, custo = Infinity;
  for (const p0 of op) {
    const p = p0.filter((q, i) => !i || q.x !== p0[i - 1].x || q.y !== p0[i - 1].y);
    if (p.length < 2) return [A, B];
    let c = 0;
    for (let i = 1; i < p.length; i++) c += Math.abs(p[i].x - p[i - 1].x) + Math.abs(p[i].y - p[i - 1].y);
    c += (p.length - 2) * 25;
    const sai = (P, Q) => Math.sign(Q.x - P.x) * P.dx + Math.sign(Q.y - P.y) * P.dy;
    if (sai(A, p[1]) < 0) c += 2000;
    if (sai(B, p[p.length - 2]) < 0) c += 2000;
    if (c < custo) { custo = c; melhor = p; }
  }
  return melhor;
}
function desenhoCaminho(p, r = 10) {
  let d = `M${p[0].x} ${p[0].y}`;
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1];
    const la = Math.hypot(b.x - a.x, b.y - a.y), lc = Math.hypot(c.x - b.x, c.y - b.y), q = Math.min(r, la / 2, lc / 2);
    if (!q) continue;
    d += `L${b.x + (a.x - b.x) * q / la} ${b.y + (a.y - b.y) * q / la}Q${b.x} ${b.y} ${b.x + (c.x - b.x) * q / lc} ${b.y + (c.y - b.y) * q / lc}`;
  }
  const f = p[p.length - 1];
  return `${d}L${f.x} ${f.y}`;
}
const pontoMaisPerto = (p, x, y) => {
  let m = null;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], L = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, t = L ? Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / L)) : 0;
    const q = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }, d = Math.hypot(q.x - x, q.y - y);
    if (!m || d < m.d) m = { ...q, d };
  }
  return m;
};
/* velocidade do fluxo na tela (px/s): cresce com a corrente em escala comprimida, para mA e A serem visíveis */
export const velocidade = (i) => { const a = Math.abs(i); return a < 5e-6 ? 0 : Math.sign(i) * Math.min(170, 14 + 110 * Math.sqrt(a)); };

export function criarBancada(svg, ao) {
  const mundo = s('g'), gFios = s('g'), gComps = s('g'), gCima = s('g');
  mundo.append(gFios, gComps, gCima);
  const defs = s('defs');
  const luz = s('radialGradient', { id: 'ce-luz' }, s('stop', { offset: '0', 'stop-color': '#ffe08a', 'stop-opacity': '.95' }), s('stop', { offset: '.45', 'stop-color': '#ffc845', 'stop-opacity': '.4' }), s('stop', { offset: '1', 'stop-color': '#ffc845', 'stop-opacity': '0' }));
  defs.append(luz);
  for (const [k, x] of Object.entries(CORES_LED)) defs.append(s('radialGradient', { id: `ce-luz-${k}` }, s('stop', { offset: '0', 'stop-color': x.cor, 'stop-opacity': '.95' }), s('stop', { offset: '.4', 'stop-color': x.cor, 'stop-opacity': '.4' }), s('stop', { offset: '1', 'stop-color': x.cor, 'stop-opacity': '0' })));
  const grade = s('pattern', { id: 'ce-grade', width: 20, height: 20, patternUnits: 'userSpaceOnUse' }, s('path', { class: 'ce-grade-l', d: 'M20 0H0V20', fill: 'none' }));
  defs.append(grade);
  const fundo = s('rect', { class: 'ce-fundo', x: 0, y: 0, width: '100%', height: '100%', fill: 'url(#ce-grade)' });
  svg.append(defs, fundo, mundo);

  const vista = { x: 0, y: 0, z: 1 };
  let circ = { comps: [], fios: [] }, sel = null, aparencia = 'arte', mostrarRotulos = true, mostrarMedidas = false;
  const doms = new Map(), fdoms = new Map();
  let provisorio = null;             // fio sendo puxado: { de:[id,t], x, y, g }
  const cor = (k) => (CORES_FIO[k] || CORES_FIO.azul)[1];

  /* ---------- vista ---------- */
  const caixaTela = () => svg.getBoundingClientRect();
  const aplicarVista = () => {
    mundo.setAttribute('transform', `translate(${vista.x} ${vista.y}) scale(${vista.z})`);
    grade.setAttribute('patternTransform', `translate(${vista.x} ${vista.y}) scale(${vista.z})`);
    ao.vista?.(vista.z);
  };
  const paraMundo = (cx, cy) => { const r = caixaTela(); return { x: (cx - r.left - vista.x) / vista.z, y: (cy - r.top - vista.y) / vista.z }; };
  const paraTela = (x, y) => { const r = caixaTela(); return { x: r.left + vista.x + x * vista.z, y: r.top + vista.y + y * vista.z }; };
  function zoom(f, cx, cy) {
    const r = caixaTela(), px = (cx ?? r.left + r.width / 2) - r.left, py = (cy ?? r.top + r.height / 2) - r.top;
    const z = Math.max(0.3, Math.min(3, vista.z * f)), k = z / vista.z;
    vista.x = px - (px - vista.x) * k; vista.y = py - (py - vista.y) * k; vista.z = z;
    aplicarVista();
  }
  function enquadrar() {
    const r = caixaTela();
    if (!circ.comps.length) { vista.z = 1; vista.x = r.width / 2; vista.y = r.height / 2; return aplicarVista(); }
    const xs = circ.comps.map((c) => c.x), ys = circ.comps.map((c) => c.y);
    const x0 = Math.min(...xs) - 110, x1 = Math.max(...xs) + 130, y0 = Math.min(...ys) - 80, y1 = Math.max(...ys) + 80;
    vista.z = Math.max(0.3, Math.min(1.5, r.width / (x1 - x0), r.height / (y1 - y0)));
    vista.x = r.width / 2 - (x0 + x1) / 2 * vista.z; vista.y = r.height / 2 - (y0 + y1) / 2 * vista.z;
    aplicarVista();
  }

  /* ---------- desenho ---------- */
  function criarComp(c) {
    const d = TIPOS[c.tipo];
    const corpo = s('g', { class: 'ce-corpo' }), nome = s('text', { class: 'ce-rot' }), valor = s('text', { class: 'ce-val' }), med = s('text', { class: 'ce-med' });
    const g = s('g', { class: `ce-comp ce-${c.tipo}`, tabindex: '0', role: 'button', 'data-id': c.id });
    const sombra = s('rect', { class: 'ce-sel', x: c.tipo === 'no' ? -16 : -68, y: c.tipo === 'no' ? -16 : -36, width: c.tipo === 'no' ? 32 : 136, height: c.tipo === 'no' ? 32 : 72, rx: 10 });
    const alvo = s('rect', { class: 'ce-alvo', x: c.tipo === 'no' ? -13 : -46, y: c.tipo === 'no' ? -13 : -32, width: c.tipo === 'no' ? 26 : 92, height: c.tipo === 'no' ? 26 : 64 });
    const giro = s('g'), terms = s('g');
    d.term.forEach((n, t) => {
      const x = c.tipo === 'no' ? 0 : t ? 60 : -60;
      const tg = s('g', { class: 'ce-term', 'data-t': t }, s('circle', { class: 'ce-term-alvo', cx: x, r: c.tipo === 'no' ? 11 : 15 }), s('circle', { class: 'ce-term-p', cx: x, r: 5.5 }));
      tg.append(s('title', {}, `${n}: arraste para puxar um fio`));
      terms.append(tg);
    });
    giro.append(sombra, corpo, alvo, terms);
    g.append(giro, nome, valor, med);
    gComps.append(g);
    const o = { g, giro, corpo, nome, valor, med, terms, visual: '', ang: 0 };
    doms.set(c.id, o);
    return o;
  }
  function criarFio(f) {
    const g = s('g', { class: 'ce-fio', tabindex: '0', role: 'button', 'data-fio': f.id });
    const o = { g, alvo: s('path', { class: 'ce-fio-alvo' }), linha: s('path', { class: 'ce-fio-l' }), fluxo: s('path', { class: 'ce-fluxo' }), seta: s('path', { class: 'ce-seta', d: 'M-6 -5.5 6 0-6 5.5z' }), des: 0 };
    g.append(o.alvo, o.linha, o.fluxo, o.seta);
    gFios.append(g);
    fdoms.set(f.id, o);
    return o;
  }
  const nomeDe = (c) => `${TIPOS[c.tipo].sigla}${c.n}`;
  const compDe = (id) => circ.comps.find((c) => c.id === id);
  const terminal = (r) => posTerminal(compDe(r[0]), r[1]);

  function sincronizar(novo = circ, selecao = sel) {
    circ = novo; sel = selecao;
    const vivos = new Set(circ.comps.map((c) => c.id)), vf = new Set(circ.fios.map((f) => f.id));
    for (const [id, o] of doms) if (!vivos.has(id)) { o.g.remove(); doms.delete(id); }
    for (const [id, o] of fdoms) if (!vf.has(id)) { o.g.remove(); fdoms.delete(id); }
    for (const c of circ.comps) {
      const d = TIPOS[c.tipo], o = doms.get(c.id) || criarComp(c), vis = `${aparencia}`;
      if (o.visual !== vis) { o.corpo.innerHTML = d[aparencia]; o.visual = vis; o.q = {}; for (const e of o.corpo.querySelectorAll('[class*="d-"]')) for (const k of e.classList) if (k.startsWith('d-')) (o.q[k.slice(2)] ||= []).push(e); }
      at(o.g, 'transform', `translate(${c.x} ${c.y})`);
      at(o.giro, 'transform', `rotate(${c.rot})`);
      for (const e of o.q.reto || []) at(e, 'transform', `rotate(${-c.rot})`);
      for (const e of o.q.inv || []) at(e, 'transform', c.props.inv ? 'scale(-1 1)' : '');
      for (const e of o.q.valor || []) texto(e, d.valor(c.props));
      if (c.tipo === 'resistor' && o.q.f1) faixas(c.props.R).forEach((k, i) => at(o.q[`f${i + 1}`][0], 'fill', k));
      if (c.tipo === 'potenciometro' && o.q.cursor) at(o.q.cursor[0], 'transform', `translate(${-30 + 60 * Math.min(1, Math.sqrt(c.props.R / 1000))} 0)`);
      if (c.tipo === 'fonte' && o.q.botao) at(o.q.botao[0], 'transform', `rotate(${-140 + 280 * c.props.V / 30} 0 15)`);
      if (c.tipo === 'led') {
        for (const e of o.q.corled || []) { at(e, 'fill', CORES_LED[c.props.cor].cor); if (aparencia === 'arte') at(e, 'stroke', CORES_LED[c.props.cor].cor); }
        for (const e of o.q.corluz || []) at(e, 'fill', e.tagName === 'circle' ? `url(#ce-luz-${c.props.cor})` : CORES_LED[c.props.cor].cor);
      }
      if (o.q.alavanca) at(o.q.alavanca[0], 'transform', c.props.fechado ? '' : `rotate(-28 ${aparencia === 'arte' ? -28 : -26} 0)`);
      if (o.q.modo && c.tipo === 'multimetro') texto(o.q.modo[0], c.props.modo === 'R' ? 'Ω' : c.props.modo);
      const deitado = c.rot % 180 === 0, val = c.tipo === 'interruptor' ? '' : d.valor(c.props);
      const lado = deitado ? { x: 0, y: 48, a: 'middle' } : { x: 42, y: -4, a: 'start' };
      for (const [e, k] of [[o.nome, 0], [o.valor, 1], [o.med, 2]]) { at(e, 'text-anchor', lado.a); at(e, 'x', String(lado.x)); at(e, 'y', String(lado.y + k * 15)); }
      const interno = c.tipo === 'no' || (d.valor(c.props) === '' && c.tipo !== 'caixa');
      texto(o.nome, mostrarRotulos && c.tipo !== 'no' ? (interno || !val ? nomeDe(c) : `${nomeDe(c)} · ${val}`) : '');
      at(o.valor, 'display', 'none');
      at(o.med, 'y', String(lado.y + 15));
      o.g.classList.toggle('is-sel', sel === c.id);
      at(o.g, 'aria-label', `${d.nome} ${c.n}${val ? `, ${val}` : ''}${c.tipo === 'interruptor' ? `, ${c.props.fechado ? 'fechado' : 'aberto'}` : ''}`);
      at(o.g, 'aria-pressed', String(sel === c.id));
    }
    for (const f of circ.fios) {
      const o = fdoms.get(f.id) || criarFio(f);
      o.pts = caminho(terminal(f.a), terminal(f.b), f.trajeto);
      const d = desenhoCaminho(o.pts);
      for (const e of [o.alvo, o.linha, o.fluxo]) at(e, 'd', d);
      at(o.linha, 'stroke', cor(f.cor));
      // seta no meio do trecho mais longo
      let m = null;
      for (let i = 1; i < o.pts.length; i++) { const a = o.pts[i - 1], b = o.pts[i], L = Math.hypot(b.x - a.x, b.y - a.y); if (!m || L > m.L) m = { L, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, g: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI }; }
      o.meio = m;
      o.sentido = null;
      o.g.classList.toggle('is-sel', sel === f.id);
      at(o.g, 'aria-pressed', String(sel === f.id));
      at(o.g, 'aria-label', `Fio ${CORES_FIO[f.cor][0].toLowerCase()} entre ${descrever(f.a)} e ${descrever(f.b)}`);
    }
  }
  const descrever = ([id, t]) => { const c = compDe(id), d = TIPOS[c.tipo]; return c.tipo === 'no' ? `${d.nome} ${c.n}` : `${d.nome} ${c.n} (${d.term[t]})`; };

  /* aparência que depende da simulação; dt = 0 só atualiza os valores */
  function quadro(info, dt, { reduzido = false } = {}) {
    for (const f of circ.fios) {
      const o = fdoms.get(f.id), i = info.sol.fio.get(f.id) || 0, v = velocidade(i);
      if (!o) continue;
      at(o.fluxo, 'display', v && !reduzido ? 'inline' : 'none');
      if (v && dt && !reduzido) { o.des = (o.des - v * dt) % 22; o.fluxo.setAttribute('stroke-dashoffset', o.des.toFixed(1)); }
      const sent = Math.sign(v);
      if (o.sentido !== sent) {
        o.sentido = sent;
        const cabe = o.meio.L > 34;
        at(o.seta, 'display', sent && cabe ? 'inline' : 'none');
        if (sent) at(o.seta, 'transform', `translate(${o.meio.x} ${o.meio.y}) rotate(${o.meio.g + (sent < 0 ? 180 : 0)})`);
      }
    }
    for (const c of circ.comps) {
      const o = doms.get(c.id), r = info.sol.comp.get(c.id), v = info.vis.get(c.id);
      if (!o || !r) continue;
      const q = o.q, op = (n, x) => { for (const e of q[n] || []) at(e, 'opacity', x.toFixed(2)); };
      if (c.tipo === 'lampada' || c.tipo === 'led') { op('luz', Math.min(1, v.brilho * 1.1)); op('vidro', Math.min(0.95, v.brilho)); }
      else if (c.tipo === 'resistor') op('quente', v.excesso > 1 ? Math.min(0.75, 0.25 + (v.excesso - 1) * 0.2) : 0);
      else if (c.tipo === 'motor') { if (dt && !reduzido) o.ang = (o.ang + v.giro * dt) % 360; at(q.rotor?.[0], 'transform', `rotate(${o.ang.toFixed(1)})`); }
      else if (c.tipo === 'campainha') op('ondas', v.toca ? 1 : 0);
      else if (c.tipo === 'capacitor') { const x = Math.min(1, Math.abs(v.carga)); if (q.carga) at(q.carga[0], 'width', (34 * x).toFixed(1)); op('sinais', x > 0.02 ? 1 : 0); if (q.sinais) at(q.sinais[0], 'transform', v.carga < 0 ? 'scale(-1 1)' : ''); }
      else if (c.tipo === 'fusivel') { for (const e of q.inteiro || []) at(e, 'display', v.queimado ? 'none' : 'inline'); for (const e of q.rompido || []) at(e, 'display', v.queimado ? 'inline' : 'none'); }
      if (q.visor) texto(q.visor[0], v.visor);
      o.g.classList.toggle('is-erro', v.nivel === 'erro'); o.g.classList.toggle('is-aviso', v.nivel === 'aviso');
      texto(o.med, mostrarMedidas && c.tipo !== 'caixa' && !v.visor ? `${medida(Math.abs(r.u), 'V', { zero: 1e-4 })} · ${medida(Math.abs(r.i), 'A')}` : '');
    }
  }

  /* ---------- interação ---------- */
  const achar = (e) => {
    const alvo = e.target instanceof Element ? e.target : null;
    const g = alvo?.closest('.ce-comp'), t = alvo?.closest('.ce-term'), f = alvo?.closest('.ce-fio');
    return g ? { comp: g.dataset.id, t: t ? Number(t.dataset.t) : null } : f ? { fio: f.dataset.fio } : {};
  };
  const perto = (x, y, fora, raio = 24, semComp = null) => {
    let m = null;
    for (const c of circ.comps) TIPOS[c.tipo].term.forEach((_, t) => {
      if (c.id === semComp || (fora && c.id === fora[0] && t === fora[1])) return;
      const p = posTerminal(c, t), d = Math.hypot(p.x - x, p.y - y);
      if (d < raio && (!m || d < m.d)) m = { ref: [c.id, t], d, ...p };
    });
    return m;
  };
  /* o que um componente toca com os terminais livres: outro terminal, um fio, ou o mesmo fio com os dois (entra em série) */
  function encostos(c, R = 9) {
    if (c.tipo === 'no') return null;
    const livre = (t) => !circ.fios.some((f) => (f.a[0] === c.id && f.a[1] === t) || (f.b[0] === c.id && f.b[1] === t));
    const ts = [0, 1].filter(livre).map((t) => {
      const p = posTerminal(c, t), term = perto(p.x, p.y, null, R, c.id), f = term ? null : fioPerto(p.x, p.y, R, c.id);
      return { t, x: p.x, y: p.y, term: term?.ref, fio: f?.id };
    }).filter((q) => q.term || q.fio);
    if (ts.length === 2 && ts[0].fio && ts[0].fio === ts[1].fio) {
      const pts = fdoms.get(ts[0].fio).pts, ini = pts[0];
      const ao1 = (q) => { let s0 = 0; for (let i = 1; i < pts.length; i++) { const m = pontoMaisPerto([pts[i - 1], pts[i]], q.x, q.y); if (m.d <= R) return s0 + Math.hypot(m.x - pts[i - 1].x, m.y - pts[i - 1].y); s0 += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); } return ini ? s0 : 0; };
      return { serie: ts[0].fio, primeiro: ao1(ts[0]) <= ao1(ts[1]) ? 0 : 1 };
    }
    return ts.length ? { ts } : null;
  }
  const fioPerto = (x, y, raio = 12, semComp = null) => { let m = null; for (const f of circ.fios) { if (semComp && (f.a[0] === semComp || f.b[0] === semComp) || !fdoms.has(f.id)) continue; const q = pontoMaisPerto(fdoms.get(f.id).pts, x, y); if (q.d < raio && (!m || q.d < m.d)) m = { id: f.id, ...q }; } return m; };

  function iniciarFio(ref) {
    cancelarFio();
    const p = terminal(ref), g = s('path', { class: 'ce-prov', d: '', stroke: cor(ao.corFio()) });
    gCima.append(g);
    provisorio = { de: ref, g, p };
    svg.classList.add('is-fiando');
    ao.fiando?.(true);
  }
  function moverFio(x, y) {
    if (!provisorio) return;
    const m = perto(x, y, provisorio.de);
    const B = m || { x, y, dx: 0, dy: 0 };
    provisorio.g.setAttribute('d', desenhoCaminho(caminho(terminal(provisorio.de), B)));
    doms.forEach((o, id) => [...o.terms.children].forEach((tg, t) => tg.classList.toggle('is-ima', Boolean(m && m.ref[0] === id && m.ref[1] === t))));
    provisorio.alvo = m;
  }
  function cancelarFio() {
    if (!provisorio) return;
    provisorio.g.remove(); provisorio = null;
    svg.classList.remove('is-fiando');
    svg.querySelectorAll('.is-ima').forEach((e) => e.classList.remove('is-ima'));
    ao.fiando?.(false);
  }
  /* termina o fio num terminal, em outro fio (cria a ramificação) ou, no modo de cliques, num ponto vazio */
  function soltarFio(x, y, clique) {
    const de = provisorio.de, m = perto(x, y, de);
    if (m) { cancelarFio(); ao.ligar(de, m.ref); return true; }
    const f = fioPerto(x, y, 14);
    if (f) { cancelarFio(); ao.ligarNoFio(de, f.id, encaixe(f.x), encaixe(f.y)); return true; }
    if (clique) { const px = encaixe(x), py = encaixe(y); cancelarFio(); const ref = ao.ligarNoVazio(de, px, py); if (ref) { iniciarFio(ref); moverFio(x, y); } return true; }
    cancelarFio();
    return false;
  }

  const dedos = new Map();
  let acao = null;                    // { tipo: 'comp'|'fio'|'tela'|'pinca', … }
  svg.addEventListener('pointerdown', (e) => {
    if (e.button > 1) return;
    dedos.set(e.pointerId, e);
    svg.setPointerCapture?.(e.pointerId);
    if (dedos.size === 2) { const [a, b] = [...dedos.values()]; cancelarFio(); if (acao?.tipo === 'comp' && acao.moveu) ao.fimMover(acao.c.id); acao = { tipo: 'pinca', d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; return; }
    const p = paraMundo(e.clientX, e.clientY), q = e.button === 1 ? {} : achar(e);
    if (provisorio) { acao = { tipo: 'segundo', x0: e.clientX, y0: e.clientY }; moverFio(p.x, p.y); return; }
    if (q.comp != null && q.t != null) { ao.selecionar(q.comp, false); iniciarFio([q.comp, q.t]); acao = { tipo: 'fio', x0: e.clientX, y0: e.clientY }; }
    else if (q.comp != null) { const c = compDe(q.comp); acao = { tipo: 'comp', c, dx: c.x - p.x, dy: c.y - p.y, x0: e.clientX, y0: e.clientY }; ao.selecionar(c.id, true); doms.get(c.id).g.focus({ preventScroll: true }); }
    else if (q.fio != null) { acao = { tipo: 'nada' }; ao.selecionar(q.fio, true, { x: encaixe(p.x), y: encaixe(p.y) }); fdoms.get(q.fio).g.focus({ preventScroll: true }); }
    else { acao = { tipo: 'tela', vx: vista.x, vy: vista.y, x0: e.clientX, y0: e.clientY }; svg.classList.add('is-movendo'); }
    e.preventDefault();
  });
  svg.addEventListener('pointermove', (e) => {
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, e);
    const p = paraMundo(e.clientX, e.clientY);
    if (provisorio) moverFio(p.x, p.y);
    if (!acao) return;
    if (acao.tipo === 'pinca' && dedos.size === 2) {
      const [a, b] = [...dedos.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2;
      vista.x += x - acao.x; vista.y += y - acao.y; zoom(d / acao.d, x, y); acao.d = d; acao.x = x; acao.y = y; return;
    }
    if (acao.x0 != null && Math.hypot(e.clientX - acao.x0, e.clientY - acao.y0) > 5) acao.moveu = true;
    if (!acao.moveu) return;
    if (acao.tipo === 'comp') { const x = encaixe(p.x + acao.dx), y = encaixe(p.y + acao.dy); if (x !== acao.c.x || y !== acao.c.y) ao.mover(acao.c.id, x, y); }
    else if (acao.tipo === 'tela') { vista.x = acao.vx + e.clientX - acao.x0; vista.y = acao.vy + e.clientY - acao.y0; aplicarVista(); }
  });
  const fim = (e) => {
    if (!dedos.delete(e.pointerId)) return;
    const a = acao; acao = null;
    svg.classList.remove('is-movendo');
    if (!a) return;
    const p = paraMundo(e.clientX, e.clientY);
    if (e.type === 'pointercancel') { cancelarFio(); if (a.tipo === 'comp' && a.moveu) ao.fimMover(a.c.id); return; }
    if (a.tipo === 'fio') { if (a.moveu) soltarFio(p.x, p.y, false); }        // sem mover: fica armado e o próximo clique termina
    else if (a.tipo === 'segundo' && provisorio) soltarFio(p.x, p.y, true);
    else if (a.tipo === 'comp') { if (a.moveu) ao.fimMover(a.c.id); else ao.clicar(a.c.id); }
    else if (a.tipo === 'tela' && !a.moveu) ao.selecionar(null, true);
  };
  svg.addEventListener('pointerup', fim);
  svg.addEventListener('pointercancel', fim);
  svg.addEventListener('dblclick', (e) => { const q = achar(e); if (q.fio != null) { const p = paraMundo(e.clientX, e.clientY), m = pontoMaisPerto(fdoms.get(q.fio).pts, p.x, p.y); ao.ramificar(q.fio, encaixe(m.x), encaixe(m.y)); } });
  svg.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.0032), e.clientX, e.clientY); }, { passive: false });

  let larg = 0, alt = 0;
  new ResizeObserver(() => { const r = caixaTela(); if (!r.width) return; if (!larg) enquadrar(); else { vista.x += (r.width - larg) / 2; vista.y += (r.height - alt) / 2; aplicarVista(); } larg = r.width; alt = r.height; }).observe(svg);

  return {
    sincronizar, quadro, zoom, encostos,
    /* há espaço para um componente novo aqui? (longe de outros e dos fios) */
    livre: (x, y) => circ.comps.every((o) => Math.abs(o.x - x) >= 140 || Math.abs(o.y - y) >= 90) && [-60, -30, 0, 30, 60].every((d) => !fioPerto(x + d, y, 34)),
    enquadrar, paraMundo, paraTela, cancelarFio, descrever, nomeDe,
    fiando: () => Boolean(provisorio),
    focar: (id) => (doms.get(id) || fdoms.get(id))?.g.focus({ preventScroll: true }),
    dentro: (x, y) => { const r = caixaTela(); return x > r.left && x < r.right && y > r.top && y < r.bottom; },
    centro: () => { const r = caixaTela(); return paraMundo(r.left + r.width / 2, r.top + r.height / 2); },
    pontoDoFio: (id) => { const m = fdoms.get(id)?.meio; return m && { x: encaixe(m.x), y: encaixe(m.y) }; },
    aparencia: (a) => { aparencia = a; sincronizar(); },
    opcoes: (o) => { if ('rotulos' in o) mostrarRotulos = o.rotulos; if ('medidas' in o) mostrarMedidas = o.medidas; sincronizar(); }
  };
}
