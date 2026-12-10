/* Diário dos BNs — Movimento retilíneo: enquadramento da pista (comum à cena 3D e à 2D).
   Escala do mundo: 1 unidade = 1 m no eixo x (o eixo da pista). A largura e a altura dos objetos
   (pista, carrinho, setas) crescem com a faixa visível — `esc` — para continuarem legíveis em
   qualquer zoom; por isso o carrinho aparece fora de escala, e a legenda avisa. A posição física
   é sempre a do ponto de referência (centro do carrinho), marcado sobre a pista. */

import { m4 } from '../cosmos/engine.js?v=movimento-20261210-1';

export const FAIXA_PADRAO = 14;           // m visíveis na largura do palco
export const FAIXA_MIN = 3, FAIXA_MAX = 600;
const FOV = 30 * Math.PI / 180;           // pouca distorção: aparência de bancada técnica
const INCLINACAO = 21 * Math.PI / 180;     // câmera levemente acima, olhando para a pista

export class Vista {
  constructor() {
    this.cx = 0; this.faixa = FAIXA_PADRAO;          // estado atual
    this.alvoCx = 0; this.alvoFaixa = FAIXA_PADRAO;  // para onde a câmera vai (suavização)
    this.w = 1; this.h = 1;
  }
  /** fator de tamanho visual dos objetos; em telas estreitas os objetos crescem até 1,7× para continuarem visíveis */
  get esc() { return this.faixa / 9 * Math.min(1.7, Math.max(1, 700 / Math.max(1, this.w))); }
  get aspecto() { return this.w / Math.max(1, this.h); }
  /** metros por pixel na altura da pista */
  get mPorPx() { return this.faixa / Math.max(1, this.w); }

  limitar() {
    this.alvoFaixa = Math.min(FAIXA_MAX, Math.max(FAIXA_MIN, this.alvoFaixa));
    this.faixa = Math.min(FAIXA_MAX, Math.max(FAIXA_MIN, this.faixa));
  }
  /** aproxima o estado do alvo; devolve true enquanto ainda se move */
  passo(dt, instantaneo = false) {
    this.limitar();
    if (instantaneo) { this.cx = this.alvoCx; this.faixa = this.alvoFaixa; return false; }
    const k = 1 - Math.exp(-dt * 9);
    this.cx += (this.alvoCx - this.cx) * k;
    this.faixa *= Math.exp(Math.log(this.alvoFaixa / this.faixa) * k);
    const parado = Math.abs(this.alvoCx - this.cx) < this.faixa * 2e-4 && Math.abs(this.alvoFaixa / this.faixa - 1) < 2e-4;
    if (parado) { this.cx = this.alvoCx; this.faixa = this.alvoFaixa; }
    return !parado;
  }
  /** câmera 3D (Camera do motor do site).
      A câmera fica acima da bancada mas olha na horizontal; o enquadramento é deslocado para baixo
      (lente de descentramento, como na fotografia de arquitetura). Assim as linhas verticais — poste
      da origem, bandeira do carrinho — continuam verticais na tela. */
  aplicar(cam) {
    const e = this.esc, ty = 0.62 * e;  // a pista fica um pouco abaixo do centro; acima sobra lugar para as setas
    const prof = this.faixa / (2 * Math.tan(FOV / 2) * this.aspecto); // distância horizontal até a pista
    const alto = prof * Math.tan(INCLINACAO);
    cam.fov = FOV; cam.aspect = this.aspecto; cam.up = [0, 1, 0];
    cam.position = [this.cx, ty + alto, prof];
    cam.target = [this.cx, ty + alto, 0];
    cam.near = Math.max(0.05, prof * 0.05); cam.far = prof * 12 + 50;
    cam.update();
    const f = 1 / Math.tan(FOV / 2);
    cam.proj[9] -= f * Math.tan(INCLINACAO);           // desloca a imagem: o ponto (cx, ty, 0) vai para o centro
    cam.viewProj = m4.multiply(cam.proj, cam.view);
    cam.invViewProj = m4.invert(cam.viewProj);
  }
  /** passo das marcas da escala: o menor de 1-2-5 × 10ⁿ com pelo menos ~64 px entre marcas */
  passoMarcas(minPx = 64) {
    const bruto = this.mPorPx * minPx, p = 10 ** Math.floor(Math.log10(bruto));
    for (const m of [1, 2, 5, 10]) if (m * p >= bruto) return m * p;
    return 10 * p;
  }
}
