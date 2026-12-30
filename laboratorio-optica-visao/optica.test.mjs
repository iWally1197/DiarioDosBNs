/* Óptica da visão: casos de referência da óptica geométrica. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as O from './optica.js';

const perto = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} esperado ${b}, obtido ${a}`);
const { K } = O;

test('olho de Gullstrand–Emsley: córnea 42,7 di, olho relaxado 60,5 di, 23,9 mm', () => {
  perto(O.P_CORNEA, 42.735, 0.001); perto(O.potenciaOlho(O.P_CORNEA), 60.49, 0.05); perto(O.Z_RETINA * 1000, 23.9, 0.1);
  const a = O.avaliar({ olho: O.olhoNormal() }); perto(a.focos[0], O.Z_RETINA, 1e-9); perto(a.erro.max, 0, 1e-9); perto(a.borrao.maior, 0, 1e-3);
});
test('matrizes de potência: S no eixo, S + C na perpendicular; lentes cruzadas viram esfera; ida e volta da receita', () => {
  const m = O.esferoCilindro(-1, -2, 90); perto(m.c, -1, 1e-12); perto(m.a, -3, 1e-12); perto(m.b, 0, 1e-12);
  const s = O.somar(O.esferoCilindro(0, 2, 30), O.esferoCilindro(0, 2, 120)); perto(s.a, 2, 1e-12); perto(s.c, 2, 1e-12); perto(s.b, 0, 1e-12);
  for (const [S, C, e] of [[-3, -1.5, 20], [2, -4, 135], [0, -0.75, 179]]) { const r = O.receita(O.esferoCilindro(S, C, e)); perto(r.S, S, 1e-9); perto(r.C, C, 1e-9); perto(r.eixo, e, 1e-6); }
});
test('transposição: +2,00/−3,00×40 é a mesma lente que −1,00/+3,00×130', () => { const a = O.esferoCilindro(2, -3, 40), b = O.esferoCilindro(-1, 3, 130); for (const k of 'abc') perto(a[k], b[k], 1e-12); });
test('grau ⇄ anatomia: ida e volta por comprimento e por potência; miopia axial ≈ 2,7 di por mm', () => {
  for (const g of [-12, -6, -3, -0.5, 0, 2, 8]) { perto(O.grauDe(O.P_CORNEA, O.retinaPara(g, O.P_CORNEA)), g, 1e-9); perto(O.grauDe(O.corneaPara(g, O.Z_RETINA), O.Z_RETINA), g, 1e-9); }
  const porMm = O.grauDe(O.P_CORNEA, O.Z_RETINA + 1e-3); assert.ok(porMm < -2.2 && porMm > -2.9, String(porMm));
  perto(O.corneaDaPotencia(O.potenciaOlho(45.3)), 45.3, 1e-9);
});
test('miopia: foco antes da retina; a lente divergente do mesmo grau leva o foco à retina; a convergente piora', () => {
  for (const olho of [O.olhoNormal({ zret: O.retinaPara(-3, O.P_CORNEA) }), O.olhoNormal({ pc: O.esf(O.corneaPara(-3, O.Z_RETINA)) })]) {
    const sem = O.avaliar({ olho }), com = O.avaliar({ olho, lente: { F: O.esf(-3), mont: 'oculos' } }), pior = O.avaliar({ olho, lente: { F: O.esf(3), mont: 'oculos' } });
    assert.ok(sem.focos[0] < olho.zret); assert.ok(sem.erro.max > 0); perto(com.focos[0], olho.zret, 1e-9); perto(com.erro.max, 0, 1e-9); assert.ok(pior.focos[0] < sem.focos[0]);
    /* ponto remoto: 1/3 m na frente dos óculos (12 mm da córnea), sem lente e sem acomodar */
    perto(O.avaliar({ olho, dist: 1 / 3 + K.dv }).focos[0], olho.zret, 1e-9);
  }
});
test('hipermetropia: foco atrás da retina com o olho relaxado; a acomodação compensa até a amplitude; a convergente corrige', () => {
  const base = { zret: O.retinaPara(3, O.P_CORNEA) }, rel = O.avaliar({ olho: O.olhoNormal(base) }); assert.ok(rel.focos[0] > base.zret && rel.erro.max < 0);
  const j = O.avaliar({ olho: O.olhoNormal({ ...base, auto: true, amp: 8 }) }); perto(j.focos[0], base.zret, 1e-8); perto(j.acom, 3 / (1 - K.dv * 3), 1e-9);
  const v = O.avaliar({ olho: O.olhoNormal({ ...base, auto: true, amp: 1 }) }); perto(v.acom, 1, 1e-12); assert.ok(v.focos[0] > base.zret);
  perto(O.avaliar({ olho: O.olhoNormal(base), lente: { F: O.esf(3), mont: 'oculos' } }).focos[0], base.zret, 1e-9);
});
test('acomodação: 4 di no plano da córnea focalizam um objeto a 25 cm', () => {
  const a = O.avaliar({ olho: O.olhoNormal({ acom: 4 }), dist: 0.25 }); perto(a.focos[0], O.Z_RETINA, 1e-8); assert.ok(a.k > 1); perto(a.erro.max, 0, 1e-9);
  const p = O.avaliar({ olho: O.olhoNormal({ auto: true, amp: 1 }), dist: 0.4 }); perto(p.erro.max, -1.5, 1e-9);
});
test('os raios traçados se cruzam no foco previsto pela vergência, com e sem lente, perto e longe', () => {
  for (const dist of [0.25, 1, Infinity]) for (const lente of [null, { F: O.esf(-4), mont: 'oculos' }, { F: O.esf(2), mont: 'contato' }]) {
    const olho = O.olhoNormal({ acom: 2 }), a = O.avaliar({ olho, lente, dist });
    let V = O.vergenciaObjeto(dist, lente?.mont === 'oculos' ? -K.dv : 0) + (lente ? lente.F.a : 0); if (lente?.mont === 'oculos') V = V / (1 - K.dv * V);
    V += O.P_CORNEA; V = V / (1 - K.zL1 / K.n * V) + a.els.at(-2).F.a; V = V / (1 - (K.zL2 - K.zL1) / K.nL * V) + a.els.at(-1).F.a; const z = K.zL2 + K.n / V;
    perto(a.focos[0], z, 1e-9); for (const h of [-2e-3, -1e-3, 0.5e-3, 2e-3]) perto(O.raioPelaPupila(a.els, dist, [0, h], z).at(-1).y, 0, 1e-10);
  }
});
test('os raios saem do ponto do objeto e cruzam a pupila onde se pediu', () => {
  const els = O.sistema(O.olhoNormal({ cone: { dk: 12, sig: 1.4e-3, cy: -1e-3 } }), { F: O.esferoCilindro(-2, -1, 30), mont: 'oculos' }), r = O.raioPelaPupila(els, 0.5, [0.6e-3, -1.2e-3]), p = r[0], iris = r.find((v) => v.nome === 'cristalino1');
  perto(iris.x, 0.6e-3, 1e-8); perto(iris.y, -1.2e-3, 1e-8);
  const els2 = O.sistema(O.olhoNormal(), null), q = O.raioPelaPupila(els2, 0.5, [0, 1e-3])[0], entrada = O.vergenciaObjeto(0.5) * -1 * q.y; perto((K.n * q.uy + O.P_CORNEA * q.y), entrada, 1e-12); assert.ok(p);
});
test('mancha: disco com diâmetro pupila de entrada × erro (3 di, 4 mm)', () => {
  const olho = O.olhoNormal({ zret: O.retinaPara(-3, O.P_CORNEA) }), a = O.avaliar({ olho }), entrada = 2 * O.raioPelaPupila(a.els, Infinity, [0, 2e-3])[0].y;
  perto(a.borrao.maior, entrada * a.erro.max * O.ARCMIN * a.escala, 0.6); perto(a.borrao.maior, a.borrao.menor, 0.8);
});
test('astigmatismo: dois focos perpendiculares; esférica não junta; cilíndrica/tórica no eixo certo junta; eixo trocado sobra', () => {
  const S = -1, C = -3, eixo = 25, pS = O.corneaPara(S, O.Z_RETINA), pC = O.corneaPara(S + C, O.Z_RETINA), olho = O.olhoNormal({ pc: O.esferoCilindro(pS, pC - pS, eixo) });
  const sem = O.avaliar({ olho }); assert.ok(sem.focos[1] - sem.focos[0] > 0.5e-3); perto(Math.abs(sem.linhas[0] - sem.linhas[1]), 90, 1e-4);
  /* o meridiano mais potente é o perpendicular ao eixo: ele focaliza primeiro e a linha focal fica ao longo do eixo */
  perto(sem.linhas[0], eixo, 1e-4);
  const r = O.receita(O.lenteIdeal(olho)); perto(r.S, S, 1e-9); perto(r.C, C, 1e-9); perto(r.eixo, eixo, 1e-6);
  const com = O.avaliar({ olho, lente: { F: O.esferoCilindro(S, C, eixo), mont: 'oculos' } }); perto(com.focos[0], olho.zret, 1e-7); perto(com.focos[1], olho.zret, 1e-7);
  const esfera = O.avaliar({ olho, lente: { F: O.esf(S + C / 2), mont: 'oculos' } }); assert.ok(esfera.focos[0] < olho.zret && esfera.focos[1] > olho.zret);
  /* cilindro girado de δ deixa um cilindro residual de 2·C·sen δ (30° → o próprio C) */
  const g = O.receita(O.somar(O.esferoCilindro(0, 3, eixo), O.esferoCilindro(0, -3, eixo + 30))); perto(g.C, -3, 1e-9);
});
test('bifocal e progressiva: potência depende do ponto da lente', () => {
  const b = { tipo: 'bifocal', esf: -1, add: 2, olhar: 0 }; perto(O.matrizLente(b).a, -1, 1e-12); perto(O.matrizLente({ ...b, olhar: -8 }).a, 1, 1e-12);
  const p = [2, -1, -5, -8, -14, -16].map((olhar) => O.matrizLente({ ...b, tipo: 'progressiva', olhar }).a); perto(p[0], -1, 1e-12); perto(p.at(-1), 1, 1e-12); for (let i = 1; i < p.length; i++) assert.ok(p[i] >= p[i - 1]);
});
test('tipos de lente: sinais e contas próprias', () => {
  perto(O.matrizLente({ tipo: 'convergente', esf: 2 }).a, 2, 0); perto(O.matrizLente({ tipo: 'divergente', esf: 2 }).a, -2, 0);
  const c = O.matrizLente({ tipo: 'cilindrica', cil: -2, eixo: 180, esf: 5 }); perto(c.a, 0, 1e-12); perto(c.c, -2, 1e-12); assert.throws(() => O.matrizLente({ tipo: 'x' }), RangeError);
});
test('afacia: óculos de +10 a +13 di; LIO de 18 a 24 di; ampliação óculos > contato > LIO', () => {
  const olho = O.olhoNormal({ meio: 'afacico' }), oc = O.media(O.lenteIdeal(olho)), ct = O.media(O.lenteIdeal(olho, Infinity, 'contato')), P = O.lioIdeal(olho); assert.ok(oc > 10 && oc < 13, String(oc)); assert.ok(ct > oc); assert.ok(P > 18 && P < 24, String(P));
  const A = O.avaliar({ olho, lente: { F: O.esf(oc), mont: 'oculos' } }), B = O.avaliar({ olho, lente: { F: O.esf(ct), mont: 'contato' } }), C = O.avaliar({ olho: { ...olho, meio: 'lio', lio: P } });
  for (const a of [A, B, C]) perto(a.focos[0], olho.zret, 1e-8); assert.ok(A.escala > 1.2 && A.escala < 1.4, `óculos ${A.escala}`); assert.ok(B.escala > 1.03 && B.escala < 1.15, `contato ${B.escala}`); perto(C.escala, 1, 0.03);
  assert.ok(O.avaliar({ olho }).focos[0] > olho.zret + 5e-3);
});
test('anisometropia: lei de Knapp — axial com óculos preserva o tamanho; refrativa com lente de contato quase preserva', () => {
  const razao = (olho, mont) => O.avaliar({ olho, lente: { F: O.lenteIdeal(olho, Infinity, mont), mont } }).escala;
  const ax = O.olhoNormal({ zret: O.retinaPara(-6, O.P_CORNEA) }), re = O.olhoNormal({ pc: O.esf(O.corneaPara(-6, O.Z_RETINA)) });
  assert.ok(Math.abs(razao(ax, 'oculos') - 1) < 0.03); assert.ok(razao(ax, 'contato') - 1 > 0.05); assert.ok(1 - razao(re, 'oculos') > 0.05); assert.ok(Math.abs(razao(re, 'contato') - 1) < 0.02);
});
test('ceratocone: óculos melhoram pouco, lente rígida regulariza; sem cone volta ao olho normal', () => {
  const olho = O.olhoNormal({ cone: { dk: 14, sig: 1.3e-3, cy: -1e-3 } }), sem = O.avaliar({ olho }), oc = O.avaliar({ olho, lente: { F: O.lenteIdeal(olho), mont: 'oculos' } }), esfera = O.avaliar({ olho, lente: { F: O.esf(O.media(O.lenteIdeal(olho))), mont: 'oculos' } }), rig = O.avaliar({ olho, lente: { rigida: true, frente: O.rigidaIdeal(olho) } });
  assert.ok(oc.borrao.maior < sem.borrao.maior); assert.ok(oc.borrao.maior < esfera.borrao.maior); assert.ok(rig.borrao.maior < oc.borrao.maior / 3, `${rig.borrao.maior} × ${oc.borrao.maior}`); assert.ok(oc.borrao.maior > 8);
  perto(O.avaliar({ olho: O.olhoNormal({ cone: { dk: 0, sig: 1.3e-3, cy: -1e-3 } }) }).borrao.maior, 0, 1e-3);
  perto(O.potenciaLocal(olho, 0, -1e-3), O.P_CORNEA + 14, 1e-9);
});
test('ceratocone: o desvio local concorda com a lei de Snell exata na superfície (2D, r ≤ 1,5 mm, erro < 6 %)', () => {
  const cone = { dk: 10, sig: 1.4e-3, cy: -0.8e-3 }, h = O.alturaCone(cone); let pior = 0, maxD = 0;
  for (let y = -1.5e-3; y <= 1.5e-3; y += 2.5e-4) {
    const q = y - cone.cy, dz = y / K.Rc + h * q / cone.sig ** 2 * Math.exp(-(q * q) / (2 * cone.sig ** 2));
    const i = Math.atan(dz), t = Math.asin(Math.sin(i) / K.n), exata = Math.tan(i - t), modelo = (O.P_CORNEA * y + O.desvioCone(cone, 0, y)[1]) / K.n;
    pior = Math.max(pior, Math.abs(exata - modelo)); maxD = Math.max(maxD, Math.abs(exata));
  }
  assert.ok(pior / maxD < 0.06, String(pior / maxD));
});
test('nada de NaN nos extremos dos controles', () => {
  for (const dist of [0.1, 0.25, 6, Infinity]) for (const g of [-12, 0, 8]) for (const p of [-20, 0, 20]) for (const mont of ['oculos', 'contato']) for (const meio of ['cristalino', 'afacico']) {
    const a = O.avaliar({ olho: O.olhoNormal({ meio, zret: O.retinaPara(g, O.P_CORNEA), auto: true, amp: 12 }), lente: { F: O.esferoCilindro(p, -6, 33), mont }, dist, pontos: 50 });
    for (const v of [a.erro.max, a.borrao.maior, a.escala, a.potOlho, a.potSistema, a.acom, a.k]) assert.ok(Number.isFinite(v)); for (const z of a.focos) assert.ok(z > 0);
  }
});
