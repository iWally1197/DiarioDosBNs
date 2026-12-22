/* Diário dos BNs — Construção molecular: escolha da modalidade (Digital padrão × VR).
   Aparece ao abrir o laboratório e vale só para a visita (sessionStorage), como a escolha de experiência do site.
   ?modalidade=vr ou ?modalidade=padrao abrem direto. O modo VR (vr.js) só é carregado quando escolhido:
   o laboratório padrão não paga nada por ele. */

export const CHAVE = 'diario-bns-construcao-modalidade';
const VALIDAS = ['padrao', 'vr'];
const VERSAO = 'construcao-20261221-4';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Modalidade pedida no endereço (?modalidade=vr|padrao) ou null. */
export function modalidadePedida(url) {
  const m = new URL(String(url)).searchParams.get('modalidade');
  return VALIDAS.includes(m) ? m : null;
}
/** Modalidade já escolhida nesta visita ou null. */
export function modalidadeDaVisita(store = globalThis.sessionStorage) {
  try { const m = store?.getItem(CHAVE); return VALIDAS.includes(m) ? m : null; } catch { return null; }
}
export function lembrar(m, store = globalThis.sessionStorage) { try { store?.setItem(CHAVE, m); } catch {} }

const OPCOES = [
  { id: 'padrao', titulo: 'Laboratório digital padrão', sub: 'Computador e celular', itens: ['Mouse, teclado e toque na tela', 'Tabela periódica ao lado da bancada', 'Todas as ferramentas e análises', 'A experiência que você já conhece'],
    icone: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="9" width="36" height="24" rx="3"/><path d="M18 39h12M24 33v6"/><circle cx="20" cy="21" r="3.2"/><circle cx="29" cy="18" r="2.4"/><path d="M22.8 20.2 26.8 18.8"/></svg>' },
  { id: 'vr', titulo: 'Laboratório VR', sub: 'VR Box, celular e controle Bluetooth', itens: ['Imagem em 3D para os dois olhos', 'Mire com o ponto branco e use Pular', 'Tabela periódica sobre a mesa', 'Monte moléculas com as mãos no controle'],
    icone: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 17a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4h-7l-3-4h-6l-3 4h-7a4 4 0 0 1-4-4Z"/><circle cx="16.5" cy="23" r="3.6"/><circle cx="31.5" cy="23" r="3.6"/></svg>' }
];

function cartao(o, atual) {
  const vr = o.id === 'vr';
  return `<button type="button" class="cmvr-opcao${vr ? ' cmvr-opcao-vr' : ''}" data-modalidade="${esc(o.id)}"${atual === o.id ? ' aria-current="true"' : ''}>
          <span class="cmvr-opcao-ic">${o.icone}</span>
          <span class="cmvr-opcao-t"><b>${esc(o.titulo)}</b><small>${esc(o.sub)}</small></span>
          <ul>${o.itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
          <span class="cmvr-opcao-ir">${vr ? 'Entrar no VR' : 'Abrir laboratório'} <span aria-hidden="true">→</span></span>
        </button>`;
}

/** Mostra a escolha. Obrigatória na entrada; com `podeFechar`, Esc e "Cancelar" devolvem null. */
export function mostrarEscolha({ podeFechar = false, atual = null } = {}) {
  return new Promise((resolve) => {
    const anterior = document.activeElement;
    const caixa = document.createElement('div');
    caixa.className = 'cmvr-escolha';
    caixa.setAttribute('role', 'dialog');
    caixa.setAttribute('aria-modal', 'true');
    caixa.setAttribute('aria-labelledby', 'cmvr-escolha-t');
    // só constantes deste arquivo: textos passam por esc(), ícones são SVG fixos do código
    const cartoes = OPCOES.map((o) => cartao(o, atual)).join('');
    const cancelar = podeFechar ? '<button type="button" class="cmvr-cancelar">Cancelar</button>' : '';
    const html = `<div class="cmvr-escolha-caixa">
      <p class="cmvr-sobre">Construção e análise molecular 3D</p>
      <h2 id="cmvr-escolha-t">Como você quer entrar no laboratório?</h2>
      <div class="cmvr-opcoes">${cartoes}</div>
      <p class="cmvr-nota">O VR funciona melhor no Chrome do Android, com o celular num VR Box e um controle Bluetooth. Sem óculos, ele também abre para teste: olhe arrastando o dedo ou o mouse.</p>
      ${cancelar}
    </div>`;
    caixa.innerHTML = html;
    document.body.append(caixa);
    document.documentElement.classList.add('cmvr-escolhendo');
    const botoes = () => [...caixa.querySelectorAll('button')];
    const fim = (valor) => {
      caixa.remove();
      document.documentElement.classList.remove('cmvr-escolhendo');
      document.removeEventListener('keydown', tecla, true);
      if (anterior?.focus) anterior.focus({ preventScroll: true });
      resolve(valor);
    };
    const tecla = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (podeFechar) fim(null); return; }
      if (e.key !== 'Tab') return;
      const bs = botoes(), i = bs.indexOf(document.activeElement);
      e.preventDefault();
      bs[(i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus();
    };
    document.addEventListener('keydown', tecla, true);
    caixa.addEventListener('click', (e) => {
      const op = e.target.closest('[data-modalidade]');
      if (op) fim(op.dataset.modalidade);
      else if (e.target.closest('.cmvr-cancelar')) fim(null);
    });
    caixa.querySelector('.cmvr-opcao').focus({ preventScroll: true });
  });
}

function limparEndereco() {
  const u = new URL(location.href);
  if (!u.searchParams.has('modalidade')) return;
  u.searchParams.delete('modalidade');
  history.replaceState(history.state, '', u);
}

/* os módulos do VR são pedidos todos de uma vez: sem isto o navegador descobre um arquivo por vez (4 idas à rede em
   fila) antes de mostrar a preparação. Conferido em pagina.test.mjs */
export const MODULOS_VR = ['vr', 'simples', 'sessao', 'cabeca', 'cena', 'matematica', 'entrada', 'calibracao', 'teste-controle', 'trava-voltar', 'locomocao', 'painel', 'plataforma', 'interacao', 'rotulos', 'dois-botoes', 'conforto', 'tracos', 'espelho', 'tabela', 'menu', 'tutorial', 'comandos', 'ligacoes'];
function adiantarModulos() {
  if (adiantarModulos.feito) return;
  adiantarModulos.feito = true;
  for (const m of MODULOS_VR) { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = new URL(`./${m}.js?v=${VERSAO}`, import.meta.url).href; document.head.append(l); }
}

let vrAtivo = false;
async function entrarVR(api) {
  if (vrAtivo) return;
  vrAtivo = true;
  adiantarModulos();
  try {
    const { iniciarVR } = await import(`./vr.js?v=${VERSAO}`);
    await iniciarVR(api, { aoSair: () => { vrAtivo = false; lembrar('padrao'); limparEndereco(); } });
  } catch (e) {
    vrAtivo = false;
    console.error('[vr]', e);
    api.toast?.('Não foi possível abrir o modo VR neste aparelho. O laboratório padrão continua disponível.', 'erro');
  }
}

/* botão "Laboratório VR" na linha das migalhas, ao lado de "Ver tutorial": não tira altura da bancada */
function criarBotao(api) {
  const bt = document.createElement('button');
  bt.type = 'button';
  bt.id = 'cm-modalidade';
  bt.className = 'cmvr-bt-modalidade';
  bt.title = 'Abrir este laboratório em realidade virtual (VR Box, celular e controle Bluetooth)';
  bt.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 7.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3l-1.5-2h-2L7.5 14.5h-3a2 2 0 0 1-2-2Z"/><circle cx="6.8" cy="10" r="1.6"/><circle cx="13.2" cy="10" r="1.6"/></svg><span>Laboratório VR</span>';
  bt.addEventListener('click', () => { lembrar('vr'); entrarVR(api); });
  const migalhas = document.querySelector('main .nav2-migalhas');
  if (migalhas) {
    const tut = migalhas.querySelector('.tut-botao-ver');
    tut ? tut.before(bt) : migalhas.append(bt);
  } else document.querySelector('.cm-top-acoes')?.append(bt);
  return bt;
}

/** Decide a modalidade ao abrir a página e cria o botão "Laboratório VR". */
export function ligarModalidade(api) {
  criarBotao(api);
  const pedida = modalidadePedida(location.href);
  if (pedida) lembrar(pedida);
  const m = pedida || modalidadeDaVisita();
  if (m === 'vr') { entrarVR(api); return; }
  if (m === 'padrao') return;
  mostrarEscolha().then((esc2) => { lembrar(esc2); if (esc2 === 'vr') entrarVR(api); });
}
