/* Testes da física do Laboratório de Experimentos Atômicos: node --test laboratorio-quimica-experimentos-atomicos/ */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from './fisica.js';

const perto = (a, b, rel) => Math.abs(a - b) <= rel * Math.abs(b);

test('tubo de raios catódicos: velocidade, desvio pelas placas e equilíbrio de Thomson', () => {
  assert.ok(perto(F.velocidadeFeixe(2000), 2.6524e7, 1e-3));
  const reto = F.trajetoriaCentral({ Va: 2000, Vd: 0, Bz: 0 });
  assert.equal(reto.fim, 'tela');
  assert.ok(Math.abs(reto.p[1]) < 1e-9);
  // integração (Boris) × fórmula fechada
  for (const [Va, Vd] of [[2000, 100], [3000, -150], [1000, 40]]) {
    const num = F.trajetoriaCentral({ Va, Vd, Bz: 0 }), teo = F.desvioTeorico({ Va, Vd });
    assert.equal(num.fim, 'tela');
    assert.ok(perto(num.p[1], teo.yTela, 0.02), `${Va} V / ${Vd} V: ${num.p[1]} × ${teo.yTela}`);
    assert.equal(Math.sign(num.p[1]), Math.sign(Vd)); // placa de cima positiva puxa o elétron para cima
  }
  // só campo magnético também desvia, e o equilíbrio E = vB devolve o feixe ao centro
  const eq = F.equilibrioThomson({ Va: 2000, Vd: 200 });
  const bal = F.trajetoriaCentral({ Va: 2000, Vd: 200, Bz: eq.Bz });
  assert.ok(Math.abs(bal.p[1]) < 3e-4, `equilíbrio: ${bal.p[1]}`);
  assert.ok(Math.abs(F.trajetoriaCentral({ Va: 2000, Vd: 0, Bz: eq.Bz }).p[1]) > 0.005);
  assert.ok(perto(F.cargaMassaMedida(2000, 200, eq.Bz), F.K.emAceito, 1e-3));
  // bobinas de Helmholtz: corrente da ordem de 0,1 A para equilibrar
  assert.ok(Math.abs(eq.I) > 0.05 && Math.abs(eq.I) < 0.3);
});

test('tubo de raios catódicos: o feixe não atravessa peças sólidas', () => {
  // desvio grande demais: o feixe bate na placa
  const forte = { Va: 500, Vd: 400, Bz: 0 };
  assert.ok(F.desvioTeorico(forte).bateNaPlaca);
  assert.equal(F.trajetoriaCentral(forte).fim, 'placa');
  // elétrons emitidos de todo o cátodo: quem chega ao plano do ânodo fora do furo para ali
  const r = F.rng(7), fins = {};
  for (let i = 0; i < 3000; i++) {
    const el = F.emitirEletron(r);
    let passou = { anodo: null, colimador: null };
    for (let k = 0; k < 40000 && el.vivo; k++) {
      const x0 = el.p[0];
      const dt = 2e-12;
      F.passoEletron(el, dt, { Va: 2000, Vd: 120, Bz: 0 });
      for (const nome of ['anodo', 'colimador']) {
        const X = F.TUBO[nome].x;
        if (x0 < X && el.p[0] >= X && el.vivo) passou[nome] = Math.hypot(el.p[1], el.p[2]);
      }
    }
    fins[el.fim] = (fins[el.fim] || 0) + 1;
    for (const nome of ['anodo', 'colimador']) if (passou[nome] !== null) assert.ok(passou[nome] <= F.TUBO[nome].abertura + 1e-6, `${nome}: passou a ${passou[nome]}`);
    if (el.fim === 'anodo') assert.ok(Math.abs(el.p[0] - F.TUBO.anodo.x) < 1e-9 && Math.hypot(el.p[1], el.p[2]) > F.TUBO.anodo.abertura);
    if (el.fim === 'placa') assert.ok(Math.abs(Math.abs(el.p[1]) - F.TUBO.placas.d / 2) < 1e-9);
    assert.ok(el.p[0] <= F.TUBO.tela.x + 1e-9);
  }
  assert.ok(fins.anodo > fins.tela, JSON.stringify(fins)); // o furo é pequeno: a maioria para no ânodo
  assert.ok(fins.tela > 20, JSON.stringify(fins));
});

test('gota de óleo: equilíbrio, análise de subida e queda e o divisor comum', () => {
  const r = 0.6e-6, q = -3 * F.K.e;
  const V = F.tensaoEquilibrio(r, q);
  assert.ok(V > 0 && V < 3000);
  assert.ok(Math.abs(F.velocidadeGota(r, q, V)) < 1e-12);
  const vQueda = -F.velocidadeGota(r, q, 0); // cai (positiva para baixo)
  assert.ok(vQueda > 1e-5 && vQueda < 1e-4);
  assert.ok(perto(F.raioPelaQueda(vQueda), r, 1e-6));
  const vSubida = F.velocidadeGota(r, q, 1.5 * V);
  const an = F.cargaPorSubidaQueda(vQueda, vSubida, 1.5 * V);
  assert.ok(perto(an.q, 3 * F.K.e, 1e-6));
  // Cunningham ~ 14 % a 0,6 μm
  assert.ok(F.cunningham(r) > 1.1 && F.cunningham(r) < 1.2);
  // cargas com ruído de 4 %: o divisor comum volta a ~e, sem cair em e/2
  const g = F.rng(3), qs = [2, 3, 5, 1, 4, 7, 2, 3].map((n) => n * F.K.e * (1 + 0.04 * F.gauss(g)));
  const dc = F.divisorComum(qs);
  assert.ok(perto(dc.e, F.K.e, 0.02), `${dc.e}`);
  assert.deepEqual(dc.ns, [2, 3, 5, 1, 4, 7, 2, 3]);
  assert.equal(dc.ambiguo, false);
  // todas as gotas com a mesma carga não decidem e
  assert.equal(F.divisorComum([5, 5, 5].map((n) => n * F.K.e)).ambiguo, true);
  const gotas = Array.from({ length: 500 }, () => F.novaGota(g));
  assert.ok(gotas.every((x) => x.n >= 1 && x.n <= 8 && x.r >= 0.65e-6 && x.r <= 1e-6));
});

test('lâmina de ouro: distância de máxima aproximação, trajetória e estatística', () => {
  const Au = F.MATERIAIS.Au;
  const d = F.distanciaMinimaFm(5.30, 79);
  assert.ok(perto(d, 42.93, 1e-3));
  assert.ok(Math.abs(F.anguloRutherford(d / 2, d) - Math.PI / 2) < 1e-12);
  for (const b of [0.3, 0.5, 1, 3]) {
    const tr = F.trajetoriaAlfa(b, { xIni: 400, passos: 60000 });
    assert.ok(Math.abs(tr.angulo - F.anguloRutherford(b, 1)) < 0.01, `b = ${b}: ${tr.angulo} × ${F.anguloRutherford(b, 1)}`);
  }
  // choque frontal: para a uma distância d (partindo de 30 d, a energia potencial inicial já conta: d/(1 + 1/30))
  assert.ok(perto(F.trajetoriaAlfa(0, { xIni: 30 }).rMin, 1 / (1 + 1 / 30), 0.01));
  // espalhamento múltiplo ~1° para 0,4 μm de ouro (Geiger mediu um desvio típico de cerca de 1°)
  const th0 = F.espalhamentoMultiplo(5.30, Au, 0.4e-6) * 180 / Math.PI;
  assert.ok(th0 > 0.5 && th0 < 1.6, `${th0}°`);
  // sorteio × fórmula: fração acima de 10° e acima de 90°
  const cfg = { E: 5.30, mat: Au, tM: 0.4e-6 }, rr = F.rng(11);
  let a10 = 0, a90 = 0;
  const N = 400000;
  for (let i = 0; i < N; i++) { const s = F.sortearDesvio(rr, cfg); if (s.theta > Math.PI / 18) a10++; if (s.theta > Math.PI / 2) a90++; }
  const p10 = F.fracaoAcima(Math.PI / 18, cfg);
  assert.ok(Math.abs(a10 / N - p10) < 5 * Math.sqrt(p10 / N) + 1e-4, `${a10 / N} × ${p10}`);
  const p90 = F.fracaoAcima(Math.PI / 2, cfg);
  assert.ok(p90 > 1e-5 && p90 < 1e-4, `${p90}`); // poucas em cada 100 mil voltam
  assert.ok(a90 <= 5 * N * p90 + 5);
  // mais núcleos ou núcleos mais carregados: mais desvios grandes (Z²)
  assert.ok(F.fracaoAcima(Math.PI / 6, { E: 5.3, mat: F.MATERIAIS.Ag, tM: 0.4e-6 }) < F.fracaoAcima(Math.PI / 6, cfg));
  // a taxa esperada cai com 1/sen⁴(θ/2)
  const base = { ...cfg, fluxo: 1e4, dTheta: 0.05, w: 0.005, R: 0.06 };
  assert.ok(F.taxaEsperada(Math.PI / 6, base) > 30 * F.taxaEsperada(Math.PI * 2 / 3, base));
});

test('hidrogênio: linhas, tempos de vida, absorção seletiva e constante de Rydberg', () => {
  const ha = F.transitionH(3, 2);
  assert.ok(perto(ha.lambda, 656.47, 1e-3) && ha.kind === 'emissao');
  assert.ok(perto(F.vidaMedia(2), 2.128e-9, 0.01));
  assert.ok(F.vidaMedia(3) > F.vidaMedia(2));
  assert.equal(F.absorver(2, ha.lambda), 3);
  assert.equal(F.absorver(2, 600), null); // sem transição em 600 nm: o fóton passa
  assert.equal(F.absorver(1, 121.57), 2);
  const r = F.rng(5), cont = {};
  for (let i = 0; i < 20000; i++) { const nf = F.sortearDecaimento(3, r); cont[nf] = (cont[nf] || 0) + 1; }
  const frac = cont[2] / 20000, esp = 4.4101e7 / (4.4101e7 + 5.5751e7);
  assert.ok(Math.abs(frac - esp) < 0.015);
  assert.equal(F.excitarPorColisao(5, r), null); // 5 eV não chega ao nível 2 (10,2 eV)
  assert.equal(F.excitarPorColisao(10.5, r), 2);
  const linhas = [[3, 2], [4, 2], [5, 2], [6, 2]].map(([ni, nf]) => ({ ni, nf, lambda: F.transitionH(ni, nf).lambda }));
  assert.ok(perto(F.ajusteRydberg(linhas).R, F.RYDBERG_H, 1e-6));
});
