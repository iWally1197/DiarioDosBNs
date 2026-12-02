import test from "node:test";
import assert from "node:assert/strict";
import { CHALLENGES, challengeById, angleDiff, readNumber, fmt } from "./vetores-desafios.mjs";
import { fromPolar, degToRad, add, subtract } from "./vector-core.mjs";

const vecs = (inst) => inst.vectors.map((v) => ({ ...v }));
const set = (list, name, x, y) => { const v = list.find((q) => q.name === name); v.x = x; v.y = y; return list; };

test("construir: módulo 5 a 30° é aceito; errado explica", () => {
  const inst = challengeById("construir").make(1);
  const t = fromPolar(5, degToRad(30));
  assert.equal(inst.check(set(vecs(inst), "A", t.x, t.y)).ok, true);
  const bad = inst.check(set(vecs(inst), "A", 3, 3));
  assert.equal(bad.ok, false);
  assert.ok(bad.lines.join(" ").includes("cos 30°"));
  assert.equal(inst.check(set(vecs(inst), "A", 0, 0)).ok, false);
});

test("resultante, anular e subtração conferem as componentes certas", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const r = challengeById("resultante").make(seed);
    const A = r.vectors.find((v) => v.name === "A"), B = r.vectors.find((v) => v.name === "B");
    const S = add(A, B);
    assert.equal(r.check(set(vecs(r), "R", S.x, S.y)).ok, true);
    assert.equal(r.check(set(vecs(r), "R", S.x + 1, S.y)).ok, false);
    const n = challengeById("anular").make(seed);
    const A2 = n.vectors.find((v) => v.name === "A");
    assert.equal(n.check(set(vecs(n), "B", -A2.x, -A2.y)).ok, true);
    assert.equal(n.check(set(vecs(n), "B", A2.x, A2.y)).ok, false);
    const s = challengeById("subtracao").make(seed);
    const A3 = s.vectors.find((v) => v.name === "A"), B3 = s.vectors.find((v) => v.name === "B");
    const D = subtract(A3, B3), W = subtract(B3, A3);
    assert.equal(s.check(set(vecs(s), "D", D.x, D.y)).ok, true);
    assert.equal(s.check(set(vecs(s), "D", W.x, W.y)).ok, false);
  }
});

test("força inclinada: 20 N a 37° → Fx ≈ 15,97 N e Fy ≈ 12,04 N", () => {
  const f = challengeById("forca").make(1);
  assert.equal(f.check(null, { fx: "15,97", fy: "12,04" }).ok, true);
  const wrong = f.check(null, { fx: "12,04", fy: "15,97" });
  assert.equal(wrong.ok, false);
  assert.ok(wrong.lines.some((l) => l.includes("cos 37°")));
  assert.equal(f.check(null, { fx: "", fy: "1" }).ok, false);
});

test("ângulo, gráfico e módulo: respostas exatas aceitas", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const a = challengeById("angulo").make(seed);
    const [A, B] = a.vectors;
    const th = Math.acos((A.x * B.x + A.y * B.y) / (Math.hypot(A.x, A.y) * Math.hypot(B.x, B.y))) * 180 / Math.PI;
    assert.equal(a.check(null, { theta: String(th) }).ok, true);
    assert.equal(a.check(null, { theta: String(th + 3) }).ok, false);
    const g = challengeById("grafico").make(seed);
    const V = g.vectors[0];
    assert.equal(g.check(null, { vx: String(V.x), vy: String(V.y), m: String(Math.hypot(V.x, V.y)) }).ok, true);
    const m = challengeById("modulo").make(seed);
    const W = m.revealVectors[0];
    let t = Math.atan2(W.y, W.x) * 180 / Math.PI; if (t < 0) t += 360;
    assert.equal(m.check(null, { m: String(Math.hypot(W.x, W.y)), t: String(t) }).ok, true);
    assert.equal(m.check(null, { m: String(Math.hypot(W.x, W.y)), t: String(Math.atan(W.y / W.x) * 180 / Math.PI + 1000) }).ok, false);
  }
});

test("utilitários", () => {
  assert.equal(angleDiff(359, 1), 2);
  assert.equal(readNumber("4,33"), 4.33);
  assert.ok(Number.isNaN(readNumber("x")));
  assert.equal(fmt(-0.0001), "0");
  assert.equal(CHALLENGES.length, 8);
});
