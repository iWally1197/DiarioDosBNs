/* Diário dos BNs — Construção molecular VR: entrada no modo VR.
   Preparação (o que o aparelho oferece e ajustes das lentes) → sessão estereoscópica → saída de volta ao
   laboratório padrão. A bancada, a química e o desenho dos átomos são os do laboratório: tudo passa pela `api`
   montada em laboratorio.js. Etapa 1: cabeça, sala, mesa e ponto branco. Etapa 2: BNS VR Controller,
   calibração, andar pelo joystick, teleporte e avisos dentro do óculos. Etapa 3: tabela periódica sobre a mesa,
   transporte com A, painel de ligação, arrastar e remover átomos, símbolos nos átomos. */
import { SessaoVR, AJUSTES_PADRAO } from './sessao.js?v=construcao-20261215-3';
import { Cabeca } from './cabeca.js?v=construcao-20261215-3';
import { CenaVR } from './cena.js?v=construcao-20261215-3';
import { matrizBancada, paraQuimica, raioParaQuimica, intersecaoPlanoY, mul4, q } from './matematica.js?v=construcao-20261215-3';
import { Entrada } from './entrada.js?v=construcao-20261215-3';
import { calibrar, resumoMapa } from './calibracao.js?v=construcao-20261215-3';
import { Locomocao, PONTOS, NOMES_MODOS, MODOS } from './locomocao.js?v=construcao-20261215-3';
import { Aviso } from './painel.js?v=construcao-20261215-3';
import { TabelaVR } from './tabela.js?v=construcao-20261215-3';
import { Interacao } from './interacao.js?v=construcao-20261215-3';
import { RotulosVR } from './rotulos.js?v=construcao-20261215-3';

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
  a.andar = MODOS.includes(a.andar) ? a.andar : 'continuo';
  a.velocidade = lim(a.velocidade, 0.5, 2, 1);
  a.vinheta = a.vinheta !== false;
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
      <li data-item="controle" class="is-aviso"><b>Controle Bluetooth</b><span>Nenhum detectado ainda. Ligue o controle no modo jogo e pressione qualquer botão. Sem controle, o botão do VR Box (toque na tela) faz o papel do A.</span>
        <div class="cmvr-controle-linha"><button type="button" class="cmvr-bt" data-acao="calibrar">Calibrar o controle</button><small data-resumo></small></div></li>
      <li data-item="tela" class="is-aviso"><b>Tela</b><span>Gire o celular na horizontal antes de encaixar no VR Box.</span></li>
    </ul>
    <details class="cmvr-ajustes">
      <summary>Ajustes das lentes, da posição e do andar</summary>
      <div class="cmvr-ajustes-grade">
        <label>Posição<select data-ajuste="sentado"><option value="0"${a.sentado ? '' : ' selected'}>Em pé</option><option value="1"${a.sentado ? ' selected' : ''}>Sentado (mesa mais baixa)</option></select></label>
        <label>Distância entre as lentes <output data-saida="ipd">${Math.round(a.ipd * 1000)} mm</output><input type="range" data-ajuste="ipd" min="50" max="80" step="1" value="${Math.round(a.ipd * 1000)}"></label>
        <label>Campo de visão <output data-saida="fov">${Math.round(a.fov)}°</output><input type="range" data-ajuste="fov" min="60" max="110" step="1" value="${Math.round(a.fov)}"></label>
        <label class="cmvr-linha"><input type="checkbox" data-ajuste="lente"${a.lente ? ' checked' : ''}> Corrigir a curvatura da lente</label>
        <label>Intensidade da correção <output data-saida="k1">${Math.round(a.k1 * 100)}</output><input type="range" data-ajuste="k1" min="0" max="60" step="1" value="${Math.round(a.k1 * 100)}"></label>
        <label>Modo de andar<select data-ajuste="andar">${MODOS.map((m) => `<option value="${m}"${a.andar === m ? ' selected' : ''}>${NOMES_MODOS[m]}</option>`).join('')}</select></label>
        <label>Velocidade ao andar <output data-saida="velocidade">${a.velocidade.toFixed(1).replace('.', ',')} m/s</output><input type="range" data-ajuste="velocidade" min="5" max="20" step="1" value="${Math.round(a.velocidade * 10)}"></label>
        <label class="cmvr-linha"><input type="checkbox" data-ajuste="vinheta"${a.vinheta ? ' checked' : ''}> Escurecer as bordas ao andar (conforto)</label>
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
    const resumo = caixa.querySelector('[data-resumo]');
    const controle = () => {
      const gp = [...(navigator.getGamepads?.() || [])].find(Boolean);
      const li = item('controle');
      resumo.textContent = resumoMapa(new Entrada());
      if (!gp) return;
      li.className = 'is-ok';
      li.querySelector('span').textContent = `Detectado: ${gp.id.slice(0, 80)}. Se algum botão não fizer o esperado, calibre.`;
    };
    const vigia = setInterval(controle, 1000); // alguns aparelhos só mostram o controle depois de um botão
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
      else if (k === 'andar') ajustes.andar = v;
      else if (k === 'velocidade') ajustes.velocidade = v / 10;
      else if (k === 'vinheta') ajustes.vinheta = v;
      const out = caixa.querySelector(`[data-saida="${k}"]`);
      if (out) out.textContent = k === 'ipd' ? `${v} mm` : k === 'fov' ? `${v}°` : k === 'escala' ? `${v} cm por Å` : k === 'velocidade' ? `${(v / 10).toFixed(1).replace('.', ',')} m/s` : `${v}`;
      salvarAjustes(ajustes);
    });
    caixa.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-acao]')?.dataset.acao;
      if (!a) return;
      if (a === 'calibrar') {
        caixa.hidden = true;
        await calibrar(new Entrada());
        caixa.hidden = false;
        controle();
        caixa.querySelector('[data-acao="calibrar"]').focus({ preventScroll: true });
        return;
      }
      if (a !== 'voltar') Cabeca.pedirPermissao(); // ainda dentro do toque
      clearInterval(vigia);
      removeEventListener('resize', tela);
      removeEventListener('gamepadconnected', controle);
      caixa.remove();
      document.documentElement.classList.remove('cmvr-preparando');
      resolve(a === 'entrar' ? (xr ? 'webxr' : 'estereo') : a === 'estereo' ? 'estereo' : null);
    });
    caixa.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !caixa.hidden) caixa.querySelector('[data-acao="voltar"]').click(); });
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
  const entrada = new Entrada();
  const loc = new Locomocao(sessao.corpo, { velocidade: ajustes.velocidade, modo: ajustes.andar });
  let aviso3d = new Aviso(palco.E);
  let tabela = new TabelaVR(palco.E);
  let rotulos = new RotulosVR(palco.E);
  let inter = new Interacao(palco.E, { api, tabela, cena, anunciar: (...a) => anunciar(...a), esconderAviso: () => aviso3d.esconder(), banc: () => banc });
  const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vr = { sessao, cabeca, cena, ajustes, entrada, loc, tabela, inter, rotulos, alvo: null, dist: 2, raio: null, tel: null, fade: null, movendo: 0, ultimaAcao: null };
  globalThis.__cmvr = vr; // acesso para testes automatizados

  // o laço do laboratório para; o VR desenha a bancada a cada quadro
  palco.pararLaco();
  palco.externo = { kick() {} };
  let lock = null;

  /* avisos dentro do óculos (e, no estéreo do site, também por cima da imagem para quem está sem óculos) */
  const anunciar = (titulo, texto = '', ms = 2600) => { aviso3d.mostrar(titulo, texto, ms); vr.ultimoAviso = `${titulo} ${texto}`.trim(); };
  const yawMundo = (f) => Math.atan2(-f[0], -f[2]);
  const recentrar = () => {
    if (vr.modo === 'webxr') sessao.corpo.rumo -= yawMundo(vr.cab?.fwd || [0, 0, -1]);
    else cabeca.recentrar();
    anunciar('Visão recentrada', 'Para onde você olha agora é a frente.');
  };
  const FERRAMENTAS = ['estrutura', 'atomo', 'girar'];
  const NOME_FERRAMENTA = { estrutura: 'Mover a estrutura inteira', atomo: 'Ajustar um átomo', girar: 'Girar a estrutura' };

  /* botões que não são da interação com os átomos (essa fica em interacao.js) */
  const acoes = (est, usadas) => {
    for (const a of est.desceu) vr.ultimaAcao = a;
    const livre = (a) => est.desceu.has(a) && !usadas.has(a);
    if (livre('@')) { const m = loc.alternarModo(); ajustes.andar = m; salvarAjustes(ajustes); anunciar(NOMES_MODOS[m], m === 'continuo' ? 'Joystick: frente, trás e passos laterais.' : m === 'teleporte' ? 'Olhe para o piso ou para um anel e pressione A.' : 'Você fica no lugar. Pressione @ para andar de novo.'); }
    if (livre('L1')) {
      const atual = S.arrasto || 'estrutura';
      const novo = FERRAMENTAS[(FERRAMENTAS.indexOf(atual) + 1) % FERRAMENTAS.length];
      const bt = document.querySelector(`[data-arrasto="${novo}"]`);
      if (bt) bt.click(); else S.arrasto = novo;
      anunciar(`Ferramenta: ${NOME_FERRAMENTA[novo]}`, 'Segure A sobre um átomo da bancada para usar. L1 troca.');
    }
    if (livre('C')) { const ab = tabela.alternar(); inter.pMesa.redesenhar(); anunciar(ab ? 'Tabela periódica aberta' : 'Tabela periódica fechada', ab ? 'Olhe para um elemento e segure A.' : 'C abre de novo.'); }
    if (livre('D')) anunciar('Menu do laboratório', 'O menu chega na próxima atualização. Para sair agora: Esc ou "Sair do VR".');
    if (livre('B')) { if (vr.fade) vr.fade = null; aviso3d.esconder(); }
    if (livre('A') && !vr.fade && vr.tel) vr.fade = { t: 0, dur: reduzido() ? 0 : 0.36, tel: vr.tel, feito: false };
  };
  const passoFade = (dt, cab) => {
    const f = vr.fade;
    if (!f) return 0;
    f.t += dt;
    if (!f.feito && f.t >= f.dur / 2) {
      f.feito = true;
      const yawLocal = yawMundo(cab.fwd) - sessao.corpo.rumo;
      loc.teleportar(f.tel.p, f.tel.ponto ? f.tel.ponto.rumo : null, yawLocal);
      if (f.tel.ponto) anunciar(f.tel.ponto.nome);
    }
    if (f.t >= f.dur) { vr.fade = null; return 0; }
    return 1 - Math.abs(2 * f.t / Math.max(1e-6, f.dur) - 1);
  };

  const atualizar = (quadro) => {
    if (cena.E !== palco.E) { // contexto recriado: refaz os recursos no motor novo
      cena = new CenaVR(palco.E); cena.sentado = ajustes.sentado; vr.cena = cena; aviso3d = new Aviso(palco.E);
      tabela.recriar(palco.E); rotulos.recriar(palco.E); inter.recriar(palco.E); inter.cena = cena;
    }
    if (banc.escala !== ajustes.escala || banc.centro[1] !== cena.centroBancada[1]) banc = matrizBancada(ajustes.escala, cena.centroBancada);
    vr.banc = banc;
    const cab = quadro.cabeca, dt = quadro.dt;
    vr.cab = cab;
    // entradas: gatilho/toque do WebXR, controles do WebXR, Gamepad API, teclado e toque na tela
    for (const ev of sessao.eventosXR.splice(0)) {
      if (ev.tipo === 'selectstart') entrada.pressionarExtra('xr:select');
      else if (ev.tipo === 'selectend') entrada.soltarExtra('xr:select');
      else if (ev.tipo === 'squeezestart') entrada.pressionarExtra('xr:squeeze');
      else if (ev.tipo === 'squeezeend') entrada.soltarExtra('xr:squeeze');
    }
    const est = entrada.atualizar(sessao.entradasXR.map((x) => x.gamepad).filter(Boolean));
    vr.est = est;
    vr.movendo = loc.passo(dt, inter.transporte ? [0, 0] : est.mover, cab); // levando um átomo, o joystick aproxima/afasta o átomo
    tabela.posicionar(cena.alturaMesa); tabela.atualizar(dt);
    inter.posicionarMesa(cena.alturaMesa); inter.cab = cab;
    const st = palco.estado(dt);
    palco.quadroExterno(st, dt, { pos: paraQuimica(banc.Minv, cab.pos), fwd: cab.fwd, up: cab.up, larguraLinha: 0.0016 / banc.escala });
    // mira: o centro da visão (ou o controle do Quest). Painéis abertos ficam por cima; depois o mais próximo entre
    // tabela, átomos e mesa; por fim o piso (teleporte)
    const raio = quadro.mira || { origin: cab.pos, dir: cab.fwd };
    const raioQ = raioParaQuimica(banc.Minv, raio);
    const distAte = (p) => Math.hypot(p[0] - raio.origin[0], p[1] - raio.origin[1], p[2] - raio.origin[2]);
    let alvo = null, tel = null;
    const pn = inter.acertarPaineis(raio);
    if (pn) alvo = { tipo: 'painel', painel: pn.painel, regiao: pn.regiao, t: pn.t };
    else {
      const cands = [];
      const tb = tabela.acertar(raio);
      if (tb) cands.push({ tipo: 'tabela', z: tb.z, t: tb.t });
      const h = palco.escolherRaio(raioQ, 0.14);
      if (h) cands.push({ tipo: h.tipo, id: h.id, t: h.t * banc.escala });
      const p = intersecaoPlanoY(raio, cena.alturaMesa, 6);
      if (p && cena.dentroDaMesa(p)) cands.push({ tipo: 'mesa', p, t: distAte(p) });
      cands.sort((x, y) => x.t - y.t);
      alvo = cands[0] || null;
      if (!alvo && !inter.transporte && (tel = loc.alvoTeleporte(raio))) alvo = null;
    }
    const dist = alvo ? alvo.t : tel ? distAte(tel.ponto ? [tel.ponto.p[0], 0, tel.ponto.p[2]] : tel.p) : 2.2;
    vr.alvo = alvo; vr.dist = dist; vr.raio = quadro.mira ? raio : null; vr.tel = tel;
    const usadas = inter.atualizar(dt, est, alvo, raio, raioQ);
    acoes(est, usadas);
    vr.escuro = passoFade(dt, cab);
    aviso3d.atualizar(dt, cab);
  };
  const desenharOlho = (olho, quadro) => {
    const cab = quadro.cabeca;
    cena.desenharOlho(olho);
    if (loc.modo !== 'parado') for (const pt of PONTOS) cena.desenharAnel(olho, pt.p, 0.32, [0.89, 0.71, 0.37, 0.6], vr.tel?.ponto?.id === pt.id);
    if (vr.tel && !vr.tel.ponto) cena.desenharAnel(olho, vr.tel.p, 0.22, [1, 1, 1, 0.75], true);
    palco.pintarOlho(mul4(olho.viewProj, banc.M), paraQuimica(banc.Minv, olho.pos));
    tabela.pintar(olho);
    rotulos.pintar(olho, itensRotulos(), cab);
    inter.pintar(olho);
    aviso3d.pintar(olho);
    const temAlvo = !!(vr.alvo && vr.alvo.tipo !== 'mesa' && !(vr.alvo.tipo === 'painel' && !vr.alvo.regiao) && !(vr.alvo.tipo === 'tabela' && !vr.alvo.z)) || !!vr.tel;
    cena.desenharMira(olho, { cabeca: cab, raio: vr.raio, dist: vr.dist, alvo: temAlvo, segurando: !!(inter.transporte || inter.arraste) });
    cena.desenharVeu(olho, cab, { forca: ajustes.vinheta && !reduzido() ? vr.movendo : 0, cheio: vr.escuro || 0 });
  };

  /* símbolos sobre os átomos (no máximo 60, os mais próximos) — montados uma vez por quadro */
  let rotCache = { q: -1, itens: [] };
  const itensRotulos = () => {
    if (rotCache.q === sessao.t0) return rotCache.itens;
    const itens = [];
    for (const [id, v] of palco.vis) {
      const a = api.b.atomo(id);
      if (!a || !v) continue;
      itens.push({ z: a.z, carga: a.carga || 0, p: paraQuimica(banc.M, v.p), r: v.r * banc.escala });
    }
    if (itens.length > 60 && vr.cab) itens.sort((x, y) => Math.hypot(...x.p.map((k, i) => k - vr.cab.pos[i])) - Math.hypot(...y.p.map((k, i) => k - vr.cab.pos[i]))).length = 60;
    rotCache = { q: sessao.t0, itens };
    return itens;
  };

  let resolverFim;
  const fim = new Promise((r) => { resolverFim = r; });
  let saindo = false;
  const sair = async () => {
    if (saindo) return;
    saindo = true;
    removeEventListener('keydown', tecla, true);
    removeEventListener('keyup', tecla, true);
    entrada.desligar();
    await sessao.finalizar();
    cabeca.parar();
    try { await lock?.release(); } catch {}
    await soltarTelaCheia();
    camada.remove();
    marcador.replaceWith(palco.canvas);
    tela.remove();
    html.classList.remove('cm-vr-ativo', 'cm-vr-xr');
    S.hover = null; S.fantasma = null;
    if (S.drag) api.fimArraste();
    palco.externo = null;
    palco.ajustar();
    palco.kick();
    setTimeout(() => palco.kick(), 150);
    delete globalThis.__cmvr;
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
  const g = entrada.idControleAtual();
  anunciar('Bem-vindo ao laboratório VR', g ? 'Controle conectado. Joystick anda; @ troca o modo de andar.' : 'Olhe em volta. O ponto branco mostra o que está na mira.', 4000);
  return fim;
}
