/* Diário dos BNs — circuitos elétricos: 8 desafios. Cada passo é conferido no circuito que o aluno montou
   (modelo + topologia), nunca pelo desenho. ctx = { circ, sol, estados, ligada, memo }; memo guarda o que já foi visto. */
import { FONTES, OHMICOS, relacao, associacao, emSerie, posicaoMedidor, medirResistencia } from './circuito.js?v=circuitos-20261222-1';
import { medida } from './formato.js?v=circuitos-20261222-1';

const de = (x, ...tipos) => x.circ.comps.filter((c) => tipos.includes(c.tipo));
const fontes = (x) => x.circ.comps.filter((c) => FONTES.has(c.tipo));
const R = (x, c) => x.sol.comp.get(c.id);
export const acesa = (x, c) => Math.abs(R(x, c)?.p || 0) > 0.01 * c.props.Pn;
const pares = (l) => l.flatMap((a, i) => l.slice(i + 1).map((b) => [a, b]));
const lampadas = (x, rel) => pares(de(x, 'lampada')).find(([a, b]) => relacao(x.circ, a.id, b.id, x.estados) === rel);
const soDuas = (x, tipo) => de(x, 'lampada').length === 2 && associacao(x.circ, x.estados) === tipo;
const amperimetros = (x) => x.circ.comps.filter((c) => (c.tipo === 'amperimetro' || (c.tipo === 'multimetro' && c.props.modo === 'A')) && !posicaoMedidor(x.circ, c, x.estados));
/* amperímetro que mede a corrente total: em série com a única fonte */
const total = (x) => { const f = fontes(x); return f.length === 1 ? amperimetros(x).find((a) => emSerie(x.circ, a.id, f[0].id, x.estados)) : null; };
const lembrar = (x, k, v) => { if (v && !x.memo[k]) x.memo[k] = v; return Boolean(x.memo[k]); };

function registrarAssociacoes(x) {
  const a = total(x); if (!a) return;
  for (const t of ['serie', 'paralelo']) if (soDuas(x, t) && Math.abs(R(x, a).i) > 1e-4) x.memo[t] = { i: Math.abs(R(x, a).i), V: fontes(x)[0].props.V, R: de(x, 'lampada').map((l) => l.props.R).sort().join() };
}
const mesmas = (m) => m.serie && m.paralelo && m.serie.V === m.paralelo.V && m.serie.R === m.paralelo.R;
function registrarResistencias(x) {
  const f = fontes(x), cs = de(x, 'resistor', 'potenciometro');
  if (f.length !== 1 || cs.length !== 1) return;
  const a = amperimetros(x).find((m) => emSerie(x.circ, m.id, cs[0].id, x.estados));
  if (!a || Math.abs(R(x, a).i) < 1e-7) return;
  const ch = `${f[0].id}|${f[0].props.V}|${cs[0].id}|${x.circ.comps.filter((c) => OHMICOS.has(c.tipo)).length}`;
  if (x.memo.ch !== ch) { x.memo.ch = ch; x.memo.pts = {}; }
  x.memo.pts[cs[0].props.R] = Math.abs(R(x, a).i);
}
const pts = (x) => Object.entries(x.memo.pts || {}).map(([r, i]) => [Number(r), i]).sort((p, q) => p[0] - q[0]);
const caixaMedida = (x) => { const k = de(x, 'caixa')[0], m = de(x, 'multimetro').find((c) => c.props.modo === 'R'); if (!k || !m) return null; const r = medirResistencia(x.circ, x.estados, m.id, x.ligada); return r.R > 0 && Math.abs(r.R / k.props.R - 1) < 0.02 ? r.R : null; };
const ledBom = (x) => de(x, 'led').find((d) => { const r = R(x, d); return r.i > 0.003 && r.i <= 0.025 && de(x, 'resistor', 'potenciometro').some((c) => relacao(x.circ, d.id, c.id, x.estados) === 'serie'); });

export const DESAFIOS = [
  { id: 'simples', titulo: 'Acenda uma lâmpada', objetivo: 'Monte um circuito simples com uma pilha e uma lâmpada.', exemplo: 'simples',
    passos: [
      { t: 'Coloque uma fonte e uma lâmpada na bancada.', ok: (x) => fontes(x).length > 0 && de(x, 'lampada').length > 0 },
      { t: 'Ligue os dois terminais da lâmpada aos dois polos, formando um caminho fechado.', ok: (x) => de(x, 'lampada').length > 0 && associacao(x.circ, x.estados) != null },
      { t: 'Veja a lâmpada acender.', ok: (x) => de(x, 'lampada').some((l) => acesa(x, l)) }],
    dicas: ['Uma lâmpada tem dois terminais, e a corrente precisa entrar por um e sair pelo outro.', 'Arraste do polo + da pilha até um lado da lâmpada; depois, do outro lado da lâmpada até o polo −.'],
    explicacao: 'A corrente só existe quando há um caminho fechado. Ela tem o mesmo valor antes e depois da lâmpada: a lâmpada transforma energia elétrica, não gasta corrente.' },
  { id: 'interruptor', titulo: 'Controle com um interruptor', objetivo: 'Faça uma lâmpada acender e apagar com um interruptor.',
    previsao: { p: 'O interruptor precisa ficar entre o polo + e a lâmpada para funcionar?', op: ['Sim, só antes da lâmpada', 'Não, qualquer ponto da malha serve'], certa: 1 },
    passos: [
      { t: 'Ligue um interruptor em série com a lâmpada.', ok: (x) => lembrar(x, 'serie', de(x, 'interruptor').some((s) => s.props.fechado && de(x, 'lampada').some((l) => emSerie(x.circ, s.id, l.id, x.estados)))) },
      { t: 'Feche o interruptor: a lâmpada acende.', ok: (x) => lembrar(x, 'aceso', x.memo.serie && de(x, 'lampada').some((l) => acesa(x, l))) },
      { t: 'Abra o interruptor: a lâmpada apaga.', ok: (x) => lembrar(x, 'apagado', x.memo.aceso && x.ligada && de(x, 'interruptor').some((s) => !s.props.fechado) && de(x, 'lampada').every((l) => !acesa(x, l))) }],
    dicas: ['Em série quer dizer no mesmo caminho: fonte, interruptor, lâmpada e de volta à fonte.', 'Clique no interruptor para abrir e fechar.'],
    explicacao: 'Aberto em qualquer ponto da malha, o interruptor interrompe a corrente na malha inteira. Por isso ele funciona antes ou depois da lâmpada.' },
  { id: 'serie', titulo: 'Duas lâmpadas em série', objetivo: 'Construa um circuito com duas lâmpadas em série.', exemplo: 'serie',
    previsao: { p: 'Com duas lâmpadas iguais em série, o brilho de cada uma, comparado ao de uma lâmpada sozinha, fica:', op: ['Maior', 'Igual', 'Menor'], certa: 2 },
    passos: [
      { t: 'Coloque duas lâmpadas e uma fonte.', ok: (x) => de(x, 'lampada').length >= 2 && fontes(x).length > 0 },
      { t: 'Ligue as lâmpadas uma depois da outra, sem ramificação.', ok: (x) => Boolean(lampadas(x, 'serie')) },
      { t: 'As duas acendem ao mesmo tempo.', ok: (x) => { const p = lampadas(x, 'serie'); return Boolean(p && p.every((l) => acesa(x, l))); } }],
    dicas: ['O fio que sai da primeira lâmpada vai direto para a segunda.', 'Só depois da segunda lâmpada o circuito volta à fonte.'],
    explicacao: 'Em série, a corrente é a mesma nas duas e a tensão se divide. A resistência total é a soma, R = R₁ + R₂; a corrente cai e cada lâmpada recebe menos potência.' },
  { id: 'paralelo', titulo: 'Duas lâmpadas em paralelo', objetivo: 'Construa um circuito com duas lâmpadas em paralelo.', exemplo: 'paralelo',
    previsao: { p: 'Se uma das lâmpadas em paralelo for retirada, a outra:', op: ['Apaga', 'Continua acesa'], certa: 1 },
    passos: [
      { t: 'Coloque duas lâmpadas e uma fonte.', ok: (x) => de(x, 'lampada').length >= 2 && fontes(x).length > 0 },
      { t: 'Ligue cada lâmpada aos mesmos dois pontos do circuito.', ok: (x) => Boolean(lampadas(x, 'paralelo')) },
      { t: 'As duas acendem ao mesmo tempo.', ok: (x) => { const p = lampadas(x, 'paralelo'); return Boolean(p && p.every((l) => acesa(x, l))); } }],
    dicas: ['Um terminal aceita vários fios. Você também pode soltar a ponta de um fio sobre outro fio.', 'Lado esquerdo de uma lâmpada ligado ao lado esquerdo da outra; direito com direito.'],
    explicacao: 'Em paralelo, as duas recebem a mesma tensão e cada uma tem o próprio caminho. As correntes dos ramos se somam na fonte, e retirar uma lâmpada quase não muda a outra.' },
  { id: 'comparar', titulo: 'Compare as correntes', objetivo: 'Meça a corrente total com as duas lâmpadas em série e depois em paralelo, com a mesma fonte.',
    previsao: { p: 'Em qual montagem a corrente que sai da fonte é maior?', op: ['Em série', 'Em paralelo', 'É igual nas duas'], certa: 1 },
    observar: registrarAssociacoes,
    passos: [
      { t: (x) => (x.memo.serie ? `Em série: ${medida(x.memo.serie.i, 'A')} (registrado).` : 'Monte as duas lâmpadas em série com um amperímetro junto da fonte.'), ok: (x) => Boolean(x.memo.serie) },
      { t: (x) => (x.memo.paralelo ? `Em paralelo: ${medida(x.memo.paralelo.i, 'A')} (registrado).` : 'Ligue as mesmas lâmpadas em paralelo, com o amperímetro medindo a corrente total.'), ok: (x) => Boolean(x.memo.paralelo) },
      { t: (x) => (mesmas(x.memo) ? `A corrente em paralelo é ${(x.memo.paralelo.i / x.memo.serie.i).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes a corrente em série.` : 'Compare os dois valores, com a mesma fonte e as mesmas lâmpadas.'), ok: (x) => Boolean(mesmas(x.memo)) }],
    dicas: ['Para medir a corrente total, o amperímetro fica no fio que sai da fonte, antes de qualquer ramificação.', 'Os exemplos “em série” e “em paralelo” já têm o amperímetro no lugar certo.'],
    explicacao: 'Com lâmpadas iguais, a resistência em série é 2R e em paralelo é R/2: quatro vezes menor. Com fonte ideal, a corrente em paralelo seria 4 vezes maior; a resistência interna da fonte reduz um pouco essa razão.' },
  { id: 'resistencia', titulo: 'Resistência e corrente', objetivo: 'Descubra como a resistência altera a corrente, mantendo a mesma tensão.',
    previsao: { p: 'Se a resistência dobra e a tensão continua igual, a corrente:', op: ['Dobra', 'Cai pela metade', 'Não muda'], certa: 1 },
    observar: registrarResistencias,
    passos: [
      { t: 'Ligue um resistor e um amperímetro em série com uma fonte.', ok: (x) => pts(x).length > 0 },
      { t: (x) => `Mude a resistência e meça com pelo menos 3 valores. ${pts(x).slice(-6).map(([r, i]) => `${medida(r, 'Ω')} → ${medida(i, 'A')}`).join(' · ')}`, ok: (x) => pts(x).length >= 3 },
      { t: 'Meça também com o dobro de um dos valores e compare as correntes.', ok: (x) => { const p = pts(x); return p.length >= 3 && p.some(([a]) => p.some(([b]) => Math.abs(b / a - 2) < 0.05)); } }],
    dicas: ['Selecione o resistor e mude a resistência no painel de propriedades.', 'Tente 50 Ω, 100 Ω e 200 Ω. Depois abra a aba Análise e veja o gráfico R × I.'],
    explicacao: 'Com a tensão fixa, a corrente é inversamente proporcional à resistência: I = U/R. Dobrar R reduz I à metade (quase exatamente, porque a fonte tem uma pequena resistência interna).' },
  { id: 'led', titulo: 'LED com a polaridade certa', objetivo: 'Construa um circuito com LED, com resistor de proteção e respeitando a polaridade.', exemplo: 'led',
    previsao: { p: 'O que acontece com um LED ligado ao contrário?', op: ['Acende com outra cor', 'Não conduz e fica apagado', 'Acende mais fraco'], certa: 1 },
    passos: [
      { t: 'Ligue um LED em série com um resistor e uma fonte.', ok: (x) => lembrar(x, 'serie', de(x, 'led').some((d) => de(x, 'resistor', 'potenciometro').some((r) => relacao(x.circ, d.id, r.id, x.estados) === 'serie'))) },
      { t: 'Acenda o LED com corrente entre 3 mA e 25 mA.', ok: (x) => lembrar(x, 'bom', Boolean(ledBom(x))) },
      { t: 'Inverta o LED (ou a fonte) e observe.', ok: (x) => lembrar(x, 'inv', x.memo.bom && de(x, 'led').some((d) => R(x, d).u < -0.5)) }],
    dicas: ['O ânodo (+) do LED fica voltado para o polo + da fonte.', 'Para 9 V e LED vermelho: R = (9 − 1,9) ÷ 0,02 ≈ 355 Ω. O valor comercial mais próximo acima é 390 Ω.', 'Para inverter, selecione a fonte e troque a polaridade.'],
    explicacao: 'O LED é um diodo: conduz num sentido só e, conduzindo, mantém quase sempre a mesma tensão. Quem limita a corrente é o resistor: R = (U da fonte − U do LED) ÷ I.' },
  { id: 'caixa', titulo: 'A caixa misteriosa', objetivo: 'Use um multímetro para investigar um circuito desconhecido.', preparar: true,
    contexto: 'Dentro da caixa há um resistor de 100 Ω, um de 150 Ω ou os dois juntos. Descubra a montagem sem abrir.',
    passos: [
      { t: 'Coloque o multímetro na função Resistência (Ω).', ok: (x) => de(x, 'multimetro').some((m) => m.props.modo === 'R') },
      { t: (x) => { const r = caixaMedida(x); return r ? `Leitura: ${medida(r, 'Ω')}.` : 'Ligue as duas pontas aos terminais da caixa, sem fonte ligada, e leia o valor.'; }, ok: (x) => lembrar(x, 'mediu', Boolean(caixaMedida(x))) },
      { t: 'Responda: como os resistores estão ligados?', ok: (x) => Boolean(de(x, 'caixa')[0]) && x.memo.resposta === de(x, 'caixa')[0].props.arranjo }],
    pergunta: { op: [['so100', 'Só o de 100 Ω'], ['so150', 'Só o de 150 Ω'], ['serie', 'Os dois em série'], ['paralelo', 'Os dois em paralelo']] },
    dicas: ['Em série as resistências se somam. Em paralelo, a resistência total é menor que a menor delas.', 'Calcule: 100 + 150 = 250 Ω e 100 · 150 ÷ 250 = 60 Ω.'],
    explicacao: 'O ohmímetro aplica uma pequena corrente de teste e calcula R = U/I. Por isso o circuito precisa estar desligado: outra fonte falsearia a leitura.' }
];
export const ARRANJOS = { so100: 100, so150: 150, serie: 250, paralelo: 60 };
/* estado dos passos: um passo só vale se os anteriores também valem */
export function conferir(d, ctx) {
  d.observar?.(ctx);
  let antes = true;
  return d.passos.map((p) => { const ok = Boolean(p.ok(ctx)); antes = antes && ok; return { ok: antes, t: typeof p.t === 'function' ? p.t(ctx) : p.t }; });
}
