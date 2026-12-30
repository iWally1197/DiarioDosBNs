/* Câmara de espalhamento: a trajetória integrada contra a teoria. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from './espalhamento.js';

const UM = [[0, 0, 0]], grau = (x) => x * 180 / Math.PI;
function lancar(b, E = S.E0, op = {}) { const a = S.novaAlfa([-2, b, 0], E); const e0 = S.energia(a, UM, op.thomson); let desvioE = 0; for (let i = 0; i < 4000 && !(a.atomo < 0 && a.p[0] * a.v[0] + a.p[1] * a.v[1] > 0 && Math.hypot(...a.p) > 1.5); i++) { S.avancar(a, 1 / 240, { atomos: UM, ...op }); if (Math.hypot(...a.p) < 0.98 || Math.hypot(...a.p) > 1.02) desvioE = Math.max(desvioE, Math.abs(S.energia(a, UM, op.thomson) / e0 - 1)); } return { a, th: S.anguloDe(a), desvioE }; }
/* desvio exato para Coulomb até r = 1 e zero fora, por integração radial independente (sem trajetória) */
function exato(b, E) {
  const v2 = S.velocidade(E) ** 2, K = 2 * S.FORCA / v2, c = K, f = (u) => 1 - b * b * u * u - K * (u - 1); void c;   // u = 1/r
  const uM = (-K + Math.sqrt(K * K + 4 * b * b * (1 + K))) / (2 * b * b), N = 20000; let s = 0; // u = uM − w²
  const W = Math.sqrt(uM - 1); for (let i = 0; i < N; i++) { const w = (i + 0.5) / N * W; s += 2 * w * b / Math.sqrt(f(uM - w * w)) * W / N; } return Math.PI - 2 * (s + Math.asin(b));
}
test('o desvio integrado coincide com a solução exata para vários parâmetros de impacto e energias', () => {
  for (const E of [2, 5.3, 8]) for (const b of [0.01, 0.03, 0.08, 0.2, 0.5, 0.9]) { const r = lancar(b, E).th, x = exato(b, E); assert.ok(Math.abs(r - x) < 0.006 + 0.01 * x, `E=${E} b=${b}: ${grau(r)} × ${grau(x)}`); }
});
test('perto do núcleo o resultado segue θ = 2·arctg(d/2b)', () => { for (const b of [0.01, 0.02, 0.0375, 0.06]) { const r = lancar(b).th, t = S.desvioRutherford(b, S.E0); assert.ok(Math.abs(r - t) / t < 0.09, `${b}: ${grau(r)} × ${grau(t)}`); } });
test('choque frontal: para na distância de máxima aproximação e volta pelo mesmo caminho', () => { for (const E of [2, 5.3, 8]) { const { a, th } = lancar(1e-6, E); assert.ok(grau(th) > 179); const d = 1 / (1 / S.maximaAproximacao(E) + 1); assert.ok(Math.abs(a.rMin - d) / d < 0.01, `${a.rMin} × ${d}`); } });
test('energia conservada (repulsão elástica) e sinal repulsivo', () => { for (const b of [0.005, 0.05, 0.3, 0.8]) { const { a, desvioE } = lancar(b); assert.ok(desvioE < 5e-3, `${b}: ${desvioE}`); assert.ok(Math.abs(Math.hypot(...a.v) / S.velocidade(S.E0) - 1) < 3e-3); assert.ok(a.v[1] > 0, 'afasta-se do núcleo'); } });
test('mais energia, menos desvio; mais perto do núcleo, mais desvio', () => { for (const b of [0.02, 0.1, 0.4]) { const l = [2, 3, 5.3, 8].map((E) => lancar(b, E).th); for (let i = 1; i < l.length; i++) assert.ok(l[i] < l[i - 1]); } const m = [0.01, 0.05, 0.2, 0.6].map((b) => lancar(b).th); for (let i = 1; i < m.length; i++) assert.ok(m[i] < m[i - 1]); });
test('passo menor não muda o resultado (convergência)', () => { for (const b of [0.02, 0.1]) assert.ok(Math.abs(lancar(b, 5.3, { eta: 0.02 }).th - lancar(b, 5.3, { eta: 0.004 }).th) < 0.004); });
test('átomo de Thomson: desvio pequeno, ninguém volta', () => { for (const b of [0.01, 0.3, 0.6, 0.9]) assert.ok(grau(lancar(b, 2, { thomson: true }).th) < 25); });
test('rede do ouro: átomos encostados, sem sobreposição, e o alvo no centro da primeira camada', () => { assert.equal(S.ATOMOS.length, 66); let m = Infinity; for (let i = 0; i < 66; i++) for (let j = 0; j < i; j++) m = Math.min(m, Math.hypot(...S.ATOMOS[i].map((x, k) => x - S.ATOMOS[j][k]))); assert.ok(Math.abs(m - 2) < 1e-12); assert.deepEqual([...S.ATOMOS[S.ALVO]].slice(1), [0, 0]); assert.ok(S.R_NUCLEO + 0.012 < 1 / (1 / S.maximaAproximacao(S.ENERGIA.max) + 1), 'a alfa nunca entra no núcleo desenhado'); });
test('na lâmina: a maioria quase não desvia, algumas desviam e poucas voltam; com menos energia voltam mais', () => {
  const roda = (E, thomson = false) => { const s = new S.Espalhamento(7); s.E = E; s.thomson = thomson; s.taxa = 3000; s.limite = 12000; while (!s.terminou) s.avancar(0.05); return s.contagem; };
  const c = roda(5.3); assert.equal(c.total, 12000); assert.ok(c.pequeno / c.total > 0.55, `${c.pequeno / c.total}`); assert.ok(c.medio > c.volta * 20); assert.ok(c.volta > 5 && c.volta / c.total < 0.01, `${c.volta}`);
  const lenta = roda(2.5), rapida = roda(8); assert.ok(lenta.volta > c.volta && c.volta > rapida.volta, `${lenta.volta} ${c.volta} ${rapida.volta}`); assert.ok(rapida.pequeno > c.pequeno && c.pequeno > lenta.pequeno); assert.equal(roda(5.3, true).volta, 0);
});
test('emissão: taxa, limite e reinício', () => { const s = new S.Espalhamento(); s.taxa = 50; for (let i = 0; i < 60; i++) s.avancar(1 / 60); assert.ok(Math.abs(s.emitidas - 50) <= 1); s.limite = 60; for (let i = 0; i < 600; i++) s.avancar(1 / 60); assert.equal(s.emitidas, 60); s.zerar(); assert.equal(s.alfas.length + s.emitidas + s.contagem.total, 0); });
test('rastros: trechos contínuos e mais curtos na curva', () => { const a = S.novaAlfa([-2, 0.02, 0], 5.3), l = []; for (let i = 0; i < 300; i++) S.avancar(a, 1 / 60, { atomos: UM, rastro: (p, q) => l.push([p.slice(), q.slice()]) }); for (let i = 1; i < l.length; i++) assert.deepEqual(l[i][0], l[i - 1][1]); const perto = l.filter(([p]) => Math.hypot(...p) < 0.15); assert.ok(perto.length > 15, String(perto.length)); });
