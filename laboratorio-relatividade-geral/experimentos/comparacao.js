/* Diário dos BNs — instrumento "Newton × Einstein": as mesmas perguntas respondidas pela gravitação de Newton e
   pela relatividade geral (geodésicas exatas de Schwarzschild), em unidades geométricas (G = c = M = 1).
   Cenários:
   - orbita   : mesma forma de órbita (periastro 10M, apoastro 30M): elipse fechada × roseta que precessa;
   - mergulho : mesma posição e mesma velocidade inicial (a velocidade circular de Newton em r = 10M):
                Newton mantém a órbita circular; na relatividade a partícula espirala e cai (L < 2√3 GM/c);
   - luz      : um fóton com parâmetro de impacto 7M × uma "partícula de luz" newtoniana com velocidade c;
   - queda    : queda radial a partir do repouso em 10M: o tempo próprio é o MESMO de Newton; o tempo de quem
                observa de longe cresce sem limite perto do horizonte;
   - mercurio : números do Sistema Solar (campo fraco). */

import { K } from '../fisica/constantes.js';
import { kerrSchild } from '../fisica/metricas.js';
import { estadoInicialEstatico, integrarGeodesica, tempoBL } from '../fisica/geodesicas.js';
import { velocidadeLocalPeriastro, precessaoExataGeom, precessaoCampoFraco, desvioLuzExatoGeom, conicaNewtoniana, desvioAcumulado } from '../fisica/orbitas.js';
import { trajetoriaNewtoniana, tempoQuedaNewton } from '../fisica/newton.js';
import { tempoProprioQuedaRadial, tempoCoordenadoQuedaRadial } from '../fisica/schwarzschild.js';
import { resultado, graus, angulo } from './comum.js';
import { num } from '../ui/formatos.js';

export const CENARIOS_COMPARACAO = Object.freeze({
  orbita: 'Órbita perto de um buraco negro',
  mergulho: 'Mesma velocidade inicial perto do horizonte',
  luz: 'Luz passando perto do buraco negro',
  queda: 'Queda em linha reta (tempo próprio × tempo de longe)',
  mercurio: 'Mercúrio e o Sol (campo fraco)'
});

const metrica = kerrSchild(0);
const xy = (pts) => pts.map((p) => [p.x[1], p.x[2]]);

function geodesica(x, v, tipo, opcoes) {
  const est = estadoInicialEstatico(metrica, [0, ...x], v, tipo);
  return integrarGeodesica(metrica, est, { tol: 1e-10, maxPassos: 60000, ...opcoes });
}

/** Calcula um cenário. Devolve { linhas: [{ pontos: [[x, y]] (M), rotulo, tipo: 'gr' | 'newton' }], numeros, grafico }. */
export function calcularCenario(id) {
  if (id === 'orbita') {
    const rp = 10, ra = 30, a = 20, T = 2 * Math.PI * a ** 1.5;
    const gr = geodesica([rp, 0, 0], [0, velocidadeLocalPeriastro(rp, ra), 0], 'temporal', { lambdaMax: 3.2 * T, rMax: 1e4 });
    const pr = precessaoExataGeom(rp, ra);
    return {
      linhas: [{ pontos: xy(gr.pontos), rotulo: 'Relatividade geral (geodésica)', tipo: 'gr' }, { pontos: conicaNewtoniana(rp, ra, 240), rotulo: 'Newton (elipse de Kepler)', tipo: 'newton', fechar: true }],
      numeros: [
        resultado('Avanço do periastro por volta — Einstein', graus(pr), 'exata'),
        resultado('Avanço do periastro por volta — Newton', '0° (a elipse fecha)', 'exata'),
        resultado('Mesmo cálculo pela fórmula de campo fraco', graus(6 * Math.PI / (a * (1 - 0.25))), 'aprox', 'Δφ = 6πGM/(c²a(1 − e²)): longe do buraco negro ela basta; aqui erra bastante.')
      ],
      grafico: { tipo: 'trajetoria' }
    };
  }
  if (id === 'mergulho') {
    const r0 = 10, v = Math.sqrt(1 / r0), T = 2 * Math.PI * r0 ** 1.5;
    const gr = geodesica([r0, 0, 0], [0, v, 0], 'temporal', { lambdaMax: 3 * T, rMax: 1e4 });
    const nt = trajetoriaNewtoniana({ x0: [r0, 0, 0], v0: [0, v, 0], tMax: 2 * T, rMax: 1e4 });
    const L = r0 * v / Math.sqrt(1 - v * v); // L = r·γ·v (velocidade medida por um observador parado; r = coordenada de área)
    return {
      linhas: [{ pontos: xy(gr.pontos), rotulo: 'Relatividade geral: espirala e cai', tipo: 'gr' }, { pontos: nt.pontos.map((p) => p.x), rotulo: 'Newton: órbita circular', tipo: 'newton' }],
      numeros: [
        resultado('Velocidade inicial (igual nos dois)', `${num(v, 4)} c`, 'exata', 'A velocidade de órbita circular de Newton em r = 10 GM/c².'),
        resultado('Destino — Newton', 'órbita circular para sempre', 'exata'),
        resultado('Destino — Einstein', gr.fim === 'capturada' ? 'cai no horizonte' : gr.fim, 'exata'),
        resultado('Momento angular por massa (L)', `${num(L, 4)} GM/c`, 'exata', 'Abaixo de 2√3 ≈ 3,46 GM/c não existe barreira de potencial: nada impede a queda.')
      ],
      grafico: { tipo: 'trajetoria' }
    };
  }
  if (id === 'luz') {
    const b = 7, r0 = 60, X = Math.sqrt(r0 * r0 - b * b);
    const gr = geodesica([-X, b, 0], [1, 0, 0], 'nula', { rMax: r0 * 1.02, lambdaMax: 1e5 });
    const nt = trajetoriaNewtoniana({ x0: [-X, b, 0], v0: [1, 0, 0], tMax: 4 * r0, rMax: r0 * 1.02 });
    const aN = 2 * Math.atan(1 / b), aE = desvioLuzExatoGeom(b);
    return {
      linhas: [{ pontos: xy(gr.pontos), rotulo: 'Relatividade geral (fóton)', tipo: 'gr' }, { pontos: nt.pontos.map((p) => p.x), rotulo: 'Newton (partícula com velocidade c)', tipo: 'newton' }],
      numeros: [
        resultado('Desvio — Einstein (b = 7 GM/c²)', graus(aE), 'exata'),
        resultado('Desvio — partícula newtoniana com velocidade c', graus(aN), 'exata', 'Hipérbole de Newton: α = 2·arctan(GM/(b v²)).'),
        resultado('Desvio medido no fóton desenhado (60 GM/c² de cada lado)', graus(desvioAcumulado(xy(gr.pontos))), 'medida', 'Um pouco menor que o total porque o caminho desenhado não vai até o infinito.'),
        resultado('Longe do corpo, a razão Einstein/Newton tende a', '2', 'aprox', '4GM/(c²b) contra 2GM/(c²b).')
      ],
      grafico: { tipo: 'trajetoria' }
    };
  }
  if (id === 'queda') {
    const r0 = 10, n = 120, t = [], rN = [], tau = [], tc = [];
    for (let i = 0; i <= n; i++) {
      const r = r0 - (r0 - 0.02) * i / n;
      t.push(tempoQuedaNewton(r0, r)); rN.push(r); tau.push(tempoProprioQuedaRadial(r0, r));
      if (r > 2.0005) tc.push([tempoCoordenadoQuedaRadial(r0, r), r]);
    }
    // conferência numérica: geodésica radial até r = 3M (tempo próprio)
    const gr = geodesica([r0, 0, 0], [0, 0, 0], 'temporal', { rAlvo: 3, lambdaMax: 1e4 });
    return {
      linhas: [],
      numeros: [
        resultado('Até r = 2GM/c² — Newton', `${num(tempoQuedaNewton(r0, 2), 5)} GM/c³`, 'exata'),
        resultado('Até r = 2GM/c² — tempo próprio de quem cai', `${num(tempoProprioQuedaRadial(r0, 2), 5)} GM/c³`, 'exata', 'A mesma expressão de Newton (cicloide), com r = coordenada de Schwarzschild.'),
        resultado('Até r = 2GM/c² — tempo de quem observa de longe', 'infinito', 'exata', 'O sinal da queda chega cada vez mais atrasado e avermelhado.'),
        resultado('Até r = 3GM/c² — tempo próprio na geodésica integrada', `${num(gr.lambda, 6)} GM/c³`, 'medida'),
        resultado('Até r = 3GM/c² — fórmula fechada', `${num(tempoProprioQuedaRadial(r0, 3), 6)} GM/c³`, 'exata')
      ],
      grafico: {
        tipo: 'queda',
        curvas: [{ x: t, y: rN, rotulo: 'Newton: r(t)' }, { x: tau, y: rN.map((r) => r), rotulo: 'Einstein: r(τ), tempo próprio' }, { x: tc.map((q) => q[0]), y: tc.map((q) => q[1]), rotulo: 'Einstein: r(t), tempo de longe' }]
      }
    };
  }
  if (id === 'mercurio') {
    const a = 57.909e9, e = 0.2056, P = 87.969 * K.dia, voltas = 100 * K.ano / P;
    const porSeculo = precessaoCampoFraco(K.M_sol, a, e) * voltas;
    return {
      linhas: [],
      numeros: [
        resultado('Avanço do periélio de Mercúrio — Einstein', `${num(porSeculo * 180 / Math.PI * 3600, 4)}″ por século`, 'aprox', 'Campo fraco: 6πGM/(c²a(1 − e²)) por volta. a = 57,909 milhões de km, e = 0,2056.'),
        resultado('Avanço que sobrava sem explicação em Newton', 'cerca de 43″ por século', 'dado', 'O avanço observado é ~574″/século; ~531″ vêm dos outros planetas (Newton). Le Verrier, 1859; Clemence, 1947.'),
        resultado('Desvio da luz rente ao Sol — Einstein', angulo(4 * K.GM_sol / (K.c ** 2 * K.R_sol)), 'aprox'),
        resultado('Desvio da luz rente ao Sol — "Newton"', angulo(2 * K.GM_sol / (K.c ** 2 * K.R_sol)), 'aprox', 'Soldner (1801): metade do valor de Einstein. O eclipse de 1919 (Sobral e Príncipe) decidiu a favor de Einstein.')
      ],
      grafico: null
    };
  }
  throw new RangeError(`Cenário desconhecido: ${id}.`);
}

/** Quão "relativístico" é cada lugar: GM/(c²r) na superfície (ou no horizonte). Usado na tabela de critérios. */
export function criterios() {
  const lista = [
    ['Superfície da Terra', K.GM_terra / (K.c ** 2 * K.R_terra)],
    ['Superfície do Sol', K.GM_sol / (K.c ** 2 * K.R_sol)],
    ['Superfície de uma anã branca (1 M☉, 5 800 km)', K.GM_sol / (K.c ** 2 * 5.8e6)],
    ['Superfície de uma estrela de nêutrons (1,4 M☉, 12 km)', 1.4 * K.GM_sol / (K.c ** 2 * 12e3)],
    ['Horizonte de um buraco negro', 0.5]
  ];
  return lista.map(([nome, x]) => ({ nome, x, regime: x < 1e-5 ? 'Newton basta (correções minúsculas)' : x < 1e-2 ? 'Newton + pequenas correções' : 'Relatividade geral indispensável' }));
}
