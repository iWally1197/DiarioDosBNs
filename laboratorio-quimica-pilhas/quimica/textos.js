/* Diário dos BNs — Laboratório de Pilhas: fichas de informação de cada peça (dados → texto, sem DOM).
   Cada ficha é { titulo, subtitulo?, blocos: [...] } com blocos:
     { tipo: 'dl', itens: [[rótulo, valor], …] } · { tipo: 'p', texto } · { tipo: 'eq', texto, legenda? }
     { tipo: 'lista', itens } · { tipo: 'passos', itens } · { tipo: 'aviso', nivel, titulo, texto, equacao? }
   A interface só desenha os blocos (textContent). */
import { METAIS, PONTES, ANIONS, R, F, VOLUME_L, R_INTERNA } from './dados.js?v=pilhas-20261217-3';
import { fmt, fmtC, fmtSci } from './pilha.js?v=pilhas-20261217-3';

const MENOS = '−';
export const fmtV = (x, casas = 2) => `${x < 0 ? MENOS : x > 0 ? '+' : ''}${fmt(Math.abs(x), casas)} V`;
const par = (x, casas = 2) => (x < 0 ? `(${fmtV(x, casas).replace(' V', '')})` : fmtV(x, casas).replace(' V', ''));
const nomeMin = (m) => METAIS[m].nome.toLowerCase();
const padrao = (p) => p.T === 25 && p.entrada.e1.c === 1 && p.entrada.e2.c === 1;
const COR = { Cu: 'azul', Ni: 'verde', Fe: 'verde-clara' };

function papel(p, k) {
  if (p.anodo === k) return { nome: 'Ânodo', polo: 'polo negativo (−)', acao: 'oxidação' };
  if (p.catodo === k) return { nome: 'Cátodo', polo: 'polo positivo (+)', acao: 'redução' };
  return null;
}
const avisosBloco = (p, filtro = () => true) => p.avisos.filter(filtro).map((a) => ({ tipo: 'aviso', ...a }));

/* ---------- resumo da pilha ---------- */
export function resumo(p) {
  const e = p.entrada, blocos = [];
  if (!p.anodo) {
    blocos.push({ tipo: 'dl', itens: [['Leitura do voltímetro', fmtV(p.leituraV, 3)], ['E°pilha', fmtV(0)], ['Reação global', 'nenhuma']] });
    blocos.push(...avisosBloco(p));
    return { titulo: 'Resumo da pilha', blocos };
  }
  const A = METAIS[e[`e${p.anodo}`].metal], C = METAIS[e[`e${p.catodo}`].metal];
  blocos.push({ tipo: 'dl', itens: [
    ['Ânodo (−)', `eletrodo ${p.anodo}: ${A.nome.toLowerCase()} — oxidação`],
    ['Cátodo (+)', `eletrodo ${p.catodo}: ${C.nome.toLowerCase()} — redução`],
    ['E°pilha', fmtV(p.E0)],
    ['E nestas condições', fmtV(p.E, 3)],
    ['Leitura do voltímetro', `${fmtV(p.leituraV, 3)} (valor calculado pelo modelo ideal)`],
    ['Espontaneidade', p.espontanea ? `espontânea (ΔG = ${fmt(p.dG / 1000, 1)} kJ/mol < 0)` : 'não espontânea']
  ] });
  blocos.push({ tipo: 'eq', texto: p.semi.oxidacao, legenda: `Oxidação no ânodo (${A.sim})` });
  blocos.push({ tipo: 'eq', texto: p.semi.reducao, legenda: `Redução no cátodo (${C.sim})` });
  blocos.push({ tipo: 'eq', texto: p.global, legenda: `Reação global (n = ${p.n} elétrons transferidos)` });
  blocos.push({ tipo: 'p', texto: padrao(p)
    ? 'Condições-padrão (25 °C e soluções a 1 mol/L): E = E°.'
    : `Situação fora das condições-padrão (${fmt(p.T, 0)} °C; ${fmtC(e.e1.c)} e ${fmtC(e.e2.c)} mol/L): E vem da equação de Nernst.` });
  blocos.push(...avisosBloco(p));
  return { titulo: 'Resumo da pilha', blocos };
}

/* ---------- fichas das peças ---------- */
function eletrodo(p, k) {
  const e = p.entrada[`e${k}`], M = METAIS[e.metal], pp = papel(p, k);
  const z = M.carga, semiRed = `${M.sim}${z === 1 ? '⁺' : (z === 2 ? '²⁺' : '³⁺')}(aq) + ${z === 1 ? '' : z + ' '}e⁻ → ${M.sim}(s)`;
  const itens = [
    ['Símbolo', M.sim], ['Número atômico', String(M.z)], ['Massa atômica', `${fmt(M.massa, M.massa < 100 ? 3 : 2)} u`],
    ['Potencial-padrão de redução', `${semiRed}   E° = ${fmtV(M.E0)}`],
    ['Potencial nesta solução (Nernst)', fmtV(k === 1 ? p.E1 : p.E2, 3)],
    ['Função na pilha', pp ? `${pp.nome} — ${pp.polo}, onde ocorre a ${pp.acao}` : 'nem ânodo nem cátodo: não há reação global nestas condições'],
    ['Fio do voltímetro', (k === 1) !== p.invertidoCabos ? 'COM (preto)' : 'V (vermelho)']
  ];
  const blocos = [{ tipo: 'dl', itens }];
  if (pp && p.anodo === k) blocos.push({ tipo: 'eq', texto: p.semi.oxidacao, legenda: 'Oxidação: cada átomo de metal perde elétrons, que saem pelo fio. A chapa perde massa com o uso.' });
  if (pp && p.catodo === k) blocos.push({ tipo: 'eq', texto: p.semi.reducao, legenda: 'Redução: íons da solução recebem os elétrons que chegam pelo fio e se depositam como metal. A chapa ganha massa.' });
  blocos.push({ tipo: 'p', texto: M.aparencia });
  blocos.push({ tipo: 'lista', itens: M.propriedades });
  if (M.observacao) blocos.push({ tipo: 'aviso', nivel: 'limitacao', titulo: 'Na bancada real', texto: M.observacao });
  return { titulo: `${M.nome} (${M.sim})`, subtitulo: `Eletrodo ${k}`, blocos };
}

function solucao(p, k) {
  const e = p.entrada[`e${k}`], M = METAIS[e.metal], s = p.sais[k], A = ANIONS[e.anion];
  const mol = e.c * VOLUME_L;
  const cor = M.cor.cation ? (e.anion === 'cloreto' && e.metal === 'Cu' ? 'verde-azulada (clorocomplexos de cobre)' : COR[e.metal]) : 'incolor';
  const blocos = [
    { tipo: 'dl', itens: [
      ['Composição', `${s.nome} dissolvido em água`],
      ['Fórmula do soluto', s.formula],
      ['Íons presentes', `${s.cation.formula} (carga ${s.cation.carga > 0 ? '+' : ''}${s.cation.carga}) e ${s.anion.formula} (carga ${MENOS}${Math.abs(s.anion.carga)}), além de H₂O`],
      ['Concentração', `[${s.cation.formula}] = ${fmtC(e.c)} mol/L → ${fmtC(e.c / s.cation.coef)} mol/L de ${s.formula}`],
      ['Quantidade no béquer', `${fmtC(mol)} mol de ${s.cation.formula} em ${fmt(VOLUME_L * 1000, 0)} mL`],
      ['Cor', cor]
    ] },
    { tipo: 'eq', texto: s.dissociacao, legenda: 'Dissociação do sal em água' },
    { tipo: 'p', texto: `A solução é condutora: os íons se movem e carregam corrente dentro do béquer. O ${A.nome} não participa da reação; só equilibra as cargas. O ${s.cation.formula} participa do equilíbrio do eletrodo, e sua concentração entra na equação de Nernst.` }
  ];
  if (p.catodo === k) blocos.push({ tipo: 'p', texto: `Quando a pilha fornece corrente, a concentração de ${s.cation.formula} diminui neste béquer (os íons viram metal no cátodo).` });
  if (p.anodo === k) blocos.push({ tipo: 'p', texto: `Quando a pilha fornece corrente, a concentração de ${s.cation.formula} aumenta neste béquer (o metal do ânodo vira íon).` });
  blocos.push(...avisosBloco(p, (a) => a.nivel === 'incompativel' && a.titulo.endsWith(String(k))));
  return { titulo: `${s.formula}(aq)`, subtitulo: `Solução ${k} — ${s.nome}`, blocos };
}

function ponte(p) {
  const P = PONTES[p.entrada.ponte];
  const ions = P.ions.map((i) => `${i.formula} (carga ${i.carga > 0 ? '+' : MENOS}${Math.abs(i.carga)}${i.n > 1 ? `; ${i.n} por fórmula` : ''})`).join(' e ');
  const blocos = [
    { tipo: 'dl', itens: [['Eletrólito', `${P.formula} — ${P.nome}`], ['Íons', ions], ['Concentração no modelo', '1,0 mol/L (em gel de ágar)']] },
    { tipo: 'p', texto: 'Função: fechar o circuito por dentro da pilha e manter a neutralidade elétrica das soluções. Sem a ponte, o béquer do ânodo acumularia carga positiva (íons novos do metal) e o do cátodo, carga negativa (íons metálicos retirados); a reação pararia quase na hora.' }
  ];
  if (p.anodo) {
    const A = nomeMin(p.entrada[`e${p.anodo}`].metal), C = nomeMin(p.entrada[`e${p.catodo}`].metal);
    const cat = P.ions.filter((i) => i.carga > 0).map((i) => i.formula).join(', '), an = P.ions.filter((i) => i.carga < 0).map((i) => i.formula).join(', ');
    blocos.push({ tipo: 'lista', itens: [
      `Os cátions (${cat}) migram para o béquer do ${C} (cátodo), repondo a carga positiva que sai da solução quando os íons metálicos se depositam.`,
      `Os ânions (${an}) migram para o béquer do ${A} (ânodo), compensando a carga dos íons metálicos que entram na solução.`,
      'Pela ponte e pelas soluções andam íons. Pelo fio andam elétrons. Na ponte não passam elétrons.'
    ] });
  } else blocos.push({ tipo: 'p', texto: 'Sem diferença de potencial não há corrente, então não há migração líquida de íons pela ponte.' });
  const inc = p.avisos.filter((a) => a.nivel === 'incompativel');
  if (inc.length) blocos.push(...inc.map((a) => ({ tipo: 'aviso', ...a })));
  else blocos.push({ tipo: 'p', texto: 'Compatibilidade: nenhum íon da ponte forma precipitado com as soluções escolhidas — a ponte está adequada.' });
  blocos.push(...avisosBloco(p, (a) => a.titulo === 'Observação sobre a ponte'));
  return { titulo: 'Ponte salina', subtitulo: `${P.formula} — ${P.nome}`, blocos };
}

function fio(p, k) {
  const blocos = [];
  if (p.anodo) {
    const A = nomeMin(p.entrada[`e${p.anodo}`].metal), C = nomeMin(p.entrada[`e${p.catodo}`].metal);
    blocos.push({ tipo: 'p', texto: `Os elétrons saem do ${A} (ânodo, polo −), percorrem o circuito externo — fio, voltímetro, fio — e chegam ao ${C} (cátodo, polo +). Eles não atravessam a solução nem a ponte salina: dentro da pilha, quem carrega a corrente são os íons.` });
    blocos.push({ tipo: 'p', texto: 'A corrente elétrica convencional é indicada no sentido contrário ao dos elétrons: do polo + para o polo − pelo fio.' });
  } else blocos.push({ tipo: 'p', texto: 'Sem diferença de potencial, não há tendência de os elétrons percorrerem o fio.' });
  blocos.push({ tipo: 'p', texto: 'Com um voltímetro ideal no circuito, a corrente é praticamente nula (a resistência do aparelho é enorme): ele mede a tensão sem deixar a pilha funcionar. Para a pilha gastar os reagentes é preciso ligar uma carga, como uma lâmpada ou um resistor.' });
  blocos.push({ tipo: 'dl', itens: [['Este fio', (k === 1) !== p.invertidoCabos ? 'liga o eletrodo 1 ao borne COM (preto)' : 'liga o eletrodo 1 ao borne V (vermelho)'], ['Material', 'cobre recoberto por isolante plástico']] });
  return { titulo: 'Fios condutores', subtitulo: `Circuito externo — fio do eletrodo ${k}`, blocos };
}

function voltimetro(p) {
  const e = p.entrada, TK = p.T + 273.15, blocos = [];
  blocos.push({ tipo: 'dl', itens: [['Leitura', `${fmtV(p.leituraV, 3)} — valor calculado pelo modelo ideal, não uma medição`], ['Ligação', p.invertidoCabos ? 'cabos invertidos: COM no eletrodo 2 e V no eletrodo 1' : 'COM (preto) no eletrodo 1 e V (vermelho) no eletrodo 2'], ['Escala', 'tensão contínua (V⎓)']] });
  if (!p.anodo) {
    blocos.push({ tipo: 'passos', itens: [
      `E (eletrodo 1) = ${fmtV(p.E1, 3)}; E (eletrodo 2) = ${fmtV(p.E2, 3)}`,
      p.entrada.e1.metal === p.entrada.e2.metal ? 'Eletrodos do mesmo metal: E°pilha = 0 V — não existe diferença de potencial padrão entre eles.' : 'Os dois potenciais são iguais nestas condições.',
      'Leitura = E(eletrodo 2) − E(eletrodo 1) = 0 V'
    ] });
    return { titulo: 'Voltímetro digital', subtitulo: 'Como a leitura é calculada', blocos };
  }
  const A = METAIS[e[`e${p.anodo}`].metal], C = METAIS[e[`e${p.catodo}`].metal];
  const passos = [];
  if (!p.concentracao) {
    passos.push(`Potenciais-padrão de redução: ${C.sim} → ${fmtV(C.E0)}; ${A.sim} → ${fmtV(A.E0)}`);
    passos.push(`Nestas condições, o maior potencial é o do ${C.nome.toLowerCase()}: ele é o cátodo (redução); o ${A.nome.toLowerCase()} é o ânodo (oxidação).`);
    passos.push(`E°pilha = E°cátodo − E°ânodo = ${par(C.E0)} − ${par(A.E0)} = ${fmtV(p.E0)}`);
  } else {
    passos.push('Eletrodos do mesmo metal: E°pilha = 0 V (pilha de concentração).');
  }
  passos.push(`Elétrons transferidos: n = ${p.n} (mmc entre as cargas ${A.carga} e ${C.carga} — sai do balanceamento, não pode ser escolhido livremente)`);
  const cA = e[`e${p.anodo}`].c, cC = e[`e${p.catodo}`].c, kA = p.n / A.carga, kC = p.n / C.carga;
  passos.push(`Q = [${A.sim}${A.carga === 1 ? '⁺' : A.carga === 2 ? '²⁺' : '³⁺'}]${kA > 1 ? '^' + kA : ''} / [${C.sim}${C.carga === 1 ? '⁺' : C.carga === 2 ? '²⁺' : '³⁺'}]${kC > 1 ? '^' + kC : ''} = ${fmtC(cA)}${kA > 1 ? '^' + kA : ''} / ${fmtC(cC)}${kC > 1 ? '^' + kC : ''} = ${p.Q >= 0.001 && p.Q < 1e4 ? fmtC(p.Q) : fmtSci(p.Q)}`);
  passos.push(`Equação de Nernst: E = E° − (RT/nF)·ln Q = ${fmtV(p.E0, 4)} − (${fmt(R, 3)} × ${fmt(TK, 2)} / (${p.n} × ${fmt(F, 0)}))·ln(${p.Q >= 0.001 && p.Q < 1e4 ? fmtC(p.Q) : fmtSci(p.Q)}) = ${fmtV(p.E, 4)}`);
  passos.push(`Leitura = E(V) − E(COM) = ${fmtV(p.leituraV, 3)}${p.leituraV < 0 ? ' — negativa porque o polo positivo está no cabo preto (COM); inverta os cabos para ler um valor positivo' : ''}`);
  passos.push(`ΔG = −nFE = −${p.n} × ${fmt(F, 0)} × ${fmt(p.E, 4)} = ${fmt(p.dG / 1000, 1)} kJ/mol → ${p.espontanea ? 'reação espontânea no sentido escrito' : 'não espontânea'}`);
  if (!p.concentracao) passos.push(`Constante de equilíbrio: K = exp(nFE°/RT) ≈ 10^${fmt(p.log10K, 1)} (a reação vai praticamente até o fim)`);
  blocos.push({ tipo: 'passos', itens: passos });
  blocos.push({ tipo: 'p', texto: 'Teórico × experimental: o valor acima é o potencial ideal (soluções ideais, sem resistência interna, sem potencial de junção). Uma medição real costuma dar um pouco menos, e o valor muda se a pilha fornecer corrente.' });
  return { titulo: 'Voltímetro digital', subtitulo: 'Como a leitura é calculada', blocos };
}


/* ---------- etapa 2: carga e processos microscópicos ---------- */
const fmtR = (x) => (x >= 1000 ? `${fmt(x / 1000, x >= 10000 ? 0 : 1)} kΩ` : `${fmt(x, x < 10 ? 1 : 0)} Ω`);
const fmtI = (i) => (i >= 1e-3 ? `${fmt(i * 1e3, 2)} mA` : `${fmt(i * 1e6, 1)} µA`);
function carga(p, sim) {
  const blocos = [];
  const R0 = sim?.R ?? 10, ligado = !!sim?.ligado;
  blocos.push({ tipo: 'dl', itens: [
    ['Resistência da carga (R)', fmtR(R0)],
    ['Resistência interna (r)', `≈ ${fmt(R_INTERNA, 0)} Ω — quase toda da ponte salina`],
    ['Interruptor', ligado ? 'fechado: a pilha fornece corrente' : 'aberto: só o voltímetro ideal está ligado'],
    ['Força eletromotriz agora (E)', fmtV(sim?.E ?? p.E, 3)]
  ] });
  if (!ligado || !sim?.I) {
    blocos.push({ tipo: 'p', texto: 'Com o interruptor aberto, I = 0: não há queda de tensão na resistência interna e o voltímetro mede a própria força eletromotriz. Nada é consumido, então nada muda com o tempo.' });
  } else {
    const E = sim.E, I = sim.I, U = sim.U;
    blocos.push({ tipo: 'passos', itens: [
      `I = E / (R + r) = ${fmt(E, 4)} / (${fmt(R0, R0 < 10 ? 1 : 0)} + ${fmt(R_INTERNA, 0)}) = ${fmtI(I)}`,
      `U = E − I·r = ${fmt(E, 4)} − ${fmt(I * R_INTERNA, 4)} = ${fmtV(U, 3)} (a leitura do voltímetro; também U = I·R)`,
      `Potência na carga: P = U·I = ${fmt(U * I * 1e3, 3)} mW`,
      `A cada segundo passam I/F = ${(I / F).toExponential(2).replace('.', ',')} mol de elétrons pelo fio`
    ] });
    blocos.push({ tipo: 'p', texto: 'A resistência interna “gasta” parte da força eletromotriz: quanto maior a corrente, menor a tensão que sobra nos terminais. Por isso uma pilha real mostra uma tensão um pouco menor quando está ligada a algo.' });
  }
  return { titulo: 'Carga e interruptor', subtitulo: 'Caixa de resistência em paralelo com o voltímetro', blocos };
}

const nomeIon = (m) => `${m}${METAIS[m].carga === 1 ? '⁺' : METAIS[m].carga === 2 ? '²⁺' : '³⁺'}`;
const atomoTxt = (k, m) => `${k} ${k === 1 ? 'átomo' : 'átomos'} de ${m}`;
const ionTxt = (k, m) => `${k} ${k === 1 ? 'íon' : 'íons'} ${nomeIon(m)}`;
function processo(tipo, p) {
  const e = p.entrada;
  if (!p.anodo) return { titulo: 'Sem reação', blocos: [{ tipo: 'p', texto: 'Sem diferença de potencial não há transferência de elétrons: a superfície dos metais troca íons com a solução nos dois sentidos na mesma velocidade (equilíbrio).' }] };
  const A = METAIS[e[`e${p.anodo}`].metal], C = METAIS[e[`e${p.catodo}`].metal], kA = p.n / A.carga, kC = p.n / C.carga;
  const P = PONTES[e.ponte];
  if (tipo === 'oxidacao') return { titulo: `Oxidação no ânodo (${A.sim})`, subtitulo: 'Interface metal | solução', blocos: [
    { tipo: 'eq', texto: p.semi.oxidacao, legenda: `Cada átomo de ${A.sim} perde ${A.carga} ${A.carga === 1 ? 'elétron' : 'elétrons'}` },
    { tipo: 'p', texto: `Na superfície da chapa, átomos da rede metálica de ${A.nome.toLowerCase()} perdem ${A.carga} ${A.carga === 1 ? 'elétron' : 'elétrons'} e saem para a solução como íons ${nomeIon(A.sim)}, logo cercados por moléculas de água (íons hidratados). Os elétrons ficam no metal e seguem pelo fio.` },
    { tipo: 'p', texto: 'A chapa perde massa e a concentração de íons na solução do ânodo aumenta.' }
  ] };
  if (tipo === 'reducao') return { titulo: `Redução no cátodo (${C.sim})`, subtitulo: 'Interface metal | solução', blocos: [
    { tipo: 'eq', texto: p.semi.reducao, legenda: `Cada íon ${nomeIon(C.sim)} recebe ${C.carga} ${C.carga === 1 ? 'elétron' : 'elétrons'}` },
    { tipo: 'p', texto: `Íons ${nomeIon(C.sim)} da solução chegam à superfície da chapa, perdem a água que os cercava, recebem os elétrons que vieram pelo fio e passam a fazer parte da rede metálica: o metal se deposita.` },
    { tipo: 'p', texto: 'A chapa ganha massa e a concentração de íons na solução do cátodo diminui.' }
  ] };
  if (tipo === 'eletrons') return { titulo: 'Elétrons pelo circuito externo', subtitulo: 'Estequiometria da troca de elétrons', blocos: [
    { tipo: 'eq', texto: p.global, legenda: `n = ${p.n} elétrons por reação global` },
    { tipo: 'p', texto: `Em cada reação global, ${atomoTxt(kA, A.sim)} ${kA === 1 ? 'cede' : 'cedem'} ${p.n} elétrons (${kA} × ${A.carga}) e ${ionTxt(kC, C.sim)} ${kC === 1 ? 'recebe' : 'recebem'} os mesmos ${p.n} elétrons (${kC} × ${C.carga}). Nenhum elétron sobra nem falta: é a conservação da carga.` },
    { tipo: 'p', texto: 'Na visão microscópica, cada esfera amarela no fio representa um grande número de elétrons; as proporções entre átomos, íons e elétrons seguem exatamente essa estequiometria.' }
  ] };
  if (tipo === 'ponte') {
    const cat = P.ions.filter((i) => i.carga > 0).map((i) => i.formula).join(', '), an = P.ions.filter((i) => i.carga < 0).map((i) => i.formula).join(', ');
    return { titulo: 'Íons na ponte salina', subtitulo: `${P.formula} — ${P.nome}`, blocos: [
      { tipo: 'p', texto: `Enquanto a pilha funciona, a solução do ânodo ganha cátions ${nomeIon(A.sim)} e a do cátodo perde cátions ${nomeIon(C.sim)}. Para que as duas continuem neutras, os ânions da ponte (${an}) entram na solução do ânodo e os cátions da ponte (${cat}) entram na solução do cátodo.` },
      { tipo: 'p', texto: 'Por aqui andam íons, nunca elétrons. A carga total que atravessa a ponte em cada instante é igual à que passa pelo fio.' }
    ] };
  }
  const k = tipo === 'solucao1' ? 1 : 2, M = METAIS[e[`e${k}`].metal], sal = p.sais[k];
  return { titulo: `Solução ${k}: íons hidratados`, subtitulo: sal.formula, blocos: [
    { tipo: 'p', texto: `Na solução há íons ${sal.cation.formula} e ${sal.anion.formula}, cada um cercado por moléculas de água. Os íons ${sal.anion.formula} não reagem: só acompanham as cargas (íons espectadores).` },
    { tipo: 'p', texto: p.anodo === k ? `Este é o lado do ânodo: o número de íons ${nomeIon(M.sim)} aumenta com o tempo.` : `Este é o lado do cátodo: o número de íons ${nomeIon(M.sim)} diminui com o tempo.` },
    { tipo: 'p', texto: 'Na visão microscópica, o número de esferas de cada íon é proporcional à concentração calculada pela simulação.' }
  ] };
}

/** ficha(parte, pilha) para 'eletrodo1|2', 'solucao1|2', 'ponte', 'fio1|2', 'voltimetro' */
export function ficha(parte, p, sim = null) {
  if (parte === 'carga') return carga(p, sim);
  if (parte.startsWith('processo-')) return processo(parte.slice(9), p);
  if (parte === 'eletrodo1' || parte === 'eletrodo2') return eletrodo(p, +parte.slice(-1));
  if (parte === 'solucao1' || parte === 'solucao2') return solucao(p, +parte.slice(-1));
  if (parte === 'fio1' || parte === 'fio2') return fio(p, +parte.slice(-1));
  if (parte === 'ponte') return ponte(p);
  if (parte === 'voltimetro') return voltimetro(p);
  return resumo(p);
}
