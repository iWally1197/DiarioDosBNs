/* Diário dos BNs — Construção Molecular 3D: análise química da bancada (sem desenho).
   Contabilidade de elétrons de valência (estruturas de Lewis):
   • Cada átomo traz V elétrons de valência; a “carga” guarda os elétrons cedidos (+) ou recebidos (−) em
     ligações iônicas. Cada ligação covalente de ordem n usa 2n elétrons.
   • Os elétrons que sobram viram pares isolados. Átomos do 2º período precisam do octeto; o H, do dueto;
     o B e alguns metais (Be, Al…) ficam estáveis com menos (octeto incompleto); elementos do 3º período em
     diante podem guardar pares a mais (camada de valência expandida: SF₄, XeF₂, ClF₃…).
   • Se os elétrons fecham todas as camadas, a estrutura está completa: daí saem os pares isolados e as
     cargas formais (f = V − elétrons não ligantes − ligações). Se faltam elétrons, há ligações por fazer;
     se o total é ímpar, sobra um elétron desemparelhado (radical). */
import { byZ, sym, massa, en, classe, ehMetal, cargasIon, cargaIonPadrao, cargaAnion } from './dados.js?v=construcao-20261209-1';
import { valencia } from './valencia.js?v=construcao-20261209-1';
import { porAssinatura, assinatura, contagem, IONS, ANIONS, RADICAIS, sub, supCarga } from './biblioteca.js?v=construcao-20261209-1';

/* elétrons de valência para as estruturas de Lewis (nos metais de transição, s + d) */
export function valenciaLewis(z) {
  const e = byZ(z);
  if (e.series) return 3;
  const g = e.group;
  if (g >= 13) return g - 10;
  if (g === 12) return 2;
  return g;
}
const HIPER = new Set(['P', 'As', 'Sb', 'S', 'Se', 'Te', 'Cl', 'Br', 'I', 'Kr', 'Xe']);
export const podeExpandir = (z) => HIPER.has(byZ(z).symbol);

/* ---------- unidades covalentes (átomos unidos por ligações covalentes) ---------- */
export function unidades(b) {
  const pai = new Map();
  const raiz = (x) => { while (pai.get(x) !== x) { pai.set(x, pai.get(pai.get(x))); x = pai.get(x); } return x; };
  for (const id of b.atomos.keys()) pai.set(id, id);
  for (const l of b.ligacoes.values()) if (l.tipo === 'covalente') { const r1 = raiz(l.a), r2 = raiz(l.b); if (r1 !== r2) pai.set(r1, r2); }
  const m = new Map();
  for (const id of b.atomos.keys()) { const r = raiz(id); if (!m.has(r)) m.set(r, []); m.get(r).push(id); }
  return [...m.values()].map((ids) => ids.sort((x, y) => x - y)).sort((x, y) => x[0] - y[0]);
}

/* ---------- elétrons de uma unidade ---------- */
export function eletrons(b, ids) {
  const at = ids.map((id) => b.atomo(id));
  const info = new Map();
  let E = 0, B2 = 0, carga = 0;
  for (const a of at) {
    const s = byZ(a.z).symbol, V = valenciaLewis(a.z), viz = b.vizinhos(a.id, 'covalente');
    const S = viz.reduce((t, v) => t + v.lig.ordem, 0);
    const own = V - a.carga - S; // elétrons que o átomo não usa em ligações covalentes
    const val = valencia(a.z);
    let modo, need;
    if (s === 'H') { modo = 'dueto'; need = Math.max(0, 2 - 2 * S); }
    else if (val?.metal || (ehMetal(a.z) && !val)) { modo = 'livre'; need = Math.max(0, own - (own % 2)); }
    else if (s === 'B' && S <= 3) { modo = 'sexteto'; need = Math.max(0, 6 - 2 * S); }
    else if (podeExpandir(a.z) && S > 4) { modo = 'expandido'; need = Math.max(0, own - (own % 2)); }
    else { modo = 'octeto'; need = Math.max(0, 8 - 2 * S); }
    info.set(a.id, { id: a.id, z: a.z, s, V, S, nViz: viz.length, own, need, modo, d: need - own, extra: 0, L: 0, f: 0, livre: 0 });
    E += V - a.carga; B2 += 2 * S; carga += a.carga;
  }
  B2 /= 2; // cada ligação foi contada pelos dois átomos
  const lone = E - B2;
  let diff = lone - [...info.values()].reduce((t, x) => t + x.need, 0);
  // elétrons a mais podem ir para átomos que expandem a camada de valência (o mais ligado primeiro)
  if (diff >= 2) {
    const abs = [...info.values()].filter((x) => x.modo === 'octeto' && podeExpandir(x.z) && x.d < 0).sort((p, q) => q.nViz - p.nViz || p.d - q.d);
    for (const x of abs) {
      const k = Math.min(-x.d - (-x.d % 2), diff - (diff % 2));
      if (k > 0) { x.extra += k; diff -= k; x.d += k; }
      if (diff < 2) break;
    }
  }
  const fechada = diff === 0;
  const radical = Math.abs(diff) % 2 === 1;
  for (const x of info.values()) {
    if (fechada) { x.L = (x.need + x.extra) / 2; x.f = x.V - 2 * x.L - x.S; }
    else if (x.d < 0) { // elétron(s) além do octeto: não formam domínio — serão cedidos (ex.: NH₄ → NH₄⁺)
      x.vagas = 0; x.L = Math.max(0, Math.floor((x.own + x.d) / 2)); x.livre = 0; x.f = 0;
    } else {
      // estrutura em construção: as ligações que faltam viram “vagas” (domínios ainda vazios)
      x.vagas = x.modo === 'octeto' || x.modo === 'dueto' || x.modo === 'sexteto' ? Math.max(0, x.d) : 0;
      x.L = Math.max(0, Math.floor((x.own - x.vagas) / 2));
      x.livre = Math.max(0, x.own - x.vagas - 2 * x.L);
      x.f = 0;
    }
    x.vagas = x.vagas || 0;
  }
  return { info, E, B2, lone, diff, fechada, radical, carga };
}

/* ---------- fórmula ---------- */
const SEQ = ['Rn', 'Xe', 'Kr', 'Ar', 'Ne', 'He', 'B', 'Si', 'C', 'Sb', 'As', 'P', 'N', 'H', 'Te', 'Se', 'S', 'At', 'I', 'Br', 'Cl', 'O', 'F'];
const ordemSeq = (s) => { const i = SEQ.indexOf(s); return i < 0 ? -100 : i; };
export function formula(simbolos, carga = 0) {
  const c = contagem(simbolos);
  let ord;
  if (c.has('C') && c.has('H')) ord = ['C', 'H', ...[...c.keys()].filter((x) => x !== 'C' && x !== 'H').sort()];
  else ord = [...c.keys()].sort((a, b) => ordemSeq(a) - ordemSeq(b) || a.localeCompare(b));
  return ord.map((s) => s + (c.get(s) > 1 ? sub(c.get(s)) : '')).join('') + supCarga(carga);
}
export const chaveIon = (simbolos, carga) => {
  const c = contagem(simbolos);
  const ord = c.has('C') ? ['C', 'H', ...[...c.keys()].filter((x) => x !== 'C' && x !== 'H').sort()] : [...c.keys()].sort();
  return ord.filter((s) => c.has(s)).map((s) => s + (c.get(s) > 1 ? c.get(s) : '')).join('') + '|' + carga;
};

/* ---------- nomes ---------- */
const PREF = ['', 'mono', 'di', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona', 'deca'];
const RAIZ = { F: 'fluoreto', Cl: 'cloreto', Br: 'brometo', I: 'iodeto', S: 'sulfeto', Se: 'seleneto', Te: 'telureto', N: 'nitreto', P: 'fosfeto', C: 'carbeto', H: 'hidreto', B: 'boreto', Si: 'siliceto', As: 'arseneto' };
const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const nomeEl = (s) => sym(s).name.toLowerCase();
const bySymbolZ = (s) => sym(s).z;
function comPrefixo(n, palavra) {
  if (n <= 1) return palavra;
  const p = PREF[n] || `${n}-`;
  if (/^[aeiouóá]/.test(palavra) && /[ao]$/.test(p)) return p.slice(0, -1) + palavra; // pentóxido, monóxido
  if (palavra.startsWith('h')) return `${p}-${palavra}`;
  return p + palavra;
}
export function nomeBinario(cont) {
  const els = [...cont.keys()];
  if (els.length !== 2) return null;
  const [a, b] = els.sort((x, y) => (en(bySymbolZ(x)) ?? 0) - (en(bySymbolZ(y)) ?? 0)); // b: o mais eletronegativo
  const na = cont.get(a), nb = cont.get(b);
  let anion;
  if (b === 'O') anion = nb === 1 && a !== 'H' ? 'monóxido' : comPrefixo(nb, 'óxido');
  else if (RAIZ[b]) anion = comPrefixo(nb, RAIZ[b]);
  else return null;
  if (a === 'H' && b === 'O') return null;
  const cation = a === 'H' ? 'hidrogênio' : comPrefixo(na, nomeEl(a));
  return `${anion} de ${cation}`;
}

/* ---------- análise de uma unidade covalente ---------- */
export function analisarUnidade(b, ids) {
  const at = ids.map((id) => b.atomo(id));
  const simbolos = at.map((a) => byZ(a.z).symbol);
  const el = eletrons(b, ids);
  const idx = new Map(ids.map((id, i) => [id, i]));
  const ligs = [];
  for (const l of b.ligacoes.values()) if (l.tipo === 'covalente' && idx.has(l.a) && idx.has(l.b)) ligs.push(l);
  const ass = assinatura(simbolos, ligs.map((l) => [idx.get(l.a), idx.get(l.b), l.ordem]));
  const conhecida = porAssinatura(ass);
  const cont = contagem(simbolos);
  const Q = el.carga;
  const m = at.reduce((t, a) => t + massa(a.z), 0);
  let estado, motivo = '';
  const pendentes = [...el.info.values()].filter((x) => x.d > 0 && !el.fechada);
  if (ids.length === 1) {
    const a = at[0];
    estado = a.carga ? 'ion' : (classe(a.z) === 'gas-nobre' ? 'gas-nobre' : 'atomo');
  } else if (el.fechada) estado = 'completa';
  else if (conhecida?.radical || (el.radical && Q === 0 && RADICAIS[chaveIon(simbolos, 0).split('|')[0]])) estado = 'radical-estavel';
  else if (el.diff > 0) estado = 'excesso';
  else estado = 'incompleta';
  if (estado === 'radical-estavel') {
    let resto = el.lone;
    for (const a of [...at].sort((p, q) => (en(q.z) ?? 0) - (en(p.z) ?? 0))) {
      const x = el.info.get(a.id);
      const k = Math.min(x.need, Math.max(0, resto));
      resto -= k; x.L = Math.floor(k / 2); x.livre = k % 2; x.vagas = 0; x.nb = k;
    }
    for (const a of at) { const x = el.info.get(a.id); if (resto > 0 && x.nb < x.need) { x.livre += 1; resto -= 1; } }
    for (const a of at) { const x = el.info.get(a.id); x.f = x.V - 2 * x.L - x.livre - x.S; }
  }
  if (estado === 'incompleta') {
    const partes = pendentes.map((x) => `${x.s} pode fazer mais ${x.d} ${x.d === 1 ? 'ligação' : 'ligações'}`);
    motivo = el.radical && !pendentes.length ? 'Sobra um elétron desemparelhado (radical): a estrutura não está completa.' : `Ligações por fazer: ${[...new Set(partes)].join('; ')}.`;
  } else if (estado === 'excesso') {
    const exc = [...el.info.values()].filter((x) => x.d < 0);
    const x = exc[0];
    if (el.diff === 1 && x && x.modo === 'octeto' && !podeExpandir(x.z)) {
      const fq = formula(simbolos);
      motivo = `Sobra 1 elétron além do octeto (no ${x.s}): o ${fq} neutro não é estável. Ao ceder esse elétron (por exemplo, ao cloro), forma o íon ${fq}⁺ — como no ${fq}Cl.`;
    } else if (el.radical) motivo = `Sobra um elétron desemparelhado${x ? ` no ${x.s}` : ''}: a estrutura seria um radical muito reativo. Faça mais uma ligação com esse átomo ou retire um ligante.`;
    else motivo = `Há ${el.diff} elétrons a mais do que as camadas de valência comportam.`;
  }
  // nome
  let nome = null, f = formula(simbolos, Q);
  if (conhecida && (conhecida.ion || 0) === Q) { nome = conhecida.nome; f = conhecida.f; }
  else if (Q !== 0 || (estado === 'completa' && ids.length > 1)) {
    const io = IONS[chaveIon(simbolos, Q)];
    if (io) { nome = `íon ${io[0]}`; f = io[1]; }
  }
  if (!nome && ids.length === 1) {
    const a = at[0], s = simbolos[0];
    if (a.carga < 0 && ANIONS[s]) nome = `íon ${ANIONS[s]}`;
    else if (a.carga > 0) nome = `íon ${nomeEl(s)}${cargasIon(a.z).length > 1 ? `(${ROMANO[a.carga]})` : ''}`;
    else nome = `átomo de ${nomeEl(s)}`;
  }
  if (!nome && estado === 'completa' && Q === 0) {
    if (cont.size === 1) nome = `${byZ(at[0].z).name} (${f})`;
    else nome = nomeBinario(cont);
  }
  // números de oxidação: os elétrons de cada ligação vão para o átomo mais eletronegativo, e os elétrons não
  // ligantes preenchem primeiro as camadas dos átomos mais eletronegativos (vale também para radicais)
  const nox = numerosOxidacao(b, at, el);
  return {
    ids, simbolos, formula: f, nome, conhecida, estado, motivo, carga: Q, massa: m, eletrons: el, nox,
    ligacoes: ligs, nLig: ligs.length, nPi: ligs.reduce((t, l) => t + l.ordem - 1, 0),
    pares: [...el.info.values()].reduce((t, x) => t + (el.fechada || ids.length > 1 ? x.L : 0), 0),
    assinatura: ass
  };
}

function numerosOxidacao(b, at, el) {
  const nox = new Map();
  const ids = new Set(at.map((a) => a.id));
  if (new Set(at.map((a) => a.z)).size === 1 && at.length > 1) { for (const a of at) nox.set(a.id, a.carga); return nox; }
  if (!el.fechada && el.diff < 0 && !el.radical) { for (const a of at) nox.set(a.id, null); return nox; }
  const nb = new Map(at.map((a) => [a.id, 0]));
  let resto = el.lone;
  const ord = [...at].sort((p, q) => (en(q.z) ?? 0) - (en(p.z) ?? 0));
  if (el.fechada) for (const a of at) { const x = el.info.get(a.id); nb.set(a.id, 2 * x.L); resto -= 2 * x.L; }
  else for (const a of ord) { const x = el.info.get(a.id); const k = Math.min(x.need, Math.max(0, resto)); nb.set(a.id, k); resto -= k; }
  if (resto > 0) for (const a of ord) { const x = el.info.get(a.id); const k = Math.min(resto, Math.max(0, x.own - nb.get(a.id))); nb.set(a.id, nb.get(a.id) + k); resto -= k; if (!resto) break; }
  for (const a of at) {
    let e = nb.get(a.id);
    for (const v of b.vizinhos(a.id, 'covalente')) {
      if (!ids.has(v.id)) continue;
      const ea = en(a.z) ?? 0, eb = en(b.atomo(v.id).z) ?? 0;
      e += ea > eb ? 2 * v.lig.ordem : ea === eb ? v.lig.ordem : 0;
    }
    nox.set(a.id, valenciaLewis(a.z) - e);
  }
  return nox;
}

/* ---------- estruturas (tudo o que está conectado: moléculas, conjuntos iônicos, metais, cristais) ---------- */
export function analisarBancada(b) {
  const us = unidades(b).map((ids) => analisarUnidade(b, ids));
  const porAtomo = new Map();
  us.forEach((u, i) => u.ids.forEach((id) => porAtomo.set(id, i)));
  const estruturas = b.componentes().map((ids) => {
    const set = new Set(ids);
    const uidx = [...new Set(ids.map((id) => porAtomo.get(id)))];
    const un = uidx.map((i) => us[i]);
    const grupo = ids.map((id) => b.atomo(id).grupo).find((g) => g != null);
    const g = grupo != null ? b.grupos.get(grupo) : null;
    const temIonica = [...b.ligacoes.values()].some((l) => l.tipo === 'ionica' && set.has(l.a));
    let tipo;
    if (g?.tipo === 'metal') tipo = 'metal';
    else if (g?.tipo === 'cristal') tipo = 'cristal';
    else if (temIonica) tipo = 'ionico';
    else if (un.length === 1 && ids.length === 1) tipo = un[0].estado === 'ion' ? 'ion' : 'atomo';
    else tipo = 'molecula';
    const e = { ids, tipo, unidades: un, grupo: g, massa: ids.reduce((t, id) => t + massa(b.atomo(id).z), 0) };
    if (tipo === 'ionico' || tipo === 'cristal') Object.assign(e, analisarIonico(b, un));
    if (tipo === 'molecula') Object.assign(e, { formula: un[0].formula, nome: un[0].nome, estado: un[0].estado });
    return e;
  });
  return { unidades: us, estruturas, porAtomo };
}

const mdc = (a, b) => (b ? mdc(b, a % b) : Math.abs(a));
/* composto iônico: íons, proporção, fórmula unitária e nome */
export function analisarIonico(b, un) {
  const ions = un.map((u) => ({ u, q: u.carga }));
  const cat = ions.filter((x) => x.q > 0), an = ions.filter((x) => x.q < 0), neutros = ions.filter((x) => x.q === 0);
  const Q = ions.reduce((t, x) => t + x.q, 0);
  const problemas = [];
  for (const x of cat) {
    if (x.u.ids.length === 1) {
      const z = b.atomo(x.u.ids[0]).z;
      const ok = cargasIon(z);
      if (!ok.includes(x.q)) problemas.push(`${byZ(z).symbol}${supCarga(x.q)} não é um íon estável: o ${byZ(z).name.toLowerCase()} forma ${ok.map((q) => byZ(z).symbol + supCarga(q)).join(' ou ')}. ${x.q < Math.max(...ok) ? 'Ligue mais um ânion para ele ceder os elétrons que faltam.' : ''}`);
    } else if (x.u.estado !== 'completa') problemas.push(`O cátion ${x.u.formula} não está completo. ${x.u.motivo}`);
  }
  for (const x of an) {
    if (x.u.ids.length === 1) {
      const z = b.atomo(x.u.ids[0]).z;
      if (cargaAnion(z) !== x.q) problemas.push(`O ${byZ(z).name.toLowerCase()} ainda pode receber ${x.q - cargaAnion(z)} ${x.q - cargaAnion(z) === 1 ? 'elétron' : 'elétrons'} (forma ${byZ(z).symbol}${supCarga(cargaAnion(z))}).`);
    } else if (x.u.estado !== 'completa') problemas.push(`O ânion ${x.u.formula} não está completo. ${x.u.motivo}`);
  }
  for (const x of neutros) if (x.u.ids.length === 1) problemas.push(`O ${x.u.simbolos[0]} ainda não participa de nenhuma transferência de elétrons.`);
  if (Q !== 0 && !problemas.length) problemas.push(`A carga total é ${Q > 0 ? '+' : '−'}${Math.abs(Q)}: falta${Math.abs(Q) > 1 ? 'm' : ''} ${Q > 0 ? 'ânions' : 'cátions'} para neutralizar.`);
  // tipos de íon e proporção
  const tipos = new Map();
  for (const x of ions) {
    if (!x.q) continue;
    const k = x.u.formula;
    if (!tipos.has(k)) tipos.set(k, { formula: k, q: x.q, n: 0, u: x.u });
    tipos.get(k).n++;
  }
  const lista = [...tipos.values()];
  const g = lista.reduce((t, x) => mdc(t, x.n), 0) || 1;
  const cations = lista.filter((x) => x.q > 0), anions = lista.filter((x) => x.q < 0);
  const nuc = (x) => x.formula.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, '');
  const parte = (x) => { const k = x.n / g; const s = nuc(x); return k === 1 ? s : (x.u.ids.length > 1 ? `(${s})${sub(k)}` : s + sub(k)); };
  const completo = !problemas.length && Q === 0 && cations.length > 0 && anions.length > 0;
  const formulaU = completo ? [...cations, ...anions].map(parte).join('') : null;
  let nome = null;
  if (completo && cations.length === 1 && anions.length === 1) {
    const c = cations[0], a = anions[0];
    const nomeIon = (x, neg) => {
      if (x.u.ids.length === 1) {
        const z = b.atomo(x.u.ids[0]).z, s = byZ(z).symbol;
        if (neg) return ANIONS[s];
        return byZ(z).name.toLowerCase() + (cargasIon(z).length > 1 ? `(${ROMANO[x.q]})` : '');
      }
      const io = IONS[chaveIon(x.u.simbolos, x.q)];
      return io ? io[0] : null;
    };
    const na = nomeIon(a, true), nc = nomeIon(c, false);
    if (na && nc) nome = `${na} de ${nc}`;
  }
  return { ions: lista, carga: Q, problemas, completo, formula: formulaU, nome, proporcao: completo ? [...cations, ...anions].map((x) => x.n / g) : null };
}

/* capacidade de cada átomo para ceder (+) ou receber (−) elétrons numa ligação iônica */
export function capacidadeIonica(b, id, an = null) {
  const a = b.atomo(id);
  if (!a) return { ceder: 0, receber: 0 };
  const z = a.z, s = byZ(z).symbol;
  const viz = b.vizinhos(id, 'covalente');
  if (ehMetal(z) || (valencia(z)?.metal && !viz.length)) {
    if (viz.length || a.grupo != null) return { ceder: 0, receber: 0 };
    const qs = cargasIon(z);
    if (!qs.length) return { ceder: 0, receber: 0 };
    const alvo = a.ionAlvo ?? cargaIonPadrao(z);
    return { ceder: Math.max(0, Math.max(alvo, a.carga) - a.carga), receber: 0, alvo, opcoes: qs };
  }
  const A = an || analisarBancada(b);
  const u = A.unidades[A.porAtomo.get(id)];
  const x = u.eletrons.info.get(id);
  if (u.ids.length === 1) {
    const qa = cargaAnion(z);
    if (qa == null) return { ceder: 0, receber: 0 };
    return { ceder: 0, receber: Math.max(0, a.carga - qa) };
  }
  if (u.eletrons.diff < 0 && x.d > 0) return { ceder: 0, receber: Math.min(x.d, -u.eletrons.diff) };
  if (u.eletrons.diff > 0 && x.d < 0) return { ceder: Math.min(-x.d, u.eletrons.diff), receber: 0 };
  if (u.eletrons.fechada && a.carga > 0) return { ceder: 0, receber: 0 };
  return { ceder: 0, receber: 0, s };
}
