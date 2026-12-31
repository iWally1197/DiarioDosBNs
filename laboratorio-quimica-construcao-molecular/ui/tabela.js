/* Diário dos BNs — Construção Molecular 3D: tabela periódica lateral (fonte dos átomos).
   Passar o mouse (ou o foco) mostra os dados do elemento; pressionar e arrastar leva a esfera até a bancada;
   um clique simples “pega” o átomo, que fica preso ao cursor até um clique na bancada. */
import { ELEMENTS, CATEGORIES, byZ, categoryOf } from '../quimica/dados.js?v=construcao-20261230-1';
import { corHex, classe, cargasIon, cargaAnion, estruturaMetal, eletronsValencia, RETICULOS } from '../quimica/dados.js?v=construcao-20261230-1';
import { valencia } from '../quimica/valencia.js?v=construcao-20261230-1';
import { supCarga } from '../quimica/biblioteca.js?v=construcao-20261230-1';

const fmt = (x, d = 2) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d });
const fold = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const MAIS_USADOS = ['H', 'C', 'N', 'O', 'F', 'Cl', 'Br', 'I', 'S', 'P', 'B', 'Si', 'Na', 'K', 'Mg', 'Ca', 'Al', 'Fe', 'Cu', 'Zn', 'Ag', 'Au', 'Xe'];

export function massaTexto(el) { return el.mass != null ? fmt(el.mass, 3) : `[${el.isotope.A}]`; }

/* o que o elemento costuma fazer nas ligações (texto curto para o cartão) */
export function comportamento(z) {
  const el = byZ(z), s = el.symbol, v = valencia(z), c = classe(z);
  if (el.superheavy || z >= 97) return 'Elemento sintético, produzido em quantidades mínimas: sua química quase não foi estudada.';
  if (c === 'gas-nobre' && !v) return 'Camada de valência completa: não forma ligações químicas estáveis.';
  if (s === 'Kr' || s === 'Xe') return 'Gás nobre, mas forma alguns compostos com flúor e oxigênio (ex.: XeF₂, XeF₄).';
  if (s === 'H') return 'Faz 1 ligação covalente. Com metais dos grupos 1 e 2, forma o íon hidreto (H⁻).';
  const partes = [];
  if (c === 'metal') {
    const q = cargasIon(z);
    if (q.length) partes.push(`Metal: cede elétrons e forma ${q.map((x) => s + supCarga(x)).join(' ou ')}`);
    else partes.push('Metal');
    const e = estruturaMetal(z);
    if (e) partes.push(`entre átomos de ${el.name.toLowerCase()}, ligação metálica (retículo ${RETICULOS[e.tipo].nome.replace(/ \(.*\)/, '')})`);
    if (v?.metal) partes.push(`com H, halogênios e C também faz ${v.base} ligações covalentes`);
    return partes.join('; ') + '.';
  }
  if (v) {
    partes.push(`Faz normalmente ${v.base} ${v.base === 1 ? 'ligação covalente' : 'ligações covalentes'}`);
    if (v.set && v.hiper) partes.push(`pode chegar a ${Math.max(...Object.values(v.hiper))} com átomos muito eletronegativos (camada de valência expandida)`);
    const a = cargaAnion(z);
    if (a != null) partes.push(`com metais, recebe elétrons e forma ${s}${supCarga(a)}`);
    return partes.join('; ') + '.';
  }
  return 'Não forma ligações representáveis nesta bancada.';
}

export class TabelaLateral {
  constructor(raiz, { onPressionar, onFoco, onAdicionar }) {
    this.raiz = raiz;
    this.contagem = raiz.querySelector('#cm-busca-n'); // guardada já: os painéis retráteis tiram a tabela de dentro de `raiz`
    this.onPressionar = onPressionar;
    this.onAdicionar = onAdicionar;
    this.onFoco = onFoco;
    this.grade = raiz.querySelector('#cm-tabela');
    this.info = raiz.querySelector('#cm-info-el');
    this.busca = raiz.querySelector('#cm-busca');
    this.familia = raiz.querySelector('#cm-familia');
    this.rapidos = raiz.querySelector('#cm-rapidos');
    this.montar();
  }
  montar() {
    const frag = document.createDocumentFragment();
    for (const el of ELEMENTS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cm-el';
      b.dataset.z = el.z;
      b.dataset.cat = el.category;
      b.style.gridRow = String(el.row);
      b.style.gridColumn = String(el.col);
      b.style.setProperty('--el', `#${corHex(el.z)}`);
      b.style.setProperty('--cat', categoryOf(el.category).color);
      b.setAttribute('aria-label', `${el.name}, ${el.symbol}, número atômico ${el.z}. Arraste para a bancada ou pressione Enter para pegar.`);
      b.innerHTML = `<b>${el.symbol}</b>`;
      frag.append(b);
    }
    // marcas das séries f
    for (const [row, txt] of [[6, '57–71'], [7, '89–103']]) {
      const m = document.createElement('span');
      m.className = 'cm-el-serie'; m.style.gridRow = String(row); m.style.gridColumn = '3'; m.textContent = txt; m.setAttribute('aria-hidden', 'true');
      frag.append(m);
    }
    this.grade.append(frag);
    this.rapidos.innerHTML = MAIS_USADOS.map((s) => { const el = ELEMENTS.find((e) => e.symbol === s); return `<button type="button" class="cm-el cm-el-rapido" data-z="${el.z}" style="--el:#${corHex(el.z)};--cat:${categoryOf(el.category).color}" aria-label="${el.name} (${s})"><b>${s}</b></button>`; }).join('');
    this.familia.innerHTML = '<option value="">Todas as famílias</option><option value="nao-metais">Ametais (com H) e halogênios</option>' + CATEGORIES.map((c) => `<option value="${c.key}">${c.name}</option>`).join('');
    const alvoEl = (e) => e.target.closest?.('.cm-el');
    for (const box of [this.grade, this.rapidos]) {
      box.addEventListener('pointerdown', (e) => {
        const b = alvoEl(e);
        if (!b || e.button > 0) return;
        e.preventDefault();
        this.fixo = Number(b.dataset.z);
        this.mostrar(this.fixo);
        this.onPressionar(Number(b.dataset.z), e, b);
      });
      box.addEventListener('pointerover', (e) => { const b = alvoEl(e); if (b) this.mostrar(Number(b.dataset.z)); });
      box.addEventListener('focusin', (e) => { const b = alvoEl(e); if (b) { this.fixo = Number(b.dataset.z); this.mostrar(this.fixo); } });
      // ao sair da tabela, o cartão volta ao último elemento escolhido (para o botão “Adicionar” continuar à mão)
      box.addEventListener('pointerleave', () => { if (this.fixo) this.mostrar(this.fixo); });
      box.addEventListener('keydown', (e) => {
        const b = alvoEl(e);
        if (!b) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.onPressionar(Number(b.dataset.z), null, b); return; }
        if (box !== this.grade || !e.key.startsWith('Arrow')) return;
        const el = byZ(Number(b.dataset.z));
        const r = el.row, c = el.col;
        const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
        let alvo = null;
        for (let k = 1; k < 18 && !alvo; k++) alvo = ELEMENTS.find((x) => x.row === r + d[0] * k && x.col === c + d[1] * k);
        if (alvo) { e.preventDefault(); this.grade.querySelector(`[data-z="${alvo.z}"]`).focus(); }
      });
    }
    // botão “Adicionar à bancada” do cartão do elemento (útil no celular e no teclado)
    this.info.addEventListener('click', (e) => { const b = e.target.closest('[data-adicionar]'); if (b) this.onAdicionar?.(Number(b.dataset.adicionar)); });
    this.busca.addEventListener('input', () => this.filtrar());
    this.familia.addEventListener('change', () => this.filtrar());
    this.mostrar(null);
  }
  filtrar() {
    const q = fold(this.busca.value), f = this.familia.value;
    let primeiro = null, n = 0;
    for (const b of this.grade.querySelectorAll('.cm-el')) {
      const el = byZ(Number(b.dataset.z));
      let ok = true;
      if (q) { const nm = fold(el.name), sy = el.symbol.toLowerCase(); ok = sy === q || nm.startsWith(q) || (q.length > 2 && nm.includes(q)) || String(el.z) === q; }
      if (ok && f) ok = f === 'nao-metais' ? ['ametal', 'halogenio'].includes(el.category) : el.category === f;
      b.classList.toggle('is-apagado', !ok);
      if (ok) { n++; if (!primeiro || (q && el.symbol.toLowerCase() === q)) primeiro = el; }
    }
    if ((q || f) && primeiro) this.mostrar(primeiro.z);
    if (this.contagem) this.contagem.textContent = q || f ? `${n} ${n === 1 ? 'elemento' : 'elementos'}` : '';
  }
  mostrar(z) {
    if (z == null) { this.info.innerHTML = `<p class="cm-info-vazio">${matchMedia('(hover: none)').matches ? 'Toque num elemento para pegá-lo e ver seus dados.' : 'Passe o mouse sobre um elemento para ver seus dados.'}</p>`; return; }
    const el = byZ(z), cat = categoryOf(el.category);
    const val = eletronsValencia(z);
    this.info.innerHTML = `
      <div class="cm-info-topo"><span class="cm-info-bola" style="--el:#${corHex(z)}">${el.symbol}</span>
        <div><b>${el.name}</b><small>${cat.one} · Z = ${z}</small></div></div>
      <dl class="cm-info-dados">
        <div><dt>Massa atômica</dt><dd>${massaTexto(el)} u</dd></div>
        <div><dt>Eletronegatividade</dt><dd>${el.en != null ? fmt(el.en) : '—'}</dd></div>
        <div><dt>Elétrons de valência</dt><dd>${el.superheavy ? '—' : val}</dd></div>
      </dl>
      <p class="cm-info-comp">${comportamento(z)}</p>
      ${this.onAdicionar && !el.superheavy ? `<button type="button" class="cm-pbtn is-destaque cm-info-add" data-adicionar="${z}">+ Adicionar ${el.symbol} à bancada</button>` : ''}`;
    this.onFoco?.(z);
  }
  destacar(z) { for (const caixa of [this.grade, this.rapidos]) for (const b of caixa.querySelectorAll('.cm-el')) b.classList.toggle('is-pego', Number(b.dataset.z) === z); }
}
