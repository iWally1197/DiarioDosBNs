export const ZERO_TOLERANCE = 1e-10;

export function vector3(value = {}) {
  const out = {
    x: Number(value.x ?? 0),
    y: Number(value.y ?? 0),
    z: Number(value.z ?? 0)
  };
  if (!Number.isFinite(out.x) || !Number.isFinite(out.y) || !Number.isFinite(out.z)) {
    throw new TypeError("As componentes do vetor devem ser números finitos.");
  }
  return out;
}

export function add(a, b) {
  a = vector3(a); b = vector3(b);
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function subtract(a, b) {
  a = vector3(a); b = vector3(b);
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function multiply(a, scalar) {
  a = vector3(a); scalar = Number(scalar);
  if (!Number.isFinite(scalar)) throw new TypeError("O escalar deve ser finito.");
  return { x: a.x * scalar, y: a.y * scalar, z: a.z * scalar };
}

export function dot(a, b) {
  a = vector3(a); b = vector3(b);
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a, b) {
  a = vector3(a); b = vector3(b);
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

export function magnitude(a) {
  a = vector3(a);
  return Math.hypot(a.x, a.y, a.z);
}

export function unit(a, tolerance = ZERO_TOLERANCE) {
  a = vector3(a);
  const length = magnitude(a);
  return length <= tolerance ? null : multiply(a, 1 / length);
}

export function angleBetween(a, b, tolerance = ZERO_TOLERANCE) {
  const ma = magnitude(a), mb = magnitude(b);
  if (ma <= tolerance || mb <= tolerance) return null;
  const cosine = Math.max(-1, Math.min(1, dot(a, b) / (ma * mb)));
  return Math.acos(cosine);
}

export function projectOnto(a, b, tolerance = ZERO_TOLERANCE) {
  const denominator = dot(b, b);
  if (denominator <= tolerance * tolerance) return null;
  const coefficient = dot(a, b) / denominator;
  const vector = multiply(b, coefficient);
  return {
    vector,
    scalar: dot(a, b) / magnitude(b),
    perpendicular: subtract(a, vector)
  };
}

export function sum(vectors) {
  return vectors.reduce((result, item) => add(result, item), vector3());
}

export function torque(position, force, pivot = vector3()) {
  return cross(subtract(position, pivot), force);
}

export function accelerationFromForce(force, mass) {
  mass = Number(mass);
  if (!(mass > 0) || !Number.isFinite(mass)) {
    throw new RangeError("A massa deve ser positiva e finita.");
  }
  return multiply(force, 1 / mass);
}

export function positionAtTime(r0, v0, acceleration, time) {
  time = Number(time);
  if (!Number.isFinite(time)) throw new TypeError("O tempo deve ser finito.");
  r0 = vector3(r0); v0 = vector3(v0); acceleration = vector3(acceleration);
  return add(add(r0, multiply(v0, time)), multiply(acceleration, 0.5 * time * time));
}

export function velocityAtTime(v0, acceleration, time) {
  time = Number(time);
  if (!Number.isFinite(time)) throw new TypeError("O tempo deve ser finito.");
  return add(v0, multiply(acceleration, time));
}

export function relativeVelocity(aOverB, bOverC) {
  return add(aOverB, bOverC);
}

export function project3D(point, camera = {}) {
  const p = vector3(point);
  const yaw = Number(camera.yaw ?? -Math.PI / 4);
  const pitch = Number(camera.pitch ?? Math.PI / 6);
  if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) {
    throw new TypeError("A orientação da câmera deve ser finita.");
  }
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return {
    x: cy * p.x - sy * p.y,
    y: sy * sp * p.x + cy * sp * p.y + cp * p.z,
    depth: -sy * cp * p.x + cy * cp * p.y - sp * p.z
  };
}

export function nearlyEqual(a, b, tolerance = ZERO_TOLERANCE) {
  return Math.abs(Number(a) - Number(b)) <= tolerance;
}

/* ——— ferramentas 2D do laboratório (ângulos medidos a partir do eixo x positivo, sentido anti-horário) ——— */

export const degToRad = (deg) => Number(deg) * Math.PI / 180;
export const radToDeg = (rad) => Number(rad) * 180 / Math.PI;

/** Ângulo em graus levado ao intervalo [0, 360). */
export function normalizeDeg(deg) {
  const d = ((Number(deg) % 360) + 360) % 360;
  return d >= 360 - 1e-12 ? 0 : d;
}

/** Direção de um vetor do plano em radianos, de 0 a 2π; null para o vetor nulo. */
export function direction2D(v, tolerance = ZERO_TOLERANCE) {
  const x = Number(v.x), y = Number(v.y);
  if (Math.hypot(x, y) <= tolerance) return null;
  const a = Math.atan2(y, x);
  return a < 0 ? a + 2 * Math.PI : a;
}

/** Quadrante (1 a 4) ou o semieixo em que o vetor está; null para o vetor nulo. */
export function quadrant(v, tolerance = ZERO_TOLERANCE) {
  const x = Math.abs(v.x) <= tolerance ? 0 : Math.sign(v.x);
  const y = Math.abs(v.y) <= tolerance ? 0 : Math.sign(v.y);
  if (!x && !y) return null;
  if (!y) return x > 0 ? "+x" : "-x";
  if (!x) return y > 0 ? "+y" : "-y";
  if (x > 0) return y > 0 ? 1 : 4;
  return y > 0 ? 2 : 3;
}

/** Componentes a partir de módulo e ângulo (radianos). Zera resíduos de arredondamento como cos(90°). */
export function fromPolar(length, angle) {
  length = Number(length); angle = Number(angle);
  if (!Number.isFinite(length) || !Number.isFinite(angle)) throw new TypeError("Módulo e ângulo devem ser finitos.");
  const clean = (n) => (Math.abs(n) < 1e-12 * Math.max(1, Math.abs(length)) ? 0 : n);
  return { x: clean(length * Math.cos(angle)), y: clean(length * Math.sin(angle)), z: 0 };
}

/** Ângulo orientado de a para b no plano, em radianos, de −π a π; null se algum for nulo. */
export function signedAngle2D(a, b, tolerance = ZERO_TOLERANCE) {
  if (Math.hypot(a.x, a.y) <= tolerance || Math.hypot(b.x, b.y) <= tolerance) return null;
  return Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y);
}

/** Sinal do produto escalar com tolerância relativa: "positivo", "negativo" ou "zero". */
export function dotSign(a, b, relTolerance = 1e-9) {
  const d = dot(a, b), scale = magnitude(a) * magnitude(b);
  if (scale === 0 || Math.abs(d) <= relTolerance * scale) return "zero";
  return d > 0 ? "positivo" : "negativo";
}

/** Lê números como "2", "-1,5", "3/4" ou "-2/3". Retorna NaN se não for válido. */
export function parseScalar(text) {
  const s = String(text ?? "").trim().replace(/\s+/g, "").replace(",", ".").replace("−", "-");
  if (!s) return NaN;
  const frac = s.match(/^([+-]?\d+(?:\.\d+)?)\/([+-]?\d+(?:\.\d+)?)$/);
  if (frac) { const d = Number(frac[2]); return d === 0 ? NaN : Number(frac[1]) / d; }
  return /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(s) ? Number(s) : NaN;
}
