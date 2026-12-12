/* Diário dos BNs — painel CONSTRUTOR DO UNIVERSO: catálogo por categoria, opções de inserção e inserção por coordenadas. */

import { CATALOGO, CATEGORIAS } from '../fisica/corpos.js';
import { K } from '../fisica/constantes.js';
import { textoMassa } from '../nucleo/escala.js';
import { esc } from './formatos.js';
import { corCss } from '../cena/aparencia.js';

/** Desenho de reserva (CSS) de uma miniatura: nunca um quadrado preto, mesmo sem WebGL. */
function reserva(span, tipo) {
  if (!span) return;
  const c = CATALOGO[tipo];
  span.style.borderRadius = '50%';
  if (c?.cenario) { span.style.background = 'radial-gradient(circle, rgba(190,170,255,.75), rgba(90,120,220,.25) 55%, transparent 72%)'; return; }
  if (c?.classe === 'buraco-negro') { span.style.background = 'radial-gradient(circle, #000 0 26%, #fff3d6 30%, #ffb35c 38%, rgba(190,70,20,.55) 60%, transparent 72%)'; return; }
  const cor = corCss({ ...c, tipo });
  const brilha = c && ['estrela', 'ana-branca', 'estrela-neutrons'].includes(c.classe);
  span.style.background = brilha
    ? `radial-gradient(circle, #fff 0 12%, ${cor} 40%, transparent 72%)`
    : `radial-gradient(circle at 35% 32%, #ffffffaa 0 4%, ${cor} 22%, #10141c 66%, transparent 68%)`;
}

export function montarCatalogo(ctx) {
  const { el } = ctx;
  let categoria = 'estrelas';
  const desenhar = () => {
    el.categorias.innerHTML = Object.entries(CATEGORIAS).map(([id, nome]) =>
      `<button type="button" role="tab" aria-selected="${esc(id === categoria)}" data-categoria="${esc(id)}">${esc(nome)}</button>`).join('');
    el.catalogo.innerHTML = Object.entries(CATALOGO).filter(([, c]) => c.categoria === categoria).map(([tipo, c]) => {
      const massa = c.cenario ? 'cenário' : textoMassa(c.m);
      return `<li><button type="button" class="${esc(ctx.ui.pego === tipo ? 'rg-item is-pego' : 'rg-item')}" data-tipo="${esc(tipo)}"
        aria-label="${esc(c.nome)}, ${esc(massa)}. Arraste até o espaço, ou pressione Enter para inserir num lugar livre."
        title="${esc(c.fonte)}"><span class="rg-ponto" style="width:64px;height:64px" data-miniatura></span>
        <b>${esc(c.nome)}</b><small>${esc(massa)}</small></button></li>`;
    }).join('');
    // miniaturas (imagens geradas no próprio navegador) entram pelo DOM, não pelo HTML montado
    for (const b of el.catalogo.querySelectorAll('[data-tipo]')) {
      const lugar = b.querySelector('[data-miniatura]');
      reserva(lugar, b.dataset.tipo); // desenho em CSS até (e se) a imagem existir
      const src = ctx.miniaturas.get(b.dataset.tipo);
      if (!src) continue;
      const img = new Image(64, 64); img.alt = ''; img.decoding = 'async';
      img.addEventListener('load', () => { if (img.naturalWidth > 0 && lugar.isConnected) lugar.replaceWith(img); }, { once: true });
      img.addEventListener('error', () => ctx.miniaturas.delete(b.dataset.tipo), { once: true }); // fica a reserva
      img.src = src;
      if (img.complete && img.naturalWidth > 0) lugar.replaceWith(img); // já decodificada: troca sem piscar
    }
  };
  el.categorias.addEventListener('click', (e) => {
    const b = e.target.closest('[data-categoria]');
    if (b) { categoria = b.dataset.categoria; desenhar(); }
  });
  el.categorias.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const ids = Object.keys(CATEGORIAS), i = ids.indexOf(categoria);
    categoria = ids[(i + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
    desenhar();
    el.categorias.querySelector('[aria-selected="true"]')?.focus();
  });
  desenhar();
  // durante um arraste o catálogo não é redesenhado: só a marca do corpo "pego" muda
  const marcar = () => el.catalogo.querySelectorAll('.rg-item').forEach((b) => b.classList.toggle('is-pego', ctx.ui.pego === b.dataset.tipo));
  return { desenhar, marcar };
}

/** Lê as opções de inserção do painel (velocidades em m/s). */
export function opcoesInsercao(ctx) {
  const { el } = ctx;
  const modo = el.velModo.value;
  const kms = (v) => (Number.parseFloat(v) || 0) * 1e3;
  return {
    velocidade: {
      modo, referencia: el.velRef.value || 'fundo',
      componentes: [...el.velComp.querySelectorAll('input')].map((i) => kms(i.value)),
      radial: kms(el.velRadial.value), tangencial: kms(el.velTang.value)
    },
    iniciar: ctx.lab.querySelector('input[name="rg-iniciar"]:checked')?.value || 'imediato'
  };
}

/** Preenche a lista de referenciais (fundo, centro de massa, dominante e cada corpo). */
export function atualizarReferencias(ctx) {
  const { el, sim } = ctx, atual = el.velRef.value;
  const corpos = sim.mundo.lista();
  el.velRef.innerHTML = [
    '<option value="dominante">Corpo que mais atrai o ponto</option>',
    '<option value="fundo">Estrelas distantes (fundo)</option>',
    '<option value="cm">Centro de massa do sistema</option>',
    ...corpos.map((c) => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`)
  ].join('');
  const escolhido = ctx.ui.refEscolhida && [...el.velRef.options].some((o) => o.value === atual);
  el.velRef.value = escolhido ? atual : (corpos.length ? 'dominante' : 'fundo');
}

export function ligarOpcoes(ctx) {
  const { el, lab } = ctx;
  const mostrarVel = () => {
    el.velComp.hidden = el.velModo.value !== 'componentes';
    el.velRt.hidden = el.velModo.value !== 'radialTangencial';
  };
  el.velModo.addEventListener('change', mostrarVel); mostrarVel();
  el.velRef.addEventListener('change', () => { ctx.ui.refEscolhida = true; });
  lab.querySelectorAll('input[name="rg-pos"]').forEach((r) => r.addEventListener('change', () => {
    const tresD = lab.querySelector('input[name="rg-pos"]:checked').value === '3d';
    el.alturaCampo.hidden = !tresD;
    ctx.arraste.altura = tresD ? Number(el.altura.value) : 0;
    ctx.acordar();
  }));
  el.altura.addEventListener('input', () => {
    ctx.arraste.altura = Number(el.altura.value);
    const u = ctx.unidadeDist();
    el.alturaTxt.textContent = `${u.conv(ctx.arraste.altura / ctx.sim.escala.s)} ${u.nome}`;
    ctx.acordar();
  });

  // inserir por coordenadas
  el.numTipo.innerHTML = Object.entries(CATALOGO).filter(([, c]) => !c.cenario).map(([t, c]) => `<option value="${esc(t)}">${esc(c.nome)}</option>`).join('');
  el.adicionarNum.addEventListener('click', () => {
    const abrir = el.formNum.hidden;
    el.formNum.hidden = !abrir; el.adicionarNum.setAttribute('aria-expanded', String(abrir));
    if (abrir) el.numTipo.focus();
  });
  el.formNum.addEventListener('submit', (e) => {
    e.preventDefault();
    const u = ctx.unidadeDist();
    const p = [el.numX, el.numY, el.numZ].map((i) => (Number.parseFloat(i.value) || 0) * u.metros);
    const a = ctx.arraste;
    try {
      a.comecarNovo(el.numTipo.value);
      a.atualizarCoordenadas(p);
      const r = a.soltar(opcoesInsercao(ctx));
      el.numMsg.classList.toggle('is-ok', r.ok);
      el.numMsg.textContent = r.ok ? 'Inserido no universo.' : r.motivo;
      if (r.ok) ctx.selecionar(r.id);
    } catch (erro) { a.cancelar(); el.numMsg.classList.remove('is-ok'); el.numMsg.textContent = erro.message; }
  });
}

/** Unidade de distância conveniente para a região atual. */
export function unidadeDistancia(escala) {
  return escala.L >= 0.1 * K.UA ? { nome: 'UA', metros: K.UA, conv: (m) => (m / K.UA).toLocaleString('pt-BR', { maximumFractionDigits: 3 }) }
    : { nome: 'km', metros: 1e3, conv: (m) => (m / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) };
}
