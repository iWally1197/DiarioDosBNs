/* Diário dos BNs — modelo único do laboratório de Movimento Retilíneo (MRU e MRUV).

   O que é simulado: um móvel pontual numa trajetória retilínea (eixo x da pista), com
   aceleração constante durante todo o experimento.
     MRU:  a = 0          → x(t) = x₀ + v₀t,          v(t) = v₀
     MRUV: a = constante  → x(t) = x₀ + v₀t + ½at²,   v(t) = v₀ + at
   Hipóteses: referencial da pista (inercial), sentido positivo para a direita, sem atrito,
   sem resistência do ar e sem colisões (os móveis se cruzam sem interagir).
   Opção "frenagem até parar": quando v·a < 0, o móvel para em t = −v₀/a e fica parado. Isso
   deixa de ser MRUV depois da parada (representa um freio que não empurra para trás) e é
   sempre indicado como tal na interface.
   Forma da solução: fórmulas fechadas para o estado em qualquer instante. Nada é integrado
   quadro a quadro, então animação, indicadores, gráficos e tabela leem exatamente os mesmos
   valores, independentemente da taxa de quadros.
   Unidades internas: SI (m, s, m/s, m/s²). Conversões só nas funções de borda (km/h).
   Ponto de partida: laboratorio-mruv-core.js (mesmos resultados nos casos já testados). */

export const LIMITES = Object.freeze({
  x0: 1e6,        // m   — |x₀| máximo aceito pelo modelo (a interface usa uma faixa menor)
  v0: 100,        // m/s — |v₀| máximo (360 km/h)
  a: 20,          // m/s² — |a| máximo (≈ 2 g)
  duracao: 3600,  // s
  moveis: 2       // A e B
});
const EPS = 1e-9;

/* ---------------- unidades (borda do modelo) ---------------- */
export const kmhParaMs = (kmh) => numero(kmh, 'Velocidade em km/h') / 3.6;
export const msParaKmh = (ms) => numero(ms, 'Velocidade em m/s') * 3.6;

function numero(valor, rotulo) {
  if (valor === null || valor === undefined || valor === '') throw new RangeError(`${rotulo} precisa ser informada.`);
  const n = Number(valor);
  if (!Number.isFinite(n)) throw new RangeError(`${rotulo} precisa ser um número finito.`);
  return n;
}

/**
 * Lê e valida um móvel. tipo 'mru' força a = 0 (o MRU não tem aceleração).
 * @param {{ tipo?: 'mru'|'mruv', x0: number, v0: number, a?: number }} m
 */
export function parametros(m) {
  if (!m || typeof m !== 'object') throw new TypeError('O móvel é inválido.');
  const tipo = m.tipo === 'mru' ? 'mru' : 'mruv';
  const x0 = numero(m.x0, 'A posição inicial'), v0 = numero(m.v0, 'A velocidade inicial');
  const a = tipo === 'mru' ? 0 : numero(m.a ?? 0, 'A aceleração');
  if (Math.abs(x0) > LIMITES.x0) throw new RangeError('A posição inicial deve ficar entre −1.000.000 m e 1.000.000 m.');
  if (Math.abs(v0) > LIMITES.v0) throw new RangeError('A velocidade inicial deve ficar entre −100 m/s e 100 m/s.');
  if (Math.abs(a) > LIMITES.a) throw new RangeError('A aceleração deve ficar entre −20 m/s² e 20 m/s².');
  return { tipo, x0, v0, a };
}

/** Instante em que v = 0, se ele existir no futuro (v₀ e a com sinais opostos). */
export function tempoParada(m) {
  const { v0, a } = parametros(m);
  return v0 * a < 0 ? -v0 / a : null;
}

/** Instante de inversão do sentido (MRUV estrito) ou de parada definitiva (frenagem). */
export function tempoInversao(m, op = {}) {
  if (op.frenagem) return tempoParada(m);
  const { v0, a } = parametros(m);
  if (Math.abs(a) < EPS) return null;
  const t = -v0 / a;
  return t > 0 ? t : null;
}

function bruto(m, t, op) {
  const { x0, v0, a } = parametros(m);
  const parada = op.frenagem ? tempoParada(m) : null;
  if (parada !== null && t >= parada) return { x0, v0, x: x0 + v0 * parada + 0.5 * a * parada * parada, v: 0, a: 0, fase: 'parado', tParada: parada };
  return { x0, v0, x: x0 + v0 * t + 0.5 * a * t * t, v: v0 + a * t, a, fase: 'movimento', tParada: parada };
}

const sentidoDe = (v) => (v > EPS ? 'positivo' : v < -EPS ? 'negativo' : 'repouso');

/**
 * Estado completo no instante t (s).
 * sentido: 'positivo' (progressivo) | 'negativo' (retrógrado) | 'repouso'
 * comportamento: 'acelerado' (|v| aumenta, v·a > 0) | 'retardado' (|v| diminui, v·a < 0)
 *                | 'uniforme' (a = 0, v ≠ 0) | 'repouso'
 */
export function estado(m, tempo, op = {}) {
  const t = numero(tempo, 'O tempo');
  if (t < 0) throw new RangeError('O tempo do experimento não pode ser negativo.');
  const s = bruto(m, t, op);
  const deslocamento = s.x - s.x0;
  return {
    t, x: s.x, v: s.v, a: s.a, x0: s.x0, v0: s.v0, fase: s.fase,
    deslocamento,
    distancia: distanciaEntre(m, 0, t, op),
    rapidez: Math.abs(s.v),
    sentido: sentidoDe(s.v),
    comportamento: Math.abs(s.v) < EPS ? 'repouso' : Math.abs(s.a) < EPS ? 'uniforme' : s.v * s.a > 0 ? 'acelerado' : 'retardado',
    tInversao: tempoInversao(m, op),
    tParada: s.tParada
  };
}

/** Distância percorrida (sempre ≥ 0) entre dois instantes, somando os trechos de cada sentido. */
export function distanciaEntre(m, t1, t2, op = {}) {
  let ini = numero(t1, 'O instante inicial'), fim = numero(t2, 'O instante final');
  if (ini < 0 || fim < 0) throw new RangeError('Os instantes não podem ser negativos.');
  if (fim < ini) [ini, fim] = [fim, ini];
  const cortes = [ini, fim];
  const inv = tempoInversao(m, op);
  if (inv !== null && inv > ini && inv < fim) cortes.push(inv);
  cortes.sort((p, q) => p - q);
  let d = 0;
  for (let i = 1; i < cortes.length; i++) d += Math.abs(bruto(m, cortes[i], op).x - bruto(m, cortes[i - 1], op).x);
  return d;
}

/** Médias num intervalo: velocidade média (com sinal), rapidez média e aceleração média. */
export function medias(m, t1, t2, op = {}) {
  const ini = numero(t1, 'O instante inicial'), fim = numero(t2, 'O instante final');
  const e1 = estado(m, ini, op), e2 = estado(m, fim, op), dt = fim - ini;
  const deslocamento = e2.x - e1.x, distancia = distanciaEntre(m, ini, fim, op);
  return {
    t1: ini, t2: fim, intervalo: dt, x1: e1.x, x2: e2.x, deslocamento, distancia,
    velocidadeMedia: Math.abs(dt) < EPS ? e2.v : deslocamento / dt,
    rapidezMedia: Math.abs(dt) < EPS ? e2.rapidez : distancia / Math.abs(dt),
    aceleracaoMedia: Math.abs(dt) < EPS ? e2.a : (e2.v - e1.v) / dt
  };
}

/** v² = v₀² + 2aΔx. Não escolhe raiz: o sinal de v vem de v₀ + at. Negativo = posição inalcançável. */
export function torricelli(m, deslocamento) {
  const { v0, a } = parametros(m), dx = numero(deslocamento, 'O deslocamento');
  return { v0, a, deslocamento: dx, v2: v0 * v0 + 2 * a * dx, alcancavel: v0 * v0 + 2 * a * dx >= -EPS };
}

/* ---------------- raízes, cruzamentos e encontros ---------------- */
function raizesQuadratica(c2, c1, c0) {
  if (Math.abs(c2) < EPS) return Math.abs(c1) < EPS ? [] : [-c0 / c1];
  const d = c1 * c1 - 4 * c2 * c0;
  if (d < -EPS) return [];
  if (Math.abs(d) <= EPS) return [-c1 / (2 * c2)];
  const r = Math.sqrt(Math.max(0, d));
  const q = -0.5 * (c1 + Math.sign(c1 || 1) * r); // forma estável (evita cancelamento)
  return [q / c2, c0 / q].sort((p, s) => p - s);
}
function trechos(moveis, fim, op) {
  const cortes = [0, fim];
  if (op.frenagem) for (const m of moveis) { const p = tempoParada(m); if (p !== null && p > 0 && p < fim) cortes.push(p); }
  return [...new Set(cortes)].sort((p, q) => p - q);
}
// polinômio x(t) = c0 + c1·t + c2·t² válido num trecho (depois da parada, x é constante)
function coeficientes(m, tSonda, op) {
  const s = bruto(m, tSonda, op);
  if (s.fase === 'parado') return { c0: s.x, c1: 0, c2: 0 };
  const { x0, v0, a } = parametros(m);
  return { c0: x0, c1: v0, c2: a / 2 };
}
const limpo = (t) => Number(t.toPrecision(12));

/** Todos os instantes em [0, duração] em que o móvel passa pela posição x (fotocélula). */
export function cruzamentos(m, x, duracao, op = {}) {
  const fim = numero(duracao, 'A duração'), alvo = numero(x, 'A posição do sensor');
  const cortes = trechos([m], fim, op), tempos = [];
  for (let i = 1; i < cortes.length; i++) {
    const ini = cortes[i - 1], f = cortes[i], c = coeficientes(m, (ini + f) / 2, op);
    if (Math.abs(c.c1) < EPS && Math.abs(c.c2) < EPS) continue; // parado: não "passa" pelo sensor
    for (const r of raizesQuadratica(c.c2, c.c1, c.c0 - alvo)) if (r >= ini - EPS && r <= f + EPS) tempos.push(Math.max(0, Math.min(fim, r)));
  }
  return [...new Set(tempos.sort((p, q) => p - q).map(limpo))];
}
/** Primeiro instante em que o móvel chega à posição x, ou null (tempo de percurso até uma marca). */
export const tempoAte = (m, x, duracao = LIMITES.duracao, op = {}) => cruzamentos(m, x, duracao, op)[0] ?? null;

/**
 * Encontros entre dois móveis em [0, duração]: xA(t) = xB(t).
 * Devolve { mesmaTrajetoria: true } se os dois coincidem o tempo todo.
 */
export function encontros(A, B, duracao, op = {}) {
  const fim = numero(duracao, 'A duração');
  if (fim < 0) throw new RangeError('A duração não pode ser negativa.');
  const cortes = trechos([A, B], fim, op), achados = [];
  let iguais = true;
  for (let k = 1; k < cortes.length; k++) {
    const ini = cortes[k - 1], f = cortes[k], sonda = (ini + f) / 2;
    const ca = coeficientes(A, sonda, op), cb = coeficientes(B, sonda, op);
    const c0 = ca.c0 - cb.c0, c1 = ca.c1 - cb.c1, c2 = ca.c2 - cb.c2;
    if (Math.abs(c0) > EPS || Math.abs(c1) > EPS || Math.abs(c2) > EPS) iguais = false;
    else continue;
    for (const r of raizesQuadratica(c2, c1, c0)) if (r >= ini - EPS && r <= f + EPS) achados.push(Math.max(0, Math.min(fim, r)));
  }
  if (iguais) return { mesmaTrajetoria: true, lista: [] };
  const lista = [...new Set(achados.map(limpo))].sort((p, q) => p - q).map((t) => ({ t, x: bruto(A, t, op).x }));
  return { mesmaTrajetoria: false, lista };
}

/** Resumo para o modo de comparação A × B no intervalo [0, duração]. */
export function comparar(A, B, duracao, op = {}) {
  const fim = numero(duracao, 'A duração');
  const resumo = (m) => { const e = estado(m, fim, op); return { xFinal: e.x, vFinal: e.v, a: parametros(m).a, deslocamento: e.deslocamento, distancia: e.distancia }; };
  const enc = encontros(A, B, fim, op);
  return { A: resumo(A), B: resumo(B), encontros: enc, separacaoFinal: estado(B, fim, op).x - estado(A, fim, op).x };
}

/* ---------------- amostras para gráficos e tabela ---------------- */

/** Instantes da tabela: 0, Δ, 2Δ, … e sempre o instante final. */
export function instantesAmostra(duracao, intervalo, maximo = 240) {
  const fim = numero(duracao, 'A duração'), passo = numero(intervalo, 'O intervalo de medição'), lim = Math.max(2, Math.floor(numero(maximo, 'O limite de linhas')));
  if (fim < 0) throw new RangeError('A duração não pode ser negativa.');
  if (!(passo > 0)) throw new RangeError('O intervalo de medição deve ser positivo.');
  const n = Math.min(lim - 1, Math.floor(fim / passo + EPS));
  const ts = Array.from({ length: n + 1 }, (_, i) => i * passo);
  if (ts.at(-1) < fim - EPS && ts.length < lim) ts.push(fim); else if (ts.length === lim) ts[ts.length - 1] = fim;
  return [...new Set(ts.map(limpo))];
}

/**
 * Série para os gráficos: n pontos igualmente espaçados em [t1, t2] mais os instantes exatos
 * de inversão e de parada (para o vértice da parábola e o canto da frenagem saírem exatos).
 */
export function serie(m, t1, t2, n = 200, op = {}) {
  const ini = Math.max(0, numero(t1, 'O instante inicial')), fim = numero(t2, 'O instante final');
  if (!(fim >= ini)) throw new RangeError('O intervalo do gráfico é inválido.');
  const pontos = Math.max(2, Math.min(4000, Math.floor(n)));
  const ts = Array.from({ length: pontos }, (_, i) => ini + (fim - ini) * i / (pontos - 1));
  const inv = tempoInversao(m, op);
  if (inv !== null && inv > ini && inv < fim) ts.push(inv);
  ts.sort((p, q) => p - q);
  const t = [], x = [], v = [], a = [];
  for (const ti of ts) { const s = bruto(m, ti, op); t.push(ti); x.push(s.x); v.push(s.v); a.push(s.a); }
  return { t, x, v, a };
}

/** Mínimos e máximos exatos de x, v e a em [0, duração] (escala dos gráficos e enquadramento da pista). */
export function extremos(m, duracao, op = {}) {
  const fim = numero(duracao, 'A duração');
  const ts = [0, fim]; const inv = tempoInversao(m, op); if (inv !== null && inv < fim) ts.push(inv);
  const est = ts.map((t) => bruto(m, t, op));
  const faixa = (k) => [Math.min(...est.map((s) => s[k])), Math.max(...est.map((s) => s[k]))];
  return { x: faixa('x'), v: faixa('v'), a: faixa('a') };
}

/* ---------------- experimento ---------------- */

/** Valida a configuração inteira. Lança RangeError com mensagem pronta para o aluno. */
export function validarExperimento(cfg) {
  if (!cfg || typeof cfg !== 'object') throw new TypeError('A configuração do experimento é inválida.');
  const duracao = numero(cfg.duracao, 'A duração');
  const intervalo = numero(cfg.intervalo ?? 1, 'O intervalo de medição');
  if (!(duracao > 0) || duracao > LIMITES.duracao) throw new RangeError('A duração deve ficar entre 0 s e 3.600 s.');
  if (!(intervalo > 0) || intervalo > duracao) throw new RangeError('O intervalo de medição deve ser positivo e não maior que a duração.');
  if (!Array.isArray(cfg.moveis) || cfg.moveis.length < 1 || cfg.moveis.length > LIMITES.moveis) throw new RangeError('O experimento precisa ter um ou dois móveis.');
  const ids = new Set();
  const moveis = cfg.moveis.map((m) => {
    if (!m?.id || ids.has(m.id)) throw new RangeError('Cada móvel precisa de um identificador único.');
    ids.add(m.id);
    return { id: m.id, ...parametros(m) };
  });
  return { duracao, intervalo, moveis, frenagem: cfg.frenagem === true };
}
