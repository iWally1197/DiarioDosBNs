/* Auditoria independente da etapa 3 (scientific-validator, 11/12/2026).
   Valores esperados calculados à mão a partir de constantes próprias (não importadas do laboratório) e números
   publicados conferidos na fonte original. Relatório: docs/relatividade-geral-auditoria.md. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { desvioRitmo } from '../fisica/relogios.js';
import { raioEinstein, ampliacoes, posicoesImagens } from '../fisica/lente.js';
import { limiteRoche } from '../fisica/campo.js';
import { tempoCoalescencia, frequenciaOndas, derivadaPeriodo } from '../fisica/ondas.js';

// constantes da própria auditoria (IAU 2015 / CODATA 2018)
const c = 299792458, GMsol = 1.32712440018e20, GMterra = 3.986004418e14, G = 6.67430e-11;
const Msol = GMsol / G, Mterra = GMterra / G, kpc = 3.0856775814913673e19, dia = 86400;
const rel = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${msg ?? ''} ${a} ≠ ${b} (tol ${tol})`);

test('relógios: GPS (≈ 60 μs/dia no chão, ≈ 22 μs/dia em órbita, diferença ≈ 38,5 μs/dia)', () => {
  const chao = desvioRitmo({ tipo: 'estatico', M: Mterra, r: 6.3781e6 }) * dia;
  const orbita = desvioRitmo({ tipo: 'orbita', M: Mterra, r: 2.6562e7 }) * dia;
  // à mão: GM/(c²R)·86400 = 4,4350e-3/6,3781e6·86400 = 60,08 μs; 1,5·GM/(c²r)·86400 = 21,64 μs
  rel(chao * 1e6, 60.08, 2e-3, 'chão');
  rel(orbita * 1e6, 21.64, 2e-3, 'órbita');
  rel((chao - orbita) * 1e6, 38.44, 3e-3, 'diferença');
});

test('relógios: superfície de uma estrela de nêutrons de 1,4 M☉ e 12 km anda a 0,8096 (48,6 min por hora)', () => {
  // r_s = 2·1,4·1476,625 m = 4134,55 m; √(1 − 4134,55/12000) = √0,65545 = 0,80960
  rel(1 - desvioRitmo({ tipo: 'estatico', M: 1.4 * Msol, r: 12e3 }), 0.80960, 1e-4);
  assert.throws(() => desvioRitmo({ tipo: 'estatico', M: Msol, r: 2900 }), RangeError, 'dentro do horizonte não há relógio parado');
});

test('lente: θ_E de 1 M☉ com D_L = 4 kpc e D_S = 8 kpc = 1,0089 mas; Paczyński em u = 1 e u = 0,1', () => {
  const mas = raioEinstein(Msol, 4 * kpc, 8 * kpc) * 180 / Math.PI * 3600e3;
  rel(mas, 1.00895, 1e-4, 'θ_E');
  rel(ampliacoes(1).total, 3 / Math.sqrt(5), 1e-12, 'A(1)');
  rel(ampliacoes(0.1).total, 10.0373, 1e-4, 'A(0,1)'); // (0,01 + 2)/(0,1·√4,01) = 2,01/0,200250 = 10,0375
  const { mais, menos } = posicoesImagens(0.5, 1);
  rel(mais - 1 / mais, 0.5, 1e-12, 'equação da lente, imagem +'); rel(menos - 1 / menos, 0.5, 1e-12, 'imagem −');
});

test('limite de Roche Terra–Lua: fluido ≈ 18 370 km (2,44·R_Lua·∛81,3)', () => {
  rel(limiteRoche(Mterra, 7.342e22, 1.7374e6) / 1e3, 18370, 3e-3);
});

test('ondas: fim do modelo de 36 + 29 M☉ em f = 67,6 Hz; coalescência de 30 + 30 M☉ a 1000 km', () => {
  const M = 65 * Msol, aIsco = 6 * G * M / c ** 2;
  // f_GW = c³/(6^{3/2}·π·G·M) = 1/(14,697·π·3,2016e-4 s) = 67,65 Hz
  rel(frequenciaOndas(36 * Msol, 29 * Msol, aIsco), 67.65, 1e-3);
  // τ = 5c⁵a⁴/(256G³m₁m₂M): com m = 30 M☉ e a = 10⁶ m → 5·2,4216e42·1e24/(256·2·(3,9814e21)³) = 0,3747 s
  const m = 30 * Msol, tau = 5 * c ** 5 * 1e24 / (256 * G ** 3 * m * m * 2 * m);
  rel(tempoCoalescencia(m, m, 1e6), tau, 1e-9);
  rel(tau, 0.3747, 2e-3, 'valor à mão');
});

test('Hulse–Taylor: Ṗ previsto = −2,4026·10⁻¹² (Weisberg & Huang 2016, massas 1,438 e 1,390 M☉)', () => {
  rel(derivadaPeriodo(1.438 * Msol, 1.390 * Msol, 27906.9795, 0.6171340), -2.40263e-12, 2e-3);
});

test('números históricos e observacionais citados nos textos batem com as fontes conferidas', () => {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const textos = readdirSync(aqui).filter((f) => /^exp-.*\.js$/.test(f)).map((f) => readFileSync(path.join(aqui, f), 'utf8')).join('\n');
  const esperado = [
    [/1,98″ ± 0,12″/, 'Sobral (Dyson, Eddington e Davidson 1920, erro provável)'],
    [/1,61″ ± 0,30″/, 'Príncipe'],
    [/80,65 ± 0,77 km\/s/, 'Sirius B, Joyce et al. 2018, MNRAS 481, 2361'],
    [/2,08 massas solares/, 'PSR J0740+6620, Fonseca et al. 2021'],
    [/51,8 ± 2,3 μas/, 'Sgr A*, EHT 2022'],
    [/1,438 e 1,390/, 'PSR B1913+16'],
    [/1,4 dia/, 'WD 1856+534 b, Vanderburg et al. 2020'],
    [/36 e 29 massas solares/, 'GW150914'],
    [/22,5 m/, 'Pound e Rebka 1960']
  ];
  for (const [re, fonte] of esperado) assert.match(textos, re, fonte);
  assert.doesNotMatch(textos, /1,75″ ± |Sobral mediu 1,75/, 'o valor 1,75″ é a previsão, não a medida');
});
