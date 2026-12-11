/* Diário dos BNs — CENTRO DE CONTROLE CIENTÍFICO.
   Cada número diz de que modelo vem (selo): exata, aproximação, analogia visual ou ilustração.
   Nada aqui é inventado: o que não é calculado aparece como informação teórica. */

import { K } from '../fisica/constantes.js';
import { schwarzschildEsferica, kerrBL, christoffel, riemann, ricci, escalarRicci, kretschmann } from '../fisica/metricas.js';
import { kretschmannKerr, raiosKerrSI } from '../fisica/kerr.js';
import { potencial, tensorMare, autovaloresSimetrica } from '../fisica/campo.js';
import { textoMassa, textoDistancia, textoDuracao } from '../nucleo/escala.js';
import { num, esc } from './formatos.js';

const selo = (t) => ({ exata: '<span class="rg-selo exata">solução exata</span>', aprox: '<span class="rg-selo aprox">aproximação</span>', analogia: '<span class="rg-selo analogia">analogia visual</span>', teoria: '<span class="rg-selo ilustr">informação teórica</span>' }[t]);
const tabela = (linhas) => `<table class="rg-tabela"><tbody>${linhas.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table>`;
const NOMES = ['t', 'r', 'θ', 'φ'];

export function renderCentro(ctx, aba) {
  const { sim, el } = ctx;
  const alvo = el.centroConteudo;
  if (aba === 'sistema') alvo.innerHTML = sistema(ctx);
  else if (aba === 'corpo') alvo.innerHTML = corpo(ctx);
  else if (!alvo.dataset.avancadoId || alvo.dataset.avancadoId !== `${ctx.ui.selecionado}|${ctx.ui.rAvancado}|${sim.mundo.versao}`) {
    alvo.innerHTML = avancado(ctx);
    alvo.dataset.avancadoId = `${ctx.ui.selecionado}|${ctx.ui.rAvancado}|${sim.mundo.versao}`;
  }
  if (aba !== 'avancado') delete alvo.dataset.avancadoId;
}

function sistema({ sim, ui }) {
  const corpos = sim.mundo.lista(), g = gravitacao(sim, ui);
  return `<div><h3>Modelo de gravitação ${selo('aprox')}</h3>
      <p class="rg-nota">${sim.mundo.modelo === '1pn'
        ? 'Newton + correção pós-newtoniana de 1ª ordem (equações de Einstein–Infeld–Hoffmann). Inclui a precessão relativística das órbitas; vale para campos fracos e velocidades bem menores que c.'
        : 'Gravitação de Newton (Verlet de velocidade). Boa aproximação quando GM/(rc²) ≪ 1 e v ≪ c.'}
        Vários corpos não têm solução exata na relatividade geral; as partículas e os fótons lançados usam as métricas exatas.</p>
      ${tabela([
        ['Corpos ativos', String(corpos.length)],
        ['Massa total', textoMassa(g.M || 0)],
        ['Tempo de simulação', textoDuracao(sim.tempo)],
        ['1 s de animação', textoDuracao(sim.escalaTempo)],
        ['Energia total', `${num(g.E, 4)} J`],
        ['Variação da energia desde o último ▶', g.dE == null ? '—' : num(g.dE, 2)],
        ['Momento linear total |P|', `${num(g.P, 3)} kg·m/s`],
        ['Momento angular total |L| (origem)', `${num(g.L, 3)} kg·m²/s`]
      ])}
      <p class="rg-nota">A energia e o momento usados são os conservados pelo modelo escolhido (no 1PN, as expressões de Landau &amp; Lifshitz §106). Uma variação pequena mede o erro numérico da integração.</p></div>
    <div><h3>Equação de campo de Einstein ${selo('teoria')}</h3>
      <p class="rg-eq">G<sub>μν</sub> + Λ g<sub>μν</sub> = (8πG/c⁴) T<sub>μν</sub></p>
      <p class="rg-nota"><b>G<sub>μν</sub></b> (tensor de Einstein): a curvatura do espaço-tempo. <b>g<sub>μν</sub></b>: a métrica, que mede distâncias e tempos. <b>Λ</b>: constante cosmológica (desprezível nesta escala). <b>T<sub>μν</sub></b>: energia, momento e pressão da matéria. "A matéria diz ao espaço-tempo como se curvar; o espaço-tempo diz à matéria como se mover." Este laboratório usa soluções conhecidas dessa equação (Schwarzschild e Kerr) e aproximações de campo fraco; não resolve a equação numericamente para vários corpos.</p></div>
    <div><h3>Equação geodésica ${selo('exata')}</h3>
      <p class="rg-eq">d²x<sup>μ</sup>/dλ² + Γ<sup>μ</sup><sub>αβ</sub> (dx<sup>α</sup>/dλ)(dx<sup>β</sup>/dλ) = 0</p>
      <p class="rg-nota">x<sup>μ</sup>: posição no espaço-tempo; λ: tempo próprio (partículas) ou parâmetro afim (luz); Γ: símbolos de Christoffel, obtidos das derivadas da métrica. É a equação integrada para as partículas e os fótons lançados. Geodésicas <b>temporais</b> (partículas, u·u = −c²) e <b>nulas</b> (luz, u·u = 0).</p></div>`;
}

function corpo(ctx) {
  const { sim, ui } = ctx;
  const c = ui.selecionado ? sim.mundo.obter(ui.selecionado) : null;
  if (!c) return '<p class="rg-nota">Selecione um corpo para ver suas grandezas.</p>';
  const outros = sim.mundo.lista().filter((o) => o.id !== c.id);
  const rs = 2 * K.G * c.m / K.c ** 2, v = Math.hypot(...c.v);
  const dom = outros.reduce((a, o) => (!a || o.m / d2(o, c) > a.m / d2(a, c) ? o : a), null);
  const linhas = [
    ['Massa', textoMassa(c.m)], ['Raio de Schwarzschild', textoDistancia(rs)],
    ['Compacidade GM/(Rc²) ' + selo('exata'), num(K.G * c.m / (c.R * K.c ** 2), 3)],
    ['Kretschmann na superfície 12 r<sub>s</sub>²/R⁶ ' + selo('exata'), `${num(12 * rs * rs / c.R ** 6, 3)} m⁻⁴`],
    ['Posição (x; y; z)', esc(c.x.map((q) => textoDistancia(q)).join('; '))],
    ['Velocidade |v|', `${num(v / 1e3, 4)} km/s (v/c = ${num(v / K.c, 3)})`]
  ];
  if (dom) {
    const r = Math.sqrt(d2(dom, c)), vr = c.v.map((q, i) => q - dom.v[i]), rel = c.x.map((q, i) => q - dom.x[i]);
    const h = Math.hypot(rel[1] * vr[2] - rel[2] * vr[1], rel[2] * vr[0] - rel[0] * vr[2], rel[0] * vr[1] - rel[1] * vr[0]);
    const eps = 0.5 * (vr[0] ** 2 + vr[1] ** 2 + vr[2] ** 2) - K.G * (dom.m + c.m) / r;
    const phi = potencial(outros, c.x);
    const ev = autovaloresSimetrica(tensorMare(outros, c.x));
    linhas.push(
      [`Distância a ${esc(dom.nome)}`, textoDistancia(r)],
      ['Momento angular específico |r × v| ' + selo('aprox'), `${num(h, 3)} m²/s`],
      ['Energia orbital específica v²/2 − GM/r ' + selo('aprox'), `${num(eps, 3)} J/kg (${eps < 0 ? 'ligada' : 'não ligada'})`],
      ['Velocidade de escape no local ' + selo('aprox'), `${num(Math.sqrt(2 * K.G * dom.m / r) / 1e3, 4)} km/s`],
      ['Φ/c² devido aos outros corpos ' + selo('aprox'), num(phi / K.c ** 2, 3)],
      ['Ritmo do relógio dτ/dt ≈ 1 + Φ/c² − v²/2c² ' + selo('aprox'), `1 − ${num(-(phi / K.c ** 2 - v * v / (2 * K.c ** 2)), 3)}`],
      ['Maré dos outros corpos (autovalores) ' + selo('aprox'), `${ev.map((x) => num(x, 2)).join('; ')} s⁻²`]
    );
  }
  if (c.classe === 'buraco-negro') {
    const r = raiosKerrSI(c.m, c.chi || 0);
    linhas.push(['Spin χ ' + selo('exata'), num(c.chi || 0, 3)], ['Horizonte externo r₊', textoDistancia(r.horizonteExterno)],
      ['Horizonte interno r₋', textoDistancia(r.horizonteInterno)], ['Ergosfera (equador)', textoDistancia(r.ergosferaEquador)],
      ['ISCO prógrada / retrógrada', `${textoDistancia(r.iscoProgrado)} / ${textoDistancia(r.iscoRetrogrado)}`],
      ['Órbita de fótons prógrada / retrógrada', `${textoDistancia(r.fotonProgrado)} / ${textoDistancia(r.fotonRetrogrado)}`]);
  }
  return `<div><h3>${esc(c.nome)}</h3>${tabela(linhas)}
    <p class="rg-nota">"Aproximação": campo fraco e dois corpos (o selecionado e o que mais o atrai), sem efeitos dos demais quando indicado. "Solução exata": fórmula da métrica de Schwarzschild ou Kerr do próprio corpo, isolado.</p></div>`;
}

function avancado(ctx) {
  const { sim, ui } = ctx;
  const c = ui.selecionado ? sim.mundo.obter(ui.selecionado) : null;
  const chi = c?.classe === 'buraco-negro' ? (c.chi || 0) : 0;
  const rMin = c ? Math.max(1.05 * (1 + Math.sqrt(1 - chi * chi)), c.classe === 'buraco-negro' ? 0 : c.R / (K.G * c.m / K.c ** 2)) : 2.1;
  const r = Math.max(ui.rAvancado || 6, rMin * 1.0001), th = Math.PI / 2 - 0.3;
  const m = chi ? kerrBL(chi) : schwarzschildEsferica(1);
  const x = [0, r, th, 0];
  const G = christoffel(m, x), R = riemann(m, x), Ric = ricci(m, x, R);
  const lista = [];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let d = b; d < 4; d++) if (Math.abs(G[a][b][d]) > 1e-13) lista.push(`Γ<sup>${NOMES[a]}</sup><sub>${NOMES[b]}${NOMES[d]}</sub> = ${num(G[a][b][d], 5)}`);
  const ricMax = Math.max(...Ric.flat().map(Math.abs));
  // tensor de Riemann R^a_bcd (antissimétrico em c, d): só as componentes independentes não nulas, c < d
  const rie = [], rMaxAbs = Math.max(...R.flat(3).map(Math.abs));
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c2 = 0; c2 < 4; c2++) for (let d = c2 + 1; d < 4; d++) {
    const v = R[a][b][c2][d];
    if (Math.abs(v) > 1e-7 * rMaxAbs) rie.push({ v, t: `R<sup>${NOMES[a]}</sup><sub>${NOMES[b]}${NOMES[c2]}${NOMES[d]}</sub> = ${num(v, 4)}` });
  }
  rie.sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
  const Knum = kretschmann(m, x, R), Kfech = chi ? kretschmannKerr(chi, r, th) : 48 / r ** 6;
  const metrica = chi
    ? 'ds² = −(1 − 2Mr/Σ)c²dt² − (4Mar sin²θ/Σ) c dt dφ + (Σ/Δ)dr² + Σ dθ² + (r² + a² + 2Ma²r sin²θ/Σ) sin²θ dφ²<br>Σ = r² + a²cos²θ, Δ = r² − 2Mr + a² (G = c = 1)'
    : 'ds² = −(1 − 2M/r)c²dt² + dr²/(1 − 2M/r) + r²(dθ² + sin²θ dφ²) (G = c = 1, M = GM/c²)';
  return `<div><h3>Métrica ${chi ? 'de Kerr (Boyer–Lindquist)' : 'de Schwarzschild'} ${selo('exata')}</h3>
      <p class="rg-eq">${metrica}</p>
      <p class="rg-nota">${c ? `Para ${esc(c.nome)}${c.classe === 'buraco-negro' ? '' : ' (vale só fora do corpo; o interior não está implementado)'}` : 'Nenhum corpo selecionado: métrica de Schwarzschild genérica'}. Os outros corpos não entram nesta métrica: ela descreve o corpo isolado.</p>
      <label class="rg-campo">Ponto de cálculo: r (em unidades de GM/c²), θ = ${num(th * 180 / Math.PI, 3)}°
        <input type="number" id="rg-r-avancado" step="any" min="${num(rMin, 4)}" value="${+r.toPrecision(6)}"></label></div>
    <div><h3>Símbolos de Christoffel não nulos ${selo('exata')}</h3>
      <p class="rg-nota">Calculados numericamente no ponto (r = ${num(r, 4)} M), por diferenciação automática da métrica. Simétricos nos dois índices de baixo.</p>
      <p class="rg-eq" style="white-space:normal">${lista.join('<br>')}</p></div>
    <div><h3>Tensor de Riemann ${selo('exata')}</h3>
      <p class="rg-nota">Componentes não nulas R<sup>a</sup><sub>bcd</sub> (com c &lt; d; as outras seguem por antissimetria), da maior para a menor. Elas descrevem as marés: como geodésicas vizinhas se aproximam ou se afastam.</p>
      <p class="rg-eq" style="white-space:normal">${rie.slice(0, 16).map((q) => q.t).join('<br>')}${rie.length > 16 ? `<br>… e mais ${rie.length - 16}` : ''}</p></div>
    <div><h3>Curvatura no ponto ${selo('exata')}</h3>
      ${tabela([
        ['Maior componente do tensor de Ricci R<sub>μν</sub>', `${num(ricMax, 2)} (zero: vácuo)`],
        ['Escalar de Ricci R', num(escalarRicci(m, x, R), 2)],
        ['Kretschmann R<sub>αβγδ</sub>R<sup>αβγδ</sup> (numérico)', num(Knum, 6)],
        ['Kretschmann (fórmula fechada)', num(Kfech, 6)]
      ])}
      <p class="rg-nota">O tensor de Riemann é obtido das derivadas de Γ (diferenças finitas de 4ª ordem). Ricci nulo confirma que a métrica é solução da equação de Einstein no vácuo. O escalar de Kretschmann mede a curvatura de forma independente das coordenadas: cresce como 1/r⁶ perto do centro.</p></div>`;
}
/** Grandezas globais do sistema (pelo modelo ativo). E0 é guardada pela interface a cada ▶. */
function gravitacao(sim, ui) {
  const corpos = sim.mundo.lista();
  if (!corpos.length) return { M: 0, E: 0, dE: null, P: 0, L: 0 };
  const E = sim.mundo.energia(), P = Math.hypot(...sim.mundo.momento());
  const L = corpos.reduce((acc, c) => { const l = [c.x[1] * c.v[2] - c.x[2] * c.v[1], c.x[2] * c.v[0] - c.x[0] * c.v[2], c.x[0] * c.v[1] - c.x[1] * c.v[0]]; return acc.map((q, i) => q + c.m * l[i]); }, [0, 0, 0]);
  const dE = ui.E0 != null && ui.E0 !== 0 && ui.versaoE0 === sim.mundo.versao ? (E - ui.E0) / Math.abs(ui.E0) : null;
  return { M: sim.massaTotal, E, dE, P, L: Math.hypot(...L) };
}
const d2 = (a, b) => Math.max(1, (a.x[0] - b.x[0]) ** 2 + (a.x[1] - b.x[1]) ** 2 + (a.x[2] - b.x[2]) ** 2);
