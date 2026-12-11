/* Diário dos BNs — experimentos de espaço-tempo e órbitas: 1 (Terra), 2 (órbita da Terra), 3 (planeta perto de
   estrela compacta), 11 (precessão do periastro), 14 (Newton × Einstein) e 15 (construção livre).
   Textos: frases curtas, termo técnico definido na primeira vez, grandezas em <var>. Números só das funções. */

import { K, comprimentoGeometrico } from '../fisica/constantes.js';
import { raioSchwarzschild } from '../fisica/schwarzschild.js';
import { desvioRitmo } from '../fisica/relogios.js';
import { precessaoCampoFraco, precessaoExataGeom, conicaNewtoniana, orbitaLigada } from '../fisica/orbitas.js';
import { limiteRoche } from '../fisica/campo.js';
import { calcularCenario, CENARIOS_COMPARACAO } from './comparacao.js';
import { resultado, inserir, km, ua, kms, graus, angulo, duracao, MS, MT } from './comum.js';
import { num } from '../ui/formatos.js';

const dia = K.dia, ano = K.ano;
const periodoKepler = (M, a) => 2 * Math.PI * Math.sqrt(a ** 3 / (K.G * M));

/* ------------------------------------------------------------------ 1 */
export const TERRA = {
  id: 'terra', numero: 1, tema: 'Espaço-tempo e órbitas', tempo: '15 min',
  titulo: 'A Terra deformando o espaço-tempo',
  resumo: 'Quanto a Terra curva o espaço-tempo à sua volta — e por que isso basta para nos manter no chão.',
  objetivo: 'Relacionar a massa de um corpo com a curvatura que ele produz e explicar por que um efeito minúsculo no ritmo do tempo é suficiente para produzir a gravidade que sentimos.',
  modelo: { selo: 'exata', texto: 'Fora da Terra vale a métrica de Schwarzschild (Terra esférica, sem rotação). A malha mostra −Φ/c² exagerado para caber na tela.' },
  compreender: {
    basico: [
      'Para Einstein, a gravidade não é uma força puxando à distância. Uma massa <b>curva o espaço-tempo</b> — o "tecido" formado pelo espaço e pelo tempo juntos — e os corpos livres seguem o caminho mais "reto" possível nessa geometria curva.',
      'Perto da Terra quase toda a curvatura está no <b>tempo</b>: um relógio no chão anda um pouco mais devagar que um relógio no alto. A diferença é de cerca de uma parte em um bilhão, mas é ela que faz uma pedra cair.',
      'A malha do laboratório é uma <b>representação</b>, não uma cama elástica: o afundamento foi ampliado muitas vezes para que você consiga enxergá-lo.'
    ],
    intermediario: [
      'O tamanho da curvatura é medido pelo <b>raio de Schwarzschild</b>, <var>r</var><sub>s</sub> = 2<var>GM</var>/<var>c</var>². Para a Terra ele vale menos de 1 cm, enquanto o raio da Terra é de 6 371 km.',
      'Na superfície, o potencial gravitacional dividido por <var>c</var>² é Φ/<var>c</var>² = −<var>GM</var>/(<var>Rc</var>²) ≈ −7 × 10⁻¹⁰. Esse número mede tanto o atraso dos relógios quanto a profundidade desenhada na malha (modo "Curvatura").',
      'Exemplo real: em 2010, relógios atômicos do NIST mediram a diferença de ritmo entre dois relógios separados por apenas 33 cm de altura (Chou e colaboradores, revista Science).'
    ],
    avancado: [
      'Fora da Terra: d<var>s</var>² = −(1 − <var>r</var><sub>s</sub>/<var>r</var>)<var>c</var>²d<var>t</var>² + (1 − <var>r</var><sub>s</sub>/<var>r</var>)⁻¹d<var>r</var>² + <var>r</var>²dΩ². Com <var>r</var><sub>s</sub>/<var>R</var> ≈ 1,4 × 10⁻⁹, a métrica é quase a de Minkowski.',
      'Para velocidades pequenas, a equação geodésica d²<var>x</var><sup>μ</sup>/dτ² + Γ<sup>μ</sup><sub>αβ</sub> (d<var>x</var><sup>α</sup>/dτ)(d<var>x</var><sup>β</sup>/dτ) = 0 se reduz a d²<var>x</var>/d<var>t</var>² = −∇Φ, com <var>g</var><sub>tt</sub> ≈ −(1 + 2Φ/<var>c</var>²): a lei de Newton sai do termo temporal da métrica.',
      'A equação de campo de Einstein, <var>G</var><sub>μν</sub> + Λ<var>g</var><sub>μν</sub> = (8π<var>G</var>/<var>c</var>⁴) <var>T</var><sub>μν</sub>, liga a curvatura (lado esquerdo) à energia e ao momento da matéria (<var>T</var><sub>μν</sub>). Fora da Terra, no vácuo, <var>T</var><sub>μν</sub> = 0 e Λ é desprezível: sobra <var>R</var><sub>μν</sub> = 0, que o Centro de Controle confere numericamente.'
    ]
  },
  controles: [
    { id: 'massa', rotulo: 'Massa da Terra (com o mesmo raio)', tipo: 'range', min: 0.1, max: 1000, valor: 1, log: true, unidade: 'M⊕', formatar: (v) => `${num(v, 3)} M⊕` }
  ],
  montar(ex) {
    ex.regiao('km4e4'); ex.modelo('newton'); ex.malha('curvatura');
    ex.estado.terra = inserir(ex, 'planeta-rochoso', { nome: 'Terra', m: ex.param('massa') * MT, R: 6.371e6 }, [0, 0, 0]);
    ex.sim.definirEscalaFixa(600);
    ex.selecionar(ex.estado.terra);
  },
  acoes: [
    { id: 'soltar', rotulo: 'Soltar uma pedra a 20 000 km do centro', executar(ex) {
      const s = ex.sim.lancar('particula', [2e7, 0, 0], [-1, 0, 0], 0);
      return `A pedra partiu do repouso e ${s.fim === 'colidiu' ? 'atingiu a superfície' : s.fim}. A trajetória é uma geodésica: não depende da massa da pedra.`;
    } }
  ],
  instrumento: null,
  previsao: {
    pergunta: 'Se a Terra tivesse 10 vezes mais massa, com o mesmo tamanho, quanto um relógio no chão atrasaria por dia em relação a um relógio muito distante?',
    opcoes: ['O mesmo que hoje', 'Cerca de 10 vezes mais', 'Cerca de 100 vezes mais'], certa: 1,
    explicacao: 'O atraso é proporcional a GM/(Rc²): dobrar a massa dobra o atraso. Com 10 vezes a massa, o relógio atrasa cerca de 10 vezes mais — compare o valor nos resultados ao mudar a massa.'
  },
  tarefas: {
    basico: ['Observe a malha: ela é mais funda perto da Terra. Leia na legenda quanto o desenho foi exagerado.', 'Mude a massa para 10 M⊕ e compare o atraso do relógio nos resultados.', 'Use "Soltar uma pedra": ela cai em direção ao centro da Terra.'],
    intermediario: ['Confira que o atraso por dia ≈ (GM/(Rc²)) × 86 400 s.', 'Troque a malha para "Superfície espacial embutida" e depois para "Intensidade do campo".', 'Descubra para que massa r_s chega a 1 metro.'],
    avancado: ['No Centro de Controle (aba Avançado), leia g_tt e a curvatura de Kretschmann na superfície.', 'Compare o atraso exato √(1 − r_s/r) com a aproximação 1 + Φ/c².', 'Explique por que R_μν = 0 fora da Terra, mas a curvatura de Riemann não é nula.']
  },
  resultados(ex) {
    const c = ex.sim.mundo.obter(ex.estado.terra);
    if (!c) return [];
    const rs = raioSchwarzschild(c.m), d = desvioRitmo({ tipo: 'estatico', M: c.m, r: c.R });
    return [
      resultado('Raio de Schwarzschild da Terra', rs < 1 ? `${num(rs * 1e3, 4)} mm` : `${num(rs, 4)} m`, 'exata'),
      resultado('r_s dividido pelo raio da Terra', num(rs / c.R, 3), 'exata'),
      resultado('Φ/c² na superfície', num(-K.G * c.m / (c.R * K.c ** 2), 4), 'aprox', 'Primeira ordem da métrica (campo fraco).'),
      resultado('Atraso do relógio no chão em relação a um muito distante', `${duracao(d * dia)} por dia`, 'exata', 'dτ/dt = √(1 − r_s/R).'),
      resultado('Gravidade na superfície, g', `${num(K.G * c.m / c.R ** 2, 4)} m/s²`, 'aprox', 'Newton: GM/R². A correção relativística aqui é de 10⁻⁹.')
    ];
  },
  perguntas: {
    basico: [
      { pergunta: 'Se o espaço-tempo perto da Terra é quase plano, por que a gravidade parece tão forte?', pista: 'Pense no ritmo do tempo mudando com a altura e na enorme velocidade da luz.', resposta: 'Uma diferença minúscula no ritmo do tempo, multiplicada por c², vira uma aceleração de 9,8 m/s². Corpos lentos seguem o caminho em que o tempo passa "mais devagar", e isso é a queda.' },
      { pergunta: 'Um relógio no alto de uma montanha anda mais rápido ou mais devagar que um na praia?', pista: 'Quanto mais fundo no campo gravitacional, mais devagar.', resposta: 'Mais rápido: no alto ele está menos fundo no campo. A diferença é minúscula, mas relógios atômicos a medem.' }
    ],
    intermediario: [
      { pergunta: 'O atraso do relógio depende de M e de R de que maneira?', pista: 'Olhe a fórmula GM/(Rc²).', resposta: 'É proporcional a M e inversamente proporcional a R: mais massa ou um corpo mais compacto atrasam mais o relógio na superfície.' },
      { pergunta: 'Por que a malha é chamada de representação e não de membrana?', pista: 'Uma cama elástica só funciona porque existe gravidade puxando as bolinhas para baixo.', resposta: 'A malha desenha um número (Φ/c² ou a geometria do espaço) como altura. Nada "rola" nela: os corpos seguem geodésicas calculadas pelas equações.' }
    ],
    avancado: [
      { pergunta: 'De onde vem a aceleração newtoniana na métrica de Schwarzschild?', pista: 'Escreva g_tt ≈ −(1 + 2Φ/c²) e olhe Γʳ_tt.', resposta: 'Para velocidades pequenas, só Γʳ_tt ≈ ∂Φ/∂r importa na equação geodésica, que vira d²r/dt² = −∂Φ/∂r: a gravidade de Newton é a curvatura do tempo.' },
      { pergunta: 'Fora da Terra, R_μν = 0. Isso quer dizer que não há curvatura?', pista: 'O tensor de Riemann tem mais componentes que o de Ricci.', resposta: 'Não: R_μν = 0 é a equação de Einstein no vácuo, mas o tensor de Riemann (marés) não é nulo. O escalar de Kretschmann, 12 r_s²/r⁶, mostra isso.' }
    ]
  },
  desafio: {
    texto: 'Encontre a menor massa (com o mesmo raio) para a qual o relógio no chão atrasa 1 milissegundo por dia em relação a um relógio distante.',
    meta: 'atraso de 1 ms/dia, com 5% de tolerância',
    conferir(ex) {
      const c = ex.sim.mundo.obter(ex.estado.terra);
      if (!c) return { ok: false, mensagem: 'Recomece o experimento.' };
      const atraso = desvioRitmo({ tipo: 'estatico', M: c.m, r: c.R }) * dia;
      if (Math.abs(atraso / 1e-3 - 1) <= 0.05) return { ok: true, mensagem: `Isso! Com ${num(c.m / MT, 3)} M⊕ o relógio atrasa ${duracao(atraso)} por dia.` };
      return { ok: false, mensagem: `Agora o atraso é ${duracao(atraso)} por dia. ${atraso < 1e-3 ? 'Aumente' : 'Diminua'} a massa.` };
    }
  },
  professor: 'Bom ponto de partida. Confronte a ideia da "cama elástica": a malha é uma visualização de um número. Limitações: Terra esférica, sem rotação nem achatamento; a malha está exagerada (o fator aparece na legenda).'
};

/* ------------------------------------------------------------------ 2 */
export const ORBITA_TERRA = {
  id: 'orbita-terra', numero: 2, tema: 'Espaço-tempo e órbitas', tempo: '20 min',
  titulo: 'A órbita da Terra ao redor do Sol',
  resumo: 'A Terra segue uma geodésica no espaço-tempo curvado pelo Sol. Meça o ano, mude a velocidade e veja a energia se conservar.',
  objetivo: 'Prever como a forma da órbita muda com a velocidade inicial e comparar o período medido com a 3ª lei de Kepler.',
  modelo: { selo: 'aprox', texto: 'Dois corpos com a gravitação de Newton (ou Newton + correção relativística de 1ª ordem, 1PN). No Sistema Solar as correções relativísticas são minúsculas.' },
  compreender: {
    basico: [
      'A Terra não está "presa" ao Sol por uma corda. Ela anda de lado tão depressa (cerca de 30 km/s) que, enquanto cai em direção ao Sol, nunca chega até ele: isso é uma <b>órbita</b>.',
      'Na relatividade geral, a Terra apenas segue o caminho mais "reto" possível no espaço-tempo curvado pelo Sol. Esse caminho, visto no espaço, é quase uma elipse.',
      'Se a Terra andasse mais rápido, a órbita ficaria mais alongada; rápido demais, ela escaparia do Sol.'
    ],
    intermediario: [
      'A <b>3ª lei de Kepler</b> liga o período <var>T</var> ao semieixo maior <var>a</var>: <var>T</var>² = 4π²<var>a</var>³/(<var>G</var>(<var>M</var> + <var>m</var>)).',
      'A energia total (cinética + potencial) de um sistema isolado se conserva. O gráfico de energia mostra quão bem o cálculo numérico respeita isso.',
      'A velocidade de escape a 1 UA é √(2<var>GM</var>/<var>r</var>) ≈ 42 km/s; a circular é √(<var>GM</var>/<var>r</var>) ≈ 30 km/s.'
    ],
    avancado: [
      'No modelo 1PN (equações de Einstein–Infeld–Hoffmann) a órbita deixa de fechar: o periélio avança Δφ = 6π<var>GM</var>/(<var>c</var>²<var>a</var>(1 − <var>e</var>²)) por volta.',
      'Para a Terra isso dá cerca de 3,8″ por século, pequeno demais para aparecer na tela em poucos anos de simulação.',
      'O integrador é simplético (Verlet) no modelo de Newton: a energia oscila, mas não cresce sem limite.'
    ]
  },
  controles: [
    { id: 'v0', rotulo: 'Velocidade inicial da Terra', tipo: 'range', min: 20, max: 45, passo: 0.1, valor: 29.8, unidade: 'km/s', formatar: (v) => `${num(v, 4)} km/s` },
    { id: 'modelo', rotulo: 'Gravitação', tipo: 'select', opcoes: [['newton', 'Newton'], ['1pn', 'Newton + 1PN (Einstein–Infeld–Hoffmann)']], valor: 'newton' }
  ],
  montar(ex) {
    ex.regiao('ua15'); ex.modelo(ex.param('modelo')); ex.malha('curvatura');
    ex.estado.sol = inserir(ex, 'ana-amarela', { nome: 'Sol' }, [0, 0, 0]);
    ex.estado.terra = inserir(ex, 'planeta-rochoso', { nome: 'Terra' }, [K.UA, 0, 0], { velocidade: { modo: 'componentes', referencia: ex.estado.sol, componentes: [0, ex.param('v0') * 1e3, 0] } });
    ex.sim.definirEscalaFixa(20 * dia);
    ex.vista('cima');
  },
  instrumento: { tipo: 'graficos', series: [
    { grandeza: 'distancia', corpo: 'terra', referencia: 'sol' }, { grandeza: 'velocidade', corpo: 'terra', referencia: 'sol' }, { grandeza: 'energia' }, { grandeza: 'trajetoria', corpo: 'terra', referencia: 'sol' }
  ] },
  previsao: {
    pergunta: 'A Terra recebe 35 km/s em vez de 29,8 km/s, no mesmo lugar. O que acontece?',
    opcoes: ['A órbita continua circular, só que mais rápida', 'Vira uma elipse que se afasta mais do Sol', 'A Terra escapa do Sol'], certa: 1,
    explicacao: '35 km/s está entre a velocidade circular (29,8 km/s) e a de escape (42,1 km/s): a órbita vira uma elipse com o periélio no ponto de partida.'
  },
  tarefas: {
    basico: ['Aperte ▶ e acompanhe uma volta completa (cerca de 18 s na tela). Leia o período medido.', 'Mude a velocidade para 35 km/s e observe a nova órbita.', 'Tente 43 km/s.'],
    intermediario: ['Compare o período medido com o de Kepler (resultados).', 'Veja no gráfico de velocidade onde a Terra anda mais rápido.', 'Confira no gráfico de energia que a variação fica muito pequena.'],
    avancado: ['Ligue o modelo 1PN e compare: por que a precessão (3,8″/século) não aparece?', 'Estime quantos anos de simulação seriam necessários para ver 1° de precessão.', 'Explique por que o integrador simplético não deixa a energia crescer.']
  },
  resultados(ex) {
    const s = ex.sim.mundo.obter(ex.estado.sol), t = ex.sim.mundo.obter(ex.estado.terra);
    if (!s || !t) return [resultado('Situação', 'a Terra não está mais no universo', 'medida')];
    const per = ex.registro.periodo(t.id, s.id), d = ex.registro.serie('distancia', { corpo: t.id, referencia: s.id });
    const linhas = [];
    if (d.n > 10) {
      const rMin = Math.min(...d.y), rMax = Math.max(...d.y), a = (rMin + rMax) / 2;
      linhas.push(resultado('Distância mínima e máxima ao Sol', `${ua(rMin)} e ${ua(rMax)}`, 'medida'));
      linhas.push(resultado('Excentricidade medida', num((rMax - rMin) / (rMax + rMin), 3), 'medida'));
      if (per) linhas.push(resultado('Período medido', duracao(per), 'medida'));
      if (per) linhas.push(resultado('Período pela 3ª lei de Kepler (com o a medido)', duracao(periodoKepler(s.m + t.m, a)), 'exata', 'Exato para dois corpos em Newton.'));
      const e = (rMax - rMin) / (rMax + rMin);
      if (e < 0.9 && per) linhas.push(resultado('Precessão relativística prevista', `${num(precessaoCampoFraco(s.m, a, e) * (100 * ano / per) * 180 / Math.PI * 3600, 3)}″ por século`, 'aprox', 'Campo fraco (Einstein, 1915).'));
    } else linhas.push(resultado('Período medido', 'aperte ▶ e espere uma volta', 'medida'));
    linhas.push(resultado('Velocidade de escape a 1 UA', kms(Math.sqrt(2 * K.G * (s.m + t.m) / K.UA)), 'exata', 'Newton: √(2G(M + m)/r).'));
    const E = ex.registro.serie('energia');
    if (E.n > 5) linhas.push(resultado('Maior variação relativa da energia total', num(Math.max(...E.y.map(Math.abs)), 2), 'medida'));
    return linhas;
  },
  perguntas: {
    basico: [
      { pergunta: 'Por que a Terra não cai no Sol?', pista: 'Ela está caindo o tempo todo… mas também andando de lado.', resposta: 'Ela cai em direção ao Sol, mas anda de lado tão rápido que sempre "erra" o Sol. Na linguagem de Einstein, ela segue uma geodésica do espaço-tempo do Sol.' },
      { pergunta: 'O que mudou quando você aumentou a velocidade?', pista: 'Compare as distâncias mínima e máxima.', resposta: 'A órbita ficou mais alongada (elipse) e o ano ficou mais longo, porque o semieixo maior aumentou.' }
    ],
    intermediario: [
      { pergunta: 'Onde a Terra anda mais rápido numa órbita elíptica?', pista: '2ª lei de Kepler: áreas iguais em tempos iguais.', resposta: 'No periélio (ponto mais próximo do Sol). Perto do Sol ela precisa varrer a mesma área em menos distância, então anda mais depressa.' },
      { pergunta: 'Por que a energia total quase não muda?', pista: 'Que forças atuam no sistema Sol–Terra?', resposta: 'O sistema é isolado e a gravitação é conservativa. A pequena variação que aparece é erro numérico do integrador.' }
    ],
    avancado: [
      { pergunta: 'Por que a precessão relativística da Terra (≈ 3,8″/século) é muito menor que a de Mercúrio (≈ 43″/século)?', pista: 'Δφ por volta ∝ 1/(a(1 − e²)), e Mercúrio dá mais voltas por século.', resposta: 'A precessão por volta cai com a distância e Mercúrio dá cerca de 4 voltas por ano. Juntando os dois efeitos, por século a de Mercúrio é ~11 vezes a da Terra.' },
      { pergunta: 'O modelo 1PN é exato?', pista: 'É uma expansão em potências de v²/c² e GM/(c²r).', resposta: 'Não: é a primeira correção de uma série. No Sistema Solar o termo seguinte é ~10⁻⁸ vezes menor, então o 1PN é excelente aqui.' }
    ]
  },
  desafio: {
    texto: 'Encontre a menor velocidade inicial que faz a Terra escapar do Sol.',
    meta: 'velocidade de escape a 1 UA, com 0,5 km/s de tolerância',
    conferir(ex) {
      const v = ex.param('v0'), esc = Math.sqrt(2 * K.G * (MS + MT) / K.UA) / 1e3;
      if (v >= esc && v - esc <= 0.5) return { ok: true, mensagem: `Isso: a velocidade de escape é √(2GM/r) = ${num(esc, 4)} km/s.` };
      return { ok: false, mensagem: v < esc ? 'Com essa velocidade a Terra ainda volta (órbita fechada). Aumente um pouco.' : 'Escapa, mas dá para escapar com menos. Diminua.' };
    }
  },
  professor: 'Bom para ligar Kepler, conservação de energia e a ideia de geodésica. Limitações: só Sol e Terra (sem Lua e sem outros planetas); órbita no plano.'
};

/* ------------------------------------------------------------------ 3 */
const ESTRELAS_PLANETA = {
  'ana-branca': { tipo: 'ana-branca', ajustes: { nome: 'Anã branca', m: 0.52 * MS } },
  'estrela-comum': { tipo: 'ana-vermelha', ajustes: { nome: 'Estrela comum', m: 0.52 * MS, R: 0.5 * K.R_sol, T: 3800 } },
  'estrela-neutrons': { tipo: 'estrela-neutrons', ajustes: { nome: 'Estrela de nêutrons' } }
};
export const PLANETA_COMPACTA = {
  id: 'planeta-compacta', numero: 3, tema: 'Espaço-tempo e órbitas', tempo: '20 min',
  titulo: 'Um planeta próximo de uma estrela compacta',
  resumo: 'Um planeta do tamanho de Júpiter dá uma volta em pouco mais de um dia em torno de uma anã branca. O que muda se a estrela for compacta?',
  objetivo: 'Mostrar que, fora de uma estrela esférica, a órbita depende só da massa (não do tamanho) e avaliar quando os efeitos relativísticos e as marés passam a importar.',
  modelo: { selo: 'aprox', texto: 'Newton + 1PN para dois corpos. O planeta é tratado como um ponto: as marés aparecem só no cálculo do limite de Roche.' },
  compreender: {
    basico: [
      'Uma <b>anã branca</b> é o que sobra de uma estrela como o Sol: meia massa solar espremida no tamanho da Terra. Ela é <b>compacta</b>: muita massa num volume pequeno.',
      'Em 2020 astrônomos encontraram um candidato a planeta do tamanho de Júpiter dando uma volta a cada 1,4 dia em torno da anã branca WD 1856+534 (Vanderburg e colaboradores, revista Nature).',
      'Longe da estrela, o planeta "sente" só a massa dela. Uma estrela comum com a mesma massa daria a mesma órbita.'
    ],
    intermediario: [
      'O <b>teorema das cascas</b> de Newton — e o <b>teorema de Birkhoff</b> na relatividade geral — dizem que fora de um corpo esférico o campo depende só da massa total.',
      'Perto demais, as <b>marés</b> despedaçam o planeta. O <b>limite de Roche</b>, <var>d</var> ≈ 2,44 <var>R</var><sub>p</sub>(<var>M</var>/<var>m</var>)<sup>1/3</sup>, estima a menor distância segura para um planeta fluido.',
      'A precessão relativística por volta, 6π<var>GM</var>/(<var>c</var>²<var>a</var>(1 − <var>e</var>²)), cresce quando o planeta chega perto — mas aqui ainda é pequena.'
    ],
    avancado: [
      'A <b>compacidade</b> <var>GM</var>/(<var>Rc</var>²) mede o quão relativístico é o corpo: ~10⁻⁴ para anãs brancas, ~0,2 para estrelas de nêutrons e 0,5 no horizonte de um buraco negro.',
      'Com a órbita fora do corpo, o que importa é <var>GM</var>/(<var>c</var>²<var>a</var>), não a compacidade da estrela: um planeta a 0,02 UA tem <var>GM</var>/(<var>c</var>²<var>a</var>) ~ 10⁻⁷, com qualquer uma das três estrelas.',
      'O ritmo do relógio no planeta, em campo fraco, é d<var>τ</var>/d<var>t</var> ≈ 1 + Φ/<var>c</var>² − <var>v</var>²/(2<var>c</var>²): numa órbita circular, −3<var>GM</var>/(2<var>c</var>²<var>a</var>).'
    ]
  },
  controles: [
    { id: 'estrela', rotulo: 'Estrela central', tipo: 'select', opcoes: [['ana-branca', 'Anã branca (0,52 M☉, como WD 1856+534)'], ['estrela-comum', 'Estrela comum de mesma massa (0,52 M☉)'], ['estrela-neutrons', 'Estrela de nêutrons (1,4 M☉)']], valor: 'ana-branca' },
    { id: 'a', rotulo: 'Distância média do planeta (semieixo maior)', tipo: 'range', min: 0.006, max: 0.025, passo: 0.0001, valor: 0.0204, unidade: 'UA', formatar: (v) => `${num(v, 3)} UA` },
    { id: 'e', rotulo: 'Excentricidade da órbita', tipo: 'range', min: 0, max: 0.3, passo: 0.01, valor: 0, formatar: (v) => num(v, 2) }
  ],
  montar(ex) {
    ex.regiao('mkm5'); ex.modelo('1pn'); ex.malha('curvatura');
    const E = ESTRELAS_PLANETA[ex.param('estrela')];
    ex.estado.estrela = inserir(ex, E.tipo, E.ajustes, [0, 0, 0]);
    const M = ex.sim.mundo.obter(ex.estado.estrela).m, a = ex.param('a') * K.UA, e = ex.param('e'), rp = a * (1 - e);
    const vp = Math.sqrt(K.G * M * (1 + e) / rp);
    ex.estado.planeta = inserir(ex, 'gigante-gasoso', { nome: 'Planeta' }, [rp, 0, 0], { velocidade: { modo: 'componentes', referencia: ex.estado.estrela, componentes: [0, vp, 0] } });
    ex.sim.definirEscalaFixa(periodoKepler(M, a) / 4);
    ex.vista('cima');
  },
  instrumento: { tipo: 'graficos', series: [{ grandeza: 'distancia', corpo: 'planeta', referencia: 'estrela' }, { grandeza: 'trajetoria', corpo: 'planeta', referencia: 'estrela' }, { grandeza: 'atraso', corpo: 'planeta' }] },
  previsao: {
    pergunta: 'Trocamos a anã branca por uma estrela comum de mesma massa, muito maior. O período do planeta…',
    opcoes: ['diminui', 'aumenta', 'fica igual'], certa: 2,
    explicacao: 'Fora de um corpo esférico o campo depende só da massa (teorema das cascas; Birkhoff na relatividade geral). O período é o mesmo — confira trocando a estrela.'
  },
  tarefas: {
    basico: ['Rode e leia o período (cerca de 1,4 dia).', 'Troque para "Estrela comum de mesma massa" e compare o período.', 'Aproxime o planeta e veja o aviso do limite de Roche.'],
    intermediario: ['Compare o limite de Roche com a distância do planeta.', 'Mude a excentricidade e observe a distância mínima.', 'Troque para a estrela de nêutrons: o que muda no período? Por quê?'],
    avancado: ['Compare a precessão prevista com a de Mercúrio (43″/século).', 'Leia o atraso do relógio no planeta no gráfico e compare com 3GM/(2c²a).', 'Discuta por que a compacidade da estrela não entra na órbita.']
  },
  resultados(ex) {
    const s = ex.sim.mundo.obter(ex.estado.estrela), p = ex.sim.mundo.obter(ex.estado.planeta);
    if (!s || !p) return [resultado('Situação', 'algum corpo saiu do universo (colisão?)', 'medida')];
    const a = ex.param('a') * K.UA, e = ex.param('e');
    const roche = limiteRoche(s.m, p.m, p.R), rp = a * (1 - e);
    const per = ex.registro.periodo(p.id, s.id), prec = precessaoCampoFraco(s.m, a, e);
    const linhas = [
      resultado('Período pela 3ª lei de Kepler', duracao(periodoKepler(s.m + p.m, a)), 'exata'),
      resultado('Período medido', per ? duracao(per) : 'espere uma volta', 'medida'),
      resultado('Compacidade da estrela, GM/(Rc²)', num(K.G * s.m / (s.R * K.c ** 2), 3), 'exata'),
      resultado('Limite de Roche para este planeta', `${km(roche)} (${num(roche / K.UA, 3)} UA)`, 'aprox', rp < roche ? 'O periastro está DENTRO do limite: um planeta real seria despedaçado pelas marés.' : 'O planeta está fora do limite: as marés não o destroem.'),
      resultado('Precessão relativística prevista', `${angulo(prec)} por volta; ${num(prec * (ano / periodoKepler(s.m, a)) * 180 / Math.PI, 3)}° por ano`, 'aprox')
    ];
    linhas.push(resultado('Atraso do relógio no planeta (órbita circular)', `${duracao(1.5 * K.G * s.m / (K.c ** 2 * a) * dia)} por dia`, 'aprox', 'Campo fraco: 3GM/(2c²a), sem a gravidade do próprio planeta.'));
    return linhas;
  },
  perguntas: {
    basico: [
      { pergunta: 'Por que o período não mudou ao trocar a anã branca pela estrela comum?', pista: 'O planeta está fora das duas estrelas.', resposta: 'Fora de um corpo esférico, o planeta sente só a massa total. As duas estrelas têm a mesma massa, então a órbita é a mesma.' },
      { pergunta: 'O que aconteceria com um planeta muito perto da anã branca?', pista: 'Leia o limite de Roche.', resposta: 'As marés — a diferença de atração entre o lado próximo e o lado distante — o despedaçariam, formando um anel de destroços.' }
    ],
    intermediario: [
      { pergunta: 'Com a estrela de nêutrons o período ficou menor. Por quê, se ela é minúscula?', pista: 'Olhe a massa, não o tamanho.', resposta: 'Ela tem 1,4 M☉, quase o triplo da massa da anã branca usada aqui. Pela 3ª lei de Kepler, mais massa central dá um período menor.' },
      { pergunta: 'Por que o limite de Roche depende do raio do planeta?', pista: 'A maré é a diferença da gravidade entre dois lados do planeta.', resposta: 'Um planeta maior tem os dois lados mais afastados, sente uma diferença de força maior e é despedaçado mais longe.' }
    ],
    avancado: [
      { pergunta: 'Num planeta a 0,02 UA, quanto vale GM/(c²a)? Isso é "forte"?', pista: 'Compare com 0,5 (horizonte).', resposta: 'Cerca de 10⁻⁷: campo fraquíssimo. A compacidade da estrela só importaria se o planeta pudesse chegar perto da superfície dela.' },
      { pergunta: 'Por que a precessão prevista é tão pequena por volta, mas relevante por ano?', pista: 'Quantas voltas o planeta dá num ano?', resposta: 'Com períodos de ~1 dia, o planeta dá centenas de voltas por ano, e os pequenos avanços se acumulam.' }
    ]
  },
  desafio: {
    texto: 'Ajuste a distância para que o planeta complete uma volta em exatamente 1 dia.',
    meta: 'período de 1 dia, com 2% de tolerância',
    conferir(ex) {
      const s = ex.sim.mundo.obter(ex.estado.estrela), p = ex.sim.mundo.obter(ex.estado.planeta);
      if (!s || !p) return { ok: false, mensagem: 'Recomece o experimento.' };
      const P = periodoKepler(s.m + p.m, ex.param('a') * K.UA);
      if (Math.abs(P / dia - 1) <= 0.02) return { ok: true, mensagem: `Isso: com a = ${num(ex.param('a'), 4)} UA o período é ${duracao(P)}.` };
      return { ok: false, mensagem: `O período agora é ${duracao(P)}. ${P > dia ? 'Aproxime' : 'Afaste'} o planeta.` };
    }
  },
  professor: 'Ótimo para o teorema das cascas/Birkhoff e para mostrar que "compacto" não quer dizer "atrai mais" de longe. Limitações: planeta pontual, sem marés na dinâmica; dados de WD 1856+534 arredondados.'
};

/* ------------------------------------------------------------------ 11 */
export const PRECESSAO = {
  id: 'precessao', numero: 11, tema: 'Espaço-tempo e órbitas', tempo: '20 min',
  titulo: 'Precessão do periastro',
  resumo: 'Perto de um buraco negro a órbita não fecha: o ponto mais próximo (periastro) avança a cada volta.',
  objetivo: 'Comparar a órbita de Newton (elipse fechada) com a geodésica exata e medir o avanço do periastro por volta.',
  modelo: { selo: 'exata', texto: 'Geodésica temporal exata de Schwarzschild (buraco negro de 10 M☉ sem rotação), integrada numericamente. A elipse de Newton tem o mesmo periastro e apoastro.' },
  compreender: {
    basico: [
      'Na gravitação de Newton, um planeta sozinho em volta de uma estrela repete sempre a mesma elipse.',
      'Na relatividade geral a órbita "gira" devagar: o ponto mais próximo — o <b>periastro</b> — muda de lugar a cada volta, desenhando uma roseta.',
      'Foi assim que Einstein explicou, em 1915, um pequeno desvio na órbita de Mercúrio que intrigava os astrônomos havia décadas.'
    ],
    intermediario: [
      'Longe do corpo central, o avanço por volta é Δφ ≈ 6π<var>GM</var>/(<var>c</var>²<var>a</var>(1 − <var>e</var>²)). Para Mercúrio isso dá cerca de 43″ por século.',
      'Perto de um buraco negro o efeito é enorme: com periastro de 10<var>GM</var>/<var>c</var>² e apoastro de 30<var>GM</var>/<var>c</var>², o periastro avança mais de 100° por volta.',
      'A fórmula de campo fraco deixa de valer aqui; o laboratório usa a solução exata.'
    ],
    avancado: [
      'Com <var>u</var> = <var>GM</var>/(<var>c</var>²<var>r</var>), a órbita obedece (d<var>u</var>/dφ)² = 2<var>u</var>³ − <var>u</var>² + 2<var>u</var>/<var>L</var>² + (<var>E</var>² − 1)/<var>L</var>². O termo 2<var>u</var>³ não existe em Newton e é o responsável pela precessão.',
      'O avanço exato por volta é 4<var>K</var>(<var>k</var>)/√(2(<var>u</var>₃ − <var>u</var>₁)) − 2π, com <var>K</var> a integral elíptica completa e <var>u</var>₁ ≤ <var>u</var>₂ ≤ <var>u</var>₃ as raízes do polinômio.',
      'O laboratório mede o periastro na própria geodésica integrada (evento d<var>r</var>/dλ = 0) e compara com essa integral.'
    ]
  },
  controles: [
    { id: 'rp', rotulo: 'Periastro', tipo: 'range', min: 6.5, max: 30, passo: 0.1, valor: 10, unidade: 'GM/c²', formatar: (v) => `${num(v, 3)} GM/c²` },
    { id: 'ra', rotulo: 'Apoastro', tipo: 'range', min: 7, max: 60, passo: 0.1, valor: 30, unidade: 'GM/c²', formatar: (v) => `${num(v, 3)} GM/c²` }
  ],
  montar(ex) {
    let rp = ex.param('rp'), ra = ex.param('ra');
    if (ra < rp) [rp, ra] = [ra, rp];
    ex.estado.rp = rp; ex.estado.ra = ra;
    const M = 10 * MS, Mg = comprimentoGeometrico(M);
    ex.regiao(ra * Mg * 1.15 > 5e5 ? 'km2000' : 'km500'); ex.modelo('newton'); ex.malha('embutida');
    ex.estado.bn = inserir(ex, 'bn-schwarzschild', { nome: 'Buraco negro', m: M, chi: 0 }, [0, 0, 0]);
    try { orbitaLigada(rp, ra); } catch (erro) { ex.estado.erro = erro.message; return; }
    const a = (rp + ra) / 2, T = 2 * Math.PI * a ** 1.5 * Mg / K.c;
    ex.sim.definirEscalaFixa(T / 3);
    ex.estado.sonda = ex.sim.lancarOrbita(ex.estado.bn, rp, ra, { voltas: 8 });
    ex.estado.Mg = Mg;
    ex.vista('cima');
  },
  cena(ex) {
    if (!ex.estado.Mg || ex.estado.erro) return null;
    const Mg = ex.estado.Mg, s = ex.estado.sonda, dt = ex.sim.tempo - (s?.inicio ?? 0);
    return {
      linhas: [{ pontos: conicaNewtoniana(ex.estado.rp, ex.estado.ra, 240).map(([x, y]) => [x * Mg, y * Mg, 0]), cor: [1, 0.75, 0.38, 0.85], fechar: true, rotulo: 'Newton' }],
      marcadores: (s?.periastros || []).filter((p) => p.t <= dt).map((p, i) => ({ x: p.x, rotulo: `periastro ${i + 1}`, cor: [0.37, 0.95, 0.75, 1] }))
    };
  },
  instrumento: { tipo: 'grafico-proprio' },
  grafico(ex) {
    const s = ex.estado.sonda;
    if (!s || ex.estado.erro) return null;
    const dt = ex.sim.tempo - s.inicio, pers = s.periastros.filter((p) => p.t <= dt);
    const exato = precessaoExataGeom(ex.estado.rp, ex.estado.ra) * 180 / Math.PI;
    const voltas = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    return {
      titulo: 'Avanço acumulado do periastro a cada volta',
      x: { simbolo: 'n', unidade: '', zero: true }, y: { simbolo: 'Δφ', unidade: '°', zero: true },
      curvas: [
        { x: voltas, y: voltas.map((k) => k * exato), rotulo: 'Einstein (integral elíptica)' },
        { x: pers.map((_, k) => k), y: pers.map((p) => Math.abs(p.fi - pers[0].fi) - 2 * Math.PI * pers.indexOf(p)).map((q) => q * 180 / Math.PI), rotulo: 'medido na geodésica', marcadores: true, traco: 2 },
        { x: voltas, y: voltas.map(() => 0), rotulo: 'Newton (elipse fechada)' }
      ],
      csv: { titulo: 'precessao-periastro', colunas: [['volta', '', pers.map((_, k) => k)], ['avanço acumulado medido', 'graus', pers.map((p, k) => (Math.abs(p.fi - pers[0].fi) - 2 * Math.PI * k) * 180 / Math.PI)], ['instante (tempo de longe)', 's', pers.map((p) => p.t)]] }
    };
  },
  previsao: {
    pergunta: 'Se o periastro ficar mais perto do buraco negro (mantendo o apoastro), o avanço por volta…',
    opcoes: ['diminui', 'aumenta', 'fica igual'], certa: 1,
    explicacao: 'Quanto mais fundo a órbita entra no campo, maior o termo relativístico 2u³: o avanço cresce rapidamente perto de 6GM/c².'
  },
  tarefas: {
    basico: ['Aperte ▶ e compare a roseta (azul) com a elipse de Newton (laranja).', 'Conte quantas voltas o periastro leva para dar uma volta inteira.', 'Diminua o periastro para 8 e observe.'],
    intermediario: ['Compare o avanço medido com a fórmula de campo fraco: por que ela erra aqui?', 'Afaste a órbita (periastro 30, apoastro 60): as duas fórmulas se aproximam?', 'Leia no gráfico o avanço acumulado em cada volta.'],
    avancado: ['Explique por que não há órbita ligada com periastro abaixo de 4GM/c² (barreira de potencial).', 'Encontre uma órbita com avanço de exatamente 90° por volta.', 'Compare com Mercúrio: Δφ ≈ 6πGM/(c²a(1 − e²)).']
  },
  resultados(ex) {
    if (ex.estado.erro) return [resultado('Órbita escolhida', ex.estado.erro, 'exata')];
    const s = ex.estado.sonda, Mg = ex.estado.Mg, rp = ex.estado.rp, ra = ex.estado.ra;
    if (!s) return [];
    const a = (rp + ra) / 2, e = (ra - rp) / (ra + rp), exato = precessaoExataGeom(rp, ra);
    const dt = ex.sim.tempo - s.inicio, pers = s.periastros.filter((p) => p.t <= dt);
    const medida = pers.length > 1 ? (Math.abs(pers[pers.length - 1].fi - pers[0].fi) / (pers.length - 1) - 2 * Math.PI) : null;
    return [
      resultado('Periastro e apoastro', `${km(rp * Mg)} e ${km(ra * Mg)}`, 'exata'),
      resultado('Avanço por volta — solução exata', graus(exato), 'exata'),
      resultado('Avanço por volta — fórmula de campo fraco', graus(6 * Math.PI / (a * (1 - e * e))), 'aprox'),
      resultado('Avanço por volta — medido na geodésica', medida === null ? 'aperte ▶ e espere duas passagens pelo periastro' : graus(medida), 'medida'),
      resultado('Avanço por volta — Newton', '0° (a elipse fecha)', 'exata'),
      resultado('Para comparar: Mercúrio', '42,98″ por século (≈ 0,1″ por volta)', 'aprox')
    ];
  },
  perguntas: {
    basico: [
      { pergunta: 'Qual é a diferença entre a órbita de Newton e a de Einstein aqui?', pista: 'Uma fecha, a outra não.', resposta: 'A de Newton fecha sobre si mesma (elipse). A de Einstein avança a cada volta, formando uma roseta.' },
      { pergunta: 'Por que Mercúrio foi importante para Einstein?', pista: 'Havia um avanço de cerca de 43″ por século sem explicação.', resposta: 'A precessão de Mercúrio tinha uma parte que a gravitação de Newton não explicava. A relatividade geral a explicou sem nenhum ajuste: foi o primeiro grande teste da teoria.' }
    ],
    intermediario: [
      { pergunta: 'Por que a fórmula 6πGM/(c²a(1 − e²)) erra perto do buraco negro?', pista: 'Ela é uma aproximação para GM/(c²r) pequeno.', resposta: 'Ela guarda só o primeiro termo de uma série em GM/(c²r). Com r de 10 GM/c², os termos seguintes são grandes.' },
      { pergunta: 'O que acontece se o periastro fica muito perto de 6GM/c²?', pista: 'Tente 6,5.', resposta: 'O avanço cresce muito e a partícula dá várias voltas perto do periastro antes de se afastar (órbitas "zoom-whirl").' }
    ],
    avancado: [
      { pergunta: 'De onde vem o termo que causa a precessão?', pista: 'Compare a equação da órbita de Einstein com a de Binet em Newton.', resposta: 'Do termo 2u³ (em unidades geométricas): sem ele a equação é a de Binet e a órbita fecha. Ele vem de g_rr e g_tt da métrica de Schwarzschild.' },
      { pergunta: 'Por que não existe órbita ligada com periastro menor que 4GM/c²?', pista: 'Olhe o potencial efetivo.', resposta: 'Com momento angular abaixo de 4GM/c, a barreira do potencial efetivo desaparece para órbitas ligadas: a partícula mergulha no horizonte.' }
    ]
  },
  desafio: {
    texto: 'Encontre uma órbita em que o periastro avança exatamente 90° por volta.',
    meta: '90°, com 2° de tolerância',
    conferir(ex) {
      if (ex.estado.erro) return { ok: false, mensagem: ex.estado.erro };
      const p = precessaoExataGeom(ex.estado.rp, ex.estado.ra) * 180 / Math.PI;
      if (Math.abs(p - 90) <= 2) return { ok: true, mensagem: `Isso: ${num(p, 4)}° por volta.` };
      return { ok: false, mensagem: `Agora o avanço é ${num(p, 4)}°. ${p > 90 ? 'Afaste' : 'Aproxime'} o periastro.` };
    }
  },
  professor: 'Mostra que a gravitação de Newton é um caso limite. Limitações: corpo de teste sem massa; buraco negro sem rotação; o tempo mostrado é o de observadores distantes.'
};

/* ------------------------------------------------------------------ 14 */
export const NEWTON_EINSTEIN = {
  id: 'newton-einstein', numero: 14, tema: 'Espaço-tempo e órbitas', tempo: '25 min',
  titulo: 'Comparação entre a gravitação de Newton e a relatividade geral',
  resumo: 'As mesmas situações calculadas pelas duas teorias: onde Newton basta e onde só Einstein acerta.',
  objetivo: 'Identificar, por GM/(c²r) e v/c, quando a gravitação de Newton é uma boa aproximação e quando a relatividade geral é indispensável.',
  modelo: { selo: 'exata', texto: 'Relatividade geral: geodésicas exatas de Schwarzschild. Newton: lei da gravitação com o mesmo integrador. Mercúrio: campo fraco.' },
  compreender: {
    basico: [
      'A gravitação de Newton funciona muito bem para lançar foguetes e prever eclipses. A relatividade geral não a joga fora: ela a <b>contém</b> como um caso especial.',
      'A diferença aparece quando o campo é forte (perto de objetos compactos) ou quando algo se move perto da velocidade da luz — como a própria luz.',
      'Neste experimento você vê as duas teorias lado a lado, nas mesmas condições.'
    ],
    intermediario: [
      'Um número diz o quanto a situação é "relativística": <var>GM</var>/(<var>c</var>²<var>r</var>). Na superfície da Terra ele vale 7 × 10⁻¹⁰; no horizonte de um buraco negro, 0,5.',
      'Para a luz, Newton (tratando a luz como partícula rápida) prevê metade do desvio de Einstein. O eclipse de 29 de maio de 1919, observado em Sobral, no Ceará, e na ilha do Príncipe, mediu o valor de Einstein.',
      'Perto de um buraco negro, a velocidade que daria uma órbita circular em Newton não basta: a partícula espirala e cai.'
    ],
    avancado: [
      'As duas teorias concordam na ordem zero em <var>GM</var>/(<var>c</var>²<var>r</var>) e <var>v</var>²/<var>c</var>². As correções de 1ª ordem (1PN) dão a precessão de Mercúrio e o desvio da luz.',
      'Na queda radial a partir do repouso, o tempo próprio até <var>r</var> tem exatamente a forma de Newton: τ = √(<var>r</var>₀³/(8<var>GM</var>))(η + sen η), com <var>r</var> = (<var>r</var>₀/2)(1 + cos η). Mas o tempo de quem observa de longe diverge no horizonte.',
      'Com <var>L</var> < 2√3 <var>GM</var>/<var>c</var>, o potencial efetivo relativístico não tem barreira: não há órbita estável possível.'
    ]
  },
  controles: [
    { id: 'cenario', rotulo: 'Situação comparada', tipo: 'select', opcoes: Object.entries(CENARIOS_COMPARACAO), valor: 'orbita' }
  ],
  montar(ex) {
    const id = ex.param('cenario'), M = 10 * MS, Mg = comprimentoGeometrico(M);
    ex.regiao(id === 'luz' ? 'km2000' : 'km500'); ex.modelo('newton'); ex.malha(id === 'mercurio' ? 'plano' : 'embutida');
    ex.estado.bn = inserir(ex, 'bn-schwarzschild', { nome: 'Buraco negro', m: M, chi: 0 }, [0, 0, 0]);
    ex.estado.cenario = calcularCenario(id); ex.estado.Mg = Mg;
    ex.vista('cima');
  },
  cena(ex) {
    const c = ex.estado.cenario, Mg = ex.estado.Mg;
    if (!c?.linhas.length) return null;
    return { linhas: c.linhas.map((l) => ({ pontos: l.pontos.map(([x, y]) => [x * Mg, y * Mg, 0]), cor: l.tipo === 'gr' ? [0.4, 0.9, 1, 0.95] : [1, 0.75, 0.38, 0.95], fechar: l.fechar, rotulo: l.rotulo })) };
  },
  instrumento: { tipo: 'grafico-proprio' },
  grafico(ex) {
    const c = ex.estado.cenario;
    if (!c?.grafico) return null;
    if (c.grafico.tipo === 'queda') {
      return { titulo: 'Queda radial a partir de r = 10 GM/c²', x: { simbolo: 't', unidade: 'GM/c³', zero: true }, y: { simbolo: 'r', unidade: 'GM/c²', zero: true },
        curvas: c.grafico.curvas.map((q) => ({ ...q })), linhasH: [{ y: 2, rotulo: 'horizonte (r = 2GM/c²)' }],
        csv: { titulo: 'queda-radial', colunas: [['r', 'GM/c²', c.grafico.curvas[0].y], ['t de Newton', 'GM/c³', c.grafico.curvas[0].x], ['τ de Einstein', 'GM/c³', c.grafico.curvas[1].x]] } };
    }
    return { titulo: 'Trajetórias no plano da órbita', igualEscala: true, x: { simbolo: 'x', unidade: 'GM/c²' }, y: { simbolo: 'y', unidade: 'GM/c²' },
      curvas: c.linhas.map((l) => ({ x: l.pontos.map((p) => p[0]), y: l.pontos.map((p) => p[1]), rotulo: l.rotulo })), pontos: [{ x: 0, y: 0, rotulo: 'buraco negro', cor: '#b49cff' }],
      csv: { titulo: 'trajetorias-newton-einstein', colunas: c.linhas.flatMap((l) => [[`${l.rotulo} — x`, 'GM/c²', l.pontos.map((p) => p[0])], [`${l.rotulo} — y`, 'GM/c²', l.pontos.map((p) => p[1])]]) } };
  },
  previsao: {
    pergunta: 'A 10 GM/c² de um buraco negro, uma partícula recebe exatamente a velocidade que, para Newton, daria uma órbita circular. Na relatividade geral ela…',
    opcoes: ['também fica em órbita circular', 'escapa para longe', 'espirala e cai no buraco negro'], certa: 2,
    explicacao: 'O momento angular dessa partícula (≈ 3,33 GM/c) fica abaixo de 2√3 ≈ 3,46 GM/c: sem barreira de potencial, nada impede a queda. Escolha "Mesma velocidade inicial perto do horizonte" e veja.'
  },
  tarefas: {
    basico: ['Em "Órbita perto de um buraco negro", compare a elipse (Newton) com a roseta (Einstein).', 'Em "Luz passando perto", compare os dois desvios.', 'Leia a tabela de critérios: onde Newton basta?'],
    intermediario: ['Em "Mesma velocidade inicial", explique por que a partícula cai.', 'Em "Mercúrio", compare os 43″/século com o que sobrava em Newton.', 'Calcule GM/(c²r) para a superfície do Sol.'],
    avancado: ['Em "Queda em linha reta", explique por que as curvas de Newton e do tempo próprio coincidem.', 'Interprete a divergência do tempo de longe no horizonte.', 'Relacione o critério L < 2√3 GM/c com o potencial efetivo.']
  },
  resultados(ex) {
    const c = ex.estado.cenario;
    return c ? c.numeros : [];
  },
  perguntas: {
    basico: [
      { pergunta: 'A relatividade geral mostra que Newton estava "errado"?', pista: 'Pense em quando as duas teorias dão o mesmo resultado.', resposta: 'Não: Newton é uma aproximação excelente quando GM/(c²r) e v/c são pequenos. A relatividade geral inclui Newton e vai além dele.' },
      { pergunta: 'Por que o eclipse de 1919 foi tão importante?', pista: 'Newton e Einstein previam desvios diferentes.', resposta: 'Ele mediu o desvio da luz das estrelas perto do Sol: o resultado ficou próximo de 1,75″ (Einstein), e não de 0,87″ ("Newton").' }
    ],
    intermediario: [
      { pergunta: 'Por que a partícula com a velocidade circular de Newton cai no buraco negro?', pista: 'Compare a velocidade circular local da relatividade com a de Newton em r = 10GM/c².', resposta: 'Na relatividade a velocidade circular local em r é 1/√(r − 2) (em c e GM/c²): 0,354c em r = 10, mais que os 0,316c de Newton. Com menos velocidade, o momento angular fica abaixo do mínimo para uma órbita estável.' },
      { pergunta: 'Qual número decide se precisamos da relatividade geral?', pista: 'Veja a tabela de critérios.', resposta: 'GM/(c²r) (e também v/c). Quando ele passa de ~10⁻², a relatividade geral é indispensável.' }
    ],
    avancado: [
      { pergunta: 'Na queda radial, por que o tempo próprio coincide com o tempo de Newton?', pista: 'Escreva a energia conservada para uma queda a partir do repouso.', resposta: 'Com E² = 1 − 2M/r₀ e (dr/dτ)² = E² − (1 − 2M/r), a equação fica (dr/dτ)² = 2M/r − 2M/r₀, idêntica à de Newton com r e τ no lugar de r e t.' },
      { pergunta: 'Se o tempo de quem cai é finito, por que o de quem observa de longe é infinito?', pista: 'Olhe dt/dτ = E/(1 − 2M/r).', resposta: 'dt/dτ diverge em r = 2M: cada intervalo de tempo próprio corresponde a um tempo de longe cada vez maior. O observador distante nunca vê a travessia; para quem cai, nada de especial acontece no horizonte.' }
    ]
  },
  desafio: {
    texto: 'Ache a situação em que Newton e Einstein dão exatamente o mesmo número.',
    meta: 'escolha a situação certa e explique o porquê',
    conferir(ex) {
      if (ex.param('cenario') === 'queda') return { ok: true, mensagem: 'Isso: na queda radial a partir do repouso, o tempo próprio de quem cai é dado pela mesma fórmula de Newton. O que muda é o tempo de quem observa de longe.' };
      return { ok: false, mensagem: 'Nesta situação os números são diferentes. Procure um cenário em que um mesmo tempo aparece nas duas teorias.' };
    }
  },
  professor: 'Síntese do laboratório: use depois dos experimentos 4, 8 e 11. Limitações: buraco negro sem rotação; partícula de teste; o "Newton" para a luz é a hipótese corpuscular histórica (Soldner, 1801).'
};

/* ------------------------------------------------------------------ 15 */
export const LIVRE = {
  id: 'livre', numero: 15, tema: 'Construção livre', tempo: 'livre',
  titulo: 'Experimento livre de construção do universo',
  resumo: 'Universo vazio para você montar, testar hipóteses e comparar com o que aprendeu.',
  objetivo: 'Planejar e executar uma investigação própria: formular uma hipótese, montar o sistema, medir e explicar o resultado.',
  modelo: { selo: 'aprox', texto: 'Vários corpos: Newton ou Newton + 1PN. Partículas e luz: geodésicas exatas do corpo dominante. Malha com vários corpos: analogia visual.' },
  compreender: {
    basico: [
      'Agora o universo é seu. Arraste corpos do catálogo, solte-os na malha e aperte ▶.',
      'Antes de rodar, escreva o que você espera que aconteça. Depois compare com o que viu.',
      'Dica: comece com poucos corpos e mude uma coisa de cada vez.'
    ],
    intermediario: [
      'Use os gráficos para medir períodos, distâncias e a energia total. O CSV leva os dados para uma planilha.',
      'Escolha a velocidade inicial com cuidado: "Órbita circular" em volta de um corpo de referência é um bom começo.',
      'Com três ou mais corpos o movimento costuma ser caótico: pequenas mudanças iniciais levam a destinos diferentes.'
    ],
    avancado: [
      'Compare Newton e 1PN no mesmo sistema (use "Reiniciar" para voltar ao estado inicial).',
      'Lance partículas e fótons perto de corpos compactos e confira as constantes de movimento no Centro de Controle.',
      'Com vários corpos, a malha é uma soma de perfis (analogia visual): não existe solução exata conhecida das equações de Einstein para esse caso.'
    ]
  },
  controles: [],
  montar(ex) {
    ex.regiao('ua5'); ex.modelo('newton'); ex.malha('embutida');
    ex.estado.fusoes = 0; ex.estado.t0 = ex.sim.tempo;
    ex.irParaConstrutor?.();
  },
  instrumento: { tipo: 'graficos', series: [{ grandeza: 'energia' }] },
  previsao: {
    pergunta: 'Você vai colocar três estrelas parecidas, paradas, nos vértices de um triângulo. O que deve acontecer?',
    opcoes: ['Ficam paradas para sempre', 'Caem umas sobre as outras e o movimento fica complicado', 'Formam automaticamente uma órbita estável'], certa: 1,
    explicacao: 'Paradas, elas só podem cair umas sobre as outras. Depois de se aproximarem, o problema de três corpos costuma ser caótico: às vezes uma delas é expulsa.'
  },
  tarefas: {
    basico: ['Monte um sistema com uma estrela e dois planetas.', 'Escreva sua hipótese antes de apertar ▶.', 'Use "Reiniciar" para repetir o experimento.'],
    intermediario: ['Monte uma estrela binária e meça o período no gráfico.', 'Exporte os dados em CSV.', 'Compare a variação de energia nos modelos Newton e 1PN.'],
    avancado: ['Coloque um planeta em volta de uma estrela de nêutrons e meça a precessão com o gráfico de trajetória.', 'Lance fótons perto de um buraco negro de Kerr e compare os dois sentidos de rotação.', 'Planeje uma investigação e registre hipótese, método, dados e conclusão.']
  },
  resultados(ex) {
    const n = ex.sim.mundo.quantidade;
    return [
      resultado('Corpos no universo', String(n), 'medida'),
      resultado('Tempo de simulação desde o início do experimento', duracao(ex.sim.tempo - (ex.estado.t0 || 0)), 'medida'),
      resultado('Colisões', String(ex.estado.fusoes || 0), 'medida')
    ];
  },
  perguntas: {
    basico: [{ pergunta: 'Sua hipótese se confirmou? O que você mudaria no próximo teste?', pista: 'Compare o que você escreveu com o que viu.', resposta: 'Não há resposta única: o importante é comparar previsão e resultado e explicar a diferença.' }],
    intermediario: [{ pergunta: 'Que grandeza se conservou no seu sistema? Como você sabe?', pista: 'Olhe o gráfico de energia.', resposta: 'A energia total de um sistema isolado se conserva; a pequena variação vem do cálculo numérico (no modelo 1PN, a energia conservada inclui as correções relativísticas).' }],
    avancado: [{ pergunta: 'Que limitações do modelo afetaram sua investigação?', pista: 'Pense em colisões, malha e escala.', resposta: 'Colisões são fusões simplificadas; a malha com vários corpos é analogia; os raios estão ampliados na tela; o 1PN é só a primeira correção relativística.' }]
  },
  desafio: {
    texto: 'Monte um sistema com pelo menos três corpos em que nenhum colida durante um ano de simulação.',
    meta: '3 corpos, 1 ano, nenhuma colisão',
    conferir(ex) {
      const n = ex.sim.mundo.quantidade, t = ex.sim.tempo - (ex.estado.t0 || 0), f = ex.estado.fusoes || 0;
      if (n >= 3 && t >= ano && f === 0) return { ok: true, mensagem: `Isso: ${n} corpos, ${duracao(t)} de simulação e nenhuma colisão.` };
      return { ok: false, mensagem: `Agora: ${n} corpo(s), ${duracao(t)} de simulação, ${f} colisão(ões).` };
    }
  },
  professor: 'Use como avaliação aberta: peça hipótese, método, dados (CSV) e conclusão. Limitações: as do Construtor (fusão simplificada, 1PN, malha analógica com vários corpos).'
};
