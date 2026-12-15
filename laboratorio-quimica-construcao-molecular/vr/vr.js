/* Diário dos BNs — Construção molecular VR: entrada no modo VR.
   Preparação (o que o aparelho oferece e ajustes das lentes) → sessão estereoscópica → saída de volta ao
   laboratório padrão. A bancada, a química e o desenho dos átomos são os do laboratório: tudo passa pela `api`
   montada em laboratorio.js. Esta etapa liga a cabeça, a sala, a mesa e o ponto branco da mira. */
import { SessaoVR, AJUSTES_PADRAO } from './sessao.js?v=construcao-20261215-1';
import { Cabeca } from './cabeca.js?v=construcao-20261215-1';
import { CenaVR } from './cena.js?v=construcao-20261215-1';
import { matrizBancada, paraQuimica, raioParaQuimica, intersecaoPlanoY, mul4 } from './matematica.js?v=construcao-20261215-1';

const CHAVE_AJUSTES = 'diario-bns-vr-ajustes';
const ESCALA_PADRAO = 0.07; // metros por ångström: a água fica com ~15 cm

export function lerAjustes(store = globalThis.localStorage) {
  let salvo = {};
  try { salvo = JSON.parse(store?.getItem(CHAVE_AJUSTES) || '{}') || {}; } catch {}
  const a = { ...AJUSTES_PADRAO, escala: ESCALA_PADRAO, ...salvo };
  const lim = (v, lo, hi, p) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : p);
  a.ipd = lim(a.ipd, 0.05, 0.08, AJUSTES_PADRAO.ipd);
  a.fov = lim(a.fov, 60, 110, AJUSTES_PADRAO.fov);
  a.k1 = lim(a.k1, 0, 0.6, AJUSTES_PADRAO.k1);
  a.k2 = lim(a.k2, 0, 0.4, AJUSTES_PADRAO.k2);
  a.centroX = lim(a.centroX, -0.15, 0.15, 0);
  a.escala = lim(a.escala, 0.03, 0.15, ESCALA_PADRAO);
  a.lente = a.lente !== false; a.sentado = !!a.sentado;
  return a;
}
function salvarAjustes(a) { try { localStorage.setItem(CHAVE_AJUSTES, JSON.stringify(a)); } catch {} }

/* ---------- preparação ---------- */
function htmlPreparacao(a, xr) {
  const sens = !!(globalThis.RelativeOrientationSensor || globalThis.DeviceOrientationEvent);
  return `<div class="cmvr-prep-caixa">
    <p class="cmvr-sobre">Laboratório VR · Construção molecular</p>
    <h2 id="cmvr-prep-t">Preparar o modo VR</h2>
    <ul class="cmvr-checagem">
      <li data-item="xr" class="${xr ? 'is-ok' : 'is-aviso'}"><b>Óculos pelo navegador (WebXR)</b><span>${xr ? 'Disponível. O navegador ajusta a imagem às lentes.' : 'Não disponível aqui. O site faz a imagem dos dois olhos com os sensores do celular.'}</span></li>
      <li data-item="sensores" class="${sens ? 'is-ok' : 'is-aviso'}"><b>Sensores de movimento</b><span>${sens ? 'Encontrados. Serão ligados ao entrar.' : 'Não encontrados. Olhe em volta arrastando o dedo ou o mouse.'}</span></li>
      <li data-item="controle" class="is-aviso"><b>Controle Bluetooth</b><span>Nenhum detectado ainda. Ligue o controle no modo jogo e pressione qualquer botão.</span></li>
      <li data-item="tela" class="is-aviso"><b>Tela</b><span>Gire o celular na horizontal antes de encaixar no VR Box.</span></li>
    </ul>
    <details class="cmvr-ajustes">
      <summary>Ajustes das lentes e da posição</summary>
      <div class="cmvr-ajustes-grade">
        <label>Posição<select data-ajuste="sentado"><option value="0"${a.sentado ? '' : ' selected'}>Em pé</option><option value="1"${a.sentado ? ' selected' : ''}>Sentado (mesa mais baixa)</option></select></label>
        <label>Distância entre as lentes <output data-saida="ipd">${Math.round(a.ipd * 1000)} mm</output><input type="range" data-ajuste="ipd" min="50" max="80" step="1" value="${Math.round(a.ipd * 1000)}"></label>
        <label>Campo de visão <output data-saida="fov">${Math.round(a.fov)}°</output><input type="range" data-ajuste="fov" min="60" max="110" step="1" value="${Math.round(a.fov)}"></label>
        <label class="cmvr-linha"><input type="checkbox" data-ajuste="lente"${a.lente ? ' checked' : ''}> Corrigir a curvatura da lente</label>
        <label>Intensidade da correção <output data-saida="k1">${Math.round(a.k1 * 100)}</output><input type="range" data-ajuste="k1" min="0" max="60" step="1" value="${Math.round(a.k1 * 100)}"></label>
        <label>Tamanho dos átomos <output data-saida="escala">${Math.round(a.escala * 100)} cm por Å</output><input type="range" data-ajuste="escala" min="3" max="15" step="1" value="${Math.round(a.escala * 100)}"></label>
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

function preparar(ajustes, xr) {
  return new Promise((resolve) => {
    const caixa = document.createElement('div');
    caixa.className = 'cmvr-prep';
    caixa.setAttribute('role', 'dialog');
    caixa.setAttribute('aria-modal', 'true');
    caixa.setAttribute('aria-labelledby', 'cmvr-prep-t');
    caixa.innerHTML = htmlPreparacao(ajustes, xr);
    document.body.append(caixa);
    document.documentElement.classList.add('cmvr-preparando');
    const item = (k) => caixa.querySelector(`[data-item="${k}"]`);
    const tela = () => {
      const deitado = innerWidth >= innerHeight;
      const li = item('tela');
      li.className = deitado ? 'is-ok' : 'is-aviso';
      li.querySelector('span').textContent = deitado ? 'Na horizontal. Pronto para o VR Box.' : 'Gire o celular na horizontal antes de encaixar no VR Box.';
    };
    const controle = () => {
      const gp = [...(navigator.getGamepads?.() || [])].find(Boolean);
      const li = item('controle');
      if (!gp) return;
      li.className = 'is-ok';
      li.querySelector('span').textContent = `Detectado: ${gp.id.slice(0, 80)}. A calibração dos botões chega na próxima etapa.`;
    };
    tela(); controle();
    addEventListener('resize', tela);
    addEventListener('gamepadconnected', controle);
    caixa.addEventListener('input', (e) => {
      const k = e.target.dataset.ajuste;
      if (!k) return;
      const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (k === 'ipd') ajustes.ipd = v / 1000;
      else if (k === 'fov') ajustes.fov = +v;
      else if (k === 'k1') { ajustes.k1 = v / 100; ajustes.k2 = ajustes.k1 * 0.45; }
      else if (k === 'escala') ajustes.escala = v / 100;
      else if (k === 'lente') ajustes.lente = v;
      else if (k === 'sentado') ajustes.sentado = v === '1';
      const out = caixa.querySelector(`[data-saida="${k}"]`);
      if (out) out.textContent = k === 'ipd' ? `${v} mm` : k === 'fov' ? `${v}°` : k === 'escala' ? `${v} cm por Å` : `${v}`;
      salvarAjustes(ajustes);
    });
    caixa.addEventListener('click', (e) => {
      const a = e.target.closest('[data-acao]')?.dataset.acao;
      if (!a) return;
      if (a !== 'voltar') Cabeca.pedirPermissao(); // ainda dentro do toque
      removeEventListener('resize', tela);
      removeEventListener('gamepadconnected', controle);
      caixa.remove();
      document.documentElement.classList.remove('cmvr-preparando');
      resolve(a === 'entrar' ? (xr ? 'webxr' : 'estereo') : a === 'estereo' ? 'estereo' : null);
    });
    caixa.addEventListener('keydown', (e) => { if (e.key === 'Escape') caixa.querySelector('[data-acao="voltar"]').click(); });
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
  const xr = await SessaoVR.suportaWebXR();
  const modoPedido = await preparar(ajustes, xr);
  if (!modoPedido) { aoSair?.(); return; }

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
  const sessao = new SessaoVR(palco, { cabeca, qualidade: api.qualidade });
  Object.assign(sessao.ajustes, ajustes);
  let cena = new CenaVR(palco.E);
  cena.sentado = ajustes.sentado;
  let banc = matrizBancada(ajustes.escala, cena.centroBancada);
  const vr = { sessao, cabeca, cena, ajustes, alvo: null, dist: 2, raio: null };
  globalThis.__cmvr = vr; // acesso para testes automatizados

  // o laço do laboratório para; o VR desenha a bancada a cada quadro
  palco.pararLaco();
  palco.externo = { kick() {} };
  let lock = null;

  const atualizar = (quadro) => {
    if (cena.E !== palco.E) { cena = new CenaVR(palco.E); cena.sentado = ajustes.sentado; vr.cena = cena; } // contexto recriado
    if (banc.escala !== ajustes.escala || banc.centro[1] !== cena.centroBancada[1]) banc = matrizBancada(ajustes.escala, cena.centroBancada);
    vr.banc = banc;
    const cab = quadro.cabeca;
    const st = palco.estado(quadro.dt);
    palco.quadroExterno(st, quadro.dt, { pos: paraQuimica(banc.Minv, cab.pos), fwd: cab.fwd, up: cab.up, larguraLinha: 0.0016 / banc.escala });
    // mira: o centro da visão (ou o controle do Quest), primeiro nos átomos, depois na mesa
    const raio = quadro.mira || { origin: cab.pos, dir: cab.fwd };
    const h = palco.escolherRaio(raioParaQuimica(banc.Minv, raio), 0.14);
    let dist = 2.2, alvo = null;
    if (h) { alvo = h; dist = h.t * banc.escala; }
    else {
      const p = intersecaoPlanoY(raio, cena.alturaMesa, 6);
      if (p && cena.dentroDaMesa(p)) { alvo = { tipo: 'mesa', p }; dist = Math.hypot(p[0] - raio.origin[0], p[1] - raio.origin[1], p[2] - raio.origin[2]); }
    }
    const hov = h && (h.tipo === 'atomo' || h.tipo === 'ligacao') ? { tipo: h.tipo, id: h.id } : null;
    if (hov?.id !== S.hover?.id || hov?.tipo !== S.hover?.tipo) S.hover = hov;
    vr.alvo = alvo; vr.dist = dist; vr.raio = quadro.mira ? raio : null; vr.cab = cab;
  };
  const desenharOlho = (olho, quadro) => {
    cena.desenharOlho(olho);
    palco.pintarOlho(mul4(olho.viewProj, banc.M), paraQuimica(banc.Minv, olho.pos));
    cena.desenharMira(olho, { cabeca: quadro.cabeca, raio: vr.raio, dist: vr.dist, alvo: vr.alvo && vr.alvo.tipo !== 'mesa' });
  };

  let resolverFim;
  const fim = new Promise((r) => { resolverFim = r; });
  let saindo = false;
  const sair = async () => {
    if (saindo) return;
    saindo = true;
    removeEventListener('keydown', tecla, true);
    await sessao.finalizar();
    cabeca.parar();
    try { await lock?.release(); } catch {}
    await soltarTelaCheia();
    camada.remove();
    marcador.replaceWith(palco.canvas);
    tela.remove();
    html.classList.remove('cm-vr-ativo');
    S.hover = null;
    palco.externo = null;
    palco.ajustar();
    palco.kick();
    setTimeout(() => palco.kick(), 150);
    delete globalThis.__cmvr;
    aoSair?.();
    resolverFim();
  };
  sessao.aoTerminar(() => { if (!saindo) sair(); });
  const tecla = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sair(); }
    else if (e.key === 'r' || e.key === 'R') { cabeca.recentrar(); avisar('Visão recentrada: para onde você olha agora é a frente.', 2500); }
  };
  addEventListener('keydown', tecla, true);
  camada.addEventListener('click', (e) => {
    const a = e.target.closest('[data-acao]')?.dataset.acao;
    if (a === 'sair') sair();
    else if (a === 'recentrar') { cabeca.recentrar(); avisar('Visão recentrada: para onde você olha agora é a frente.', 2500); }
  });
  vr.sair = sair;

  if (modoPedido === 'estereo') await pedirTelaCheia();
  try { lock = await navigator.wakeLock?.request('screen'); } catch {}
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
  return fim;
}

