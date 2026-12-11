/* Diário dos BNs — o mundo físico do Construtor do Universo.

   CONTRATO "POSICIONAR NÃO É INSERIR"
   - O mundo só contém corpos ATIVOS. Um corpo que está sendo arrastado do catálogo não existe aqui: ele vive na
     camada de interface até ser solto e confirmado por adicionar(). Por isso não atrai, não é atraído, não colide,
     não deforma a malha e não aparece em energia, momento ou gráficos.
   - Mover um corpo já inserido: iniciarEdicao() o RETIRA do mundo e guarda uma cópia exata; concluirEdicao() o devolve
     uma única vez (com a nova posição); cancelarEdicao() devolve a cópia intacta. Concluir ou cancelar duas vezes não
     tem efeito: nunca há corpo duplicado. A interface pausa a simulação durante a edição.
   - Ler o mundo (lista, obter, instantaneo) devolve cópias: nada fora daqui altera o estado sem passar pela API.

   Modelos de gravitação: 'newton' (Verlet) ou '1pn' (Einstein–Infeld–Hoffmann). Ver gravitacao.js.
   Colisões: quando dois corpos se tocam (distância < soma dos raios; para buracos negros, o horizonte), fundem-se num
   só, conservando massa e momento (fusão perfeitamente inelástica). É uma simplificação declarada: a física do
   impacto não é modelada. O instante do contato é interpolado dentro do subpasso. */

import { K } from './constantes.js';
import { avancarNewton, avancar1PN, energia, momento, passoDinamico } from './gravitacao.js';
import { raioSchwarzschild } from './schwarzschild.js';
import { horizontes } from './kerr.js';

const copiar = (c) => ({ ...c, x: c.x.slice(), v: c.v.slice() });
const publico = ({ ordem, ...c }) => copiar(c); // a ordem de soma é detalhe interno
const PRIORIDADE = ['buraco-negro', 'estrela-neutrons', 'ana-branca', 'estrela', 'planeta', 'lua', 'asteroide', 'cometa'];

function exigirVetor(v, nome) {
  if (!(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite))) throw new RangeError(`${nome} precisa ter 3 componentes numéricas.`);
}

/** Raio de contato: o raio físico, ou o horizonte para buracos negros. */
export function raioContato(c) {
  if (c.classe === 'buraco-negro') return horizontes(c.chi ?? 0).externo * K.G * c.m / (K.c * K.c);
  return Math.max(c.R ?? 0, raioSchwarzschild(c.m));
}

export class MundoFisico {
  #corpos = new Map();
  #seq = 0;
  #ordem = 0; // ordem fixa de soma das forças: a mesma evolução bit a bit depois de cancelar uma edição
  #edicoes = new Set();

  constructor({ modelo = 'newton', G = K.G, c = K.c, eta = 0.005, maxSubpassos = 4000 } = {}) {
    this.definirModelo(modelo);
    this.G = G; this.c = c; this.eta = eta; this.maxSubpassos = maxSubpassos;
    this.tempo = 0;
    this.versao = 0; // muda a cada alteração da distribuição de massa (inserir, remover, editar, fundir)
  }

  definirModelo(modelo) {
    if (modelo !== 'newton' && modelo !== '1pn') throw new RangeError('Modelo de gravitação deve ser "newton" ou "1pn".');
    this.modelo = modelo;
  }

  /** Insere um corpo definitivo. spec: { m, x, v, R?, classe?, ... }. Devolve o id. */
  adicionar(spec) { return this.#inserir(spec, ++this.#ordem); }

  #inserir(spec, ordem) {
    if (spec.cenario) throw new RangeError('Elementos de cenário não entram na gravitação.');
    if (!(Number.isFinite(spec.m) && spec.m > 0)) throw new RangeError('A massa precisa ser um número positivo.');
    exigirVetor(spec.x, 'A posição'); exigirVetor(spec.v ?? [0, 0, 0], 'A velocidade');
    const id = spec.id && !this.#corpos.has(spec.id) && ![...this.#edicoes].some((e) => e.id === spec.id) ? spec.id : `c${++this.#seq}`;
    const corpo = copiar({ ...spec, v: spec.v ?? [0, 0, 0], id, ordem });
    for (const outro of this.#corpos.values()) {
      if (Math.hypot(...corpo.x.map((q, i) => q - outro.x[i])) < raioContato(corpo) + raioContato(outro)) {
        throw new RangeError('Posição inválida: o corpo ficaria sobreposto a outro.');
      }
    }
    this.#corpos.set(id, corpo);
    this.versao++;
    return id;
  }

  remover(id) {
    const ok = this.#corpos.delete(id);
    if (ok) this.versao++;
    return ok;
  }

  #ativos() { return [...this.#corpos.values()].sort((a, b) => a.ordem - b.ordem); }
  obter(id) { const c = this.#corpos.get(id); return c ? publico(c) : null; }
  lista() { return this.#ativos().map(publico); }
  get quantidade() { return this.#corpos.size; }
  emEdicao(id) { return [...this.#edicoes].some((e) => e.id === id); }

  /** Retira o corpo do mundo para reposicioná-lo. Devolve um bilhete para concluir ou cancelar. */
  iniciarEdicao(id) {
    const c = this.#corpos.get(id);
    if (!c) throw new RangeError('Esse corpo não está no universo.');
    const bilhete = Object.freeze({ id, anterior: copiar(c) });
    this.#corpos.delete(id);
    this.#edicoes.add(bilhete);
    this.versao++;
    return bilhete;
  }
  /** Devolve o corpo com as alterações (x, v, m…). true se devolveu; false se o bilhete já foi usado. */
  concluirEdicao(bilhete, alteracoes = {}) {
    if (!this.#edicoes.has(bilhete)) return false;
    const novo = { ...copiar(bilhete.anterior), ...alteracoes, id: bilhete.id };
    this.#edicoes.delete(bilhete);
    try {
      this.#inserir(novo, bilhete.anterior.ordem);
    } catch (e) { // posição inválida: devolve o original e repassa o motivo
      this.#corpos.set(bilhete.id, copiar(bilhete.anterior));
      this.versao++;
      throw e;
    }
    return true;
  }
  cancelarEdicao(bilhete) {
    if (!this.#edicoes.has(bilhete)) return false;
    this.#edicoes.delete(bilhete);
    this.#corpos.set(bilhete.id, copiar(bilhete.anterior));
    this.versao++;
    return true;
  }

  /**
   * Um modelo externo (roteiro analítico, como o inspiral de Peters–Mathews) fixa a posição e a velocidade de um
   * corpo. Não confere sobreposição nem muda `versao`: quem chama responde pela física desse movimento.
   */
  definirEstado(id, { x, v } = {}) {
    const c = this.#corpos.get(id);
    if (!c) throw new RangeError('Esse corpo não está no universo.');
    const ok = (w) => Array.isArray(w) && w.length === 3 && w.every(Number.isFinite);
    if (x !== undefined && !ok(x)) throw new RangeError('A posição precisa de 3 componentes finitas.');
    if (v !== undefined && !ok(v)) throw new RangeError('A velocidade precisa de 3 componentes finitas.');
    if (x) c.x = x.slice();
    if (v) c.v = v.slice();
  }

  /** Estado completo para comparação e gráficos (cópia). */
  instantaneo() { return { tempo: this.tempo, modelo: this.modelo, corpos: this.lista() }; }

  energia() { return energia(this.#ativos(), { G: this.G, c: this.modelo === '1pn' ? this.c : Infinity }); }
  momento() { return momento(this.#ativos(), { G: this.G, c: this.modelo === '1pn' ? this.c : Infinity }); }

  /**
   * Avança dt segundos. Subpassos de η·(tempo dinâmico); no máximo maxSubpassos por chamada (se não couber, o mundo
   * avança menos e devolve atrasado = true, para a interface avisar). Devolve { avancou, atrasado, eventos }.
   */
  avancar(dt) {
    if (!(dt >= 0)) throw new RangeError('O intervalo de tempo precisa ser positivo.');
    const eventos = [];
    let feito = 0, sub = 0;
    while (feito < dt && sub < this.maxSubpassos) {
      const corpos = this.#ativos();
      if (corpos.length < 2) { // nada a integrar além do movimento livre
        for (const c of corpos) c.x = c.x.map((q, i) => q + c.v[i] * (dt - feito));
        feito = dt; break;
      }
      const h = Math.min(dt - feito, passoDinamico(corpos, { G: this.G, eta: this.eta }));
      const antes = new Map(corpos.map((c) => [c.id, c.x.slice()]));
      if (this.modelo === 'newton') avancarNewton(corpos, h, { G: this.G });
      else avancar1PN(corpos, h, { G: this.G, c: this.c });
      feito += h; sub++;
      eventos.push(...this.#colisoes(antes, h));
    }
    this.tempo += feito;
    return { avancou: feito, atrasado: feito < dt, eventos };
  }

  #colisoes(antes, h) {
    const eventos = [];
    let achou = true;
    while (achou) {
      achou = false;
      const cs = this.#ativos();
      for (let i = 0; i < cs.length && !achou; i++) for (let j = i + 1; j < cs.length && !achou; j++) {
        const A = cs[i], B = cs[j], Rsum = raioContato(A) + raioContato(B);
        const d1 = Math.hypot(...A.x.map((q, k) => q - B.x[k]));
        if (d1 >= Rsum) continue;
        // instante do contato: interpolação linear da separação dentro do subpasso
        const xa0 = antes.get(A.id) ?? A.x, xb0 = antes.get(B.id) ?? B.x;
        const d0 = Math.hypot(...xa0.map((q, k) => q - xb0[k]));
        const f = d0 > d1 ? Math.min(1, Math.max(0, (d0 - Rsum) / (d0 - d1))) : 1;
        const M = A.m + B.m;
        const v = A.v.map((q, k) => (A.m * q + B.m * B.v[k]) / M);
        const xc = A.x.map((_, k) => (A.m * (xa0[k] + f * (A.x[k] - xa0[k])) + B.m * (xb0[k] + f * (B.x[k] - xb0[k]))) / M + v[k] * (1 - f) * h);
        const [dom, outro] = PRIORIDADE.indexOf(A.classe) <= PRIORIDADE.indexOf(B.classe) ? [A, B] : [B, A];
        const fundido = { ...dom, m: M, x: xc, v };
        if (fundido.classe === 'buraco-negro') fundido.R = raioContato(fundido);
        this.#corpos.delete(outro.id);
        this.#corpos.set(dom.id, fundido);
        antes.set(dom.id, xc);
        this.versao++;
        eventos.push({ tipo: 'fusao', ficou: dom.id, saiu: outro.id, tempo: this.tempo });
        achou = true;
      }
    }
    return eventos;
  }
}

/* ---------- ajudas para a velocidade inicial (newtonianas, relativas a um corpo de referência) ---------- */

const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norma = (a) => Math.hypot(...a);

/** Velocidade para órbita circular newtoniana em torno de `ref` ({ m, x, v }), no sentido anti-horário em torno de `normal`. */
export function velocidadeCircular(ref, posicao, { G = K.G, normal = [0, 0, 1] } = {}) {
  const d = sub3(posicao, ref.x), r = norma(d);
  if (!(r > 0)) throw new RangeError('A posição coincide com o corpo de referência.');
  let t = cross(normal, d);
  if (norma(t) < 1e-12 * r) t = cross([1, 0, 0], d); // posição ao longo da normal: escolhe outro plano
  const v = Math.sqrt(G * ref.m / r), n = norma(t);
  return ref.v.map((q, i) => q + v * t[i] / n);
}

/** Compõe a velocidade a partir de componentes radial e tangencial (m/s) em relação a `ref`. */
export function velocidadeRadialTangencial(ref, posicao, radial, tangencial, { normal = [0, 0, 1] } = {}) {
  const d = sub3(posicao, ref.x), r = norma(d);
  if (!(r > 0)) throw new RangeError('A posição coincide com o corpo de referência.');
  let t = cross(normal, d);
  if (norma(t) < 1e-12 * r) t = cross([1, 0, 0], d);
  const n = norma(t);
  return ref.v.map((q, i) => q + radial * d[i] / r + tangencial * t[i] / n);
}

/** Decompõe uma velocidade em radial e tangencial em relação a `ref`. */
export function decomporVelocidade(ref, posicao, v) {
  const d = sub3(posicao, ref.x), r = norma(d), vr = sub3(v, ref.v);
  const radial = (vr[0] * d[0] + vr[1] * d[1] + vr[2] * d[2]) / r;
  const tang = vr.map((q, i) => q - radial * d[i] / r);
  return { radial, tangencial: norma(tang) };
}

export const velocidadeEscape = (M, r, G = K.G) => Math.sqrt(2 * G * M / r);

/** Dois corpos em órbita circular em torno do centro de massa (posições e velocidades). */
export function binariaCircular(m1, m2, separacao, { centro = [0, 0, 0], vCentro = [0, 0, 0], G = K.G, eixo = [1, 0, 0], normal = [0, 0, 1] } = {}) {
  const M = m1 + m2, e = eixo.map((q) => q / norma(eixo)), t = cross(normal, e), tn = norma(t);
  const vrel = Math.sqrt(G * M / separacao);
  return [
    { x: centro.map((q, i) => q + m2 / M * separacao * e[i]), v: vCentro.map((q, i) => q + m2 / M * vrel * t[i] / tn) },
    { x: centro.map((q, i) => q - m1 / M * separacao * e[i]), v: vCentro.map((q, i) => q - m1 / M * vrel * t[i] / tn) }
  ];
}
