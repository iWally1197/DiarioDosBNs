/* Diário dos BNs — Laboratório de Pilhas: visão microscópica sincronizada com a simulação.
   Esquema (fora de escala): rede metálica do ânodo à esquerda e do cátodo à direita, soluções com íons
   hidratados, ponte salina no meio e o fio por cima.
   Quantidades: cada esfera de íon vale u mol (u = maior concentração inicial × volume / 20). O número de esferas
   de cada solução é a quantidade calculada pela simulação dividida por u. Os eventos acontecem na taxa da
   simulação: o avanço Δξ (mol de reação) vira (n/zₐ)·Δξ/u átomos oxidados e (n/z꜀)·Δξ/u íons reduzidos.
   Estequiometria exata: cada átomo oxidado lança zₐ elétrons no fio; cada redução só acontece com z꜀ elétrons
   já no cátodo; a ponte libera um ânion (para o ânodo) ou um cátion (para o cátodo) quando a carga acumulada de
   cada lado pede. Os átomos da rede são um desenho da superfície, não contagem de matéria. */
import { m4 } from '../../cosmos/engine.js';
import { SphereSet, rng } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261203-1';
import { Malha, Peca, MAT, hex } from '../../laboratorio-quimica-experimentos-atomicos/malha.js?v=atomicos-20261203-1';
import { METAIS, PONTES, VOLUME_L } from '../quimica/dados.js?v=pilhas-20261217-3';
import { fmt } from '../quimica/pilha.js?v=pilhas-20261217-3';

const ESF_MAX = 20;                 // esferas de cátion na solução mais concentrada no início
const ESP = 1.9, RA = 0.9;          // espaçamento e raio dos átomos da rede
const ANODO_X = -15.95, CATODO_X = 15.95;
const SOL = { 1: [-14.4, -2.4], 2: [2.4, 14.4] };   // faixa x de cada solução
const Y = [-6.2, 6.2], Z = [-3.4, 3.4];
const COR = { O: [0.86, 0.25, 0.2], N: [0.3, 0.45, 0.95], S: [0.95, 0.83, 0.25], Cl: [0.35, 0.85, 0.35], K: [0.62, 0.38, 0.9], Na: [0.62, 0.55, 0.95], NH4: [0.55, 0.65, 0.95], e: [1.0, 0.85, 0.25] };
const ANION_DESENHO = {
  sulfato: { centro: 'S', ligantes: 4, cor: COR.S, carga: -2 }, nitrato: { centro: 'N', ligantes: 3, cor: COR.N, carga: -1 },
  cloreto: { centro: 'Cl', ligantes: 0, cor: COR.Cl, carga: -1 }
};
const ION_PONTE = { K: { cor: COR.K, r: 0.75 }, Na: { cor: COR.Na, r: 0.6 }, NH4: { cor: COR.NH4, r: 0.72 }, NO3: { cor: COR.N, poli: 3 }, Cl: { cor: COR.Cl, r: 0.9 }, SO4: { cor: COR.S, poli: 4 } };
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

function fio() {
  const pts = [];
  for (let i = 0; i <= 48; i++) { const t = i / 48, a = Math.PI * t; pts.push([lerp(ANODO_X - 1, CATODO_X + 1, t), 7.6 + Math.sin(a) * 5.5, 0]); }
  return pts;
}
function naCurva(pts, s) {
  const f = Math.min(Math.max(s, 0), 1) * (pts.length - 1), i = Math.min(Math.floor(f), pts.length - 2), t = f - i;
  return [0, 1, 2].map((k) => lerp(pts[i][k], pts[i + 1][k], t));
}

export function create(cena, estado) {
  const E = cena.E, R = rng(1836);
  const esf = new SphereSet(E, 1200), mini = new SphereSet(E, 2400, 'lo'), luz = new SphereSet(E, 400, 'lo');
  const FIO = fio();
  let res = estado.resultado, simu = estado.simulacao || null, sel = null, legendas = estado.legendas !== false;
  let estatica = null, M = null;

  function montarEstatica() {
    estatica?.release();
    const m = new Malha(), v = new Malha();
    for (const k of [1, 2]) {
      const [x0, x1] = SOL[k];
      const cx = (x0 + x1) / 2 + (k === 1 ? -2.4 : 2.4), w = x1 - x0 + 4.8;
      v.box([cx, 0, 0], [w + 0.4, 14.6, 8], hex('#cfe2f0'), MAT.liso);
    }
    v.box([0, 0, 0], [3.6, 14.6, 3.6], hex('#f1e6c8'), MAT.liso);                         // ponte (corte)
    m.cabo(FIO, 0.32, hex('#c9774a'), { gloss: 0.7, metal: 1, pattern: 3, emit: sel === 'processo-eletrons' ? 0.25 : 0 }, { lados: 12 });
    m.box([0, 13.4, 0], [3.4, 1.6, 1.2], hex('#e2b13c'), { gloss: 0.4, metal: 0, pattern: 7 });  // carga/voltímetro no caminho
    estatica = new Peca(E, { solido: m, vidro: v });
  }

  /* ---------- estado microscópico ---------- */
  function iniciar() {
    const e = res.entrada, P = PONTES[e.ponte];
    const c1 = simu ? simu.c1 : e.e1.c, c2 = simu ? simu.c2 : e.e2.c;
    const u = Math.max(e.e1.c, e.e2.c) * VOLUME_L / ESF_MAX;   // mol por esfera
    M = { u, emitidos: 0, consumidos: 0, xi: simu?.xi || 0, accA: 0, accC: 0, eletrons: [], poolC: 0, carga: { 1: 0, 2: 0 }, eventos: [], ions: { 1: [], 2: [] }, extras: { 1: [], 2: [] }, ponte: [], rede: { 1: [], 2: [] }, deposito: [] };
    for (const k of [1, 2]) {
      // rede: 3 camadas × 7 linhas × 4 colunas; a camada 0 é a superfície voltada para a solução
      const s = k === 1 ? -1 : 1, x0 = k === 1 ? ANODO_X : CATODO_X;
      for (let j = 0; j < 3; j++) for (let y = 0; y < 7; y++) for (let z = 0; z < 4; z++) M.rede[k].push({ p: [x0 + s * j * ESP, -5.7 + y * ESP, -2.85 + z * ESP], sup: j === 0, vivo: true });
      const n = Math.round((k === 1 ? c1 : c2) * VOLUME_L / u);
      for (let i = 0; i < n; i++) M.ions[k].push(novoIon(k));
    }
    for (let i = 0; i < 16; i++) M.ponte.push(novoPonte(i % 2 === 0 ? 'cat' : 'an', P));
  }
  const posAleat = (k) => [lerp(SOL[k][0], SOL[k][1], R()), lerp(Y[0], Y[1], R()), lerp(Z[0], Z[1], R())];
  function novoIon(k, p) { return { p: p || posAleat(k), fase: R() * 100, agua: [0, 1, 2].map(() => [R() * 6.28, R() * 3.14]) }; }
  function novoPonte(tipo, P) {
    const ions = P.ions.filter((i) => (tipo === 'cat' ? i.carga > 0 : i.carga < 0));
    const ion = ions[0];
    return { tipo, id: ion.id, carga: ion.carga, p: [lerp(-1.2, 1.2, R()), lerp(-5.8, 5.8, R()), lerp(-1.2, 1.2, R())], fase: R() * 100 };
  }

  /* ---------- eventos ---------- */
  function oxidar() {
    const lado = res.anodo, z = METAIS[res.entrada[`e${lado}`].metal].carga;
    let sup = M.rede[lado].filter((a) => a.vivo && a.sup);
    if (!sup.length) { for (const a of M.rede[lado]) a.vivo = true; sup = M.rede[lado].filter((a) => a.sup); }   // a chapa continua (mais metal atrás)
    const a = sup[Math.floor(R() * sup.length)]; a.vivo = false;
    const alvo = posAleat(lado);
    M.eventos.push({ tipo: 'ox', lado, de: a.p.slice(), para: alvo, t: 0, dur: 1.4 });
    for (let i = 0; i < z; i++) M.eletrons.push({ s: -0.05 * i, v: 0.45 });
    M.emitidos += z;
    M.carga[lado] += z;
  }
  function reduzir() {
    const lado = res.catodo, z = METAIS[res.entrada[`e${lado}`].metal].carga;
    if (M.poolC < z || !M.ions[lado].length) return false;
    M.poolC -= z; M.consumidos += z;
    const i = Math.floor(R() * M.ions[lado].length), ion = M.ions[lado].splice(i, 1)[0];
    if (M.deposito.length >= 56) M.deposito = [];                    // depois de 2 camadas, o desenho recomeça
    const camada = Math.floor(M.deposito.length / 28), idx = M.deposito.length % 28, s = lado === 2 ? -1 : 1, x0 = lado === 2 ? CATODO_X : ANODO_X;
    const destino = [x0 + s * (camada + 1) * ESP, -5.7 + Math.floor(idx / 4) * ESP, -2.85 + (idx % 4) * ESP];
    M.eventos.push({ tipo: 'red', lado, de: ion.p.slice(), para: destino, t: 0, dur: 1.4 });
    M.carga[lado] -= z;
    return true;
  }
  function ponteCompensa() {
    const P = PONTES[res.entrada.ponte];
    for (const lado of [1, 2]) {
      // carga positiva sobrando → entra ânion da ponte; carga negativa sobrando → entra cátion da ponte
      let guard = 0;
      while (guard++ < 8) {
        const q = M.carga[lado], quer = q > 0 ? 'an' : q < 0 ? 'cat' : null;
        if (!quer) break;
        const ion = P.ions.find((i) => (quer === 'an' ? i.carga < 0 : i.carga > 0));
        if (Math.abs(q) < Math.abs(ion.carga)) break;
        const idx = M.ponte.findIndex((b) => b.tipo === quer);
        const b = idx >= 0 ? M.ponte.splice(idx, 1)[0] : novoPonte(quer, P);
        M.ponte.push(novoPonte(quer, P));                                  // a ponte é um reservatório grande
        M.eventos.push({ tipo: 'ponte', lado, ion: b, de: b.p.slice(), para: [lado === 1 ? lerp(-4, -2.6, R()) : lerp(2.6, 4, R()), b.p[1], b.p[2]], t: 0, dur: 1.6 });
        M.carga[lado] += ion.carga;                                        // ânion reduz a sobra positiva; cátion, a negativa
      }
    }
  }

  /* ---------- quadro ---------- */
  function sincronizar() {
    if (!simu || !res.anodo) return;
    if (simu.xi < M.xi - 1e-15) { iniciar(); return; }                 // simulação reiniciada
    const dxi = simu.xi - M.xi; M.xi = simu.xi;
    if (dxi <= 0) return;
    const za = METAIS[res.entrada[`e${res.anodo}`].metal].carga, zc = METAIS[res.entrada[`e${res.catodo}`].metal].carga;
    M.accA += dxi * (res.n / za) / M.u; M.accC += dxi * (res.n / zc) / M.u;
    let lim = 12;
    while (M.accA >= 1 && lim--) { M.accA -= 1; oxidar(); }
  }
  function passo(dt) {
    if (!M) return;
    for (const ev of M.eventos) ev.t += dt / ev.dur;
    for (const ev of M.eventos.filter((x) => x.t >= 1)) {
      if (ev.tipo === 'ox') M.ions[ev.lado].push(novoIon(ev.lado, ev.para));
      if (ev.tipo === 'red') { M.deposito.push(ev.para); }
      if (ev.tipo === 'ponte') M.extras[ev.lado].push({ ...ev.ion, p: ev.para, fase: R() * 100 });
    }
    M.eventos = M.eventos.filter((x) => x.t < 1);
    for (const e of M.eletrons) e.s += dt * e.v;
    const chegaram = M.eletrons.filter((e) => e.s >= 1).length;
    M.eletrons = M.eletrons.filter((e) => e.s < 1);
    M.poolC += chegaram;
    let lim = 12;
    while (M.accC >= 1 && lim-- && reduzir()) M.accC -= 1;
    ponteCompensa();
    for (const k of [1, 2]) if (M.extras[k].length > 24) M.extras[k].splice(0, M.extras[k].length - 24);
  }

  function desenharIon(p, ionMetal, fase, t) {
    const j = [Math.sin(t * 0.9 + fase) * 0.25, Math.cos(t * 0.7 + fase * 1.3) * 0.25, Math.sin(t * 0.8 + fase * 0.7) * 0.25];
    const c = [p[0] + j[0], p[1] + j[1], p[2] + j[2]];
    esf.add(c, 0.62, ionMetal.cor3d, 0.05);
    return c;
  }
  function desenharAgua(c, ion) { for (const [a, b] of ion.agua) mini.add([c[0] + Math.cos(a) * Math.sin(b) * 1.05, c[1] + Math.cos(b) * 1.05, c[2] + Math.sin(a) * Math.sin(b) * 1.05], 0.3, COR.O); }
  function desenharPoli(c, d) {
    esf.add(c, 0.42, d.cor);
    const n = d.ligantes ?? d.poli ?? 0;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283; mini.add([c[0] + Math.cos(a) * 0.62, c[1] + Math.sin(a) * 0.62, c[2] + (n === 4 ? (i % 2 ? 0.4 : -0.4) : 0)], 0.3, COR.O); }
    if (!n) esf.add(c, 0.86, d.cor);
  }
  function desenharPonteIon(b, c) {
    const d = ION_PONTE[b.id];
    if (d.poli) desenharPoli(c, { cor: d.cor, poli: d.poli }); else esf.add(c, d.r, d.cor);
  }

  montarEstatica(); iniciar();
  let tempo = 0, relogio = 0;
  const api = {
    animated: true,
    radius: () => 24.5,
    alvo: () => [0, 2.4, 0],
    view: () => ({ yaw: 0.12, pitch: 0.18 }),
    limites: () => [-0.6, 1.3],
    minDist: () => 6,
    atualizar(novo) {
      const antes = res;
      if (novo.resultado) res = novo.resultado;
      if (novo.simulacao !== undefined) simu = novo.simulacao;
      if (novo.legendas != null) legendas = !!novo.legendas;
      if (novo.selecionado !== undefined) { sel = novo.selecionado; montarEstatica(); }
      const mudou = ['e1', 'e2'].some((k) => antes.entrada[k].metal !== res.entrada[k].metal || antes.entrada[k].anion !== res.entrada[k].anion) || antes.entrada.ponte !== res.entrada.ponte;
      if (mudou || (simu && simu.t === 0 && M.xi > 0)) iniciar();
      else sincronizar();
      cena.dirty = true; cena.kick();
    },
    update(sdt) {
      const agora = performance.now(), real = relogio ? Math.min((agora - relogio) / 1000, 0.25) : 0;
      relogio = agora;
      const dt = sdt > 0 ? real : 0;          // pausado: tudo parado
      tempo += dt; passo(dt); return true;
    },
    draw(r) {
      const I = m4.identity(), e = res.entrada;
      esf.clear(); mini.clear(); luz.clear();
      for (const k of [1, 2]) {
        const Mt = METAIS[e[`e${k}`].metal];
        for (const a of M.rede[k]) if (a.vivo) esf.add(a.p, RA, Mt.cor3d, sel === (res.anodo === k ? 'processo-oxidacao' : 'processo-reducao') ? 0.25 : 0);
        const d = ANION_DESENHO[e[`e${k}`].anion], sal = res.sais[k], razao = sal.anion.coef / sal.cation.coef;
        M.ions[k].forEach((ion, i) => {
          const c = desenharIon(ion.p, Mt, ion.fase, tempo); desenharAgua(c, ion);
          // ânions espectadores na proporção da fórmula do sal
          const nA = Math.floor((i + 1) * razao) - Math.floor(i * razao);
          for (let q = 0; q < nA; q++) desenharPoli([c[0] + 1.8 + q * 0.9, c[1] - 1.2, c[2] + (q ? 1 : -1) * 0.8], d);
        });
        for (const b of M.extras[k]) desenharPonteIon(b, [b.p[0] + Math.sin(tempo + b.fase) * 0.2, b.p[1], b.p[2]]);
      }
      const Mc = res.catodo ? METAIS[e[`e${res.catodo}`].metal] : null;
      if (Mc) for (const p of M.deposito) esf.add(p, RA, Mc.cor3d.map((v) => v * 0.85));
      for (const b of M.ponte) desenharPonteIon(b, [b.p[0] + Math.sin(tempo * 0.8 + b.fase) * 0.25, b.p[1] + Math.cos(tempo * 0.6 + b.fase) * 0.3, b.p[2]]);
      for (const ev of M.eventos) {
        const t = ease(ev.t), p = [0, 1, 2].map((i) => lerp(ev.de[i], ev.para[i], t));
        if (ev.tipo === 'ox') { const Mt = METAIS[e[`e${ev.lado}`].metal]; esf.add(p, 0.62 + 0.28 * (1 - t), Mt.cor3d, 0.35); if (t > 0.5) desenharAgua(p, { agua: [[0, 1.2], [2, 2], [4, 1], [5, 2.4]] }); }
        if (ev.tipo === 'red') { const Mt = METAIS[e[`e${ev.lado}`].metal]; esf.add(p, 0.62 + 0.28 * t, Mt.cor3d, 0.35); }
        if (ev.tipo === 'ponte') desenharPonteIon(ev.ion, p);
      }
      for (const el of M.eletrons) if (el.s >= 0) luz.add(naCurva(FIO, el.s), 0.34, COR.e, 1.2);
      if (res.catodo) for (let i = 0; i < M.poolC; i++) luz.add([CATODO_X - 0.2 + (i % 3) * 0.5, 7.2 - Math.floor(i / 3) * 0.5, 0], 0.3, COR.e, 1.2);
      estatica.solido(r, I);
      esf.draw(r, I, { gloss: 0.55 }); mini.draw(r, I, { gloss: 0.45 }); luz.draw(r, I, { gloss: 0.3 });
      estatica.vidro(r, I, 0.07);
    },
    labels() {
      if (!res.anodo) return [{ id: 'm-nada', text: 'Sem diferença de potencial: nenhuma reação global', pos: [0, 9, 0], cls: 'pl-l-ponte' }];
      if (!legendas) return [];
      const e = res.entrada, out = [];
      for (const k of [1, 2]) {
        const Mt = METAIS[e[`e${k}`].metal], papel = res.anodo === k ? 'ânodo — oxidação' : 'cátodo — redução', x0 = k === 1 ? ANODO_X - 2 : CATODO_X + 2;
        out.push({ id: `m-el${k}`, text: `${Mt.sim} (s) · ${papel}`, pos: [x0, -8.2, 0], cls: `pl-l-papel ${res.anodo === k ? 'is-anodo' : 'is-catodo'}` });
        const mol = (simu ? simu[`c${k}`] : e[`e${k}`].c) * VOLUME_L;
        out.push({ id: `m-sol${k}`, text: `${res.sais[k].cation.formula}: ${fmt(mol, 3)} mol · ${M.ions[k].length} esferas`, pos: [(SOL[k][0] + SOL[k][1]) / 2, 7.6, 3.8], cls: 'pl-l-sol' });
      }
      out.push({ id: 'm-e', text: 'e⁻ pelo fio', pos: [0, 13.6, 1.2], cls: 'pl-l-fluxo', dy: -160 });
      out.push({ id: 'm-ponte', text: `ponte: ${PONTES[e.ponte].ions.map((i) => i.formula).join(' e ')}`, pos: [0, -8.2, 0], cls: 'pl-l-ponte' });
      out.push({ id: 'm-escala', text: `1 esfera de íon ≈ ${fmt(M.u, 3)} mol · esquema fora de escala`, pos: [0, -10, 0], cls: 'pl-l-borne' });
      return out;
    },
    pick(r) {
      const o = r.ray.origin, d = r.ray.dir;
      if (Math.abs(d[2]) < 1e-6) return null;
      const t = -o[2] / d[2]; if (t < 0) return null;          // plano z = 0 (o esquema é praticamente plano de frente)
      const x = o[0] + d[0] * t, y = o[1] + d[1] * t;
      if (y > 7.2 && y < 14.5 && Math.abs(x) < 18) return { parte: 'processo-eletrons' };
      if (Math.abs(y) > 7.4) return null;
      if (Math.abs(x) < 1.9) return { parte: 'processo-ponte' };
      const lado = x < 0 ? 1 : 2, ax = Math.abs(x);
      if (ax > 13.6 && ax < 20.5) return { parte: res.anodo === lado ? 'processo-oxidacao' : res.catodo === lado ? 'processo-reducao' : `processo-solucao${lado}` };
      if (ax <= 13.6) return { parte: `processo-solucao${lado}` };
      return null;
    },
    stats: () => ({ pendentesC: Math.floor(M.accC), emitidos: M.emitidos, consumidos: M.consumidos, ions1: M.ions[1].length, ions2: M.ions[2].length, eletronsNoFio: M.eletrons.length, poolC: M.poolC, eventos: M.eventos.length, carga1: M.carga[1], carga2: M.carga[2], u: M.u }),
    dispose() { estatica?.release(); esf.release(); mini.release(); luz.release(); }
  };
  return api;
}
