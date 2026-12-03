/* Diário dos BNs — Construção Molecular 3D: o estado da bancada, sem nenhum desenho.
   Átomos têm posição (Å), elemento e carga iônica (elétrons cedidos ou recebidos em ligações iônicas).
   Ligações: covalentes (ordem 1, 2 ou 3), iônicas (atração entre íons; guardam quantos elétrons foram
   transferidos) e metálicas (o átomo entra num grupo metálico: retículo + elétrons deslocalizados).
   Grupos rígidos (metais e cristais iônicos) têm um referencial próprio: posição de origem e rotação. */

export const TIPOS = { covalente: 'covalente', ionica: 'ionica', metalica: 'metalica' };
const I3 = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const aplicarR = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
export const transpR = (R) => [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
export const multR = (A, B) => {
  const o = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
  return o;
};
/* rotação de ângulo a em torno do eixo unitário k (Rodrigues) */
export function rotEixo(k, a) {
  const c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = k;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}

export class Bancada {
  constructor() {
    this.atomos = new Map();
    this.ligacoes = new Map();
    this.grupos = new Map();
    this.seq = 1;
    this.rev = 0;
  }
  mudou() { this.rev++; }
  novoId() { return this.seq++; }
  atomo(id) { return this.atomos.get(id); }
  ligacao(id) { return this.ligacoes.get(id); }
  get vazia() { return this.atomos.size === 0; }

  adicionarAtomo(z, p, extra = {}) {
    const a = { id: this.novoId(), z, p: [p[0], p[1], p[2]], carga: 0, ionAlvo: null, grupo: null, local: null, ...extra };
    this.atomos.set(a.id, a);
    this.mudou();
    return a;
  }
  removerAtomo(id) {
    const a = this.atomos.get(id);
    if (!a) return;
    for (const l of this.ligacoesDe(id)) this.removerLigacao(l.id);
    if (a.grupo != null) this.sairDoGrupo(id);
    this.atomos.delete(id);
    this.mudou();
  }

  ligacoesDe(id) {
    const out = [];
    for (const l of this.ligacoes.values()) if (l.a === id || l.b === id) out.push(l);
    return out;
  }
  vizinhos(id, tipo = null) {
    const out = [];
    for (const l of this.ligacoes.values()) {
      if (tipo && l.tipo !== tipo) continue;
      if (l.a === id) out.push({ id: l.b, lig: l });
      else if (l.b === id) out.push({ id: l.a, lig: l });
    }
    return out;
  }
  entre(a, b) {
    for (const l of this.ligacoes.values()) if ((l.a === a && l.b === b) || (l.a === b && l.b === a)) return l;
    return null;
  }
  /* soma das ordens das ligações covalentes de um átomo */
  somaOrdens(id, ignorar = null) {
    let s = 0;
    for (const l of this.ligacoes.values()) if (l.tipo === 'covalente' && l !== ignorar && (l.a === id || l.b === id)) s += l.ordem;
    return s;
  }

  adicionarLigacao(a, b, tipo, ordem = 1, extra = {}) {
    const l = { id: this.novoId(), a, b, tipo, ordem: tipo === 'covalente' ? ordem : 0, transf: 0, doador: null, ...extra };
    this.ligacoes.set(l.id, l);
    if (tipo === 'ionica' && l.transf) {
      const receptor = l.doador === a ? b : a;
      this.atomos.get(l.doador).carga += l.transf;
      this.atomos.get(receptor).carga -= l.transf;
    }
    this.mudou();
    return l;
  }
  removerLigacao(id) {
    const l = this.ligacoes.get(id);
    if (!l) return;
    if (l.tipo === 'ionica' && l.transf) {
      const receptor = l.doador === l.a ? l.b : l.a;
      const d = this.atomos.get(l.doador), r = this.atomos.get(receptor);
      if (d) d.carga -= l.transf;
      if (r) r.carga += l.transf;
    }
    this.ligacoes.delete(id);
    this.mudou();
  }
  mudarOrdem(id, ordem) {
    const l = this.ligacoes.get(id);
    if (l && l.tipo === 'covalente') { l.ordem = ordem; this.mudou(); }
  }

  /* ---------- grupos rígidos ---------- */
  novoGrupo(dados) {
    const g = { o: [0, 0, 0], R: I3(), ...dados, id: this.novoId() };
    this.grupos.set(g.id, g);
    this.mudou();
    return g;
  }
  membros(gid) {
    const out = [];
    for (const a of this.atomos.values()) if (a.grupo === gid) out.push(a);
    return out;
  }
  sairDoGrupo(id) {
    const a = this.atomos.get(id);
    if (!a || a.grupo == null) return;
    const gid = a.grupo;
    a.grupo = null; a.local = null; a.sitio = null;
    if (!this.membros(gid).length) this.grupos.delete(gid);
    this.mudou();
  }
  desfazerGrupo(gid) {
    for (const a of this.membros(gid)) { a.grupo = null; a.local = null; a.sitio = null; }
    this.grupos.delete(gid);
    this.mudou();
  }
  /* posição de um ponto local de um grupo no mundo */
  mundo(g, local) {
    const v = aplicarR(g.R, local);
    return [g.o[0] + v[0], g.o[1] + v[1], g.o[2] + v[2]];
  }
  paraLocal(g, p) {
    return aplicarR(transpR(g.R), [p[0] - g.o[0], p[1] - g.o[1], p[2] - g.o[2]]);
  }

  /* ---------- estruturas conectadas (ligações de qualquer tipo + grupos) ---------- */
  componentes() {
    const pai = new Map();
    const raiz = (x) => { while (pai.get(x) !== x) { pai.set(x, pai.get(pai.get(x))); x = pai.get(x); } return x; };
    const unir = (x, y) => { const a = raiz(x), b = raiz(y); if (a !== b) pai.set(a, b); };
    for (const id of this.atomos.keys()) pai.set(id, id);
    for (const l of this.ligacoes.values()) unir(l.a, l.b);
    const primeiro = new Map();
    for (const a of this.atomos.values()) if (a.grupo != null) { if (primeiro.has(a.grupo)) unir(a.id, primeiro.get(a.grupo)); else primeiro.set(a.grupo, a.id); }
    const comp = new Map();
    for (const id of this.atomos.keys()) {
      const r = raiz(id);
      if (!comp.has(r)) comp.set(r, []);
      comp.get(r).push(id);
    }
    return [...comp.values()].map((ids) => ids.sort((x, y) => x - y)).sort((x, y) => x[0] - y[0]);
  }
  componenteDe(id) { return this.componentes().find((c) => c.includes(id)) || []; }

  /* ---------- cópia e restauração (desfazer/refazer) ---------- */
  instantaneo() {
    return {
      seq: this.seq,
      atomos: [...this.atomos.values()].map((a) => ({ ...a, p: [...a.p], local: a.local ? [...a.local] : null })),
      ligacoes: [...this.ligacoes.values()].map((l) => ({ ...l })),
      grupos: [...this.grupos.values()].map((g) => ({ ...g, o: [...g.o], R: [...g.R] }))
    };
  }
  restaurar(s) {
    this.seq = s.seq;
    this.atomos = new Map(s.atomos.map((a) => [a.id, { ...a, p: [...a.p], local: a.local ? [...a.local] : null }]));
    this.ligacoes = new Map(s.ligacoes.map((l) => [l.id, { ...l }]));
    this.grupos = new Map(s.grupos.map((g) => [g.id, { ...g, o: [...g.o], R: [...g.R] }]));
    this.mudou();
  }
  limpar() { this.atomos.clear(); this.ligacoes.clear(); this.grupos.clear(); this.mudou(); }

  /* copia um conjunto de átomos (com as ligações internas e os grupos inteiros) deslocado de d */
  duplicar(ids, d = [3, 0, 0]) {
    const conj = new Set(ids);
    for (const id of ids) { const a = this.atomos.get(id); if (a?.grupo != null) for (const m of this.membros(a.grupo)) conj.add(m.id); }
    const mapa = new Map(), gmapa = new Map();
    for (const id of conj) {
      const a = this.atomos.get(id);
      if (!a) continue;
      let gid = null;
      if (a.grupo != null) {
        if (!gmapa.has(a.grupo)) { const g = this.grupos.get(a.grupo); const ng = this.novoGrupo({ ...g, o: [g.o[0] + d[0], g.o[1] + d[1], g.o[2] + d[2]], R: [...g.R] }); gmapa.set(a.grupo, ng.id); }
        gid = gmapa.get(a.grupo);
      }
      const n = this.adicionarAtomo(a.z, [a.p[0] + d[0], a.p[1] + d[1], a.p[2] + d[2]], { carga: a.carga, ionAlvo: a.ionAlvo, grupo: gid, local: a.local ? [...a.local] : null, sitio: a.sitio ?? null });
      mapa.set(id, n.id);
    }
    for (const l of [...this.ligacoes.values()]) {
      if (mapa.has(l.a) && mapa.has(l.b)) {
        const n = { ...l, id: this.novoId(), a: mapa.get(l.a), b: mapa.get(l.b), doador: l.doador != null ? mapa.get(l.doador) : null };
        this.ligacoes.set(n.id, n); // a carga já veio copiada nos átomos
      }
    }
    this.mudou();
    return mapa;
  }
}
