/* Diário dos BNs — Construção Molecular 3D: polaridade (representação qualitativa).
   • Dipolo de cada ligação: aponta para o átomo mais eletronegativo (convenção usada no ensino de Química:
     a seta vai do δ⁺ para o δ⁻); tamanho proporcional à diferença de eletronegatividade.
   • Pares isolados também contribuem (a nuvem do par fica de um lado só do átomo): é isso que torna a NH₃
     bem mais polar que a NF₃, que tem a mesma geometria.
   • O momento dipolar da molécula é a SOMA VETORIAL desses dipolos: ligações polares podem se cancelar
     pela simetria (CO₂, BF₃, CH₄, CCl₄ são apolares).
   As grandezas são relativas (unidade arbitrária), não valores em debye. */
import { en, byZ } from './dados.js?v=construcao-20261203-2';
import { vet as v } from './geometria.js?v=construcao-20261203-2';

const KQ = 0.16; // carga parcial por unidade de ΔEN (escala qualitativa)
export const LIMIAR_POLAR = 0.22;

export function cargasParciais(b, u) {
  const q = new Map();
  for (const id of u.ids) {
    const a = b.atomo(id), x = u.eletrons.info.get(id);
    let d = (u.eletrons.fechada ? x.f : 0) * 0.5 + (u.ids.length === 1 ? a.carga : 0);
    for (const n of b.vizinhos(id, 'covalente')) {
      const ea = en(a.z), eb = en(b.atomo(n.id).z);
      if (ea != null && eb != null) d += KQ * (eb - ea) * (n.lig.ordem === 1 ? 1 : 1 + 0.15 * (n.lig.ordem - 1));
    }
    q.set(id, d);
  }
  return q;
}

/* livres(id): domínios não ligantes do relaxador (direções dos pares isolados) */
export function dipolos(b, u, livres) {
  const ligacoes = [], pares = [];
  let res = [0, 0, 0];
  for (const l of u.ligacoes) {
    const A = b.atomo(l.a), B = b.atomo(l.b);
    const ea = en(A.z), eb = en(B.z);
    if (ea == null || eb == null || ea === eb) { ligacoes.push({ l, mag: 0 }); continue; }
    const [de, para] = ea < eb ? [A, B] : [B, A];
    const dir = v.norm(v.sub(para.p, de.p));
    const mag = Math.abs(ea - eb);
    ligacoes.push({ l, de: de.id, para: para.id, dir, mag });
    res = v.add(res, v.sc(dir, mag));
  }
  for (const id of u.ids) {
    const a = b.atomo(id);
    const k = byZ(a.z).period <= 2 ? 0.55 : 0.35;
    for (const d of livres(id)) {
      if (d.tipo !== 'par') continue;
      pares.push({ id, dir: d.u, mag: k });
      res = v.add(res, v.sc(d.u, k));
    }
  }
  // cargas formais (do + para o −): só em moléculas neutras com cargas separadas
  if (u.eletrons.fechada && u.carga === 0) {
    let c = [0, 0, 0];
    u.ids.forEach((id) => { c = v.add(c, b.atomo(id).p); });
    c = v.sc(c, 1 / u.ids.length);
    for (const id of u.ids) {
      const f = u.eletrons.info.get(id).f;
      if (f) res = v.add(res, v.sc(v.sub(b.atomo(id).p, c), -0.3 * f));
    }
  }
  let centro = [0, 0, 0];
  u.ids.forEach((id) => { centro = v.add(centro, b.atomo(id).p); });
  centro = v.sc(centro, 1 / Math.max(1, u.ids.length));
  const mag = v.len(res);
  return { ligacoes, pares, resultante: res, mag, centro, polar: u.ids.length > 1 && mag > LIMIAR_POLAR };
}

export function textoPolaridade(u, d) {
  if (u.ids.length === 1) return { chave: 'atomo', titulo: u.carga ? 'Íon' : 'Átomo isolado', texto: '' };
  const temPolar = d.ligacoes.some((x) => x.mag >= 0.4);
  if (d.polar) {
    const nivel = d.mag > 1.6 ? 'muito polar' : d.mag > 0.7 ? 'polar' : 'pouco polar';
    return { chave: 'polar', titulo: `Molécula ${nivel}`, texto: temPolar ? 'Os dipolos das ligações (e dos pares isolados) não se cancelam: a soma vetorial deixa um polo negativo e um positivo.' : 'Mesmo com ligações pouco polares, a distribuição de elétrons fica desigual (pares isolados e cargas formais).' };
  }
  return { chave: 'apolar', titulo: 'Molécula apolar', texto: temPolar ? 'As ligações são polares, mas a geometria é simétrica: os dipolos se cancelam e a soma vetorial é zero.' : 'As ligações são apolares ou quase apolares: não surgem polos.' };
}
