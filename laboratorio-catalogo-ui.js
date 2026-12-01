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
if (catalog) initializeCatalog();

function initializeCatalog() {
  const search = document.querySelector("#lab-search");
  const category = document.querySelector("#lab-category");
  const level = document.querySelector("#lab-level");
  const mode = document.querySelector("#lab-mode");
  const count = document.querySelector("#lab-result-count");
  const empty = document.querySelector("#lab-empty");
  const status = document.querySelector("#lab-publication-status");

  const svgFor = labDiagramSvg;
  let visibleExperiments = [];
  let isSyncing = true;

  function populateOptions(select, values, label) {
    const previous = select.value;
    select.replaceChildren(new Option(label, ""));
    for (const value of values) select.add(new Option(value, value));
    if (values.includes(previous)) select.value = previous;
  }

  function populateFilters() {
    populateOptions(category, [...new Set(visibleExperiments.map((item) => item.category))], "Todas as categorias");
    populateOptions(level, [...new Set(visibleExperiments.map((item) => item.level))], "Todos os níveis");
    populateOptions(mode, [...new Set(visibleExperiments.map((item) => item.mode))], "Todas");
  }

  function drawCards() {
    if (isSyncing) {
      catalog.replaceChildren();
      count.textContent = "Sincronizando a publicação dos laboratórios…";
      empty.hidden = true;
      return;
    }
    const query = search.value.trim().toLocaleLowerCase("pt-BR");
    const filtered = visibleExperiments.filter((item) => {
      const haystack = `${item.title} ${item.category} ${item.level} ${item.description} ${item.objective || ""}`.toLocaleLowerCase("pt-BR");
      return haystack.includes(query) && (!category.value || item.category === category.value) && (!level.value || item.level === level.value) && (!mode.value || item.mode === mode.value);
    });
    catalog.innerHTML = filtered.map((item) => {
      const cardBody = `<span class="lab-card-art">${svgFor(item.id)}</span><span class="lab-card-body"><span class="lab-card-title">${item.title}<small>${item.status}</small></span><span class="lab-card-meta">${item.category} · ${item.level} · ${item.mode}</span><span class="lab-card-meta">${item.description}</span></span>`;
      const href = labUrl(item);
      return `<a class="lab-card" href="${href}" aria-label="Abrir simulação: ${item.title}">${cardBody}<span class="lab-card-cta">Abrir experimento →</span></a>`;
    }).join("");
    count.textContent = `${filtered.length} ${filtered.length === 1 ? "laboratório disponível" : "laboratórios disponíveis"}.`;
    empty.hidden = filtered.length !== 0;
  }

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
  [search, category, level, mode].forEach((element) => element.addEventListener(element === search ? "input" : "change", drawCards));
  void syncPublication();
}
