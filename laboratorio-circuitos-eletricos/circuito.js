/* Diário dos BNs — Laboratório de circuitos elétricos: modelo físico (sem DOM).

   O que é simulado: circuitos de corrente contínua com fontes reais, resistores, lâmpadas, LEDs, motor,
   campainha, capacitor, interruptor, fusível e medidores, com qualquer número de nós e malhas.
   Método: análise nodal. Cada componente vira uma condutância G com uma fonte de corrente J em paralelo
   (equivalente de Norton), I = G·(V0 − V1) + J, com I do terminal 0 para o terminal 1 por dentro do
   componente. A lei dos nós de Kirchhoff em cada nó dá o sistema linear G·V = −J. LEDs (não lineares) são
   resolvidos por Newton–Raphson; capacitor e motor, por Euler implícito com passo fixo.

   Hipóteses (também estão na página, em "O que o modelo simplifica"):
   - fios sem resistência; a corrente em cada fio sai da lei dos nós (fios de um mesmo nó dividem a corrente
     como se fossem iguais);
   - resistor, lâmpada e campainha ôhmicos, com resistência constante (o filamento não aquece no modelo);
   - LED pela equação de Shockley, I = Is·(e^(V/nVt) − 1), com n = 2 e Is ajustada para a tensão típica da cor a 20 mA;
   - contato de interruptor fechado 1 mΩ, fusível 10 mΩ, amperímetro 10 mΩ, voltímetro 10 MΩ;
   - fusível abre pela integral de (I/In)² − 1 no tempo (quanto maior o excesso, mais rápido). */

export const K = Object.freeze({
  nVt: 2 * 0.025852,     // V: n = 2 e Vt = kT/q a 300 K
  Inominal: 0.02,        // A: corrente em que a tensão típica do LED é definida
  Gfuga: 1e-9,           // S: fuga do LED (valor pequeno que mantém o sistema determinado)
  Rcontato: 1e-3,        // Ω
  Rfusivel: 1e-2,        // Ω
  Ramp: 1e-2,            // Ω
  Rvolt: 1e7,            // Ω
  calorFusivel: 0.1,     // s: limite da integral de (I/In)² − 1
  passo: 1 / 240         // s
});

export const FONTES = new Set(['pilha', 'bateria', 'fonte']);
export const CARGAS = new Set(['lampada', 'resistor', 'potenciometro', 'led', 'motor', 'campainha', 'capacitor', 'caixa']);
export const OHMICOS = new Set(['lampada', 'resistor', 'potenciometro', 'campainha', 'caixa']);
export const numTerminais = (tipo) => (tipo === 'no' ? 1 : 2);
const chave = (id, t) => `${id}:${t}`;

/* ---------- álgebra ---------- */
class Uniao {
  constructor() { this.p = new Map(); }
  achar(x) {
    if (!this.p.has(x)) this.p.set(x, x);
    let r = x;
    while (this.p.get(r) !== r) r = this.p.get(r);
    while (this.p.get(x) !== r) { const y = this.p.get(x); this.p.set(x, r); x = y; }
    return r;
  }
  unir(a, b) { this.p.set(this.achar(a), this.achar(b)); }
}

/* eliminação de Gauss com pivô parcial e um passo de refinamento; linha sem pivô → incógnita 0 */
export function sistema(A, b) {
  const n = b.length, M = A.map((l) => Float64Array.from(l)), ordem = [], fator = [];
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let l = c + 1; l < n; l++) if (Math.abs(M[l][c]) > Math.abs(M[p][c])) p = l;
    ordem.push(p);
    if (p !== c) [M[p], M[c]] = [M[c], M[p]];
    const f = new Float64Array(n);
    if (Math.abs(M[c][c]) > 1e-18) for (let l = c + 1; l < n; l++) {
      const k = M[l][c] / M[c][c];
      f[l] = k;
      if (k) for (let j = c; j < n; j++) M[l][j] -= k * M[c][j];
    }
    fator.push(f);
  }
  const subst = (v) => {
    const x = Float64Array.from(v);
    for (let c = 0; c < n; c++) {
      const p = ordem[c];
      if (p !== c) { const t = x[p]; x[p] = x[c]; x[c] = t; }
      for (let l = c + 1; l < n; l++) x[l] -= fator[c][l] * x[c];
    }
    for (let l = n - 1; l >= 0; l--) {
      let s = x[l];
      for (let j = l + 1; j < n; j++) s -= M[l][j] * x[j];
      x[l] = Math.abs(M[l][l]) > 1e-18 ? s / M[l][l] : 0;
    }
    return x;
  };
  const x = subst(b);
  const r = Float64Array.from(b, (v, i) => { let s = v; for (let j = 0; j < n; j++) s -= A[i][j] * x[j]; return s; });
  const d = subst(r);
  for (let i = 0; i < n; i++) x[i] += d[i];
  return x;
}

/* ---------- nós ---------- */
/* terminais ligados por fios formam um nó só; devolve o número do nó de cada terminal */
export function nos(circ) {
  const u = new Uniao(), de = new Map(), indice = new Map();
  for (const c of circ.comps) for (let t = 0; t < numTerminais(c.tipo); t++) u.achar(chave(c.id, t));
  for (const f of circ.fios) u.unir(chave(...f.a), chave(...f.b));
  for (const c of circ.comps) for (let t = 0; t < numTerminais(c.tipo); t++) {
    const k = chave(c.id, t), r = u.achar(k);
    if (!indice.has(r)) indice.set(r, indice.size);
    de.set(k, indice.get(r));
  }
  return { de, n: indice.size, no: (id, t) => de.get(chave(id, t)) };
}

/* ---------- componentes ---------- */
export const correnteSaturacao = (vf) => K.Inominal / (Math.exp(vf / K.nVt) - 1);
export const correnteLed = (v, vf) => correnteSaturacao(vf) * (Math.exp(Math.min(v / K.nVt, 200)) - 1) + K.Gfuga * v;
/* resistência ôhmica do componente (null quando não é ôhmico) */
export function resistencia(c) {
  if (!OHMICOS.has(c.tipo)) return null;
  return Math.max(c.props.R, 1e-3);
}
/* { G, J } do componente; "aberto" quando não conduz */
function norton(c, e, op) {
  const p = c.props;
  switch (c.tipo) {
    case 'pilha': case 'bateria': case 'fonte': {
      if (!op.ligada) return null;
      const G = 1 / Math.max(p.r, 1e-3);
      return { G, J: G * p.V * (p.inv ? -1 : 1) };       // polo + no terminal 1 (ou no 0, invertida)
    }
    case 'lampada': case 'resistor': case 'potenciometro': case 'campainha': case 'caixa':
      return { G: 1 / resistencia(c), J: 0 };
    case 'led': {
      const Is = correnteSaturacao(p.Vf), x = Math.exp(Math.min(e.vd / K.nVt, 200));
      const G = Is * x / K.nVt + K.Gfuga, I = Is * (x - 1) + K.Gfuga * e.vd;
      return { G, J: I - G * e.vd };
    }
    case 'capacitor': {
      if (!op.dt) return null;                             // regime permanente: circuito aberto
      const G = p.C / op.dt;
      return { G, J: -G * e.vC };
    }
    case 'motor': {
      if (!op.dt) return { G: 1 / (p.R + (op.estatico ? 0 : p.k * p.k / p.b)), J: 0 };
      const d = p.Jm + p.b * op.dt, G = 1 / (p.R + p.k * p.k * op.dt / d);
      return { G, J: -G * p.k * e.w * p.Jm / d };          // força contraeletromotriz k·ω
    }
    case 'interruptor': return p.fechado ? { G: 1 / K.Rcontato, J: 0 } : null;
    case 'fusivel': return e.queimado ? null : { G: 1 / K.Rfusivel, J: 0 };
    case 'amperimetro': return { G: 1 / K.Ramp, J: 0 };
    case 'voltimetro': return { G: 1 / K.Rvolt, J: 0 };
    case 'multimetro':
      return p.modo === 'A' ? { G: 1 / K.Ramp, J: 0 } : p.modo === 'V' ? { G: 1 / K.Rvolt, J: 0 } : null;
    default: return null;
  }
}
export const estadoInicial = () => ({ vC: 0, w: 0, vd: 0, E: 0, calor: 0, queimado: false });

/* Resolve o circuito num instante.
   op.dt = 0 → regime permanente; op.ligada = false → fontes desconectadas;
   op.injetar = { a, b, I } → corrente de teste entre dois nós (ohmímetro). */
export function resolver(circ, estados = new Map(), { dt = 0, ligada = true, injetar = null, estatico = false } = {}) {
  const N = nos(circ), op = { dt, ligada, estatico };
  const el = circ.comps.filter((c) => c.tipo !== 'no').map((c) => {
    const e = { ...estadoInicial(), ...estados.get(c.id) };
    return { c, e, a: N.no(c.id, 0), b: N.no(c.id, 1) };
  });
  const leds = el.filter((x) => x.c.tipo === 'led');
  const V = new Float64Array(N.n);
  let ok = true, iteracoes = 0;

  // ilhas: conjuntos de nós ligados por componentes que conduzem; cada uma tem a sua referência (0 V)
  for (const x of el) x.m = norton(x.c, x.e, op);
  const ilha = new Uniao();
  for (let i = 0; i < N.n; i++) ilha.achar(i);
  for (const x of el) if (x.m) ilha.unir(x.a, x.b);
  if (injetar) ilha.unir(injetar.a, injetar.b);
  const terra = new Map();
  for (const x of el) if (FONTES.has(x.c.tipo) && x.m) { const r = ilha.achar(x.a); if (!terra.has(r)) terra.set(r, x.c.props.inv ? x.b : x.a); }
  for (let i = 0; i < N.n; i++) { const r = ilha.achar(i); if (!terra.has(r)) terra.set(r, i); }
  const linha = new Array(N.n).fill(-1);
  let n = 0;
  for (let i = 0; i < N.n; i++) if (terra.get(ilha.achar(i)) !== i) linha[i] = n++;

  for (;;) {
    iteracoes++;
    const A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n);
    for (const x of el) {
      if (!x.m || x.a === x.b) continue;
      const { G, J } = x.m, i = linha[x.a], j = linha[x.b];
      if (i >= 0) { A[i][i] += G; b[i] -= J; }
      if (j >= 0) { A[j][j] += G; b[j] += J; }
      if (i >= 0 && j >= 0) { A[i][j] -= G; A[j][i] -= G; }
    }
    if (injetar) {
      if (linha[injetar.a] >= 0) b[linha[injetar.a]] += injetar.I;
      if (linha[injetar.b] >= 0) b[linha[injetar.b]] -= injetar.I;
    }
    const s = sistema(A, b);
    for (let i = 0; i < N.n; i++) V[i] = linha[i] >= 0 ? s[linha[i]] : 0;
    if (!leds.length) break;
    // Newton nos LEDs, com o passo limitado na exponencial (critério do SPICE)
    let maior = 0;
    for (const x of leds) {
      const novo = V[x.a] - V[x.b], velho = x.e.vd, Is = correnteSaturacao(x.c.props.Vf);
      const crit = K.nVt * Math.log(K.nVt / (Math.SQRT2 * Is));
      let v = novo;
      if (novo > crit && Math.abs(novo - velho) > 2 * K.nVt) {
        if (velho > 0) { const arg = 1 + (novo - velho) / K.nVt; v = arg > 0 ? velho + K.nVt * Math.log(arg) : crit; }
        else v = crit;
      }
      maior = Math.max(maior, Math.abs(v - velho), Math.abs(novo - v));
      x.e.vd = v;
      x.m = norton(x.c, x.e, op);
    }
    if (maior < 1e-9) break;
    if (iteracoes >= 300) { ok = false; break; }
  }

  const comp = new Map();
  for (const x of el) {
    const u = V[x.a] - V[x.b], i = x.m ? x.m.G * u + x.m.J : 0;
    comp.set(x.c.id, { u, i, p: u * i, vd: x.e.vd, conduz: Boolean(x.m), a: x.a, b: x.b });
  }
  return { ok, iteracoes, nos: N, V, comp, fio: correntesNosFios(circ, N, comp) };
}

/* Corrente em cada fio (positiva de a para b): dentro de um nó, a lei dos nós em cada terminal, com fios iguais */
function correntesNosFios(circ, N, comp) {
  const saida = new Map(), grupos = new Map();
  for (const f of circ.fios) {
    const g = N.no(...f.a);
    if (!grupos.has(g)) grupos.set(g, []);
    grupos.get(g).push(f);
  }
  for (const fios of grupos.values()) {
    const idx = new Map();
    for (const f of fios) for (const t of [f.a, f.b]) { const k = chave(...t); if (!idx.has(k)) idx.set(k, idx.size); }
    const n = idx.size - 1, A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n);
    for (const [k, i] of idx) {
      if (i >= n) continue;                               // o último terminal é a referência
      const corte = k.lastIndexOf(':'), r = comp.get(k.slice(0, corte));
      if (r) b[i] = k.slice(corte + 1) === '0' ? -r.i : r.i;
    }
    for (const f of fios) {
      const i = idx.get(chave(...f.a)), j = idx.get(chave(...f.b));
      if (i === j) continue;
      if (i < n) A[i][i] += 1;
      if (j < n) A[j][j] += 1;
      if (i < n && j < n) { A[i][j] -= 1; A[j][i] -= 1; }
    }
    const s = sistema(A, b), pot = (i) => (i < n ? s[i] : 0);
    for (const f of fios) saida.set(f.id, pot(idx.get(chave(...f.a))) - pot(idx.get(chave(...f.b))));
  }
  return saida;
}

/* ---------- resistência entre dois terminais (ohmímetro) ---------- */
/* { R } em Ω; { R: Infinity } sem caminho; { erro: 'energizado' } com fonte ligada ou capacitor carregado no mesmo trecho */
export function medirResistencia(circ, estados, id, ligada = true) {
  const N = nos(circ), a = N.no(id, 0), b = N.no(id, 1);
  if (a === b) return { R: 0 };
  const uni = new Uniao();
  for (const c of circ.comps) {
    if (c.tipo === 'no' || c.id === id) continue;
    const e = { ...estadoInicial(), ...estados.get(c.id) };
    if (c.tipo === 'capacitor' || norton(c, e, { dt: 0, ligada })) uni.unir(N.no(c.id, 0), N.no(c.id, 1));
  }
  const trecho = new Set([uni.achar(a), uni.achar(b)]);
  for (const c of circ.comps) {
    if (c.tipo === 'no' || !trecho.has(uni.achar(N.no(c.id, 0)))) continue;
    if (FONTES.has(c.tipo) && ligada && c.props.V > 0) return { erro: 'energizado' };
    if (c.tipo === 'capacitor' && Math.abs(estados.get(c.id)?.vC || 0) > 1e-3) return { erro: 'energizado' };
  }
  if (uni.achar(a) !== uni.achar(b)) return { R: Infinity };
  const I = 1e-4, r = resolver(circ, new Map([...estados].map(([k, e]) => [k, { ...e, vd: 0 }])), { ligada, estatico: true, injetar: { a, b, I } });
  const R = (r.V[a] - r.V[b]) / I;
  return { R: R > 4e7 ? Infinity : R };
}

/* ---------- topologia: série, paralelo e posição dos medidores ---------- */
function classe(c, e, ligadas = true) {
  if (FONTES.has(c.tipo)) return ligadas ? 'fonte' : 'aberto';
  if (CARGAS.has(c.tipo)) return 'carga';
  if (c.tipo === 'interruptor') return c.props.fechado ? 'curto' : 'aberto';
  if (c.tipo === 'fusivel') return e?.queimado ? 'aberto' : 'curto';
  if (c.tipo === 'amperimetro' || (c.tipo === 'multimetro' && c.props.modo === 'A')) return 'curto';
  if (c.tipo === 'voltimetro' || (c.tipo === 'multimetro' && c.props.modo === 'V')) return 'volt';
  return 'aberto';
}
/* arestas do grafo do circuito, com interruptores fechados, fusíveis e amperímetros contraídos */
export function grafo(circ, estados = new Map(), { sem = null, comAbertos = false } = {}) {
  const N = nos(circ), u = new Uniao();
  for (let i = 0; i < N.n; i++) u.achar(i);
  const lista = circ.comps.filter((c) => c.tipo !== 'no' && c.id !== sem).map((c) => ({ id: c.id, tipo: c.tipo, cl: classe(c, estados.get(c.id)), a: N.no(c.id, 0), b: N.no(c.id, 1) }));
  for (const x of lista) if (x.cl === 'curto') u.unir(x.a, x.b);
  const arestas = lista.filter((x) => x.cl === 'fonte' || x.cl === 'carga' || (comAbertos && x.cl === 'aberto' && x.tipo !== 'multimetro'))
    .map((x) => ({ ...x, a: u.achar(x.a), b: u.achar(x.b) })).filter((x) => x.a !== x.b);
  return { arestas, no: (id, t) => u.achar(N.no(id, t)) };
}
function ligados(arestas, x, y, fora = []) {
  const u = new Uniao();
  for (const e of arestas) if (!fora.includes(e.id)) u.unir(e.a, e.b);
  return u.achar(x) === u.achar(y);
}
const ponte = (arestas, e, fora = []) => !ligados(arestas, e.a, e.b, [...fora, e.id]);
/* 'serie' (a mesma corrente, em qualquer caso), 'paralelo' (os mesmos dois nós), 'outra' ou 'aberto' (fora de uma malha) */
export function relacao(circ, id1, id2, estados = new Map()) {
  const { arestas } = grafo(circ, estados), a = arestas.find((x) => x.id === id1), b = arestas.find((x) => x.id === id2);
  if (!a || !b || ponte(arestas, a) || ponte(arestas, b)) return 'aberto';
  if ((a.a === b.a && a.b === b.b) || (a.a === b.b && a.b === b.a)) {
    // só os dois na malha (ex.: capacitor descarregando num resistor): são série e paralelo ao mesmo tempo
    return ponte(arestas, b, [a.id]) ? 'serie' : 'paralelo';
  }
  return ponte(arestas, b, [a.id]) ? 'serie' : 'outra';
}
/* associação das cargas em funcionamento: 'unica', 'serie', 'paralelo', 'mista' ou null */
export function associacao(circ, estados = new Map()) {
  const { arestas } = grafo(circ, estados);
  const cargas = arestas.filter((e) => e.cl === 'carga' && !ponte(arestas, e));
  if (!cargas.length || !arestas.some((e) => e.cl === 'fonte' && !ponte(arestas, e))) return null;
  if (cargas.length === 1) return 'unica';
  const rel = new Set();
  for (let i = 0; i < cargas.length; i++) for (let j = i + 1; j < cargas.length; j++) rel.add(relacao(circ, cargas[i].id, cargas[j].id, estados));
  return rel.size === 1 && rel.has('serie') ? 'serie' : rel.size === 1 && rel.has('paralelo') ? 'paralelo' : 'mista';
}
/* o componente está numa malha fechada com uma fonte, em série com ele? (interruptor, fusível, amperímetro) */
export function emSerie(circ, idCurto, idCarga, estados = new Map()) {
  const N = nos(circ), { arestas, no } = grafo(circ, estados, { sem: idCurto });
  const c = arestas.find((x) => x.id === idCarga);
  if (!c || N.no(idCurto, 0) === N.no(idCurto, 1)) return false;
  const todas = [...arestas, { id: idCurto, a: no(idCurto, 0), b: no(idCurto, 1) }];
  return !ponte(todas, c) && ponte(todas, c, [idCurto]);
}
const terminalSolto = (circ, id) => [0, 1].some((t) => !circ.fios.some((f) => (f.a[0] === id && f.a[1] === t) || (f.b[0] === id && f.b[1] === t)));

/* posição de um medidor: null = correta; senão { nivel, texto } */
export function posicaoMedidor(circ, c, estados = new Map()) {
  const modo = c.tipo === 'amperimetro' ? 'A' : c.tipo === 'voltimetro' ? 'V' : c.props.modo;
  if (terminalSolto(circ, c.id)) return { nivel: 'info', texto: 'Ligue os dois terminais para medir.' };
  const N = nos(circ);
  if (N.no(c.id, 0) === N.no(c.id, 1)) return { nivel: 'aviso', texto: 'Os dois terminais estão no mesmo ponto do circuito: não há o que medir entre eles.' };
  if (modo === 'A') {
    const { arestas, no } = grafo(circ, estados, { sem: c.id }), X = no(c.id, 0), Y = no(c.id, 1);
    // reduz trechos em série e procura um trecho só de cargas (ou só de fontes) entre os terminais do amperímetro
    let g = arestas.map((e) => ({ a: e.a, b: e.b, carga: e.cl === 'carga', fonte: e.cl === 'fonte' }));
    for (let mudou = true; mudou;) {
      mudou = false;
      const grau = new Map();
      for (const e of g) for (const v of [e.a, e.b]) { if (!grau.has(v)) grau.set(v, []); grau.get(v).push(e); }
      for (const [v, es] of grau) {
        if (v === X || v === Y) continue;
        if (es.length === 1) { g = g.filter((e) => e !== es[0]); mudou = true; break; }
        if (es.length === 2 && es[0] !== es[1]) {
          const o = (e) => (e.a === v ? e.b : e.a), novo = { a: o(es[0]), b: o(es[1]), carga: es[0].carga || es[1].carga, fonte: es[0].fonte || es[1].fonte };
          g = g.filter((e) => e !== es[0] && e !== es[1]);
          if (novo.a !== novo.b) g.push(novo);
          mudou = true; break;
        }
      }
    }
    const entre = g.filter((e) => (e.a === X && e.b === Y) || (e.a === Y && e.b === X));
    if (entre.some((e) => e.fonte && !e.carga)) return { nivel: 'erro', texto: 'Amperímetro ligado direto nos polos da fonte: é um curto-circuito. Ligue-o em série, no caminho da corrente.' };
    if (entre.some((e) => e.carga && !e.fonte) && g.some((e) => e.fonte)) return { nivel: 'erro', texto: 'Amperímetro em paralelo: a corrente desvia por ele. Abra o circuito e ligue-o em série com o componente.' };
    return null;
  }
  if (modo === 'V') {
    const { arestas, no } = grafo(circ, estados, { sem: c.id, comAbertos: true });
    const todas = [...arestas, { id: c.id, cl: 'volt', a: no(c.id, 0), b: no(c.id, 1) }];
    const serie = arestas.some((e) => e.cl === 'carga' && !ponte(todas, e) && ponte(todas, e, [c.id]));
    if (serie) return { nivel: 'erro', texto: 'Voltímetro em série: a resistência dele é tão alta que quase não passa corrente. Ligue-o em paralelo, nos dois lados do componente.' };
  }
  return null;
}

/* ---------- simulação no tempo ---------- */
export class Simulacao {
  constructor(circ) { this.circ = circ; this.estados = new Map(); this.ligada = true; this.t = 0; this.resto = 0; this.sol = null; }
  estado(id) { if (!this.estados.has(id)) this.estados.set(id, estadoInicial()); return this.estados.get(id); }
  mudou() { this.sol = null; }
  trocar(circ) {
    this.circ = circ;
    const vivos = new Set(circ.comps.map((c) => c.id));
    for (const id of this.estados.keys()) if (!vivos.has(id)) this.estados.delete(id);
    this.sol = null;
  }
  zerar() { this.estados.clear(); this.t = 0; this.resto = 0; this.sol = null; }
  temMemoria() { return this.circ.comps.some((c) => c.tipo === 'capacitor' || c.tipo === 'motor'); }
  resolver(dt = K.passo) {
    this.sol = resolver(this.circ, this.estados, { dt, ligada: this.ligada });
    for (const c of this.circ.comps) if (c.tipo === 'led') this.estado(c.id).vd = this.sol.comp.get(c.id).vd;
    return this.sol;
  }
  /* avança "tempo" segundos em passos fixos; devolve os eventos (fusíveis que abriram) */
  avancar(tempo) {
    const eventos = [], memoria = this.temMemoria();
    this.resto = Math.min(this.resto + tempo, 0.25);
    if (!this.sol) this.resolver();
    while (this.resto >= K.passo) {
      this.resto -= K.passo; this.t += K.passo;
      if (memoria || !this.sol) this.resolver();
      let refazer = false;
      for (const c of this.circ.comps) {
        const r = this.sol.comp.get(c.id);
        if (!r) continue;
        const e = this.estado(c.id);
        e.E += r.p * K.passo;
        if (c.tipo === 'capacitor') e.vC = r.u;
        else if (c.tipo === 'motor') e.w = (c.props.Jm * e.w + c.props.k * r.i * K.passo) / (c.props.Jm + c.props.b * K.passo);
        else if (c.tipo === 'fusivel' && !e.queimado) {
          e.calor = Math.max(0, e.calor + ((r.i / c.props.In) ** 2 - 1) * K.passo);
          if (e.calor > K.calorFusivel) { e.queimado = true; eventos.push({ tipo: 'fusivel', id: c.id, i: r.i }); refazer = true; }
        }
      }
      if (refazer) this.resolver();
    }
    return eventos;
  }
}

/* corrente do componente quando a resistência dele varia, com o resto do circuito igual (regime permanente) */
export function varrerResistencia(circ, estados, id, valores, ligada = true) {
  const alvo = circ.comps.find((c) => c.id === id);
  if (!alvo || !OHMICOS.has(alvo.tipo)) return [];
  return valores.map((R) => {
    const c2 = { ...circ, comps: circ.comps.map((c) => (c === alvo ? { ...c, props: { ...c.props, R } } : c)) };
    return { R, i: Math.abs(resolver(c2, estados, { ligada }).comp.get(id).i) };
  });
}

/* ---------- avisos do circuito ---------- */
export function avisos(circ, sol, estados = new Map(), ligada = true) {
  const out = [], por = (id, nivel, texto) => out.push({ id, nivel, texto });
  if (!sol.ok) por(null, 'erro', 'O cálculo não convergiu para este circuito. Mude um valor ou uma ligação e tente de novo.');
  for (const c of circ.comps) {
    const r = sol.comp.get(c.id);
    if (!r) continue;
    const i = Math.abs(r.i), p = Math.abs(r.p), e = estados.get(c.id);
    if (FONTES.has(c.tipo) && ligada && c.props.V > 0) {
      const saida = Math.abs(r.u), fornece = r.i * (c.props.inv ? -1 : 1) > 0;
      if (fornece && saida < 0.1 * c.props.V) por(c.id, 'erro', 'Curto-circuito: a corrente volta à fonte quase sem encontrar resistência. Numa montagem real, fonte e fios esquentam e há risco de fogo.');
    } else if (c.tipo === 'led') {
      if (r.u < -0.5) por(c.id, 'aviso', 'LED invertido: o ânodo (+) precisa ficar do lado do polo positivo.');
      else if (r.i > 0.03) por(c.id, 'erro', 'Corrente alta demais: um LED comum trabalha com até 20 mA e queimaria. Ponha um resistor em série.');
    } else if ((c.tipo === 'resistor' || c.tipo === 'lampada' || c.tipo === 'potenciometro') && p > c.props.Pn * 1.05) {
      por(c.id, 'aviso', 'Potência acima da nominal: o componente real esquentaria demais e poderia queimar.');
    } else if (c.tipo === 'fusivel' && e?.queimado) por(c.id, 'aviso', 'O fusível abriu e protegeu o circuito. Corrija a causa e troque o fusível.');
    if (c.tipo === 'amperimetro' || c.tipo === 'voltimetro' || c.tipo === 'multimetro') {
      const m = posicaoMedidor(circ, c, estados);
      if (m) por(c.id, m.nivel, m.texto);
      else if (i > 10) por(c.id, 'aviso', 'Corrente acima de 10 A, o limite comum dos multímetros.');
    }
  }
  return out;
}
