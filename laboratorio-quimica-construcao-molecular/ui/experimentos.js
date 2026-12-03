/* Diário dos BNs — Construção Molecular 3D: experimentos guiados.
   Cada passo é verificado automaticamente a partir do que está na bancada (a ordem é livre); as perguntas e
   os desafios convidam à investigação. A conclusão só aparece depois dos passos. */
export const EXPERIMENTOS = [
  {
    id: 'agua', titulo: 'Construa a água (H₂O)', icone: 'H₂O',
    resumo: 'Monte a molécula de água e investigue por que ela é angular e polar.',
    passos: [
      { texto: 'Traga um átomo de oxigênio (O) e dois de hidrogênio (H) para a bancada.', ok: (c) => c.conta('O') >= 1 && c.conta('H') >= 2 },
      { texto: 'Ligue cada H ao O: clique no O, depois num H, e escolha a ligação.', ok: (c) => c.tem('h2o') },
      { texto: 'Selecione a molécula e observe a geometria e o ângulo H–O–H.', ok: (c) => c.selecionada('h2o') },
      { texto: 'Ative o modo Polaridade e veja para onde aponta o dipolo resultante.', ok: (c) => c.modo === 'polaridade' && c.tem('h2o') }
    ],
    perguntas: ['O oxigênio faz só duas ligações. Por que a molécula não fica reta (180°)?', 'O ângulo medido (≈ 104,5°) é menor que o do tetraedro (109,5°). O que ocupa mais espaço ao redor do O?', 'As ligações O–H são polares. Os dipolos se cancelam?'],
    desafios: ['Construa H₂S (S no lugar do O) e compare o ângulo previsto pelo modelo com o medido (92°).', 'Arraste um H com a ferramenta “Ajustar átomo” e veja o laboratório reorganizar a molécula.'],
    conclusao: 'Ao redor do O há quatro regiões de elétrons — duas ligações e dois pares isolados — num arranjo tetraédrico. Os pares isolados repelem mais que os pares ligantes e fecham o ângulo para ≈ 104,5°: a geometria da molécula é angular. Os dipolos das ligações O–H (e os pares isolados) não se cancelam, por isso a água é polar.'
  },
  {
    id: 'h2o-co2', titulo: 'Compare H₂O e CO₂', icone: 'CO₂',
    resumo: 'Duas moléculas triatômicas com ligações polares: uma é polar, a outra não. Descubra por quê.',
    passos: [
      { texto: 'Construa uma molécula de água (H₂O).', ok: (c) => c.tem('h2o') },
      { texto: 'Construa o CO₂: o carbono faz uma ligação dupla com cada oxigênio.', ok: (c) => c.tem('co2') },
      { texto: 'Ative o modo Polaridade.', ok: (c) => c.modo === 'polaridade' && c.tem('h2o') && c.tem('co2') },
      { texto: 'Selecione o CO₂ e compare os dipolos das ligações com o dipolo resultante.', ok: (c) => c.modo === 'polaridade' && c.selecionada('co2') }
    ],
    perguntas: ['As ligações C=O são polares? Para onde apontam os seus dipolos?', 'Por que a soma dos dipolos é zero no CO₂ e não na água?', 'O que aconteceria com a polaridade se o CO₂ fosse angular?'],
    desafios: ['Tente montar O–C–O só com ligações simples: o que o laboratório diz?', 'Compare BF₃ (trigonal plana) com NH₃ (piramidal): quem é polar?', 'Compare CCl₄ e CHCl₃.'],
    conclusao: 'Nas duas moléculas as ligações são polares. No CO₂, o carbono não tem pares isolados e a molécula é linear: os dois dipolos C=O têm o mesmo tamanho e sentidos opostos, e a soma vetorial é zero — apolar. Na água, a geometria angular faz os dipolos se somarem — polar. A polaridade da molécula depende da geometria, não só das ligações.'
  },
  {
    id: 'metano', titulo: 'Construa o metano (CH₄)', icone: 'CH₄',
    resumo: 'Observe a geometria tetraédrica e o limite de ligações do carbono.',
    passos: [
      { texto: 'Traga um carbono (C) e quatro hidrogênios (H).', ok: (c) => c.conta('C') >= 1 && c.conta('H') >= 4 },
      { texto: 'Faça as quatro ligações C–H.', ok: (c) => c.tem('ch4') },
      { texto: 'Selecione a molécula, gire a bancada e observe os ângulos H–C–H.', ok: (c) => c.selecionada('ch4') },
      { texto: 'Tente ligar um quinto H ao carbono.', ok: (c) => c.marca('quinto-h') }
    ],
    perguntas: ['Por que os ângulos são de 109,5° e não de 90°, como no desenho da fórmula no papel?', 'O metano tem ligações C–H pouco polares e geometria simétrica. Ele é polar?'],
    desafios: ['Troque um H por Cl (CH₃Cl) e veja o que muda na polaridade.', 'Construa o etano (C₂H₆) e o eteno (C₂H₄): compare as geometrias de cada carbono.'],
    conclusao: 'O carbono tem 4 elétrons de valência e faz 4 ligações. As quatro regiões de elétrons se afastam ao máximo no espaço: ficam nos vértices de um tetraedro, com ângulos de 109,5°. Uma quinta ligação deixaria o carbono com mais de 8 elétrons na camada de valência — impossível para um elemento do 2º período.'
  },
  {
    id: 'nacl', titulo: 'Investigue a ligação iônica (NaCl)', icone: 'NaCl',
    resumo: 'Veja a transferência de elétron, a formação dos íons e o retículo cristalino.',
    passos: [
      { texto: 'Traga um átomo de sódio (Na) e um de cloro (Cl).', ok: (c) => c.conta('Na') >= 1 && c.conta('Cl') >= 1 },
      { texto: 'Ligue-os com ligação iônica e observe o elétron passar do Na para o Cl.', ok: (c) => c.ionico('NaCl') },
      { texto: 'Selecione os íons e compare o tamanho de Na⁺ e Cl⁻ com o dos átomos neutros.', ok: (c) => c.marca('viu-ion') },
      { texto: 'Monte o retículo cristalino (botão no painel).', ok: (c) => c.cristal('NaCl') }
    ],
    perguntas: ['Por que o Na perde o elétron e o Cl o recebe? (Compare as eletronegatividades.)', 'Por que o Na⁺ é menor que o átomo de Na, e o Cl⁻ maior que o átomo de Cl?', 'No cristal, a qual Cl⁻ pertence cada Na⁺? Existe “molécula” de NaCl?'],
    desafios: ['Faça MgCl₂: quantos átomos de cloro cada magnésio precisa?', 'Tente ligar Na com C. Por que não há ligação iônica?', 'Compare o retículo do NaCl com o do CsCl (exemplos).'],
    conclusao: 'O sódio (eletronegatividade 0,93) perde seu único elétron de valência com facilidade; o cloro (3,16) o recebe e completa o octeto. Formam-se Na⁺ (menor: perdeu a camada mais externa) e Cl⁻ (maior: mais elétrons repelindo-se). Os íons se atraem em todas as direções, por isso se organizam num retículo em que cada íon fica cercado por 6 de carga oposta. NaCl indica a proporção 1 : 1 — não existe uma “molécula” isolada no sólido.'
  },
  {
    id: 'metal', titulo: 'Construa uma estrutura metálica', icone: 'Fe',
    resumo: 'Agrupe átomos de metal e observe os cátions organizados e os elétrons deslocalizados.',
    passos: [
      { texto: 'Traga dois ou mais átomos de um metal (ex.: Fe, Cu ou Na).', ok: (c) => c.atomosMetal() >= 2 || c.metais().length > 0 },
      { texto: 'Selecione dois deles e escolha “Ligação metálica”.', ok: (c) => c.metais().length > 0 },
      { texto: 'Adicione átomos até ter pelo menos 12 e gire a estrutura.', ok: (c) => c.metais().some((g) => g.n >= 12) },
      { texto: 'Monte outro metal com estrutura diferente (ex.: Cu, cfc × Fe, ccc) e compare.', ok: (c) => new Set(c.metais().map((g) => g.reticulo)).size >= 2 }
    ],
    perguntas: ['Os elétrons do “mar” pertencem a algum átomo específico?', 'Como os elétrons livres explicam a condução elétrica e o brilho dos metais?', 'Por que um metal pode ser martelado sem quebrar, e um cristal iônico não?'],
    desafios: ['Compare o número de vizinhos de cada átomo no retículo ccc (8) e no cfc (12).', 'Veja o painel do ferro: o que acontece com a estrutura dele acima de 912 °C?'],
    conclusao: 'Na ligação metálica, cada átomo cede seus elétrons de valência a uma nuvem comum que se espalha pela estrutura inteira. Os cátions ficam organizados num retículo e presos pela atração dessa nuvem. A ligação é coletiva — não existe uma ligação entre um par de átomos. O tipo de retículo depende do metal e também da temperatura e da pressão.'
  },
  {
    id: 'ligh', titulo: 'Investigue as ligações de hidrogênio', icone: 'H···O',
    resumo: 'Aproxime moléculas de água e observe as interações entre elas.',
    passos: [
      { texto: 'Construa uma molécula de água (ou use Exemplos → Água).', ok: (c) => c.tem('h2o') },
      { texto: 'Duplique-a (botão Duplicar ou Ctrl+D) para ter duas ou mais moléculas.', ok: (c) => c.quantas('h2o') >= 2 },
      { texto: 'Ative o modo Forças intermoleculares.', ok: (c) => c.modo === 'forcas' },
      { texto: 'Aproxime o H de uma molécula do O de outra até aparecer a ligação de hidrogênio.', ok: (c) => c.imf('lig-h') > 0 }
    ],
    perguntas: ['A ligação de hidrogênio é uma ligação química dentro da molécula? Compare a distância H···O com a ligação O–H.', 'Por que o H precisa estar ligado a N, O ou F?', 'Por que a água ferve a 100 °C, e o metano (de massa parecida) a −161 °C?'],
    desafios: ['Repita com NH₃, HCl, CO₂ e CH₄: que forças aparecem em cada caso?', 'Compare etanol e éter dimetílico (mesma fórmula, C₂H₆O).'],
    conclusao: 'Na ligação de hidrogênio, um H ligado a um átomo muito eletronegativo (N, O ou F) fica bem positivo e é atraído por um par isolado de N, O ou F de outra molécula. É uma interação ENTRE moléculas: mais fraca e mais longa (≈ 1,9 Å) que a ligação O–H (≈ 0,96 Å), mas mais forte que as interações dipolo-dipolo e de London. Por isso a água tem ponto de ebulição tão alto para uma molécula pequena.'
  }
];
export const experimento = (id) => EXPERIMENTOS.find((e) => e.id === id);
