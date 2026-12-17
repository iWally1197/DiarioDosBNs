/* Diário dos BNs — Laboratório de Pilhas: desafios experimentais (puro, sem DOM).
   Cada desafio é conferido pelo estado real do laboratório: ctx = { res (pilha da bancada), st (simulação),
   diag (montagem livre), comp (comparação) }. Nada é marcado como feito sem a montagem correspondente. */
import { METAIS } from './dados.js?v=pilhas-20261217-4';
import { fmtV } from './textos.js?v=pilhas-20261217-4';

export const DESAFIOS = [
  { id: 'e0-1v', titulo: 'Monte uma pilha com potencial-padrão superior a 1,0 V.', modo: 'bancada', dica: 'Escolha dois metais distantes na série de potenciais (os valores aparecem nos botões dos metais).' },
  { id: 'maior-e0', titulo: 'Descubra qual combinação entre os metais disponíveis apresenta maior potencial-padrão.', modo: 'bancada', dica: 'O maior E°pilha vem do par com o menor E° de um lado e o maior E° do outro. Olhe os extremos da lista.' },
  { id: 'qual-anodo', titulo: 'Identifique qual eletrodo funciona como ânodo.', modo: 'bancada', pergunta: true, dica: 'Compare os potenciais de redução dos dois metais nas condições da bancada.' },
  { id: 'leitura-negativa', titulo: 'Faça o voltímetro mostrar uma leitura negativa e descubra por quê.', modo: 'bancada', dica: 'Coloque no eletrodo 1 (fio preto, COM) o metal de maior potencial.' },
  { id: 'concentracao', titulo: 'Monte uma pilha com dois eletrodos do mesmo metal que marque mais de 0,05 V.', modo: 'bancada', dica: 'Com o mesmo metal, só a diferença de concentração gera tensão (pilha de concentração).' },
  { id: 'ponte-errada', titulo: 'Mostre por que a ponte de KCl não serve para uma solução de íons prata.', modo: 'bancada', dica: 'Use prata num dos eletrodos e escolha a ponte de cloreto de potássio.' },
  { id: 'descarregar', titulo: 'Descarregue uma pilha até o íon do cátodo acabar.', modo: 'bancada', dica: 'Use pouca concentração no cátodo, feche o interruptor e inicie a simulação numa velocidade alta.' },
  { id: 'montagem-livre', titulo: 'Na Montagem livre, monte uma pilha correta do zero.', modo: 'livre', dica: 'Cada eletrodo no seu béquer, com um sal do próprio metal, ponte salina, voltímetro e os dois fios.' }
];

const CHECAR = {
  'e0-1v': ({ res }) => !!res?.anodo && res.E0 > 1.0,
  'maior-e0': ({ res }) => !!res && [res.entrada.e1.metal, res.entrada.e2.metal].sort().join() === 'Ag,Mg',
  'qual-anodo': () => false,           // conferido pela resposta (responderAnodo)
  'leitura-negativa': ({ res, st }) => (st?.leitura ?? res?.leituraV ?? 0) < 0,
  concentracao: ({ res }) => !!res?.concentracao && res.E > 0.05,
  'ponte-errada': ({ res }) => !!res && res.entrada.ponte === 'KCl' && [res.entrada.e1.metal, res.entrada.e2.metal].includes('Ag') && !res.confiavel,
  descarregar: ({ st }) => st?.fim?.motivo === 'cation-catodo',
  'montagem-livre': ({ diag }) => diag?.estado === 'pilha'
};

export function verificar(id, ctx) {
  const d = DESAFIOS.find((x) => x.id === id);
  const feito = !!CHECAR[id]?.(ctx);
  return { feito, dica: feito ? null : d.dica };
}

/** pergunta do ânodo: escolha 1 ou 2 para a pilha da bancada */
export function responderAnodo(p, escolha) {
  if (!p.anodo) return { certo: false, explicacao: 'Nesta montagem não há ânodo: os dois potenciais são iguais. Troque um dos metais e tente de novo.' };
  const A = p.anodo, M = METAIS[p.entrada[`e${A}`].metal], O = METAIS[p.entrada[`e${3 - A}`].metal];
  const certo = escolha === A;
  const explicacao = certo
    ? `Isso: o ${M.nome.toLowerCase()} (eletrodo ${A}) tem o menor potencial de redução (${fmtV(p[`E${A}`], 3)} contra ${fmtV(p[`E${3 - A}`], 3)}), então se oxida e é o ânodo, o polo negativo.`
    : `Ainda não: o ânodo é o eletrodo de menor potencial de redução. Aqui é o ${M.nome.toLowerCase()} (${fmtV(p[`E${A}`], 3)}), não o ${O.nome.toLowerCase()} (${fmtV(p[`E${3 - A}`], 3)}).`;
  return { certo, explicacao };
}
