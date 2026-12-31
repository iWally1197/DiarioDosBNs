/* Diário dos BNs — publicação dos laboratórios de Física. Cada laboratório tem uma linha em public.animations (slug);
   o administrador muda "is_published" em Admin → Laboratórios. Aqui "is_published" é só o estado padrão: vale para criar o
   registro que faltar e quando o banco não responde. "id" é o do catálogo (laboratorio-catalogo.js / laboratorio-lista.js). */
export const laboratoryPublicationRecords = Object.freeze([
  { id: "movimento-retilineo", slug: "lab-movimento-retilineo", title: "Movimento retilíneo — MRU e MRUV", topic: "Laboratório de Física", summary: "Carrinhos numa pista 3D: MRU e MRUV, comparação A × B, sensores, gráficos e experimentos guiados.", level: "Ensino médio", is_published: true },
  { id: "relatividade-geral", slug: "lab-relatividade-geral", title: "Relatividade geral — construa seu próprio universo", topic: "Laboratório de Física", summary: "Universo 3D com estrelas, planetas, anãs brancas, estrelas de nêutrons e buracos negros; 15 experimentos guiados de relatividade geral.", level: "Ensino médio", is_published: true },
  { id: "projectile", slug: "lab-lancamento-obliquo", title: "Lançamento oblíquo", topic: "Laboratório de Física", summary: "Trajetória de um projétil e componentes da velocidade sob gravidade uniforme.", level: "Ensino médio" },
  { id: "optics-reflection", slug: "lab-espelho-plano", title: "Espelho plano", topic: "Laboratório de Física", summary: "Lei da reflexão, direção do feixe e formação da imagem no espelho plano.", level: "Ensino médio", is_published: true },
  { id: "optics-concave-mirror", slug: "lab-espelho-concavo", title: "Espelho esférico côncavo", topic: "Laboratório de Física", summary: "Compare o modelo paraxial e a reflexão geométrica na calota esférica.", level: "Ensino médio", is_published: true },
  { id: "optics-concave-parabolic-mirror", slug: "lab-espelho-parabolico", title: "Espelho côncavo parabólico", topic: "Laboratório de Física", summary: "Acompanhe a reflexão exata na parábola e a convergência de raios colimados no foco.", level: "Ensino médio" },
  { id: "optics-convex-mirror", slug: "lab-espelho-convexo", title: "Espelho convexo", topic: "Laboratório de Física", summary: "Raios refletidos divergentes e imagem virtual atrás do espelho convexo.", level: "Ensino médio", is_published: true },
  { id: "lens-diverging", slug: "lab-lente-divergente", title: "Lente divergente", topic: "Laboratório de Física", summary: "Raios divergentes, foco virtual e imagem virtual, direita e reduzida.", level: "Ensino médio" },
  { id: "optica-visao", slug: "lab-optica-visao", title: "Óptica da visão humana", topic: "Laboratório de Física", summary: "Sete laboratórios do olho: miopia, hipermetropia, astigmatismo, presbiopia, anisometropia, afacia e ceratocone, com lentes corretivas.", level: "Ensino médio" },
  { id: "lab-magnetic-field", slug: "lab-imas-e-eletroimas", title: "Ímãs e eletroímãs — Explorando o campo magnético", topic: "Laboratório de Física", summary: "Campo de ímãs permanentes e bobinas; bússola, sensor digital e gráficos.", level: "Ensino médio", is_published: true },
  { id: "lab-vectors", slug: "lab-vetores", title: "Laboratório de vetores", topic: "Laboratório de Física", summary: "Crie, edite, decomponha e combine vetores em 2D e 3D; componentes, resultantes e aplicações físicas.", level: "Ensino médio", is_published: true },
  { id: "freefall", slug: "lab-queda-livre", title: "Queda livre — comparação de massas", topic: "Laboratório de Física", summary: "Dois objetos de massas diferentes caem lado a lado; alturas, velocidades e gráficos sincronizados.", level: "Ensino médio", is_published: true },
  { id: "faraday-induction", slug: "lab-inducao-faraday", title: "Indução eletromagnética e lei de Faraday", topic: "Laboratório de Física", summary: "Bobina girando em campo uniforme: fluxo magnético, força eletromotriz e gráficos.", level: "Ensino médio", is_published: true },
  { id: "lab-circuits", slug: "lab-circuitos-eletricos", title: "Circuitos elétricos", topic: "Laboratório de Física", summary: "Bancada 2D para montar circuitos com fontes, resistores, medidores, capacitores e desafios.", level: "Ensino médio" },
  { id: "newton", slug: "lab-leis-de-newton", title: "Leis de Newton", topic: "Laboratório de Física", summary: "Força resultante, massa e aceleração de um bloco.", level: "Ensino médio" },
  { id: "pendulum", slug: "lab-pendulo-simples", title: "Pêndulo simples", topic: "Laboratório de Física", summary: "Período, energia e trajetória de um pêndulo simples.", level: "Ensino médio" },
  { id: "lab-friction-incline", slug: "lab-plano-inclinado", title: "Atrito e plano inclinado", topic: "Laboratório de Física", summary: "Forças, atrito estático e cinético num plano inclinado.", level: "Ensino médio" },
  { id: "lab-circular-motion", slug: "lab-movimento-circular", title: "Movimento circular e aceleração centrípeta", topic: "Laboratório de Física", summary: "Velocidade, período e aceleração centrípeta no movimento circular uniforme.", level: "Ensino médio" },
  { id: "energy", slug: "lab-energia-na-rampa", title: "Conservação da energia na rampa", topic: "Laboratório de Física", summary: "Energia cinética, potencial e dissipada na descida de uma rampa.", level: "Ensino médio" },
  { id: "collision", slug: "lab-colisoes", title: "Colisão entre carrinhos", topic: "Laboratório de Física", summary: "Quantidade de movimento e energia em colisões.", level: "Ensino médio" },
  { id: "spring", slug: "lab-massa-mola", title: "Oscilador massa-mola", topic: "Laboratório de Física", summary: "Posição, velocidade e energia no movimento harmônico simples.", level: "Ensino médio" },
  { id: "lab-hydrostatics", slug: "lab-hidrostatica", title: "Hidrostática e empuxo", topic: "Laboratório de Física", summary: "Pressão, densidade e empuxo em corpos imersos.", level: "Ensino médio" },
  { id: "calorimetry", slug: "lab-trocas-de-calor", title: "Trocas de calor", topic: "Laboratório de Física", summary: "Temperatura de equilíbrio na mistura de dois corpos.", level: "Ensino médio" },
  { id: "lab-gas-thermodynamics", slug: "lab-gases-termodinamica", title: "Gases e termodinâmica", topic: "Laboratório de Física", summary: "Transformações de um gás ideal, trabalho e calor.", level: "Ensino médio" },
  { id: "wave", slug: "lab-ondas-em-corda", title: "Ondas em uma corda", topic: "Laboratório de Física", summary: "Comprimento de onda, frequência e velocidade de propagação.", level: "Ensino médio" },
  { id: "lab-sound-resonance", slug: "lab-som-ressonancia", title: "Som e ressonância", topic: "Laboratório de Física", summary: "Ondas estacionárias e ressonância em tubos.", level: "Ensino médio" },
  { id: "lab-doppler-effect", slug: "lab-efeito-doppler", title: "Efeito Doppler", topic: "Laboratório de Física", summary: "Frequência percebida com fonte e observador em movimento.", level: "Ensino médio" },
  { id: "optics-refraction", slug: "lab-refracao", title: "Refração e reflexão total", topic: "Laboratório de Física", summary: "Lei de Snell, ângulo limite e reflexão total.", level: "Ensino médio" },
  { id: "lens", slug: "lab-lente-convergente", title: "Lente delgada convergente", topic: "Laboratório de Física", summary: "Foco, distância da imagem e aumento numa lente convergente.", level: "Ensino médio" },
  { id: "lab-interference-diffraction", slug: "lab-interferencia-difracao", title: "Interferência e difração", topic: "Laboratório de Física", summary: "Franjas de interferência e difração em fendas.", level: "Ensino médio" },
  { id: "field", slug: "lab-campo-eletrico", title: "Campo elétrico de duas cargas", topic: "Laboratório de Física", summary: "Campo e linhas de força de duas cargas puntiformes.", level: "Ensino médio" },
  { id: "ohm", slug: "lab-lei-de-ohm", title: "Lei de Ohm", topic: "Laboratório de Física", summary: "Tensão, corrente, resistência e potência.", level: "Ensino médio" },
  { id: "lab-radioactivity", slug: "lab-radioatividade", title: "Radioatividade e meia-vida", topic: "Laboratório de Física", summary: "Decaimento, atividade e meia-vida de uma amostra.", level: "Ensino médio" }
]);
export const laboratoryPublicationByExperimentId = new Map(laboratoryPublicationRecords.map((item) => [item.id, item]));
export const laboratoryPublicationSlugs = Object.freeze(laboratoryPublicationRecords.map((item) => item.slug));

/** registros visíveis para o público: do banco (Set de slugs) ou, sem resposta dele, o estado padrão */
export const publicadosOuPadrao = (publicados) => publicados || new Set(laboratoryPublicationRecords.filter((r) => r.is_published === true).map((r) => r.slug));

/* páginas de Física → registro. As duas bancadas avançadas acompanham o laboratório principal. */
const PAGINAS = { 'movimento-retilineo': 'movimento-retilineo', mru: 'movimento-retilineo', mruv: 'movimento-retilineo', 'relatividade-geral': 'relatividade-geral', 'queda-livre': 'freefall', faraday: 'faraday-induction', 'lente-divergente': 'lens-diverging', 'optica-visao': 'optica-visao', magnetismo: 'lab-magnetic-field', 'magnetismo-completo': 'lab-magnetic-field', vetores: 'lab-vectors', 'vetores-avancado': 'lab-vectors', 'circuitos-eletricos': 'lab-circuits' };
const TOPICOS = { mru: 'movimento-retilineo', muv: 'movimento-retilineo' };
/** registro do laboratório aberto num endereço do site; null = página que não é de laboratório ou tópico inexistente */
export function registroFisicaPorEndereco(caminho, busca = '') {
  const m = String(caminho || '').match(/^\/laboratorio-([a-z-]+?)(?:\.html|\/index\.html|\/)?$/);
  if (!m) return null;
  let id = PAGINAS[m[1]];
  if (m[1] === 'experimento') { const t = new URLSearchParams(busca).get('topico') || ''; id = TOPICOS[t] || t; }
  return laboratoryPublicationByExperimentId.get(id) || null;
}
