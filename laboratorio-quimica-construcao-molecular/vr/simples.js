/* Diário dos BNs — Construção molecular VR: as palavras curtas do óculos.
   O VR Box tem pouca nitidez: na interface só entram nomes grandes, símbolos e ícones. As frases continuam no
   laboratório convencional; aqui está a tradução de cada uma para uma ou duas palavras. */
export const maiusculas = (t) => String(t || '').toLocaleUpperCase('pt-BR').trim();

/* botões e rótulos do laboratório que são longos demais */
const CURTOS = [
  [/^[A-Z][a-z]?\s*átomo de (.+)/i, '$1'], [/^molécula na bancada/i, 'Molécula'], [/^exibição/i, 'Exibir'], [/^aprendizagem/i, 'Aprender'],
  [/^propriedades e geometria/i, 'Dados'], [/^propriedades, geometria/i, 'Detalhes'], [/^modelo e camadas/i, 'Modelo'],
  [/^bolas e varetas/i, 'Bolas'], [/^pares de elétrons/i, 'Pares'], [/^elétrons livres/i, 'Elétrons'], [/^átomos selecionados/i, 'Selecionados'],
  [/^reorganizar/i, 'Reorganizar'], [/^ver dipolos/i, 'Ver dipolos'], [/^selecionar mol/i, 'Selecionar'],
  [/^montar ret/i, 'Cristal'], [/^mudar para (.+)/i, '$1'], [/^remover liga/i, 'Remover'], [/^desfazer a transf/i, 'Desfazer'],
  [/^montar ao lado/i, 'Comparar'], [/^limpar a bancada/i, 'Limpar'], [/forças intermoleculares/i, 'Forças'],
  [/fórmulas? (estruturais|2d)/i, 'Fórmulas 2D'], [/^eletronegatividade/i, 'Eletroneg.'], [/^elétrons de valência/i, 'Valência'],
  [/^massa (molar|molecular)/i, 'Massa'], [/^massa atômica/i, 'Massa'], [/^número atômico/i, 'Número'], [/^ângulos?( de ligação)?/i, 'Ângulo'],
  [/^duplicar/i, 'Duplicar'], [/^excluir|^apagar/i, 'Apagar'], [/^separar/i, 'Separar'], [/^limpar/i, 'Limpar'], [/^ajustar átomo/i, 'Ajustar'],
  [/^mover/i, 'Mover'], [/^girar/i, 'Girar'], [/^desfazer/i, 'Desfazer'], [/^refazer/i, 'Refazer'], [/^centralizar/i, 'Centro'],
  [/^aproximar/i, 'Perto'], [/^afastar/i, 'Longe'], [/^construir|^geometria/i, 'Geometria'], [/^polaridade/i, 'Polaridade'], [/^experimentos?/i, 'Testes']
];
export function curto(t) {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  for (const [re, por] of CURTOS) { const m = s.match(re); if (m) return por.replace('$1', m[1] || ''); }
  return s;
}
/** texto solto que se lê num relance (até 4 palavras); o resto não aparece no óculos */
export const eCurto = (t) => { const s = String(t || '').trim(); return s.length <= 24 && s.split(/\s+/).length <= 4; };

/* nomes dos experimentos no menu Testes */
export const TESTES_CURTOS = { agua: 'Água', 'h2o-co2': 'H₂O × CO₂', metano: 'Metano', nacl: 'Sal NaCl', metal: 'Metal', ligh: 'Ponte de H' };

/* passos dos experimentos guiados (ui/experimentos.js), na mesma ordem */
export const PASSOS_CURTOS = {
  agua: ['O + 2 H', 'Ligar', 'Selecionar', 'Polaridade'],
  'h2o-co2': ['Fazer H₂O', 'Fazer CO₂', 'Polaridade', 'Selecionar CO₂'],
  metano: ['C + 4 H', '4 ligações', 'Selecionar', '5º H'],
  nacl: ['Na + Cl', 'Iônica', 'Selecionar íons', 'Cristal'],
  metal: ['Átomos de metal', 'Metálica', '12 átomos', 'Outro metal'],
  ligh: ['Fazer H₂O', 'Duplicar', 'Forças', 'Aproximar']
};

/* avisos (do laboratório e do VR): a primeira regra que casar vira o aviso grande */
const AVISOS = [
  [/^átomo preso/i, 'Preso'], [/^átomo posicionado/i, 'Solto ✓'], [/^solte o átomo antes/i, 'Solte antes'], [/^o átomo voltou/i, 'Voltou'],
  [/passo concluído \((\d+) de (\d+)/i, (m) => `Passo ${m[1]}/${m[2]} ✓`], [/experimento concluído/i, 'Concluído ✓'],
  [/controle .*desconectado|desconectado/i, 'Sem controle'], [/controle .*conectado/i, 'Controle ✓'], [/^bem-vindo/i, 'Bem-vindo'],
  [/visão recentrada/i, 'Centrado'], [/^menu/i, 'Menu'], [/você pegou um átomo de ([\p{L}]+)/iu, (m) => m[1]],
  [/^([\p{L}]+) \((\w{1,2})\) na bancada|^([\p{L}]+) adicionado/iu, (m) => `${m[2] || ''} ${m[1] || m[3]} ✓`],
  [/cedeu|transferência/i, 'Ligação iônica'], [/(?:ligação covalente |ligação \S+ é )(simples|dupla|tripla)/i, (m) => `Ligação ${m[1]}`],
  [/metálica/i, 'Ligação metálica'], [/ligações? .*removid/i, 'Ligação removida'], [/removid/i, 'Removido'], [/cancelad/i, 'Cancelado'],
  [/desfeita/i, 'Desfeito'], [/refeita/i, 'Refeito'], [/bancada limpa/i, 'Limpo'], [/cópia criada/i, 'Duplicado'], [/separadas/i, 'Separado'],
  [/ret[ií]culo|cristal/i, 'Cristal'], [/(\d+) átomos? selecionados?/i, (m) => `${m[1]} selecionado${m[1] > 1 ? 's' : ''}`], [/átomo selecionado/i, 'Selecionado'],
  [/nada selecionado/i, 'Selecione'], [/escolha dois/i, 'Escolha 2 átomos'], [/escolha uma ligação/i, 'Mire a ligação'],
  [/adicionar elemento/i, 'Elementos'], [/não (é|pode|há|forma|dá|foi)|precisa|impossível/i, 'Não permitido']
];
export function curtoAviso(titulo, texto = '') {
  const t = `${titulo || ''} ${texto || ''}`.replace(/\s+/g, ' ').trim();
  for (const [re, por] of AVISOS) { const m = t.match(re); if (m) return maiusculas(typeof por === 'function' ? por(m) : por); }
  const primeira = String(titulo || '').split(/[.;:!?—(]/)[0].trim().split(/\s+/).slice(0, 3).join(' ');
  return maiusculas(curto(primeira));
}
