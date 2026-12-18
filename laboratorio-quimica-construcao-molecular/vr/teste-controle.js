/* Diário dos BNs — Construção molecular VR: "Configurar controle VR" → Testar o controle.
   Antes de entrar no VR, o aluno vê o desenho do controle do VR Box e cada botão acende quando é pressionado,
   pela mesma leitura que o VR usa (BNS VR Controller: Gamepad API a cada quadro, teclado e toque).
   Mostra o modelo reconhecido, os botões e eixos que chegam ao navegador, os que não existem neste controle e
   um teste próprio do botão A: pressionar → segurar → soltar, contados uma vez cada.
   Daqui o aluno abre a calibração (trocar os botões) ou restaura o mapeamento original. */
import { ACOES, DIRECOES, descrever } from './entrada.js?v=construcao-20261218-2';
import { calibrar } from './calibracao.js?v=construcao-20261218-2';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, d = 1) => v.toFixed(d).replace('.', ',');

/* peças do desenho (como na foto do controle) → ações do laboratório */
export const PECAS = [
  { id: 'j360', nome: 'Botão 360°', acoes: DIRECOES, funcao: 'andar' },
  { id: 'onoff', nome: 'ON/OFF', acoes: [], funcao: 'liga o controle (não chega ao navegador)' },
  { id: 'C', nome: 'C', acoes: ['C'], funcao: 'tabela periódica' },
  { id: 'A', nome: 'A', acoes: ['A'], funcao: 'apertar: pegar · apertar de novo: soltar' },
  { id: 'D', nome: 'D', acoes: ['D'], funcao: 'menu do laboratório' },
  { id: 'arroba', nome: '@', acoes: ['@'], funcao: 'modo de andar' },
  { id: 'B', nome: 'B', acoes: ['B'], funcao: 'cancelar e voltar' },
  { id: 'pular', nome: 'Pular (L1)', acoes: ['L1'], funcao: 'trocar a ferramenta' },
  { id: 'shoot', nome: 'Shoot (R1)', acoes: ['R1'], funcao: 'confirmar' }
];

/** Teste do botão A: estados pressionado / segurando / solto, cada pressionamento contado uma vez. */
export class TesteBotaoA {
  constructor() { this.pressoes = 0; this.solturas = 0; this.estado = 'solto'; this.inicio = 0; this.ultimo = 0; this.duracao = 0; }
  /** est: o retorno de Entrada.atualizar(); t em ms */
  passo(est, t) {
    if (est.desceu.has('A')) { this.pressoes++; this.inicio = t; this.estado = 'pressionado'; }
    else if (est.segurando.has('A')) { this.estado = 'segurando'; this.duracao = t - this.inicio; }
    if (est.subiu.has('A')) { this.solturas++; this.ultimo = t - this.inicio; this.duracao = 0; this.estado = 'soltou'; this.tSoltou = t; }
    else if (this.estado === 'soltou' && t - this.tSoltou > 900) this.estado = 'solto';
    return this;
  }
  get ok() { return this.pressoes > 0 && this.pressoes === this.solturas && this.ultimo > 0; }
}

function desenhoControle() {
  // contorno inspirado na foto: corpo alongado, 360° à esquerda, 4 botões em cima, 2 embaixo e gatilhos na ponta
  const bt = (id, x, y, rot) => `<g class="cmvr-peca" data-peca="${id}"><circle cx="${x}" cy="${y}" r="17"/><text x="${x}" y="${y + 1}">${rot}</text></g>`;
  return `<svg class="cmvr-controle-svg" viewBox="0 0 560 250" role="img" aria-label="Desenho do controle do VR Box; cada botão acende quando é pressionado">
    <path class="cmvr-corpo" d="M70 70 C 140 40, 420 40, 500 80 C 545 102, 545 170, 500 185 C 430 208, 300 196, 230 200 C 160 206, 90 215, 62 180 C 36 150, 36 96, 70 70 Z"/>
    <g class="cmvr-peca" data-peca="shoot"><rect x="20" y="168" width="44" height="22" rx="9"/><text x="42" y="180">Shoot</text></g>
    <g class="cmvr-peca" data-peca="pular"><rect x="14" y="136" width="44" height="22" rx="9"/><text x="36" y="148">Pular</text></g>
    <g class="cmvr-peca" data-peca="j360"><circle cx="122" cy="118" r="40"/><circle class="cmvr-pino" cx="122" cy="118" r="22"/><text x="122" y="176">360°</text></g>
    ${bt('onoff', 220, 92, 'ON')}${bt('C', 286, 98, 'C')}${bt('A', 352, 92, 'A')}${bt('D', 418, 100, 'D')}
    ${bt('arroba', 232, 150, '@')}${bt('B', 352, 148, 'B')}
  </svg>`;
}

/** Abre o teste. Resolve quando o aluno fecha. */
export function testarControle(entrada) {
  return new Promise((resolve) => {
    const caixa = document.createElement('div');
    caixa.className = 'cmvr-prep cmvr-teste';
    caixa.setAttribute('role', 'dialog');
    caixa.setAttribute('aria-modal', 'true');
    caixa.setAttribute('aria-labelledby', 'cmvr-teste-t');
    caixa.innerHTML = `<div class="cmvr-prep-caixa">
      <p class="cmvr-sobre">Configurar controle VR</p>
      <h2 id="cmvr-teste-t">Testar o controle</h2>
      <p class="cmvr-teste-estado" data-estado role="status" aria-live="polite"></p>
      ${desenhoControle()}
      <div class="cmvr-teste-a" data-teste-a>
        <b>Teste do botão A</b> <span>pressione, segure e solte A.</span>
        <div class="cmvr-teste-a-linha"><span class="cmvr-estado-a" data-estado-a>solto</span><span data-contagem></span></div>
        <p class="cmvr-dica" data-teste-a-ok></p>
      </div>
      <table class="cmvr-calib-tab cmvr-teste-tab"><thead><tr><th scope="col">Botão</th><th scope="col">Função</th><th scope="col">Entrada usada</th><th scope="col">Teste</th></tr></thead><tbody data-linhas></tbody></table>
      <p class="cmvr-dica" data-cru></p>
      <p class="cmvr-dica">O ON/OFF liga o controle e não chega ao navegador. Use o controle no modo jogo (o manual do controle mostra como trocar de modo); no modo teclado as teclas também são reconhecidas. Esc fecha este teste.</p>
      <div class="cmvr-acoes">
        <button type="button" class="cmvr-bt" data-c="calibrar">Calibrar os botões</button>
        <button type="button" class="cmvr-bt" data-c="restaurar">Restaurar o mapeamento original</button>
        <button type="button" class="cmvr-bt cmvr-bt-principal" data-c="fechar">Fechar</button>
      </div></div>`;
    document.body.append(caixa);
    const anterior = document.activeElement;
    const $ = (s) => caixa.querySelector(s);
    const testeA = new TesteBotaoA();
    const visto = new Set(); // ações que já funcionaram neste teste
    let raf = 0, fim = false, ultimoHtml = '';
    const segurarTeclas = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); return; } // não chega à preparação
      if (e.key === 'Tab' || caixa.hidden) return;
      e.preventDefault(); e.stopPropagation(); // Enter e Espaço são o A de um controle no modo teclado: não clicam nos botões

    };
    addEventListener('keydown', segurarTeclas, true);
    entrada.ligar(null);

    const entradaDe = (acao) => entrada.mapa[acao].find((x) => x.startsWith('gp:')) || entrada.mapa[acao][0];
    const existe = (g, id) => {
      if (!g || !id?.startsWith('gp:')) return true;
      const r = id.slice(3);
      return r[0] === 'b' ? +r.slice(1) < (g.buttons?.length || 0) : parseInt(r.slice(1), 10) < (g.axes?.length || 0);
    };
    const laco = () => {
      if (fim) return;
      const t = performance.now();
      const est = caixa.hidden ? null : entrada.atualizar();
      if (est) {
        testeA.passo(est, t);
        for (const a of est.segurando) visto.add(a);
        const mv = est.mover;
        if (mv[1] > 0.5) visto.add('frente'); if (mv[1] < -0.5) visto.add('tras');
        if (mv[0] > 0.5) visto.add('direita'); if (mv[0] < -0.5) visto.add('esquerda');
        const g = entrada.idControleAtual();
        // desenho: acende o que está pressionado agora; o pino do 360° segue o joystick
        for (const p of PECAS) {
          const el = caixa.querySelector(`[data-peca="${p.id}"]`);
          const on = p.id === 'j360' ? Math.hypot(mv[0], mv[1]) > 0.3 : p.acoes.some((a) => est.segurando.has(a));
          el.classList.toggle('is-on', on);
          el.classList.toggle('is-visto', p.acoes.length > 0 && p.acoes.every((a) => visto.has(a)));
        }
        const pino = $('.cmvr-pino');
        pino.setAttribute('cx', 122 + mv[0] * 14); pino.setAttribute('cy', 118 - mv[1] * 14);
        // linhas da tabela
        const linhas = PECAS.filter((p) => p.acoes.length).map((p) => {
          const ents = p.acoes.map(entradaDe);
          const falta = ents.filter((id) => !existe(g, id));
          const ok = p.acoes.every((a) => visto.has(a));
          const parcial = p.id === 'j360' ? DIRECOES.filter((d) => visto.has(d)).length : 0;
          const st = ok ? '<span class="cmvr-ok">✓ funcionou</span>'
            : falta.length ? '<span class="cmvr-falta">não existe neste controle — calibre</span>'
            : parcial ? `${parcial} de 4 direções` : 'pressione para testar';
          const entradaTxt = p.id === 'j360' ? (ents.every((x) => x?.startsWith('gp:e')) ? `eixos ${[...new Set(ents.map((x) => x.slice(4, -1)))].join(' e ')}` : ents.map(descrever).join(', ')) : descrever(ents[0]);
          return `<tr${p.acoes.some((a) => est.segurando.has(a)) ? ' class="is-on"' : ''}><th scope="row">${esc(p.nome)}</th><td>${esc(p.funcao)}</td><td>${esc(entradaTxt)}</td><td>${st}</td></tr>`;
        }).join('');
        if (linhas !== ultimoHtml) { $('[data-linhas]').innerHTML = linhas; ultimoHtml = linhas; }
        // estado da conexão e o que chega cru do controle
        const ign = entrada.eixos.ignorados(g);
        $('[data-estado]').textContent = g
          ? `Controle VR Box conectado · ${g.id.slice(0, 70)} · ${g.buttons?.length || 0} botões, ${g.axes?.length || 0} eixos${g.mapping === 'standard' ? ' (mapa padrão)' : ''}`
          : 'Nenhum controle no modo jogo ainda. Ligue o controle, pareie pelo Bluetooth do celular e pressione qualquer botão.';
        const cru = [...est.fisico.keys()].map(descrever);
        const eixos = g ? [...g.axes].map((a, i) => `${i}: ${num(a, 2)}${ign.includes(i) ? ' (parado, ignorado)' : ''}`).join(' · ') : '';
        $('[data-cru]').textContent = `Chegando agora: ${cru.length ? cru.join(', ') : 'nada'}${eixos ? ` · Eixos — ${eixos}` : ''}`;
        // teste do A
        const ea = $('[data-estado-a]');
        ea.textContent = { solto: 'solto', pressionado: 'pressionado', segurando: `segurando · ${num(testeA.duracao / 1000)} s`, soltou: 'soltou' }[testeA.estado];
        ea.dataset.estado = testeA.estado;
        $('[data-contagem]').textContent = `Pressionamentos: ${testeA.pressoes} · Solturas: ${testeA.solturas}${testeA.ultimo ? ` · Último: ${num(testeA.ultimo / 1000)} s segurado` : ''}`;
        $('[data-teste-a-ok]').textContent = testeA.ok
          ? '✓ O A detecta pressionar e soltar, e cada pressionamento conta uma vez. No VR, aperte A num átomo para pegá-lo e aperte de novo para soltar (ou escolha "Segurar" em Pegar com o A).'
          : testeA.pressoes ? 'Solte o A para completar o teste.' : '';
      }
      raf = requestAnimationFrame(laco);
    };
    raf = requestAnimationFrame(laco);
    const fechar = () => {
      if (fim) return;
      fim = true;
      cancelAnimationFrame(raf);
      entrada.desligar();
      removeEventListener('keydown', segurarTeclas, true);
      caixa.remove();
      anterior?.focus?.({ preventScroll: true });
      resolve({ testeA, visto: [...visto] });
    };
    caixa.addEventListener('click', async (e) => {
      const c = e.target.closest('[data-c]')?.dataset.c;
      if (!c) return;
      if (c === 'fechar') fechar();
      else if (c === 'restaurar') { entrada.restaurar(); ultimoHtml = ''; $('[data-estado]').textContent = 'Mapeamento original restaurado.'; }
      else if (c === 'calibrar') {
        caixa.hidden = true;
        removeEventListener('keydown', segurarTeclas, true);
        await calibrar(entrada);
        if (fim) return;
        entrada.ligar(null); // a calibração desliga a leitura de teclas ao fechar
        addEventListener('keydown', segurarTeclas, true);
        caixa.hidden = false; ultimoHtml = ''; visto.clear();
        $('[data-c="calibrar"]').focus({ preventScroll: true });
      }
    });
    $('[data-c="fechar"]').focus({ preventScroll: true });
  });
}
