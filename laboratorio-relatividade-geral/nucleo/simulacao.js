/* Diário dos BNs — controlador da simulação do Construtor do Universo.

   Liga o mundo físico (fisica/mundo.js) à interface, sem tocar em DOM nem WebGL:
   - relógio da simulação (rodar, pausar, velocidade) e "reiniciar" (volta ao último ▶ depois de mudanças);
   - inserção definitiva com velocidade inicial (repouso num referencial, órbita circular, componentes ou
     radial/tangencial) e escolha de começar já ou esperar o ▶;
   - edição de corpos (mover, duplicar, editar, excluir) sempre pelo contrato do mundo: retirar → devolver uma vez;
   - rastros das trajetórias e sondas (partículas e fótons em geodésicas da métrica do corpo dominante);
   - experimentos (Etapa 3): esvaziar o universo, escala de tempo fixa e "dinâmica externa" — um roteiro analítico
     (ex.: o inspiral de Peters–Mathews) que move os corpos no lugar do integrador de N corpos. */

import { K } from '../fisica/constantes.js';
import { MundoFisico, velocidadeCircular, velocidadeRadialTangencial } from '../fisica/mundo.js';
import { criarCorpo, CATALOGO } from '../fisica/corpos.js';
import { kerrSchild } from '../fisica/metricas.js';
import { estadoInicialEstatico, integrarGeodesica, tempoBL, constantes } from '../fisica/geodesicas.js';
import { velocidadeLocalPeriastro, azimuteAcumulado, desenrolarAngulo, desvioAcumulado } from '../fisica/orbitas.js';
import { Escala, escalaTempoAutomatica } from './escala.js';

const MAX_RASTRO = 900;
const CAMPOS_EDITAVEIS = ['nome', 'm', 'R', 'T', 'chi', 'rotacao'];

export class Simulacao {
  constructor({ regiao = 'ua5', modelo = 'newton' } = {}) {
    this.escala = new Escala(regiao);
    this.mundo = new MundoFisico({ modelo, maxSubpassos: modelo === '1pn' ? 400 : 4000 });
    this.rodando = false;
    this.multiplicador = 1;
    this.rastros = new Map();
    this.sondas = [];
    this.inicial = null; this.versaoInicial = -1;
    this.contagem = {};
    this.atrasado = false;
    this.ouvintes = new Set();
    this.dinamica = null;     // roteiro externo: { nome, avancar(mundo, dt), escalaTempo?(), reiniciar?(mundo) }
    this.escalaFixa = null;   // segundos de simulação por segundo real (null: automática pela região)
  }

  /* ---------- avisos para a interface ---------- */
  ouvir(f) { this.ouvintes.add(f); return () => this.ouvintes.delete(f); }
  emitir(tipo, dados = {}) { for (const f of this.ouvintes) f(tipo, dados); }

  /* ---------- relógio ---------- */
  get massaTotal() { return this.mundo.lista().reduce((s, c) => s + c.m, 0); }
  get escalaTempo() {
    const base = this.dinamica?.escalaTempo ? this.dinamica.escalaTempo()
      : this.escalaFixa ?? escalaTempoAutomatica(this.escala.L, this.massaTotal || K.M_sol);
    return base * this.multiplicador;
  }
  get tempo() { return this.mundo.tempo; }

  rodar() {
    if (this.rodando) return;
    if (this.mundo.versao !== this.versaoInicial || !this.inicial) { this.inicial = this.mundo.instantaneo(); this.versaoInicial = this.mundo.versao; }
    this.rodando = true; this.emitir('relogio');
  }
  pausar(motivo) { if (!this.rodando) return; this.rodando = false; this.emitir('relogio', { motivo }); }

  /** Avança um quadro de dtReal segundos (já limitado pelo ciclo). */
  passo(dtReal) {
    if (!this.rodando || !(dtReal > 0)) return { eventos: [] };
    const dt = dtReal * this.escalaTempo;
    const r = this.dinamica ? this.dinamica.avancar(this.mundo, dt) : this.mundo.avancar(dt);
    this.atrasado = !!r.atrasado;
    for (const ev of r.eventos || []) {
      this.rastros.delete(ev.saiu);
      this.emitir('fusao', ev);
    }
    this.registrarRastros();
    if (r.fim) {
      if (r.encerrar) this.dinamica = null;
      this.pausar('fimModelo');
      this.emitir('fimModelo', { texto: r.texto || '' });
    }
    return r;
  }

  registrarRastros() {
    const passoMin = this.escala.L / 1500;
    for (const c of this.mundo.lista()) {
      let r = this.rastros.get(c.id);
      if (!r) { r = []; this.rastros.set(c.id, r); }
      const u = r[r.length - 1];
      if (!u || Math.hypot(c.x[0] - u[0], c.x[1] - u[1], c.x[2] - u[2]) > passoMin) {
        r.push(c.x.slice());
        if (r.length > MAX_RASTRO) r.shift();
      }
    }
  }

  /** Volta ao estado salvo no último ▶ depois de mudanças no universo. */
  reiniciar() {
    if (!this.inicial) return false;
    const modelo = this.mundo.modelo;
    this.mundo = new MundoFisico({ modelo, maxSubpassos: this.mundo.maxSubpassos });
    for (const c of this.inicial.corpos) this.mundo.adicionar(c);
    this.mundo.tempo = this.inicial.tempo;
    this.versaoInicial = this.mundo.versao;
    this.rodando = false; this.rastros.clear(); this.sondas = [];
    this.dinamica?.reiniciar?.(this.mundo);
    this.emitir('universo'); this.emitir('relogio');
    return true;
  }

  /* ---------- experimentos ---------- */
  /** Esvazia o universo (mantém região e modelo de gravitação) para montar um experimento do zero. */
  limpar() {
    this.rodando = false;
    this.mundo = new MundoFisico({ modelo: this.mundo.modelo, maxSubpassos: this.mundo.maxSubpassos });
    this.rastros.clear(); this.sondas = []; this.inicial = null; this.versaoInicial = -1; this.contagem = {};
    this.dinamica = null; this.escalaFixa = null; this.multiplicador = 1; this.atrasado = false;
    this.emitir('universo'); this.emitir('sonda'); this.emitir('relogio');
  }
  /** Liga (ou desliga, com null) um roteiro que move os corpos no lugar do integrador de N corpos. */
  definirDinamica(d) { this.dinamica = d || null; this.emitir('relogio'); }
  /** Fixa quantos segundos de simulação passam por segundo real (null volta à escala automática). */
  definirEscalaFixa(s) {
    if (s !== null && !(Number.isFinite(s) && s > 0)) throw new RangeError('A escala de tempo precisa ser positiva.');
    this.escalaFixa = s; this.emitir('relogio');
  }

  definirModelo(modelo) {
    this.mundo.definirModelo(modelo);
    this.mundo.maxSubpassos = modelo === '1pn' ? 400 : 4000;
    this.emitir('relogio');
  }
  definirRegiao(id) { this.escala.definir(id); this.rastros.clear(); this.emitir('universo'); }

  /* ---------- velocidade inicial ---------- */
  referencia(ref, posicao) {
    const corpos = this.mundo.lista();
    if (ref === 'fundo' || !corpos.length) return null;
    if (ref === 'cm') {
      const M = corpos.reduce((s, c) => s + c.m, 0);
      return { m: M, x: [0, 1, 2].map((k) => corpos.reduce((s, c) => s + c.m * c.x[k], 0) / M), v: [0, 1, 2].map((k) => corpos.reduce((s, c) => s + c.m * c.v[k], 0) / M) };
    }
    if (ref === 'dominante' || ref == null) return this.corpoDominante(posicao);
    return this.mundo.obter(ref);
  }
  /** O corpo que mais atrai o ponto p (maior GM/r²). */
  corpoDominante(p) {
    let melhor = null, g = -1;
    for (const c of this.mundo.lista()) {
      const r = Math.hypot(p[0] - c.x[0], p[1] - c.x[1], p[2] - c.x[2]);
      const gi = r > 0 ? c.m / (r * r) : Infinity;
      if (gi > g) { g = gi; melhor = c; }
    }
    return melhor;
  }
  /**
   * opcoes: { modo: 'repouso' | 'circular' | 'componentes' | 'radialTangencial', referencia: 'fundo' | 'cm' | 'dominante' | id,
   *           componentes: [vx, vy, vz] (m/s), radial, tangencial (m/s) }
   */
  velocidadeInicial(posicao, opcoes = {}) {
    const { modo = 'repouso', componentes = [0, 0, 0], radial = 0, tangencial = 0 } = opcoes;
    // órbita e radial/tangencial precisam de um corpo: com o fundo escolhido, usa o que mais atrai o ponto
    const referencia = (opcoes.referencia ?? 'fundo') === 'fundo' && (modo === 'circular' || modo === 'radialTangencial') ? 'dominante' : (opcoes.referencia ?? 'fundo');
    const ref = this.referencia(referencia, posicao);
    const base = ref ? ref.v.slice() : [0, 0, 0];
    if (modo === 'repouso') return base;
    if (modo === 'componentes') return base.map((q, i) => q + (componentes[i] || 0));
    if (!ref) throw new RangeError('Escolha um corpo de referência para esse tipo de velocidade.');
    if (modo === 'circular') return velocidadeCircular(ref, posicao);
    if (modo === 'radialTangencial') return velocidadeRadialTangencial(ref, posicao, radial, tangencial);
    throw new RangeError(`Modo de velocidade desconhecido: ${modo}.`);
  }

  /* ---------- inserir, editar, excluir ---------- */
  nomeNovo(tipo) {
    this.contagem[tipo] = (this.contagem[tipo] || 0) + 1;
    const n = this.contagem[tipo];
    return n === 1 ? CATALOGO[tipo].nome : `${CATALOGO[tipo].nome} ${n}`;
  }
  /** Cria o corpo (validado) sem inseri-lo: é o que o fantasma carrega durante o arraste. */
  prepararCorpo(tipo, ajustes = {}) { return criarCorpo(tipo, ajustes); }

  /**
   * Inserção definitiva. corpo: resultado de prepararCorpo; posicao (m); velocidade: opções de velocidadeInicial;
   * iniciar: 'imediato' | 'aguardar'. Devolve o id.
   */
  inserir(corpo, posicao, { velocidade = {}, iniciar = 'imediato' } = {}) {
    if (corpo.cenario) throw new RangeError('Elementos de cenário não entram na simulação.');
    const v = this.velocidadeInicial(posicao, velocidade);
    const id = this.mundo.adicionar({ ...corpo, nome: corpo.nome && corpo.nomeFixo ? corpo.nome : this.nomeNovo(corpo.tipo), x: posicao.slice(), v });
    if (iniciar === 'aguardar') this.pausar('aguardando');
    this.emitir('inserido', { id });
    this.emitir('universo');
    return id;
  }

  remover(id) {
    const ok = this.mundo.remover(id);
    if (ok) { this.rastros.delete(id); this.sondas = this.sondas.filter((s) => s.centro !== id); this.emitir('universo'); }
    return ok;
  }

  /** Começa a mover um corpo inserido: sai da física e a simulação pausa (e volta a rodar ao terminar). */
  iniciarMover(id) {
    const estavaRodando = this.rodando;
    if (estavaRodando) this.pausar('edicao');
    const bilhete = this.mundo.iniciarEdicao(id);
    this.emitir('universo');
    return { bilhete, estavaRodando };
  }
  concluirMover(edicao, posicao) {
    try {
      const ok = this.mundo.concluirEdicao(edicao.bilhete, { x: posicao.slice() });
      if (ok) this.rastros.delete(edicao.bilhete.id);
      return ok;
    } finally { this.#retomar(edicao); }
  }
  cancelarMover(edicao) {
    const ok = this.mundo.cancelarEdicao(edicao.bilhete);
    this.#retomar(edicao);
    return ok;
  }
  #retomar(edicao) {
    this.emitir('universo');
    if (edicao.estavaRodando && !edicao.retomado) { edicao.retomado = true; this.rodar(); }
  }

  /** Muda propriedades (massa, raio, temperatura, spin, rotação, nome) ou a velocidade, validando a física. */
  editar(id, mudancas) {
    const atual = this.mundo.obter(id);
    if (!atual) throw new RangeError('Esse corpo não está no universo.');
    const ajustes = {};
    for (const k of CAMPOS_EDITAVEIS) if (mudancas[k] !== undefined) ajustes[k] = mudancas[k];
    const base = { nome: atual.nome, m: atual.m, T: atual.T, chi: atual.chi, rotacao: atual.rotacao };
    // buraco negro: o raio é o horizonte; anã branca: o raio sai da massa (Nauenberg), salvo se o aluno o mudar
    if (!['buraco-negro', 'ana-branca'].includes(atual.classe)) base.R = atual.R;
    const novo = criarCorpo(atual.tipo, { ...base, ...ajustes }); // valida antes de mexer no mundo
    const edicao = this.iniciarMover(id);
    try {
      this.mundo.concluirEdicao(edicao.bilhete, { ...novo, x: atual.x, v: mudancas.v ?? atual.v, id });
    } finally { this.#retomar(edicao); }
    return this.mundo.obter(id);
  }

  /** Cópia ao lado do original (mesma velocidade), no primeiro lugar livre. */
  duplicar(id) {
    const c = this.mundo.obter(id);
    if (!c) throw new RangeError('Esse corpo não está no universo.');
    const passo = Math.max(4 * (c.R || 0), this.escala.L / 25);
    for (let k = 1; k <= 12; k++) {
      const ang = k * 2.39996, p = [c.x[0] + k * passo * Math.cos(ang), c.x[1] + k * passo * Math.sin(ang), c.x[2]];
      if (!this.escala.dentro(p)) continue;
      try {
        const { id: _, nome, ordem, ...resto } = c;
        const nid = this.mundo.adicionar({ ...resto, nome: this.nomeNovo(c.tipo), x: p });
        this.emitir('universo');
        return nid;
      } catch { /* sobreposto: tenta mais longe */ }
    }
    throw new RangeError('Não há espaço livre perto deste corpo dentro da região.');
  }

  /* ---------- sondas: partículas e fótons em geodésicas ---------- */
  /**
   * Lança uma partícula (velocidade em m/s, medida por um observador parado no ponto) ou um fóton a partir de
   * `posicao` na direção `direcao`. A trajetória é a geodésica da métrica EXATA do corpo dominante (Schwarzschild,
   * ou Kerr se for um buraco negro com spin), ignorando os outros corpos. Devolve a sonda criada.
   */
  lancar(tipo, posicao, direcao, velocidade = 0, opcoes = {}) {
    const { lambdaMax = null, maxPassos = 20000, eventos = [], medir = false } = opcoes;
    const centro = this.corpoDominante(posicao);
    if (!centro) throw new RangeError('Coloque pelo menos um corpo no universo antes de lançar partículas ou luz.');
    const Mg = K.G * centro.m / (K.c * K.c), chi = centro.classe === 'buraco-negro' ? (centro.chi ?? 0) : 0;
    const metrica = kerrSchild(chi);
    const rel = posicao.map((q, i) => (q - centro.x[i]) / Mg);
    const n = Math.hypot(...direcao);
    if (!(n > 0)) throw new RangeError('Escolha uma direção de lançamento.');
    const dir = direcao.map((q) => q / n);
    const v = tipo === 'foton' ? dir : dir.map((q) => q * velocidade / K.c);
    const estado = estadoInicialEstatico(metrica, [0, ...rel], v, tipo === 'foton' ? 'nula' : 'temporal');
    const r0 = Math.hypot(...rel);
    const superficie = centro.classe === 'buraco-negro' ? null : (centro.R || 0) / Mg;
    if (superficie && r0 <= superficie) throw new RangeError('O ponto de lançamento fica dentro do corpo.');
    const rMax = (2 * this.escala.L) / Mg + r0;
    const res = integrarGeodesica(metrica, estado, {
      rMax, rSuperficie: superficie, maxPassos, tol: 1e-10, eventos,
      lambdaMax: lambdaMax ?? (tipo === 'foton' ? 50 * rMax : 30 * 2 * Math.PI * r0 ** 1.5)
    });
    const Tg = Mg / K.c;
    const pontos = res.pontos.map((p) => p.x.slice(1).map((q) => q * Mg));
    const tempos = res.pontos.map((p) => (tempoBL(chi, p.x[0], Math.max(p.r, 1.0001 * metrica.horizonte)) - tempoBL(chi, 0, r0)) * Tg);
    for (let i = 1; i < tempos.length; i++) if (tempos[i] < tempos[i - 1]) tempos[i] = tempos[i - 1]; // coordenadas: só para animar
    const sonda = { id: `s${this.sondas.length + 1}-${Date.now() % 1e6}`, tipo, centro: centro.id, nomeCentro: centro.nome, chi, pontos, tempos, inicio: this.tempo, fim: res.fim, Mg };
    if (medir) {
      // medidas feitas na própria trajetória calculada (plano xy do corpo central, em unidades de M)
      const xy = res.pontos.map((p) => [p.x[1], p.x[2]]), az = azimuteAcumulado(xy);
      const indice = (l) => { const i = res.pontos.findIndex((p) => p.lambda >= l); return i < 0 ? res.pontos.length - 1 : i; };
      const marcar = (tipoEv) => res.eventos.filter((e) => e.tipo === tipoEv).map((e) => {
        const i = indice(e.lambda);
        return { t: tempos[i], fi: desenrolarAngulo(e.fi, az[i]), r: e.r * Mg, x: e.x.slice(1).map((q) => q * Mg) };
      });
      sonda.periastros = marcar('periastro');
      sonda.apoastros = marcar('apoastro');
      sonda.desvio = desvioAcumulado(xy);
      sonda.constantes = constantes(metrica, estado.x, estado.u);
      sonda.tempoProprio = res.lambda * Tg;
    }
    this.sondas.push(sonda);
    if (this.sondas.length > 12) this.sondas.shift();
    this.emitir('sonda', sonda);
    return sonda;
  }
  limparSondas() { this.sondas = []; this.emitir('sonda'); }

  /**
   * Partícula na órbita ligada EXATA de Schwarzschild com periastro rp e apoastro ra (em GM/c² do corpo central),
   * no plano xy, começando no periastro sobre o eixo +x do corpo. A velocidade inicial é a medida por um observador
   * parado ali: v = L·√(1 − 2/rp)/(rp·E). Só para corpos sem rotação (spin zero).
   */
  lancarOrbita(centroId, rp, ra, { voltas = 8 } = {}) {
    const c = this.mundo.obter(centroId);
    if (!c) throw new RangeError('Esse corpo não está no universo.');
    if (c.classe === 'buraco-negro' && Math.abs(c.chi || 0) > 1e-12) throw new RangeError('A órbita com periastro e apoastro escolhidos usa a métrica de Schwarzschild: deixe o spin em zero.');
    const Mg = K.G * c.m / (K.c * K.c);
    if (c.classe !== 'buraco-negro' && rp * Mg <= (c.R || 0)) throw new RangeError('O periastro ficaria dentro do corpo.');
    const v = velocidadeLocalPeriastro(rp, ra) * K.c, a = (rp + ra) / 2;
    return this.lancar('particula', [c.x[0] + rp * Mg, c.x[1], c.x[2]], [0, 1, 0], v,
      { lambdaMax: voltas * 2 * Math.PI * a ** 1.5 * 1.3, maxPassos: 80000, eventos: ['periastro', 'apoastro'], medir: true });
  }
}
