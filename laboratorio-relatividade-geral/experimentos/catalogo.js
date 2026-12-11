/* Diário dos BNs — catálogo dos 15 experimentos do Laboratório de Relatividade Geral (Etapa 3).
   Cada experimento tem: objetivo, modelo (com selo), "Aprenda investigando" em três etapas (Compreender,
   Experimentar, Interpretar) e três níveis (básico, intermediário, avançado), montagem do universo, controles,
   previsão (ciclo prever → observar → explicar), resultados vivos, perguntas com pista e explicação, desafio com meta
   e notas para o professor. */

import { TERRA, ORBITA_TERRA, PLANETA_COMPACTA, PRECESSAO, NEWTON_EINSTEIN, LIVRE } from './exp-espaco-tempo.js';
import { SCHWARZSCHILD, KERR, ANA_BRANCA, ESTRELA_NEUTRONS, BINARIA_BN, BINARIA_EN } from './exp-compactos.js';
import { DESVIO_LUZ, LENTE, TEMPO } from './exp-luz-tempo.js';

export const NIVEIS = Object.freeze({ basico: 'Básico', intermediario: 'Intermediário', avancado: 'Avançado' });
export const ETAPAS = Object.freeze({ compreender: 'A. Compreender', experimentar: 'B. Experimentar', interpretar: 'C. Interpretar' });

export const EXPERIMENTOS = Object.freeze([
  TERRA, ORBITA_TERRA, PLANETA_COMPACTA, SCHWARZSCHILD, KERR, ANA_BRANCA, ESTRELA_NEUTRONS, DESVIO_LUZ, LENTE, TEMPO,
  PRECESSAO, BINARIA_BN, BINARIA_EN, NEWTON_EINSTEIN, LIVRE
].sort((a, b) => a.numero - b.numero));

export const experimentoPorId = (id) => EXPERIMENTOS.find((e) => e.id === id) || null;

/** Temas na ordem em que aparecem na biblioteca. */
export function porTema() {
  const temas = new Map();
  for (const e of EXPERIMENTOS) { if (!temas.has(e.tema)) temas.set(e.tema, []); temas.get(e.tema).push(e); }
  return [...temas.entries()];
}

/** Valores iniciais dos controles de um experimento. */
export function parametrosIniciais(e) {
  return Object.fromEntries((e.controles || []).map((c) => [c.id, c.valor]));
}

/** Confere se um experimento tem tudo o que a interface e o roteiro pedagógico precisam. Devolve a lista de problemas. */
export function problemasDoExperimento(e) {
  const p = [];
  for (const k of ['id', 'numero', 'titulo', 'resumo', 'objetivo', 'tema', 'tempo', 'professor']) if (!e[k]) p.push(`falta ${k}`);
  if (!/^[a-z0-9-]+$/.test(e.id || '')) p.push('id inválido');
  if (!e.modelo?.selo || !e.modelo?.texto) p.push('falta o modelo');
  for (const n of Object.keys(NIVEIS)) {
    if (!(e.compreender?.[n]?.length >= 2)) p.push(`compreender.${n} curto`);
    if (!(e.tarefas?.[n]?.length >= 2)) p.push(`tarefas.${n} curtas`);
    if (!(e.perguntas?.[n]?.length >= 1)) p.push(`perguntas.${n} vazias`);
    for (const q of e.perguntas?.[n] || []) if (!q.pergunta || !q.pista || !q.resposta) p.push(`pergunta incompleta em ${n}`);
  }
  const pv = e.previsao;
  if (!pv?.pergunta || !(pv.opcoes?.length >= 2) || !(pv.certa >= 0 && pv.certa < pv.opcoes.length) || !pv.explicacao) p.push('previsão incompleta');
  if (!e.desafio?.texto || !e.desafio?.meta || typeof e.desafio?.conferir !== 'function') p.push('desafio incompleto');
  if (typeof e.montar !== 'function' || typeof e.resultados !== 'function') p.push('falta montar/resultados');
  for (const c of e.controles || []) {
    if (!c.id || !c.rotulo || !['range', 'select'].includes(c.tipo)) p.push(`controle inválido ${c.id}`);
    if (c.tipo === 'range' && !(c.min < c.max && c.valor >= c.min && c.valor <= c.max)) p.push(`faixa inválida em ${c.id}`);
  }
  return p;
}
