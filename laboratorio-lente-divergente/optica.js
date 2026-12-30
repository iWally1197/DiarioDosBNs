/* Diário dos BNs — lente divergente: física pura (sem DOM), testada em optica.test.mjs.

   O que é simulado: lente delgada divergente no ar, na aproximação paraxial (raios pouco inclinados), com objeto real.
   Hipóteses: espessura desprezível (toda a refração acontece no plano da lente), lente sem aberrações, luz monocromática.
   Unidade: centímetro em todas as distâncias (só há razões e somas de distâncias; nenhuma constante física depende disso).

   Convenção de sinais (equação de Gauss, 1/f = 1/p + 1/p'):
     f < 0 lente divergente · p > 0 objeto real · p' < 0 imagem virtual (mesmo lado do objeto) · A = −p'/p = i/o.
   Referencial do desenho: a luz vai para a direita (+x); y para cima; objeto em x = xL − p; imagem em x = xL + p'.
   b é a altura da base do objeto em relação ao eixo (0 = apoiado no eixo): cada ponto do objeto obedece à mesma ampliação,
   então a base da imagem fica em A·b e a ponta em A·(b + o). A altura i = A·o não depende de b.
   Focos: F' (foco imagem, de onde os raios paralelos parecem sair) em xL + f, do lado do objeto; F (foco objeto) em xL − f. */

export const LIMITES = Object.freeze({
  f: Object.freeze({ min: -60, max: -5, passo: 0.5 }),
  p: Object.freeze({ min: 4, max: 150, passo: 0.5 }),
  o: Object.freeze({ min: 1, max: 20, passo: 0.5 }),
  b: Object.freeze({ min: -10, max: 10, passo: 0.5 }),
  xL: Object.freeze({ min: -60, max: 60, passo: 0.5 })
});
/** A ponta do objeto não passa desta altura (cm), para os raios notáveis atravessarem a lente. */
export const TOPO = 20;
export const PADRAO = Object.freeze({ f: -20, p: 40, o: 12, b: 0, xL: 0 });
/** Meia-altura da lente (cm): maior que o objeto mais alto, para os três raios notáveis sempre a atravessarem. */
export const MEIA_LENTE = 23;

const finito = (v, nome) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new RangeError(`${nome} deve ser um número finito.`); return v; };
export const arredondar = (v, passo = 0.1) => Math.round(Math.round(v / passo) * passo * 1e6) / 1e6;

/** Valor dentro da faixa do controle. Em f, um valor positivo é lido como módulo: a lente é divergente, então f é negativa. */
export function limitar(grandeza, valor) {
  const l = LIMITES[grandeza];
  if (!l) throw new RangeError(`Grandeza desconhecida: ${grandeza}`);
  let v = finito(Number(valor), grandeza);
  if (grandeza === 'f') v = -Math.abs(v);
  return Math.min(l.max, Math.max(l.min, v));
}

/** Resolve a lente: tudo o que a tela mostra (números e desenho) sai daqui. */
export function resolver({ f, p, o, b = 0, xL = 0 }) {
  finito(b, 'b'); finito(f, 'f'); finito(p, 'p'); finito(o, 'o'); finito(xL, 'xL');
  if (!(f < 0)) throw new RangeError('A lente divergente tem distância focal negativa.');
  if (!(p > 0)) throw new RangeError('O objeto real tem p positivo.');
  if (!(o > 0)) throw new RangeError('A altura do objeto deve ser positiva.');
  const pl = 1 / (1 / f - 1 / p);          // Gauss: 1/p' = 1/f − 1/p (nunca zero: f < 0 e p > 0)
  const A = -pl / p, i = A * o;
  return {
    f, p, o, b, xL, pl, A, i,
    natureza: pl < 0 ? 'virtual' : 'real',
    orientacao: A > 0 ? 'direita' : 'invertida',
    tamanho: Math.abs(A) < 1 ? 'menor' : Math.abs(A) > 1 ? 'maior' : 'igual',
    mesmoLado: pl < 0,
    objeto: { x: xL - p, y: b + o, base: b },
    imagem: { x: xL + pl, y: A * (b + o), base: A * b },
    focoImagem: xL + f,                    // F'
    focoObjeto: xL - f                     // F
  };
}

/** Refração paraxial na lente delgada: a inclinação muda de −y/f. */
export const refratar = (inclinacao, y, f) => inclinacao - y / f;

/** Reta y(x) que passa por (x0, y0) com inclinação m. */
export const reta = (x0, y0, m) => (x) => y0 + m * (x - x0);

/**
 * Os três raios notáveis que saem da ponta do objeto. Cada um traz a altura em que cruza a lente e as inclinações antes e
 * depois. A inclinação de saída vem da refração (não é "apontada" para a imagem): os testes conferem que os
 * prolongamentos se cruzam na imagem prevista pela equação de Gauss.
 */
export function raiosNotaveis(e) {
  const r = resolver(e), { xL, f, p } = r, h = r.objeto.y;
  const montar = (n, nome, entrada) => { const y = h + entrada * p; return { n, nome, yLente: y, entrada, saida: refratar(entrada, y, f), origem: { x: r.objeto.x, y: h }, xL }; };
  return [
    montar(1, 'paralelo', 0),
    montar(2, 'central', -h / p),
    montar(3, 'focal', -h / (r.focoObjeto - r.objeto.x))      // aponta para F, do outro lado
  ];
}

/** Ponto em que as retas de saída de dois raios se cruzam. */
export function cruzamento(a, b) {
  const d = a.saida - b.saida;
  if (Math.abs(d) < 1e-12) return null;
  const x = a.xL + (b.yLente - a.yLente) / d;
  return { x, y: a.yLente + a.saida * (x - a.xL) };
}

/** Trecho da reta entre x1 e x2 que cabe na altura visível [y1, y2]; null se nada aparece. */
export function recortar(fn, x1, x2, y1, y2) {
  let a = Math.min(x1, x2), b = Math.max(x1, x2);
  const m = (fn(b) - fn(a)) / (b - a || 1);
  if (!(b > a)) return null;
  if (Math.abs(m) < 1e-12) return fn(a) >= y1 && fn(a) <= y2 ? { x1: a, y1: fn(a), x2: b, y2: fn(b) } : null;
  const u = a + (y1 - fn(a)) / m, v = a + (y2 - fn(a)) / m;
  const na = Math.max(a, Math.min(u, v)), nb = Math.min(b, Math.max(u, v));
  return nb > na ? { x1: na, y1: fn(na), x2: nb, y2: fn(nb) } : null;
}

/** Forma ilustrativa da lente (cm): fina no centro e grossa nas bordas; |f| menor, bordas mais grossas. */
export function perfilLente(f) {
  const centro = 0.45, borda = centro + 1.5 + 2.4 * Math.sqrt(5 / Math.abs(f));
  return { centro, borda };
}

/** Vergência em dioptrias (1/m) para f em cm. */
export const vergencia = (f) => 100 / f;

/** Distância do objeto que dá a imagem na distância |p'| (precisa ser menor que |f|), ou a ampliação A. */
export const pParaImagem = (f, pl) => 1 / (1 / f - 1 / pl);
export const pParaAmpliacao = (f, A) => Math.abs(f) * (1 / A - 1);
