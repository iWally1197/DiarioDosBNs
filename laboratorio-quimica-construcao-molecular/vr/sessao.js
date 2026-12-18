/* Diário dos BNs — Construção molecular VR: a sessão estereoscópica.
   Dois caminhos com a mesma interface de quadro:
   • WebXR (immersive-vr): o navegador cuida das lentes e do rastreamento (Chrome no Android com VR Box/Cardboard,
     navegador do Meta Quest). Usa o mesmo contexto WebGL2 do laboratório (makeXRCompatible).
   • Estéreo do site: metade da tela por olho, cabeça pelos sensores (cabeca.js), distância entre as lentes
     ajustável e correção de lente opcional (render target + distorção radial). */
import { q, olhosEstereo, perspectiva, mul4, poseDeMatriz, frente } from './matematica.js?v=construcao-20261218-2';
import { programaVR } from './painel.js?v=construcao-20261218-2';

const DIST_VS = `in vec2 aPos; out vec2 vUv; void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
const DIST_FS = `in vec2 vUv; uniform sampler2D uTex; uniform vec2 uK; uniform float uAsp; uniform float uCx; uniform float uEscala; out vec4 o;
void main(){
  vec2 p = (vUv - vec2(0.5 + uCx, 0.5)) * 2.0; p.x *= uAsp;
  float r2 = dot(p, p) / (1.0 + uAsp * uAsp);
  vec2 s = p * (1.0 + uK.x * r2 + uK.y * r2 * r2) / uEscala; s.x /= uAsp;
  vec2 uv = s * 0.5 + vec2(0.5 + uCx, 0.5);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  o = vec4(texture(uTex, uv).rgb, 1.0);
}`;

export const AJUSTES_PADRAO = { ipd: 0.064, fov: 85, lente: true, k1: 0.22, k2: 0.1, centroX: 0, sentado: false };

export class SessaoVR {
  constructor(palco, { cabeca, qualidade } = {}) {
    this.palco = palco; this.cabeca = cabeca; this.qualidade = qualidade;
    this.modo = null; this.ativa = false;
    this.corpo = { pos: [0, 0, 0], rumo: 0 };
    this.ajustes = { ...AJUSTES_PADRAO };
    this.aoFim = [];
    this.entradasXR = [];
    this.eventosXR = [];
    this.laco = this.laco.bind(this);
  }
  get E() { return this.palco.E; }
  get gl() { return this.palco.E.gl; }
  get alturaOlhos() { return this.ajustes.sentado ? 1.2 : 1.6; }

  static async suportaWebXR() {
    try { return !!(globalThis.isSecureContext && navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); } catch { return false; }
  }

  /** callbacks: atualizar(quadro) uma vez por quadro; desenharOlho(olho, quadro) uma vez por olho */
  async iniciar({ modo, atualizar, desenharOlho }) {
    this.atualizar = atualizar; this.desenharOlho = desenharOlho;
    this.t0 = performance.now();
    this.ativa = true;
    if (modo === 'webxr') {
      try { await this.iniciarXR(); this.modo = 'webxr'; return this.modo; } catch (e) { console.warn('[vr] WebXR indisponível, usando o estéreo do site:', e); }
    }
    this.modo = 'estereo';
    this.raf = requestAnimationFrame(this.laco);
    return this.modo;
  }

  /* ---------- WebXR ---------- */
  async iniciarXR() {
    const gl = this.gl;
    await gl.makeXRCompatible?.();
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    this.xr = s;
    this.escalaXR(this.qualidade?.params?.escalaXR ?? 1, { depthNear: 0.03, depthFar: 60 });
    try { this.espacoBase = await s.requestReferenceSpace('local-floor'); this.chao = true; }
    catch { this.espacoBase = await s.requestReferenceSpace('local'); this.chao = false; }
    this.aplicarCorpoXR();
    s.addEventListener('end', () => { this.xr = null; if (this.ativa) { this.ativa = false; this.aoFim.forEach((f) => f()); } });
    s.addEventListener('inputsourceschange', () => { this.entradasXR = [...s.inputSources]; });
    for (const tipo of ['selectstart', 'selectend', 'select', 'squeezestart', 'squeezeend']) s.addEventListener(tipo, (e) => this.eventosXR.push({ tipo, fonte: e.inputSource }));
    this.entradasXR = [...s.inputSources];
    s.requestAnimationFrame((t, f) => this.quadroXR(t, f));
  }
  /** resolução do WebXR: fração da resolução recomendada pelo navegador (1 = a dele). Acima de 1 só até a resolução
      nativa da tela; abaixo de 1 nunca (imagem ampliada embaça o texto). Pode mudar durante a sessão. */
  escalaXR(escala, extra = {}) {
    const s = this.xr;
    if (!s) return;
    let nativa = 1;
    try { nativa = globalThis.XRWebGLLayer?.getNativeFramebufferScaleFactor?.(s) || 1; } catch {}
    const f = Math.max(1, Math.min(escala, Math.max(1, nativa)));
    const fov = this.qualidade?.params?.foveacao ?? 0;
    if (this.escalaAtual === f && !Object.keys(extra).length) { this.foveacao(fov); return; }
    try {
      s.updateRenderState({ baseLayer: new XRWebGLLayer(s, this.gl, { framebufferScaleFactor: f, antialias: true }), ...extra });
      this.escalaAtual = f;
      this.foveacao(fov);
    } catch (e) { console.warn('[vr] não foi possível mudar a resolução do WebXR:', e); }
  }
  /** foveação fixa (Quest): menos pixels só na periferia da lente; o centro, onde se lê, fica igual */
  foveacao(v) { const L = this.xr?.renderState?.baseLayer; if (L && 'fixedFoveation' in L) { try { L.fixedFoveation = v; } catch {} } }
  /* o aluno anda (ou gira) mudando a origem do espaço de referência */
  aplicarCorpoXR() {
    if (!this.xr || !this.espacoBase) return;
    const c = this.corpo, h = this.chao ? 0 : this.alturaOlhos;
    const rot = q.deEixo([0, 1, 0], c.rumo);
    // pose no mundo do laboratório = corpo · (altura dos olhos, se o espaço não tiver chão) · pose do navegador
    const t = new XRRigidTransform({ x: c.pos[0], y: c.pos[1] + h, z: c.pos[2] }, { x: rot[0], y: rot[1], z: rot[2], w: rot[3] });
    this.espaco = this.espacoBase.getOffsetReferenceSpace(t.inverse);
    this.corpoAplicado = JSON.stringify(c);
  }
  quadroXR(t, frame) {
    const s = this.xr;
    if (!s || !this.ativa) return;
    s.requestAnimationFrame((tt, ff) => this.quadroXR(tt, ff));
    if (JSON.stringify(this.corpo) !== this.corpoAplicado) this.aplicarCorpoXR();
    const pose = frame.getViewerPose(this.espaco);
    if (!pose) return;
    const camada = s.renderState.baseLayer, gl = this.gl;
    const cab = poseDeMatriz(pose.transform.matrix);
    const quadro = this.novoQuadro(t, cab);
    quadro.mira = this.miraXR(frame);
    this.atualizar?.(quadro);
    gl.bindFramebuffer(gl.FRAMEBUFFER, camada.framebuffer);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0.06, 0.065, 0.075, 1); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const v of pose.views) {
      const vp = camada.getViewport(v);
      const p = v.transform.position;
      const olho = { viewProj: mul4(v.projectionMatrix, v.transform.inverse.matrix), pos: [p.x, p.y, p.z], viewport: [vp.x, vp.y, vp.width, vp.height], lado: v.eye };
      gl.viewport(vp.x, vp.y, vp.width, vp.height);
      this.desenharOlho?.(olho, quadro);
    }
    this.qualidade?.desenhou(t, true);
  }
  /* raio de um controle rastreado (Quest); sem ele, a mira é o centro da visão */
  miraXR(frame) {
    for (const fonte of this.entradasXR) {
      if (fonte.targetRayMode !== 'tracked-pointer' || !fonte.targetRaySpace) continue;
      const p = frame.getPose(fonte.targetRaySpace, this.espaco);
      if (!p) continue;
      const m = poseDeMatriz(p.transform.matrix);
      return { origin: m.pos, dir: m.fwd, fonte };
    }
    return null;
  }

  /* ---------- estéreo do site ---------- */
  laco(t) {
    if (!this.ativa || this.modo !== 'estereo') return;
    this.raf = requestAnimationFrame(this.laco);
    const qd = this.qualidade;
    if (qd?.esperar(t)) return;
    const o = q.mul(q.deEixo([0, 1, 0], this.corpo.rumo), this.cabeca.quat());
    const pos = [this.corpo.pos[0], this.corpo.pos[1] + this.alturaOlhos, this.corpo.pos[2]];
    const cab = { pos, fwd: frente(o), up: q.girar(o, [0, 1, 0]), right: q.girar(o, [1, 0, 0]), quat: o };
    const quadro = this.novoQuadro(t, cab);
    this.atualizar?.(quadro);
    this.pintarEstereo(quadro, o);
    qd?.desenhou(t, true);
  }
  pintarEstereo(quadro, o) {
    const palco = this.palco, E = this.E, gl = E.gl, A = this.ajustes;
    palco.ajustar();
    const W = gl.canvas.width, H = gl.canvas.height, w = Math.floor(W / 2);
    const lente = A.lente;
    const escalaLente = 1 + A.k1 * 0.5 + A.k2 * 0.25; // a correção amplia o centro nesse tanto
    const amostras = Math.min(this.qualidade?.params?.amostras ?? 0, gl.getParameter(gl.MAX_SAMPLES) || 0);
    E.bind(null);
    gl.clearColor(0, 0, 0, 1); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const olhos = olhosEstereo(quadro.cabeca.pos, o, A.ipd);
    const proj = perspectiva(A.fov * Math.PI / 180, w / H, 0.03, 60);
    olhos.forEach((ol, i) => {
      const olho = { viewProj: mul4(proj, ol.view), pos: ol.pos, viewport: [i * w, 0, w, H], lado: i ? 'right' : 'left' };
      if (lente) {
        /* a imagem do olho é feita maior que a área da tela na proporção em que a correção amplia o centro:
           no centro da visão, 1 pixel da imagem = 1 pixel da tela (antes ficava ampliado e embaçado) */
        const rw = Math.round(w * escalaLente), rh = Math.round(H * escalaLente);
        const alvo = this.alvoLente(rw, rh);
        const ms = amostras > 1 ? this.alvoMsaa(rw, rh, amostras) : null;
        if (ms) { gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fb); gl.viewport(0, 0, rw, rh); } else E.bind(alvo);
        gl.clearColor(0.06, 0.065, 0.075, 1);
        gl.depthMask(true); // o olho anterior deixou a escrita de profundidade desligada; sem isto o clear não limpa a profundidade e o chão pisca neste olho
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        this.desenharOlho?.(olho, quadro);
        if (ms) { // resolve o MSAA na textura que a lente usa
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, alvo.fb);
          gl.blitFramebuffer(0, 0, rw, rh, 0, 0, rw, rh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        }
        E.bind(null);
        gl.viewport(i * w, 0, w, H);
        // as duas lentes ficam simétricas: o deslocamento do centro é espelhado
        E.draw(E.quad, this.progDist(), { uTex: alvo.tex, uK: [A.k1, A.k2], uAsp: w / H, uCx: (i ? -1 : 1) * A.centroX, uEscala: escalaLente }, { depthTest: false, depthWrite: false, cull: 'none' });
      } else {
        gl.viewport(i * w, 0, w, H);
        gl.enable(gl.SCISSOR_TEST); gl.scissor(i * w, 0, w, H);
        gl.clearColor(0.06, 0.065, 0.075, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.SCISSOR_TEST);
        this.desenharOlho?.(olho, quadro);
      }
    });
  }
  alvoLente(w, h) {
    if (this.alvo && (this.alvo.w !== w || this.alvo.h !== h || this.alvoE !== this.E)) { if (this.alvoE === this.E) this.E.release(this.alvo); this.alvo = null; }
    if (!this.alvo) { this.alvo = this.E.target(w, h, { depth: true, hdr: false }); this.alvoE = this.E; }
    return this.alvo;
  }
  /** imagem com MSAA (cor + profundidade de 16 bits, um só para os dois olhos: desenha, resolve, reaproveita) */
  alvoMsaa(w, h, amostras) {
    const m = this.msaa, gl = this.gl;
    if (m && m.w === w && m.h === h && m.n === amostras && m.gl === gl) return m;
    this.liberarMsaa();
    const fb = gl.createFramebuffer(), cor = gl.createRenderbuffer(), prof = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, cor); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, amostras, gl.RGBA8, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, prof); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, amostras, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, cor);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, prof);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.msaa = { fb, cor, prof, w, h, n: amostras, gl };
    if (!ok) { this.liberarMsaa(); return null; }
    return this.msaa;
  }
  liberarMsaa() {
    const m = this.msaa;
    if (!m) return;
    if (!m.gl.isContextLost()) { m.gl.deleteFramebuffer(m.fb); m.gl.deleteRenderbuffer(m.cor); m.gl.deleteRenderbuffer(m.prof); }
    this.msaa = null;
  }
  progDist() {
    if (!this.pDist || this.pDistE !== this.E) { this.pDist = programaVR(this.E, DIST_VS, DIST_FS); this.pDistE = this.E; }
    return this.pDist;
  }

  novoQuadro(t, cab) {
    const dt = Math.min(0.05, Math.max(0, (t - this.t0) / 1000));
    this.t0 = t;
    return { t, dt, cabeca: cab, modo: this.modo };
  }

  aoTerminar(f) { this.aoFim.push(f); }
  async finalizar() {
    if (!this.ativa) return;
    this.ativa = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    try { await this.xr?.end(); } catch {}
    this.xr = null;
    if (this.alvo && this.alvoE === this.E) this.E.release(this.alvo);
    this.alvo = null;
    this.liberarMsaa();
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.aoFim.forEach((f) => f());
  }
}
