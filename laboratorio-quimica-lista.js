/* Diário dos BNs — lista única dos Laboratórios de Química (/laboratorio-quimica/).
   Cada experimento terá a própria bancada. Enquanto "available" for false, o cartão aparece
   como "Em preparação" e não leva a lugar nenhum (nada de links quebrados). Quando a bancada
   ficar pronta, basta criar a página em "destination" e mudar "available" para true.
   "available" diz só que a bancada existe. Se ela está no ar quem decide é o painel administrativo
   (Gerenciar laboratórios → Química; registros em laboratorio-quimica-publicacao.js). Fora do ar, o cartão
   fica sem link e mostra "Fora do ar" ("Em otimização" quando o item tem otimizacao: true). */

export const CHEM_AREAS = [
  { key: "mat", name: "Estrutura da matéria" },
  { key: "lig", name: "Ligações e moléculas" },
  { key: "sol", name: "Misturas e soluções" },
  { key: "acb", name: "Ácidos e bases" },
  { key: "rea", name: "Reações químicas" },
  { key: "ele", name: "Eletroquímica" },
  { key: "cin", name: "Cinética química" }
];

export const CHEM_LEVELS = ["Ensino fundamental II", "Ensino médio"];

export const CHEM_EXPERIMENTS = [
  { id: "modelos-atomicos", area: "mat", title: "Modelos atômicos 3D", level: "Ensino médio", mode: "Modelo 3D", available: true,
    description: "Explore em 3D os modelos de Dalton, Thomson, Rutherford, Bohr, Sommerfeld e o modelo quântico: faça transições eletrônicas, compare a escala do núcleo, veja orbitais e compare modelos ao longo da linha do tempo.",
    keywords: "átomo modelo atômico dalton thomson rutherford bohr sommerfeld quântico orbital órbita próton nêutron elétron núcleo espectro fóton transição nível de energia schrödinger" },
  { id: "experimentos-atomicos", area: "mat", title: "Experimentos atômicos 3D", level: "Ensino médio", mode: "Modelo 3D", available: true,
    description: "Repita os experimentos que revelaram o átomo: raios catódicos de Thomson, gota de óleo de Millikan, lâmina de ouro de Rutherford e espectro do hidrogênio de Bohr, com aparelhos em 3D, controles, medidas e gráficos.",
    keywords: "experimento raios catódicos tubo thomson elétron carga massa e/m gota de óleo millikan carga elementar quantização lâmina de ouro rutherford geiger marsden partícula alfa espalhamento núcleo espectro hidrogênio bohr balmer rydberg fóton" },
  { id: "tabela-periodica", area: "mat", title: "Tabela periódica 3D", level: "Ensino médio", mode: "Modelo 3D", available: true,
    description: "Explore os 118 elementos: passe o mouse para conhecer cada um e abra o átomo em 3D, com prótons, nêutrons, camadas, elétrons animados, orbitais e a distribuição eletrônica. Compare dois elementos lado a lado.",
    keywords: "elemento família período grupo metal ametal gás nobre eletronegatividade átomo 3d próton nêutron elétron camada subnível orbital distribuição eletrônica valência linus pauling isótopo" },
  /* laboratório único (03/12/2026): construção molecular, geometria molecular e polaridade num só ambiente 3D */
  { id: "ligacoes-quimicas", area: "lig", title: "Construção e análise molecular 3D", level: "Ensino médio", mode: "Modelo 3D", available: true, destination: "/laboratorio-quimica-construcao-molecular/",
    description: "Monte moléculas, compostos iônicos e metais com átomos da tabela periódica e veja na hora a geometria prevista pelo VSEPR, os ângulos de ligação, os pares isolados, a polaridade (cargas parciais e vetores de dipolo) e as forças intermoleculares.",
    keywords: "ligação iônica covalente metálica simples dupla tripla octeto valência lewis elétron transferência íon cátion ânion retículo cristal metal molécula construir montar tabela periódica geometria molecular vsepr linear angular trigonal piramidal tetraédrica bipiramidal octaédrica ângulo de ligação par isolado polaridade dipolo carga parcial eletronegatividade força intermolecular ligação de hidrogênio london dipolo-dipolo" },
  { id: "separacao-misturas", area: "sol", title: "Misturas e separação de misturas", level: "Ensino fundamental II", mode: "Animação de processos",
    description: "Escolha um método — filtração, decantação, destilação, evaporação ou separação magnética — e descubra para que tipo de mistura cada um funciona.",
    keywords: "mistura homogênea heterogênea filtração decantação destilação evaporação imã fases" },
  { id: "solucoes", area: "sol", title: "Soluções e concentração", level: "Ensino médio", mode: "Gráficos em tempo real",
    description: "Adicione soluto e solvente e acompanhe a concentração em g/L e mol/L, a solubilidade e o ponto de saturação.",
    keywords: "soluto solvente concentração molaridade g/L mol/L saturação solubilidade" },
  { id: "diluicao", area: "sol", title: "Diluição de soluções", level: "Ensino médio", mode: "Gráficos em tempo real",
    description: "Acrescente água a uma solução e confira, com medidores de volume e de concentração, que C₁V₁ = C₂V₂.",
    keywords: "diluição concentração volume c1v1 c2v2 água solução" },
  { id: "ph-indicadores", area: "acb", title: "Indicadores ácido-base e escala de pH", level: "Ensino médio", mode: "Modelo 2D interativo",
    description: "Misture ácidos, bases e água, acompanhe o pH e veja a cor de indicadores como fenolftaleína, tornassol e repolho roxo.",
    keywords: "ph ácido base neutro indicador fenolftaleína tornassol repolho roxo h+ oh-" },
  /* laboratório de reações (16/12/2026): equação, produtos por regras, modelos 3D e balanceamento */
  { id: "reacoes-quimicas", area: "rea", title: "Reações químicas 3D", level: "Ensino médio", mode: "Modelo 3D", available: true, otimizacao: true,
    description: "Digite os reagentes, escolha entre 20 tipos de reação e veja os produtos determinados por regras químicas, com cada molécula em 3D. Compare os átomos dos dois lados e balanceie a equação sozinho ou automaticamente.",
    keywords: "reação reagente produto equação química síntese decomposição simples troca deslocamento dupla troca neutralização precipitação gás combustão oxirredução redox nox eletrólise fotólise balanceamento coeficiente lavoisier conservação massa molécula 3d" },
  { id: "balanceamento", area: "rea", title: "Balanceamento de equações", level: "Ensino médio", mode: "Modelo 3D", available: true, otimizacao: true, destination: "/laboratorio-quimica-reacoes-quimicas/?aba=balanceamento",
    description: "Ajuste os coeficientes e confira a conservação dos átomos de cada elemento, como na lei de Lavoisier — com dicas ao verificar e o balanceamento automático explicado passo a passo.",
    keywords: "balanceamento coeficiente equação lavoisier conservação massa átomos" },
  { id: "estequiometria", area: "rea", title: "Estequiometria", level: "Ensino médio", mode: "Gráficos em tempo real",
    description: "Relacione massas, mols e volumes de reagentes e produtos, encontre o reagente limitante e calcule o rendimento.",
    keywords: "estequiometria mol massa molar reagente limitante excesso rendimento proporção" },
  /* laboratório de pilhas (17/12/2026): bancada 3D com a pilha de Daniell, 8 metais, pontes salinas e Nernst */
  { id: "pilhas", area: "ele", title: "Pilhas e eletroquímica 3D", level: "Ensino médio", mode: "Modelo 3D", available: true, otimizacao: true,
    description: "Monte a pilha de Daniell sobre a bancada, troque eletrodos, soluções, concentrações e a ponte salina e veja ânodo, cátodo, semirreações e a tensão calculada pela equação de Nernst.",
    keywords: "pilha pilhas bateria eletroquímica célula galvânica daniell ânodo cátodo oxidação redução semirreação potencial padrão de redução ddp força eletromotriz voltímetro ponte salina eletrodo zinco cobre nernst" },
  { id: "cinetica-quimica", area: "cin", title: "Cinética química", level: "Ensino médio", mode: "Gráficos em tempo real",
    description: "Mude temperatura, concentração, superfície de contato e catalisador e veja a velocidade da reação mudar no gráfico.",
    keywords: "velocidade reação colisão energia de ativação catalisador temperatura superfície concentração" }
].map((item) => ({ available: false, destination: `/laboratorio-quimica-${item.id}/`, ...item }));

export const areaName = (key) => CHEM_AREAS.find((a) => a.key === key)?.name || "";

/* Desenhos dos cartões (linhas na cor da área, como nos cartões de Física). */
const ART = {
  "experimentos-atomicos": '<rect x="14" y="40" width="58" height="18" rx="9"/><path d="M72 40 L98 26 L98 72 L72 58"/><path d="M24 49 H96" stroke-dasharray="3 3"/><circle cx="96" cy="44" r="3" fill="currentColor"/>',
  "modelos-atomicos": '<circle cx="56" cy="49" r="7" fill="currentColor"/><ellipse cx="56" cy="49" rx="40" ry="14"/><ellipse cx="56" cy="49" rx="40" ry="14" transform="rotate(60 56 49)"/><ellipse cx="56" cy="49" rx="40" ry="14" transform="rotate(-60 56 49)"/><circle class="secondary" cx="96" cy="49" r="3.5" fill="currentColor"/><circle class="secondary" cx="36" cy="84" r="3.5" fill="currentColor"/>',
  "tabela-periodica": '<rect x="10" y="20" width="12" height="12"/><rect x="90" y="20" width="12" height="12"/><rect x="10" y="34" width="12" height="12"/><rect x="24" y="34" width="12" height="12"/>' + [52, 66, 80].map((x) => `<rect x="${x}" y="34" width="12" height="12"/>`).join("") + '<rect x="90" y="34" width="12" height="12"/>' + [10, 24, 38, 52, 66, 80, 90].map((x, i) => `<rect x="${x}" y="48" width="12" height="12"${i === 3 ? ' fill="currentColor"' : ""}/>`).join("") + [10, 24, 38, 52, 66, 80, 90].map((x) => `<rect class="secondary" x="${x}" y="62" width="12" height="12"/>`).join("") + '<path class="secondary" d="M24 84h64"/>',
  "ligacoes-quimicas": '<circle cx="38" cy="49" r="22"/><circle cx="74" cy="49" r="22"/><circle cx="56" cy="43" r="3" fill="currentColor"/><circle cx="56" cy="55" r="3" fill="currentColor"/><circle class="secondary" cx="22" cy="49" r="2.5" fill="currentColor"/><circle class="secondary" cx="90" cy="49" r="2.5" fill="currentColor"/><circle class="secondary" cx="38" cy="31" r="2.5" fill="currentColor"/><circle class="secondary" cx="74" cy="67" r="2.5" fill="currentColor"/>',
  "separacao-misturas": '<path d="M28 14h56L62 46v10H50V46z"/><path class="secondary" d="M34 20h44"/><path d="M56 60v8"/><path d="M34 70h44v20H34z"/><path class="secondary" d="M34 80h44"/><circle cx="46" cy="28" r="2.5" fill="currentColor"/><circle cx="58" cy="32" r="2.5" fill="currentColor"/><circle cx="68" cy="26" r="2.5" fill="currentColor"/>',
  "solucoes": '<path d="M30 14h52M36 14v62a8 8 0 0 0 8 8h24a8 8 0 0 0 8-8V14"/><path class="secondary" d="M36 44h40"/>' + [[46, 54], [58, 62], [66, 52], [52, 72], [64, 74], [44, 66]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="currentColor"/>`).join(""),
  "diluicao": '<path d="M12 30v46a6 6 0 0 0 6 6h18a6 6 0 0 0 6-6V30"/><path d="M70 22v54a6 6 0 0 0 6 6h18a6 6 0 0 0 6-6V22"/><path class="secondary" d="M12 54h30M70 40h30"/>' + [[22, 64], [32, 70], [27, 74], [80, 50], [92, 66], [84, 74]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="currentColor"/>`).join("") + '<path d="M46 52h18m-5-5 5 5-5 5"/>',
  "ph-indicadores": '<path d="M24 10v58a10 10 0 0 0 20 0V10M20 10h28"/><path class="secondary" d="M24 46h20"/><rect x="58" y="16" width="44" height="10" rx="2"/><rect x="58" y="30" width="44" height="10" rx="2" class="secondary"/><rect x="58" y="44" width="44" height="10" rx="2"/><path d="M58 70h44M66 66v8M80 66v8M94 66v8"/>',
  "reacoes-quimicas": '<path d="M46 12h20M50 12v24L28 78a6 6 0 0 0 5 9h46a6 6 0 0 0 5-9L62 36V12"/><path class="secondary" d="M38 62h36"/><circle cx="52" cy="72" r="3"/><circle cx="64" cy="66" r="2.5"/><circle cx="58" cy="52" r="2"/><path d="M56 6v-4M68 8l3-3M44 8l-3-3"/>',
  "balanceamento": '<path d="M56 14v66M36 86h40M22 28h68"/><path d="M22 28 10 56h24zM90 28 78 56h24z"/><path class="secondary" d="M10 56a12 6 0 0 0 24 0M78 56a12 6 0 0 0 24 0"/><circle cx="56" cy="14" r="4" fill="currentColor"/>',
  "estequiometria": '<circle cx="18" cy="42" r="7"/><circle cx="18" cy="60" r="7"/><path d="M32 51h8M36 47v8"/><circle cx="52" cy="51" r="7" fill="currentColor"/><path d="M64 51h18m-5-5 5 5-5 5"/><circle cx="92" cy="42" r="7"/><circle cx="104" cy="42" r="7" fill="currentColor"/><circle class="secondary" cx="92" cy="62" r="7"/><circle class="secondary" cx="104" cy="62" r="7" fill="currentColor"/><path class="secondary" d="M10 82h100"/>',
  "pilhas": '<path d="M14 30v50a6 6 0 0 0 6 6h22a6 6 0 0 0 6-6V30M64 30v50a6 6 0 0 0 6 6h22a6 6 0 0 0 6-6V30"/><path d="M24 24v40M88 24v40" stroke-width="3"/><path class="secondary" d="M38 52V36a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v16"/><path class="secondary" d="M14 56h34M64 56h34"/><path d="M24 24V12h64v12"/><rect x="48" y="6" width="16" height="12" rx="2" fill="currentColor"/>',
  "cinetica-quimica": '<path d="M14 10v76h88"/><path d="M18 22c16 0 22 40 40 52s30 6 40 6"/><path class="secondary" d="M18 50c20 0 30 18 46 24s24 6 34 6" stroke-dasharray="4 4"/><circle cx="30" cy="30" r="3" fill="currentColor"/>'
};
export function chemArtSvg(item) {
  return `<svg viewBox="0 0 112 98" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[item.id] || '<circle cx="56" cy="49" r="20"/>'}</svg>`;
}
