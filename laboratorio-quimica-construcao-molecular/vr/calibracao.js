/* Diário dos BNs — Construção molecular VR: calibração do BNS VR Controller.
   Cada controle de VR Box manda códigos diferentes. O aluno pressiona, um por vez, o botão que quer usar para
   cada ação; a tela mostra o que foi reconhecido. Dá para pular (a ação fica com o padrão), refazer e voltar.
   No fim, o mapa é salvo para aquele modelo de controle. */
import { ACOES, DIRECOES, NOMES, FUNCOES, descrever, MAPA_PADRAO } from './entrada.js?v=construcao-20261221-1';
import { PASSOS_DOIS, NOMES_DOIS, FUNCOES_DOIS } from './dois-botoes.js?v=construcao-20261221-1';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PASSOS_TODOS = [...ACOES, ...DIRECOES];
const NOME = (a, dois) => (dois ? NOMES_DOIS[a] : NOMES[a]);
const FUNCAO = (a, dois) => (dois ? FUNCOES_DOIS[a] : FUNCOES[a]);

/** Abre a calibração. Resolve true se o aluno salvou. */
export function calibrar(entrada, { dois = false } = {}) {
  const PASSOS = dois ? PASSOS_DOIS : PASSOS_TODOS;
  return new Promise((resolve) => {
    const caixa = document.createElement('div');
    caixa.className = 'cmvr-prep cmvr-calib';
    caixa.setAttribute('role', 'dialog');
    caixa.setAttribute('aria-modal', 'true');
    caixa.setAttribute('aria-labelledby', 'cmvr-calib-t');
    document.body.append(caixa);
    const anterior = document.activeElement;
    const escolhas = {}; // ação → id reconhecido (ou null = pular)
    let i = 0, raf = 0, avancar = 0, fim = false;

    // teclas de um controle no modo teclado também valem: durante a espera, nada vai para a página
    const segurarTeclas = (e) => {
      if (fim || i >= PASSOS.length) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(false); } return; }
      if (e.key === 'Tab') return;
      e.preventDefault(); e.stopPropagation();
    };
    addEventListener('keydown', segurarTeclas, true);
    entrada.ligar(null);
    entrada.atualizar(); // lê o controle já: um botão apertado logo depois conta no primeiro passo

    const controle = () => {
      const g = entrada.gamepads().find((x) => x && x.connected !== false);
      return g ? `Controle detectado: ${esc(g.id.slice(0, 70))}` : 'Nenhum controle no modo jogo. Se o seu VR Box manda teclas (modo teclado), elas também são reconhecidas.';
    };
    const desenhar = () => {
      if (i < PASSOS.length) {
        const a = PASSOS[i], rec = escolhas[a];
        const dir = DIRECOES.includes(a);
        const html = `<div class="cmvr-prep-caixa">
          <p class="cmvr-sobre">BNS VR Controller · passo ${i + 1} de ${PASSOS.length}</p>
          <h2 id="cmvr-calib-t">${dir ? `Empurre o ${esc(NOME(a, dois))}` : `Pressione o botão que você quer usar para <span class="cmvr-tecla">${esc(NOME(a, dois))}</span>`}</h2>
          <p class="cmvr-calib-funcao">${esc(FUNCAO(a, dois))}</p>
          <p class="cmvr-calib-estado${rec ? ' is-ok' : ''}" role="status" aria-live="polite">${rec ? `Reconhecido: ${esc(descrever(rec))}` : 'Esperando…'}</p>
          <p class="cmvr-dica">${controle()} Não use o botão Power: ele desliga o controle.</p>
          <div class="cmvr-acoes">
            <button type="button" class="cmvr-bt" data-c="voltar"${i ? '' : ' disabled'}>Voltar</button>
            <button type="button" class="cmvr-bt" data-c="refazer"${rec ? '' : ' disabled'}>Refazer</button>
            <button type="button" class="cmvr-bt" data-c="pular">${dir ? 'Não tenho joystick' : 'Não tenho este botão'}</button>
            <button type="button" class="cmvr-bt" data-c="cancelar">Cancelar</button>
          </div></div>`;
        caixa.innerHTML = html; // textos variáveis já passaram por esc(); o resto é constante deste arquivo
        if (!rec) esperar();
      } else {
        const linhas = PASSOS.map((a) => `<tr><th scope="row">${esc(NOME(a, dois))}</th><td>${escolhas[a] ? esc(descrever(escolhas[a])) : '<span class="cmvr-padrao">padrão</span>'}</td></tr>`).join('');
        const faltam = [];
        if (!dois && (!escolhas.C || !escolhas.D)) faltam.push('Sem C ou D: no VR, a tabela abre pela doca à esquerda (Elementos) e o menu pelo botão Menu da barra de cima, mirando e apertando A.');
        if (!dois && DIRECOES.every((d) => !escolhas[d])) faltam.push('Sem joystick: use o teleporte (@ ou menu → Configurações → Modo de andar), olhe para a grade e aperte A.');
        const html = `<div class="cmvr-prep-caixa">
          <p class="cmvr-sobre">BNS VR Controller · resumo</p>
          <h2 id="cmvr-calib-t">Seu controle ficou assim</h2>
          <table class="cmvr-calib-tab"><tbody>${linhas}</tbody></table>
          ${faltam.map((t) => `<p class="cmvr-dica">${esc(t)}</p>`).join('')}
          <p class="cmvr-dica">Teclado e toque na tela continuam valendo: Enter ou Espaço = A, Backspace = B, C = tabela, M = menu, setas = andar.</p>
          <div class="cmvr-acoes">
            <button type="button" class="cmvr-bt cmvr-bt-principal" data-c="salvar">Salvar</button>
            <button type="button" class="cmvr-bt" data-c="voltar">Voltar</button>
            <button type="button" class="cmvr-bt" data-c="restaurar">Restaurar o padrão</button>
            <button type="button" class="cmvr-bt" data-c="cancelar">Cancelar</button>
          </div></div>`;
        caixa.innerHTML = html;
        caixa.querySelector('[data-c="salvar"]').focus({ preventScroll: true });
      }
    };
    const esperar = () => {
      entrada.capturar().then((id) => {
        if (!id || fim || i >= PASSOS.length) return;
        escolhas[PASSOS[i]] = id;
        desenhar();
        clearTimeout(avancar);
        avancar = setTimeout(() => { if (!fim) { i++; desenhar(); } }, 700);
      });
    };
    const laco = () => { entrada.atualizar(); raf = requestAnimationFrame(laco); };
    raf = requestAnimationFrame(laco);
    const fechar = (salvou) => {
      if (fim) return;
      fim = true;
      clearTimeout(avancar);
      cancelAnimationFrame(raf);
      entrada.cancelarCaptura();
      entrada.desligar();
      removeEventListener('keydown', segurarTeclas, true);
      caixa.remove();
      anterior?.focus?.({ preventScroll: true });
      resolve(salvou);
    };
    caixa.addEventListener('click', (e) => {
      const c = e.target.closest('[data-c]')?.dataset.c;
      if (!c) return;
      clearTimeout(avancar);
      entrada.cancelarCaptura();
      if (c === 'voltar') { i = Math.max(0, i - 1); delete escolhas[PASSOS[i]]; desenhar(); }
      else if (c === 'refazer') { delete escolhas[PASSOS[i]]; desenhar(); }
      else if (c === 'pular') { escolhas[PASSOS[i]] = null; i++; desenhar(); }
      else if (c === 'cancelar') fechar(false);
      else if (c === 'restaurar') { entrada.restaurar(); fechar(true); }
      else if (c === 'salvar') {
        for (const a of PASSOS) if (escolhas[a]) entrada.aplicar(a, [escolhas[a]]);
        entrada.salvar();
        fechar(true);
      }
    });
    desenhar();
  });
}

/** Resumo de uma linha do mapa atual (para a preparação). */
export function resumoMapa(entrada) {
  const m = entrada.mapa;
  const doControle = (a) => m[a].find((x) => x.startsWith('gp:'));
  const personal = PASSOS_TODOS.some((a) => doControle(a) !== MAPA_PADRAO[a].find((x) => x.startsWith('gp:')));
  return personal ? 'Calibração própria deste controle em uso.' : 'Mapa padrão em uso (botões 0 a 5 e joystick). Se algo não responder, calibre.';
}

/** Calibração dentro do óculos (menu D → Calibração do controle). Sem tirar o óculos e sem depender de botões
    já mapeados: cada passo espera a próxima entrada nova; se nada for pressionado em `espera` ms, a ação fica
    como está e o passo avança. No fim, o mapa é salvo para o controle conectado. */
export class CalibracaoVR {
  constructor(entrada, { espera = 7000, avanco = 700, agora = () => performance.now(), dois = false } = {}) {
    Object.assign(this, { entrada, espera, avanco, agora, dois });
    this.passos = dois ? PASSOS_DOIS : PASSOS_TODOS; this.i = 0; this.escolhas = {}; this.reconhecido = null; this.fim = false; this.cancelada = false;
    this.esperar();
  }
  get acao() { return this.passos[this.i] || null; }
  get restante() { return this.fim || this.reconhecido ? 0 : Math.max(0, this.espera - (this.agora() - this.inicio)); }
  esperar() {
    this.inicio = this.agora(); this.reconhecido = null;
    const i = this.i;
    this.entrada.capturar().then((id) => {
      if (this.fim || !id || i !== this.i) return;
      this.escolhas[this.passos[i]] = id; this.reconhecido = id; this.tAvanco = this.agora() + this.avanco;
    });
  }
  /** a cada quadro */
  passo() {
    if (this.fim) return;
    const t = this.agora();
    if (this.reconhecido ? t >= this.tAvanco : t - this.inicio >= this.espera) {
      if (!this.reconhecido) { this.escolhas[this.acao] = null; this.entrada.cancelarCaptura(); }
      this.i++;
      if (this.i >= this.passos.length) this.concluir(); else this.esperar();
    }
  }
  concluir() {
    this.fim = true;
    for (const a of this.passos) if (this.escolhas[a]) this.entrada.aplicar(a, [this.escolhas[a]]);
    this.entrada.salvar();
  }
  cancelar() { if (this.fim) return; this.fim = true; this.cancelada = true; this.entrada.cancelarCaptura(); }
  /** linhas do resumo: ação, o que ficou valendo e se mudou */
  resumo() {
    return this.passos.map((a) => ({ acao: a, nome: NOME(a, this.dois), funcao: FUNCAO(a, this.dois), novo: !!this.escolhas[a], texto: descrever(this.entrada.mapa[a].find((x) => x.startsWith('gp:')) || this.entrada.mapa[a][0]) }));
  }
}
