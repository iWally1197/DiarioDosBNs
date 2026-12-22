/* Diário dos BNs — Construção molecular VR: rastreamento da cabeça quando não há WebXR.
   Fontes, na ordem: sensor de orientação relativa (Generic Sensor API, mais estável) → evento deviceorientation
   → arrastar com o dedo ou o mouse (computador, ou celular sem sensores). Recentrar zera o rumo. */
import { q, orientacaoAparelho } from './matematica.js?v=construcao-20261221-3';

const X_MENOS_90 = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2];
const anguloTela = () => (screen.orientation?.angle ?? globalThis.orientation ?? 0) || 0;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export class Cabeca {
  /** Chame de forma síncrona dentro do toque/clique do aluno: alguns navegadores só mostram o pedido assim. */
  static pedirPermissao() {
    const D = globalThis.DeviceOrientationEvent;
    try { Cabeca.permissao = typeof D?.requestPermission === 'function' ? D.requestPermission().catch(() => 'erro') : Promise.resolve('granted'); }
    catch { Cabeca.permissao = Promise.resolve('erro'); }
    return Cabeca.permissao;
  }
  constructor({ superficie } = {}) {
    this.superficie = superficie; // elemento que recebe o arrastar
    this.fonte = null;
    this.bruto = q.identidade();
    this.saida = q.identidade();
    this.rumo0 = 0;
    this.suavizacao = 0; // 0 = sem atraso; até 0,9
    this.arraste = { yaw: 0, pitch: 0 };
    this.parar = this.parar.bind(this);
  }

  /** Liga a melhor fonte disponível. Chame a partir de um toque/clique (alguns aparelhos pedem permissão). */
  async iniciar({ forcarArraste = false } = {}) {
    if (!forcarArraste && await this.tentarSensor()) return (this.fonte = 'sensor');
    if (!forcarArraste && await this.tentarOrientacao()) return (this.fonte = 'orientacao');
    this.ligarArraste();
    return (this.fonte = 'arrastar');
  }

  async tentarSensor() {
    const S = globalThis.RelativeOrientationSensor;
    if (!S) return false;
    try {
      if (navigator.permissions?.query) {
        const r = await Promise.all(['accelerometer', 'gyroscope'].map((n) => navigator.permissions.query({ name: n }).catch(() => null)));
        if (r.some((x) => x?.state === 'denied')) return false;
      }
      const s = new S({ frequency: 60, referenceFrame: 'screen' });
      let leu = false;
      s.addEventListener('reading', () => {
        if (!s.quaternion) return;
        leu = true;
        // o sensor usa o referencial da Terra (z para cima); o mundo VR tem y para cima
        this.bruto = q.norm(q.mul(X_MENOS_90, s.quaternion));
      });
      s.addEventListener('error', () => { if (this.fonte === 'sensor') this.fonte = 'erro'; });
      s.start();
      for (let i = 0; i < 20 && !leu; i++) await esperar(50);
      if (!leu) { s.stop(); return false; }
      this.sensor = s;
      return true;
    } catch { return false; }
  }

  async tentarOrientacao() {
    const D = globalThis.DeviceOrientationEvent;
    if (!D) return false;
    // a permissão é pedida no toque em "Entrar" (Cabeca.pedirPermissao); só uma recusa explícita desiste
    try { if ((await (Cabeca.permissao || Promise.resolve('granted'))) === 'denied') return false; } catch {}
    let leu = false;
    this.aoOrientar = (e) => {
      if (e.alpha == null && e.beta == null && e.gamma == null) return;
      leu = true;
      this.bruto = orientacaoAparelho(e.alpha, e.beta, e.gamma, anguloTela());
    };
    addEventListener('deviceorientation', this.aoOrientar);
    for (let i = 0; i < 20 && !leu; i++) await esperar(50);
    if (!leu) { removeEventListener('deviceorientation', this.aoOrientar); this.aoOrientar = null; return false; }
    if (this.suavizacao === 0) this.suavizacao = 0.25; // o evento chega com tremidas em muitos aparelhos
    return true;
  }

  ligarArraste() {
    const el = this.superficie || document.documentElement;
    let ultimo = null;
    const K = 0.0045; // ≈ 0,26° por pixel
    this.aoDescer = (e) => { if (e.target.closest?.('button, input, select, label, .cmvr-nao-olhar')) return; ultimo = { x: e.clientX, y: e.clientY, id: e.pointerId }; };
    this.aoMover = (e) => {
      if (!ultimo || e.pointerId !== ultimo.id) return;
      this.arraste.yaw += (e.clientX - ultimo.x) * K;
      this.arraste.pitch = Math.max(-1.45, Math.min(1.45, this.arraste.pitch + (e.clientY - ultimo.y) * K));
      ultimo.x = e.clientX; ultimo.y = e.clientY;
      this.atualizarArraste();
    };
    this.aoSubir = () => { ultimo = null; };
    // fase de captura: a camada do VR impede que estes eventos cheguem aos controles do laboratório padrão
    el.addEventListener('pointerdown', this.aoDescer, true);
    addEventListener('pointermove', this.aoMover, true);
    addEventListener('pointerup', this.aoSubir, true);
    addEventListener('pointercancel', this.aoSubir, true);
    this.elArraste = el;
    this.atualizarArraste();
  }
  /** giro pelo arraste ou por teclas (usado também nos testes) */
  girarPor(dyaw, dpitch) {
    this.arraste.yaw += dyaw;
    this.arraste.pitch = Math.max(-1.45, Math.min(1.45, this.arraste.pitch + dpitch));
    this.atualizarArraste();
  }
  atualizarArraste() { this.bruto = q.mul(q.deEixo([0, 1, 0], -this.arraste.yaw), q.deEixo([1, 0, 0], -this.arraste.pitch)); }

  /** orientação atual da cabeça (com o rumo recentrado e a suavização escolhida) */
  quat() {
    const alvo = q.mul(q.deEixo([0, 1, 0], -this.rumo0), this.bruto);
    const k = this.fonte === 'arrastar' ? 0 : Math.max(0, Math.min(0.9, this.suavizacao));
    this.saida = k ? q.slerp(this.saida, alvo, 1 - k) : alvo;
    return this.saida;
  }
  /** a direção para onde o aluno olha agora passa a ser "em frente" (−z) */
  recentrar() { this.rumo0 = q.yaw(this.bruto); this.saida = q.mul(q.deEixo([0, 1, 0], -this.rumo0), this.bruto); }

  parar() {
    try { this.sensor?.stop(); } catch {}
    this.sensor = null;
    if (this.aoOrientar) removeEventListener('deviceorientation', this.aoOrientar);
    if (this.elArraste) {
      this.elArraste.removeEventListener('pointerdown', this.aoDescer, true);
      removeEventListener('pointermove', this.aoMover, true);
      removeEventListener('pointerup', this.aoSubir, true);
      removeEventListener('pointercancel', this.aoSubir, true);
    }
    this.aoOrientar = null; this.elArraste = null; this.fonte = null;
  }
}
