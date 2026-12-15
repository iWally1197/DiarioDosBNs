/* Diário dos BNs — Construção molecular VR: pegar, levar, soltar, ligar, mover e remover átomos.
   Tudo acontece na bancada real do laboratório, pelas funções da `api` (colocarAtomo, opcoesLigacao, aplicarOpcao,
   iniciarArraste/moverArrastePara/fimArraste, excluir, desfazer…). Estados de um átomo para o aluno:
   disponível (casa da tabela) → em transporte (fantasma pulsando, existente no palco) → na bancada → ligado numa molécula. */
import { byZ, cor } from '../quimica/dados.js?v=construcao-20261215-3';
import { raioBola } from '../quimica/geometria.js?v=construcao-20261215-3';
import { paraQuimica } from './matematica.js?v=construcao-20261215-3';
import { PainelInterativo, PainelTexto, botao, retanguloArredondado, quebrar, eixosVoltadosPara, FONTE, CORES } from './painel.js?v=construcao-20261215-3';
import { MESA } from './cena.js?v=construcao-20261215-3';

const nomeTipo = (o) => (o.tipo === 'covalente' ? `Covalente ${['', 'simples', 'dupla', 'tripla'][o.ordem]}` : o.tipo === 'ionica' ? 'Iônica' : o.tipo === 'metalica' ? 'Metálica' : o.rotulo);
const textoLimpo = (t) => String(t ?? '').replace(/<[^>]+>/g, '');
const sim = (z) => byZ(z).symbol;
const lerp = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class Interacao {
  /** ctx: { api, tabela, cena, anunciar, banc: () => matriz da bancada } */
  constructor(E, ctx) {
    Object.assign(this, ctx);
    this.transporte = null; this.arraste = null;
    this.criar(E);
  }
  criar(E) {
    this.E = E;
    this.pLig = new PainelInterativo(E, { px: [1024, 640], metros: [0.44, 0.275], montar: (c, W, H, s) => this.montarLigacao(c, W, H, s) });
    this.pAtomo = new PainelInterativo(E, { px: [1024, 640], metros: [0.44, 0.275], montar: (c, W, H, s) => this.montarAtomo(c, W, H, s) });
    this.pMesa = new PainelInterativo(E, { px: [1024, 256], metros: [0.46, 0.115], montar: (c, W, H, s) => this.montarMesa(c, W, H, s) });
    this.cartao = new PainelTexto(E, { px: [1024, 256], metros: [0.34, 0.085] });
    this.cartaoChave = null;
    this.pMesa.abrir({});
  }
  recriar(E) { const lig = this.pLig.aberto && this.pLig.dados, at = this.pAtomo.aberto && this.pAtomo.dados; this.criar(E); if (lig) this.pLig.abrir(lig); if (at) this.pAtomo.abrir(at); }
  get paineis() { return [this.pLig, this.pAtomo].filter((p) => p.aberto); }

  /** botões de olhar na borda da frente da mesa (valem também para quem não tem C/D no controle) */
  posicionarMesa(h) {
    const a = 40 * Math.PI / 180;
    Object.assign(this.pMesa, { c: [0.5, h + 0.045, MESA.z + MESA.profundidade / 2 - 0.07], direita: [1, 0, 0], cima: [0, Math.sin(a), -Math.cos(a)] });
  }
  montarMesa(c, W, H, { mira }) {
    retanguloArredondado(c, 4, 4, W - 8, H - 8, 30); c.fillStyle = 'rgba(11, 15, 25, 0.9)'; c.fill();
    const bts = [['tabela', this.tabela.aberta ? 'Fechar tabela' : 'Abrir tabela'], ['desfazer', 'Desfazer'], ['refazer', 'Refazer']];
    const w = (W - 40 - 20 * (bts.length - 1)) / bts.length;
    return bts.map(([id, t], i) => { const g = { id, x: 20 + i * (w + 20), y: 30, w, h: H - 60 }; botao(c, { ...g, texto: t, mira: mira === id }); return g; });
  }

  /* ---------- painel de ligação (as mesmas opções e motivos da janela do modo padrão) ---------- */
  abrirLigacao(ia, ib) {
    const { b } = this.api;
    if (!b.atomo(ia) || !b.atomo(ib)) return;
    const r = this.api.opcoesLigacao(ia, ib);
    this.pAtomo.fechar();
    this.esconderAviso?.();
    this.pLig.abrir({ ia, ib, r });
    this.posicionarSobre(this.pLig, [ia, ib]);
  }
  posicionarSobre(painel, ids) {
    const { b, palco } = this.api, banc = this.banc();
    const pts = ids.map((id) => paraQuimica(banc.M, palco.vis.get(id)?.p || b.atomo(id).p));
    const m = pts.reduce((s, p) => s.map((x, i) => x + p[i] / pts.length), [0, 0, 0]);
    // acima e um pouco atrás da molécula: fica acima da linha de visão até os átomos, sem escondê-los
    const cab = this.cab;
    const hz = [cab.pos[0] - m[0], 0, cab.pos[2] - m[2]], Lh = Math.hypot(hz[0], hz[2]) || 1;
    const raioMol = Math.max(0.05, ...pts.map((p) => Math.hypot(...sub(p, m))));
    const c = [m[0] - hz[0] / Lh * 0.12, m[1] + raioMol + 0.06 + painel.metros[1] / 2, m[2] - hz[2] / Lh * 0.12];
    const d = sub(cab.pos, c), Ld = Math.hypot(...d) || 1;
    Object.assign(painel, { c, ...eixosVoltadosPara(d.map((x) => x / Ld)) });
  }
  montarLigacao(c, W, H, { dados, mira }) {
    if (!dados) return [];
    const { ia, ib, r } = dados, { b } = this.api;
    const A = b.atomo(ia), B = b.atomo(ib);
    if (!A || !B) return [];
    retanguloArredondado(c, 6, 6, W - 12, H - 12, 34); c.fillStyle = 'rgba(12, 16, 27, 0.96)'; c.fill();
    c.lineWidth = 6; c.strokeStyle = CORES.latao; c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = CORES.texto; c.font = `700 56px ${FONTE}`;
    c.fillText(r.existente ? `Ligação ${sim(A.z)}–${sim(B.z)}` : `Ligar ${sim(A.z)} e ${sim(B.z)}`, 40, 66, W - 80);
    const regs = [];
    let y = 112;
    if (r.aviso || !r.opcoes.length) {
      c.fillStyle = CORES.suave; c.font = `500 34px ${FONTE}`;
      const t = r.aviso ? textoLimpo(r.aviso) : 'Esses átomos não formam nenhuma ligação possível neste momento.';
      quebrar(c, t, W - 80).slice(0, 6).forEach((l, i) => c.fillText(l, 40, y + 20 + i * 42, W - 80));
      y += 270;
    }
    r.opcoes.slice(0, 4).forEach((o, i) => {
      const g = { id: `op:${i}`, x: 34, y, w: W - 68, h: 100 };
      botao(c, { ...g, texto: `${nomeTipo(o)}${o.recomendada ? ' · mais adequada' : ''}${o.atual ? ' (atual)' : ''}`, sub: textoLimpo(o.detalhe || o.nota || ''), mira: mira === g.id, principal: o.recomendada, perigo: o.tipo === 'remover' || o.tipo === 'desfazer-ionica' });
      regs.push(g); y += 110;
    });
    const gf = { id: 'fechar', x: 34, y: Math.min(H - 100, y + 4), w: 300, h: 80 };
    botao(c, { ...gf, texto: 'Fechar (B)', mira: mira === 'fechar' });
    regs.push(gf);
    c.fillStyle = CORES.suave; c.font = `500 30px ${FONTE}`; c.textAlign = 'right';
    if (r.opcoes.some((o) => o.recomendada)) c.fillText('R1 confirma a mais adequada', W - 40, gf.y + gf.h / 2, W - 400);
    return regs;
  }
  aplicarLigacao(o) {
    const { ia, ib } = this.pLig.dados, { b, api } = { b: this.api.b, api: this.api };
    const sa = sim(b.atomo(ia).z), sb = sim(b.atomo(ib).z);
    this.pLig.fechar();
    if (o.atual) return;
    api.aplicarOpcao(ia, ib, o);
    const t = o.tipo === 'covalente' ? `Ligação ${nomeTipo(o).toLowerCase()} entre ${sa} e ${sb}` : o.tipo === 'ionica' ? `Ligação iônica entre ${sa} e ${sb}` : o.tipo === 'remover' ? `Ligação ${sa}–${sb} removida` : nomeTipo(o);
    this.anunciarEstrutura(ia, t);
  }
  /** avisa o nome da molécula quando ela fica completa (mesma análise do painel do modo padrão) */
  anunciarEstrutura(id, titulo) {
    const A = this.api.analisar();
    const e = A.estruturas.find((x) => x.ids.includes(id));
    const u = A.unidades[A.porAtomo.get(id)];
    const nome = e?.nome || u?.nome, formula = e?.formula || u?.formula;
    if (u?.estado === 'completa' && nome) this.anunciar(`${nome} (${formula})`, `${titulo}. Molécula completa!`, 4200);
    else this.anunciar(titulo, formula ? `Fórmula até agora: ${formula}` : '', 3000);
  }

  /* ---------- painel de um átomo da bancada (R1): remover ---------- */
  abrirAtomo(id) {
    this.pLig.fechar();
    this.pAtomo.abrir({ id });
    this.posicionarSobre(this.pAtomo, [id]);
  }
  montarAtomo(c, W, H, { dados, mira }) {
    const a = dados && this.api.b.atomo(dados.id);
    if (!a) return [];
    const e = byZ(a.z), n = this.api.b.componenteDe(a.id).length;
    retanguloArredondado(c, 6, 6, W - 12, H - 12, 34); c.fillStyle = 'rgba(12, 16, 27, 0.96)'; c.fill();
    c.lineWidth = 6; c.strokeStyle = CORES.latao; c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = CORES.texto; c.font = `700 54px ${FONTE}`;
    c.fillText(`${e.name} (${e.symbol})`, 40, 64, W - 80);
    c.fillStyle = CORES.suave; c.font = `500 32px ${FONTE}`;
    c.fillText(this.descreverAtomo(a.id), 40, 118, W - 80);
    const bts = [['remover-atomo', 'Remover este átomo', true]];
    if (n > 1) bts.push(['remover-mol', `Remover a estrutura inteira (${n} átomos)`, true]);
    bts.push(['fechar', 'Fechar (B)', false]);
    return bts.map(([id, t, perigo], i) => { const g = { id, x: 34, y: 164 + i * 124, w: W - 68, h: 106 }; botao(c, { ...g, texto: t, mira: mira === id, perigo }); return g; });
  }
  descreverAtomo(id) {
    const { b } = this.api;
    const viz = b.vizinhos(id);
    if (!viz.length) return 'Átomo isolado: solte outro átomo sobre ele para ligar.';
    const A = this.api.analisar();
    const e = A.estruturas.find((x) => x.ids.includes(id)), u = A.unidades[A.porAtomo.get(id)];
    const nome = e?.nome || u?.nome, f = e?.formula || u?.formula;
    const lig = `ligado a ${[...new Set(viz.map((v) => sim(b.atomo(v.id).z)))].join(', ')}`;
    return nome ? `${lig} · ${nome} (${f})` : `${lig}${f ? ` · ${f}` : ''}`;
  }
  removerAtomo(todos) {
    const { id } = this.pAtomo.dados, { b, S } = this.api;
    const nome = byZ(b.atomo(id).z).name;
    const ids = todos ? b.componenteDe(id) : [id];
    this.pAtomo.fechar();
    S.selLig = null;
    this.api.selecionar(ids);
    this.api.excluir();
    this.anunciar(todos ? `Estrutura removida (${ids.length} átomos)` : `${nome} removido`, 'Desfazer fica nos botões da mesa.');
  }

  /* ---------- quadro a quadro ---------- */
  /** acerto nos painéis abertos e nos botões da mesa (ficam por cima de tudo) */
  acertarPaineis(raio) {
    for (const p of [...this.paineis, this.pMesa]) { const a = p.acertar(raio); if (a) return a; }
    return null;
  }
  /** chamado pelo vr.js: est = estado do controle; mira = alvo atual; raios no mundo e na bancada */
  atualizar(dt, est, mira, raioM, raioQ) {
    const { api } = this, { S, b, palco } = api;
    for (const p of [this.pLig, this.pAtomo, this.pMesa]) p.marcarMira(mira?.tipo === 'painel' && mira.painel === p ? mira.regiao : null);
    this.tabela.mira = mira?.tipo === 'tabela' ? mira.z : null;
    const consumidas = new Set();
    const usar = (a) => { consumidas.add(a); return true; };

    /* B: cancela o que estiver acontecendo */
    if (est.desceu.has('B')) {
      if (this.transporte) { this.cancelarTransporte('Transporte cancelado'); usar('B'); }
      else if (this.pLig.aberto || this.pAtomo.aberto) { this.pLig.fechar(); this.pAtomo.fechar(); usar('B'); }
    }
    /* R1: confirma a ligação mais adequada; sobre um átomo, abre o painel dele */
    if (est.desceu.has('R1')) {
      if (this.pLig.aberto) { const o = this.pLig.dados.r.opcoes.find((x) => x.recomendada) || this.pLig.dados.r.opcoes.find((x) => !x.atual); if (o) this.aplicarLigacao(o); usar('R1'); }
      else if (mira?.tipo === 'atomo') { this.abrirAtomo(mira.id); usar('R1'); }
    }
    /* A: pressionar */
    if (est.desceu.has('A') && !this.transporte && !this.arraste) {
      if (mira?.tipo === 'painel') { this.clicar(mira); usar('A'); }
      else if (mira?.tipo === 'tabela' && mira.z) { this.comecarTransporte(mira.z, mira.t); usar('A'); }
      else if (mira?.tipo === 'atomo') { this.comecarArraste(mira.id); usar('A'); }
    }
    /* enquanto segura A */
    if (this.transporte) {
      if (est.segurando.has('A')) this.passoTransporte(dt, est, raioM, raioQ);
      if (est.subiu.has('A') || !est.segurando.has('A')) this.soltarTransporte();
      usar('mover');
    }
    if (this.arraste) {
      if (est.segurando.has('A') && S.drag) this.passoArraste(dt, raioQ);
      else this.soltarArraste();
    }
    // painéis acompanham os átomos (a geometria se acomoda depois de uma ligação)
    if (this.pLig.aberto && !b.atomo(this.pLig.dados.ia)) this.pLig.fechar();
    if (this.pAtomo.aberto && !b.atomo(this.pAtomo.dados.id)) this.pAtomo.fechar();
    this.atualizarCartao(mira);
    if (palco) S.hover = mira?.tipo === 'atomo' || mira?.tipo === 'ligacao' ? { tipo: mira.tipo, id: mira.id } : (this.transporte?.alvo ? { tipo: 'atomo', id: this.transporte.alvo } : null);
    return consumidas;
  }
  clicar(m) {
    const r = m.regiao;
    if (!r) return;
    if (m.painel === this.pMesa) {
      if (r === 'tabela') { const ab = this.tabela.alternar(); this.pMesa.redesenhar(); this.anunciar(ab ? 'Tabela periódica aberta' : 'Tabela periódica fechada', ab ? 'Olhe para um elemento e segure A.' : 'C ou o botão da mesa abre de novo.'); }
      else if (r === 'desfazer') { this.api.desfazer(); this.anunciar('Desfeito'); }
      else if (r === 'refazer') { this.api.refazer(); this.anunciar('Refeito'); }
    } else if (m.painel === this.pLig) {
      if (r === 'fechar') this.pLig.fechar();
      else if (r.startsWith('op:')) this.aplicarLigacao(this.pLig.dados.r.opcoes[Number(r.slice(3))]);
    } else if (m.painel === this.pAtomo) {
      if (r === 'fechar') this.pAtomo.fechar();
      else if (r === 'remover-atomo') this.removerAtomo(false);
      else if (r === 'remover-mol') this.removerAtomo(true);
    }
  }

  /* ---------- transporte: da tabela até a bancada ---------- */
  comecarTransporte(z, t) {
    const banc = this.banc();
    this.pLig.fechar(); this.pAtomo.fechar();
    const inicio = paraQuimica(banc.Minv, this.tabela.centroMundo(z));
    this.transporte = { z, dist: Math.min(1.4, Math.max(0.45, t * 0.8)), p: inicio, alvo: null, valido: false, pAlvo: inicio };
    this.tabela.pego = z;
    const e = byZ(z);
    this.anunciar(`${e.name} (${e.symbol})`, 'Leve até a mesa e solte A. Sobre outro átomo, você escolhe a ligação. B cancela.', 3200);
  }
  passoTransporte(dt, est, raioM, raioQ) {
    const T = this.transporte, { api, cena } = this, { palco, S, Y0 } = api, banc = this.banc();
    T.dist = Math.min(2, Math.max(0.3, T.dist + (est.mover?.[1] || 0) * 0.7 * dt)); // joystick: aproxima ou afasta
    const h = palco.escolherRaio(raioQ, 0.14);
    let alvo = null, p = null, valido = false;
    if (h?.tipo === 'atomo') { alvo = h.id; p = api.posicaoJunto(h.id, T.z); valido = true; }
    else if (Math.abs(raioQ.dir[1]) > 1e-4) {
      const t = (Y0 - raioQ.origin[1]) / raioQ.dir[1];
      if (t > 0) {
        const q = raioQ.origin.map((x, i) => x + raioQ.dir[i] * t);
        const w = paraQuimica(banc.M, [q[0], 0, q[2]]);
        if (cena.dentroDaMesa(w, -0.04) && w[2] > this.tabela.c[2] + 0.12) { p = q; valido = true; }
      }
    }
    if (!p) p = paraQuimica(banc.Minv, raioM.origin.map((x, i) => x + raioM.dir[i] * T.dist)); // no ar, à distância escolhida
    T.alvo = alvo; T.valido = valido; T.pAlvo = p;
    T.p = lerp(T.p, p, 1 - Math.exp(-dt / 0.08)); // segue a mira com suavidade (sem tranco da cabeça)
    S.fantasma = { z: T.z, p: T.p, r: raioBola(T.z), cor: cor(T.z), alvo };
    palco.kick();
  }
  soltarTransporte() {
    const T = this.transporte;
    if (!T) return;
    this.transporte = null; this.tabela.pego = null;
    this.api.S.fantasma = null;
    if (!T.valido) { this.anunciar('O átomo voltou para a tabela', 'Solte sobre a mesa, ou sobre outro átomo para ligar.'); return; }
    const a = this.api.colocarAtomo(T.z, T.alvo ? null : T.pAlvo, T.alvo);
    this.api.fecharPopover?.(); // a janela HTML de ligação não existe no óculos: o painel 3D faz o papel dela
    const e = byZ(T.z);
    if (T.alvo && this.api.b.atomo(T.alvo)) this.abrirLigacao(T.alvo, a.id);
    else this.anunciar(`${e.name} na bancada`, 'Traga outro átomo e solte sobre ele para fazer uma ligação.');
  }
  cancelarTransporte(t) { this.transporte = null; this.tabela.pego = null; this.api.S.fantasma = null; if (t) this.anunciar(t); }

  /* ---------- arrastar um átomo (ou a estrutura) da bancada ---------- */
  comecarArraste(id) {
    const { api } = this;
    this.pLig.fechar(); this.pAtomo.fechar();
    api.iniciarArraste(id, api.S.arrasto || 'estrutura');
    const d = api.S.drag;
    if (!d) return;
    this.arraste = { id, ids: [...d.ids], q: [...d.ultimo], yaw: null, pitch: null };
  }
  passoArraste(dt, raioQ) {
    const A = this.arraste, { api } = this, d = api.S.drag, cab = this.cab;
    if (d.modo === 'girar') {
      const yaw = Math.atan2(-cab.fwd[0], -cab.fwd[2]), pitch = Math.asin(Math.max(-1, Math.min(1, cab.fwd[1])));
      if (A.yaw != null) api.moverArraste(0, 0, -(yaw - A.yaw) / 0.012 * 1.6, -(pitch - A.pitch) / 0.012 * 1.6);
      A.yaw = yaw; A.pitch = pitch;
      return;
    }
    // plano voltado para a cabeça que passa pelo ponto que está sendo arrastado (igual ao mouse)
    const n = api.palco.fwd, den = dot(raioQ.dir, n);
    if (Math.abs(den) < 1e-4) return;
    const t = dot(sub(d.ultimo, raioQ.origin), n) / den;
    if (t <= 0) return;
    const q = raioQ.origin.map((x, i) => x + raioQ.dir[i] * t);
    A.q = lerp(A.q, q, 1 - Math.exp(-dt / 0.05));
    api.moverArrastePara(A.q);
  }
  soltarArraste() {
    const A = this.arraste, { api } = this, { b } = api;
    this.arraste = null;
    if (!A) return;
    const moveu = api.S.drag?.moveu;
    api.fimArraste();
    if (!moveu) return;
    // aproximou de outro átomo? oferece a ligação (as regras dizem quais são possíveis)
    const movidos = new Set(A.ids);
    let melhor = null;
    for (const ia of movidos) {
      const pa = b.atomo(ia)?.p;
      if (!pa) continue;
      for (const o of b.atomos.values()) {
        if (movidos.has(o.id) || b.entre(ia, o.id)) continue;
        const dd = Math.hypot(...sub(o.p, pa));
        if (dd < 2.1 && (!melhor || dd < melhor.d)) melhor = { ia, ib: o.id, d: dd };
      }
    }
    if (melhor) this.abrirLigacao(melhor.ia, melhor.ib);
  }

  /* ---------- cartão do átomo na mira ---------- */
  atualizarCartao(mira) {
    const id = mira?.tipo === 'atomo' && !this.transporte && !this.paineis.length ? mira.id : null;
    const a = id && this.api.b.atomo(id);
    this.cartaoId = a ? id : null;
    if (!a) return;
    const chave = `${id}:${this.api.b.rev}`;
    if (chave === this.cartaoChave) return;
    this.cartaoChave = chave;
    const e = byZ(a.z), t = this.descreverAtomo(id);
    this.cartao.desenhar((c, W, H) => {
      retanguloArredondado(c, 4, 4, W - 8, H - 8, 30); c.fillStyle = 'rgba(12, 16, 27, 0.92)'; c.fill();
      c.lineWidth = 4; c.strokeStyle = CORES.latao; c.stroke();
      c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillStyle = CORES.texto; c.font = `700 60px ${FONTE}`; c.fillText(`${e.name} (${e.symbol})`, 32, 82, W - 64);
      c.fillStyle = CORES.suave; c.font = `500 40px ${FONTE}`; c.fillText(t, 32, 170, W - 64);
    });
  }

  pintar(olho) {
    for (const p of [this.pMesa, this.pLig, this.pAtomo]) p.pintar(olho);
    if (this.cartaoId && this.api.b.atomo(this.cartaoId)) {
      const banc = this.banc(), v = this.api.palco.vis.get(this.cartaoId);
      const p = paraQuimica(banc.M, v?.p || this.api.b.atomo(this.cartaoId).p);
      const r = (v?.r || 0.4) * banc.escala;
      const d = sub(this.cab.pos, p), L = Math.hypot(...d) || 1, n = d.map((x) => x / L);
      const ax = eixosVoltadosPara(n);
      const c = [0, 1, 2].map((i) => p[i] + ax.cima[i] * (r + 0.06) + n[i] * r);
      this.cartao.pintar(olho, { c, ...ax });
    }
  }
}
