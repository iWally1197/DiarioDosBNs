/* Diário dos BNs — Construção molecular VR: a aba "Ligações Químicas" (dois cliques rápidos no Pular).
   Só informa: não muda a bancada. Quem decide o que é possível são as MESMAS regras do laboratório
   (quimica/regras.js: natureza dos elementos, eletronegatividade, valências e elétrons disponíveis). Para
   "e se eu juntar um H?", a pergunta é feita numa cópia da bancada. */
import { PainelProprio, retanguloArredondado, quebrar, FONTE } from './painel.js?v=construcao-20261221-1';
import { TEMAS } from './espelho.js?v=construcao-20261221-1';
import { Bancada } from '../quimica/bancada.js?v=construcao-20261221-1';
import { opcoesLigacao, polaridadeLigacao, explicarLigacao, deltaEN } from '../quimica/regras.js?v=construcao-20261221-1';
import { byZ, sym as porSimbolo, corHex } from '../quimica/dados.js?v=construcao-20261221-1';

const CL = TEMAS.claro;
/* parceiros mostrados quando há um só elemento selecionado */
export const PARCEIROS = ['H', 'O', 'C', 'N', 'F', 'Cl', 'S', 'Na', 'Mg', 'Ca'];
export const POR_PAGINA = 4;
const MAX_ATOMOS = 6;
const TIPO = { covalente: ['', 'Covalente simples', 'Covalente dupla', 'Covalente tripla'], ionica: 'Iônica', metalica: 'Metálica' };
const SOBRE = {
  covalente: 'Covalente: os dois átomos compartilham pares de elétrons.',
  ionica: 'Iônica: um átomo cede elétrons ao outro e os íons de cargas opostas se atraem.',
  metalica: 'Metálica: os átomos de metal compartilham uma nuvem de elétrons livres.'
};
const sym = (z) => byZ(z).symbol;
const nomeTipo = (o) => (o.tipo === 'covalente' ? TIPO.covalente[o.ordem || 1] : TIPO[o.tipo]);

function copia(b) { const t = new Bancada(); if (b) t.restaurar(b.instantaneo()); return t; }

/** possibilidades entre dois átomos (ids de `b`): linhas possíveis e impossíveis (com o motivo) */
function par(b, ia, ib) {
  const za = b.atomo(ia).z, zb = b.atomo(ib).z, r = opcoesLigacao(b, ia, ib);
  const titulo = `${sym(za)} + ${sym(zb)}`;
  const linhas = [];
  const ja = r.existente;
  if (ja) linhas.push({ pode: true, atual: true, tipo: ja.tipo, ordem: ja.ordem, za, zb, titulo: `${titulo}: ${nomeTipo(ja)} (ligação atual)`, texto: explicarLigacao(b, ja) });
  for (const o of r.opcoes) {
    if (!TIPO[o.tipo] || o.atual) continue;
    linhas.push({ pode: true, tipo: o.tipo, ordem: o.ordem || 0, za, zb, recomendada: !!o.recomendada, titulo: `${titulo}: ${nomeTipo(o)}${o.recomendada ? ' (mais adequada)' : ''}`, texto: `${o.detalhe || ''}.${o.nota ? ` ${o.nota}` : ''}` });
  }
  const motivos = new Map();
  if (r.aviso) motivos.set(r.aviso, { titulo: `${titulo}: sem ligação` });
  else for (const x of r.indisponiveis) if (!motivos.has(x.motivo)) motivos.set(x.motivo, { titulo: `${titulo}: ${nomeTipo(x)} não é possível`, tipo: x.tipo });
  if (!ja && !linhas.length && !motivos.size) motivos.set('Esses átomos não formam nenhuma ligação possível neste momento.', { titulo: `${titulo}: sem ligação` });
  const nao = [...motivos].map(([texto, m]) => ({ pode: false, za, zb, titulo: m.titulo, texto }));
  return { za, zb, linhas, nao };
}

function compatibilidade(za, zb) {
  const d = deltaEN(za, zb);
  return `${d == null ? '' : `Diferença de eletronegatividade: ${d.toFixed(2).replace('.', ',')}. `}${polaridadeLigacao(za, zb).texto}.`;
}

/** Monta o conteúdo da aba. ids: átomos selecionados na bancada; zExtra: elemento destacado na tabela (ou levado
    na mira), ainda fora da bancada. Não altera `bancada`. */
export function analisarSelecao(bancada, ids = [], zExtra = null) {
  const sel = [...new Set(ids)].filter((id) => bancada?.atomo(id)).slice(0, MAX_ATOMOS);
  const b = copia(bancada);
  if (zExtra && sel.length < MAX_ATOMOS) sel.push(b.adicionarAtomo(zExtra, [60, 0, 0]).id);
  const zs = sel.map((id) => b.atomo(id).z);
  const selecionados = zs.map((z) => ({ z, simbolo: sym(z), nome: byZ(z).name }));
  const base = { selecionados, linhas: [], explicacao: '' };
  if (!sel.length) return { ...base, explicacao: 'Nenhum átomo selecionado. Use Pular uma vez num átomo (pegar), espere um instante e use Pular de novo (soltar) para selecioná-lo. Depois dê dois cliques rápidos.' };

  if (sel.length === 1) {
    const [id] = sel, z = zs[0], sim = [], nao = [];
    for (const s of PARCEIROS) {
      const t = copia(b), novo = t.adicionarAtomo(porSimbolo(s).z, [-60, 0, 0]);
      const p = par(t, id, novo.id);
      if (p.linhas.length) sim.push(...p.linhas); else nao.push(p.nao[0]);
    }
    const nome = byZ(z).name.toLowerCase();
    return { ...base, linhas: [...sim, ...nao], explicacao: sim.length ? `Com o que o ${nome} selecionado ainda pode se ligar (valências e elétrons conferidos).` : `O ${nome} selecionado não pode fazer novas ligações com os parceiros testados.` };
  }

  const sim = [], nao = [];
  for (let i = 0; i < sel.length; i++) for (let j = i + 1; j < sel.length; j++) {
    const p = par(b, sel[i], sel[j]);
    sim.push(...p.linhas); nao.push(...p.nao);
  }
  const rec = sim.find((l) => l.atual) || sim.find((l) => l.recomendada) || sim[0];
  const explicacao = sel.length === 2
    ? `${compatibilidade(zs[0], zs[1])}${rec ? ` ${SOBRE[rec.tipo]}` : ''}`
    : `Possibilidades para cada par dos ${sel.length} átomos selecionados.`;
  return { ...base, linhas: [...sim, ...nao], explicacao };
}

/* ---------- o painel dentro do óculos ---------- */
export class PainelLigacoes {
  constructor(E) {
    this.dados = null; this.pagina = 0; this.angulo = 0; this.versao = 0;
    this.painel = new PainelProprio(E, { px: [1280, 1200], metros: [1.12, 1.05], desenhar: (c, W, H, m) => this.desenhar(c, W, H, m) });
    this.painel.visivel = false;
  }
  get aberta() { return !!this.dados; }
  get paginas() { return Math.max(1, Math.ceil((this.dados?.linhas.length || 0) / POR_PAGINA)); }
  abrir(dados) { this.dados = dados; this.pagina = 0; this.versao++; this.painel.visivel = true; this.painel.sujo = true; }
  fechar() { this.dados = null; this.painel.visivel = false; }
  atualizar() { this.painel.visivel = this.aberta; if (this.aberta) this.painel.atualizar(`${this.versao}|${this.pagina}`); }
  acertar(raio) { if (!this.aberta) return null; const a = this.painel.acertar(raio); return a ? { tipo: 'painel', ...a } : null; }
  marcar(mira) { this.painel.marcarMira(mira?.painel === this.painel ? mira.regiao : null); }
  clicar(mira) {
    const r = mira.regiao;
    if (r === 'lig:fechar') this.fechar();
    else if (r === 'lig:ant') this.pagina = Math.max(0, this.pagina - 1);
    else if (r === 'lig:prox') this.pagina = Math.min(this.paginas - 1, this.pagina + 1);
  }
  pintar(olho) { this.painel.pintar(olho); }

  desenhar(c, W, H, mira) {
    const regs = [], D = this.dados;
    retanguloArredondado(c, 3, 3, W - 6, H - 6, 40); c.fillStyle = CL.fundo; c.fill(); c.lineWidth = 3; c.strokeStyle = CL.borda; c.stroke();
    if (!D) return regs;
    const botao = (x, y, w, h, texto, id, desligado = false) => {
      const na = !desligado && mira === id;
      retanguloArredondado(c, x, y, w, h, h / 2); c.fillStyle = na ? CL.mira : CL.chip; c.fill(); c.lineWidth = 3; c.strokeStyle = na ? CL.texto : CL.chipBorda; c.stroke();
      c.globalAlpha = desligado ? 0.35 : 1; c.fillStyle = na ? '#15192a' : CL.texto; c.font = `700 32px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(texto, x + w / 2, y + h / 2 + 2, w - 30); c.globalAlpha = 1;
      regs.push({ x, y, w, h, id, desligado });
    };
    const texto = (t, x, y, largura, max, alt) => { quebrar(c, t, largura).slice(0, max).forEach((l, i, a) => c.fillText(i === max - 1 && quebrar(c, t, largura).length > max ? `${l}…` : l, x, y + i * alt, largura + 24)); };
    const bola = (x, y, z, r = 36) => {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = `#${corHex(z)}`; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(21,25,42,0.55)'; c.stroke();
      const n = parseInt(corHex(z), 16), claro = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140;
      c.fillStyle = claro ? '#15192a' : '#ffffff'; c.font = `700 ${r > 30 ? 34 : 24}px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sym(z), x, y + 2);
    };
    const desenho = (L, x, y) => { // representação da ligação: traços (covalente), íons (iônica), nuvem (metálica)
      const a = x + 40, bx = x + 210;
      if (L.pode && L.tipo === 'metalica') {
        c.fillStyle = 'rgba(74,120,190,0.18)'; retanguloArredondado(c, x, y - 52, 250, 104, 52); c.fill();
        for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(x + 100 + (i % 3) * 25, y - 24 + Math.floor(i / 3) * 24, 5, 0, Math.PI * 2); c.fillStyle = '#3b6fb5'; c.fill(); }
      } else if (L.pode && L.tipo === 'covalente') {
        c.strokeStyle = CL.texto; c.lineWidth = 7;
        const n = L.ordem || 1;
        for (let i = 0; i < n; i++) { const dy = (i - (n - 1) / 2) * 18; c.beginPath(); c.moveTo(a + 36, y + dy); c.lineTo(bx - 36, y + dy); c.stroke(); }
      } else {
        c.setLineDash([8, 10]); c.strokeStyle = L.pode ? CL.texto : CL.suave; c.lineWidth = 5; c.beginPath(); c.moveTo(a + 36, y); c.lineTo(bx - 36, y); c.stroke(); c.setLineDash([]);
      }
      bola(a, y, L.za); bola(bx, y, L.zb);
      c.font = `800 40px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (L.pode && L.tipo === 'ionica') { c.fillStyle = CL.texto; c.fillText('e⁻ →', x + 125, y - 30); }
      if (!L.pode) { c.fillStyle = '#c0392b'; c.fillText('✕', x + 125, y - 2); }
    };

    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillStyle = CL.latao; c.font = `700 46px Fraunces, Georgia, serif`; c.fillText('Ligações Químicas', 48, 76);
    c.fillStyle = CL.suave; c.font = `600 28px ${FONTE}`; c.fillText('Selecionados:', 48, 138);
    let x = 250;
    for (const s of D.selecionados) { bola(x, 128, s.z, 28); x += 66; }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = CL.texto; c.font = `600 30px ${FONTE}`;
    c.fillText(D.selecionados.length ? D.selecionados.map((s) => s.nome).join(' + ') : 'nada', x, 138, W - x - 48);
    c.fillStyle = CL.suave; c.font = `500 27px ${FONTE}`; texto(D.explicacao, 48, 192, W - 96, 3, 36);
    c.strokeStyle = CL.borda; c.lineWidth = 2; c.beginPath(); c.moveTo(48, 290); c.lineTo(W - 48, 290); c.stroke();

    D.linhas.slice(this.pagina * POR_PAGINA, (this.pagina + 1) * POR_PAGINA).forEach((L, i) => {
      const y = 306 + i * 190;
      retanguloArredondado(c, 40, y, W - 80, 178, 26); c.fillStyle = L.pode ? (L.atual ? '#f6ecd6' : CL.chip) : 'rgba(0,0,0,0.04)'; c.fill(); c.lineWidth = 3; c.strokeStyle = L.atual ? CL.latao : CL.chipBorda; c.stroke();
      desenho(L, 68, y + 89);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillStyle = L.pode ? CL.texto : CL.suave; c.font = `700 30px ${FONTE}`; c.fillText(L.titulo, 350, y + 46, W - 400);
      c.fillStyle = CL.suave; c.font = `500 24px ${FONTE}`; texto(L.texto, 350, y + 84, W - 410, 3, 31);
    });

    const yb = H - 108;
    if (this.paginas > 1) {
      botao(48, yb, 190, 76, '← Anterior', 'lig:ant', this.pagina === 0);
      c.fillStyle = CL.suave; c.font = `600 28px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${this.pagina + 1} / ${this.paginas}`, 315, yb + 38);
      botao(392, yb, 190, 76, 'Próxima →', 'lig:prox', this.pagina === this.paginas - 1);
    }
    botao(W - 528, yb, 480, 76, 'Voltar à construção', 'lig:fechar');
    return regs;
  }
}
