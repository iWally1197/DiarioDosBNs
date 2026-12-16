/* Diário dos BNs — Reações Químicas 3D: leitor de fórmulas químicas (sem desenho).
   Aceita índices (H2O ou H₂O), parênteses e colchetes aninhados (Al2(SO4)3, K4[Fe(CN)6]) e hidratos
   (CuSO4·5H2O, também com "." ou "*"). Os símbolos são lidos com maiúsculas e minúsculas exatas:
   "Co" é cobalto e "CO" é carbono + oxigênio, então uma fórmula escrita toda em minúsculas nunca é
   interpretada em silêncio — o leitor recusa e sugere a escrita mais provável.
   Massas atômicas: valores-padrão da IUPAC/CIAAW da Tabela Periódica 3D do site (uma só fonte). */
import { bySymbol, massa } from '../../laboratorio-quimica-construcao-molecular/quimica/dados.js?v=construcao-20261215-7';

const SUBS = '₀₁₂₃₄₅₆₇₈₉';
const HIDRATO = /[·•*.]/;
const existe = (s) => { const e = bySymbol.get(s.toLowerCase()); return e && e.symbol === s ? e : null; };

/* contagem → texto: índices como subscritos */
export const subscrito = (t) => String(t).replace(/[0-9]/g, (d) => SUBS[+d]);
export function formatar(x) {
  if (typeof x === 'string') return subscrito(x.replace(/[₀-₉]/g, (c) => SUBS.indexOf(c)).replace(/[.*•]/g, '·'));
  return subscrito(textoContagem(x));
}
/* texto canônico de uma contagem (sistema de Hill: C, H e o resto em ordem alfabética; sem C, tudo alfabético) */
export function textoContagem(cont) {
  const els = [...cont.keys()];
  const ord = cont.has('C') ? ['C', 'H', ...els.filter((e) => e !== 'C' && e !== 'H').sort()] : els.sort();
  return ord.filter((e) => cont.has(e)).map((e) => e + (cont.get(e) > 1 ? cont.get(e) : '')).join('');
}
export function somar(alvo, cont, k = 1) { for (const [e, n] of cont) alvo.set(e, (alvo.get(e) || 0) + n * k); return alvo; }
export function massaMolar(cont) {
  let m = 0;
  for (const [s, n] of cont) m += massa(existe(s).z) * n;
  return m;
}

class ErroFormula extends Error { constructor(msg, pos) { super(msg); this.pos = pos; } }

function lerGrupo(t, i, fecha) {
  const cont = new Map();
  while (i < t.length) {
    const c = t[i];
    if (c === '(' || c === '[') {
      const [sub, j] = lerGrupo(t, i + 1, c === '(' ? ')' : ']');
      const [n, k] = lerIndice(t, j);
      somar(cont, sub, n);
      i = k;
    } else if (c === ')' || c === ']') {
      if (c !== fecha) throw new ErroFormula(fecha ? `Parêntese ou colchete trocado: esperava “${fecha}”.` : 'Há um parêntese ou colchete fechando sem ter sido aberto.', i);
      return [cont, i + 1];
    } else if (/[A-Z]/.test(c)) {
      let s = c;
      if (/[a-z]/.test(t[i + 1] || '')) s += t[i + 1];
      if (s.length === 2 && !existe(s) && existe(c)) s = c; // "Cl" existe; "Hg"…; se "Xy" não existe mas "X" sim
      if (!existe(s)) throw new ErroFormula(`“${s}” não é símbolo de nenhum elemento (elemento inexistente).`, i);
      const [n, k] = lerIndice(t, i + s.length);
      cont.set(s, (cont.get(s) || 0) + n);
      i = k;
    } else if (/[a-z]/.test(c)) {
      throw new ErroFormula('Símbolos de elementos começam com letra maiúscula (C, Cl, Na…).', i);
    } else if (/[0-9]/.test(c)) {
      throw new ErroFormula(i === 0 ? 'Um número no início é coeficiente, não parte da fórmula: digite só a substância (os coeficientes vêm no balanceamento).' : 'Índice fora de lugar.', i);
    } else throw new ErroFormula(`O caractere “${c}” não faz parte de uma fórmula química.`, i);
  }
  if (fecha) throw new ErroFormula(`Falta fechar um parêntese ou colchete (“${fecha}”).`, t.length);
  return [cont, i];
}
function lerIndice(t, i) {
  let j = i;
  while (/[0-9]/.test(t[j] || '')) j++;
  if (j === i) return [1, i];
  const n = Number(t.slice(i, j));
  if (n < 1) throw new ErroFormula('O índice precisa ser um número inteiro maior que zero.', i);
  return [n, j];
}

/* parte do hidrato: "5H2O" → 5 × H2O */
function lerParte(t, base) {
  const m = t.match(/^([0-9]+)?(.*)$/);
  const k = m[1] ? Number(m[1]) : 1;
  if (k < 1) throw new ErroFormula('O número de moléculas de água precisa ser maior que zero.', base);
  try { const [c] = lerGrupo(m[2], 0, null); return [c, k]; } catch (e) { e.pos += base + (m[1] ? m[1].length : 0); throw e; }
}

/* sugestão para fórmulas escritas sem maiúsculas: divide em símbolos válidos, preferindo os elementos comuns */
const COMUNS = new Set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Mn Fe Cu Zn Br Ag I Ba Pb Sn Hg Au Ni Cr'.split(' '));
function sugerir(t) {
  const s = t.replace(/[·•*.]/g, '·');
  const melhores = [];
  const rec = (i, acc, raros, n) => {
    if (i >= s.length) { melhores.push({ txt: acc, raros, n }); return; }
    const c = s[i];
    if (/[0-9()[\]·]/.test(c)) return rec(i + 1, acc + c, raros, n);
    if (!/[a-zA-Z]/.test(c)) return;
    for (const L of [1, 2]) {
      const p = s.slice(i, i + L);
      if (p.length < L || !/^[a-zA-Z]+$/.test(p)) continue;
      const sym = p[0].toUpperCase() + p.slice(1).toLowerCase();
      if (existe(sym)) rec(i + L, acc + sym, raros + (COMUNS.has(sym) ? 0 : 1), n + 1);
    }
  };
  rec(0, '', 0, 0);
  melhores.sort((a, b) => a.raros - b.raros || a.n - b.n);
  return melhores.length ? formatar(melhores[0].txt) : null;
}

/* lerFormula(texto) → { ok, contagem, normal, bonita } ou { ok:false, erro, posicao, sugestao? } */
export function lerFormula(texto) {
  const bruto = String(texto ?? '').trim().replace(/[₀-₉]/g, (c) => SUBS.indexOf(c)).replace(/\s+/g, '');
  if (!bruto) return { ok: false, erro: 'Digite uma fórmula química, por exemplo H₂O ou CO₂.', posicao: 0 };
  try {
    const partes = bruto.split(HIDRATO);
    const cont = new Map();
    let base = 0;
    partes.forEach((p, idx) => {
      if (!p) throw new ErroFormula('Parte vazia na fórmula do hidrato.', base);
      if (idx === 0 && /^[0-9]/.test(p)) throw new ErroFormula('Um número no início é coeficiente, não parte da fórmula: digite só a substância (os coeficientes vêm no balanceamento).', 0);
      const [c, k] = lerParte(p, base);
      somar(cont, c, k);
      base += p.length + 1;
    });
    const normal = partes.join('·');
    return { ok: true, contagem: cont, normal, bonita: formatar(normal) };
  } catch (e) {
    if (!(e instanceof ErroFormula)) throw e;
    const r = { ok: false, erro: e.message, posicao: e.pos };
    if (/[a-z]/.test(bruto[0]) || /maiúscula|inexistente/.test(e.message)) {
      const s = sugerir(bruto);
      if (s && s !== formatar(bruto)) r.sugestao = s;
    }
    return r;
  }
}
