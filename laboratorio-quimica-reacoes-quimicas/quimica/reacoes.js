/* Diário dos BNs — Reações Químicas 3D: motor de reações (sem desenho).
   Os produtos saem de regras verificáveis do Ensino Médio e de uma tabela de reações conhecidas; nada é
   "adivinhado". Cada resultado tem um estado:
   • conhecida    — produtos determinados (com as condições usuais, quando houver);
   • condicional  — a reação (ou o produto) depende de condições específicas, listadas em "condicoes";
   • nao-ocorre   — as regras dizem que a reação não acontece (com o motivo);
   • indeterminada— os dados não bastam para prever os produtos (o laboratório não inventa);
   • incompativel — os reagentes não servem para o tipo escolhido (diz o que falta).
   Regras usadas: série de reatividade dos metais (Li K Ba Ca Na Mg Al Zn Fe Ni Sn Pb H Cu Hg Ag Pt Au) e dos
   ametais (F > Cl > Br > I > S); regras de solubilidade (ions.js); troca de íons na dupla troca com as forças
   motrizes precipitado, gás e água; cargas usuais dos íons para os produtos de síntese; combustão de
   compostos de C, H e O (completa: CO₂ + H₂O; incompleta: CO ou C + H₂O); número de oxidação (Nox) de cada
   átomo calculado pela estrutura (estrutura.js) para reconhecer oxidação e redução. */
import { SUBSTANCIAS, reconhecer } from './substancias.js?v=reacoes-20261216-1';
import { solubilidade } from './ions.js?v=reacoes-20261216-1';
import { estrutura } from './estrutura.js?v=reacoes-20261216-1';
import { formatar } from './formula.js?v=reacoes-20261216-1';
import { balancear } from './balanceamento.js?v=reacoes-20261216-1';

export const CATEGORIAS = [
  { id: 'A', nome: 'Reações de combinação', tipos: [
    { id: 'sintese', nome: 'Síntese ou adição', descricao: 'Dois ou mais reagentes se juntam e formam um único produto (A + B → AB).' },
    { id: 'binarios', nome: 'Formação de compostos binários', descricao: 'Síntese cujo produto tem exatamente dois elementos (H₂O, NaCl, NH₃…).' },
    { id: 'simples', nome: 'Formação a partir de substâncias simples', descricao: 'Só substâncias simples (H₂, O₂, Na, Cl₂…) reagem e formam um composto.' }] },
  { id: 'B', nome: 'Reações de decomposição', tipos: [
    { id: 'termica', nome: 'Decomposição térmica (pirólise)', descricao: 'Um reagente se divide em substâncias mais simples quando aquecido (AB → A + B).' },
    { id: 'eletrolitica', nome: 'Decomposição eletrolítica (eletrólise)', descricao: 'A corrente elétrica divide o reagente (fundido ou em solução).' },
    { id: 'fotolise', nome: 'Fotólise', descricao: 'A luz (visível ou ultravioleta) divide o reagente.' }] },
  { id: 'C', nome: 'Reações de deslocamento (simples troca)', tipos: [
    { id: 'metais', nome: 'Deslocamento de metais', descricao: 'Um metal mais reativo toma o lugar de outro metal num sal (A + BC → AC + B).' },
    { id: 'ametais', nome: 'Deslocamento de ametais', descricao: 'Um ametal mais reativo toma o lugar de outro ametal (halogênios e enxofre).' },
    { id: 'hidrogenio', nome: 'Deslocamento de hidrogênio', descricao: 'Um metal mais reativo que o hidrogênio libera H₂ de um ácido ou da água.' },
    { id: 'halogenios', nome: 'Deslocamento de halogênios', descricao: 'Um halogênio mais reativo desloca outro (F₂ > Cl₂ > Br₂ > I₂).' }] },
  { id: 'D', nome: 'Reações de dupla troca', tipos: [
    { id: 'neutralizacao', nome: 'Neutralização ácido-base', descricao: 'Ácido + base → sal + água (o H⁺ do ácido e o OH⁻ da base formam água).' },
    { id: 'precipitacao', nome: 'Reação de precipitação', descricao: 'Dois sais dissolvidos trocam íons e um produto insolúvel se separa (precipitado).' },
    { id: 'gases', nome: 'Formação de gases', descricao: 'A troca de íons forma um gás que escapa da solução (CO₂, H₂S, NH₃).' },
    { id: 'troca-ionica', nome: 'Troca iônica', descricao: 'AB + CD → AD + CB: ocorre quando se forma precipitado, gás ou água.' }] },
  { id: 'E', nome: 'Reações de oxidação e redução', tipos: [
    { id: 'oxidacao', nome: 'Oxidação', descricao: 'Uma substância perde elétrons (o Nox aumenta), por exemplo ao reagir com O₂.' },
    { id: 'reducao', nome: 'Redução', descricao: 'Uma substância ganha elétrons (o Nox diminui), como um óxido metálico que vira metal.' },
    { id: 'oxirreducao', nome: 'Oxirredução (redox)', descricao: 'Oxidação e redução acontecem juntas: um reagente cede elétrons ao outro.' },
    { id: 'transferencia', nome: 'Transferência de elétrons', descricao: 'Acompanha quantos elétrons cada espécie cede ou recebe.' }] },
  { id: 'F', nome: 'Reações de combustão', tipos: [
    { id: 'completa', nome: 'Combustão completa', descricao: 'Combustível + O₂ suficiente → CO₂ + H₂O (o carbono chega ao Nox +4).' },
    { id: 'incompleta', nome: 'Combustão incompleta', descricao: 'Com pouco O₂ forma-se CO (ou fuligem, C) em vez de CO₂.' }] }
];
const TIPOS = new Map(CATEGORIAS.flatMap((c) => c.tipos.map((t) => [t.id, { ...t, categoria: c.id, nomeCategoria: c.nome }])));
export const tipoPorId = (id) => TIPOS.get(id) || null;

/* ---------- utilidades ---------- */
const BASE = new Map(SUBSTANCIAS.map((s) => [s.id, s]));
function S(ascii) { const r = reconhecer(ascii); if (!r.sub) throw new Error('substância fora da base na tabela: ' + ascii); return r.sub; }
const SAL = new Map(SUBSTANCIAS.filter((s) => s.tipo === 'ionica').map((s) => [`${s.cation}|${s.anion}`, s]));
const sal = (c, a) => SAL.get(`${c}|${a}`) || null;
const ACIDO = new Map(SUBSTANCIAS.filter((s) => s.acido?.anion).map((s) => [s.acido.anion, s]));
const item = (sub, estado) => ({ sub, formula: sub.formula, contagem: sub.contagem, estado: estado || sub.estado });
const FEM = new Set(['Ag', 'Pt']);
const oEl = (sym) => (FEM.has(sym) ? 'a ' : 'o ') + S(sym).nome.toLowerCase();
const SUPQ = { 1: '⁺', 2: '²⁺', 3: '³⁺' };
const cationTxt = (id) => { const sym = METAL_DO_CATION[id] || id; const q = { Fe2: 2, Fe3: 3 }[id] ?? ({ Li: 1, Na: 1, K: 1, Ag: 1, NH4: 1, Al: 3 }[id] || 2); return formatar(sym) + SUPQ[q]; };
const nomes = (l) => l.map((x) => x.formula).join(' + ');
const lista = (l) => (l.length <= 1 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
const ehMetal = (s) => s?.tipo === 'metal';
const HALOG = { f2: 'F', cl2: 'Cl', br2: 'Br', i2: 'I' };
const halogenio = (s) => HALOG[s?.id] || null;
const ehAcido = (s) => Boolean(s?.acido);
const ehHidroxido = (s) => s?.tipo === 'ionica' && s.anion === 'OH';
const ehOxidoMetal = (s) => s?.tipo === 'ionica' && s.anion === 'O';

/* série de reatividade dos metais (mais reativo primeiro) */
const SERIE = ['Li', 'K', 'Ba', 'Ca', 'Na', 'Mg', 'Al', 'Zn', 'Fe', 'Ni', 'Sn', 'Pb', 'H', 'Cu', 'Hg', 'Ag', 'Pt', 'Au'];
const reat = (el) => SERIE.indexOf(el);
const SERIE_TXT = 'Li > K > Ba > Ca > Na > Mg > Al > Zn > Fe > Ni > Sn > Pb > H > Cu > Hg > Ag > Pt > Au';
const AGUA_REAGE = new Set(['Li', 'Na', 'K', 'Ca', 'Ba']);
const NOBRES = new Set(['Au', 'Pt']);
/* cátion que cada metal forma nas reações em solução (o ferro forma Fe²⁺ com ácidos e sais) */
const CATION = { Li: 'Li', Na: 'Na', K: 'K', Mg: 'Mg', Ca: 'Ca', Ba: 'Ba', Al: 'Al', Zn: 'Zn', Fe: 'Fe2', Pb: 'Pb', Cu: 'Cu', Ag: 'Ag', Hg: 'Hg' };
const METAL_DO_CATION = { Fe2: 'Fe', Fe3: 'Fe' };
const metalDe = (cat) => METAL_DO_CATION[cat] || (cat === 'NH4' ? null : cat);
const AMETAIS = ['F', 'Cl', 'Br', 'I', 'S'];
const X2 = { F: 'F2', Cl: 'Cl2', Br: 'Br2', I: 'I2', S: 'S' };

/* ---------- número de oxidação ---------- */
function noxPorElemento(r) {
  const m = new Map();
  if (r.sub) {
    for (const a of estrutura(r.sub).atomos) { if (!m.has(a.s)) m.set(a.s, new Set()); m.get(a.s).add(a.nox); }
    return m;
  }
  // fórmula fora da base com C, H e O: H = +1, O = −2, carbono com o Nox médio
  const c = r.contagem, nC = c.get('C') || 0, nH = c.get('H') || 0, nO = c.get('O') || 0;
  if (nH) m.set('H', new Set([1]));
  if (nO) m.set('O', new Set([-2]));
  if (nC) m.set('C', new Set([Math.round(((2 * nO - nH) / nC) * 100) / 100]));
  return m;
}
export function analisarRedox(reagentes, produtos) {
  const lado = (l) => { const m = new Map(); for (const r of l) for (const [el, s] of noxPorElemento(r)) { if (!m.has(el)) m.set(el, new Set()); s.forEach((x) => m.get(el).add(x)); } return m; };
  const R = lado(reagentes), P = lado(produtos);
  const oxidados = [], reduzidos = [];
  for (const [el, rs] of R) {
    const ps = P.get(el) || new Set();
    const so = [...rs].filter((x) => !ps.has(x)), sp = [...ps].filter((x) => !rs.has(x));
    // se só um lado tem valor novo, parte dos átomos com os valores do outro lado mudou (Cu + HNO₃: N +5 → +5 e +2)
    const des = so.length ? so : sp.length ? [...rs] : [], paras = sp.length ? sp : so.length ? [...ps] : [];
    for (const de of des) for (const para of paras) if (de !== para) (para > de ? oxidados : reduzidos).push({ el, de, para });
  }
  if (!oxidados.length && !reduzidos.length) return null;
  // elétrons recebidos por fórmula do reagente que contém o elemento reduzido
  let eletrons = 0;
  const red = reduzidos[0];
  if (red) {
    const r = reagentes.find((x) => noxPorElemento(x).get(red.el)?.has(red.de));
    eletrons = Math.round(Math.abs(red.de - red.para) * (r?.contagem.get(red.el) || 1) * 100) / 100;
  }
  return { oxidados, reduzidos, eletrons };
}

/* ---------- construtores de resultado ---------- */
function res(status, { produtos = [], condicoes = [], motivo = '', regra = '', observacoes = [], variantes, sugestao } = {}) {
  return { status, produtos, condicoes, motivo, regra, observacoes, variantes, sugestao };
}
const ok = (produtos, o = {}) => res(o.condicional ? 'condicional' : 'conhecida', { produtos, ...o });
const nao = (motivo, o = {}) => res('nao-ocorre', { motivo, ...o });
const incomp = (motivo, o = {}) => res('incompativel', { motivo, ...o });
const indet = (motivo, o = {}) => res('indeterminada', { motivo, ...o });

/* ---------- tabela de reações conhecidas ---------- */
const P = (f, e) => [f, e];
const CONHECIDAS = [
  // combinação
  { tipos: ['sintese', 'binarios', 'simples', 'oxidacao', 'oxirreducao', 'transferencia'], r: ['H2', 'O2'], p: [P('H2O', 'l')], cond: ['ignição: uma faísca ou chama inicia a reação, que libera muita energia'] },
  { tipos: ['sintese', 'binarios', 'simples', 'oxirreducao', 'transferencia'], r: ['N2', 'H2'], p: [P('NH3', 'g')], condicional: true, cond: ['processo Haber–Bosch: catalisador de ferro, cerca de 450 °C e 200 atm', 'reação reversível: parte do N₂ e do H₂ não reage'] },
  { tipos: ['sintese', 'binarios', 'simples', 'oxidacao', 'oxirreducao', 'transferencia'], r: ['C', 'O2'], p: [P('CO2', 'g')], cond: ['oxigênio em excesso (com pouco O₂ forma-se CO)'], variantes: [{ nome: 'Pouco oxigênio', p: [P('CO', 'g')] }] },
  { tipos: ['sintese', 'binarios', 'simples', 'oxidacao', 'oxirreducao', 'transferencia'], r: ['S', 'O2'], p: [P('SO2', 'g')], cond: ['queima do enxofre (chama azulada)'] },
  { tipos: ['sintese', 'binarios', 'simples', 'oxirreducao', 'transferencia'], r: ['H2', 'Cl2'], p: [P('HCl', 'g')], cond: ['luz ou aquecimento iniciam a reação'] },
  { tipos: ['sintese', 'binarios', 'simples', 'oxirreducao', 'transferencia'], r: ['H2', 'F2'], p: [P('HF', 'g')], cond: ['reação explosiva mesmo no escuro e no frio'] },
  { tipos: ['sintese', 'binarios', 'simples', 'oxirreducao', 'transferencia'], r: ['H2', 'Br2'], p: [P('HBr', 'g')], cond: ['aquecimento (cerca de 200 °C) ou catalisador'] },
  { tipos: ['sintese', 'binarios', 'simples', 'oxirreducao', 'transferencia'], r: ['H2', 'I2'], p: [P('HI', 'g')], condicional: true, cond: ['aquecimento; a reação é reversível e chega ao equilíbrio sem consumir todo o iodo'] },
  { tipos: ['sintese', 'binarios', 'simples', 'oxirreducao', 'transferencia'], r: ['N2', 'O2'], p: [P('NO', 'g')], condicional: true, cond: ['temperatura muito alta: relâmpagos ou motores de combustão'] },
  { tipos: ['sintese', 'binarios', 'oxidacao', 'oxirreducao', 'transferencia'], r: ['NO', 'O2'], p: [P('NO2', 'g')], cond: ['acontece espontaneamente no ar (o gás fica castanho)'] },
  { tipos: ['sintese', 'binarios', 'oxidacao', 'oxirreducao', 'transferencia'], r: ['SO2', 'O2'], p: [P('SO3', 'g')], condicional: true, cond: ['catalisador V₂O₅ e cerca de 450 °C (processo de contato)', 'reação reversível'] },
  { tipos: ['sintese', 'binarios', 'oxidacao', 'oxirreducao', 'transferencia'], r: ['CO', 'O2'], p: [P('CO2', 'g')], cond: ['queima do monóxido de carbono (chama azul)'] },
  { tipos: ['sintese', 'binarios', 'simples', 'oxirreducao', 'transferencia'], r: ['P', 'Cl2'], p: [P('PCl3', 'l')], condicional: true, cond: ['fósforo em excesso; com cloro em excesso o produto é o PCl₅'], variantes: [{ nome: 'Cloro em excesso', p: [P('PCl5', 's')] }] },
  { tipos: ['sintese'], r: ['CO2', 'H2O'], p: [P('H2CO3', 'aq')], condicional: true, cond: ['equilíbrio em água: só uma pequena parte do CO₂ dissolvido forma H₂CO₃'] },
  { tipos: ['sintese'], r: ['SO3', 'H2O'], p: [P('H2SO4', 'aq')], cond: ['reação muito exotérmica'] },
  { tipos: ['sintese'], r: ['C2H4', 'H2'], p: [P('C2H6', 'g')], condicional: true, cond: ['catalisador de níquel ou platina (hidrogenação)'] },
  { tipos: ['sintese'], r: ['C2H2', 'H2'], p: [P('C2H4', 'g')], condicional: true, cond: ['catalisador parcialmente desativado (Lindlar); com Ni ou Pt comum a reação continua até C₂H₆'] },
  { tipos: ['sintese'], r: ['C2H4', 'H2O'], p: [P('C2H5OH', 'l')], condicional: true, cond: ['catalisador ácido (H₃PO₄), cerca de 300 °C e 60 atm (hidratação do eteno)'] },
  // decomposição
  { tipos: ['termica', 'oxirreducao', 'transferencia'], r: ['KClO3'], p: [P('KCl', 's'), P('O2', 'g')], cond: ['aquecimento (cerca de 400 °C); o MnO₂ como catalisador reduz a temperatura'] },
  { tipos: ['termica', 'oxirreducao', 'transferencia'], r: ['HgO'], p: [P('Hg', 'l'), P('O2', 'g')], cond: ['aquecimento acima de cerca de 450 °C (experimento de Priestley e Lavoisier)'] },
  { tipos: ['termica', 'oxirreducao', 'transferencia'], r: ['Ag2O'], p: [P('Ag', 's'), P('O2', 'g')], cond: ['aquecimento acima de cerca de 200 °C'] },
  { tipos: ['termica', 'fotolise', 'oxirreducao', 'transferencia'], r: ['H2O2'], p: [P('H2O', 'l'), P('O2', 'g')], cond: ['acelera com aquecimento, luz ou catalisador (MnO₂, a enzima catalase do sangue)'] },
  { tipos: ['termica'], r: ['NH4Cl'], p: [P('NH3', 'g'), P('HCl', 'g')], cond: ['aquecimento; ao esfriar, os gases voltam a formar NH₄Cl'] },
  { tipos: ['termica'], r: ['NH4HCO3'], p: [P('NH3', 'g'), P('H2O', 'g'), P('CO2', 'g')], cond: ['aquecimento brando (acima de cerca de 40 °C): é o fermento “sal amoníaco”'] },
  { tipos: ['termica'], r: ['H2CO3'], p: [P('CO2', 'g'), P('H2O', 'l')], cond: ['acontece já na temperatura ambiente: o ácido carbônico é instável'] },
  { tipos: ['eletrolitica', 'oxirreducao', 'transferencia'], r: ['H2O'], p: [P('H2', 'g'), P('O2', 'g')], cond: ['corrente contínua e um eletrólito dissolvido (por exemplo, H₂SO₄ ou Na₂SO₄ diluídos)', 'H₂ no cátodo (−) e O₂ no ânodo (+), na proporção de 2 volumes para 1'] },
  { tipos: ['eletrolitica', 'oxirreducao', 'transferencia'], r: ['Al2O3'], p: [P('Al', 'l'), P('O2', 'g')], condicional: true, cond: ['processo Hall–Héroult: Al₂O₃ dissolvido em criolita fundida, cerca de 950 °C', 'na indústria o O₂ reage com os eletrodos de carbono e sai como CO₂'] },
  { tipos: ['eletrolitica', 'oxirreducao', 'transferencia'], r: ['HCl'], p: [P('H2', 'g'), P('Cl2', 'g')], cond: ['solução aquosa concentrada de HCl, eletrodos inertes'] },
  { tipos: ['eletrolitica', 'oxirreducao', 'transferencia'], r: ['CuCl2'], p: [P('Cu', 's'), P('Cl2', 'g')], cond: ['solução aquosa, eletrodos inertes: cobre se deposita no cátodo'] },
  { tipos: ['eletrolitica', 'oxirreducao', 'transferencia'], r: ['CuSO4', 'H2O'], p: [P('Cu', 's'), P('O2', 'g'), P('H2SO4', 'aq')], cond: ['solução aquosa, eletrodos inertes: cobre no cátodo, O₂ no ânodo e a solução fica ácida'] },
  { tipos: ['fotolise', 'oxirreducao', 'transferencia'], r: ['O3'], p: [P('O2', 'g')], cond: ['luz ultravioleta: é assim que a camada de ozônio absorve o UV do Sol'], obs: ['O UV quebra cada O₃ em O₂ + O; o oxigênio atômico reage com outro O₃ (O + O₃ → 2 O₂). O resultado líquido é a equação mostrada.'] },
  { tipos: ['fotolise', 'oxirreducao', 'transferencia'], r: ['O2'], p: [P('O', 'g')], condicional: true, cond: ['ultravioleta de alta energia (abaixo de 242 nm), na alta atmosfera'] },
  { tipos: ['fotolise', 'oxirreducao', 'transferencia'], r: ['NO2'], p: [P('NO', 'g'), P('O', 'g')], cond: ['luz solar: início da formação do smog fotoquímico'] },
  // oxirredução com ácido oxidante
  { tipos: ['oxirreducao', 'transferencia', 'oxidacao'], r: ['Cu', 'HNO3'], p: [P('Cu(NO3)2', 'aq'), P('NO', 'g'), P('H2O', 'l')], condicional: true, cond: ['ácido nítrico diluído; com o ácido concentrado o gás formado é o NO₂ (castanho)'], variantes: [{ nome: 'HNO₃ concentrado', p: [P('Cu(NO3)2', 'aq'), P('NO2', 'g'), P('H2O', 'l')] }] }
].map((x) => ({ ...x, chaves: x.r.map((f) => S(f).chave).sort().join('+') }));
const montarProdutos = (lst) => lst.map(([f, e]) => item(S(f), e));
function daTabela(tipo, rs) {
  const k = rs.map((r) => r.sub.chave).sort().join('+');
  const x = CONHECIDAS.find((c) => c.chaves === k && c.tipos.includes(tipo));
  if (!x) return null;
  return ok(montarProdutos(x.p), { condicional: x.condicional, condicoes: x.cond || [], observacoes: x.obs || [], regra: 'tabela', motivo: 'Reação conhecida, registrada na base de reações do laboratório.', variantes: x.variantes?.map((v) => ({ nome: v.nome, produtos: montarProdutos(v.p) })) });
}

/* ---------- A. combinação ---------- */
const OXIDO_DO_METAL = { Fe: 'Fe3' };
function sinteseMetalAmetal(m, a) {
  const el = m.formula;
  const an = a.id === 'o2' ? 'O' : halogenio(a) || (a.formula === 'S' ? 'S' : null);
  if (!an) return null;
  if (NOBRES.has(el)) return nao(`O ${m.nome.toLowerCase()} é um metal nobre: não reage com ${a.formula} nas condições comuns.`, { regra: 'metal-nobre' });
  if (el === 'Ag' && an === 'O') return nao('A prata não reage com o O₂ do ar nas condições comuns (o escurecimento da prata vem do enxofre: forma Ag₂S).', { regra: 'metal-nobre' });
  let cat = an === 'O' || an === 'Cl' || an === 'Br' || an === 'F' ? OXIDO_DO_METAL[el] || CATION[el] : CATION[el];
  if (el === 'Cu' && an === 'S') return indet('Cobre e enxofre formam principalmente o Cu₂S, com o íon cobre(I), que não está na base do laboratório.');
  if (!cat) return indet(`O laboratório não tem dados sobre o cátion que o ${m.nome.toLowerCase()} forma com ${a.formula}.`);
  const s = sal(cat, an);
  if (!s) return indet(`O composto de ${m.nome.toLowerCase()} e ${a.formula} não está na base do laboratório.`);
  const condicoes = [], obs = [];
  let condicional = false;
  if (an === 'O') {
    if (el === 'Fe') { condicional = true; condicoes.push('na presença de água e O₂ o ferro enferruja devagar; a ferrugem é um óxido de ferro(III) hidratado (Fe₂O₃·nH₂O)'); }
    else if (['Cu', 'Hg', 'Pb', 'Zn'].includes(el)) condicoes.push('aquecimento: na temperatura ambiente a reação é muito lenta');
    else if (el === 'Mg') condicoes.push('queima com chama branca muito intensa');
    if (el === 'K' || el === 'Na') { condicional = true; condicoes.push(el === 'K' ? 'com O₂ em excesso o potássio forma também o superóxido KO₂' : 'com O₂ em excesso o sódio forma também o peróxido Na₂O₂'); }
  }
  if (el === 'Fe' && an !== 'O' && an !== 'S' && an !== 'I') obs.push(`Com ${a.formula} o ferro chega ao Nox +3 (o halogênio é oxidante forte).`);
  return ok([item(s, 's')], { condicional, condicoes, regra: 'metal-ametal', motivo: `Metal + ametal formam um composto iônico: o metal cede elétrons e vira cátion (${cationTxt(s.cation)}), o ametal recebe e vira ânion. A proporção vem das cargas dos íons.`, observacoes: obs });
}
function sintese(tipo, rs) {
  if (rs.length < 2) return incomp('Na síntese, dois ou mais reagentes se combinam. Adicione pelo menos dois reagentes.');
  const t = daTabela('sintese', rs);
  let r = t;
  if (!r && rs.length === 2) {
    const [a, b] = rs.map((x) => x.sub);
    const par = (f) => (f(a) ? [a, b] : f(b) ? [b, a] : null);
    let x;
    if ((x = par(ehMetal)) && !ehMetal(x[1])) r = sinteseMetalAmetal(x[0], x[1]);
    else if ((x = par(ehOxidoMetal)) && x[1].id === 'h2o') {
      const c = x[0].cation;
      if (['Li', 'Na', 'K', 'Ca', 'Ba'].includes(c)) r = ok([item(sal(c, 'OH'), c === 'Ca' ? 's' : 'aq')], { regra: 'oxido-basico-agua', motivo: 'Óxido básico + água → hidróxido (base). Por isso esses óxidos são chamados de básicos.', condicoes: c === 'Ca' ? ['é a “queima” da cal viva: libera muito calor'] : [] });
      else if (c === 'Mg') r = ok([item(sal('Mg', 'OH'), 's')], { condicional: true, regra: 'oxido-basico-agua', motivo: 'Óxido básico + água → hidróxido.', condicoes: ['reação lenta: o MgO é pouco solúvel'] });
      else r = nao(`O ${x[0].nome.toLowerCase()} é insolúvel em água e não forma hidróxido diretamente.`, { regra: 'oxido-insoluvel' });
    } else if ((x = par(ehOxidoMetal)) && ['co2', 'so3'].includes(x[1].id)) {
      const an = x[1].id === 'co2' ? 'CO3' : 'SO4';
      const s = sal(x[0].cation, an);
      r = s ? ok([item(s, 's')], { regra: 'oxido-basico-acido', motivo: `Óxido básico + óxido ácido → sal (${x[1].formula} entra como ${an === 'CO3' ? 'carbonato' : 'sulfato'}).` }) : indet('O sal formado não está na base do laboratório.');
    } else if ((x = par((s) => s.id === 'nh3')) && ehAcido(x[1]) && x[1].acido.anion) {
      const s = sal('NH4', x[1].acido.anion);
      r = s ? ok([item(s, 's')], { regra: 'amonia-acido', motivo: 'A amônia recebe o H⁺ do ácido (o par isolado do nitrogênio forma uma nova ligação): forma o sal de amônio.' }) : indet('O sal de amônio não está na base do laboratório.');
    }
  }
  if (!r) return indet(`O laboratório não tem uma regra ou um dado confiável para prever o produto de ${nomes(rs)} numa síntese. Não inventamos produtos.`);
  if (r.status === 'conhecida' || r.status === 'condicional') {
    if (tipo === 'binarios' && r.produtos.some((p) => p.contagem.size !== 2)) return incomp(`O produto (${nomes(r.produtos)}) tem mais de dois elementos: não é um composto binário. Escolha “Síntese ou adição”.`, { sugestao: 'sintese' });
    if (tipo === 'simples' && rs.some((x) => x.sub.classe !== 'simples')) return incomp(`Nem todos os reagentes são substâncias simples (${rs.filter((x) => x.sub.classe !== 'simples').map((x) => x.formula).join(', ')} são compostos). Escolha “Síntese ou adição”.`, { sugestao: 'sintese' });
  }
  return r;
}

/* ---------- B. decomposição ---------- */
const G1 = new Set(['Li', 'Na', 'K']);
function decomposicao(tipo, rs) {
  const agua = rs.find((x) => x.sub.id === 'h2o');
  if (!(rs.length === 1 || (tipo === 'eletrolitica' && rs.length === 2 && agua))) return incomp(tipo === 'eletrolitica' ? 'Na eletrólise entra um reagente (fundido) ou um reagente dissolvido em água (reagente + H₂O).' : 'Na decomposição um único reagente se divide em substâncias mais simples. Deixe só um reagente.');
  const t = daTabela(tipo, rs);
  if (t) return t;
  const s = (rs.length === 2 ? rs.find((x) => x !== agua) : rs[0]).sub;
  if (tipo === 'termica') {
    if (s.tipo === 'ionica' && s.anion === 'CO3') {
      if (G1.has(s.cation)) return nao(`Os carbonatos dos metais alcalinos, como o ${s.nome.toLowerCase()}, são estáveis ao aquecimento comum: fundem (cerca de 850 °C) sem perder CO₂.`, { regra: 'carbonato-alcalino' });
      const ox = sal(s.cation, 'O');
      if (!ox) return indet(`O óxido de ${s.nome.split(' de ')[1]} não está na base do laboratório.`);
      return ok([item(ox, 's'), item(S('CO2'), 'g')], { regra: 'carbonato', motivo: 'Carbonato metálico aquecido → óxido do metal + gás carbônico.', condicoes: [s.cation === 'Ca' ? 'cerca de 840 °C: é a calcinação do calcário, que produz a cal viva' : 'aquecimento forte (centenas de graus Celsius)'] });
    }
    if (s.tipo === 'ionica' && s.anion === 'HCO3') {
      const c = sal(s.cation, 'CO3');
      return ok([item(c, 's'), item(S('H2O'), 'g'), item(S('CO2'), 'g')], { regra: 'bicarbonato', motivo: 'Hidrogenocarbonato aquecido → carbonato + água + gás carbônico (é o CO₂ que faz o bolo crescer).', condicoes: ['aquecimento acima de cerca de 80 °C'] });
    }
    if (ehHidroxido(s)) {
      if (G1.has(s.cation)) return nao(`O ${s.nome.toLowerCase()} funde sem se decompor no aquecimento comum.`, { regra: 'hidroxido-alcalino' });
      const ox = sal(s.cation, 'O');
      if (!ox) return indet('O óxido correspondente não está na base do laboratório.');
      return ok([item(ox, 's'), item(S('H2O'), 'g')], { regra: 'hidroxido', motivo: 'Hidróxido metálico aquecido → óxido do metal + água.', condicoes: ['aquecimento'] });
    }
    if (s.tipo === 'ionica' && s.anion === 'ClO3' && G1.has(s.cation)) return ok([item(sal(s.cation, 'Cl'), 's'), item(S('O2'), 'g')], { regra: 'clorato', motivo: 'Clorato aquecido → cloreto + oxigênio.', condicoes: ['aquecimento (cerca de 400 °C); MnO₂ como catalisador'] });
    if (s.id === 'h2o') return nao('A água só se decompõe pelo calor acima de cerca de 2 500 °C, e mesmo assim muito pouco. Para separar H₂ e O₂, use a eletrólise.', { regra: 'agua-estavel', sugestao: 'eletrolitica' });
    if (s.classe === 'simples') return incomp(`${s.formula} é uma substância simples: não dá para decompô-la em substâncias mais simples.`);
    return indet(`O laboratório não tem dados confiáveis sobre a decomposição térmica de ${s.formula}: os produtos dependem da temperatura e não são inventados.`);
  }
  if (tipo === 'eletrolitica') {
    const HAL = ['Cl', 'Br', 'I'];
    if (s.tipo === 'ionica' && HAL.includes(s.anion) && ['Li', 'Na', 'K', 'Mg', 'Ca', 'Ba'].includes(s.cation)) {
      if (agua) {
        if (!G1.has(s.cation)) return indet('Em solução aquosa, os produtos dependem da concentração e dos eletrodos; o laboratório só prevê a eletrólise aquosa dos cloretos alcalinos.');
        return ok([item(sal(s.cation, 'OH'), 'aq'), item(S('H2'), 'g'), item(S(X2[s.anion]), s.anion === 'I' ? 's' : s.anion === 'Br' ? 'l' : 'g')], { regra: 'eletrolise-aquosa', motivo: `Em solução, a água é reduzida no cátodo (forma H₂ e OH⁻) no lugar do ${s.cation === 'Na' ? 'sódio' : 'metal'}, e o ${s.anion === 'Cl' ? 'cloreto' : 'haleto'} é oxidado no ânodo.`, condicoes: ['solução aquosa concentrada, eletrodos inertes (processo cloro-soda quando é NaCl)'] });
      }
      return ok([item(S(s.cation), s.cation === 'Na' || s.cation === 'K' || s.cation === 'Li' ? 'l' : 'l'), item(S(X2[s.anion]), 'g')], { regra: 'eletrolise-ignea', motivo: 'Eletrólise ígnea (sal fundido): o cátion recebe elétrons no cátodo e vira metal; o ânion cede elétrons no ânodo.', condicoes: [`sal fundido (${s.formula} derrete a centenas de graus Celsius), sem água`] });
    }
    if (s.classe === 'simples') return incomp(`${s.formula} é uma substância simples: não dá para decompô-la.`);
    return indet(`O laboratório não tem dados confiáveis sobre a eletrólise de ${s.formula}${agua ? ' em água' : ''}.`);
  }
  // fotólise
  if (s.tipo === 'ionica' && s.cation === 'Ag' && ['Cl', 'Br', 'I'].includes(s.anion)) return ok([item(S('Ag'), 's'), item(S(X2[s.anion]), s.anion === 'I' ? 's' : s.anion === 'Br' ? 'l' : 'g')], { regra: 'haleto-prata', motivo: 'A luz faz o haleto de prata se decompor: a prata metálica escurece o material (princípio da fotografia em filme e das lentes fotocromáticas).', condicoes: ['luz visível ou ultravioleta'] });
  if (s.classe === 'simples' && s.id !== 'o2' && s.id !== 'o3') return incomp(`${s.formula} é uma substância simples: não dá para decompô-la em substâncias mais simples.`);
  return indet(`O laboratório não tem dados confiáveis sobre a fotólise de ${s.formula}.`);
}

/* ---------- C. deslocamento ---------- */
function emAgua(s) { return s.tipo === 'ionica' ? solubilidade(s.cation, s.anion) === 'soluvel' : true; }
function deslocMetal(m, s) {
  const el = m.formula, alvo = metalDe(s.cation);
  if (!alvo) return indet(`O ${s.nome.toLowerCase()} não tem um cátion metálico para ser deslocado.`);
  if (el === alvo) return nao('O metal é o mesmo do sal: não há troca.');
  if (!emAgua(s)) return nao(`O ${s.nome.toLowerCase()} é insolúvel em água: sem íons livres em solução, o deslocamento não acontece.`, { regra: 'solubilidade' });
  if (reat(el) > reat(alvo)) return nao(`${oEl(el)[0].toUpperCase() + oEl(el).slice(1)} é menos reativo que ${oEl(alvo)}: não consegue tomar o seu lugar (série de reatividade: ${SERIE_TXT}).`, { regra: 'serie-reatividade' });
  if (AGUA_REAGE.has(el)) return indet(`Em solução, o ${m.nome.toLowerCase()} reage primeiro com a água (forma ${formatar(sal(CATION[el], 'OH').formula)} e H₂), então não deposita ${oEl(alvo)} como numa simples troca. Veja “Deslocamento de hidrogênio” com água.`, { sugestao: 'hidrogenio' });
  const c = CATION[el];
  const novo = c && sal(c, s.anion);
  if (!novo) return indet(`O sal de ${m.nome.toLowerCase()} que se formaria não está na base do laboratório.`);
  return ok([item(novo, emAgua(novo) ? 'aq' : 's'), item(S(alvo), alvo === 'Hg' ? 'l' : 's')], { regra: 'serie-reatividade', motivo: `${oEl(el)[0].toUpperCase() + oEl(el).slice(1)} é mais reativo que ${oEl(alvo)} (série: ${SERIE_TXT}): cede elétrons ao cátion do sal, que vira metal e se deposita.`, condicoes: ['o sal dissolvido em água'] });
}
function deslocHidrogenio(m, a) {
  const el = m.formula;
  if (a.id === 'h2o') {
    if (reat(el) > reat('H')) return nao(`O ${m.nome.toLowerCase()} é menos reativo que o hidrogênio: não libera H₂ da água (série de reatividade: ${SERIE_TXT}).`, { regra: 'serie-reatividade' });
    if (AGUA_REAGE.has(el)) { const h = sal(CATION[el], 'OH'); return ok([item(h, emAgua(h) ? 'aq' : 's'), item(S('H2'), 'g')], { regra: 'metal-agua', motivo: 'Metais muito reativos deslocam o hidrogênio da água na temperatura ambiente: formam hidróxido e gás hidrogênio.', condicoes: [el === 'Ca' || el === 'Ba' ? 'reação moderada' : 'reação violenta, libera muito calor'] }); }
    if (el === 'Mg') return ok([item(sal('Mg', 'OH'), 's'), item(S('H2'), 'g')], { condicional: true, regra: 'metal-agua', motivo: 'O magnésio desloca o hidrogênio da água quente.', condicoes: ['água quente (na água fria a reação é muito lenta)'] });
    if (el === 'Zn') return ok([item(sal('Zn', 'O'), 's'), item(S('H2'), 'g')], { condicional: true, regra: 'metal-agua', motivo: 'O zinco só desloca o hidrogênio do vapor de água, formando óxido.', condicoes: ['vapor de água em alta temperatura'] });
    if (el === 'Al') return nao('Uma camada fina de Al₂O₃ protege o alumínio e impede a reação com a água.', { regra: 'passivacao' });
    return indet(`Com vapor de água, o ${m.nome.toLowerCase()} forma óxidos que não estão na base do laboratório.`);
  }
  if (a.id === 'hno3') return indet('O ácido nítrico é oxidante: com metais o gás liberado é NO ou NO₂ (não H₂), conforme a concentração. Veja o tipo “Oxirredução”.', { sugestao: 'oxirreducao' });
  if (reat(el) > reat('H')) return nao(`O ${m.nome.toLowerCase()} é menos reativo que o hidrogênio: não desloca o H⁺ do ácido (série de reatividade: ${SERIE_TXT}).`, { regra: 'serie-reatividade' });
  const c = CATION[el];
  const s = c && sal(c, a.acido.anion);
  if (!s) return indet(`O sal de ${m.nome.toLowerCase()} que se formaria não está na base do laboratório.`);
  const obs = [];
  if (!emAgua(s)) obs.push(`O ${s.nome.toLowerCase()} é pouco solúvel e cobre o metal, o que freia a reação.`);
  if (AGUA_REAGE.has(el)) obs.push('Reação violenta: metais alcalinos e alcalino-terrosos reagem também com a água da solução.');
  return ok([item(s, emAgua(s) ? 'aq' : 's'), item(S('H2'), 'g')], { regra: 'serie-reatividade', motivo: `O ${m.nome.toLowerCase()} é mais reativo que o hidrogênio (série: ${SERIE_TXT}): cede elétrons aos íons H⁺ do ácido, que viram gás hidrogênio.`, condicoes: [a.acido.forca === 'fraco' ? 'ácido fraco: a reação é lenta' : 'ácido diluído'], observacoes: obs });
}
function deslocAmetal(x, s, soHalogenios) {
  const X = x.id === 's' ? 'S' : halogenio(x);
  const alvo = s.tipo === 'ionica' ? s.anion : s.acido?.anion;
  if (!AMETAIS.includes(alvo) || (soHalogenios && alvo === 'S')) return incomp(`${s.formula} não tem um ${soHalogenios ? 'haleto (F⁻, Cl⁻, Br⁻, I⁻)' : 'ânion de ametal (haleto ou sulfeto)'} para ser deslocado.`);
  if (X === alvo) return nao('O ametal é o mesmo do composto: não há troca.');
  if (X === 'F') return indet('O F₂ é tão reativo que, em solução, reage com a própria água (forma HF e O₂) antes de deslocar outro halogênio.');
  if (AMETAIS.indexOf(X) > AMETAIS.indexOf(alvo)) return nao(`${x.formula} é menos reativo que o ${alvo === 'S' ? 'enxofre' : S(X2[alvo]).nome.replace('Gás ', '').toLowerCase()}: não consegue deslocá-lo (reatividade: F₂ > Cl₂ > Br₂ > I₂ > S).`, { regra: 'serie-ametais' });
  if (s.tipo === 'ionica' && !emAgua(s)) return nao(`O ${s.nome.toLowerCase()} é insolúvel: sem íons livres, o deslocamento não acontece.`);
  const novo = s.tipo === 'ionica' ? sal(s.cation, X) : ACIDO.get(X);
  if (!novo) return indet('O composto formado não está na base do laboratório.');
  const livre = S(X2[alvo]);
  return ok([item(novo, 'aq'), item(livre, alvo === 'S' || alvo === 'I' ? 's' : alvo === 'Br' ? 'l' : 'g')], { regra: 'serie-ametais', motivo: `${x.formula} é mais reativo (mais eletronegativo) que o ${livre.nome.replace('Gás ', '').toLowerCase()}: recebe os elétrons do ânion, que volta a ser substância simples${alvo === 'Br' ? ' (a solução fica alaranjada)' : alvo === 'I' ? ' (a solução fica castanha)' : alvo === 'S' ? ' (o enxofre aparece como sólido amarelo)' : ''}.`, condicoes: ['solução aquosa'] });
}
function deslocamento(tipo, rs) {
  if (rs.length !== 2) return incomp('Na simples troca entram dois reagentes: uma substância simples e um composto.');
  const [a, b] = rs.map((x) => x.sub);
  const t = daTabela(tipo, rs);
  if (t) return t;
  const simples = [a, b].find((s) => s.classe === 'simples'), comp = simples === a ? b : a;
  if (!simples || comp.classe === 'simples') return incomp('Na simples troca, uma substância simples (como Zn, Cl₂) reage com um composto (como CuSO₄, HCl, KBr).');
  if (tipo === 'metais') {
    if (!ehMetal(simples)) return incomp(`Para deslocar um metal é preciso um metal (Zn, Fe, Cu…). ${simples.formula} não é metal.`);
    if (comp.classe !== 'sal' && comp.classe !== 'base') return incomp(`O composto precisa ser um sal de outro metal (como CuSO₄ ou AgNO₃). ${comp.formula} é ${comp.classe === 'acido' ? 'um ácido — veja “Deslocamento de hidrogênio”' : 'outro tipo de substância'}.`, { sugestao: comp.classe === 'acido' ? 'hidrogenio' : undefined });
    return deslocMetal(simples, comp);
  }
  if (tipo === 'hidrogenio') {
    if (!ehMetal(simples)) return incomp(`O hidrogênio é deslocado por um metal. ${simples.formula} não é metal.`);
    if (!ehAcido(comp) && comp.id !== 'h2o') return incomp(`O hidrogênio é deslocado de um ácido (HCl, H₂SO₄…) ou da água. ${comp.formula} não é ácido.`);
    return deslocHidrogenio(simples, comp);
  }
  // ametais e halogênios
  const X = simples.id === 's' ? 'S' : halogenio(simples);
  if (!X || (tipo === 'halogenios' && X === 'S')) return incomp(tipo === 'halogenios' ? `O reagente simples precisa ser um halogênio (F₂, Cl₂, Br₂ ou I₂). ${simples.formula} não é.` : `O reagente simples precisa ser um ametal (Cl₂, Br₂, I₂, F₂ ou S). ${simples.formula} não serve.`);
  return deslocAmetal(simples, comp, tipo === 'halogenios');
}

/* ---------- D. dupla troca ---------- */
function ions(s) {
  if (s.tipo === 'ionica') return { c: s.cation, a: s.anion };
  if (s.acido?.anion) return { c: 'H', a: s.acido.anion };
  return null;
}
/* produtos da combinação de um cátion com um ânion em solução */
function juntar(c, a) {
  if (c === 'H') {
    if (a === 'OH' || a === 'O') return { p: [item(S('H2O'), 'l')], agua: true };
    if (a === 'CO3' || a === 'HCO3') return { p: [item(S('H2O'), 'l'), item(S('CO2'), 'g')], gas: 'CO2', agua: true };
    if (a === 'S') return { p: [item(S('H2S'), 'g')], gas: 'H2S' };
    const ac = ACIDO.get(a);
    return ac ? { p: [item(ac, 'aq')], fraco: ac.acido.forca !== 'forte' } : null;
  }
  if (c === 'NH4' && a === 'OH') return { p: [item(S('NH3'), 'g'), item(S('H2O'), 'l')], gas: 'NH3', agua: true };
  const s = sal(c, a);
  if (!s) return null;
  const sol = solubilidade(c, a);
  return { p: [item(s, sol === 'soluvel' ? 'aq' : 's')], precipitado: sol !== 'soluvel' ? s : null };
}
function duplaTroca(tipo, rs) {
  if (rs.length !== 2) return incomp('Na dupla troca entram dois reagentes que trocam seus íons (AB + CD → AD + CB).');
  const [a, b] = rs.map((x) => x.sub);
  const ia = ions(a), ib = ions(b);
  const base = (s) => ehHidroxido(s) || s.id === 'nh3';
  if (tipo === 'neutralizacao') {
    const acido = [a, b].find(ehAcido), outro = acido === a ? b : a;
    if (!acido || !(base(outro) || ehOxidoMetal(outro))) return incomp(`A neutralização precisa de um ácido (HCl, H₂SO₄, HNO₃…) e de uma base (NaOH, Ca(OH)₂, NH₃…). Você inseriu ${nomes(rs)}.`);
    if (!acido.acido.anion) return indet(`O sal do ${acido.nome.toLowerCase()} não está na base do laboratório.`);
    if (outro.id === 'nh3') {
      const s = sal('NH4', acido.acido.anion);
      return s ? ok([item(s, 'aq')], { regra: 'neutralizacao', motivo: 'A amônia é uma base sem OH⁻: o par isolado do nitrogênio recebe o H⁺ do ácido e forma o íon amônio. Não sobra água como produto.' }) : indet('O sal de amônio não está na base do laboratório.');
    }
  } else if (!ia || !ib) return incomp(`Na dupla troca os dois reagentes precisam ser formados por íons em solução (ácidos, bases ou sais). ${[a, b].filter((s) => !ions(s)).map((s) => s.formula).join(' e ')} não ${[a, b].filter((s) => !ions(s)).length > 1 ? 'são' : 'é'}.`);
  const fam = (a) => (a === 'HCO3' ? 'CO3' : a);
  if (ia.c === ib.c || fam(ia.a) === fam(ib.a)) return nao('Os dois reagentes têm um íon igual (ou da mesma família, como carbonato e bicarbonato): a troca não forma nenhuma substância nova.');
  if (ia.c === 'H' && ib.c === 'H') return nao('Dois ácidos não trocam íons: os dois têm H⁺ como cátion.');
  const soltos = [a, b].filter((s) => s.tipo === 'ionica' && solubilidade(s.cation, s.anion) !== 'soluvel');
  const p1 = juntar(ia.c, ib.a), p2 = juntar(ib.c, ia.a);
  if (!p1 || !p2) return indet('Um dos produtos da troca de íons não está na base do laboratório.');
  const prod = [...p1.p, ...p2.p];
  const prec = [p1.precipitado, p2.precipitado].filter(Boolean);
  const gas = [p1.gas, p2.gas].filter(Boolean);
  const agua = p1.agua || p2.agua;
  // reagente insolúvel: só reage se o ácido o dissolve formando água ou gás (base ou carbonato insolúvel + ácido)
  if (soltos.length && !(agua || gas.length)) return nao(`${soltos.map((s) => s.formula).join(' e ')} é insolúvel em água: sem íons livres, a troca não acontece.`, { regra: 'solubilidade' });
  const forcas = [];
  if (prec.length) forcas.push(`forma-se um precipitado (${prec.map((s) => s.formula).join(', ')} é insolúvel em água)`);
  if (gas.length) forcas.push(`forma-se um gás (${gas.map((g) => S(g).formula).join(', ')}) que escapa da solução`);
  if (agua) forcas.push('forma-se água, que quase não se ioniza');
  if ([p1, p2].some((x) => x.fraco)) forcas.push('forma-se um ácido fraco, pouco ionizado');
  if (!forcas.length) return nao('Depois da troca, todos os íons continuam dissolvidos em água (nenhum precipitado, gás ou água se forma): na prática, nada acontece — é só uma mistura de íons.', { regra: 'solubilidade' });
  const motivo = `A troca de íons acontece porque ${lista(forcas)}.`;
  if (tipo === 'precipitacao' && !prec.length) return incomp(`Esses reagentes reagem, mas não formam precipitado: ${lista(forcas)}. Escolha ${gas.length ? '“Formação de gases”' : '“Neutralização ácido-base”'}.`, { sugestao: gas.length ? 'gases' : 'neutralizacao' });
  if (tipo === 'gases' && !gas.length) return incomp(`Esses reagentes reagem, mas não liberam gás: ${lista(forcas)}. Escolha ${prec.length ? '“Reação de precipitação”' : '“Neutralização ácido-base”'}.`, { sugestao: prec.length ? 'precipitacao' : 'neutralizacao' });
  if (tipo === 'neutralizacao' && !agua) return incomp('Ácido + essa substância não formam água.');
  const obs = [];
  if (prec.some((s) => solubilidade(s.cation, s.anion) === 'pouco')) obs.push('O precipitado é pouco solúvel: aparece quando as soluções são concentradas.');
  return ok(prod, { regra: 'troca-ionica', motivo, condicoes: ['reagentes dissolvidos em água'], observacoes: obs });
}

/* ---------- E. oxirredução ---------- */
const REDUTORES = { h2: 'H2O', co: 'CO2', c: 'CO2' };
function reducaoOxido(ox, red) {
  const el = metalDe(ox.cation);
  if (['Li', 'Na', 'K', 'Ca', 'Ba', 'Mg', 'Al'].includes(el)) return nao(`O ${el === 'Al' ? 'alumínio' : S(el).nome.toLowerCase()} é muito reativo: o ${red.formula} não consegue tirar o oxigênio do ${ox.nome.toLowerCase()}. Esses metais são obtidos por eletrólise.`, { regra: 'serie-reatividade' });
  const pr = REDUTORES[red.id];
  const cond = [];
  let condicional = false;
  if (el === 'Fe') { condicional = true; cond.push('alto-forno: cerca de 1 500 °C (siderurgia)'); }
  else if (el === 'Zn') { condicional = true; cond.push('alta temperatura (acima de 1 000 °C)'); }
  else cond.push('aquecimento');
  return ok([item(S(el), 's'), item(S(pr), pr === 'H2O' ? 'g' : 'g')], { condicional, regra: 'reducao-oxido', motivo: `O ${red.formula} retira o oxigênio do óxido: o metal é reduzido (ganha elétrons e volta ao Nox 0) e o ${red.formula} é oxidado a ${S(pr).formula}.`, condicoes: cond });
}
function oxirreducao(tipo, rs) {
  if (!rs.length) return incomp('Adicione os reagentes.');
  const subs = rs.map((x) => x.sub);
  const tentativas = [];
  const t = daTabela('oxirreducao', rs);
  if (t) tentativas.push(t);
  if (rs.length === 2) {
    const [a, b] = subs;
    const o2 = subs.find((s) => s.id === 'o2'), outro = o2 && subs.find((s) => s !== o2);
    const reduz = subs.find((s) => REDUTORES[s.id]), oxido = subs.find(ehOxidoMetal);
    if (tipo === 'reducao') {
      if (!(reduz && oxido)) return incomp('Na redução de um óxido metálico entram o óxido (CuO, Fe₂O₃, ZnO…) e um redutor (H₂, C ou CO).');
      return reducaoOxido(oxido, reduz);
    }
    if (oxido && reduz) tentativas.push(reducaoOxido(oxido, reduz));
    const metal = subs.find(ehMetal), resto = metal && subs.find((s) => s !== metal);
    if (metal && resto && (resto.id === 'o2' || halogenio(resto) || resto.id === 's')) tentativas.push(sinteseMetalAmetal(metal, resto));
    if (metal && resto && (resto.classe === 'sal')) tentativas.push(deslocMetal(metal, resto));
    if (metal && resto && (ehAcido(resto) || resto.id === 'h2o') && resto.id !== 'hno3') tentativas.push(deslocHidrogenio(metal, resto));
    const xs = subs.find((s) => halogenio(s) || s.id === 's'), comp = xs && subs.find((s) => s !== xs);
    if (xs && comp && comp.classe !== 'simples' && (ions(comp))) tentativas.push(deslocAmetal(xs, comp, false));
    if (o2 && outro) {
      const s = sintese('sintese', rs);
      if (s.status === 'conhecida' || s.status === 'condicional') tentativas.push(s);
      else if (outro.contagem.has('C') || outro.id === 'h2') tentativas.push(combustao('completa', rs));
    }
    if (!tentativas.length) { const s = sintese('sintese', rs); if (s.status === 'conhecida' || s.status === 'condicional') tentativas.push(s); }
  }
  if (rs.length === 1) for (const k of ['termica', 'eletrolitica', 'fotolise']) { const d = decomposicao(k, rs); if (d.status === 'conhecida' || d.status === 'condicional') tentativas.push(d); }
  const certa = tentativas.find((x) => (x.status === 'conhecida' || x.status === 'condicional') && analisarRedox(rs, x.produtos));
  if (certa) {
    if (tipo === 'oxidacao' && !(subs.some((s) => s.id === 'o2' || halogenio(s) || s.id === 's') || certa.regra === 'tabela')) return incomp('Para estudar uma oxidação, inclua o agente oxidante (O₂, Cl₂…) e a substância que será oxidada.');
    return certa;
  }
  const negativa = tentativas.find((x) => x.status === 'nao-ocorre' || x.status === 'indeterminada');
  if (negativa) return negativa;
  // reagem, mas sem mudança de Nox?
  for (const k of ['neutralizacao', 'troca-ionica']) {
    const d = rs.length === 2 ? duplaTroca(k, rs) : null;
    if (d && (d.status === 'conhecida' || d.status === 'condicional')) return incomp(`${nomes(rs)} reagem por ${k === 'neutralizacao' ? 'neutralização' : 'troca de íons'}, mas nenhum elemento muda de número de oxidação: não é oxirredução. Escolha a categoria “Dupla troca”.`, { sugestao: k });
  }
  return indet(`O laboratório não tem uma regra ou um dado confiável para prever uma oxirredução entre ${nomes(rs)}.`);
}

/* ---------- F. combustão ---------- */
function combustao(tipo, rs) {
  const o2 = rs.find((x) => x.sub?.id === 'o2');
  if (!o2) return incomp('A combustão precisa de um comburente: adicione O₂ (gás oxigênio) aos reagentes.');
  if (rs.length !== 2) return incomp('Na combustão entram o combustível e o O₂ (dois reagentes).');
  const f = rs.find((x) => x !== o2), c = f.contagem;
  const els = [...c.keys()];
  const sub = f.sub;
  const cho = els.every((e) => ['C', 'H', 'O'].includes(e)) && (c.has('C') || c.has('H'));
  if (!cho) {
    if (tipo === 'completa' && sub && (ehMetal(sub) || sub.id === 's' || sub.id === 'h2s')) {
      if (sub.id === 'h2s') return ok([item(S('SO2'), 'g'), item(S('H2O'), 'g')], { regra: 'combustao', motivo: 'O H₂S queima formando SO₂ e água.', condicoes: ['chama azulada'] });
      return sintese('sintese', rs);
    }
    if (!sub) return indet(`${f.formula} não está na base e não é um composto só de C, H e O: o laboratório não prevê sua combustão.`);
    return incomp(`${f.formula} não é um combustível orgânico (compostos de C, H e O) nem um dos combustíveis simples conhecidos (H₂, C, S, Mg…).`);
  }
  // já totalmente oxidado?
  const nox = noxPorElemento(f);
  const cMax = !c.has('C') || [...nox.get('C')].every((x) => x >= 4);
  if (!c.has('C') && sub?.id !== 'h2') return incomp(`${f.formula} não é combustível: sem carbono, só o H₂ (hidrogênio com Nox 0) queima formando água — o hidrogênio de ${f.formula} já está oxidado (Nox +1).`);
  if (cMax || sub?.id === 'h2o' || sub?.id === 'co2' || sub?.id === 'h2co3') return incomp(`${f.formula} não queima: o carbono e o hidrogênio já estão no maior número de oxidação (é um produto de combustão, não um combustível).`);
  const temH = c.has('H') && (!sub || sub.id !== 'h2o'), temC = c.has('C');
  const cond = [], obs = [];
  if (!sub) obs.push(`${f.formula} não está na base de substâncias: a fórmula molecular não basta para desenhar a estrutura (pode haver vários isômeros), mas os produtos da combustão de qualquer composto de C, H e O são sempre os mesmos.`);
  if (tipo === 'completa') {
    const p = [];
    if (temC) p.push(item(S('CO2'), 'g'));
    if (temH) p.push(item(S('H2O'), 'g'));
    cond.push('oxigênio suficiente e uma fonte de ignição (faísca ou chama)');
    return ok(p, { regra: 'combustao', motivo: temC ? 'Na combustão completa todo o carbono vira CO₂ (Nox +4) e todo o hidrogênio vira H₂O.' : 'O hidrogênio queima formando só água.', condicoes: cond, observacoes: obs });
  }
  if (!temC) return incomp(`${f.formula} não tem carbono: não existe combustão incompleta (não há CO nem fuligem para formar).`);
  if (sub?.id === 'co') return incomp('O CO já é o produto da combustão incompleta; ele só pode queimar completamente, formando CO₂.', { sugestao: 'completa' });
  const p = [item(S('CO'), 'g')];
  if (temH) p.push(item(S('H2O'), 'g'));
  const pf = [item(S('C'), 's')];
  if (temH) pf.push(item(S('H2O'), 'g'));
  return ok(p, { condicional: true, regra: 'combustao', motivo: 'Com pouco oxigênio o carbono não chega a CO₂: forma monóxido de carbono (CO, gás tóxico) ou fuligem (C).', condicoes: ['pouco oxigênio disponível', 'na prática forma-se uma mistura de CO, C e CO₂ — a proporção depende da quantidade de O₂'], variantes: sub?.formula !== 'C' ? [{ nome: 'Com fuligem (muito pouco O₂)', produtos: pf }] : [], observacoes: obs });
}

/* ---------- entrada ---------- */
const ESTADO_AQ = new Set(['C', 'D']);
/* reagir(tipoId, reagentes) — reagentes: resultados de reconhecer() */
export function reagir(tipoId, entrada = []) {
  const tipo = tipoPorId(tipoId);
  if (!tipo) throw new Error('tipo de reação desconhecido: ' + tipoId);
  // a mesma substância inserida duas vezes conta uma vez (a quantidade vem dos coeficientes)
  const vistos = new Set(), repetidos = [];
  const reagentes = entrada.filter((x) => {
    if (!x.ok) return true;
    const k = x.sub ? x.sub.chave : [...x.contagem].sort().join();
    if (vistos.has(k)) { repetidos.push(x.formula); return false; }
    vistos.add(k);
    return true;
  });
  const fim = (r) => {
    const aq = ESTADO_AQ.has(tipo.categoria) || r.regra === 'eletrolise-aquosa';
    r.reagentes = reagentes.filter((x) => x.ok).map((x) => ({ sub: x.sub, formula: x.formula, contagem: x.contagem, estado: x.sub ? (aq && (x.sub.tipo === 'ionica' ? solubilidade(x.sub.cation, x.sub.anion) === 'soluvel' : ehAcido(x.sub)) ? 'aq' : x.sub.estado) : null }));
    if (!r.status.match(/conhecida|condicional/)) r.produtos = [];
    // rede de segurança: só vale um resultado que tenha balanceamento único com coeficientes positivos
    const balanceia = (ps) => balancear(r.reagentes.map((x) => x.contagem), ps.map((p) => p.contagem)).ok;
    if (r.produtos.length && !balanceia(r.produtos)) Object.assign(r, { status: 'indeterminada', produtos: [], motivo: 'Os produtos encontrados pelas regras não formam uma equação com balanceamento único e coeficientes positivos com esses reagentes: o laboratório não mostra um resultado que não possa garantir.' });
    if (r.variantes) r.variantes = r.variantes.filter((v) => balanceia(v.produtos));
    if (r.produtos.length) r.redox = analisarRedox(r.reagentes, r.produtos);
    if (repetidos.length) r.observacoes = [...r.observacoes, `${[...new Set(repetidos)].join(', ')} foi repetido na lista e é considerado uma só vez: a quantidade de cada substância é dada pelo coeficiente, no balanceamento.`];
    r.tipo = tipo;
    return r;
  };
  if (!reagentes.length) return fim(incomp('Adicione pelo menos um reagente.'));
  const ruim = reagentes.find((x) => !x.ok);
  if (ruim) return fim(incomp(`Há uma fórmula inválida entre os reagentes: ${ruim.erro}`));
  const fora = reagentes.filter((x) => !x.sub);
  if (fora.length && !(tipo.categoria === 'F')) return fim(indet(`${fora.map((x) => x.formula).join(', ')} não ${fora.length > 1 ? 'estão' : 'está'} na base de substâncias do laboratório. Sem dados confiáveis, o laboratório não prevê os produtos (e não os inventa).`));
  let r;
  switch (tipo.categoria) {
    case 'A': r = sintese(tipoId, reagentes); break;
    case 'B': r = decomposicao(tipoId, reagentes); break;
    case 'C': r = deslocamento(tipoId, reagentes); break;
    case 'D': r = duplaTroca(tipoId, reagentes); break;
    case 'E': r = oxirreducao(tipoId, reagentes); break;
    default: r = combustao(tipoId, reagentes);
  }
  return fim(r);
}
export { BASE };
