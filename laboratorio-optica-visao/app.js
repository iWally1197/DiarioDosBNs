/* Diário dos BNs — Laboratório de Óptica da Visão: o aplicativo.
   optica.js calcula; retina.js forma a imagem; desenho.js desenha; modulos.js descreve os sete laboratórios; conteudo.js traz
   os textos, etapas e desafios. Aqui ficam o estado, a navegação e os controles, iguais para todos os módulos.
   Toda mudança passa por mudar(); pintar() resolve os painéis visíveis uma vez por quadro. */
import * as O from './optica.js?v=visao-20261230-1';
import { MODULOS, porId, resolver, estado, QUALI, nomePainel, camposLente, trocarTipo, LENTES, nomeLente, textoLente, textoDist, DIST, di, arred } from './modulos.js?v=visao-20261230-1';
import { CONTEUDO, frase } from './conteudo.js?v=visao-20261230-1';
import { criarCena, desenharMancha, desenharFrente, VISTA, s } from './desenho.js?v=visao-20261230-1';
import { pintarImagem, pintarMapa, corMapa, MAPA, FIGURAS } from './retina.js?v=visao-20261230-1';
/* peças comuns às telas de aplicativo do site, reaproveitadas sem mudança do laboratório de lente divergente */
import { h, texto, botIcone, trocarIcone, interruptor } from '../laboratorio-lente-divergente/ui.js?v=lente-20261229-1';
import { icone } from '../laboratorio-lente-divergente/icones.js?v=lente-20261229-1';
import { num, lerNumero } from '../laboratorio-lente-divergente/formato.js?v=lente-20261229-1';

const raiz = document.getElementById('ov'), topo = document.getElementById('ov-topo'), pagina = document.querySelector('.ov-pagina');
const CHAVE = 'diario-bns-optica-visao', URLB = '/laboratorio-optica-visao/';
const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } };
const feitos = new Set([].concat(ler().feitos || []).filter((x) => typeof x === 'string'));
const marcarFeito = (id) => { if (feitos.has(id)) return; feitos.add(id); try { localStorage.setItem(CHAVE, JSON.stringify({ feitos: [...feitos] })); } catch { /* sem armazenamento */ } };
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches || /a11y-motion-(reduced|minimal)/.test(document.body.className);
const estreita = matchMedia('(max-width: 1023px)');

/* ================= estado ================= */
const VER = { raios: [true, true, true, true, true], prolong: true, nomes: true, medidas: true, fantasma: false, ponta: false };
const guardados = {};                                      // cada laboratório lembra onde o estudante parou
let m = null, e = null, vista = null, modoCena = 'corte', figura = 'letras', ver = structuredClone(VER), fator = 1;
let modo = 'livre', passo = 0, previsto = null, etapaOk = false, desafio = 0, retorno = null, resolvido = false;
let aba = 'olho', painelAberto = true, gaveta = false, menuAberto = false, lupa = { cx: VISTA.x + VISTA.w / 2, cy: 0, k: 1 };
let r = {}, quadro = 0, tImg = 0, custo = 0, animando = 0;
const D = () => CONTEUDO[m.id].desafios[desafio], G = () => CONTEUDO[m.id].guia[passo];
const escondido = (c) => modo === 'desafio' && !resolvido && (c.grau || ['pot', 'vit'].includes(c.id)), livre = (c) => !(c.off?.(e)) && (c.daLente || modo !== 'desafio' || resolvido || (D().livres || []).includes(c.id));
const lenteAtiva = () => (m.lenteAtiva ? m.lenteAtiva(e) : e.lente);
const ctx = () => ({ e, m, vista: vista.id, ver, av: new Proxy({}, { get: (_, p) => (r[p] || resolver(m, e, [p])[p]).av }) });

function mudar(fn) { fn(e); if (retorno && !resolvido) { retorno = null; montarFaixa(); } pintar(); }
function pintar() { if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; desenhar(); }); }

/* ================= barra superior ================= */
const segmentos = (rotulo, itens, fn, id) => { const bs = itens.map(([k, t]) => h('button', { type: 'button', class: 'ov-seg-b', 'data-k': k, onclick: () => fn(k) }, t)); return { e: h('div', { class: 'ov-seg', role: 'group', 'aria-label': rotulo, id }, bs), marcar: (k) => bs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k))) }; };
const segModo = segmentos('Modo de aprendizagem', [['livre', 'Livre'], ['guiado', 'Guiado'], ['desafio', 'Desafio']], (k) => trocarModo(k), 'ov-modos');
const bMenu = botIcone('Laboratórios', 'menu', () => abrirMenu(!menuAberto), { id: 'ov-b-menu', 'aria-controls': 'ov-menu' });
const bPainel = botIcone('Painel de propriedades', 'painel', () => abrirPainel(!(estreita.matches ? gaveta : painelAberto)), { atalho: 'P', id: 'ov-b-painel', 'aria-controls': 'ov-lado' });
const bCheia = botIcone('Tela cheia', 'cheia', () => telaCheia(), { atalho: 'F', id: 'ov-cheia', lado: 'baixo-fim' });
const bReiniciar = h('button', { type: 'button', class: 'ld-op', id: 'ov-reiniciar', 'aria-label': 'Reiniciar este laboratório', onclick: () => reiniciar() }, icone('reiniciar'), h('span', {}, 'Reiniciar'));
topo.prepend(bMenu); topo.append(segModo.e, h('span', { class: 'ld-espaco' }), h('div', { class: 'ld-topo-d' }, bReiniciar, bPainel, bCheia));

/* ================= menu lateral ================= */
const irPara = (id) => (ev) => { if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return; ev.preventDefault(); if (id !== (m?.id || '')) { history.pushState(null, '', id ? `${URLB}?lab=${id}` : URLB); rota(true); } abrirMenu(false); };
const itensMenu = [h('a', { class: 'ov-item', href: URLB, 'data-lab': '', onclick: irPara('') }, 'Visão geral'), h('hr'), ...MODULOS.map((x) => h('a', { class: 'ov-item', href: `${URLB}?lab=${x.id}`, 'data-lab': x.id, onclick: irPara(x.id) }, x.nome))];
const dialogo = (id) => document.getElementById(`ov-d-${id}`).showModal(), extra = (t, fn) => h('button', { type: 'button', class: 'ov-item is-fraco', onclick: () => { abrirMenu(false); fn(); } }, t);
const menu = h('nav', { class: 'ov-menu', id: 'ov-menu', 'aria-label': 'Laboratórios da visão' }, itensMenu, h('span', { class: 'ld-espaco' }), extra('Como usar', () => (window.__tutorialBNs?.abrir ? window.__tutorialBNs.abrir('boas-vindas') : dialogo('atalhos'))), extra('Modelo e limites', () => dialogo('modelo')), extra('Atalhos', () => dialogo('atalhos')), extra('Para o professor', () => dialogo('professor')), h('a', { class: 'ov-item is-fraco', href: '/laboratorio/' }, 'Outros laboratórios'));

/* ================= centro ================= */
const faixa = h('section', { class: 'ld-faixa ov-faixa', id: 'ov-faixa', hidden: true, 'aria-live': 'polite' });
const barraVista = h('div', { class: 'ov-barra' }), grade = h('div', { class: 'ov-grade', id: 'ov-grade' });
const nota = h('p', { class: 'ld-nota', id: 'ov-nota', role: 'status' });
const bRaio = [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', class: `ld-leg ov-r${n}`, id: `ov-raio-${n}`, 'aria-label': `Raio ${n}: mostrar ou ocultar`, onclick: () => { ver.raios[n - 1] = !ver.raios[n - 1]; pintar(); } }, h('b', { class: 'ld-num' }, String(n))));
const chave = (k, t, traco) => { const b = h('button', { type: 'button', class: 'ld-leg', id: `ov-v-${k}`, onclick: () => { ver[k] = !ver[k]; pintar(); } }, traco ? s('svg', { viewBox: '0 0 26 10', class: `ld-traco ${traco}`, 'aria-hidden': 'true' }, s('path', { d: 'M1 5h24' })) : null, h('span', {}, t)); b.dataset.k = k; return b; };
const chaves = [chave('prolong', 'Prolongamentos', 'is-tracejado ld-c0'), chave('fantasma', 'Sem a lente', 'ld-c0 ov-fino-t'), chave('ponta', 'Imagem'), chave('nomes', 'Nomes'), chave('medidas', 'Medidas')];
const zoomTxt = h('output', { class: 'ld-zoom-v', id: 'ov-zoom', 'aria-label': 'Zoom' });
const bRetina = h('button', { type: 'button', class: 'ld-leg', id: 'ov-ver-retina', onclick: () => irLupa(lupa.k > 2.5 ? null : { cx: (r[vista.paineis[0]]?.av.zret || 0.024) * 1e4 - 30, cy: 0, k: 3.6 }) }, h('span', { class: 'ov-sempre' }, 'Retina de perto'));
const rodape = h('div', { class: 'ld-rodape' }, nota, h('div', { class: 'ld-rodape-l' }, h('div', { class: 'ld-legenda', id: 'ov-legenda', role: 'group', 'aria-label': 'Raios e camadas' }, bRaio, chaves), h('div', { class: 'ld-vista', role: 'group', 'aria-label': 'Zoom' }, bRetina, botIcone('Afastar', 'menos', () => zoom(1 / 1.3), { lado: 'cima', atalho: '-' }), zoomTxt, botIcone('Aproximar', 'mais', () => zoom(1.3), { lado: 'cima', atalho: '+', id: 'ov-z-mais' }), botIcone('Ajustar à tela', 'ajustar', () => irLupa(null), { lado: 'cima', atalho: '0', id: 'ov-z-ajustar' }))));
const centro = h('div', { class: 'ov-centro' }, faixa, barraVista, grade, rodape), inicio = h('div', { class: 'ov-inicio', id: 'ov-inicio' });
let segVista = null, segCena = null, paineis = {};
const selFigura = h('select', { id: 'ov-figura', 'aria-label': 'Figura observada', onchange: () => { figura = selFigura.value; pintar(); } }, FIGURAS.map(([k, t]) => h('option', { value: k }, t)));

/** Um painel = cena em corte + imagem na retina + mancha. */
function criarPainel(id) {
  const nome = nomePainel(m, e, id), cena = criarCena(nome), sit = h('span', { class: 'ov-sit' }), canvas = h('canvas', { width: 200, height: 200, role: 'img' }), mancha = s('svg', { class: 'ov-mancha-svg', role: 'img' }), escala = h('figcaption', {});
  cena.ver(lupa); ligarLupa(cena);
  const no = h('section', { class: 'ov-painel', 'data-painel': id, 'aria-label': nome }, h('header', {}, h('h2', {}, nome), sit), h('div', { class: 'ov-cena' }, cena.no), h('div', { class: 'ov-imgs' }, h('figure', {}, canvas, h('figcaption', {}, 'Imagem vista')), h('figure', { class: 'ov-f-mancha' }, mancha, escala)));
  return { no, cena, canvas, mancha, escala, sit, nome, chaveImg: '' };
}
function trocarVista(id) {
  const antes = vista?.paineis || []; vista = m.vistas.find((v) => v.id === id) || m.vistas[0]; paineis = Object.fromEntries(vista.paineis.map((p) => [p, criarPainel(p)]));
  grade.replaceChildren(...vista.paineis.map((p) => paineis[p].no)); grade.dataset.n = vista.paineis.length; segVista?.marcar(vista.id); montarResultados();
  /* a lente "entra" aos poucos: o desenho intermediário também é calculado */
  cancelAnimationFrame(animando); const com = vista.paineis.some((p) => /^com/.test(p)), tinha = antes.some((p) => /^com/.test(p));
  if (com && !tinha && antes.length && !calmo()) { const t0 = performance.now(); fator = 0; const anda = (t) => { const x = Math.min(1, Math.max(0, (t - t0) / 700)); fator = x * x * (3 - 2 * x); desenhar(); if (x < 1) animando = requestAnimationFrame(anda); }; animando = requestAnimationFrame(anda); } else fator = 1;
  if ((antes.length === 4) !== (vista.paineis.length === 4) || !antes.length) irLupa(null); pintar();
}

/* ---------- zoom e arraste, iguais em todos os painéis ---------- */
/* com quatro painéis pequenos, a vista começa mais perto do olho */
const lupaBase = () => (vista?.paineis.length === 4 ? { cx: 90, cy: 0, k: 1.3 } : { cx: VISTA.x + VISTA.w / 2, cy: 0, k: 1 });
function irLupa(n) {
  lupa = n ? { ...n } : lupaBase(); const w = VISTA.w / lupa.k / 2, a = VISTA.h / lupa.k / 2; lupa.cx = Math.min(VISTA.x + VISTA.w - w, Math.max(VISTA.x + w, lupa.cx)); lupa.cy = Math.min(VISTA.y + VISTA.h - a, Math.max(VISTA.y + a, lupa.cy));
  for (const p of Object.values(paineis)) p.cena.ver(lupa); texto(zoomTxt, `${num(lupa.k * 100, 0)}%`); bRetina.setAttribute('aria-pressed', String(lupa.k > 2.5));
}
const zoom = (f, cx = lupa.cx, cy = lupa.cy) => { const k = Math.min(8, Math.max(1, lupa.k * f)), q = lupa.k / k; irLupa({ k, cx: cx + (lupa.cx - cx) * q, cy: cy + (lupa.cy - cy) * q }); };
function ligarLupa(cena) {
  const no = cena.no, em = (ev) => { const b = no.getBoundingClientRect(), u = cena.unidadesPorPx(); return [lupa.cx + (ev.clientX - b.left - b.width / 2) * u, lupa.cy + (ev.clientY - b.top - b.height / 2) * u]; }, dedos = new Map(); let dist0 = 0;
  no.addEventListener('wheel', (ev) => { ev.preventDefault(); zoom(Math.exp(-ev.deltaY * 0.0016), ...em(ev)); }, { passive: false });
  no.addEventListener('pointerdown', (ev) => { dedos.set(ev.pointerId, ev); try { no.setPointerCapture(ev.pointerId); } catch { /* ponteiro já solto */ } dist0 = 0; });
  no.addEventListener('pointermove', (ev) => { const a = dedos.get(ev.pointerId); if (!a) return; if (dedos.size === 2) { dedos.set(ev.pointerId, ev); const [p, q] = [...dedos.values()], d = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY); if (dist0) zoom(d / dist0); dist0 = d; return; } const u = cena.unidadesPorPx(); irLupa({ ...lupa, cx: lupa.cx - (ev.clientX - a.clientX) * u, cy: lupa.cy - (ev.clientY - a.clientY) * u }); dedos.set(ev.pointerId, ev); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) no.addEventListener(t, (ev) => { dedos.delete(ev.pointerId); dist0 = 0; });
}

/* ================= painel lateral ================= */
const ABAS = [['olho', 'Olho'], ['lente', 'Lente'], ['resultados', 'Resultados'], ['fund', 'Fundamentação']], abaB = {}, abaP = {};
const lista = h('div', { class: 'ld-abas', role: 'tablist', 'aria-label': 'Painel' }), corpo = h('div', { class: 'ld-painel-c' });
ABAS.forEach(([id, nome], n) => {
  abaB[id] = h('button', { type: 'button', role: 'tab', class: 'ld-aba', id: `ov-t-${id}`, 'aria-controls': `ov-a-${id}`, onclick: () => trocarAba(id), onkeydown: (ev) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (d) { ev.preventDefault(); const k = ABAS[(n + d + 4) % 4][0]; trocarAba(k); abaB[k].focus(); } } }, nome);
  abaP[id] = h('div', { role: 'tabpanel', class: 'ld-pag', id: `ov-a-${id}`, 'aria-labelledby': `ov-t-${id}`, 'data-aba': id }); lista.append(abaB[id]); corpo.append(abaP[id]);
});
function trocarAba(id) { aba = id; for (const k in abaB) { abaB[k].setAttribute('aria-selected', String(k === id)); abaB[k].tabIndex = k === id ? 0 : -1; abaP[k].hidden = k !== id; } corpo.scrollTop = 0; }
const lado = h('aside', { class: 'ld-painel ov-lado pnl-painel', id: 'ov-lado', 'aria-label': 'Propriedades e resultados' }, h('div', { class: 'ld-painel-t' }, lista, botIcone('Recolher painel', 'direita', () => abrirPainel(false), { atalho: 'P', lado: 'esquerda' })), corpo);
function abrirPainel(on) { if (estreita.matches) gaveta = on; else painelAberto = on; arrumar(); if (!on) bPainel.focus({ preventScroll: true }); else if (estreita.matches) abaB[aba].focus({ preventScroll: true }); }
function abrirMenu(on) { menuAberto = on; arrumar(); }
function arrumar() { const p = Boolean(m) && (estreita.matches ? gaveta : painelAberto); raiz.classList.toggle('sem-lado', !p); raiz.classList.toggle('com-menu', menuAberto); lado.inert = !p; bPainel.setAttribute('aria-expanded', String(p)); bPainel.setAttribute('aria-pressed', String(p)); bMenu.setAttribute('aria-expanded', String(menuAberto)); menu.inert = estreita.matches && !menuAberto; }
estreita.addEventListener('change', () => { gaveta = menuAberto = false; arrumar(); });

/* ---------- controles: um só formato para todos os módulos ---------- */
let ativos = [];
function controle(c) {
  const id = `ov-c-${c.id}`;
  if (c.tipo === 'chave') { const { e: no, i } = interruptor(id, c.rot, (x) => mudar(() => c.por(e, x))); return { e: no, atualizar: () => { i.checked = c.ler(e); i.disabled = !livre(c); } }; }
  if (c.tipo === 'escolha') { const sel = h('select', { id, onchange: () => mudar(() => c.por(e, sel.value)) }, c.op.map(([k, t]) => h('option', { value: k }, t))); return { e: h('div', { class: 'ov-linha' }, h('label', { for: id }, c.rot), sel), atualizar: () => { sel.value = c.ler(e); sel.disabled = !livre(c); } }; }
  if (c.tipo === 'dist') {
    const f = h('input', { type: 'range', id, min: 0, max: DIST.length - 1, step: 1, oninput: () => mudar(() => c.por(e, Number(f.value))) }), o = h('output', { for: id });
    return { e: h('div', { class: 'ld-campo ov-dist' }, h('label', { for: id }, c.rot), f, o), atualizar: () => { f.value = c.ler(e); f.disabled = !livre(c); texto(o, textoDist(DIST[c.ler(e)])); f.setAttribute('aria-valuetext', o.textContent); } };
  }
  const nota = c.un === 'di' ? 'dioptrias' : c.un === '°' ? 'graus' : c.un, f = h('input', { type: 'range', id: `${id}-faixa`, min: c.min, max: c.max, step: c.passo, 'aria-label': `${c.rot}, em ${nota}` }), t = h('input', { type: 'text', id, inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', title: `De ${num(c.min, 0)} a ${num(c.max, 0)} ${c.un}` });
  const por = (v) => mudar(() => c.por(e, Math.min(c.max, Math.max(c.min, v)))), mostra = () => (escondido(c) ? '?' : num(c.ler(e), c.casas));
  f.addEventListener('input', () => por(Number(f.value)));
  const aplicar = (fim) => { const n = lerNumero(t.value), ok = Number.isFinite(n) && n >= c.min && n <= c.max; t.setAttribute('aria-invalid', String(!ok && !fim)); if (ok || (fim && Number.isFinite(n))) por(arred(n, 10 ** -c.casas)); if (fim) requestAnimationFrame(() => { t.value = mostra(); }); };
  t.addEventListener('input', () => aplicar(false)); t.addEventListener('change', () => aplicar(true)); t.addEventListener('blur', () => { t.value = mostra(); t.setAttribute('aria-invalid', 'false'); });
  t.addEventListener('keydown', (ev) => { const d = { ArrowUp: 1, ArrowDown: -1 }[ev.key]; if (d) { ev.preventDefault(); por(arred(c.ler(e) + d * c.passo, c.passo)); requestAnimationFrame(() => { t.value = mostra(); }); } else if (ev.key === 'Enter') aplicar(true); });
  return { e: h('div', { class: 'ld-campo' }, h('label', { for: id }, c.rot), f, h('span', { class: 'ld-valor' }, t, h('span', { 'aria-hidden': 'true' }, c.un))), atualizar: () => { const oc = escondido(c); f.disabled = t.disabled = !livre(c); f.value = oc ? (c.min + c.max) / 2 : c.ler(e); f.setAttribute('aria-valuetext', oc ? 'escondido' : `${num(c.ler(e), c.casas)} ${nota}`); if (document.activeElement !== t || t.disabled) t.value = mostra(); } };
}
const grupo = (t, ...f) => h('section', { class: 'ld-grupo' }, t ? h('h2', {}, t) : null, ...f);
let mapas = [], idadeT = null, frente = null, lenteR = null, bAjustar = null;
function montarOlho() {
  const l = m.controles.map((c) => ({ ...controle(c), doOlho: true })); ativos = [...ativos.filter((a) => !a.doOlho), ...l]; const partes = [grupo('Objeto e olho', ...l.map((a) => a.e))]; partes[0].id = 'ov-g-olho'; mapas = []; idadeT = null;
  if (m.id === 'presbiopia') { idadeT = h('p', { class: 'ld-fraco' }); partes[0].append(idadeT); } if (m.dica) partes[0].append(h('p', { class: 'ld-fraco' }, m.dica));
  if (m.mapas) { mapas = m.mapas(e).map(([t]) => { const c = h('canvas', { width: 150, height: 150, role: 'img', 'aria-label': `Mapa de potência: ${t}` }); return { c, e: h('figure', {}, c, h('figcaption', {}, t)) }; }); const cores = Array.from({ length: 8 }, (_, i) => `rgb(${corMapa(MAPA.min + (MAPA.max - MAPA.min) * i / 7)})`); partes.push(grupo('Potência da córnea, vista de frente', h('div', { class: 'ov-mapas' }, mapas.map((x) => x.e)), h('div', { class: 'ov-escala-m', 'aria-hidden': 'true' }, h('i', { style: `background:linear-gradient(90deg,${cores.join(',')})` }), h('span', {}, `${MAPA.min} di`), h('span', {}, `${(MAPA.min + MAPA.max) / 2} di`), h('span', {}, `${MAPA.max} di`)))); }
  abaP.olho.replaceChildren(...partes);
}
const ICONES = { convergente: 'M10 3q8 9 0 18q-1.500 0-1.500 0q-8-9 0-18z', divergente: 'M6 3h12q-6 9 0 18H6q6-9 0-18z', cilindrica: 'M7 4v16M17 4v16M7 4q5 3 10 0M7 20q5 3 10 0M12 5.500v16', torica: 'M12 4a8 8 0 1 0 .01 0M6 17 18 7M12 8v8', bifocal: 'M12 4a8 8 0 1 0 .01 0M7.500 14h9q-1 4-4.500 4t-4.500-4z', progressiva: 'M12 4a8 8 0 1 0 .01 0M7 9.500h10M8.500 13h7M10 16.500h4' };
const iconeLente = (t) => s('svg', { viewBox: '0 0 24 24', class: 'ld-ic', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-hidden': 'true' }, s('path', { d: ICONES[t] }));
const RESUMO = { convergente: 'Junta os raios. Potência positiva, igual em todas as direções.', divergente: 'Abre os raios. Potência negativa, igual em todas as direções.', cilindrica: 'Sem potência ao longo do eixo; potência máxima na perpendicular.', torica: 'Soma esfera e cilindro: duas potências, uma em cada direção.', bifocal: 'Duas regiões: longe em cima, perto embaixo, com uma divisa.', progressiva: 'A potência cresce aos poucos de cima para baixo, pelo corredor central.', rgp: 'Pequena e rígida, apoiada na córnea. A lágrima preenche o espaço embaixo dela.', escleral: 'Maior, apoiada na parte branca do olho, sem tocar a córnea. O espaço fica cheio de líquido.', lio: 'Fica dentro do olho, quase no lugar do cristalino. Tem foco fixo.' };
function montarLente() {
  const esp = m.especiais?.[e.corr], l = esp ? null : lenteAtiva(), partes = [], tipo = esp ? e.corr : l.tipo, remontar = () => { montarLente(); pintar(); };
  const botoes = (rot, itens, on, fn, ic) => h('div', { class: ic ? 'ov-tipos' : 'ov-corr', role: 'group', 'aria-label': rot }, itens.map(([k, t]) => h('button', { type: 'button', class: 'ld-op ov-tipo', 'data-k': k, 'aria-pressed': String(on === k), onclick: () => { mudar(() => fn(k)); remontar(); abaP.lente.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }); } }, ic ? iconeLente(k) : null, t)));
  if (m.correcoes) partes.push(grupo('Tipo de correção', botoes('Tipo de correção', m.correcoes, e.corr, (k) => { e.corr = k; if (k === 'contato') for (const x of [e.lente, e.lod, e.loe]) if (x) x.olhar = 0; })));
  if (m.dois) partes.push(grupo('Olho em edição', botoes('Olho em edição', [['lod', 'Direito'], ['loe', 'Esquerdo']], e.lado, (k) => { e.lado = k; })));
  if (!esp) { const b = grupo('Biblioteca de lentes', botoes('Biblioteca de lentes', LENTES, l.tipo, (k) => trocarTipo(l, k), true)); b.id = 'ov-g-lentes'; partes.push(b); }
  const cs = (esp || camposLente(l, e.corr === 'contato')).map((c) => ({ ...controle({ ...c, off: null, daLente: true }), daLente: true })); ativos = [...ativos.filter((a) => !a.daLente), ...cs];
  frente = esp ? null : s('svg', { class: 'ov-frente', role: 'img', 'aria-label': `Lente ${nomeLente(tipo).toLowerCase()} vista de frente` }); lenteR = h('output', { class: 'ov-receita' });
  bAjustar = h('button', { type: 'button', class: 'ld-op', id: 'ov-ajustar', onclick: () => { mudar(() => m.ajustar(e)); remontar(); } }, 'Ajustar para corrigir');
  partes.push(grupo(nomeLente(tipo), h('p', { class: 'ld-fraco' }, RESUMO[tipo]), frente, lenteR, ...cs.map((a) => a.e), bAjustar)); abaP.lente.replaceChildren(...partes);
}

/* ---------- resultados ---------- */
const colunas = () => (m.dois && vista.paineis.length > 2 ? vista.paineis.slice(2) : vista.paineis), CURTO = { sem: 'Sem', com: 'Com', jovem: 'Boa', semOD: 'Direito', semOE: 'Esquerdo', comOD: 'Direito', comOE: 'Esquerdo', cris: 'Com cristalino', normal: 'Normal' };
const LINHAS = [
  ['tipo', 'Tipo de lente', (a, c) => (c.especial ? nomeLente(c.especial) : c.lente ? nomeLente(c.lente.tipo) : 'nenhuma')],
  ['lente', 'Potência da lente', (a, c) => (c.especial === 'lio' ? di(e.lio) : c.especial ? `frente ${num(O.P_CORNEA + e.frente, 1)} di` : c.lente ? textoLente(c.lente) : '—')],
  ['olho', 'Potência do olho', (a) => `${num(a.potOlho, 1)} di`], ['acom', 'Acomodação usada', (a) => (a.olho.meio === 'cristalino' ? `${num(a.acom, 2)} di` : 'não há')],
  ['f', 'Distância focal do olho', (a) => `${num(O.K.n / a.potOlho * 1e3, 1)} mm`],
  ['foco', 'Foco, objeto no infinito', (a) => posicao(a.focosLonge)], ['imagem', 'Imagem deste objeto', (a) => posicao(a.focos)], ['retina', 'Retina', (a) => `${num(a.zret * 1e3, 1)} mm`],
  ['dif', 'Imagem − retina', (a) => posicao(a.focos, a.zret, true)], ['erro', 'Erro de foco', (a) => (a.erro.cil > 0.05 ? `${di(a.erro.l1)} e ${di(a.erro.l2)}` : di(a.erro.media))],
  ['mancha', 'Mancha na retina', (a) => `${num(a.borrao.maior, 1)}′`], ['tam', 'Tamanho da imagem', (a) => `${num(a.escala * 100, 1)}%`], ['est', 'Estado da correção', (a, c, p) => (/^com/.test(p) ? estado(a, true) : estado(a, false))]];
function posicao(l, zero = 0, sinal = false) { const t = (z) => (z === Infinity ? '∞' : `${sinal && z - zero > 5e-5 ? '+' : ''}${num((z - zero) * 1e3, 1)}`), [a, b] = l.map(t); return a === b ? (a === '∞' ? 'não se forma' : `${a} mm`) : `${a} e ${b} mm`; }
let celulas = {};
function montarResultados() {
  celulas = {}; const cols = colunas(), largas = cols.length > 1;
  abaP.resultados.replaceChildren(h('table', { class: 'ld-tabela ov-tabela', id: 'ov-resultados' }, h('caption', { class: 'sr-only' }, 'Resultados calculados'), h('thead', {}, h('tr', {}, h('td', {}), cols.map((p) => h('th', { scope: 'col' }, largas ? CURTO[p] : nomePainel(m, e, p))))), h('tbody', {}, LINHAS.map(([k, t]) => h('tr', {}, h('th', { scope: 'row' }, t), cols.map((p) => (celulas[`${k}:${p}`] = h('td', { 'data-r': k, 'data-p': p }))))))),
    grupo(null, h('p', { class: 'ld-fraco' }, 'Posições medidas a partir da frente da córnea. “Imagem − retina” negativo: a imagem se forma antes da retina.'), h('p', { class: 'ld-fraco' }, 'Erro de foco positivo: o conjunto converge demais. Mancha: tamanho aparente do borrão de um ponto, em minutos de arco (60′ = 1°). Tamanho da imagem: comparado ao de um olho sem erro.')));
}
function montarFund() {
  const c = CONTEUDO[m.id]; abaP.fund.replaceChildren(h('section', { class: 'ld-grupo ov-fund' }, h('h2', {}, 'Fundamentação óptica'), h('dl', {}, c.fund.map(([t, x]) => [h('dt', {}, t), h('dd', {}, x)]))), grupo('Relações úteis', c.eq.map((q) => h('p', { class: 'ov-eq' }, q)), h('p', { class: 'ld-fraco' }, c.eqx)), grupo('Limites', h('p', { class: 'ld-fraco' }, 'Modelo didático, com um olho médio simplificado. Não serve para diagnóstico nem para receita de óculos.'), h('button', { type: 'button', class: 'ld-op', onclick: () => dialogo('modelo') }, 'Ver o modelo')));
}

/* ================= desenho ================= */
function desenhar() {
  if (!m) return; r = resolver(m, e, vista.paineis, fator);
  /* etapa de previsão: os raios e a imagem só aparecem depois da resposta */
  const tapa = modo === 'guiado' && Boolean(G().tapa) && previsto == null, verd = tapa ? { ...ver, tapa, raios: ver.raios.map(() => false), medidas: false, ponta: false } : ver; grade.classList.toggle('is-tapada', tapa); lado.classList.toggle('is-tapado', tapa);
  for (const p of vista.paineis) {
    const { cena, av } = r[p], P = paineis[p]; let fantasma = null;
    if (ver.fantasma && cena.lente) fantasma = O.avaliar({ olho: { ...cena.olho, auto: false, acom: av.acom }, lente: null, dist: cena.dist, pupila: cena.pupila / 1e3, pontos: 20 });
    P.cena.desenhar({ av, ver: verd, lente: cena.lente, fator, modo: modoCena, eixo: m.eixo?.(e) ?? 90, normal: cena.normal, fantasma });
    const q = O.qualidade(av); texto(P.sit, tapa ? 'Responda para ver os raios' : estado(av, /^com/.test(p))); P.sit.dataset.q = tapa ? '' : q; P.cena.no.setAttribute('aria-label', tapa ? P.nome : `${P.nome}. ${estado(av, false)}. Imagem ${QUALI[q]}.`);
  }
  /* em aparelhos lentos, os raios seguem o dedo e a imagem vem logo atrás */
  tImg ||= setTimeout(() => { tImg = 0; const t0 = performance.now(); imagens(); custo = performance.now() - t0; }, custo > 24 ? Math.min(180, 2 * custo) : 0);
  for (const a of ativos) a.atualizar();
  for (const p of colunas()) for (const [k, , fn] of LINHAS) texto(celulas[`${k}:${p}`], tapa || modo === 'desafio' && !resolvido && ['erro', 'olho', 'f', 'retina'].includes(k) ? '?' : fn(r[p].av, r[p].cena, p));
  if (idadeT) texto(idadeT, `Em média, ${num(e.amp, 1)} di corresponde a cerca de ${num(Math.max(8, O.idadeTipica(e.amp)), 0)} anos.`);
  if (bAjustar) bAjustar.hidden = modo === 'desafio' && !resolvido;
  if (!m.especiais?.[e.corr]) { const l = lenteAtiva(); desenharFrente(frente, l); texto(lenteR, textoLente(l) + (/bif|prog/.test(l.tipo) ? ` · aqui ${di(O.media(O.matrizLente(l)))}` : '')); } else texto(lenteR, e.corr === 'lio' ? di(e.lio) : `superfície da frente: ${num(O.P_CORNEA + e.frente, 1)} di`);
  bRaio.forEach((b, i) => b.setAttribute('aria-pressed', String(ver.raios[i]))); for (const b of chaves) { b.setAttribute('aria-pressed', String(ver[b.dataset.k])); b.hidden = (b.dataset.k === 'ponta' && (Boolean(m.meridianos) || m.id === 'ceratocone')) || (b.dataset.k === 'fantasma' && modoCena !== 'corte'); }
  texto(nota, tapa ? 'Pense no caminho da luz e responda.' : modo === 'desafio' && !resolvido ? 'O grau do olho está escondido. Use os raios, a mancha e a imagem para decidir.' : frase(m, r));
  if (modo === 'guiado') conferirEtapa();
}
function imagens() {
  if (!m) return; let maior = 0; for (const p of vista.paineis) if (r[p]) maior = Math.max(maior, r[p].av.borrao.maior); const lim = [10, 30, 60, 120, 240].find((x) => x >= maior * 0.62) || 480;
  for (const p of vista.paineis) {
    if (!r[p]) continue; const { av } = r[p], P = paineis[p], k = `${figura}|${lim}|${av.escala.toFixed(3)}|${Array.from(av.mancha.slice(0, 24), (v) => v.toFixed(2))}`; if (k === P.chaveImg) continue; P.chaveImg = k;
    pintarImagem(P.canvas, av, figura); P.canvas.setAttribute('aria-label', `Imagem ${QUALI[O.qualidade(av)]}`); desenharMancha(P.mancha, av, lim); P.mancha.setAttribute('aria-label', `Mancha de um ponto na retina: ${num(av.borrao.maior, 1)} por ${num(av.borrao.menor, 1)} minutos de arco`); texto(P.escala, `Mancha · raio ${lim}′`);
  }
  if (mapas.length) { const k = JSON.stringify([e.S, e.C, e.eixo, e.dk, e.sig, e.cy]); if (mapas.k !== k) { mapas.k = k; m.mapas(e).forEach(([, o], i) => pintarMapa(mapas[i].c, o)); } }
}

/* ================= modos ================= */
const botao = (t, tipo, fn, at = {}) => h('button', { type: 'button', class: `ld-op ${tipo}`, onclick: fn, ...at }, t);
const sorteio = (n) => Math.floor(Math.random() * n);
function trocarModo(k) {
  if (modo === k && k !== 'livre') return; modo = k; retorno = null; resolvido = false; segModo.marcar(k); faixa.hidden = k === 'livre'; ver = structuredClone(VER);
  if (k === 'guiado') { e = m.inicio(); abrirEtapa(0); } else if (k === 'desafio') { e = m.inicio(); abrirDesafio(Math.max(0, CONTEUDO[m.id].desafios.findIndex((d, i) => !feitos.has(`${m.id}:d${i}`)))); } else { montarLente(); pintar(); }
}
function reiniciar() { if (!m) return; ver = structuredClone(VER); irLupa(null); if (modo === 'guiado') { e = m.inicio(); return abrirEtapa(0); } if (modo === 'desafio') return abrirDesafio(desafio); e = m.inicio(); figura = selFigura.value = m.figura || 'letras'; montarLente(); trocarVista(m.vistas[0].id === 'normal' || m.vistas[0].id === 'cris' ? m.vistas[0].id : 'lado'); }
function abrirEtapa(n) { passo = n; previsto = null; etapaOk = false; const g = G(); g.ap?.(e); if (g.ap || !n) montarLente(); trocarVista(g.vista); montarFaixa(); if (g.faz) trocarAba(/lente|Lente|cilindro|esférico|olhar|Escolha/.test(g.faz) && !/^(Ligue|Afaste|Aproxime|Leve)/.test(g.faz) ? 'lente' : 'olho'); }
function conferirEtapa() { const g = G(); if (etapaOk || !g.ok || !g.ok(ctx())) return; etapaOk = true; montarFaixa(); if (passo === CONTEUDO[m.id].guia.length - 1) marcarFeito(`${m.id}:g`); }
function abrirDesafio(n) { desafio = n; resolvido = false; retorno = null; e = m.inicio(); D().ini(e, sorteio); montarOlho(); montarLente(); trocarVista(D().vista); trocarAba(D().semLente || D().livres?.length === 1 && D().vista === 'sem' ? 'olho' : 'lente'); montarFaixa(); }
function conferir() { const v = D().ok(ctx()); resolvido = v === true; retorno = v === true ? D().ex(ctx()) : v; if (resolvido) { marcarFeito(`${m.id}:d${desafio}`); if (m.vistas.some((x) => x.id === 'lado')) trocarVista('lado'); } montarFaixa(); pintar(); faixa.querySelector('.ld-retorno')?.focus({ preventScroll: true }); }
function montarFaixa() {
  if (modo === 'livre') { faixa.replaceChildren(); return; } const T = CONTEUDO[m.id], val = (x) => (typeof x === 'function' ? x(ctx()) : x), sair = botIcone('Sair para o modo livre', 'fechar', () => trocarModo('livre'), { lado: 'baixo-fim' });
  if (modo === 'desafio') {
    const n = T.desafios.length; faixa.replaceChildren(h('div', { class: 'ld-f-corpo' }, h('h2', {}, h('small', {}, `Desafio ${desafio + 1} de ${n}${feitos.has(`${m.id}:d${desafio}`) ? ', resolvido' : ''}`), D().t), h('p', {}, D().x), retorno ? h('p', { class: `ld-retorno ${resolvido ? 'is-ok' : 'is-nao'}`, tabindex: '-1' }, h('b', {}, resolvido ? 'Certo. ' : 'Ainda não. '), retorno) : null),
      h('div', { class: 'ld-f-acoes' }, resolvido ? null : botao('Conferir', 'is-primario', conferir, { id: 'ov-conferir' }), resolvido ? botao('Outro olho', 'is-discreto', () => abrirDesafio(desafio)) : null, n > 1 ? botao(desafio ? 'Desafio 1' : 'Desafio 2', resolvido && !desafio ? 'is-primario' : 'is-discreto', () => abrirDesafio(desafio ? 0 : 1)) : null, sair)); return;
  }
  const g = G(), n = T.guia.length, pronto = g.q ? previsto != null : g.ok ? etapaOk : true;
  const corpo = g.q ? (previsto == null ? h('div', { class: 'ld-pergunta' }, h('p', { id: 'ov-q' }, h('b', {}, 'Preveja. '), g.q.p), h('div', { class: 'ld-opcoes', role: 'group', 'aria-labelledby': 'ov-q' }, g.q.op.map((t, i) => h('button', { type: 'button', class: 'ld-opcao', onclick: () => { previsto = i; if (passo === n - 1) marcarFeito(`${m.id}:g`); montarFaixa(); pintar(); faixa.querySelector('.ld-explica')?.focus({ preventScroll: true }); } }, t)))) : h('p', { class: 'ld-explica', tabindex: '-1' }, h('b', {}, previsto === g.q.c ? 'Isso mesmo. ' : `A resposta é “${g.q.op[g.q.c]}”. `), val(g.ex)))
    : etapaOk ? h('p', { class: 'ld-explica', tabindex: '-1' }, h('b', {}, 'Observe. '), val(g.ex)) : h('p', { class: 'ld-tarefa' }, h('b', {}, 'Experimente. '), g.faz);
  faixa.replaceChildren(h('div', { class: 'ld-f-corpo' }, h('h2', {}, h('small', {}, `Etapa ${passo + 1} de ${n}`), g.t), pronto ? null : h('p', {}, g.x), corpo),
    h('div', { class: 'ld-f-acoes' }, passo ? botao('Voltar', 'is-discreto', () => voltarEtapa(passo - 1)) : null, passo < n - 1 ? botao(pronto ? 'Próxima etapa' : 'Pular', pronto ? 'is-primario' : 'is-discreto', () => { completar(); abrirEtapa(passo + 1); }) : pronto ? botao('Ir para os desafios', 'is-primario', () => trocarModo('desafio')) : null, sair));
}
/* pular ou voltar refaz o preparo das etapas anteriores, para cada etapa sempre começar do estado que ela supõe */
function completar() { if (etapaOk || !G().ok) return; m.ajustar(e); if (m.id === 'afacia' && passo >= 2) { e.corr = 'lio'; m.ajustar(e); } }
function voltarEtapa(n) { e = m.inicio(); const g = CONTEUDO[m.id].guia; for (let i = 0; i < n; i++) g[i].ap?.(e); montarOlho(); abrirEtapa(n); }

/* ================= página inicial ================= */
let miniaturas = [];
function montarInicio() {
  if (inicio.childElementCount) { atualizarFeitos(); return; } const lista = h('ul', { class: 'ov-lista', id: 'ov-lista' });
  for (const x of MODULOS) {
    const est = x.inicio(), p = x.dois ? 'semOE' : 'sem', c = resolver(x, est, [p])[p], cena = criarCena(`Olho com ${x.nome.toLowerCase()}: ${estado(c.av, false).toLowerCase()}`);
    cena.desenhar({ av: c.av, ver: { raios: [true, true, true, true, true], prolong: true }, lente: null, fator: 1, modo: x.meridianos ? 'persp' : 'corte', eixo: x.eixo?.(est) ?? 90, normal: c.cena.normal }); cena.ver({ cx: 70, cy: 0, k: 1.12 });
    const f = h('small', { 'data-f': x.id }); lista.append(h('li', {}, h('a', { href: `${URLB}?lab=${x.id}`, onclick: irPara(x.id) }, h('span', { class: 'ov-mini' }, cena.no), h('span', { class: 'ov-l-t' }, h('b', {}, x.nome), h('span', {}, x.resumo), f))));
  }
  inicio.append(h('header', {}, h('h2', {}, 'Laboratório de óptica da visão'), h('p', {}, 'Escolha uma condição visual, siga a luz dentro do olho e descubra por que cada lente corrige. Os desenhos abaixo já são calculados pelo modelo.')), lista, h('p', { class: 'ov-aviso' }, 'Ferramenta didática de óptica. Não faz diagnóstico nem substitui a consulta com oftalmologista.')); atualizarFeitos();
}
function atualizarFeitos() { for (const x of MODULOS) { const n = [...feitos].filter((k) => k.startsWith(`${x.id}:d`)).length, g = feitos.has(`${x.id}:g`); texto(inicio.querySelector(`[data-f="${x.id}"]`), [g ? 'experiência guiada feita' : '', n ? `${n} de ${CONTEUDO[x.id].desafios.length} desafios` : ''].filter(Boolean).join(' · ')); } }

/* ================= rota ================= */
function rota(foco = false) {
  if (m) guardados[m.id] = { e, vista: vista.id, ver, figura, modoCena }; const id = new URLSearchParams(location.search).get('lab'), novo = porId(id); cancelAnimationFrame(animando); fator = 1;
  m = novo || null; modo = 'livre'; retorno = null; faixa.hidden = true; faixa.replaceChildren(); gaveta = false; segModo.marcar('livre'); raiz.classList.toggle('no-inicio', !m); pagina.classList.toggle('no-inicio', !m);
  for (const a of itensMenu) if (a.dataset?.lab != null) { if (a.dataset.lab === (m?.id || '')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  document.title = `${m ? `${m.nome} — ` : ''}Laboratório de óptica da visão — Diário dos BNs`; texto(document.getElementById('ov-h1'), m ? m.nome : 'Óptica da visão');
  if (!m) { montarInicio(); arrumar(); if (foco) inicio.scrollTop = 0; return; }
  const g = guardados[m.id]; e = g?.e || m.inicio(); ver = g?.ver || structuredClone(VER); figura = selFigura.value = g?.figura || m.figura || 'letras'; modoCena = g?.modoCena || m.modos?.[0][0] || 'corte'; ativos = []; vista = null;
  segVista = segmentos('Comparação', m.vistas.map((v) => [v.id, v.nome]), trocarVista, 'ov-vistas'); segCena = m.modos ? segmentos('Representação', m.modos, (k) => { modoCena = k; segCena.marcar(k); pintar(); }, 'ov-cenas') : null; segCena?.marcar(modoCena);
  barraVista.replaceChildren(segVista.e, ...(segCena ? [segCena.e] : []), h('span', { class: 'ld-espaco' }), h('label', { class: 'ov-figura' }, h('span', {}, 'Figura'), selFigura));
  montarOlho(); montarLente(); montarFund(); trocarAba('olho'); arrumar(); trocarVista(g?.vista || (['normal', 'cris'].includes(m.vistas[0].id) ? m.vistas.at(m.id === 'afacia' ? 3 : 0).id : 'lado')); if (foco) document.getElementById('ov-h1').focus?.({ preventScroll: true });
}
addEventListener('popstate', () => rota(true));

/* ================= tela cheia, diálogos e atalhos ================= */
const emCheia = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement), doc = document.documentElement;
async function telaCheia() { try { if (emCheia()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else await (doc.requestFullscreen || doc.webkitRequestFullscreen).call(doc); } catch { texto(nota, 'Este navegador não permite tela cheia. O laboratório já ocupa a janela inteira.'); } }
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => trocarIcone(bCheia, emCheia() ? 'sair' : 'cheia', emCheia() ? 'Sair da tela cheia' : 'Tela cheia'));
for (const d of document.querySelectorAll('.ov-pagina .ld-dialogo')) { d.querySelector('[data-fechar]').addEventListener('click', () => d.close()); d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); }); }
document.addEventListener('keydown', (ev) => {
  if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('dialog[open]') || ev.target.closest?.('input[type=text], select, textarea, .tut-raiz')) return; const k = ev.key.toLowerCase();
  if (k === 'escape') { if (gaveta) abrirPainel(false); else if (menuAberto) { abrirMenu(false); bMenu.focus(); } return; } if (k === 'f') { telaCheia(); return; } if (!m) return;
  if (/^[1-5]$/.test(k)) { ver.raios[k - 1] = !ver.raios[k - 1]; pintar(); return; }
  const f = { t: () => { ver.prolong = !ver.prolong; pintar(); }, n: () => { ver.nomes = !ver.nomes; pintar(); }, m: () => { ver.medidas = !ver.medidas; pintar(); }, p: () => abrirPainel(!(estreita.matches ? gaveta : painelAberto)), 0: () => irLupa(null), '+': () => zoom(1.3), '=': () => zoom(1.3), '-': () => zoom(1 / 1.3), c: () => trocarVista({ sem: 'com', com: 'lado' }[vista.id] || 'sem') }[k]; if (f) { ev.preventDefault(); f(); }
});
/* o tutorial abre a aba do controle que vai mostrar */
window.__paineisBNs = { revelar(no) { const p = no.closest('.ld-pag'); if (!p && !lado.contains(no)) return false; abrirPainel(true); if (p) trocarAba(p.dataset.aba); return true; }, instantaneo: () => ({ aba, gaveta, painelAberto }), restaurar(x) { if (!x) return; ({ gaveta, painelAberto } = x); trocarAba(x.aba); arrumar(); } };

raiz.replaceChildren(menu, h('div', { class: 'ov-fundo', onclick: () => { menuAberto = gaveta = false; arrumar(); } }), inicio, centro, lado); rota();
/* para os testes de navegador */
window.__visao = { estado: () => structuredClone({ lab: m?.id || null, e, vista: vista?.id, modo, passo, desafio, resolvido, etapaOk, ver, lupa }), av: (p) => { const a = resolver(m, e, [p])[p].av; return { focos: a.focos, zret: a.zret, erro: a.erro, borrao: a.borrao, escala: a.escala, acom: a.acom }; }, por: (fn) => { mudar((x) => Object.assign(x, fn)); montarLente(); } };
