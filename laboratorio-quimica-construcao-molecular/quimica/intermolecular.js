/* Diário dos BNs — Construção Molecular 3D: forças intermoleculares entre as estruturas da bancada.
   São interações ENTRE moléculas, muito mais fracas que as ligações químicas DENTRO delas:
   • Ligação de hidrogênio: H ligado a N, O ou F de uma molécula, atraído por um par isolado de N, O ou F de
     outra (distância H···X de ≈ 1,6 a 2,5 Å e ângulo X–H···X próximo de 180°).
   • Dipolo-dipolo: o polo δ⁺ de uma molécula polar atrai o polo δ⁻ de outra.
   • Dispersão de London: dipolos instantâneos, presentes entre TODAS as moléculas (as únicas nas apolares);
     crescem com o número de elétrons (moléculas maiores, mais polarizáveis).
   • Íon-dipolo: um íon atrai o polo de carga oposta de uma molécula polar (ex.: Na⁺ e a água). */
import { raioVdW } from './dados.js?v=construcao-20261209-1';
import { vet as v, angulo } from './geometria.js?v=construcao-20261209-1';

const NOF = new Set([7, 8, 9]);
export const TIPOS_IMF = {
  'lig-h': { nome: 'Ligação de hidrogênio', curto: 'Lig. de hidrogênio', forca: 3 },
  'ion-dipolo': { nome: 'Íon-dipolo', curto: 'Íon-dipolo', forca: 4 },
  dipolo: { nome: 'Dipolo-dipolo', curto: 'Dipolo-dipolo', forca: 2 },
  london: { nome: 'Dispersão de London', curto: 'London', forca: 1 }
};

/* pol: Map índice da unidade → { d: dipolos, q: cargas parciais } */
export function interacoes(b, A, pol) {
  const out = [];
  const us = A.unidades.map((u, i) => ({ u, i, p: pol.get(i) }))
    .filter((x) => x.u.ids.length > 1 || x.u.carga !== 0)
    .filter((x) => !x.u.ids.some((id) => b.atomo(id).grupo != null));
  const ligH = new Set();
  for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) {
    const M = us[i], N = us[j];
    // proximidade: par de átomos mais próximo
    let perto = null;
    for (const a of M.u.ids) for (const c of N.u.ids) {
      const A1 = b.atomo(a), C1 = b.atomo(c);
      const d = v.len(v.sub(A1.p, C1.p)) - (raioVdW(A1.z) + raioVdW(C1.z)) / 100;
      if (!perto || d < perto.d) perto = { d, a, c };
    }
    if (!perto || perto.d > 1.4) continue;
    // íon-dipolo
    const ion = M.u.ids.length === 1 && M.u.carga ? M : N.u.ids.length === 1 && N.u.carga ? N : null;
    if (ion) {
      const mol = ion === M ? N : M;
      if (mol.u.ids.length > 1 && mol.p?.d.polar) {
        const qi = ion.u.carga, ia = ion.u.ids[0];
        let alvo = null;
        for (const id of mol.u.ids) {
          const q = mol.p.q.get(id);
          if (Math.sign(q) === -Math.sign(qi) && Math.abs(q) > 0.05) {
            const d = v.len(v.sub(b.atomo(id).p, b.atomo(ia).p));
            if (d < 3.6 && (!alvo || d < alvo.d)) alvo = { d, id };
          }
        }
        if (alvo) out.push({ tipo: 'ion-dipolo', a: ia, b: alvo.id, um: ion.i, outro: mol.i, dist: alvo.d });
      }
      if (M.u.ids.length === 1 && N.u.ids.length === 1) continue;
    }
    // ligações de hidrogênio (nos dois sentidos)
    let achouH = false;
    for (const [D, R] of [[M, N], [N, M]]) {
      for (const h of D.u.ids) {
        const H = b.atomo(h);
        if (H.z !== 1) continue;
        const dn = b.vizinhos(h, 'covalente').find((n) => NOF.has(b.atomo(n.id).z));
        if (!dn) continue;
        for (const ac of R.u.ids) {
          const X = b.atomo(ac);
          if (!NOF.has(X.z)) continue;
          const info = R.u.eletrons.info.get(ac);
          if (!info || info.L < 1) continue;
          const dist = v.len(v.sub(X.p, H.p));
          if (dist > 2.6) continue;
          const ang = angulo(v.sub(b.atomo(dn.id).p, H.p), v.sub(X.p, H.p));
          if (ang < 120) continue;
          out.push({ tipo: 'lig-h', a: h, b: ac, doador: dn.id, um: D.i, outro: R.i, dist, ang });
          ligH.add(`${h}-${ac}`);
          achouH = true;
        }
      }
    }
    // dipolo-dipolo (entre moléculas polares que não estão unidas por ligação de hidrogênio)
    if (!achouH && M.p?.d.polar && N.p?.d.polar && M.u.carga === 0 && N.u.carga === 0) {
      let melhor = null;
      for (const [P, Q] of [[M, N], [N, M]]) {
        for (const a of P.u.ids) {
          const qa = P.p.q.get(a);
          if (qa < 0.05) continue;
          for (const c of Q.u.ids) {
            const qc = Q.p.q.get(c);
            if (qc > -0.05) continue;
            const d = v.len(v.sub(b.atomo(a).p, b.atomo(c).p));
            if (d < 4.2 && (!melhor || d < melhor.d)) melhor = { d, a, c, um: P.i, outro: Q.i };
          }
        }
      }
      if (melhor) out.push({ tipo: 'dipolo', a: melhor.a, b: melhor.c, um: melhor.um, outro: melhor.outro, dist: melhor.d });
    }
    // London: sempre entre moléculas próximas
    if (M.u.ids.length > 1 || N.u.ids.length > 1) out.push({ tipo: 'london', a: perto.a, b: perto.c, um: M.i, outro: N.i, dist: perto.d });
  }
  return out;
}

/* força intermolecular mais forte que a substância pode fazer entre suas próprias moléculas */
export function forcaPredominante(b, u, p) {
  if (u.ids.length < 2) return null;
  const temHDoador = u.ids.some((id) => b.atomo(id).z === 1 && b.vizinhos(id, 'covalente').some((n) => NOF.has(b.atomo(n.id).z)));
  const temAceptor = u.ids.some((id) => NOF.has(b.atomo(id).z) && (u.eletrons.info.get(id)?.L || 0) > 0);
  if (temHDoador && temAceptor) return 'lig-h';
  if (p?.d.polar) return 'dipolo';
  return 'london';
}
export const eletronsTotais = (b, u) => u.ids.reduce((s, id) => s + b.atomo(id).z, 0) - u.carga;
