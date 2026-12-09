/* Diário dos BNs — comportamento da página de referência do sistema de design.
   Monta as amostras de cor, espaço e ícones a partir dos próprios tokens e calcula o contraste no navegador. */
import { ICONES } from '/navegacao/mapa-do-site.js?v=nav-20261209-1';

const raiz = document.documentElement;
const corpo = document.body;
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const el = (tag, props = {}, filhos = []) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  for (const f of [].concat(filhos)) if (f) n.append(f);
  return n;
};
const virgula = (x, casas = 2) => x.toFixed(casas).replace('.', ',');
const movimentoReduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches || corpo.matches('.a11y-motion-reduced, .a11y-motion-minimal');

/* ---------- tema e modos de acessibilidade ---------- */
function marcarTema() {
  const atual = raiz.dataset.theme === 'light' ? 'light' : 'dark';
  for (const b of $$('[data-tema]')) b.setAttribute('aria-pressed', String(b.dataset.tema === atual));
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', getComputedStyle(raiz).getPropertyValue('--bn-fundo').trim());
}
for (const b of $$('[data-tema]')) {
  b.addEventListener('click', () => {
    raiz.dataset.theme = b.dataset.tema;
    try { localStorage.setItem('diario-bns-theme', b.dataset.tema); } catch { /* sem armazenamento */ }
    marcarTema(); medirCores(); mostrarDuracoes();
  });
}
for (const b of $$('[data-alternar]')) {
  b.addEventListener('click', () => {
    const ligado = corpo.classList.toggle(b.dataset.alternar);
    b.setAttribute('aria-pressed', String(ligado));
    marcarTema(); medirCores(); mostrarDuracoes();
  });
}
marcarTema();

/* ---------- contraste (WCAG 2.x) ---------- */
function rgb(texto) {
  const m = texto.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255, a: p.length > 3 ? p[3] : 1 };
}
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminancia = (c) => 0.2126 * linear(c.r) + 0.7152 * linear(c.g) + 0.0722 * linear(c.b);
const sobre = (c, fundo) => ({ r: c.r * c.a + fundo.r * (1 - c.a), g: c.g * c.a + fundo.g * (1 - c.a), b: c.b * c.a + fundo.b * (1 - c.a), a: 1 });
const razao = (a, b) => { const x = luminancia(a), y = luminancia(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const FUNDOS = ['--bn-fundo', '--bn-fundo-2', '--bn-superficie', '--bn-superficie-2'];
const GRUPOS = [
  { titulo: 'Papel e tinta', itens: [
    { t: '--bn-fundo', uso: 'Fundo da página' },
    { t: '--bn-fundo-2', uso: 'Faixas e palco das figuras' },
    { t: '--bn-superficie', uso: 'Cartões e painéis' },
    { t: '--bn-superficie-2', uso: 'Passar o mouse e notas' },
    { t: '--bn-texto', uso: 'Texto principal', medida: 'texto' },
    { t: '--bn-texto-2', uso: 'Texto secundário', medida: 'texto' },
    { t: '--bn-texto-3', uso: 'Rótulos e apoio', medida: 'texto' },
    { t: '--bn-borda', uso: 'Divisórias de cartão e tabela' },
    { t: '--bn-borda-campo', uso: 'Contorno de campo', medida: 'contorno' }
  ] },
  { titulo: 'Destaque e ação', itens: [
    { t: '--bn-destaque', uso: 'Seleção, foco e sublinhado de link', medida: 'texto' },
    { t: '--bn-destaque-fundo', uso: 'Fundo de item selecionado', medida: 'fundo' },
    { t: '--bn-primario', uso: 'Botão principal', medida: 'preenchimento', sobre: '--bn-sobre-primario' }
  ] },
  { titulo: 'Áreas (só marcador, com o nome ao lado)', itens: [
    { t: '--bn-fisica', uso: 'Física', medida: 'estado', fundo: '--bn-fisica-fundo' },
    { t: '--bn-quimica', uso: 'Química', medida: 'estado', fundo: '--bn-quimica-fundo' }
  ] },
  { titulo: 'Estados (sempre com ícone e texto)', itens: [
    { t: '--bn-sucesso', uso: 'Sucesso', medida: 'estado', fundo: '--bn-sucesso-fundo' },
    { t: '--bn-aviso', uso: 'Aviso', medida: 'estado', fundo: '--bn-aviso-fundo' },
    { t: '--bn-erro', uso: 'Erro', medida: 'estado', fundo: '--bn-erro-fundo' }
  ] },
  { titulo: 'Gráficos (ordem fixa)', itens: [1, 2, 3, 4, 5].map((i) => ({ t: `--bn-serie-${i}`, uso: `Série ${i}`, medida: 'serie' })) }
];

function montarCores() {
  for (const painel of $$('[data-cores]')) {
    for (const g of GRUPOS) {
      const grupo = el('div', { class: 'ref-grupo' }, el('p', { text: g.titulo }));
      for (const item of g.itens) {
        const amostra = el('span', { class: 'ref-cor-amostra', 'aria-hidden': 'true' });
        amostra.style.background = `var(${item.t})`;
        const medida = el('span', { class: 'ref-cor-medida' });
        const linha = el('div', { class: 'ref-cor', 'data-token': item.t }, [
          amostra,
          el('code', { class: 'ref-cor-nome', text: item.t }),
          el('span', { class: 'ref-cor-uso' }),
          medida
        ]);
        grupo.append(linha);
      }
      painel.append(grupo);
    }
  }
}

function medirCores() {
  for (const painel of $$('[data-cores]')) {
    const sonda = el('span', { 'aria-hidden': 'true' });
    painel.append(sonda);
    const cor = (nome) => { sonda.style.color = `var(${nome})`; return rgb(getComputedStyle(sonda).color); };
    const estilo = getComputedStyle(painel);
    const superficie = cor('--bn-superficie');
    const piorSobreFundos = (c) => Math.min(...FUNDOS.map((f) => { const base = cor(f); return razao(sobre(c, base), base); }));
    for (const g of GRUPOS) for (const item of g.itens) {
      const linha = $(`[data-token="${item.t}"]`, painel);
      if (!linha) continue;
      const valor = estilo.getPropertyValue(item.t).trim();
      linha.querySelector('.ref-cor-uso').textContent = `${item.uso} · ${valor}`;
      const alvo = linha.querySelector('.ref-cor-medida');
      alvo.replaceChildren();
      if (!item.medida) continue;
      const c = cor(item.t);
      let r = 0, minimo = 4.5, legenda = 'pior fundo';
      if (item.medida === 'texto') r = piorSobreFundos(c);
      else if (item.medida === 'contorno') { r = Math.min(razao(sobre(c, cor('--bn-fundo')), cor('--bn-fundo')), razao(sobre(c, superficie), superficie)); minimo = 3; legenda = 'contorno'; }
      else if (item.medida === 'fundo') { const f = sobre(c, superficie); r = razao(cor('--bn-texto'), f); legenda = 'texto sobre'; }
      else if (item.medida === 'preenchimento') { r = razao(cor(item.sobre), c); legenda = 'texto sobre'; }
      else if (item.medida === 'estado') { const f = sobre(cor(item.fundo), superficie); r = Math.min(piorSobreFundos(c), razao(c, f)); legenda = 'pior fundo'; }
      else if (item.medida === 'serie') { r = razao(c, superficie); minimo = 3; legenda = 'marca'; }
      const passa = r >= minimo;
      const selo = item.medida === 'serie' && !passa
        ? el('span', { class: 'bn-etiqueta bn-etiqueta--aviso', text: 'exige rótulo' })
        : el('span', { class: `bn-etiqueta bn-etiqueta--${passa ? 'sucesso' : 'erro'}`, text: passa ? (minimo === 3 ? '3:1 ok' : 'AA') : 'abaixo' });
      alvo.append(el('output', { text: `${virgula(r, 1)}:1` }), el('span', { class: 'ref-sr', text: legenda }), selo);
    }
    sonda.remove();
  }
}

/* ---------- espaço ---------- */
function montarEspacos() {
  const alvo = $('[data-espacos]');
  if (!alvo) return;
  for (let i = 1; i <= 9; i++) {
    const nome = `--bn-esp-${i}`;
    const valor = getComputedStyle(raiz).getPropertyValue(nome).trim();
    const barra = el('span', { class: 'ref-espaco-barra', 'aria-hidden': 'true' });
    barra.style.inlineSize = `var(${nome})`;
    alvo.append(el('div', { class: 'ref-espaco' }, [el('code', { class: 'bn-dado', text: nome }), el('span', { class: 'bn-dado', text: valor }), barra]));
  }
}

/* ---------- movimento ---------- */
function mostrarDuracoes() {
  for (const linha of $$('[data-dur]')) {
    const v = getComputedStyle(corpo).getPropertyValue(linha.dataset.dur).trim();
    linha.querySelector('output').textContent = v;
  }
}
$('[data-mover]')?.addEventListener('click', () => {
  for (const linha of $$('[data-dur]')) {
    const ponto = linha.querySelector('.ref-mov-ponto');
    const trilho = linha.querySelector('.ref-mov-trilho');
    const ida = !ponto.dataset.ido;
    const distancia = trilho.clientWidth - ponto.offsetWidth - 8;
    ponto.style.transform = ida ? `translateX(${distancia}px)` : '';
    if (ida) ponto.dataset.ido = '1'; else delete ponto.dataset.ido;
  }
});

/* ---------- ícones (os mesmos do menu do site) ---------- */
function montarIcones() {
  const lista = $('[data-icones]');
  if (!lista) return;
  const leitor = new DOMParser();
  for (const [nome, desenho] of Object.entries(ICONES)) {
    const doc = leitor.parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + desenho + '</svg>', 'image/svg+xml');
    const svg = document.importNode(doc.documentElement, true);
    lista.append(el('li', {}, [svg, el('code', { text: nome })]));
  }
}

/* ---------- amostras interativas ---------- */
for (const grupo of $$('[data-segmentado]')) {
  grupo.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    for (const x of $$('button', grupo)) x.setAttribute('aria-pressed', String(x === b));
  });
}
for (const b of $$('[data-pressionar]')) b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')));
for (const b of $$('[data-ocupado]')) {
  b.addEventListener('click', () => {
    if (b.getAttribute('aria-busy') === 'true') return;
    const rotulo = b.textContent;
    b.setAttribute('aria-busy', 'true');
    b.textContent = 'Salvando…';
    setTimeout(() => { b.removeAttribute('aria-busy'); b.textContent = 'Salvo'; setTimeout(() => { b.textContent = rotulo; }, 1500); }, 1500);
  });
}

const form = $('[data-formulario]');
if (form) {
  const situacao = el('p', { class: 'bn-pequeno', role: 'status' });
  form.append(situacao);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const campo = $('#ref-email', form);
    const erro = $('#ref-email-erro', form);
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(campo.value.trim());
    campo.setAttribute('aria-invalid', String(!ok));
    erro.hidden = ok;
    situacao.textContent = ok ? 'Campos conferidos.' : '';
    if (!ok) campo.focus();
  });
}

for (const area of $$('[data-abas]')) {
  const abas = $$('[role="tab"]', area);
  const escolher = (aba, focar) => {
    for (const a of abas) {
      const sel = a === aba;
      a.setAttribute('aria-selected', String(sel));
      a.tabIndex = sel ? 0 : -1;
      const painel = document.getElementById(a.getAttribute('aria-controls'));
      if (painel) painel.hidden = !sel;
    }
    if (focar) aba.focus();
  };
  area.addEventListener('click', (e) => { const a = e.target.closest('[role="tab"]'); if (a) escolher(a, false); });
  area.addEventListener('keydown', (e) => {
    const i = abas.indexOf(document.activeElement);
    if (i < 0) return;
    const proxima = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: abas.length - 1 }[e.key];
    if (proxima === undefined) return;
    e.preventDefault();
    escolher(abas[(proxima + abas.length) % abas.length], true);
  });
}

/* figura: queda livre real (h = h0 − g t²/2), em tempo real */
const figura = $('.ref-figura');
if (figura) {
  const H0 = 20, G = 9.81, T_SOLO = Math.sqrt((2 * H0) / G);
  const esferas = $$('.ref-esfera', figura);
  const tOut = $('[data-leitura="t"]'), hOut = $('[data-leitura="h"]');
  const soltar = $('[data-queda="iniciar"]', figura);
  let quadro = 0;
  const posicionar = (t) => {
    const h = Math.max(0, H0 - (G * t * t) / 2);
    for (const s of esferas) {
      const r = Number(s.getAttribute('r'));
      const solo = 262 - r, topo = 30;
      s.setAttribute('cy', String(solo - (h / H0) * (solo - topo)));
    }
    tOut.textContent = virgula(Math.min(t, T_SOLO));
    hOut.textContent = virgula(h);
  };
  const parar = () => { cancelAnimationFrame(quadro); quadro = 0; soltar.disabled = false; };
  soltar.addEventListener('click', () => {
    parar();
    if (movimentoReduzido()) { posicionar(T_SOLO); return; }
    soltar.disabled = true;
    const inicio = performance.now();
    const passo = (agora) => {
      const t = (agora - inicio) / 1000;
      posicionar(Math.min(t, T_SOLO));
      if (t < T_SOLO) quadro = requestAnimationFrame(passo); else parar();
    };
    quadro = requestAnimationFrame(passo);
  });
  $('[data-queda="recomecar"]', figura).addEventListener('click', () => { parar(); posicionar(0); });
  const grade = $('[data-queda="grade"]', figura);
  grade.addEventListener('click', () => {
    const ligada = grade.getAttribute('aria-pressed') !== 'true';
    grade.setAttribute('aria-pressed', String(ligada));
    figura.classList.toggle('sem-grade', !ligada);
  });
  $('[data-queda="tela"]', figura).addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else figura.requestFullscreen?.().catch(() => {});
  });
  posicionar(0);
}

const dialogo = $('[data-dialogo]');
$('[data-abrir-dialogo]')?.addEventListener('click', () => dialogo?.showModal());
for (const b of $$('[data-fechar-dialogo]')) b.addEventListener('click', () => dialogo?.close());

/* sumário: marca a seção visível */
const links = new Map($$('.ref-sumario a').map((a) => [a.getAttribute('href').slice(1), a]));
const observador = new IntersectionObserver((entradas) => {
  for (const e of entradas) {
    if (!e.isIntersecting) continue;
    for (const a of links.values()) a.removeAttribute('aria-current');
    links.get(e.target.id)?.setAttribute('aria-current', 'true');
  }
}, { rootMargin: '-20% 0px -70% 0px' });
for (const id of links.keys()) { const s = document.getElementById(id); if (s) observador.observe(s); }

montarCores();
medirCores();
montarEspacos();
mostrarDuracoes();
montarIcones();
