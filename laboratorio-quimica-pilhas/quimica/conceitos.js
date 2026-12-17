/* Diário dos BNs — Laboratório de Pilhas: guia de conceitos (puro, sem DOM).
   As 9 lições pedidas, cada uma com um exemplo tirado da pilha que está montada na bancada e uma ação que mostra
   o conceito no laboratório ({ peca } abre a ficha da peça; { graf } escolhe o gráfico; { modo } troca a visão). */
import { METAIS, PONTES } from './dados.js?v=pilhas-20261217-4';
import { fmt, fmtC } from './pilha.js?v=pilhas-20261217-4';
import { fmtV } from './textos.js?v=pilhas-20261217-4';

const par = (x) => (x < 0 ? `(${fmtV(x).replace(' V', '')})` : fmtV(x).replace(' V', ''));
const nome = (p, k) => METAIS[p.entrada[`e${k}`].metal].nome.toLowerCase();

export const CONCEITOS = [
  { id: 'pilha', titulo: 'O que é uma pilha eletroquímica', acao: { peca: 'resumo' },
    texto: ['Uma pilha (célula galvânica) transforma a energia de uma reação de oxirredução espontânea em energia elétrica.', 'O segredo é separar as duas metades da reação: a oxidação acontece num eletrodo e a redução no outro, e os elétrons são obrigados a passar por um fio para ir de um lado ao outro. Essa corrente pode acender uma lâmpada ou ser medida por um voltímetro.'] },
  { id: 'anodo', titulo: 'Como identificar o ânodo', acao: { peca: 'anodo' },
    texto: ['O ânodo é o eletrodo onde acontece a oxidação. Numa pilha, é o polo negativo: é dele que os elétrons saem para o fio.', 'Para descobrir qual é, compare os potenciais de redução: o metal com o MENOR potencial tem mais tendência a perder elétrons e vira o ânodo.'] },
  { id: 'catodo', titulo: 'Como identificar o cátodo', acao: { peca: 'catodo' },
    texto: ['O cátodo é o eletrodo onde acontece a redução. Numa pilha, é o polo positivo: os elétrons chegam a ele pelo fio.', 'É o par com o MAIOR potencial de redução: seus íons têm mais tendência a receber elétrons e se depositar como metal.'] },
  { id: 'oxidacao', titulo: 'O que é oxidação', acao: { peca: 'anodo' },
    texto: ['Oxidar é perder elétrons: o número de oxidação aumenta.', 'Na pilha, átomos do metal do ânodo deixam a rede metálica, perdem elétrons e entram na solução como íons. A chapa perde massa.'] },
  { id: 'reducao', titulo: 'O que é redução', acao: { peca: 'catodo' },
    texto: ['Reduzir é ganhar elétrons: o número de oxidação diminui.', 'Na pilha, íons da solução do cátodo recebem os elétrons que chegam pelo fio e se depositam como metal. A chapa ganha massa e a solução perde íons.', 'Oxidação e redução sempre acontecem juntas: o número de elétrons perdidos é igual ao de elétrons ganhos.'] },
  { id: 'ponte', titulo: 'Para que serve a ponte salina', acao: { peca: 'ponte' },
    texto: ['Sem a ponte, a solução do ânodo ficaria com excesso de cargas positivas e a do cátodo com falta delas, e a reação pararia em instantes.', 'A ponte contém um sal que não reage com as soluções. Seus ânions migram para o lado do ânodo e seus cátions para o lado do cátodo, mantendo as duas soluções neutras e fechando o circuito por dentro. Pela ponte passam íons, nunca elétrons.'] },
  { id: 'ddp', titulo: 'Como calcular a diferença de potencial', acao: { peca: 'voltimetro' },
    texto: ['Em condições-padrão (25 °C e soluções a 1 mol/L), use os potenciais-padrão de redução: E°pilha = E°cátodo − E°ânodo.', 'Não multiplique E° pelos coeficientes da equação balanceada: o potencial não depende da quantidade de substância. Se E° der positivo, a reação é espontânea no sentido escrito.'] },
  { id: 'voltimetro', titulo: 'Como interpretar o voltímetro', acao: { peca: 'voltimetro' },
    texto: ['O voltímetro mede a diferença de potencial entre o borne V (vermelho) e o borne COM (preto): leitura = E(V) − E(COM).', 'Leitura positiva: o polo positivo (cátodo) está no fio vermelho. Leitura negativa: os fios estão ao contrário do que a pilha pede. Um voltímetro ideal quase não deixa passar corrente, então mede a força eletromotriz da pilha.'] },
  { id: 'nernst', titulo: 'Como usar a equação de Nernst', acao: { graf: 'c2' },
    texto: ['Fora das condições-padrão, o potencial muda com as concentrações e a temperatura: E = E° − (RT/nF)·ln Q, com R = 8,314 J/(mol·K), F = 96 485 C/mol e T em kelvin.', 'Q é o quociente da reação: concentração dos íons formados (lado do ânodo) dividida pela dos íons consumidos (lado do cátodo), com os expoentes do balanceamento. A 25 °C, cada fator 10 em Q muda E em 0,0592/n V.'] }
];

/** licao(id, pilha) → { ...conceito, exemplo } com os números da montagem atual */
export function licao(id, p) {
  const c = CONCEITOS.find((x) => x.id === id);
  const sem = !p.anodo;
  let exemplo = '';
  const A = p.anodo, C = p.catodo;
  switch (id) {
    case 'pilha': exemplo = sem ? 'Na sua bancada agora as duas meias-células são iguais: não há reação global nem tensão.' : `Na sua bancada: ${p.global}, com ${fmtV(p.E, 3)} calculados.`; break;
    case 'anodo': exemplo = sem ? 'Na sua bancada não há ânodo: os dois potenciais são iguais.' : `Na sua bancada, o ânodo é o ${nome(p, A)} (eletrodo ${A}): E° = ${fmtV(METAIS[p.entrada[`e${A}`].metal].E0)}, o menor dos dois.`; break;
    case 'catodo': exemplo = sem ? 'Na sua bancada não há cátodo: os dois potenciais são iguais.' : `Na sua bancada, o cátodo é o ${nome(p, C)} (eletrodo ${C}): E° = ${fmtV(METAIS[p.entrada[`e${C}`].metal].E0)}, o maior dos dois.`; break;
    case 'oxidacao': exemplo = sem ? 'Sem diferença de potencial não há oxidação líquida.' : `Na sua bancada: ${p.semi.oxidacao}`; break;
    case 'reducao': exemplo = sem ? 'Sem diferença de potencial não há redução líquida.' : `Na sua bancada: ${p.semi.reducao}`; break;
    case 'ponte': { const P = PONTES[p.entrada.ponte]; exemplo = `Na sua bancada, a ponte é de ${P.formula} (${P.nome}): ${P.ions.map((i) => i.formula).join(' e ')}.${p.confiavel ? '' : ' Atenção: ela forma precipitado com uma das soluções.'}`; break; }
    case 'ddp': exemplo = sem ? 'Na sua bancada: E°pilha = 0 V (os dois eletrodos são do mesmo metal ou têm o mesmo potencial).' : `Na sua bancada: E°pilha = ${par(METAIS[p.entrada[`e${C}`].metal].E0)} − ${par(METAIS[p.entrada[`e${A}`].metal].E0)} = ${fmtV(p.E0)}`; break;
    case 'voltimetro': exemplo = `Na sua bancada o voltímetro marca ${fmtV(p.leituraV, 3)}${p.leituraV < 0 ? ': o polo positivo está no fio preto.' : p.leituraV > 0 ? ': o polo positivo está no fio vermelho.' : '.'}`; break;
    case 'nernst': exemplo = sem ? 'Na sua bancada não há reação; mude uma concentração para ver uma pilha de concentração.' : `Na sua bancada: n = ${p.n}, [${p.sais[A].cation.formula}] = ${fmtC(p.entrada[`e${A}`].c)} mol/L e [${p.sais[C].cation.formula}] = ${fmtC(p.entrada[`e${C}`].c)} mol/L a ${fmt(p.T, 0)} °C, então E = ${fmtV(p.E, 3)} (E° = ${fmtV(p.E0)}).`; break;
    default: break;
  }
  return { ...c, exemplo };
}
