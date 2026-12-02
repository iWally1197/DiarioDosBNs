import { experiments } from "./laboratorio-catalogo.js?v=mirror-catalog-tabs-20261023-1";
import { laboratoryPublicationByExperimentId, laboratoryPublicationSlugs } from "./laboratorio-publicacao.js?v=laboratory-publication-sync-20261023-1";
import { supabasePromise } from "./src-supabase.js?v=single-client-20261130-1";
import { allowedExperiments, isPublishedCatalogExperiment, experimentPageUrl, labUrl, labDiagramSvg } from "./laboratorio-lista.js?v=central-20261201-1";

export { experimentPageUrl };

function withDeadline(promise, timeoutMs, message) {
  let timer;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) => {
      timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    })
  ]).finally(() => window.clearTimeout(timer));
}

const catalog = globalThis.document?.querySelector("#lab-cards");

/* cor e ordem de cada área da Física nos cartões */
const AREA_KEYS = { "Cinemática": "kin", "Dinâmica": "dyn", "Trabalho e energia": "dyn", "Quantidade de movimento": "dyn", "Oscilações": "wav", "Ondulatória": "wav", "Óptica geométrica": "opt", "Eletrostática": "em", "Eletrodinâmica": "em", "Eletromagnetismo": "em", "Vetores": "vec", "Fluidos": "flu", "Termologia": "thm", "Física moderna": "mod" };
export const areaKey = (category) => AREA_KEYS[category] || "gen";
const escapeHtml = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function labCardHtml(item, svg) {
  const href = labUrl(item);
  const meta = [item.mode, item.level].filter(Boolean).map(escapeHtml).join(" · ");
  return `<a class="lab-card" href="${href}" data-area="${areaKey(item.category)}" aria-label="Abrir laboratório: ${escapeHtml(item.title)}"><span class="lab-card-art">${svg}</span><span class="lab-card-body"><span class="lab-card-area">${escapeHtml(item.category)}</span><span class="lab-card-title">${escapeHtml(item.title)}</span><span class="lab-card-desc">${escapeHtml(item.description)}</span><span class="lab-card-meta">${meta}</span></span><span class="lab-card-cta">Abrir laboratório <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4"/></svg></span></a>`;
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
    chips.innerHTML = [["", "Todas", visibleExperiments.length], ...areas.map((area) => [area, area, visibleExperiments.filter((item) => item.category === area).length])]
      .map(([value, text, n]) => `<button type="button" class="lab-chip" data-area-key="${value ? areaKey(value) : "all"}" data-area="${escapeHtml(value)}" aria-pressed="${value === activeArea}">${escapeHtml(text)}<small>${n}</small></button>`).join("");
    const levels = [...new Set(visibleExperiments.map((item) => item.level))];
    const modes = [...new Set(visibleExperiments.map((item) => item.mode))];
    populateOptions(level, levels, "Todos os níveis");
    populateOptions(mode, modes, "Todas");
    // nível e visualização só aparecem quando há mais de um nível; a visualização também entra na busca
    if (moreFilters) moreFilters.hidden = levels.length < 2;
    if (stats && !isSyncing) stats.textContent = `${visibleExperiments.length} ${visibleExperiments.length === 1 ? "laboratório" : "laboratórios"} · ${areas.length} ${areas.length === 1 ? "área" : "áreas"} da Física`;
  }

  function drawCards() {
    if (isSyncing) {
      catalog.replaceChildren();
      catalog.classList.remove("is-grouped");
      catalog.setAttribute("aria-busy", "true");
      catalog.innerHTML = Array.from({ length: 4 }, () => '<span class="lab-card lab-card-skeleton" aria-hidden="true"></span>').join("");
      count.textContent = "Sincronizando a publicação dos laboratórios…";
      empty.hidden = true;
      return;
    }
    catalog.removeAttribute("aria-busy");
    const query = search.value.trim().toLocaleLowerCase("pt-BR");
    const filtered = visibleExperiments.filter((item) => {
      const haystack = `${item.title} ${item.category} ${item.level} ${item.mode} ${item.description} ${item.objective || ""}`.toLocaleLowerCase("pt-BR");
      return haystack.includes(query) && (!activeArea || item.category === activeArea) && (!level?.value || item.level === level.value) && (!mode?.value || item.mode === mode.value);
    });
    // com poucos laboratórios a grade única fica melhor; com muitos, os cartões se agrupam por área
    const grouped = !query && !activeArea && filtered.length >= 12 && new Set(filtered.map((item) => item.category)).size > 1;
    catalog.classList.toggle("is-grouped", grouped);
    if (grouped) {
      const areas = [...new Set(filtered.map((item) => item.category))];
      catalog.innerHTML = areas.map((area) => {
        const items = filtered.filter((item) => item.category === area);
        return `<section class="lab-group" data-area="${areaKey(area)}" aria-label="${escapeHtml(area)}"><h3>${escapeHtml(area)} <small>${items.length}</small></h3><div class="lab-group-cards">${items.map((item) => labCardHtml(item, svgFor(item.id))).join("")}</div></section>`;
      }).join("");
    } else {
      catalog.innerHTML = filtered.map((item) => labCardHtml(item, svgFor(item.id))).join("");
    }
    count.textContent = `${filtered.length} ${filtered.length === 1 ? "laboratório disponível" : "laboratórios disponíveis"}${activeArea ? ` em ${activeArea}` : ""}.`;
    empty.hidden = filtered.length !== 0;
  }

  chips.addEventListener("click", (event) => {
    const chip = event.target.closest(".lab-chip");
    if (!chip) return;
    activeArea = chip.dataset.area;
    chips.querySelectorAll(".lab-chip").forEach((button) => button.setAttribute("aria-pressed", String(button === chip)));
    const url = new URL(location.href);
    if (activeArea) url.searchParams.set("area", activeArea); else url.searchParams.delete("area");
    history.replaceState(null, "", url);
    drawCards();
  });
  clear?.addEventListener("click", () => {
    search.value = ""; activeArea = ""; if (level) level.value = ""; if (mode) mode.value = "";
    populateFilters(); drawCards(); search.focus();
  });

  async function syncPublication() {
    try {
      const client = await withDeadline(supabasePromise, 5000, "O serviço de publicação demorou para iniciar.");
      if (!client) throw new Error("Supabase indisponível");
      const { data, error } = await withDeadline(
        client.from("animations").select("slug").in("slug", laboratoryPublicationSlugs),
        5000,
        "A consulta de publicação demorou para responder."
      );
      if (error) throw error;
      const published = new Set((data || []).map((row) => row.slug));
      visibleExperiments = allowedExperiments.filter((item) => isPublishedCatalogExperiment(item, published));
      status.textContent = visibleExperiments.length
        ? "A lista acompanha os laboratórios no ar no painel administrativo; o laboratório de vetores fica sempre disponível."
        : "O laboratório de vetores está disponível. Ative outros experimentos no painel administrativo.";
    } catch {
      visibleExperiments = [...allowedExperiments];
      status.textContent = "Não foi possível consultar a publicação agora. A lista permitida continua disponível; tente atualizar a página.";
    }
    isSyncing = false;
    populateFilters();
    drawCards();
  }

  populateFilters();
  count.textContent = "Sincronizando a publicação dos laboratórios…";
  drawCards();
  search.addEventListener("input", drawCards);
  [level, mode].forEach((element) => element?.addEventListener("change", drawCards));
  void syncPublication();
}

/* inicia depois de todas as constantes do módulo estarem definidas */
if (catalog) initializeCatalog();
