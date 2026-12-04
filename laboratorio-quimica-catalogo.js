/* Diário dos BNs — biblioteca dos Laboratórios de Química (/laboratorio-quimica/).
   Mesma marcação e mesmos estilos da página de Física (laboratorio-catalogo.css): chips por assunto,
   busca, filtros de nível e de visualização, e cartões. Os dados vêm de laboratorio-quimica-lista.js. */
import { CHEM_AREAS, CHEM_EXPERIMENTS, CHEM_LEVELS, areaName, chemArtSvg } from "./laboratorio-quimica-lista.js?v=quimica-20261203-3";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fold = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function chemCardHtml(item) {
  const meta = [item.mode, item.level].filter(Boolean).map(esc).join(" · ");
  const body = `<span class="lab-card-art">${chemArtSvg(item)}</span><span class="lab-card-body"><span class="lab-card-area">${esc(areaName(item.area))}</span><span class="lab-card-title">${esc(item.title)}</span><span class="lab-card-desc">${esc(item.description)}</span><span class="lab-card-meta">${meta}</span></span>`;
  if (item.available) {
    return `<a class="lab-card" href="${esc(item.destination)}" data-area="${item.area}" aria-label="Abrir laboratório: ${esc(item.title)}">${body}<span class="lab-card-cta">Abrir laboratório <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4"/></svg></span></a>`;
  }
  // bancada ainda não construída: cartão informativo, sem link
  return `<article class="lab-card is-soon" data-area="${item.area}" aria-label="${esc(item.title)}: bancada em preparação">${body}<span class="lab-card-soon"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/></svg>Em preparação</span></article>`;
}

function init() {
  const $ = (s) => document.querySelector(s);
  const chips = $("#lab-area-chips"), search = $("#lab-search"), level = $("#lab-level"), mode = $("#lab-mode");
  const cards = $("#lab-cards"), count = $("#lab-result-count"), empty = $("#lab-empty"), stats = $("#lab-stats");
  if (!chips || !cards) return;
  const params = new URLSearchParams(location.search);
  let activeArea = CHEM_AREAS.some((a) => a.key === params.get("area")) ? params.get("area") : "";

  const ready = CHEM_EXPERIMENTS.filter((e) => e.available).length;
  stats.textContent = `${CHEM_EXPERIMENTS.length} experimentos em ${CHEM_AREAS.length} assuntos · ${ready ? `${ready} disponíve${ready > 1 ? "is" : "l"}` : "bancadas em preparação"}`;

  for (const l of CHEM_LEVELS) level.add(new Option(l, l));
  for (const m of [...new Set(CHEM_EXPERIMENTS.map((e) => e.mode))].sort((a, b) => a.localeCompare(b, "pt-BR"))) mode.add(new Option(m, m));
  if (params.get("q")) search.value = params.get("q");

  function matches(e, { ignoreArea = false } = {}) {
    const q = fold(search.value.trim());
    if (!ignoreArea && activeArea && e.area !== activeArea) return false;
    if (level.value && e.level !== level.value) return false;
    if (mode.value && e.mode !== mode.value) return false;
    if (!q) return true;
    const hay = fold([e.title, e.description, areaName(e.area), e.level, e.mode, e.keywords].join(" "));
    return q.split(/\s+/).every((w) => hay.includes(w));
  }

  function renderChips() {
    const base = CHEM_EXPERIMENTS.filter((e) => matches(e, { ignoreArea: true }));
    const chip = (key, name, n) => `<button type="button" class="lab-chip" data-area-key="${key}" aria-pressed="${(activeArea || "all") === key}">${esc(name)} <small>${n}</small></button>`;
    chips.innerHTML = chip("all", "Todos", base.length) + CHEM_AREAS.map((a) => chip(a.key, a.name, base.filter((e) => e.area === a.key).length)).join("");
  }

  function render() {
    const list = CHEM_EXPERIMENTS.filter((e) => matches(e));
    renderChips();
    cards.innerHTML = list.map(chemCardHtml).join("");
    empty.hidden = list.length > 0;
    const filtered = activeArea || level.value || mode.value || search.value.trim();
    count.textContent = list.length ? (filtered ? `${list.length} de ${CHEM_EXPERIMENTS.length} experimentos` : `${list.length} experimentos`) : "";
    const url = new URL(location.href);
    activeArea ? url.searchParams.set("area", activeArea) : url.searchParams.delete("area");
    history.replaceState(null, "", url);
  }

  chips.addEventListener("click", (e) => {
    const b = e.target.closest(".lab-chip"); if (!b) return;
    activeArea = b.dataset.areaKey === "all" ? "" : b.dataset.areaKey;
    render();
    chips.querySelector(`[data-area-key="${activeArea || "all"}"]`)?.focus();
  });
  search.addEventListener("input", render);
  level.addEventListener("change", render);
  mode.addEventListener("change", render);
  $("#lab-clear").addEventListener("click", () => { activeArea = ""; search.value = ""; level.value = ""; mode.value = ""; render(); search.focus(); });
  render();
}

if (globalThis.document) init();
