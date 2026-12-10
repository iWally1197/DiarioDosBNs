/* Diário dos BNs — Movimento retilíneo: experimentos guiados (Prever → Observar → Explicar), desafios
   com meta e exemplos resolvidos. Cada resposta certa e cada número das explicações saem de modelo.js
   (aprendizagem.test.mjs confere as respostas com as fórmulas de livro). */
import * as M from './modelo.js?v=movimento-20261210-4';

const $ = (id) => document.getElementById(id);
const fmtN = new Map();
/** número em pt-BR com sinal de menos tipográfico */
export function f(n, casas = 2) {
  if (!fmtN.has(casas)) fmtN.set(casas, new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }));
  return fmtN.get(casas).format(Math.abs(n) < 0.5 * 10 ** -casas ? 0 : n).replace('-', '−');
}
const mruv = (x0, v0, a) => ({ tipo: 'mruv', valores: { x0, v0, a } });
const mru = (x0, v0) => ({ tipo: 'mru', valores: { x0, v0 } });
const movel = (id, c) => ({ id, tipo: c.tipo, x0: c.valores.x0, v0: c.valores.v0, a: c.tipo === 'mru' ? 0 : c.valores.a });
const moveisDe = (cfg) => Object.entries(cfg.carros).map(([id, c]) => movel(id, c));
const cfgPadrao = (c) => ({ modo: 'explorar', duracao: 10, frenagem: false, chegada: 30, sensores: [0, 10], ...c });

/* ---------------- experimentos guiados ----------------
   cada um: config, pergunta, opções (uma certa), o que observar, instante em que a observação para (tAlvo)
   e a explicação, escrita a partir dos números do modelo. */
export const EXPERIMENTOS = [
  {
    id: 'repouso', titulo: 'Partida do repouso',
    config: cfgPadrao({ carros: { A: mruv(0, 0, 2) }, duracao: 6 }),
    contexto: 'O carrinho parte do repouso em x = 0 com aceleração constante de 2 m/s².',
    pergunta: 'Onde ele estará em t = 4 s?', tAlvo: 4,
    opcoes() { const x = M.estado(moveisDe(this.config)[0], 4).x; return [{ texto: `${f(x / 2, 0)} m`, certa: false }, { texto: `${f(x, 0)} m`, certa: true }, { texto: `${f(2 * x, 0)} m`, certa: false }]; },
    observar: 'Rode o experimento: ele para sozinho em t = 4 s. Olhe a posição no painel e a curva x × t.',
    explicacao() {
      const m = moveisDe(this.config)[0], e2 = M.estado(m, 2), e4 = M.estado(m, 4);
      return `Com v₀ = 0, x = x₀ + a·t²/2 = 2 · 4² / 2 = ${f(e4.x, 0)} m, e a velocidade chega a ${f(e4.v, 0)} m/s. A posição cresce com o quadrado do tempo: em 2 s o carrinho andou ${f(e2.x, 0)} m; dobrando o tempo, a distância fica quatro vezes maior. Por isso o gráfico x × t é uma parábola.`;
    }
  },
  {
    id: 'inicial', titulo: 'Velocidade inicial e aceleração',
    config: cfgPadrao({ carros: { A: mruv(0, 2, 1) }, duracao: 8 }),
    contexto: 'O carrinho já sai com 2 m/s e acelera 1 m/s².',
    pergunta: 'Em t = 3 s, quanto do deslocamento vem da velocidade inicial (v₀·t) e quanto vem da aceleração (a·t²/2)?', tAlvo: 3,
    opcoes() { return [{ texto: '6 m da velocidade inicial e 4,5 m da aceleração', certa: true }, { texto: '6 m da velocidade inicial e 9 m da aceleração', certa: false }, { texto: '3 m da velocidade inicial e 4,5 m da aceleração', certa: false }]; },
    observar: 'Rode até t = 3 s e ligue “Inclinação e área” nos gráficos: a área sob v × t é o deslocamento.',
    explicacao() {
      const e = M.estado(moveisDe(this.config)[0], 3);
      return `v₀·t = 2 · 3 = 6 m (o retângulo sob o gráfico v × t) e a·t²/2 = 1 · 9 / 2 = 4,5 m (o triângulo acima dele). O deslocamento total é ${f(e.deslocamento, 1)} m. As duas parcelas se somam porque a área sob v × t é o deslocamento.`;
    }
  },
  {
    id: 'freio', titulo: 'Aceleração oposta à velocidade',
    config: cfgPadrao({ carros: { A: mruv(0, 10, -2) }, duracao: 8, frenagem: true }),
    contexto: 'O carrinho sai a 10 m/s e a aceleração, de −2 m/s², é contrária ao movimento. O freio segura o carrinho quando ele para.',
    pergunta: 'Em que instante a velocidade chega a zero?', tAlvo: 8,
    opcoes() { const t = M.tempoParada(moveisDe(this.config)[0]); return [{ texto: `${f(t / 2.5, 0)} s`, certa: false }, { texto: `${f(t, 0)} s`, certa: true }, { texto: `${f(2 * t, 0)} s`, certa: false }]; },
    observar: 'Rode o experimento inteiro. Observe a seta da velocidade encolher e o gráfico v × t chegar a zero.',
    explicacao() {
      const m = moveisDe(this.config)[0], t = M.tempoParada(m), e = M.estado(m, t, { frenagem: true });
      return `v = v₀ + a·t = 10 − 2t, que vale zero em t = 10 ÷ 2 = ${f(t, 0)} s. Até lá o carrinho anda ${f(e.x, 0)} m (pela equação de Torricelli: 0 = 10² − 2 · 2 · Δx, Δx = 25 m). Sinais opostos de v e a: o movimento é retardado. Sem o freio, a mesma aceleração faria o carrinho voltar.`;
    }
  },
  {
    id: 'retrogrado', titulo: 'Sentido negativo',
    config: cfgPadrao({ carros: { A: mruv(8, -2, -1) }, duracao: 6 }),
    contexto: 'O carrinho parte de x = 8 m com v₀ = −2 m/s e a = −1 m/s².',
    pergunta: 'A rapidez (o valor da velocidade, sem sinal) aumenta ou diminui?', tAlvo: 4,
    opcoes() { return [{ texto: 'Aumenta', certa: true }, { texto: 'Diminui, porque a aceleração é negativa', certa: false }, { texto: 'Fica igual', certa: false }]; },
    observar: 'Rode até t = 4 s e acompanhe a seta da velocidade e a leitura de v.',
    explicacao() {
      const e = M.estado(moveisDe(this.config)[0], 4);
      return `v = −2 − t: em t = 4 s, v = ${f(e.v, 0)} m/s, rapidez ${f(Math.abs(e.v), 0)} m/s. Velocidade e aceleração têm o mesmo sinal, então o movimento é acelerado, mesmo com a < 0. O sinal da aceleração indica o sentido do vetor, não se o carrinho está “freando”. A posição diminui (de 8 m para ${f(e.x, 0)} m): movimento retrógrado.`;
    }
  },
  {
    id: 'mru-mruv', titulo: 'MRU e MRUV lado a lado',
    config: cfgPadrao({ modo: 'comparar', carros: { A: mru(0, 2), B: mruv(0, 2, 1) }, duracao: 6, sensores: [2, 4] }),
    contexto: 'A (MRU) e B (MRUV, a = 1 m/s²) saem juntos da origem com 2 m/s.',
    pergunta: 'Em cada segundo, os dois percorrem distâncias iguais?', tAlvo: 4,
    opcoes() { return [{ texto: 'Só o carrinho em MRU percorre distâncias iguais a cada segundo', certa: true }, { texto: 'Os dois percorrem distâncias iguais a cada segundo', certa: false }, { texto: 'Nenhum dos dois', certa: false }]; },
    observar: 'Rode até t = 4 s. Use a linha do tempo de 1 em 1 s e o botão “Registrar” para anotar as posições.',
    explicacao() {
      const [A, B] = moveisDe(this.config), passos = [1, 2, 3, 4].map((t) => M.estado(B, t).x - M.estado(B, t - 1).x);
      return `A anda ${f(M.estado(A, 1).x, 0)} m a cada segundo. B anda ${passos.map((d) => f(d, 1)).join(' m, ')} m: cada segundo, a·(1 s)² = 1 m a mais. Distâncias iguais em tempos iguais é a marca do MRU; no MRUV elas crescem em progressão aritmética.`;
    }
  },
  {
    id: 'encontro', titulo: 'Quantos encontros?',
    config: cfgPadrao({ modo: 'comparar', carros: { A: mruv(0, 10, -2), B: mru(20, 0) }, duracao: 8, chegada: 30 }),
    contexto: 'A sai da origem a 10 m/s com a = −2 m/s². B está parado em x = 20 m.',
    pergunta: 'Quantas vezes os carrinhos se encontram até t = 8 s?', tAlvo: 8,
    opcoes() { const n = M.encontros(...moveisDe(this.config), 8).lista.length; return [0, 1, 2].map((k) => ({ texto: String(k), certa: k === n })); },
    observar: 'Rode o experimento inteiro e acompanhe os marcos de encontro na pista e os círculos no gráfico x × t.',
    explicacao() {
      const [A, B] = moveisDe(this.config), l = M.encontros(A, B, 8).lista, inv = M.tempoInversao(A);
      return `Os encontros são as soluções de 10t − t² = 20: t = ${l.map((e) => f(e.t)).join(' s e t = ')} s. A passa por B, para em x = ${f(M.estado(A, inv).x, 0)} m (t = ${f(inv, 0)} s), volta e passa por B de novo. São ${l.length} encontros: onde as curvas de x × t se cruzam.`;
    }
  },
  {
    id: 'aceleracoes', titulo: 'Acelerações diferentes',
    config: cfgPadrao({ modo: 'comparar', carros: { A: mruv(0, 0, 1), B: mruv(16, 0, -0.5) }, duracao: 8, chegada: 30 }),
    contexto: 'A parte do repouso em x = 0 com a = 1 m/s². B parte do repouso em x = 16 m com a = −0,5 m/s² (vai para a esquerda).',
    pergunta: 'Onde eles se encontram?', tAlvo: 8,
    opcoes() { return [{ texto: 'Mais perto do ponto de partida de A', certa: false }, { texto: 'No meio, em x = 8 m', certa: false }, { texto: 'Mais perto do ponto de partida de B', certa: true }]; },
    observar: 'Rode e veja o marco do encontro na pista. Compare as inclinações das curvas x × t.',
    explicacao() {
      const [A, B] = moveisDe(this.config), e = M.encontros(A, B, 8).lista[0];
      return `0,5t² = 16 − 0,25t² dá t = ${f(e.t)} s e x = ${f(e.x)} m: A andou ${f(e.x)} m e B andou ${f(16 - e.x)} m. Partindo do repouso, cada um anda a·t²/2 no mesmo tempo; A tem o dobro da aceleração (em módulo) e por isso anda o dobro.`;
    }
  },
  {
    id: 'inversao', titulo: 'O carrinho que volta',
    config: cfgPadrao({ carros: { A: mruv(0, 8, -2) }, duracao: 8 }),
    contexto: 'O carrinho sai a 8 m/s com a = −2 m/s², sem freio: a aceleração continua agindo o tempo todo.',
    pergunta: 'Depois que a velocidade chega a zero, o carrinho…', tAlvo: 7,
    opcoes() { return [{ texto: 'fica parado', certa: false }, { texto: 'volta, cada vez mais rápido', certa: true }, { texto: 'volta com velocidade constante', certa: false }]; },
    observar: 'Rode até t = 7 s. Veja o losango no gráfico, que marca a inversão, e o sinal de v depois dele.',
    explicacao() {
      const m = moveisDe(this.config)[0], t = M.tempoInversao(m), e = M.estado(m, t), e7 = M.estado(m, 7);
      return `v = 8 − 2t vale zero em t = ${f(t, 0)} s, em x = ${f(e.x, 0)} m (o vértice da parábola). A aceleração continua −2 m/s², então v fica negativa e cresce em módulo: em t = 7 s, v = ${f(e7.v, 0)} m/s. Parado por um instante não quer dizer aceleração zero.`;
    }
  },
  {
    id: 'medir', titulo: 'Medir a aceleração com sensores',
    config: cfgPadrao({ carros: { A: mruv(0, 1, 1.2) }, duracao: 6, sensores: [4, 8] }),
    contexto: 'O carrinho sai a 1 m/s com a = 1,2 m/s². Os sensores estão em 4 m e 8 m (bancada de medição, abaixo dos gráficos).',
    pergunta: 'Que aceleração média os sensores vão medir entre S1 e S2?', tAlvo: 6,
    opcoes() { return [{ texto: '1,2 m/s², a mesma configurada', certa: true }, { texto: 'Mais que 1,2 m/s², porque a velocidade aumenta', certa: false }, { texto: 'Depende de onde ficam os sensores', certa: false }]; },
    observar: 'Rode o experimento inteiro e leia a tabela dos sensores na bancada. Depois mude a posição de S2 e rode de novo.',
    explicacao() {
      const m = moveisDe(this.config)[0], [t1] = M.cruzamentos(m, 4, 6), [t2] = M.cruzamentos(m, 8, 6);
      const v1 = M.estado(m, t1).v, v2 = M.estado(m, t2).v;
      return `S1 em t = ${f(t1)} s (v = ${f(v1)} m/s) e S2 em t = ${f(t2)} s (v = ${f(v2)} m/s): Δv ÷ Δt = ${f((v2 - v1) / (t2 - t1))} m/s². Com aceleração constante, a aceleração média é a mesma para qualquer par de sensores. Já a velocidade média, ${f(4 / (t2 - t1))} m/s, depende do trecho.`;
    }
  },
  {
    id: 'previsao', titulo: 'Desafio de previsão',
    config: cfgPadrao({ carros: { A: mruv(0, 3, -0.5) }, duracao: 8 }),
    contexto: 'x₀ = 0, v₀ = 3 m/s e a = −0,5 m/s².',
    pergunta: 'Preveja a posição e a velocidade em t = 3 s.', tAlvo: 3,
    opcoes() {
      const e = M.estado(moveisDe(this.config)[0], 3);
      return [{ texto: `x = ${f(e.x)} m e v = ${f(e.v, 1)} m/s`, certa: true }, { texto: `x = ${f(9)} m e v = ${f(3, 1)} m/s`, certa: false }, { texto: `x = ${f(e.x)} m e v = ${f(-e.v, 1)} m/s`, certa: false }];
    },
    observar: 'Rode até t = 3 s e compare com as leituras do painel.',
    explicacao() {
      const e = M.estado(moveisDe(this.config)[0], 3);
      return `x = 3 · 3 − 0,5 · 3² / 2 = 9 − 2,25 = ${f(e.x)} m e v = 3 − 0,5 · 3 = ${f(e.v, 1)} m/s. O carrinho ainda vai para a direita (v > 0), mas mais devagar: movimento retardado.`;
    }
  }
];

/* ---------------- desafios com meta ---------------- */
export const DESAFIOS = [
  {
    id: 'parar', titulo: 'Pare sobre a marca',
    enunciado: 'Partindo de x = 0, ajuste v₀ e a para o carrinho parar (com o freio) exatamente em x = 12 m, com tolerância de 0,1 m.',
    config: cfgPadrao({ carros: { A: mruv(0, 6, -1) }, duracao: 10, frenagem: true, sensores: [12, 20] }),
    conferir({ moveis, op, duracao }) {
      const m = moveis[0];
      if (m.tipo !== 'mruv') return { ok: false, msg: 'Use o MRUV: para parar, a aceleração precisa ser contrária à velocidade.' };
      if (Math.abs(m.x0) > 1e-9) return { ok: false, msg: `A partida deve ser em x = 0 (agora x₀ = ${f(m.x0, 1)} m).` };
      const t = M.tempoParada(m);
      if (t === null) return { ok: false, msg: 'Com v₀ e a do mesmo sinal (ou a = 0), o carrinho nunca para.' };
      if (t > duracao) return { ok: false, msg: `Ele só pararia em t = ${f(t)} s, depois do fim do experimento (${f(duracao, 1)} s).` };
      if (!op.frenagem) return { ok: false, msg: 'Ligue “Frear até parar”, senão ele volta depois de parar.' };
      const x = M.estado(m, t, op).x, erro = x - 12;
      return Math.abs(erro) <= 0.1 ? { ok: true, msg: `Parou em x = ${f(x)} m em t = ${f(t)} s. Pela equação de Torricelli, v₀² = 2·|a|·12.` } : { ok: false, msg: `Parou em x = ${f(x)} m: ${f(Math.abs(erro))} m ${erro > 0 ? 'depois' : 'antes'} da marca.` };
    }
  },
  {
    id: 'alcancar', titulo: 'Alcance na chegada',
    enunciado: 'A anda em MRU a 5 m/s a partir de x = 0. B parte do repouso, também de x = 0. Ajuste a aceleração de B para ele alcançar A exatamente na chegada, em x = 40 m (tolerância de 0,2 m).',
    config: cfgPadrao({ modo: 'comparar', carros: { A: mru(0, 5), B: mruv(0, 0, 1) }, duracao: 12, chegada: 40 }),
    editar: 'B',
    conferir({ moveis, op, duracao }) {
      const [A, B] = moveis;
      if (!B) return { ok: false, msg: 'Este desafio usa os dois carrinhos (modo Comparar).' };
      if (A.tipo !== 'mru' || A.v0 !== 5 || A.x0 !== 0) return { ok: false, msg: 'Deixe A como está: MRU, x₀ = 0 e v = 5 m/s.' };
      if (B.tipo !== 'mruv' || B.x0 !== 0 || B.v0 !== 0) return { ok: false, msg: 'B deve partir do repouso em x = 0, em MRUV.' };
      const l = M.encontros(A, B, duracao, op).lista.filter((e) => e.t > 1e-9);
      if (!l.length) return { ok: false, msg: 'Com essa aceleração, B não alcança A até o fim do experimento.' };
      const e = l[0], erro = e.x - 40;
      return Math.abs(erro) <= 0.2 ? { ok: true, msg: `Alcançou em x = ${f(e.x)} m, em t = ${f(e.t)} s. A leva 8 s até 40 m; B precisa de a·8²/2 = 40.` } : { ok: false, msg: `B alcança A em x = ${f(e.x)} m (t = ${f(e.t)} s): ${erro > 0 ? 'passou' : 'faltam'} ${f(Math.abs(erro))} m.` };
    }
  },
  {
    id: 'horario', titulo: 'Passe no horário',
    enunciado: 'Em MRU, partindo de x = −10 m, escolha a velocidade para o carrinho passar pelo sensor S2 (x = 15 m) exatamente em t = 5 s (tolerância de 0,05 s).',
    config: cfgPadrao({ carros: { A: mru(-10, 2) }, duracao: 8, sensores: [0, 15] }),
    conferir({ moveis, op, duracao, sensores }) {
      const m = moveis[0];
      if (m.tipo !== 'mru') return { ok: false, msg: 'Use o MRU (velocidade constante).' };
      if (m.x0 !== -10) return { ok: false, msg: `A partida deve ser em x = −10 m (agora x₀ = ${f(m.x0, 1)} m).` };
      if (sensores[1] !== 15) return { ok: false, msg: 'Deixe o sensor S2 em x = 15 m.' };
      const [t] = M.cruzamentos(m, 15, duracao, op);
      if (t === undefined) return { ok: false, msg: 'O carrinho não passa por S2 até o fim do experimento.' };
      return Math.abs(t - 5) <= 0.05 ? { ok: true, msg: `Passou em t = ${f(t)} s. v = Δx ÷ Δt = 25 m ÷ 5 s.` } : { ok: false, msg: `Passou em t = ${f(t)} s: ${f(Math.abs(t - 5))} s ${t > 5 ? 'atrasado' : 'adiantado'}.` };
    }
  }
];

/* ---------------- exemplos resolvidos (carregáveis) ---------------- */
export const EXEMPLOS = {
  caminhao: cfgPadrao({ modo: 'comparar', carros: { A: mru(0, 4), B: mruv(0, 0, 1) }, duracao: 12, chegada: 40 }),
  freada: cfgPadrao({ carros: { A: mruv(0, 20, -4) }, duracao: 8, frenagem: true, sensores: [0, 50] }),
  origem: cfgPadrao({ carros: { A: mru(-10, 5) }, duracao: 6, sensores: [0, 10] })
};

/**
 * @param {{ aplicarConfig: (c:object, op?:{editar?:string}) => void, leitura: () => ({ moveis, op, duracao, sensores }),
 *   rodarAte: (t:number) => void, mostrarCompleta: (v:boolean) => void, avisar: (msg:string) => void }} api
 */
export function criarAprendizagem(api) {
  let indice = 0, etapa = 'prever', escolha = null, aberto = false;
  const lista = $('mr-guia-lista');
  lista.replaceChildren(...EXPERIMENTOS.map((x, i) => { const o = document.createElement('option'); o.value = x.id; o.textContent = `${i + 1}. ${x.titulo}`; return o; }));

  function mostrarEtapa() {
    $('mr-guia-observar').hidden = etapa === 'prever'; $('mr-guia-explicar').hidden = etapa !== 'explicar';
    for (const li of document.querySelectorAll('[data-mr-etapa]')) { const atual = li.dataset.mrEtapa === etapa; li.classList.toggle('is-atual', atual); if (atual) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); }
    $('mr-guia-confirmar').hidden = etapa !== 'prever';
    for (const r of document.querySelectorAll('#mr-guia-opcoes input')) r.disabled = etapa !== 'prever';
  }
  function carregar(i) {
    indice = (i + EXPERIMENTOS.length) % EXPERIMENTOS.length;
    const x = EXPERIMENTOS[indice]; etapa = 'prever'; escolha = null;
    lista.value = x.id;
    api.aplicarConfig(x.config);
    api.mostrarCompleta(false); // a curva completa entregaria a resposta antes da previsão
    $('mr-guia-contexto').textContent = x.contexto;
    $('mr-guia-pergunta').textContent = x.pergunta;
    const opcoes = x.opcoes();
    $('mr-guia-opcoes').replaceChildren(...opcoes.map((o, k) => {
      const rot = document.createElement('label'); rot.className = 'mr-guia-opcao';
      const r = document.createElement('input'); r.type = 'radio'; r.name = 'mr-guia-opcao'; r.value = String(k);
      r.addEventListener('change', () => { escolha = k; $('mr-guia-confirmar').disabled = false; });
      const s = document.createElement('span'); s.textContent = o.texto;
      rot.append(r, s); return rot;
    }));
    $('mr-guia-confirmar').disabled = true;
    $('mr-guia-observar-txt').textContent = x.observar;
    $('mr-guia-veredito').textContent = ''; $('mr-guia-explicacao').textContent = '';
    $('mr-guia-veredito').className = 'mr-guia-veredito';
    $('mr-guia-posicao').textContent = `${indice + 1} de ${EXPERIMENTOS.length}`;
    try { const u = new URL(location.href); u.searchParams.set('aba', 'guiado'); u.searchParams.set('exp', x.id); for (const k of ['a', 'b', 'd', 'f', 'c', 's', 'modo']) u.searchParams.delete(k); history.replaceState(null, '', u); } catch {}
    mostrarEtapa();
    api.avisar(`Experimento guiado ${indice + 1}: ${x.titulo}. Primeiro, faça a sua previsão.`);
  }
  lista.addEventListener('change', () => carregar(EXPERIMENTOS.findIndex((x) => x.id === lista.value)));
  $('mr-guia-anterior').addEventListener('click', () => carregar(indice - 1));
  $('mr-guia-proximo').addEventListener('click', () => carregar(indice + 1));
  $('mr-guia-confirmar').addEventListener('click', () => {
    if (escolha === null) return;
    etapa = 'observar'; mostrarEtapa(); $('mr-guia-rodar').focus();
    api.avisar('Previsão registrada. Agora rode o experimento e observe.');
  });
  $('mr-guia-rodar').addEventListener('click', () => api.rodarAte(EXPERIMENTOS[indice].tAlvo));
  $('mr-guia-ver').addEventListener('click', () => {
    const x = EXPERIMENTOS[indice], opcoes = x.opcoes(), certa = opcoes.findIndex((o) => o.certa), acertou = escolha === certa;
    etapa = 'explicar'; mostrarEtapa();
    const v = $('mr-guia-veredito');
    v.className = `mr-guia-veredito ${acertou ? 'is-certo' : 'is-errado'}`;
    v.textContent = acertou ? `Sua previsão se confirmou: ${opcoes[certa].texto}.` : `Você previu “${opcoes[escolha]?.texto ?? '—'}”; o resultado foi “${opcoes[certa].texto}”.`;
    $('mr-guia-explicacao').textContent = x.explicacao();
    api.mostrarCompleta(true);
  });

  /* desafios */
  for (const d of DESAFIOS) {
    $(`mr-des-${d.id}-carregar`).addEventListener('click', () => { api.aplicarConfig(d.config, { editar: d.editar }); api.avisar(`Desafio “${d.titulo}” carregado. Ajuste as condições iniciais e clique em Conferir.`); });
    $(`mr-des-${d.id}-conferir`).addEventListener('click', () => {
      const r = d.conferir(api.leitura()), el = $(`mr-des-${d.id}-res`);
      el.textContent = (r.ok ? 'Conseguiu! ' : 'Ainda não. ') + r.msg; el.className = `mr-des-res ${r.ok ? 'is-certo' : 'is-errado'}`;
    });
  }
  /* exemplos resolvidos */
  for (const b of document.querySelectorAll('[data-mr-exemplo]')) b.addEventListener('click', () => {
    const c = EXEMPLOS[b.dataset.mrExemplo]; if (!c) return;
    api.aplicarConfig(c); api.avisar('Exemplo carregado no laboratório. Inicie para conferir a resolução.');
    document.getElementById('mr-figura')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });

  return {
    abrir(id) { aberto = true; const i = EXPERIMENTOS.findIndex((x) => x.id === id); carregar(i >= 0 ? i : indice); },
    fechar() { if (!aberto) return; aberto = false; api.mostrarCompleta(true); try { const u = new URL(location.href); u.searchParams.delete('exp'); history.replaceState(null, '', u); } catch {} },
    get estado() { return { aberto, indice, id: EXPERIMENTOS[indice].id, etapa, escolha }; }
  };
}
