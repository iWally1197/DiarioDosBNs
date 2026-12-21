/* Diário dos BNs — motor da busca geral (sem dependências).
   O índice (indice-busca.json) é gerado por ferramentas/navegacao.mjs a partir do mapa do site, dos 480 tópicos
   da Biblioteca de Física, dos assuntos com animações, dos 118 elementos e das moléculas da Construção molecular.
   Os laboratórios de Física entram na hora, só os publicados (a mesma regra do catálogo). */
export const CATEGORIAS = [
  { id: 'pagina', nome: 'Páginas' },
  { id: 'laboratorio', nome: 'Laboratórios' },
  { id: 'assunto', nome: 'Assuntos com animações' },
  { id: 'topico', nome: 'Biblioteca de Física' },
  { id: 'elemento', nome: 'Elementos químicos' },
  { id: 'molecula', nome: 'Moléculas e compostos' },
  { id: 'conta', nome: 'Conta' }
];
const PESO = { pagina: 1.25, laboratorio: 1.3, assunto: 1.05, topico: 0.72, elemento: 0.9, molecula: 0.9, conta: 0.6 };
const SUB = '₀₁₂₃₄₅₆₇₈₉', SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const dobrar = (t) => String(t || '')
  .replace(/[₀-₉]/g, (c) => SUB.indexOf(c)).replace(/[⁰-⁹]/g, (c) => SUP.indexOf(c))
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9.+\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
const palavras = (t) => t.split(/[ .\-]+/).filter(Boolean);
const raiz = (w) => (w.length > 4 ? w.replace(/(oes|aes|ais|eis|res|es|s)$/, (m) => (m === 'oes' || m === 'aes' ? 'ao' : m === 'ais' ? 'al' : m === 'eis' ? 'el' : m === 'res' ? 'r' : '')) : w);
function distancia1(a, b) { // verdadeiro se a e b diferem por no máximo uma edição
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++d > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return d + (a.length - i) + (b.length - j) <= 1;
}

let base = null, carregando = null;
const extras = [];
function preparar(x) {
  const ft = dobrar(x.t), fk = dobrar(x.k), fd = dobrar(x.d);
  return { ...x, ft, fk, fd, pt: palavras(ft), pk: palavras(fk), rt: palavras(ft).map(raiz) };
}
export function carregarIndice(url = '/navegacao/indice-busca.json?v=nav-20261220-1') {
  if (base) return Promise.resolve(base);
  if (!carregando) carregando = fetch(url).then((r) => { if (!r.ok) throw new Error('índice indisponível'); return r.json(); }).then((lista) => { base = lista.filter((x) => !ocultos.has(caminho(x.u))).map(preparar).concat(extras.map(preparar)); return base; });
  return carregando;
}
/* acrescenta entradas calculadas no navegador (ex.: laboratórios de Física publicados) */
export function acrescentar(lista) {
  const novas = lista.filter((x) => !(base || []).some((y) => y.u === x.u) && !extras.some((y) => y.u === x.u));
  extras.push(...novas);
  if (base) base.push(...novas.map(preparar));
}
export const indiceCarregado = () => !!base;
/* tira do índice endereços que não devem aparecer (ex.: laboratórios de Química fora do ar no painel) */
const ocultos = new Set();
const caminho = (u) => String(u || '').replace(/[?#].*$/, '');
export function ocultar(urls) {
  for (const u of urls) ocultos.add(caminho(u));
  const fica = (x) => !ocultos.has(caminho(x.u));
  extras.splice(0, extras.length, ...extras.filter(fica));
  if (base) base.splice(0, base.length, ...base.filter(fica));
}

function pontuar(x, tokens, qf, aproximado) {
  let s = 0;
  for (const tk of tokens) {
    let melhor = 0;
    const r = raiz(tk);
    if (x.pt.some((w) => w === tk)) melhor = 34;
    else if (x.pt.some((w) => w.startsWith(tk))) melhor = 28;
    else if (x.rt.some((w) => w === r || (r.length > 3 && w.startsWith(r)))) melhor = 24;
    else if (tk.length > 3 && x.ft.includes(tk)) melhor = 16;
    else if (x.pk.some((w) => w === tk)) melhor = 14;
    else if (x.pk.some((w) => w.startsWith(tk) || (r.length > 3 && w.startsWith(r)))) melhor = 11;
    else if (tk.length > 3 && x.fk.includes(tk)) melhor = 8;
    else if (tk.length > 3 && x.c !== 'elemento' && x.c !== 'molecula' && x.c !== 'topico' && x.fd.includes(tk)) melhor = 4;
    else if (aproximado && tk.length >= 4 && (x.pt.some((w) => distancia1(w, tk)) || x.pk.some((w) => distancia1(w, tk)))) melhor = 9;
    if (!melhor) return 0;
    s += melhor;
  }
  if (x.ft === qf) s += 70;
  else if (x.ft.startsWith(qf)) s += 30;
  // símbolo químico exato (ex.: "Fe", "Na") e fórmula exata (ex.: "H2O")
  if (x.c === 'elemento' && x.pk[0] === qf) s += 80;
  if (x.c === 'molecula' && x.pk.includes(qf)) s += 60;
  return s * (PESO[x.c] || 1);
}
/* resultados ordenados; cada um com a categoria */
export function buscar(q, { limite = 200 } = {}) {
  if (!base) return [];
  const qf = dobrar(q);
  if (!qf) return [];
  const tokens = palavras(qf).filter((t) => t.length >= (palavras(qf).length > 1 ? 1 : 1));
  if (qf.length < 2) return base.filter((x) => x.c === 'elemento' && x.pk[0] === qf).map((x) => ({ ...x, s: 100 }));
  let r = [];
  for (const x of base) { const s = pontuar(x, tokens, qf, false); if (s > 0) r.push({ x, s }); }
  if (!r.length) for (const x of base) { const s = pontuar(x, tokens, qf, true); if (s > 0) r.push({ x, s }); }
  r.sort((a, b) => b.s - a.s || a.x.t.localeCompare(b.x.t, 'pt-BR'));
  return r.slice(0, limite).map(({ x, s }) => ({ ...x, s }));
}
export function agrupar(resultados, porCategoria = Infinity) {
  const grupos = [];
  for (const c of CATEGORIAS) {
    const itens = resultados.filter((r) => r.c === c.id);
    if (itens.length) grupos.push({ ...c, total: itens.length, itens: itens.slice(0, porCategoria), melhor: itens[0].s });
  }
  return grupos.sort((a, b) => b.melhor - a.melhor);
}
/* ações que sempre ajudam: procurar o termo nas questões e na biblioteca */
export function acoes(q) {
  const t = String(q || '').trim();
  if (t.length < 3) return [];
  return [
    { t: `Procurar “${t}” nas Questões de Física`, u: `/questoes/?q=${encodeURIComponent(t)}`, c: 'acao', d: 'Filtra o banco de questões de vestibular pelo termo.', i: 'questao', a: 'aprender' },
    { t: `Procurar “${t}” na Biblioteca de Física`, u: `/biblioteca-fisica/?busca=${encodeURIComponent(t)}`, c: 'acao', d: 'Filtra os 480 tópicos pelo termo.', i: 'livro', a: 'aprender' }
  ];
}
