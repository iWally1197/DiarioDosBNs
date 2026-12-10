/* Diário dos BNs — qualidade gráfica compartilhada pelos laboratórios 3D.
   Define só os NÍVEIS (Alto, Médio, Baixo) e quando trocar de nível.
   Cada laboratório traduz o nível para os próprios parâmetros (resolução, partículas, efeitos):
   a precisão científica dos modelos nunca depende do nível. */

export const NIVEIS = ['alto', 'medio', 'baixo'];
export const ROTULOS = { auto: 'Automática', alto: 'Alto', medio: 'Médio', baixo: 'Baixo' };
// nomes usados antes desta etapa, ainda gravados no navegador de quem já visitou
const ANTIGOS = { alta: 'alto', equilibrada: 'medio', leve: 'baixo' };

/** Converte qualquer valor salvo para 'auto' | 'alto' | 'medio' | 'baixo'. */
export function normalizar(valor) {
  const v = String(valor ?? '').toLowerCase();
  if (v === 'auto' || NIVEIS.includes(v)) return v;
  return ANTIGOS[v] || 'auto';
}

/** Nome da placa de vídeo, quando o navegador informa. */
export function nomeGpu() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const nome = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return String(nome || '');
  } catch { return ''; }
}

/** Nível de partida no modo automático. Conservador: começa baixo e sobe se houver folga. */
export function nivelInicial(gpu = nomeGpu()) {
  const movel = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  if (movel || /swiftshader|llvmpipe|software|mali|adreno|powervr|intel.*(uhd|hd) graphics/i.test(gpu)) return 'baixo';
  if (/intel|iris|apple|radeon\(tm\) graphics|vega/i.test(gpu)) return 'medio';
  if (/nvidia|geforce|rtx|gtx|radeon rx|quadro/i.test(gpu)) return 'alto';
  return (navigator.hardwareConcurrency || 4) > 8 ? 'medio' : 'baixo';
}

export const abaixo = (n) => NIVEIS[Math.min(NIVEIS.length - 1, NIVEIS.indexOf(n) + 1)];
export const acima = (n) => NIVEIS[Math.max(0, NIVEIS.indexOf(n) - 1)];

/** Percentil p (0..1) de uma lista de números. */
export function percentil(lista, p) {
  if (!lista.length) return 0;
  const o = [...lista].sort((a, b) => a - b);
  return o[Math.min(o.length - 1, Math.floor(o.length * p))];
}

/**
 * Decide quando o laboratório deve aliviar ou caprichar, olhando o p95 do custo dos quadros.
 * O custo vem do ciclo (ciclo.js), já sem o efeito do limite de 30 FPS.
 * Devolve 'baixar', 'subir' ou null a cada quadro registrado.
 */
export class Adaptador {
  constructor({ janela = 90, janelaMs = 2000, minimo = 15, baixarAcimaMs = 40, subirAbaixoMs = 20, intervaloMs = 2500, subirDepoisMs = 8000 } = {}) {
    Object.assign(this, { janela, janelaMs, minimo, baixarAcimaMs, subirAbaixoMs, intervaloMs, subirDepoisMs });
    this.custos = []; this.inicio = null; this.ultimaMudanca = 0; this.ultimaBaixa = -Infinity; this.p95 = 0;
  }
  registrar(custoMs, agora = performance.now()) {
    if (this.inicio === null) this.inicio = agora;
    this.custos.push(custoMs);
    // fecha a janela com 90 quadros ou 2 s (num aparelho lento 90 quadros demorariam demais)
    const cheia = this.custos.length >= this.janela || (agora - this.inicio >= this.janelaMs && this.custos.length >= this.minimo);
    if (!cheia) return null;
    this.inicio = null;
    this.p95 = percentil(this.custos, 0.95);
    this.custos = [];
    if (agora - this.ultimaMudanca < this.intervaloMs) return null;
    if (this.p95 > this.baixarAcimaMs) { this.ultimaMudanca = this.ultimaBaixa = agora; return 'baixar'; }
    // depois de uma baixa, espera mais antes de tentar subir: evita ficar oscilando
    if (this.p95 < this.subirAbaixoMs && agora - this.ultimaBaixa > this.subirDepoisMs) { this.ultimaMudanca = agora; return 'subir'; }
    return null;
  }
  reiniciar() { this.custos = []; this.inicio = null; }
}
