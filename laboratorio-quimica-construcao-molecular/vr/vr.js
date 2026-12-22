/* Diário dos BNs — Construção molecular VR: entrada no modo VR.
   Preparação (o que o aparelho oferece e ajustes das lentes) → sessão estereoscópica → saída de volta ao
   laboratório padrão. A bancada, a química e o desenho dos átomos são os do laboratório: tudo passa pela `api`
   montada em laboratorio.js. O espaço é o do laboratório do computador — o fundo escuro e a grade da bancada,
   em escala gigante — e a interface (barra, doca de painéis, ferramentas, janela de ligação) é a do laboratório,
   espelhada em painéis 3D em volta do aluno (plataforma.js). Controle: BNS VR Controller (entrada.js). */
import { curtoAviso } from './simples.js?v=construcao-20261221-4';
import { SessaoVR, AJUSTES_PADRAO } from './sessao.js?v=construcao-20261221-4';
import { Cabeca } from './cabeca.js?v=construcao-20261221-4';
import { CenaVR } from './cena.js?v=construcao-20261221-4';
import { matrizBancada, paraQuimica, raioParaQuimica, intersecaoPlanoY, mul4, q } from './matematica.js?v=construcao-20261221-4';
import { Entrada } from './entrada.js?v=construcao-20261221-4';
import { calibrar, resumoMapa } from './calibracao.js?v=construcao-20261221-4';
import { testarControle } from './teste-controle.js?v=construcao-20261221-4';
import { travarVoltar } from './trava-voltar.js?v=construcao-20261221-4';
import { Locomocao, NOMES_MODOS, MODOS } from './locomocao.js?v=construcao-20261221-4';
import { Aviso, Dicas, FONTE, liberarRecursosVR, definirNitidez, comecarQuadroPaineis, fecharEnvios } from './painel.js?v=construcao-20261221-4';
import { Plataforma } from './plataforma.js?v=construcao-20261221-4';
import { Interacao } from './interacao.js?v=construcao-20261221-4';
import { RotulosVR } from './rotulos.js?v=construcao-20261221-4';
import { DoisBotoes, CliqueDuplo, alternarMenuA, estParaInteracao } from './dois-botoes.js?v=construcao-20261221-4';
import { TracosVR } from './tracos.js?v=construcao-20261221-4';
import { QualidadeVR, NOMES_NIVEIS, ESCOLHAS } from './conforto.js?v=construcao-20261221-4';

const CHAVE_AJUSTES = 'diario-bns-vr-ajustes';
const TAMANHO_PADRAO = 0.4; // metros por ångström: a água fica com ~60 cm (escala gigante, como no computador)
const RECUO = 7.5; // Å: o aluno começa a esta distância do centro da bancada

export function lerAjustes(store = globalThis.localStorage) {
  let salvo = {};
  try { salvo = JSON.parse(store?.getItem(CHAVE_AJUSTES) || '{}') || {}; } catch {}
  const a = { ...AJUSTES_PADRAO, tamanho: TAMANHO_PADRAO, ...salvo };
  const lim = (v, lo, hi, p) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : p);
  a.ipd = lim(a.ipd, 0.05, 0.08, AJUSTES_PADRAO.ipd);
  a.fov = lim(a.fov, 60, 110, AJUSTES_PADRAO.fov);
  a.k1 = lim(a.k1, 0, 0.6, AJUSTES_PADRAO.k1);
  a.k2 = lim(a.k2, 0, 0.4, AJUSTES_PADRAO.k2);
  a.centroX = lim(a.centroX, -0.15, 0.15, 0);
  a.tamanho = lim(a.tamanho, 0.15, 0.8, TAMANHO_PADRAO);
  delete a.escala; // ajuste antigo (bancada sobre uma mesa), sem uso
  a.lente = a.lente !== false; a.sentado = !!a.sentado;
  a.andar = MODOS.includes(a.andar) ? a.andar : 'continuo';
  a.velocidade = lim(a.velocidade, 0.5, 2, 1);
  a.vinheta = a.vinheta !== false;
  a.luz = lim(a.luz, 0.6, 1.6, 1);
  a.reduzir = !!a.reduzir;
  a.pegarA = a.pegarA === 'segurar' ? 'segurar' : 'alternar'; // padrão: apertar A pega, apertar de novo solta
  a.dicas = a.dicas !== false;
  a.paineis = !!a.paineis; // visão limpa: os menus só aparecem quando pedidos
  // só existe o esquema de dois botões (A e Pular). O mapeamento completo ficou no motor, fora da interface:
  // apenas os testes automatizados o ligam (globalThis.__cmvrCompleto), para continuar cobrindo o que é comum aos dois
  a.doisBotoes = !(globalThis.__cmvrCompleto && a.doisBotoes === false);
  a.distSegurar = Number.isFinite(+a.distSegurar) && +a.distSegurar > 0 ? Math.min(3, Math.max(0.5, +a.distSegurar)) : 0; // 0 = onde o átomo estava
  return a;
}
function salvarAjustes(a) { try { localStorage.setItem(CHAVE_AJUSTES, JSON.stringify(a)); } catch {} }

/* ---------- preparação ---------- */
function htmlPreparacao(a, xr, qualidade) {
  const sens = !!(globalThis.RelativeOrientationSensor || globalThis.DeviceOrientationEvent);
  return `<div class="cmvr-prep-caixa">
    <p class="cmvr-sobre">Laboratório VR · Construção molecular</p>
    <h2 id="cmvr-prep-t">Preparar o modo VR</h2>
    <ul class="cmvr-checagem">
      <li data-item="xr" class="${xr ? 'is-ok' : 'is-aviso'}"><b>Óculos pelo navegador (WebXR)</b><span>${xr ? 'Disponível. O navegador ajusta a imagem às lentes.' : 'Não disponível aqui. O site faz a imagem dos dois olhos com os sensores do celular.'}</span></li>
      <li data-item="sensores" class="${sens ? 'is-ok' : 'is-aviso'}"><b>Sensores de movimento</b><span>${sens ? 'Encontrados. Serão ligados ao entrar.' : 'Não encontrados. Olhe em volta arrastando o dedo ou o mouse.'}</span></li>
      <li data-item="controle" class="is-aviso"><b>Configurar controle VR</b><span>Nenhum detectado ainda. Ligue o controle no modo jogo e pressione qualquer botão. Sem controle, o botão do VR Box (toque na tela) faz o papel do clique (Pular).</span>
        <span>Pular: seleciona, pega e solta. Dois cliques rápidos no Pular: Ligações Químicas. A: menus.</span>
        <div class="cmvr-controle-linha"><button type="button" class="cmvr-bt" data-acao="testar">Testar o controle</button><button type="button" class="cmvr-bt" data-acao="calibrar">Calibrar os botões</button><small data-resumo></small></div></li>
      <li data-item="tela" class="is-aviso"><b>Tela</b><span>Gire o celular na horizontal antes de encaixar no VR Box.</span></li>
    </ul>
    <label class="cmvr-linha cmvr-qualidade">Qualidade <select data-qualidade>${ESCOLHAS.map((v) => `<option value="${v}"${qualidade.escolha === v ? ' selected' : ''}>${v === 'auto' ? `Automática (recomendado: ${NOMES_NIVEIS[qualidade.nivel]})` : NOMES_NIVEIS[v]}</option>`).join('')}</select></label>
    <details class="cmvr-ajustes">
      <summary>Ajustes das lentes, da posição e do andar</summary>
      <div class="cmvr-ajustes-grade">
        <label>Posição<select data-ajuste="sentado"><option value="0"${a.sentado ? '' : ' selected'}>Em pé</option><option value="1"${a.sentado ? ' selected' : ''}>Sentado</option></select></label>
        <label>Distância entre as lentes <output data-saida="ipd">${Math.round(a.ipd * 1000)} mm</output><input type="range" data-ajuste="ipd" min="50" max="80" step="1" value="${Math.round(a.ipd * 1000)}"></label>
        <label>Campo de visão <output data-saida="fov">${Math.round(a.fov)}°</output><input type="range" data-ajuste="fov" min="60" max="110" step="1" value="${Math.round(a.fov)}"></label>
        <label class="cmvr-linha"><input type="checkbox" data-ajuste="lente"${a.lente ? ' checked' : ''}> Corrigir a curvatura da lente</label>
        <label>Intensidade da correção <output data-saida="k1">${Math.round(a.k1 * 100)}</output><input type="range" data-ajuste="k1" min="0" max="60" step="1" value="${Math.round(a.k1 * 100)}"></label>
        <label>Modo de andar<select data-ajuste="andar">${MODOS.map((m) => `<option value="${m}"${a.andar === m ? ' selected' : ''}>${NOMES_MODOS[m]}</option>`).join('')}</select></label>
        <label>Velocidade ao andar <output data-saida="velocidade">${a.velocidade.toFixed(1).replace('.', ',')} m/s</output><input type="range" data-ajuste="velocidade" min="5" max="20" step="1" value="${Math.round(a.velocidade * 10)}"></label>
        <label class="cmvr-linha"><input type="checkbox" data-ajuste="vinheta"${a.vinheta ? ' checked' : ''}> Escurecer as bordas ao andar (conforto)</label>
        ${a.doisBotoes ? '' : `<label>Pegar com o A<select data-ajuste="pegarA"><option value="alternar"${a.pegarA !== 'segurar' ? ' selected' : ''}>Apertar para pegar, apertar de novo para soltar</option><option value="segurar"${a.pegarA === 'segurar' ? ' selected' : ''}>Segurar para pegar, soltar para colocar</option></select></label>`}
        <label>Distância do átomo segurado<select data-ajuste="distSegurar">${[0, 0.75, 1, 1.5, 2, 3].map((d) => `<option value="${d}"${a.distSegurar === d ? ' selected' : ''}>${d ? `${String(d).replace('.', ',')} m` : 'Onde ele estava'}</option>`).join('')}</select></label>
        <label class="cmvr-linha"><input type="checkbox" data-ajuste="paineis"${a.paineis ? ' checked' : ''}> Deixar todos os painéis sempre à vista</label>
        <label class="cmvr-linha"><input type="checkbox" data-ajuste="dicas"${a.dicas ? ' checked' : ''}> Mostrar as dicas dos botões no óculos</label>
        <label>Tamanho das moléculas <output data-saida="tamanho">${Math.round(a.tamanho * 100)} cm por Å</output><input type="range" data-ajuste="tamanho" min="15" max="80" step="5" value="${Math.round(a.tamanho * 100)}"></label>
      </div>
      <p class="cmvr-dica">Os ajustes das lentes valem para o estéreo do site; no WebXR o navegador usa os dele. Eles ficam guardados neste aparelho.</p>
    </details>
    <p class="cmvr-dica">No VR Box: celular na horizontal, centro da tela alinhado com a divisória dos óculos. Dentro do VR, olhe para os átomos: o ponto branco no centro da visão mostra o que está na mira.</p>
    <div class="cmvr-acoes">
      <button type="button" class="cmvr-bt cmvr-bt-principal" data-acao="entrar">Entrar no VR</button>
      ${xr ? '<button type="button" class="cmvr-bt" data-acao="estereo">Usar o estéreo do site</button>' : ''}
      <button type="button" class="cmvr-bt" data-acao="voltar">Voltar ao laboratório padrão</button>
    </div>
  </div>`;
}

function preparar(ajustes, xr, qualidade) {
  return new Promise((resolve) => {
    const caixa = document.createElement('div');
    caixa.className = 'cmvr-prep';
    caixa.setAttribute('role', 'dialog');
    caixa.setAttribute('aria-modal', 'true');
    caixa.setAttribute('aria-labelledby', 'cmvr-prep-t');
    caixa.innerHTML = htmlPreparacao(ajustes, xr, qualidade);
    document.body.append(caixa);
    document.documentElement.classList.add('cmvr-preparando');
    const item = (k) => caixa.querySelector(`[data-item="${k}"]`);
    const tela = () => {
      const deitado = innerWidth >= innerHeight;
      const li = item('tela');
      li.className = deitado ? 'is-ok' : 'is-aviso';
      li.querySelector('span').textContent = deitado ? 'Na horizontal. Pronto para o VR Box.' : 'Gire o celular na horizontal antes de encaixar no VR Box.';
    };
    const resumo = caixa.querySelector('[data-resumo]');
    const controle = () => {
      const gp = [...(navigator.getGamepads?.() || [])].find(Boolean);
      const li = item('controle');
      resumo.textContent = resumoMapa(new Entrada());
      if (!gp) return;
      const novo = li.className !== 'is-ok';
      li.className = 'is-ok';
      li.querySelector('span').textContent = `Controle VR Box conectado: ${gp.id.slice(0, 80)}. Teste os botões antes de entrar; se algum não fizer o esperado, calibre.`;
      if (novo) li.querySelector('span').setAttribute('role', 'status');
    };
    const vigia = setInterval(controle, 1000); // alguns aparelhos só mostram o controle depois de um botão
    tela(); controle();
    addEventListener('resize', tela);
    addEventListener('gamepadconnected', controle);
    caixa.addEventListener('input', (e) => {
      if (e.target.dataset.qualidade !== undefined) { qualidade.escolher(e.target.value); return; }
      const k = e.target.dataset.ajuste;
      if (!k) return;
      const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (k === 'ipd') ajustes.ipd = v / 1000;
      else if (k === 'fov') ajustes.fov = +v;
      else if (k === 'k1') { ajustes.k1 = v / 100; ajustes.k2 = ajustes.k1 * 0.45; }
      else if (k === 'tamanho') ajustes.tamanho = v / 100;
      else if (k === 'lente') ajustes.lente = v;
      else if (k === 'sentado') ajustes.sentado = v === '1';
      else if (k === 'andar') ajustes.andar = v;
      else if (k === 'velocidade') ajustes.velocidade = v / 10;
      else if (k === 'vinheta') ajustes.vinheta = v;
      else if (k === 'dicas') ajustes.dicas = v;
      else if (k === 'paineis') ajustes.paineis = v;
      else if (k === 'pegarA') ajustes.pegarA = v;
      else if (k === 'distSegurar') ajustes.distSegurar = +v;
      const out = caixa.querySelector(`[data-saida="${k}"]`);
      if (out) out.textContent = k === 'ipd' ? `${v} mm` : k === 'fov' ? `${v}°` : k === 'tamanho' ? `${v} cm por Å` : k === 'velocidade' ? `${(v / 10).toFixed(1).replace('.', ',')} m/s` : `${v}`;
      salvarAjustes(ajustes);
    });
    caixa.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-acao]')?.dataset.acao;
      if (!a) return;
      if (a === 'calibrar' || a === 'testar') {
        caixa.hidden = true;
        if (a === 'testar') await testarControle(new Entrada());
        else await calibrar(new Entrada(), { dois: ajustes.doisBotoes });
        caixa.hidden = false;
        controle();
        caixa.querySelector(`[data-acao="${a}"]`).focus({ preventScroll: true });
        return;
      }
      if (a !== 'voltar') Cabeca.pedirPermissao(); // ainda dentro do toque
      clearInterval(vigia);
      document.removeEventListener('keydown', teclaPrep, true);
      removeEventListener('resize', tela);
      removeEventListener('gamepadconnected', controle);
      caixa.remove();
      document.documentElement.classList.remove('cmvr-preparando');
      resolve(a === 'entrar' ? (xr ? 'webxr' : 'estereo') : a === 'estereo' ? 'estereo' : null);
    });
    /* diálogo modal: Esc volta ao laboratório padrão e Tab circula só pelos controles da preparação */
    const teclaPrep = (e) => {
      if (caixa.hidden || !caixa.isConnected) return; // a calibração cuida das teclas enquanto está aberta
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); caixa.querySelector('[data-acao="voltar"]').click(); return; }
      if (e.key !== 'Tab') return;
      const f = [...caixa.querySelectorAll('button, input, select, summary')].filter((el) => !el.disabled && el.getClientRects().length);
      const i = f.indexOf(document.activeElement);
      if (i === -1 || (e.shiftKey ? i === 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0]?.focus(); }
    };
    document.addEventListener('keydown', teclaPrep, true);
    caixa.querySelector('[data-acao="entrar"]').focus({ preventScroll: true });
  });
}

/* ---------- camada sobre a imagem (só no estéreo do site: dentro do WebXR o HTML não aparece) ---------- */
function criarCamada() {
  const c = document.createElement('div');
  c.className = 'cmvr-camada';
  c.innerHTML = `<div class="cmvr-barra cmvr-nao-olhar">
      <button type="button" class="cmvr-mini" data-acao="recentrar" title="Recentrar a visão (R)">Recentrar</button>
      <button type="button" class="cmvr-mini" data-acao="sair" title="Sair do VR (Esc)">Sair do VR</button>
    </div>
    <p class="cmvr-girar" role="status">Gire o celular na horizontal para usar o VR Box.</p>
    <p class="cmvr-aviso" role="status" hidden></p>`;
  document.body.append(c);
  return c;
}

/* ---------- tela cheia, paisagem e tela sempre acesa (tudo opcional: falhas são ignoradas) ---------- */
async function pedirTelaCheia() {
  const el = document.documentElement;
  try { if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); } catch {}
  try { await screen.orientation?.lock?.('landscape'); } catch {}
}
async function soltarTelaCheia() {
  try { screen.orientation?.unlock?.(); } catch {}
  try { if (document.fullscreenElement) await document.exitFullscreen(); } catch {}
}

/** Abre o modo VR sobre o laboratório. Resolve quando o aluno sai (ou desiste na preparação). */
export async function iniciarVR(api, { aoSair } = {}) {
  const { palco, S } = api;
  const ajustes = lerAjustes();
  /* da preparação até sair do VR, o "voltar" (o B de muitos controles no Android) não tira o aluno do site */
  const soltarVoltar = travarVoltar();
  /* a qualidade do laboratório (a mesma escolha do painel Exibir), com metas de VR; o palco usa a resolução dela */
  const qualidade = new QualidadeVR(api.qualidade);
  let modoPedido;
  try { modoPedido = await preparar(ajustes, await SessaoVR.suportaWebXR(), qualidade); } catch (e) { await soltarVoltar(); throw e; }
  if (!modoPedido) { await soltarVoltar(); aoSair?.(); return; }

  api.cancelarPegar?.(); api.fecharPopover?.();
  const html = document.documentElement;
  // o canvas do laboratório (o mesmo contexto WebGL) vai para uma camada que cobre a tela; volta ao sair
  const tela = document.createElement('div');
  tela.className = 'cmvr-tela';
  const marcador = document.createComment('canvas do laboratório (modo VR)');
  palco.canvas.after(marcador);
  tela.append(palco.canvas);
  document.body.append(tela);
  // no VR, toques e cliques na imagem não chegam aos controles do laboratório padrão (seleção, órbita, zoom)
  const bloquear = (e) => { e.stopPropagation(); if (e.type === 'wheel' || e.type === 'contextmenu') e.preventDefault(); };
  const BLOQUEADOS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave', 'wheel', 'dblclick', 'contextmenu', 'click'];
  for (const t of BLOQUEADOS) tela.addEventListener(t, bloquear, { capture: true, passive: t !== 'wheel' && t !== 'contextmenu' });
  html.classList.add('cm-vr-ativo');
  const camada = criarCamada();
  const aviso = camada.querySelector('.cmvr-aviso');
  const avisar = (t, ms = 5000) => { aviso.textContent = t; aviso.hidden = false; clearTimeout(avisar.tm); avisar.tm = setTimeout(() => { aviso.hidden = true; }, ms); };

  const cabeca = new Cabeca({ superficie: tela });
  const qLab = palco.q;
  palco.q = qualidade;
  const sessao = new SessaoVR(palco, { cabeca, qualidade });
  Object.assign(sessao.ajustes, ajustes);
  let cena = new CenaVR(palco.E);
  const fitaPadrao = () => palco.fitaLab || palco.fita;
  const usarTracos = () => { palco.fitaLab = palco.fita; palco.fita = new TracosVR(palco.E); };
  usarTracos();
  /* a bancada em escala gigante: a grade fica no chão (y = 0) e o centro dela à frente do aluno */
  let tamanhoAtual = ajustes.tamanho; // o tamanho mostrado: chega ao escolhido em ~¼ s, sem salto de escala
  const novaBancada = () => matrizBancada(tamanhoAtual, [0, 0, -RECUO * tamanhoAtual]);
  let banc = novaBancada();
  const entrada = new Entrada();
  const db = new DoisBotoes();
  const duplos = new CliqueDuplo();
  const loc = new Locomocao(sessao.corpo, { velocidade: ajustes.velocidade, modo: ajustes.andar });
  const ajustarLimite = () => { loc.limite = { centro: [banc.centro[0], 0, banc.centro[2]], raio: 24 * banc.escala + 2.5 }; };
  ajustarLimite();
  const partida = { pos: [0, 0, 0], rumo: 0, feita: false }; // onde o aluno começou (botão Reiniciar vista)
  let aviso3d = new Aviso(palco.E);
  let dicas = new Dicas(palco.E);
  let rotulos = new RotulosVR(palco.E);
  const reduzido = () => ajustes.reduzir || matchMedia('(prefers-reduced-motion: reduce)').matches;
  definirNitidez(qualidade.params);
  const limitarSombras = () => { palco.sombras.limite = qualidade.params.sombras; };
  limitarSombras();
  qualidade.aoMudar = (n) => { definirNitidez(qualidade.params); limitarSombras(); palco.ajustar(); sessao.escalaXR(qualidade.params.escalaXR); vr.nivel = n; };
  /* ajustes mudados dentro do óculos (menu D → Configurações): valem na hora e ficam guardados */
  const aplicarAjuste = (k) => {
    salvarAjustes(ajustes);
    if (k === 'andar') { loc.modo = ajustes.andar; anunciar(NOMES_MODOS[ajustes.andar]); }
    if (k === 'velocidade') loc.velocidade = ajustes.velocidade;
    if (k === 'pegarA') anunciar(ajustes.pegarA === 'segurar' ? 'Segurar A para pegar' : 'Apertar A para pegar', ajustes.pegarA === 'segurar' ? 'Segure A num átomo; solte para colocar.' : 'Aperte A num átomo para pegar e aperte de novo para soltar.');
    if (k === 'dicas') anunciar(ajustes.dicas ? 'Dicas dos botões ligadas' : 'Dicas dos botões desligadas', 'Menu D → Configurações muda de novo.');
    Object.assign(sessao.ajustes, { sentado: ajustes.sentado, lente: ajustes.lente, k1: ajustes.k1, k2: ajustes.k2, ipd: ajustes.ipd });
  };
  const anunciar = (titulo, texto = '', ms = 2600) => { aviso3d.mostrar(curtoAviso(titulo, texto), '', ms); vr.ultimoAviso = `${titulo} ${texto}`.trim(); };
  const yawMundo = (f) => Math.atan2(-f[0], -f[2]);
  const recentrar = () => {
    if (vr.modo === 'webxr') sessao.corpo.rumo -= yawMundo(vr.cab?.fwd || [0, 0, -1]);
    else cabeca.recentrar();
    anunciar('Visão recentrada', 'Para onde você olha agora é a frente.');
  };
  /* botões de câmera do painel Exibir, adaptados ao VR: mudar o tamanho, ir até as moléculas, ver de cima */
  /* mudanças de lugar passam por um escurecimento curto: nada de salto de perspectiva */
  const transicao = (fazer) => { if (vr.fade && !vr.fade.feito) vr.fade.fazer(); vr.fade = { t: 0, dur: reduzido() ? 0 : 0.3, fazer, feito: false }; };
  const camera = {
    tamanho(f) { ajustes.tamanho = Math.min(0.8, Math.max(0.15, ajustes.tamanho * f)); salvarAjustes(ajustes); anunciar(f > 1 ? 'Aproximar' : 'Afastar', `Moléculas com ${Math.round(ajustes.tamanho * 100)} cm por ångström.`); },
    centralizar() {
      const ids = [...api.b.atomos.keys()];
      const c = ids.length ? ids.reduce((s2, id) => s2.map((x, k) => x + api.b.atomo(id).p[k] / ids.length), [0, 0, 0]) : [0, 0, 0];
      const w = paraQuimica(banc.M, c), rumo = sessao.corpo.rumo;
      transicao(() => loc.teleportar([w[0] + Math.sin(rumo) * 2.4, 0, w[2] + Math.cos(rumo) * 2.4]));
      anunciar('Centralizar', 'Você foi para perto das moléculas.');
    },
    /** gira em volta das moléculas (30° por vez): o aluno anda num arco e continua olhando para elas */
    orbitar(sinal) {
      transicao(() => {
        const c = sessao.corpo, C = [banc.centro[0], banc.centro[2]], phi = sinal * Math.PI / 6, co = Math.cos(phi), si = Math.sin(phi);
        const dx = c.pos[0] - C[0], dz = c.pos[2] - C[1], y = c.pos[1];
        loc.teleportar([C[0] + dx * co + dz * si, 0, C[1] + dz * co - dx * si]);
        c.pos[1] = y; c.rumo += phi;
      });
      anunciar(sinal < 0 ? 'Girar para a esquerda' : 'Girar para a direita', 'Você anda em volta das moléculas.', 1400);
    },
    reiniciar() {
      ajustes.tamanho = TAMANHO_PADRAO; salvarAjustes(ajustes);
      transicao(() => {
        const c = sessao.corpo; loc.teleportar([partida.pos[0], 0, partida.pos[2]]); c.pos[1] = partida.pos[1]; c.rumo = partida.rumo;
        if (vr.modo !== 'webxr') cabeca.recentrar();
      });
      anunciar('Vista reiniciada', 'Tamanho e posição de quando você entrou.');
    },
    cima() { const alto = sessao.corpo.pos[1] <= 0.5; transicao(() => { sessao.corpo.pos[1] = alto ? 2.2 : 0; }); anunciar(alto ? 'Vista de cima' : 'Vista de frente'); }
  };
  const ctxPlat = { api, anunciar: (...a) => anunciar(...a), sair: () => sair(), recentrar: () => recentrar(), banc: () => banc, camera, cancelar: () => cancelarTudo(),
    entrada, ajustes, aplicarAjuste, qualidade, olhar: () => vr.cab?.fwd, modo: () => vr.modo, alvo: () => vr.alvo, pego: () => inter.transporte?.z || null, segurando: () => !!(inter.transporte || inter.arraste) };
  let plat = new Plataforma(palco.E, ctxPlat);
  const inter = new Interacao({ api, tabela: plat.tabela, anunciar: (...a) => anunciar(...a), banc: () => banc, ajustes });
  const vr = { sessao, cabeca, cena, ajustes, entrada, loc, inter, rotulos, qualidade, nivel: qualidade.nivel, alvo: null, dist: 2, raio: null, tel: null, fade: null, movendo: 0, ultimaAcao: null, esperarSoltar: false };
  Object.defineProperty(vr, 'plat', { get: () => plat });
  Object.defineProperty(vr, 'tabela', { get: () => plat.tabela });
  Object.defineProperty(vr, 'banc', { get: () => banc });
  Object.defineProperty(vr, 'dicas', { get: () => dicas });
  globalThis.__cmvr = vr; // acesso para testes automatizados

  // o laço do laboratório para; o VR desenha a bancada a cada quadro
  palco.pararLaco();
  palco.externo = { kick() {} };
  let lock = null;

  /* as mensagens do laboratório (a mesma "toast" do computador) aparecem dentro do óculos */
  const toastEl = document.querySelector('#cm-toast');
  let ultimoToast = '';
  const obsToast = new MutationObserver(() => {
    const t = (toastEl.textContent || '').trim();
    if (!toastEl.classList.contains('is-on') || !t || t === ultimoToast) { if (!toastEl.classList.contains('is-on')) ultimoToast = ''; return; }
    ultimoToast = t;
    const m = t.match(/^(.{6,80}?[.!?:])\s+(.+)$/);
    anunciar(m ? m[1] : t, m ? m[2] : '', 4200);
  });
  if (toastEl) obsToast.observe(toastEl, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });

  /* no VR, A pega o PRÓPRIO átomo (ferramenta Ajustar átomo); L1 troca para Mover a estrutura e Girar.
     A ferramenta do computador volta como estava ao sair. */
  const FERRAMENTAS = ['atomo', 'estrutura', 'girar'];
  const ferramentaPadrao = S.arrasto || 'estrutura';
  const usarFerramenta = (f) => { const bt = document.querySelector(`#cm-ferramentas [data-arrasto="${f}"]`); if (bt) bt.click(); else S.arrasto = f; return bt; };
  usarFerramenta('atomo');
  /* botões do controle que não são de pegar/mover átomos (esses ficam em interacao.js) */
  const acoes = (est, usadas) => {
    for (const a of est.desceu) vr.ultimaAcao = a;
    const livre = (a) => est.desceu.has(a) && !usadas.has(a);
    if (livre('A') && vr.alvo?.tipo === 'painel') { plat.clicar(vr.alvo); usadas.add('A'); }
    if (livre('@')) { const m = loc.alternarModo(); ajustes.andar = m; salvarAjustes(ajustes); anunciar(NOMES_MODOS[m], m === 'continuo' ? 'Joystick: frente, trás e passos laterais.' : m === 'teleporte' ? 'Olhe para a grade e pressione A.' : 'Você fica no lugar. Pressione @ para andar de novo.'); }
    if (livre('L1')) { // a mesma barra de ferramentas do laboratório
      if (inter.arraste) inter.soltarArraste(); // não troca a ferramenta no meio de um movimento
      const novo = FERRAMENTAS[(FERRAMENTAS.indexOf(S.arrasto || 'atomo') + 1) % FERRAMENTAS.length];
      const bt = usarFerramenta(novo);
      anunciar(bt?.getAttribute('aria-label') || novo, 'Pegue um átomo da bancada com A para usar. L1 troca a ferramenta.');
    }
    if (livre('R1') && plat.confirmar()) usadas.add('R1');
    if (livre('C')) { const ab = plat.alternarElementos(); anunciar(ab ? 'Elementos' : 'Painel Elementos fechado', ab ? 'Olhe para um elemento e aperte A para pegá-lo.' : 'C abre de novo.'); }
    if (livre('D') && plat.alternarMenu() === 'paineis') anunciar('Painéis à vista', 'Doca à esquerda, ferramentas à direita. D abre o menu.');
    if (livre('B')) { if (vr.fade) vr.fade = null; else if (!plat.voltar()) aviso3d.esconder(); }
    if (livre('A') && !vr.fade && vr.tel) irAte(vr.tel);
  };
  /* esquema de dois botões. A: só menus. Pular: o clique universal na mira — botão de painel primeiro (prioridade da
     interface); sem botão, o átomo/elemento (pega e solta alternando); sem nada, a grade do chão (teleporte).
     Levando um átomo, apontar para um botão da barra de comandos aciona o botão (é assim que o Cancelar funciona). */
  const cancelarTudo = () => {
    if (inter.transporte || inter.arraste) { vr.cancelarPedido = true; return; }
    if (vr.fade) { vr.fade = null; return; }
    if (!plat.voltar()) anunciar('Nada para cancelar', 'Nenhum átomo preso e nenhuma janela aberta.', 1800);
  };
  /* o que estava na mira quando o Pular foi apertado: o clique simples age sobre isso, mesmo agindo depois */
  const retrato = (raioQ, raio) => ({ alvo: vr.alvo, tel: vr.tel, raio: { origin: [...raio.origin], dir: [...raio.dir] }, raioQ: { origin: [...raioQ.origin], dir: [...raioQ.dir] } });
  const acoesDois = (b2, raioQ, raio) => {
    const dt = vr.dtQuadro, agora = performance.now();
    const cancelar = !!vr.cancelarPedido; vr.cancelarPedido = false;
    const noPainel = vr.alvo?.tipo === 'painel';
    const clicarPainel = b2.clique && noPainel; // botões de painel respondem na hora (não há duplo clique neles)
    let simples = null, duplo = null;
    if (b2.clique && !noPainel) ({ simples = null, duplo = null } = duplos.apertar(agora, retrato(raioQ, raio)));
    else if (clicarPainel || b2.menu || cancelar) simples = duplos.descarregar();
    else simples = duplos.vencido(agora);
    // enquanto espera o segundo aperto, o átomo levado fica onde o aluno apertou
    const c = simples || duplo || duplos.ctx;
    const clique = !!simples;
    const usadas = inter.atualizar(dt, estParaInteracao({ clique, segurando: b2.segurando }, { cancelar }), c ? c.alvo : vr.alvo, c ? c.raio : raio, c ? c.raioQ : raioQ);
    if (inter.transporte && plat.menuD.aberto && !plat.menuD.calibrando) plat.menuD.fechar(); // pegou um elemento: o menu sai da frente
    if (duplo) { aviso3d.esconder(); plat.abrirLigacoes(duplo.alvo, inter.transporte?.z || null); }
    if (b2.menu && (inter.transporte || inter.arraste)) anunciar('Solte o átomo antes', '', 1600); // o A não interrompe quem está movendo um átomo
    else if (b2.menu) {
      const r = alternarMenuA(plat);
      if (r === 'abriu') anunciar('Menu do laboratório', 'Mire uma opção e use Pular. A fecha o menu.', 2200);
    }
    if (clicarPainel) plat.clicar(vr.alvo);
    else if (simples && !usadas.has('A') && !vr.fade && simples.tel) irAte(simples.tel);
  };
  const irAte = (tel) => { vr.fade = { t: 0, dur: reduzido() ? 0 : 0.36, tel, fazer: () => loc.teleportar(tel.p), feito: false }; };
  const passoFade = (dt) => {
    const f = vr.fade;
    if (!f) return 0;
    f.t += dt;
    if (!f.feito && f.t >= f.dur / 2) { f.feito = true; f.fazer(); }
    if (f.t >= f.dur) { vr.fade = null; return 0; }
    return 1 - Math.abs(2 * f.t / Math.max(1e-6, f.dur) - 1);
  };

  const atualizar = (quadro) => {
    if (cena.E !== palco.E) { // contexto recriado: refaz os recursos no motor novo
      cena = new CenaVR(palco.E); vr.cena = cena; usarTracos(); limitarSombras(); aviso3d = new Aviso(palco.E); dicas = new Dicas(palco.E); rotulos.recriar(palco.E);
      const antiga = plat;
      antiga.obsDom.disconnect(); for (const e of antiga.espelhos) e.obs.disconnect();
      plat = new Plataforma(palco.E, ctxPlat);
      Object.assign(plat, { anc: antiga.anc, comandosAbertos: antiga.comandosAbertos, ferrAberta: antiga.ferrAberta, catInicial: antiga.catInicial, oculto: antiga.oculto, ferrOculta: antiga.ferrOculta, comandosEscondida: antiga.comandosEscondida, menu: antiga.menu, menuD: Object.assign(plat.menuD, { aberto: antiga.menuD.aberto, calib: antiga.menuD.calib }) });
      plat.tutorial = Object.assign(plat.tutorial, { ativo: antiga.tutorial.ativo, i: antiga.tutorial.i, inicio: antiga.tutorial.inicio, acoes: antiga.tutorial.acoes });
      inter.tabela = plat.tabela;
    }
    comecarQuadroPaineis();
    const cab = quadro.cabeca, dt = quadro.dt;
    if (tamanhoAtual !== ajustes.tamanho) {
      const d = ajustes.tamanho - tamanhoAtual;
      tamanhoAtual = reduzido() || Math.abs(d) < 0.002 ? ajustes.tamanho : tamanhoAtual + d * (1 - Math.exp(-dt / 0.08));
      banc = novaBancada(); ajustarLimite();
    }
    vr.cab = cab; inter.cab = cab; vr.dtQuadro = dt;
    if (!partida.feita) { partida.feita = true; partida.pos = [...sessao.corpo.pos]; partida.rumo = sessao.corpo.rumo; }
    // entradas: gatilho/toque do WebXR, controles do WebXR, Gamepad API, teclado e toque na tela
    for (const ev of sessao.eventosXR.splice(0)) {
      if (ev.tipo === 'selectstart') entrada.pressionarExtra('xr:select');
      else if (ev.tipo === 'selectend') entrada.soltarExtra('xr:select');
      else if (ev.tipo === 'squeezestart') entrada.pressionarExtra('xr:squeeze');
      else if (ev.tipo === 'squeezeend') entrada.soltarExtra('xr:squeeze');
    }
    const est = entrada.atualizar(sessao.entradasXR.map((x) => x.gamepad).filter(Boolean));
    vr.est = est;
    /* durante a calibração do controle, nenhum botão age; depois dela, espera soltar tudo (o último botão
       pressionado na calibração não pode clicar no que estiver na mira) */
    if (plat.menuD.calibrando) vr.esperarSoltar = true;
    else if (vr.esperarSoltar && !est.segurando.size) vr.esperarSoltar = false;
    const bloqueado = vr.esperarSoltar;
    const dois = !!ajustes.doisBotoes;
    const b2 = db.ler(est.fisico, entrada.mapa, performance.now());
    vr.b2 = b2;
    if (bloqueado || !dois) { b2.menu = false; b2.clique = false; }
    const corpo = sessao.corpo, olhoCorpo = [corpo.pos[0], corpo.pos[1] + sessao.alturaOlhos, corpo.pos[2]];
    plat.atualizar(dt, corpo, olhoCorpo);
    // joystick sobre um painel com rolagem rola o painel; levando um átomo, aproxima/afasta o átomo; senão, anda
    const rolando = !dois && !inter.transporte && vr.alvo?.tipo === 'painel' && Math.abs(est.mover[1]) > 0.2 && plat.rolar(vr.alvo, -est.mover[1] * 900 * dt);
    // o joystick (botão 360°) anda sempre, também levando um átomo: o átomo preso à mira vai junto
    const mover = rolando || bloqueado || dois ? [0, 0] : est.mover;
    vr.movendo = loc.passo(dt, mover, cab);
    if (loc.modo === 'parado' && Math.hypot(...mover) > 0.5 && performance.now() - (vr.avisoParado || 0) > 6000) {
      vr.avisoParado = performance.now();
      anunciar('Modo parado', 'Pressione @ para voltar a andar com o joystick.');
    }
    // controle conectado ou desconectado durante a experiência (alguns celulares não mandam os eventos)
    const gp = entrada.idControleAtual(), temControle = gp ? gp.id : null;
    if (vr.controle === undefined) vr.controle = temControle; // o primeiro quadro só registra (a boas-vindas já diz)
    else if (temControle !== vr.controle) {
      if (temControle) anunciar('Controle VR Box conectado', dois ? 'A abre o menu. Pular clica na mira.' : 'A pega e solta, 360° anda, D abre o menu.', 3000);
      else if (vr.controle) { anunciar('Controle desconectado', `Ligue de novo e aperte um botão. O botão do VR Box (toque) continua valendo como ${dois ? 'Pular' : 'A'}.`, 5000); if (inter.arraste) inter.cancelarArraste(); }
      vr.controle = temControle;
    }
    const st = palco.estado(dt);
    const Hc = Math.max(1, palco.canvas.height);
    palco.fita.pix = Math.tan(ajustes.fov * Math.PI / 360) / Hc; // meia largura de 1 pixel, por unidade de distância
    palco.quadroExterno(st, dt, { pos: paraQuimica(banc.Minv, cab.pos), fwd: cab.fwd, up: cab.up, larguraLinha: 0.0016 / banc.escala, lod: qualidade.params.lod });
    // mira: o centro da visão (ou o controle do Quest). Painéis por cima; depois átomos; por fim a grade (teleporte)
    const raio = quadro.mira || { origin: cab.pos, dir: cab.fwd };
    const raioQ = raioParaQuimica(banc.Minv, raio);
    const distAte = (p) => Math.hypot(p[0] - raio.origin[0], p[1] - raio.origin[1], p[2] - raio.origin[2]);
    let alvo = plat.acertar(raio), tel = null;
    if (!alvo) {
      const h = palco.escolherRaio(raioQ, 0.14);
      if (h) alvo = { tipo: h.tipo, id: h.id, t: h.t * banc.escala };
      else if (!inter.transporte) tel = loc.alvoTeleporte(raio);
    }
    plat.marcar(alvo);
    const dist = alvo ? alvo.t : tel ? distAte(tel.p) : 2.4;
    vr.alvo = alvo; vr.dist = dist; vr.raio = quadro.mira ? raio : null; vr.tel = tel;
    if (dois) { if (!bloqueado) acoesDois(b2, raioQ, raio); else { duplos.limpar(); inter.atualizar(dt, estParaInteracao({}), alvo, raio, raioQ); } }
    else if (!bloqueado) acoes(est, inter.atualizar(dt, est, alvo, raio, raioQ));
    plat.atualizarTutorial(bloqueado ? [] : dois ? new Set([...(b2.clique ? ['A'] : []), ...(b2.menu ? ['D'] : [])]) : est.desceu);
    vr.escuro = passoFade(dt);
    aviso3d.atualizar(dt, cab);
    dicas.atualizar(dt, cab, ajustes.dicas && !plat.menuD.calibrando && !plat.tabela.visivel ? textoDicas() : null, !!(inter.arraste || inter.transporte) || !api.b.atomos.size); // a tabela ocupa o lugar da dica
    rotulos.montar(itensRotulos());
  };
  /* faixa discreta com os comandos que valem agora (menu D → Configurações → Dicas dos botões) */
  const textoDicas = () => {
    if (ajustes.doisBotoes) { // duas ou três palavras
      if (inter.arraste) return 'PULAR: SOLTAR';
      if (inter.transporte) return 'PULAR: COLOCAR';
      if (vr.alvo?.tipo === 'atomo') return 'PEGAR · 2× LIGAÇÕES';
      if (vr.alvo?.tipo === 'ligacao') return 'PULAR: LIGAÇÃO';
      if (vr.alvo?.tipo === 'painel' || vr.alvo?.tipo === 'tabela') return 'PULAR: ESCOLHER';
      return 'A: MENU';
    }
    const alt = inter.alternar, soltarA = alt ? 'aperte A de novo para soltar' : 'solte A para deixar';
    if (inter.arraste) return `Mexa a cabeça para posicionar · ${soltarA} · B cancela · 360° anda`;
    if (inter.transporte) return `${alt ? 'Aperte A de novo para colocar' : 'Solte A para colocar'} · sobre outro átomo: ligação · B cancela · 360° anda`;
    if (vr.alvo?.tipo === 'atomo') return alt ? 'A: pegar e mover (A de novo solta) · R1: opções · L1: ferramenta' : 'Segure A: pegar e mover · toque A: selecionar · R1: opções · L1: ferramenta';
    if (vr.alvo?.tipo === 'painel' || vr.alvo?.tipo === 'tabela') return `A escolhe · ${alt ? 'A' : 'segure A'} num elemento para levar · B volta`;
    return 'A pega/solta · B cancela · C tabela · D menu · 360° anda · @ modo de andar';
  };
  /* os rótulos do laboratório (símbolos, cargas, ângulos, δ) sobre a bancada */
  let rotCache = { q: -1, itens: [] };
  const itensRotulos = () => {
    if (rotCache.q === sessao.t0) return rotCache.itens;
    const max = qualidade.params.rotulos, perto = vr.cab?.pos || [0, 1.6, 0];
    const lista = palco.ultimo?.rotulos?.(palco) || [], itens = [];
    for (const L of lista) {
      const at = L.id?.startsWith('a') ? palco.vis.get(Number(L.id.slice(1))) : null;
      const r = at ? at.r * banc.escala : 0;
      itens.push({ texto: L.texto, cls: L.cls || '', p: paraQuimica(banc.M, L.pos), r, h: at ? Math.max(0.05, at.r * banc.escala * 0.95) : 0.3 * banc.escala });
    }
    // no nível mais leve, só os rótulos mais perto do aluno
    if (itens.length > max) itens.sort((a, b) => Math.hypot(a.p[0] - perto[0], a.p[1] - perto[1], a.p[2] - perto[2]) - Math.hypot(b.p[0] - perto[0], b.p[1] - perto[1], b.p[2] - perto[2])).length = max;
    rotCache = { q: sessao.t0, itens };
    return itens;
  };
  const desenharOlho = (olho, quadro) => {
    const cab = quadro.cabeca;
    const vpB = mul4(olho.viewProj, banc.M), olhoB = paraQuimica(banc.Minv, olho.pos);
    const primeiro = quadro.olhos !== 1; // o segundo olho reaproveita tudo o que o primeiro enviou
    quadro.olhos = 1;
    palco.pintarPiso(vpB, olhoB);
    cena.desenharCeu(olho, ajustes.luz);
    if (vr.tel) cena.desenharAnel(olho, vr.tel.p, 0.3, [1, 1, 1, 0.75], true);
    palco.pintarOlho(vpB, olhoB, primeiro);
    rotulos.pintar(olho, cab);
    plat.pintar(olho);
    aviso3d.pintar(olho);
    dicas.pintar(olho);
    const temAlvo = !!(vr.alvo && !(vr.alvo.tipo === 'painel' && !vr.alvo.regiao) && !(vr.alvo.tipo === 'tabela' && !vr.alvo.z)) || !!vr.tel;
    cena.desenharMira(olho, { cabeca: cab, raio: vr.raio, dist: vr.dist, alvo: temAlvo, segurando: !!(inter.transporte || inter.arraste) });
    cena.desenharVeu(olho, cab, { forca: ajustes.vinheta && !reduzido() ? vr.movendo : 0, cheio: vr.escuro || 0 });
    fecharEnvios();
  };

  let resolverFim;
  const fim = new Promise((r) => { resolverFim = r; });
  let saindo = false;
  const sair = async () => {
    if (saindo) return;
    saindo = true;
    removeEventListener('keydown', tecla, true);
    removeEventListener('keyup', tecla, true);
    obsToast.disconnect();
    entrada.desligar();
    document.removeEventListener('visibilitychange', aoVoltar);
    await sessao.finalizar();
    plat.desligar();
    palco.fita = fitaPadrao(); palco.fitaLab = null; palco.sombras.limite = undefined;
    vr.recursosLiberados = liberarRecursosVR(); // texturas e programas do VR saem da placa de vídeo
    cabeca.parar();
    try { await lock?.release(); } catch {}
    await soltarTelaCheia();
    camada.remove();
    marcador.replaceWith(palco.canvas);
    tela.remove();
    html.classList.remove('cm-vr-ativo', 'cm-vr-xr');
    if (inter.arraste) inter.cancelarArraste();
    S.hover = null; S.fantasma = null;
    if (S.drag) api.fimArraste();
    usarFerramenta(ferramentaPadrao);
    palco.externo = null;
    palco.q = qLab;
    palco.ajustar();
    palco.kick();
    setTimeout(() => palco.kick(), 150);
    delete globalThis.__cmvr;
    await soltarVoltar();
    aoSair?.();
    resolverFim();
  };
  sessao.aoTerminar(() => { if (!saindo) sair(); });
  /* no VR, as teclas são do BNS VR Controller: nada chega aos atalhos do laboratório padrão
     (Backspace = B não pode apagar átomos selecionados por baixo) */
  const tecla = (e) => {
    if (e.key === 'Tab') return;
    e.stopPropagation();
    if (e.type !== 'keydown') return;
    if (e.key === 'Escape') { e.preventDefault(); sair(); }
    else if ((e.key === 'r' || e.key === 'R') && !e.repeat) { e.preventDefault(); recentrar(); }
    else if (!e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
  };
  addEventListener('keydown', tecla, true);
  addEventListener('keyup', tecla, true);
  entrada.ligar(tela, { toqueVale: () => vr.modo === 'estereo' && cabeca.fonte !== 'arrastar' });
  camada.addEventListener('click', (e) => {
    const a = e.target.closest('[data-acao]')?.dataset.acao;
    if (a === 'sair') sair();
    else if (a === 'recentrar') recentrar();
  });
  vr.sair = sair; vr.recentrar = recentrar;

  if (modoPedido === 'estereo') await pedirTelaCheia();
  const acender = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
  /* ao trocar de app o Android solta a trava da tela: sem pedir de novo, a tela apagaria no meio do experimento */
  const aoVoltar = () => { if (!document.hidden && !saindo) acender(); };
  document.addEventListener('visibilitychange', aoVoltar);
  await acender();
  sessao.aoFalhar = (motivo) => {
    api.toast?.(motivo === 'contexto' ? 'O celular interrompeu o modo VR (placa de vídeo ocupada). Sua bancada está intacta: entre no VR de novo.' : 'O modo VR encontrou um erro e foi encerrado. Sua bancada está intacta.', 'erro');
    sair();
  };
  // os painéis são desenhados com a letra do site: carrega antes de mostrar (sem ela, sairiam com letra genérica)
  try { await Promise.race([Promise.all([500, 600, 700, 800].map((w) => document.fonts.load(`${w} 40px ${FONTE}`, 'Átomo'))), new Promise((r) => setTimeout(r, 1500))]); } catch {}
  const modo = await sessao.iniciar({ modo: modoPedido, atualizar, desenharOlho });
  vr.modo = modo;
  html.classList.toggle('cm-vr-xr', modo === 'webxr');
  if (modo === 'estereo') {
    if (modoPedido === 'webxr') await pedirTelaCheia();
    const fonte = await cabeca.iniciar();
    vr.fonte = fonte;
    cabeca.recentrar();
    if (fonte === 'arrastar') avisar('Sem sensores de movimento: olhe em volta arrastando o dedo ou o mouse.', 7000);
  }
  const g = entrada.idControleAtual();
  anunciar('Bem-vindo ao laboratório VR', g ? (ajustes.doisBotoes ? 'Controle VR Box conectado. A abre o menu; Pular clica na mira: pega e solta átomos. Dois cliques rápidos: ligações químicas.' : 'Controle VR Box conectado. Aperte A num átomo para pegá-lo e de novo para soltar; o 360° anda; D abre o menu.') : 'Olhe em volta. O ponto branco mostra o que está na mira.', 4000);
  return fim;
}
