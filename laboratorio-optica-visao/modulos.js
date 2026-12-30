/* Diário dos BNs — óptica da visão: os sete laboratórios como dados (sem DOM).
   Cada módulo diz quais controles tem, quais painéis compara e como montar o olho e a lente de cada painel.
   Quem resolve é optica.js; quem desenha é desenho.js. mm e di aqui; metros só ao chamar a óptica. */
import * as O from './optica.js?v=visao-20261230-1';
import { num } from '../laboratorio-lente-divergente/formato.js?v=lente-20261229-1';

export const DIST = Object.freeze([0.1, 0.125, 0.15, 0.2, 0.25, 0.33, 0.4, 0.5, 0.67, 1, 1.5, 2, 3, 4, 6, Infinity]);
export const textoDist = (d) => (d === Infinity ? 'muito distante' : d < 1 ? `${num(d * 100, d * 100 % 1 ? 1 : 0)} cm` : `${num(d, d % 1 ? 1 : 0)} m`);
const LONGE = DIST.length - 1, CM40 = DIST.indexOf(0.4);
export const VIT = (O.Z_RETINA - O.K.zL2) * 1e3;             // mm do cristalino à retina no olho sem erro
export const arred = (v, p) => Math.round(Math.round(v / p) * p * 1e6) / 1e6;
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const zret = (vit) => O.K.zL2 + vit / 1e3;

export const LENTES = Object.freeze([['convergente', 'Convergente'], ['divergente', 'Divergente'], ['cilindrica', 'Cilíndrica'], ['torica', 'Tórica'], ['bifocal', 'Bifocal'], ['progressiva', 'Progressiva']]);
export const nomeLente = (t) => ({ rgp: 'Rígida gás-permeável', escleral: 'Escleral', lio: 'Intraocular' }[t] || Object.fromEntries(LENTES)[t]);
const lente = (tipo, extra = {}) => ({ tipo, esf: 0, cil: 0, eixo: 90, add: 0, olhar: 0, ...extra });
const di = (v) => `${v > 0 ? '+' : ''}${num(v, 2)} di`;
export { di };
export function textoLente(l) {
  if (l.tipo === 'convergente') return di(Math.abs(l.esf)); if (l.tipo === 'divergente') return di(-Math.abs(l.esf));
  if (l.tipo === 'cilindrica') return `cil ${di(l.cil)} × ${num(l.eixo, 0)}°`; if (l.tipo === 'torica') return `${di(l.esf)}, cil ${di(l.cil)} × ${num(l.eixo, 0)}°`;
  return `${di(l.esf)}, adição ${di(l.add)}`;
}

/* ---------- estado e atalhos ---------- */
const olhoBase = () => ({ P: O.P_CORNEA, vit: VIT });
const base = (extra = {}) => ({ i: LONGE, pupila: 4, ...olhoBase(), origem: 'axial', auto: true, amp: 8, acom: 0, corr: 'oculos', lente: lente('divergente'), ...extra });
export const grau = (o) => O.grauDe(o.P, zret(o.vit));
/** Muda o grau mexendo só na grandeza escolhida como origem: comprimento do olho (axial) ou potência (refrativa). */
export function porGrau(o, g, origem) { if (origem === 'axial') { o.P = O.P_CORNEA; o.vit = (O.retinaPara(g, o.P) - O.K.zL2) * 1e3; } else { o.vit = VIT; o.P = O.corneaPara(g, zret(o.vit)); } }
const olho = (e, extra = {}) => O.olhoNormal({ pc: O.esf(e.P), zret: zret(e.vit), auto: e.auto, amp: e.amp, acom: e.acom, ...extra });
/** Descrição da lente para a óptica (F) e para o desenho. fator de 0 a 1 é só a animação de colocar a lente. */
export function lenteDe(l, mont = 'oculos', fator = 1) { const F = O.matrizLente(l); return { ...l, mont, F: O.escalar(F, fator), vertical: F.c }; }

/* ---------- controles ---------- */
const cDist = { id: 'i', tipo: 'dist', rot: 'Distância do objeto', ler: (e) => e.i, por: (e, v) => { e.i = v; } };
const cPupila = { id: 'pupila', rot: 'Diâmetro da pupila', un: 'mm', min: 2, max: 7, passo: 0.5, casas: 1, ler: (e) => e.pupila, por: (e, v) => { e.pupila = v; } };
const cGrau = (min, max, rot, onde = (e) => e, id = 'grau') => ({ id, rot, un: 'di', min, max, passo: 0.25, casas: 2, grau: true, ler: (e) => grau(onde(e)), por: (e, v) => porGrau(onde(e), v, e.origem) });
const cOrigem = (onde = (e) => [e]) => ({ id: 'origem', tipo: 'escolha', rot: 'Origem do erro no modelo', op: [['axial', 'Comprimento do olho'], ['refrativa', 'Potência do olho']], ler: (e) => e.origem, por: (e, v) => { const g = onde(e).map(grau); e.origem = v; onde(e).forEach((o, i) => porGrau(o, g[i], v)); } });
const cPotOlho = { id: 'pot', rot: 'Potência do olho relaxado', un: 'di', min: 50, max: 75, passo: 0.1, casas: 1, ler: (e) => O.potenciaOlho(e.P), por: (e, v) => { e.P = O.corneaDaPotencia(v); } };
const cVit = { id: 'vit', rot: 'Do cristalino à retina', un: 'mm', min: 13, max: 23, passo: 0.1, casas: 1, ler: (e) => e.vit, por: (e, v) => { e.vit = v; } };
const cAuto = { id: 'auto', tipo: 'chave', rot: 'O cristalino acomoda sozinho', ler: (e) => e.auto, por: (e, v) => { e.auto = v; } };
const cAcom = { id: 'acom', rot: 'Acomodação do cristalino', un: 'di', min: 0, max: 10, passo: 0.25, casas: 2, off: (e) => e.auto, ler: (e) => e.acom, por: (e, v) => { e.acom = v; } };
const cAmp = (rot, max = 12) => ({ id: 'amp', rot, un: 'di', min: 0, max, passo: 0.25, casas: 2, ler: (e) => e.amp, por: (e, v) => { e.amp = v; } });

/** Controles da lente escolhida: cada tipo mostra só o que existe nele. */
export function camposLente(l, contato) {
  const c = (id, rot, un, min, max, passo, casas) => ({ id: `l-${id}`, rot, un, min, max, passo, casas, ler: () => l[id], por: (_, v) => { l[id] = v; } }), eixo = () => c('eixo', 'Eixo do cilindro', '°', 0, 180, 1, 0);
  switch (l.tipo) {
    case 'convergente': return [{ ...c('esf', 'Potência', 'di', 0, 20, 0.25, 2), ler: () => Math.abs(l.esf) }];
    case 'divergente': return [{ ...c('esf', 'Potência', 'di', -20, 0, 0.25, 2), ler: () => -Math.abs(l.esf) }];
    case 'cilindrica': return [c('cil', 'Cilindro', 'di', -6, 6, 0.25, 2), eixo()];
    case 'torica': return [c('esf', 'Componente esférico', 'di', -15, 15, 0.25, 2), c('cil', 'Componente cilíndrico', 'di', -6, 0, 0.25, 2), eixo()];
    default: return [c('esf', 'Potência para longe', 'di', -10, 15, 0.25, 2), c('add', 'Adição para perto', 'di', 0, 4, 0.25, 2), ...(contato ? [] : [c('olhar', 'Altura do olhar na lente', 'mm', -16, 8, 1, 0)])];
  }
}
/** Arruma os números ao trocar de tipo, para a lente nova começar com valores que existem nela. */
export function trocarTipo(l, t) {
  const M = O.media(O.matrizLente(l)); l.tipo = t;
  if (t === 'convergente') l.esf = Math.abs(M); else if (t === 'divergente') l.esf = -Math.abs(M); else if (t === 'cilindrica') l.esf = 0; else if (t === 'torica') { if (l.cil > 0) { l.esf += l.cil; l.cil = -l.cil; l.eixo = (l.eixo + 90) % 180; } }
  l.esf = arred(l.esf, 0.25); l.cil = lim(l.cil, -6, 6);
}
/** Lente, do tipo escolhido, que melhor corrige o olho para longe (e para perto, nas de leitura), em passos de 0,25 di. */
function preencher(l, o, mont, { perto = null, amp = 0 } = {}) {
  const L = O.lenteIdeal(o, Infinity, mont), M = O.media(L), r = O.receita(L), p = 0.25;
  const add = perto ? Math.max(0, O.media(O.paraOculos(O.somar(O.refracaoOcular(o), O.esf(-amp)))) - O.vergenciaObjeto(perto, -O.K.dv) - M) : 0;
  if (l.tipo === 'convergente') l.esf = Math.max(0, arred(M + add, p)); else if (l.tipo === 'divergente') l.esf = Math.min(0, arred(M, p));
  else if (l.tipo === 'cilindrica') { l.cil = arred(r.C, p); if (r.C < -0.1) l.eixo = Math.round(r.eixo) % 180; } else if (l.tipo === 'torica') { l.esf = arred(r.S, p); l.cil = arred(r.C, p); if (r.C < -0.1) l.eixo = Math.round(r.eixo) % 180; } else { l.esf = arred(M, p); l.add = lim(arred(add, p), 0, 4); if (perto) l.olhar = l.tipo === 'bifocal' ? -9 : -14; }
}

const SEM_COM = [{ id: 'sem', nome: 'Sem correção', paineis: ['sem'] }, { id: 'com', nome: 'Com correção', paineis: ['com'] }, { id: 'lado', nome: 'Lado a lado', paineis: ['sem', 'com'] }];
const simples = (e, p, f) => ({ olho: olho(e), dist: DIST[e.i], pupila: e.pupila, lente: p === 'com' ? lenteDe(e.lente, 'oculos', f) : null });

/* ---------- astigmatismo: meridianos ---------- */
/* e.S, e.C e e.eixo descrevem o erro do olho na forma da receita que o corrige; as córneas dos dois meridianos saem daí. */
const corneas = (e) => [O.corneaPara(e.S, O.Z_RETINA), O.corneaPara(e.S + e.C, O.Z_RETINA)];
const olhoAst = (e) => { const [a, b] = corneas(e); return O.olhoNormal({ pc: O.esferoCilindro(a, b - a, e.eixo), auto: e.auto, amp: e.amp, acom: 0 }); };
const olhoCone = (e, dk = e.dk) => O.olhoNormal({ cone: { dk, sig: e.sig / 1e3, cy: -e.cy / 1e3 }, auto: true, amp: 0 });

/* ================= os módulos ================= */
export const MODULOS = Object.freeze([
  {
    id: 'miopia', nome: 'Miopia', resumo: 'A imagem de objetos distantes se forma antes da retina.', cor: 1,
    inicio: () => { const e = base(); porGrau(e, -3, 'axial'); e.lente = lente('divergente', { esf: -3 }); return e; },
    controles: [cDist, cGrau(-12, 0, 'Grau de miopia'), cOrigem(), cPotOlho, cVit, cPupila, cAuto], vistas: SEM_COM, montar: simples,
    ajustar: (e) => preencher(e.lente, olho(e), 'oculos')
  },
  {
    id: 'hipermetropia', nome: 'Hipermetropia', resumo: 'Com o olho relaxado, a imagem tende a se formar atrás da retina.', cor: 2,
    inicio: () => { const e = base({ auto: false }); porGrau(e, 3, 'axial'); e.lente = lente('convergente', { esf: 3 }); return e; },
    controles: [cDist, cGrau(0, 8, 'Grau de hipermetropia'), cOrigem(), cPotOlho, cAcom, cAuto, { ...cAmp('Acomodação máxima'), off: (e) => !e.auto }, cPupila], vistas: SEM_COM, montar: simples,
    ajustar: (e) => preencher(e.lente, olho(e), 'oculos')
  },
  {
    id: 'astigmatismo', nome: 'Astigmatismo', resumo: 'A potência muda com a direção: há dois focos em vez de um.', cor: 3, eixo: (e) => e.eixo, meridianos: true, figura: 'relogio',
    modos: [['persp', 'Perspectiva'], ['meridianos', 'Dois meridianos']],
    inicio: () => ({ ...base({ amp: 0 }), S: -0.5, C: -3, eixo: 150, lente: lente('torica', { esf: -0.5, cil: -3, eixo: 150 }) }),
    controles: [cDist,
      { id: 'C', rot: 'Grau de astigmatismo (cilindro)', un: 'di', min: -6, max: 0, passo: 0.25, casas: 2, grau: true, ler: (e) => e.C, por: (e, v) => { e.C = v; } }, { id: 'S', rot: 'Componente esférico', un: 'di', min: -6, max: 4, passo: 0.25, casas: 2, grau: true, ler: (e) => e.S, por: (e, v) => { e.S = v; } },
      { id: 'eixo', rot: 'Orientação do eixo', un: '°', min: 0, max: 180, passo: 1, casas: 0, grau: true, ler: (e) => e.eixo, por: (e, v) => { e.eixo = v; } },
      { id: 'k1', rot: 'Córnea no meridiano do eixo', un: 'di', min: 38, max: 50, passo: 0.1, casas: 1, grau: true, ler: (e) => corneas(e)[0], por: (e, v) => { const g2 = e.S + e.C; e.S = O.grauDe(Math.min(v, corneas(e)[1]), O.Z_RETINA); e.C = g2 - e.S; } },
      { id: 'k2', rot: 'Córnea no meridiano perpendicular', un: 'di', min: 38, max: 56, passo: 0.1, casas: 1, grau: true, ler: (e) => corneas(e)[1], por: (e, v) => { e.C = O.grauDe(Math.max(v, corneas(e)[0]), O.Z_RETINA) - e.S; } }, cPupila],
    vistas: SEM_COM, montar: (e, p, f) => ({ ...simples(e, p, f), olho: olhoAst(e) }), mapas: (e) => [['Córnea esférica', O.olhoNormal()], ['Esta córnea', olhoAst(e)]],
    ajustar: (e) => preencher(e.lente, olhoAst(e), 'oculos')
  },
  {
    id: 'presbiopia', nome: 'Presbiopia', resumo: 'O cristalino perde a capacidade de acomodar para perto.', cor: 4,
    inicio: () => { const e = base({ i: CM40, amp: 1, lente: lente('convergente') }); preencher(e.lente, olho(e), 'oculos', { perto: 0.4, amp: 1 }); return e; },
    controles: [cDist, cAmp('Capacidade de acomodação'), cPupila], vistas: [...SEM_COM, { id: 'jovem', nome: 'Boa × reduzida', paineis: ['jovem', 'sem'] }],
    montar: (e, p, f) => ({ ...simples(e, p, f), ...(p === 'jovem' ? { olho: olho({ ...e, amp: 10 }) } : {}) }),
    ajustar: (e) => preencher(e.lente, olho(e), 'oculos', { perto: DIST[e.i] <= 1 ? DIST[e.i] : 0.4, amp: e.amp })
  },
  {
    id: 'anisometropia', nome: 'Anisometropia', resumo: 'Os dois olhos têm graus diferentes, e as imagens podem ter tamanhos diferentes.', cor: 5, dois: true,
    correcoes: [['oculos', 'Óculos'], ['contato', 'Lentes de contato']],
    inicio: () => { const e = { ...base({ origem: 'refrativa' }), od: olhoBase(), oe: olhoBase(), lod: lente('divergente', { esf: -1 }), loe: lente('divergente', { esf: -5 }), lado: 'lod' }; porGrau(e.od, -1, e.origem); porGrau(e.oe, -5, e.origem); return e; },
    controles: [cDist, cGrau(-10, 6, 'Grau do olho direito', (e) => e.od, 'god'), cGrau(-10, 6, 'Grau do olho esquerdo', (e) => e.oe, 'goe'), { id: 'dif', rot: 'Diferença entre os olhos', un: 'di', min: -8, max: 8, passo: 0.25, casas: 2, grau: true, ler: (e) => grau(e.oe) - grau(e.od), por: (e, v) => porGrau(e.oe, lim(grau(e.od) + v, -10, 6), e.origem) }, cOrigem((e) => [e.od, e.oe]), cPupila],
    vistas: [{ id: 'sem', nome: 'Sem correção', paineis: ['semOD', 'semOE'] }, { id: 'com', nome: 'Com correção', paineis: ['comOD', 'comOE'] }, { id: 'lado', nome: 'Lado a lado', paineis: ['semOD', 'semOE', 'comOD', 'comOE'] }],
    montar: (e, p, f) => { const d = p.endsWith('OD'); return { olho: olho({ ...e, ...(d ? e.od : e.oe) }), dist: DIST[e.i], pupila: e.pupila, lente: p.startsWith('com') ? lenteDe(d ? e.lod : e.loe, e.corr, f) : null }; },
    lenteAtiva: (e) => e[e.lado], ajustar: (e) => { for (const [o, l] of [['od', 'lod'], ['oe', 'loe']]) { const g = grau(e[o]), t = e[l].tipo; if (t === 'convergente' && g < 0) e[l].tipo = 'divergente'; if (t === 'divergente' && g > 0) e[l].tipo = 'convergente'; preencher(e[l], olho({ ...e, ...e[o] }), e.corr); } }
  },
  {
    id: 'afacia', nome: 'Afacia', resumo: 'Sem o cristalino, falta potência e a imagem não chega a se formar na retina.', cor: 6,
    correcoes: [['oculos', 'Óculos'], ['contato', 'Lente de contato'], ['lio', 'Lente intraocular']],
    inicio: () => { const e = base({ amp: 6, lente: lente('convergente'), lio: 20 }); preencher(e.lente, olho(e, { meio: 'afacico' }), 'oculos'); return e; },
    controles: [cDist, { ...cVit, rot: 'Da posição do cristalino à retina', min: 14, max: 20 }, cPupila], vistas: [{ id: 'cris', nome: 'Com cristalino', paineis: ['cris'] }, ...SEM_COM.slice(0, 2), { id: 'falta', nome: 'Com × sem cristalino', paineis: ['cris', 'sem'] }, SEM_COM[2]],
    montar: (e, p, f) => ({ dist: DIST[e.i], pupila: e.pupila, olho: p === 'cris' ? olho(e) : p === 'com' && e.corr === 'lio' ? olho(e, { meio: 'lio', lio: e.lio * f }) : olho(e, { meio: 'afacico' }), lente: p === 'com' && e.corr !== 'lio' ? lenteDe(e.lente, e.corr, f) : null, especial: p === 'com' && e.corr === 'lio' ? 'lio' : null }),
    especiais: { lio: [{ id: 'lio', rot: 'Potência da lente intraocular', un: 'di', min: 0, max: 35, passo: 0.25, casas: 2, ler: (e) => e.lio, por: (e, v) => { e.lio = v; } }] },
    ajustar: (e) => { const o = olho(e, { meio: 'afacico' }); if (e.corr === 'lio') e.lio = arred(O.lioIdeal(o), 0.25); else preencher(e.lente, o, e.corr); }
  },
  {
    id: 'ceratocone', nome: 'Ceratocone', resumo: 'A córnea forma um cone irregular e espalha os raios.', cor: 7, dica: 'O relevo do cone está desenhado 10 vezes maior.',
    correcoes: [['oculos', 'Óculos'], ['rgp', 'Contato rígida'], ['escleral', 'Contato escleral']],
    inicio: () => { const e = { ...base({ amp: 0 }), dk: 12, sig: 1.3, cy: 1, frente: 0, corr: 'rgp', lente: lente('torica') }; preencher(e.lente, olhoCone(e), 'oculos'); e.frente = arred(O.rigidaIdeal(olhoCone(e)), 0.25); return e; },
    controles: [{ id: 'dk', rot: 'Potência a mais no ápice do cone', un: 'di', min: 0, max: 20, passo: 0.5, casas: 1, ler: (e) => e.dk, por: (e, v) => { e.dk = v; } }, { id: 'cy', rot: 'Deslocamento do ápice para baixo', un: 'mm', min: 0, max: 2, passo: 0.1, casas: 1, ler: (e) => e.cy, por: (e, v) => { e.cy = v; } }, { id: 'sig', rot: 'Largura do cone', un: 'mm', min: 1, max: 2, passo: 0.1, casas: 1, ler: (e) => e.sig, por: (e, v) => { e.sig = v; } }, cDist, cPupila],
    vistas: [{ id: 'normal', nome: 'Normal × ceratocone', paineis: ['normal', 'sem'] }, ...SEM_COM],
    montar: (e, p, f) => ({ dist: DIST[e.i], pupila: e.pupila, olho: p === 'normal' ? O.olhoNormal({ auto: true, amp: 0 }) : olhoCone(e), normal: p !== 'normal', lente: p !== 'com' ? null : e.corr === 'oculos' ? lenteDe(e.lente, 'oculos', f) : f < 0.5 ? null : { tipo: e.corr, rigida: true, frente: e.frente }, especial: p === 'com' && e.corr !== 'oculos' ? e.corr : null }),
    especiais: Object.fromEntries(['rgp', 'escleral'].map((t) => [t, [{ id: 'frente', rot: 'Ajuste da potência da frente', un: 'di', min: -12, max: 6, passo: 0.25, casas: 2, ler: (e) => e.frente, por: (e, v) => { e.frente = v; } }]])),
    mapas: (e) => [['Córnea normal', O.olhoNormal()], ['Com ceratocone', olhoCone(e)]],
    ajustar: (e) => { const o = olhoCone(e); if (e.corr === 'oculos') preencher(e.lente, o, 'oculos'); else e.frente = arred(O.rigidaIdeal(o), 0.25); }
  }
]);
export const porId = (id) => MODULOS.find((m) => m.id === id);
export const NOMES_PAINEL = Object.freeze({ sem: 'Sem correção', com: 'Com correção', jovem: 'Boa acomodação (10 di)', semOD: 'Olho direito, sem correção', semOE: 'Olho esquerdo, sem correção', comOD: 'Olho direito, com correção', comOE: 'Olho esquerdo, com correção', cris: 'Com cristalino', normal: 'Córnea normal' });
export const nomePainel = (m, e, p) => (p === 'sem' && m.id === 'presbiopia' ? 'Acomodação reduzida, sem lente' : p === 'sem' && m.id === 'afacia' ? 'Sem cristalino, sem correção' : p === 'sem' && m.id === 'ceratocone' ? 'Ceratocone, sem correção' : NOMES_PAINEL[p]);

/** Resolve os painéis pedidos. Devolve { painel: { cena, av } }. */
export function resolver(m, e, paineis, fator = 1) {
  const r = {}; for (const p of paineis) { const c = m.montar(e, p, /^com/.test(p) ? fator : 1); r[p] = { cena: c, av: O.avaliar({ olho: c.olho, lente: c.lente, dist: c.dist, pupila: c.pupila / 1e3 }) }; } return r;
}
/** Como a imagem ficou, em poucas palavras. */
export function estado(av, corrigindo) {
  const q = O.qualidade(av), e = av.erro; if (q === 'nitida') return corrigindo ? 'Corrigido' : 'Foco na retina';
  if (av.irregular && (!corrigindo || Math.abs(e.media) < 1.5)) return q === 'leve' ? 'Quase nítida, sobra pouca irregularidade' : 'Superfície irregular, sem foco único'; if (e.cil > 0.3 && Math.abs(e.media) < e.cil) return corrigindo ? 'Sobra astigmatismo' : 'Dois focos';
  return e.media > 0 ? 'Foco antes da retina' : 'Foco atrás da retina';
}
export const QUALI = Object.freeze({ nitida: 'nítida', leve: 'pouco borrada', borrada: 'borrada', muito: 'muito borrada' });
