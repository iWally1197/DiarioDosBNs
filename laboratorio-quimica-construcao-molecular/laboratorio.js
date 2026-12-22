/* Diário dos BNs — Laboratório de Construção Molecular 3D: controlador da página.
   Liga a tabela periódica, a bancada (estado químico), o palco 3D e o painel. A química fica em ./quimica/,
   o desenho em ./render/ e as partes da interface em ./ui/. */
import { Bancada, rotEixo, multR, aplicarR } from './quimica/bancada.js?v=construcao-20261221-3';
import { analisarBancada } from './quimica/analise.js?v=construcao-20261221-3';
import { opcoesLigacao, podeFormarMetal } from './quimica/regras.js?v=construcao-20261221-3';
import { Geometria, posicoesIniciais, raioBola, vet as v } from './quimica/geometria.js?v=construcao-20261221-3';
import { dipolos, cargasParciais } from './quimica/polaridade.js?v=construcao-20261221-3';
import { interacoes } from './quimica/intermolecular.js?v=construcao-20261221-3';
import { sitiosMetal, cristalIonico, tipoCristal } from './quimica/cristais.js?v=construcao-20261221-3';
import { MOLECULAS, IONICOS, lerSpec, molecula, supCarga } from './quimica/biblioteca.js?v=construcao-20261221-3';
import { byZ, zOf, cor, corHex, raioVdW, raioIonico, raioMetalico, raioAtomico, estruturaMetal, cargaIonPadrao, eletronsDeslocalizados, comprimentoLigacao, en } from './quimica/dados.js?v=construcao-20261221-3';
import { Palco } from './render/palco.js?v=construcao-20261221-3';
import { ControleQualidade } from '../laboratorio-3d/qualidade.js?v=lab3d-20261209-2';
import { TabelaLateral } from './ui/tabela.js?v=construcao-20261221-3';
import { painelAtomo, painelLigacao, painelEstrutura, painelForcas, painelGeral, painelExperimento } from './ui/painel.js?v=construcao-20261221-3';
import { svgEstrutural } from './ui/estrutural.js?v=construcao-20261221-3';
import { EXPERIMENTOS, experimento } from './ui/experimentos.js?v=construcao-20261221-3';
import { painelRessonancia, LEGENDAS } from './ui/ressonancia.js?v=construcao-20261221-3';
import { ligarModalidade } from './vr/escolha.js?v=construcao-20261221-3';

const $ = (s) => document.querySelector(s);
const Y0 = 1.8; // altura do plano onde os átomos são colocados (Å acima da bancada)
const reduzido = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const num = (x, d = 1) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d });
const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const METAIS_COMPARAR = ['Na', 'K', 'Mg', 'Al', 'Ti', 'Fe', 'Cu', 'Zn', 'Ag', 'Au', 'W', 'Pb'];

const b = new Bancada();
const S = {
  geo: new Geometria(), A: null, rev: -1,
  modo: 'construir', estilo: 'bolas', arrasto: 'estrutura',
  mostrarPares: true, mostrarSimbolos: true, mostrarVagas: true, mostrarEletrons: true, mostrarArranjo: true, nuvens: true, encaixe: true,
  sel: new Set(), selLig: null, pendente: null, hover: null,
  fantasma: null, pegando: null, arrastando: null,
  pilha: [], futuro: [], tweens: new Map(),
  pol: new Map(), imf: [], quadro: 0,
  exp: null, feitos: new Set(), marcas: new Set(),
  painelSujo: true, ultimoPainel: '', ultimoPainelT: 0,
  res: null // ressonância do benzeno (visualização didática)
};

/* ---------- elementos da página ---------- */
const cv = $('#cm-canvas');
const palco = new Palco(cv, $('#cm-rotulos'));
if (!palco.ok) { $('#cm-nogl').hidden = false; }
/* qualidade gráfica: só muda a resolução e o ritmo de quadros; a química não depende do nível */
const qualidade = new ControleQualidade({ chave: 'diario-bns-construcao-qualidade', aoMudar: () => { palco.ajustar(); palco.kick(); mostrarQualidade(); } });
palco.q = qualidade; palco.ajustar();
function mostrarQualidade() {
  const sel = $('#cm-qualidade'), nota = $('#cm-qualidade-nota');
  if (sel) sel.value = qualidade.escolha;
  if (nota) nota.textContent = qualidade.descricao;
}
$('#cm-qualidade')?.addEventListener('change', (e) => qualidade.escolher(e.target.value));
mostrarQualidade();
const tabela = new TabelaLateral($('#cm-tabela-painel'), { onPressionar: pressionarElemento, onAdicionar: (z) => { pressionarElemento(z, null); toast(`${byZ(z).name} adicionado à bancada.${S.sel.size === 1 ? '' : ' Clique nele e depois em outro átomo para ligá-los.'}`); } });
const painel = $('#cm-painel-corpo');
const toastEl = $('#cm-toast');
const pop = $('#cm-pop');
const avisoEl = $('#cm-aviso');
const resBarra = $('#cm-res');
const resAtalho = $('#cm-res-atalho');

/* ---------- análise e estado de desenho ---------- */
function analisar() {
  if (S.rev !== b.rev) {
    S.A = analisarBancada(b);
    S.rev = b.rev;
    S.painelSujo = true;
    S.geo.acordar();
    S.anunciar = true;
  }
  return S.A;
}
function calcularPolaridade(A) {
  S.pol = new Map();
  A.unidades.forEach((u, i) => {
    if (u.ids.length < 2 && !u.carga) return;
    if (u.ids.some((id) => b.atomo(id).grupo != null)) return;
    S.pol.set(i, { u, d: dipolos(b, u, (id) => S.geo.livres(id)), q: cargasParciais(b, u) });
  });
}
function raioDe(a) {
  const g = a.grupo != null ? b.grupos.get(a.grupo) : null;
  if (S.estilo === 'preenchimento') {
    if (g?.tipo === 'metal') return raioMetalico(a.z) / 100;
    if (a.carga && !b.vizinhos(a.id, 'covalente').length) return raioIonico(a.z, a.carga) / 100;
    return raioVdW(a.z) / 100 * 0.95;
  }
  if (g?.tipo === 'metal') return raioBola(a.z) * 0.82;
  if (a.carga && !b.vizinhos(a.id, 'covalente').length) return raioBola(a.z) * raioIonico(a.z, a.carga) / raioAtomico(a.z);
  return raioBola(a.z);
}
function anguloDe(centro, i, j) { return v.len(v.sub(b.atomo(i).p, b.atomo(centro).p)) && Math.acos(Math.max(-1, Math.min(1, v.dot(v.norm(v.sub(b.atomo(i).p, b.atomo(centro).p)), v.norm(v.sub(b.atomo(j).p, b.atomo(centro).p)))))) * 180 / Math.PI; }
/* arcos de ângulo da molécula selecionada: até 3 valores distintos por átomo central */
function angulosVisiveis(A) {
  if (S.modo === 'forcas') return null;
  const alvo = estruturaSelecionada(A);
  if (!alvo || alvo.tipo !== 'molecula') return null;
  const u = alvo.unidades[0];
  const centros = u.ids.filter((id) => b.vizinhos(id, 'covalente').length >= 2).sort((p, q) => b.vizinhos(q, 'covalente').length - b.vizinhos(p, 'covalente').length).slice(0, 4);
  const out = [];
  for (const c of centros) {
    const nb = b.vizinhos(c, 'covalente').map((n) => n.id);
    const vistos = [];
    for (let i = 0; i < nb.length && vistos.length < 3; i++) for (let j = i + 1; j < nb.length && vistos.length < 3; j++) {
      const a = anguloDe(c, nb[i], nb[j]);
      if (vistos.some((x) => Math.abs(x - a) < 3)) continue;
      vistos.push(a);
      out.push({ centro: c, i: nb[i], j: nb[j], valor: a });
    }
  }
  return out;
}
function estruturaSelecionada(A) {
  let id = null;
  if (S.selLig) id = b.ligacao(S.selLig)?.a;
  else if (S.sel.size) id = [...S.sel][0];
  else if (A.estruturas.length === 1) id = A.estruturas[0].ids[0];
  if (id == null) return null;
  return A.estruturas.find((e) => e.ids.includes(id)) || null;
}

function estadoDesenho(dt) {
  S.quadro++;
  const A = analisar();
  avancarTweens(dt);
  const fixos = new Set([...(S.arrastando || []), ...S.tweens.keys()]);
  let mov = 0;
  if (b.atomos.size) mov = S.geo.passo(b, A, { fixos, auto: (id) => !b.atomo(id)?.manual, iter: b.atomos.size > 150 ? 2 : 3 });
  if (S.modo !== 'construir' || S.quadro % 20 === 0) calcularPolaridade(A);
  if (S.modo === 'forcas') {
    if (S.encaixe) mov += encaixar(A, dt);
    if (S.quadro % 3 === 0) S.imf = interacoes(b, A, S.pol);
  }
  if (S.painelSujo || performance.now() - S.ultimoPainelT > 600) atualizarPainel(A);
  if (S.anunciar) { S.anunciar = false; anunciar(A); verificarExperimento(A); }
  const temIonico = [...b.ligacoes.values()].some((l) => l.tipo === 'ionica');
  const temMetal = [...b.grupos.values()].some((g) => g.tipo === 'metal');
  const res = passoRessonancia(A, dt);
  const angulos = res ? [] : angulosVisiveis(A); // na ressonância, os arcos de ângulo esconderiam o centro do anel
  S.angulosVis = angulos;
  return {
    b, modo: S.modo, estilo: S.estilo, sel: S.sel, selLig: S.selLig, hover: S.hover, pendente: S.pendente,
    fantasma: S.fantasma, arrastando: S.arrastando, marquee: S.marquee,
    raio: raioDe, cor: (a) => cor(a.z), livres: (id) => S.geo.livres(id),
    estado: (a) => { const u = A.unidades[A.porAtomo.get(a.id)]; return u?.estado === 'completa' ? 'ok' : 'x'; },
    grupoDe: (a) => (a.grupo != null ? b.grupos.get(a.grupo) : null),
    mostrarPares: S.mostrarPares, mostrarVagas: S.mostrarVagas && S.modo === 'construir', mostrarEletrons: S.mostrarEletrons, mostrarArranjo: S.mostrarArranjo,
    angulos, pol: S.pol, imf: S.imf, nuvens: S.nuvens, res,
    cargaParcial: (a) => { const ui = A.porAtomo.get(a.id); const p = S.pol.get(ui); return p ? p.q.get(a.id) : null; },
    raioNuvem: (a) => raioVdW(a.z) / 100 * 0.8,
    rotulos: () => rotulos(A),
    animando: mov > 1e-4 || S.tweens.size > 0 || !!res?.mudando,
    animacaoContinua: !reduzido() && ((temMetal && S.mostrarEletrons) || temIonico || (S.modo === 'forcas' && S.imf.length > 0) || !!S.pegando || !!res)
  };
}

/* rótulos HTML: símbolos, cargas, δ e eletronegatividade, ângulos */
function rotulos(A) {
  const out = [];
  const muitos = b.atomos.size > 150;
  if (S.mostrarSimbolos && !muitos) for (const a of b.atomos.values()) {
    const g = a.grupo != null ? b.grupos.get(a.grupo) : null;
    if (g && b.membros(g.id).length > (g.tipo === 'metal' ? 8 : 40)) continue;
    const u = A.unidades[A.porAtomo.get(a.id)];
    const x = u?.eletrons.info.get(a.id);
    const ion = a.carga && !b.vizinhos(a.id, 'covalente').length;
    const f = !ion && u?.eletrons.fechada && x?.f ? x.f : 0;
    const vv = palco.vis.get(a.id);
    if (!vv || palco.emTransferencia(a.id)) continue;
    out.push({ id: 'a' + a.id, texto: byZ(a.z).symbol + (ion ? supCarga(a.carga) : f ? supCarga(f) : ''), pos: vv.p, cls: `is-at${ion ? ' is-ion' : ''}${S.sel.has(a.id) ? ' is-sel' : ''}` });
    if (S.modo === 'polaridade' && S.pol.size) {
      const p = S.pol.get(A.porAtomo.get(a.id));
      const q = p?.q.get(a.id);
      if (q != null && Math.abs(q) > 0.03 && p.u.ids.length > 1) {
        const e = en(a.z);
        out.push({ id: 'd' + a.id, texto: `${q > 0 ? 'δ+' : 'δ−'}${e != null ? ' · EN ' + num(e, 2) : ''}`, pos: v.add(vv.p, v.sc(palco.up || [0, 1, 0], vv.r + 0.32)), cls: q > 0 ? 'is-dmais' : 'is-dmenos' });
      }
    }
  }
  if (S.res?.sigmaPi && S.res.ok) out.push(...rotulosRessonancia());
  for (const g of S.angulosVis || []) if (g.rot2) out.push({ id: `g${g.centro}-${g.i}-${g.j}`, texto: `${num(Math.round(g.valor * 2) / 2, 1)}°`, pos: g.rot2, cls: 'is-ang' });
  return out;
}

/* ---------- histórico (desfazer/refazer) ---------- */
function marcar() {
  S.pilha.push(b.instantaneo());
  if (S.pilha.length > 80) S.pilha.shift();
  S.futuro = [];
  atualizarBotoes();
}
function desfazer() {
  if (!S.pilha.length) return;
  S.futuro.push(b.instantaneo());
  b.restaurar(S.pilha.pop());
  aposRestaurar();
  toast('Ação desfeita.');
}
function refazer() {
  if (!S.futuro.length) return;
  S.pilha.push(b.instantaneo());
  b.restaurar(S.futuro.pop());
  aposRestaurar();
  toast('Ação refeita.');
}
function aposRestaurar() {
  S.tweens.clear();
  for (const id of [...S.sel]) if (!b.atomo(id)) S.sel.delete(id);
  if (S.selLig && !b.ligacao(S.selLig)) S.selLig = null;
  if (S.pendente && !b.atomo(S.pendente)) S.pendente = null;
  S.geo = new Geometria();
  fecharPopover();
  avisoEl.hidden = true;
  atualizarBotoes();
  palco.kick();
}
function atualizarBotoes() {
  $('#cm-desfazer').disabled = !S.pilha.length;
  $('#cm-refazer').disabled = !S.futuro.length;
  const temSel = S.sel.size > 0 || S.selLig != null;
  $('#cm-excluir').disabled = !temSel;
  $('#cm-duplicar').disabled = !S.sel.size && b.vazia;
  $('#cm-separar').disabled = !temSel;
  $('#cm-limpar').disabled = b.vazia;
  $('#cm-vazio').hidden = !b.vazia;
}

/* ---------- mensagens ---------- */
let toastT = 0;
function toast(msg, tipo = '') {
  toastEl.textContent = msg;
  toastEl.className = `cm-toast is-on${tipo ? ' is-' + tipo : ''}`;
  clearTimeout(toastT);
  toastT = setTimeout(() => { toastEl.className = 'cm-toast'; }, tipo === 'erro' ? 6500 : 3800);
}
function anunciar(A) {
  const txt = A.estruturas.length ? 'Na bancada: ' + A.estruturas.map((e) => e.tipo === 'molecula' ? `${e.unidades[0].formula}${e.unidades[0].nome ? ` (${e.unidades[0].nome})` : ''}` : e.tipo === 'metal' ? `${byZ(e.grupo.z).name} metálico com ${e.ids.length} átomos` : e.formula || (e.unidades[0]?.formula ?? '')).join('; ') + '.' : 'A bancada está vazia.';
  $('#cm-resumo').textContent = txt;
}

/* ---------- tweens (movimentos animados de átomos) ---------- */
function tween(a, para, dur = 0.7, de = null) {
  if (reduzido()) { a.p = typeof para === 'function' ? para() : [...para]; return; }
  S.tweens.set(a.id, { de: de || [...a.p], para, t: 0, dur });
  palco.kick();
}
function avancarTweens(dt) {
  for (const [id, tw] of S.tweens) {
    const a = b.atomo(id);
    if (!a) { S.tweens.delete(id); continue; }
    tw.t += dt;
    const s = ease(Math.min(1, tw.t / tw.dur));
    const alvo = typeof tw.para === 'function' ? tw.para() : tw.para;
    a.p = v.add(tw.de, v.sc(v.sub(alvo, tw.de), s));
    if (tw.t >= tw.dur) { a.p = [...alvo]; S.tweens.delete(id); b.mudou(); }
  }
}

/* ---------- posições ---------- */
function centroDe(ids) {
  let c = [0, 0, 0];
  for (const id of ids) c = v.add(c, b.atomo(id).p);
  return v.sc(c, 1 / Math.max(1, ids.length));
}
function raioDeIds(ids, c) { return ids.reduce((m, id) => Math.max(m, v.len(v.sub(b.atomo(id).p, c)) + raioDe(b.atomo(id))), 0); }
function direitaXZ() { const r = palco.right || [1, 0, 0]; const d = [r[0], 0, r[2]]; return v.len(d) > 0.1 ? v.norm(d) : [1, 0, 0]; }
/* um lugar livre na bancada para uma estrutura de raio R */
function posicaoLivre(R = 1.5) {
  if (b.vazia) return [0, Math.max(Y0, R + 0.4), 0];
  const ids = [...b.atomos.keys()];
  const c = centroDe(ids), Rb = raioDeIds(ids, c);
  const dir = direitaXZ(), frente = [-dir[2], 0, dir[0]];
  for (const [d, k] of [[dir, 1], [frente, 1], [v.sc(dir, -1), 1], [v.sc(frente, -1), 1]]) {
    const p = v.add([c[0], 0, c[2]], v.sc(d, (Rb + R + 1.6) * k));
    if (Math.hypot(p[0], p[2]) < 22) return [p[0], Math.max(Y0, R + 0.4), p[2]];
  }
  return [c[0] + Rb + R + 1.6, Math.max(Y0, R + 0.4), c[2]];
}
function pontoDeColocacao(x, y) {
  let p = palco.orb.pitch > 0.16 ? palco.planoY(x, y, Y0) : null;
  if (!p || v.len(v.sub(p, palco.orb.alvo)) > 40) p = palco.planoCamera(x, y, palco.orb.alvo);
  if (!p) return null;
  const r = Math.hypot(p[0], p[2]);
  if (r > 24) { p[0] *= 24 / r; p[2] *= 24 / r; }
  p[1] = Math.max(0.5, Math.min(14, p[1]));
  return p;
}
/* onde colocar um novo átomo ligado a A: na próxima “vaga” de ligação ou longe dos vizinhos */
function posicaoJunto(idA, z) {
  const A1 = b.atomo(idA);
  const vagas = S.geo.livres(idA).filter((d) => d.tipo === 'vaga');
  let dir = vagas[0]?.u;
  if (!dir) {
    const nb = b.vizinhos(idA);
    let m = [0, 0, 0];
    for (const n of nb) m = v.add(m, v.norm(v.sub(b.atomo(n.id).p, A1.p)));
    dir = nb.length && v.len(m) > 0.2 ? v.norm(v.sc(m, -1)) : (nb.length ? v.norm(v.cross(v.sub(b.atomo(nb[0].id).p, A1.p), palco.fwd || [0, 0, -1])) : direitaXZ());
  }
  const metal = byZ(z).category && ['alcalino', 'alcalino-terroso', 'transicao', 'pos-transicao', 'lantanideo', 'actinideo'].includes(byZ(z).category);
  const L = metal ? (raioAtomico(A1.z) + raioAtomico(z)) / 100 * 1.15 : comprimentoLigacao(A1.z, z, 1).pm / 100;
  const p = v.add(A1.p, v.sc(dir, L));
  p[1] = Math.max(raioBola(z) + 0.1, p[1]);
  return p;
}

/* ---------- colocar átomos ---------- */
function colocarAtomo(z, p, alvo = null) {
  marcar();
  const a = b.adicionarAtomo(z, alvo ? posicaoJunto(alvo, z) : p);
  palco.pulso(a.p, [1, 0.85, 0.5]);
  const el = byZ(z);
  if (alvo && b.atomo(alvo)) {
    S.sel = new Set([alvo]); S.selLig = null; S.pendente = alvo;
    analisar();
    abrirPopover(alvo, a.id);
  } else {
    S.sel = new Set([a.id]); S.selLig = null; S.pendente = a.id;
    toast(`${el.name} (${el.symbol}) na bancada. Clique nele e depois noutro átomo para fazer uma ligação.`);
  }
  S.painelSujo = true;
  atualizarBotoes();
  palco.kick();
  return a;
}
function pressionarElemento(z, e, cel) {
  if (S.pegando === z && e) { cancelarPegar(); return; }
  if (!e) { // teclado: coloca direto num lugar livre
    const alvo = S.sel.size === 1 ? [...S.sel][0] : null;
    colocarAtomo(z, posicaoLivre(0.6), alvo);
    cv.focus({ preventScroll: true });
    return;
  }
  const g = { z, x0: e.clientX, y0: e.clientY, movido: false };
  const fantasma = $('#cm-fantasma');
  const el = byZ(z);
  fantasma.textContent = el.symbol;
  fantasma.style.setProperty('--el', `#${corHex(z)}`);
  const mover = (ev) => {
    if (!g.movido && Math.hypot(ev.clientX - g.x0, ev.clientY - g.y0) > 6) { g.movido = true; cancelarPegar(); document.body.classList.add('cm-arrastando'); tabela.destacar(z); }
    if (!g.movido) return;
    atualizarFantasma(z, ev.clientX, ev.clientY);
  };
  const soltar = (ev) => {
    document.removeEventListener('pointermove', mover);
    document.removeEventListener('pointerup', soltar);
    document.removeEventListener('pointercancel', soltar);
    document.body.classList.remove('cm-arrastando');
    if (!g.movido) { pegar(z, ev); return; }
    tabela.destacar(null);
    fantasma.hidden = true;
    const f = S.fantasma;
    S.fantasma = null;
    if (f && sobreCanvas(ev.clientX, ev.clientY)) colocarAtomo(z, f.p, f.alvo);
    palco.kick();
  };
  document.addEventListener('pointermove', mover);
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', soltar);
}
function sobreCanvas(x, y) { const r = cv.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }
function atualizarFantasma(z, x, y) {
  const fantasma = $('#cm-fantasma');
  if (sobreCanvas(x, y)) {
    fantasma.hidden = true;
    const h = palco.escolher(x, y);
    const alvo = h?.tipo === 'atomo' ? h.id : null;
    const p = alvo ? posicaoJunto(alvo, z) : pontoDeColocacao(x, y);
    if (p) S.fantasma = { z, p, r: raioBola(z), cor: cor(z), alvo };
    palco.kick();
  } else {
    S.fantasma = null;
    fantasma.hidden = false;
    fantasma.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    palco.kick();
  }
}
function pegar(z, ev) {
  S.pegando = z;
  if (mqCompacto.matches && !labEl.classList.contains('is-tela-cheia')) $('#cm-palco').scrollIntoView({ behavior: reduzido() ? 'auto' : 'smooth', block: 'center' });
  tabela.destacar(z);
  document.body.classList.add('cm-pegando');
  const el = byZ(z);
  const toque = matchMedia('(hover: none)').matches;
  toast(`Você pegou um átomo de ${el.name.toLowerCase()} (${el.symbol}). ${toque ? 'Toque' : 'Clique'} na bancada para colocá-lo — ou num átomo para ligar a ele.${toque ? '' : ' Esc cancela.'}`);
  const seguir = (e) => { if (S.pegando !== z) { document.removeEventListener('pointermove', seguir); return; } atualizarFantasma(z, e.clientX, e.clientY); };
  document.addEventListener('pointermove', seguir);
  if (ev) atualizarFantasma(z, ev.clientX, ev.clientY);
}
function cancelarPegar() {
  if (S.pegando == null) return;
  S.pegando = null; S.fantasma = null;
  $('#cm-fantasma').hidden = true;
  tabela.destacar(null);
  document.body.classList.remove('cm-pegando');
  palco.kick();
}

/* ---------- popover de ligação ---------- */
let popAtual = null;
function abrirPopover(ia, ib) {
  const A = analisar();
  const r = opcoesLigacao(b, ia, ib, A);
  const sa = byZ(b.atomo(ia).z).symbol, sb = byZ(b.atomo(ib).z).symbol;
  if (!r.opcoes.length && b.atomo(ia).z === 6 && b.somaOrdens(ia) >= 4) S.marcas.add('quinto-h');
  if (!r.opcoes.length && b.atomo(ib).z === 6 && b.somaOrdens(ib) >= 4) S.marcas.add('quinto-h');
  const motivos = [...new Map(r.indisponiveis.map((x) => [x.motivo, x])).values()];
  const nomeTipo = (x) => (x.tipo === 'covalente' ? `Covalente ${['', 'simples', 'dupla', 'tripla'][x.ordem]}` : x.tipo === 'ionica' ? 'Iônica' : 'Metálica');
  const icone = (o) => `<span class="cm-op-ic cm-op-${o.tipo}${o.ordem ? ' o' + o.ordem : ''}" aria-hidden="true"></span>`;
  const titulo = r.existente ? `Ligação ${sa}–${sb}` : `Ligar ${sa} e ${sb}`;
  pop.innerHTML = `<div class="cm-pop-cab"><b>${titulo}</b><button type="button" class="cm-pop-x" aria-label="Fechar">×</button></div>
    ${r.aviso ? `<p class="cm-pop-aviso">${r.aviso}</p>` : ''}
    ${r.opcoes.length ? `<div class="cm-pop-ops">${r.opcoes.map((o, i) => `<button type="button" class="cm-pop-op${o.atual ? ' is-atual' : ''}${o.tipo === 'remover' || o.tipo === 'desfazer-ionica' ? ' is-perigo' : ''}" data-i="${i}" ${o.atual ? 'aria-current="true"' : ''}>${icone(o)}<span><b>${o.rotulo}${o.recomendada ? ' <em>mais adequada</em>' : ''}</b><small>${o.detalhe || ''}${o.nota ? ` ${o.nota}` : ''}</small></span></button>`).join('')}</div>`
      : (r.aviso ? '' : '<p class="cm-pop-aviso">Esses átomos não formam nenhuma ligação possível neste momento.</p>')}
    ${motivos.length && !r.aviso ? `<details class="cm-pop-det"${r.opcoes.length ? '' : ' open'}><summary>${r.opcoes.length ? 'Por que não outras ligações?' : 'Por quê?'}</summary><ul>${motivos.map((x) => `<li><b>${nomeTipo(x)}:</b> ${x.motivo}</li>`).join('')}</ul></details>` : ''}`;
  popAtual = { ia, ib, ops: r.opcoes };
  pop.hidden = false;
  posicionarPopover();
  pop.querySelector('.cm-pop-op:not(.is-atual)')?.focus({ preventScroll: true }) || pop.querySelector('.cm-pop-x').focus({ preventScroll: true });
}
function posicionarPopover() {
  if (!popAtual || pop.hidden) return;
  const pa = b.atomo(popAtual.ia)?.p, pb = b.atomo(popAtual.ib)?.p;
  if (!pa || !pb) { fecharPopover(); return; }
  const s = palco.telaDe(v.sc(v.add(pa, pb), 0.5));
  const box = $('#cm-palco').getBoundingClientRect();
  const w = pop.offsetWidth, h = pop.offsetHeight;
  let x = s.x - box.left + 24, y = s.y - box.top - h / 2;
  if (x + w > box.width - 8) x = s.x - box.left - w - 24;
  x = Math.max(8, Math.min(box.width - w - 8, x));
  y = Math.max(8, Math.min(box.height - h - 8, y));
  pop.style.transform = `translate(${x}px, ${y}px)`;
}
function fecharPopover() { pop.hidden = true; popAtual = null; }
pop.addEventListener('click', (e) => {
  if (e.target.closest('.cm-pop-x')) { fecharPopover(); cv.focus({ preventScroll: true }); return; }
  const bt = e.target.closest('.cm-pop-op');
  if (!bt || !popAtual) return;
  const o = popAtual.ops[Number(bt.dataset.i)];
  if (o.atual) { fecharPopover(); return; }
  aplicarOpcao(popAtual.ia, popAtual.ib, o);
});
pop.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { fecharPopover(); cv.focus({ preventScroll: true }); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const bs = [...pop.querySelectorAll('button.cm-pop-op')];
    const i = bs.indexOf(document.activeElement);
    if (i >= 0) { e.preventDefault(); bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus(); }
  }
});

function liberarGeometria(ids) { for (const id of ids) { const a = b.atomo(id); if (a) a.manual = false; } avisoEl.hidden = true; }
function aplicarOpcao(ia, ib, o) {
  const A1 = b.atomo(ia), B1 = b.atomo(ib);
  const sa = byZ(A1.z).symbol, sb = byZ(B1.z).symbol;
  const ja = b.entre(ia, ib);
  marcar();
  const unidadeIds = [...b.componenteDe(ia), ...b.componenteDe(ib)];
  if (o.tipo === 'covalente') {
    if (ja) { b.mudarOrdem(ja.id, o.ordem); toast(`Agora a ligação ${sa}–${sb} é ${['', 'simples', 'dupla', 'tripla'][o.ordem]}.`); }
    else { b.adicionarLigacao(ia, ib, 'covalente', o.ordem); toast(`Ligação covalente ${['', 'simples', 'dupla', 'tripla'][o.ordem]} entre ${sa} e ${sb}.`); }
    liberarGeometria(unidadeIds);
    palco.pulso(v.sc(v.add(A1.p, B1.p), 0.5));
  } else if (o.tipo === 'ionica') {
    b.adicionarLigacao(ia, ib, 'ionica', 0, { transf: o.transf, doador: o.doador });
    palco.transferencia(o.doador, o.receptor, o.transf);
    const d = b.atomo(o.doador), rcp = b.atomo(o.receptor);
    const sd = byZ(d.z).symbol, sr = byZ(rcp.z).symbol;
    toast(`O ${sd} cedeu ${o.transf === 1 ? '1 elétron' : `${o.transf} elétrons`} ao ${sr}: ${sd}${b.vizinhos(d.id, 'covalente').length ? ' (grupo)' : ''}${supCarga(d.carga)} e ${sr}${supCarga(rcp.carga)}.`);
    if (byZ(d.z).symbol === 'Na' || byZ(rcp.z).symbol === 'Cl') S.marcas.add('ionica');
  } else if (o.tipo === 'desfazer-ionica' || o.tipo === 'remover') {
    if (ja) b.removerLigacao(ja.id);
    if (o.tipo === 'remover') liberarGeometria(unidadeIds);
    toast(o.tipo === 'remover' ? `Ligação ${sa}–${sb} removida.` : 'Os elétrons voltaram: os átomos estão neutros de novo.');
    S.selLig = null;
  } else if (o.tipo === 'metalica') {
    const ids = new Set([ia, ib]);
    for (const id of S.sel) { const a = b.atomo(id); if (a && byZ(a.z) && podeFormarMetal(b, [id, ia]).ok) ids.add(id); }
    S.pilha.pop(); // formarMetal registra o próprio passo
    if (A1.grupo != null || B1.grupo != null) juntarAoMetal(A1.grupo != null ? A1 : B1, A1.grupo != null ? B1 : A1);
    else formarMetal([...ids]);
  }
  fecharPopover();
  S.pendente = null;
  S.painelSujo = true;
  atualizarBotoes();
  palco.kick();
}

/* ---------- metais ---------- */
function formarMetal(ids) {
  const ok = podeFormarMetal(b, ids);
  if (!ok.ok) { toast(ok.motivo, 'erro'); return; }
  marcar();
  const at = ids.map((id) => b.atomo(id));
  const cont = new Map();
  for (const a of at) cont.set(a.z, (cont.get(a.z) || 0) + 1);
  const z0 = [...cont.entries()].sort((p, q) => q[1] - p[1])[0][0];
  const est = estruturaMetal(z0);
  const r = raioMetalico(z0) / 100;
  const g = b.novoGrupo({ tipo: 'metal', z: z0, reticulo: est.tipo, raio: r, ca: est.ca });
  const c = centroDe(ids);
  g.o = [c[0], Math.max(c[1], Y0 + 0.4), c[2]];
  const { sitios } = sitiosMetal(est.tipo, r, at.length, est.ca);
  const ord = [...at].sort((p, q) => v.len(v.sub(p.p, c)) - v.len(v.sub(q.p, c)));
  ord.forEach((a, i) => { a.grupo = g.id; a.local = sitios[i]; a.sitio = i; tween(a, () => b.mundo(g, a.local), 0.9); });
  b.mudou();
  S.sel = new Set(ids); S.pendente = null;
  toast(`${byZ(z0).name}: os ${at.length} átomos formaram uma estrutura metálica (${est.real.replace(/ \(.*\)/, '')}). Os elétrons de valência agora são compartilhados por todos.`);
  S.marcas.add('metal');
  setTimeout(enquadrarTudo, 950);
}
function juntarAoMetal(membro, novo) {
  const g = b.grupos.get(membro.grupo);
  if (!g) return;
  marcar();
  const n = b.membros(g.id).length;
  const { sitios } = sitiosMetal(g.reticulo, g.raio, n + 1, g.ca);
  const usados = new Set(b.membros(g.id).map((a) => a.sitio));
  const livre = sitios.findIndex((_, i) => !usados.has(i));
  novo.grupo = g.id; novo.local = sitios[livre]; novo.sitio = livre;
  tween(novo, () => b.mundo(g, novo.local), 0.8);
  b.mudou();
  toast('O átomo entrou na estrutura metálica.');
}
function metalMais(g, n) {
  marcar();
  const membros = b.membros(g.id);
  const usados = new Set(membros.map((a) => a.sitio));
  const { sitios } = sitiosMetal(g.reticulo, g.raio, membros.length + n + 4, g.ca);
  let k = 0;
  for (let i = 0; i < sitios.length && k < n; i++) {
    if (usados.has(i)) continue;
    const alvo = b.mundo(g, sitios[i]);
    const a = b.adicionarAtomo(g.z, v.add(alvo, [0, 3, 0]), { grupo: g.id, local: sitios[i], sitio: i });
    tween(a, () => b.mundo(g, a.local), 0.7 + k * 0.08);
    k++;
  }
  S.painelSujo = true;
  setTimeout(enquadrarTudo, 800);
}
function metalMenos(g) {
  const m = b.membros(g.id).sort((p, q) => q.sitio - p.sitio);
  if (m.length <= 2) { toast('A estrutura precisa de pelo menos 2 átomos.', 'erro'); return; }
  marcar();
  b.removerAtomo(m[0].id);
  S.sel.delete(m[0].id);
}
function criarMetal(sym, n = 14, centro = null) {
  const z = zOf(sym), est = estruturaMetal(z), r = raioMetalico(z) / 100;
  const g = b.novoGrupo({ tipo: 'metal', z, reticulo: est.tipo, raio: r, ca: est.ca });
  const { sitios } = sitiosMetal(est.tipo, r, n, est.ca);
  const R = sitios.reduce((m, s) => Math.max(m, v.len(s)), 0) + r;
  g.o = centro || posicaoLivre(R);
  g.o[1] = Math.max(g.o[1], R + 0.3);
  sitios.forEach((s, i) => { const a = b.adicionarAtomo(z, v.add(b.mundo(g, s), [0, 2.5, 0]), { grupo: g.id, local: s, sitio: i }); tween(a, () => b.mundo(g, a.local), 0.6 + i * 0.03); });
  return g;
}

/* ---------- cristais iônicos ---------- */
function montarCristal(idQualquer) {
  const A = analisar();
  const e = A.estruturas.find((x) => x.ids.includes(idQualquer));
  if (!e || !e.completo) return;
  const cat = e.ions.find((x) => x.q > 0), an = e.ions.find((x) => x.q < 0);
  const zc = b.atomo(cat.u.ids[0]).z, za = b.atomo(an.u.ids[0]).z;
  const t = tipoCristal(byZ(zc).symbol, byZ(za).symbol, e.proporcao[0], e.proporcao[1]);
  if (!t.tipo) { toast(t.motivo, 'erro'); return; }
  marcar();
  const c = centroDe(e.ids);
  for (const id of e.ids) b.removerAtomo(id);
  const g = criarCristal(t.tipo, zc, cat.q, za, an.q, 2, c, t.nota || '');
  S.sel = new Set(b.membros(g.id).map((a) => a.id).slice(0, 1));
  S.marcas.add('cristal');
  setTimeout(enquadrarTudo, 900);
  toast(`Retículo ${t.tipo === 'sal-gema' ? 'do tipo NaCl' : t.tipo}: cada íon cercado por íons de carga oposta, na proporção ${e.proporcao.join(' : ')}.`);
}
function criarCristal(tipo, zc, qc, za, qa, tam, centro, nota = '', gExist = null) {
  const cr = cristalIonico(tipo, zc, qc, za, qa, tam);
  let dmin = Infinity;
  for (const p of cr.cations.slice(0, 8)) for (const q of cr.anions) dmin = Math.min(dmin, v.len(v.sub(p, q)));
  const g = gExist || b.novoGrupo({ tipo: 'cristal' });
  Object.assign(g, { reticulo: tipo, zc, qc, za, qa, a: cr.a, tamanho: tam, nota, dmin });
  let R = 0;
  for (const p of [...cr.cations, ...cr.anions]) R = Math.max(R, v.len(p));
  const minY = Math.min(...[...cr.cations, ...cr.anions].map((p) => p[1]));
  g.o = centro ? [...centro] : posicaoLivre(R);
  g.o[1] = Math.max(g.o[1], -minY + 0.9);
  const criar = (z, q, s, i) => { const a = b.adicionarAtomo(z, v.add(g.o, v.sc(s, 1.7)), { grupo: g.id, local: s, sitio: i, carga: q }); tween(a, () => b.mundo(g, a.local), 0.8 + Math.min(0.6, v.len(s) * 0.05)); };
  cr.cations.forEach((s, i) => criar(zc, qc, s, i));
  cr.anions.forEach((s, i) => criar(za, qa, s, 1000 + i));
  return g;
}
function tamanhoCristal(g, t) {
  if (!g || g.tamanho === t) return;
  marcar();
  for (const a of b.membros(g.id)) b.removerAtomo(a.id);
  b.grupos.set(g.id, g);
  criarCristal(g.reticulo, g.zc, g.qc, g.za, g.qa, t, g.o, g.nota, g);
  S.sel.clear();
  S.sel.add(b.membros(g.id)[0].id);
  setTimeout(enquadrarTudo, 900);
}

/* ---------- exemplos ---------- */
function inserirMolecula(id, centro = null) {
  const m = molecula(id);
  const s = lerSpec(m.spec);
  const zs = s.atomos.map(zOf);
  const R = Math.max(1.2, Math.sqrt(zs.length) * 0.9);
  const P = posicoesIniciais(zs, s.ligs, centro || posicaoLivre(R));
  const ids = zs.map((z, i) => b.adicionarAtomo(z, P[i]).id);
  for (const [i, j, o] of s.ligs) b.adicionarLigacao(ids[i], ids[j], 'covalente', o);
  return ids;
}
function inserirExemplo(id) {
  marcar();
  let ids = [];
  const ion = IONICOS.find((x) => x.id === id);
  if (molecula(id)) ids = inserirMolecula(id);
  else if (id === 'nacl-par' || id === 'mgcl2-par' || id === 'na2o-par') {
    const [c, a, nc, na] = { 'nacl-par': ['Na', 'Cl', 1, 1], 'mgcl2-par': ['Mg', 'Cl', 1, 2], 'na2o-par': ['Na', 'O', 2, 1] }[id];
    const base = posicaoLivre(2.5);
    const cats = [], ans = [];
    for (let i = 0; i < nc; i++) cats.push(b.adicionarAtomo(zOf(c), v.add(base, [-1.6, 0, (i - (nc - 1) / 2) * 2.6])).id);
    for (let i = 0; i < na; i++) ans.push(b.adicionarAtomo(zOf(a), v.add(base, [1.6 + (na > 1 ? 0 : 0), 0, (i - (na - 1) / 2) * 2.8])).id);
    ids = [...cats, ...ans];
    // transferências em sequência (cada uma animada)
    let atraso = 0;
    const pares = [];
    for (const ci of cats) for (const ai of ans) pares.push([ci, ai]);
    for (const [ci, ai] of pares) {
      setTimeout(() => {
        if (!b.atomo(ci) || !b.atomo(ai)) return; // a bancada mudou antes da transferência (outro exemplo, Limpar, Desfazer)
        const o = opcoesLigacao(b, ci, ai, analisar()).opcoes.find((x) => x.tipo === 'ionica');
        if (!o) return;
        b.adicionarLigacao(ci, ai, 'ionica', 0, { transf: o.transf, doador: o.doador });
        palco.transferencia(o.doador, o.receptor, o.transf);
        S.painelSujo = true; palco.kick();
      }, 500 + atraso);
      atraso += 1300;
    }
  } else if (ion) {
    const z1 = zOf(ion.cat), z2 = zOf(ion.an);
    const f = ion.f.replace(/[₀-₉]/g, (d) => '₀₁₂₃₄₅₆₇₈₉'.indexOf(d));
    const m = f.match(/^([A-Z][a-z]?)(\d*)([A-Z][a-z]?)(\d*)$/);
    const nC = Number(m[2] || 1), nA = Number(m[4] || 1);
    const qa = { O: -2, S: -2, F: -1, Cl: -1, Br: -1, I: -1 }[ion.an];
    const qc = -qa * nA / nC;
    const t = tipoCristal(ion.cat, ion.an, nC, nA);
    if (!t.tipo) { toast(t.motivo, 'erro'); S.pilha.pop(); return; }
    const g = criarCristal(t.tipo, z1, qc, z2, qa, 2, null, t.nota || '');
    ids = b.membros(g.id).map((a) => a.id);
  } else if (estruturaMetal(zOf(id) || 0)) {
    const g = criarMetal(id, 14);
    ids = b.membros(g.id).map((a) => a.id);
  }
  if (!ids.length) return;
  S.sel = new Set(ids.length < 30 ? ids : [ids[0]]); S.selLig = null; S.pendente = null;
  S.painelSujo = true;
  atualizarBotoes();
  setTimeout(() => enquadrarTudo(), 60);
  palco.kick();
}

/* ---------- ações da barra ---------- */
function excluir() {
  if (S.selLig) { marcar(); b.removerLigacao(S.selLig); S.selLig = null; toast('Ligação removida.'); }
  else if (S.sel.size) {
    marcar();
    const n = S.sel.size;
    for (const id of S.sel) b.removerAtomo(id);
    S.sel.clear(); S.pendente = null;
    toast(n === 1 ? 'Átomo removido.' : `${n} átomos removidos.`);
  }
  fecharPopover();
  S.painelSujo = true; atualizarBotoes(); palco.kick();
}
function idsParaCopiar() {
  if (S.sel.size) return [...new Set([...S.sel].flatMap((id) => b.componenteDe(id)))];
  const A = analisar();
  const e = estruturaSelecionada(A) || A.estruturas[A.estruturas.length - 1];
  return e ? e.ids : [];
}
function duplicar() {
  const ids = idsParaCopiar();
  if (!ids.length) return;
  marcar();
  const c = centroDe(ids), R = raioDeIds(ids, c);
  let desl = v.sc(direitaXZ(), 2 * R + 1.2);
  // evita sobrepor uma cópia anterior
  for (let k = 0; k < 6; k++) {
    const alvo = v.add(c, desl);
    const ocupado = [...b.atomos.values()].some((a) => !ids.includes(a.id) && v.len(v.sub(a.p, alvo)) < R + 0.8);
    if (!ocupado) break;
    desl = v.add(desl, v.sc(direitaXZ(), R + 1.2));
  }
  const mapa = b.duplicar(ids, desl);
  S.sel = new Set(mapa.values()); S.selLig = null; S.pendente = null;
  toast('Cópia criada ao lado. Arraste-a para aproximar as estruturas.');
  S.painelSujo = true; atualizarBotoes(); palco.kick();
  // em telas estreitas a cópia pode nascer fora da vista: reenquadra só nesse caso
  const tela = cv.getBoundingClientRect();
  const fora = [...mapa.values()].some((id) => { const t = palco.telaDe(b.atomo(id).p); return t.atras || t.x < tela.left || t.x > tela.right || t.y < tela.top || t.y > tela.bottom; });
  if (fora) enquadrarTudo();
}
function separar() {
  marcar();
  if (S.selLig) {
    const l = b.ligacao(S.selLig);
    if (l) {
      const A1 = b.atomo(l.a), B1 = b.atomo(l.b);
      b.removerLigacao(l.id);
      const d = v.norm(v.sub(B1.p, A1.p));
      for (const id of b.componenteDe(B1.id)) { const a = b.atomo(id); if (a.grupo == null) a.p = v.add(a.p, v.sc(d, 0.9)); }
      liberarGeometria([...b.componenteDe(A1.id), ...b.componenteDe(B1.id)]);
    }
    S.selLig = null;
  } else {
    const sel = new Set(S.sel);
    const c = centroDe([...sel]);
    for (const l of [...b.ligacoes.values()]) if (sel.has(l.a) !== sel.has(l.b)) b.removerLigacao(l.id);
    for (const id of sel) { const a = b.atomo(id); if (a.grupo != null && [...b.membros(a.grupo)].some((m) => !sel.has(m.id))) b.sairDoGrupo(id); }
    const resto = [...b.atomos.values()].filter((a) => !sel.has(a.id));
    const cr = resto.length ? centroDe(resto.map((a) => a.id)) : v.add(c, [-1, 0, 0]);
    const d = v.norm(v.sub(c, cr));
    for (const id of sel) { const a = b.atomo(id); if (a.grupo == null) a.p = v.add(a.p, v.sc([d[0], 0, d[2]], 1.2)); }
    liberarGeometria([...b.atomos.keys()]);
  }
  toast('Estruturas separadas.');
  S.painelSujo = true; atualizarBotoes(); palco.kick();
}
function limpar() {
  if (b.vazia) return;
  marcar();
  b.limpar();
  S.sel.clear(); S.selLig = null; S.pendente = null; S.tweens.clear();
  S.geo = new Geometria();
  fecharPopover(); avisoEl.hidden = true;
  toast('Bancada limpa. Ctrl+Z desfaz.');
  S.painelSujo = true; atualizarBotoes(); palco.kick();
}
function reorganizar(ids = null) {
  const alvo = ids || (S.sel.size ? [...new Set([...S.sel].flatMap((id) => b.componenteDe(id)))] : [...b.atomos.keys()]);
  liberarGeometria(alvo);
  S.geo.acordar();
  toast('Reorganizando pela repulsão entre as regiões de elétrons (VSEPR).');
  palco.kick();
}
function enquadrarTudo() {
  palco.margemDireita = 0; // os painéis ficam nas laterais, fora da bancada
  const pts = [...b.atomos.values()].map((a) => { const tw = S.tweens.get(a.id); return tw ? (typeof tw.para === 'function' ? tw.para() : tw.para) : a.p; });
  palco.enquadrar(pts);
}
function selecionarEstrutura(id) {
  if (!b.atomo(id)) return;
  S.sel = new Set(b.componenteDe(id)); S.selLig = null; S.pendente = null;
  S.painelSujo = true; atualizarBotoes(); palco.kick();
}

/* ---------- arraste de átomos e estruturas ---------- */
function iniciarArraste(id, modo) {
  const a = b.atomo(id);
  let ids = S.sel.has(id) && S.sel.size > 1 && modo !== 'atomo' ? [...S.sel] : [id];
  if (modo === 'atomo' && a.grupo != null) modo = 'estrutura';
  if (modo !== 'atomo') ids = [...new Set(ids.flatMap((x) => b.componenteDe(x)))];
  marcar();
  const grupos = new Set(ids.map((x) => b.atomo(x).grupo).filter((g) => g != null));
  S.drag = { modo, ids, grupos, ref: [...a.p], ultimo: [...a.p], centro: centroDe(ids), moveu: false };
  // ajustando um átomo, o resto da estrutura fica parado: só a posição dele muda
  S.arrastando = new Set(modo === 'atomo' ? b.componenteDe(id) : ids);
  for (const x of ids) S.tweens.delete(x);
  if (modo === 'atomo') {
    const viz = b.componenteDe(id);
    if (viz.length > 1) for (const x of viz) b.atomo(x).manual = true;
  }
  fecharPopover();
}
function moverArraste(x, y, dx, dy) {
  const d = S.drag;
  if (!d) return;
  d.moveu = true;
  if (d.modo === 'girar') {
    const R = multR(rotEixo(palco.up, dx * 0.012), rotEixo(palco.right, dy * 0.012));
    for (const id of d.ids) { const a = b.atomo(id); if (a.grupo == null) a.p = v.add(d.centro, aplicarR(R, v.sub(a.p, d.centro))); }
    for (const gid of d.grupos) { const g = b.grupos.get(gid); g.R = multR(R, g.R); g.o = v.add(d.centro, aplicarR(R, v.sub(g.o, d.centro))); for (const m of b.membros(gid)) m.p = b.mundo(g, m.local); }
    S.geo.acordar();
    palco.kick();
  } else moverArrastePara(palco.planoCamera(x, y, d.ultimo));
}
/* move o que está sendo arrastado até o ponto q da bancada (Å); usado pelo mouse/toque e pela mira do modo VR */
function moverArrastePara(q) {
  const d = S.drag;
  if (!d || !q) return;
  d.moveu = true;
  {
    let delta = v.sub(q, d.ultimo);
    let minY = Infinity;
    for (const id of d.ids) { const a = b.atomo(id); minY = Math.min(minY, a.p[1] - raioDe(a)); }
    if (minY + delta[1] < 0.03) delta[1] = Math.max(0.03 - minY, Math.min(0, delta[1]));
    const lim = 24;
    if (d.modo === 'atomo') {
      const a = b.atomo(d.ids[0]);
      let q2 = v.add(a.p, delta);
      const viz = b.vizinhos(a.id);
      if (viz.length === 1) { // gira em torno do único vizinho, mantendo o comprimento da ligação
        const n = b.atomo(viz[0].id), L = v.len(v.sub(a.p, n.p));
        q2 = v.add(n.p, v.sc(v.norm(v.sub(q2, n.p)), L));
      }
      q2[1] = Math.max(raioDe(a) + 0.03, q2[1]);
      d.ultimo = v.add(d.ultimo, delta);
      a.p = q2;
      S.geo.acordar(); palco.kick();
      return;
    }
    for (const id of d.ids) { const a = b.atomo(id); if (a.grupo == null) a.p = v.add(a.p, delta); }
    for (const gid of d.grupos) { const g = b.grupos.get(gid); g.o = v.add(g.o, delta); if (Math.hypot(g.o[0], g.o[2]) > lim) { g.o[0] *= lim / Math.hypot(g.o[0], g.o[2]); g.o[2] *= lim / Math.hypot(g.o[0], g.o[2]); } for (const m of b.membros(gid)) m.p = b.mundo(g, m.local); }
    d.ultimo = v.add(d.ultimo, delta);
  }
  S.geo.acordar();
  palco.kick();
}
function fimArraste() {
  const d = S.drag;
  S.drag = null; S.arrastando = null;
  if (!d) return;
  if (!d.moveu) { S.pilha.pop(); atualizarBotoes(); return; }
  b.mudou();
  if (d.modo === 'atomo') {
    const viz = b.componenteDe(d.ids[0]);
    const pior = S.geo.desvio(b, viz);
    if (pior && pior.d > 7) mostrarAviso(pior, viz);
    else liberarGeometria(viz);
  }
  S.geo.acordar();
  palco.kick();
}
function mostrarAviso(pior, ids) {
  const s = (id) => byZ(b.atomo(id).z).symbol;
  const txt = pior.comprimento
    ? `A ligação ${s(pior.centro)}–${s(pior.i)} ficou com ${num(pior.r, 2)} Å (o típico é ≈ ${num(pior.r0, 2)} Å).`
    : `O ângulo ${s(pior.i)}–${s(pior.centro)}–${s(pior.j)} está em ${num(pior.atual, 0)}° (previsto ≈ ${num(Math.round(pior.prev * 2) / 2, 1)}°).`;
  avisoEl.querySelector('p').textContent = `Geometria alterada. ${txt}`;
  avisoEl.hidden = false;
  avisoEl.dataset.ids = ids.join(',');
}

/* ---------- forças intermoleculares: aproximação suave (ligação de hidrogênio) ---------- */
function encaixar(A, dt) {
  const NOF = new Set([7, 8, 9]);
  let mov = 0;
  const livres = (ui) => { const u = A.unidades[ui]; return u.ids.length > 1 && !u.ids.some((id) => b.atomo(id).grupo != null || S.tweens.has(id)); };
  const presos = (ui) => A.unidades[ui].ids.some((id) => S.arrastando?.has(id));
  const melhor = new Map();
  for (const h of b.atomos.values()) {
    if (h.z !== 1) continue;
    const dn = b.vizinhos(h.id, 'covalente').find((n) => NOF.has(b.atomo(n.id).z));
    if (!dn) continue;
    const uh = A.porAtomo.get(h.id);
    if (!livres(uh)) continue;
    const D = b.atomo(dn.id);
    for (const x of b.atomos.values()) {
      if (!NOF.has(x.z)) continue;
      const ux = A.porAtomo.get(x.id);
      if (ux === uh || !livres(ux)) continue;
      if ((A.unidades[ux].eletrons.info.get(x.id)?.L || 0) < 1) continue;
      const dist = v.len(v.sub(x.p, h.p));
      if (dist < 1.6 || dist > 4.2) continue;
      const dir = v.norm(v.sub(h.p, D.p));
      const k = `${Math.min(uh, ux)}-${Math.max(uh, ux)}`;
      if (!melhor.has(k) || melhor.get(k).dist > dist) melhor.set(k, { dist, h, x, D, dir, uh, ux });
    }
  }
  for (const m of melhor.values()) {
    const ph = presos(m.uh), px = presos(m.ux);
    if (ph && px) continue;
    const k = Math.min(1, dt * 3) * 0.5;
    // a molécula doadora gira (em torno do N, O ou F) até o H apontar para o átomo aceptor
    const alvoDir = v.norm(v.sub(m.x.p, m.D.p));
    const ang = Math.acos(Math.max(-1, Math.min(1, v.dot(m.dir, alvoDir))));
    if (!ph && ang > 0.03) {
      const eixo = v.cross(m.dir, alvoDir);
      if (v.len(eixo) > 1e-4) {
        const R = rotEixo(v.norm(eixo), ang * k);
        for (const id of A.unidades[m.uh].ids) { const a = b.atomo(id); a.p = v.add(m.D.p, aplicarR(R, v.sub(a.p, m.D.p))); }
        mov += ang * k;
      }
    }
    const dirAtual = v.norm(v.sub(m.h.p, m.D.p));
    const alvo = v.add(m.h.p, v.sc(dirAtual, 1.9));
    const delta = v.sub(alvo, m.x.p);
    if (v.len(delta) < 0.01) continue;
    const [wh, wx] = ph ? [0, 1] : px ? [1, 0] : [0.5, 0.5];
    for (const id of A.unidades[m.ux].ids) { const a = b.atomo(id); a.p = v.add(a.p, v.sc(delta, k * wx)); }
    for (const id of A.unidades[m.uh].ids) { const a = b.atomo(id); a.p = v.add(a.p, v.sc(delta, -k * wh)); }
    mov += v.len(delta) * k;
  }
  if (mov > 1e-4) S.geo.acordar();
  return mov;
}

/* ---------- entrada no palco ---------- */
const ponteiros = new Map();
let gesto = null, pinca = null;
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('pointerdown', (e) => {
  cv.focus({ preventScroll: true });
  if (S.pegando != null && e.button === 0) {
    const z = S.pegando, f = S.fantasma;
    const h = palco.escolher(e.clientX, e.clientY, e.pointerType !== 'mouse');
    const alvo = h?.tipo === 'atomo' ? h.id : null;
    const p = alvo ? null : (f?.p || pontoDeColocacao(e.clientX, e.clientY));
    cancelarPegar();
    if (alvo || p) colocarAtomo(z, p, alvo);
    e.preventDefault();
    return;
  }
  ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
  cv.setPointerCapture?.(e.pointerId);
  if (ponteiros.size === 2) {
    const [a, c] = [...ponteiros.values()];
    pinca = { d: Math.hypot(a.x - c.x, a.y - c.y), mx: (a.x + c.x) / 2, my: (a.y + c.y) / 2 };
    if (gesto?.tipo === 'arrastar') fimArraste();
    gesto = null;
    return;
  }
  const h = palco.escolher(e.clientX, e.clientY, e.pointerType !== 'mouse');
  gesto = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, alvo: h, botao: e.button, shift: e.shiftKey, mod: e.ctrlKey || e.metaKey, tipo: null, movido: 0, toque: e.pointerType !== 'mouse' };
});
cv.addEventListener('pointermove', (e) => {
  const p = ponteiros.get(e.pointerId);
  if (!p) {
    if (e.pointerType === 'mouse' && S.pegando == null) {
      const h = palco.escolher(e.clientX, e.clientY);
      const ant = S.hover;
      S.hover = h;
      cv.classList.toggle('is-sobre', !!h);
      if ((ant?.id !== h?.id) || (ant?.tipo !== h?.tipo)) palco.kick();
    }
    return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (pinca && ponteiros.size === 2) {
    const [a, c] = [...ponteiros.values()];
    const d = Math.hypot(a.x - c.x, a.y - c.y), mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2;
    palco.zoom(pinca.d / Math.max(d, 1));
    palco.deslocar(mx - pinca.mx, my - pinca.my);
    pinca = { d, mx, my };
    return;
  }
  if (!gesto) return;
  gesto.movido += Math.abs(dx) + Math.abs(dy);
  if (!gesto.tipo && gesto.movido > (gesto.toque ? 8 : 4)) {
    if (gesto.botao === 1 || gesto.botao === 2) gesto.tipo = 'pan';
    else if (gesto.alvo?.tipo === 'atomo') { gesto.tipo = 'arrastar'; iniciarArraste(gesto.alvo.id, gesto.shift && S.arrasto !== 'girar' ? 'atomo' : S.arrasto); }
    else if (gesto.shift) { gesto.tipo = 'marquee'; S.marquee = { x0: gesto.x0, y0: gesto.y0 }; }
    else gesto.tipo = 'orbitar';
  }
  if (gesto.tipo === 'orbitar') palco.girar(dx, dy);
  else if (gesto.tipo === 'pan') palco.deslocar(dx, dy);
  else if (gesto.tipo === 'arrastar') moverArraste(e.clientX, e.clientY, dx, dy);
  else if (gesto.tipo === 'marquee') desenharMarquee(gesto.x0, gesto.y0, e.clientX, e.clientY);
});
const terminar = (e) => {
  if (!ponteiros.has(e.pointerId)) return;
  ponteiros.delete(e.pointerId);
  if (ponteiros.size < 2) pinca = null;
  if (!gesto) return;
  const g = gesto;
  gesto = null;
  if (e.type === 'pointercancel') { if (g.tipo === 'arrastar') fimArraste(); return; }
  if (!g.tipo) clique(g.alvo, g);
  else if (g.tipo === 'arrastar') fimArraste();
  else if (g.tipo === 'marquee') { selecionarRetangulo(g.x0, g.y0, e.clientX, e.clientY, g.mod || true); S.marquee = null; $('#cm-marquee').hidden = true; }
};
cv.addEventListener('pointerup', terminar);
cv.addEventListener('pointercancel', terminar);
cv.addEventListener('pointerleave', () => { if (S.hover) { S.hover = null; palco.kick(); } });
cv.addEventListener('wheel', (e) => { e.preventDefault(); palco.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
cv.addEventListener('dblclick', (e) => {
  const h = palco.escolher(e.clientX, e.clientY);
  if (h?.tipo === 'atomo') { selecionarEstrutura(h.id); fecharPopover(); }
  else if (!h) enquadrarTudo();
});

function clique(alvo, g) {
  if (alvo?.tipo === 'atomo') {
    const id = alvo.id;
    if (g.shift || g.mod) {
      S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id);
      S.selLig = null; S.pendente = null; fecharPopover();
    } else if (S.pendente != null && S.pendente !== id && b.atomo(S.pendente)) {
      S.sel = new Set([S.pendente, id]);
      abrirPopover(S.pendente, id);
    } else {
      S.sel = new Set([id]); S.selLig = null; S.pendente = id; fecharPopover();
      const a = b.atomo(id);
      if (a.carga) S.marcas.add('viu-ion');
      if (!S.dicaLigar) { S.dicaLigar = true; toast('Átomo selecionado. Clique em outro átomo para ver as ligações possíveis entre eles.'); }
    }
  } else if (alvo?.tipo === 'ligacao') {
    const l = b.ligacao(alvo.id);
    S.sel.clear(); S.selLig = alvo.id; S.pendente = null;
    abrirPopover(l.a, l.b);
  } else {
    S.sel.clear(); S.selLig = null; S.pendente = null; fecharPopover();
  }
  S.painelSujo = true;
  verificarExperimento(analisar());
  atualizarBotoes();
  palco.kick();
}
function desenharMarquee(x0, y0, x1, y1) {
  const m = $('#cm-marquee'), box = $('#cm-palco').getBoundingClientRect();
  m.hidden = false;
  m.style.left = `${Math.min(x0, x1) - box.left}px`; m.style.top = `${Math.min(y0, y1) - box.top}px`;
  m.style.width = `${Math.abs(x1 - x0)}px`; m.style.height = `${Math.abs(y1 - y0)}px`;
}
function selecionarRetangulo(x0, y0, x1, y1, somar) {
  if (!somar) S.sel.clear();
  const [a, c] = [Math.min(x0, x1), Math.max(x0, x1)], [d, e] = [Math.min(y0, y1), Math.max(y0, y1)];
  for (const at of b.atomos.values()) {
    const s = palco.telaDe(palco.vis.get(at.id)?.p || at.p);
    if (!s.atras && s.x >= a && s.x <= c && s.y >= d && s.y <= e) S.sel.add(at.id);
  }
  S.selLig = null; S.pendente = null;
  S.painelSujo = true; atualizarBotoes(); palco.kick();
  if (S.sel.size) toast(`${S.sel.size} ${S.sel.size === 1 ? 'átomo selecionado' : 'átomos selecionados'}.`);
}

/* teclado */
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === 'Escape') {
    if (S.pegando != null) cancelarPegar();
    else if (!pop.hidden) fecharPopover();
    else if (!$('#cm-2d').hidden) fechar2D();
    else { S.sel.clear(); S.selLig = null; S.pendente = null; S.painelSujo = true; atualizarBotoes(); palco.kick(); }
    return;
  }
  if (!$('#cm-lab').contains(document.activeElement) && document.activeElement !== document.body) return;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? refazer() : desfazer(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); refazer(); return; }
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicar(); return; }
  if (document.activeElement !== cv) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); excluir(); return; }
  const k = { ArrowLeft: () => palco.girar(-18, 0), ArrowRight: () => palco.girar(18, 0), ArrowUp: () => palco.girar(0, -14), ArrowDown: () => palco.girar(0, 14), '+': () => palco.zoom(0.85), '=': () => palco.zoom(0.85), '-': () => palco.zoom(1.18), f: enquadrarTudo, F: enquadrarTudo };
  if (k[e.key]) { e.preventDefault(); k[e.key](); }
});

/* ---------- painel ---------- */
function contexto(A) {
  return {
    b, A, modo: S.modo, pol: S.pol, imf: S.imf, livres: (id) => S.geo.livres(id),
    ionPadrao: cargaIonPadrao, eletronsDesloc: eletronsDeslocalizados, metaisComparar: METAIS_COMPARAR,
    aromatica: (lid) => S.geo.aromaticas?.has(lid)
  };
}
function atualizarPainel(A) {
  S.ultimoPainelT = performance.now();
  if (!S.painelSujo && painel.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;
  // geometria e polaridade aparecem juntas no painel e acompanham cada mudança na construção
  if (S.painelSujo || !S.pol.size) calcularPolaridade(A);
  const c = contexto(A);
  let html = '';
  if (S.exp) html += painelExperimento(experimento(S.exp), S.feitos);
  const est = estruturaSelecionada(A);
  if (S.selLig && b.ligacao(S.selLig)) html += painelLigacao(c, S.selLig) + painelEstrutura(c, est);
  else if (S.sel.size === 1) html += painelAtomo(c, [...S.sel][0]) + painelEstrutura(c, est);
  else if (S.sel.size > 1) {
    const estrs = new Set([...S.sel].map((id) => A.estruturas.findIndex((e) => e.ids.includes(id))));
    if (estrs.size === 1) html += painelEstrutura(c, est);
    else {
      const ids = [...S.sel];
      const metais = podeFormarMetal(b, ids);
      html += `<section class="cm-p-sec"><h3 class="cm-p-sub">${ids.length} átomos selecionados</h3><p class="cm-p-nota">${[...new Set(ids.map((id) => byZ(b.atomo(id).z).symbol))].join(', ')} em ${estrs.size} estruturas.</p><div class="cm-p-acoes">${metais.ok ? '<button type="button" class="cm-pbtn is-destaque" data-acao="formar-metal">Formar estrutura metálica</button>' : ''}<button type="button" class="cm-pbtn" data-acao="duplicar">Duplicar</button><button type="button" class="cm-pbtn is-perigo" data-acao="excluir">Excluir</button></div>${!metais.ok && ids.every((id) => byZ(b.atomo(id).z) && ['alcalino', 'alcalino-terroso', 'transicao', 'pos-transicao'].includes(byZ(b.atomo(id).z).category)) ? `<p class="cm-p-nota">${metais.motivo}</p>` : ''}</section>`;
    }
  }
  if (S.modo === 'forcas') html += painelForcas(c);
  if (!S.sel.size && !S.selLig) html += est && A.estruturas.length === 1 ? painelEstrutura(c, est) : '';
  if (!S.sel.size && !S.selLig) html += painelGeral(c);
  // ressonância do benzeno: convite quando a molécula está na tela; explicação completa quando ativa
  if (S.res) html = painelRessonancia(true, S.res.modo, S.res.sigmaPi) + html;
  const temBenzeno = !S.res && !!anelDoBenzeno(est);
  if (temBenzeno) html = painelRessonancia(false) + html; // no topo do painel, sem precisar rolar
  resAtalho.hidden = !temBenzeno;
  if (html !== S.ultimoPainel) {
    const rolagem = painel.scrollTop;
    const foco = document.activeElement && painel.contains(document.activeElement) ? document.activeElement.dataset.acao : null;
    painel.innerHTML = html;
    painel.scrollTop = S.painelTopo ? 0 : rolagem;
    S.painelTopo = false;
    if (foco) painel.querySelector(`[data-acao="${foco}"]`)?.focus({ preventScroll: true });
    S.ultimoPainel = html;
  }
  S.painelSujo = false;
  if (!$('#cm-2d').hidden) desenhar2D(A);
}
painel.addEventListener('click', (e) => {
  const bt = e.target.closest('[data-acao]');
  if (!bt) return;
  const acao = bt.dataset.acao;
  const g = bt.dataset.g ? b.grupos.get(Number(bt.dataset.g)) : null;
  switch (acao) {
    case 'ion': { const a = b.atomo([...S.sel][0]); if (a) { a.ionAlvo = Number(bt.dataset.q); b.mudou(); toast(`Este átomo vai formar ${byZ(a.z).symbol}${supCarga(a.ionAlvo)} nas ligações iônicas.`); } break; }
    case 'ordem': { const l = b.ligacao(Number(bt.dataset.l)); if (l) aplicarOpcao(l.a, l.b, { tipo: 'covalente', ordem: Number(bt.dataset.o) }); break; }
    case 'remover-ligacao': { const l = b.ligacao(Number(bt.dataset.l)); if (l) aplicarOpcao(l.a, l.b, { tipo: l.tipo === 'ionica' ? 'desfazer-ionica' : 'remover' }); break; }
    case 'reorganizar': reorganizar(); break;
    case 'ver-polaridade': definirModo('polaridade'); break;
    case 'selecionar-estrutura': selecionarEstrutura(Number(bt.dataset.id)); break;
    case 'duplicar': duplicar(); break;
    case 'excluir': excluir(); break;
    case 'cristal': montarCristal(Number(bt.dataset.id)); break;
    case 'tamanho-cristal': tamanhoCristal(g, Number(bt.dataset.t)); break;
    case 'metal-mais': if (g) metalMais(g, Number(bt.dataset.n)); break;
    case 'metal-menos': if (g) metalMenos(g); break;
    case 'metal-comparar': {
      if (!g) break;
      const sym = $('#cm-comparar').value;
      marcar();
      const n = b.membros(g.id).length;
      const membros = b.membros(g.id), c = centroDe(membros.map((a) => a.id));
      const R = raioDeIds(membros.map((a) => a.id), c);
      const ng = criarMetal(sym, n, v.add([c[0], 0, c[2]], v.sc(direitaXZ(), 2 * R + 2.5)));
      S.sel = new Set([b.membros(ng.id)[0].id]);
      setTimeout(enquadrarTudo, 80);
      break;
    }
    case 'formar-metal': formarMetal([...S.sel]); break;
    case 'exemplo': inserirExemplo(bt.dataset.ex); break;
    case 'fechar-exp': S.exp = null; S.feitos.clear(); break;
    case 'limpar': limpar(); break;
    case 'res-abrir': abrirRessonancia(estruturaSelecionada(analisar())); break;
    case 'res-fechar': fecharRessonancia(); break;
    case 'res-modo': modoRessonancia(bt.dataset.modo); break;
    case 'res-sigmapi': if (S.res) { S.res.sigmaPi = bt.checked; atualizarBarraRes(); } break;
    default: break;
  }
  S.painelSujo = true; atualizarBotoes(); palco.kick();
});

/* ---------- ressonância do benzeno ----------
   Visualização didática: os átomos e as ligações σ ficam parados; só muda o desenho das ligações π
   (estrutura de Kekulé I, II ou o híbrido com o círculo). Não representa troca física das duplas. */
resAtalho.addEventListener('click', () => abrirRessonancia(estruturaSelecionada(analisar())));
const resLegenda = $('#cm-res-legenda');
function anelDoBenzeno(est) {
  if (!est || est.tipo !== 'molecula') return null;
  const u = est.unidades[0];
  if (!u || u.conhecida?.id !== 'c6h6' || u.estado !== 'completa') return null;
  const arom = S.geo.aromaticas;
  if (!arom?.size) return null;
  const ligs = [...b.ligacoes.values()].filter((l) => arom.has(l.id) && u.ids.includes(l.a));
  if (ligs.length !== 6) return null;
  // ordem dos carbonos ao redor do anel
  const viz = new Map();
  for (const l of ligs) { for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) { if (!viz.has(x)) viz.set(x, []); viz.get(x).push(y); } }
  if (viz.size !== 6 || [...viz.values()].some((n) => n.length !== 2)) return null;
  const anel = [Math.min(...viz.keys())];
  while (anel.length < 6) { const atual = anel[anel.length - 1], ant = anel[anel.length - 2]; const prox = viz.get(atual).find((x) => x !== ant && !anel.includes(x)); if (prox == null) return null; anel.push(prox); }
  const ligsOrdem = anel.map((x, i) => b.entre(x, anel[(i + 1) % 6])?.id);
  if (ligsOrdem.some((x) => x == null)) return null;
  return { anel, ligsOrdem, ids: [...u.ids] };
}
function abrirRessonancia(est) {
  const r = anelDoBenzeno(est);
  if (!r) { toast('Selecione uma molécula de benzeno (C₆H₆) completa para ver a ressonância.'); return; }
  if (S.modo !== 'construir') definirModo('construir');
  S.res = { ...r, ok: true, modo: 'I', sigmaPi: true, wI: 0, wII: 0, h: 0, t: 0, fase: 'I' };
  S.sel = new Set(); S.selLig = null; S.pendente = null;
  resBarra.hidden = false;
  atualizarBarraRes();
  enquadrarAnel();
  S.painelTopo = true;
  toast('Ressonância: compare as estruturas de Kekulé e o híbrido. Os átomos não se movem; muda só a representação.');
  S.painelSujo = true; palco.kick();
}
function fecharRessonancia() {
  S.res = null; resBarra.hidden = true; S.painelSujo = true; palco.kick();
  $('#cm-canvas').focus({ preventScroll: true });
}
function modoRessonancia(m) {
  if (!S.res || !['I', 'II', 'animar', 'hibrido'].includes(m)) return;
  S.res.modo = m; S.res.t = 0;
  atualizarBarraRes(); S.painelSujo = true; palco.kick();
}
function atualizarBarraRes() {
  if (!S.res) return;
  for (const x of resBarra.querySelectorAll('[data-res]')) x.setAttribute('aria-pressed', String(x.dataset.res === S.res.modo));
  const sp = $('#cm-res-sp'); sp.setAttribute('aria-pressed', String(S.res.sigmaPi));
}
function legendaRes(chave) {
  if (!S.res || S.res.legenda === chave) return;
  S.res.legenda = chave;
  resLegenda.textContent = LEGENDAS[chave];
}
function enquadrarAnel() {
  const pts = S.res.ids.map((id) => b.atomo(id).p);
  const c = centroDe(S.res.anel);
  const p = S.res.anel.map((id) => b.atomo(id).p);
  let n = v.norm(v.cross(v.sub(p[1], p[0]), v.sub(p[2], p[0])));
  if (n[1] < 0) n = v.sc(n, -1);
  // olha quase de frente para o anel, inclinado ~32° para ainda perceber o 3D
  let lado = v.sub(p[0], c); lado = v.norm(v.sub(lado, v.sc(n, v.dot(lado, n))));
  if (lado[1] > 0) lado = v.sc(lado, -1);
  const dir = v.norm(v.add(v.sc(n, Math.cos(0.56)), v.sc(lado, Math.sin(0.56))));
  palco.margemDireita = 0;
  palco.enquadrar(pts, { yaw: Math.atan2(dir[0], dir[2]), pitch: Math.max(-0.2, Math.min(1.45, Math.asin(Math.max(-1, Math.min(1, dir[1]))))) });
}
/* avança os pesos de cada representação e devolve o que o palco precisa para desenhar */
function passoRessonancia(A, dt) {
  const R = S.res;
  if (!R) return null;
  // se a molécula foi desfeita ou alterada, sai da visualização
  if (S.quadro % 15 === 0 || !R.ok) {
    const est = A.estruturas.find((e) => e.ids.includes(R.anel[0]));
    const atual = anelDoBenzeno(est);
    if (!atual || atual.anel.join() !== R.anel.join()) { fecharRessonancia(); toast('A molécula de benzeno foi alterada: a visualização da ressonância foi encerrada.'); return null; }
  }
  let alvoI = 0, alvoII = 0, alvoH = 0;
  if (R.modo === 'I') { alvoI = 1; legendaRes('I'); }
  else if (R.modo === 'II') { alvoII = 1; legendaRes('II'); }
  else if (R.modo === 'hibrido') { alvoH = 1; legendaRes('hibrido'); }
  else {
    // I (pausa) → apaga → II (pausa) → apaga → I …: uma troca de desenho, nunca um deslocamento de átomos
    R.t = (R.t + dt) % 9;
    const t = R.t;
    const sobe = (a, b) => (t <= a ? 0 : t >= b ? 1 : ease((t - a) / (b - a)));
    if (reduzido()) { alvoI = t < 4.5 ? 1 : 0; alvoII = 1 - alvoI; legendaRes(alvoI ? 'I' : 'II'); }
    else {
      alvoI = 1 - sobe(2.6, 3.5) + sobe(8.1, 9);
      alvoII = sobe(3.7, 4.6) - sobe(7.1, 8);
      legendaRes(t < 2.6 ? 'I' : t < 4.6 ? 'troca' : t < 7.1 ? 'II' : 'troca');
    }
  }
  const k = R.modo === 'animar' || reduzido() ? 1 : 1 - Math.exp(-dt / 0.18);
  const antes = R.wI + R.wII + R.h;
  R.wI += (alvoI - R.wI) * k; R.wII += (alvoII - R.wII) * k; R.h += (alvoH - R.h) * k;
  const mudando = R.modo === 'animar' || Math.abs(R.wI + R.wII + R.h - antes) > 1e-4;
  const idx = new Map(R.ligsOrdem.map((id, i) => [id, i]));
  const vis = (id) => palco.vis.get(id)?.p || b.atomo(id).p;
  return {
    anel: R.anel, ligs: new Set(R.ligsOrdem), ligsOrdem: R.ligsOrdem, hibrido: R.h, nuvem: R.sigmaPi, mudando,
    pi: (lid) => { const i = idx.get(lid); return (i % 2 === 0 ? R.wI : R.wII) * (1 - R.h); },
    centro: () => R.anel.map(vis).reduce((s2, p) => v.add(s2, p), [0, 0, 0]).map((x) => x / 6),
    normal: () => { const p = R.anel.map(vis); return v.norm(v.cross(v.sub(p[1], p[0]), v.sub(p[2], p[0]))); }
  };
}
function rotulosRessonancia() {
  const R = S.res, out = [];
  const P = (id) => palco.vis.get(id)?.p;
  const pts = R.anel.map(P);
  if (pts.some((p) => !p)) return out;
  const c = pts.reduce((s2, p) => v.add(s2, p), [0, 0, 0]).map((x) => x / 6);
  // σ: no meio de cada ligação C–C (por fora do anel) e de cada C–H
  R.anel.forEach((id, i) => {
    const p = pts[i], q = pts[(i + 1) % 6];
    const m = v.lerp ? v.lerp(p, q, 0.5) : v.sc(v.add(p, q), 0.5);
    out.push({ id: `rs${i}`, texto: 'σ', pos: v.add(m, v.sc(v.norm(v.sub(m, c)), 0.3)), cls: 'is-sigma' });
    const h = b.vizinhos(id, 'covalente').find((n) => !R.anel.includes(n.id));
    if (h && P(h.id)) out.push({ id: `rh${i}`, texto: 'σ', pos: v.add(v.sc(v.add(p, P(h.id)), 0.5), v.sc(palco.up || [0, 1, 0], 0.22)), cls: 'is-sigma' });
    // π: sobre o bastão π visível (estruturas de Kekulé)
    const w = (i % 2 === 0 ? R.wI : R.wII) * (1 - R.h);
    if (w > 0.6) out.push({ id: `rp${i}`, texto: 'π', pos: v.add(v.sc(v.add(p, q), 0.5), v.sc(v.norm(v.sub(c, v.sc(v.add(p, q), 0.5))), 0.5)), cls: 'is-pi' });
  });
  if (R.h > 0.6) out.push({ id: 'rpc', texto: '6 e⁻ π', pos: c, cls: 'is-pi is-pi-centro' });
  return out;
}
resBarra.addEventListener('click', (e) => {
  const x = e.target.closest('button');
  if (!x) return;
  if (x.dataset.res) modoRessonancia(x.dataset.res);
  else if (x.id === 'cm-res-sp' && S.res) { S.res.sigmaPi = !S.res.sigmaPi; atualizarBarraRes(); S.painelSujo = true; palco.kick(); }
  else if (x.id === 'cm-res-x') fecharRessonancia();
});

/* ---------- experimentos ---------- */
function verificarExperimento(A) {
  if (!S.exp) return;
  const exp = experimento(S.exp);
  const tem = (id) => A.unidades.some((u) => u.conhecida?.id === id && (u.estado === 'completa' || u.estado === 'radical-estavel'));
  const sel = estruturaSelecionada(A);
  const ctx = {
    modo: S.modo,
    tem, quantas: (id) => A.unidades.filter((u) => u.conhecida?.id === id && u.estado === 'completa').length,
    conta: (s) => [...b.atomos.values()].filter((a) => byZ(a.z).symbol === s).length,
    selecionada: (id) => !!(sel && sel.tipo === 'molecula' && sel.unidades[0].conhecida?.id === id && (S.sel.size || S.selLig)),
    ionico: (f) => A.estruturas.some((e) => (e.tipo === 'ionico' || e.tipo === 'cristal') && e.formula === f),
    cristal: (f) => A.estruturas.some((e) => e.tipo === 'cristal' && e.formula === f),
    metais: () => [...b.grupos.values()].filter((g) => g.tipo === 'metal').map((g) => ({ z: g.z, n: b.membros(g.id).length, reticulo: g.reticulo })),
    atomosMetal: () => [...b.atomos.values()].filter((a) => ['alcalino', 'alcalino-terroso', 'transicao', 'pos-transicao'].includes(byZ(a.z).category)).length,
    imf: (t) => S.imf.filter((x) => x.tipo === t).length,
    marca: (m) => S.marcas.has(m)
  };
  let novo = false;
  exp.passos.forEach((p, i) => { if (!S.feitos.has(i)) { try { if (p.ok(ctx)) { S.feitos.add(i); novo = true; } } catch { /* passo ainda não verificável */ } } });
  if (novo) {
    S.painelSujo = true;
    if (S.feitos.size === exp.passos.length) toast('Experimento concluído! Leia a conclusão no painel.', 'ok');
    else toast(`Passo concluído (${S.feitos.size} de ${exp.passos.length}).`, 'ok');
  }
}
setInterval(() => { if (S.exp && S.modo === 'forcas') verificarExperimento(analisar()); }, 700);
function iniciarExperimento(id) {
  S.exp = id; S.feitos = new Set();
  S.painelSujo = true;
  verificarExperimento(analisar());
  $('#cm-painel').classList.remove('is-fechado');
  $('#cm-painel-toggle').setAttribute('aria-expanded', 'true');
  palco.kick();
}

/* ---------- vista 2D ---------- */
function desenhar2D(A) {
  const box = $('#cm-2d-grade');
  const estr = A.estruturas.filter((e) => e.tipo === 'molecula' || e.tipo === 'ionico' || e.tipo === 'atomo' || e.tipo === 'ion').slice(0, 12);
  const html = estr.length ? estr.map((e) => {
    const u = e.unidades[0];
    const nome = e.tipo === 'ionico' ? (e.nome || 'Íons') : (u.nome || (u.estado === 'completa' ? 'Molécula' : 'Em construção'));
    const form = e.tipo === 'ionico' ? (e.formula || '') : u.formula;
    const info = (id) => A.unidades[A.porAtomo.get(id)].eletrons.info.get(id);
    return `<button type="button" class="cm-2d-cartao" data-id="${e.ids[0]}">${svgEstrutural(b, e.ids, { largura: 240, altura: 170, livres: (id) => S.geo.livres(id), info, rotulo: `Fórmula estrutural: ${nome}` })}<b>${esc(nome[0].toUpperCase() + nome.slice(1))}</b><span>${form}</span></button>`;
  }).join('') : '<p class="cm-2d-vazio">Construa uma molécula para ver sua fórmula estrutural.</p>';
  const metais = A.estruturas.filter((e) => e.tipo === 'metal' || e.tipo === 'cristal');
  const extra = metais.length ? `<p class="cm-2d-nota">${metais.length === 1 ? 'Um retículo' : `${metais.length} retículos`} (metal ou cristal iônico) não ${metais.length === 1 ? 'tem' : 'têm'} fórmula estrutural: só existem como arranjos tridimensionais.</p>` : '';
  if (box.dataset.html !== html + extra) { box.innerHTML = html + extra; box.dataset.html = html + extra; }
}
function abrir2D() { $('#cm-2d').hidden = false; $('#cm-vista').setAttribute('aria-pressed', 'true'); desenhar2D(analisar()); $('#cm-2d-fechar').focus(); }
function fechar2D() { $('#cm-2d').hidden = true; $('#cm-vista').setAttribute('aria-pressed', 'false'); cv.focus({ preventScroll: true }); }
$('#cm-2d-grade').addEventListener('click', (e) => { const c = e.target.closest('.cm-2d-cartao'); if (c) { selecionarEstrutura(Number(c.dataset.id)); fechar2D(); } });
$('#cm-2d-fechar').addEventListener('click', fechar2D);
$('#cm-vista').addEventListener('click', () => ($('#cm-2d').hidden ? abrir2D() : fechar2D()));

/* ---------- modos, barra e menus ---------- */
function definirModo(m) {
  S.modo = m;
  for (const t of document.querySelectorAll('.cm-modos [data-modo]')) t.setAttribute('aria-selected', String(t.dataset.modo === m));
  document.querySelector('.cm-lab').dataset.modo = m;
  calcularPolaridade(analisar());
  S.imf = m === 'forcas' ? interacoes(b, S.A, S.pol) : [];
  S.painelSujo = true;
  S.anunciar = true;
  const dica = { construir: 'Geometria: monte moléculas, compostos iônicos e metais; ângulos, geometria e polaridade aparecem no painel de propriedades.', polaridade: 'Polaridade na bancada: cargas parciais (δ), nuvens de densidade eletrônica e vetores de dipolo. A seta vai do polo positivo para o negativo.', forcas: 'Forças intermoleculares: duplique moléculas e aproxime-as. As linhas tracejadas são atrações entre moléculas, não ligações.' }[m];
  toast(dica);
  palco.kick();
}
// só as abas (a seção do laboratório também tem data-modo, para o CSS)
for (const t of document.querySelectorAll('.cm-modos [data-modo]')) t.addEventListener('click', () => definirModo(t.dataset.modo));
for (const t of document.querySelectorAll('[data-arrasto]')) t.addEventListener('click', () => {
  S.arrasto = t.dataset.arrasto;
  for (const x of document.querySelectorAll('[data-arrasto]')) x.setAttribute('aria-pressed', String(x === t));
  toast({ estrutura: 'Arrastar um átomo move a estrutura inteira.', atomo: 'Arrastar um átomo move só ele (as ligações acompanham). Útil para ver o que acontece quando a geometria é alterada.', girar: 'Arrastar um átomo gira a estrutura dele.' }[S.arrasto]);
});
// dicas da barra de ferramentas: posição fixa ao lado do botão (à esquerda dele) (a barra pode rolar e cortaria uma dica comum)
for (const bt of document.querySelectorAll('.cm-ferr-b')) {
  const mostrar = () => { const r = bt.getBoundingClientRect(); bt.style.setProperty('--dica-x', `${r.left - 8}px`); /* barra à direita: a dica abre para a esquerda */ bt.style.setProperty('--dica-y', `${r.top + r.height / 2}px`); bt.classList.add('is-dica'); };
  const esconder = () => bt.classList.remove('is-dica');
  bt.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') mostrar(); });
  bt.addEventListener('pointerleave', esconder);
  bt.addEventListener('focus', () => { if (bt.matches(':focus-visible')) mostrar(); });
  bt.addEventListener('blur', esconder);
  bt.addEventListener('click', esconder);
}
$('#cm-desfazer').addEventListener('click', desfazer);
$('#cm-refazer').addEventListener('click', refazer);
$('#cm-duplicar').addEventListener('click', duplicar);
$('#cm-excluir').addEventListener('click', excluir);
$('#cm-separar').addEventListener('click', separar);
$('#cm-limpar').addEventListener('click', limpar);
$('#cm-zoom-mais').addEventListener('click', () => palco.zoom(0.8));
$('#cm-zoom-menos').addEventListener('click', () => palco.zoom(1.25));
$('#cm-centralizar').addEventListener('click', enquadrarTudo);
$('#cm-cima').addEventListener('click', () => { palco.orb.T.pitch > 1.3 ? palco.vistaFrontal() : palco.vistaDeCima(); });
$('#cm-aviso-reorg').addEventListener('click', () => reorganizar((avisoEl.dataset.ids || '').split(',').map(Number).filter(Boolean)));
$('#cm-aviso-x').addEventListener('click', () => { avisoEl.hidden = true; });
$('#cm-painel-toggle').addEventListener('click', () => {
  const p = $('#cm-painel'), fechado = p.classList.toggle('is-fechado');
  $('#cm-painel-toggle').setAttribute('aria-expanded', String(!fechado));
});
function alternar(id, chave, cb) {
  const bt = $(id);
  bt.setAttribute('aria-pressed', String(!!S[chave]));
  bt.addEventListener('click', () => { S[chave] = !S[chave]; bt.setAttribute('aria-pressed', String(!!S[chave])); cb?.(); S.painelSujo = true; palco.kick(); });
}
alternar('#cm-t-pares', 'mostrarPares');
alternar('#cm-t-simbolos', 'mostrarSimbolos');
alternar('#cm-t-eletrons', 'mostrarEletrons');
alternar('#cm-t-nuvens', 'nuvens');
alternar('#cm-t-encaixe', 'encaixe');
$('#cm-estilo').addEventListener('click', () => {
  S.estilo = S.estilo === 'bolas' ? 'preenchimento' : 'bolas';
  $('#cm-estilo').setAttribute('aria-pressed', String(S.estilo === 'preenchimento'));
  $('#cm-estilo span').textContent = S.estilo === 'bolas' ? 'Bolas e varetas' : 'Preenchimento';
  palco.kick();
});

/* menus de exemplos e experimentos */
const EX_GRUPOS = [
  ['Moléculas', ['h2o', 'co2', 'nh3', 'ch4', 'hcl', 'o2', 'n2', 'hcn', 'bf3', 'so2', 'o3', 'h2co']],
  ['Camada de valência expandida', ['pcl5', 'sf4', 'clf3', 'xef2', 'xef4', 'brf5', 'sf6']],
  ['Polaridade', ['ccl4', 'chcl3', 'nf3', 'h2s', 'ph3', 'ch3cl']],
  ['Orgânicas', ['c2h6', 'c2h4', 'c2h2', 'c6h6', 'ch3oh', 'c2h5oh', 'ch3och3', 'ch3cooh']]
];
function montarMenus() {
  const ex = $('#cm-menu-ex');
  ex.innerHTML = EX_GRUPOS.map(([t, ids]) => `<p class="cm-menu-t">${t}</p><div class="cm-menu-grade">${ids.map((id) => `<button type="button" role="menuitem" data-ex="${id}"><b>${molecula(id).f}</b><small>${esc(molecula(id).nome.replace(/ \(.*\)/, ''))}</small></button>`).join('')}</div>`).join('')
    + `<p class="cm-menu-t">Compostos iônicos</p><div class="cm-menu-grade">${[['nacl-par', 'Na + Cl', 'formação do NaCl'], ['mgcl2-par', 'Mg + 2 Cl', 'formação do MgCl₂'], ['na2o-par', '2 Na + O', 'formação do Na₂O'], ...['nacl', 'cscl', 'caf2', 'zns', 'mgo', 'na2o', 'tio2'].map((id) => { const x = IONICOS.find((y) => y.id === id); return [id, x.f, `retículo: ${x.nome.replace(/ \(.*\)/, '').toLowerCase()}`]; })].map(([id, f, n]) => `<button type="button" role="menuitem" data-ex="${id}"><b>${f}</b><small>${n}</small></button>`).join('')}</div>`
    + `<p class="cm-menu-t">Metais</p><div class="cm-menu-grade">${['Na', 'Mg', 'Al', 'Fe', 'Cu', 'Zn', 'Ag', 'Au', 'Ti', 'W'].map((s) => `<button type="button" role="menuitem" data-ex="${s}"><b>${s}</b><small>${byZ(zOf(s)).name}</small></button>`).join('')}</div>`;
  $('#cm-menu-exp').innerHTML = EXPERIMENTOS.map((x, i) => `<button type="button" role="menuitem" data-exp="${x.id}"><span class="cm-exp-n">${i + 1}</span><span><b>${x.titulo}</b><small>${x.resumo}</small></span></button>`).join('');
}
montarMenus();
function menu(botao, caixa, aoEscolher) {
  const bt = $(botao), mn = $(caixa);
  const fechar = () => { mn.hidden = true; bt.setAttribute('aria-expanded', 'false'); };
  bt.addEventListener('click', (e) => { e.stopPropagation(); const abrir = mn.hidden; document.querySelectorAll('.cm-menu').forEach((m) => { m.hidden = true; }); document.querySelectorAll('[aria-haspopup]').forEach((x) => x.setAttribute('aria-expanded', 'false')); if (abrir) { mn.hidden = false; bt.setAttribute('aria-expanded', 'true'); mn.querySelector('button')?.focus(); } });
  mn.addEventListener('click', (e) => { const x = e.target.closest('button'); if (!x) return; fechar(); aoEscolher(x); });
  mn.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { fechar(); bt.focus(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const bs = [...mn.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement); e.preventDefault(); bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus(); }
  });
  document.addEventListener('click', (e) => { if (!mn.hidden && !mn.contains(e.target)) fechar(); });
}
menu('#cm-bt-ex', '#cm-menu-ex', (x) => inserirExemplo(x.dataset.ex));
menu('#cm-bt-exp', '#cm-menu-exp', (x) => iniciarExperimento(x.dataset.exp));

/* tabela periódica lateral: expandir e recolher (a escolha fica guardada neste navegador) */
const labEl = $('#cm-lab');
const mqCompacto = matchMedia('(max-width: 1100px)');
function definirTabela(aberta, guardar = true) {
  labEl.dataset.tabela = aberta ? 'aberta' : 'recolhida';
  const bt = $('#cm-tabela-toggle');
  bt.setAttribute('aria-expanded', String(aberta));
  const t = aberta ? 'Recolher a tabela periódica' : 'Expandir a tabela periódica';
  bt.setAttribute('aria-label', t); bt.title = t;
  if (guardar) { try { localStorage.setItem('cm-tabela', aberta ? 'aberta' : 'recolhida'); } catch {} }
  palco.kick();
}
$('#cm-tabela-toggle').addEventListener('click', () => definirTabela(labEl.dataset.tabela !== 'aberta'));
{
  let guardada = null;
  try { guardada = localStorage.getItem('cm-tabela'); } catch {}
  definirTabela(guardada ? guardada === 'aberta' : !mqCompacto.matches, false);
}

/* tela cheia: o laboratório ocupa a tela; sem a API (ex.: iPhone), o mesmo efeito só com CSS */
const btTela = $('#cm-tela-cheia');
const telaCheiaNativa = () => (document.fullscreenElement || document.webkitFullscreenElement) === labEl;
function marcarTela(on) {
  document.documentElement.classList.toggle('cm-tela-cheia', on);
  labEl.classList.toggle('is-tela-cheia', on);
  btTela.setAttribute('aria-pressed', String(on));
  btTela.querySelector('span').textContent = on ? 'Sair da tela cheia' : 'Tela cheia';
  btTela.title = on ? 'Sair da tela cheia (Esc)' : 'Tela cheia (atalho: Shift+F)';
  palco.kick();
  setTimeout(() => palco.kick(), 120);
}
async function alternarTelaCheia() {
  const on = !labEl.classList.contains('is-tela-cheia');
  if (on) {
    marcarTela(true);
    const pedir = labEl.requestFullscreen || labEl.webkitRequestFullscreen;
    try { if (pedir) await pedir.call(labEl, { navigationUI: 'hide' }); } catch { /* segue no modo só com CSS */ }
  } else {
    marcarTela(false);
    if (telaCheiaNativa()) { try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch {} }
  }
}
btTela.addEventListener('click', alternarTelaCheia);
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => {
  if (!telaCheiaNativa() && labEl.classList.contains('is-tela-cheia') && !document.fullscreenElement) marcarTela(false);
});
document.addEventListener('keydown', (e) => {
  const digitando = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '');
  if (e.key === 'F' && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !digitando) { e.preventDefault(); alternarTelaCheia(); return; }
  // modo só com CSS: Esc também sai (com a API, o navegador cuida do Esc)
  if (e.key === 'Escape' && labEl.classList.contains('is-tela-cheia') && !telaCheiaNativa() && !e.defaultPrevented && pop.hidden && !S.pegando) marcarTela(false);
});

/* ---------- início ---------- */
palco.estado = estadoDesenho;
atualizarBotoes();
const q = new URLSearchParams(location.search);
if (q.get('modo') && ['construir', 'polaridade', 'forcas'].includes(q.get('modo'))) definirModo(q.get('modo'));
if (q.get('exemplo')) inserirExemplo(q.get('exemplo'));
if (q.get('experimento') && experimento(q.get('experimento'))) iniciarExperimento(q.get('experimento'));
palco.kick();
setInterval(() => { if (!pop.hidden) posicionarPopover(); }, 120);

/* acesso para testes automatizados */
window.__cm = {
  b, S, palco,
  analisar, inserirExemplo, colocar: (z, p, alvo) => colocarAtomo(z, p, alvo), aplicar: aplicarOpcao, opcoes: (a, c) => opcoesLigacao(b, a, c, analisar()),
  formarMetal, montarCristal, metalMais, desfazer, refazer, duplicar, excluir, separar, limpar, reorganizar, definirModo, iniciarExperimento,
  selecionar: (ids) => { S.sel = new Set(ids); S.painelSujo = true; palco.kick(); }, abrirPopover, pressionarElemento,
  pontoTela: (id) => palco.telaDe(palco.vis.get(id)?.p || b.atomo(id).p),
  resumo: () => { const A = analisar(); return A.estruturas.map((e) => ({ tipo: e.tipo, formula: e.formula || e.unidades[0]?.formula, nome: e.nome || e.unidades[0]?.nome, estado: e.unidades[0]?.estado, n: e.ids.length })); }
};

/* ---------- modalidade VR ----------
   O modo VR (pasta vr/, carregada só quando o aluno escolhe) usa a MESMA bancada, química e palco:
   tudo o que ele faz passa por estas funções do laboratório. */
const api = {
  b, S, palco, cv, labEl, qualidade, Y0,
  analisar, raioDe, posicaoLivre, posicaoJunto, colocarAtomo, cancelarPegar,
  opcoesLigacao: (ia, ib) => opcoesLigacao(b, ia, ib, analisar()), aplicarOpcao, fecharPopover,
  iniciarArraste, moverArraste, moverArrastePara, fimArraste,
  excluir, desfazer, refazer, limpar, duplicar, separar, inserirExemplo, definirModo, toast,
  resumo: window.__cm.resumo, selecionar: window.__cm.selecionar,
  /* o mesmo clique do mouse/toque na bancada (selecionar; dois átomos seguidos abrem a janela de ligação) */
  clicar: (alvo) => clique(alvo, { shift: false, mod: false }),
  popover: () => (pop.hidden ? null : popAtual),
  /** a janela de ligação entre dois átomos (a mesma de clicar em dois átomos seguidos) */
  abrirPopover: (ia, ib) => { if (b.atomo(ia) && b.atomo(ib)) { S.sel = new Set([ia, ib]); S.selLig = null; S.pendente = null; abrirPopover(ia, ib); S.painelSujo = true; palco.kick(); } }
};
window.__cm.api = api;
ligarModalidade(api);
