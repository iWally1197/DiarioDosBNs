/* Diário dos BNs — Reações Químicas 3D: explicação da reação para o Ensino Médio (sem desenho).
   Tudo sai do resultado do motor (reacoes.js), das estruturas (estrutura.js) e das massas molares:
   ligações quebradas e formadas, reorganização dos átomos, Nox e conservação da massa. */
import { estrutura, textoCarga } from './estrutura.js?v=reacoes-20261216-1';
import { massaMolar, formatar } from './formula.js?v=reacoes-20261216-1';
import { bySymbol } from '../../laboratorio-quimica-construcao-molecular/quimica/dados.js?v=construcao-20261218-3';

const num = (x, d = 2) => x.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const nomeEl = (s) => (bySymbol.get(s.toLowerCase())?.name || s).toLowerCase();
const lista = (l) => (l.length <= 1 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
const SIMB = { 1: '–', 2: '=', 3: '≡' };
const HAL = new Set(['F', 'Cl', 'Br', 'I']);
const sinal = (q) => (q > 0 ? '+' : '') + q;
const ESTADO = { s: 'sólido', l: 'líquido', g: 'gás', aq: 'dissolvido em água' };
const CLASSE = { acido: 'ácido', base: 'base', sal: 'sal', oxido: 'óxido', hidrocarboneto: 'hidrocarboneto', alcool: 'álcool', simples: 'substância simples', agua: 'água', peroxido: 'peróxido', molecular: 'substância molecular' };

/* ligações de uma substância, sem repetição: [{ rotulo, tipo, ordem }] */
export function ligacoesDe(sub) {
  if (!sub) return [];
  const m = estrutura(sub);
  if (sub.tipo === 'metal') return [{ rotulo: `ligação metálica (${sub.formula})`, tipo: 'metalica', ordem: 0 }];
  const out = new Map();
  for (const l of m.ligacoes) {
    let rot;
    if (l.tipo === 'ionica') {
      const a = m.ions[m.atomos[l.a].ion], b = m.ions[m.atomos[l.b].ion];
      const [c, n] = a.cation ? [a, b] : [b, a];
      rot = `${c.formula}···${n.formula}`;
    } else {
      let [x, y] = [m.atomos[l.a].s, m.atomos[l.b].s];
      // ordem de escrita: H por último (O–H, C–H), exceto nos haletos de hidrogênio (H–Cl)
      if ((x === 'H' && !HAL.has(y)) || (y === 'H' && HAL.has(x))) [x, y] = [y, x];
      rot = x + SIMB[l.ordem] + y;
    }
    if (!out.has(rot)) out.set(rot, { rotulo: rot, tipo: l.tipo, ordem: l.ordem });
  }
  return [...out.values()];
}
const lado = (itens) => { const m = new Map(); for (const x of itens) for (const l of ligacoesDe(x.sub)) m.set(l.rotulo, l); return m; };
const tipoLig = (l) => (l.tipo === 'ionica' ? 'iônica' : l.tipo === 'metalica' ? 'metálica' : l.ordem === 1 ? 'covalente simples' : l.ordem === 2 ? 'covalente dupla' : 'covalente tripla');

/* explicar(resultado, coefs|null) → { titulo, classificacao, secoes: [{ titulo, texto }] } */
export function explicar(r, coefs = null) {
  const R = r.reagentes, P = r.produtos, t = r.tipo;
  const eq = (c) => `${R.map((x, i) => (c && c[i] > 1 ? c[i] : '') + x.formula).join(' + ')} → ${P.map((x, i) => (c && c[R.length + i] > 1 ? c[R.length + i] : '') + x.formula).join(' + ')}`;
  const secoes = [];
  const classif = [t.nomeCategoria, t.nome];
  if (r.redox) classif.push('reação de oxirredução (há mudança de Nox)');
  secoes.push({ titulo: 'Nome da reação', texto: `${t.nome}: ${eq(null)}.` });
  secoes.push({ titulo: 'Categoria e classificação', texto: `${classif.join(' · ')}. ${t.descricao}` });
  secoes.push({ titulo: 'O que aconteceu quimicamente', texto: [r.motivo, ...(r.condicoes.length ? [`Condições: ${r.condicoes.join('; ')}.`] : []), ...r.observacoes].join(' ') });
  const desc = (x) => `${x.formula} — ${x.sub ? x.sub.nome.toLowerCase() : 'fórmula fora da base'}${x.sub ? ` (${CLASSE[x.sub.classe] || x.sub.classe}${x.estado ? ', ' + ESTADO[x.estado] : ''})` : ''}`;
  secoes.push({ titulo: 'Substâncias que participaram (reagentes)', texto: R.map(desc).join('; ') + '.' });
  const prodTxt = P.map((x) => desc(x) + (x.estado === 's' && t.categoria === 'D' ? ' — forma um precipitado' : x.estado === 'g' && t.categoria === 'D' ? ' — sai como gás' : '')).join('; ');
  secoes.push({ titulo: 'Produtos formados', texto: prodTxt + '.' });

  // ligações
  const LR = lado(R), LP = lado(P);
  const quebradas = [...LR.values()].filter((l) => !LP.has(l.rotulo)), formadas = [...LP.values()].filter((l) => !LR.has(l.rotulo)), mantidas = [...LR.values()].filter((l) => LP.has(l.rotulo));
  const fmt = (l) => `${l.rotulo} (${tipoLig(l)})`;
  const lig = [];
  if (t.categoria === 'D' && R.every((x) => x.estado === 'aq')) lig.push('Em água, os compostos iônicos e os ácidos já estão separados em íons (dissociação e ionização); a reação acontece quando alguns íons se juntam num novo produto.');
  if (quebradas.length) lig.push(`Ligações quebradas nos reagentes: ${lista(quebradas.map(fmt))}.`);
  if (formadas.length) lig.push(`Ligações formadas nos produtos: ${lista(formadas.map(fmt))}.`);
  if (mantidas.length) lig.push(`Continuam existindo: ${lista(mantidas.map(fmt))}${t.categoria === 'D' ? ' — na dupla troca os íons poliatômicos e as ligações dentro deles não se desfazem; só os parceiros mudam' : ''}.`);
  if (!lig.length) lig.push('Nenhum tipo de ligação novo aparece: os íons só trocam de parceiros.');
  lig.push('Quebrar ligações consome energia e formar ligações libera energia; o saldo decide se a reação libera ou absorve calor.');
  if (R.some((x) => !x.sub)) lig.push('Para a fórmula fora da base, o laboratório não conhece a estrutura e não lista as ligações.');
  secoes.push({ titulo: 'Ligações reorganizadas', texto: lig.join(' ') });

  // átomos
  const els = [];
  for (const x of [...R, ...P]) for (const e of x.contagem.keys()) if (!els.includes(e)) els.push(e);
  if (coefs) {
    const cont = (lst, off) => (e) => lst.reduce((s, x, i) => s + (x.contagem.get(e) || 0) * coefs[off + i], 0);
    const cr = cont(R, 0);
    secoes.push({ titulo: 'Como os átomos foram reorganizados', texto: `Na equação balanceada ${eq(coefs)}, ${lista(els.map((e) => `${cr(e)} ${cr(e) === 1 ? 'átomo' : 'átomos'} de ${nomeEl(e)}`))} aparecem antes e depois. Nenhum átomo foi criado ou destruído: as ligações mudaram e os mesmos átomos formaram substâncias novas.` });
  } else {
    secoes.push({ titulo: 'Como os átomos foram reorganizados', texto: `Os átomos de ${lista(els.map(nomeEl))} dos reagentes são os mesmos que aparecem nos produtos, ligados de outro jeito. A equação ainda não está balanceada: use a área de balanceamento para que cada elemento tenha o mesmo número de átomos dos dois lados.` });
  }
  if (r.redox) {
    const ox = r.redox.oxidados.map((x) => `${nomeEl(x.el)} (Nox ${sinal(x.de)} → ${sinal(x.para)})`), rd = r.redox.reduzidos.map((x) => `${nomeEl(x.el)} (Nox ${sinal(x.de)} → ${sinal(x.para)})`);
    secoes.push({ titulo: 'Oxidação e redução', texto: `${ox.length ? `Oxidou (perdeu elétrons): ${lista(ox)}. ` : ''}${rd.length ? `Reduziu (ganhou elétrons): ${lista(rd)}. ` : ''}${r.redox.eletrons ? `Cada fórmula do reagente que contém o elemento reduzido recebe ${num(r.redox.eletrons, Number.isInteger(r.redox.eletrons) ? 0 : 2)} ${r.redox.eletrons === 1 ? 'elétron' : 'elétrons'}. ` : ''}Os elétrons cedidos por quem se oxida são exatamente os recebidos por quem se reduz.` });
  }
  // massa
  let massa = 'A lei de conservação da massa (Lavoisier, 1789) diz que, num sistema fechado, a massa total dos reagentes é igual à dos produtos, porque os átomos só se reorganizam. ';
  if (coefs) {
    const mr = R.reduce((s, x, i) => s + coefs[i] * massaMolar(x.contagem), 0), mp = P.reduce((s, x, i) => s + coefs[R.length + i] * massaMolar(x.contagem), 0);
    massa += `Com os coeficientes da equação balanceada: reagentes ${num(mr)} g e produtos ${num(mp)} g (1 mol de cada substância por unidade de coeficiente). É por isso que a equação precisa estar balanceada.`;
  } else massa += 'Só a equação balanceada mostra essa igualdade: balanceie para conferir as massas.';
  secoes.push({ titulo: 'Conservação da massa', texto: massa });
  return { titulo: `${t.nome}: ${eq(coefs)}`, classificacao: classif.join(' · '), secoes };
}
export { formatar, textoCarga };
