/* Diário dos BNs — Laboratório de Pilhas: aba "Evolução das pilhas".
   Linha do tempo (painel esquerdo), modelo 3D do marco escolhido sobre a mesa (palco) e ficha histórica
   (painel direito). Ao clicar numa peça do modelo, a ficha mostra o papel dela. Tudo com textContent. */
import { HISTORIA, textoEquacao } from './quimica/historia.js?v=pilhas-20261217-4';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const INTERIORES = ['inteiro', 'transparente', 'explodido'];

export function criarEvolucao({ bancada, legendas, abrirPainel }) {
  const q = new URLSearchParams(location.search);
  const ev = {
    id: HISTORIA.some((h) => h.id === q.get('marco')) ? q.get('marco') : 'volta',
    vista: INTERIORES.includes(q.get('interior')) ? q.get('interior') : 'inteiro',
    peca: null
  };
  const ficha = () => HISTORIA.find((h) => h.id === ev.id);

  /* linha do tempo */
  const lista = $('pl-hi-lista');
  lista.replaceChildren(...HISTORIA.map((h, i) => {
    const li = el('li'), b = el('button', 'pl-hi-marco');
    b.type = 'button'; b.dataset.marco = h.id;
    b.append(el('span', 'pl-hi-ano', h.ano), el('span', 'pl-hi-nome', h.nome));
    b.setAttribute('aria-label', `${i + 1} de ${HISTORIA.length}: ${h.nome}, ${h.ano}`);
    b.addEventListener('click', () => escolher(h.id));
    li.append(b); return li;
  }));
  for (const b of document.querySelectorAll('[data-interior]')) b.addEventListener('click', () => interior(b.dataset.interior));
  $('pl-hi-ant').addEventListener('click', () => passo(-1));
  $('pl-hi-prox').addEventListener('click', () => passo(1));

  function marcar() {
    for (const b of lista.querySelectorAll('[data-marco]')) b.setAttribute('aria-current', b.dataset.marco === ev.id ? 'step' : 'false');
    for (const b of document.querySelectorAll('[data-interior]')) b.setAttribute('aria-pressed', String(b.dataset.interior === ev.vista));
    const i = HISTORIA.findIndex((h) => h.id === ev.id);
    $('pl-hi-ant').disabled = i === 0; $('pl-hi-prox').disabled = i === HISTORIA.length - 1;
    $('pl-hi-pos').textContent = `${i + 1} de ${HISTORIA.length}`;
  }
  function url() {
    const u = new URL(location.href);
    u.searchParams.set('marco', ev.id);
    if (ev.vista === 'inteiro') u.searchParams.delete('interior'); else u.searchParams.set('interior', ev.vista);
    history.replaceState(null, '', u);
  }
  function lista2(titulo, itens) { const s = el('section', 'pl-hi-sec'); s.append(el('h4', 'pl-h4', titulo)); const ul = el('ul'); for (const t of itens) ul.append(el('li', null, t)); s.append(ul); return s; }
  function texto(titulo, t) { const s = el('section', 'pl-hi-sec'); s.append(el('h4', 'pl-h4', titulo), el('p', null, t)); return s; }

  function desenharFicha() {
    const h = ficha(), box = $('pl-hi-ficha'), out = [];
    const cab = el('header', 'pl-hi-cab');
    cab.append(el('span', 'pl-hi-ano-g', h.ano), el('h3', 'pl-ficha-t', h.nome), el('p', 'pl-hi-pessoas', h.pessoas));
    out.push(cab);
    if (ev.peca) {
      const p = h.pecas.find((x) => x[0] === ev.peca);
      if (p) {
        const d = el('div', 'pl-hi-peca'); d.setAttribute('role', 'status');
        d.append(el('b', null, p[1]), el('span', null, p[2]));
        const x = el('button', 'pl-btn', 'Fechar'); x.type = 'button'; x.addEventListener('click', () => selecionarPeca(null));
        d.append(x); out.push(d);
      }
    }
    const pecas = el('nav', 'pl-pecas pl-hi-pecas'); pecas.setAttribute('aria-label', 'Peças do modelo');
    for (const [pid, nome] of h.pecas) {
      const b = el('button', 'pl-peca', nome); b.type = 'button'; b.dataset.hiPeca = pid;
      b.setAttribute('aria-pressed', String(pid === ev.peca));
      b.addEventListener('click', () => selecionarPeca(pid === ev.peca ? null : pid));
      pecas.append(b);
    }
    out.push(pecas);
    out.push(texto('Contexto histórico', h.contexto));
    out.push(texto('Como funciona', h.funcionamento));
    const r = el('section', 'pl-hi-sec'); r.append(el('h4', 'pl-h4', 'Reações'));
    for (const x of h.reacoes) { const fig = el('figure', 'pl-eq'); fig.append(el('figcaption', null, x.rotulo), el('code', null, textoEquacao(x.eq))); r.append(fig); }
    out.push(r);
    out.push(texto('Tensão típica', h.tensao));
    out.push(lista2('Materiais', h.materiais));
    out.push(lista2('Aplicações', h.aplicacoes));
    out.push(texto('Por que foi importante', h.importancia));
    const f = el('section', 'pl-hi-sec'); f.append(el('h4', 'pl-h4', 'Fontes'));
    const ul = el('ul', 'pl-hi-fontes');
    for (const s of h.fontes) { const a = el('a', null, s.titulo); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; const li = el('li'); li.append(a); ul.append(li); }
    f.append(ul); out.push(f);
    out.push(el('p', 'pl-dica', 'Modelo 3D esquemático: proporções simplificadas e peças ampliadas para mostrar a construção. As tensões são valores típicos da literatura, não leituras deste laboratório.'));
    box.replaceChildren(...out);
  }

  function selecionarPeca(pid, { daCena = false } = {}) {
    ev.peca = pid;
    bancada.atualizar({ selecionado: pid });
    desenharFicha();
    if (daCena) { abrirPainel('dir'); $('pl-hi-ficha').scrollTop = 0; }
  }
  function escolher(id) {
    if (id === ev.id) return;
    ev.id = id; ev.peca = null;
    bancada.atualizar({ historia: id, selecionado: null });
    marcar(); desenharFicha(); url();
    $('pl-resumo-sr').textContent = `${ficha().nome}, ${ficha().ano}. Modelo 3D com ${ficha().pecas.length} peças.`;
  }
  function passo(d) { const i = HISTORIA.findIndex((h) => h.id === ev.id) + d; if (HISTORIA[i]) { escolher(HISTORIA[i].id); lista.querySelector(`[data-marco="${HISTORIA[i].id}"]`)?.focus(); } }
  function interior(v) { if (!INTERIORES.includes(v)) return; ev.vista = v; bancada.atualizar({ vista: v }); marcar(); url(); }

  return {
    ev,
    /* chamado por mudarLab('historia') */
    mostrar() {
      bancada.montar({ historia: ev.id, vista: ev.vista, selecionado: ev.peca, legendas: legendas() }, 'historia');
      marcar(); desenharFicha(); url();
    },
    sair() { const u = new URL(location.href); u.searchParams.delete('marco'); u.searchParams.delete('interior'); history.replaceState(null, '', u); },
    escolher, interior, selecionarPeca,
    nomePeca: (pid) => ficha().pecas.find((p) => p[0] === pid)?.[1] || ''
  };
}
