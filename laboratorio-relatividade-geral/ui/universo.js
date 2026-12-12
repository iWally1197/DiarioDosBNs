/* Diário dos BNs — painel MEU UNIVERSO: só os corpos efetivamente inseridos (ativos na simulação),
   separados do objeto em posicionamento e dos elementos de cenário. */

import { textoMassa, textoDistancia } from '../nucleo/escala.js';
import { aparencia, corCss } from '../cena/aparencia.js';

/** Fundo do ponto de um corpo na lista: o buraco negro ganha o anel de fótons, para não virar um ponto preto. */
const fundoPonto = (c) => (aparencia(c).tipo === 4 ? 'radial-gradient(circle, #000 0 38%, #ffd9a0 48%, #c8642a 70%, #5a2410 100%)' : corCss(c));
import { CATALOGO } from '../fisica/corpos.js';
import { esc } from './formatos.js';

export function renderUniverso(ctx) {
  const { el, sim, ui, arraste } = ctx;
  const corpos = sim.mundo.lista();
  const aguardando = !sim.rodando && sim.inicial && sim.mundo.versao !== sim.versaoInicial;
  const f = arraste.fantasma;
  el.posicionando.hidden = !f && !ui.cenarioArraste;
  if (f) el.posicionando.textContent = f.origem === 'universo'
    ? `Em reposicionamento: ${f.corpo.nome} — fora da simulação até você soltar.`
    : `Em posicionamento: ${f.corpo.nome} — ainda fora da simulação.`;
  else if (ui.cenarioArraste) el.posicionando.textContent = `Em posicionamento: ${CATALOGO[ui.cenarioArraste].nome} (cenário).`;
  el.universoVazio.hidden = corpos.length > 0 || (f && f.origem === 'universo');
  const ord = (x) => (x + 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 }).replace(/^-0$/, '0');
  el.universo.innerHTML = corpos.map((c) => {
    const estado = aguardando ? ['is-aguardando', 'Aguardando ▶'] : sim.rodando ? ['', 'Ativo'] : ['', 'Ativo · pausado'];
    return `<li class="${esc(ui.selecionado === c.id ? 'rg-corpo-item is-sel' : 'rg-corpo-item')}" data-id="${esc(c.id)}">
      <span class="rg-ponto" style="background:${esc(fundoPonto(c))}"></span>
      <span class="rg-nome">${esc(c.nome)}</span><span class="rg-estado ${esc(estado[0])}">${esc(estado[1])}</span>
      <span class="rg-meta">${esc(CATALOGO[c.tipo]?.nome ?? c.tipo)} · ${esc(textoMassa(c.m))}<br>${esc(textoDistancia(Math.hypot(...c.x)))} da origem · (${esc(c.x.map((q) => ord(q / (sim.escala.L >= 1.5e10 ? 1.495978707e11 : 1e3))).join('; '))}) ${esc(sim.escala.L >= 1.5e10 ? 'UA' : 'km')}</span>
      <span class="rg-acoes"><button type="button" class="rg-btn" data-acao="selecionar">Selecionar</button><button type="button" class="rg-btn" data-acao="centralizar">Centralizar</button><button type="button" class="rg-btn rg-btn-perigo" data-acao="excluir">Excluir</button></span>
    </li>`;
  }).join('') + (f && f.origem === 'universo' ? `<li class="rg-corpo-item"><span class="rg-ponto" style="background:${esc(fundoPonto(f.corpo))}"></span><span class="rg-nome">${esc(f.corpo.nome)}</span><span class="rg-estado is-edicao">Em edição</span></li>` : '');
  el.cenarioTitulo.hidden = !ui.cenario.length;
  el.cenario.innerHTML = ui.cenario.map((s) => `<li class="rg-corpo-item" data-cenario="${esc(s.id)}"><span class="rg-ponto" style="background:#8a6fd1"></span>
    <span class="rg-nome">${esc(CATALOGO[s.tipo].nome)}</span><span class="rg-estado is-aguardando">Cenário</span>
    <span class="rg-meta">Fora da gravitação: escala milhões de vezes maior que a região.</span>
    <span class="rg-acoes"><button type="button" class="rg-btn rg-btn-perigo" data-acao="excluir-cenario">Remover</button></span></li>`).join('');
}

export function ligarUniverso(ctx) {
  const { el, sim } = ctx;
  el.universo.addEventListener('click', (e) => {
    const b = e.target.closest('[data-acao]'), li = e.target.closest('[data-id]');
    if (!b || !li) return;
    const id = li.dataset.id;
    if (b.dataset.acao === 'selecionar') ctx.selecionar(id);
    if (b.dataset.acao === 'centralizar') { ctx.selecionar(id); ctx.focar(id); }
    if (b.dataset.acao === 'excluir') { const n = sim.mundo.obter(id)?.nome; sim.remover(id); if (ctx.ui.selecionado === id) ctx.selecionar(null); ctx.toast(`${n} foi excluído do universo.`); }
  });
  el.cenario.addEventListener('click', (e) => {
    const li = e.target.closest('[data-cenario]');
    if (!li || !e.target.closest('[data-acao="excluir-cenario"]')) return;
    ctx.ui.cenario = ctx.ui.cenario.filter((s) => s.id !== li.dataset.cenario);
    renderUniverso(ctx); ctx.acordar();
  });
  el.exemplo.addEventListener('click', () => {
    if (sim.escala.regiao.id !== 'ua5') ctx.definirRegiao('ua5');
    const solId = sim.inserir(sim.prepararCorpo('ana-amarela'), [0, 0, 0]);
    sim.inserir(sim.prepararCorpo('planeta-rochoso'), [1.495978707e11, 0, 0], { velocidade: { modo: 'circular', referencia: solId } });
    ctx.selecionar(solId);
  });
}
