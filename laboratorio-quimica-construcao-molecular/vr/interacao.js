/* Diário dos BNs — Construção molecular VR: pegar, levar, soltar e mover átomos com a mira e o botão A.
   Tudo acontece na bancada real do laboratório, pelas funções da `api`:
   • segurar A numa casa da tabela → átomo em transporte (o fantasma do próprio palco) → soltar A = colocarAtomo,
     como arrastar da tabela no computador; soltar sobre outro átomo abre a MESMA janela de ligação do laboratório;
   • segurar A num átomo da bancada e mover → arraste com a ferramenta escolhida (iniciarArraste/moverArrastePara);
   • apertar e soltar A num átomo (sem mover) = o mesmo clique do mouse: seleciona; clicar em dois átomos seguidos
     abre a janela de ligação. Os painéis (ferramentas, propriedades, janela de ligação) ficam em plataforma.js. */
import { byZ, cor } from '../quimica/dados.js?v=construcao-20261215-5';
import { raioBola } from '../quimica/geometria.js?v=construcao-20261215-5';
import { paraQuimica } from './matematica.js?v=construcao-20261215-5';

const lerp = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class Interacao {
  /** ctx: { api, tabela, anunciar, banc: () => matriz da bancada } */
  constructor(ctx) { Object.assign(this, ctx); this.transporte = null; this.arraste = null; }

  /** est = estado do controle; mira = alvo atual (já resolvido no vr.js); raios no mundo e na bancada */
  atualizar(dt, est, mira, raioM, raioQ) {
    const { S } = this.api;
    const usadas = new Set();
    if (est.desceu.has('B') && this.transporte) { this.cancelarTransporte('O átomo voltou para a tabela'); usadas.add('B'); }
    if (est.desceu.has('A') && !this.transporte && !this.arraste) {
      if (mira?.tipo === 'tabela' && mira.z) { this.comecarTransporte(mira.z, mira.t, mira.rapido, mira.fonte); usadas.add('A'); }
      else if (mira?.tipo === 'atomo') { this.comecarArraste(mira.id); usadas.add('A'); }
      else if (mira?.tipo === 'ligacao') { this.api.clicar({ tipo: 'ligacao', id: mira.id }); usadas.add('A'); }
    }
    if (est.desceu.has('R1') && (mira?.tipo === 'atomo' || mira?.tipo === 'ligacao') && !this.transporte) { this.api.clicar({ tipo: mira.tipo, id: mira.id }); usadas.add('R1'); }
    if (this.transporte) {
      if (est.segurando.has('A')) this.passoTransporte(dt, est, raioM, raioQ);
      else this.soltarTransporte();
      usadas.add('mover');
    }
    if (this.arraste) {
      if (est.segurando.has('A') && S.drag) this.passoArraste(dt, raioQ);
      else this.soltarArraste();
    }
    S.hover = mira?.tipo === 'atomo' || mira?.tipo === 'ligacao' ? { tipo: mira.tipo, id: mira.id } : (this.transporte?.alvo ? { tipo: 'atomo', id: this.transporte.alvo } : null);
    return usadas;
  }

  /* ---------- transporte: da tabela até a bancada (como arrastar da tabela no computador) ---------- */
  /** fonte: de onde o átomo sai — a tabela (padrão) ou outro painel com casas (menu D → Elementos disponíveis) */
  comecarTransporte(z, t, rapido, fonte = null) {
    const banc = this.banc();
    const centro = fonte ? fonte.centroMundo(z) : rapido ? this.tabela.centroRapidoMundo(z) : this.tabela.centroMundo(z);
    const inicio = paraQuimica(banc.Minv, centro);
    this.transporte = { z, dist: Math.min(3, Math.max(0.6, t)), p: inicio, alvo: null, valido: false, pAlvo: inicio };
    this.tabela.pego = z;
    this.api.cancelarPegar?.();
    const e = byZ(z);
    this.anunciar(`${e.name} (${e.symbol})`, 'Leve até a bancada e solte A. Sobre outro átomo, abre a escolha da ligação. B cancela.', 3200);
  }
  passoTransporte(dt, est, raioM, raioQ) {
    const T = this.transporte, { api } = this, { palco, S, Y0 } = api, banc = this.banc();
    T.dist = Math.min(8, Math.max(0.4, T.dist + (est.mover?.[1] || 0) * 1.2 * dt)); // joystick: aproxima ou afasta
    const h = palco.escolherRaio(raioQ, 0.14);
    let alvo = null, p = null, valido = false;
    if (h?.tipo === 'atomo') { alvo = h.id; p = api.posicaoJunto(h.id, T.z); valido = true; }
    else if (raioQ.dir[1] < -1e-4) { // o plano de colocação da bancada (o mesmo do mouse), até 24 Å do centro
      const t = (Y0 - raioQ.origin[1]) / raioQ.dir[1];
      if (t > 0) {
        const q = raioQ.origin.map((x, i) => x + raioQ.dir[i] * t);
        if (Math.hypot(q[0], q[2]) <= 24) { p = q; valido = true; }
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
    if (!T.valido) { this.anunciar('O átomo voltou para a tabela', 'Solte sobre a bancada, ou sobre outro átomo para ligar.'); return; }
    // o laboratório coloca o átomo, avisa e, com alvo, abre a janela de ligação (espelhada no óculos)
    this.api.colocarAtomo(T.z, T.alvo ? null : T.pAlvo, T.alvo);
  }
  cancelarTransporte(t) { this.transporte = null; this.tabela.pego = null; this.api.S.fantasma = null; if (t) this.anunciar(t); }

  /* ---------- arrastar (ou clicar) um átomo da bancada ---------- */
  comecarArraste(id) {
    const { api } = this;
    api.iniciarArraste(id, api.S.arrasto || 'estrutura');
    const d = api.S.drag;
    if (!d) return;
    this.arraste = { id, q: [...d.ultimo], yaw: null, pitch: null };
  }
  passoArraste(dt, raioQ) {
    const A = this.arraste, { api } = this, d = api.S.drag, cab = this.cab;
    if (d.modo === 'girar') {
      const yaw = Math.atan2(-cab.fwd[0], -cab.fwd[2]), pitch = Math.asin(Math.max(-1, Math.min(1, cab.fwd[1])));
      if (A.yaw != null && (Math.abs(yaw - A.yaw) + Math.abs(pitch - A.pitch)) > 1e-4) api.moverArraste(0, 0, -(yaw - A.yaw) / 0.012 * 1.6, -(pitch - A.pitch) / 0.012 * 1.6);
      A.yaw = yaw; A.pitch = pitch;
      return;
    }
    // plano voltado para a cabeça que passa pelo ponto arrastado (igual ao mouse)
    const n = api.palco.fwd, den = dot(raioQ.dir, n);
    if (Math.abs(den) < 1e-4) return;
    const t = dot(sub(d.ultimo, raioQ.origin), n) / den;
    if (t <= 0) return;
    const q = raioQ.origin.map((x, i) => x + raioQ.dir[i] * t);
    if (Math.hypot(...sub(q, A.q)) < 0.15 && !d.moveu) return; // tremida da cabeça não vira arraste
    A.q = lerp(A.q, q, 1 - Math.exp(-dt / 0.05));
    api.moverArrastePara(A.q);
  }
  soltarArraste() {
    const A = this.arraste, { api } = this;
    this.arraste = null;
    if (!A) return;
    const moveu = !!api.S.drag?.moveu;
    api.fimArraste();
    if (!moveu) api.clicar({ tipo: 'atomo', id: A.id }); // apertar e soltar sem mover = clique do mouse
  }
}
