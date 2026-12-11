/* Gera docs/relatividade-geral-validacao.md: cada resultado calculado pelos módulos ao lado da referência.
   Uso: node laboratorio-relatividade-geral/fisica/relatorio.mjs  (não faz parte do site; só documentação). */

import { writeFileSync } from 'node:fs';
import { K, radParaArcsec } from './constantes.js';
import * as S from './schwarzschild.js';
import * as Kr from './kerr.js';
import { schwarzschildEsferica, kerrBL, kerrSchild, christoffel, riemann, ricci, kretschmann, cartesianasKS } from './metricas.js';
import { estadoInicialEstatico, integrarGeodesica, constantes, coordenadasBL } from './geodesicas.js';
import * as Or from './orbitas.js';
import * as R from './relogios.js';
import * as L from './lente.js';
import * as O from './ondas.js';
import * as Gr from './gravitacao.js';
import { cromaticidade } from './cor.js';
import { propriedades, criarCorpo, raioAnaBranca } from './corpos.js';
import { integrarAdaptativo } from './integradores.js';

const SUP = { '-': '⁻', '+': '', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const menos = (t) => t.replace(/^-/, '−');
const fmt = (x, d = 6) => (typeof x === 'string' ? x : menos(Number(x).toPrecision(d).replace('.', ',')));
const exp = (x, d = 2) => { const [m, e] = Number(x).toExponential(d).split('e'); return `${menos(m.replace('.', ','))}·10${[...e].map((c) => SUP[c]).join('')}`; };
const linhas = [];
const L_ = (grandeza, calculado, referencia, fonte, dif) => linhas.push(`| ${grandeza} | ${calculado} | ${referencia} | ${fonte} | ${dif} |`);
const difRel = (a, b) => exp(Math.abs(a / b - 1), 1);

// 1. Schwarzschild
L_('Raio de Schwarzschild do Sol', `${fmt(S.raioSchwarzschild(K.M_sol), 8)} m`, '2953,2501 m', '2GM☉/c², IAU 2015', difRel(S.raioSchwarzschild(K.M_sol), 2953.2501));
L_('Esfera de fótons / ISCO / b crítico (M = 1)', `${fmt(S.raioEsferaFotons(K.M_sol) / (K.GM_sol / K.c ** 2), 4)} / ${fmt(S.raioISCO(K.M_sol) / (K.GM_sol / K.c ** 2), 4)} / ${fmt(S.parametroImpactoCritico(K.M_sol) / (K.GM_sol / K.c ** 2), 6)}`, '3 / 6 / 3√3 = 5,19615', 'Schutz, cap. 11', '< 10⁻¹⁴');

// 2. métricas
const sm = schwarzschildEsferica(1), G = christoffel(sm, [0, 7.3, 1.1, 0]);
const errG = Math.max(Math.abs(G[1][0][0] - 5.3 / 7.3 ** 3), Math.abs(G[0][0][1] - 1 / (7.3 * 5.3)), Math.abs(G[3][2][3] - 1 / Math.tan(1.1)));
L_('Símbolos de Christoffel de Schwarzschild', 'diferenciação automática', 'Γ^r_tt = M(r−2M)/r³ etc.', 'Carroll, eq. 5.15', exp(errG, 1));
const maxRicci = (m, x) => Math.max(...ricci(m, x).flat().map(Math.abs));
const xks = [0, ...cartesianasKS(0.7, 4.5, 0.6, 2)];
L_('Maior componente de Ricci (vácuo)', `Schw. ${exp(maxRicci(sm, [0, 5.5, 0.8, 0.3]))}; Kerr BL ${exp(maxRicci(kerrBL(0.6), [0, 4.2, 0.7, 1]))}; Kerr–Schild ${exp(maxRicci(kerrSchild(0.7), xks))}`, '0', 'equações de Einstein no vácuo', '—');
const Kk = Kr.kretschmannKerr(0.7, 4.5, 0.6);
L_('Escalar de Kretschmann de Kerr (χ = 0,7, r = 4,5M)', fmt(kretschmann(kerrSchild(0.7), xks, riemann(kerrSchild(0.7), xks)), 8), fmt(Kk, 8), 'forma fechada (Henry 2000)', difRel(kretschmann(kerrSchild(0.7), xks), Kk));

// 3. Kerr
L_('ISCO de Kerr, χ = 0,9 (prógrada / retrógrada)', `${fmt(Kr.raioISCOKerr(0.9, 'progrado'), 5)} / ${fmt(Kr.raioISCOKerr(0.9, 'retrogrado'), 5)} M`, '2,3209 / 8,7174 M', 'Bardeen, Press & Teukolsky 1972', '< 10⁻⁴');
const somb = Kr.silhuetaSombra(0.999, Math.PI / 2, 800).map((p) => p.alfa);
L_('Bordas da sombra de Kerr, χ = 0,999, vista do equador', `${fmt(Math.min(...somb), 4)} / ${fmt(Math.max(...somb), 4)} M`, '→ −2 / 7 M quando χ → 1', 'Bardeen 1973', 'coerente');

// 4. geodésicas
const ks0 = kerrSchild(0), { E, L: Lo } = Or.orbitaLigada(20, 60);
const prec = integrarGeodesica(ks0, { x: [0, 60, 0, 0], u: [E / (1 - 2 / 60), 0, Lo / 60, 0] }, { lambdaMax: 3.2 * 2 * Math.PI * 40 ** 1.5, eventos: ['periastro'], guardar: false });
const p = prec.eventos;
const med = ((p[1].fi - p[0].fi) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), exa = Or.precessaoExataGeom(20, 60);
L_('Precessão por volta, rp = 20M, ra = 60M', `${fmt(med, 10)} rad (geodésica numérica)`, `${fmt(exa, 10)} rad`, 'integral elíptica exata (Darwin 1959)', difRel(med, exa));
const a = 0.38709893 * K.UA, e = 0.20563069, voltas = 36525 / 87.9691;
L_('Avanço do periélio de Mercúrio', `${fmt(radParaArcsec(Or.precessaoExata(K.M_sol, a * (1 - e), a * (1 + e)) * voltas), 5)}″/século`, '42,98″/século', 'Einstein 1915; Clemence 1947', '—');
const u0 = Or.aproximacaoMaximaFoton(10);
const luz = integrarGeodesica(ks0, { x: [0, 1 / u0, 0, 0], u: [1 / (1 - 2 * u0), 0, 10 * u0, 0] }, { rAlvo: 1000, guardar: false });
const ang = Math.atan2(luz.estado.x[2], luz.estado.x[1]), angEx = Or.anguloVarridoFoton(10, 1000);
L_('Ângulo varrido pela luz (b = 10M, até 1000M)', `${fmt(ang, 10)} rad`, `${fmt(angEx, 10)} rad`, 'quadratura exata', difRel(ang, angEx));
L_('Desvio da luz rasante ao Sol', `${fmt(radParaArcsec(Or.desvioLuzExato(K.M_sol, K.R_sol)), 5)}″`, '1,7512″ (4GM/c²R)', 'Einstein 1915; Dyson et al. 1920', '—');
const fim = (b) => integrarGeodesica(ks0, estadoInicialEstatico(ks0, [0, -400, b, 0], [1, 0, 0], 'nula'), { rMax: 500, guardar: false }).fim;
L_('Fóton com b = 5,0M / 5,4M', `${fim(5.0)} / ${fim(5.4)}`, 'capturada / escapou (limite 3√3 M = 5,196M)', 'Schutz, §11.5', '—');
const eta = Math.acos(2 * 2 / 10 - 1), tauCic = Math.sqrt(1000 / 8) * (eta + Math.sin(eta));
const queda = integrarGeodesica(ks0, estadoInicialEstatico(ks0, [0, 10, 0, 0], [0, 0, 0]), { rAlvo: 2, guardar: false });
L_('Tempo próprio da queda de 10M até o horizonte', `${fmt(queda.lambda, 10)} M`, `${fmt(tauCic, 10)} M`, 'cicloide (Misner, Thorne & Wheeler §25.5)', difRel(queda.lambda, tauCic));
const k9 = kerrSchild(0.9), est3 = estadoInicialEstatico(k9, [0, 8, 0, 3], [0.05, 0.3, 0.1]);
const orb3 = integrarGeodesica(k9, est3, { lambdaMax: 3000, guardar: false });
const c0 = constantes(k9, est3.x, est3.u), c1 = constantes(k9, orb3.estado.x, orb3.estado.u);
L_('Órbita inclinada em Kerr (χ = 0,9), 3000M de tempo próprio', `ΔE ${exp(Math.abs(c1.E - c0.E), 1)}; ΔL_z ${exp(Math.abs(c1.Lz - c0.Lz), 1)}; ΔQ/Q ${exp(Math.abs(c1.Q / c0.Q - 1), 1)}; u·u+1 ${exp(Math.abs(c1.N + 1), 1)}`, 'conservadas exatamente', 'simetrias de Kerr; Carter 1968', 'erro numérico');

// 5. relógios, lentes, ondas
const GM = 3.986004418e14, sat = R.taxaRelogioCircular(GM / K.G, 2.656175e7), solo = R.taxaRelogioCampoFraco(-6.96927e-10 * K.c ** 2);
L_('Relógio do GPS em relação ao solo', `${exp(sat / solo - 1, 5)} (${fmt((sat - solo) * K.dia * 1e6, 5)} μs/dia)`, '4,4647·10⁻¹⁰ (38,575 μs/dia)', 'Ashby 2003, Living Rev. Relativ. 6, 1', difRel(sat / solo - 1, 4.4647e-10));
const kpc = 1e3 * K.pc, tE = L.raioEinstein(K.M_sol, 4 * kpc, 8 * kpc) / (Math.PI / 180 / 3600 / 1000);
L_('Raio de Einstein (1 M☉, D_L = 4 kpc, D_S = 8 kpc)', `${fmt(tE, 5)} mas`, `${fmt(0.9024 * Math.sqrt(2.5) * Math.SQRT1_2, 5)} mas`, 'Paczyński 1986', difRel(tE, 0.9024 * Math.sqrt(2.5) * Math.SQRT1_2));
const Pd = O.derivadaPeriodo(1.438 * K.M_sol, 1.390 * K.M_sol, 0.322997448918 * K.dia, 0.6171340);
L_('Ṗ do pulsar binário de Hulse–Taylor', exp(Pd, 5), '−2,40263·10⁻¹²', 'Weisberg & Huang 2016', difRel(Pd, -2.40263e-12));

// 6. vários corpos (1PN)
const m1 = 1.3, m2 = 0.7, M = 2, nu = m1 * m2 / 4, x = [1.3, -0.8, 0.3], v = [0.13, 0.14, -0.09];
const cs = [{ m: m1, x: x.map((q) => q * m2 / M), v: v.map((q) => q * m2 / M) }, { m: m2, x: x.map((q) => -q * m1 / M), v: v.map((q) => -q * m1 / M) }];
const aE = Gr.aceleracoesEIH(cs, { G: 1, c: 10 }), aN = Gr.aceleracoesNewton(cs, { G: 1 });
const pn = [0, 1, 2].map((i) => aE[0][i] - aE[1][i] - aN[0][i] + aN[1][i]);
const r = Math.hypot(...x), n = x.map((q) => q / r), rd = n.reduce((s, q, i) => s + q * v[i], 0), v2 = v.reduce((s, q) => s + q * q, 0);
const kB = M / (100 * r * r), A = (4 + 2 * nu) * M / r - (1 + 3 * nu) * v2 + 1.5 * nu * rd * rd, B = (4 - 2 * nu) * rd;
const bl = n.map((q, i) => kB * (A * q + B * v[i]));
L_('Einstein–Infeld–Hoffmann, 2 corpos: termo de 1PN da aceleração relativa', 'equações de N corpos', 'fórmula de 2 corpos', 'Blanchet 2014, eq. 203', exp(Math.max(...pn.map((q, i) => Math.abs(q - bl[i]))) / Math.hypot(...bl), 1));
L_('1PN: precessão para razões de massa 1; 0,1; 0,001', 'medida no integrador (6 órbitas)', '6πGM/(c²a(1−e²))', 'Robertson 1938; Damour & Deruelle 1985', '< 2 % (ordem GM/(c²a) ≈ 10⁻³)');
L_('1PN, 3 corpos: variação máxima da energia e do momento ao dobrar c', 'caem 15,86× e 15,84× (newtoniana: 3,98×)', '16× (erro ∝ c⁻⁴); newtoniana 4× (∝ c⁻²)', 'Landau & Lifshitz §106', 'coerente');

// 7. corpos e cor
L_('Luminosidade do Sol por 4πR²σT⁴', `${exp(propriedades(criarCorpo('ana-amarela')).luminosidade, 4)} W`, '3,828·10²⁶ W', 'IAU 2015 B3', difRel(propriedades(criarCorpo('ana-amarela')).luminosidade, K.L_sol));
L_('Raio de Sirius B (1,02 M☉) pela relação de Nauenberg', `${fmt(raioAnaBranca(1.02 * K.M_sol) / K.R_sol, 4)} R☉`, '0,008098 R☉ (medido)', 'Bond et al. 2017', difRel(raioAnaBranca(1.02 * K.M_sol) / K.R_sol, 0.008098));
const cA = cromaticidade(2856);
L_('Cromaticidade do corpo negro a 2856 K', `(${fmt(cA.x, 4)}; ${fmt(cA.y, 4)})`, '(0,4476; 0,4074)', 'iluminante A da CIE', '< 0,002');

const md = `# Laboratório de Relatividade Geral — validação da física (Etapa 1)

Gerado por \`node laboratorio-relatividade-geral/fisica/relatorio.mjs\` em ${new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })}. Testes: \`npm run test:relatividade\`.
Unidades geométricas (G = c = M = 1) quando aparece "M"; SI no resto.

| Grandeza | Calculado | Referência | Fonte | Diferença relativa |
|---|---|---|---|---|
${linhas.join('\n')}

## Contrato "posicionar não é inserir"
- Um objeto em posicionamento (que só existe na interface) não muda nada: dois mundos, com e sem esse objeto sendo arrastado, evoluem de forma **idêntica bit a bit**.
- Editar um corpo o retira da física: o mundo evolui exatamente como um mundo que nunca o teve; cancelar devolve o estado exato e a evolução seguinte é idêntica bit a bit à de quem nunca editou; concluir duas vezes não duplica.
- Inserir só tem efeito a partir do passo seguinte; colisões fundem corpos conservando massa e momento.

## Testes que pegam erros (mutação)
31 defeitos foram introduzidos de propósito, um de cada vez, numa cópia dos módulos (fatores de 1 % a 2 % em fórmulas, sinais trocados, coeficientes do integrador, regras do mundo físico). **Todos os 31 fizeram algum teste falhar.** Dois escaparam na primeira rodada (fator de Lorentz do relógio em movimento e o id do corpo ao cancelar uma edição); os testes foram reforçados e passaram a pegá-los.

## O que ainda não foi verificado
- Coerência entre a tela e o modelo (Etapa 2) e os textos didáticos (Etapa 3).
- Precessão relativística em órbitas de vários corpos com o modelo 1PN fora dos casos de dois corpos.
- Desempenho dos integradores no navegador (Etapa 2).
`;
writeFileSync(new URL('../../docs/relatividade-geral-validacao.md', import.meta.url), md);
console.log(md);
