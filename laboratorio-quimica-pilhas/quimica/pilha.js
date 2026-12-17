/* Diário dos BNs — Laboratório de Pilhas: modelo da pilha (puro, sem desenho).
   • Potencial de cada meia-célula pela equação de Nernst (redução Mᶻ⁺ + z e⁻ → M):
       E = E° − (RT/zF)·ln(1/[Mᶻ⁺]) = E° + (RT/zF)·ln[Mᶻ⁺]   (metal sólido: atividade 1)
   • O cátodo é a meia-célula de MAIOR E (não de maior E°); o ânodo, a de menor E.
   • n = mmc(z do ânodo, z do cátodo); reação global = semirreações multiplicadas até trocar n elétrons.
   • E°pilha = E°cátodo − E°ânodo; E = E° − (RT/nF)·ln Q, Q = [ânodo]^(n/zₐ) / [cátodo]^(n/z꜀).
     As duas formas (Q e diferença das meias-células) são idênticas — conferido nos testes.
   • ΔG = −nFE; ΔG° = −nFE°; K = exp(nFE°/RT).
   • Voltímetro: COM (preto) no eletrodo 1, V (vermelho) no eletrodo 2 → leitura = E₂ − E₁ (com sinal).
     Voltímetro ideal: resistência infinita, corrente nula — a leitura é a força eletromotriz em circuito aberto.
   • Ponte salina: precipitado quando o produto iônico na junção (íon do compartimento × íon da ponte a 1 mol/L)
     passa o Ksp. */
import { METAIS, ANIONS, PONTES, R, F, C_MIN, C_MAX, T_MIN, T_MAX, C_PONTE, cargaTxt, sal } from './dados.js?v=pilhas-20261217-2';

const limitar = (x, a, b) => Math.min(b, Math.max(a, Number.isFinite(+x) ? +x : a));
const mdc = (a, b) => (b ? mdc(b, a % b) : a);
const mmc = (a, b) => a / mdc(a, b) * b;
export const fmt = (x, casas = 2) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }).replace('-', '−');
export const fmtC = (c) => Number(c).toLocaleString('pt-BR', { maximumSignificantDigits: 3 });
const coefTxt = (k) => (k === 1 ? '' : `${k} `);
const eTxt = (z) => `${z === 1 ? '' : z + ' '}e⁻`;
const ion = (m) => `${m}${cargaTxt(METAIS[m].carga)}`;

/** potencial de redução da meia-célula Mᶻ⁺/M (V) */
export function potencialMeia(sim, c, T = 25) {
  const M = METAIS[sim];
  return M.E0 + R * (T + 273.15) / (M.carga * F) * Math.log(c);
}

/* ---------- precipitação na junção com a ponte ---------- */
const PRECIPITADOS = [
  { cation: 'Ag', anion: 'Cl', solido: 'AgCl', Ksp: 1.8e-10, a: 1, b: 1, nome: 'cloreto de prata' },
  { cation: 'Pb', anion: 'Cl', solido: 'PbCl₂', Ksp: 1.7e-5, a: 1, b: 2, nome: 'cloreto de chumbo(II)' },
  { cation: 'Pb', anion: 'SO4', solido: 'PbSO₄', Ksp: 2.5e-8, a: 1, b: 1, nome: 'sulfato de chumbo(II)' },
  { cation: 'Ag', anion: 'SO4', solido: 'Ag₂SO₄', Ksp: 1.2e-5, a: 2, b: 1, nome: 'sulfato de prata' }
];
const fmtSci = (x) => { const e = Math.floor(Math.log10(x)); const m = x / 10 ** e; return `${fmt(m, 1)}·10${sup2(e)}`; };
const SUPN = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup2 = (n) => String(n).split('').map((d) => SUPN[d]).join('');
export { fmtSci };

/** compatibilidade(ponte, { metal, c }) → { ok, problemas:[{ precipitado, equacao, Q, Ksp, texto }], notas:[texto] } */
export function compatibilidade(ponteId, e) {
  const P = PONTES[ponteId], problemas = [], notas = [];
  const c = limitar(e.c, C_MIN, C_MAX);
  for (const pr of PRECIPITADOS) {
    if (pr.cation !== e.metal) continue;
    const ionPonte = P.ions.find((i) => i.id === pr.anion);
    if (!ionPonte) continue;
    const cAn = C_PONTE * ionPonte.n, Q = c ** pr.a * cAn ** pr.b;
    if (Q <= pr.Ksp) continue;
    const equacao = `${coefTxt(pr.a)}${ion(pr.cation)}(aq) + ${coefTxt(pr.b)}${ionPonte.formula}(aq) → ${pr.solido}(s)`;
    problemas.push({
      precipitado: pr.solido, equacao, Q, Ksp: pr.Ksp,
      texto: `Na ponta da ponte, o ${ionPonte.formula} da ponte encontra o ${ion(pr.cation)} da solução. O produto iônico (Q ≈ ${fmtSci(Q)}) passa o Ksp do ${pr.nome} (${fmtSci(pr.Ksp)}): forma-se ${pr.solido} sólido. O precipitado entope a junção, retira ${ion(pr.cation)} da solução e muda a concentração usada no cálculo — a leitura deixa de ser confiável. Escolha uma ponte com nitrato (KNO₃, NaNO₃ ou NH₄NO₃).`
    });
  }
  if (ponteId === 'NH4NO3') notas.push('O íon NH₄⁺ é um ácido fraco: a ponte de nitrato de amônio deixa a junção levemente ácida (pH ≈ 5). Em geral não atrapalha, mas acelera a reação de metais muito reativos, como o magnésio, com a água.');
  if (e.metal === 'Fe' && P.ions.some((i) => i.id === 'NO3')) notas.push('Em meio ácido, o nitrato pode oxidar Fe²⁺ a Fe³⁺. Em solução neutra e por pouco tempo o efeito é pequeno.');
  return { ok: problemas.length === 0, problemas, notas };
}

/* ---------- equação estruturada e contagem (para conferir massa e carga) ---------- */
const especie = (m, estado) => (estado === 's' ? { txt: `${m}(s)`, atomos: { [m]: 1 }, carga: 0 } : { txt: `${ion(m)}(aq)`, atomos: { [m]: 1 }, carga: METAIS[m].carga });
export function contarEquacao(reacao) {
  const lado = (termos) => {
    const atomos = {}; let carga = 0;
    for (const t of termos) { for (const [el, k] of Object.entries(t.atomos)) atomos[el] = (atomos[el] || 0) + k * t.coef; carga += t.carga * t.coef; }
    return { atomos: Object.fromEntries(Object.entries(atomos).sort()), carga };
  };
  // elétrons cedidos: cada átomo de metal que vira íon perde z elétrons; recebidos: cada íon que vira metal ganha z
  let cedidos = 0, recebidos = 0;
  for (const t of reacao.esquerda) {
    const el = Object.keys(t.atomos)[0];
    if (t.carga === 0) cedidos += t.coef * METAIS[el].carga; else recebidos += t.coef * t.carga;
  }
  return { esquerda: lado(reacao.esquerda), direita: lado(reacao.direita), eletronsCedidos: cedidos, eletronsRecebidos: recebidos };
}

/**
 * analisarPilha({ e1:{metal, anion, c}, e2:{…}, ponte, T, invertido }) → resultado completo da pilha.
 * Com semLimites: true as faixas de concentração e temperatura não são aplicadas (uso nos testes da regra).
 */
export function analisarPilha(cfg) {
  const lim = (x, a, b) => (cfg.semLimites ? +x : limitar(x, a, b));
  const T = lim(cfg.T ?? 25, T_MIN, T_MAX), TK = T + 273.15;
  const ent = (e) => {
    const metal = METAIS[e.metal] ? e.metal : 'Zn';
    const anion = METAIS[metal].solucao.anions.includes(e.anion) ? e.anion : METAIS[metal].solucao.padrao;
    return { metal, anion, c: lim(e.c ?? 1, C_MIN, C_MAX), anionTrocado: e.anion != null && anion !== e.anion };
  };
  const e1 = ent(cfg.e1 || {}), e2 = ent(cfg.e2 || {});
  const ponte = PONTES[cfg.ponte] ? cfg.ponte : 'KNO3';
  const E1 = potencialMeia(e1.metal, e1.c, T), E2 = potencialMeia(e2.metal, e2.c, T);
  const lados = { 1: e1, 2: e2 };
  const avisos = [];
  for (const [k, e] of [[1, e1], [2, e2]]) if (e.anionTrocado) avisos.push({ nivel: 'atencao', titulo: `Solução ${k}: ânion trocado`, texto: `O ${ANIONS[cfg[`e${k}`].anion]?.nome || 'ânion escolhido'} não forma solução adequada com ${METAIS[e.metal].nome.toLowerCase()}; o laboratório usou ${ANIONS[e.anion].nome}.` });

  const mesmo = e1.metal === e2.metal;
  const res = {
    entrada: { e1, e2, ponte, T }, T, E1, E2, E0: 0, E: 0, n: null, anodo: null, catodo: null, polos: null,
    semi: null, global: null, reacao: null, Q: null, dG: 0, dG0: 0, K: 1, log10K: 0, espontanea: false,
    concentracao: false, invertida: false, avisos, sais: { 1: sal(e1.metal, e1.anion), 2: sal(e2.metal, e2.anion) }
  };
  res.leituraV = 0;

  if (Math.abs(E1 - E2) < 1e-12) {
    avisos.push(mesmo
      ? { nivel: 'info', titulo: 'Sem diferença de potencial', texto: `Os dois eletrodos são de ${METAIS[e1.metal].nome.toLowerCase()} em soluções de mesma concentração: as duas meias-células são iguais, E°pilha = 0 e não há reação global. O voltímetro marca 0 V.` }
      : { nivel: 'info', titulo: 'Potenciais iguais', texto: 'As duas meias-células têm o mesmo potencial nestas condições: não há tendência de os elétrons irem de um lado para o outro.' });
  } else {
    const cat = E2 > E1 ? 2 : 1, an = cat === 1 ? 2 : 1;
    const A = lados[an], C = lados[cat], zA = METAIS[A.metal].carga, zC = METAIS[C.metal].carga;
    const n = mmc(zA, zC), kA = n / zA, kC = n / zC;
    const E0 = mesmo ? 0 : METAIS[C.metal].E0 - METAIS[A.metal].E0;
    const Q = A.c ** kA / C.c ** kC;
    const E = E0 - R * TK / (n * F) * Math.log(Q);
    Object.assign(res, { anodo: an, catodo: cat, n, E0, E, Q, polos: { [an]: '−', [cat]: '+' } });
    res.semi = {
      oxidacao: `${A.metal}(s) → ${ion(A.metal)}(aq) + ${eTxt(zA)}`,
      reducao: `${ion(C.metal)}(aq) + ${eTxt(zC)} → ${C.metal}(s)`
    };
    res.reacao = {
      esquerda: [{ coef: kA, ...especie(A.metal, 's') }, { coef: kC, ...especie(C.metal, 'aq') }],
      direita: [{ coef: kA, ...especie(A.metal, 'aq') }, { coef: kC, ...especie(C.metal, 's') }]
    };
    if (mesmo) {
      res.concentracao = true;
      res.global = `${A.metal}(s) + ${ion(C.metal)}(aq, ${fmtC(C.c)} mol/L) → ${ion(A.metal)}(aq, ${fmtC(A.c)} mol/L) + ${C.metal}(s)`;
      avisos.push({ nivel: 'info', titulo: 'Pilha de concentração', texto: `Os eletrodos são iguais, então E°pilha = 0 V. Mesmo assim há tensão, porque as concentrações são diferentes: o lado mais diluído (${fmtC(A.c)} mol/L) oxida o metal e o mais concentrado (${fmtC(C.c)} mol/L) deposita metal, até as duas concentrações ficarem iguais.` });
    } else {
      res.global = `${coefTxt(kA)}${A.metal}(s) + ${coefTxt(kC)}${ion(C.metal)}(aq) → ${coefTxt(kA)}${ion(A.metal)}(aq) + ${coefTxt(kC)}${C.metal}(s)`;
      const catE0 = METAIS[e2.metal].E0 > METAIS[e1.metal].E0 ? 2 : 1;
      if (catE0 !== cat) {
        res.invertida = true;
        avisos.push({ nivel: 'atencao', titulo: 'Polaridade invertida pela concentração', texto: `Pelos potenciais-padrão, o cátodo seria o eletrodo ${catE0}. Com estas concentrações, a equação de Nernst dá o maior potencial ao eletrodo ${cat}: os papéis se inverteram.` });
      }
    }
    res.dG = -n * F * E; res.dG0 = -n * F * E0;
    res.log10K = n * F * E0 / (R * TK * Math.LN10); res.K = 10 ** res.log10K;
    res.espontanea = E > 0;
    res.leituraV = E2 - E1;
  }
  if (cfg.invertido) res.leituraV = -res.leituraV;
  res.invertidoCabos = !!cfg.invertido;

  for (const [k, e] of [[1, e1], [2, e2]]) {
    const cp = compatibilidade(ponte, e);
    for (const p of cp.problemas) avisos.push({ nivel: 'incompativel', titulo: `Ponte incompatível com a solução ${k}`, texto: p.texto, equacao: p.equacao });
    for (const t of cp.notas) if (!avisos.some((a) => a.texto === t)) avisos.push({ nivel: 'atencao', titulo: 'Observação sobre a ponte', texto: t });
  }
  const vistos = new Set();
  for (const e of [e1, e2]) {
    const obs = METAIS[e.metal].observacao;
    if (obs && !vistos.has(e.metal) && ['Mg', 'Al'].includes(e.metal)) { vistos.add(e.metal); avisos.push({ nivel: 'limitacao', titulo: `Limitação real: ${METAIS[e.metal].nome.toLowerCase()}`, texto: obs }); }
  }
  res.confiavel = !avisos.some((a) => a.nivel === 'incompativel');
  return res;
}
