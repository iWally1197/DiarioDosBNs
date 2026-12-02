/* Desafios do laboratório de vetores: cada desafio monta a cena, confere a resposta com
   cálculos reais e devolve um retorno explicativo (o que está certo, o que falta e por quê). */
import { add, subtract, dot, magnitude, direction2D, radToDeg, degToRad, fromPolar, angleBetween, normalizeDeg } from "./vector-core.mjs";

export function fmt(n, digits = 2) {
  if (!Number.isFinite(n)) return "—";
  const v = Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n;
  return v.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
const par = (n) => (n < 0 ? `(${fmt(n)})` : fmt(n));
const angDeg = (v) => { const a = direction2D(v); return a === null ? null : radToDeg(a); };
/** Menor diferença entre dois ângulos em graus (0 a 180). */
export const angleDiff = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);

/** Gerador pseudoaleatório reprodutível (mulberry32). */
export function rng(seed) {
  let t = seed >>> 0;
  return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const nonZeroInt = (r, a, b) => { let v = 0; while (!v) v = int(r, a, b); return v; };

const V = (name, x, y, ox = 0, oy = 0, locked = true) => ({ name, x, y, ox, oy, locked });

/** Lê um número digitado ("4,33", "-2"). */
export function readNumber(text) {
  const s = String(text ?? "").trim().replace(/\s+/g, "").replace(",", ".").replace("−", "-");
  return /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : NaN;
}

function numericCheck(fields, answers) {
  const lines = []; let ok = true; let missing = false;
  for (const f of fields) {
    const got = readNumber(answers[f.key]);
    if (!Number.isFinite(got)) { missing = true; ok = false; lines.push(`Preencha <b>${f.label}</b> com um número (use vírgula ou ponto).`); continue; }
    const tol = f.tol ?? Math.max(0.05, Math.abs(f.value) * 0.01);
    const diff = f.angle ? angleDiff(got, f.value) : Math.abs(got - f.value);
    if (diff <= tol) lines.push(`✔ <b>${f.label}</b> = ${fmt(got)} ${f.unit || ""} está certo.`);
    else { ok = false; lines.push(`✘ <b>${f.label}</b>: você respondeu ${fmt(got)} ${f.unit || ""}. ${f.why(got)}`); }
  }
  return { ok, missing, lines };
}

export const CHALLENGES = [
  {
    id: "construir",
    title: "Construa um vetor pelo módulo e ângulo",
    kind: "plane",
    make(seed) {
      const r = rng(seed);
      const M = seed === 1 ? 5 : int(r, 3, 8);
      const theta = seed === 1 ? 30 : pick(r, [30, 45, 60, 120, 135, 150, 210, 240, 300, 330]);
      const target = fromPolar(M, degToRad(theta));
      return {
        statement: `Arraste a ponta do vetor <b>A</b> (ou digite no painel) até ele ter <b>módulo ${fmt(M)}</b> e <b>ângulo de ${fmt(theta)}°</b> com o eixo x positivo.`,
        vectors: [V("A", 2, 1, 0, 0, false)], snap: false, editable: "A",
        check(vectors) {
          const a = vectors.find((v) => v.name === "A");
          const m = magnitude(a), t = angDeg(a);
          const okM = Math.abs(m - M) <= 0.1, okT = t !== null && angleDiff(t, theta) <= 1;
          const lines = [];
          lines.push(okM ? `✔ Módulo |A| = ${fmt(m)}: certo (alvo ${fmt(M)}).` : `✘ Módulo |A| = ${fmt(m)}; o alvo é ${fmt(M)} (${m < M ? "falta" : "sobra"} ${fmt(Math.abs(M - m))}). O módulo é o comprimento: √(Ax² + Ay²).`);
          lines.push(t === null ? "✘ O vetor nulo não tem direção. Puxe a ponta para longe da cauda." : okT ? `✔ Ângulo θ = ${fmt(t, 1)}°: certo.` : `✘ Ângulo θ = ${fmt(t, 1)}°; o alvo é ${fmt(theta)}°. O ângulo é medido a partir do eixo x positivo, girando no sentido anti-horário.`);
          if (!(okM && okT)) lines.push(`Dica: as componentes do alvo são Ax = ${fmt(M)}·cos ${fmt(theta)}° ≈ ${fmt(target.x)} e Ay = ${fmt(M)}·sen ${fmt(theta)}° ≈ ${fmt(target.y)}.`);
          return { ok: okM && okT, lines };
        },
        solution: `Ax = |A|·cos θ = ${fmt(M)}·cos ${fmt(theta)}° ≈ ${fmt(target.x, 3)}; Ay = |A|·sen θ = ${fmt(M)}·sen ${fmt(theta)}° ≈ ${fmt(target.y, 3)}. Os sinais de Ax e Ay mostram o quadrante.`
      };
    }
  },
  {
    id: "resultante",
    title: "Encontre a resultante de dois vetores",
    kind: "plane",
    make(seed) {
      const r = rng(seed * 7 + 3);
      const A = { x: nonZeroInt(r, -4, 4), y: nonZeroInt(r, -3, 4) }, B = { x: nonZeroInt(r, -4, 4), y: nonZeroInt(r, -4, 3) };
      const S = add(A, B);
      return {
        statement: "Os vetores <b>A</b> e <b>B</b> estão fixos. Arraste o vetor <b>R</b> até ele ser a resultante <b>R = A + B</b>. A posição da cauda não importa; importam as componentes.",
        vectors: [V("A", A.x, A.y, -6, 2), V("B", B.x, B.y, 2, 2), V("R", 1, -1, -1, -3, false)], snap: true, editable: "R",
        check(vectors) {
          const R = vectors.find((v) => v.name === "R");
          const okX = Math.abs(R.x - S.x) <= 0.05, okY = Math.abs(R.y - S.y) <= 0.05;
          const lines = [
            okX ? `✔ Rx = ${fmt(R.x)} = Ax + Bx = ${par(A.x)} + ${par(B.x)}.` : `✘ Rx = ${fmt(R.x)}, mas Rx = Ax + Bx = ${par(A.x)} + ${par(B.x)} = ${fmt(S.x)}.`,
            okY ? `✔ Ry = ${fmt(R.y)} = Ay + By = ${par(A.y)} + ${par(B.y)}.` : `✘ Ry = ${fmt(R.y)}, mas Ry = Ay + By = ${par(A.y)} + ${par(B.y)} = ${fmt(S.y)}.`
          ];
          if (!(okX && okY)) lines.push("Dica: coloque a cauda de B na ponta de A (ponta com cauda). R vai da cauda de A até a ponta de B.");
          else lines.push(`|R| = √(${par(S.x)}² + ${par(S.y)}²) = ${fmt(magnitude(S))}. Repare que |R| ≠ |A| + |B| = ${fmt(magnitude(A) + magnitude(B))} quando os vetores não têm a mesma direção.`);
          return { ok: okX && okY, lines };
        },
        solution: `R = A + B = (${par(A.x)} + ${par(B.x)}, ${par(A.y)} + ${par(B.y)}) = (${fmt(S.x)}, ${fmt(S.y)}).`
      };
    }
  },
  {
    id: "forca",
    title: "Componentes de uma força inclinada",
    kind: "numeric",
    make(seed) {
      const r = rng(seed * 13 + 5);
      const F = seed === 1 ? 20 : pick(r, [10, 15, 20, 25, 30, 40, 50]);
      const theta = seed === 1 ? 37 : pick(r, [30, 37, 45, 53, 60]);
      const c = fromPolar(F, degToRad(theta));
      const fields = [
        { key: "fx", label: "Fx", unit: "N", value: c.x, why: () => `Use Fx = F·cos θ = ${fmt(F)}·cos ${theta}° ≈ ${fmt(c.x)} N. A componente horizontal é o lado adjacente ao ângulo.` },
        { key: "fy", label: "Fy", unit: "N", value: c.y, why: () => `Use Fy = F·sen θ = ${fmt(F)}·sen ${theta}° ≈ ${fmt(c.y)} N. A componente vertical é o lado oposto ao ângulo.` }
      ];
      return {
        statement: `Uma força de <b>${fmt(F)} N</b> puxa um bloco a <b>${theta}°</b> acima da horizontal. Calcule as componentes Fx e Fy (em newtons, com duas casas).`,
        vectors: [V("F", c.x, c.y, -c.x / 2, -1)], snap: false, editable: null, units: "N",
        inputs: fields.map(({ key, label, unit }) => ({ key, label, unit })),
        check(_, answers) {
          const res = numericCheck(fields, answers);
          if (res.ok) res.lines.push(`Confira: √(Fx² + Fy²) = √(${fmt(c.x)}² + ${fmt(c.y)}²) = ${fmt(F)} N, o módulo da força.`);
          return res;
        },
        solution: `Fx = ${fmt(F)}·cos ${theta}° ≈ ${fmt(c.x, 3)} N e Fy = ${fmt(F)}·sen ${theta}° ≈ ${fmt(c.y, 3)} N.`
      };
    }
  },
  {
    id: "angulo",
    title: "Encontre o ângulo entre dois vetores",
    kind: "numeric",
    make(seed) {
      const r = rng(seed * 17 + 11);
      let A, B;
      do { A = { x: nonZeroInt(r, -4, 5), y: int(r, -4, 5) }; B = { x: int(r, -5, 5), y: nonZeroInt(r, -4, 5) }; } while (magnitude(A) === 0 || magnitude(B) === 0 || angleBetween(A, B) < 0.2);
      const d = dot(A, B), th = radToDeg(angleBetween(A, B));
      const fields = [{ key: "theta", label: "θ", unit: "°", value: th, tol: 0.5, why: () => `cos θ = A·B / (|A||B|) = ${fmt(d)} / (${fmt(magnitude(A))} · ${fmt(magnitude(B))}) ≈ ${fmt(d / (magnitude(A) * magnitude(B)), 4)}, então θ = arccos(${fmt(d / (magnitude(A) * magnitude(B)), 4)}) ≈ ${fmt(th, 1)}°.` }];
      return {
        statement: `Calcule o ângulo θ entre <b>A = (${fmt(A.x)}, ${fmt(A.y)})</b> e <b>B = (${fmt(B.x)}, ${fmt(B.y)})</b>, em graus (0° a 180°).`,
        vectors: [V("A", A.x, A.y), V("B", B.x, B.y)], snap: true, editable: null,
        inputs: [{ key: "theta", label: "θ", unit: "°" }],
        check(_, answers) {
          const res = numericCheck(fields, answers);
          res.lines.push(`Passos: A·B = ${par(A.x)}·${par(B.x)} + ${par(A.y)}·${par(B.y)} = ${fmt(d)}; |A| = ${fmt(magnitude(A))}; |B| = ${fmt(magnitude(B))}.`);
          if (d === 0) res.lines.push("Como A·B = 0, os vetores são perpendiculares: θ = 90°.");
          return res;
        },
        solution: `θ = arccos(${fmt(d)} / (${fmt(magnitude(A))}·${fmt(magnitude(B))})) ≈ ${fmt(th, 2)}°.`
      };
    }
  },
  {
    id: "anular",
    title: "Faça dois vetores se anularem",
    kind: "plane",
    make(seed) {
      const r = rng(seed * 19 + 1);
      const A = { x: nonZeroInt(r, -5, 5), y: nonZeroInt(r, -4, 4) };
      return {
        statement: "O vetor <b>A</b> está fixo. Ajuste o vetor <b>B</b> para que a resultante <b>A + B</b> seja o vetor nulo.",
        vectors: [V("A", A.x, A.y, -2, 0), V("B", 2, 2, 3, -2, false)], snap: true, editable: "B", showSum: true,
        check(vectors) {
          const B = vectors.find((v) => v.name === "B");
          const S = add(A, B), okk = magnitude(S) <= 0.05;
          const lines = [okk ? "✔ A + B = (0, 0): os vetores se anulam." : `✘ Agora A + B = (${fmt(S.x)}, ${fmt(S.y)}), módulo ${fmt(magnitude(S))}.`];
          if (!okk) lines.push(`Para anular A, B precisa ter o mesmo módulo (${fmt(magnitude(A))}), a mesma direção e o sentido contrário: B = −A = (${fmt(-A.x)}, ${fmt(-A.y)}).`);
          else lines.push("B é o vetor oposto de A: mesmo módulo e mesma direção, sentido contrário. É o que acontece com forças em equilíbrio.");
          return { ok: okk, lines };
        },
        solution: `B = −A = (${fmt(-A.x)}, ${fmt(-A.y)}).`
      };
    }
  },
  {
    id: "grafico",
    title: "Leia um vetor no gráfico",
    kind: "numeric",
    make(seed) {
      const r = rng(seed * 23 + 9);
      const p = { x: int(r, -4, 2), y: int(r, -3, 2) }, q = { x: int(r, -2, 5), y: int(r, -3, 4) };
      if (p.x === q.x && p.y === q.y) q.x += 3;
      const v = subtract(q, p);
      const fields = [
        { key: "vx", label: "Vx", value: v.x, tol: 0.01, why: () => `Vx = x da ponta − x da cauda = ${par(q.x)} − ${par(p.x)} = ${fmt(v.x)}.` },
        { key: "vy", label: "Vy", value: v.y, tol: 0.01, why: () => `Vy = y da ponta − y da cauda = ${par(q.y)} − ${par(p.y)} = ${fmt(v.y)}.` },
        { key: "m", label: "|V|", value: magnitude(v), tol: 0.02, why: () => `|V| = √(Vx² + Vy²) = √(${par(v.x)}² + ${par(v.y)}²) = √${fmt(v.x * v.x + v.y * v.y)} ≈ ${fmt(magnitude(v))}.` }
      ];
      return {
        statement: "Observe o vetor <b>V</b> no plano (use a grade). Escreva suas componentes e o módulo. Dica: as componentes são a diferença entre as coordenadas da ponta e da cauda.",
        vectors: [V("V", v.x, v.y, p.x, p.y)], snap: true, editable: null, showCoords: false,
        inputs: fields.map(({ key, label }) => ({ key, label })),
        check(_, answers) { return numericCheck(fields, answers); },
        solution: `Cauda em (${fmt(p.x)}, ${fmt(p.y)}), ponta em (${fmt(q.x)}, ${fmt(q.y)}): V = (${fmt(v.x)}, ${fmt(v.y)}), |V| ≈ ${fmt(magnitude(v), 3)}.`
      };
    }
  },
  {
    id: "subtracao",
    title: "Construa a diferença A − B",
    kind: "plane",
    make(seed) {
      const r = rng(seed * 29 + 4);
      const A = { x: nonZeroInt(r, -4, 4), y: nonZeroInt(r, -3, 4) }, B = { x: nonZeroInt(r, -4, 4), y: nonZeroInt(r, -4, 3) };
      const D = subtract(A, B);
      return {
        statement: "Arraste o vetor <b>D</b> até ele ser <b>D = A − B</b>. Pense na subtração como a soma de A com o oposto de B.",
        vectors: [V("A", A.x, A.y, -6, 2), V("B", B.x, B.y, 2, 2), V("D", 1, 1, -1, -3, false)], snap: true, editable: "D",
        check(vectors) {
          const d = vectors.find((v) => v.name === "D");
          const okX = Math.abs(d.x - D.x) <= 0.05, okY = Math.abs(d.y - D.y) <= 0.05;
          const lines = [
            okX ? `✔ Dx = ${fmt(d.x)}.` : `✘ Dx = ${fmt(d.x)}, mas Dx = Ax − Bx = ${par(A.x)} − ${par(B.x)} = ${fmt(D.x)}.`,
            okY ? `✔ Dy = ${fmt(d.y)}.` : `✘ Dy = ${fmt(d.y)}, mas Dy = Ay − By = ${par(A.y)} − ${par(B.y)} = ${fmt(D.y)}.`
          ];
          if (!(okX && okY)) lines.push(`Dica: −B = (${fmt(-B.x)}, ${fmt(-B.y)}). Some A com −B. Um erro comum é fazer B − A, que dá o vetor oposto.`);
          return { ok: okX && okY, lines };
        },
        solution: `D = A + (−B) = (${par(A.x)} + ${par(-B.x)}, ${par(A.y)} + ${par(-B.y)}) = (${fmt(D.x)}, ${fmt(D.y)}).`
      };
    }
  },
  {
    id: "modulo",
    title: "Módulo e direção pelas componentes",
    kind: "numeric",
    make(seed) {
      const r = rng(seed * 31 + 2);
      const trip = pick(r, [[3, 4], [6, 8], [5, 12], [8, 6], [9, 12], [1, 1], [2, 5]]);
      const v = { x: trip[0] * (r() < 0.5 ? -1 : 1), y: trip[1] * (r() < 0.5 ? -1 : 1) };
      const m = magnitude(v), t = angDeg(v), ref = radToDeg(Math.atan(Math.abs(v.y / v.x)));
      const q = v.x > 0 ? (v.y > 0 ? 1 : 4) : (v.y > 0 ? 2 : 3);
      const rule = { 1: "θ = α", 2: "θ = 180° − α", 3: "θ = 180° + α", 4: "θ = 360° − α" }[q];
      const fields = [
        { key: "m", label: "|V|", value: m, tol: 0.02, why: () => `|V| = √(${par(v.x)}² + ${par(v.y)}²) = √${fmt(v.x * v.x + v.y * v.y)} ≈ ${fmt(m)}. O quadrado elimina o sinal: o módulo nunca é negativo.` },
        { key: "t", label: "θ", unit: "°", value: t, tol: 0.5, angle: true, why: () => `Ângulo de referência α = arctan(|Vy|/|Vx|) = arctan(${fmt(Math.abs(v.y))}/${fmt(Math.abs(v.x))}) ≈ ${fmt(ref, 1)}°. Como Vx ${v.x > 0 ? ">" : "<"} 0 e Vy ${v.y > 0 ? ">" : "<"} 0, o vetor está no ${q}º quadrante: ${rule} ≈ ${fmt(t, 1)}°.` }
      ];
      return {
        statement: `Um vetor tem componentes <b>Vx = ${fmt(v.x)}</b> e <b>Vy = ${fmt(v.y)}</b>. Calcule o módulo e o ângulo θ (0° a 360°) com o eixo x positivo.`,
        vectors: [], snap: true, editable: null, hidePlaneAnswer: true,
        inputs: fields.map(({ key, label, unit }) => ({ key, label, unit })),
        check(_, answers) { return numericCheck(fields, answers); },
        revealVectors: [V("V", v.x, v.y)],
        solution: `|V| = ${fmt(m, 3)} e θ ≈ ${fmt(normalizeDeg(t), 2)}° (${q}º quadrante, ${rule}).`
      };
    }
  }
];

export const challengeById = (id) => CHALLENGES.find((c) => c.id === id) || CHALLENGES[0];
