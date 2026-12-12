/* Diário dos BNs — cena WebGL2 do Laboratório de Relatividade Geral, no motor do site (cosmos/engine.js).
   Desenha o que a simulação calculou: céu, malha do espaço-tempo, corpos, buracos negros (horizonte, anel de
   fótons e disco ilustrativo, ergosfera de Kerr), fantasma do posicionamento, rastros e trajetórias.
   Recursos (programas e geometrias) são criados uma vez e reaproveitados; só os dados mudam a cada quadro. */

import { Engine, sphereGeometry, m4, v3, rng, raySphere } from '../../cosmos/engine.js';
import * as SH from './shaders.js?v=rg-20261211-2';
import { ControleCamera } from './camera.js';
import { METADE } from '../nucleo/escala.js';
import { CENARIO } from './aparencia.js';
import { corDeCorpoNegro } from '../fisica/cor.js';

const FUNDO = [0.012, 0.018, 0.04];

function enviar(E, g, nome, dados) {
  const gl = E.gl, b = g.buffers[nome];
  gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
  if (!b.cap || b.cap < dados.byteLength) { gl.bufferData(gl.ARRAY_BUFFER, dados, gl.DYNAMIC_DRAW); b.cap = dados.byteLength; }
  else gl.bufferSubData(gl.ARRAY_BUFFER, 0, dados);
}

export class Cena {
  constructor(canvas, { aoPerder, aoRestaurar } = {}) {
    this.canvas = canvas;
    this.E = new Engine(canvas, { onLost: aoPerder, onRestored: () => { this.criarRecursos(); aoRestaurar?.(); } });
    this.camera = new ControleCamera();
    this.dpr = 1; this.N = 0;
    this.linhas = new Float32Array(0);
    this.criarRecursos();
  }

  criarRecursos() {
    const E = this.E, gl = E.gl;
    this.P = Object.fromEntries(Object.entries(SH).map(([k, s]) => [k, E.program(s.vs, s.fs)]));
    this.esfera = sphereGeometry(E, 48, 32);
    this.quad = E.geometry({ attributes: { aPos: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 } }, mode: gl.TRIANGLE_STRIP, count: 4 });
    // céu: estrelas com cores de corpo negro e brilho variado (sempre o mesmo céu)
    const r = rng(1916), n = 2600, dir = new Float32Array(n * 3), cor = new Float32Array(n * 3), tam = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const z = 2 * r() - 1, a = 2 * Math.PI * r(), s = Math.sqrt(1 - z * z);
      dir.set([s * Math.cos(a), z, s * Math.sin(a)], 3 * i);
      const T = 3000 + 9000 * r() ** 2, b = 0.25 + 0.75 * r() ** 6;
      cor.set(corDeCorpoNegro(T).rgb.map((q) => q * b), 3 * i);
      tam[i] = 1.2 + 2.2 * r() ** 4;
    }
    this.ceu = E.geometry({ attributes: { aDir: { data: dir, size: 3 }, aCor: { data: cor, size: 3 }, aTam: { data: tam, size: 1 } }, mode: gl.POINTS });
    this.linhaGeo = E.geometry({ attributes: { aPos: { data: new Float32Array(6), size: 3 }, aCor: { data: new Float32Array(8), size: 4 } }, mode: gl.LINES, count: 0 });
    this.N = 0;
    this.alvoMini = null; // após perda de contexto o alvo antigo não vale mais
  }

  /** Cria a malha N×N (posições x, z fixas; alturas e cores enviadas por atualizarMalha). */
  definirMalha(N) {
    if (N === this.N) return;
    const E = this.E, gl = E.gl;
    if (this.grade) { E.release(this.grade); E.release(this.gradePlana); }
    const pos = new Float32Array(N * N * 3), cor = new Float32Array(N * N * 3), idx = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      pos.set([-METADE + 2 * METADE * i / (N - 1), 0, -METADE + 2 * METADE * j / (N - 1)], 3 * k);
      cor.set([0.25, 0.6, 0.95], 3 * k);
      if (i < N - 1) idx.push(k, k + 1);
      if (j < N - 1) idx.push(k, k + N);
    }
    this.posMalha = pos;
    this.grade = E.geometry({ attributes: { aPos: { data: pos.slice(), size: 3 }, aCor: { data: cor, size: 3 } }, index: idx, mode: gl.LINES });
    this.gradePlana = E.geometry({ attributes: { aPos: { data: pos.slice(), size: 3 }, aCor: { data: new Float32Array(N * N * 3).fill(0.45), size: 3 } }, index: idx, mode: gl.LINES });
    this.N = N;
  }

  atualizarMalha({ alturas, cores, N }) {
    this.definirMalha(N);
    for (let k = 0; k < N * N; k++) this.posMalha[3 * k + 1] = alturas[k];
    enviar(this.E, this.grade, 'aPos', this.posMalha);
    enviar(this.E, this.grade, 'aCor', cores);
  }

  redimensionar(dpr) {
    this.dpr = dpr;
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  /** Atualiza a câmera; true se ela ainda está em movimento. */
  moverCamera(dt) { return this.camera.atualizar(dt, this.canvas.width / Math.max(1, this.canvas.height)); }

  base() {
    const cam = this.camera.cam;
    const dir = v3.norm(v3.sub(cam.target, cam.position));
    const direita = v3.norm(v3.cross(dir, [0, 1, 0])), cima = v3.cross(direita, dir);
    return { cam, direita, cima, dir };
  }

  /**
   * estado = { corpos: [{ id, cena, r, ap: {tipo, cor, emissivo, semente}, chi, horizonte, selecionado, rotacao }],
   *            fantasma: { cena, r, ap, valido, chi } | null, cenario: [{ tipo, cena, tam }],
   *            linhas: [{ pontos: [[x,y,z]...], cor: [r,g,b,a], esmaecer }], malha: { visivel, alfa, plana },
   *            disco: bool, ergosfera: bool, tempo }
   */
  desenhar(estado) {
    const E = this.E, gl = E.gl;
    E.bind(null);
    gl.depthMask(true); // o clear respeita a máscara: sem isto a profundidade do quadro anterior ficaria
    gl.clearColor(...FUNDO, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { cam, direita, cima, dir } = this.base();
    const vp = cam.viewProj;
    // 1. céu
    E.draw(this.ceu, this.P.ceu, { uViewProj: vp, uCam: cam.position, uPx: this.dpr, uBrilho: estado.brilhoCeu ?? 1 }, { depthTest: false, depthWrite: false, blend: 'add', count: 2600 });
    for (const [i, f] of [[0, [0.62, 0.38, 0.95]], [1, [0.5, 0.35, 0.85]], [2, [0.3, 0.6, 0.9]]]) {
      const d = v3.norm([[-0.7, 0.25, -0.65], [0.8, -0.15, -0.4], [0.1, 0.55, 0.9]][i]);
      const c = i === 1 ? CENARIO.galaxia : CENARIO.nebulosa;
      E.draw(this.quad, this.P.mancha, { uViewProj: vp, uCam: cam.position, uDir: d, uFundo: 1, uDireita: direita, uCima: cima, uTam: i === 1 ? 70 : 160, uCor: i === 1 ? c.cor : f, uCor2: c.cor2, uTipo: c.tipo, uSemente: 3.1 * i + 1, uAlfa: 0.32 * (estado.brilhoCeu ?? 1) }, { depthTest: false, depthWrite: false, blend: 'premul', cull: 'none' });
    }
    // 2. malha
    if (estado.malha?.visivel && this.grade) {
      if (estado.malha.plana) E.draw(this.gradePlana, this.P.grade, { uViewProj: vp, uAlfa: 0.3 }, { blend: 'alpha', depthWrite: false, cull: 'none' });
      E.draw(this.grade, this.P.grade, { uViewProj: vp, uAlfa: estado.malha.alfa ?? 0.55 }, { blend: 'alpha', depthWrite: false, cull: 'none' });
    }
    // 3. corpos opacos
    // luzes (até 4, sem custo extra): estrelas, anãs brancas/estrelas de nêutrons e, com o disco ligado, o disco de acreção
    const luzes = estado.corpos.filter((c) => c.ap.tipo === 3 || c.ap.tipo === 5).map((c) => ({ p: c.cena, cor: c.ap.cor.map((q) => q * 1.15) }));
    if (estado.disco) for (const c of estado.corpos) if (c.ap.tipo === 4) luzes.push({ p: c.cena, cor: [0.95, 0.58, 0.3] });
    const luzPos = new Float32Array(12), luzCor = new Float32Array(12);
    luzes.slice(0, 4).forEach((l, i) => { luzPos.set(l.p, 3 * i); luzCor.set(l.cor, 3 * i); });
    const nLuz = Math.min(4, luzes.length) || 1;
    // sem estrela na cena: luz-chave branca vinda do alto à esquerda da câmera
    if (!luzes.length) { luzPos.set(v3.add(cam.position, v3.add(v3.scale(direita, -40), v3.scale(cima, 25))), 0); luzCor.set([0.85, 0.85, 0.9], 0); }
    const comum = { uViewProj: vp, uCam: cam.position, uLuzPos: luzPos, uLuzCor: luzCor, uNLuz: nLuz, uExposicao: estado.exposicao ?? 1 };
    for (const c of estado.corpos) {
      E.draw(this.esfera, this.P.corpo, { ...comum, uModel: m4.compose(c.cena, c.rotacao || 0, 0, c.r), uCor: c.ap.cor, uTipo: c.ap.tipo, uSemente: c.ap.semente, uEmissivo: c.ap.emissivo, uRealce: c.selecionado ? 1 : 0, uFantasma: 0, uCorFantasma: [0, 0, 0] });
    }
    // 4. translúcidos: disco de acreção, ergosfera, fantasma, cenário
    for (const c of estado.corpos) {
      if (c.ap.tipo !== 4) continue;
      const rh = c.r, rp = 1 + Math.sqrt(1 - (c.chi || 0) ** 2); // horizonte em unidades de M
      if (estado.disco) {
        const isco = c.isco ?? 6, externo = 18;
        E.draw(this.quad, this.P.brilho, { uViewProj: vp, uCentro: c.cena, uDireita: [1, 0, 0], uCima: [0, 0, 1], uTam: rh * externo / rp, uCor: [1, 1, 1], uTipo: 2, uInterno: isco / externo, uTempo: estado.tempo, uIntens: 1.3 }, { blend: 'alpha', depthWrite: false, cull: 'none' });
      }
      if (estado.ergosfera && Math.abs(c.chi || 0) > 0.01) E.draw(this.esfera, this.P.ergosfera, { uViewProj: vp, uCentro: c.cena, uRH: rh, uChi: c.chi, uCam: cam.position }, { blend: 'alpha', depthWrite: false, cull: 'none' });
    }
    for (const s of estado.cenario || []) {
      const c = CENARIO[s.tipo];
      E.draw(this.quad, this.P.mancha, { uViewProj: vp, uCam: cam.position, uCentro: s.cena, uFundo: 0, uDireita: direita, uCima: cima, uTam: s.tam, uCor: c.cor, uCor2: c.cor2, uTipo: c.tipo, uSemente: s.semente || 1, uAlfa: 0.9 }, { blend: 'premul', depthWrite: false, cull: 'none' });
    }
    if (estado.fantasma) {
      const f = estado.fantasma, cf = f.valido ? [0.35, 0.95, 0.75] : [1.0, 0.55, 0.25];
      E.draw(this.esfera, this.P.corpo, { ...comum, uModel: m4.compose(f.cena, 0, 0, f.r), uCor: f.ap.tipo === 4 ? [0.02, 0.02, 0.03] : f.ap.cor, uTipo: f.ap.tipo, uSemente: f.ap.semente, uEmissivo: f.ap.emissivo, uRealce: 0, uFantasma: 1, uCorFantasma: cf }, { blend: 'alpha', depthWrite: false });
    }
    // 5. linhas
    this.desenharLinhas(estado.linhas || [], vp);
    // 6. brilhos somados: estrelas e anel de fótons
    for (const c of estado.corpos) {
      if (c.ap.tipo === 3 || c.ap.tipo === 5) E.draw(this.quad, this.P.brilho, { uViewProj: vp, uCentro: c.cena, uDireita: direita, uCima: cima, uTam: c.r * 3.2, uCor: c.ap.cor, uTipo: 0, uInterno: 1 / 3.2, uTempo: 0, uIntens: 0.65 }, { blend: 'add', depthWrite: false, cull: 'none' });
      if (c.ap.tipo === 4) {
        const rp = 1 + Math.sqrt(1 - (c.chi || 0) ** 2), anel = c.r * 3 * Math.sqrt(3) / rp;
        E.draw(this.quad, this.P.brilho, { uViewProj: vp, uCentro: c.cena, uDireita: direita, uCima: cima, uTam: anel * 1.15, uCor: [0.8, 0.88, 1.0], uTipo: 1, uInterno: 1 / 1.15, uTempo: 0, uIntens: 0.75 }, { blend: 'add', depthWrite: false, depthTest: false, cull: 'none' });
      }
    }
    void dir;
  }

  desenharLinhas(lista, vp) {
    let n = 0;
    for (const l of lista) n += Math.max(0, l.pontos.length - 1) + (l.fechar ? 1 : 0);
    if (!n) return;
    const pos = new Float32Array(n * 6), cor = new Float32Array(n * 8);
    let k = 0;
    for (const l of lista) {
      const P = l.pontos, m = P.length, seg = m - 1 + (l.fechar ? 1 : 0);
      for (let i = 0; i < seg; i++) {
        const a = P[i], b = P[(i + 1) % m];
        pos.set(a, 6 * k); pos.set(b, 6 * k + 3);
        const fa = l.esmaecer ? 0.15 + 0.85 * (i / seg) : 1, fb = l.esmaecer ? 0.15 + 0.85 * ((i + 1) / seg) : 1;
        cor.set([l.cor[0], l.cor[1], l.cor[2], l.cor[3] * fa], 8 * k); cor.set([l.cor[0], l.cor[1], l.cor[2], l.cor[3] * fb], 8 * k + 4);
        k++;
      }
    }
    enviar(this.E, this.linhaGeo, 'aPos', pos);
    enviar(this.E, this.linhaGeo, 'aCor', cor);
    this.E.draw(this.linhaGeo, this.P.linha, { uViewProj: vp }, { blend: 'alpha', depthWrite: false, cull: 'none', count: 2 * n });
  }

  /** Corpo sob o cursor (o mais próximo da câmera). corpos: [{ id, cena, r }]. */
  escolher(x, y, corpos) {
    const raio = this.camera.raio(this.canvas, x, y);
    let melhor = null, tMin = Infinity;
    for (const c of corpos) {
      const d = v3.len(v3.sub(c.cena, raio.origin));
      const t = raySphere(raio, c.cena, Math.max(c.r * 1.15, d * 0.014));
      if (t >= 0 && t < tMin) { tMin = t; melhor = c.id; }
    }
    return melhor;
  }

  /** Ponto da cena → pixels CSS no canvas. */
  projetar(p) {
    const q = this.camera.cam.project(p);
    return { x: (q.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (0.5 - q.y * 0.5) * this.canvas.clientHeight, visivel: !q.behind && Math.abs(q.x) < 1.2 && Math.abs(q.y) < 1.2 };
  }

  /**
   * Miniatura 3D de um corpo (data URL), desenhada com a mesma cena num alvo pequeno com fundo transparente.
   * Devolve null quando a imagem não pôde ser feita (contexto perdido, alvo incompleto, erro de GL ou resultado
   * vazio/escuro demais) — quem chama mostra então um desenho de reserva em CSS, nunca um quadrado preto.
   */
  miniatura({ ap, chi = 0, cenario = null }, tam = 112) {
    const E = this.E, gl = E.gl;
    if (gl.isContextLost()) return null;
    if (!this.alvoMini) this.alvoMini = E.target(tam, tam, { depth: true, hdr: false });
    E.bind(this.alvoMini);
    try {
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
      while (gl.getError() !== gl.NO_ERROR) { /* limpa erros anteriores */ }
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const cam = new (this.camera.cam.constructor)();
      cam.near = 0.05; cam.far = 100; cam.position = [0, 0.9, 3.4]; cam.target = [0, 0, 0]; cam.aspect = 1; cam.fov = 0.72; cam.update();
      const vp = cam.viewProj, base = { uViewProj: vp, uCam: cam.position };
      const frente = [1, 0, 0], cimaTela = [0, 0.96, -0.27];
      if (cenario) {
        const c = CENARIO[cenario];
        // no catálogo o cenário precisa aparecer inteiro: mais opaco que na cena
        E.draw(this.quad, this.P.mancha, { ...base, uCentro: [0, 0, 0], uFundo: 0, uDireita: frente, uCima: cimaTela, uTam: 1.25, uCor: c.cor, uCor2: c.cor2, uTipo: c.tipo, uSemente: 2, uAlfa: cenario === 'aglomerado' ? 3.2 : 1.6 }, { blend: 'premul', depthWrite: false, cull: 'none' });
      } else {
        const r = ap.tipo === 4 ? 0.42 : 0.82;
        if (ap.tipo === 4) E.draw(this.quad, this.P.brilho, { uViewProj: vp, uCentro: [0, 0, 0], uDireita: [1, 0, 0], uCima: [0, 0, 1], uTam: 1.25, uCor: [1, 1, 1], uTipo: 2, uInterno: 0.33, uTempo: 0, uIntens: 1.3 }, { blend: 'alpha', depthWrite: false, cull: 'none' });
        E.draw(this.esfera, this.P.corpo, { ...base, uModel: m4.compose([0, 0, 0], 0.4, 0, r), uCor: ap.cor, uTipo: ap.tipo, uSemente: ap.semente, uEmissivo: ap.emissivo, uLuzPos: new Float32Array([-6, 4, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0]), uLuzCor: new Float32Array([1.0, 0.97, 0.93, 0, 0, 0, 0, 0, 0, 0, 0, 0]), uNLuz: 1, uRealce: 0, uFantasma: 0, uCorFantasma: [0, 0, 0], uExposicao: 1 });
        if (ap.tipo === 4 && Math.abs(chi) > 0.01) E.draw(this.esfera, this.P.ergosfera, { uViewProj: vp, uCentro: [0, 0, 0], uRH: r, uChi: chi, uCam: cam.position }, { blend: 'alpha', depthWrite: false, cull: 'none' });
        // brilhos somados só na cor: o alfa do fundo transparente fica intacto (ver correção abaixo)
        gl.colorMask(true, true, true, false);
        if (ap.tipo === 3 || ap.tipo === 5) E.draw(this.quad, this.P.brilho, { uViewProj: vp, uCentro: [0, 0, 0], uDireita: frente, uCima: cimaTela, uTam: r * 1.45, uCor: ap.cor, uTipo: 0, uInterno: 1 / 1.45, uTempo: 0, uIntens: 0.6 }, { blend: 'add', depthWrite: false, cull: 'none' });
        if (ap.tipo === 4) E.draw(this.quad, this.P.brilho, { uViewProj: vp, uCentro: [0, 0, 0], uDireita: frente, uCima: cimaTela, uTam: Math.min(1.12, r * 3 * Math.sqrt(3) / (1 + Math.sqrt(1 - chi * chi)) * 1.15) /* cabe no quadro da miniatura */, uCor: [0.8, 0.88, 1.0], uTipo: 1, uInterno: 1 / 1.15, uTempo: 0, uIntens: 0.9 }, { blend: 'add', depthWrite: false, depthTest: false, cull: 'none' });
        gl.colorMask(true, true, true, true);
      }
      const px = new Uint8Array(tam * tam * 4);
      gl.readPixels(0, 0, tam, tam, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) return null;
      // O alvo guarda cor pré-multiplicada (e os brilhos, cor sem alfa). Para a imagem: alfa = max(alfa, cor)
      // e cor dividida pelo alfa — assim o halo some aos poucos em vez de virar um disco preto opaco.
      let visiveis = 0, claros = 0;
      for (let i = 0; i < px.length; i += 4) {
        const m = Math.max(px[i], px[i + 1], px[i + 2]), a = Math.max(px[i + 3], m);
        if (a > 0) { const k = 255 / a; px[i] = Math.min(255, Math.round(px[i] * k)); px[i + 1] = Math.min(255, Math.round(px[i + 1] * k)); px[i + 2] = Math.min(255, Math.round(px[i + 2] * k)); }
        px[i + 3] = a;
        if (a > 24) { visiveis++; if (m > 40) claros++; }
      }
      // imagem vazia ou toda escura = falha (o horizonte do buraco negro é escuro, mas o disco e o anel não)
      if (visiveis < tam * tam * 0.01 || claros < visiveis * 0.05) return null;
      const tela = document.createElement('canvas'); tela.width = tela.height = tam;
      const ctx = tela.getContext('2d'), img = ctx.createImageData(tam, tam);
      for (let y = 0; y < tam; y++) img.data.set(px.subarray((tam - 1 - y) * tam * 4, (tam - y) * tam * 4), y * tam * 4); // inverte na vertical
      ctx.putImageData(img, 0, 0);
      return tela.toDataURL('image/png');
    } finally {
      gl.colorMask(true, true, true, true);
      E.bind(null);
    }
  }

  dispose() { this.E.dispose(); }
}
