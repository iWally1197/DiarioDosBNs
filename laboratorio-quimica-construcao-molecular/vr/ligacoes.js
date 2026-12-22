/* Diário dos BNs — Construção molecular VR: a aba "Ligações Químicas" (dois cliques rápidos no Pular).
   Só informa: não muda a bancada. Quem decide o que é possível são as MESMAS regras do laboratório
   (quimica/regras.js: natureza dos elementos, eletronegatividade, valências e elétrons disponíveis). Para
   "e se eu juntar um H?", a pergunta é feita numa cópia da bancada. */
import { maiusculas } from './simples.js?v=construcao-20261221-3';
import { PainelProprio, retanguloArredondado, FONTE } from './painel.js?v=construcao-20261221-3';
import { TEMAS } from './espelho.js?v=construcao-20261221-3';
import { Bancada } from '../quimica/bancada.js?v=construcao-20261221-3';
import { opcoesLigacao, polaridadeLigacao, explicarLigacao, deltaEN } from '../quimica/regras.js?v=construcao-20261221-3';
import { byZ, sym as porSimbolo, corHex } from '../quimica/dados.js?v=construcao-20261221-3';

const CL = TEMAS.claro;
/* parceiros mostrados quando há um só elemento selecionado */
export const PARCEIROS = ['H', 'O', 'C', 'N', 'F', 'Cl', 'S', 'Na', 'Mg', 'Ca'];
export const POR_PAGINA = 3;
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
    this.painel = new PainelProprio(E, { px: [1280, 1200], metros: [1.45, 1.36], desenhar: (c, W, H, m) => this.desenhar(c, W, H, m) });
    this.painel.visivel = false;
  }
  get aberta() { return !!this.dados; }
  get paginas() { return Math.max(1, Math.ceil(this.visiveis.length / POR_PAGINA)); }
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

  /* no óculos: só o que é possível, com nome curto e o desenho da ligação */
  get visiveis() { return this.dados?.linhas.filter((l) => l.pode) || []; }
  desenhar(c, W, H, mira) {
    const regs = [], D = this.dados;
    retanguloArredondado(c, 3, 3, W - 6, H - 6, 40); c.fillStyle = CL.fundo; c.fill(); c.lineWidth = 3; c.strokeStyle = CL.borda; c.stroke();
    if (!D) return regs;
    const botao = (x, y, w, h, texto, id, desligado = false) => {
      const na = !desligado && mira === id;
      retanguloArredondado(c, x, y, w, h, 36); c.fillStyle = na ? CL.mira : CL.ativo; c.globalAlpha = desligado ? 0.25 : 1; c.fill();
      c.fillStyle = na ? '#15192a' : CL.ativoTexto; c.font = `800 60px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(texto, x + w / 2, y + h / 2 + 3, w - 30); c.globalAlpha = 1;
      regs.push({ x, y, w, h, id, desligado });
    };
    const bola = (x, y, z, r) => {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = `#${corHex(z)}`; c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(21,25,42,0.6)'; c.stroke();
      const n = parseInt(corHex(z), 16), claro = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140;
      c.fillStyle = claro ? '#15192a' : '#ffffff'; c.font = `800 ${Math.round(r * 1.05)}px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sym(z), x, y + 3);
    };
    const desenho = (L, x, y) => { // traços (covalente), elétron que passa (iônica), nuvem (metálica)
      const a = x + 70, b = x + 370;
      if (L.tipo === 'metalica') {
        c.fillStyle = 'rgba(74,120,190,0.2)'; retanguloArredondado(c, x, y - 90, 440, 180, 90); c.fill();
        for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(x + 180 + (i % 3) * 40, y - 40 + Math.floor(i / 3) * 40, 10, 0, Math.PI * 2); c.fillStyle = '#3b6fb5'; c.fill(); }
      } else if (L.tipo === 'covalente') {
        c.strokeStyle = CL.texto; c.lineWidth = 14; const n = L.ordem || 1;
        for (let i = 0; i < n; i++) { const dy = (i - (n - 1) / 2) * 34; c.beginPath(); c.moveTo(a + 60, y + dy); c.lineTo(b - 60, y + dy); c.stroke(); }
      } else { c.fillStyle = CL.texto; c.font = `800 76px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('e⁻ →', x + 220, y); }
      bola(a, y, L.za, 70); bola(b, y, L.zb, 70);
    };

    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillStyle = CL.latao; c.font = `800 92px ${FONTE}`; c.fillText('LIGAÇÕES', 48, 90);
    c.fillStyle = CL.texto; c.font = `800 72px ${FONTE}`; c.textAlign = 'right';
    c.fillText(D.selecionados.map((s) => s.simbolo).join(' + '), W - 48, 90, W - 640);
    c.fillStyle = CL.suave; c.font = `800 48px ${FONTE}`; c.textAlign = 'center';
    const nomes = D.selecionados.length === 1 ? maiusculas(D.selecionados[0].nome) : D.selecionados.map((s) => maiusculas(s.nome)).join(' + ');
    c.fillText(nomes, W / 2, 196, W - 96);

    const linhas = this.visiveis;
    if (!linhas.length) {
      c.fillStyle = CL.texto; c.font = `800 100px ${FONTE}`; c.textAlign = 'center';
      c.fillText(D.selecionados.length ? '✕ SEM LIGAÇÃO' : 'SELECIONE', W / 2, H / 2, W - 96);
    }
    linhas.slice(this.pagina * POR_PAGINA, (this.pagina + 1) * POR_PAGINA).forEach((L, i) => {
      const y = 260 + i * 260;
      retanguloArredondado(c, 40, y, W - 80, 240, 32); c.fillStyle = L.atual ? '#f6ecd6' : CL.chip; c.fill();
      c.lineWidth = L.atual || L.recomendada ? 8 : 4; c.strokeStyle = L.atual || L.recomendada ? CL.latao : CL.chipBorda; c.stroke();
      desenho(L, 80, y + 120);
      const tipo = L.tipo === 'covalente' ? ['', 'SIMPLES', 'DUPLA', 'TRIPLA'][L.ordem || 1] : L.tipo === 'ionica' ? 'IÔNICA' : 'METÁLICA';
      c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillStyle = CL.texto; c.font = `800 92px ${FONTE}`; c.fillText(tipo, 570, y + (L.atual || L.recomendada ? 92 : 122), W - 640);
      if (L.atual || L.recomendada) { c.fillStyle = CL.latao; c.font = `800 52px ${FONTE}`; c.fillText(L.atual ? 'ATUAL' : '★ MELHOR', 570, y + 184); }
    });

    const yb = H - 150;
    if (this.paginas > 1) {
      botao(40, yb, 180, 124, '◀', 'lig:ant', this.pagina === 0);
      c.fillStyle = CL.texto; c.font = `800 56px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${this.pagina + 1}/${this.paginas}`, 305, yb + 62);
      botao(390, yb, 180, 124, '▶', 'lig:prox', this.pagina === this.paginas - 1);
    }
    botao(W - 640, yb, 600, 124, 'VOLTAR', 'lig:fechar');
    return regs;
  }
}
