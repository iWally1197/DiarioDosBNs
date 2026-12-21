/* Diário dos BNs — Construção molecular VR: pegar, levar, soltar e mover átomos com a mira e o botão A.
   Tudo acontece na bancada real do laboratório, pelas funções da `api`:
   Dois jeitos de usar o A (Configurações → Pegar com o A): "Apertar para pegar e soltar" (padrão desde 18/12/2026:
   muitos controles do VR Box mandam o A como um toque curto e não avisam que ele está seguro) — apertar pega,
   apertar de novo solta — ou "Segurar" — segurar pega, soltar coloca. Abaixo, "pegar" e "soltar" valem para os dois.
   • pegar numa casa da tabela → átomo em transporte (o fantasma do próprio palco) → soltar = colocarAtomo,
     como arrastar da tabela no computador; soltar sobre outro átomo abre a MESMA janela de ligação do laboratório;
   • pegar um átomo da bancada → o átomo fica PRESO AO PONTO BRANCO: acompanha a direção da cabeça na mesma
     distância em que foi pego (ou na distância fixa das configurações), com suavização, sem atravessar outros
     átomos e sem sair da área de construção. Andar com o joystick leva o átomo junto. Soltar = o átomo fica
     onde está. B durante o movimento = tudo volta à posição anterior (sem duplicar, sem mexer nas ligações).
     A ferramenta da barra decide o que vai junto: Ajustar átomo (padrão no VR) = só o átomo; Mover = a estrutura;
     Girar = gira a estrutura com a cabeça (L1 troca);
   • pegar e soltar um átomo sem mexê-lo (sem virar a cabeça nem andar) = o mesmo clique do mouse: seleciona; clicar em dois átomos
     seguidos abre a janela de ligação. Os painéis (ferramentas, propriedades, janela de ligação) ficam em plataforma.js. */
import { byZ, cor } from '../quimica/dados.js?v=construcao-20261221-2';
import { raioBola } from '../quimica/geometria.js?v=construcao-20261221-2';
import { paraQuimica } from './matematica.js?v=construcao-20261221-2';

const lerp = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
/* um toque rápido (soltar antes deste tempo sem virar a cabeça) é clique, não arraste */
export const CLIQUE_MS = 350, CLIQUE_ANGULO = 0.045; // ≈ 2,6°
export const LIMITE_AREA = 24; // Å: o mesmo raio da área de construção do laboratório
export const DIST_MIN = 0.35, DIST_MAX = 6; // m entre os olhos e o átomo preso à mira

/** ponto preso à mira: na direção do raio, à distância `dist`, com o mesmo desvio que o átomo tinha ao ser pego */
export function pontoNaMira(raio, dist, desvio = [0, 0, 0]) { return add(add(raio.origin, sc(raio.dir, dist)), desvio); }
/** empurra q para fora dos átomos que não são vizinhos (evita atravessar) e para dentro da área de construção */
export function afastar(q, r, outros, lim = LIMITE_AREA) {
  let p = [...q];
  for (let passo = 0; passo < 3; passo++) {
    let mexeu = false;
    for (const o of outros) {
      const d = sub(p, o.p), L = Math.hypot(...d), min = (r + o.r) * 1.05;
      if (L >= min) continue;
      const n = L > 1e-6 ? sc(d, 1 / L) : [0, 1, 0];
      p = add(o.p, sc(n, min)); mexeu = true;
    }
    if (!mexeu) break;
  }
  const h = Math.hypot(p[0], p[2]);
  if (h > lim) { p[0] *= lim / h; p[2] *= lim / h; }
  return p;
}

export class Interacao {
  /** ctx: { api, tabela, anunciar, banc: () => matriz da bancada } */
  constructor(ctx) { Object.assign(this, ctx); this.transporte = null; this.arraste = null; }
  /** true: apertar A pega e apertar de novo solta; false: segurar A pega e soltar coloca */
  get alternar() { return !!this.ajustes?.doisBotoes || (this.ajustes?.pegarA || 'alternar') !== 'segurar'; }
  /** no esquema de dois botões, quem pega e solta é o Pular e o cancelamento é um botão virtual */
  get botao() { return this.ajustes?.doisBotoes ? 'Pular' : 'A'; }
  get cancelar() { return this.ajustes?.doisBotoes ? 'o botão Cancelar' : 'B'; }

  /** est = estado do controle; mira = alvo atual (já resolvido no vr.js); raios no mundo e na bancada */
  atualizar(dt, est, mira, raioM, raioQ) {
    const { S } = this.api;
    const usadas = new Set();
    if (est.desceu.has('B') && this.transporte) { this.cancelarTransporte('O átomo voltou para a tabela'); usadas.add('B'); }
    if (est.desceu.has('B') && this.arraste) { this.cancelarArraste(); usadas.add('B'); }
    // modo "apertar para pegar e soltar": o segundo aperto solta o que está preso à mira
    let soltou = false;
    if (this.alternar && est.desceu.has('A') && (this.transporte || this.arraste)) {
      if (this.transporte) this.soltarTransporte(); else this.soltarArraste();
      usadas.add('A'); soltou = true;
    }
    const preso = this.alternar || est.segurando.has('A'); // continua preso enquanto…
    if (!soltou && est.desceu.has('A') && !this.transporte && !this.arraste) {
      if (mira?.tipo === 'tabela' && mira.z) { this.comecarTransporte(mira.z, mira.t, mira.rapido, mira.fonte); usadas.add('A'); }
      else if (mira?.tipo === 'atomo') { this.comecarArraste(mira.id, raioQ); usadas.add('A'); }
      else if (mira?.tipo === 'ligacao') { this.api.clicar({ tipo: 'ligacao', id: mira.id }); usadas.add('A'); }
    }
    if (est.desceu.has('R1') && (mira?.tipo === 'atomo' || mira?.tipo === 'ligacao') && !this.transporte) { this.api.clicar({ tipo: mira.tipo, id: mira.id }); usadas.add('R1'); }
    if (this.transporte) {
      if (preso) this.passoTransporte(dt, est, raioM, raioQ);
      else this.soltarTransporte();
      usadas.add('mover');
    }
    if (this.arraste) {
      if (preso && S.drag) this.passoArraste(dt, raioQ);
      else this.soltarArraste(raioQ);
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
    this.anunciar(`${e.name} (${e.symbol})`, this.alternar ? `Leve até a bancada e use ${this.botao} de novo para colocar. Sobre outro átomo, abre a escolha da ligação. ${this.ajustes?.doisBotoes ? 'Cancelar desfaz' : 'B cancela'}.` : 'Leve até a bancada e solte A. Sobre outro átomo, abre a escolha da ligação. O joystick anda; B cancela.', 3200);
  }
  passoTransporte(dt, est, raioM, raioQ) {
    const T = this.transporte, { api } = this, { palco, S, Y0 } = api, banc = this.banc();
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

  /* ---------- pegar um átomo da bancada: preso à mira enquanto A estiver pressionado ---------- */
  /** distância (m) em que o átomo fica da cabeça: 0 = onde ele estava ao ser pego */
  distanciaFixa() { return +(this.ajustes?.distSegurar) || 0; }
  comecarArraste(id, raioQ) {
    const { api } = this, b = api.b, a = b.atomo(id);
    if (!a) return;
    // guarda tudo o que pode mudar, para o B devolver exatamente como estava
    const comp = [...b.componenteDe(id)];
    for (const x of [...api.S.sel]) if (b.atomo(x)) for (const y of b.componenteDe(x)) if (!comp.includes(y)) comp.push(y);
    const grupos = new Set(comp.map((x) => b.atomo(x).grupo).filter((g) => g != null));
    const foto = {
      atomos: comp.map((x) => { const t = b.atomo(x); return { id: x, p: [...t.p], manual: t.manual }; }),
      grupos: [...grupos].map((g) => { const G = b.grupos.get(g); return { id: g, o: [...G.o], R: G.R.map((l) => (Array.isArray(l) ? [...l] : l)) }; })
    };
    api.iniciarArraste(id, api.S.arrasto || 'atomo');
    const d = api.S.drag;
    if (!d) return;
    const escala = this.banc().escala;
    // distância ao longo da mira e desvio do centro do átomo em relação ao ponto branco (sem salto ao pegar)
    const ao = sub(a.p, raioQ.origin), distQ = Math.max(DIST_MIN / escala, dot(ao, raioQ.dir));
    const desvio = sub(a.p, pontoNaMira(raioQ, distQ));
    this.arraste = { id, q: [...d.ultimo], yaw: null, pitch: null, t0: performance.now(), dir0: [...raioQ.dir], virou: 0, distQ, desvio, foto, modo: d.modo };
    if (this.alternar) this.anunciar('Átomo preso à mira', `Mexa a cabeça para posicioná-lo. Use ${this.botao} de novo para soltar; ${this.cancelar} cancela.`, 2400);
    this.api.S.hover = { tipo: 'atomo', id };
  }
  passoArraste(dt, raioQ) {
    const A = this.arraste, { api } = this, d = api.S.drag, cab = this.cab;
    A.virou = Math.max(A.virou, Math.acos(Math.max(-1, Math.min(1, dot(raioQ.dir, A.dir0)))));
    if (d.modo === 'girar') {
      const yaw = Math.atan2(-cab.fwd[0], -cab.fwd[2]), pitch = Math.asin(Math.max(-1, Math.min(1, cab.fwd[1])));
      if (A.yaw != null && (Math.abs(yaw - A.yaw) + Math.abs(pitch - A.pitch)) > 1e-4) api.moverArraste(0, 0, -(yaw - A.yaw) / 0.012 * 1.6, -(pitch - A.pitch) / 0.012 * 1.6);
      A.yaw = yaw; A.pitch = pitch;
      return;
    }
    const escala = this.banc().escala, fixa = this.distanciaFixa();
    if (fixa) A.distQ += (fixa / escala - A.distQ) * (1 - Math.exp(-dt / 0.25)); // vai para a distância escolhida com calma
    A.distQ = Math.min(DIST_MAX / escala, Math.max(DIST_MIN / escala, A.distQ));
    if (!this.alternar) A.desvio = sc(A.desvio, Math.exp(-dt / 0.6)); // segurando: o centro vai para o ponto branco aos poucos
    let q = pontoNaMira(raioQ, A.distQ, A.desvio);
    if (d.modo === 'atomo') { // só o átomo se move: não entra nos outros átomos
      const b = api.b, at = b.atomo(A.id), viz = new Set(b.vizinhos(A.id).map((x) => x.id));
      const outros = [];
      for (const o of b.atomos.values()) if (o.id !== A.id && !viz.has(o.id)) outros.push({ p: o.p, r: raioBola(o.z) });
      q = afastar(q, raioBola(at.z), outros);
    } else { const h = Math.hypot(q[0], q[2]); if (h > LIMITE_AREA) { q[0] *= LIMITE_AREA / h; q[2] *= LIMITE_AREA / h; } }
    A.q = lerp(A.q, q, 1 - Math.exp(-dt / 0.07)); // suave: sem os trancos da cabeça
    if (Math.hypot(...sub(A.q, d.ultimo)) > 1e-3) api.moverArrastePara(A.q);
  }
  /** soltar: o átomo fica onde está; pegar e soltar sem mexê-lo vale como clique (seleciona) */
  soltarArraste() {
    const A = this.arraste, { api } = this;
    if (!A) return;
    const s0 = A.foto.atomos.find((x) => x.id === A.id), at = api.b.atomo(A.id);
    const parado = A.virou < CLIQUE_ANGULO && (!s0 || !at || Math.hypot(...sub(at.p, s0.p)) < 0.3);
    const rapido = this.alternar ? parado : performance.now() - A.t0 < CLIQUE_MS && A.virou < CLIQUE_ANGULO;
    if (rapido || !api.S.drag?.moveu) { this.restaurar(A); this.arraste = null; api.clicar({ tipo: 'atomo', id: A.id }); return; }
    this.arraste = null;
    api.fimArraste();
    this.anunciar('Átomo posicionado', 'Ele fica onde você soltou.', 1600);
  }
  /** B durante o movimento: tudo volta para onde estava, sem passo extra no Desfazer */
  cancelarArraste() {
    const A = this.arraste;
    if (!A) return;
    this.arraste = null;
    this.restaurar(A);
    this.anunciar('Movimento cancelado', 'O átomo voltou para a posição anterior.');
  }
  restaurar(A) {
    const { api } = this, b = api.b;
    for (const s of A.foto.atomos) { const t = b.atomo(s.id); if (t) { t.p = [...s.p]; t.manual = s.manual; } }
    for (const g of A.foto.grupos) { const G = b.grupos.get(g.id); if (G) { G.o = [...g.o]; G.R = g.R; } }
    if (api.S.drag) api.S.drag.moveu = false; // fimArraste sem movimento tira o passo do Desfazer e não mexe em nada
    api.fimArraste();
    api.S.geo?.acordar?.(); api.palco.kick();
  }
}
