/* Ressonância do benzeno — conteúdo do painel (diagrama 2D e explicação).
   A bancada 3D desenha as mesmas representações (render/palco.js: ligacaoRessonancia e ressonancia). */

const MODOS = {
  I: 'Estrutura de Kekulé I',
  II: 'Estrutura de Kekulé II',
  animar: 'Alternar entre as duas estruturas',
  hibrido: 'Híbrido de ressonância'
};
export const LEGENDAS = {
  I: 'Estrutura de Kekulé I: ligações duplas em posições alternadas. É só uma forma de escrever a molécula.',
  II: 'Estrutura de Kekulé II: as duplas aparecem nas outras três posições. Os átomos não se moveram.',
  troca: 'Trocando a representação (desenho), não a molécula: nenhuma ligação se desfaz na realidade.',
  hibrido: 'Híbrido de ressonância: os 6 elétrons π ficam espalhados pelo anel inteiro. É assim que o benzeno é de fato.'
};
export const nomeModo = (m) => MODOS[m] || '';

/* hexágono em 2D; duplas: índices das ligações duplas (0 = vértice 0 → 1); circulo: híbrido */
function hexagono(cx, cy, r, { duplas = [], circulo = false, rotulo = '' } = {}) {
  const v = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  let s = `<polygon points="${v.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ')}" class="cm-rs-sigma"/>`;
  for (const k of duplas) {
    const p = v[k], q = v[(k + 1) % 6];
    const enc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const pi = enc(p, [cx, cy], 0.2), qi = enc(q, [cx, cy], 0.2);
    const a = enc(pi, qi, 0.15), b = enc(pi, qi, 0.85);
    s += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" class="cm-rs-pi"/>`;
  }
  if (circulo) s += `<circle cx="${cx}" cy="${cy}" r="${(r * 0.55).toFixed(1)}" class="cm-rs-anel"/>`;
  if (rotulo) s += `<text x="${cx}" y="${cy + r + 18}" class="cm-rs-rot">${rotulo}</text>`;
  return s;
}

export function svgRessonancia(modo) {
  const ativo = (m) => (modo === m || (modo === 'animar' && m !== 'hibrido') ? ' is-ativo' : '');
  return `<svg class="cm-rs-svg" viewBox="0 0 300 118" role="img" aria-label="Estrutura de Kekulé I, seta de ressonância, estrutura de Kekulé II; abaixo, o híbrido de ressonância com um círculo dentro do anel.">
    <g class="cm-rs-g${ativo('I')}">${hexagono(52, 50, 34, { duplas: [0, 2, 4], rotulo: 'I' })}</g>
    <g class="cm-rs-seta"><line x1="102" y1="50" x2="140" y2="50"/><path d="M108 44 101 50l7 6M134 44l7 6-7 6"/></g>
    <g class="cm-rs-g${ativo('II')}">${hexagono(190, 50, 34, { duplas: [1, 3, 5], rotulo: 'II' })}</g>
    <text x="231" y="56" class="cm-rs-igual">=</text>
    <g class="cm-rs-g${ativo('hibrido')}">${hexagono(272, 50, 24, { circulo: true, rotulo: "híbrido" })}</g>
  </svg>`;
}

const bt = (m, rot, modo) => `<button type="button" class="cm-pbtn${modo === m ? ' is-destaque' : ''}" data-acao="res-modo" data-modo="${m}" aria-pressed="${modo === m}">${rot}</button>`;

/* seção do painel: convite (desativada) ou explicação completa (ativada) */
export function painelRessonancia(ativa, modo = 'I', sigmaPi = true) {
  if (!ativa) {
    return `<section class="cm-p-sec cm-rs cm-rs-convite" aria-label="Ressonância do benzeno">
      <h3 class="cm-p-sub">Ressonância do benzeno</h3>
      <div class="cm-p-svg">${svgRessonancia('')}</div>
      <p class="cm-p-nota">As ligações duplas do benzeno podem ser escritas de duas formas. Veja na bancada por que nenhuma delas descreve a molécula real sozinha.</p>
      <div class="cm-p-acoes"><button type="button" class="cm-pbtn is-destaque" data-acao="res-abrir">Visualizar ressonância</button></div>
    </section>`;
  }
  return `<section class="cm-p-sec cm-rs" aria-label="Ressonância do benzeno">
    <header class="cm-p-cab"><h3>Ressonância do benzeno</h3><button type="button" class="cm-pbtn" data-acao="res-fechar">Sair da ressonância</button></header>
    <div class="cm-p-svg">${svgRessonancia(modo)}</div>
    <div class="cm-p-acoes cm-rs-modos" role="group" aria-label="Representação">${bt('I', 'Kekulé I', modo)}${bt('II', 'Kekulé II', modo)}${bt('animar', 'Animar', modo)}${bt('hibrido', 'Híbrido', modo)}</div>
    <label class="cm-rs-check"><input type="checkbox" data-acao="res-sigmapi" ${sigmaPi ? 'checked' : ''}> Identificar ligações σ e elétrons π</label>
    <h4 class="cm-p-sub">O que a bancada mostra</h4>
    <ul class="cm-rs-lista">
      <li><b class="cm-rs-k-sigma">σ</b> 12 ligações sigma (6 C–C e 6 C–H): o esqueleto do anel. Elas não mudam em nenhuma representação.</li>
      <li><b class="cm-rs-k-pi">π</b> 6 elétrons pi, um de cada carbono (orbital p perpendicular ao anel). Nas estruturas de Kekulé eles aparecem presos em 3 ligações duplas; no híbrido, formam uma nuvem contínua acima e abaixo do anel.</li>
    </ul>
    <h4 class="cm-p-sub">Ressonância não é movimento</h4>
    <p class="cm-p-nota">As estruturas I e II são <b>duas maneiras de desenhar</b> a mesma molécula. O benzeno não fica trocando de uma para a outra: ele é, o tempo todo, o <b>híbrido</b>. Prova disso é que as seis ligações C–C medem o mesmo, <b>139 pm</b>, um valor entre a ligação simples (154 pm) e a dupla (134 pm). A animação só troca o desenho: os átomos ficam parados.</p>
    <h4 class="cm-p-sub">Aromaticidade e estabilidade</h4>
    <p class="cm-p-nota">O anel é plano, cíclico e tem um orbital p em cada átomo, com <b>6 elétrons π</b> (regra de Hückel: 4n + 2, com n = 1). Por isso o benzeno é <b>aromático</b>: a deslocalização deixa a molécula mais estável. Na hidrogenação, esperaríamos liberar cerca de 3 × 120 = 360 kJ/mol (três vezes o valor do ciclo-hexeno), mas o benzeno libera só cerca de 208 kJ/mol. A diferença, aproximadamente <b>150 kJ/mol</b>, é a energia de ressonância (estabilização aromática). Isso explica por que o benzeno prefere reações de substituição, que preservam o anel, em vez de adição.</p>
  </section>`;
}
