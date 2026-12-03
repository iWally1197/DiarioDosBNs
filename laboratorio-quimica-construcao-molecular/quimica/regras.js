/* Diário dos BNs — Construção Molecular 3D: que ligações dois átomos podem formar.
   A decisão usa a natureza dos elementos (metal, ametal, semimetal, gás nobre), a diferença de
   eletronegatividade, as valências (valencia.js) e a contabilidade de elétrons (analise.js).
   Devolve só as opções possíveis e, à parte, as impossíveis com o motivo — para o estudante entender
   por que uma combinação não forma uma substância estável. */
import { byZ, en, classe, ehMetal, cargasIon, cargaAnion, estruturaMetal } from './dados.js?v=construcao-20261203-2';
import { valencia, checarValencia, ordemMaxPar, motivoOrdem, PARCEIROS_METAL_COV } from './valencia.js?v=construcao-20261203-2';
import { analisarBancada, capacidadeIonica } from './analise.js?v=construcao-20261203-2';

const nome = (z) => byZ(z).name.toLowerCase();
const fmt = (x) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const deltaEN = (za, zb) => (en(za) != null && en(zb) != null ? Math.abs(en(za) - en(zb)) : null);

export function polaridadeLigacao(za, zb, tipo = 'covalente') {
  const d = deltaEN(za, zb);
  if (tipo === 'metalica') return { chave: 'metalica', texto: 'Não se aplica (elétrons deslocalizados entre todos os átomos)' };
  if (tipo === 'ionica') return { chave: 'ionica', texto: 'Íons com cargas opostas: atração eletrostática, sem par compartilhado' };
  if (d == null) return { chave: '?', texto: 'Sem eletronegatividade definida' };
  if (za === zb) return { chave: 'apolar', texto: 'Apolar: átomos iguais atraem os elétrons igualmente' };
  if (d < 0.4) return { chave: 'apolar', texto: `Praticamente apolar (ΔEN = ${fmt(d)} < 0,4)` };
  if (d < 1.7) return { chave: 'polar', texto: `Polar (ΔEN = ${fmt(d)}): o par fica mais perto do ${nome(en(za) > en(zb) ? za : zb)}` };
  return { chave: 'muito-polar', texto: `Muito polar (ΔEN = ${fmt(d)}): ligação com forte caráter iônico` };
}

/* elementos de estudo limitado: superpesados e actinídeos depois do urânio */
const limitado = (z) => z >= 97 || byZ(z).superheavy;

/* opções de ligação entre os átomos a e b (ids). Se já houver ligação entre eles, as opções a alteram. */
export function opcoesLigacao(b, ia, ib, an = null) {
  const A = b.atomo(ia), B = b.atomo(ib);
  const za = A.z, zb = B.z, sa = byZ(za).symbol, sb = byZ(zb).symbol;
  const ops = [], nao = [];
  const ja = b.entre(ia, ib);
  const out = (extra = {}) => ({ opcoes: ops, indisponiveis: nao, existente: ja, ...extra });
  if (ia === ib) return out({ aviso: 'Escolha dois átomos diferentes.' });
  const analise = an || analisarBancada(b);
  for (const [z, s] of [[za, sa], [zb, sb]]) {
    if (limitado(z)) return out({ aviso: `O ${nome(z)} (${s}) é um elemento sintético do qual só se produziram poucos átomos, de vida muito curta: sua química quase não pôde ser estudada. A bancada não representa ligações com ele.` });
    if (classe(z) === 'gas-nobre' && !valencia(z)) return out({ aviso: `O ${nome(z)} é um gás nobre: sua camada de valência já está completa e ele não forma ligações químicas estáveis.` });
  }
  const ca = classe(za), cb = classe(zb);
  const metA = ca === 'metal', metB = cb === 'metal';
  const d = deltaEN(za, zb);

  /* ---------- metálica ---------- */
  if (metA && metB) {
    if (ja?.tipo === 'ionica') return out({ aviso: 'Já existe uma ligação iônica entre esses átomos.' });
    const ea = estruturaMetal(za), eb = estruturaMetal(zb);
    if (!ea || !eb) nao.push({ tipo: 'metalica', motivo: `Não há dados confiáveis sobre a estrutura do ${nome(!ea ? za : zb)} metálico.` });
    else if (A.grupo != null && A.grupo === B.grupo) nao.push({ tipo: 'metalica', motivo: 'Os dois átomos já fazem parte da mesma estrutura metálica.' });
    else ops.push({ tipo: 'metalica', rotulo: 'Ligação metálica', detalhe: za === zb ? `Os átomos de ${nome(za)} se organizam num retículo, com elétrons deslocalizados` : `Liga metálica de ${nome(za)} e ${nome(zb)} (representação simplificada)`, recomendada: true });
    nao.push({ tipo: 'covalente', motivo: 'Dois metais não formam ligação covalente localizada: compartilham os elétrons de valência com todos os vizinhos (ligação metálica).' });
    nao.push({ tipo: 'ionica', motivo: 'Entre metais não há transferência de elétrons: os dois tendem a perder elétrons.' });
    return out();
  }

  /* ---------- iônica (metal + ametal formador de ânion, ou cátion/ânion poliatômicos) ---------- */
  const capA = capacidadeIonica(b, ia, analise), capB = capacidadeIonica(b, ib, analise);
  let doador = null, receptor = null;
  if (capA.ceder > 0 && capB.receber > 0) { doador = A; receptor = B; }
  else if (capB.ceder > 0 && capA.receber > 0) { doador = B; receptor = A; }
  const metal = metA ? A : metB ? B : null, outro = metal === A ? B : A;
  if (ja?.tipo === 'ionica') {
    ops.push({ tipo: 'desfazer-ionica', rotulo: 'Desfazer a transferência', detalhe: 'Os elétrons voltam e os átomos ficam neutros' });
    return out();
  }
  if (ja?.tipo === 'metalica') return out();
  if (metal) {
    const vm = valencia(metal.z);
    if (!cargasIon(metal.z).length) nao.push({ tipo: 'ionica', motivo: `Não há dados de íons estáveis do ${nome(metal.z)}.` });
    else if (metal.grupo != null) nao.push({ tipo: 'ionica', motivo: `Este átomo de ${nome(metal.z)} está numa estrutura metálica. Use um átomo isolado.` });
    else if (doador && byZ(receptor.z).symbol === 'H' && !(byZ(doador.z).group <= 2) ) {
      nao.push({ tipo: 'ionica', motivo: `Só os metais dos grupos 1 e 2 formam hidretos iônicos (com o íon H⁻). Os hidretos dos outros metais têm ligações mais complexas, que esta bancada não representa.` });
    } else if (doador) {
      const n = Math.min(doador === A ? capA.ceder : capB.ceder, receptor === A ? capA.receber : capB.receber);
      const ionica = { tipo: 'ionica', rotulo: 'Ligação iônica', transf: n, doador: doador.id, receptor: receptor.id,
        detalhe: `O ${byZ(doador.z).symbol} cede ${n} ${n === 1 ? 'elétron' : 'elétrons'} ao ${byZ(receptor.z).symbol}${b.vizinhos(receptor.id, 'covalente').length ? ' (do grupo poliatômico)' : ''}`,
        recomendada: d == null || d >= 1.7 || !(vm?.metal && PARCEIROS_METAL_COV.has(byZ(outro.z).symbol)) };
      if (d != null && d < 1.5) ionica.nota = `ΔEN = ${fmt(d)}: a ligação real tem caráter covalente considerável.`;
      ops.push(ionica);
    } else {
      const qa = cargaAnion(outro.z);
      const cm = capacidadeIonica(b, metal.id, analise), co = capacidadeIonica(b, outro.id, analise);
      if (!cm.ceder) nao.push({ tipo: 'ionica', motivo: metal.carga ? `O ${byZ(metal.z).symbol} já cedeu os elétrons que costuma ceder (forma ${byZ(metal.z).symbol}${metal.carga > 1 ? metal.carga : ''}⁺).` : `Este átomo de ${nome(metal.z)} participa de ligações covalentes.` });
      else if (!co.receber) nao.push({ tipo: 'ionica', motivo: qa == null && !b.vizinhos(outro.id, 'covalente').length ? `O ${nome(outro.z)} não forma ânions simples estáveis (carbetos, silicetos e boretos têm ligações mais complexas).` : `O ${byZ(outro.z).symbol} já completou sua camada de valência: não recebe mais elétrons.` });
    }
    // covalente com metal: só os metais cujas ligações com H, halogênios e C são essencialmente covalentes
    if (vm?.metal && PARCEIROS_METAL_COV.has(byZ(outro.z).symbol) && (d == null || d < 1.8)) addCovalentes(b, A, B, ops, nao, metal);
    else if (!ops.length && !nao.some((x) => x.tipo === 'ionica')) nao.push({ tipo: 'ionica', motivo: `O ${nome(metal.z)} e o ${nome(outro.z)} não formam um composto iônico simples representável aqui.` });
    if (!vm?.metal || !PARCEIROS_METAL_COV.has(byZ(outro.z).symbol)) nao.push({ tipo: 'covalente', motivo: `O ${nome(metal.z)} perde elétrons com facilidade (eletronegatividade ${fmt(en(metal.z) ?? 0)}): com o ${nome(outro.z)} ele não compartilha pares — forma íons.` });
    nao.push({ tipo: 'metalica', motivo: 'Ligação metálica só acontece entre átomos de metais.' });
    return out();
  }
  // ametal + ametal: covalente; e iônica entre grupos poliatômicos já carregáveis (ex.: NH₄ + Cl)
  if (doador && !b.vizinhos(receptor.id, 'covalente').length && !['F', 'Cl', 'Br', 'I', 'S'].includes(byZ(receptor.z).symbol)) doador = null;
  if (doador) {
    const n = Math.min(doador === A ? capA.ceder : capB.ceder, receptor === A ? capA.receber : capB.receber);
    ops.push({ tipo: 'ionica', rotulo: 'Ligação iônica', transf: n, doador: doador.id, receptor: receptor.id, detalhe: `O grupo do ${byZ(doador.z).symbol} cede ${n} ${n === 1 ? 'elétron' : 'elétrons'} ao ${byZ(receptor.z).symbol} (forma íons poliatômicos)` });
  }
  addCovalentes(b, A, B, ops, nao, null);
  nao.push({ tipo: 'metalica', motivo: 'Ligação metálica só acontece entre átomos de metais.' });
  if (!doador) nao.push({ tipo: 'ionica', motivo: d != null && d >= 1.7 ? 'Mesmo com grande diferença de eletronegatividade, dois ametais compartilham elétrons (ligação covalente polar).' : 'Entre ametais não há transferência completa de elétrons: eles compartilham pares (ligação covalente).' });
  return out();
}

function addCovalentes(b, A, B, ops, nao, metal) {
  const ja = b.entre(A.id, B.id);
  const za = A.z, zb = B.z;
  if (ja && ja.tipo !== 'covalente') return;
  const max = metal ? 1 : ordemMaxPar(za, zb);
  const ligs = (X, outro, o) => {
    const l = b.vizinhos(X.id, 'covalente').filter((v) => v.id !== outro.id).map((v) => [byZ(b.atomo(v.id).z).symbol, v.lig.ordem]);
    return [...l, [byZ(outro.z).symbol, o]];
  };
  const rot = { 1: 'Covalente simples', 2: 'Covalente dupla', 3: 'Covalente tripla' };
  const sim = { 1: 'um par compartilhado', 2: 'dois pares compartilhados', 3: 'três pares compartilhados' };
  for (let o = 1; o <= 3; o++) {
    if (ja && ja.ordem === o) { ops.push({ tipo: 'covalente', ordem: o, rotulo: rot[o], detalhe: 'Ligação atual', atual: true }); continue; }
    if (o > max) { nao.push({ tipo: 'covalente', ordem: o, motivo: motivoOrdem(za, zb, o) }); continue; }
    if (A.carga || B.carga) {
      const ion = A.carga ? A : B;
      if (!b.vizinhos(ion.id, 'covalente').length && !valencia(ion.z)?.metal) { nao.push({ tipo: 'covalente', ordem: o, motivo: `O ${byZ(ion.z).symbol}${ion.carga > 0 ? '⁺' : '⁻'} já completou a camada de valência ao formar o íon.` }); continue; }
    }
    const ra = checarValencia(za, ligs(A, B, o)), rb = checarValencia(zb, ligs(B, A, o));
    if (ra || rb) { nao.push({ tipo: 'covalente', ordem: o, motivo: ra || rb }); continue; }
    ops.push({ tipo: 'covalente', ordem: o, rotulo: rot[o], detalhe: `${sim[o][0].toUpperCase() + sim[o].slice(1)} entre ${byZ(za).symbol} e ${byZ(zb).symbol}`, recomendada: false });
  }
  if (ja) ops.push({ tipo: 'remover', rotulo: 'Remover ligação', detalhe: 'Os átomos ficam separados' });
  else {
    // sugere a ordem que completa os dois átomos ao mesmo tempo
    const cov = ops.filter((x) => x.tipo === 'covalente' && !x.atual);
    const falta = (X) => { const v = valencia(X.z); return v ? Math.max(1, v.base + (X.carga < 0 ? X.carga : 0) - b.somaOrdens(X.id)) : 1; };
    const alvo = Math.min(falta(A), falta(B));
    const rec = cov.find((x) => x.ordem === alvo) || cov[0];
    if (rec && !ops.some((x) => x.recomendada)) rec.recomendada = true;
  }
}

/* explicação da formação de uma ligação existente */
export function explicarLigacao(b, l) {
  const A = b.atomo(l.a), B = b.atomo(l.b);
  const sa = byZ(A.z).symbol, sb = byZ(B.z).symbol;
  if (l.tipo === 'ionica') {
    const d = b.atomo(l.doador), r = d === A ? B : A;
    return `O ${nome(d.z)} (EN ${fmt(en(d.z) ?? 0)}) perde ${l.transf === 1 ? 'um elétron' : `${l.transf} elétrons`} com facilidade; o ${byZ(r.z).symbol} (EN ${fmt(en(r.z) ?? 0)}) os recebe e completa a camada de valência. Formam-se íons de cargas opostas, que se atraem em todas as direções — por isso, no sólido, cada íon fica rodeado de vários íons de carga oposta (retículo cristalino). Não existe par de elétrons compartilhado.`;
  }
  if (l.tipo === 'metalica') return 'Cada átomo cede seus elétrons de valência a uma nuvem comum, que se espalha por toda a estrutura. Os cátions ficam presos pela atração dessa nuvem — a ligação é coletiva, não entre pares de átomos.';
  const pol = polaridadeLigacao(A.z, B.z);
  const n = { 1: 'um par', 2: 'dois pares', 3: 'três pares' }[l.ordem];
  const pi = l.ordem === 1 ? 'uma ligação σ (sigma)' : l.ordem === 2 ? 'uma σ e uma π (pi)' : 'uma σ e duas π';
  return `${sa} e ${sb} compartilham ${n} de elétrons (${2 * l.ordem} elétrons): ${pi}. ${pol.chave === 'apolar' ? 'Os elétrons ficam igualmente distribuídos entre os núcleos.' : `O ${nome(en(A.z) > en(B.z) ? A.z : B.z)}, mais eletronegativo, atrai mais o par: surgem cargas parciais δ⁻ nele e δ⁺ no outro átomo.`}`;
}

/* quais metais podem formar uma estrutura metálica juntos */
export function podeFormarMetal(b, ids) {
  const at = ids.map((id) => b.atomo(id)).filter(Boolean);
  if (at.length < 2) return { ok: false, motivo: 'Selecione pelo menos dois átomos de metal.' };
  const nm = at.find((a) => !ehMetal(a.z));
  if (nm) return { ok: false, motivo: `O ${nome(nm.z)} não é metal: só metais participam da ligação metálica.` };
  const lig = at.find((a) => b.ligacoesDe(a.id).some((l) => l.tipo !== 'metalica'));
  if (lig) return { ok: false, motivo: `O átomo de ${nome(lig.z)} já participa de outra ligação. Use átomos isolados.` };
  const sem = at.find((a) => !estruturaMetal(a.z) || limitado(a.z));
  if (sem) return { ok: false, motivo: `Não há dados confiáveis sobre a estrutura do ${nome(sem.z)} metálico.` };
  return { ok: true };
}
