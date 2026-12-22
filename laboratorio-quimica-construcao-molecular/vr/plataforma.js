/* Diário dos BNs — Construção molecular VR: a interface do laboratório em volta do aluno.
   A mesma organização do laboratório do computador, aberta como uma grande plataforma digital:
     • barra superior: título, modos (Geometria · Polaridade · Forças), Exemplos e Experimentos;
     • à esquerda: a doca de painéis (Elementos, Molécula, Exibir, Aprender) e o painel aberto;
     • à direita: a barra de ferramentas de construção;
     • no centro: a bancada 3D com a grade — o próprio palco do laboratório.
   Todos os painéis ESPELHAM os elementos do laboratório (botões, textos, estados) e mirar + A clica nos botões
   originais. Os painéis acompanham o corpo do aluno (não a cabeça): ao andar, a interface vai junto. */
import { curto, maiusculas, PASSOS_CURTOS } from './simples.js?v=construcao-20261221-4';
import { PainelTexto, PainelProprio, retanguloArredondado, eixosVoltadosPara, FONTE } from './painel.js?v=construcao-20261221-4';
import { PainelEspelho, TEMAS, imagemSvg } from './espelho.js?v=construcao-20261221-4';
import { TabelaVR } from './tabela.js?v=construcao-20261221-4';
import { paraQuimica } from './matematica.js?v=construcao-20261221-4';
import { MenuVR } from './menu.js?v=construcao-20261221-4';
import { TutorialVR, PASSOS_TUTORIAL, PASSOS_TUTORIAL_DOIS } from './tutorial.js?v=construcao-20261221-4';
import { ComandosVR } from './comandos.js?v=construcao-20261221-4';
import { alternarMenuA } from './dois-botoes.js?v=construcao-20261221-4';
import { PainelLigacoes, analisarSelecao } from './ligacoes.js?v=construcao-20261221-4';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
const CL = TEMAS.claro, ES = TEMAS.escuro;
const RAD = Math.PI / 180, RES_LUGAR = { ang: 0, y: 1.2, R: 1.9 };
/* lugares em volta do corpo: ângulo (graus, positivo = esquerda), altura e distância (m) */
export const LUGARES = {
  barra: { ang: 0, y: 2.7, R: 2.6 },
  doca: { ang: 66, y: 1.45, R: 2.05 },
  painel: { ang: 37, y: 1.5, R: 2.1 },
  categoria: { ang: 36, y: 1.5, R: 1.85 }, // painéis de texto um pouco mais perto: letras maiores no campo de visão
  ferramentas: { ang: -40, y: 1.45, R: 2.05 },
  comandos: { ang: -60, y: 1.5, R: 2.0 }, // a barra de comandos virtual (esquema de dois botões)
  comandosChip: { ang: -56, y: 0.95, R: 2.0 },
  menu: { ang: -14, y: 1.7, R: 2.2 },
  /* visão limpa: os painéis abrem onde o aluno está olhando (o ângulo vem do olhar), na altura dos olhos */
  menuLimpo: { ang: 0, y: 1.58, R: 2.15 }, cancelar: { ang: -26, y: 1.95, R: 1.7 },
  centro: { ang: 0, y: 1.62, R: 1.9 },
  tutorial: { ang: -24, y: 1.98, R: 2.25 },
  aviso: { ang: 0, y: 2.05, R: 2.3 }
};

export class Plataforma {
  /** ctx: { api, anunciar, sair, recentrar, banc: () => matriz, camera, entrada, ajustes, aplicarAjuste(k), qualidade, modo(), alvo(), pego() } */
  constructor(E, ctx) {
    Object.assign(this, ctx);
    this.menu = null; this.oculto = false; this.anc = {}; this.comandosAbertos = false; this.ferrAberta = false;
    /* o estado do laboratório é lido da página só quando ela muda (antes: ~15 buscas no documento por quadro) */
    this.domMudou = true;
    this.obsDom = new MutationObserver(() => { this.domMudou = true; });
    this.obsDom.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class', 'disabled', 'aria-selected', 'aria-pressed', 'data-modo'] });
    this.criar(E);
    if (this.limpo) { this.catInicial = this.categoriaAtiva; this.fecharCategoria(); } // começa só com o experimento: os menus vêm com o A
    else this.abrirCategoria('elementos'); // como o aluno começa no computador: a tabela à mão
  }
  criar(E) {
    this.E = E;
    const modo = () => this.api.labEl?.dataset.modo || this.api.S.modo;
    this.barra = new PainelProprio(E, { px: [2816, 256], metros: [3.3, 0.3], desenhar: (c, W, H, m) => this.desenharBarra(c, W, H, m) });
    this.doca = new PainelProprio(E, { px: [352, 1152], metros: [0.44, 1.44], desenhar: (c, W, H, m) => this.desenharDoca(c, W, H, m) });
    this.ferr = new PainelProprio(E, { px: [192, 1152], metros: [0.3, 1.8], desenhar: (c, W, H, m) => this.desenharFerramentas(c, W, H, m) });
    this.dica = new PainelTexto(E, { px: [512, 160], metros: [0.56, 0.175] });
    this.tabela = new TabelaVR(E, { larguraM: 1.9 });
    const passos = () => PASSOS_CURTOS[this.api.S.exp] || null;
    this.categoria = new PainelEspelho(E, { fonte: () => $('.pnl-painel'), px: [1024, 1280], metros: [1.2, 1.5], modo, fechar: false, passos });
    this.menuEx = new PainelEspelho(E, { fonte: () => $('#cm-menu-ex'), px: [1024, 1152], metros: [1.25, 1.406], titulo: 'Exemplos', modo });
    this.menuExp = new PainelEspelho(E, { fonte: () => $('#cm-menu-exp'), px: [1024, 1152], metros: [1.25, 1.406], titulo: 'Testes', modo });
    this.pop = new PainelEspelho(E, { fonte: () => $('#cm-pop'), px: [1024, 900], metros: [0.8, 0.703], modo, fechar: false });
    this.avisoGeo = new PainelEspelho(E, { fonte: () => $('#cm-aviso'), px: [1024, 320], metros: [1.0, 0.3125], modo, fechar: false });
    this.dois = new PainelEspelho(E, { fonte: () => $('#cm-2d'), px: [1024, 1024], metros: [1.4, 1.4], modo, fechar: false });
    this.res = new PainelEspelho(E, { fonte: () => $('#cm-res'), px: [1024, 640], metros: [1.1, 0.6875], modo, fechar: false });
    this.comandos = new ComandosVR(E, this, (id) => this.comando(id));
    const lig = this.ligacoes;
    this.ligacoes = new PainelLigacoes(E);
    if (lig?.aberta) { this.ligacoes.angulo = lig.angulo; this.ligacoes.abrir(lig.dados); }
    if (this.comandosEscondida) this.comandos.escondida = true;
    this.espelhos = [this.pop, this.avisoGeo, this.dois, this.res, this.menuEx, this.menuExp, this.categoria];
    // menu D e tutorial: o que é só do VR (configurações, calibração, passo a passo) mora aqui
    const estado = this.menuD ? { aberto: this.menuD.aberto, calib: this.menuD.calib, z: this.menuD.zFicha } : null;
    this.menuD = new MenuVR(E, { api: this.api, plat: () => this, anunciar: (...a) => this.anunciar(...a), sair: () => this.sair(), entrada: this.entrada, ajustes: this.ajustes, aplicarAjuste: (k) => this.aplicarAjuste(k), qualidade: this.qualidade, modo: () => this.modo(), alvo: () => this.alvo(), pego: () => this.pego(), iniciarTutorial: () => this.iniciarTutorial() });
    if (estado) Object.assign(this.menuD, { aberto: estado.aberto, calib: estado.calib, zFicha: estado.z });
    const tut = this.tutorial;
    this.tutorial = new TutorialVR(E, { passos: this.ajustes.doisBotoes ? PASSOS_TUTORIAL_DOIS : PASSOS_TUTORIAL });
    if (tut) Object.assign(this.tutorial, { ativo: tut.ativo, i: tut.i, feitoAte: tut.feitoAte, acoes: tut.acoes, inicio: tut.inicio });
  }
  recriar(E) { this.criar(E); }
  /** visão limpa (padrão nos dois botões): nenhum painel fixo; o A traz o menu e cada painel some quando não serve mais */
  get limpo() { return !!(this.ajustes.doisBotoes && !this.ajustes.paineis); }
  get ferrAVista() { return this.limpo ? this.ferrAberta : !this.ferrOculta; }
  /** guarda para onde o aluno olha agora: o painel `chave` abre ali (graus em relação ao corpo; positivo = esquerda) */
  ancorar(chave, desvio = 0) { const f = this.olhar?.(); if (f) this.anc[chave] = Math.atan2(-f[0], -f[2]) / RAD - (this.rumoCorpo || 0) / RAD + desvio; }
  lugar(normal, chave, limpo = normal) { return this.limpo && this.anc[chave] != null ? { ...LUGARES[limpo], ang: this.anc[chave] } : LUGARES[normal]; }
  fecharCategoria() { if (this.categoriaAtiva) $('.pnl-painel .pnl-x')?.click(); }
  /** A na visão limpa: fecha a janela ou o painel aberto */
  fecharPaineis() {
    if (this.pop.visivel) { $('#cm-pop .cm-pop-x')?.click(); return true; }
    if (this.dois.visivel) { $('#cm-2d-fechar')?.click(); return true; }
    if (this.categoriaAtiva) { this.fecharCategoria(); return true; }
    return false;
  }
  /** ao sair do VR: para de observar a página e devolve o painel que estava aberto no computador */
  desligar() { this.obsDom.disconnect(); for (const e of this.espelhos) e.obs.disconnect(); if (this.catInicial && !this.categoriaAtiva) this.abrirCategoria(this.catInicial); }
  lerDom() {
    this.domMudou = false;
    const vis = (sel) => { const e = $(sel); return !!e && !e.hidden; };
    this.dom = { cat: this.categoriaAtiva, pop: vis('#cm-pop'), aviso: vis('#cm-aviso'), dois: vis('#cm-2d'), res: vis('#cm-res'),
      modos: $$('.cm-modos [data-modo]').map((b) => b.getAttribute('aria-selected')).join(),
      doca: $$('.pnl-trilho .pnl-categoria').map((b) => `${b.dataset.categoria}${b.classList.contains('is-ativa')}`).join(),
      ferr: $$('#cm-ferramentas button').map((b) => `${b.getAttribute('aria-pressed')}${b.disabled}`).join() };
  }
  /** painel fechado há mais de 20 s devolve a imagem e a textura (até ~20 MB cada); ao reabrir, é redesenhado */
  liberarFechados(agora) {
    if (agora < (this.proximaLimpeza || 0)) return;
    this.proximaLimpeza = agora + 2000;
    for (const p of [this.barra, this.doca, this.ferr, this.comandos.barra, this.menuD.painel, this.ligacoes.painel, this.tutorial.painel, this.tabela, ...this.espelhos]) {
      if (p.visivel) { p.usado = agora; continue; }
      const t = p.p || p.painel;
      if (t.ocupado && agora - (p.usado ??= agora) > 20000) p.liberar();
    }
  }
  get categoriaAtiva() { const p = $('.pnl-painel'); return p && !p.hidden ? $('.pnl-trilho .pnl-categoria.is-ativa')?.dataset.categoria || null : null; }
  abrirCategoria(id) { if (this.limpo) this.ancorar('cat', 34); if (this.categoriaAtiva !== id) $(`.pnl-trilho .pnl-categoria[data-categoria="${id}"]`)?.click(); }
  alternarElementos() { if (this.categoriaAtiva === 'elementos') $('.pnl-painel .pnl-x')?.click(); else { this.oculto = false; this.abrirCategoria('elementos'); } return this.categoriaAtiva === 'elementos'; }
  alternarPaineis() { this.oculto = !this.oculto; if (this.oculto) { this.menu = null; this.menuD.fechar(); } return !this.oculto; }
  /** D: com os painéis ocultos, mostra-os de novo; senão abre/fecha o menu do laboratório */
  alternarMenu() {
    if (this.oculto) { this.oculto = false; return 'paineis'; }
    const ab = this.menuD.alternar();
    if (ab) this.menu = null;
    return ab ? 'aberto' : 'fechado';
  }
  /* ---------- tutorial ---------- */
  contextoTutorial() {
    const { b, S } = this.api;
    return { atomos: () => b.atomos.size, ligacoes: () => b.ligacoes.size, arrastou: () => !!S.drag?.moveu, pos: () => this.corpoPos || [0, 0, 0],
      alvo: () => this.alvo(), menuEx: () => this.menu === 'ex', categoria: () => this.categoriaAtiva, menuD: () => this.menuD.visivel };
  }
  iniciarTutorial() { this.oculto = false; this.tutorial.passos = this.ajustes.doisBotoes ? PASSOS_TUTORIAL_DOIS : PASSOS_TUTORIAL; this.tutorial.iniciar(this.contextoTutorial()); this.anunciar('Tutorial', 'Siga o cartão à sua direita. Cada passo avança quando você faz o que ele pede.', 3600); }
  atualizarTutorial(desceu) {
    const t = this.tutorial, antes = t.ativo;
    t.atualizar(desceu, this.contextoTutorial());
    if (antes && !t.ativo && t.concluido) this.anunciar('Tutorial concluído', 'A abre o menu; o tutorial pode ser refeito quando quiser.', 3600);
  }

  /* ---------- posições (presas ao corpo) ---------- */
  colocar(painel, lugar, olho, corpo) {
    const a = corpo.rumo + lugar.ang * RAD;
    const c = [corpo.pos[0] - Math.sin(a) * lugar.R, corpo.pos[1] + lugar.y, corpo.pos[2] - Math.cos(a) * lugar.R];
    const d = [olho[0] - c[0], olho[1] - c[1], olho[2] - c[2]], L = Math.hypot(...d) || 1;
    const ax = eixosVoltadosPara(d.map((x) => x / L));
    painel.c = c; painel.direita = ax.direita; painel.cima = ax.cima; painel.normal = d.map((x) => x / L);
  }
  /** a janela de ligação fica entre o aluno e os dois átomos, um pouco acima deles: legível e sem escondê-los */
  colocarPop(corpo, olho) {
    const p = this.api.popover?.();
    const { b, palco } = this.api, banc = this.banc();
    const ids = p ? [p.ia, p.ib].filter((id) => b.atomo(id)) : [];
    if (!ids.length) { this.colocar(this.pop, LUGARES.centro, olho, corpo); return; }
    const pts = ids.map((id) => paraQuimica(banc.M, palco.vis.get(id)?.p || b.atomo(id).p));
    const m = pts.reduce((s, q) => s.map((x, i) => x + q[i] / pts.length), [0, 0, 0]);
    const d0 = [m[0] - olho[0], m[1] - olho[1], m[2] - olho[2]], D = Math.hypot(...d0) || 1;
    const dist = Math.min(1.6, Math.max(0.9, D - 0.5));
    const c = [olho[0] + d0[0] / D * dist, olho[1] + d0[1] / D * dist + this.pop.metros[1] / 2 + 0.12, olho[2] + d0[2] / D * dist];
    const d = [olho[0] - c[0], olho[1] - c[1], olho[2] - c[2]], L = Math.hypot(...d) || 1;
    Object.assign(this.pop, { c, ...eixosVoltadosPara(d.map((x) => x / L)) });
  }

  /* ---------- quadro a quadro ---------- */
  atualizar(dt, corpo, olho) {
    if (this.domMudou) this.lerDom();
    const D = this.dom, cat = D.cat, limpo = this.limpo, levando = limpo && !!this.segurando?.(); // levando um átomo: os painéis saem da frente
    if (levando && !this.levava) this.ancorar('cancelar', LUGARES.cancelar.ang);
    this.levava = levando;
    if (cat !== this.ultimaCat) { this.ultimaCat = cat; this.categoria.rolagem = 0; this.categoria.sujo = true; } // outra categoria começa do topo
    this.tabela.visivel = !this.oculto && !levando && cat === 'elementos';
    this.categoria.visivel = !this.oculto && !levando && !!cat && cat !== 'elementos';
    this.doca.visivel = !this.oculto && !limpo; this.ferr.visivel = !this.oculto && this.ferrAVista; this.barra.visivel = !limpo;
    if (limpo) this.comandos.mostrarLimpo(this.comandosAbertos, levando); else this.comandos.mostrar(!!this.ajustes.doisBotoes);
    this.menuEx.visivel = this.menu === 'ex'; this.menuExp.visivel = this.menu === 'exp';
    this.pop.visivel = D.pop; this.avisoGeo.visivel = D.aviso; this.dois.visivel = D.dois; this.res.visivel = D.res;
    this.corpoPos = corpo.pos; this.rumoCorpo = corpo.rumo;
    // só o que está à vista é posicionado
    const por = (p, lugar) => { if (p.visivel) this.colocar(p, lugar, olho, corpo); };
    por(this.barra, LUGARES.barra);
    por(this.doca, LUGARES.doca);
    por(this.tabela, this.lugar('painel', 'cat'));
    por(this.categoria, this.lugar('categoria', 'cat'));
    por(this.ferr, this.lugar('ferramentas', 'ferr'));
    por(this.comandos.barra, this.lugar('comandos', 'cmd'));
    por(this.comandos.chip, levando ? this.lugar('comandosChip', 'cancelar', 'cancelar') : LUGARES.comandosChip);
    por(this.menuEx, this.lugar('menu', 'menu', 'menuLimpo')); por(this.menuExp, this.lugar('menu', 'menu', 'menuLimpo'));
    por(this.avisoGeo, LUGARES.aviso);
    por(this.dois, this.lugar('centro', 'menu'));
    por(this.res, RES_LUGAR);
    if (this.pop.visivel) this.colocarPop(corpo, olho);
    this.menuD.atualizar((p) => this.colocar(p, this.lugar('menu', 'menu', 'menuLimpo'), olho, corpo));
    if (this.ligacoes.aberta) this.colocar(this.ligacoes.painel, { ang: this.ligacoes.angulo / RAD - corpo.rumo / RAD, y: 1.55, R: 2.0 }, olho, corpo);
    this.ligacoes.atualizar();
    this.tutorial.painel.visivel = this.tutorial.ativo && !this.menuD.visivel;
    if (this.tutorial.painel.visivel) { this.colocar(this.tutorial.painel, LUGARES.tutorial, olho, corpo); this.tutorial.painel.atualizar(this.tutorial.assinatura()); }
    this.tabela.atualizar(dt);
    // os painéis próprios são redesenhados só quando o estado do laboratório muda
    const S = this.api.S;
    if (this.barra.visivel) this.barra.atualizar(`${D.modos}|${this.menu}|${S.exp ? 'exp' : ''}|${this.menuD.visivel}`);
    if (this.doca.visivel) this.doca.atualizar(`${D.doca}|${this.oculto}`);
    if (this.ferr.visivel) this.ferr.atualizar(D.ferr);
    this.comandos.atualizar();
    for (const e of this.espelhos) e.atualizar();
    this.liberarFechados(performance.now());
  }

  /** o que está na mira: painéis primeiro (ficam por cima de tudo) */
  acertar(raio) {
    let melhor = null;
    const tenta = (a, extra) => { if (a && (!melhor || a.t < melhor.t)) melhor = { ...a, ...extra }; };
    const m = this.menuD.acertar(raio);
    if (m) return m;
    const lg = this.ligacoes.acertar(raio);
    if (lg) return lg;
    const cm = this.comandos.acertar(raio);
    if (cm) return cm;
    for (const p of [this.pop, this.avisoGeo, this.dois, this.res, this.menuEx, this.menuExp]) { const a = p.acertar(raio); if (a) return { tipo: 'painel', ...a }; }
    const tu = this.tutorial.painel.acertar(raio);
    if (tu) return { tipo: 'painel', ...tu };
    for (const p of [this.barra, this.doca, this.ferr, this.categoria]) tenta(p.acertar(raio), { tipo: 'painel' });
    const tb = this.tabela.acertar(raio);
    if (tb) tenta(tb, tb.fechar ? { tipo: 'painel', painel: this.tabela, regiao: 'fechar' } : { tipo: 'tabela' });
    return melhor;
  }
  marcar(mira) {
    for (const p of [this.barra, this.doca, this.ferr, ...this.espelhos]) p.marcarMira(mira?.tipo === 'painel' && mira.painel === p ? mira.regiao : null);
    this.tabela.marcar(mira?.tipo === 'tabela' ? mira : mira?.painel === this.tabela ? { fechar: true } : null);
    this.miraFerr = mira?.painel === this.ferr ? mira.info : null;
    this.menuD.marcar(mira);
    this.comandos.marcar(mira);
    this.ligacoes.marcar(mira);
    this.tutorial.painel.marcarMira(mira?.painel === this.tutorial.painel ? mira.regiao : null);
  }
  /** A num botão de painel */
  clicar(mira) {
    const r = mira.regiao;
    if (!r) return;
    if (mira.painel === this.menuD.painel) { this.menuD.clicar(mira); return; }
    if (mira.painel === this.ligacoes.painel) { this.ligacoes.clicar(mira); return; }
    if (this.comandos.paineis.includes(mira.painel)) { this.comandos.clicar(mira); return; }
    if (mira.painel === this.tutorial.painel) { if (r === 'tut:pular') this.tutorial.pular(this.contextoTutorial()); else if (r === 'tut:sair') { this.tutorial.sair(); this.anunciar('Tutorial encerrado', 'D → Tutorial recomeça.'); } return; }
    if (mira.painel === this.tabela) { $('.pnl-painel .pnl-x')?.click(); return; }
    if (r === 'rolar:cima' || r === 'rolar:baixo') { mira.painel.rolar(r === 'rolar:cima' ? -360 : 360); return; }
    if (typeof r !== 'string') { // botão original do laboratório
      // câmera do computador (órbita) não existe no óculos: os mesmos botões fazem o equivalente no VR
      const cam = { 'cm-zoom-mais': () => this.camera.tamanho(1.2), 'cm-zoom-menos': () => this.camera.tamanho(1 / 1.2), 'cm-centralizar': () => this.camera.centralizar(), 'cm-cima': () => this.camera.cima() }[r.id];
      if (cam && this.camera) { cam(); return; }
      const eraMenu = mira.painel === this.menuEx || mira.painel === this.menuExp;
      r.click();
      if (eraMenu) this.menu = null;
      return;
    }
    if (r === 'ex' || r === 'exp') { this.menu = this.menu === r ? null : r; if (this.menu) this.menuD.fechar(); }
    else if (r === 'menuD') this.alternarMenu();
    else if (r === 'recentrar') this.recentrar();
    else if (r === 'sair') this.sair();
    else if (r === 'ocultar') this.alternarPaineis();
  }
  get comandosEscondida() { return this.comandos?.escondida || this._cEsc || false; }
  set comandosEscondida(v) { this._cEsc = v; if (this.comandos) { this.comandos.escondida = v; this.comandos.barra.sujo = true; } }
  modoAtual() { return this.api.labEl?.dataset.modo || this.api.S.modo; }
  /** um botão da barra de comandos virtual (comandos.js): todos fazem uma ação real */
  comando(id) {
    const { api, camera } = this, { S, b } = api;
    const lab = (sel) => { const e = $(sel); if (e && !e.disabled) { e.click(); return true; } return false; };
    const dica = (t, d) => this.anunciar(t, d, 3200);
    const abrirLig = (ia, ib, titulo, texto) => { api.abrirPopover?.(ia, ib); dica(titulo, texto); };
    switch (id) {
      case 'aproximar': camera?.tamanho(1.2); break;
      case 'afastar': camera?.tamanho(1 / 1.2); break;
      case 'girar-e': camera?.orbitar(-1); break;
      case 'girar-d': camera?.orbitar(1); break;
      case 'centralizar': camera?.centralizar(); break;
      case 'reiniciar': camera?.reiniciar(); break;
      case 'adicionar': this.oculto = false; this.menuD.abrir('disponiveis'); dica('Adicionar elemento', 'Aponte um elemento e use Pular para pegar. Leve até a bancada e use Pular de novo.'); break;
      case 'remover': if (S.sel.size || S.selLig != null) { api.excluir(); } else dica('Nada selecionado', 'Mire um átomo, use Pular, espere um instante e use Pular de novo para selecioná-lo.'); break;
      case 'criar-lig': {
        const ids = [...S.sel].filter((x) => b.atomo(x));
        if (ids.length === 2) abrirLig(ids[0], ids[1], 'Criar ligação', 'Escolha o tipo na janela: simples, dupla, tripla… com Pular.');
        else dica('Escolha dois átomos', 'Use Pular num átomo (pegar e soltar sem mexer) e Pular em outro: a janela de ligação abre.');
        break;
      }
      case 'remover-lig': case 'tipo-lig': {
        const l = S.selLig != null ? b.ligacao(S.selLig) : null, ids = [...S.sel].filter((x) => b.atomo(x));
        const par = l ? [l.a, l.b] : ids.length === 2 && b.entre(ids[0], ids[1]) ? ids : null;
        if (par) abrirLig(par[0], par[1], id === 'remover-lig' ? 'Remover ligação' : 'Tipo da ligação', id === 'remover-lig' ? 'Escolha "Remover" na janela com Pular.' : 'Escolha o novo tipo na janela com Pular.');
        else dica('Escolha uma ligação', 'Mire a ligação (o bastão entre dois átomos) e use Pular.');
        break;
      }
      case 'desfazer': lab('#cm-desfazer'); break;
      case 'refazer': lab('#cm-refazer'); break;
      case 'cancelar': this.cancelar?.(); break;
      case 'tabela': this.oculto = false; this.menuD.fechar(); this.alternarElementos(); break;
      case 'ferramentas': if (this.limpo) { this.ferrAberta = !this.ferrAberta; this.anc.ferr = (this.anc.cmd ?? LUGARES.comandos.ang) + 21; } else this.ferrOculta = !this.ferrOculta; this.oculto = false; dica(!this.ferrAVista ? 'Ferramentas escondidas' : 'Ferramentas à vista', 'Pelo botão Ferramentas da barra de comandos.'); break;
      case 'informacoes': if (this.menuD.aberto === 'propriedades') this.menuD.fechar(); else { this.oculto = false; this.menuD.abrir('propriedades'); } break;
      case 'geometria': lab('.cm-modos [data-modo="construir"]'); break;
      case 'polaridade': lab('.cm-modos [data-modo="polaridade"]'); break;
      case 'menu': alternarMenuA(this); break;
      default: break;
    }
  }
  /** R1: confirma a ligação mais adequada na janela de ligação aberta */
  confirmar() {
    if (!this.pop.visivel) return false;
    const op = $$('#cm-pop .cm-pop-op').find((b) => b.querySelector('em')) || $('#cm-pop .cm-pop-op:not(.is-atual)');
    op?.click();
    return !!op;
  }
  /** dois cliques no Pular: a aba Ligações Químicas, ao lado da direção do olhar (a bancada continua à vista).
      alvo: o que estava na mira; levando: elemento preso à mira, se houver. Não altera a bancada. */
  abrirLigacoes(alvo, levando = null) {
    const { b, S } = this.api;
    let ids = [...S.sel];
    const l = S.selLig != null ? b.ligacao(S.selLig) : null;
    if (l) ids.push(l.a, l.b);
    if (alvo?.tipo === 'atomo') ids.push(alvo.id);
    else if (alvo?.tipo === 'ligacao') { const x = b.ligacao(alvo.id); if (x) ids = [x.a, x.b]; }
    ids = [...new Set(ids)].filter((id) => b.atomo(id));
    const z = levando || (alvo?.tipo === 'tabela' ? alvo.z : null);
    this.api.fecharPopover?.(); this.menu = null; this.menuD.fechar(); this.oculto = false;
    const olhar = this.olhar?.() || [0, 0, -1];
    this.ligacoes.angulo = Math.atan2(-olhar[0], -olhar[2]) - 32 * RAD;
    this.ligacoes.abrir(analisarSelecao(b, ids, z));
  }
  /** B: fecha o que estiver aberto, do mais recente para o mais antigo */
  voltar() {
    if (this.ligacoes.aberta) { this.ligacoes.fechar(); return true; }
    if (this.pop.visivel) { $('#cm-pop .cm-pop-x')?.click(); return true; }
    if (this.menuD.voltar()) return true;
    if (this.menu) { this.menu = null; return true; }
    if (this.dois.visivel) { $('#cm-2d-fechar')?.click(); return true; }
    if (this.categoriaAtiva) { this.fecharCategoria(); return true; }
    return false;
  }
  /** joystick sobre um painel com rolagem */
  rolar(mira, dy) { if (mira?.painel?.rolar) { mira.painel.rolar(dy); return true; } return false; }

  pintar(olho) {
    this.barra.pintar(olho); this.doca.pintar(olho); this.ferr.pintar(olho);
    this.tabela.pintar(olho); this.categoria.pintar(olho);
    for (const p of [this.menuEx, this.menuExp, this.dois, this.res, this.avisoGeo, this.pop]) p.pintar(olho);
    this.tutorial.painel.pintar(olho);
    this.menuD.pintar(olho);
    this.comandos.pintar(olho);
    this.ligacoes.pintar(olho);
    const m = this.miraFerr;
    if (m?.dica && this.ferr.visivel) { // dica da ferramenta, como no computador (à esquerda da barra)
      if (this.dicaTexto !== m.dica) {
        this.dicaTexto = m.dica;
        this.dica.desenhar((c, W, H) => { retanguloArredondado(c, 4, 4, W - 8, H - 8, 22); c.fillStyle = '#15192a'; c.fill(); c.fillStyle = '#ece8df'; c.font = `800 72px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.dica, W / 2, H / 2, W - 40); });
      }
      const f = this.ferr, v = 0.5 - (m.y + m.h / 2) / f.p.px[1];
      const c = [0, 1, 2].map((i) => f.c[i] + f.cima[i] * v * f.metros[1] - f.direita[i] * (f.metros[0] / 2 + this.dica.metros[0] / 2 + 0.03));
      this.dica.pintar(olho, { c, direita: f.direita, cima: f.cima });
    }
  }

  /* ---------- desenho dos painéis próprios, no estilo do laboratório ---------- */
  desenharBarra(c, W, H, mira) {
    const regs = [];
    retanguloArredondado(c, 3, 3, W - 6, H - 6, 40); c.fillStyle = CL.fundo; c.fill(); c.lineWidth = 3; c.strokeStyle = CL.borda; c.stroke();
    c.textBaseline = 'middle'; c.textAlign = 'left';
    const bh = 176, by = (H - bh) / 2, NOMES = { construir: 'GEOMETRIA', polaridade: 'POLAR', forcas: 'FORÇAS' };
    const itens = [
      ...$$('.cm-modos [data-modo]').map((b) => ({ el: b, texto: NOMES[b.dataset.modo] || maiusculas(curto(txt(b))), ativo: b.getAttribute('aria-selected') === 'true' })),
      { id: 'ex', texto: 'EXEMPLOS', ativo: this.menu === 'ex' }, { id: 'exp', texto: 'TESTES', ativo: this.menu === 'exp' },
      { id: 'menuD', texto: 'MENU', ativo: this.menuD.visivel }, { id: 'recentrar', texto: 'CENTRO' }, { id: 'sair', texto: 'SAIR' }
    ];
    let tam = 68;
    const largura = () => { c.font = `800 ${tam}px ${FONTE}`; return itens.reduce((s, i) => s + c.measureText(i.texto).width + 56 + 16, -16); };
    while (tam > 40 && largura() > W - 40) tam -= 2;
    let x = (W - largura()) / 2;
    for (const i of itens) {
      const w = c.measureText(i.texto).width + 56, naMira = mira && (mira === i.el || mira === i.id);
      retanguloArredondado(c, x, by, w, bh, 40);
      c.fillStyle = naMira ? CL.mira : i.ativo ? CL.ativo : CL.chip; c.fill();
      c.lineWidth = 4; c.strokeStyle = naMira ? CL.texto : CL.chipBorda; c.stroke();
      c.fillStyle = naMira ? '#15192a' : i.ativo ? CL.ativoTexto : CL.texto; c.fillText(i.texto, x + 28, H / 2 + 3);
      regs.push({ x, y: by, w, h: bh, el: i.el || null, id: i.id || null });
      x += w + 16;
    }
    return regs;
  }
  desenharDoca(c, W, H, mira) {
    const regs = [];
    retanguloArredondado(c, 3, 3, W - 6, H - 6, 34); c.fillStyle = '#ecebe8'; c.fill(); c.lineWidth = 3; c.strokeStyle = CL.borda; c.stroke();
    let y = 18;
    const item = (el, texto, icone, ativo, id) => {
      const h = 180, naMira = mira && (mira === el || mira === id);
      retanguloArredondado(c, 16, y, W - 32, h, 22);
      c.fillStyle = naMira ? CL.mira : ativo ? '#f6ecd6' : 'rgba(0,0,0,0)'; c.fill();
      if (ativo || naMira) { c.lineWidth = 4; c.strokeStyle = CL.latao; c.stroke(); }
      if (icone) { const im = imagemSvg(icone, CL.texto, () => { this.doca.sujo = true; }); if (im.pronta) c.drawImage(im, W / 2 - 44, y + 20, 88, 88); }
      c.fillStyle = CL.texto; c.font = `800 52px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(maiusculas(texto === 'Elementos' ? 'Tabela' : curto(texto)), W / 2, y + 142, W - 36);
      regs.push({ x: 16, y, w: W - 32, h, el, id });
      y += h + 12;
    };
    // "Aprender" é só texto explicativo: fica no laboratório convencional
    const cats = $$('.pnl-trilho .pnl-categoria').filter((b) => !b.classList.contains('pnl-ocultar') && b.dataset.categoria !== 'aprender');
    for (const b of cats) item(b, txt(b), b.querySelector('svg'), b.classList.contains('is-ativa') && !this.oculto, null);
    y = H - 216;
    c.strokeStyle = CL.borda; c.lineWidth = 2; c.beginPath(); c.moveTo(24, y - 12); c.lineTo(W - 24, y - 12); c.stroke();
    item(null, this.oculto ? 'Mostrar' : 'Ocultar', $('.pnl-trilho .pnl-ocultar svg'), false, 'ocultar');
    return regs;
  }
  desenharFerramentas(c, W, H, mira) {
    const regs = [];
    retanguloArredondado(c, 3, 3, W - 6, H - 6, 40); c.fillStyle = '#121620'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(236,232,223,0.14)'; c.stroke();
    let y = 22;
    const grupos = $$('#cm-ferramentas .cm-ferr-g');
    grupos.forEach((g, gi) => {
      if (gi) { c.strokeStyle = 'rgba(236,232,223,0.16)'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, y + 6); c.lineTo(W - 30, y + 6); c.stroke(); y += 18; }
      for (const b of g.querySelectorAll('button')) {
        const s = 132, x = (W - s) / 2;
        const ativo = b.getAttribute('aria-pressed') === 'true', naMira = mira === b, desl = b.disabled;
        retanguloArredondado(c, x, y, s, s, 22);
        c.fillStyle = naMira ? ES.mira : ativo ? 'rgba(227,182,94,0.16)' : 'rgba(0,0,0,0)'; c.fill();
        if (ativo || naMira) { c.lineWidth = 4; c.strokeStyle = ES.mira; c.stroke(); }
        c.globalAlpha = desl ? 0.35 : 1;
        const im = imagemSvg(b.querySelector('svg'), naMira ? '#15192a' : ativo ? ES.mira : '#d8dbe3', () => { this.ferr.sujo = true; });
        if (im.pronta) c.drawImage(im, x + s / 2 - 30, y + s / 2 - 30, 60, 60);
        c.globalAlpha = 1;
        regs.push({ x, y, w: s, h: s, el: b, desligado: desl, dica: maiusculas(curto(b.getAttribute('aria-label') || b.dataset.dica)) });
        y += s + 8;
      }
    });
    return regs;
  }
}
