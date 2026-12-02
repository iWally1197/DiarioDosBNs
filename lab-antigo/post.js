/* Diário dos BNs — pós-processamento da cena (brilho, desfoque e composição final) e qualidade gráfica,
   compartilhados pelo laboratório antigo e pelo laboratório de Física. */
import * as S from './shaders.js';

export const QUALITY = {
  alta: { scale: 1, maxPx: 2, lights: 8, scatter: 16, particles: 1, bloom: true, letterSteps: 56 },
  equilibrada: { scale: 0.9, maxPx: 1.5, lights: 7, scatter: 10, particles: 0.7, bloom: true, letterSteps: 44 },
  leve: { scale: 0.8, maxPx: 1, lights: 5, scatter: 5, particles: 0.4, bloom: false, letterSteps: 32 }
};
export function gpuName() {
  try { const gl = document.createElement('canvas').getContext('webgl2'); const ext = gl?.getExtension('WEBGL_debug_renderer_info'); const n = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl?.getParameter(gl.RENDERER) || ''); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return String(n); } catch { return ''; }
}
export function autoQuality() {
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760, gpu = gpuName();
  if (mobile || /swiftshader|llvmpipe|software|mali|adreno|powervr|intel.*(uhd|hd) graphics/i.test(gpu)) return 'leve';
  if (/nvidia|geforce|rtx|gtx|radeon rx|quadro|apple m\d (pro|max|ultra)/i.test(gpu)) return 'alta';
  return 'equilibrada';
}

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
