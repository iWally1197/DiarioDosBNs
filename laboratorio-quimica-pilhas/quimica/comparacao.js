/* Diário dos BNs — Laboratório de Pilhas: modo comparação (puro, sem desenho).
   De 2 a 4 montagens com a mesma ponte salina e a mesma temperatura; cada uma tem o metal e a concentração do
   cátion de cada eletrodo (solução com o ânion padrão do metal). Tudo calculado por analisarPilha. */
import { METAIS } from './dados.js?v=pilhas-20261217-4';
import { analisarPilha, fmt } from './pilha.js?v=pilhas-20261217-4';

export const LETRAS = ['A', 'B', 'C', 'D'];

export function compararPilhas(celulas, { ponte = 'KNO3', T = 25 } = {}) {
  if (!Array.isArray(celulas) || celulas.length < 2 || celulas.length > 4) throw new Error('A comparação aceita de 2 a 4 montagens.');
  const linhas = celulas.map((c, i) => ({
    letra: LETRAS[i],
    pilha: analisarPilha({
      e1: { metal: c.e1.metal, anion: METAIS[c.e1.metal]?.solucao.padrao, c: c.e1.c ?? 1 },
      e2: { metal: c.e2.metal, anion: METAIS[c.e2.metal]?.solucao.padrao, c: c.e2.c ?? 1 },
      ponte, T
    })
  }));
  const ord = [...linhas].sort((a, b) => b.pilha.E - a.pilha.E);
  const maior = ord[0], menor = ord[ord.length - 1];
  const diferencas = [];
  if (maior.pilha.E - menor.pilha.E < 5e-4) diferencas.push('Todas as montagens têm a mesma tensão nestas condições.');
  else {
    diferencas.push(`${maior.letra} tem a maior tensão: ${fmt(maior.pilha.E, 2)} V.`);
    for (const l of ord.slice(1)) diferencas.push(`${maior.letra} tem ${fmt(maior.pilha.E - l.pilha.E, 2)} V a mais que ${l.letra}.`);
    // por que: o par com metais mais distantes na série eletroquímica dá a maior tensão
    const dist = (l) => (l.pilha.anodo ? Math.abs(METAIS[l.pilha.entrada.e1.metal].E0 - METAIS[l.pilha.entrada.e2.metal].E0) : 0);
    diferencas.push(`Quanto mais distantes os dois metais na série de potenciais (${maior.letra}: ${fmt(dist(maior), 2)} V de distância entre os E°), maior a tensão em condições-padrão.`);
  }
  return { linhas, maior: maior.letra, menor: menor.letra, diferencas };
}
