/* Diário dos BNs — pós-processamento da cena (brilho, desfoque e composição final) e qualidade gráfica,
   compartilhados pelo laboratório antigo e pelo laboratório de Física. */
import * as S from './shaders.js';

import { nivelInicial, abaixo, acima } from '../laboratorio-3d/qualidade.js?v=lab3d-20261209-1';

/* O nível (Alto/Médio/Baixo) vem de /laboratorio-3d/qualidade.js; aqui está o que cada nível significa nestes laboratórios.
   Só densidade visual (resolução, luzes, espalhamento, partículas, passos das letras): a física não muda. */
export const QUALITY = {
  alto: { scale: 1, maxPx: 2, lights: 8, scatter: 16, particles: 1, bloom: true, letterSteps: 56 },
  medio: { scale: 0.9, maxPx: 1.5, lights: 7, scatter: 10, particles: 0.7, bloom: true, letterSteps: 44 },
  baixo: { scale: 0.8, maxPx: 1, lights: 5, scatter: 5, particles: 0.4, bloom: false, letterSteps: 32 }
};
export const autoQuality = () => nivelInicial();

/** Estado do ajuste automático, um por laboratório. */
export const novoAjuste = (nome) => ({ nome, q: { ...QUALITY[nome] }, escala: QUALITY[nome].scale, teto: 1, tetoNivel: 'alto', subida: null, ultimaSubida: -Infinity });

/**
 * Aplica a decisão do Adaptador ('baixar' | 'subir') ao estado. Devolve true se algo mudou
 * (o laboratório então refaz os alvos de desenho com a nova escala e usa a.q).
 * Ordem ao baixar: resolução → espalhamento de luz → brilho → nível. Ao subir: resolução → nível.
 * Subida de nível que não aguenta em 12 s volta na hora e não é tentada de novo na visita.
 */
export function ajustar(a, decisao, agora = performance.now()) {
  if (decisao === 'baixar' && a.subida && agora - a.subida.em < 12000) {
    a.tetoNivel = a.subida.de; trocar(a, a.subida.de); a.subida = null; return true;
  }
  if (decisao === 'baixar') {
    if (agora - a.ultimaSubida < 12000) a.teto = Math.max(0.5, a.escala - 0.08);
    if (a.escala > 0.55) a.escala = Math.max(0.5, a.escala - 0.12);
    else if (a.q.scatter > 4) a.q.scatter = Math.max(4, a.q.scatter - 4);
    else if (a.q.bloom) a.q.bloom = false;
    else if (a.nome !== 'baixo') trocar(a, abaixo(a.nome));
    else return false;
    return true;
  }
  if (decisao === 'subir') {
    const limite = Math.min(a.teto, QUALITY[a.nome].scale);
    if (a.escala < limite - 1e-3) { a.ultimaSubida = agora; a.escala = Math.min(limite, a.escala + 0.08); return true; }
    if (a.nome !== 'alto' && a.nome !== a.tetoNivel && a.teto >= QUALITY[a.nome].scale) {
      a.ultimaSubida = agora; a.subida = { de: a.nome, em: agora }; trocar(a, acima(a.nome)); return true;
    }
  }
  return false;
}
function trocar(a, nome) { a.nome = nome; a.q = { ...QUALITY[nome] }; a.escala = Math.min(QUALITY[nome].scale, a.teto); }

export function createPost(engine) {
  return {
    copy: engine.program(S.post.vs, S.post.copy), bright: engine.program(S.post.vs, S.post.bright),
    blur: engine.program(S.post.vs, S.post.blur), composite: engine.program(S.post.vs, S.post.composite)
  };
}
export function makeTargets(engine, w, h) {
  return { scene: engine.target(w, h, { depth: true }), half: engine.target(Math.max(2, w >> 1), Math.max(2, h >> 1)), q1: engine.target(Math.max(2, w >> 2), Math.max(2, h >> 2)), q2: engine.target(Math.max(2, w >> 2), Math.max(2, h >> 2)) };
}
/* brilho (quando a qualidade permite) e composição na tela */
export function renderPost(engine, post, targets, o) {
  const src = targets.scene;
  if (o.bloom) {
    const D = { depthTest: false, depthWrite: false, cull: 'none' };
    engine.bind(targets.half); engine.draw(engine.quad, post.bright, { uTex: src.tex, uTexel: [1 / src.w, 1 / src.h], uThreshold: o.threshold ?? 3.0 }, D);
    engine.bind(targets.q1); engine.draw(engine.quad, post.copy, { uTex: targets.half.tex }, D);
    for (let i = 0; i < 2; i++) {
      engine.bind(targets.q2); engine.draw(engine.quad, post.blur, { uTex: targets.q1.tex, uDir: [1.5 / targets.q1.w, 0] }, D);
      engine.bind(targets.q1); engine.draw(engine.quad, post.blur, { uTex: targets.q2.tex, uDir: [0, 1.5 / targets.q1.h] }, D);
    }
  }
  engine.bind(null);
  engine.draw(engine.quad, post.composite, {
    uTex: src.tex, uBloom: o.bloom ? targets.q1.tex : src.tex, uBloomGain: o.bloom ? o.bloomGain : 0,
    uExposure: o.exposure, uTime: o.time, uFade: o.fade, uGrain: o.grain, uSat: o.sat, uVig: o.vig, uCA: 0, uContrast: o.contrast
  }, { depthTest: false, depthWrite: false, cull: 'none' });
}
