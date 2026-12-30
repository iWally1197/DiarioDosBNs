/* Diário dos BNs — lente divergente: peças da interface (elementos, menus suspensos, campos). Nada daqui conhece óptica. */
import { icone } from './icones.js?v=lente-20261229-1';
import { num, lerNumero } from './formato.js?v=lente-20261229-1';

/** Cria um elemento; textos entram como texto, nunca como HTML. */
export function h(tag, at = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  e.append(...filhos.flat().filter((f) => f != null && f !== false)); return e;
}
export const texto = (e, t) => { if (e.textContent !== t) e.textContent = t; };
export const V = (t) => h('var', {}, t);
/** Botão só com ícone; o nome aparece ao passar o mouse ou com o foco do teclado (data-dica). */
export const botIcone = (nome, ic, fn, { atalho = null, lado = 'baixo', ...at } = {}) => h('button', { type: 'button', class: 'ld-bi', 'aria-label': nome, 'data-dica': atalho ? `${nome}  (${atalho})` : nome, 'data-lado': lado, 'aria-keyshortcuts': atalho, onclick: fn, ...at }, icone(ic));
export const trocarIcone = (b, ic, nome) => { b.replaceChildren(icone(ic)); if (nome) { b.setAttribute('aria-label', nome); b.dataset.dica = nome; } };

/* ---------- menus suspensos ----------
   menus: [{ id, nome, itens: () => [item] }]; item: { t, dica, atalho, fn, tipo: 'check' | 'radio', on, off, href } ou null (divisor).
   Os itens são lidos do estado a cada abertura. Teclado: setas, Home, End, Enter, Esc; ← e → trocam de menu. */
export function criarMenus(menus) {
  let aberto = null;
  const barra = h('div', { class: 'ld-menus', role: 'menubar', 'aria-label': 'Menus do laboratório' });
  const caixa = h('div', { class: 'ld-menu', role: 'menu', hidden: true });
  const bots = menus.map((m, i) => h('button', { type: 'button', role: 'menuitem', class: 'ld-menu-b', id: `ld-menu-${m.id}`, 'aria-haspopup': 'menu', 'aria-expanded': 'false', tabindex: i ? '-1' : '0', onclick: () => (aberto === i ? fechar(true) : abrir(i)), onpointerenter: (e) => { if (aberto != null && aberto !== i && e.pointerType === 'mouse') abrir(i); }, onkeydown: (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); abrir(i, true); } else ladoALado(e, i); } }, m.nome));
  /* tela estreita: um só botão com os cinco menus em sequência */
  const unico = h('button', { type: 'button', class: 'ld-bi ld-menu-unico', id: 'ld-menu-unico', 'aria-label': 'Menu', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => (aberto === 'todos' ? fechar(true) : abrir('todos', false)) }, icone('menu'));
  barra.append(...bots);
  const dono = () => (aberto === 'todos' ? unico : bots[aberto]);
  const ladoALado = (e, i) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = (i + d + menus.length) % menus.length; bots.forEach((b, k) => { b.tabIndex = k === n ? 0 : -1; }); if (aberto != null) abrir(n, true); else bots[n].focus(); };
  const linha = (it) => {
    if (!it) return h('hr', { role: 'separator' });
    const at = { role: it.tipo === 'check' ? 'menuitemcheckbox' : it.tipo === 'radio' ? 'menuitemradio' : 'menuitem', tabindex: '-1', class: 'ld-item', 'aria-checked': it.tipo ? String(Boolean(it.on)) : null, 'aria-disabled': it.off ? 'true' : null };
    const dentro = [h('span', { class: 'ld-item-m' }, it.tipo && it.on ? icone('certo') : null), h('span', { class: 'ld-item-t' }, it.t, it.dica ? h('small', {}, it.dica) : null), it.atalho ? h('kbd', {}, it.atalho) : null];
    if (it.href) return h('a', { ...at, href: it.href }, dentro);
    return h('button', { ...at, type: 'button', onclick: () => { if (it.off) return; const manter = it.tipo === 'check'; it.fn(); if (manter) { const k = [...caixa.querySelectorAll('.ld-item')].indexOf(document.activeElement); montar(); caixa.querySelectorAll('.ld-item')[k]?.focus(); } else fechar(!it.focaFora); } }, dentro);
  };
  function montar() { const l = aberto === 'todos' ? menus.flatMap((m) => [h('p', { class: 'ld-menu-s', role: 'presentation' }, m.nome), ...m.itens().map(linha)]) : menus[aberto].itens().map(linha); caixa.replaceChildren(...l); caixa.setAttribute('aria-labelledby', dono().id); }
  function abrir(i, foco = false) {
    if (aberto != null) dono().setAttribute('aria-expanded', 'false'); aberto = i; montar(); caixa.hidden = false; dono().setAttribute('aria-expanded', 'true');
    const r = dono().getBoundingClientRect(), L = caixa.offsetWidth; caixa.style.left = `${Math.max(6, Math.min(r.left, innerWidth - L - 6))}px`; caixa.style.top = `${r.bottom + 4}px`; caixa.style.maxHeight = `${innerHeight - r.bottom - 12}px`; caixa.scrollTop = 0;
    if (foco) caixa.querySelector('.ld-item')?.focus();
  }
  function fechar(voltar = false) { if (aberto == null) return; const d = dono(); d.setAttribute('aria-expanded', 'false'); aberto = null; caixa.hidden = true; if (voltar) d.focus(); }
  caixa.addEventListener('keydown', (e) => {
    const l = [...caixa.querySelectorAll('.ld-item')], k = l.indexOf(document.activeElement), ir = (n) => { e.preventDefault(); l[(n + l.length) % l.length]?.focus(); };
    if (e.key === 'ArrowDown') ir(k + 1); else if (e.key === 'ArrowUp') ir(k - 1); else if (e.key === 'Home') ir(0); else if (e.key === 'End') ir(l.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(true); } else if (e.key === 'Tab') fechar(); else if (aberto !== 'todos') ladoALado(e, aberto);
  });
  document.addEventListener('pointerdown', (e) => { if (aberto != null && !caixa.contains(e.target) && !dono().contains(e.target)) fechar(); });
  addEventListener('resize', () => fechar());
  return { barra, unico, caixa, abrir: (id) => abrir(menus.findIndex((m) => m.id === id)), fechar, get aberto() { return aberto != null; } };
}

/* ---------- controles ---------- */
/** Interruptor (checkbox nativo com desenho de chave). */
export function interruptor(id, rotulo, fn, extra = null) { const i = h('input', { type: 'checkbox', role: 'switch', id, onchange: () => fn(i.checked) }); return { e: h('label', { class: 'ld-inter' }, extra, h('span', {}, rotulo), i), i }; }
export function marcar(id, rotulo, fn) { const i = h('input', { type: 'checkbox', id, onchange: () => fn(i.checked) }); return { e: h('label', { class: 'ld-check' }, i, h('span', {}, rotulo)), i }; }
/**
 * Faixa deslizante + campo numérico com unidade, sempre com o mesmo valor. mudar(valor, passo) aplica no estado;
 * ler() devolve o valor atual. A faixa anda de 0,5 em 0,5 com o mouse e de 0,1 em 0,1 com as setas.
 */
export function campoNumerico({ id, faixaId = `${id}-faixa`, rotulo, simbolo, min, max, unidade = 'cm', casas = 1, mudar, ler, fim = () => {}, normalizar = (n) => n, passoMouse = () => 0.5 }) {
  const faixa = h('input', { type: 'range', id: faixaId, min, max, step: 10 ** -casas, 'aria-label': `${rotulo}, em ${unidade}` });
  const valor = h('input', { type: 'text', id, inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', title: `De ${num(min, 0)} a ${num(max, 0)} ${unidade}` });
  const fino = 10 ** -casas; let esconde = false;
  const mostrar = () => (esconde ? '?' : num(ler(), casas));
  const lim = () => [Number(faixa.min), Number(faixa.max)];
  faixa.addEventListener('input', () => { const n = Number(faixa.value); mudar(n, Math.abs(n - ler()) < 1.5 * fino ? fino : Math.max(fino, passoMouse())); atualizar(); });
  faixa.addEventListener('change', fim);
  const aplicar = (final) => { const n = normalizar(lerNumero(valor.value)), [a, b] = lim(), ok = Number.isFinite(n) && n >= a && n <= b; if (ok || (final && Number.isFinite(n))) mudar(Math.min(b, Math.max(a, n)), fino); valor.setAttribute('aria-invalid', String(!ok && !final)); if (final) { valor.value = mostrar(); fim(); } };
  valor.addEventListener('input', () => aplicar(false)); valor.addEventListener('change', () => aplicar(true)); valor.addEventListener('blur', () => { valor.value = mostrar(); valor.setAttribute('aria-invalid', 'false'); });
  valor.addEventListener('keydown', (e) => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); const [a, b] = lim(); mudar(Math.min(b, Math.max(a, ler() + d * Math.max(fino, 0.5))), fino); valor.value = mostrar(); } else if (e.key === 'Enter') { aplicar(true); valor.select(); } });
  function atualizar({ livre = !valor.disabled, escondido = false, min: a, max: b } = {}) {
    esconde = escondido; if (a != null) { faixa.min = a; faixa.max = b; valor.title = `De ${num(a, 0)} a ${num(b, 0)} ${unidade}`; }
    faixa.value = esconde ? (lim()[0] + lim()[1]) / 2 : ler(); faixa.disabled = valor.disabled = !livre; faixa.setAttribute('aria-valuetext', esconde ? 'escondido' : `${num(ler(), casas)} ${unidade}`);
    if (document.activeElement !== valor || valor.disabled) valor.value = mostrar();
  }
  return { e: h('div', { class: 'ld-campo' }, h('label', { for: id }, rotulo, simbolo ? [' ', V(simbolo)] : null), faixa, h('span', { class: 'ld-valor' }, valor, h('span', { 'aria-hidden': 'true' }, unidade))), atualizar };
}
