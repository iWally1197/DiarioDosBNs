/* Diário dos BNs — Reações Químicas 3D: balanceamento de equações (sem desenho).
   Método algébrico: cada elemento dá uma equação linear (átomos nos reagentes = átomos nos produtos).
   A matriz elementos × substâncias é escalonada com frações exatas (BigInt, sem arredondamento) e o
   espaço nulo dá os coeficientes. Só há balanceamento único quando o espaço nulo tem dimensão 1 e todos
   os coeficientes têm o mesmo sinal; então eles são reduzidos aos menores inteiros positivos.
   Os índices das fórmulas nunca mudam: só os coeficientes. */
import { bySymbol } from '../../laboratorio-quimica-construcao-molecular/quimica/dados.js?v=construcao-20261218-1';

const nomeEl = (s) => (bySymbol.get(s.toLowerCase())?.name || s).toLowerCase();
const LETRAS = 'abcdefghijklmnopqrstuvwxyz';

/* ---------- frações exatas ---------- */
const abs = (x) => (x < 0n ? -x : x);
const gcd = (a, b) => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; };
const fr = (n, d = 1n) => { if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d) || 1n; return { n: n / g, d: d / g }; };
const sub = (a, b) => fr(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a, b) => fr(a.n * b.n, a.d * b.d);
const div = (a, b) => fr(a.n * b.d, a.d * b.n);
const zero = (a) => a.n === 0n;

function elementos(reag, prod) {
  const els = [];
  for (const c of [...reag, ...prod]) for (const e of c.keys()) if (!els.includes(e)) els.push(e);
  return els;
}

/* forma escalonada reduzida; devolve as colunas pivô */
function rref(M) {
  const rows = M.length, cols = M[0].length, piv = [];
  let r = 0;
  for (let c = 0; c < cols && r < rows; c++) {
    let k = r;
    while (k < rows && zero(M[k][c])) k++;
    if (k === rows) continue;
    [M[r], M[k]] = [M[k], M[r]];
    const p = M[r][c];
    M[r] = M[r].map((x) => div(x, p));
    for (let i = 0; i < rows; i++) if (i !== r && !zero(M[i][c])) { const f = M[i][c]; M[i] = M[i].map((x, j) => sub(x, mul(f, M[r][j]))); }
    piv.push(c);
    r++;
  }
  return piv;
}

/* balancear(reagentes, produtos) — contagens (Map símbolo → n) → { ok, coefs | motivo, passos } */
export function balancear(reag, prod) {
  const els = elementos(reag, prod);
  const n = reag.length + prod.length;
  const esp = [...reag, ...prod];
  if (!reag.length || !prod.length) return { ok: false, motivo: 'A equação precisa de reagentes e de produtos.', passos: [] };
  const chave = (c) => [...c].sort().map(([e, k]) => e + k).join('');
  const repetida = reag.find((c) => prod.some((d) => chave(d) === chave(c)));
  if (repetida) return { ok: false, motivo: 'A mesma substância aparece nos reagentes e nos produtos: assim não há transformação para balancear.', passos: [] };
  for (const e of els) {
    const r = reag.some((c) => c.has(e)), p = prod.some((c) => c.has(e));
    if (r !== p) return { ok: false, motivo: `O ${nomeEl(e)} só aparece ${r ? 'nos reagentes' : 'nos produtos'}: nenhum conjunto de coeficientes iguala os dois lados. A equação está incompleta ou errada.`, passos: [] };
  }
  const M = els.map((e) => esp.map((c, j) => fr(BigInt((c.get(e) || 0) * (j < reag.length ? 1 : -1)))));
  const piv = rref(M);
  const livres = [...Array(n).keys()].filter((j) => !piv.includes(j));
  const letras = esp.map((_, j) => LETRAS[j]);
  const sistema = els.map((e) => `${e}: ${termo(reag, e, letras, 0)} = ${termo(prod, e, letras, reag.length)}`);
  const passos = [`Coeficientes desconhecidos: ${letras.join(', ')} (um para cada substância, na ordem da equação).`, `Uma equação por elemento — átomos nos reagentes = átomos nos produtos: ${sistema.join(' · ')}.`];
  if (livres.length === 0) return { ok: false, motivo: 'O sistema só tem a solução em que todos os coeficientes são zero: a equação não pode ser balanceada.', passos };
  if (livres.length > 1) return { ok: false, motivo: 'Existe mais de uma combinação independente de coeficientes (a equação mistura reações diferentes). O balanceamento não é único; separe as reações.', passos };
  const f = livres[0];
  const x = Array(n).fill(null);
  x[f] = fr(1n);
  piv.forEach((c, i) => { x[c] = fr(-M[i][f].n, M[i][f].d); });
  let L = 1n;
  for (const v of x) L = (L * v.d) / gcd(L, v.d);
  let ints = x.map((v) => (v.n * L) / v.d);
  let g = 0n;
  for (const v of ints) g = gcd(g, v);
  ints = ints.map((v) => v / g);
  if (ints.every((v) => v < 0n)) ints = ints.map((v) => -v);
  if (ints.some((v) => v <= 0n)) return { ok: false, motivo: 'A única solução matemática tem coeficientes zero ou negativos: as substâncias estão no lado errado ou a reação não existe como escrita.', passos };
  const coefs = ints.map(Number);
  passos.push(`Resolvendo o sistema por escalonamento (frações exatas) e fixando ${letras[f]} = 1, obtêm-se ${letras.map((l, j) => `${l} = ${fmt(x[j])}`).join(', ')}.`);
  passos.push(`Multiplicando tudo pelo menor número que elimina as frações e dividindo pelo máximo divisor comum: ${letras.map((l, j) => `${l} = ${coefs[j]}`).join(', ')} — os menores inteiros positivos.`);
  return { ok: true, coefs, passos };
}
const fmt = (v) => (v.d === 1n ? String(v.n) : `${v.n}/${v.d}`);
function termo(lst, e, letras, off) {
  const t = lst.map((c, j) => (c.has(e) ? `${c.get(e) > 1 ? c.get(e) : ''}${letras[j + off]}` : null)).filter(Boolean);
  return t.join(' + ');
}

/* contarLados(reag, prod, coefs) → [{ el, nome, r, p, ok }] */
export function contarLados(reag, prod, coefs) {
  return elementos(reag, prod).map((e) => {
    const r = reag.reduce((s, c, j) => s + (c.get(e) || 0) * coefs[j], 0);
    const p = prod.reduce((s, c, j) => s + (c.get(e) || 0) * coefs[reag.length + j], 0);
    return { el: e, nome: nomeEl(e), r, p, ok: r === p };
  });
}

/* verificar(reag, prod, coefs, nomes) — confere o balanceamento do aluno sem revelar a resposta */
export function verificar(reag, prod, coefs, nomes = []) {
  const n = reag.length + prod.length;
  if (coefs.length !== n || coefs.some((c) => !Number.isInteger(c) || c < 1)) {
    const k = coefs.findIndex((c) => !Number.isInteger(c) || c < 1);
    return { ok: false, erro: `Os coeficientes precisam ser números inteiros maiores que zero${k >= 0 && nomes[k] ? ` (confira o de ${nomes[k]})` : ''}. O coeficiente 1 pode ficar subentendido, mas não pode ser 0, negativo ou decimal.`, linhas: [], dicas: [] };
  }
  const linhas = contarLados(reag, prod, coefs);
  const ruins = linhas.filter((l) => !l.ok);
  if (!ruins.length) {
    let g = 0;
    const mdc = (a, b) => (b ? mdc(b, a % b) : a);
    for (const c of coefs) g = mdc(g, c);
    return { ok: true, linhas, dicas: [], simplificavel: g > 1 ? g : 0 };
  }
  const dicas = [];
  for (const l of ruins) dicas.push(`A quantidade de ${l.nome} ainda está diferente nos dois lados (${l.r} nos reagentes, ${l.p} nos produtos).`);
  for (const l of linhas.filter((x) => x.ok)) dicas.push(`O ${l.nome} já está balanceado.`);
  // dica dirigida: a substância do lado com menos átomos do primeiro elemento desequilibrado (preferindo a que tem menos elementos)
  const l = ruins[0];
  const lado = l.r < l.p ? 0 : 1;
  const cands = (lado === 0 ? reag : prod).map((c, j) => ({ c, j: j + (lado === 0 ? 0 : reag.length) })).filter((x) => x.c.has(l.el)).sort((a, b) => a.c.size - b.c.size);
  if (cands.length && nomes[cands[0].j]) dicas.push(`Verifique o coeficiente de ${nomes[cands[0].j]}: ${lado === 0 ? 'os reagentes' : 'os produtos'} ainda têm menos ${l.nome}.`);
  if (ruins.length < linhas.length) dicas.push('Ao mudar um coeficiente, confira de novo os elementos que já estavam certos: a mesma substância pode ter vários elementos.');
  return { ok: false, linhas, dicas };
}
