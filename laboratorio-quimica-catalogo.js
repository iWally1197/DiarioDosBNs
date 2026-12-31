/* Diário dos BNs — biblioteca dos Laboratórios de Química (/laboratorio-quimica/).
   Mesma página da Física (laboratorio-catalogo.css + laboratorio-catalogo-comum.js): topo com Voltar e
   Física | Química, filtros por área, busca, nível e visualização, e os mesmos cartões. Os dados vêm de
   laboratorio-quimica-lista.js; quem está no ar vem do painel administrativo (laboratorio-quimica-publicacao.js). */
import { CHEM_AREAS, CHEM_EXPERIMENTS, CHEM_LEVELS, areaName, chemArtSvg } from "./laboratorio-quimica-lista.js?v=quimica-20261220-2";
import { lerEstadoQuimica, estadoPadraoQuimica } from "./laboratorio-quimica-publicacao.js?v=pub-20261230-1";
import { aoVoltarParaPagina } from "./laboratorio-estado.js?v=pub-20261230-1";
import { esc, cartaoHtml, desenharGrade, textoResumo, textoContagem, corresponde, chipsHtml, iniciarTopo } from "./laboratorio-catalogo-comum.js?v=labs-20261220-1";

/* o que o painel tirou do ar (individualmente ou pela suspensão geral) nem chega aqui: sai da lista */
export function chemCardHtml(item) {
  const meta = [item.mode, item.level].filter(Boolean).map(esc).join(" · ");
  const situacao = item.available ? "disponivel" : "preparacao";
  return cartaoHtml({ href: item.destination, area: item.area, categoria: areaName(item.area), titulo: item.title, descricao: item.description, meta, arte: chemArtSvg(item), situacao });
}

function init() {
  const $ = (s) => document.querySelector(s);
  const chips = $("#lab-area-chips"), search = $("#lab-search"), level = $("#lab-level"), mode = $("#lab-mode");
  const cards = $("#lab-cards"), count = $("#lab-result-count"), empty = $("#lab-empty"), stats = $("#lab-stats");
  const moreFilters = $("#lab-more-filters");
  if (!chips || !cards) return;
  const params = new URLSearchParams(location.search);
  let activeArea = CHEM_AREAS.some((a) => a.key === params.get("area")) ? params.get("area") : "";

  // começa pelo estado padrão (sem links para quem nasce fora do ar) e troca pelo do banco quando ele responder
  let estado = estadoPadraoQuimica();
  const fora = (e) => e.available && !estado.visivel(e.id);
  const lista = () => CHEM_EXPERIMENTS.filter((e) => !fora(e));
  function desenharStats() {
    const prontos = lista().filter((e) => e.available).length;
    stats.textContent = textoResumo(lista().length, CHEM_AREAS.length, prontos);
  }
  desenharStats();

  const niveis = CHEM_LEVELS.filter((l) => CHEM_EXPERIMENTS.some((e) => e.level === l));
  const modos = [...new Set(CHEM_EXPERIMENTS.map((e) => e.mode))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  for (const l of niveis) level.add(new Option(l, l));
  for (const m of modos) mode.add(new Option(m, m));
  // mesma regra nas duas disciplinas: nível e visualização aparecem quando algum deles tem mais de uma opção
  if (moreFilters) moreFilters.hidden = niveis.length < 2 && modos.length < 2;
  if (params.get("q")) search.value = params.get("q");

  function render() {
    const base = lista().filter((e) => corresponde([e.title, e.description, areaName(e.area), e.level, e.mode, e.keywords].join(" "), search.value)
      && (!level.value || e.level === level.value) && (!mode.value || e.mode === mode.value));
    const list = base.filter((e) => !activeArea || e.area === activeArea);
    chips.innerHTML = chipsHtml(CHEM_AREAS.map((a) => ({ valor: a.key, chave: a.key, nome: a.name, n: base.filter((e) => e.area === a.key).length })), activeArea, base.length);
    desenharGrade(cards, list, { areaDe: (e) => e.area, nomeArea: areaName, chaveArea: (k) => k, cartao: chemCardHtml, agrupavel: !search.value.trim() && !activeArea });
    empty.hidden = list.length > 0;
    count.textContent = textoContagem(list.length, lista().length, activeArea ? areaName(activeArea) : "");
    const url = new URL(location.href);
    activeArea ? url.searchParams.set("area", activeArea) : url.searchParams.delete("area");
    history.replaceState(null, "", url);
  }

  chips.addEventListener("click", (e) => {
    const b = e.target.closest(".lab-chip"); if (!b) return;
    activeArea = b.dataset.area || "";
    render();
    chips.querySelector(`.lab-chip[data-area="${CSS.escape(activeArea)}"]`)?.focus();
  });
  search.addEventListener("input", render);
  level.addEventListener("change", render);
  mode.addEventListener("change", render);
  $("#lab-clear").addEventListener("click", () => { activeArea = ""; search.value = ""; level.value = ""; mode.value = ""; render(); search.focus(); });
  render();
  const sincronizar = () => lerEstadoQuimica().then((novo) => { estado = novo; desenharStats(); render(); }).catch(() => {});
  void sincronizar();
  aoVoltarParaPagina(sincronizar);
}

if (globalThis.document) { init(); iniciarTopo(); }
