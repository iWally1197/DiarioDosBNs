/* Diário dos BNs — painel do corpo selecionado: nome, propriedades físicas, edição validada e ferramentas
   (mover, duplicar, excluir, velocidade, centralizar). */

import { K } from '../fisica/constantes.js';
import { CATALOGO, propriedades, validarCorpo } from '../fisica/corpos.js';
import { raiosKerrSI } from '../fisica/kerr.js';
import { textoMassa, textoDistancia, textoDuracao } from '../nucleo/escala.js';
import { num, esc } from './formatos.js';

const EM_SOL = ['estrela', 'ana-branca', 'estrela-neutrons', 'buraco-negro'];

/** Unidades de exibição/edição conforme a classe do corpo. */
function unidades(c) {
  const sol = EM_SOL.includes(c.classe);
  return {
    massa: sol ? { nome: 'M☉', f: K.M_sol } : { nome: 'M⊕', f: K.M_terra },
    raio: c.classe === 'estrela' ? { nome: 'R☉', f: K.R_sol } : { nome: 'km', f: 1e3 }
  };
}

export function renderPropriedades(ctx) {
  const { el, sim, ui } = ctx;
  const c = ui.selecionado ? sim.mundo.obter(ui.selecionado) : null;
  if (!c) {
    el.propriedades.innerHTML = `<h2 class="rg-painel-titulo">Propriedades</h2>
      <p class="rg-dica">Clique ou toque num corpo para ver e mudar suas propriedades. Segure e arraste um corpo para movê-lo: a simulação pausa enquanto ele está fora do lugar.</p>`;
    return;
  }
  const u = unidades(c), p = propriedades(c), bn = c.classe === 'buraco-negro';
  const linhas = [
    ['Massa', `${textoMassa(c.m)}`],
    [bn ? 'Horizonte de eventos (raio)' : 'Raio', textoDistancia(c.R)],
    ['Raio de Schwarzschild 2GM/c²', textoDistancia(p.raioSchwarzschild)],
    ['Compacidade GM/(Rc²)', num(p.compacidade, 3)]
  ];
  if (p.densidade) linhas.push(['Densidade média', `${num(p.densidade, 3)} kg/m³`]);
  if (p.luminosidade) linhas.push(['Luminosidade (4πR²σT⁴)', `${num(p.luminosidadeSolar, 3)} L☉`]);
  if (c.T && !bn) linhas.push([c.classe === 'estrela' || c.classe === 'ana-branca' ? 'Temperatura da superfície' : 'Temperatura (ilustrativa)', `${num(c.T, 4)} K`]);
  if (bn) {
    const r = raiosKerrSI(c.m, c.chi || 0);
    linhas.push(['Spin χ = cJ/(GM²)', num(c.chi || 0, 3)], ['Ergosfera no equador', textoDistancia(r.ergosferaEquador)],
      ['Órbita estável mais interna (prógrada)', textoDistancia(r.iscoProgrado)], ['Órbita de fótons (prógrada)', textoDistancia(r.fotonProgrado)]);
  }
  if (c.rotacao && !bn) linhas.push(['Período de rotação', textoDuracao(c.rotacao)]);
  linhas.push(['Velocidade', `${num(Math.hypot(...c.v) / 1e3, 4)} km/s`]);
  const avisos = validarCorpo(c);
  el.propriedades.innerHTML = `<div class="rg-prop">
    <h2 class="rg-painel-titulo">Corpo selecionado</h2>
    <h3>${esc(c.nome)}</h3><p class="rg-tipo">${esc(CATALOGO[c.tipo].nome)} · <span title="${esc(CATALOGO[c.tipo].fonte)}">valores típicos: ${esc(CATALOGO[c.tipo].fonte)}</span></p>
    <table class="rg-tabela"><tbody data-linhas></tbody></table>
    <ul class="rg-avisos" data-avisos hidden></ul>
    <div class="rg-botoes">
      <button type="button" class="rg-btn" data-ferr="mover">Mover</button>
      <button type="button" class="rg-btn" data-ferr="duplicar">Duplicar</button>
      <button type="button" class="rg-btn" data-ferr="centralizar">Centralizar câmera</button>
      <button type="button" class="rg-btn rg-btn-perigo" data-ferr="excluir">Excluir</button>
    </div>
    <details class="rg-opcoes" data-editar>
      <summary>Editar propriedades e velocidade</summary>
      <form class="rg-editar" data-sem-envio>
        <label class="rg-campo">Nome <input type="text" name="nome" value="${esc(c.nome)}" maxlength="40"></label>
        <label class="rg-campo">Massa (${esc(u.massa.nome)}) <input type="number" name="m" step="any" min="0" value="${Number((c.m / u.massa.f).toPrecision(6))}"></label>
        <label class="rg-campo" data-campo="R">Raio (${esc(u.raio.nome)}) <input type="number" name="R" step="any" min="0" value="${Number(((c.R || 0) / u.raio.f).toPrecision(6))}"></label>
        <label class="rg-campo" data-campo="T">Temperatura (K) <input type="number" name="T" step="any" min="1" value="${Number((c.T || 0).toPrecision(6))}"></label>
        <label class="rg-campo" data-campo="chi">Spin χ (0 a 0,998) <input type="number" name="chi" step="0.01" min="0" max="0.998" value="${Number(c.chi || 0)}"></label>
        <label class="rg-campo" data-campo="rotacao">Período de rotação (horas) <input type="number" name="rotacao" step="any" min="0" value="${Number(((c.rotacao || 0) / 3600).toPrecision(6))}"></label>
        <div class="rg-linha3">
          <label>v<sub>x</sub> <input type="number" step="any" name="vx" value="${Number((c.v[0] / 1e3).toPrecision(6))}"></label>
          <label>v<sub>y</sub> <input type="number" step="any" name="vy" value="${Number((c.v[1] / 1e3).toPrecision(6))}"></label>
          <label>v<sub>z</sub> <input type="number" step="any" name="vz" value="${Number((c.v[2] / 1e3).toPrecision(6))}"></label>
          <span class="rg-unidade">km/s</span>
        </div>
        <button type="button" class="rg-link" data-ferr="circular">Usar velocidade de órbita circular em torno do corpo dominante</button>
        <p class="rg-aviso" data-msg role="status"></p>
        <button type="submit" class="rg-btn rg-btn-primario">Aplicar mudanças</button>
      </form>
    </details>
  </div>`;
  // Linhas, avisos e campos que dependem do tipo de corpo entram pelo DOM (texto puro, sem HTML montado).
  const raiz = el.propriedades;
  const corpoTabela = raiz.querySelector('[data-linhas]');
  for (const [a, b] of linhas) {
    const tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td');
    th.scope = 'row'; th.textContent = a; td.textContent = b;
    tr.append(th, td); corpoTabela.append(tr);
  }
  const listaAvisos = raiz.querySelector('[data-avisos]');
  listaAvisos.hidden = !avisos.length;
  for (const a of avisos) {
    const li = document.createElement('li');
    if (a.nivel === 'aviso') li.className = 'is-aviso';
    li.textContent = a.texto; listaAvisos.append(li);
  }
  const semCampo = { R: bn || c.classe === 'ana-branca', T: bn, chi: !bn || c.tipo === 'bn-schwarzschild', rotacao: bn };
  for (const [campo, remover] of Object.entries(semCampo)) if (remover) raiz.querySelector(`[data-campo="${campo}"]`)?.remove();
  raiz.querySelector('[data-editar]').open = Boolean(ui.editando);
}

export function ligarPropriedades(ctx) {
  const { el, sim } = ctx;
  el.propriedades.addEventListener('toggle', (e) => { if (e.target.matches('[data-editar]')) ctx.ui.editando = e.target.open; }, true);
  el.propriedades.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ferr]'), id = ctx.ui.selecionado;
    if (!b || !id) return;
    const f = b.dataset.ferr;
    try {
      if (f === 'mover') ctx.comecarMoverPorBotao(id);
      if (f === 'duplicar') { const n = sim.duplicar(id); ctx.selecionar(n); ctx.toast('Cópia criada ao lado, com a mesma velocidade.', 'ok'); }
      if (f === 'centralizar') ctx.focar(id);
      if (f === 'excluir') { const n = sim.mundo.obter(id)?.nome; sim.remover(id); ctx.selecionar(null); ctx.toast(`${n} foi excluído do universo.`); }
      if (f === 'circular') {
        const c = sim.mundo.obter(id), outros = sim.mundo.lista().filter((o) => o.id !== id);
        if (!outros.length) throw new RangeError('Não há outro corpo para orbitar.');
        const ref = outros.reduce((a, o) => (o.m / dist2(o, c) > a.m / dist2(a, c) ? o : a));
        const v = sim.velocidadeInicial(c.x, { modo: 'circular', referencia: ref.id });
        const form = el.propriedades.querySelector('form');
        ['vx', 'vy', 'vz'].forEach((k, i) => { form[k].value = +(v[i] / 1e3).toPrecision(6); });
        form.querySelector('[data-msg]').textContent = `Velocidade de órbita circular newtoniana em torno de ${ref.nome}. Clique em Aplicar.`;
      }
    } catch (erro) { ctx.toast(erro.message, 'erro'); }
  });
  el.propriedades.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = ctx.ui.selecionado, c = sim.mundo.obter(id), form = e.target, msg = form.querySelector('[data-msg]');
    if (!c) return;
    const u = unidades(c), val = (n) => (form[n] ? Number.parseFloat(form[n].value) : undefined);
    const mud = { nome: form.nome.value.trim() || c.nome, m: val('m') * u.massa.f };
    if (form.R) mud.R = val('R') * u.raio.f;
    if (form.T) mud.T = val('T');
    if (form.chi) mud.chi = Math.min(0.998, Math.max(0, val('chi')));
    if (form.rotacao) mud.rotacao = val('rotacao') * 3600;
    mud.v = ['vx', 'vy', 'vz'].map((k) => (Number.parseFloat(form[k].value) || 0) * 1e3);
    try {
      if (!Object.values(mud).flat().every((x) => typeof x === 'string' || Number.isFinite(x))) throw new RangeError('Preencha todos os campos com números.');
      sim.editar(id, mud);
      ctx.toast(`${mud.nome}: propriedades atualizadas.`, 'ok');
      ctx.refrescar();
    } catch (erro) { msg.textContent = erro.message; }
  });
}
const dist2 = (a, b) => Math.max(1, (a.x[0] - b.x[0]) ** 2 + (a.x[1] - b.x[1]) ** 2 + (a.x[2] - b.x[2]) ** 2);
