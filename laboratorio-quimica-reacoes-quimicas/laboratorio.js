/* Diário dos BNs — Reações Químicas 3D: interface do laboratório.
   A química fica em ./quimica (testada no Node); o desenho, em ./render/vistas.js. Este arquivo só liga
   os dois à página: entrada de fórmulas, escolha da reação, cartões 3D, balanceamento e painéis. */
import { formatar, massaMolar } from './quimica/formula.js?v=reacoes-20261216-1';
import { reconhecer } from './quimica/substancias.js?v=reacoes-20261216-1';
import { estrutura } from './quimica/estrutura.js?v=reacoes-20261216-1';
import { CATEGORIAS, tipoPorId, reagir } from './quimica/reacoes.js?v=reacoes-20261216-1';
import { balancear, contarLados, verificar } from './quimica/balanceamento.js?v=reacoes-20261216-1';
import { explicar, ligacoesDe } from './quimica/explicacao.js?v=reacoes-20261216-1';
import { Vistas } from './render/vistas.js?v=reacoes-20261216-1';
import { byZ, categoryOf, groupText, massText } from '../laboratorio-quimica-tabela-periodica/elementos.js?v=tabela-20261211-1';
import { polaridadeLigacao } from '../laboratorio-quimica-construcao-molecular/quimica/regras.js?v=construcao-20261215-7';

export const VERSAO = 'reacoes-20261216-1';
const $ = (s) => document.querySelector(s);
const num = (x, d = 2) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const MAX_REAGENTES = 6;
const ESTADO = { s: 's', l: 'l', g: 'g', aq: 'aq' };
const ESTADO_NOME = { s: 'sólido', l: 'líquido', g: 'gás', aq: 'em solução aquosa' };
const CLASSE = { acido: 'ácido', base: 'base', sal: 'sal', oxido: 'óxido', hidrocarboneto: 'hidrocarboneto', alcool: 'álcool', simples: 'substância simples', agua: 'água', peroxido: 'peróxido', molecular: 'substância molecular' };
const TIPO_SUB = { molecular: 'Substância molecular', ionica: 'Composto iônico', metal: 'Metal', atomica: 'Substância simples (representada por um átomo)' };

/* construtor de elementos sem HTML montado com texto (tudo por textContent) */
function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) n.append(f instanceof Node ? f : document.createTextNode(String(f)));
  return n;
}
const limpar = (n) => { while (n.firstChild) n.firstChild.remove(); };

const EXEMPLOS = [
  { id: 'agua', nome: 'Formação da água', r: ['H2', 'O2'], tipo: 'sintese' },
  { id: 'amonia', nome: 'Formação da amônia (Haber–Bosch)', r: ['N2', 'H2'], tipo: 'sintese' },
  { id: 'co2', nome: 'Formação do dióxido de carbono', r: ['C', 'O2'], tipo: 'simples' },
  { id: 'nacl', nome: 'Sódio + cloro (transferência de elétrons)', r: ['Na', 'Cl2'], tipo: 'transferencia' },
  { id: 'neutralizacao', nome: 'Neutralização: HCl + NaOH', r: ['HCl', 'NaOH'], tipo: 'neutralizacao' },
  { id: 'calcario', nome: 'Decomposição térmica do calcário', r: ['CaCO3'], tipo: 'termica' },
  { id: 'eletrolise', nome: 'Eletrólise da água', r: ['H2O'], tipo: 'eletrolitica' },
  { id: 'fotolise', nome: 'Fotólise do cloreto de prata', r: ['AgCl'], tipo: 'fotolise' },
  { id: 'zinco-cobre', nome: 'Simples troca: zinco em sulfato de cobre', r: ['Zn', 'CuSO4'], tipo: 'metais' },
  { id: 'zinco-hcl', nome: 'Zinco + ácido clorídrico (libera H₂)', r: ['Zn', 'HCl'], tipo: 'hidrogenio' },
  { id: 'halogenios', nome: 'Cloro desloca bromo', r: ['Cl2', 'KBr'], tipo: 'halogenios' },
  { id: 'precipitacao', nome: 'Precipitação do cloreto de prata', r: ['AgNO3', 'NaCl'], tipo: 'precipitacao' },
  { id: 'gas', nome: 'Carbonato + ácido (libera CO₂)', r: ['Na2CO3', 'HCl'], tipo: 'gases' },
  { id: 'dupla-troca', nome: 'Dupla troca: BaCl₂ + Na₂SO₄', r: ['BaCl2', 'Na2SO4'], tipo: 'troca-ionica' },
  { id: 'redox-cobre', nome: 'Cobre + ácido nítrico diluído (redox)', r: ['Cu', 'HNO3'], tipo: 'oxirreducao' },
  { id: 'reducao', nome: 'Redução do óxido de cobre pelo H₂', r: ['CuO', 'H2'], tipo: 'reducao' },
  { id: 'metano', nome: 'Combustão completa do metano', r: ['CH4', 'O2'], tipo: 'completa' },
  { id: 'metano-inc', nome: 'Combustão incompleta do metano', r: ['CH4', 'O2'], tipo: 'incompleta' },
  { id: 'octano', nome: 'Combustão do octano (gasolina)', r: ['C8H18', 'O2'], tipo: 'completa' },
  { id: 'propano', nome: 'Combustão do propano (gás de cozinha)', r: ['C3H8', 'O2'], tipo: 'completa' }
];
const RAPIDOS = ['H2', 'O2', 'N2', 'C', 'CH4', 'H2O', 'CO2', 'HCl', 'NaOH', 'NaCl', 'CaCO3', 'Zn', 'CuSO4', 'AgNO3', 'Cl2', 'KBr'];

const S = { reagentes: [], seq: 1, editando: null, resultado: null, principal: null, coefs: [], balanceada: false, vistas: [], selecao: null };

const vistas = new Vistas({ aoEscolher: (v, sel) => escolher(v, sel) });

/* ---------- entrada de fórmulas ---------- */
const campo = $('#rq-formula'), previa = $('#rq-previa');
const AJUDA = previa.textContent;
function mostrarPrevia() {
  const t = campo.value.trim();
  limpar(previa);
  previa.className = 'rq-previa';
  campo.removeAttribute('aria-invalid');
  if (!t) { previa.textContent = AJUDA; return null; }
  const r = reconhecer(t);
  if (!r.ok) {
    previa.classList.add('rq-erro');
    campo.setAttribute('aria-invalid', 'true');
    previa.append(el('span', { text: r.erro }));
    if (r.posicao != null && t.length > 1) previa.append(el('span', { class: 'rq-pos', text: ` (posição ${r.posicao + 1}: “${t.replace(/\s+/g, '')[r.posicao] ?? ''}”)` }));
    if (r.sugestao) previa.append(' ', el('button', { type: 'button', class: 'rq-link', text: `Você quis dizer ${r.sugestao}?`, onclick: () => { campo.value = r.sugestao.replace(/[₀-₉]/g, (c) => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c)); mostrarPrevia(); campo.focus(); } }));
    return r;
  }
  if (r.sub) {
    previa.classList.add('rq-ok');
    previa.append(el('b', { text: r.formula }), ` — ${r.sub.nome} · ${num(massaMolar(r.contagem))} g/mol`);
  } else {
    previa.classList.add('rq-aviso');
    previa.append(el('b', { text: r.formula }), ` — fórmula válida (${num(massaMolar(r.contagem))} g/mol), mas fora da base de substâncias: sem modelo 3D.`);
  }
  return r;
}
campo.addEventListener('input', mostrarPrevia);
document.querySelectorAll('[data-inserir]').forEach((b) => b.addEventListener('click', () => {
  const s = campo.selectionStart ?? campo.value.length, e = campo.selectionEnd ?? s;
  campo.value = campo.value.slice(0, s) + b.dataset.inserir + campo.value.slice(e);
  campo.focus(); campo.setSelectionRange(s + 1, s + 1); mostrarPrevia();
}));
$('#rq-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const r = mostrarPrevia();
  if (!r) { previa.textContent = 'Digite uma fórmula antes de tocar em +.'; previa.classList.add('rq-erro'); campo.focus(); return; }
  if (!r.ok) { campo.focus(); return; }
  if (S.editando != null) {
    const it = S.reagentes.find((x) => x.id === S.editando);
    if (it) { it.texto = campo.value.trim(); it.r = r; }
    S.editando = null;
    $('#rq-add').textContent = '+'; $('#rq-add').setAttribute('aria-label', 'Adicionar reagente');
  } else {
    if (S.reagentes.length >= MAX_REAGENTES) { previa.textContent = `Use no máximo ${MAX_REAGENTES} reagentes.`; previa.className = 'rq-previa rq-erro'; return; }
    S.reagentes.push({ id: S.seq++, texto: campo.value.trim(), r });
  }
  campo.value = '';
  mostrarPrevia();
  reagentesMudaram();
  campo.focus();
});
function adicionarDireto(f) {
  if (S.reagentes.length >= MAX_REAGENTES) return;
  S.reagentes.push({ id: S.seq++, texto: f, r: reconhecer(f) });
  reagentesMudaram();
}
function renderLista() {
  const ul = $('#rq-lista');
  limpar(ul);
  $('#rq-vazio').hidden = S.reagentes.length > 0;
  for (const it of S.reagentes) {
    const nome = it.r.sub ? it.r.sub.nome : 'fora da base (sem 3D)';
    ul.append(el('li', { class: 'rq-item' + (S.editando === it.id ? ' rq-editando' : '') + (it.r.sub ? '' : ' rq-sem-base') },
      el('span', { class: 'rq-item-f' }, el('b', { text: it.r.formula }), el('small', { text: nome })),
      el('button', { type: 'button', class: 'rq-ic', 'aria-label': `Editar ${it.r.formula}`, title: 'Editar', text: '✎', onclick: () => { S.editando = it.id; campo.value = it.texto; $('#rq-add').textContent = '✓'; $('#rq-add').setAttribute('aria-label', `Salvar a edição de ${it.r.formula}`); mostrarPrevia(); renderLista(); campo.focus(); } }),
      el('button', { type: 'button', class: 'rq-ic', 'aria-label': `Remover ${it.r.formula}`, title: 'Remover', text: '×', onclick: () => { S.reagentes = S.reagentes.filter((x) => x !== it); if (S.editando === it.id) { S.editando = null; campo.value = ''; $('#rq-add').textContent = '+'; } reagentesMudaram(); } })));
  }
}
function reagentesMudaram() {
  renderLista();
  const tinha = Boolean(S.resultado);
  limparResultado();
  if (tinha) mostrarStatus({ classe: 'rq-st-info', titulo: 'Os reagentes mudaram', texto: 'Toque em “Iniciar reação” para ver os novos produtos.' });
  renderEquacao();
}

/* ---------- categoria e tipo ---------- */
const selCat = $('#rq-categoria'), selTipo = $('#rq-tipo');
for (const c of CATEGORIAS) selCat.append(el('option', { value: c.id, text: `${c.id}. ${c.nome}` }));
function preencherTipos() {
  limpar(selTipo);
  const c = CATEGORIAS.find((x) => x.id === selCat.value);
  selTipo.disabled = !c;
  selTipo.append(el('option', { value: '', text: c ? 'Escolha o tipo…' : 'Escolha primeiro a categoria' }));
  if (c) for (const t of c.tipos) selTipo.append(el('option', { value: t.id, text: t.nome }));
  $('#rq-tipo-desc').textContent = '';
}
selCat.addEventListener('change', () => { preencherTipos(); tipoMudou(); });
selTipo.addEventListener('change', tipoMudou);
function tipoMudou() {
  const t = tipoPorId(selTipo.value);
  $('#rq-tipo-desc').textContent = t ? t.descricao : '';
  if (S.resultado) { limparResultado(); mostrarStatus({ classe: 'rq-st-info', titulo: 'O tipo de reação mudou', texto: 'Toque em “Iniciar reação” para aplicar o novo tipo.' }); renderEquacao(); }
}
function escolherTipo(id) {
  const t = tipoPorId(id);
  selCat.value = t.categoria; preencherTipos(); selTipo.value = id;
  $('#rq-tipo-desc').textContent = t.descricao;
}

/* ---------- iniciar ---------- */
$('#rq-iniciar').addEventListener('click', iniciar);
function iniciar() {
  if (!S.reagentes.length) { mostrarStatus({ classe: 'rq-st-alerta', titulo: 'Faltam reagentes', texto: 'Adicione pelo menos um reagente.' }); campo.focus(); return; }
  if (!selTipo.value) { mostrarStatus({ classe: 'rq-st-alerta', titulo: 'Escolha a reação', texto: selCat.value ? 'Escolha o tipo específico de reação.' : 'Escolha primeiro a categoria e depois o tipo de reação.' }); (selCat.value ? selTipo : selCat).focus(); return; }
  const r = reagir(selTipo.value, S.reagentes.map((x) => x.r));
  S.resultado = r;
  S.principal = r.produtos;
  S.coefs = Array(r.reagentes.length + r.produtos.length).fill(1);
  S.balanceada = false;
  statusDoResultado(r);
  renderEquacao();
  renderCoefs();
  atualizarContagem();
  $('#rq-feedback').replaceChildren();
  renderExplicacao();
  $('#rq-info').replaceChildren(el('p', { class: 'rq-cinza', text: 'Clique num átomo, numa ligação ou numa molécula para ver as informações.' }));
}
function limparResultado() {
  S.resultado = null; S.coefs = []; S.balanceada = false;
  $('#rq-status').hidden = true;
  renderCoefs(); atualizarContagem();
  $('#rq-feedback').replaceChildren();
  $('#rq-explicacao').replaceChildren(el('p', { class: 'rq-cinza', text: 'A explicação aparece depois de “Iniciar reação”.' }));
}

/* ---------- status ---------- */
const ST = {
  conhecida: ['rq-st-ok', 'Produtos conhecidos'],
  condicional: ['rq-st-cond', 'Reação que depende de condições específicas'],
  'nao-ocorre': ['rq-st-nao', 'A reação não acontece'],
  indeterminada: ['rq-st-indet', 'Não é possível determinar os produtos com os dados disponíveis'],
  incompativel: ['rq-st-alerta', 'Reagentes incompatíveis com o tipo escolhido']
};
function mostrarStatus({ classe, titulo, texto, extra = [] }) {
  const b = $('#rq-status');
  b.className = 'rq-status ' + classe;
  b.replaceChildren(el('b', { class: 'rq-st-t', text: titulo }), texto ? el('p', { text: texto }) : null, ...extra);
  b.hidden = false;
}
function statusDoResultado(r) {
  const [classe, titulo] = ST[r.status];
  const extra = [];
  if (r.condicoes.length) extra.push(el('ul', { class: 'rq-cond' }, r.condicoes.map((c) => el('li', { text: c }))));
  for (const o of r.observacoes) extra.push(el('p', { class: 'rq-obs', text: o }));
  if (r.variantes?.length) extra.push(el('div', { class: 'rq-var' }, el('span', { text: 'Outra possibilidade:' }),
    el('button', { type: 'button', class: 'rq-chip', 'aria-pressed': 'true', text: 'Principal', onclick: (e) => trocarVariante(null, e.currentTarget) }),
    r.variantes.map((v) => el('button', { type: 'button', class: 'rq-chip', 'aria-pressed': 'false', text: v.nome, onclick: (e) => trocarVariante(v, e.currentTarget) }))));
  if (r.sugestao) extra.push(el('button', { type: 'button', class: 'rq-btn', text: `Mudar para “${tipoPorId(r.sugestao).nome}”`, onclick: () => { escolherTipo(r.sugestao); iniciar(); } }));
  const t = r.status === 'conhecida' || r.status === 'condicional' ? `${r.tipo.nome}. ${r.motivo}` : r.motivo;
  mostrarStatus({ classe, titulo, texto: t, extra });
  $('#rq-seta-cond').textContent = r.status === 'condicional' || r.condicoes.length ? 'condições' : '';
}
function trocarVariante(v, botao) {
  const r = S.resultado;
  r.produtos = v ? v.produtos : S.principal;
  botao.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === botao)));
  S.coefs = Array(r.reagentes.length + r.produtos.length).fill(1);
  S.balanceada = false;
  renderEquacao(); renderCoefs(); atualizarContagem(); $('#rq-feedback').replaceChildren(); renderExplicacao();
}

/* ---------- equação e cartões 3D ---------- */
const coefValido = (c) => Number.isInteger(c) && c >= 1;
function especies() {
  const r = S.resultado;
  if (!r) return { reag: S.reagentes.map((x) => ({ sub: x.r.sub, formula: x.r.formula, contagem: x.r.contagem, estado: x.r.sub?.estado })), prod: [] };
  return { reag: r.reagentes, prod: r.produtos };
}
function renderEquacao() {
  for (const v of S.vistas) vistas.remover(v);
  S.vistas = [];
  const { reag, prod } = especies();
  const caixa = (lista, alvo, off, papel) => {
    limpar(alvo);
    lista.forEach((x, i) => {
      if (i) alvo.append(el('span', { class: 'rq-sinal', 'aria-hidden': 'true', text: '+' }));
      alvo.append(cartao(x, off + i, papel));
    });
  };
  if (reag.length) caixa(reag, $('#rq-reagentes'), 0, 'reagente');
  else $('#rq-reagentes').replaceChildren(el('p', { class: 'rq-espera', text: 'Adicione reagentes para ver os modelos 3D.' }));
  if (prod.length) caixa(prod, $('#rq-produtos'), reag.length, 'produto');
  else $('#rq-produtos').replaceChildren(el('p', { class: 'rq-espera', text: S.resultado ? 'Sem produtos: veja o aviso acima.' : 'Os produtos aparecem aqui depois de “Iniciar reação”.' }));
  textoEquacao();
}
function cartao(x, idx, papel) {
  const n = S.resultado ? S.coefs[idx] : 1;
  const c = el('figure', { class: 'rq-cartao', dataset: { idx: String(idx), papel } });
  const badge = el('span', { class: 'rq-copias', 'aria-hidden': 'true' });
  const cab = el('figcaption', { class: 'rq-cartao-cab' }, badge, el('b', { class: 'rq-f', text: x.formula }), x.estado ? el('span', { class: 'rq-est', title: ESTADO_NOME[x.estado], text: `(${ESTADO[x.estado]})` }) : null);
  const caixa3d = el('div', { class: 'rq-vista' });
  const pe = el('div', { class: 'rq-cartao-pe' }, el('span', { class: 'rq-nome', text: x.sub ? x.sub.nome : 'Fórmula fora da base' }));
  c.append(cab, caixa3d, pe);
  if (x.sub) {
    const m = estrutura(x.sub);
    const v = vistas.registrar(caixa3d, m, { copias: coefValido(n) ? n : 1, rotulo: `Modelo 3D de ${x.sub.nome} (${x.formula})${m.centros[0] ? ', geometria ' + m.centros[0].nome.toLowerCase() : ''}. Use as setas para girar.` });
    v.meta = { x, modelo: m, idx };
    S.vistas.push(v);
    pe.append(el('button', { type: 'button', class: 'rq-link', text: 'Informações', onclick: () => escolher(v, { tipo: 'molecula', copia: 0 }) }));
  } else {
    caixa3d.classList.add('rq-sem-3d');
    caixa3d.append(el('p', { text: 'Sem estrutura 3D: a fórmula molecular não basta para saber como os átomos estão ligados (pode haver vários isômeros).' }));
  }
  marcarCopias(c, n);
  return c;
}
function marcarCopias(c, n) {
  const b = c.querySelector('.rq-copias');
  b.textContent = coefValido(n) && n > 1 ? (n > 6 ? `×${n} (6 mostradas)` : `×${n}`) : '';
}
function textoEquacao() {
  const { reag, prod } = especies();
  const p = $('#rq-eq-texto');
  if (!reag.length) { p.textContent = 'Adicione os reagentes para montar a equação.'; return; }
  const parte = (x, i) => { const c = S.resultado ? S.coefs[i] : 1; return `${coefValido(c) && c > 1 ? c + ' ' : ''}${x.formula}${x.estado ? `(${x.estado})` : ''}`; };
  const esq = reag.map((x, i) => parte(x, i)).join(' + ');
  const dir = prod.length ? prod.map((x, i) => parte(x, reag.length + i)).join(' + ') : '?';
  p.textContent = `${esq} → ${dir}`;
  p.classList.toggle('rq-bal-ok', S.balanceada);
}

/* ---------- balanceamento ---------- */
function renderCoefs() {
  const box = $('#rq-coefs');
  limpar(box);
  const r = S.resultado, ativo = Boolean(r && r.produtos.length);
  for (const id of ['#rq-verificar', '#rq-balancear', '#rq-zerar']) $(id).disabled = !ativo;
  if (!ativo) { box.append(el('p', { class: 'rq-cinza', text: r ? 'Sem produtos, não há equação para balancear.' : 'Os coeficientes aparecem depois de “Iniciar reação”.' })); return; }
  const todos = [...r.reagentes, ...r.produtos];
  todos.forEach((x, i) => {
    if (i === r.reagentes.length) box.append(el('span', { class: 'rq-seta-txt', 'aria-hidden': 'true', text: '→' }));
    else if (i) box.append(el('span', { class: 'rq-sinal', 'aria-hidden': 'true', text: '+' }));
    const inp = el('input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', value: String(S.coefs[i]), class: 'rq-coef', 'aria-label': `Coeficiente de ${x.formula}`, dataset: { idx: String(i) } });
    inp.addEventListener('input', () => {
      const v = inp.value.trim() === '' ? NaN : Number(inp.value);
      S.coefs[i] = v;
      S.balanceada = false;
      inp.classList.toggle('rq-invalido', !coefValido(v));
      const v3d = S.vistas.find((w) => w.meta.idx === i);
      if (v3d && coefValido(v)) vistas.definirCopias(v3d, v);
      const c = document.querySelector(`.rq-cartao[data-idx="${i}"]`);
      if (c) marcarCopias(c, v);
      atualizarContagem(); textoEquacao(); renderExplicacao();
      $('#rq-feedback').replaceChildren();
    });
    box.append(el('label', { class: 'rq-coef-par' }, inp, el('span', { class: 'rq-f', text: x.formula })));
  });
}
function definirCoefs(cs) {
  S.coefs = [...cs];
  document.querySelectorAll('.rq-coef').forEach((inp) => { inp.value = String(cs[+inp.dataset.idx]); inp.classList.remove('rq-invalido'); });
  S.vistas.forEach((v) => vistas.definirCopias(v, cs[v.meta.idx]));
  document.querySelectorAll('.rq-cartao').forEach((c) => marcarCopias(c, cs[+c.dataset.idx]));
  atualizarContagem(); textoEquacao();
}
const contagens = () => ({ R: S.resultado.reagentes.map((x) => x.contagem), P: S.resultado.produtos.map((x) => x.contagem) });
function tabelaAtomos(linhas, alvo) {
  const tb = alvo.querySelector('tbody');
  limpar(tb);
  for (const l of linhas) tb.append(el('tr', { class: l.ok ? 'rq-ok' : 'rq-dif' }, el('th', { scope: 'row', text: `${l.el} (${l.nome})` }), el('td', { text: String(l.r) }), el('td', { text: String(l.p) }), el('td', { class: 'rq-sit', text: l.ok ? '✓ balanceado' : '✗ diferente' })));
}
function atualizarContagem() {
  const t = $('#rq-atomos');
  const r = S.resultado;
  if (!r || !r.produtos.length) { limpar(t.querySelector('tbody')); t.querySelector('tbody').append(el('tr', {}, el('td', { colspan: '4', class: 'rq-cinza', text: 'Inicie uma reação para comparar.' }))); return; }
  if (!S.coefs.every(coefValido)) { limpar(t.querySelector('tbody')); t.querySelector('tbody').append(el('tr', {}, el('td', { colspan: '4', class: 'rq-erro', text: 'Use coeficientes inteiros maiores que zero para contar os átomos.' }))); return; }
  const { R, P } = contagens();
  tabelaAtomos(contarLados(R, P, S.coefs), t);
}
$('#rq-verificar').addEventListener('click', () => {
  const r = S.resultado;
  const { R, P } = contagens();
  const res = verificar(R, P, S.coefs.map((c) => (Number.isFinite(c) ? c : 0)), [...r.reagentes, ...r.produtos].map((x) => x.formula));
  const fb = $('#rq-feedback');
  fb.className = 'rq-feedback';
  if (res.erro) { fb.classList.add('rq-fb-erro'); fb.replaceChildren(el('p', { text: res.erro })); return; }
  if (res.ok) {
    S.balanceada = !res.simplificavel;
    fb.classList.add('rq-fb-ok');
    fb.replaceChildren(el('b', { text: res.simplificavel ? 'Balanceada, mas dá para simplificar.' : 'Parabéns, a equação está balanceada!' }),
      el('p', { text: `Cada elemento tem o mesmo número de átomos dos dois lados: ${res.linhas.map((l) => `${l.el} ${l.r} = ${l.p}`).join(', ')}. Assim a massa se conserva (lei de Lavoisier).` }),
      res.simplificavel ? el('p', { text: `Todos os coeficientes podem ser divididos por ${res.simplificavel}: o costume é usar os menores inteiros possíveis.` }) : null);
    textoEquacao(); renderExplicacao();
    return;
  }
  fb.classList.add('rq-fb-dica');
  fb.replaceChildren(el('b', { text: 'Ainda não. Algumas dicas:' }), el('ul', {}, res.dicas.map((d) => el('li', { text: d }))), el('p', { class: 'rq-cinza', text: 'Tente de novo quantas vezes quiser.' }));
});
$('#rq-balancear').addEventListener('click', () => {
  const { R, P } = contagens();
  const b = balancear(R, P);
  const fb = $('#rq-feedback');
  fb.className = 'rq-feedback';
  if (!b.ok) { fb.classList.add('rq-fb-erro'); fb.replaceChildren(el('b', { text: 'Não foi possível balancear.' }), el('p', { text: b.motivo })); return; }
  const antes = S.coefs.every(coefValido) ? contarLados(R, P, S.coefs) : null;
  definirCoefs(b.coefs);
  S.balanceada = true;
  textoEquacao(); renderExplicacao();
  const tAntes = antes ? el('table', { class: 'rq-atomos rq-mini' }, el('caption', { text: 'Antes do balanceamento' }), el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Elemento' }), el('th', { scope: 'col', text: 'Reagentes' }), el('th', { scope: 'col', text: 'Produtos' }), el('th', { scope: 'col', text: 'Situação' }))), el('tbody')) : null;
  if (tAntes) tabelaAtomos(antes, tAntes);
  fb.classList.add('rq-fb-ok');
  fb.replaceChildren(el('b', { text: 'Equação balanceada automaticamente.' }), el('p', { class: 'rq-eq-final', text: $('#rq-eq-texto').textContent }),
    el('details', { open: true }, el('summary', { text: 'Como o balanceamento foi feito' }), el('ol', {}, b.passos.map((p) => el('li', { text: p })))),
    tAntes, el('p', { class: 'rq-cinza', text: 'A tabela ao lado mostra a contagem depois do balanceamento. Os modelos 3D agora aparecem na quantidade de cada coeficiente; a estrutura de cada molécula não muda.' }));
});
$('#rq-zerar').addEventListener('click', () => { definirCoefs(S.coefs.map(() => 1)); S.balanceada = false; textoEquacao(); renderExplicacao(); $('#rq-feedback').replaceChildren(); });

/* ---------- explicação ---------- */
function renderExplicacao() {
  const box = $('#rq-explicacao');
  const r = S.resultado;
  if (!r) return;
  if (!r.produtos.length) { box.replaceChildren(el('h3', { text: ST[r.status][1] }), el('p', { text: r.motivo })); return; }
  const e = explicar(r, S.balanceada ? S.coefs : null);
  box.replaceChildren(el('h3', { class: 'rq-exp-t', text: e.titulo }), el('p', { class: 'rq-exp-class', text: e.classificacao }), ...e.secoes.map((s) => el('section', { class: 'rq-exp-sec' }, el('h4', { text: s.titulo }), el('p', { text: s.texto }))));
}

/* ---------- informações científicas ---------- */
const linha = (k, v) => el('div', { class: 'rq-kv' }, el('dt', { text: k }), el('dd', { text: v }));
function escolher(v, sel) {
  vistas.selecionar(v, sel);
  mostrarAba('info');
  const box = $('#rq-info');
  const { x, modelo: m } = v.meta;
  const sub = x.sub;
  if (sel.tipo === 'atomo') {
    const a = m.atomos[sel.i], e = byZ(a.z);
    const ligs = m.ligacoes.filter((l) => l.a === sel.i || l.b === sel.i);
    const cov = ligs.filter((l) => l.tipo === 'covalente');
    const ion = m.ions?.[a.ion];
    const part = [];
    if (sub.tipo === 'metal') part.push('Representa o metal: no sólido, cada átomo cede elétrons a um “mar de elétrons” compartilhado (ligação metálica).');
    else if (ion && ion.atomos.length === 1) part.push(`Está como ${ion.nome} (${ion.formula}): ${a.carga > 0 ? `perdeu ${a.carga}` : `ganhou ${-a.carga}`} ${Math.abs(a.carga) === 1 ? 'elétron' : 'elétrons'} e fica com ${a.z - a.carga} elétrons.`);
    if (cov.length) part.push(`Faz ${cov.length} ${cov.length === 1 ? 'ligação covalente' : 'ligações covalentes'} (${cov.map((l) => { const o = m.atomos[l.a === sel.i ? l.b : l.a]; return `${['', 'simples', 'dupla', 'tripla'][l.ordem]} com ${o.s}`; }).join(', ')}).`);
    if (ion && ion.atomos.length > 1) part.push(`Faz parte do ${ion.nome} (${ion.formula}).`);
    const pares = m.pares.filter((p) => p.a === sel.i && p.tipo === 'par').length;
    if (pares) part.push(`Tem ${pares} ${pares === 1 ? 'par isolado' : 'pares isolados'} de elétrons.`);
    const c = m.centros.find((q) => q.i === sel.i);
    if (c) part.push(`Geometria em volta dele: ${c.nome.toLowerCase()} (${c.angulos.map((g) => num(g, 1) + '°').join(', ')}).`);
    box.replaceChildren(el('h3', { text: `${e.name} (${e.symbol})` }), el('p', { class: 'rq-cinza', text: `Átomo de ${sub.nome.toLowerCase()} (${x.formula})` }),
      el('dl', { class: 'rq-dl' }, linha('Símbolo', e.symbol), linha('Número atômico (Z)', String(e.z)), linha('Massa atômica', `${massText(e)} u`),
        linha('Elétrons no átomo neutro', `${e.z}${a.carga && ion?.atomos.length === 1 ? ` (neste íon: ${e.z - a.carga})` : ''}`),
        linha('Posição na tabela periódica', `${e.period}º período · ${groupText(e)} · ${categoryOf(e.category).one}`),
        a.nox != null ? linha('Número de oxidação aqui', (a.nox > 0 ? '+' : '') + a.nox) : null),
      el('h4', { text: 'Participação na substância' }), el('p', { text: part.join(' ') || 'Átomo isolado.' }));
    return;
  }
  if (sel.tipo === 'ligacao') {
    const l = m.ligacoes[sel.i], A = m.atomos[l.a], B = m.atomos[l.b];
    const d = Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1], A.p[2] - B.p[2]);
    const pol = polaridadeLigacao(A.z, B.z, 'covalente');
    const ordem = ['', 'simples', 'dupla', 'tripla'][l.ordem];
    box.replaceChildren(el('h3', { text: `Ligação ${A.s}${['', '–', '=', '≡'][l.ordem]}${B.s}` }), el('p', { class: 'rq-cinza', text: `Em ${sub.nome.toLowerCase()} (${x.formula})` }),
      el('dl', { class: 'rq-dl' }, linha('Átomos', `${byZ(A.z).name} e ${byZ(B.z).name}`), linha('Tipo', `covalente ${ordem}`), linha('Ordem de ligação', String(l.ordem)),
        linha('Distância aproximada', `${num(d, 2)} Å (${Math.round(d * 100)} pm)`), linha('Polaridade', pol.texto)),
      el('h4', { text: 'Natureza da ligação' }), el('p', { text: `Os dois núcleos compartilham ${l.ordem === 1 ? 'um par' : `${l.ordem} pares`} de elétrons${l.ordem > 1 ? ' (uma ligação σ e ' + (l.ordem - 1) + (l.ordem === 2 ? ' ligação π' : ' ligações π') + ')' : ' (ligação σ)'}. Quanto maior a ordem, mais curta e mais forte a ligação.` }));
    return;
  }
  // molécula ou unidade de fórmula
  const cont = [...x.contagem].map(([s, n]) => `${s}: ${n}`).join(' · ');
  const itens = [linha('Fórmula', x.formula), linha('Tipo', TIPO_SUB[sub.tipo]), linha('Classe', CLASSE[sub.classe] || sub.classe), linha('Massa molar', `${num(massaMolar(x.contagem))} g/mol`),
    linha('Estado a 25 °C e 1 atm', ESTADO_NOME[sub.estado] || sub.estado), linha('Átomos de cada elemento', cont)];
  if (m.centros.length) itens.push(linha('Geometria molecular', m.centros.map((c) => `${m.atomos[c.i].s}${m.ions ? ` (${m.ions[m.atomos[c.i].ion].formula})` : ''}: ${c.nome.toLowerCase()} — ${c.angulos.length ? c.angulos.map((g) => num(g, 1) + '°').join(', ') : ''}`).join('; ')));
  else if (sub.tipo === 'molecular') itens.push(linha('Geometria molecular', m.atomos.length === 2 ? 'Linear (dois átomos)' : 'Linear'));
  if (m.polar) itens.push(linha('Polaridade', `${m.polar.titulo}. ${m.polar.texto}`));
  else if (sub.tipo === 'ionica') itens.push(linha('Polaridade', 'Não se aplica: é um composto iônico (íons com cargas opostas).'));
  const ligs = ligacoesDe(sub);
  if (ligs.length) itens.push(linha('Tipos de ligações', ligs.map((l) => `${l.rotulo} (${l.tipo === 'ionica' ? 'iônica' : l.tipo === 'metalica' ? 'metálica' : ['', 'covalente simples', 'covalente dupla', 'covalente tripla'][l.ordem]})`).join(', ')));
  if (m.ions) itens.push(linha('Íons', m.ions.map((i) => i.formula).filter((f, k, a) => a.indexOf(f) === k).join(' e ') + ` (proporção ${sub.nc}:${sub.na})`));
  const notas = [];
  if (sub.nota || m.nota) notas.push(sub.nota || m.nota);
  if (m.ions?.some((i) => i.ressonancia)) notas.push(`Ressonância: no ${m.ions.find((i) => i.ressonancia).nome}, as ligações reais são todas iguais (intermediárias); o modelo mostra uma das estruturas de Lewis${m.ions.find((i) => i.ressonancia).ang ? `. Ângulo medido: ${num(m.ions.find((i) => i.ressonancia).ang, 1)}°` : ''}.`);
  if (sub.ang) notas.push(`Ângulo de ligação medido experimentalmente: ${num(sub.ang, 1)}°.`);
  if (sub.apelido) notas.push(`Também chamado de ${sub.apelido}.`);
  if (sub.acido) notas.push(`Ácido ${sub.acido.forca}${sub.acido.nH ? `, com ${sub.acido.nH} ${sub.acido.nH === 1 ? 'hidrogênio ionizável' : 'hidrogênios ionizáveis'}` : ''}.`);
  box.replaceChildren(el('h3', { text: sub.nome }), el('dl', { class: 'rq-dl' }, itens), ...notas.map((n) => el('p', { class: 'rq-nota', text: n })));
}

/* ---------- abas ---------- */
const abas = [['info', $('#rq-aba-info'), $('#rq-info')], ['exp', $('#rq-aba-exp'), $('#rq-explicacao')]];
function mostrarAba(id) { for (const [k, b, p] of abas) { const on = k === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; p.hidden = !on; } }
abas.forEach(([k, b], i) => {
  b.addEventListener('click', () => mostrarAba(k));
  b.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const o = abas[(i + (e.key === 'ArrowRight' ? 1 : abas.length - 1)) % abas.length]; mostrarAba(o[0]); o[1].focus(); e.preventDefault(); } });
});

/* ---------- opções de exibição, exemplos e atalhos ---------- */
$('#rq-op-simbolos').addEventListener('change', (e) => vistas.opcao('simbolos', e.target.checked));
$('#rq-op-pares').addEventListener('change', (e) => vistas.opcao('pares', e.target.checked));
const selEx = $('#rq-exemplos');
for (const x of EXEMPLOS) selEx.append(el('option', { value: x.id, text: x.nome }));
function carregar(reag, tipo, iniciarJa = true) {
  S.reagentes = reag.map((f) => ({ id: S.seq++, texto: f, r: reconhecer(f) }));
  S.editando = null;
  renderLista();
  limparResultado();
  if (tipo && tipoPorId(tipo)) escolherTipo(tipo);
  renderEquacao();
  if (iniciarJa && tipo) iniciar();
}
selEx.addEventListener('change', () => { const x = EXEMPLOS.find((e) => e.id === selEx.value); if (x) carregar(x.r, x.tipo); });
const rap = $('#rq-rapidos');
rap.append(el('span', { class: 'rq-cinza', text: 'Toque para adicionar:' }));
for (const f of RAPIDOS) rap.append(el('button', { type: 'button', class: 'rq-chip', text: formatar(f), 'aria-label': `Adicionar ${formatar(f)}`, onclick: () => adicionarDireto(f) }));

/* parâmetros: ?exemplo=agua · ?r=H2,O2&tipo=sintese · ?aba=balanceamento */
const q = new URLSearchParams(location.search);
const ex = EXEMPLOS.find((e) => e.id === q.get('exemplo'));
if (ex) { selEx.value = ex.id; carregar(ex.r, ex.tipo); }
else if (q.get('r')) carregar(q.get('r').split(',').map((s) => s.trim()).filter(Boolean).slice(0, MAX_REAGENTES), q.get('tipo'));
else { renderLista(); renderEquacao(); }
if (q.get('aba') === 'balanceamento') requestAnimationFrame(() => $('#rq-balanceamento').scrollIntoView({ block: 'start' }));

/* API mínima para testes e para o tutorial */
globalThis.__reacoesBNs = { S, vistas, carregar, iniciar, VERSAO };
