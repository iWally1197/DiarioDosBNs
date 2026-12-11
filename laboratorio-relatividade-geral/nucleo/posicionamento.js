/* Diário dos BNs — posicionamento: do cursor 2D a um ponto válido do espaço 3D.

   O raio sai da câmera pelo cursor (Camera.ray) e encontra o PLANO DE CONSTRUÇÃO: o plano horizontal y = altura
   (em unidades de cena). No modo plano a altura é 0 (o plano do equador); no modo 3D o estudante escolhe a altura,
   ou digita as coordenadas. Como o ponto vem da interseção raio × plano, ele não depende da distância da câmera:
   aproximar ou afastar não desloca o objeto.
   Nada aqui altera o mundo físico: só calcula onde o objeto FICARIA e se esse lugar é válido. */

import { METADE, ALTURA_MAX } from './escala.js';
import { raioContato } from '../fisica/mundo.js';

/** Interseção do raio com o plano y = altura. null se o raio não chega ao plano. */
export function intersecaoPlano(raio, altura = 0) {
  const dy = raio.dir[1];
  if (Math.abs(dy) < 1e-9) return null;
  const t = (altura - raio.origin[1]) / dy;
  if (!(t > 0)) return null;
  return [raio.origin[0] + t * raio.dir[0], altura, raio.origin[2] + t * raio.dir[2]];
}

/**
 * Avalia um ponto de cena para o corpo `corpo` ({ m, R, classe, chi }).
 * outros: corpos ativos do mundo (física). Devolve { valido, motivo, cena, fisica, conflito }.
 */
export function avaliarPonto(pontoCena, corpo, outros, escala) {
  const res = { valido: false, motivo: '', cena: pontoCena, fisica: pontoCena && escala.fisica(pontoCena), conflito: null };
  if (!pontoCena) { res.motivo = 'O cursor não aponta para o plano de construção. Incline a câmera ou use o modo 3D.'; return res; }
  if (Math.abs(pontoCena[0]) > METADE || Math.abs(pontoCena[2]) > METADE) { res.motivo = 'Fora dos limites da região. Aproxime o objeto da malha ou escolha uma região maior.'; return res; }
  if (Math.abs(pontoCena[1]) > ALTURA_MAX) { res.motivo = 'Altura fora dos limites da região.'; return res; }
  const rc = raioContato(corpo);
  for (const o of outros) {
    const d = Math.hypot(...res.fisica.map((q, i) => q - o.x[i]));
    if (d < rc + raioContato(o)) { res.motivo = `Sobreposto a ${o.nome ?? 'outro corpo'}: os dois se tocariam.`; res.conflito = o.id; return res; }
  }
  res.valido = true;
  return res;
}

/** Posicionamento a partir do raio do cursor. */
export function posicionarPorRaio(raio, corpo, outros, escala, altura = 0) {
  return avaliarPonto(intersecaoPlano(raio, altura), corpo, outros, escala);
}

/** Posicionamento por coordenadas numéricas (física, em metros). */
export function posicionarPorCoordenadas(fisica, corpo, outros, escala) {
  if (!(Array.isArray(fisica) && fisica.length === 3 && fisica.every(Number.isFinite))) {
    return { valido: false, motivo: 'Digite as três coordenadas.', cena: null, fisica: null, conflito: null };
  }
  return avaliarPonto(escala.cena(fisica), corpo, outros, escala);
}
