/* Diário dos BNs — Laboratório de Pilhas: a pilha funcionando no tempo (puro, sem desenho).
   Circuito: força eletromotriz E (Nernst, nas concentrações ATUAIS) em série com a resistência interna r
   (ponte salina, dados.js) e a carga R. Com o interruptor aberto só o voltímetro ideal fica ligado: I = 0.
     I = E / (R + r)        U (terminais, lida pelo voltímetro) = I·R  (aberto: U = E)
   Lei de Faraday: a cada intervalo, ξ (mol de "reação global", com n elétrons) avança I·dt/(nF);
     ânodo: perde (n/zₐ)·ξ mol de metal e a solução ganha o mesmo em íons; cátodo: a solução perde (n/z꜀)·ξ
     mol de íons e a chapa ganha o mesmo em metal. Volume das soluções fixo (VOLUME_L).
   Integração: ponto médio (RK2) com passo limitado a 2 % de variação de cada quantidade que se esgota — o passo
   encolhe sozinho quando um reagente está acabando, então nenhuma concentração fica negativa.
   Fim: íon do cátodo esgotado (< 1·10⁻⁷ mol/L), parte mergulhada do ânodo consumida, ou equilíbrio (E < 0,05 mV).
   Não modelados (declarado na interface): sobrepotenciais, polarização por concentração junto às chapas,
   variação da resistência da ponte, reações paralelas (Mg com água, passivação do Al). */
import { METAIS, F, VOLUME_L, CHAPA_MERGULHADA_CM3, R_INTERNA } from './dados.js?v=pilhas-20261217-3';
import { analisarPilha } from './pilha.js?v=pilhas-20261217-3';

const C_ESGOTADO = 1e-7, E_EQUILIBRIO = 5e-5, MAX_AMOSTRAS = 700;
const FIM = {
  'cation-catodo': (m) => `Os íons ${m}ᶻ⁺ da solução do cátodo acabaram: não há mais o que reduzir. A pilha está descarregada.`,
  'metal-anodo': (m) => `A parte mergulhada da chapa de ${METAIS[m].nome.toLowerCase()} foi toda oxidada. A pilha parou.`,
  'equilibrio': () => 'A reação chegou ao equilíbrio: E ≈ 0 V e não há mais corrente.'
};

export function criarSimulacao(cfg0, { R = 10, ligado = false } = {}) {
  const base = analisarPilha(cfg0).entrada;  // entradas já limitadas às faixas do laboratório
  const metais = { 1: base.e1.metal, 2: base.e2.metal };
  let invertido = !!cfg0.invertido;   // cabos do voltímetro trocados: só muda o sinal da leitura
  const molChapa = (k) => CHAPA_MERGULHADA_CM3 * METAIS[metais[k]].densidade / METAIS[metais[k]].massa;
  let s;
  const sim = { R, ligado, historico: [] };

  function zerar() {
    s = { t: 0, c: { 1: base.e1.c, 2: base.e2.c }, n: { 1: molChapa(1), 2: molChapa(2) }, xi: 0, carga: 0, fim: null };
    sim.historico = [];
    amostrar(true);
  }
  const config = (c = s.c) => ({
    e1: { ...base.e1, c: Math.max(c[1], 1e-15) }, e2: { ...base.e2, c: Math.max(c[2], 1e-15) },
    ponte: base.ponte, T: base.T, invertido, semLimites: true
  });
  function analisar(c) { return analisarPilha(config(c)); }
  function corrente(p) { return sim.ligado && !s.fim && p.anodo ? p.E / (sim.R + R_INTERNA) : 0; }
  /* taxa de ξ (mol/s) e as derivadas das concentrações e dos metais para o estado c */
  function derivadas(c, n) {
    const p = analisar(c), I = corrente(p);
    if (!I) return { p, I: 0, dxi: 0, dc: { 1: 0, 2: 0 }, dn: { 1: 0, 2: 0 } };
    const a = p.anodo, k = p.catodo, za = METAIS[metais[a]].carga, zc = METAIS[metais[k]].carga;
    const dxi = I / (p.n * F), kA = p.n / za, kC = p.n / zc;
    const dc = { [a]: kA * dxi / VOLUME_L, [k]: -kC * dxi / VOLUME_L }, dn = { [a]: -kA * dxi, [k]: kC * dxi };
    return { p, I, dxi, dc, dn, a, k };
  }
  function verificarFim(p) {
    if (!p.anodo || p.E < E_EQUILIBRIO) return 'equilibrio';
    if (s.c[p.catodo] < C_ESGOTADO) return 'cation-catodo';
    if (s.n[p.anodo] < 1e-9) return 'metal-anodo';
    return null;
  }
  function amostrar(forcar) {
    const st = sim.estado(), h = sim.historico, ult = h[h.length - 1];
    if (!forcar && ult && st.t === ult.t) return;
    h.push({ t: st.t, E: st.E, U: st.U, I: st.I, c1: st.c1, c2: st.c2, leitura: st.leitura });
    if (h.length > MAX_AMOSTRAS) sim.historico = h.filter((_, i) => i % 2 === 0 || i === h.length - 1);
  }

  sim.config = () => config();
  sim.reiniciar = () => zerar();
  sim.ajustar = ({ R, ligado, invertido: inv } = {}) => { if (R != null) sim.R = R; if (ligado != null) sim.ligado = ligado; if (inv != null) invertido = !!inv; amostrar(true); };
  sim.estado = () => {
    const p = analisar(s.c), I = corrente(p);
    const U = sim.ligado && !s.fim ? I * sim.R : p.E;
    const sinal = Math.sign(p.leituraV) || 1;
    return {
      t: s.t, c1: s.c[1], c2: s.c[2], n1: s.n[1], n2: s.n[2], xi: s.xi, carga: s.carga,
      E: p.E, U, I, leitura: p.anodo ? sinal * U : 0, ligado: sim.ligado, R: sim.R, r: R_INTERNA,
      fim: s.fim ? { motivo: s.fim, texto: FIM[s.fim](s.fim === 'cation-catodo' ? metais[p.catodo || 2] : metais[p.anodo || 1]) } : null,
      perdaAnodo: p.anodo ? 1 - s.n[p.anodo] / molChapa(p.anodo) : 0,
      ganhoCatodo: p.catodo ? s.n[p.catodo] / molChapa(p.catodo) - 1 : 0,
      resultado: p
    };
  };
  sim.avancar = (dt) => {
    if (s.fim || !(dt > 0)) return;
    if (!sim.ligado) { s.t += dt; amostrar(); return; }
    let resta = dt, voltas = 0;
    while (resta > 0 && voltas++ < 20000) {
      const d0 = derivadas(s.c, s.n);
      const f = verificarFim(d0.p);
      if (f) { s.fim = f; break; }
      // passo limitado: variação ≤ 2 % do que pode se esgotar (íon do cátodo, metal do ânodo, diferença na pilha de concentração)
      const lim = [resta];
      lim.push(0.02 * s.c[d0.k] / (-d0.dc[d0.k]));
      lim.push(0.02 * s.n[d0.a] / (-d0.dn[d0.a]));
      if (metais[1] === metais[2]) lim.push(0.02 * Math.abs(s.c[d0.k] - s.c[d0.a]) / (d0.dc[d0.a] - d0.dc[d0.k]));
      const h = Math.max(Math.min(...lim.filter((x) => x > 0 && Number.isFinite(x))), 1e-6);
      // ponto médio
      const cm = { 1: s.c[1] + d0.dc[1] * h / 2, 2: s.c[2] + d0.dc[2] * h / 2 }, nm = { 1: s.n[1] + d0.dn[1] * h / 2, 2: s.n[2] + d0.dn[2] * h / 2 };
      const dm = derivadas(cm, nm);
      if (!dm.I) { s.fim = 'equilibrio'; break; }
      for (const k of [1, 2]) { s.c[k] = Math.max(0, s.c[k] + dm.dc[k] * h); s.n[k] = Math.max(0, s.n[k] + dm.dn[k] * h); }
      s.xi += dm.dxi * h; s.carga += dm.I * h; s.t += h; resta -= h;
    }
    amostrar();
  };
  zerar();
  return sim;
}
