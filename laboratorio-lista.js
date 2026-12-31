/* Diário dos BNs — lista única dos laboratórios virtuais.
   É a mesma lista da página /laboratorio/ (catálogo) e da central 3D do Modo interativo
   (lab-antigo/labs.js): os mesmos laboratórios, na mesma ordem e com os mesmos endereços.
   Um laboratório aparece quando está liberado aqui (registro de publicação ou exceção abaixo)
   e publicado no painel administrativo (tabela "animations"). Todos, inclusive o de vetores, seguem o painel. */
import { experiments } from "./laboratorio-catalogo.js?v=visao-20261230-1";
import { laboratoryPublicationByExperimentId, laboratoryPublicationSlugs, publicadosOuPadrao } from "./laboratorio-publicacao.js?v=pub-20261230-1";

export { laboratoryPublicationSlugs, publicadosOuPadrao };

/* os quatro espelhos ficam reunidos numa só página (/laboratorio-espelhos/) */
export const mirrorTopicIds = new Set(["optics-reflection", "optics-concave-mirror", "optics-concave-parabolic-mirror", "optics-convex-mirror"]);

export const vectorLabExperiment = {
  id: "lab-vectors",
  title: "Laboratório de vetores",
  category: "Vetores",
  level: "Ensino médio",
  mode: "2D e 3D",
  description: "Crie, edite, decomponha e combine vetores; explore componentes, resultantes e aplicações físicas.",
  destination: "/laboratorio-vetores/",
  status: "Funcional"
};

/* laboratórios com página própria que não estão em laboratorio-catalogo.js */
export const circuitsLabExperiment = { id: "lab-circuits", title: "Circuitos elétricos", category: "Eletrodinâmica", level: "Ensino médio", mode: "2D", description: "Monte circuitos com fontes, resistores, medidores e capacitores, e resolva desafios na bancada.", destination: "/laboratorio-circuitos-eletricos/", status: "Funcional" };
export const pendulumExperiment = { id: "pendulum", title: "Pêndulo simples", category: "Oscilações", level: "Ensino médio", mode: "2D", description: "Período, energia e trajetória de um pêndulo simples.", status: "Funcional" };

/* laboratórios que podem aparecer no catálogo, na ordem do catálogo */
export const allowedExperiments = [...experiments.filter((item) => {
  if (item.id === "optics-mirrors") return true;
  if (mirrorTopicIds.has(item.id) || item.hiddenFromCatalog) return false;
  return laboratoryPublicationByExperimentId.has(item.id);
}), vectorLabExperiment, circuitsLabExperiment, pendulumExperiment];

export function isPublishedCatalogExperiment(item, publishedSlugs) {
  if (item.id === "optics-mirrors") {
    return [...mirrorTopicIds].some((id) => {
      const publication = laboratoryPublicationByExperimentId.get(id);
      return publication && publishedSlugs.has(publication.slug);
    });
  }
  const publication = laboratoryPublicationByExperimentId.get(item.id);
  return Boolean(publication && publishedSlugs.has(publication.slug));
}

/* página onde a simulação de cada tópico funciona */
export const experimentPageUrl = (id) => id === "lab-magnetic-field" ? "/laboratorio-magnetismo/" : id === "movimento-retilineo" ? "/laboratorio-movimento-retilineo/" : id === "relatividade-geral" ? "/laboratorio-relatividade-geral/" : id === "mru" ? "/laboratorio-movimento-retilineo/?modo=mru" : id === "muv" ? "/laboratorio-movimento-retilineo/?modo=mruv" : id === "lens-diverging" ? "/laboratorio-lente-divergente/" : id === "optica-visao" ? "/laboratorio-optica-visao/" : id === "freefall" ? "/laboratorio-queda-livre/" : id === "faraday-induction" ? "/laboratorio-faraday/" : `/laboratorio-experimento/?topico=${encodeURIComponent(id)}`;

/* endereço usado por todos os atalhos (cartões do catálogo, central, mapa e objetos 3D) */
export const labUrl = (item) => item.destination || experimentPageUrl(item.id);

/* desenhos dos cartões (SVG em viewBox 0 0 86 76) */
export const labDiagrams = {
  "optics-mirrors": '<path d="M39 10q18 28 0 56"/><path class="secondary" d="M10 25h30m0 0-7-6m7 6-7 6M10 51h30m0 0-7-6m7 6-7 6M51 17l17 21-17 21"/><circle cx="30" cy="38" r="3"/>',
  "lab-magnetic-field": '<path d="M23 30h38v18H23z"/><path class="secondary" d="M42 30v18M12 31c6-19 55-25 62 0M12 47c6 19 55 25 62 0M31 36h5m12 6h5"/>',
  "optics-reflection": '<path d="M51 12v52"/><path class="secondary" d="M12 39h36m0 0-7-6m7 6-7 6M51 21l21 18-21 18"/>',
  "optics-concave-mirror": '<path d="M27 11q22 27 0 54"/><path class="secondary" d="M9 23h32m0 0-8-6m8 6-8 6M9 53h32m0 0-8-6m8 6-8 6M41 23 27 38M41 53 27 38"/><circle cx="27" cy="38" r="3"/>',
  "optics-concave-parabolic-mirror": '<path d="M27 11Q51 38 27 65"/><path class="secondary" d="M9 23h36m0 0-7-6m7 6-7 6M9 53h36m0 0-7-6m7 6-7 6M42 23 27 38M42 53 27 38"/><circle cx="27" cy="38" r="3"/>',
  "optics-convex-mirror": '<path d="M48 12q-19 26 0 52"/><path class="secondary" d="M14 39h30m0 0-6-6m6 6-6 6M52 25l20 14-20 14"/>',
  "lens-diverging": '<path d="M36 13q7 25 0 50m12-50q-7 25 0 50"/><path class="secondary" d="M10 39h25m0 0-6-6m6 6-6 6M49 39h25m-25-12-11-8m11 32-11 8"/>',
  "optica-visao": '<path d="M27 20a24 24 0 1 1 0 36M27 20q-10 18 0 36"/><path class="secondary" d="M8 30h20l38 8-38 8H8"/><ellipse cx="33" cy="38" rx="4" ry="10"/>',
  projectile: '<path d="M12 56 Q39 4 72 37"/><circle cx="12" cy="56" r="3"/><circle class="secondary" cx="72" cy="37" r="4"/><path class="secondary" d="M16 57h62M16 59v-8"/>',
  "relatividade-geral": '<path class="secondary" d="M8 30c12 0 18 3 24 12 4 6 8 8 11 8s7-2 11-8c6-9 12-12 24-12M8 46c12 0 18 2 24 8 4 4 8 6 11 6s7-2 11-6c6-6 12-8 24-8"/><circle cx="43" cy="40" r="8"/><path d="M14 18c12 2 22 10 29 22"/>',
  'movimento-retilineo': '<path d="M9 48h64"/><path d="m60 38 13 10-13 10"/><circle cx="24" cy="48" r="7"/><path class="secondary" d="M10 30c14-2 26-8 40-20"/>',
  mru: '<path d="M9 48h64"/><path d="m60 38 13 10-13 10"/><circle cx="24" cy="48" r="7"/><circle class="secondary" cx="49" cy="48" r="7"/>',
  muv: '<path d="M10 56 28 46l18-13 22-21"/><path class="secondary" d="M10 59h64M10 59V12"/>',
  freefall: '<path class="secondary" d="M12 64h62M43 8v8m0-8-4 5m4-5 4 5"/><circle cx="29" cy="28" r="6"/><circle cx="57" cy="28" r="9"/><path d="M29 38v18m0 0-4-6m4 6 4-6M57 41v15m0 0-4-6m4 6 4-6"/>',
  "faraday-induction": '<ellipse cx="43" cy="38" rx="20" ry="11"/><path class="secondary" d="M8 24h70M8 38h12m46 0h12M8 52h70"/>',
  "lab-circuits": '<path d="M12 20h18l3-6 6 12 6-12 6 12 3-6h20v36H12z"/><path class="secondary" d="M38 48v16m8-20v24"/>',
  "lab-vectors": '<path d="M43 65V11m0 0-5 8m5-8 5 8M12 39h62m0 0-8-5m8 5-8 5"/><path class="secondary" d="M21 57 61 23m0 0-1 10m1-10-10 1M21 57h40M21 57V23"/>'
};
/* laboratório sem desenho próprio: um frasco com gráfico */
const DESENHO_GERAL = '<path d="M14 10v52h60"/><path class="secondary" d="M18 54c10-2 14-34 26-34s14 22 28 20"/><circle cx="44" cy="20" r="3"/>';
export const labDiagramSvg = (id) => `<svg viewBox="0 0 86 76" aria-hidden="true">${labDiagrams[id] || DESENHO_GERAL}</svg>`;
