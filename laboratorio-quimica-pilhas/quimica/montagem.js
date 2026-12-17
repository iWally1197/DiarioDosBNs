/* Diário dos BNs — Laboratório de Pilhas: montagem livre e diagnóstico (puro, sem desenho).
   Montagem: {
     bequer: { A: null | { agua: true } | { metal, anion, c }, B: … },   c = [cátion] em mol/L
     eletrodos: [{ metal, local: null | 'A' | 'B' }, { metal, local }],  // eletrodo 1 → fio do COM, eletrodo 2 → fio do V
     ponte: null | id da ponte, voltimetro: boolean, fios: [boolean, boolean], T }
   diagnosticar(m) devolve o estado ('pilha' | 'incompleta' | 'nao-convencional'), a lista de problemas na ordem em
   que se monta uma pilha (eletrodos → soluções → ponte → voltímetro → fios), com o motivo e a orientação, e a
   leitura SÓ quando ela pode ser prevista (pilha montada certa). Montagens não convencionais são explicadas, mas não
   recebem número: o potencial delas não segue a equação de Nernst do par metal/íon. */
import { METAIS, ANIONS, PONTES, sal } from './dados.js?v=pilhas-20261217-4';
import { analisarPilha, compatibilidade } from './pilha.js?v=pilhas-20261217-4';

const nome = (m) => METAIS[m].nome.toLowerCase();
const ion = (m) => `${m}${METAIS[m].carga === 1 ? '⁺' : METAIS[m].carga === 2 ? '²⁺' : '³⁺'}`;
const mdc = (a, b) => (b ? mdc(b, a % b) : a);

export const montagemVazia = () => ({ bequer: { A: null, B: null }, eletrodos: [{ metal: 'Zn', local: null }, { metal: 'Cu', local: null }], ponte: null, voltimetro: false, fios: [false, false], T: 25 });
export const montagemDaniell = () => ({
  bequer: { A: { metal: 'Zn', anion: 'sulfato', c: 1 }, B: { metal: 'Cu', anion: 'sulfato', c: 1 } },
  eletrodos: [{ metal: 'Zn', local: 'A' }, { metal: 'Cu', local: 'B' }], ponte: 'KNO3', voltimetro: true, fios: [true, true], T: 25
});

/* equação da reação direta entre um metal e o cátion de outro metal (balanceada pela carga) */
function reacaoDireta(metal, cation) {
  const za = METAIS[metal].carga, zc = METAIS[cation].carga, n = za / mdc(za, zc) * zc, ka = n / za, kc = n / zc;
  const k = (x) => (x === 1 ? '' : `${x} `);
  return `${k(ka)}${metal}(s) + ${k(kc)}${ion(cation)}(aq) → ${k(ka)}${ion(metal)}(aq) + ${k(kc)}${cation}(s)`;
}

export function diagnosticar(m) {
  const problemas = [];
  const add = (codigo, nivel, titulo, texto, correcao) => problemas.push({ codigo, nivel, titulo, texto, correcao });
  const [el1, el2] = m.eletrodos;

  // 1. eletrodos no lugar
  m.eletrodos.forEach((e, i) => {
    if (!e.local) add('eletrodo-fora', 'erro', `Eletrodo ${i + 1} fora dos béqueres`, `A chapa de ${nome(e.metal)} está sobre a mesa. Um eletrodo só participa da pilha mergulhado numa solução.`, `Coloque a chapa de ${nome(e.metal)} no béquer ${i === 0 ? 'A' : 'B'}.`);
  });
  const mesmo = el1.local && el1.local === el2.local;
  if (mesmo) add('mesmo-bequer', 'limitacao', 'Os dois eletrodos no mesmo béquer', `Sem duas meias-células separadas, a pilha de Daniell deixa de existir: o metal mais reativo fica em contato direto com os íons da solução e a troca de elétrons acontece na própria superfície, sem passar pelo fio. Um voltímetro real mostraria uma tensão instável, que não dá para prever com a equação de Nernst.`, 'Coloque cada eletrodo no seu béquer e ligue os béqueres com a ponte salina.');

  // 2. soluções
  const usados = [...new Set(m.eletrodos.map((e) => e.local).filter(Boolean))];
  for (const [i, e] of m.eletrodos.entries()) {
    if (!e.local) continue;
    const b = m.bequer[e.local];
    if (!b) { add('bequer-vazio', 'erro', `Béquer ${e.local} vazio`, `O eletrodo ${i + 1} está num béquer sem solução: sem íons, não há meia-célula.`, `Encha o béquer ${e.local} com uma solução de um sal de ${nome(e.metal)} (por exemplo, ${sal(e.metal, METAIS[e.metal].solucao.padrao).formula}).`); continue; }
    if (b.agua) { add('agua', 'limitacao', `Água destilada no béquer ${e.local}`, `Água destilada quase não conduz eletricidade e não tem íons ${ion(e.metal)}: o potencial do eletrodo de ${nome(e.metal)} fica indefinido e a resistência da célula, enorme.`, `Troque a água por uma solução de ${sal(e.metal, METAIS[e.metal].solucao.padrao).formula}.`); continue; }
    try { sal(b.metal, b.anion); } catch (err) { add('sal-impossivel', 'erro', `Solução impossível no béquer ${e.local}`, err.message, 'Escolha um ânion que forme sal solúvel com esse metal.'); continue; }
    if (b.metal !== e.metal) {
      if (METAIS[b.metal].E0 > METAIS[e.metal].E0) add('reacao-direta', 'limitacao', `Reação direta no béquer ${e.local}`, `O ${nome(e.metal)} reage diretamente com os íons ${ion(b.metal)} da solução: ${reacaoDireta(e.metal, b.metal)}. O ${nome(b.metal)} se deposita sobre a própria chapa e os elétrons não passam pelo fio — a energia vira calor, não corrente.`, `Use no béquer ${e.local} uma solução de um sal de ${nome(e.metal)}.`);
      else add('sem-ion-proprio', 'limitacao', `Eletrodo sem o próprio íon no béquer ${e.local}`, `O ${nome(e.metal)} não reage com ${ion(b.metal)} (o ${nome(e.metal)} é menos reativo), mas a solução não tem íons ${ion(e.metal)}. Sem eles, o potencial do eletrodo não é dado pela equação de Nernst do par ${ion(e.metal)}/${e.metal}: o valor medido seria instável e dependeria de impurezas e do oxigênio dissolvido.`, `Use no béquer ${e.local} uma solução de um sal de ${nome(e.metal)}.`);
    }
  }

  // 3. ponte salina
  if (!mesmo) {
    if (!m.ponte) add('sem-ponte', 'erro', 'Sem ponte salina', 'Os dois béqueres não estão ligados por dentro: os íons não conseguem passar de uma solução para a outra, o circuito fica aberto e não há corrente. A tensão lida não tem significado (um voltímetro real oscila perto de zero).', 'Coloque uma ponte salina entre os béqueres A e B (KNO₃ serve para quase todas as soluções).');
    else if (!m.bequer.A || !m.bequer.B) add('ponte-sem-par', 'erro', 'Ponte salina com uma ponta no vazio', 'A ponte precisa mergulhar nas duas soluções para levar íons de uma para a outra.', 'Encha os dois béqueres antes de usar a ponte.');
    else for (const l of usados) {
      const b = m.bequer[l];
      if (!b || b.agua) continue;
      const cp = compatibilidade(m.ponte, { metal: b.metal, c: b.c });
      for (const p of cp.problemas) add('ponte-incompativel', 'atencao', `Ponte incompatível com o béquer ${l}`, p.texto, 'Troque por uma ponte de nitrato (KNO₃, NaNO₃ ou NH₄NO₃).');
    }
  }

  // 4. voltímetro e fios
  if (!m.voltimetro) add('sem-voltimetro', 'erro', 'Sem voltímetro', 'A pilha pode existir, mas sem um voltímetro no circuito não há como ler a diferença de potencial.', 'Coloque o voltímetro na bancada e ligue um fio de cada eletrodo a ele.');
  else m.fios.forEach((f, i) => {
    if (!f) add('fio-solto', 'erro', `Fio do eletrodo ${i + 1} solto`, `O circuito externo está aberto: sem o fio entre o eletrodo ${i + 1} e o borne ${i === 0 ? 'COM' : 'V'}, os elétrons não têm caminho e o voltímetro não mede nada.`, `Ligue o fio do eletrodo ${i + 1} ao borne ${i === 0 ? 'COM (preto)' : 'V (vermelho)'}.`);
  });

  const erro = problemas.some((p) => p.nivel === 'erro'), lim = problemas.some((p) => p.nivel === 'limitacao');
  const estado = erro ? 'incompleta' : lim ? 'nao-convencional' : 'pilha';
  let pilha = null, leitura = null;
  if (estado === 'pilha') {
    const b1 = m.bequer[el1.local], b2 = m.bequer[el2.local];
    pilha = analisarPilha({ e1: { metal: el1.metal, anion: b1.anion, c: b1.c }, e2: { metal: el2.metal, anion: b2.anion, c: b2.c }, ponte: m.ponte, T: m.T ?? 25 });
    leitura = pilha.leituraV;
  }
  return { estado, problemas, pilha, leitura };
}

/* soluções que o aluno pode escolher na montagem livre: água destilada e todos os sais solúveis dos 8 metais */
export function solucoesDisponiveis() {
  const out = [{ id: 'agua', rotulo: 'Água destilada', valor: { agua: true } }];
  for (const metal of Object.keys(METAIS)) for (const anion of Object.keys(ANIONS)) {
    try { const s = sal(metal, anion); out.push({ id: `${metal}-${anion}`, rotulo: `${s.formula} — ${s.nome}`, valor: { metal, anion } }); } catch { /* sal impossível: fora da lista */ }
  }
  return out;
}
export { PONTES };
