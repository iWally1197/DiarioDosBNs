/* Diário dos BNs — mapa do site: a fonte ÚNICA da navegação.
   Daqui saem o menu principal (desktop e celular), as migalhas de pão, o rodapé, os “relacionados” e o
   índice da busca. O menu nas páginas é gravado pelo script ferramentas/navegacao.mjs (para funcionar sem
   JavaScript e para os buscadores) e o navegacao.js o completa no navegador.
   Para mudar o menu: edite este arquivo e rode `node ferramentas/navegacao.mjs`. Nenhum endereço (URL)
   muda por aqui — só nomes, agrupamentos e ordem. */

/* cores por categoria (identificação visual) */
export const AREAS = {
  aprender: { nome: 'Aprender', cor: '#d9a441' },
  fisica: { nome: 'Física', cor: '#5b9cf0' },
  quimica: { nome: 'Química', cor: '#3fbf9b' },
  exp3d: { nome: 'Experiências 3D', cor: '#a585f0' },
  biblioteca: { nome: 'Biblioteca', cor: '#d9789a' },
  turmas: { nome: 'Turmas', cor: '#e8875a' },
  sobre: { nome: 'Sobre', cor: '#8f97a8' },
  conta: { nome: 'Conta', cor: '#8f97a8' }
};

/* ícones (traços em viewBox 0 0 24 24) */
export const ICONES = {
  inicio: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  livro: '<path d="M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5zM19 4h-4a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h4z"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m10 9 5 3-5 3z"/>',
  questao: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="m8.5 9 1.6 1.6L13 7.7M8.5 15h7"/>',
  cubo: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/>',
  professor: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c.6-3.4 2.8-5 5.5-5s4.9 1.6 5.5 5M15 6h6v8h-4"/>',
  frasco: '<path d="M9 3h6M10 3v6l-5 8.5A2 2 0 0 0 6.7 20h10.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>',
  atomo: '<circle cx="12" cy="12" r="1.8"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(-60 12 12)"/>',
  tabela: '<rect x="3" y="5" width="4" height="4"/><rect x="17" y="5" width="4" height="4"/><rect x="3" y="11" width="18" height="4"/><rect x="6" y="17" width="12" height="3"/>',
  pilha: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10.5v3M6.5 12h3M8 10.5v3M13 12h3"/>',
  molecula: '<circle cx="7" cy="14" r="3"/><circle cx="17" cy="8" r="2.5"/><circle cx="17" cy="17" r="2"/><path d="m9.5 12.5 5.2-3.2M9.9 15l5.1 1.6"/>',
  movimento: '<path d="M3 17h18"/><circle cx="8" cy="14" r="2.5"/><path d="M13 10h7m-3-3 3 3-3 3"/>',
  queda: '<path d="M12 3v14m0 0-4-4m4 4 4-4"/><path d="M5 21h14"/>',
  espelho: '<path d="M14 3q5 9 0 18"/><path d="M3 8h8m0 0-3-3m3 3-3 3M3 16h8"/>',
  ima: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z"/><path d="M6 8h4M14 8h4"/>',
  inducao: '<path d="M4 12c2-6 6-6 8 0s6 6 8 0"/><path d="M4 6v12M20 6v12"/>',
  vetor: '<path d="M4 20 18 6m0 0h-6m6 0v6"/><path d="M4 20h10"/>',
  experimento: '<path d="M4 19c4-12 12-12 16 0"/><circle cx="12" cy="10" r="1.8"/>',
  predio: '<path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-5h6v5"/>',
  turma: '<circle cx="8" cy="9" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M2.5 20c.6-3.6 2.8-5.5 5.5-5.5s4.9 1.9 5.5 5.5M14 15.5c2.8-.6 5.5.8 6.5 4.5"/>',
  pesquisa: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  coracao: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  envelope: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  escudo: '<path d="M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6z"/>',
  documento: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
  conta: '<circle cx="12" cy="8.5" r="3.5"/><path d="M4.5 20c.9-4 3.8-6 7.5-6s6.6 2 7.5 6"/>',
  universo: '<circle cx="12" cy="12" r="3"/><path d="M3 12c0-2 4-3.5 9-3.5s9 1.5 9 3.5-4 3.5-9 3.5S3 14 3 12z"/>',
  busca: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>'
};

/* Páginas. secao: item do menu principal; pai: página acima nas migalhas; gerar: o que o script grava
   ('inicio', 'completo' = cabeçalho + migalhas + rodapé, 'cabecalho' = só cabeçalho (e rodapé se houver),
   'nenhum' = página com interface própria, que não é tocada). busca: aparece na busca. */
export const PAGINAS = {
  inicio: { url: '/', titulo: 'Início', curta: 'Página inicial do Diário dos BNs', secao: 'inicio', gerar: 'inicio', icone: 'inicio', busca: true, area: 'sobre',
    descricao: 'Página inicial do Diário dos BNs: acesso rápido aos laboratórios, aos materiais de estudo e às novidades.',
    palavras: 'home principal começo diário dos bns' },

  /* ---------- Aprender ---------- */
  aprender: { url: '/aprender/', titulo: 'Aprender', tituloLongo: 'Aprender Física', secao: 'aprender', pai: 'inicio', gerar: 'completo', icone: 'livro', area: 'aprender', busca: true,
    descricao: 'Todos os materiais de estudo num só lugar: animações por tópico, biblioteca de Física, questões e Blender.',
    palavras: 'estudar estudo materiais conteúdos aulas física aprender', relacionados: ['laboratorios', 'questoes', 'biblioteca'] },
  animacoes: { url: '/#animacoes', titulo: 'Animações 3D por tópico', curta: 'Cenas 3D por assunto (com conta)', secao: 'aprender', pai: 'aprender', virtual: true, icone: 'play', area: 'aprender', busca: true,
    descricao: 'Cenas 3D de Física organizadas por assunto, para assistir e abrir no Blender (com conta gratuita).',
    palavras: 'animação animações vídeo cena 3d tópicos assuntos cinemática dinâmica ondas óptica eletricidade física moderna' },
  biblioteca: { url: '/biblioteca-fisica/', titulo: 'Biblioteca de Física', curta: '480 tópicos organizados por área', tituloLongo: 'Biblioteca de Física — 480 tópicos', secao: 'biblioteca', pai: 'inicio', gerar: 'completo', icone: 'livro', area: 'biblioteca', busca: true,
    descricao: 'Os 480 tópicos de Física organizados por área, com o experimento relacionado quando já existe.',
    palavras: 'biblioteca tópicos 480 conteúdos assuntos mapa programa currículo mecânica termodinâmica ondas eletromagnetismo moderna', relacionados: ['questoes', 'lab-fisica', 'animacoes'] },
  questoes: { url: '/questoes/', titulo: 'Questões de Física', curta: 'Vestibulares com correção imediata', secao: 'aprender', pai: 'aprender', gerar: 'completo', icone: 'questao', area: 'aprender', busca: true,
    descricao: 'Questões oficiais de vestibulares (ITA, IME, Unicamp, Mackenzie, UEM, UFSC, UEL) com correção imediata.',
    palavras: 'questões exercícios lista prova vestibular enem ita ime unicamp mackenzie uem ufsc uel praticar treinar resolver gabarito', relacionados: ['biblioteca', 'lab-fisica'] },
  blender: { url: '/blender/', titulo: 'Aprenda Blender', curta: 'Guia para abrir e explorar as cenas', secao: 'aprender', pai: 'aprender', gerar: 'completo', icone: 'cubo', area: 'aprender', busca: true,
    descricao: 'Guia em etapas para abrir, navegar e reproduzir as cenas 3D no Blender.',
    palavras: 'blender tutorial 3d como abrir cena animação modelagem câmera navegar iniciante', relacionados: ['downloads', 'animacoes'] },
  downloads: { url: '/downloads/', titulo: 'Downloads de cenas', curta: 'Arquivos .blend para baixar', tituloLongo: 'Downloads de cenas 3D (.blend)', secao: 'biblioteca', pai: 'inicio', gerar: 'completo', icone: 'download', area: 'biblioteca', busca: true,
    descricao: 'Projetos do Blender (.blend) para baixar, abrir e editar, organizados por área da Física.',
    palavras: 'downloads baixar arquivos .blend projetos cenas materiais blender', relacionados: ['blender', 'animacoes'] },
  professores: { url: '/professores/', titulo: 'Materiais para professores', curta: 'Roteiros e propostas de aula', secao: 'biblioteca', pai: 'inicio', gerar: 'completo', icone: 'professor', area: 'biblioteca', apenasProfessor: true, busca: false,
    descricao: 'Roteiros, propostas de aula e orientações para usar o Diário com as turmas.',
    palavras: 'professor professores roteiro plano de aula atividades' },

  /* ---------- Laboratórios ---------- */
  laboratorios: { url: '/laboratorios/', titulo: 'Laboratórios', tituloLongo: 'Laboratórios virtuais', secao: 'laboratorios', pai: 'inicio', gerar: 'completo', icone: 'frasco', area: 'fisica', busca: true,
    descricao: 'Todos os laboratórios virtuais de Física e de Química e as experiências 3D, num só lugar.',
    palavras: 'laboratório laboratórios virtual virtuais simulação simulações experimento experimentos interativo física química', relacionados: ['aprender', 'biblioteca'] },
  'lab-fisica': { url: '/laboratorio/', titulo: 'Física', curta: 'Cinemática, óptica, ímãs e vetores', tituloLongo: 'Laboratórios de Física', secao: 'laboratorios', pai: 'laboratorios', gerar: 'completo', icone: 'frasco', area: 'fisica', busca: true,
    descricao: 'Simulações de cinemática, óptica, eletromagnetismo e vetores, com gráficos que respondem a cada mudança.',
    palavras: 'laboratório física simulações experimentos cinemática óptica eletromagnetismo vetores vetor mru mruv movimento espelhos ímãs lentes lançamento oblíquo projétil queda livre indução', relacionados: ['lab-quimica', 'biblioteca', 'questoes'] },
  'lab-quimica': { url: '/laboratorio-quimica/', titulo: 'Química', curta: 'Átomos, tabela e moléculas', tituloLongo: 'Laboratórios de Química', secao: 'laboratorios', pai: 'laboratorios', gerar: 'completo', icone: 'atomo', area: 'quimica', busca: true,
    descricao: 'Tabela periódica 3D, modelos atômicos e construção molecular — e as próximas bancadas de Química.',
    palavras: 'laboratório química simulações átomo tabela periódica modelos atômicos molécula ligação geometria polaridade', relacionados: ['lab-fisica', 'tabela-periodica', 'construcao-molecular'] },
  /* endereços antigos: hoje só redirecionam para o Movimento retilíneo; ficam aqui para os registros de uso antigos terem nome */
  mru: { url: '/laboratorio-mru/', titulo: 'MRU', tituloLongo: 'Movimento retilíneo uniforme (MRU)', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'nenhum', icone: 'movimento', area: 'fisica' },
  mruv: { url: '/laboratorio-mruv/', titulo: 'MRUV', tituloLongo: 'Movimento retilíneo uniformemente variado (MRUV)', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'nenhum', icone: 'movimento', area: 'fisica' },
  'movimento-retilineo': { url: '/laboratorio-movimento-retilineo/', titulo: 'Movimento retilíneo', tituloLongo: 'Movimento retilíneo (MRU e MRUV)', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'completo', icone: 'movimento', area: 'fisica', labFisica: 'movimento-retilineo',
    descricao: 'Carrinhos numa pista 3D: MRU e MRUV, comparação A × B, sensores, gráficos e experimentos guiados.', palavras: 'mru mruv movimento retilíneo uniforme variado velocidade aceleração cinemática torricelli encontro', relacionados: ['queda-livre', 'lab-fisica'] },
  'relatividade-geral': { url: '/laboratorio-relatividade-geral/', titulo: 'Relatividade geral', tituloLongo: 'Relatividade geral — construa seu próprio universo', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'completo', icone: 'universo', area: 'fisica', labFisica: 'relatividade-geral',
    descricao: 'Monte um universo em 3D: estrelas, planetas, anãs brancas, estrelas de nêutrons e buracos negros; malha do espaço-tempo e geodésicas de Schwarzschild e Kerr.', palavras: 'relatividade geral espaço-tempo buraco negro schwarzschild kerr geodésica curvatura einstein', relacionados: ['lab-fisica'] },
  /* em preparação: só administradores abrem (laboratorio-circuitos-eletricos/acesso.js). Não entra em menu, busca, rodapé nem sitemap */
  'circuitos-eletricos': { url: '/laboratorio-circuitos-eletricos/', titulo: 'Circuitos elétricos', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'completo', icone: 'experimento', area: 'fisica' },
  'queda-livre': { url: '/laboratorio-queda-livre/', titulo: 'Queda livre', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'completo', icone: 'queda', area: 'fisica',
    descricao: 'Compare massas numa queda livre ideal, com gráfico, referencial e gravidade ajustável.', palavras: 'queda livre gravidade aceleração', relacionados: ['movimento-retilineo'] },
  espelhos: { url: '/laboratorio-espelhos/', titulo: 'Espelhos', tituloLongo: 'Laboratórios de espelhos', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'completo', icone: 'espelho', area: 'fisica', labFisica: 'optics-mirrors',
    descricao: 'Espelhos planos, esféricos e parabólicos: raios, focos e imagens.', palavras: 'espelho espelhos óptica reflexão côncavo convexo parabólico imagem foco', relacionados: ['lente-divergente', 'lab-fisica'] },
  /* interface de aplicativo (barra própria, sem cabeçalho nem rodapé do site) */
  'lente-divergente': { url: '/laboratorio-lente-divergente/', titulo: 'Lente divergente', tituloLongo: 'Laboratório de lente divergente', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'nenhum', icone: 'espelho', area: 'fisica', labFisica: 'lens-diverging',
    descricao: 'Bancada óptica 2D: raios notáveis, prolongamentos, imagem virtual e equação de Gauss em tempo real.', palavras: 'lente lentes divergente óptica foco virtual imagem raios notáveis gauss ampliação vergência miopia', relacionados: ['espelhos', 'lab-fisica'] },
  'optica-visao': { url: '/laboratorio-optica-visao/', titulo: 'Óptica da visão', tituloLongo: 'Laboratório de óptica da visão humana', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'nenhum', icone: 'espelho', area: 'fisica', labFisica: 'optica-visao',
    descricao: 'Sete laboratórios do olho humano: raios de luz, foco, retina e lentes corretivas calculados em tempo real.', palavras: 'olho visão miopia hipermetropia astigmatismo presbiopia anisometropia afacia ceratocone óculos lente grau dioptria córnea cristalino retina', relacionados: ['lente-divergente', 'lab-fisica'] },
  magnetismo: { url: '/laboratorio-magnetismo/', titulo: 'Ímãs e eletroímãs', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'completo', icone: 'ima', area: 'fisica', labFisica: 'lab-magnetic-field',
    descricao: 'Mova ímãs, ajuste a corrente e as espiras e veja as linhas de campo e a bússola.', palavras: 'ímã ímãs eletroímã campo magnético bússola bobina magnetismo', relacionados: ['faraday'] },
  'magnetismo-completo': { url: '/laboratorio-magnetismo-completo/', titulo: 'Bancada avançada', secao: 'laboratorios', pai: 'magnetismo', gerar: 'completo', icone: 'ima', area: 'fisica',
    descricao: 'Versão avançada do laboratório de ímãs, com gráficos de campo × distância.', palavras: '' },
  faraday: { url: '/laboratorio-faraday/', titulo: 'Indução eletromagnética', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'completo', icone: 'inducao', area: 'fisica',
    descricao: 'Fluxo magnético e lei de Faraday em 2D e 3D.', palavras: 'indução faraday fluxo magnético lenz', relacionados: ['magnetismo'] },
  vetores: { url: '/laboratorio-vetores/', titulo: 'Vetores', curta: 'Some, decomponha e compare vetores', tituloLongo: 'Laboratório de vetores', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'completo', icone: 'vetor', area: 'fisica', labFisica: 'lab-vectors',
    descricao: 'Desenhe vetores, veja componentes, módulo e direção, some e subtraia.', palavras: 'vetor vetores soma componentes módulo resultante decomposição', relacionados: ['lab-fisica'] },
  'vetores-avancado': { url: '/laboratorio-vetores-avancado/', titulo: 'Bancada avançada', secao: 'laboratorios', pai: 'vetores', gerar: 'completo', icone: 'vetor', area: 'fisica',
    descricao: 'Versão anterior e mais completa do laboratório de vetores.', palavras: '' },
  experimento: { url: '/laboratorio-experimento/', titulo: 'Experimento', secao: 'laboratorios', pai: 'lab-fisica', gerar: 'completo', icone: 'experimento', area: 'fisica',
    descricao: 'Simulação de Física com animação, gráfico sincronizado e parâmetros.', palavras: '' },
  'tabela-periodica': { url: '/laboratorio-quimica-tabela-periodica/', titulo: 'Tabela periódica 3D', curta: 'Os 118 elementos e o átomo em 3D', secao: 'laboratorios', pai: 'lab-quimica', gerar: 'completo', icone: 'tabela', area: 'quimica', busca: true,
    descricao: 'Os 118 elementos: abra o átomo em 3D, com camadas, orbitais e a distribuição eletrônica.', palavras: 'tabela periódica elementos átomo 3d distribuição eletrônica camadas orbitais família período grupo linus pauling eletronegatividade massa atômica número atômico isótopo metal ametal gás nobre', relacionados: ['modelos-atomicos', 'construcao-molecular'] },
  'modelos-atomicos': { url: '/laboratorio-quimica-modelos-atomicos/', titulo: 'Modelos atômicos 3D', curta: 'De Dalton ao modelo quântico', secao: 'laboratorios', pai: 'lab-quimica', gerar: 'completo', icone: 'atomo', area: 'quimica', busca: true,
    descricao: 'De Dalton ao modelo quântico: transições de Bohr, escala do núcleo e orbitais.', palavras: 'modelos atômicos dalton thomson rutherford bohr sommerfeld quântico orbital espectro núcleo', relacionados: ['experimentos-atomicos', 'tabela-periodica'] },
  'experimentos-atomicos': { url: '/laboratorio-quimica-experimentos-atomicos/', titulo: 'Experimentos atômicos 3D', curta: 'Thomson, Millikan, Rutherford e Bohr', tituloLongo: 'Laboratório Virtual de Experimentos Atômicos', secao: 'laboratorios', pai: 'lab-quimica', gerar: 'completo', icone: 'experimento', area: 'quimica', busca: true,
    descricao: 'Raios catódicos, gota de óleo, lâmina de ouro e espectro do hidrogênio, com simulações baseadas nas equações de cada experimento.', palavras: 'experimentos atômicos raios catódicos tubo thomson elétron carga massa e/m gota de óleo millikan carga elementar quantização lâmina de ouro rutherford geiger marsden partícula alfa espalhamento núcleo espectro hidrogênio bohr níveis de energia fóton balmer rydberg', relacionados: ['modelos-atomicos', 'tabela-periodica'] },
  'construcao-molecular': { url: '/laboratorio-quimica-construcao-molecular/', titulo: 'Construção e análise molecular 3D', curta: 'Monte moléculas; geometria e polaridade', secao: 'laboratorios', pai: 'lab-quimica', gerar: 'completo', icone: 'molecula', area: 'quimica', busca: true,
    descricao: 'Monte moléculas, compostos iônicos e metais; veja geometria, polaridade e forças intermoleculares.', palavras: 'molécula moléculas ligação ligações químicas covalente iônica metálica vsepr geometria molecular polaridade dipolo eletronegatividade forças intermoleculares ligação de hidrogênio pares de elétrons lewis octeto cristal retículo construir montar', relacionados: ['tabela-periodica', 'modelos-atomicos'] },
  'reacoes-quimicas': { url: '/laboratorio-quimica-reacoes-quimicas/', titulo: 'Reações químicas 3D', curta: 'Equações, produtos e balanceamento', secao: 'laboratorios', pai: 'lab-quimica', gerar: 'completo', icone: 'molecula', area: 'quimica', busca: true,
    descricao: 'Digite os reagentes, escolha o tipo de reação, veja os produtos e as moléculas em 3D e balanceie a equação (sozinho ou automaticamente).', palavras: 'reação química reações equação química reagente produto balanceamento coeficiente estequiométrico lavoisier conservação da massa síntese decomposição simples troca deslocamento dupla troca neutralização precipitação combustão oxirredução redox nox eletrólise fotólise', relacionados: ['construcao-molecular', 'tabela-periodica'] },
  'pilhas': { url: '/laboratorio-quimica-pilhas/', titulo: 'Pilhas e eletroquímica 3D', curta: 'Daniell, ânodo, cátodo e Nernst', tituloLongo: 'Laboratório de Pilhas', secao: 'laboratorios', pai: 'lab-quimica', gerar: 'completo', icone: 'pilha', area: 'quimica', busca: true,
    descricao: 'Monte a pilha de Daniell em 3D, troque metais, soluções e a ponte salina e veja ânodo, cátodo, semirreações e a tensão calculada pela equação de Nernst.', palavras: 'pilha pilhas bateria eletroquímica célula galvânica daniell volta ânodo cátodo oxidação redução oxirredução redox semirreação potencial padrão de redução ddp força eletromotriz voltímetro ponte salina eletrodo zinco cobre equação de nernst', relacionados: ['reacoes-quimicas', 'tabela-periodica'] },
  'lab-antigo': { url: '/laboratorio-antigo/', titulo: 'Laboratório antigo em 3D', curta: 'Modo interativo, com rolagem guiada', secao: 'laboratorios', pai: 'laboratorios', gerar: 'nenhum', icone: 'predio', area: 'exp3d', busca: true,
    descricao: 'O modo interativo: um laboratório científico antigo em 3D, com quadro de giz e telas de pesquisa.', palavras: 'modo interativo experiência 3d laboratório antigo imersivo quadro de giz' },
  'lab-digital': { url: '/laboratorio-digital/', titulo: 'Laboratório Digital 3D', curta: 'Bancadas com hologramas e moléculas', secao: 'laboratorios', pai: 'laboratorios', gerar: 'nenhum', icone: 'universo', area: 'exp3d', busca: true,
    descricao: 'Bancadas de Física e Química com hologramas, moléculas e circuitos em 3D.', palavras: 'laboratório digital 3d hologramas bancada experiência imersiva' },

  /* ---------- Turmas e conta ---------- */
  turmas: { url: '/turmas/', titulo: 'Turmas', tituloLongo: 'Turmas e atividades', secao: 'turmas', pai: 'inicio', gerar: 'cabecalho', icone: 'turma', area: 'turmas', busca: true,
    descricao: 'Entre na sua conta para ver as turmas, as aulas e as atividades do professor.', palavras: 'turma turmas sala de aula atividades professor aluno escola aula ao vivo' },
  turma: { url: '/turma/', titulo: 'Turma', secao: 'turmas', pai: 'turmas', gerar: 'cabecalho', area: 'turmas' },
  escola: { url: '/escola/', titulo: 'Área da escola', secao: 'turmas', pai: 'turmas', gerar: 'cabecalho', area: 'turmas' },
  login: { url: '/login/', titulo: 'Entrar', curta: 'Acesse sua conta', secao: 'conta', gerar: 'cabecalho', icone: 'conta', area: 'conta', busca: true, descricao: 'Entre na sua conta.', palavras: 'login entrar acessar conta senha' },
  cadastro: { url: '/cadastro/', titulo: 'Criar conta', curta: 'Conta gratuita', secao: 'conta', gerar: 'cabecalho', icone: 'conta', area: 'conta', busca: true, descricao: 'Crie uma conta gratuita de aluno, professor ou escola.', palavras: 'cadastro cadastrar criar conta registrar inscrever' },
  'recuperar-senha': { url: '/recuperar-senha/', titulo: 'Recuperar senha', secao: 'conta', gerar: 'cabecalho', area: 'conta', busca: true, descricao: 'Receba um e-mail para criar uma nova senha.', palavras: 'esqueci senha recuperar' },
  'minha-area': { url: '/minha-area/', titulo: 'Minha conta', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  conta: { url: '/conta/', titulo: 'Minha conta', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  perfil: { url: '/perfil/', titulo: 'Perfil', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  aluno: { url: '/aluno/', titulo: 'Painel do aluno', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  professor: { url: '/professor/', titulo: 'Painel do professor', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  auth: { url: '/auth/', titulo: 'Entrar', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  'acessar-conta': { url: '/acessar-conta/', titulo: 'Entrar', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  'criar-perfil': { url: '/criar-perfil/', titulo: 'Criar conta', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  'auth-callback': { url: '/auth-callback/', titulo: 'Confirmar e-mail', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  admin: { url: '/admin/', titulo: 'Painel administrativo', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  'admin-laboratorios': { url: '/admin-laboratorios/', titulo: 'Gerenciar laboratórios', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  'admin-questoes': { url: '/admin/questoes/', titulo: 'Gerenciar questões', secao: 'conta', gerar: 'cabecalho', area: 'conta' },
  topico: { url: '/topico/', titulo: 'Tópico de Física', secao: 'aprender', pai: 'aprender', gerar: 'cabecalho', area: 'aprender' },
  animacao: { url: '/animacao/', titulo: 'Animação', secao: 'aprender', pai: 'aprender', gerar: 'cabecalho', area: 'aprender' },

  /* ---------- Sobre ---------- */
  pesquisa: { url: '/pesquisa/', titulo: 'O projeto e a pesquisa', curta: 'Objetivos e metodologia', secao: 'sobre', pai: 'inicio', gerar: 'completo', icone: 'pesquisa', area: 'sobre', busca: true,
    descricao: 'Problema, objetivos, metodologia e resultados da pesquisa por trás do Diário dos BNs.', palavras: 'sobre projeto pesquisa objetivos metodologia tea autismo acessibilidade quem somos', relacionados: ['apoie'] },
  apoie: { url: '/apoie/', titulo: 'Apoie o projeto', curta: 'Contribua via Pix', secao: 'sobre', pai: 'inicio', gerar: 'completo', icone: 'coracao', area: 'sobre', busca: true,
    descricao: 'Ajude a manter o Diário dos BNs gratuito, com uma contribuição via Pix.', palavras: 'apoiar apoio doação doar pix contribuir ajudar', relacionados: ['pesquisa'] },
  contato: { url: '/#contato', titulo: 'Contato', curta: 'Fale com a equipe por e-mail', secao: 'sobre', pai: 'inicio', virtual: true, icone: 'envelope', area: 'sobre', busca: true,
    descricao: 'Envie dúvidas, sugestões ou mensagens por e-mail.', palavras: 'contato email e-mail fale conosco mensagem sugestão dúvida' },
  privacidade: { url: '/privacidade/', titulo: 'Privacidade', curta: 'Como tratamos os dados', tituloLongo: 'Política de privacidade', secao: 'sobre', pai: 'inicio', gerar: 'completo', icone: 'escudo', area: 'sobre', busca: true,
    descricao: 'Como os dados das contas são tratados e protegidos.', palavras: 'privacidade dados lgpd cookies' },
  termos: { url: '/termos/', titulo: 'Termos de uso', curta: 'Regras de uso do site', secao: 'sobre', pai: 'inicio', gerar: 'completo', icone: 'documento', area: 'sobre', busca: true,
    descricao: 'Regras de uso do site e dos materiais.', palavras: 'termos uso regras condições' },

  busca: { url: '/busca/', titulo: 'Busca', tituloLongo: 'Buscar no Diário dos BNs', secao: 'inicio', pai: 'inicio', gerar: 'completo', icone: 'busca', area: 'sobre',
    descricao: 'Encontre páginas, laboratórios, assuntos, elementos e moléculas.', palavras: '' },

  /* com interface própria: o script não altera (o acesso a /laboratorio-fisica/ é exclusivo, sem links) */
  universo: { url: '/universo/', titulo: 'Viagem pelo universo', gerar: 'nenhum' },
  'laboratorio-fisica': { url: '/laboratorio-fisica/', titulo: 'Laboratório de Física 3D', gerar: 'nenhum' },
  ia: { url: '/ia/', titulo: 'Diário dos BNs', gerar: 'nenhum' }
};

/* Menu principal. Cada grupo vira uma coluna no painel do desktop e uma seção na gaveta do celular. */
export const MENU = [
  { id: 'inicio', rotulo: 'Início', url: '/' },
  { id: 'aprender', rotulo: 'Aprender', url: '/aprender/', resumo: 'Estude Física por assunto, pratique com questões de vestibular e aprenda a usar o Blender.',
    grupos: [
      { titulo: 'Estudar e praticar', itens: ['animacoes', 'questoes', 'blender'] },
      { titulo: 'Assuntos de Física', assuntos: true }
    ],
    todos: 'Ver tudo em Aprender' },
  { id: 'laboratorios', rotulo: 'Laboratórios', url: '/laboratorios/', resumo: 'Simulações interativas para experimentar, medir e comparar.',
    grupos: [
      { titulo: 'Física', area: 'fisica', url: '/laboratorio/', todos: 'Todos os de Física', itens: ['vetores'], dinamico: 'fisica' },
      { titulo: 'Química', area: 'quimica', url: '/laboratorio-quimica/', todos: 'Todos os de Química', itens: ['tabela-periodica', 'modelos-atomicos', 'experimentos-atomicos', 'construcao-molecular', 'reacoes-quimicas', 'pilhas'] },
      { titulo: 'Experiências 3D', area: 'exp3d', itens: ['lab-antigo', 'lab-digital'] }
    ],
    todos: 'Ver todos os laboratórios' },
  { id: 'biblioteca', rotulo: 'Biblioteca', resumo: 'Materiais para consultar, baixar e usar em aula.',
    grupos: [
      { titulo: 'Consultar e baixar', area: 'biblioteca', itens: ['biblioteca', 'downloads'] },
      { titulo: 'Para professores', area: 'biblioteca', itens: ['professores'], apenasProfessor: true }
    ] },
  { id: 'turmas', rotulo: 'Turmas', url: '/turmas/' },
  { id: 'sobre', rotulo: 'Sobre', resumo: 'O projeto, como apoiar e como falar conosco.',
    grupos: [
      { titulo: 'O projeto', itens: ['pesquisa', 'apoie', 'contato'] },
      { titulo: 'Informações', itens: ['privacidade', 'termos'] }
    ] }
];


/* rodapé: mapa do site em colunas */
export const RODAPE = [
  { titulo: 'Aprender', itens: ['aprender', 'animacoes', 'questoes', 'blender'] },
  { titulo: 'Biblioteca', itens: ['biblioteca', 'downloads'] },
  { titulo: 'Laboratórios', itens: ['laboratorios', 'lab-fisica', 'lab-quimica', 'tabela-periodica', 'modelos-atomicos', 'experimentos-atomicos', 'construcao-molecular', 'reacoes-quimicas', 'pilhas', 'lab-antigo'] },
  { titulo: 'Turmas e conta', itens: ['turmas', 'login', 'cadastro'] },
  { titulo: 'Sobre', itens: ['pesquisa', 'apoie', 'contato', 'privacidade', 'termos'] }
];

/* novidades da página inicial (do mais recente para o mais antigo) */
export const NOVIDADES = [
  { data: '2026-12-17', pagina: 'pilhas', texto: 'Laboratório de Pilhas: a pilha de Daniell em 3D, com 8 metais, 5 pontes salinas e a equação de Nernst.' },
  { data: '2026-12-16', pagina: 'reacoes-quimicas', texto: 'Laboratório de Reações químicas 3D: monte a equação, veja os produtos e as moléculas em 3D e aprenda a balancear.' },
  { data: '2026-12-03', pagina: 'experimentos-atomicos', texto: 'Laboratório de Experimentos Atômicos: Thomson, Millikan, Rutherford e Bohr, cada um com seu aparelho em 3D.' },
  { data: '2026-12-03', pagina: 'construcao-molecular', texto: 'Construção molecular, geometria e polaridade agora num laboratório só, com tela cheia e a tabela periódica ao lado.' },
  { data: '2026-12-02', pagina: 'modelos-atomicos', texto: 'Seis modelos atômicos em 3D, da esfera de Dalton ao modelo quântico.' },
  { data: '2026-12-02', pagina: 'tabela-periodica', texto: 'Os 118 elementos, com o átomo de cada um em 3D.' },
  { data: '2026-12-01', pagina: 'lab-quimica', texto: 'Nova área de laboratórios de Química.' }
];

/* atalhos “comece por aqui” (busca vazia e página inicial) */
export const ATALHOS = ['laboratorios', 'questoes', 'biblioteca', 'construcao-molecular', 'tabela-periodica', 'blender'];

/* ---------- utilidades ---------- */
export const pagina = (id) => PAGINAS[id];
export function trilha(id) {
  const out = [];
  let p = PAGINAS[id] ? id : null;
  const vistos = new Set();
  while (p && !vistos.has(p)) { vistos.add(p); out.unshift(p); p = PAGINAS[p].pai; }
  return out;
}
const limpar = (u) => u.replace(/index\.html$/, '').replace(/\.html$/, '/');
/* qual página do mapa corresponde a um endereço (o mais específico vence) */
export function paginaDoCaminho(caminho) {
  let c = limpar(decodeURIComponent(caminho || '/'));
  if (!c.endsWith('/')) c += '/';
  if (c === '/site/') c = '/';
  let melhor = null;
  for (const [id, p] of Object.entries(PAGINAS)) {
    if (p.virtual) continue;
    const u = p.url;
    if (c === u) return id;
    if (u !== '/' && c.startsWith(u) && (!melhor || u.length > PAGINAS[melhor].url.length)) melhor = id;
  }
  return melhor || (c === '/' ? 'inicio' : null);
}
