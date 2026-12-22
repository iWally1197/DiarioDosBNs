/* Diário dos BNs — circuitos elétricos: catálogo de componentes (nome, propriedades, desenho e símbolo).
   Todos os componentes de dois terminais têm os terminais em (−60, 0) = terminal 0 e (60, 0) = terminal 1.
   Os desenhos são textos fixos; o que muda com a simulação é achado pela classe (d-…) em bancada.js. */
import { medida, num } from './formato.js?v=circuitos-20261222-1';

export const CORES_LED = Object.freeze({
  vermelho: { nome: 'Vermelho', Vf: 1.9, cor: '#ff4438' },
  amarelo: { nome: 'Amarelo', Vf: 2.1, cor: '#ffc928' },
  verde: { nome: 'Verde', Vf: 2.2, cor: '#35d463' },
  azul: { nome: 'Azul', Vf: 3.1, cor: '#3f8cff' },
  branco: { nome: 'Branco', Vf: 3.1, cor: '#f2f6ff' }
});
export const CORES_FIO = Object.freeze({
  vermelho: ['Vermelho', '#e0463c'], preto: ['Preto', '#59617a'], azul: ['Azul', '#3d86ea'], verde: ['Verde', '#1fa36f'],
  amarelo: ['Amarelo', '#d9a015'], laranja: ['Laranja', '#e8772e'], roxo: ['Roxo', '#9a6be0']
});
const fio = '<path class="pt" d="M-60 0H60"/>';
const reto = (x) => `<g class="d-reto">${x}</g>`;
const R = (k, rotulo, min, max, passo, log = false) => ({ k, rotulo, un: 'Ω', min, max, passo, log });
const PN = { k: 'Pn', rotulo: 'Potência nominal', un: 'W', min: 0.125, max: 100, passo: 0.125, log: true };
const FONTE = (max) => [
  { k: 'V', rotulo: 'Tensão (fem)', un: 'V', min: 0, max, passo: 0.1 },
  { k: 'r', rotulo: 'Resistência interna', un: 'Ω', min: 0.01, max: 20, passo: 0.01, log: true },
  { k: 'inv', rotulo: 'Polaridade', tipo: 'sel', op: [[false, 'Polo + à direita'], [true, 'Polo + à esquerda']] }
];
const multi = (l) => reto(`<rect class="med" x="-37" y="-32" width="74" height="64" rx="8"/><rect class="tela" x="-31" y="-25" width="62" height="27" rx="3"/><text class="visor d-visor" x="0" y="-6.5"></text><text class="med-l d-modo" x="0" y="22">${l}</text>`);
const bornes = '<circle class="borne-p" cx="-46" cy="0" r="5"/><circle class="borne-n" cx="46" cy="0" r="5"/>';
const medSimb = (l) => `<path class="cs" d="M-60 0H-31M31 0H60"/>${reto(`<circle class="cs fundo" r="31"/><text class="cs-t d-modo" y="-4">${l}</text><text class="visor2 d-visor" y="15"></text>`)}`;

export const GRUPOS = [
  { nome: 'Fontes de energia', tipos: ['pilha', 'bateria', 'fonte'] },
  { nome: 'Componentes', tipos: ['lampada', 'resistor', 'potenciometro', 'led', 'motor', 'campainha', 'capacitor', 'interruptor', 'fusivel'] },
  { nome: 'Medição', tipos: ['amperimetro', 'voltimetro', 'multimetro'] },
  { nome: 'Conexões', tipos: ['no'] }
];

export const TIPOS = {
  pilha: { nome: 'Pilha', rotuloMenu: 'Pilha 1,5 V', sigla: 'P', props: { V: 1.5, r: 0.3, inv: false }, campos: FONTE(3), valor: (p) => medida(p.V, 'V'), term: ['polo −', 'polo +'],
    dica: 'Fornece uma tensão quase constante. A corrente sai pelo polo + e volta pelo polo −.',
    arte: `${fio}<g class="d-inv"><rect fill="#2f3750" x="-40" y="-14" width="54" height="28" rx="4"/><rect fill="#c98a3d" x="12" y="-14" width="22" height="28" rx="3"/><rect fill="#cdd3e0" x="34" y="-6" width="6" height="12" rx="2"/><rect fill="#fff" opacity=".16" x="-40" y="-11" width="74" height="5" rx="2"/><path class="pol" d="M-34 0h10M20 0h9M24.5 -4.5v9"/></g>`,
    simb: '<path class="cs" d="M-60 0H-6M6 0H60"/><g class="d-inv"><path class="cs" d="M6 -22V22"/><path class="cs grosso" d="M-6 -11V11"/><path class="cs fino" d="M16 -15h10M21 -20v10M-24 -15h10"/></g>' },
  bateria: { nome: 'Bateria', rotuloMenu: 'Bateria 9 V', sigla: 'B', props: { V: 9, r: 1.5, inv: false }, campos: FONTE(24), valor: (p) => medida(p.V, 'V'), term: ['polo −', 'polo +'],
    dica: 'Associação de pilhas numa caixa só. A resistência interna limita a corrente máxima.',
    arte: `${fio}<g class="d-inv"><rect fill="#28324c" x="-38" y="-25" width="76" height="50" rx="5"/><rect fill="#b7853a" x="14" y="-25" width="24" height="50" rx="5"/><rect fill="#fff" opacity=".12" x="-38" y="-20" width="76" height="6"/><path class="pol" d="M-31 0h11M20.5 0h11M26 -5.5v11"/></g>${reto('<text class="arte-t d-valor" x="-3" y="4"></text>')}`,
    simb: '<path class="cs" d="M-60 0H-18M18 0H60"/><g class="d-inv"><path class="cs" d="M18 -22V22M-6 -22V22"/><path class="cs grosso" d="M6 -11V11M-18 -11V11"/><path class="cs fino" d="M27 -15h10M32 -20v10M-37 -15h10"/></g>' },
  fonte: { nome: 'Fonte ajustável', sigla: 'F', props: { V: 6, r: 0.05, inv: false }, campos: FONTE(30), valor: (p) => medida(p.V, 'V'), term: ['polo −', 'polo +'],
    dica: 'Fonte de bancada: mude a tensão e veja a corrente responder.',
    arte: `${fio}<g class="d-inv"><circle class="borne-n" cx="-44" r="5"/><circle class="borne-p" cx="44" r="5"/></g>${reto('<rect fill="#39445f" x="-37" y="-28" width="74" height="56" rx="6"/><rect class="tela" x="-30" y="-21" width="60" height="24" rx="3"/><text class="visor d-valor" y="-4"></text><circle fill="#cdd3e0" cx="0" cy="15" r="8"/><path class="d-botao" stroke="#28324c" stroke-width="2.5" stroke-linecap="round" d="M0 15v-6"/>')}`,
    simb: '<path class="cs" d="M-60 0H-22M22 0H60"/><circle class="cs fundo" r="22"/><g class="d-inv"><path class="cs fino" d="M7 0h9M11.5 -4.5v9M-16 0h9"/></g><path class="cs fino" d="M-24 26 24 -26m0 0-9 2m9-2-2 9"/>' },
  lampada: { nome: 'Lâmpada', sigla: 'L', props: { R: 20, Pn: 4 }, campos: [R('R', 'Resistência', 0.5, 1000, 0.5, true), PN], valor: (p) => medida(p.R, 'Ω'), term: ['A', 'B'],
    dica: 'Brilha conforme a potência que recebe: P = R·I².',
    arte: `<circle class="d-luz" cy="-8" r="58" fill="url(#ce-luz)" opacity="0"/>${fio}<rect fill="#8d95a8" x="-13" y="4" width="26" height="15" rx="3"/><path stroke="#59617a" stroke-width="2" d="M-13 9h26M-13 14h26"/><circle class="vidro" cy="-10" r="21"/><circle class="d-vidro" cy="-10" r="20" fill="#ffd45c" opacity="0"/><path class="fila d-fila" d="M-9 5V-7l4-7 5 7 5-7 4 7V5"/>`,
    simb: '<circle class="d-luz" r="58" fill="url(#ce-luz)" opacity="0"/><path class="cs" d="M-60 0H-20M20 0H60"/><circle class="cs fundo" r="20"/><circle class="d-vidro" r="19" fill="#ffd45c" opacity="0"/><path class="cs" d="M-14 -14 14 14M14 -14-14 14"/>' },
  resistor: { nome: 'Resistor', sigla: 'R', props: { R: 100, Pn: 1 }, campos: [R('R', 'Resistência', 1, 1e6, 1, true), PN], valor: (p) => medida(p.R, 'Ω'), term: ['A', 'B'],
    dica: 'Limita a corrente. As faixas coloridas mostram o valor.',
    arte: `${fio}<rect class="d-quente" fill="#ff5a2c" x="-42" y="-17" width="84" height="34" rx="17" opacity="0"/><path fill="#d9b98a" d="M-36 -12q8-3 14 1h44q6-4 14-1 4 12 0 24-8 3-14-1h-44q-6 4-14 1-4-12 0-24z"/><rect class="d-f1" x="-28" y="-13" width="6" height="26"/><rect class="d-f2" x="-15" y="-11" width="6" height="22"/><rect class="d-f3" x="-3" y="-11" width="6" height="22"/><rect fill="#c9a227" x="20" y="-12" width="6" height="24"/>`,
    simb: '<path class="d-quente" d="M-36 0h72" stroke="#ff5a2c" stroke-width="34" stroke-linecap="round" opacity="0"/><path class="cs" d="M-60 0H-36l6-12 12 24 12-24 12 24 12-24 12 24 6-12H60"/>' },
  potenciometro: { nome: 'Resistor variável', sigla: 'RV', props: { R: 50, Rmax: 200, Pn: 2 }, campos: [R('R', 'Resistência', 1, 1000, 1), PN], valor: (p) => medida(p.R, 'Ω'), term: ['A', 'B'],
    dica: 'Mude a resistência com o controle e acompanhe a corrente.',
    arte: `${fio}<rect fill="#3b465f" x="-40" y="-13" width="80" height="26" rx="5"/><path stroke="#c98a3d" stroke-width="7" stroke-dasharray="2.5 2" d="M-33 3h66"/><g class="d-cursor"><rect fill="#e6e9f1" x="-5" y="-21" width="10" height="26" rx="2"/><path stroke="#59617a" stroke-width="1.5" d="M0 -17v17"/></g>`,
    simb: '<path class="cs" d="M-60 0H-36l6-12 12 24 12-24 12 24 12-24 12 24 6-12H60"/><path class="cs fino" d="M-26 24 26 -24m0 0-10 2m10-2-3 10"/>' },
  led: { nome: 'LED', sigla: 'D', props: { cor: 'vermelho', Vf: 1.9 }, term: ['ânodo +', 'cátodo −'], valor: (p) => CORES_LED[p.cor].nome.toLowerCase(),
    campos: [{ k: 'cor', rotulo: 'Cor', tipo: 'sel', op: Object.entries(CORES_LED).map(([k, x]) => [k, `${x.nome} (${num(x.Vf)} V)`]) }],
    dica: 'Só conduz do ânodo (+) para o cátodo (−). Use sempre um resistor em série.',
    arte: `<circle class="d-luz d-corluz" cx="2" r="50" opacity="0"/>${fio}<path class="d-corled" fill-opacity=".45" stroke-width="1.5" d="M-16 -15H8a15 15 0 0 1 0 30H-16z"/><rect class="d-corled" fill-opacity=".75" x="-20" y="-18" width="6" height="36" rx="2"/><path class="d-vidro d-corluz" d="M-14 -13H8a13 13 0 0 1 0 26H-14z" opacity="0"/><path class="fila" d="M-10 0h6v-6l9 6-9 6v-6M6 -7V7"/><path class="pol2" d="M-42 -13h9M-37.5 -17.5v9M32 -13h9"/>`,
    simb: '<circle class="d-luz d-corluz" r="50" opacity="0"/><path class="cs" d="M-60 0H-15M15 0H60"/><path class="cs fundo d-corled" fill-opacity=".35" d="M-15 -17 15 0-15 17z"/><path class="cs" d="M15 -17V17"/><path class="cs fino" d="M2 -20 12 -32m0 0-7 2m7-2v7M14 -20 24 -32m0 0-7 2m7-2v7"/>' },
  motor: { nome: 'Motor elétrico', sigla: 'M', props: { R: 5, k: 0.02, b: 2e-5, Jm: 3e-5 }, term: ['A', 'B'], valor: (p) => medida(p.R, 'Ω'),
    campos: [R('R', 'Resistência do enrolamento', 1, 100, 0.5, true), { k: 'b', rotulo: 'Atrito no eixo (carga)', un: 'N·m·s', min: 5e-6, max: 5e-4, passo: 1e-6, log: true }],
    dica: 'Gira com a corrente. Inverta a polaridade e ele gira ao contrário.',
    arte: `${fio}<rect fill="#8d95a8" x="-36" y="-9" width="72" height="18" rx="4"/><circle fill="#4a5674" r="25"/><circle fill="#2f3750" r="19"/><g class="d-rotor"><path fill="#e3b65e" d="M0 -3.5C6 -20-6 -20 0 -3.5zM3 1.700C20 5 14 16 3 1.700zM-3 1.700C-14 16-20 5-3 1.700z" stroke="#e3b65e" stroke-width="4" stroke-linejoin="round"/></g><circle fill="#ece8df" r="4"/>`,
    simb: `<path class="cs" d="M-60 0H-22M22 0H60"/><circle class="cs fundo" r="22"/>${reto('<text class="cs-t" y="6">M</text>')}<g class="d-rotor"><path class="cs fino" d="M0 -29a29 29 0 0 1 22 10m0 0-1-8m1 8-8 0"/></g>` },
  campainha: { nome: 'Campainha', sigla: 'C', props: { R: 50, Vmin: 3 }, term: ['A', 'B'], valor: (p) => medida(p.R, 'Ω'),
    campos: [R('R', 'Resistência', 5, 500, 1, true), { k: 'Vmin', rotulo: 'Tensão mínima para tocar', un: 'V', min: 0.5, max: 12, passo: 0.5 }],
    dica: 'Toca quando a tensão chega ao mínimo. Ligue o som na barra da bancada.',
    arte: `${fio}<g class="d-ondas" opacity="0"><path class="onda" d="M-30 -22a38 38 0 0 1 60 0M-38 -32a50 50 0 0 1 76 0"/></g><circle fill="#2f3750" r="25"/><circle fill="#46516d" r="19"/><circle fill="#1a2236" r="6"/>`,
    simb: '<path class="cs" d="M-60 0H-20V-8M20 -8V0H60"/><path class="cs fundo" d="M-24 -8H24a24 20 0 0 0-48 0z"/><g class="d-ondas" opacity="0"><path class="onda" d="M-24 -34a34 34 0 0 1 48 0M-32 -43a46 46 0 0 1 64 0"/></g>' },
  capacitor: { nome: 'Capacitor', sigla: 'K', props: { C: 1e-3 }, term: ['A', 'B'], valor: (p) => medida(p.C, 'F', { zero: 1e-12 }),
    campos: [{ k: 'C', rotulo: 'Capacitância', un: 'µF', esc: 1e-6, min: 1, max: 1e4, passo: 1, log: true }],
    dica: 'Armazena carga. A corrente cai a zero quando ele fica carregado.',
    arte: `${fio}<rect fill="#2c4a7c" x="-30" y="-19" width="60" height="38" rx="6"/><rect fill="#fff" opacity=".14" x="-30" y="-14" width="60" height="5"/><rect fill="#141b2c" x="-19" y="-5" width="38" height="12" rx="3"/><rect class="d-carga" fill="#5cc8ff" x="-17" y="-3" width="34" height="8" rx="2"/>`,
    simb: '<path class="cs" d="M-60 0H-7M7 0H60"/><path class="cs grosso" d="M-7 -22V22M7 -22V22"/><g class="d-sinais" opacity="0"><path class="cs fino" d="M-24 -15h9M-19.5 -19.5v9M15 -15h9"/></g>' },
  interruptor: { nome: 'Interruptor', sigla: 'S', props: { fechado: false }, term: ['A', 'B'], valor: (p) => (p.fechado ? 'fechado' : 'aberto'),
    campos: [{ k: 'fechado', rotulo: 'Estado', tipo: 'sel', op: [[false, 'Aberto'], [true, 'Fechado']] }],
    dica: 'Aberto, interrompe a corrente do trecho. Clique nele para abrir e fechar.',
    arte: '<path class="pt" d="M-60 0H-28M28 0H60"/><rect fill="#39445f" x="-40" y="4" width="80" height="13" rx="4"/><g class="d-alavanca"><rect fill="#c98a3d" x="-30" y="-3.5" width="60" height="7" rx="3"/><circle fill="#e0463c" cx="24" cy="-5" r="7"/></g><circle fill="#cdd3e0" cx="-28" r="6"/><circle fill="#cdd3e0" cx="28" r="6"/>',
    simb: '<path class="cs" d="M-60 0H-26M26 0H60"/><g class="d-alavanca"><path class="cs" d="M-26 0H26"/></g><circle class="cs fundo" cx="-26" r="4.5"/><circle class="cs fundo" cx="26" r="4.5"/>' },
  fusivel: { nome: 'Fusível', sigla: 'FU', props: { In: 0.5 }, term: ['A', 'B'], valor: (p) => medida(p.In, 'A'),
    campos: [{ k: 'In', rotulo: 'Corrente nominal', un: 'A', min: 0.05, max: 20, passo: 0.05, log: true }],
    dica: 'Abre o circuito quando a corrente passa do valor nominal.',
    arte: '<path class="pt" d="M-60 0H-28M28 0H60"/><rect class="vidro" x="-28" y="-11" width="56" height="22" rx="4"/><rect fill="#b9c0cf" x="-36" y="-13" width="14" height="26" rx="3"/><rect fill="#b9c0cf" x="22" y="-13" width="14" height="26" rx="3"/><path class="fila d-inteiro" d="M-22 0q11-8 22 0t22 0"/><path class="fila d-rompido" d="M-22 0q7-6 13-3M22 0q-7 6-13 3"/>',
    simb: '<path class="cs" d="M-60 0H-28M28 0H60"/><rect class="cs fundo" x="-28" y="-11" width="56" height="22"/><path class="cs d-inteiro" d="M-28 0H28"/><path class="cs d-rompido" d="M-28 0h16l5-6M28 0H12l-5 6"/>' },
  amperimetro: { nome: 'Amperímetro', sigla: 'A', props: {}, campos: [], valor: () => '', term: ['A (+)', 'COM (−)'],
    dica: 'Mede a corrente do trecho. Ligue em série: a corrente passa por dentro dele.', arte: `${fio}${bornes}${multi('A')}`, simb: medSimb('A') },
  voltimetro: { nome: 'Voltímetro', sigla: 'V', props: {}, campos: [], valor: () => '', term: ['V (+)', 'COM (−)'],
    dica: 'Mede a diferença de potencial entre dois pontos. Ligue em paralelo com o componente.', arte: `${fio}${bornes}${multi('V')}`, simb: medSimb('V') },
  multimetro: { nome: 'Multímetro', sigla: 'MM', props: { modo: 'V' }, valor: () => '', term: ['ponta vermelha', 'ponta preta (COM)'],
    campos: [{ k: 'modo', rotulo: 'Função', tipo: 'sel', op: [['V', 'Tensão (V)'], ['A', 'Corrente (A)'], ['R', 'Resistência (Ω)']] }],
    dica: 'Um aparelho, três medidas. Para resistência, desligue a alimentação antes.', arte: `${fio}${bornes}${multi('V')}`, simb: medSimb('V') },
  no: { nome: 'Ponto de ligação', rotuloMenu: 'Ramificação', sigla: 'N', props: {}, campos: [], valor: () => '', term: ['nó'],
    dica: 'Junta três ou mais fios e cria uma ramificação.', arte: '<circle class="nozinho" r="6"/>', simb: '<circle class="nozinho" r="6"/>' },
  caixa: { nome: 'Caixa misteriosa', sigla: '?', props: { R: 250, arranjo: 'serie', Pn: 100 }, campos: [], valor: () => '', term: ['A', 'B'], oculto: true,
    dica: 'Há resistores escondidos aqui dentro. Meça para descobrir como estão ligados.',
    arte: `${fio}<rect fill="#2f3750" stroke="#e3b65e" stroke-width="2" stroke-dasharray="5 4" x="-38" y="-26" width="76" height="52" rx="6"/>${reto('<text class="arte-t gr" y="10">?</text>')}`,
    simb: `<path class="cs" d="M-60 0H-36M36 0H60"/><rect class="cs fundo" x="-36" y="-22" width="72" height="44"/>${reto('<text class="cs-t" y="6">?</text>')}` }
};

/* faixas de um resistor (dois algarismos e multiplicador) */
const FAIXAS = ['#1b1b1b', '#7a4a21', '#cc2f2a', '#e8772e', '#e8c21c', '#2f9e4f', '#2f6fd0', '#8a4fc4', '#8b8f98', '#f4f4f0'];
export function faixas(Rv) {
  let e = Math.floor(Math.log10(Math.max(Rv, 0.1)) + 1e-9), m = Math.round(Rv / 10 ** (e - 1));
  if (m >= 100) { m = 10; e++; }
  const mult = e - 1;
  return [FAIXAS[Math.floor(m / 10)], FAIXAS[m % 10], mult === -1 ? '#c9a227' : mult < -1 ? '#c0c4cc' : FAIXAS[Math.min(mult, 9)]];
}

/* exemplos prontos: [chave, tipo, x, y, rot, props] e fios [chave, terminal, chave, terminal, cor] */
export const EXEMPLOS = {
  simples: { nome: 'Pilha e lâmpada', c: [['p', 'pilha', 0, 100, 0, {}], ['l', 'lampada', 0, -80, 0, { R: 5, Pn: 0.5 }]], f: [['p', 1, 'l', 1, 'vermelho'], ['p', 0, 'l', 0, 'preto']] },
  serie: { nome: 'Duas lâmpadas em série', c: [['b', 'bateria', 0, 120, 0, {}], ['s', 'interruptor', 200, 20, 270, { fechado: true }], ['l', 'lampada', 100, -100, 0, { R: 20 }], ['k', 'lampada', -100, -100, 0, { R: 20 }], ['a', 'amperimetro', -200, 20, 90, {}]],
    f: [['b', 1, 's', 0, 'vermelho'], ['s', 1, 'l', 1, 'vermelho'], ['l', 0, 'k', 1, 'azul'], ['k', 0, 'a', 0, 'preto'], ['a', 1, 'b', 0, 'preto']] },
  paralelo: { nome: 'Duas lâmpadas em paralelo', c: [['b', 'bateria', -140, 160, 0, {}], ['a', 'amperimetro', 60, 160, 0, {}], ['l', 'lampada', 0, 20, 0, { R: 20, Pn: 5 }], ['k', 'lampada', 0, -110, 0, { R: 20, Pn: 5 }], ['n', 'no', 200, 20, 0, {}], ['m', 'no', -200, 20, 0, {}]],
    f: [['b', 1, 'a', 0, 'vermelho'], ['a', 1, 'n', 0, 'vermelho'], ['n', 0, 'l', 1, 'vermelho'], ['n', 0, 'k', 1, 'vermelho'], ['l', 0, 'm', 0, 'preto'], ['k', 0, 'm', 0, 'preto'], ['m', 0, 'b', 0, 'preto']] },
  misto: { nome: 'Circuito misto de resistores', c: [['b', 'fonte', -100, 160, 0, { V: 12 }], ['r', 'resistor', 200, 60, 270, { R: 60, Pn: 2 }], ['s', 'resistor', 0, 20, 0, { R: 60, Pn: 2 }], ['t', 'resistor', 0, -90, 0, { R: 120, Pn: 2 }], ['n', 'no', 200, -40, 0, {}], ['m', 'no', -160, 20, 0, {}], ['v', 'voltimetro', 0, -190, 180, {}]],
    f: [['b', 1, 'r', 0, 'vermelho'], ['r', 1, 'n', 0, 'vermelho'], ['n', 0, 's', 1, 'vermelho'], ['n', 0, 't', 1, 'vermelho'], ['s', 0, 'm', 0, 'preto'], ['t', 0, 'm', 0, 'preto'], ['m', 0, 'b', 0, 'preto'], ['v', 0, 't', 1, 'laranja'], ['v', 1, 't', 0, 'azul']] },
  led: { nome: 'LED com resistor', c: [['b', 'bateria', 0, 110, 0, {}], ['r', 'resistor', 100, -80, 180, { R: 390 }], ['d', 'led', -80, -80, 180, {}]], f: [['b', 1, 'r', 0, 'vermelho'], ['r', 1, 'd', 0, 'vermelho'], ['d', 1, 'b', 0, 'preto']] },
  motor: { nome: 'Motor com fusível', c: [['b', 'fonte', 0, 120, 0, { V: 6 }], ['u', 'fusivel', 200, 20, 270, { In: 2 }], ['m', 'motor', 60, -90, 0, {}], ['s', 'interruptor', -120, -90, 0, { fechado: true }]], f: [['b', 1, 'u', 0, 'vermelho'], ['u', 1, 'm', 1, 'vermelho'], ['m', 0, 's', 1, 'azul'], ['s', 0, 'b', 0, 'preto']] },
  rc: { nome: 'Carga e descarga de um capacitor', c: [['b', 'bateria', -160, 130, 0, {}], ['s', 'interruptor', 40, 130, 0, { fechado: true }], ['r', 'resistor', 180, 30, 270, { R: 1000 }], ['c', 'capacitor', 0, -70, 0, { C: 2e-3 }], ['n', 'no', 140, 130, 0, {}], ['z', 'interruptor', 40, 40, 0, { fechado: false }], ['m', 'no', -220, 40, 0, {}], ['v', 'voltimetro', 0, -190, 180, {}]],
    f: [['b', 1, 's', 0, 'vermelho'], ['s', 1, 'n', 0, 'vermelho'], ['n', 0, 'r', 0, 'vermelho'], ['r', 1, 'c', 1, 'vermelho'], ['c', 0, 'm', 0, 'preto'], ['m', 0, 'b', 0, 'preto'], ['m', 0, 'z', 0, 'azul'], ['z', 1, 'n', 0, 'azul'], ['v', 0, 'c', 1, 'laranja'], ['v', 1, 'c', 0, 'azul']] }
};
