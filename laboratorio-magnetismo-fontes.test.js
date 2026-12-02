import test from "node:test";
import assert from "node:assert/strict";
import { MU0, finiteCoilFieldAt, makeCoil } from "./laboratorio-magnetismo-core.js";
import {
  cel, sheetFieldLocal, makeSourceField, forceTorqueOn, sourceSheetCurrent, sourceCenterField,
  demagnetizingFactor, boxOverlap, IRON_SATURATION
} from "./laboratorio-magnetismo-fontes.js";

const close = (a, b, rel = 0.02, abs = 1e-12) => Math.abs(a - b) <= Math.max(abs, Math.abs(b) * rel);
const magnet = (o = {}) => ({ kind: "magnet", x: 0, y: 0, angle: 0, length: 0.1, radius: 0.0125, remanence: 1.2, polarity: 1, ...o });
const coil = (o = {}) => ({ kind: "electromagnet", x: 0, y: 0, angle: 0, length: 0.12, radius: 0.02, turns: 200, current: 2, core: false, ...o });

test("cel reproduz integrais elípticas conhecidas", () => {
  assert.ok(close(cel(1, 1, 1, 1), Math.PI / 2, 1e-9));
  // K(k) com k = 0,5 → kc = √0,75; K(0,5) = 1,685750354812596
  assert.ok(close(cel(Math.sqrt(0.75), 1, 1, 1), 1.685750354812596, 1e-6));
});

test("no eixo, a folha de corrente coincide com a expressão analítica do solenoide finito", () => {
  const a = 0.02, b = 0.06, K = 4000;
  for (const z of [0, 0.03, 0.06, 0.1, -0.2]) {
    const { br, bz } = sheetFieldLocal(0, z, a, b, K);
    const exact = MU0 * K / 2 * ((z + b) / Math.hypot(z + b, a) - (z - b) / Math.hypot(z - b, a));
    assert.equal(br, 0);
    assert.ok(close(bz, exact, 1e-6));
  }
});

test("fora do eixo, concorda com Biot–Savart de 50 espiras do núcleo atual", () => {
  const c = makeCoil({ current: 2, turns: 50, length: 0.24, radius: 0.06 });
  const field = makeSourceField([{ kind: "electromagnet", x: 0, y: 0, angle: 0, length: 0.24, radius: 0.06, turns: 50, current: 2, core: false }]);
  for (const p of [{ x: 0.3, y: 0.12 }, { x: 0, y: 0.25 }, { x: -0.2, y: -0.15 }, { x: 0.02, y: 0.02 }]) {
    const bs = finiteCoilFieldAt({ ...p, z: 0 }, c);
    const sh = field.at(p.x, p.y);
    const mag = Math.hypot(bs.x, bs.y);
    assert.ok(Math.hypot(sh.x - bs.x, sh.y - bs.y) < 0.03 * mag, `ponto ${p.x},${p.y}`);
  }
});

test("inverter a corrente inverte o campo e os polos; corrente nula não gera campo", () => {
  const f1 = makeSourceField([coil({ current: 3 })]).at(0.1, 0.05);
  const f2 = makeSourceField([coil({ current: -3 })]).at(0.1, 0.05);
  assert.ok(close(f2.x, -f1.x, 1e-9) && close(f2.y, -f1.y, 1e-9));
  const zero = makeSourceField([coil({ current: 0 })]).at(0.1, 0.05);
  assert.equal(zero.x, 0); assert.equal(zero.y, 0);
  // corrente positiva → norte na ponta +x: fora, depois da ponta, B aponta para +x
  assert.ok(makeSourceField([coil({ current: 3 })]).at(0.1, 0).x > 0);
});

test("o campo cresce proporcionalmente à corrente e ao número de espiras (sem núcleo)", () => {
  const b = (o) => makeSourceField([coil(o)]).at(0, 0).x;
  assert.ok(close(b({ current: 4 }), 2 * b({ current: 2 }), 1e-9));
  assert.ok(close(b({ turns: 400 }), 2 * b({ turns: 200 }), 1e-9));
});

test("dentro do ímã B aponta do sul para o norte; fora, entre as faces, aponta do norte para o sul", () => {
  const f = makeSourceField([magnet()]);
  assert.ok(f.at(0, 0).x > 0.9, "dentro: B ≈ Br no sentido S→N");
  assert.ok(f.at(0, 0.03).x < 0, "ao lado: o campo volta do norte para o sul");
  assert.ok(f.at(0.08, 0).x > 0, "além do polo norte o campo sai");
});

test("divergência de B é nula fora das fontes (linhas fechadas)", () => {
  const f = makeSourceField([magnet({ x: -0.05 }), coil({ x: 0.1, y: 0.05, angle: 1 })]);
  const h = 1e-5;
  for (const [x, y] of [[0.02, 0.06], [-0.1, -0.05], [0.2, 0.0]]) {
    // no plano de simetria, ∂Bz/∂z também conta: use o campo 3D
    const d = (f.at3(x + h, y, 0).x - f.at3(x - h, y, 0).x + f.at3(x, y + h, 0).y - f.at3(x, y - h, 0).y + f.at3(x, y, h).z - f.at3(x, y, -h).z) / (2 * h);
    const scale = Math.hypot(f.at(x, y).x, f.at(x, y).y) / 0.02;
    assert.ok(Math.abs(d) < 1e-3 * scale, `div=${d} escala=${scale}`);
  }
});

test("polos opostos se atraem, polos iguais se repelem, e a 3ª lei de Newton vale", () => {
  const a = magnet({ x: -0.08 }), bAttract = magnet({ x: 0.08 });
  const F = forceTorqueOn(bAttract, [a, bAttract]);
  assert.ok(F.fx < 0, "norte de A diante do sul de B: B é puxado para A");
  const Fa = forceTorqueOn(a, [a, bAttract]);
  assert.ok(close(Fa.fx, -F.fx, 0.02));
  const bRepel = magnet({ x: 0.08, polarity: -1 });
  assert.ok(forceTorqueOn(bRepel, [a, bRepel]).fx > 0, "norte diante de norte: repulsão");
});

test("a grande distância a força entre ímãs coaxiais tende à de dois dipolos", () => {
  const a = magnet(), b = magnet({ x: 1 });
  const m = 1.2 / MU0 * Math.PI * 0.0125 ** 2 * 0.1;
  const dipole = 3 * MU0 * m * m / (2 * Math.PI * 1 ** 4);
  assert.ok(close(-forceTorqueOn(b, [a, b]).fx, dipole, 0.03));
});

test("um ímã perpendicular sofre torque que o alinha ao campo", () => {
  const a = magnet(), b = magnet({ x: 0, y: 0.15, angle: Math.PI / 2 });
  // acima de A, o campo de A aponta para −x; B (norte para +y) deve girar no sentido anti-horário
  assert.ok(forceTorqueOn(b, [a, b]).torque > 0);
});

test("núcleo de ferro amplifica o campo e satura", () => {
  const air = sourceSheetCurrent(coil());
  const iron = sourceSheetCurrent(coil({ core: true }));
  assert.ok(iron > 5 * air);
  const huge = sourceSheetCurrent(coil({ core: true, current: 5, turns: 5000 }));
  const nI = 5000 * 5 / 0.12;
  assert.ok(huge - nI <= IRON_SATURATION + 1);
  assert.ok(demagnetizingFactor(0.12, 0.02) > 0 && demagnetizingFactor(0.12, 0.02) < 1 / 3);
  assert.ok(sourceCenterField(coil({ core: true })) > sourceCenterField(coil()));
});

test("caixas orientadas detectam sobreposição", () => {
  assert.ok(boxOverlap({ x: 0, y: 0, angle: 0, hx: 0.05, hy: 0.01 }, { x: 0.09, y: 0, angle: 0, hx: 0.05, hy: 0.01 }));
  assert.equal(boxOverlap({ x: 0, y: 0, angle: 0, hx: 0.05, hy: 0.01 }, { x: 0.11, y: 0, angle: 0, hx: 0.05, hy: 0.01 }), null);
});

test("eletroímã desligado não tem corrente nem campo, e volta igual ao ligar", async () => {
  const { sourceSheetCurrent, makeSourceField } = await import("./laboratorio-magnetismo-fontes.js");
  const em = { kind: "electromagnet", x: 0, y: 0, angle: 0, length: 0.12, radius: 0.02, turns: 400, current: 3, core: true };
  const on = makeSourceField([{ ...em, powered: true }]).at(0.1, 0.02);
  assert.equal(sourceSheetCurrent({ ...em, powered: false }), 0);
  const off = makeSourceField([{ ...em, powered: false }]).at(0.1, 0.02);
  assert.equal(Math.hypot(off.x, off.y), 0);
  assert.ok(Math.hypot(on.x, on.y) > 1e-4);
  const legacy = makeSourceField([em]).at(0.1, 0.02); // sem o campo "powered" vale como ligado
  assert.equal(legacy.x, on.x); assert.equal(legacy.y, on.y);
});
