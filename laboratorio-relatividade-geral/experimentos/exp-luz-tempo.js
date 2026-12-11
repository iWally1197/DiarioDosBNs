/* Diário dos BNs — experimentos com luz e tempo: 8 (desvio gravitacional da luz), 9 (lente gravitacional) e
   10 (dilatação gravitacional do tempo: "O tempo passa diferente no universo?"). */

import { K, comprimentoGeometrico } from '../fisica/constantes.js';
import { parametroImpactoCritico } from '../fisica/schwarzschild.js';
import { desvioLuzExatoGeom } from '../fisica/orbitas.js';
import { distanciaFocalMinima } from '../fisica/lente.js';
import { medirDesvio, curvasDesvio, B_CRITICO } from './desvio.js';
import { estadoLente, PRESETS_LENTE } from './lente.js';
import { CORPOS_RELOGIO, situacoes, comparar } from './relogios.js';
import { resultado, inserir, km, graus, angulo, duracao, MS, fotonParalelo } from './comum.js';
import { num } from '../ui/formatos.js';

/* ------------------------------------------------------------------ 8 */
const CORPOS_DESVIO = {
  bn: { nome: 'Buraco negro (10 M☉)', tipo: 'bn-schwarzschild', ajustes: { nome: 'Buraco negro', m: 10 * MS, chi: 0 }, regiao: 'km500' },
  en: { nome: 'Estrela de nêutrons (1,4 M☉, 12 km)', tipo: 'estrela-neutrons', ajustes: { nome: 'Estrela de nêutrons' }, regiao: 'km50' },
  sol: { nome: 'O Sol', tipo: 'ana-amarela', ajustes: { nome: 'Sol' }, regiao: 'mkm' }
};
/** Menor parâmetro de impacto possível (M): b crítico do buraco negro ou o do raio rasante à superfície. */
function bMinimo(c) {
  const Mg = comprimentoGeometrico(c.m);
  if (c.classe === 'buraco-negro') return B_CRITICO;
  const R = c.R / Mg;
  return R / Math.sqrt(1 - 2 / R);
}
export const DESVIO_LUZ = {
  id: 'desvio-luz', numero: 8, tema: 'Luz e tempo', tempo: '20 min',
  titulo: 'Desvio gravitacional da luz',
  resumo: 'A luz também segue a curvatura do espaço-tempo. Quanto ela se desvia — e por que Einstein previu o dobro de Newton.',
  objetivo: 'Prever como o desvio da luz depende do parâmetro de impacto e comparar a relatividade geral com a hipótese newtoniana e com a medida histórica do eclipse de 1919.',
  modelo: { selo: 'exata', texto: 'Geodésicas nulas exatas de Schwarzschild, integradas a partir de muito longe; comparação com a quadratura exata, com o campo fraco e com Newton.' },
  compreender: {
    basico: [
      'A luz não tem massa, mas segue o caminho mais "reto" do espaço-tempo. Perto de uma grande massa, esse caminho é curvo: a luz se desvia.',
      'No eclipse total de 29 de maio de 1919, expedições em <b>Sobral (Ceará)</b> e na ilha do Príncipe (África) fotografaram estrelas perto do Sol. Elas apareceram deslocadas, como Einstein previa.',
      'Quanto mais perto a luz passa, maior o desvio. Perto de um buraco negro ela pode até dar voltas.'
    ],
    intermediario: [
      'Longe da massa, o desvio é α = 4<var>GM</var>/(<var>c</var>²<var>b</var>), em que <var>b</var> é o <b>parâmetro de impacto</b> (a distância de mira).',
      'Rente ao Sol isso dá 1,75″ (segundos de arco). Tratando a luz como uma partícula comum (Newton, Soldner 1801), sai a metade: 0,87″.',
      'Em 1919: Sobral mediu 1,98″ ± 0,12″ e Príncipe 1,61″ ± 0,30″ (erros prováveis, como se publicava na época; Dyson, Eddington e Davidson, 1920).'
    ],
    avancado: [
      'O desvio exato em Schwarzschild é α = 2∫<sub>0</sub><sup><var>u</var>₀</sup> d<var>u</var>/√(1/<var>b</var>² − <var>u</var>² + 2<var>u</var>³) − π (unidades geométricas), com <var>u</var>₀ a raiz que dá o ponto de máxima aproximação.',
      'O fator 2 em relação a Newton vem de que a luz "sente" tanto a curvatura do tempo (<var>g</var><sub>tt</sub>) quanto a do espaço (<var>g</var><sub>rr</sub>), em partes iguais na 1ª ordem.',
      'Para <var>b</var> → 3√3 <var>GM</var>/<var>c</var>², α diverge como −ln(<var>b</var>/<var>b</var><sub>c</sub> − 1): o fóton dá cada vez mais voltas na esfera de fótons.'
    ]
  },
  controles: [
    { id: 'corpo', rotulo: 'Corpo que desvia a luz', tipo: 'select', opcoes: Object.entries(CORPOS_DESVIO).map(([k, v]) => [k, v.nome]), valor: 'bn' },
    { id: 'b', rotulo: 'Parâmetro de impacto do próximo fóton', tipo: 'range', min: 1, max: 6, passo: 0.005, valor: 1.5, unidade: '× b mínimo', formatar: (v) => `${num(v, 4)} × b mínimo`, reinicia: false }
  ],
  montar(ex) {
    const C = CORPOS_DESVIO[ex.param('corpo')];
    ex.regiao(C.regiao); ex.modelo('newton'); ex.malha(ex.param('corpo') === 'sol' ? 'curvatura' : 'embutida');
    ex.estado.corpo = inserir(ex, C.tipo, C.ajustes, [0, 0, 0]);
    const c = ex.sim.mundo.obter(ex.estado.corpo), Mg = comprimentoGeometrico(c.m), bMin = bMinimo(c);
    Object.assign(ex.estado, { Mg, bMin, medidas: [], ultimo: null });
    ex.sim.definirEscalaFixa(ex.sim.escala.L / K.c / 1.5);
    const fatores = ex.param('corpo') === 'sol' ? [1.0005, 1.5, 2.2] : [1.03, 1.2, 1.5, 2, 3];
    for (const f of fatores) {
      const p = fotonParalelo(ex, c, f * bMin * Mg);
      ex.sim.lancar('foton', p.posicao, p.direcao);
      if (ex.param('corpo') !== 'sol') { const m = medirDesvio(f * bMin); ex.estado.medidas.push({ b: m.bEfetivo, alfa: m.alfa }); }
    }
    ex.vista('cima');
  },
  acoes: [
    { id: 'lancar', rotulo: 'Lançar e medir um fóton com esse b', executar(ex) {
      const c = ex.sim.mundo.obter(ex.estado.corpo), b = ex.param('b') * ex.estado.bMin;
      const p = fotonParalelo(ex, c, b * ex.estado.Mg);
      ex.sim.lancar('foton', p.posicao, p.direcao);
      if (ex.param('corpo') === 'sol') { ex.estado.ultimo = { b, alfa: desvioLuzExatoGeom(b), fim: 'escapou' }; return `Desvio (quadratura exata): ${angulo(ex.estado.ultimo.alfa)}.`; }
      const m = medirDesvio(b);
      ex.estado.ultimo = { b: m.bEfetivo, alfa: m.alfa, fim: m.fim };
      ex.estado.medidas.push({ b: m.bEfetivo, alfa: m.alfa });
      return m.alfa === null ? 'Capturado.' : `Desvio medido na geodésica: ${graus(m.alfa)}.`;
    } }
  ],
  instrumento: { tipo: 'grafico-proprio' },
  grafico(ex) {
    const bMin = ex.estado.bMin;
    if (!bMin) return null;
    const cur = curvasDesvio(Math.max(bMin, B_CRITICO * 1.0005), bMin * 8, 160), med = ex.estado.medidas.filter((m) => m.alfa);
    return {
      titulo: 'Desvio da luz em função do parâmetro de impacto (escalas logarítmicas)',
      x: { simbolo: 'b', unidade: 'GM/c²', log: true }, y: { simbolo: 'α', unidade: 'rad', log: true },
      curvas: [
        { x: cur.b, y: cur.exata, rotulo: 'Einstein, exato' },
        { x: cur.b, y: cur.fraco, rotulo: 'Einstein, campo fraco: 4GM/(c²b)' },
        { x: cur.b, y: cur.newton, rotulo: 'Newton: 2GM/(c²b)' },
        { x: med.map((m) => m.b), y: med.map((m) => m.alfa), rotulo: 'medido nas geodésicas', marcadores: true, traco: 4, largura: 0.01 }
      ],
      linhasV: [{ x: bMin, rotulo: ex.sim.mundo.obter(ex.estado.corpo)?.classe === 'buraco-negro' ? 'b crítico' : 'rente à superfície' }],
      csv: { titulo: 'desvio-da-luz', colunas: [['b', 'GM/c²', Array.from(cur.b)], ['alfa exato', 'rad', Array.from(cur.exata)], ['alfa campo fraco', 'rad', Array.from(cur.fraco)], ['alfa Newton', 'rad', Array.from(cur.newton)]] }
    };
  },
  previsao: {
    pergunta: 'A luz de uma estrela passa rente ao Sol. O desvio previsto pela relatividade geral, comparado ao de uma conta "newtoniana" (luz como partícula), é…',
    opcoes: ['igual', 'o dobro', 'a metade'], certa: 1,
    explicacao: 'Na 1ª ordem, a curvatura do tempo dá o mesmo desvio que Newton e a curvatura do espaço dá outro tanto: 1,75″ contra 0,87″.'
  },
  tarefas: {
    basico: ['Observe o leque de fótons: os mais próximos se curvam mais.', 'Lance um fóton com b = 1,05 × b mínimo e outro com 5 × b mínimo.', 'Escolha "O Sol" e leia o desvio rente à superfície.'],
    intermediario: ['Compare, no gráfico, as curvas de Einstein e de Newton para b grande.', 'Leia os dados de Sobral e Príncipe e decida qual teoria eles confirmam.', 'Com o buraco negro, veja onde o campo fraco deixa de valer.'],
    avancado: ['Mostre que, no gráfico log-log, as curvas de campo fraco são retas de inclinação −1.', 'Encontre o b em que o desvio é de 90°.', 'Explique a divergência logarítmica perto de b crítico.']
  },
  resultados(ex) {
    const c = ex.sim.mundo.obter(ex.estado.corpo);
    if (!c) return [];
    const b = ex.param('b') * ex.estado.bMin, Mg = ex.estado.Mg;
    let exato;
    try { exato = angulo(desvioLuzExatoGeom(b)); } catch { exato = 'sem limite: no b crítico o fóton fica girando na esfera de fótons (ou é capturado)'; }
    const linhas = [
      resultado('Parâmetro de impacto escolhido', km(b * Mg), 'exata'),
      resultado('Desvio — Einstein, exato', exato, 'exata'),
      resultado('Desvio — Einstein, campo fraco (4GM/(c²b))', angulo(4 / b), 'aprox'),
      resultado('Desvio — Newton (2GM/(c²b))', angulo(2 / b), 'aprox', 'Luz tratada como partícula com velocidade c (Soldner, 1801).')
    ];
    if (c.classe === 'buraco-negro') linhas.push(resultado('Parâmetro de impacto crítico', km(parametroImpactoCritico(c.m)), 'exata'));
    if (ex.param('corpo') === 'sol') linhas.push(resultado('Eclipse de 1919', 'Sobral: 1,98″ ± 0,12″ · Príncipe: 1,61″ ± 0,30″', 'dado', 'Dyson, Eddington & Davidson (1920), Phil. Trans. R. Soc. A 220, 291.'));
    if (ex.estado.ultimo?.alfa) linhas.push(resultado('Último fóton medido', `b = ${num(ex.estado.ultimo.b, 5)} GM/c² → ${angulo(ex.estado.ultimo.alfa)}`, 'medida'));
    return linhas;
  },
  perguntas: {
    basico: [
      { pergunta: 'Se a luz não tem massa, por que ela se desvia?', pista: 'Ela segue a geometria do espaço-tempo.', resposta: 'A luz segue o caminho "mais reto" possível no espaço-tempo. Perto de uma massa esse caminho é curvo, com ou sem massa da luz.' },
      { pergunta: 'Por que o eclipse era necessário em 1919?', pista: 'Precisamos ver estrelas perto do Sol.', resposta: 'Só com o Sol encoberto pela Lua dá para fotografar estrelas bem próximas da borda dele e comparar com as posições de quando o Sol está longe.' }
    ],
    intermediario: [
      { pergunta: 'Os dados de 1919 confirmam Einstein ou Newton?', pista: 'Compare 1,98″ ± 0,12″ e 1,61″ ± 0,30″ com 1,75″ e 0,87″.', resposta: 'Os dois valores ficam a menos de 2 incertezas de 1,75″ e longe de 0,87″: favorecem Einstein. Medidas modernas com rádio confirmam a previsão com precisão de 0,01% ou melhor.' },
      { pergunta: 'Como o desvio muda se b dobra?', pista: 'α ∝ 1/b no campo fraco.', resposta: 'Cai pela metade (longe da massa). Perto do buraco negro cai mais rápido que isso.' }
    ],
    avancado: [
      { pergunta: 'De onde vem o fator 2 entre Einstein e Newton?', pista: 'g_tt e g_rr.', resposta: 'Na 1ª ordem, a parte temporal da métrica produz o desvio "newtoniano" e a parte espacial produz um desvio igual. Newton só tem a primeira.' },
      { pergunta: 'O que acontece com α quando b → b_c?', pista: 'Esfera de fótons instável.', resposta: 'O desvio cresce sem limite (logaritmicamente): o fóton dá um número cada vez maior de voltas antes de escapar.' }
    ]
  },
  desafio: {
    texto: 'Com o buraco negro, encontre o parâmetro de impacto em que o fóton é desviado de exatamente 90°.',
    meta: '90°, com 3° de tolerância (use "Lançar e medir")',
    conferir(ex) {
      const u = ex.estado.ultimo;
      if (!u?.alfa) return { ok: false, mensagem: 'Lance e meça um fóton primeiro.' };
      const g = u.alfa * 180 / Math.PI;
      if (Math.abs(g - 90) <= 3) return { ok: true, mensagem: `Isso: b = ${num(u.b, 4)} GM/c² dá ${num(g, 4)}°.` };
      return { ok: false, mensagem: `Este foi desviado de ${num(g, 4)}°. ${g > 90 ? 'Aumente' : 'Diminua'} o b.` };
    }
  },
  professor: 'Conecta com a história da ciência no Brasil (Sobral, 1919). Limitações: o Sol e as estrelas são tratados como corpos esféricos sem rotação; a atmosfera e a coroa solar não entram.'
};

/* ------------------------------------------------------------------ 9 */
export const LENTE = {
  id: 'lente', numero: 9, tema: 'Luz e tempo', tempo: '20 min',
  titulo: 'Lente gravitacional',
  resumo: 'Uma massa no caminho da luz funciona como uma lente: duplica imagens, forma arcos e até anéis.',
  objetivo: 'Relacionar a posição de fonte, lente e observador com o número, a posição e o brilho das imagens, e reconhecer o anel de Einstein.',
  modelo: { selo: 'aprox', texto: 'Lente delgada de massa pontual em campo fraco; distâncias sem expansão do universo; fonte circular uniforme.' },
  compreender: {
    basico: [
      'Se uma estrela ou galáxia fica quase alinhada atrás de outra massa, a luz dela é desviada pelos dois lados: vemos <b>duas imagens</b> — ou um <b>anel</b>, se o alinhamento for perfeito.',
      'É como uma lente de vidro, mas feita de espaço-tempo curvo.',
      'A primeira lente gravitacional foi descoberta em 1979: um quasar "duplo" (Q0957+561), que na verdade era o mesmo quasar visto duas vezes.'
    ],
    intermediario: [
      'O tamanho do efeito é o <b>raio de Einstein</b>: θ<sub>E</sub> = √(4<var>GM</var>/<var>c</var>² · <var>D</var><sub>LS</sub>/(<var>D</var><sub>L</sub><var>D</var><sub>S</sub>)).',
      'Com a fonte a um ângulo β da lente, as imagens ficam em θ<sub>±</sub> = (β ± √(β² + 4θ<sub>E</sub>²))/2, uma de cada lado.',
      'A lente também <b>amplia</b> o brilho. Na Via Láctea, as microlentes (θ<sub>E</sub> de milésimos de segundo de arco) são usadas para descobrir planetas.'
    ],
    avancado: [
      'Equação da lente: β⃗ = θ⃗ − θ<sub>E</sub>² θ⃗/|θ⃗|². A ampliação de cada imagem é 1/|det(∂β⃗/∂θ⃗)|; somando, μ = (<var>u</var>² + 2)/(<var>u</var>√(<var>u</var>² + 4)), com <var>u</var> = β/θ<sub>E</sub> (Paczyński, 1986).',
      'A imagem do céu é calculada por traçado inverso: para cada direção θ⃗ do observador, calcula-se de onde veio a luz (β⃗).',
      'Lentes de galáxias não são pontuais: o modelo pontual dá a ordem de grandeza certa, mas não a forma exata dos arcos.'
    ]
  },
  controles: [
    { id: 'preset', rotulo: 'Situação', tipo: 'select', opcoes: Object.entries(PRESETS_LENTE).map(([k, v]) => [k, v.nome]), valor: 'microlente' },
    { id: 'u', rotulo: 'Posição da fonte (β)', tipo: 'range', min: 0, max: 3, passo: 0.005, valor: 0.5, unidade: 'θ_E', formatar: (v) => `${num(v, 3)} θ_E`, reinicia: false },
    { id: 'rho', rotulo: 'Tamanho da fonte', tipo: 'range', min: 0.02, max: 0.8, passo: 0.005, valor: 0.08, unidade: 'θ_E', formatar: (v) => `${num(v, 3)} θ_E`, reinicia: false },
    { id: 'xL', rotulo: 'Lente entre observador e fonte (D_L/D_S; fixo na situação do Sol)', tipo: 'range', min: 0.05, max: 0.95, passo: 0.01, valor: 0.5, formatar: (v) => num(v, 2), reinicia: false },
    { id: 'fatorM', rotulo: 'Massa da lente (× a da situação)', tipo: 'range', min: 0.1, max: 10, valor: 1, log: true, formatar: (v) => `${num(v, 3)}×`, reinicia: false }
  ],
  montar(ex) {
    const p = PRESETS_LENTE[ex.param('preset')];
    ex.definirParam?.('u', p.u); ex.definirParam?.('rho', p.rho); ex.definirParam?.('xL', Math.round(p.DL / p.DS * 100) / 100 || 0.05); ex.definirParam?.('fatorM', 1);
    ex.regiao('mkm'); ex.modelo('newton'); ex.malha('curvatura');
    if (ex.param('preset') === 'sol') ex.estado.lente = inserir(ex, 'ana-amarela', { nome: 'Sol' }, [0, 0, 0]);
    else if (ex.param('preset') === 'microlente') ex.estado.lente = inserir(ex, 'ana-vermelha', { nome: 'Estrela-lente', m: 0.3 * MS, R: 0.3 * K.R_sol }, [0, 0, 0]);
    ex.estado.preset = p;
  },
  estadoBancada(ex) {
    const p = ex.estado.preset || PRESETS_LENTE[ex.param('preset')];
    const DS = p.DS, DL = p.fixarDL ? p.DL : Math.max(0.05, Math.min(0.95, ex.param('xL'))) * DS;
    return { ...estadoLente({ M: p.M * ex.param('fatorM'), DL, DS, u: ex.param('u'), rho: ex.param('rho'), R: p.R || 0 }), DL, DS, M: p.M * ex.param('fatorM') };
  },
  instrumento: { tipo: 'lente' },
  previsao: {
    pergunta: 'Quando a fonte, a lente e o observador ficam perfeitamente alinhados, o observador vê…',
    opcoes: ['a fonte no lugar de sempre, só mais brilhante', 'duas imagens lado a lado', 'um anel em volta da lente'], certa: 2,
    explicacao: 'Com simetria total, a luz é desviada igualmente para todos os lados e chega como um anel de raio θ_E: o anel de Einstein.'
  },
  tarefas: {
    basico: ['Leve a posição da fonte a 0 e veja o anel.', 'Afaste a fonte (β = 2 θ_E) e conte as imagens.', 'Escolha "Galáxia diante de um quasar".'],
    intermediario: ['Leia as posições θ₊ e θ₋ e confira que ficam em lados opostos.', 'Veja como a ampliação total muda com β.', 'Mude D_L/D_S e observe θ_E.'],
    avancado: ['Confira que a ampliação medida pelos pixels bate com a fórmula de Paczyński.', 'Escolha "O Sol" e explique por que não vemos o anel do Sol daqui.', 'Discuta as limitações da lente pontual para galáxias.']
  },
  resultados(ex) {
    let g;
    try { g = LENTE.estadoBancada(ex); } catch (erro) { return [resultado('Configuração', erro.message, 'exata')]; }
    const linhas = [
      resultado('Raio de Einstein θ_E', angulo(g.thetaE), 'aprox'),
      resultado('Raio de Einstein no plano da lente', g.RE > 0.01 * K.UA ? `${num(g.RE / K.UA, 4)} UA` : km(g.RE), 'aprox'),
      resultado('Imagens (lados opostos da lente)', `${angulo(g.imagens.mais)} e ${angulo(Math.abs(g.imagens.menos))}`, 'aprox'),
      resultado('Ampliação das imagens', g.ampliacoes ? `${num(g.ampliacoes.mais, 4)} e ${num(g.ampliacoes.menos, 4)} (total ${num(g.ampliacoes.total, 4)})` : 'anel: uma fonte pontual teria ampliação infinita', 'aprox'),
      resultado('Regime', g.anel ? 'anel (a fonte cobre a lente)' : g.forte ? 'lente forte: imagens de brilho comparável' : 'lente fraca: a 2ª imagem fica muito fraca', 'aprox')
    ];
    if (g.raioLente > 0) linhas.push(resultado('Raio angular do corpo-lente', `${num(g.raioLente, 3)} θ_E`, 'exata', g.raioLente > 1 ? 'Maior que θ_E: as imagens ficam escondidas atrás do próprio corpo.' : ''));
    if (ex.param('preset') === 'sol') linhas.push(resultado('Distância mínima para o Sol formar um anel visível', `${num(distanciaFocalMinima(K.M_sol, K.R_sol) / K.UA, 4)} UA`, 'aprox', 'R²c²/(4GM): é o "foco" da lente solar.'));
    return linhas;
  },
  perguntas: {
    basico: [
      { pergunta: 'Por que aparecem duas imagens?', pista: 'A luz pode passar pelos dois lados da lente.', resposta: 'Luz que passa por um lado e luz que passa pelo outro são desviadas para o observador: cada caminho dá uma imagem.' },
      { pergunta: 'Quando aparece o anel de Einstein?', pista: 'Simetria.', resposta: 'Quando a fonte fica exatamente atrás da lente: todos os lados são equivalentes e as imagens se juntam num anel.' }
    ],
    intermediario: [
      { pergunta: 'Por que a ampliação cresce quando β diminui?', pista: 'μ ≈ 1/u para u pequeno.', resposta: 'As imagens se esticam em arcos ao longo do anel, cobrindo uma área maior do céu: o brilho total aumenta.' },
      { pergunta: 'Como a microlente revela planetas?', pista: 'O brilho de uma estrela de fundo muda com o tempo.', resposta: 'Uma estrela-lente passa na frente de outra e o brilho sobe e desce. Um planeta da estrela-lente produz um pico extra rápido na curva de brilho.' }
    ],
    avancado: [
      { pergunta: 'Como a imagem do céu é calculada?', pista: 'Traçado inverso.', resposta: 'Para cada pixel (direção θ⃗) aplica-se a equação da lente para obter β⃗; se β⃗ cai dentro da fonte, o pixel acende. A área acesa sobre a área da fonte é a ampliação.' },
      { pergunta: 'Por que não vemos o anel de Einstein do Sol daqui da Terra?', pista: 'Compare θ_E com o tamanho angular do Sol.', resposta: 'θ_E do Sol visto a 1 UA (~41″) é muito menor que o raio angular do Sol (~960″): o anel ficaria escondido atrás dele. Só a partir de ~550 UA o foco existe.' }
    ]
  },
  desafio: {
    texto: 'Posicione a fonte para que o brilho total fique ampliado 10 vezes.',
    meta: 'ampliação total 10, com 5% de tolerância',
    conferir(ex) {
      let g;
      try { g = LENTE.estadoBancada(ex); } catch { return { ok: false, mensagem: 'Configuração inválida.' }; }
      if (!g.ampliacoes) return { ok: false, mensagem: 'Com β = 0 a ampliação de uma fonte pontual não é finita. Afaste um pouco a fonte.' };
      const m = g.ampliacoes.total;
      if (Math.abs(m / 10 - 1) <= 0.05) return { ok: true, mensagem: `Isso: β = ${num(ex.param('u'), 3)} θ_E dá ampliação ${num(m, 4)}.` };
      return { ok: false, mensagem: `Agora a ampliação é ${num(m, 4)}. ${m < 10 ? 'Aproxime' : 'Afaste'} a fonte da lente.` };
    }
  },
  professor: 'Bom para geometria e óptica. Limitações: lente pontual e delgada; sem expansão do universo (para galáxias distantes as distâncias deveriam ser de diâmetro angular).'
};

/* ------------------------------------------------------------------ 10 */
function situacaoAtual(ex, chave) {
  const corpo = ex.sim.mundo.obter(ex.estado.corpo);
  if (!corpo) return null;
  const fator = ex.param(chave === 'A' ? 'fA' : 'fB');
  return situacoes(corpo, ex.param('corpo'), fator).find((s) => s.id === ex.param(chave === 'A' ? 'sitA' : 'sitB')) || null;
}
export const TEMPO = {
  id: 'tempo', numero: 10, tema: 'Luz e tempo', tempo: '20 min',
  titulo: 'O tempo passa diferente no universo?',
  resumo: 'Dois relógios em lugares diferentes: quanto mais fundo no campo gravitacional, mais devagar o tempo passa.',
  objetivo: 'Comparar o tempo próprio de relógios parados e em órbita perto de vários corpos e explicar a diferença entre tempo próprio e tempo coordenado.',
  modelo: { selo: 'exata', texto: 'Métrica de Schwarzschild exterior: relógio parado √(1 − r_s/r); em órbita circular √(1 − 3GM/(c²r)). Corpo esférico, sem rotação.' },
  compreender: {
    basico: [
      'Cada relógio marca o seu próprio tempo, o <b>tempo próprio</b>. Perto de uma massa ele passa mais devagar do que longe dela: é a <b>dilatação gravitacional do tempo</b>.',
      'Não é defeito do relógio: o próprio tempo passa num ritmo diferente. Qualquer relógio — atômico, de pêndulo ou um coração — mostraria o mesmo.',
      'Os satélites GPS precisam corrigir isso todos os dias. Sem a correção, as posições errariam por quilômetros em um dia.'
    ],
    intermediario: [
      'Um relógio parado em <var>r</var> anda no ritmo d<var>τ</var>/d<var>t</var> = √(1 − <var>r</var><sub>s</sub>/<var>r</var>) em relação ao <b>tempo coordenado</b> <var>t</var> (o de relógios parados muito longe).',
      'Em órbita entra também a velocidade: d<var>τ</var>/d<var>t</var> = √(1 − 3<var>GM</var>/(<var>c</var>²<var>r</var>)).',
      'GPS: no chão o relógio atrasa ~60 μs por dia em relação a um relógio distante; em órbita, ~22 μs. O do satélite adianta ~38 μs por dia em relação ao do chão (Ashby, 2003).'
    ],
    avancado: [
      'De d<var>s</var>² = −<var>c</var>²dτ² com d<var>r</var> = dφ = 0 sai dτ/d<var>t</var> = √(−<var>g</var><sub>tt</sub>). Em órbita circular, (dτ/d<var>t</var>)² = 1 − <var>r</var><sub>s</sub>/<var>r</var> − <var>r</var>²Ω²/<var>c</var>², com Ω² = <var>GM</var>/<var>r</var>³ exatamente.',
      'O laboratório calcula 1 − dτ/d<var>t</var> na forma <var>x</var>/(1 + √(1 − <var>x</var>)) para não perder algarismos quando <var>x</var> ~ 10⁻⁹.',
      'Teste clássico: Pound e Rebka (1960) mediram o desvio para o vermelho num prédio de 22,5 m de Harvard, uma variação de 2,5 × 10⁻¹⁵.'
    ]
  },
  controles: [
    { id: 'corpo', rotulo: 'Corpo', tipo: 'select', opcoes: Object.entries(CORPOS_RELOGIO).map(([k, v]) => [k, v.nome]), valor: 'terra' },
    { id: 'sitA', rotulo: 'Relógio A', tipo: 'select', opcoes: (ex) => opcoesRelogio(ex), valor: 'superficie', reinicia: false, aplicar: (ex) => { ex.estado.t0 = ex.sim.tempo; } },
    { id: 'fA', rotulo: 'Distância do relógio A (quando escolhida)', tipo: 'range', min: 1.01, max: 12, passo: 0.01, valor: 1.5, formatar: (v) => `${num(v, 3)} × raio (ou r_s)`, reinicia: false, aplicar: (ex) => { ex.estado.t0 = ex.sim.tempo; } },
    { id: 'sitB', rotulo: 'Relógio B', tipo: 'select', opcoes: (ex) => opcoesRelogio(ex), valor: 'gps', reinicia: false, aplicar: (ex) => { ex.estado.t0 = ex.sim.tempo; } },
    { id: 'fB', rotulo: 'Distância do relógio B (quando escolhida)', tipo: 'range', min: 1.01, max: 12, passo: 0.01, valor: 4, formatar: (v) => `${num(v, 3)} × raio (ou r_s)`, reinicia: false, aplicar: (ex) => { ex.estado.t0 = ex.sim.tempo; } }
  ],
  montar(ex) {
    const chave = ex.param('corpo'), C = CORPOS_RELOGIO[chave];
    ex.regiao(C.regiao); ex.modelo('newton'); ex.malha('curvatura');
    ex.estado.corpo = inserir(ex, C.tipo, C.ajustes, [0, 0, 0]);
    ex.sim.definirEscalaFixa(C.escala);
    ex.estado.t0 = ex.sim.tempo;
    const ids = opcoesRelogio(ex).map(([v]) => v);
    if (!ids.includes(ex.param('sitA'))) ex.definirParam?.('sitA', chave === 'buraco-negro' ? 'parado' : 'superficie');
    if (!ids.includes(ex.param('sitB'))) ex.definirParam?.('sitB', 'distante');
    ex.vista('perspectiva');
  },
  cena(ex) {
    const corpo = ex.sim.mundo.obter(ex.estado.corpo);
    if (!corpo) return null;
    const linhas = [], marcadores = [];
    for (const [k, lado, cor] of [['A', 1, [0.37, 0.83, 1, 1]], ['B', -1, [1, 0.75, 0.38, 1]]]) {
      const s = situacaoAtual(ex, k);
      if (!s || s.tipo === 'distante') continue;
      const ang = k === 'A' ? 0.4 : 0.4 + Math.PI;
      marcadores.push({ x: [s.r * Math.cos(ang), s.r * Math.sin(ang), 0], rotulo: `relógio ${k}`, cor });
      if (s.tipo === 'orbita') linhas.push({ pontos: Array.from({ length: 96 }, (_, i) => { const a = 2 * Math.PI * i / 96; return [s.r * Math.cos(a), s.r * Math.sin(a), 0]; }), cor: [...cor.slice(0, 3), 0.6], fechar: true });
      void lado;
    }
    return { linhas, marcadores };
  },
  instrumento: { tipo: 'relogios' },
  leituraRelogios(ex) {
    const corpo = ex.sim.mundo.obter(ex.estado.corpo), A = situacaoAtual(ex, 'A'), B = situacaoAtual(ex, 'B');
    if (!corpo || !A || !B) return null;
    const t = ex.sim.tempo - (ex.estado.t0 || 0);
    try { return { t, sitA: A, sitB: B, ...comparar(A, B, corpo.m, t) }; } catch (erro) { return { erro: erro.message, sitA: A, sitB: B, t }; }
  },
  previsao: {
    pergunta: 'Um relógio fica parado na superfície de uma estrela de nêutrons (1,4 M☉, 12 km) e outro muito longe. Quando o de longe marca 1 hora, o da superfície marca…',
    opcoes: ['1 hora', 'cerca de 48 minutos', 'cerca de 75 minutos'], certa: 1,
    explicacao: '√(1 − r_s/R) = √(1 − 4,1/12) ≈ 0,81: 0,81 × 60 min ≈ 48,6 min. O relógio da superfície anda mais devagar.'
  },
  tarefas: {
    basico: ['Com a Terra, compare o relógio do chão com o do GPS. Qual adianta?', 'Troque para a estrela de nêutrons e compare superfície × muito longe.', 'Aperte ▶ e veja a diferença acumular.'],
    intermediario: ['Compare "parado" e "em órbita" na mesma distância: qual anda mais devagar? Por quê?', 'Leia a diferença por dia para o GPS (≈ 38 μs).', 'Com o buraco negro, aproxime um relógio parado de r_s.'],
    avancado: ['Escolha órbita em 1,4 r_s perto do buraco negro e leia o erro: por que não existe?', 'Confira a fórmula de órbita √(1 − 3GM/(c²r)) com os números.', 'Discuta o que é o tempo coordenado t.']
  },
  resultados(ex) {
    const L = TEMPO.leituraRelogios(ex);
    if (!L) return [];
    if (L.erro) return [resultado('Situação impossível', L.erro, 'exata')];
    return [
      resultado(`Relógio A — ${L.sitA.nome}`, `ritmo ${num(L.A.taxa, 10)}; atrasa ${duracao(L.A.atrasoDia)} por dia em relação a um relógio distante`, 'exata'),
      resultado(`Relógio B — ${L.sitB.nome}`, `ritmo ${num(L.B.taxa, 10)}; atrasa ${duracao(L.B.atrasoDia)} por dia`, 'exata'),
      resultado('A em relação a B, por dia', `${L.diferencaDia >= 0 ? 'A adianta' : 'A atrasa'} ${duracao(Math.abs(L.diferencaDia))}`, 'exata'),
      resultado('Tempo coordenado desde o início (relógios distantes)', duracao(L.t), 'medida'),
      resultado('Diferença acumulada τ_A − τ_B', duracao(L.diferenca), 'medida'),
      resultado('1 hora no relógio B corresponde, no relógio A, a', duracao(3600 * L.razao), 'exata')
    ];
  },
  perguntas: {
    basico: [
      { pergunta: 'O relógio do satélite GPS adianta ou atrasa em relação ao do chão? Por quê?', pista: 'Ele está mais alto, mas também se move rápido.', resposta: 'Adianta cerca de 38 μs por dia: estar mais alto (menos fundo no campo) faz adiantar mais do que a velocidade faz atrasar.' },
      { pergunta: 'Quem vive no térreo envelhece mais devagar que quem vive no último andar?', pista: 'Sim, mas quanto?', resposta: 'Sim, mas a diferença é minúscula: alguns bilionésimos de segundo ao longo de uma vida. Relógios atômicos a medem mesmo assim.' }
    ],
    intermediario: [
      { pergunta: 'Por que um relógio em órbita anda mais devagar que um parado na mesma distância?', pista: 'Movimento também atrasa relógios.', resposta: 'Além da gravidade, o relógio em órbita se move: a dilatação pela velocidade soma-se à gravitacional.' },
      { pergunta: 'O que é o "tempo coordenado" t?', pista: 'É o tempo de quem?', resposta: 'É o tempo marcado por relógios parados muito longe de qualquer massa. Serve de referência para comparar todos os outros.' }
    ],
    avancado: [
      { pergunta: 'Por que o laboratório recusa uma órbita circular abaixo de 1,5 r_s?', pista: '√(1 − 3GM/(c²r)).', resposta: 'Em r = 3GM/c² (1,5 r_s) só a luz pode orbitar: um relógio precisaria de velocidade c. Abaixo disso não há órbita circular possível.' },
      { pergunta: 'Como dτ/dt sai da métrica para o relógio parado?', pista: 'ds² = −c²dτ².', resposta: 'Com dr = dφ = 0, −c²dτ² = g_tt c²dt², logo dτ/dt = √(−g_tt) = √(1 − r_s/r).' }
    ]
  },
  desafio: {
    texto: 'Com a estrela de nêutrons, coloque o relógio A parado a uma distância em que ele ande 10% mais devagar que um relógio distante.',
    meta: 'ritmo de A = 0,9, com 1% de tolerância',
    conferir(ex) {
      const L = TEMPO.leituraRelogios(ex);
      if (ex.param('corpo') !== 'estrela-neutrons') return { ok: false, mensagem: 'Escolha a estrela de nêutrons como corpo.' };
      if (!L || L.erro) return { ok: false, mensagem: L?.erro || 'Recomece o experimento.' };
      if (L.sitA.tipo !== 'estatico') return { ok: false, mensagem: 'O relógio A precisa estar parado (na superfície ou a uma distância escolhida).' };
      if (Math.abs(L.A.taxa - 0.9) <= 0.009) return { ok: true, mensagem: `Isso: em r = ${km(L.sitA.r)} o ritmo é ${num(L.A.taxa, 4)}.` };
      return { ok: false, mensagem: `Agora o ritmo de A é ${num(L.A.taxa, 4)}. ${L.A.taxa < 0.9 ? 'Afaste' : 'Aproxime'} o relógio.` };
    }
  },
  professor: 'Ótimo para discutir o GPS e a natureza do tempo. Limitações: corpo esférico isolado sem rotação; a rotação da Terra (que também mexe no ritmo dos relógios) não entra.'
};
function opcoesRelogio(ex) {
  const corpo = ex.sim.mundo.obter(ex.estado.corpo);
  if (!corpo) return [['distante', 'Muito longe, parado']];
  return situacoes(corpo, ex.param('corpo'), 2).map((s) => [s.id, s.id === 'parado' ? 'Parado a uma distância escolhida' : s.id === 'orbita' ? 'Em órbita circular a uma distância escolhida' : s.nome]);
}
