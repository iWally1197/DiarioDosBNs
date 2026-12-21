/* Diário dos BNs — peças comuns das páginas de laboratórios por disciplina (/laboratorio/ e /laboratorio-quimica/).
   As duas páginas têm a mesma marcação (laboratorio-catalogo.css); a diferença entre Física e Química vem só
   dos dados de cada uma. Aqui ficam: o cartão com o indicador de disponibilidade, a grade (agrupada por área
   quando a lista é longa), os textos de contagem e o topo da página (botão Voltar e seletor Física | Química). */

export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* pesquisa em tempo real: sem diferenciar maiúsculas e acentos; todas as palavras precisam aparecer */
export const dobrar = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function corresponde(texto, consulta) {
  const q = dobrar(consulta).trim();
  if (!q) return true;
  const t = dobrar(texto);
  return q.split(/\s+/).every((w) => t.includes(w));
}

/* filtros por área: "Todos" + cada área da disciplina, com a quantidade que sobra com a busca e os outros filtros */
export function chipsHtml(opcoes, ativa, total) {
  const chip = (valor, chave, nome, n) => `<button type="button" class="lab-chip" data-area-key="${esc(chave)}" data-area="${esc(valor)}" aria-pressed="${valor === ativa}">${esc(nome)}<small>${n}</small></button>`;
  return chip("", "all", "Todos", total) + opcoes.map((o) => chip(o.valor, o.chave, o.nome, o.n)).join("");
}

/* situação do cartão: disponivel (abre) · indisponivel (desligado no painel) · preparacao (bancada não construída) */
export const SITUACOES = Object.freeze({
  disponivel: "Disponível",
  indisponivel: "Temporariamente indisponível",
  preparacao: "Em preparação"
});

const SETA = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4"/></svg>';

/* um cartão: link para a rota do laboratório quando disponível; caso contrário, cartão sem link */
export function cartaoHtml({ href, area, categoria, titulo, descricao, meta = "", arte = "", situacao = "disponivel" }) {
  const rotulo = SITUACOES[situacao] || SITUACOES.disponivel;
  const corpo = `<span class="lab-card-art">${arte}</span><span class="lab-card-body"><span class="lab-card-area">${esc(categoria)}</span><span class="lab-card-title">${esc(titulo)}</span><span class="lab-card-desc">${esc(descricao)}</span><span class="lab-card-meta">${meta}</span></span>`;
  const status = `<span class="lab-card-status" data-situacao="${situacao}">${esc(rotulo)}</span>`;
  if (situacao === "disponivel" && href) {
    return `<a class="lab-card" href="${esc(href)}" data-area="${esc(area)}" aria-label="Abrir laboratório: ${esc(titulo)}">${corpo}<span class="lab-card-foot">${status}<span class="lab-card-cta">Abrir laboratório ${SETA}</span></span></a>`;
  }
  return `<article class="lab-card is-indisponivel" data-area="${esc(area)}" aria-label="${esc(titulo)}: ${esc(rotulo.toLowerCase())}">${corpo}<span class="lab-card-foot">${status}</span></article>`;
}

/* grade única com poucos itens; agrupada por área quando a lista é longa e mistura áreas (mesma regra nas duas páginas) */
export function desenharGrade(caixa, itens, { areaDe, nomeArea, chaveArea, cartao, agrupavel = true }) {
  const areas = [...new Set(itens.map(areaDe))];
  const agrupar = agrupavel && itens.length >= 12 && areas.length > 1;
  caixa.classList.toggle("is-grouped", agrupar);
  caixa.innerHTML = agrupar
    ? areas.map((a) => {
      const doGrupo = itens.filter((x) => areaDe(x) === a);
      return `<section class="lab-group" data-area="${esc(chaveArea(a))}" aria-label="${esc(nomeArea(a))}"><h3>${esc(nomeArea(a))} <small>${doGrupo.length}</small></h3><div class="lab-group-cards">${doGrupo.map(cartao).join("")}</div></section>`;
    }).join("")
    : itens.map(cartao).join("");
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
/* "7 laboratórios em 5 áreas" (+ " · 4 disponíveis" quando nem todos abrem) */
export function textoResumo(total, areas, disponiveis = total) {
  return `${plural(total, "laboratório", "laboratórios")} em ${plural(areas, "área", "áreas")}${disponiveis < total ? ` · ${plural(disponiveis, "disponível", "disponíveis")}` : ""}`;
}
/* "7 laboratórios" · "3 de 7 laboratórios em Óptica geométrica" */
export function textoContagem(mostrados, total, nomeDaArea = "") {
  if (!mostrados) return "";
  const base = mostrados === total ? plural(total, "laboratório", "laboratórios") : `${mostrados} de ${plural(total, "laboratório", "laboratórios")}`;
  return `${base}${nomeDaArea ? ` em ${nomeDaArea}` : ""}.`;
}

/* ——— topo: botão Voltar e seletor de disciplina ——— */
const DISCIPLINAS = ["/laboratorio/", "/laboratorio-quimica/"];
const CHAVE_ORIGEM = "diario-bns-labs-origem";
const caminho = (u) => u.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "/").replace(/\/?$/, "/");

function origemInterna() {
  try {
    if (!document.referrer) return null;
    const r = new URL(document.referrer);
    return r.origin === location.origin ? r : null;
  } catch { return null; }
}

export function iniciarTopo(doc = document) {
  const voltar = doc.querySelector("[data-lab-voltar]");
  const atual = caminho(location);
  // guarda de onde a pessoa chegou (página do próprio site que não é uma das duas disciplinas)
  const ref = origemInterna();
  try {
    if (ref && !DISCIPLINAS.includes(caminho(ref))) sessionStorage.setItem(CHAVE_ORIGEM, ref.pathname + ref.search);
    else if (!ref) sessionStorage.removeItem(CHAVE_ORIGEM);
  } catch { /* sem sessionStorage */ }

  voltar?.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return; // nova aba: segue o link de reserva
    e.preventDefault();
    let destino = null;
    try { destino = sessionStorage.getItem(CHAVE_ORIGEM); } catch { /* ok */ }
    // só endereços do próprio site, começando com "/" (nunca "//" nem páginas externas)
    if (destino && /^\/(?!\/)/.test(destino) && caminho(new URL(destino, location.origin)) !== atual) {
      if (ref && history.length > 1 && ref.pathname + ref.search === destino) history.back();
      else location.assign(destino);
    } else location.assign(voltar.getAttribute("href") || "/laboratorios/");
  });

  // trocar de disciplina não empilha histórico: o Voltar continua levando à página de origem
  doc.querySelectorAll(".lab-subject-switch a[href]").forEach((a) => a.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0 || a.getAttribute("aria-current") === "page") { if (a.getAttribute("aria-current") === "page") e.preventDefault(); return; }
    e.preventDefault();
    location.replace(a.href);
  }));
}
