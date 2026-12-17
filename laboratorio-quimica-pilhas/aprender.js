/* Diário dos BNs — Laboratório de Pilhas: painel "Aprender" (guia de conceitos e desafios).
   Painel não modal: o aluno continua mexendo na bancada com ele aberto. Os desafios são conferidos ao vivo a
   partir do estado do laboratório (verificar) e o progresso fica no localStorage deste navegador. */
import { CONCEITOS, licao } from './quimica/conceitos.js?v=pilhas-20261217-4';
import { DESAFIOS, verificar, responderAnodo } from './quimica/desafios.js?v=pilhas-20261217-4';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const CHAVE = 'diario-bns-pilhas-desafios';
function ler() { try { const v = JSON.parse(localStorage.getItem(CHAVE) || '[]'); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); } catch { return new Set(); } }
function gravar(s) { try { localStorage.setItem(CHAVE, JSON.stringify([...s])); } catch { /* armazenamento indisponível: o progresso vale só nesta visita */ } }

export function criarAprender({ contexto, irPara }) {
  const painel = $('pl-aprender'), botao = $('pl-abrir-aprender');
  const feitos = ler();
  let aba = 'conceitos', conceito = CONCEITOS[0].id, ativo = null;
  /* a pilha que já abre montada (Daniell, 1,10 V) não vale como resposta: os desafios da bancada só contam
     depois que o aluno mexe na montagem */
  const assinatura = (r) => { const e = r.entrada; return [e.e1.metal, e.e1.c, e.e2.metal, e.e2.c, e.ponte, e.T, r.invertidoCabos].join('|'); };
  const inicial = assinatura(contexto().res);
  const PROPRIA_ACAO = new Set(['descarregar', 'montagem-livre']);

  function abrir(v = painel.hidden) {
    painel.hidden = !v;
    botao.setAttribute('aria-expanded', String(v));
    if (v) { desenhar(); $('pl-ap-fechar').focus(); }
    else botao.focus();
  }
  botao.addEventListener('click', () => abrir());
  $('pl-ap-fechar').addEventListener('click', () => abrir(false));
  painel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); abrir(false); } });
  for (const b of painel.querySelectorAll('[data-ap-aba]')) {
    b.addEventListener('click', () => { aba = b.dataset.apAba; desenhar(); });
    b.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
      e.preventDefault(); aba = aba === 'conceitos' ? 'desafios' : 'conceitos'; desenhar(); painel.querySelector(`[data-ap-aba="${aba}"]`).focus();
    });
  }

  function desenhar() {
    for (const b of painel.querySelectorAll('[data-ap-aba]')) { const s = b.dataset.apAba === aba; b.setAttribute('aria-selected', String(s)); b.tabIndex = s ? 0 : -1; }
    $('pl-ap-progresso').textContent = `${feitos.size} de ${DESAFIOS.length} desafios concluídos`;
    if (aba === 'conceitos') conceitos(); else desafios();
  }

  function conceitos() {
    const corpo = $('pl-ap-corpo'), nav = el('div', 'pl-ap-lista'); nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', 'Conceitos');
    for (const c of CONCEITOS) {
      const b = el('button', 'pl-peca', c.titulo); b.type = 'button'; b.setAttribute('aria-pressed', String(c.id === conceito));
      b.addEventListener('click', () => { conceito = c.id; conceitos(); $('pl-ap-licao')?.focus(); });
      nav.append(b);
    }
    const L = licao(conceito, contexto().res), art = el('article', 'pl-ap-licao'); art.id = 'pl-ap-licao'; art.tabIndex = -1;
    art.append(el('h3', 'pl-ficha-t', L.titulo));
    for (const t of L.texto) art.append(el('p', null, t));
    if (L.exemplo) { const ex = el('p', 'pl-ap-exemplo'); ex.append(el('b', null, 'Exemplo da sua bancada: '), document.createTextNode(L.exemplo.replace(/^Na sua bancada[,:]?\s*/, ''))); art.append(ex); }
    if (L.acao) {
      const b = el('button', 'pl-btn pl-btn-forte', L.acao.graf ? 'Ver no gráfico' : 'Ver na bancada'); b.type = 'button';
      b.addEventListener('click', () => irPara({ lab: 'bancada', ...L.acao }));
      art.append(b);
    }
    corpo.replaceChildren(nav, art);
  }

  function desafios() {
    const corpo = $('pl-ap-corpo'), ol = el('ol', 'pl-ap-desafios'), ctx = contexto();
    for (const d of DESAFIOS) {
      const li = el('li', 'pl-ap-desafio'), feito = feitos.has(d.id);
      li.dataset.desafio = d.id; li.dataset.feito = String(feito);
      if (d.id === ativo) li.classList.add('is-ativo');
      const cab = el('div', 'pl-ap-dcab');
      cab.append(el('span', 'pl-ap-selo', feito ? '✓' : '○'), el('span', 'pl-ap-dtit', d.titulo));
      cab.firstChild.setAttribute('aria-label', feito ? 'concluído' : 'não concluído');
      li.append(cab);
      const acoes = el('div', 'pl-linha');
      if (d.pergunta) {
        const res = ctx.res;
        const mets = [1, 2].map((k) => res.entrada[`e${k}`].metal);
        for (const k of [1, 2]) {
          const b = el('button', 'pl-btn', `Eletrodo ${k} (${mets[k - 1]})`); b.type = 'button'; b.dataset.resposta = String(k);
          b.addEventListener('click', () => {
            irPara({ lab: 'bancada' });
            const r = responderAnodo(contexto().res, k);
            const out = li.querySelector('.pl-ap-resp'); out.textContent = r.explicacao; out.dataset.certo = String(r.certo);
            if (r.certo) concluir(d.id);
          });
          acoes.append(b);
        }
      } else {
        const b = el('button', 'pl-btn', d.id === ativo ? 'Tentando…' : 'Tentar'); b.type = 'button';
        b.addEventListener('click', () => { ativo = d.id; irPara({ lab: d.modo }); desafios(); });
        acoes.append(b);
      }
      li.append(acoes);
      const resp = el('p', 'pl-ap-resp'); resp.setAttribute('aria-live', 'polite'); li.append(resp);
      if (d.id === ativo && !feito) resp.textContent = `Dica: ${d.dica}`;
      if (feito && !d.pergunta) resp.textContent = 'Concluído. Você pode repetir quando quiser.';
      ol.append(li);
    }
    const zerar = el('button', 'pl-btn', 'Recomeçar os desafios'); zerar.type = 'button';
    zerar.addEventListener('click', () => { feitos.clear(); gravar(feitos); ativo = null; desenhar(); });
    corpo.replaceChildren(el('p', 'pl-dica', 'Os desafios são conferidos sozinhos enquanto você mexe no laboratório. Os valores são calculados pelo modelo ideal.'), ol, zerar);
  }

  function concluir(id) {
    if (feitos.has(id)) return;
    feitos.add(id); gravar(feitos);
    const d = DESAFIOS.find((x) => x.id === id);
    $('pl-ap-aviso').textContent = `Desafio concluído: ${d.titulo}`;
    if (ativo === id) ativo = null;
    if (!painel.hidden) desenhar();
  }
  /* confere os desafios automáticos (não a pergunta, que depende da resposta) */
  function checar() {
    if (document.hidden) return;
    const ctx = contexto(), mexeu = assinatura(ctx.res) !== inicial;
    for (const d of DESAFIOS) if (!d.pergunta && !feitos.has(d.id) && (mexeu || PROPRIA_ACAO.has(d.id)) && verificar(d.id, ctx).feito) concluir(d.id);
  }

  setInterval(checar, 800);   // 8 testes puros por ciclo: custo desprezível

  return { abrir, checar, feitos: () => [...feitos], estado: () => ({ aba, conceito, ativo, aberto: !painel.hidden }) };
}
