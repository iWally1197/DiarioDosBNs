import test from "node:test";
import assert from "node:assert/strict";
import {
  accelerationFromForce, add, angleBetween, cross, dot, magnitude, multiply,
  nearlyEqual, positionAtTime, project3D, projectOnto, sum, torque, unit,
  vector3, velocityAtTime
} from "./vector-core.mjs";

test("1 — módulo de (3, 4) é 5", () => {
  assert.equal(magnitude({ x: 3, y: 4 }), 5);
});

test("2 — soma calcula componentes e módulo da resultante", () => {
  const result = add({ x: 3, y: 4 }, { x: 2, y: -1 });
  assert.deepEqual(result, { x: 5, y: 3, z: 0 });
  assert.ok(nearlyEqual(magnitude(result), Math.sqrt(34)));
});

test("3 — vetores opostos têm resultante nula e direção indefinida", () => {
  const result = add({ x: 3, y: 4 }, { x: -3, y: -4 });
  assert.ok(nearlyEqual(magnitude(result), 0));
  assert.equal(unit(result), null);
  assert.equal(angleBetween(result, { x: 1, y: 0 }), null);
});

test("4 — produto escalar de perpendiculares é zero e o ângulo é 90°", () => {
  const a = { x: 1, y: 0 }, b = { x: 0, y: 1 };
  assert.equal(dot(a, b), 0);
  assert.ok(nearlyEqual(angleBetween(a, b), Math.PI / 2));
});

test("5 — produto vetorial segue a regra da mão direita e troca o sinal", () => {
  assert.deepEqual(cross({ x: 1 }, { y: 1 }), { x: 0, y: 0, z: 1 });
  assert.deepEqual(cross({ y: 1 }, { x: 1 }), { x: 0, y: 0, z: -1 });
});

test("6 — segunda lei de Newton: F=(6,8) N, m=2 kg", () => {
  assert.deepEqual(accelerationFromForce({ x: 6, y: 8 }, 2), { x: 3, y: 4, z: 0 });
});

test("7 — torque: r=(2,0,0) m, F=(0,5,0) N", () => {
  assert.deepEqual(torque({ x: 2 }, { y: 5 }), { x: 0, y: 0, z: 10 });
});

test("8 — projeção visual 3D não modifica as componentes físicas", () => {
  const vector = vector3({ x: 3, y: -2, z: 5 });
  const before = { ...vector };
  const viewA = project3D(vector, { yaw: 0, pitch: 0 });
  const viewB = project3D(vector, { yaw: Math.PI / 3, pitch: Math.PI / 5 });
  assert.notDeepEqual(viewA, viewB);
  assert.deepEqual(vector, before);
  assert.ok(nearlyEqual(magnitude(vector), Math.sqrt(38), 1e-12));
});

test("9 — propriedades algébricas comutativa e distributiva", () => {
  const a = { x: 1.2, y: -4, z: 0.5 };
  const b = { x: -2, y: 3.5, z: 7 };
  const c = { x: 0.25, y: 1, z: -3 };
  assert.deepEqual(add(a, b), add(b, a));
  assert.deepEqual(
    multiply(add(a, b), 2.5),
    add(multiply(a, 2.5), multiply(b, 2.5))
  );
  assert.deepEqual(sum([a, b, c]), add(add(a, b), c));
});

test("10 — casos extremos bloqueiam NaN, divisões por zero e massa inválida", () => {
  assert.throws(() => vector3({ x: Number.NaN }), /finitos/);
  assert.throws(() => accelerationFromForce({ x: 1 }, 0), /positiva/);
  assert.equal(projectOnto({ x: 1, y: 2 }, { x: 0, y: 0 }), null);
  assert.equal(angleBetween({ x: 1 }, { x: -1 }), Math.PI);
});

test("cinemática vetorial calcula posição e velocidade com aceleração constante", () => {
  assert.deepEqual(
    positionAtTime({ x: 1 }, { x: 2 }, { x: 3 }, 2),
    { x: 11, y: 0, z: 0 }
  );
  assert.deepEqual(velocityAtTime({ x: 2 }, { x: 3 }, 2), { x: 8, y: 0, z: 0 });
});

test("produto vetorial 2D retorna o componente perpendicular ao plano xy", () => {
  const result = cross({ x: 4, y: 3 }, { x: -1, y: 2 });
  assert.ok(nearlyEqual(result.z, 11));
  assert.ok(nearlyEqual(result.x, 0));
  assert.ok(nearlyEqual(result.y, 0));
});

import { degToRad, radToDeg, normalizeDeg, direction2D, quadrant, fromPolar, signedAngle2D, dotSign, parseScalar } from "./vector-core.mjs";

test("2D — conversão graus ↔ radianos", () => {
  assert.ok(nearlyEqual(degToRad(180), Math.PI));
  assert.ok(nearlyEqual(radToDeg(Math.PI / 6), 30));
  assert.equal(normalizeDeg(-90), 270);
  assert.equal(normalizeDeg(720), 0);
});

test("2D — direção correta nos quatro quadrantes e nos semieixos", () => {
  const deg = (v) => radToDeg(direction2D(v));
  assert.ok(nearlyEqual(deg({ x: 3, y: 4 }), 53.13010235415598, 1e-9));
  assert.ok(nearlyEqual(deg({ x: -3, y: 4 }), 126.86989764584402, 1e-9));
  assert.ok(nearlyEqual(deg({ x: -3, y: -4 }), 233.13010235415598, 1e-9));
  assert.ok(nearlyEqual(deg({ x: 3, y: -4 }), 306.869897645844, 1e-9));
  assert.equal(deg({ x: 0, y: 2 }), 90);
  assert.equal(deg({ x: -2, y: 0 }), 180);
  assert.equal(direction2D({ x: 0, y: 0 }), null);
  assert.deepEqual([1, 2, 3, 4].map((q) => quadrant([{ x: 1, y: 1 }, { x: -1, y: 1 }, { x: -1, y: -1 }, { x: 1, y: -1 }][q - 1])), [1, 2, 3, 4]);
  assert.equal(quadrant({ x: 0, y: -5 }), "-y");
  assert.equal(quadrant({ x: 0, y: 0 }), null);
});

test("2D — módulo 5 a 30° tem componentes 5cos30° e 5sen30°", () => {
  const v = fromPolar(5, degToRad(30));
  assert.ok(nearlyEqual(v.x, 4.330127018922194, 1e-12));
  assert.ok(nearlyEqual(v.y, 2.5, 1e-12));
  assert.deepEqual(fromPolar(2, degToRad(90)), { x: 0, y: 2, z: 0 });
  assert.deepEqual(fromPolar(1, Math.PI), { x: -1, y: 0, z: 0 });
});

test("2D — ângulo orientado e sinal do produto escalar", () => {
  assert.ok(nearlyEqual(signedAngle2D({ x: 1, y: 0 }, { x: 0, y: 1 }), Math.PI / 2));
  assert.ok(nearlyEqual(signedAngle2D({ x: 0, y: 1 }, { x: 1, y: 0 }), -Math.PI / 2));
  assert.equal(signedAngle2D({ x: 0, y: 0 }, { x: 1, y: 0 }), null);
  assert.equal(dotSign({ x: 3, y: 4 }, { x: -4, y: 3 }), "zero");
  assert.equal(dotSign({ x: 1, y: 1 }, { x: 1, y: 0 }), "positivo");
  assert.equal(dotSign({ x: -1, y: 1 }, { x: 1, y: 0 }), "negativo");
  assert.equal(dotSign({ x: 0, y: 0 }, { x: 1, y: 0 }), "zero");
});

test("2D — produto vetorial de vetores do plano aponta para fora do plano", () => {
  const r = cross({ x: 3, y: 0, z: 0 }, { x: 0, y: 2, z: 0 });
  assert.deepEqual(r, { x: 0, y: 0, z: 6 });
  assert.deepEqual(cross({ x: 0, y: 2 }, { x: 3, y: 0 }), { x: 0, y: 0, z: -6 });
  const p = cross({ x: 1, y: 2, z: 3 }, { x: 4, y: 5, z: 6 });
  assert.deepEqual(p, { x: -3, y: 6, z: -3 });
  assert.equal(dot(p, { x: 1, y: 2, z: 3 }), 0);
  assert.equal(dot(p, { x: 4, y: 5, z: 6 }), 0);
});

test("leitura de escalares, inclusive frações", () => {
  assert.equal(parseScalar("2"), 2);
  assert.equal(parseScalar("-1,5"), -1.5);
  assert.equal(parseScalar("3/4"), 0.75);
  assert.equal(parseScalar("−2/3"), -2 / 3);
  assert.ok(Number.isNaN(parseScalar("1/0")));
  assert.ok(Number.isNaN(parseScalar("abc")));
});
