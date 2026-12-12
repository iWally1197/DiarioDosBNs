/* Diário dos BNs — Laboratório de Relatividade Geral: liga simulação (nucleo/), cena (cena/) e painéis (ui/).
   Ciclo: a cada quadro a simulação avança (só se estiver rodando), a malha é recalculada quando a distribuição de
   massa muda e a cena desenha o estado. A física nunca depende do desenho. */

import { Simulacao } from './nucleo/simulacao.js';
import { Arraste } from './nucleo/arraste.js';
import { REGIOES, textoDuracao, textoMassa, textoDistancia } from './nucleo/escala.js';
import { calcularMalha } from './nucleo/malha.js';
import { CATALOGO } from './fisica/corpos.js';
import { raioISCOKerr } from './fisica/kerr.js';
import { Cena } from './cena/render.js?v=rg-20261211-3';
import { aparencia, corCss } from './cena/aparencia.js';
import { montarCatalogo, ligarOpcoes, atualizarReferencias, unidadeDistancia, opcoesInsercao } from './ui/construtor.js?v=rg-20261211-3';
import { renderUniverso, ligarUniverso } from './ui/universo.js?v=rg-20261211-3';
import { renderPropriedades, ligarPropriedades } from './ui/propriedades.js';
import { renderCentro } from './ui/centro.js';
import { ligarInteracao } from './ui/interacao.js';
import { esc } from './ui/formatos.js';
import { Registrador } from './nucleo/registro.js';
import { criarExperimentos } from './ui/experimentos.js';
import { criarDock } from './ui/dock.js';
import { ControleQualidade } from '../laboratorio-3d/qualidade.js?v=lab3d-20261209-2';
import { criarCiclo } from '../laboratorio-3d/ciclo.js?v=lab3d-20261209-1';

const $ = (s) => document.querySelector(s);
const lab = $('#rg-lab');
const el = {
  canvas: $('#rg-canvas'), palco: $('#rg-palco'), rotulos: $('#rg-rotulos'), cartao: $('#rg-fantasma-cartao'), chip: $('#rg-fantasma-chip'),
  legenda: $('#rg-legenda-malha'), escala: $('#rg-escala'), inicio: $('#rg-inicio'), toasts: $('#rg-toasts'), fallback: $('#rg-fallback'), descricao: $('#rg-descricao'),
  categorias: $('#rg-categorias'), catalogo: $('#rg-catalogo'), velModo: $('#rg-vel-modo'), velRef: $('#rg-vel-ref'), velComp: $('#rg-vel-comp'), velRt: $('#rg-vel-rt'),
  velRadial: $('#rg-vel-radial'), velTang: $('#rg-vel-tang'), alturaCampo: $('#rg-altura-campo'), altura: $('#rg-altura'), alturaTxt: $('#rg-altura-txt'),
  adicionarNum: $('#rg-adicionar-num'), formNum: $('#rg-form-num'), numTipo: $('#rg-num-tipo'), numX: $('#rg-num-x'), numY: $('#rg-num-y'), numZ: $('#rg-num-z'), numMsg: $('#rg-num-msg'),
  posicionando: $('#rg-posicionando'), universo: $('#rg-universo'), universoVazio: $('#rg-universo-vazio'), exemplo: $('#rg-exemplo'), cenario: $('#rg-cenario'), cenarioTitulo: $('#rg-cenario-titulo'),
  propriedades: $('#rg-propriedades'), lancarV: $('#rg-lancar-v'), lancarMsg: $('#rg-lancar-msg'),
  play: $('#rg-play'), relogio: $('#rg-relogio'), status: $('#rg-status'), centro: $('#rg-centro'), centroConteudo: $('#rg-centro-conteudo'),
  modoMalha: $('#rg-modo-malha'), intensidade: $('#rg-intensidade'), intensidadeTxt: $('#rg-intensidade-txt'), regiao: $('#rg-regiao')
};

const sim = new Simulacao({ regiao: 'ua5' });
const registro = new Registrador();
const ui = {
  selecionado: null, pego: null, ferramenta: null, cenario: [], cenarioArraste: null, cenarioPos: null, ponteiro: null,
  modoMalha: 'embutida', intensidade: 1, ampliacao: 'auto', disco: true, ergo: true, rotulos: true, baixoEstimulo: false, brilho: 1,
  abaCentro: 'sistema', rAvancado: 6, editando: false, E0: null, versaoE0: -1, lancarPrevia: null, reduzirMov: false, exposicao: 1
};
let cena = null, sujo = true, malhaChave = '', ultimaMalha = 0, ultimoPainel = 0;
const miniaturas = new Map();
const arraste = new Arraste(sim, { aoMudar: () => { sujo = true; } });

const ctx = {
  sim, arraste, ui, el, lab, miniaturas, registro,
  get cena() { return cena; },
  acordar() { sujo = true; ciclo?.acordar(); },
  toast, refrescar,
  unidadeDist: () => unidadeDistancia(sim.escala),
  selecionar(id) { ui.selecionado = id; ui.editando = false; refrescar(); ctx.acordar(); },
  focar(id) {
    if (!cena) return;
    const r = corposCena().find((c) => c.id === id)?.r ?? 0.3;
    cena.camera.focar(() => { const c = sim.mundo.obter(id); return c ? sim.escala.cena(c.x) : null; }, r);
    ctx.acordar();
  },
  definirRegiao,
  definirModelo(m) {
    sim.definirModelo(m); $('#rg-modelo').value = m;
    ui.E0 = sim.mundo.quantidade ? sim.mundo.energia() : null; ui.versaoE0 = sim.mundo.versao;
  },
  definirMalha(m) { ui.modoMalha = m; el.modoMalha.value = m; malhaChave = ''; ctx.acordar(); },
  /** Antes de montar um experimento: solta o que estiver em andamento (arraste, lançamento) sem deixar fantasma. */
  cancelarInteracoes() {
    if (arraste.ativo || ui.cenarioArraste || ui.lancarPrevia) ctx.cancelarTudo?.('Um experimento foi aberto: a operação em andamento foi cancelada.');
    ui.ferramenta = null; ui.lancarPrevia = null; ui.pego = null;
    lab.querySelectorAll('[data-ferramenta]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    ctx.mensagemLancar('');
  },
  fecharCentro() { abrirCentro(false); },
  mudarParametro(id, v) { experimentos?.mudarParametro(id, v); ctx.acordar(); },
  aoMontarExperimento() {
    ui.E0 = sim.mundo.quantidade ? sim.mundo.energia() : null; ui.versaoE0 = sim.mundo.versao;
    $('#rg-velocidade').value = '1';
    malhaChave = '';
  },
  corposCena: () => corposCena(),
  mensagemLancar(t, ok = false) { el.lancarMsg.textContent = t; el.lancarMsg.classList.toggle('is-ok', ok); }
};

/* ---------- avisos ---------- */
function toast(texto, tipo = '') {
  const t = document.createElement('p');
  t.className = `rg-toast${tipo ? ` is-${tipo}` : ''}`;
  t.textContent = texto;
  el.toasts.append(t);
  while (el.toasts.children.length > 3) el.toasts.firstChild.remove();
  setTimeout(() => t.remove(), tipo === 'erro' ? 6500 : 4500);
}

/* ---------- estado → cena ---------- */
function raioDesenho(c) { return c.R; }
function corposCena() {
  const corpos = sim.mundo.lista();
  return corpos.map((c) => {
    const vis = sim.escala.raioVisual(raioDesenho(c));
    const ap = aparencia(c);
    const giro = c.rotacao > 0 && sim.escalaTempo / c.rotacao < 0.5 ? 2 * Math.PI * (sim.tempo / c.rotacao % 1) : 0;
    return { id: c.id, nome: c.nome, cena: sim.escala.cena(c.x), r: vis.r, minimo: vis.minimo, ap, chi: c.chi || 0, isco: c.classe === 'buraco-negro' ? raioISCOKerr(c.chi || 0, 'progrado') : 6, selecionado: ui.selecionado === c.id, rotacao: giro, corpo: c };
  });
}

function atualizarAmpliacao() {
  const corpos = sim.mundo.lista(), f = arraste.fantasma;
  const raios = [...corpos.map(raioDesenho), ...(f ? [f.corpo.R] : [])];
  sim.escala.ampliacao = ui.ampliacao === 'auto' ? sim.escala.ampliacaoAutomatica(raios) : Number(ui.ampliacao);
}

function linhas(cc) {
  const L = [], s = sim.escala;
  for (const c of cc) {
    const r = sim.rastros.get(c.id);
    if (r && r.length > 1) L.push({ pontos: r.map((p) => s.cena(p)), cor: [...hexRgb(corCss(c.corpo) === '#000000' ? '#c9b8ff' : corCss(c.corpo)).map((q) => 0.35 + 0.65 * q), 0.9], esmaecer: true });
  }
  // sondas: caminho revelado até o tempo atual (tempo de observadores distantes)
  for (const so of sim.sondas) {
    const centro = sim.mundo.obter(so.centro);
    if (!centro) continue;
    const dt = sim.tempo - so.inicio;
    let n = so.tempos.findIndex((t) => t > dt);
    if (n < 0) n = so.tempos.length;
    const pts = so.pontos.slice(0, Math.max(2, n)).map((p) => s.cena(p.map((q, i) => q + centro.x[i])));
    L.push({ pontos: pts, cor: so.tipo === 'foton' ? [1, 0.93, 0.55, 0.95] : [0.4, 0.9, 1, 0.95] });
  }
  // velocidade do selecionado: seta = deslocamento em 2 s de animação
  const sel = cc.find((c) => c.selecionado);
  if (sel) {
    const v = sel.corpo.v, k = sim.escalaTempo * 2 * s.s, w = s.vetorCena(v).map((q) => q * k);
    const len = Math.hypot(...w);
    if (len > 1e-3) { const f = Math.min(4, Math.max(0.3, len)) / len; L.push({ pontos: [sel.cena, sel.cena.map((q, i) => q + w[i] * f)], cor: [0.37, 0.83, 1, 0.95] }); }
  }
  // fantasma: marcador de destino, linha até o plano do equador e seta da velocidade inicial
  const f = arraste.fantasma;
  if (f?.resultado?.cena) {
    const p = f.resultado.cena, rv = s.raioVisual(f.corpo.R).r, cor = f.resultado.valido ? [0.37, 0.95, 0.75, 0.9] : [1, 0.6, 0.3, 0.9];
    const R = Math.max(1.6 * rv, 0.25), circ = [];
    for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * Math.PI; circ.push([p[0] + R * Math.cos(a), p[1], p[2] + R * Math.sin(a)]); }
    L.push({ pontos: circ, cor, fechar: true });
    if (Math.abs(p[1]) > 1e-3) L.push({ pontos: [p, [p[0], 0, p[2]]], cor: [cor[0], cor[1], cor[2], 0.5] });
    if (f.origem === 'catalogo' && f.resultado.valido) {
      try {
        const v = sim.velocidadeInicial(f.resultado.fisica, ctx.opcoesAtuais().velocidade), w = s.vetorCena(v).map((q) => q * sim.escalaTempo * 2 * s.s);
        const len = Math.hypot(...w);
        if (len > 1e-3) { const k = Math.min(4, Math.max(0.3, len)) / len; L.push({ pontos: [p, p.map((q, i) => q + w[i] * k)], cor: [0.75, 0.6, 1, 0.9] }); }
      } catch { /* referência ausente: sem seta */ }
    }
  }
  if (ui.lancarPrevia) L.push({ pontos: [ui.lancarPrevia.inicio, ui.lancarPrevia.fim], cor: ui.ferramenta === 'foton' ? [1, 0.93, 0.55, 1] : [0.4, 0.9, 1, 1] });
  // linhas e marcadores do experimento aberto (elipse de Newton, relógios, trajetórias comparadas…)
  const extras = ui.extras;
  if (extras) {
    for (const l of extras.linhas || []) if (l.pontos?.length > 1) L.push({ pontos: l.pontos.map((p) => s.cena(p)), cor: l.cor || [1, 1, 1, 0.8], fechar: l.fechar });
    for (const m of extras.marcadores || []) {
      const p = s.cena(m.x), R = 0.22, circ = [];
      for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * Math.PI; circ.push([p[0] + R * Math.cos(a), p[1], p[2] + R * Math.sin(a)]); }
      L.push({ pontos: circ, cor: m.cor || [1, 1, 1, 1], fechar: true });
    }
  }
  return L;
}
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

function atualizarMalhaSeNecessario(t, N) {
  const modo = ui.modoMalha;
  if (modo === 'oculta') return;
  const chave = `${modo}|${ui.intensidade}|${N}|${sim.escala.regiao.id}|${sim.mundo.versao}`;
  if (chave === malhaChave && !(sim.rodando && t - ultimaMalha > 33)) return;
  malhaChave = chave; ultimaMalha = t;
  const m = calcularMalha({ corpos: sim.mundo.lista(), escala: sim.escala, modo: modo === 'comparacao' ? 'embutida' : modo, N, intensidade: ui.intensidade });
  cena.atualizarMalha(m);
  const extra = m.exata === false ? ' Com vários corpos, esta superfície é uma analogia visual (soma dos perfis de cada corpo), não uma solução das equações de Einstein.' : m.exata ? ' Com um só corpo, a forma é exata (paraboloide de Flamm).' : '';
  el.legenda.textContent = `${m.legenda.texto}${extra}`;
}

function desenharQuadro(t, dt) {
  const r = sim.passo(dt);
  if (sim.rodando || r.fim) registro.amostrar(sim);
  if (r.eventos?.length) refrescar();
  ui.extras = experimentos?.extras() || null;
  cena.redimensionar(qualidade.dpr());
  const movendo = cena.moverCamera(dt);
  atualizarAmpliacao();
  const N = { alto: 121, medio: 81, baixo: 51 }[qualidade.nivel];
  atualizarMalhaSeNecessario(t, N);
  const cc = corposCena(), f = arraste.fantasma;
  cena.desenhar({
    corpos: cc,
    fantasma: f?.resultado?.cena ? { cena: f.resultado.cena, r: sim.escala.raioVisual(f.corpo.R).r, ap: aparencia(f.corpo), valido: f.resultado.valido, chi: f.corpo.chi || 0 } : null,
    cenario: [...ui.cenario, ...(ui.cenarioArraste && ui.cenarioPos ? [{ tipo: ui.cenarioArraste, cena: ui.cenarioPos, tam: 2.4, semente: 2 }] : [])],
    linhas: linhas(cc),
    malha: { visivel: ui.modoMalha !== 'oculta', alfa: ui.baixoEstimulo ? 0.5 : 0.68, plana: ui.modoMalha === 'comparacao' },
    disco: ui.disco && !ui.baixoEstimulo, ergosfera: ui.ergo, tempo: reduzido() ? 0 : t / 1000, brilhoCeu: ui.baixoEstimulo ? 0.35 : ui.brilho, exposicao: ui.baixoEstimulo ? Math.min(ui.exposicao, 0.8) : ui.exposicao
  });
  desenharRotulos(cc);
  dock?.quadro();
  if (t - ultimoPainel > 400) { ultimoPainel = t; atualizarTextosVivos(); }
  sujo = movendo;
}

function desenharRotulos(cc) {
  const frag = [];
  if (ui.rotulos) for (const c of cc) {
    const p = cena.projetar([c.cena[0], c.cena[1] + c.r * 1.15, c.cena[2]]);
    if (!p.visivel) continue;
    frag.push(`<span class="rg-rotulo${c.selecionado ? ' is-sel' : ''}" style="transform:translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)">${esc(c.nome)}</span>`);
  }
  for (const m of ui.extras?.marcadores || []) {
    if (!m.rotulo) continue;
    const q = sim.escala.cena(m.x), p = cena.projetar([q[0], q[1] + 0.3, q[2]]);
    if (!p.visivel) continue;
    frag.push(`<span class="rg-rotulo is-marcador" style="transform:translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)">${esc(m.rotulo)}</span>`);
  }
  el.rotulos.innerHTML = frag.join('');
  const f = arraste.fantasma;
  if (f && ui.ponteiro) {
    const res = f.resultado, u = unidadeDistancia(sim.escala);
    const pos = res?.fisica ? `(${res.fisica.map((q) => u.conv(q)).join('; ')}) ${u.nome}` : '—';
    el.cartao.hidden = false;
    el.cartao.classList.toggle('is-invalido', !res?.valido);
    el.cartao.innerHTML = `<b>${esc(f.corpo.nome)}</b> · ${esc(textoMassa(f.corpo.m))}<br>Posição: ${esc(pos)}<br><span class="rg-f-status">${esc(res?.valido ? (f.origem === 'universo' ? 'Solte para devolver ao universo aqui.' : 'Posicionando — ainda fora da simulação. Solte para inserir.') : res?.motivo || 'Leve até a malha do espaço-tempo.')}</span>`;
    const r = el.palco.getBoundingClientRect();
    el.cartao.style.transform = `translate(${(ui.ponteiro.x - r.left + 14).toFixed(0)}px, ${(ui.ponteiro.y - r.top + 14).toFixed(0)}px)`;
    const fora = !res;
    el.chip.hidden = !fora;
    if (fora) { el.chip.textContent = `${f.corpo.nome} · solte sobre a malha`; el.chip.style.transform = `translate(${ui.ponteiro.x}px, ${ui.ponteiro.y}px) translate(-50%, -140%)`; }
  } else if (ui.cenarioArraste && ui.ponteiro) {
    el.chip.hidden = Boolean(ui.cenarioPos); el.cartao.hidden = true;
    el.chip.textContent = `${CATALOGO[ui.cenarioArraste].nome} · solte sobre a malha`;
    el.chip.style.transform = `translate(${ui.ponteiro.x}px, ${ui.ponteiro.y}px) translate(-50%, -140%)`;
  } else { el.cartao.hidden = true; el.chip.hidden = true; }
}

/* ---------- textos que mudam com o tempo ---------- */
function atualizarTextosVivos() {
  el.relogio.textContent = `t = ${textoDuracao(sim.tempo)} · 1 s = ${textoDuracao(sim.escalaTempo)}`;
  el.status.textContent = sim.atrasado && sim.rodando ? 'O processador não acompanha esta velocidade: a simulação avança mais devagar que o pedido (a física continua correta).' : '';
  const a = sim.escala.ampliacao;
  const minimos = corposCena().filter((c) => c.minimo).map((c) => c.nome);
  el.escala.textContent = `Região: ${sim.escala.regiao.nome}. Distâncias em escala real; raios dos corpos ${a === 1 ? 'em tamanho real' : `ampliados ×${a.toLocaleString('pt-BR')}`}.${minimos.length ? ` Desenhados com tamanho mínimo (seriam menores que um ponto): ${minimos.join(', ')}.` : ''}`;
  if (!el.centro.hidden) renderCentro(ctx, ui.abaCentro);
  experimentos?.atualizarResultados();
  if (sim.rodando && ui.selecionado) renderPropriedadesSeguro();
  renderUniverso(ctx);
  const n = sim.mundo.quantidade;
  el.descricao.textContent = n ? `Universo com ${n} corpo${n > 1 ? 's' : ''}: ${sim.mundo.lista().map((c) => `${c.nome} (${textoMassa(c.m)}, a ${textoDistancia(Math.hypot(...c.x))} da origem)`).join('; ')}. Simulação ${sim.rodando ? 'rodando' : 'pausada'}.` : 'Universo vazio.';
}
function renderPropriedadesSeguro() {
  if (el.propriedades.contains(document.activeElement) && document.activeElement.matches('input, select')) return; // não atrapalha quem digita
  renderPropriedades(ctx);
}

function refrescar() {
  renderUniverso(ctx);
  renderPropriedadesSeguro();
  atualizarReferencias(ctx);
  catalogoUI?.marcar();
  el.inicio.hidden = sim.mundo.quantidade > 0 || arraste.ativo || Boolean(ui.cenarioArraste);
  el.play.textContent = sim.rodando ? '⏸ Pausar' : '▶ Iniciar';
  el.play.setAttribute('aria-pressed', String(sim.rodando));
  // Num experimento com roteiro próprio (inspiral), a escolha Newton/1PN não governa o movimento.
  const seletorModelo = $('#rg-modelo');
  seletorModelo.disabled = Boolean(sim.dinamica);
  seletorModelo.title = sim.dinamica ? `Neste experimento o movimento segue: ${sim.dinamica.nome}.` : '';
  seletorModelo.value = sim.dinamica ? 'roteiro' : sim.mundo.modelo;
  if (!el.centro.hidden) renderCentro(ctx, ui.abaCentro);
  atualizarTextosVivos();
  dock?.atualizarAgora();
}

function definirRegiao(id) {
  sim.definirRegiao(id);
  el.regiao.value = id;
  const u = unidadeDistancia(sim.escala);
  lab.querySelectorAll('[data-unidade-dist]').forEach((s) => { s.textContent = u.nome; });
  malhaChave = ''; ctx.acordar(); refrescar();
}

/* ---------- controles ---------- */
const reduzido = () => ui.reduzirMov || matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('a11y-motion-reduced') || document.body.classList.contains('a11y-motion-minimal');
el.regiao.innerHTML = REGIOES.map((r) => `<option value="${esc(r.id)}">${esc(r.nome)}</option>`).join('');
el.regiao.value = sim.escala.regiao.id;
el.regiao.addEventListener('change', () => {
  const fora = sim.mundo.lista().filter((c) => { sim.escala.definir(el.regiao.value); return !sim.escala.dentro(c.x); });
  definirRegiao(el.regiao.value);
  if (fora.length) toast(`${fora.length} corpo(s) ficaram fora da região visível; eles continuam na simulação.`);
});
el.modoMalha.addEventListener('change', () => { ui.modoMalha = el.modoMalha.value; malhaChave = ''; ctx.acordar(); });
el.intensidade.addEventListener('input', () => { ui.intensidade = 2 ** Number(el.intensidade.value); el.intensidadeTxt.textContent = `${ui.intensidade.toLocaleString('pt-BR')}×`; malhaChave = ''; ctx.acordar(); });
el.play.addEventListener('click', () => {
  if (sim.rodando) sim.pausar(); else { sim.rodar(); ui.E0 = sim.mundo.quantidade ? sim.mundo.energia() : null; ui.versaoE0 = sim.mundo.versao; }
  refrescar(); ctx.acordar();
});
$('#rg-reiniciar').addEventListener('click', () => { if (sim.reiniciar()) { toast('Universo de volta ao estado do último ▶.'); ui.selecionado = sim.mundo.obter(ui.selecionado)?.id ?? null; } else toast('Ainda não há um estado para reiniciar: aperte ▶ primeiro.'); refrescar(); ctx.acordar(); });
$('#rg-velocidade').addEventListener('change', (e) => { sim.multiplicador = Number(e.target.value); refrescar(); });
$('#rg-modelo').addEventListener('change', (e) => {
  sim.definirModelo(e.target.value);
  ui.E0 = sim.mundo.quantidade ? sim.mundo.energia() : null; ui.versaoE0 = sim.mundo.versao;
  toast(e.target.value === '1pn' ? 'Newton + correção relativística de 1ª ordem: as órbitas passam a precessar (efeito pequeno longe de corpos compactos).' : 'Gravitação de Newton.');
  refrescar();
});
$('#rg-limpar-rastros').addEventListener('click', () => { sim.rastros.clear(); ctx.acordar(); });
$('#rg-limpar-sondas').addEventListener('click', () => { sim.limparSondas(); ctx.mensagemLancar(''); ctx.acordar(); });
function abrirCentro(abrir) {
  if (abrir) dock?.fechar();
  el.centro.hidden = !abrir; $('#rg-abrir-centro').setAttribute('aria-expanded', String(abrir));
  $('#rg-abrir-centro').textContent = abrir ? 'Centro de Controle Científico ▼' : 'Centro de Controle Científico ▲';
  if (abrir) renderCentro(ctx, ui.abaCentro);
}
$('#rg-abrir-centro').addEventListener('click', () => abrirCentro(el.centro.hidden));
$('#rg-fechar-centro').addEventListener('click', () => abrirCentro(false));
el.centro.addEventListener('click', (e) => {
  const b = e.target.closest('[data-aba]');
  if (!b) return;
  ui.abaCentro = b.dataset.aba;
  el.centro.querySelectorAll('[data-aba]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  renderCentro(ctx, ui.abaCentro);
});
el.centro.addEventListener('change', (e) => { if (e.target.id === 'rg-r-avancado') { ui.rAvancado = Number(e.target.value) || 6; renderCentro(ctx, 'avancado'); } });
lab.querySelectorAll('[data-ferramenta]').forEach((b) => b.addEventListener('click', () => {
  ui.ferramenta = ui.ferramenta === b.dataset.ferramenta ? null : b.dataset.ferramenta;
  lab.querySelectorAll('[data-ferramenta]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.ferramenta === ui.ferramenta)));
  ctx.mensagemLancar(ui.ferramenta ? 'Pressione no espaço e arraste para escolher a direção.' : '', Boolean(ui.ferramenta));
}));
// configurações
const config = $('#rg-config'), abrirConfig = $('#rg-abrir-config');
abrirConfig.addEventListener('click', () => { config.hidden = !config.hidden; abrirConfig.setAttribute('aria-expanded', String(!config.hidden)); });
$('#rg-ampliacao').addEventListener('change', (e) => { ui.ampliacao = e.target.value; ctx.acordar(); refrescar(); });
$('#rg-disco').addEventListener('change', (e) => { ui.disco = e.target.checked; ctx.acordar(); });
$('#rg-ergo').addEventListener('change', (e) => { ui.ergo = e.target.checked; ctx.acordar(); });
$('#rg-rotulos-chk').addEventListener('change', (e) => { ui.rotulos = e.target.checked; ctx.acordar(); });
$('#rg-baixo-estimulo').addEventListener('change', (e) => { ui.baixoEstimulo = e.target.checked; ctx.acordar(); });
$('#rg-brilho').addEventListener('input', (e) => { ui.brilho = Number(e.target.value); ctx.acordar(); });
$('#rg-exposicao').addEventListener('input', (e) => { ui.exposicao = Number(e.target.value); ctx.acordar(); });
$('#rg-reduzir').checked = reduzido();
$('#rg-reduzir').addEventListener('change', (e) => { ui.reduzirMov = e.target.checked; if (cena) cena.camera.reduzido = reduzido(); ctx.acordar(); });
lab.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => { if (!cena) return; b.dataset.vista === 'tudo' ? cena.camera.enquadrarTudo() : cena.camera.vista(b.dataset.vista); ctx.acordar(); }));
const telaCheia = $('#rg-tela-cheia');
telaCheia.addEventListener('click', async () => {
  const ativa = document.fullscreenElement === lab || lab.classList.contains('is-tela-cheia');
  try {
    if (ativa) { if (document.fullscreenElement) await document.exitFullscreen(); lab.classList.remove('is-tela-cheia'); }
    else if (lab.requestFullscreen) await lab.requestFullscreen(); else lab.classList.add('is-tela-cheia');
  } catch { lab.classList.toggle('is-tela-cheia', !ativa); }
  telaCheia.setAttribute('aria-pressed', String(!ativa)); ctx.acordar();
});
document.addEventListener('fullscreenchange', () => { telaCheia.setAttribute('aria-pressed', String(document.fullscreenElement === lab)); ctx.acordar(); });

ctx.opcoesAtuais = () => opcoesInsercao(ctx);

sim.ouvir((tipo, d) => {
  if (tipo === 'fimModelo') { toast(d.texto || 'Fim do modelo.', 'ok'); refrescar(); }
  if (tipo === 'fusao' && experimentos?.ex) experimentos.ex.estado.fusoes = (experimentos.ex.estado.fusoes || 0) + 1;
  if (tipo === 'fusao') { toast(`Colisão: ${d.saiu === ui.selecionado ? 'o corpo selecionado' : 'dois corpos'} se fundiram (fusão simplificada: conserva massa e momento).`); if (d.saiu === ui.selecionado) ui.selecionado = d.ficou; }
  if (tipo === 'universo' || tipo === 'inserido' || tipo === 'relogio') { sujo = true; }
});

/* ---------- qualidade, cena e ciclo ---------- */
const qualidade = new ControleQualidade({ chave: 'diario-bns-relatividade-qualidade', aoMudar: () => { malhaChave = ''; atualizarNotaQualidade(); ctx.acordar(); } });
const selQualidade = $('#rg-qualidade');
selQualidade.value = qualidade.escolha;
selQualidade.addEventListener('change', () => qualidade.escolher(selQualidade.value));
function atualizarNotaQualidade() { $('#rg-qualidade-nota').textContent = `${qualidade.descricao}. Malha com ${{ alto: 121, medio: 81, baixo: 51 }[qualidade.nivel]} linhas por lado.`; }
atualizarNotaQualidade();

let ciclo = null, catalogoUI = null, experimentos = null, dock = null;
/* Miniaturas do catálogo: feitas no próprio navegador (WebGL → PNG). Uma que falhe (contexto perdido, GPU ocupada,
   imagem vazia) fica de fora e é tentada de novo depois; enquanto isso o catálogo mostra o desenho de reserva em CSS. */
let tentativasMini = 0;
function gerarMiniaturas() {
  if (!cena) return;
  let faltam = 0, novas = 0;
  for (const [tipo, c] of Object.entries(CATALOGO)) {
    if (miniaturas.get(tipo)) continue;
    let src = null;
    try { src = cena.miniatura(c.cenario ? { cenario: tipo } : { ap: aparencia({ ...c, tipo }), chi: c.chi || 0 }); } catch (erro) { console.warn('[relatividade] miniatura', tipo, erro?.message); }
    if (src) { miniaturas.set(tipo, src); novas++; } else faltam++;
  }
  if (novas && catalogoUI && !arraste.ativo) catalogoUI.desenhar();
  if (faltam && tentativasMini < 4) { tentativasMini++; setTimeout(() => requestAnimationFrame(gerarMiniaturas), 800 * tentativasMini); }
}
try {
  cena = new Cena(el.canvas, { aoPerder: () => toast('O contexto gráfico foi perdido; tentando recuperar…', 'erro'), aoRestaurar: () => { malhaChave = ''; gerarMiniaturas(); ctx.acordar(); } });
  cena.camera.reduzido = reduzido();
  gerarMiniaturas();
} catch (erro) {
  cena = null; el.fallback.hidden = false; el.inicio.hidden = true;
  console.warn('[relatividade] WebGL2 indisponível:', erro?.message);
}
catalogoUI = montarCatalogo(ctx);
ligarOpcoes(ctx);
ligarUniverso(ctx);
ligarPropriedades(ctx);
if (cena) ligarInteracao(ctx);
dock = ctx.dock = criarDock(ctx);
experimentos = ctx.experimentos = criarExperimentos(ctx);
refrescar();
// endereço com ?experimento=…&nivel=… abre o experimento direto (links do professor e dos tópicos da biblioteca)
try {
  const q = new URLSearchParams(location.search), id = q.get('experimento');
  if (id && !experimentos.abrir(id, { nivel: q.get('nivel') })) toast('Experimento não encontrado no endereço; abrindo o modo livre.', 'erro');
} catch (erro) { console.warn('[relatividade] endereço', erro); }

if (cena) {
  ciclo = criarCiclo({
    quadro: (t, dt) => desenharQuadro(t, dt),
    nivel: () => qualidade.nivel,
    precisaDesenhar: () => sujo || sim.rodando || arraste.ativo || Boolean(ui.cenarioArraste) || Boolean(ui.lancarPrevia) || (ui.disco && !reduzido() && sim.mundo.lista().some((c) => c.classe === 'buraco-negro')),
    aoMedir: (ms) => { if (qualidade.escolha === 'auto') qualidade.decidir(qualidade.adaptador.registrar(ms, performance.now()), performance.now()); },
    aoFalhar: (erro) => { console.error(erro); toast('A cena 3D encontrou um erro e foi pausada. Recarregue a página.', 'erro'); }
  });
  ciclo.iniciar();
  new ResizeObserver(() => ctx.acordar()).observe(el.palco);
  const base = lab.querySelector('.rg-base'); // o Centro de Controle fica logo acima da barra de controles
  new ResizeObserver(() => lab.style.setProperty('--rg-base-h', `${base.offsetHeight}px`)).observe(base);
}

// gancho para testes automatizados e medições (como __cosmos e __fis nos outros laboratórios)
window.__rg = { sim, arraste, ui, ctx, registro, get cena() { return cena; }, get experimentos() { return experimentos; }, get dock() { return dock; } };
