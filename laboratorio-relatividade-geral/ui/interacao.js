/* Diário dos BNs — prioridade do ponteiro (mouse, toque e caneta) e do teclado no laboratório.

   1. Pressionar um corpo do catálogo e arrastar → posicionamento (a câmera não recebe esses eventos).
   2. Pressionar o espaço vazio → câmera (girar; botão direito, Shift ou dois dedos deslocam; roda ou pinça aproximam).
   3. Clicar num corpo inserido → selecionar. Segurar e arrastar esse corpo → reposicionar (simulação pausa).
   4. Soltar o botão termina a operação; Esc, pointercancel, perda da captura, perda de foco da janela ou aba
      escondida cancelam e restauram o estado anterior. Nada fica preso ao cursor.
   5. Tocar num corpo do catálogo (sem arrastar) "pega" o corpo: o próximo toque/clique no espaço o insere.
   Toda a física passa pelo estado de arraste (nucleo/arraste.js); aqui só há tradução de eventos. */

import { CATALOGO } from '../fisica/corpos.js';
import { intersecaoPlano } from '../nucleo/posicionamento.js';
import { METADE, ALTURA_MAX } from '../nucleo/escala.js';
import { opcoesInsercao } from './construtor.js?v=rg-20261211-3';

const LIMIAR = 6; // px antes de virar arraste

export function ligarInteracao(ctx) {
  const { el, arraste, sim, ui } = ctx;
  const canvas = el.canvas;
  let gesto = null;
  const toques = new Map();

  const sobreCanvas = (x, y) => { const r = canvas.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const raioEm = (x, y) => ctx.cena.camera.raio(canvas, x, y);
  const cenario = (tipo) => Boolean(CATALOGO[tipo]?.cenario);

  /* ---------- fantasma ---------- */
  function iniciarNovo(tipo) {
    if (cenario(tipo)) { ui.cenarioArraste = tipo; ui.cenarioPos = null; }
    else arraste.comecarNovo(tipo);
    document.body.classList.add('rg-arrastando');
    ctx.refrescar();
  }
  function moverFantasma(x, y) {
    ui.ponteiro = { x, y };
    if (!sobreCanvas(x, y)) {
      if (arraste.ativo && arraste.fantasma) arraste.fantasma.resultado = null;
      ui.cenarioPos = null;
    } else if (ui.cenarioArraste) {
      const p = intersecaoPlano(raioEm(x, y), arraste.altura);
      ui.cenarioPos = p && Math.abs(p[0]) <= METADE && Math.abs(p[2]) <= METADE ? p : null;
    } else if (arraste.ativo && ctx.cena) arraste.atualizarRaio(raioEm(x, y));
    ctx.acordar();
  }
  function terminar() { document.body.classList.remove('rg-arrastando'); ui.pego = null; ui.ponteiro = null; ctx.refrescar(); ctx.acordar(); }
  function soltarEm(x, y) {
    if (ui.cenarioArraste) {
      if (sobreCanvas(x, y) && ui.cenarioPos) {
        ui.cenario.push({ id: `cen${Date.now() % 1e7}`, tipo: ui.cenarioArraste, cena: ui.cenarioPos, tam: 2.4, semente: 1 + Math.random() * 9 });
        ctx.toast(`${CATALOGO[ui.cenarioArraste].nome} adicionada como cenário: aparece na cena, mas fica fora da gravitação.`, 'ok');
      } else ctx.toast('Inserção cancelada: solte o elemento sobre a malha.', 'erro');
      ui.cenarioArraste = null; ui.cenarioPos = null;
      return terminar();
    }
    if (!arraste.ativo) return terminar();
    if (!sobreCanvas(x, y)) {
      const volta = arraste.fantasma.origem === 'universo';
      arraste.cancelar('Solte o objeto sobre a malha do espaço-tempo.');
      ctx.toast(volta ? 'Solto fora do universo: o corpo voltou ao lugar.' : 'Inserção cancelada: solte o objeto sobre a malha do espaço-tempo.', 'erro');
      return terminar();
    }
    arraste.atualizarRaio(raioEm(x, y));
    const origem = arraste.fantasma.origem, nome = arraste.fantasma.corpo.nome;
    const r = arraste.soltar(origem === 'catalogo' ? opcoesInsercao(ctx) : {});
    if (r.ok) ctx.selecionar(r.id);
    else ctx.toast(`${origem === 'catalogo' ? 'Inserção cancelada' : `${nome} voltou ao lugar`}: ${r.motivo}`, 'erro');
    terminar();
  }
  function cancelarTudo(motivo) {
    if (gesto?.tipo === 'catalogo') fimCatalogo();
    else if (gesto?.capturado) { try { gesto.elemento.releasePointerCapture(gesto.id); } catch { /* já solto */ } }
    gesto = null; toques.clear();
    if (ui.cenarioArraste) { ui.cenarioArraste = null; ui.cenarioPos = null; ctx.toast(motivo, 'erro'); }
    if (arraste.ativo) { const volta = arraste.fantasma.origem === 'universo'; arraste.cancelar(motivo); ctx.toast(volta ? `${motivo} O corpo voltou ao lugar.` : motivo, 'erro'); }
    ui.lancarPrevia = null;
    terminar();
  }
  ctx.cancelarTudo = cancelarTudo;

  /* ---------- catálogo ----------
     Durante o arraste os eventos são ouvidos no DOCUMENTO (fase de captura), não no item: o item pode ser
     redesenhado e o ponteiro pode sair do painel ou da janela sem que o objeto fique preso ao cursor. */
  function fimCatalogo() {
    document.removeEventListener('pointermove', moverCatalogo, true);
    document.removeEventListener('pointerup', soltarCatalogo, true);
    document.removeEventListener('pointercancel', interromperCatalogo, true);
    if (gesto?.capturado) { try { gesto.elemento.releasePointerCapture(gesto.id); } catch { /* já solto */ } }
  }
  function moverCatalogo(e) {
    if (gesto?.tipo !== 'catalogo' || e.pointerId !== gesto.id) return;
    if (!gesto.movido) {
      const dx = e.clientX - gesto.x0, dy = e.clientY - gesto.y0;
      if (Math.hypot(dx, dy) < LIMIAR) return;
      if (gesto.toque && Math.abs(dy) > 1.5 * Math.abs(dx)) { fimCatalogo(); gesto = null; return; } // é rolagem da lista
      gesto.movido = true;
      if (ui.pego) { if (arraste.ativo) arraste.cancelar('trocou'); ui.pego = null; }
      iniciarNovo(gesto.corpo);
    }
    e.preventDefault();
    moverFantasma(e.clientX, e.clientY);
  }
  function soltarCatalogo(e) {
    if (gesto?.tipo !== 'catalogo' || e.pointerId !== gesto.id) return;
    fimCatalogo();
    const g = gesto; gesto = null;
    if (g.movido) return soltarEm(e.clientX, e.clientY);
    // toque/clique sem arrastar: pega (ou devolve, se já estava pego)
    if (ui.pego === g.corpo) return cancelarTudo('Corpo devolvido ao catálogo.');
    if (arraste.ativo || ui.cenarioArraste) cancelarTudo('Trocado por outro corpo.');
    ui.pego = g.corpo;
    iniciarNovo(g.corpo);
    ctx.toast(`${CATALOGO[g.corpo].nome} pego. ${e.pointerType === 'mouse' ? 'Clique' : 'Toque'} no espaço para inserir${e.pointerType === 'mouse' ? '; Esc cancela' : ''}.`);
  }
  function interromperCatalogo(e) {
    if (gesto?.tipo !== 'catalogo' || e.pointerId !== gesto.id) return;
    fimCatalogo();
    const movido = gesto.movido; gesto = null;
    if (movido) cancelarTudo('O arraste foi interrompido; nenhum corpo foi inserido.');
  }
  el.catalogo.addEventListener('pointerdown', (e) => {
    const item = e.target.closest('.rg-item');
    if (!item || e.button > 0 || gesto) return;
    gesto = { tipo: 'catalogo', id: e.pointerId, x0: e.clientX, y0: e.clientY, corpo: item.dataset.tipo, elemento: item, movido: false, toque: e.pointerType !== 'mouse' };
    try { item.setPointerCapture(e.pointerId); gesto.capturado = true; } catch { /* sem captura */ }
    document.addEventListener('pointermove', moverCatalogo, true);
    document.addEventListener('pointerup', soltarCatalogo, true);
    document.addEventListener('pointercancel', interromperCatalogo, true);
  });
  el.catalogo.addEventListener('dragstart', (e) => e.preventDefault()); // sem o arraste nativo de imagens
  el.catalogo.addEventListener('keydown', (e) => {
    const item = e.target.closest('.rg-item');
    if (!item || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    inserirEmLugarLivre(item.dataset.tipo);
  });

  function inserirEmLugarLivre(tipo) {
    if (cenario(tipo)) {
      ui.cenario.push({ id: `cen${Date.now() % 1e7}`, tipo, cena: [-6 + 3 * (ui.cenario.length % 5), 0, -7], tam: 2.4, semente: 3 });
      ctx.toast(`${CATALOGO[tipo].nome} adicionada como cenário.`, 'ok'); return terminar();
    }
    arraste.comecarNovo(tipo);
    for (let k = 0; k < 60; k++) {
      const ang = k * 2.39996, rr = k === 0 && !sim.mundo.quantidade ? 0 : 1.2 + 0.55 * k;
      const p = sim.escala.fisica([rr * Math.cos(ang), arraste.altura, rr * Math.sin(ang)]);
      if (arraste.atualizarCoordenadas(p).valido) {
        const r = arraste.soltar(opcoesInsercao(ctx));
        if (r.ok) { ctx.selecionar(r.id); ctx.toast(`${sim.mundo.obter(r.id).nome} inserido num lugar livre. Para mudar a posição, use Mover no painel de propriedades.`, 'ok'); }
        else ctx.toast(r.motivo, 'erro');
        return terminar();
      }
    }
    arraste.cancelar('Sem lugar livre.'); ctx.toast('Não achei um lugar livre na região.', 'erro'); terminar();
  }

  /* ---------- canvas ---------- */
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (!arraste.ativo) { ctx.cena.camera.aproximar(Math.exp(e.deltaY * 0.0012)); ctx.acordar(); } }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => {
    if (!ctx.cena) return;
    canvas.focus({ preventScroll: true });
    toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* sem captura */ }
    if (toques.size === 2 && gesto?.tipo === 'camera') { gesto = { tipo: 'pinca', elemento: canvas }; return; }
    if (gesto) return;
    const base = { id: e.pointerId, x0: e.clientX, y0: e.clientY, ux: e.clientX, uy: e.clientY, elemento: canvas, capturado: true, movido: false };
    if (ui.pego && (arraste.ativo || ui.cenarioArraste)) { gesto = { ...base, tipo: 'pegar' }; moverFantasma(e.clientX, e.clientY); return; }
    if (ui.ferramenta) {
      const p = intersecaoPlano(raioEm(e.clientX, e.clientY), arraste.altura);
      if (!p) { ctx.mensagemLancar('Aponte para a malha para escolher o ponto de lançamento.'); return; }
      gesto = { ...base, tipo: 'lancar', inicio: p }; ui.lancarPrevia = { inicio: p, fim: p }; ctx.acordar(); return;
    }
    const id = ctx.cena.escolher(e.clientX, e.clientY, ctx.corposCena());
    if (id) { gesto = { ...base, tipo: 'corpo', corpo: id }; return; }
    gesto = { ...base, tipo: 'camera', pan: e.button === 2 || e.button === 1 || e.shiftKey };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (toques.has(e.pointerId)) toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesto) { if (ui.pego && e.pointerType === 'mouse') moverFantasma(e.clientX, e.clientY); return; }
    if (gesto.tipo === 'catalogo') return; // tratado no documento
    if (gesto.tipo === 'pinca') {
      const [a, b] = [...toques.values()];
      if (!a || !b) return;
      const d = Math.hypot(a.x - b.x, a.y - b.y), m = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      if (gesto.d) { ctx.cena.camera.aproximar(gesto.d / d); ctx.cena.camera.deslocar(m[0] - gesto.m[0], m[1] - gesto.m[1]); }
      gesto.d = d; gesto.m = m; ctx.acordar(); return;
    }
    if (e.pointerId !== gesto.id) return;
    const dx = e.clientX - gesto.ux, dy = e.clientY - gesto.uy;
    gesto.ux = e.clientX; gesto.uy = e.clientY;
    if (!gesto.movido && Math.hypot(e.clientX - gesto.x0, e.clientY - gesto.y0) >= LIMIAR) {
      gesto.movido = true;
      if (gesto.tipo === 'corpo') {
        const estavaRodando = sim.rodando;
        arraste.comecarMover(gesto.corpo);
        document.body.classList.add('rg-arrastando');
        if (estavaRodando) ctx.toast('Simulação pausada enquanto você move o corpo; ela continua quando você soltar.');
        ctx.refrescar();
      }
    }
    if (!gesto.movido) return;
    if (gesto.tipo === 'camera') { gesto.pan ? ctx.cena.camera.deslocar(dx, dy) : ctx.cena.camera.orbitar(dx, -dy); ctx.acordar(); }
    else if (gesto.tipo === 'corpo' || gesto.tipo === 'pegar') moverFantasma(e.clientX, e.clientY);
    else if (gesto.tipo === 'lancar') { const p = intersecaoPlano(raioEm(e.clientX, e.clientY), arraste.altura); if (p) ui.lancarPrevia.fim = p; ctx.acordar(); }
  });
  canvas.addEventListener('pointerup', (e) => {
    toques.delete(e.pointerId);
    if (!gesto || gesto.tipo === 'catalogo') return;
    if (gesto.tipo === 'pinca') { if (!toques.size) gesto = null; return; }
    if (e.pointerId !== gesto.id) return;
    const g = gesto; gesto = null;
    if (g.tipo === 'pegar') return soltarEm(e.clientX, e.clientY);
    if (g.tipo === 'corpo') { if (g.movido) return soltarEm(e.clientX, e.clientY); ctx.selecionar(g.corpo); return; }
    if (g.tipo === 'camera' && !g.movido) { ctx.selecionar(null); return; }
    if (g.tipo === 'lancar') return lancar(g);
  });
  for (const ev of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(ev, (e) => {
      toques.delete(e.pointerId);
      if (gesto?.tipo === 'catalogo') return;
      if (!gesto || (gesto.id !== undefined && e.pointerId !== gesto.id)) { if (gesto?.tipo === 'pinca' && !toques.size) gesto = null; return; }
      const g = gesto; gesto = null;
      if (g.tipo === 'corpo' && g.movido || g.tipo === 'pegar') cancelarTudo('O movimento foi interrompido.');
      if (g.tipo === 'lancar') { ui.lancarPrevia = null; ctx.acordar(); }
    });
  }
  canvas.addEventListener('keydown', (e) => {
    const cam = ctx.cena?.camera;
    if (!cam) return;
    const passo = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key];
    if (passo) { e.preventDefault(); cam.orbitar(passo[0], passo[1]); }
    else if (e.key === '+' || e.key === '=') cam.aproximar(0.85);
    else if (e.key === '-') cam.aproximar(1.18);
    else return;
    ctx.acordar();
  });

  function lancar(g) {
    const fim = ui.lancarPrevia?.fim; ui.lancarPrevia = null;
    const d = fim && [fim[0] - g.inicio[0], fim[1] - g.inicio[1], fim[2] - g.inicio[2]];
    if (!d || Math.hypot(...d) < 0.05) { ctx.mensagemLancar('Arraste a partir do ponto de lançamento para escolher a direção.'); ctx.acordar(); return; }
    try {
      const pos = sim.escala.fisica(g.inicio), dir = sim.escala.vetorFisica(d);
      const v = (Number.parseFloat(el.lancarV.value) || 0) * 1e3;
      const s = sim.lancar(ui.ferramenta, pos, dir, v);
      const fins = { capturada: 'capturada pelo horizonte de eventos', escapou: 'escapou da região', colidiu: `atingiu a superfície de ${s.nomeCentro}`, limite: 'segue em órbita (cálculo limitado a várias voltas)', passoMinimo: 'cálculo interrompido (passo mínimo)' };
      ctx.mensagemLancar(`${ui.ferramenta === 'foton' ? 'Fóton' : 'Partícula'} lançado(a) no campo de ${s.nomeCentro}: ${fins[s.fim] || s.fim}.`, true);
    } catch (erro) { ctx.mensagemLancar(erro.message); }
    ctx.acordar();
  }

  /* ---------- cancelamentos globais ---------- */
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (arraste.ativo || ui.cenarioArraste || gesto?.tipo === 'lancar') { e.preventDefault(); cancelarTudo('Cancelado com Esc: nada foi alterado.'); }
  });
  window.addEventListener('blur', () => { if (arraste.ativo || ui.cenarioArraste) cancelarTudo('A janela perdeu o foco; a operação foi cancelada.'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && (arraste.ativo || ui.cenarioArraste)) cancelarTudo('A aba foi escondida; a operação foi cancelada.'); });

  /** Mover pelo botão do painel: o corpo passa a seguir o cursor até o próximo clique/toque no espaço. */
  ctx.comecarMoverPorBotao = (id) => {
    const estavaRodando = sim.rodando;
    arraste.comecarMover(id);
    ui.pego = 'mover';
    document.body.classList.add('rg-arrastando');
    ctx.toast(`${estavaRodando ? 'Simulação pausada. ' : ''}Clique ou toque no espaço para colocar o corpo; Esc cancela.`);
    ctx.refrescar();
  };
  void ALTURA_MAX;
}
