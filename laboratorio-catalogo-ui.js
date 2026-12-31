import { lerPublicados, aoVoltarParaPagina } from "./laboratorio-estado.js?v=pub-20261230-1";
import { allowedExperiments, isPublishedCatalogExperiment, publicadosOuPadrao, experimentPageUrl, labUrl, labDiagramSvg } from "./laboratorio-lista.js?v=pub-20261230-1";
import { cartaoHtml, desenharGrade, textoResumo, textoContagem, iniciarTopo, corresponde, chipsHtml } from "./laboratorio-catalogo-comum.js?v=labs-20261220-1";

export { experimentPageUrl };

/* fora do ar no painel = fora da lista (não é "indisponível": o visitante nem vê) */
const visiveis = (publicados) => allowedExperiments.filter((item) => isPublishedCatalogExperiment(item, publicados));

const catalog = globalThis.document?.querySelector("#lab-cards");

/* cor e ordem de cada área da Física nos cartões */
const AREA_KEYS = { "Cinemática": "kin", "Dinâmica": "dyn", "Trabalho e energia": "dyn", "Quantidade de movimento": "dyn", "Oscilações": "wav", "Ondulatória": "wav", "Óptica geométrica": "opt", "Eletrostática": "em", "Eletrodinâmica": "em", "Eletromagnetismo": "em", "Vetores": "vec", "Fluidos": "flu", "Termologia": "thm", "Física moderna": "mod" };
export const areaKey = (category) => AREA_KEYS[category] || "gen";
const escapeHtml = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* cartão comum às duas disciplinas (laboratorio-catalogo-comum.js) */
export function labCardHtml(item, svg, situacao = "disponivel") {
  const meta = [item.mode, item.level].filter(Boolean).map(escapeHtml).join(" · ");
  return cartaoHtml({ href: labUrl(item), area: areaKey(item.category), categoria: item.category, titulo: item.title, descricao: item.description, meta, arte: svg, situacao });
}

function initializeCatalog() {
  const search = document.querySelector("#lab-search");
  const chips = document.querySelector("#lab-area-chips");
  const level = document.querySelector("#lab-level");
  const mode = document.querySelector("#lab-mode");
  const moreFilters = document.querySelector("#lab-more-filters");
  const count = document.querySelector("#lab-result-count");
  const empty = document.querySelector("#lab-empty");
  const status = document.querySelector("#lab-publication-status");
  const stats = document.querySelector("#lab-stats");
  const clear = document.querySelector("#lab-clear");

  const svgFor = labDiagramSvg;
  let visibleExperiments = [];
  let isSyncing = true;
  let activeArea = new URLSearchParams(location.search).get("area") || "";

  function populateOptions(select, values, label) {
    if (!select) return;
    const previous = select.value;
    select.replaceChildren(new Option(label, ""));
    for (const value of values) select.add(new Option(value, value));
    if (values.includes(previous)) select.value = previous;
  }

  function populateFilters() {
    const areas = [...new Set(visibleExperiments.map((item) => item.category))];
    if (activeArea && !areas.includes(activeArea)) activeArea = "";
    const levels = [...new Set(visibleExperiments.map((item) => item.level))];
    const modes = [...new Set(visibleExperiments.map((item) => item.mode))];
    populateOptions(level, levels, "Todos os níveis");
    populateOptions(mode, modes, "Todas");
    // mesma regra nas duas disciplinas: nível e visualização aparecem quando algum deles tem mais de uma opção
    if (moreFilters) moreFilters.hidden = levels.length < 2 && modes.length < 2;
    if (stats && !isSyncing) stats.textContent = textoResumo(visibleExperiments.length, areas.length);
  }

  function drawCards() {
    if (isSyncing) {
      catalog.replaceChildren();
      catalog.classList.remove("is-grouped");
      catalog.setAttribute("aria-busy", "true");
      catalog.innerHTML = Array.from({ length: 4 }, () => '<span class="lab-card lab-card-skeleton" aria-hidden="true"></span>').join("");
      count.textContent = "Carregando os laboratórios…";
      empty.hidden = true;
      return;
    }
    catalog.removeAttribute("aria-busy");
    const query = search.value.trim();
    const base = visibleExperiments.filter((item) => corresponde(`${item.title} ${item.category} ${item.level} ${item.mode} ${item.description} ${item.objective || ""}`, query)
      && (!level?.value || item.level === level.value) && (!mode?.value || item.mode === mode.value));
    const filtered = base.filter((item) => !activeArea || item.category === activeArea);
    const areas = [...new Set(visibleExperiments.map((item) => item.category))];
    chips.innerHTML = chipsHtml(areas.map((a) => ({ valor: a, chave: areaKey(a), nome: a, n: base.filter((item) => item.category === a).length })), activeArea, base.length);
    // com poucos laboratórios a grade única fica melhor; com muitos, os cartões se agrupam por área
    desenharGrade(catalog, filtered, { areaDe: (item) => item.category, nomeArea: (a) => a, chaveArea: areaKey, cartao: (item) => labCardHtml(item, svgFor(item.id)), agrupavel: !query && !activeArea });
    count.textContent = textoContagem(filtered.length, visibleExperiments.length, activeArea);
    empty.hidden = filtered.length !== 0;
  }

  chips.addEventListener("click", (event) => {
    const chip = event.target.closest(".lab-chip");
    if (!chip) return;
    activeArea = chip.dataset.area;
    const url = new URL(location.href);
    if (activeArea) url.searchParams.set("area", activeArea); else url.searchParams.delete("area");
    history.replaceState(null, "", url);
    drawCards();
    chips.querySelector(`.lab-chip[data-area="${CSS.escape(activeArea)}"]`)?.focus();
  });
  clear?.addEventListener("click", () => {
    search.value = ""; activeArea = ""; if (level) level.value = ""; if (mode) mode.value = "";
    populateFilters(); drawCards(); search.focus();
  });

  async function syncPublication() {
    try {
      const { fonte, publicados } = await lerPublicados();
      visibleExperiments = visiveis(publicadosOuPadrao(publicados));
      status.textContent = fonte === "banco" ? "" : "A lista pode estar desatualizada. Atualize a página para conferir.";
    } catch {
      visibleExperiments = visiveis(publicadosOuPadrao(null));
      status.textContent = "A lista pode estar desatualizada. Atualize a página para conferir.";
    }
    isSyncing = false;
    populateFilters();
    drawCards();
  }

  populateFilters();
  count.textContent = "Carregando os laboratórios…";
  drawCards();
  search.addEventListener("input", drawCards);
  [level, mode].forEach((element) => element?.addEventListener("change", drawCards));
  void syncPublication();
  aoVoltarParaPagina(syncPublication);
}

/* inicia depois de todas as constantes do módulo estarem definidas */
if (catalog) { initializeCatalog(); iniciarTopo(); }
