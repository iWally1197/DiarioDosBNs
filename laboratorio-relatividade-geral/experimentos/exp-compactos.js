/* Diário dos BNs — experimentos com objetos compactos: 4 (buraco negro de Schwarzschild), 5 (Kerr), 6 (anã branca),
   7 (estrela de nêutrons), 12 (binária de buracos negros) e 13 (binária de estrelas de nêutrons). */

import { K, comprimentoGeometrico, tempoGeometrico } from '../fisica/constantes.js';
import { raioSchwarzschild, raioEsferaFotons, raioISCO, parametroImpactoCritico, raioAngularSombra, mare, kretschmannSchwarzschild, tempoProprioQuedaRadial } from '../fisica/schwarzschild.js';
import { horizontes, raioErgosfera, raioFotonEquatorial, raioISCOKerr, omegaArrasto } from '../fisica/kerr.js';
import { desvioRitmo, desvioVermelhoVelocidade } from '../fisica/relogios.js';
import { anguloVarridoFoton } from '../fisica/orbitas.js';
import { raioAnaBranca, M_CHANDRASEKHAR } from '../fisica/corpos.js';
import { massaChirp, separacaoFinalModelo, tempoAteSeparacao, ciclosOnda, amplitudeOndas, derivadaPeriodo, frequenciaOndas, frequenciaPorTempoRestante } from '../fisica/ondas.js';
import { RoteiroInspiral } from './inspiral.js';
import { resultado, inserir, km, graus, angulo, duracao, MS, fotonParalelo } from './comum.js';
import { num, cientifico } from '../ui/formatos.js';

const kpc = 1e3 * K.pc, Mpc = 1e6 * K.pc;

/* ------------------------------------------------------------------ 4 */
function regiaoBuracoNegro(M) {
  const L = 15 * raioSchwarzschild(M);
  return L <= 5e5 ? 'km500' : L <= 2e6 ? 'km2000' : L <= 1e7 ? 'km1e4' : L <= 1.5 * K.UA ? 'ua15' : 'ua5';
}
export const SCHWARZSCHILD = {
  id: 'schwarzschild', numero: 4, tema: 'Objetos compactos', tempo: '25 min',
  titulo: 'Um buraco negro de Schwarzschild',
  resumo: 'Horizonte, esfera de fótons e a última órbita estável: lance luz e partículas e veja o que escapa.',
  objetivo: 'Reconhecer as regiões características de um buraco negro sem rotação e prever, pelo parâmetro de impacto, se a luz escapa ou é capturada.',
  modelo: { selo: 'exata', texto: 'Métrica de Schwarzschild (coordenadas de Kerr–Schild com spin zero); luz e partículas em geodésicas exatas. O disco brilhante é ilustração.' },
  compreender: {
    basico: [
      'Um <b>buraco negro</b> é uma região do espaço-tempo de onde nada, nem a luz, consegue sair. A fronteira é o <b>horizonte de eventos</b>.',
      'Longe dele, um buraco negro atrai como qualquer corpo de mesma massa: ele não "suga" tudo à sua volta.',
      'Perto do horizonte, a luz pode até dar voltas: na <b>esfera de fótons</b>, a 1,5 vez o raio do horizonte, ela gira em círculos (instáveis).'
    ],
    intermediario: [
      'O raio do horizonte é o raio de Schwarzschild, <var>r</var><sub>s</sub> = 2<var>GM</var>/<var>c</var>² (cerca de 3 km por massa solar).',
      'A esfera de fótons fica em 3<var>GM</var>/<var>c</var>² e a última órbita circular estável (ISCO) em 6<var>GM</var>/<var>c</var>²: abaixo dela, a matéria mergulha.',
      'Um fóton vindo de longe escapa se o seu <b>parâmetro de impacto</b> (a distância de mira) passar de <var>b</var><sub>c</sub> = 3√3 <var>GM</var>/<var>c</var>². É esse valor que define o tamanho da "sombra" fotografada pelo Event Horizon Telescope.'
    ],
    avancado: [
      'Métrica: d<var>s</var>² = −(1 − 2<var>M</var>/<var>r</var>)d<var>t</var>² + (1 − 2<var>M</var>/<var>r</var>)⁻¹d<var>r</var>² + <var>r</var>²dΩ² (<var>G</var> = <var>c</var> = 1). A singularidade de <var>g</var><sub>rr</sub> em <var>r</var> = 2<var>M</var> é das coordenadas: o escalar de Kretschmann, 48<var>M</var>²/<var>r</var>⁶, é finito ali.',
      'Para a luz, (d<var>u</var>/dφ)² = 2<var>u</var>³ − <var>u</var>² + 1/<var>b</var>², com <var>u</var> = <var>M</var>/<var>r</var>. O máximo do potencial efetivo dos fótons está em <var>r</var> = 3<var>M</var>, com <var>b</var><sub>c</sub> = 3√3 <var>M</var>.',
      'A queda radial atravessa o horizonte em tempo próprio finito; o laboratório integra a geodésica em coordenadas de Kerr–Schild, regulares no horizonte.'
    ]
  },
  controles: [
    { id: 'massa', rotulo: 'Massa do buraco negro', tipo: 'select', opcoes: [['5', '5 M☉'], ['10', '10 M☉'], ['30', '30 M☉'], ['4150000', '4,15 milhões de M☉ (Sagittarius A*)']], valor: '10' },
    { id: 'b', rotulo: 'Parâmetro de impacto do fóton', tipo: 'range', min: 0.8, max: 3, passo: 0.005, valor: 1.05, unidade: '× b_c', formatar: (v) => `${num(v, 4)} × b_c`, reinicia: false },
    { id: 'rCirc', rotulo: 'Raio da órbita circular', tipo: 'range', min: 6.2, max: 20, passo: 0.1, valor: 8, unidade: 'GM/c²', formatar: (v) => `${num(v, 3)} GM/c²`, reinicia: false }
  ],
  montar(ex) {
    const M = Number(ex.param('massa')) * MS;
    ex.regiao(regiaoBuracoNegro(M)); ex.modelo('newton'); ex.malha('embutida');
    ex.estado.bn = inserir(ex, 'bn-schwarzschild', { nome: M > 1e3 * MS ? 'Sagittarius A*' : 'Buraco negro', m: M, chi: 0 }, [0, 0, 0]);
    ex.sim.definirEscalaFixa(60 * tempoGeometrico(M));
    ex.estado.ultimo = null;
  },
  acoes: [
    { id: 'foton', rotulo: 'Lançar um fóton com esse parâmetro de impacto', executar(ex) {
      const c = ex.sim.mundo.obter(ex.estado.bn), b = ex.param('b') * parametroImpactoCritico(c.m);
      const p = fotonParalelo(ex, c, b);
      const s = ex.sim.lancar('foton', p.posicao, p.direcao, 0, { medir: true });
      ex.estado.ultimo = { b: ex.param('b'), fim: s.fim };
      return s.fim === 'capturada' ? 'O fóton foi capturado: cruzou o horizonte.' : `O fóton escapou, desviado (no caminho desenhado) de ${graus(s.desvio ?? 0)}.`;
    } },
    { id: 'orbita', rotulo: 'Partícula em órbita circular nesse raio', executar(ex) {
      const r = ex.param('rCirc');
      ex.sim.lancarOrbita(ex.estado.bn, r, r, { voltas: 4 });
      return `Partícula em órbita circular em r = ${num(r, 3)} GM/c²${r < 6 ? ' (instável!)' : ''}.`;
    } },
    { id: 'queda', rotulo: 'Soltar uma partícula do repouso em 10 GM/c²', executar(ex) {
      const c = ex.sim.mundo.obter(ex.estado.bn), Mg = comprimentoGeometrico(c.m);
      ex.sim.lancar('particula', [10 * Mg, 0, 0], [-1, 0, 0], 0);
      return `Ela leva ${duracao(tempoProprioQuedaRadial(10, 2) * tempoGeometrico(c.m))} de tempo próprio até o horizonte. Quem olha de longe nunca a vê cruzar.`;
    } }
  ],
  instrumento: null,
  previsao: {
    pergunta: 'Um fóton passa com parâmetro de impacto um pouco MAIOR que o crítico (b = 1,05 b_c). O que acontece?',
    opcoes: ['Cai no buraco negro', 'Passa quase sem desvio', 'Dá voltas perto da esfera de fótons e escapa muito desviado'], certa: 2,
    explicacao: 'Logo acima de b_c o fóton se aproxima da órbita instável da esfera de fótons, gira em volta do buraco negro e escapa numa direção muito diferente da inicial.'
  },
  tarefas: {
    basico: ['Lance um fóton com b = 1,05 b_c e depois com b = 0,95 b_c.', 'Coloque uma partícula em órbita circular em 8 GM/c².', 'Solte uma partícula do repouso e leia o tempo de queda.'],
    intermediario: ['Encontre, com o controle, o menor b em que o fóton escapa.', 'Compare a ISCO (6GM/c²) com a esfera de fótons (3GM/c²) nos resultados.', 'Troque a massa para Sagittarius A* e compare as marés no horizonte.'],
    avancado: ['No Centro de Controle, confira que a curvatura de Kretschmann é finita no horizonte.', 'Explique por que órbitas circulares entre 3 e 6 GM/c² existem mas são instáveis.', 'Compare o diâmetro previsto da sombra de Sagittarius A* com os 51,8 ± 2,3 μas do anel medido pelo EHT (2022).']
  },
  resultados(ex) {
    const c = ex.sim.mundo.obter(ex.estado.bn);
    if (!c) return [];
    const M = c.m, rs = raioSchwarzschild(M), mareH = mare(M, rs, 2).radial;
    const linhas = [
      resultado('Horizonte de eventos (r_s)', km(rs), 'exata'),
      resultado('Esfera de fótons', km(raioEsferaFotons(M)), 'exata'),
      resultado('Última órbita circular estável (ISCO)', km(raioISCO(M)), 'exata'),
      resultado('Parâmetro de impacto crítico da luz (b_c)', km(parametroImpactoCritico(M)), 'exata'),
      resultado('Maré no horizonte sobre um corpo de 2 m (diferença de aceleração)', `${num(mareH, 3)} m/s²`, 'exata', mareH > 1e3 ? 'Mortal: o corpo seria esticado ("espaguetificação").' : 'Pequena: atravessar o horizonte de um buraco negro gigante não seria sentido.'),
      resultado('Curvatura de Kretschmann no horizonte', `${cientifico(kretschmannSchwarzschild(M, rs), 3)} m⁻⁴`, 'exata')
    ];
    if (M > 1e3 * MS) linhas.push(resultado('Diâmetro da sombra visto da Terra (8,18 kpc)', angulo(2 * raioAngularSombra(M, 8.178 * kpc)), 'exata', 'O EHT mediu um anel de 51,8 ± 2,3 μas (2022); o anel fica um pouco fora da sombra.'));
    if (ex.estado.ultimo) linhas.push(resultado('Último fóton lançado', `b = ${num(ex.estado.ultimo.b, 4)} b_c: ${ex.estado.ultimo.fim === 'capturada' ? 'capturado' : 'escapou'}`, 'medida'));
    return linhas;
  },
  perguntas: {
    basico: [
      { pergunta: 'Se o Sol virasse um buraco negro de mesma massa, a Terra seria sugada?', pista: 'Longe dele, o que importa é a massa.', resposta: 'Não: a órbita da Terra continuaria igual. Só ficaria escuro e frio. Buracos negros não são aspiradores.' },
      { pergunta: 'Por que o fóton com b um pouco maior que o crítico deu voltas?', pista: 'Ele passou perto da esfera de fótons.', resposta: 'Na esfera de fótons a luz pode girar em círculos. Passando perto dela, o fóton gira algumas vezes antes de escapar.' }
    ],
    intermediario: [
      { pergunta: 'Por que não existem órbitas circulares estáveis abaixo de 6 GM/c²?', pista: 'Pense no potencial efetivo: um vale vira uma encosta.', resposta: 'Abaixo da ISCO o potencial efetivo não tem mais um mínimo: qualquer pequena perturbação faz a partícula mergulhar.' },
      { pergunta: 'Por que a maré no horizonte é menor num buraco negro gigante?', pista: 'A maré cai com r³ e o horizonte cresce com M.', resposta: 'A maré no horizonte é ∝ M/r_s³ ∝ 1/M²: quanto maior o buraco negro, mais suave o horizonte.' }
    ],
    avancado: [
      { pergunta: 'A métrica tem g_rr infinito em r = 2M. O espaço-tempo é singular ali?', pista: 'Olhe um escalar de curvatura.', resposta: 'Não: é uma singularidade das coordenadas. O escalar de Kretschmann é finito em r = 2M; a singularidade verdadeira está em r = 0.' },
      { pergunta: 'Por que b_c = 3√3 GM/c² define a sombra vista de longe?', pista: 'Raios com b < b_c vindos do observador terminam no horizonte.', resposta: 'Seguindo os raios de volta a partir do observador, os que têm b < b_c caem no buraco negro: essa região escura tem raio angular b_c/D.' }
    ]
  },
  desafio: {
    texto: 'Encontre o menor parâmetro de impacto com que um fóton escapa.',
    meta: 'um fóton que escapa com b menor que 1,01 b_c',
    conferir(ex) {
      const u = ex.estado.ultimo;
      if (!u) return { ok: false, mensagem: 'Lance um fóton primeiro.' };
      if (u.fim !== 'capturada' && u.b < 1.01) return { ok: true, mensagem: `Isso: com b = ${num(u.b, 4)} b_c o fóton escapou. O limite exato é b_c = 3√3 GM/c².` };
      return { ok: false, mensagem: u.fim === 'capturada' ? 'Este foi capturado: aumente um pouco o b.' : 'Escapou, mas ainda dá para mirar mais perto.' };
    }
  },
  professor: 'Combine com o experimento 8 (desvio da luz). Limitações: buraco negro isolado, sem rotação e sem matéria em volta (o disco é só ilustração).'
};

/* ------------------------------------------------------------------ 5 */
export const KERR = {
  id: 'kerr', numero: 5, tema: 'Objetos compactos', tempo: '25 min',
  titulo: 'Um buraco negro de Kerr (em rotação)',
  resumo: 'Um buraco negro que gira arrasta o espaço-tempo junto: ergosfera, órbitas assimétricas e luz que depende do sentido.',
  objetivo: 'Descrever como a rotação (spin) muda o horizonte, a ergosfera e as órbitas, e reconhecer o arrastamento de referenciais.',
  modelo: { selo: 'exata', texto: 'Métrica de Kerr em coordenadas de Kerr–Schild; luz e partículas em geodésicas exatas no plano do equador.' },
  compreender: {
    basico: [
      'Quase todos os buracos negros reais giram. Um buraco negro em rotação foi descrito por Roy Kerr em 1963.',
      'Ele <b>arrasta o espaço-tempo</b> à sua volta. Perto dele existe uma região, a <b>ergosfera</b>, onde nada consegue ficar parado: tudo é obrigado a girar junto.',
      'A luz que viaja a favor da rotação consegue passar mais perto sem ser capturada do que a luz que viaja contra.'
    ],
    intermediario: [
      'O giro é medido pelo <b>spin</b> χ = <var>cJ</var>/(<var>GM</var>²), de 0 (sem rotação) a quase 1.',
      'O horizonte encolhe com o giro: <var>r</var><sub>+</sub> = (1 + √(1 − χ²)) <var>GM</var>/<var>c</var>². A ergosfera vai até 2<var>GM</var>/<var>c</var>² no equador.',
      'A última órbita estável no sentido da rotação chega a quase <var>GM</var>/<var>c</var>² para χ → 1, e no sentido oposto vai até 9 <var>GM</var>/<var>c</var>².'
    ],
    avancado: [
      'Na métrica de Kerr o termo <var>g</var><sub>tφ</sub> acopla tempo e rotação. Observadores de momento angular nulo giram com ω = −<var>g</var><sub>tφ</sub>/<var>g</var><sub>φφ</sub>; no horizonte, Ω<sub>H</sub> = χ<var>c</var>³/(2<var>GMr</var><sub>+</sub>).',
      'Dentro da ergosfera <var>g</var><sub>tt</sub> > 0: não existe observador estático (o laboratório recusa lançar do repouso ali).',
      'O arrastamento de referenciais da Terra foi medido pelo satélite Gravity Probe B (Everitt e colaboradores, 2011).'
    ]
  },
  controles: [
    { id: 'chi', rotulo: 'Spin χ', tipo: 'range', min: 0, max: 0.998, passo: 0.001, valor: 0.9, formatar: (v) => num(v, 3) },
    { id: 'b', rotulo: 'Parâmetro de impacto dos fótons', tipo: 'range', min: 0.6, max: 2.5, passo: 0.005, valor: 0.95, unidade: '× 3√3 GM/c²', formatar: (v) => `${num(v, 4)} × 3√3 GM/c²`, reinicia: false }
  ],
  montar(ex) {
    const M = 10 * MS;
    ex.regiao('km500'); ex.modelo('newton'); ex.malha('embutida');
    ex.estado.bn = inserir(ex, 'bn-kerr', { nome: 'Buraco negro de Kerr', m: M, chi: ex.param('chi') }, [0, 0, 0]);
    ex.sim.definirEscalaFixa(60 * tempoGeometrico(M));
    ex.estado.fotons = {};
  },
  acoes: [
    { id: 'pro', rotulo: 'Fóton a favor da rotação', executar(ex) { return lancarKerr(ex, -1, 'a favor'); } },
    { id: 'retro', rotulo: 'Fóton contra a rotação (mesmo b)', executar(ex) { return lancarKerr(ex, 1, 'contra'); } },
    { id: 'soltar', rotulo: 'Soltar uma partícula do repouso em 8 GM/c²', executar(ex) {
      const c = ex.sim.mundo.obter(ex.estado.bn), Mg = comprimentoGeometrico(c.m);
      ex.sim.lancar('particula', [8 * Mg, 0, 0], [-1, 0, 0], 0);
      return 'Solta do repouso, ela não cai em linha reta: é arrastada no sentido da rotação.';
    } }
  ],
  instrumento: null,
  previsao: {
    pergunta: 'Dois fótons com o mesmo parâmetro de impacto passam por lados opostos de um buraco negro que gira. Qual é capturado mais facilmente?',
    opcoes: ['O que vai a favor da rotação', 'O que vai contra a rotação', 'Nenhum: o giro não muda nada'], certa: 1,
    explicacao: 'Contra a rotação, a esfera de fótons e o parâmetro crítico são maiores: com o mesmo b, o fóton "contra" é capturado e o fóton "a favor" pode escapar.'
  },
  tarefas: {
    basico: ['Lance um fóton a favor e outro contra a rotação, com o mesmo b.', 'Solte uma partícula do repouso e observe o caminho.', 'Mude o spin para 0 e repita: o que muda?'],
    intermediario: ['Compare as ISCO prógrada e retrógrada nos resultados.', 'Ache um b em que o fóton a favor escapa e o contra é capturado.', 'Leia a frequência de rotação do horizonte.'],
    avancado: ['No Centro de Controle, compare g_tt dentro e fora da ergosfera.', 'Relacione Ω_H com χ e r₊.', 'Explique por que um observador estático não existe dentro da ergosfera.']
  },
  resultados(ex) {
    const c = ex.sim.mundo.obter(ex.estado.bn);
    if (!c) return [];
    const chi = c.chi || 0, Mg = comprimentoGeometrico(c.m), h = horizontes(chi);
    const OmH = chi / (2 * h.externo) / tempoGeometrico(c.m);
    const linhas = [
      resultado('Horizonte externo r₊', km(h.externo * Mg), 'exata'),
      resultado('Horizonte interno r₋', km(h.interno * Mg), 'exata'),
      resultado('Ergosfera (no equador)', km(raioErgosfera(chi, Math.PI / 2) * Mg), 'exata'),
      resultado('ISCO a favor / contra a rotação', `${km(raioISCOKerr(chi, 'progrado') * Mg)} / ${km(raioISCOKerr(chi, 'retrogrado') * Mg)}`, 'exata'),
      resultado('Órbita circular de fótons a favor / contra', `${km(raioFotonEquatorial(chi, 'progrado') * Mg)} / ${km(raioFotonEquatorial(chi, 'retrogrado') * Mg)}`, 'exata'),
      resultado('Rotação do horizonte, Ω_H/2π', `${num(OmH / (2 * Math.PI), 4)} voltas por segundo`, 'exata'),
      resultado('Velocidade angular de arrasto em 8 GM/c²', `${num(omegaArrasto(chi, 8, Math.PI / 2) / tempoGeometrico(c.m) / (2 * Math.PI), 4)} voltas por segundo`, 'exata')
    ];
    for (const [k, t] of [['pro', 'Fóton a favor'], ['retro', 'Fóton contra']]) if (ex.estado.fotons?.[k]) linhas.push(resultado(t, ex.estado.fotons[k], 'medida'));
    return linhas;
  },
  perguntas: {
    basico: [
      { pergunta: 'O que a palavra "arrastar" quer dizer aqui?', pista: 'Pense numa colher girando no mel.', resposta: 'A rotação do buraco negro faz o próprio espaço-tempo à sua volta "girar junto": até uma partícula solta do repouso passa a girar no mesmo sentido.' },
      { pergunta: 'Por que a luz a favor da rotação escapa mais facilmente?', pista: 'Ela é "ajudada" pelo arrasto.', resposta: 'O arrasto favorece quem se move no mesmo sentido: a luz a favor pode passar mais perto sem ser capturada.' }
    ],
    intermediario: [
      { pergunta: 'O que acontece com o horizonte quando o spin aumenta?', pista: 'Leia r₊ com χ = 0 e χ = 0,998.', resposta: 'Ele encolhe: de 2 GM/c² (sem rotação) até perto de GM/c² (rotação máxima).' },
      { pergunta: 'Por que existem duas ISCO diferentes?', pista: 'Sentidos opostos de órbita.', resposta: 'Órbitas a favor da rotação são estabilizadas pelo arrasto e podem chegar mais perto; contra a rotação, a ISCO fica mais longe.' }
    ],
    avancado: [
      { pergunta: 'O que define a borda da ergosfera?', pista: 'Olhe o sinal de g_tt.', resposta: 'É onde g_tt = 0 (limite estático): dentro dela ∂_t deixa de ser tipo tempo e nenhum observador pode ficar parado em relação às estrelas distantes.' },
      { pergunta: 'Por que Ω_H depende de χ e de r₊?', pista: 'Ω_H = χ/(2r₊) em unidades geométricas.', resposta: 'O horizonte gira com a velocidade angular dos observadores de momento angular nulo ali, ω(r₊) = χ/(r₊² + χ²) = χ/(2r₊).' }
    ]
  },
  desafio: {
    texto: 'Ajuste o spin para que a órbita estável mais interna a favor da rotação fique abaixo de 3 GM/c² (metade do valor sem rotação).',
    meta: 'ISCO prógrada < 3 GM/c²',
    conferir(ex) {
      const c = ex.sim.mundo.obter(ex.estado.bn);
      const r = raioISCOKerr(c?.chi || 0, 'progrado');
      if (r < 3) return { ok: true, mensagem: `Isso: com χ = ${num(c.chi, 3)} a ISCO prógrada fica em ${num(r, 4)} GM/c².` };
      return { ok: false, mensagem: `Agora a ISCO prógrada está em ${num(r, 4)} GM/c². Aumente o spin.` };
    }
  },
  professor: 'Use depois do experimento 4. Limitações: lançamentos no plano do equador; o disco é ilustração; spin máximo de 0,998 (limite de Thorne).'
};
function lancarKerr(ex, lado, nome) {
  const c = ex.sim.mundo.obter(ex.estado.bn), b = ex.param('b') * parametroImpactoCritico(c.m);
  const p = fotonParalelo(ex, c, b, lado);
  const s = ex.sim.lancar('foton', p.posicao, p.direcao);
  const texto = `b = ${num(ex.param('b'), 4)} × 3√3 GM/c²: ${s.fim === 'capturada' ? 'capturado' : 'escapou'}`;
  ex.estado.fotons[lado < 0 ? 'pro' : 'retro'] = texto;
  return `Fóton ${nome} da rotação — ${texto}.`;
}

/* ------------------------------------------------------------------ 6 */
export const ANA_BRANCA = {
  id: 'ana-branca', numero: 6, tema: 'Objetos compactos', tempo: '15 min',
  titulo: 'Uma anã branca',
  resumo: 'Uma estrela do tamanho da Terra com a massa do Sol: quanto mais massa, menor ela fica.',
  objetivo: 'Relacionar a massa e o raio de uma anã branca e comparar o desvio gravitacional para o vermelho previsto com o medido em Sirius B.',
  modelo: { selo: 'aprox', texto: 'Raio pela relação massa–raio de Nauenberg (1972, gás de elétrons degenerados, aproximada); campo externo exato de Schwarzschild.' },
  compreender: {
    basico: [
      'Quando uma estrela como o Sol esgota o combustível, o núcleo encolhe até virar uma <b>anã branca</b>: cerca de uma massa solar num volume parecido com o da Terra.',
      'Ela não desaba porque os elétrons, espremidos, "resistem" a ficar no mesmo estado (é um efeito quântico chamado <b>degenerescência</b>).',
      'Surpresa: quanto mais massa, <b>menor</b> a anã branca. Acima de cerca de 1,4 massa solar ela não se sustenta.'
    ],
    intermediario: [
      'Esse limite é o <b>limite de Chandrasekhar</b> (≈ 1,44 <var>M</var>☉ para carbono e oxigênio).',
      'A luz que sai da superfície perde energia ao subir: chega avermelhada. O desvio, expresso como velocidade, é <var>v</var> = <var>cz</var> ≈ <var>GM</var>/(<var>Rc</var>).',
      'Em Sirius B, a anã branca vizinha de Sirius, o Telescópio Espacial Hubble mediu 80,65 ± 0,77 km/s (Joyce e colaboradores, 2018).'
    ],
    avancado: [
      'Relação de Nauenberg: <var>R</var> ≈ 0,0112 <var>R</var>☉ √((<var>M</var>/<var>M</var><sub>Ch</sub>)<sup>−2/3</sup> − (<var>M</var>/<var>M</var><sub>Ch</sub>)<sup>2/3</sup>), com <var>M</var><sub>Ch</sub> = 5,816/μ<sub>e</sub>² <var>M</var>☉.',
      'Exato em Schwarzschild: 1 + <var>z</var> = (1 − <var>r</var><sub>s</sub>/<var>R</var>)<sup>−1/2</sup>. Com <var>GM</var>/(<var>Rc</var>²) ~ 10⁻⁴, a 1ª ordem já basta.',
      'A compacidade de uma anã branca (~10⁻⁴) é cem vezes a do Sol, mas mil vezes menor que a de uma estrela de nêutrons.'
    ]
  },
  controles: [
    { id: 'massa', rotulo: 'Massa da anã branca', tipo: 'range', min: 0.2, max: 1.44, passo: 0.001, valor: 1.02, unidade: 'M☉', formatar: (v) => `${num(v, 4)} M☉` }
  ],
  montar(ex) {
    ex.regiao('km1e4'); ex.modelo('newton'); ex.malha('curvatura');
    ex.estado.ab = inserir(ex, 'ana-branca', { nome: 'Anã branca', m: ex.param('massa') * MS }, [0, 0, 0]);
    ex.sim.definirEscalaFixa(60);
  },
  instrumento: { tipo: 'grafico-proprio' },
  grafico(ex) {
    const n = 120, M = [], R = [];
    for (let i = 0; i < n; i++) { const m = 0.15 + (1.449 - 0.15) * i / (n - 1); M.push(m); R.push(raioAnaBranca(m * MS) / 1e3); }
    const c = ex.sim.mundo.obter(ex.estado.ab);
    return {
      titulo: 'Relação massa–raio das anãs brancas (Nauenberg)', x: { simbolo: 'M', unidade: 'M☉', zero: true }, y: { simbolo: 'R', unidade: 'km', zero: true },
      curvas: [{ x: M, y: R, rotulo: 'Nauenberg (1972)' }], linhasH: [{ y: 6371, rotulo: 'raio da Terra' }], linhasV: [{ x: M_CHANDRASEKHAR / MS, rotulo: 'limite de Chandrasekhar' }],
      pontos: c ? [{ x: c.m / MS, y: c.R / 1e3, rotulo: 'esta anã branca', cor: '#5fe0b0' }] : [],
      csv: { titulo: 'massa-raio-ana-branca', colunas: [['massa', 'M☉', M], ['raio', 'km', R]] }
    };
  },
  previsao: {
    pergunta: 'Se a massa da anã branca aumentar, o raio dela…',
    opcoes: ['aumenta', 'diminui', 'fica igual'], certa: 1,
    explicacao: 'Mais massa aperta mais os elétrons degenerados, que só resistem ficando mais juntos: o raio diminui, até zero no limite de Chandrasekhar (no modelo).'
  },
  tarefas: {
    basico: ['Aumente a massa e veja o raio nos resultados e no gráfico.', 'Compare o raio com o da Terra.', 'Leve a massa perto de 1,44 M☉.'],
    intermediario: ['Compare o desvio para o vermelho do modelo com o de Sirius B.', 'Calcule a densidade média e compare com a da água.', 'Leia o atraso do relógio na superfície.'],
    avancado: ['Compare 1 + z exato com a 1ª ordem GM/(Rc²).', 'Explique por que a relação de Nauenberg leva R a zero no limite de Chandrasekhar.', 'Por que o raio medido de Sirius B (≈ 5 600 km) difere um pouco do previsto aqui?']
  },
  resultados(ex) {
    const c = ex.sim.mundo.obter(ex.estado.ab);
    if (!c) return [];
    const rho = 3 * c.m / (4 * Math.PI * c.R ** 3);
    return [
      resultado('Raio', `${km(c.R)} (${num(c.R / 6.371e6, 3)} × o da Terra)`, 'aprox'),
      resultado('Densidade média', `${cientifico(rho, 3)} kg/m³ (${num(rho / 1e3 / 1e6, 3)} t por cm³)`, 'aprox'),
      resultado('Gravidade na superfície', `${cientifico(K.G * c.m / c.R ** 2, 3)} m/s²`, 'aprox'),
      resultado('Compacidade GM/(Rc²)', num(K.G * c.m / (c.R * K.c ** 2), 3), 'exata'),
      resultado('Desvio para o vermelho, como velocidade (c·z)', `${num(desvioVermelhoVelocidade(c.m, c.R) / 1e3, 4)} km/s`, 'exata', 'Para este raio do modelo.'),
      resultado('Sirius B — medido pelo Hubble', '80,65 ± 0,77 km/s', 'dado', 'Joyce et al. (2018), MNRAS 481, 2361.'),
      resultado('Atraso do relógio na superfície', `${duracao(desvioRitmo({ tipo: 'estatico', M: c.m, r: c.R }) * K.dia)} por dia`, 'exata'),
      resultado('Fração do limite de Chandrasekhar', `${num(100 * c.m / M_CHANDRASEKHAR, 3)}%`, 'aprox')
    ];
  },
  perguntas: {
    basico: [
      { pergunta: 'Por que uma anã branca com mais massa é menor?', pista: 'A gravidade aperta mais; quem resiste?', resposta: 'A pressão dos elétrons degenerados só cresce se eles ficarem mais juntos. Com mais massa, a estrela precisa encolher para se equilibrar.' },
      { pergunta: 'O que acontece acima de ~1,4 M☉?', pista: 'Limite de Chandrasekhar.', resposta: 'A pressão dos elétrons não consegue mais segurar a gravidade: a estrela colapsa (ou explode como supernova do tipo Ia, se estiver ganhando massa).' }
    ],
    intermediario: [
      { pergunta: 'O que o "desvio para o vermelho gravitacional" mede?', pista: 'A luz perde energia ao sair do campo.', resposta: 'Quanto a luz emitida na superfície chega avermelhada para quem está longe. É o mesmo efeito do atraso dos relógios: lá embaixo o tempo passa mais devagar.' },
      { pergunta: 'Por que o valor do modelo não bate exatamente com Sirius B?', pista: 'Que hipóteses o modelo usa?', resposta: 'O raio vem de uma relação aproximada (sem temperatura, sem composição exata). Com o raio medido de Sirius B, a previsão fica perto dos 80 km/s observados.' }
    ],
    avancado: [
      { pergunta: 'Quando vale usar só a 1ª ordem, z ≈ GM/(Rc²)?', pista: 'Compare o termo seguinte, (3/2)(GM/(Rc²))².', resposta: 'Com GM/(Rc²) ~ 10⁻⁴, o termo seguinte é ~10⁻⁸: a 1ª ordem basta. Numa estrela de nêutrons (~0,2) isso já não vale.' },
      { pergunta: 'Por que a relação massa–raio é decrescente?', pista: 'Gás degenerado: P ∝ ρ^{5/3} (não relativístico) ou ρ^{4/3} (relativístico).', resposta: 'No regime não relativístico o equilíbrio dá R ∝ M^{−1/3}; quando os elétrons ficam relativísticos (P ∝ ρ^{4/3}), não há equilíbrio estável acima de M_Ch, e R → 0 no modelo.' }
    ]
  },
  desafio: {
    texto: 'Encontre a massa em que a anã branca tem o mesmo raio da Terra (6 371 km).',
    meta: 'raio de 6 371 km, com 3% de tolerância',
    conferir(ex) {
      const c = ex.sim.mundo.obter(ex.estado.ab);
      if (!c) return { ok: false, mensagem: 'Recomece o experimento.' };
      if (Math.abs(c.R / 6.371e6 - 1) <= 0.03) return { ok: true, mensagem: `Isso: ${num(c.m / MS, 4)} M☉ dá ${km(c.R)}.` };
      return { ok: false, mensagem: `Agora o raio é ${km(c.R)}. ${c.R > 6.371e6 ? 'Aumente' : 'Diminua'} a massa.` };
    }
  },
  professor: 'Liga física de estrelas, mecânica quântica (degenerescência) e relatividade (desvio para o vermelho). Limitações: relação de Nauenberg aproximada, sem temperatura nem rotação.'
};

/* ------------------------------------------------------------------ 7 */
export const ESTRELA_NEUTRONS = {
  id: 'estrela-neutrons', numero: 7, tema: 'Objetos compactos', tempo: '20 min',
  titulo: 'Uma estrela de nêutrons',
  resumo: 'Mais massa que o Sol numa esfera de 12 km: a luz se curva tanto que dá para ver mais da metade da superfície.',
  objetivo: 'Calcular a compacidade de uma estrela de nêutrons e interpretar dois efeitos fortes: o atraso dos relógios na superfície e a curvatura da luz que deixa ver mais da metade da estrela.',
  modelo: { selo: 'exata', texto: 'Exterior exato de Schwarzschild; luz em geodésicas exatas. O interior da estrela (equação de estado) não é simulado.' },
  compreender: {
    basico: [
      'Uma <b>estrela de nêutrons</b> é o núcleo que sobra de uma estrela muito maciça depois de uma supernova: cerca de 1,4 massa solar numa esfera de uns 12 km — o tamanho de uma cidade.',
      'Uma colher de chá do seu material teria uma massa de cerca de 2 bilhões de toneladas.',
      'A gravidade na superfície é tão forte que a luz se curva muito: de longe, dá para ver mais da metade da estrela ao mesmo tempo.'
    ],
    intermediario: [
      'A <b>compacidade</b> <var>GM</var>/(<var>Rc</var>²) é cerca de 0,17: a superfície fica a menos de 3 raios de Schwarzschild do centro.',
      'Um relógio na superfície anda cerca de 20% mais devagar que um relógio distante: d<var>τ</var>/d<var>t</var> = √(1 − <var>r</var><sub>s</sub>/<var>R</var>).',
      'A maior massa medida com segurança é a do pulsar PSR J0740+6620, cerca de 2,08 massas solares (Fonseca e colaboradores, 2021).'
    ],
    avancado: [
      'Um fóton emitido tangente à superfície tem <var>b</var> = <var>R</var>/√(1 − 2<var>M</var>/<var>R</var>) e varre o ângulo ψ<sub>máx</sub> = ∫ d<var>u</var>/√(1/<var>b</var>² − <var>u</var>² + 2<var>u</var>³) até o infinito. A fração visível da superfície é (1 − cos ψ<sub>máx</sub>)/2.',
      'O limite de Buchdahl (<var>R</var> > 9<var>r</var><sub>s</sub>/8) vale para qualquer estrela estática em equilíbrio na relatividade geral.',
      'Se <var>R</var> < 1,5 <var>r</var><sub>s</sub>, a esfera de fótons fica fora da estrela.'
    ]
  },
  controles: [
    { id: 'massa', rotulo: 'Massa', tipo: 'range', min: 1.1, max: 2.3, passo: 0.01, valor: 1.4, unidade: 'M☉', formatar: (v) => `${num(v, 3)} M☉` },
    { id: 'raio', rotulo: 'Raio', tipo: 'range', min: 10, max: 14, passo: 0.05, valor: 12, unidade: 'km', formatar: (v) => `${num(v, 3)} km` }
  ],
  montar(ex) {
    ex.regiao('km50'); ex.modelo('newton'); ex.malha('embutida');
    ex.estado.en = inserir(ex, 'estrela-neutrons', { nome: 'Estrela de nêutrons', m: ex.param('massa') * MS, R: ex.param('raio') * 1e3 }, [0, 0, 0]);
    ex.sim.definirEscalaFixa(1e-4);
  },
  acoes: [
    { id: 'rasante', rotulo: 'Fóton emitido rente à superfície', executar(ex) {
      const c = ex.sim.mundo.obter(ex.estado.en);
      const s = ex.sim.lancar('foton', [c.R * 1.0005, 0, 0], [0, 1, 0]);
      return s.fim === 'capturada' || s.fim === 'colidiu' ? 'O fóton voltou para a estrela: ela é mais compacta que a esfera de fótons.' : 'O fóton saiu curvando bastante em volta da estrela.';
    } },
    { id: 'leque', rotulo: 'Leque de fótons saindo de um ponto da superfície', executar(ex) {
      const c = ex.sim.mundo.obter(ex.estado.en);
      for (const g of [0, 30, 60, 80, 89]) { const a = g * Math.PI / 180; ex.sim.lancar('foton', [c.R * 1.0005, 0, 0], [Math.cos(a), Math.sin(a), 0]); }
      return 'Cinco fótons saíram do mesmo ponto em direções de 0° a 89° em relação à vertical.';
    } }
  ],
  instrumento: null,
  previsao: {
    pergunta: 'Olhando uma estrela de nêutrons de muito longe, que fração da superfície dá para ver de uma só vez?',
    opcoes: ['Menos da metade', 'Exatamente a metade', 'Mais da metade'], certa: 2,
    explicacao: 'A luz que sai de pontos "atrás" da borda é curvada na nossa direção. Com 1,4 M☉ e 12 km, vê-se cerca de três quartos da superfície.'
  },
  tarefas: {
    basico: ['Lance o leque de fótons e veja as curvas.', 'Leia quanto mais devagar anda um relógio na superfície.', 'Aumente a massa e veja a fração visível crescer.'],
    intermediario: ['Compare a gravidade na superfície com a da Terra.', 'Calcule a velocidade de escape em unidades de c.', 'Ajuste massa e raio até a esfera de fótons sair da estrela.'],
    avancado: ['Confira a fração visível com o ângulo ψ_máx dos resultados.', 'Compare g de Newton com a aceleração própria relativística na superfície.', 'Discuta o limite de Buchdahl e o de causalidade.']
  },
  resultados(ex) {
    const c = ex.sim.mundo.obter(ex.estado.en);
    if (!c) return [];
    const rs = raioSchwarzschild(c.m), Mg = comprimentoGeometrico(c.m), Rm = c.R / Mg, x = rs / c.R;
    const d = desvioRitmo({ tipo: 'estatico', M: c.m, r: c.R });
    let visivel = null, psi = null;
    try { const b = Rm / Math.sqrt(1 - 2 / Rm); psi = anguloVarridoFoton(b); visivel = (1 - Math.cos(psi)) / 2; } catch { /* mais compacta que a esfera de fótons */ }
    return [
      resultado('Compacidade GM/(Rc²)', num(K.G * c.m / (c.R * K.c ** 2), 4), 'exata'),
      resultado('Raio de Schwarzschild / raio', `${km(rs)} / ${km(c.R)} (R = ${num(c.R / rs, 3)} r_s)`, 'exata'),
      resultado('Ritmo de um relógio na superfície', `${num(1 - d, 4)} (1 s lá = ${num(1 / (1 - d), 4)} s longe)`, 'exata'),
      resultado('Desvio para o vermelho z da superfície', num(1 / (1 - d) - 1, 4), 'exata'),
      resultado('Gravidade na superfície: Newton / aceleração própria', `${cientifico(K.G * c.m / c.R ** 2, 3)} / ${cientifico(K.G * c.m / c.R ** 2 / Math.sqrt(1 - x), 3)} m/s²`, 'exata', 'Na relatividade, quem fica parado na superfície sente GM/(R²√(1 − r_s/R)).'),
      resultado('Velocidade de escape (medida na superfície)', `${num(Math.sqrt(x), 3)} c`, 'exata'),
      resultado('Fração da superfície visível de longe', visivel === null ? 'a estrela está dentro da esfera de fótons' : `${num(100 * visivel, 3)}% (ψ_máx = ${graus(psi)})`, 'exata'),
      resultado('Densidade média', `${cientifico(3 * c.m / (4 * Math.PI * c.R ** 3), 3)} kg/m³`, 'exata')
    ];
  },
  perguntas: {
    basico: [
      { pergunta: 'Por que dá para ver mais da metade da estrela?', pista: 'O que acontece com a luz que sai da parte de trás?', resposta: 'A gravidade curva a luz que sai de trás da borda e a traz na nossa direção. Por isso vemos cerca de 3/4 da superfície.' },
      { pergunta: 'Um relógio na superfície anda mais rápido ou mais devagar?', pista: 'Campo muito forte.', resposta: 'Mais devagar: cerca de 20% em relação a um relógio distante.' }
    ],
    intermediario: [
      { pergunta: 'Por que a velocidade de escape fica perto de 0,6c?', pista: 'v_esc/c = √(r_s/R).', resposta: 'Com R ≈ 2,9 r_s, √(r_s/R) ≈ 0,59: é preciso quase 60% da velocidade da luz para escapar da superfície.' },
      { pergunta: 'Por que existe uma massa máxima para estrelas de nêutrons?', pista: 'A gravidade cresce mais rápido que a pressão dos nêutrons.', resposta: 'Acima de ~2–2,3 M☉ nenhuma pressão conhecida segura a estrela: ela colapsa em buraco negro. O valor exato depende da equação de estado da matéria nuclear.' }
    ],
    avancado: [
      { pergunta: 'Como se obtém a fração visível sem aproximações?', pista: 'Fóton tangente à superfície.', resposta: 'O fóton tangente tem b = R/√(1 − 2M/R); o ângulo que ele varre até o infinito, ψ_máx, é o ponto mais afastado ainda visível. A área visível é (1 − cos ψ_máx)/2 da esfera.' },
      { pergunta: 'Qual a diferença entre g de Newton e a aceleração própria?', pista: 'Quem fica parado está acelerado na relatividade.', resposta: 'Ficar parado exige aceleração própria GM/(R²√(1 − r_s/R)), que diverge no horizonte. Para uma estrela de nêutrons é ~24% maior que GM/R².' }
    ]
  },
  desafio: {
    texto: 'Ajuste massa e raio para que a estrela fique mais compacta que a esfera de fótons (R < 1,5 r_s).',
    meta: 'R < 1,5 r_s',
    conferir(ex) {
      const c = ex.sim.mundo.obter(ex.estado.en);
      if (!c) return { ok: false, mensagem: 'Recomece o experimento.' };
      const q = c.R / raioSchwarzschild(c.m);
      if (q < 1.5) return { ok: true, mensagem: `Isso: R = ${num(q, 3)} r_s. Uma estrela assim está no limite do que a teoria permite (causalidade).` };
      return { ok: false, mensagem: `Agora R = ${num(q, 3)} r_s. Aumente a massa e diminua o raio.` };
    }
  },
  professor: 'Ponte entre astrofísica nuclear e relatividade. Limitações: só o exterior é exato; o interior (equação de estado) não é modelado; sem rotação nem campo magnético.'
};

/* ------------------------------------------------------------------ 12 e 13 */
function binaria(cfg) {
  return {
    ...cfg.base,
    controles: [
      { id: 'm1', rotulo: 'Massa do corpo 1', tipo: 'range', ...cfg.m1, unidade: 'M☉', formatar: (v) => `${num(v, 3)} M☉` },
      { id: 'm2', rotulo: 'Massa do corpo 2', tipo: 'range', ...cfg.m2, unidade: 'M☉', formatar: (v) => `${num(v, 3)} M☉` },
      { id: 'a0', rotulo: 'Separação inicial', tipo: 'range', ...cfg.a0, unidade: 'km', formatar: (v) => `${num(v, 4)} km` },
      { id: 'D', rotulo: 'Distância até a Terra (para h)', tipo: 'range', ...cfg.D, log: true, unidade: 'Mpc', formatar: (v) => `${num(v, 3)} Mpc`, reinicia: false, aplicar: (ex, v) => { if (ex.estado.roteiro) ex.estado.roteiro.D = v * Mpc; } },
      { id: 'iota', rotulo: 'Inclinação da órbita vista da Terra', tipo: 'range', min: 0, max: 90, passo: 1, valor: 0, unidade: '°', formatar: (v) => `${num(v, 2)}°`, reinicia: false, aplicar: (ex, v) => { if (ex.estado.roteiro) ex.estado.roteiro.iota = v * Math.PI / 180; } }
    ],
    montar(ex) {
      const m1 = ex.param('m1') * MS, m2 = ex.param('m2') * MS, a0 = ex.param('a0') * 1e3;
      ex.regiao(cfg.regiao); ex.modelo('newton'); ex.malha('curvatura');
      const aj = (m, i) => (cfg.tipo === 'bn-schwarzschild' ? { nome: `Buraco negro ${i}`, m, chi: 0 } : { nome: `Estrela de nêutrons ${i}`, m, R: 12e3 });
      ex.estado.c1 = inserir(ex, cfg.tipo, aj(m1, 1), [a0 / 2, 0, 0]);
      ex.estado.c2 = inserir(ex, cfg.tipo, aj(m2, 2), [-a0 / 2, 0, 0]);
      const rot = new RoteiroInspiral({ id1: ex.estado.c1, id2: ex.estado.c2, a0, D: ex.param('D') * Mpc, iota: ex.param('iota') * Math.PI / 180 });
      try { rot.iniciar(ex.sim.mundo); } catch (erro) { ex.estado.erro = erro.message; return; }
      ex.estado.roteiro = rot;
      ex.sim.definirDinamica(rot);
      ex.vista('cima');
    },
    instrumento: { tipo: 'binaria', comparar: cfg.comparar },
    resultados(ex) {
      if (ex.estado.erro) return [resultado('Configuração', ex.estado.erro, 'exata')];
      const r = ex.estado.roteiro;
      if (!r?.estado) return [];
      const e = r.estado, M = r.m1 + r.m2, Mc = massaChirp(r.m1, r.m2);
      const linhas = [
        resultado('Massa de chirp ℳ', `${num(Mc / MS, 4)} M☉`, 'exata', 'ℳ = (m₁m₂)^{3/5}/(m₁ + m₂)^{1/5}: é ela que controla o "chirp".'),
        resultado('Separação agora', km(e.a), 'aprox'),
        resultado('Velocidade orbital relativa', `${num(Math.sqrt(K.G * M / e.a) / K.c, 3)} c`, 'aprox'),
        resultado('Frequência das ondas agora', `${num(e.fOnda, 4)} Hz`, 'aprox'),
        resultado('Frequência das ondas no fim do modelo', `${num(frequenciaOndas(r.m1, r.m2, r.aFim), 4)} Hz`, 'aprox'),
        resultado('Tempo até o fim do modelo', duracao(Math.max(0, r.tFim - r.t)), 'aprox'),
        resultado('Ciclos de onda até o fim do modelo', num(r.terminado ? 0 : ciclosOnda(r.m1, r.m2, e.a, r.aFim), 4), 'aprox'),
        resultado('Amplitude h na Terra agora', cientifico(amplitudeOndas(Mc, e.fOnda, r.D) * (1 + Math.cos(r.iota) ** 2) / 2, 3), 'aprox', 'Deformação relativa do espaço: um braço de 4 km do LIGO muda de h × 4 km.'),
        resultado('Fim do modelo', r.terminado ? 'atingido — a fusão não é simulada' : `em ${km(r.aFim)}`, 'aprox')
      ];
      return linhas.concat(cfg.extras ? cfg.extras(ex) : []);
    }
  };
}

export const BINARIA_BN = binaria({
  tipo: 'bn-schwarzschild', regiao: 'km2000',
  m1: { min: 5, max: 80, passo: 0.5, valor: 36 }, m2: { min: 5, max: 80, passo: 0.5, valor: 29 },
  a0: { min: 700, max: 3000, passo: 10, valor: 1500 }, D: { min: 10, max: 2000, valor: 410 },
  comparar: [['Buracos negros 36 + 29 M☉ (como GW150914)', 36, 29], ['Estrela de nêutrons + buraco negro 1,4 + 10 M☉', 1.4, 10], ['Estrelas de nêutrons 1,4 + 1,4 M☉', 1.4, 1.4]],
  base: {
    id: 'binaria-bn', numero: 12, tema: 'Ondas gravitacionais', tempo: '25 min',
    titulo: 'Sistema binário de buracos negros',
    resumo: 'Dois buracos negros em órbita perdem energia em ondas gravitacionais, se aproximam e "cantam" cada vez mais agudo.',
    objetivo: 'Explicar por que a órbita de uma binária compacta encolhe e reconhecer o "chirp" (frequência e amplitude crescentes) no sinal das ondas.',
    modelo: { selo: 'aprox', texto: 'Inspiral de Peters–Mathews: órbita circular, ondas na aproximação quadrupolar, fase de ordem newtoniana. Termina em 6GM/c²; a fusão não é simulada.' },
    compreender: {
      basico: [
        'Massas em movimento acelerado produzem <b>ondas gravitacionais</b>: ondulações do próprio espaço-tempo que viajam à velocidade da luz.',
        'Elas levam energia embora. Por isso, dois buracos negros em órbita se aproximam aos poucos, giram cada vez mais rápido e acabam se fundindo.',
        'Em 14 de setembro de 2015, os detectores LIGO registraram pela primeira vez esse "canto": dois buracos negros de cerca de 36 e 29 massas solares, a uns 1,3 bilhão de anos-luz (evento GW150914).'
      ],
      intermediario: [
        'A frequência das ondas é o dobro da frequência da órbita. Ela sobe cada vez mais rápido: é o <b>chirp</b>, "pio" em inglês.',
        'A amplitude <var>h</var> é a deformação relativa do espaço. Para GW150914 ela chegou a cerca de 10⁻²¹: cada braço de 4 km do LIGO mudou de comprimento cerca de um milésimo do diâmetro de um próton.',
        'A separação diminui segundo d<var>a</var>/d<var>t</var> = −(64/5)<var>G</var>³<var>m</var>₁<var>m</var>₂(<var>m</var>₁ + <var>m</var>₂)/(<var>c</var>⁵<var>a</var>³).'
      ],
      avancado: [
        'Na fórmula do quadrupolo, a potência irradiada é <var>P</var> = (32/5)(<var>G</var>⁴/<var>c</var>⁵)(<var>m</var>₁<var>m</var>₂)²(<var>m</var>₁ + <var>m</var>₂)/<var>a</var>⁵.',
        'A evolução da frequência depende só da massa de chirp: <var>f</var>(τ) = (1/π)(5/(256τ))<sup>3/8</sup>(<var>Gℳ</var>/<var>c</var>³)<sup>−5/8</sup>, com τ o tempo até a coalescência.',
        'Perto de 6<var>GM</var>/<var>c</var>² as velocidades passam de 0,4<var>c</var>: as correções pós-newtonianas e depois a relatividade numérica (fusão e "ringdown") são indispensáveis. Por isso o modelo para ali.'
      ]
    },
    previsao: {
      pergunta: 'Conforme os buracos negros se aproximam, a frequência das ondas…',
      opcoes: ['diminui', 'fica constante', 'aumenta cada vez mais depressa'], certa: 2,
      explicacao: 'Com a órbita menor, a volta é mais rápida e as ondas levam ainda mais energia: a aproximação acelera e a frequência dispara (chirp).'
    },
    tarefas: {
      basico: ['Aperte ▶ e acompanhe a órbita encolher até o fim do modelo.', 'Observe o gráfico de h(t): a onda fica mais rápida e mais alta.', 'Mude as massas e repita.'],
      intermediario: ['Leia a frequência no fim do modelo e compare com 4 400 Hz/(M/M☉).', 'Afaste a binária (distância até a Terra) e veja h diminuir.', 'Compare as curvas f(τ) das três binárias no gráfico de comparação.'],
      avancado: ['Mostre que f(τ) depende só da massa de chirp.', 'Mude a inclinação e explique a mudança de h₊.', 'Discuta por que o modelo deixa de valer perto de 6GM/c².']
    },
    perguntas: {
      basico: [
        { pergunta: 'Por que os buracos negros se aproximam?', pista: 'As ondas levam algo embora.', resposta: 'As ondas gravitacionais carregam energia da órbita. Com menos energia, a órbita encolhe.' },
        { pergunta: 'O que a fusão produz que o laboratório não mostra?', pista: 'Leia a mensagem do fim do modelo.', resposta: 'Um único buraco negro, que "vibra" e se acomoda (ringdown). Isso exige supercomputadores (relatividade numérica).' }
      ],
      intermediario: [
        { pergunta: 'Por que a amplitude h é tão pequena?', pista: 'Olhe a distância e a constante G/c⁴.', resposta: 'h cai com a distância (1/D) e é proporcional a (Gℳ/c²)^{5/3}: mesmo eventos enormes chegam aqui como deformações de 10⁻²¹.' },
        { pergunta: 'Binárias com mais massa terminam com frequência maior ou menor?', pista: 'f no fim ∝ 1/M.', resposta: 'Menor: a separação final 6GM/c² cresce com M, e a órbita ali é mais lenta. Binárias de estrelas de nêutrons terminam em ~1,5 kHz; de buracos negros grandes, em dezenas de Hz.' }
      ],
      avancado: [
        { pergunta: 'Por que só a massa de chirp aparece na evolução da frequência?', pista: 'Combine dE/dt (quadrupolo) com E = −Gm₁m₂/(2a).', resposta: 'Substituindo a(f) por Kepler em dE/dt = −P, a equação para df/dt fica proporcional a ℳ^{5/3} f^{11/3}: as massas aparecem só nessa combinação (na ordem newtoniana).' },
        { pergunta: 'Como a inclinação ι muda h₊ e h×?', pista: 'h₊ ∝ (1 + cos²ι)/2, h× ∝ cos ι.', resposta: 'De frente (ι = 0) as duas polarizações têm a mesma amplitude (onda circular); de lado (ι = 90°) h× some e h₊ cai à metade.' }
      ]
    },
    desafio: {
      texto: 'Ajuste as massas para que, no fim do modelo, as ondas tenham frequência de 100 Hz.',
      meta: '100 Hz, com 5% de tolerância',
      conferir(ex) {
        const r = ex.estado.roteiro;
        if (!r) return { ok: false, mensagem: ex.estado.erro || 'Recomece o experimento.' };
        const f = frequenciaOndas(r.m1, r.m2, r.aFim);
        if (Math.abs(f / 100 - 1) <= 0.05) return { ok: true, mensagem: `Isso: ${num(f, 4)} Hz com massa total de ${num((r.m1 + r.m2) / MS, 3)} M☉.` };
        return { ok: false, mensagem: `Agora termina em ${num(f, 4)} Hz. ${f > 100 ? 'Aumente' : 'Diminua'} a massa total.` };
      }
    },
    professor: 'Use com o vídeo ou o áudio do GW150914 (LIGO). Limitações: órbita circular, fase newtoniana, sem spins; termina em 6GM/c² e não simula a fusão; distâncias sem expansão do universo.'
  }
});

export const BINARIA_EN = binaria({
  tipo: 'estrela-neutrons', regiao: 'km500',
  m1: { min: 1.1, max: 2.3, passo: 0.01, valor: 1.4 }, m2: { min: 1.1, max: 2.3, passo: 0.01, valor: 1.4 },
  a0: { min: 40, max: 300, passo: 1, valor: 100 }, D: { min: 5, max: 500, valor: 40 },
  comparar: [['Estrelas de nêutrons 1,4 + 1,4 M☉', 1.4, 1.4], ['Como GW170817: 1,46 + 1,27 M☉', 1.46, 1.27], ['Buracos negros 36 + 29 M☉', 36, 29]],
  extras: () => {
    const mp = 1.438 * MS, mc = 1.390 * MS, Pb = 0.322997448918 * K.dia, e = 0.6171340;
    return [
      resultado('Pulsar de Hulse–Taylor: dPb/dt previsto pela relatividade', cientifico(derivadaPeriodo(mp, mc, Pb, e), 4), 'aprox', 'Peters (1964), com as massas medidas: 1,438 e 1,390 M☉.'),
      resultado('Pulsar de Hulse–Taylor: medido (corrigido)', '−2,398 × 10⁻¹² (razão medido/previsto = 0,9983 ± 0,0016)', 'dado', 'Weisberg & Huang (2016), ApJ 829, 55.')
    ];
  },
  base: {
    id: 'binaria-en', numero: 13, tema: 'Ondas gravitacionais', tempo: '20 min',
    titulo: 'Sistema binário de estrelas de nêutrons',
    resumo: 'Duas estrelas de nêutrons em espiral: milhares de voltas, ondas que terminam acima de 1 000 Hz e o pulsar que confirmou as ondas.',
    objetivo: 'Comparar binárias de estrelas de nêutrons e de buracos negros e ligar o encolhimento da órbita à medida do pulsar de Hulse–Taylor.',
    modelo: { selo: 'aprox', texto: 'Inspiral de Peters–Mathews (órbita circular, quadrupolo). Termina no contato das superfícies (≈ 24 km) ou em 6GM/c²; marés e fusão não são simuladas.' },
    compreender: {
      basico: [
        'Em 1974, Russell Hulse e Joseph Taylor descobriram um pulsar (uma estrela de nêutrons que pisca como um farol) em órbita com outra estrela de nêutrons.',
        'Medindo os pulsos por anos, viram a órbita encolher exatamente como Einstein previa para a perda de energia em ondas gravitacionais. Ganharam o Nobel de 1993.',
        'Em 17 de agosto de 2017, o LIGO e o Virgo ouviram duas estrelas de nêutrons se fundindo (GW170817), e telescópios no mundo inteiro viram a explosão.'
      ],
      intermediario: [
        'Estrelas de nêutrons têm pouca massa comparadas a buracos negros: a órbita encolhe devagar e o sistema dá milhares de voltas no intervalo que o LIGO consegue ouvir.',
        'Como elas são compactas mas têm superfície, o modelo termina quando as superfícies se tocam (~24 km de separação).',
        'Para o pulsar de Hulse–Taylor, a relatividade geral prevê que o período orbital diminui cerca de 76 microssegundos por ano.'
      ],
      avancado: [
        'Para órbitas excêntricas, Peters (1964) dá d<var>P</var><sub>b</sub>/d<var>t</var> ∝ <var>f</var>(<var>e</var>) = (1 + 73<var>e</var>²/24 + 37<var>e</var>⁴/96)/(1 − <var>e</var>²)<sup>7/2</sup>; com <var>e</var> = 0,617, <var>f</var>(<var>e</var>) ≈ 11,8.',
        'Perto do contato, as marés deformam as estrelas e mudam a fase do sinal: isso mede a equação de estado da matéria nuclear (não incluído aqui).',
        'GW170817 mostrou que as ondas gravitacionais viajam à velocidade da luz: o surto de raios gama chegou cerca de 1,7 s depois, após 130 milhões de anos de viagem.'
      ]
    },
    previsao: {
      pergunta: 'Comparada a uma binária de buracos negros de 36 + 29 M☉, a binária de estrelas de nêutrons termina o modelo com ondas de frequência…',
      opcoes: ['menor', 'maior', 'igual'], certa: 1,
      explicacao: 'Com menos massa, a órbita final é menor e muito mais rápida: cerca de 1,5 kHz, contra ~68 Hz da binária de buracos negros.'
    },
    tarefas: {
      basico: ['Aperte ▶ e acompanhe as voltas cada vez mais rápidas.', 'Leia a frequência final e compare com a da binária de buracos negros.', 'Veja o resultado do pulsar de Hulse–Taylor.'],
      intermediario: ['Mude a separação inicial e veja quanto tempo dura o inspiral.', 'Compare as curvas f(τ) das três binárias.', 'Calcule quantas voltas faltam até o contato.'],
      avancado: ['Compare dPb/dt previsto com o medido no pulsar de Hulse–Taylor.', 'Explique o papel do fator f(e) para a órbita excêntrica do pulsar.', 'Discuta por que as marés importam no fim do inspiral.']
    },
    perguntas: {
      basico: [
        { pergunta: 'Como o pulsar de Hulse–Taylor "provou" as ondas antes do LIGO?', pista: 'A órbita encolhia.', resposta: 'O período da órbita diminuía no ritmo exato da energia levada pelas ondas, segundo a relatividade geral. Era uma prova indireta.' },
        { pergunta: 'Por que esta binária dá muito mais voltas que a de buracos negros?', pista: 'Menos massa, perda de energia mais lenta.', resposta: 'A perda de energia cresce com as massas; com menos massa, a órbita encolhe devagar e há muito mais voltas antes do fim.' }
      ],
      intermediario: [
        { pergunta: 'Por que o modelo termina antes de 6GM/c² às vezes?', pista: 'Estrelas de nêutrons têm superfície.', resposta: 'Com 12 km de raio, as superfícies se tocam quando a separação chega a ~24 km, que é perto de 6GM/c² para 2,8 M☉.' },
        { pergunta: 'O que significa o pulsar ter dPb/dt ≈ −2,4 × 10⁻¹²?', pista: 'É uma variação em segundos por segundo.', resposta: 'O período orbital encurta 2,4 × 10⁻¹² s a cada segundo — cerca de 76 μs por ano —, como prevê a perda de energia em ondas.' }
      ],
      avancado: [
        { pergunta: 'Por que a excentricidade aumenta tanto a emissão?', pista: 'A potência cresce muito no periastro (∝ 1/r⁵).', resposta: 'No periastro as estrelas ficam muito mais próximas e rápidas; como a emissão cresce com 1/r⁵, a média em uma volta fica ~12 vezes maior que numa órbita circular de mesmo semieixo.' },
        { pergunta: 'O que GW170817 revelou sobre a velocidade das ondas?', pista: 'Raios gama chegaram 1,7 s depois.', resposta: 'Que a diferença entre a velocidade das ondas gravitacionais e a da luz é menor que ~10⁻¹⁵ dela.' }
      ]
    },
    desafio: {
      texto: 'Escolha a separação inicial para que o inspiral dure 10 segundos até o fim do modelo.',
      meta: '10 s, com 5% de tolerância',
      conferir(ex) {
        const r = ex.estado.roteiro;
        if (!r) return { ok: false, mensagem: ex.estado.erro || 'Recomece o experimento.' };
        const T = tempoAteSeparacao(r.m1, r.m2, r.a0, r.aFim);
        if (Math.abs(T / 10 - 1) <= 0.05) return { ok: true, mensagem: `Isso: ${duracao(T)} a partir de ${km(r.a0)}.` };
        return { ok: false, mensagem: `Agora dura ${duracao(T)}. ${T < 10 ? 'Aumente' : 'Diminua'} a separação inicial.` };
      }
    },
    professor: 'Liga o Nobel de 1993 (Hulse–Taylor) ao de 2017 (LIGO). Limitações: órbita circular na animação (o pulsar é excêntrico: só o dPb/dt usa e); sem marés nem fusão.'
  }
});

export { frequenciaPorTempoRestante };
