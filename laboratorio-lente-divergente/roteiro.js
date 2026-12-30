/* Diário dos BNs — lente divergente: textos de contexto, modo guiado e desafios (sem DOM, testado em roteiro.test.mjs).
   Nenhum número é digitado à mão nos textos de resultado: tudo vem de resolver(). */
import { resolver, pParaImagem } from './optica.js?v=lente-20261229-1';
import { cm, num } from './formato.js?v=lente-20261229-1';

/* ---------- explicações curtas que acompanham a ação do estudante ---------- */
export function contexto(tipo, r, antes = r) {
  const perto = r.p > antes.p ? 'afastou' : 'aproximou';
  switch (tipo) {
    case 'p': return `Você ${perto} o objeto. A imagem foi ${r.p > antes.p ? 'em direção a F′ e diminuiu' : 'em direção à lente e aumentou'}, mas nunca passa de F′ (${cm(Math.abs(r.f))} da lente).`;
    case 'f': return Math.abs(r.f) < Math.abs(antes.f)
      ? 'Módulo de f menor: a lente abre mais os raios. A imagem fica menor e mais perto da lente.'
      : 'Módulo de f maior: a lente abre menos os raios. A imagem cresce e se afasta da lente, mas continua menor que o objeto.';
    case 'o': return `Objeto e imagem mudam na mesma proporção: a ampliação continua ${num(r.A, 2)}, porque A depende só de p e f.`;
    case 'b': return Math.abs(r.objeto.y) < 0.3 ? 'A ponta está sobre o eixo: os três raios coincidem com ele. Suba ou desça o objeto para separá-los.' : 'Fora do eixo, cada ponto do objeto tem a mesma ampliação: a imagem acompanha, em escala reduzida.';
    case 'medir': return 'Arraste de um ponto a outro para medir. As pontas grudam no objeto, na imagem, na lente e nos focos.';
    case 'marcador': return 'Clique na bancada para marcar uma posição. Arraste o marcador para mudá-lo de lugar.';
    case 'zoom': return 'Clique para aproximar. Com Shift, clique para afastar.';
    case 'objeto': return 'Arraste para os lados em qualquer lugar da bancada para mover o objeto; pela ponta, muda também a altura.';
    case 'lente': return 'Arraste para os lados para mover a lente. O objeto fica parado e a distância p muda.';
    case 'prolong': return 'Os tracejados não são luz. São a continuação, para trás, dos raios que saem da lente. O cruzamento deles marca a imagem virtual.';
    case 'comparar': return `A imagem tem ${num(r.A * 100, 0)}% da altura do objeto, está em pé e do mesmo lado da lente que ele.`;
    case 'xL': return 'A lente mudou de lugar e o objeto ficou parado: o que conta é a distância p entre eles.';
    case 'regua': return 'Arraste na bancada para esticar a régua, ou mova as pontas. Elas grudam no objeto, na imagem, na lente e nos focos.';
    default: return 'Arraste a ponta da seta “Objeto” para mudar a altura e a distância. Arraste F ou F′ para mudar a lente.';
  }
}
/** Frase sobre a imagem, para o quadro de resultados. */
export const explicarImagem = (r) => `Os raios saem da lente se afastando e não se cruzam de verdade. Quem olha pela lente vê a luz como se viesse de um ponto a ${cm(Math.abs(r.pl))} dela: ali está a imagem. Por isso ela não aparece numa tela.`;

/* ---------- modo guiado: prever, observar, explicar; uma variável livre por etapa ---------- */
const todos = { r1: true, r2: true, r3: true, prolong: true, imagem: true, focos: true };
export const ETAPAS = Object.freeze([
  { id: 'paralelo', titulo: 'O raio paralelo', livre: ['o'], inicio: { f: -20, p: 40, o: 12 }, ver: { r1: true, r2: false, r3: false, prolong: false, imagem: false, focos: true },
    texto: 'Este raio chega paralelo ao eixo e sai da lente subindo.',
    previsao: { pergunta: 'Se você continuar o raio que saiu para trás, em linha reta, por onde ele passa?', opcoes: ['Pelo foco F′, do lado do objeto', 'Pelo centro óptico O', 'Pelo foco F, do outro lado'], certa: 0 },
    tarefa: 'Ligue “Prolongamentos” e mude a altura do objeto para conferir.', feito: (s) => s.ver.prolong && Math.abs(s.o - s.inicio.o) >= 2,
    explica: () => 'Qualquer raio paralelo ao eixo sai como se viesse de F′. É isso que define o foco de uma lente divergente: por isso ele é virtual.' },
  { id: 'cruzamento', titulo: 'Onde os raios parecem se encontrar', livre: [], inicio: { f: -20, p: 40, o: 12 }, ver: { r1: true, r2: false, r3: false, prolong: true, imagem: false, focos: true },
    texto: 'Um raio só não localiza a imagem. É preciso pelo menos dois que saiam do mesmo ponto do objeto.',
    previsao: { pergunta: 'Depois da lente, os raios que saem da ponta do objeto vão se cruzar?', opcoes: ['Sim, do outro lado da lente', 'Não: eles se afastam cada vez mais'], certa: 1 },
    tarefa: 'Ligue o raio 2, o raio 3 e a imagem virtual.', feito: (s) => s.ver.r2 && s.ver.r3 && s.ver.imagem,
    explica: (r) => `Os três raios se afastam, mas os prolongamentos se cruzam num só ponto, a ${cm(Math.abs(r.pl))} da lente. É a ponta da imagem virtual.` },
  { id: 'distancia', titulo: 'Afaste o objeto', livre: ['p'], inicio: { f: -20, p: 20, o: 12 }, ver: todos,
    texto: 'Agora só a distância do objeto pode mudar.',
    previsao: { pergunta: 'Ao levar o objeto de 20 cm para 80 cm da lente, a imagem…', opcoes: ['também vai para longe, na mesma proporção', 'chega perto de F′ e diminui', 'vira de cabeça para baixo'], certa: 1 },
    tarefa: 'Arraste o objeto até p = 80 cm ou mais.', feito: (s) => s.p >= 80,
    explica: (r) => `O objeto está a ${cm(r.p)}, e a imagem a só ${cm(Math.abs(r.pl))}. Com o objeto muito longe, a imagem encosta em F′ (${cm(Math.abs(r.f))}) sem ultrapassá-lo.` },
  { id: 'focal', titulo: 'Troque a lente', livre: ['f'], inicio: { f: -15, p: 40, o: 12 }, ver: todos,
    texto: 'Agora só a distância focal pode mudar.',
    previsao: { pergunta: 'Com |f| maior, a lente abre menos os raios. A imagem vai…', opcoes: ['aumentar', 'diminuir', 'ficar igual'], certa: 0 },
    tarefa: 'Arraste F′ (ou o controle) até f = −45 cm ou mais afastado.', feito: (s) => s.f <= -45,
    explica: (r) => `Com f = ${cm(r.f)}, a ampliação é ${num(r.A, 2)}. Quanto mais fraca a lente, mais a imagem se parece com o objeto.` },
  { id: 'altura', titulo: 'Mude a altura', livre: ['o'], inicio: { f: -20, p: 30, o: 8 }, ver: todos,
    texto: 'Lente e distância estão travadas. Só a altura do objeto muda.',
    previsao: { pergunta: 'Se a altura do objeto dobrar, a ampliação A…', opcoes: ['também dobra', 'cai pela metade', 'não muda'], certa: 2 },
    tarefa: 'Leve a altura do objeto de 8 cm para 16 cm.', feito: (s) => Math.abs(s.o - 16) <= 0.25,
    explica: (r) => `A imagem também dobrou (agora ${cm(r.i)}), então a razão A = i/o continua ${num(r.A, 2)}.` },
  { id: 'sempre', titulo: 'Tente escapar da regra', livre: ['p', 'f', 'o'], inicio: { f: -20, p: 40, o: 12 }, ver: todos,
    texto: 'Tudo está livre. Procure uma imagem invertida, ampliada ou do outro lado da lente.',
    previsao: { pergunta: 'Com um objeto real, você vai conseguir?', opcoes: ['Sim, com o objeto bem perto da lente', 'Sim, com o objeto entre F′ e a lente', 'Não, em nenhuma posição'], certa: 2 },
    tarefa: 'Experimente pelo menos p = 5 cm ou menos.', feito: (s) => s.p <= 5,
    explica: (r) => `Nem a ${cm(r.p)} da lente: A = ${num(r.A, 2)}, menor que 1. Com objeto real, A = |f|/(p + |f|) está sempre entre 0 e 1: imagem virtual, direita e menor.` }
]);

/* ---------- desafios: o resultado calculado fica escondido até o estudante conferir ---------- */
const perto = (a, b, tol) => Math.abs(a - b) <= tol;
const sentido = (v, alvo, maior, menor) => (v > alvo ? maior : menor);
export const LENTES_MISTERIO = Object.freeze([-12, -16, -24, -28, -36]);
export const DESAFIOS = Object.freeze([
  { id: 'metade', titulo: 'Metade do tamanho', livre: ['p'], inicio: { f: -20, p: 60, o: 12 },
    pede: 'A lente tem f = −20 cm. Onde pôr o objeto para a imagem ter metade da altura dele?',
    conferir: (r) => (perto(r.A, 0.5, 0.006) ? { ok: true } : { ok: false, dica: sentido(r.A, 0.5, 'A imagem ainda está maior que a metade.', 'A imagem ainda está menor que a metade.') }),
    pista: 'Escreva A = −p′/p com p′ tirado da equação de Gauss. Quanto precisa valer p/|f|?',
    explica: (r) => `Com p = |f| = ${cm(r.p)}, p′ = ${cm(r.pl)} e A = ${num(r.A, 2)}.`, solucao: { p: 20 } },
  { id: 'doze', titulo: 'Imagem a 12 cm da lente', livre: ['p'], inicio: { f: -20, p: 90, o: 10 },
    pede: 'Com f = −20 cm, forme a imagem a 12 cm da lente (p′ = −12 cm).',
    conferir: (r) => (perto(r.pl, -12, 0.1) ? { ok: true } : { ok: false, dica: sentido(Math.abs(r.pl), 12, 'A imagem está longe demais da lente.', 'A imagem está perto demais da lente.') }),
    pista: 'Calcule 1/p = 1/f − 1/p′, com os sinais de f e p′.',
    explica: (r) => `1/p = 1/(−20) − 1/(−12), então p = ${cm(pParaImagem(-20, -12))}. A ampliação é ${num(r.A, 2)}.`, solucao: { p: 30 } },
  { id: 'lente', titulo: 'Escolha a lente', livre: ['f'], inicio: { f: -40, p: 60, o: 15 },
    pede: 'O objeto tem 15 cm e está a 60 cm. Que distância focal dá uma imagem de 3 cm?',
    conferir: (r) => (perto(r.i, 3, 0.06) ? { ok: true } : { ok: false, dica: sentido(r.i, 3, 'A imagem está alta demais.', 'A imagem está baixa demais.') }),
    pista: 'Primeiro ache A = i/o. Depois p′ = −A·p. Por fim, f pela equação de Gauss.',
    explica: (r) => `A = 3/15 = 0,20, p′ = −12 cm e 1/f = 1/60 − 1/12, então f = ${cm(r.f)}.`, solucao: { f: -15 } },
  { id: 'dobro', titulo: 'Dobre a imagem sem movê-la', livre: ['p', 'f', 'o'], inicio: { f: -15, p: 30, o: 8 },
    pede: 'Faça a imagem ficar duas vezes mais alta, sem mudar a posição dela.',
    conferir: (r, ini) => { const a = resolver({ ...ini }), lugar = perto(r.pl, a.pl, 0.1), alt = perto(r.i, 2 * a.i, 0.06); return lugar && alt ? { ok: true } : { ok: false, dica: lugar ? 'A posição está certa, mas a altura não é o dobro da inicial.' : 'A imagem saiu do lugar em que estava no começo.' }; },
    pista: 'Quais grandezas aparecem na equação de Gauss? Qual ficou de fora?',
    explica: (r) => `A posição da imagem depende só de f e p. Dobrar o objeto (agora ${cm(r.o)}) dobra a imagem (${cm(r.i)}) no mesmo lugar.`, solucao: { o: 16 } },
  { id: 'misterio', titulo: 'A lente sem etiqueta', livre: ['p', 'o'], inicio: { f: null, p: 40, o: 12 }, misterio: true, regua: true,
    pede: 'A distância focal desta lente está escondida. Use a régua e os raios para descobri-la.', rotuloResposta: 'Distância focal (cm)',
    conferir: (r, ini, resposta) => (!Number.isFinite(resposta) ? { ok: false, dica: 'Digite um número, por exemplo −18,5.' }
      : resposta > 0 ? { ok: false, dica: 'Confira o sinal de f numa lente divergente.' }
        : Math.abs(resposta - r.f) <= 0.04 * Math.abs(r.f) ? { ok: true } : { ok: false, dica: sentido(Math.abs(resposta), Math.abs(r.f), 'O módulo de f é menor que isso.', 'O módulo de f é maior que isso.') }),
    pista: 'Meça p e p′ e use a equação de Gauss. Ou siga o prolongamento do raio 1 até o eixo.',
    explica: (r) => `f = ${cm(r.f)}. Com p = ${cm(r.p)} e p′ = ${cm(r.pl)}, a equação de Gauss dá esse mesmo valor.` }
]);
