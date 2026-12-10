/* Painel administrativo — Diário dos BNs (etapa 1, 08/12/2026).
   Casca nova: menu lateral, barra superior e páginas. As ferramentas já existentes (montadas por
   src-app.js e features.js dentro de #admin-tools) continuam no mesmo elemento e com os mesmos
   eventos; o painel só mostra cada uma na página certa. Painel, Pendências, Usuários, Relatórios,
   Monitoramento e Configurações são novos e leem o banco por funções que exigem administrador.
   Todo texto vindo do banco entra por textContent. */

const VERSAO = 'painel-20261209-2';

const ICONES = {
  painel: '<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>',
  pendencias: '<path d="M12 8v5l3 2"/><circle cx="12" cy="12" r="9"/>',
  usuarios: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 20a6 6 0 0 0-2.5-4.9"/>',
  aovivo: '<circle cx="12" cy="12" r="2.5"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
  animacoes: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  cursos: '<path d="M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3z"/><path d="M8 9h6M8 13h6"/>',
  downloads: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 19h14"/>',
  atividades: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  turmas: '<path d="M3 7h18v12H3z"/><path d="M8 7V4h8v3"/><path d="M3 12h18"/>',
  pix: '<path d="m12 3 4 4-4 4-4-4zM12 13l4 4-4 4-4-4zM3 12l4-4 4 4-4 4zM13 12l4-4 4 4-4 4z"/>',
  laboratorios: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/>',
  questoes: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14"/><path d="M12 17.5h.01"/>',
  relatorios: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  monitoramento: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  configuracoes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  conteudo: '<path d="M4 4h16v4H4zM4 10h10v10H4zM16 10h4v4h-4zM16 16h4v4h-4z"/>',
  outras: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  recolher: '<path d="M15 6l-6 6 6 6"/>',
  sino: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  externo: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  grade: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  voltar: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  copiar: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  arquivo: '<path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4"/>',
  lixeira: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'
};

/* Páginas. "legado" lista as seções antigas (data-admin-section) mostradas naquela página. */
const PAGINAS = [
  { grupo: 'Geral', id: 'painel', titulo: 'Visão geral', icone: 'painel' },
  { grupo: 'Geral', id: 'pendencias', titulo: 'Pendências', icone: 'pendencias', legado: ['verificação de professores', 'atividades pendentes'], legadoTitulo: 'Histórico e edição detalhada' },
  { grupo: 'Geral', id: 'usuarios', titulo: 'Usuários', icone: 'usuarios' },
  { grupo: 'Conteúdo', id: 'conteudo', titulo: 'Gerenciador de conteúdo', icone: 'conteudo' },
  { grupo: 'Conteúdo', id: 'ao-vivo', titulo: 'Transmissões', icone: 'aovivo' },
  { grupo: 'Conteúdo', id: 'animacoes', titulo: 'Animações', icone: 'animacoes', legado: ['animações', 'arquivos'] },
  { grupo: 'Conteúdo', id: 'cursos', titulo: 'Cursos e aulas', icone: 'cursos' },
  { grupo: 'Conteúdo', id: 'downloads', titulo: 'Central de downloads', icone: 'downloads' },
  { grupo: 'Conteúdo', id: 'laboratorios', titulo: 'Laboratórios', icone: 'laboratorios' },
  { grupo: 'Conteúdo', id: 'questoes', titulo: 'Banco de questões', icone: 'questoes' },
  { grupo: 'Turmas', id: 'turmas', titulo: 'Turmas e salas', icone: 'turmas' },
  { grupo: 'Turmas', id: 'atividades', titulo: 'Atividades', icone: 'atividades', legado: ['atividades', 'turmas e atividades'] },
  { grupo: 'Apoio', id: 'pix', titulo: 'PIX e contribuições', icone: 'pix' },
  { grupo: 'Análise', id: 'relatorios', titulo: 'Relatórios', icone: 'relatorios' },
  { grupo: 'Análise', id: 'monitoramento', titulo: 'Monitoramento', icone: 'monitoramento' },
  { grupo: 'Sistema', id: 'configuracoes', titulo: 'Configurações', icone: 'configuracoes' },
  { grupo: 'Sistema', id: 'outras', titulo: 'Outras ferramentas', icone: 'outras', legado: [] }
];
const OCULTAS = new Set(['usuários', 'laboratórios', 'banco de questões', 'turmas', 'transmissão ao vivo', 'cursos blender', 'aulas blender', 'downloads privados', 'configuração do pix']); // substituídas pelo painel novo
const PAGINAS_CONTEUDO = { conteudo: 'gerenciador', 'ao-vivo': 'transmissoes', cursos: 'cursos', downloads: 'downloads', laboratorios: 'laboratorios', questoes: 'questoes', pix: 'pix' };
const PAPEL = { aluno: 'Aluno', professor: 'Professor', escola: 'Escola', admin: 'Administrador' };
const SITUACAO = { active: 'Ativa', pending: 'Pendente', blocked: 'Bloqueada' };
const VERIFICACAO = { verified: 'Verificado', pending: 'Aguardando', review: 'Em revisão', rejected: 'Recusado', blocked: 'Suspenso' };
const TABELA = { user_roles: 'Papéis de conta', teacher_verifications: 'Verificação docente', animations: 'Animações e laboratórios', physics_questions: 'Questões', site_settings: 'Configurações do site', live_streams: 'Transmissões', lab_catalog: 'Laboratórios cadastrados', question_lists: 'Listas de exercícios', downloads: 'Downloads', classrooms: 'Turmas', activities: 'Atividades', class_permissions: 'Permissões de turma', teacher_classrooms: 'Professores das turmas', student_classrooms: 'Alunos das turmas', account_deletions: 'Exclusões de conta' };
const OPERACAO = { INSERT: 'Criou', UPDATE: 'Alterou', DELETE: 'Apagou' };
const POR_PAGINA = 25;

/* ------------------------------------------------------------ utilitários */
function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, '');
    else n.setAttribute(k, String(v));
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) n.append(f instanceof Node ? f : document.createTextNode(String(f)));
  return n;
}
function svg(nome, classe = 'adm-ic') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', class: classe, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v);
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = ICONES[nome] || ''; // conteúdo fixo deste arquivo
  s.append(...g.childNodes);
  return s;
}
const nf = new Intl.NumberFormat('pt-BR');
const num = (v) => (v === null || v === undefined || Number.isNaN(Number(v)) ? '—' : nf.format(Number(v)));
const data = (v, o = { day: '2-digit', month: 'short', year: 'numeric' }) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('pt-BR', o) : '—'; };
/* "online agora": o site avisa a cada minuto com a página visível; 150 s de folga cobrem um aviso atrasado */
const ONLINE_MS = 150000;
const hora = (d) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
function visitaTexto(t, agora) {
  if (!t) return 'nunca';
  const d = new Date(t), min = Math.floor((agora - t) / 60000);
  if (min < 1) return 'há menos de 1 min';
  if (min < 60) return `há ${min} min`;
  const hoje = new Date(agora); hoje.setHours(0, 0, 0, 0);
  if (t >= hoje.getTime()) return `hoje às ${hora(d)}`;
  if (t >= hoje.getTime() - 864e5) return `ontem às ${hora(d)}`;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}
const dataHora = (v) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'; };
const semanaRotulo = (v) => data(v, { day: '2-digit', month: '2-digit' });
const lerPref = (k, p) => { try { const v = localStorage.getItem(`diario-bns-admin-${k}`); return v === null ? p : JSON.parse(v); } catch { return p; } };
const gravarPref = (k, v) => { try { localStorage.setItem(`diario-bns-admin-${k}`, JSON.stringify(v)); } catch { /* sem localStorage */ } };
function aviso(no, texto, tipo = '') { if (!no) return; no.textContent = texto; no.dataset.estado = tipo; }
function selo(texto, tipo = '') { return el('span', { class: `adm-selo${tipo ? ` adm-selo-${tipo}` : ''}`, text: texto }); }
function carregando(botao, sim, texto) {
  if (!botao) return;
  if (sim) { botao.dataset.rotulo = botao.textContent; botao.disabled = true; botao.classList.add('is-carregando'); if (texto) botao.textContent = texto; }
  else { botao.disabled = false; botao.classList.remove('is-carregando'); if (botao.dataset.rotulo) botao.textContent = botao.dataset.rotulo; }
}
function baixarCsv(nome, linhas) {
  const esc = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[";\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; };
  const texto = '﻿' + linhas.map((l) => l.map(esc).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  const a = el('a', { href: url, download: `${nome}-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* Janela de confirmação: resolve { ok, nota } */
function confirmar({ titulo, texto, botao = 'Confirmar', perigo = false, pedirNota = false, rotuloNota = 'Observação (opcional)' }) {
  return new Promise((resolve) => {
    const nota = pedirNota ? el('textarea', { id: 'adm-nota', rows: '3', maxlength: '500' }) : null;
    const ok = el('button', { type: 'button', class: `button ${perigo ? 'adm-botao-perigo' : 'button-primary'}`, text: botao });
    const cancelar = el('button', { type: 'button', class: 'button button-outline', text: 'Cancelar' });
    const dlg = el('dialog', { class: 'adm-dialogo', 'aria-labelledby': 'adm-dlg-titulo' },
      el('div', { class: 'adm-dialogo-corpo' }, el('h2', { id: 'adm-dlg-titulo', text: titulo }), el('p', { text: texto }),
        nota ? el('label', { class: 'adm-campo', for: 'adm-nota' }, el('span', { text: rotuloNota }), nota) : null,
        el('div', { class: 'adm-acoes' }, cancelar, ok)));
    let resposta = { ok: false, nota: '' };
    ok.addEventListener('click', () => { resposta = { ok: true, nota: nota ? nota.value.trim() : '' }; dlg.close(); });
    cancelar.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => { dlg.remove(); resolve(resposta); });
    document.body.append(dlg);
    dlg.showModal();
    (nota || ok).focus();
  });
}

/* ------------------------------------------------------------ gráficos (SVG, sem bibliotecas) */
const COR = ['var(--adm-s1)', 'var(--adm-s2)', 'var(--adm-s3)'];
function grafico({ titulo, descricao, categorias, series, tipo = 'barras', rotuloCategoria = 'Semana' }) {
  const card = el('article', { class: 'adm-cartao adm-grafico' });
  const legenda = series.length > 1 ? el('ul', { class: 'adm-legenda', role: 'list' }, ...series.map((s, i) => el('li', {}, el('span', { class: 'adm-legenda-cor', style: `background:${COR[i]}` }), s.nome))) : null;
  const alternar = el('button', { type: 'button', class: 'adm-link', text: 'Ver tabela', 'aria-pressed': 'false' });
  const area = el('div', { class: 'adm-grafico-area' });
  const tabela = el('div', { class: 'adm-tabela-rolagem', hidden: true },
    el('table', { class: 'adm-tabela' }, el('thead', {}, el('tr', {}, el('th', { text: rotuloCategoria }), ...series.map((s) => el('th', { class: 'num', text: s.nome })))),
      el('tbody', {}, ...categorias.map((c, j) => el('tr', {}, el('td', { text: c }), ...series.map((s) => el('td', { class: 'num', text: num(s.valores[j]) })))))));
  alternar.addEventListener('click', () => { const t = tabela.hidden; tabela.hidden = !t; area.hidden = t; alternar.textContent = t ? 'Ver gráfico' : 'Ver tabela'; alternar.setAttribute('aria-pressed', String(t)); });
  card.append(...[el('div', { class: 'adm-cartao-topo' }, el('div', {}, el('h3', { text: titulo }), descricao ? el('p', { class: 'adm-nota', text: descricao }) : null), alternar), legenda, area, tabela].filter(Boolean));

  const W = 640, H = 220, M = { t: 12, r: 12, b: 28, l: 36 };
  const pw = W - M.l - M.r, ph = H - M.t - M.b;
  const totais = categorias.map((_, j) => tipo === 'barras' ? series.reduce((a, s) => a + Number(s.valores[j] || 0), 0) : Math.max(...series.map((s) => Number(s.valores[j] || 0))));
  const maxBruto = Math.max(1, ...totais);
  const bruto = maxBruto / 4, ordem = Math.pow(10, Math.floor(Math.log10(bruto)));
  const passoEixo = Math.max(1, [1, 2, 5, 10].map((m) => m * ordem).find((v) => v >= bruto) || 10 * ordem);
  const max = passoEixo * 4;
  const y = (v) => M.t + ph - (v / max) * ph;
  const ns = 'http://www.w3.org/2000/svg';
  const S = (tag, a = {}) => { const n = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(a)) n.setAttribute(k, String(v)); return n; };
  const raiz = S('svg', { viewBox: `0 0 ${W} ${H}`, class: 'adm-svg', role: 'img', 'aria-label': `${titulo}. Use "Ver tabela" para ler os valores.` });
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i, yy = y(v);
    raiz.append(S('line', { x1: M.l, x2: W - M.r, y1: yy, y2: yy, class: 'adm-grade' }));
    const t = S('text', { x: M.l - 6, y: yy + 3, class: 'adm-eixo', 'text-anchor': 'end' }); t.textContent = nf.format(Math.round(v)); raiz.append(t);
  }
  const banda = pw / categorias.length;
  const cada = Math.max(1, Math.ceil(categorias.length / 8));
  categorias.forEach((c, j) => {
    if (j % cada) return;
    const t = S('text', { x: M.l + banda * j + banda / 2, y: H - 8, class: 'adm-eixo', 'text-anchor': 'middle' }); t.textContent = c; raiz.append(t);
  });
  if (tipo === 'barras') {
    const larg = Math.max(4, Math.min(28, banda * 0.6));
    categorias.forEach((_, j) => {
      let base = 0;
      series.forEach((s, i) => {
        const v = Number(s.valores[j] || 0); if (!v) return;
        const y0 = y(base), y1 = y(base + v); base += v;
        const topo = i === series.length - 1 || series.slice(i + 1).every((o) => !Number(o.valores[j]));
        raiz.append(S('rect', { x: M.l + banda * j + (banda - larg) / 2, y: y1 + (base - v > 0 ? 0 : 0), width: larg, height: Math.max(1, y0 - y1 - (base - v > 0 ? 2 : 0)), rx: topo ? 3 : 0, fill: COR[i], class: 'adm-marca' }));
      });
    });
  } else {
    series.forEach((s, i) => {
      const pts = categorias.map((_, j) => `${M.l + banda * j + banda / 2},${y(Number(s.valores[j] || 0))}`).join(' ');
      raiz.append(S('polyline', { points: pts, fill: 'none', stroke: COR[i], 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    });
  }
  raiz.append(S('line', { x1: M.l, x2: W - M.r, y1: y(0), y2: y(0), class: 'adm-base' }));
  const guia = S('line', { y1: M.t, y2: M.t + ph, class: 'adm-guia', visibility: 'hidden' }); raiz.append(guia);
  const dica = el('div', { class: 'adm-dica', hidden: true, role: 'presentation' });
  area.append(raiz, dica);
  const mostrar = (j) => {
    const x = M.l + banda * j + banda / 2;
    guia.setAttribute('x1', x); guia.setAttribute('x2', x); guia.setAttribute('visibility', 'visible');
    dica.replaceChildren(el('strong', { text: `${rotuloCategoria} de ${categorias[j]}` }),
      ...series.map((s, i) => el('div', {}, el('span', { class: 'adm-legenda-cor', style: `background:${COR[i]}` }), `${s.nome}: `, el('b', { text: num(s.valores[j]) }))));
    dica.hidden = false;
    const caixa = area.getBoundingClientRect();
    const px = (x / W) * caixa.width;
    dica.style.left = `${Math.min(Math.max(px + 12, 0), caixa.width - 190)}px`;
  };
  raiz.addEventListener('pointermove', (e) => {
    const caixa = raiz.getBoundingClientRect();
    const x = ((e.clientX - caixa.left) / caixa.width) * W;
    const j = Math.min(categorias.length - 1, Math.max(0, Math.floor((x - M.l) / banda)));
    mostrar(j);
  });
  raiz.addEventListener('pointerleave', () => { dica.hidden = true; guia.setAttribute('visibility', 'hidden'); });
  return card;
}

/* ------------------------------------------------------------ montagem */
export function montarPainel({ supabase, user, main, h }) {
  if (!document.querySelector('link[data-painel-css]')) document.head.append(el('link', { rel: 'stylesheet', href: `/admin/painel/painel.css?v=${VERSAO}`, 'data-painel-css': true }));
  document.title = 'Painel administrativo — Diário dos BNs';
  main.dataset.diarioAuthReady = 'true';
  const rpc = async (nome, args) => { const { data: d, error } = await supabase.rpc(nome, args); if (error) throw error; return d; };
  const erroTexto = (e) => h.mensagemSegura(e, 'Não foi possível carregar agora. Tente de novo em instantes.');

  /* ---------- estrutura */
  const recolhido = lerPref('menu-recolhido', false);
  const raiz = el('div', { class: `adm${recolhido ? ' is-recolhido' : ''}` });
  const menu = el('nav', { class: 'adm-menu', id: 'adm-menu', 'aria-label': 'Seções do painel' });
  const fundoMenu = el('div', { class: 'adm-menu-fundo', hidden: true });
  const conteudo = el('div', { class: 'adm-conteudo' });
  const tituloPagina = el('h1', { class: 'adm-titulo', text: 'Visão geral' });
  const botaoRecolher = el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': 'Recolher o menu', 'aria-controls': 'adm-menu', 'aria-expanded': String(!recolhido) }, svg('menu'));
  const busca = el('input', { type: 'search', class: 'adm-busca-campo', placeholder: 'Buscar usuário por nome ou e-mail', 'aria-label': 'Buscar usuário por nome ou e-mail' });
  const sino = el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': 'Notificações', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, svg('sino'), el('span', { class: 'adm-contador', hidden: true }));
  const caixaNotif = el('div', { class: 'adm-pop', hidden: true, role: 'region', 'aria-label': 'Notificações' });
  const nome = String(user.user_metadata?.display_name || user.email?.split('@')[0] || 'Administrador');
  const perfilBotao = el('button', { type: 'button', class: 'adm-perfil', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, el('span', { class: 'adm-avatar', text: nome.trim()[0]?.toUpperCase() || 'A' }), el('span', { class: 'adm-perfil-nome', text: nome }));
  const caixaPerfil = el('div', { class: 'adm-pop adm-pop-perfil', hidden: true },
    el('p', { class: 'adm-nota', text: user.email || '' }),
    el('a', { href: '/perfil/', text: 'Meu perfil' }), el('a', { href: '/perfil/#seguranca', text: 'Segurança da conta' }), el('a', { href: '/', text: 'Ver o site' }),
    el('button', { type: 'button', class: 'adm-link', 'data-logout': true, text: 'Sair' }));
  const topo = el('header', { class: 'adm-topo' }, botaoRecolher, tituloPagina,
    el('form', { class: 'adm-busca', role: 'search', onsubmit: (e) => { e.preventDefault(); irPara('usuarios'); usuarios.buscar(busca.value); } }, svg('busca'), busca),
    el('div', { class: 'adm-topo-acoes' }, el('div', { class: 'adm-pop-ancora' }, sino, caixaNotif), el('div', { class: 'adm-pop-ancora' }, perfilBotao, caixaPerfil)));
  const legado = el('div', { id: 'admin-tools', class: 'staff-workspace adm-legado' }, el('p', { role: 'status', text: 'Carregando as ferramentas…' }));
  const legadoTitulo = el('h2', { class: 'adm-legado-titulo', hidden: true });
  const paginas = {};
  for (const p of PAGINAS) if (!p.href) paginas[p.id] = el('section', { class: 'adm-pagina', 'data-pagina': p.id, hidden: true, 'aria-labelledby': 'adm-titulo-pagina' });
  conteudo.append(topo, el('div', { class: 'adm-corpo' }, ...Object.values(paginas), legadoTitulo, legado));
  raiz.append(menu, fundoMenu, conteudo);
  main.replaceChildren(raiz);
  tituloPagina.id = 'adm-titulo-pagina';

  /* menu lateral */
  const itens = {};
  let grupoAtual = '';
  let lista = null;
  for (const p of PAGINAS) {
    if (p.grupo !== grupoAtual) { grupoAtual = p.grupo; menu.append(el('p', { class: 'adm-menu-grupo', text: p.grupo })); lista = el('ul', { role: 'list' }); menu.append(lista); }
    const a = el('a', { href: p.href || `#${p.id}`, class: 'adm-menu-item', 'data-id': p.id, title: p.titulo },
      svg(p.icone), el('span', { class: 'adm-menu-rotulo', text: p.titulo }), p.href ? svg('externo', 'adm-ic adm-ic-p') : el('span', { class: 'adm-menu-num', hidden: true }));
    if (!p.href) a.addEventListener('click', (e) => { e.preventDefault(); irPara(p.id); fecharMenuCelular(); });
    itens[p.id] = el('li', { hidden: p.id === 'outras' }, a); lista.append(itens[p.id]);
  }
  const celular = () => matchMedia('(max-width: 900px)').matches;
  const fecharMenuCelular = () => { if (celular()) { raiz.classList.remove('is-menu-aberto'); fundoMenu.hidden = true; } };
  botaoRecolher.addEventListener('click', () => {
    if (celular()) { const aberto = raiz.classList.toggle('is-menu-aberto'); fundoMenu.hidden = !aberto; botaoRecolher.setAttribute('aria-expanded', String(aberto)); return; }
    const r = raiz.classList.toggle('is-recolhido'); gravarPref('menu-recolhido', r); botaoRecolher.setAttribute('aria-expanded', String(!r));
    botaoRecolher.setAttribute('aria-label', r ? 'Expandir o menu' : 'Recolher o menu');
  });
  fundoMenu.addEventListener('click', fecharMenuCelular);

  /* pop-ups da barra superior */
  const alternarPop = (botao, caixa) => {
    const abrir = caixa.hidden;
    [caixaNotif, caixaPerfil].forEach((c) => { c.hidden = true; }); [sino, perfilBotao].forEach((b) => b.setAttribute('aria-expanded', 'false'));
    caixa.hidden = !abrir; botao.setAttribute('aria-expanded', String(abrir));
  };
  sino.addEventListener('click', () => alternarPop(sino, caixaNotif));
  perfilBotao.addEventListener('click', () => alternarPop(perfilBotao, caixaPerfil));
  document.addEventListener('click', (e) => { if (!e.target.closest('.adm-pop-ancora')) { caixaNotif.hidden = caixaPerfil.hidden = true; sino.setAttribute('aria-expanded', 'false'); perfilBotao.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { caixaNotif.hidden = caixaPerfil.hidden = true; fecharMenuCelular(); } });

  /* ---------- navegação entre páginas */
  const carregadas = new Set();
  let atual = '';
  let rotaAtual = '';
  let moduloTurmas = null;
  function irPara(idCompleto, forcar = false) {
    const [base, ...resto] = String(idCompleto || '').split('/');
    const sub = resto.join('/');
    const p = PAGINAS.find((x) => x.id === base && !x.href) || PAGINAS[0];
    const mudouPagina = atual !== p.id;
    atual = p.id;
    rotaAtual = `${p.id}${sub ? `/${sub}` : ''}`;
    raiz.dataset.pagina = p.id;
    tituloPagina.textContent = p.titulo;
    for (const [k, sec] of Object.entries(paginas)) sec.hidden = k !== p.id;
    for (const [k, li] of Object.entries(itens)) { if (k === p.id) li.firstChild.setAttribute('aria-current', 'page'); else li.firstChild.removeAttribute('aria-current'); }
    distribuir();
    if (location.hash !== `#${rotaAtual}`) history.replaceState(null, '', `${location.pathname}${location.search}#${rotaAtual}`);
    if (p.id === 'turmas') abrirTurmas(sub);
    else if (PAGINAS_CONTEUDO[p.id]) abrirConteudo(p.id, sub);
    else if (!carregadas.has(p.id)) { carregadas.add(p.id); carregar[p.id]?.(); }
    if (mudouPagina || forcar) conteudo.scrollTo?.({ top: 0 }), window.scrollTo?.({ top: 0 });
  }
  let moduloConteudo = null;
  const montadas = {};
  function abrirConteudo(id, sub) {
    const usar = () => {
      const nome = PAGINAS_CONTEUDO[id];
      if (!montadas[id]) montadas[id] = moduloConteudo[nome](paginas[id]) || {};
      montadas[id].rota?.(sub);
    };
    if (moduloConteudo) { usar(); return; }
    paginas[id].replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando…' }));
    import(`/admin/painel/conteudo.js?v=${VERSAO}`).then((m) => {
      moduloConteudo = m.criarConteudo({ supabase, rpc, erroTexto, user, irParaPagina: irPara, u: { el, svg, num, data, dataHora, selo, carregando, baixarCsv, confirmar } });
      if (PAGINAS_CONTEUDO[atual]) { const alvoId = atual; const s2 = rotaAtual.split('/').slice(1).join('/'); id = alvoId; sub = s2; }
      usar();
    }).catch((e) => { console.error(e); paginas[id].replaceChildren(el('p', { class: 'adm-erro', role: 'alert', text: 'Esta página não carregou. Atualize a página.' })); });
  }
  function abrirTurmas(sub) {
    if (moduloTurmas) { moduloTurmas.rota(sub); return; }
    paginas.turmas.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando turmas…' }));
    import(`/admin/painel/turmas.js?v=${VERSAO}-alunos`).then((m) => {
      moduloTurmas = m.montarTurmas({ supabase, alvo: paginas.turmas, rpc, erroTexto, abrirFicha: (id) => usuarios.abrirFicha(id), irParaPagina: irPara,
        u: { el, svg, num, data, dataHora, selo, carregando, baixarCsv, confirmar } });
      moduloTurmas.rota(sub);
    }).catch(() => paginas.turmas.replaceChildren(el('p', { class: 'adm-erro', role: 'alert', text: 'A página de turmas não carregou. Atualize a página.' })));
  }
  window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && id !== rotaAtual) irPara(id); });

  /* ---------- ferramentas existentes: cada seção vai para a sua página (sem sair do lugar) */
  let distribuindo = 0;
  function distribuir() {
    const mapa = new Map();
    PAGINAS.forEach((p) => (p.legado || []).forEach((s) => mapa.set(s, p.id)));
    let outras = 0;
    for (const sec of legado.querySelectorAll('details.admin-dashboard-section')) {
      const chave = String(sec.dataset.adminSection || '').trim();
      const destino = OCULTAS.has(chave) ? 'oculto' : mapa.get(chave) || 'outras';
      if (destino === 'outras') outras++;
      sec.dataset.painelPagina = destino;
      if (!sec.dataset.painelAberto) { sec.dataset.painelAberto = '1'; sec.open = true; }
    }
    for (const filho of legado.children) {
      if (filho.matches('.admin-dashboard-sections, details.admin-dashboard-section')) continue;
      if (filho.querySelector('details.admin-dashboard-section')) { filho.dataset.painelPagina = 'contem'; continue; } // contêiner de features.js
      if (filho.matches('.dashboard-cards, [data-notification-panel], p[role="status"]')) { filho.dataset.painelPagina = filho.matches('p[role="status"]') ? 'todas' : 'oculto'; continue; }
      if (filho.matches('section.account-section, aside, .auth-notice')) { filho.dataset.painelPagina = filho.matches('.auth-notice') ? 'todas' : 'outras'; if (!filho.matches('.auth-notice')) outras++; }
    }
    itens.outras.hidden = !outras;
    const pagina = PAGINAS.find((p) => p.id === atual);
    const temLegado = pagina && (pagina.legado || []).length && legado.querySelector(`[data-painel-pagina="${atual}"]`);
    legado.dataset.mostrar = atual;
    legado.toggleAttribute('data-tem-legado', Boolean(pagina && pagina.legado));
    legadoTitulo.hidden = !(temLegado && pagina.legadoTitulo);
    legadoTitulo.textContent = pagina?.legadoTitulo || '';
    if (atual === 'outras' && !outras) paginas.outras.replaceChildren(el('p', { class: 'adm-nota', text: 'Nenhuma ferramenta extra no momento.' }));
  }
  new MutationObserver(() => { cancelAnimationFrame(distribuindo); distribuindo = requestAnimationFrame(distribuir); }).observe(legado, { childList: true, subtree: true });

  /* ---------- contadores do menu e notificações */
  async function atualizarPendencias(resumo) {
    try {
      const r = resumo || await rpc('admin_painel_resumo', { p_semanas: 4 });
      const p = r.pendencias || {};
      const total = Number(p.professores || 0) + Number(p.escolas || 0) + Number(p.atividades || 0);
      const n = itens.pendencias.querySelector('.adm-menu-num');
      n.hidden = !total; n.textContent = String(total);
      n.setAttribute('aria-label', `${total} pendência${total === 1 ? '' : 's'}`);
    } catch { /* menu sem contador */ }
  }
  async function carregarNotificacoes() {
    const { data: lista, error } = await supabase.from('notifications').select('id,kind,title,body,href,created_at,read_at').eq('recipient_id', user.id).order('created_at', { ascending: false }).limit(15);
    const cont = sino.querySelector('.adm-contador');
    if (error) { caixaNotif.replaceChildren(el('p', { class: 'adm-nota', text: 'As notificações não abriram agora.' })); return; }
    const naoLidas = (lista || []).filter((x) => !x.read_at).length;
    cont.hidden = !naoLidas; cont.textContent = String(naoLidas);
    sino.setAttribute('aria-label', naoLidas ? `Notificações: ${naoLidas} não lida${naoLidas > 1 ? 's' : ''}` : 'Notificações');
    const marcarTodas = el('button', { type: 'button', class: 'adm-link', text: 'Marcar todas como lidas', hidden: !naoLidas });
    marcarTodas.addEventListener('click', async () => {
      carregando(marcarTodas, true);
      await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('recipient_id', user.id).is('read_at', null);
      await carregarNotificacoes();
    });
    caixaNotif.replaceChildren(el('div', { class: 'adm-pop-topo' }, el('strong', { text: 'Notificações' }), marcarTodas),
      (lista || []).length ? el('ul', { class: 'adm-notif', role: 'list' }, ...(lista || []).map((x) => el('li', { class: x.read_at ? '' : 'is-nova' },
        el('strong', { text: x.title || 'Aviso' }), el('p', { text: x.body || '' }), el('small', { text: dataHora(x.created_at) })))) : el('p', { class: 'adm-nota', text: 'Nenhuma notificação.' }));
  }

  /* ---------- Visão geral */
  const carregar = {};
  let catalogoLabs = null;
  async function contarLaboratorios() {
    if (catalogoLabs) return catalogoLabs;
    try {
      const [nav, mapa] = await Promise.all([import('/navegacao/navegacao.js?v=nav-20261208-2'), import('/navegacao/mapa-do-site.js?v=nav-20261204-2')]);
      const fisica = await nav.laboratoriosDeFisica();
      const quimica = Object.values(mapa.PAGINAS).filter((p) => p.pai === 'lab-quimica').length;
      catalogoLabs = { fisica: fisica.length, quimica, nomes: mapa.PAGINAS };
    } catch { catalogoLabs = { fisica: null, quimica: null, nomes: {} }; }
    return catalogoLabs;
  }
  const kpi = (rotulo, valor, detalhe, alvo, tipo) => el(alvo ? 'a' : 'article', { class: `adm-kpi${tipo ? ` adm-kpi-${tipo}` : ''}`, href: alvo ? `#${alvo}` : null, onclick: alvo ? (e) => { e.preventDefault(); irPara(alvo); } : null },
    el('span', { class: 'adm-kpi-rotulo', text: rotulo }), el('strong', { class: 'adm-kpi-valor', text: valor }), detalhe ? el('small', { text: detalhe }) : null);
  function graficosSemanais(r) {
    const s = r.semanas || [];
    const cats = s.map((x) => semanaRotulo(x.inicio));
    return [
      grafico({ titulo: 'Cadastros por semana', descricao: 'Contas novas por tipo, pela data de criação.', categorias: cats, series: [
        { nome: 'Alunos', valores: s.map((x) => x.alunos) }, { nome: 'Professores', valores: s.map((x) => x.professores) }, { nome: 'Escolas e administração', valores: s.map((x) => x.outros) }] }),
      grafico({ titulo: 'Total de contas', descricao: 'Contas existentes ao fim de cada semana (contas apagadas não entram).', tipo: 'linhas', categorias: cats, series: [{ nome: 'Contas', valores: s.map((x) => x.acumulado) }] }),
      grafico({ titulo: 'Uso da plataforma por semana', descricao: 'Atividades enviadas, aulas concluídas e laboratórios abertos pela primeira vez por alguém.', tipo: 'linhas', categorias: cats, series: [
        { nome: 'Atividades enviadas', valores: s.map((x) => x.envios) }, { nome: 'Aulas concluídas', valores: s.map((x) => x.aulas) }, { nome: 'Laboratórios novos', valores: s.map((x) => x.laboratorios_novos) }] })
    ];
  }
  carregar.painel = async () => {
    const alvo = paginas.painel;
    alvo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando os números…' }));
    try {
      const [r, est, labs] = await Promise.all([rpc('admin_painel_resumo', { p_semanas: 12 }), rpc('admin_estado_sistema').catch(() => null), contarLaboratorios()]);
      const c = r.contas || {}, t = r.conteudo || {}, p = r.pendencias || {};
      const pend = Number(p.professores || 0) + Number(p.escolas || 0) + Number(p.atividades || 0);
      const falhaTarefa = (est?.tarefas || []).some((x) => x.ultima && x.ultima.situacao === 'failed') || Number(est?.exclusoes_com_falha || 0) > 0;
      const labsTotal = labs.fisica === null ? null : labs.fisica + labs.quimica;
      atualizarPendencias(r);
      alvo.replaceChildren(
        el('div', { class: 'adm-kpis' },
          kpi('Alunos', num(c.alunos), `${num(c.alunos_total)} cadastrados no total`, 'usuarios'),
          kpi('Professores aprovados', num(c.professores_aprovados), null, 'usuarios'),
          kpi('Professores aguardando', num(c.professores_pendentes), null, 'pendencias', Number(c.professores_pendentes) ? 'aviso' : ''),
          kpi('Usuários ativos', num(c.ativos_30d), `entraram nos últimos 30 dias · ${num(c.ativos_7d)} em 7 dias`),
          kpi('Novos cadastros', num(c.novos_30d), `últimos 30 dias · ${num(c.novos_7d)} em 7 dias`),
          kpi('Laboratórios disponíveis', num(labsTotal), labs.fisica === null ? 'catálogo indisponível' : `${labs.fisica} de Física · ${labs.quimica} de Química`, null),
          kpi('Questões', num(t.questoes), `${num(t.questoes_publicadas)} publicadas`),
          kpi('Cursos e aulas', `${num(t.cursos)} · ${num(t.aulas)}`, 'cursos · aulas', 'cursos'),
          kpi('Turmas', num(t.turmas), `${num(t.turmas_abertas)} abertas`, 'turmas'),
          kpi('Atividades realizadas', num(t.envios), `${num(t.aulas_concluidas)} aulas concluídas · ${num(t.visitas_laboratorios)} visitas a laboratórios`),
          kpi('Solicitações pendentes', num(pend), `${num(p.exclusoes)} conta(s) aguardando exclusão`, 'pendencias', pend ? 'aviso' : ''),
          kpi('Situação do sistema', est ? (falhaTarefa ? 'Atenção' : 'Normal') : '—', est ? `banco com ${String(est.banco_mb).replace('.', ',')} MB` : 'sem leitura', 'monitoramento', est ? (falhaTarefa ? 'erro' : 'ok') : '')),
        el('div', { class: 'adm-grade-graficos' }, ...graficosSemanais(r)),
        el('p', { class: 'adm-nota', text: `Números calculados pelo banco em ${dataHora(r.gerado_em)}. "Alunos" e "Professores aprovados" seguem a mesma regra dos contadores da página inicial.` }));
    } catch (e) { alvo.replaceChildren(el('p', { class: 'adm-erro', role: 'alert', text: erroTexto(e) })); }
  };

  /* ---------- Pendências */
  async function revisarProfessor(id, estado, botao, depois) {
    const recusa = estado !== 'verified';
    const r = await confirmar({
      titulo: estado === 'verified' ? 'Aprovar este professor?' : estado === 'blocked' ? 'Suspender o acesso docente?' : 'Recusar este professor?',
      texto: estado === 'verified' ? 'A conta passa a ter as ferramentas de professor e entra no contador público.' : 'A conta perde as ferramentas de professor. O perfil e os dados continuam guardados.',
      botao: estado === 'verified' ? 'Aprovar' : estado === 'blocked' ? 'Suspender' : 'Recusar', perigo: recusa, pedirNota: recusa, rotuloNota: 'Motivo (aparece para o professor; opcional)'
    });
    if (!r.ok) return;
    carregando(botao, true);
    try { await rpc('admin_review_teacher', { p_user_id: id, p_status: estado, p_note: r.nota }); await depois?.(); }
    catch (e) { carregando(botao, false); alert(erroTexto(e)); }
  }
  async function mudarSituacao(id, papel, de, para, botao, depois) {
    const bloquear = para === 'blocked';
    const r = await confirmar({
      titulo: bloquear ? (papel === 'escola' ? (de === 'pending' ? 'Recusar esta escola?' : 'Suspender esta escola?') : 'Bloquear esta conta?') : (papel === 'escola' && de === 'pending' ? 'Aprovar esta escola?' : 'Reativar esta conta?'),
      texto: bloquear ? 'A conta perde o acesso às áreas protegidas. O cadastro e os dados continuam guardados.' : 'A conta volta a ter acesso às áreas do seu tipo.',
      botao: bloquear ? 'Bloquear' : 'Confirmar', perigo: bloquear
    });
    if (!r.ok) return;
    carregando(botao, true);
    let q = supabase.from('user_roles').update({ status: para }).eq('user_id', id).neq('role', 'admin');
    if (papel) q = q.eq('role', papel);
    if (de) q = q.eq('status', de);
    const { data: linha, error } = await q.select('user_id,status').maybeSingle();
    if (error || !linha) { carregando(botao, false); alert(error ? erroTexto(error) : 'A conta não está mais na situação esperada. Atualize a página.'); return; }
    await depois?.();
  }
  carregar.pendencias = async () => {
    const alvo = paginas.pendencias;
    alvo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando pendências…' }));
    const recarregar = async () => { await carregar.pendencias(); atualizarPendencias(); carregadas.delete('usuarios'); };
    try {
      const [profs, escolas, ativs, excl] = await Promise.all([
        rpc('admin_listar_usuarios', { p_busca: '', p_papel: 'professor', p_situacao: 'pending', p_limite: 200, p_deslocamento: 0 }),
        rpc('admin_listar_usuarios', { p_busca: '', p_papel: 'escola', p_situacao: 'pending', p_limite: 200, p_deslocamento: 0 }),
        supabase.from('activities').select('id,title,subject,description,created_at,created_by').eq('approval_status', 'pending').order('created_at').then(({ data: d, error }) => { if (error) throw error; return d || []; }),
        rpc('admin_exclusoes_agendadas')
      ]);
      const pendProfs = (profs || []).filter((x) => ['pending', 'review', null].includes(x.verificacao));
      const bloco = (titulo, n, desc, linhas, vazio) => el('article', { class: `adm-cartao${n ? ' adm-destaque' : ''}` },
        el('div', { class: 'adm-cartao-topo' }, el('div', {}, el('h3', {}, titulo, ' ', selo(String(n), n ? 'aviso' : '')), el('p', { class: 'adm-nota', text: desc }))),
        n ? el('ul', { class: 'adm-fila', role: 'list' }, ...linhas) : el('p', { class: 'adm-vazio', text: vazio }));
      const linha = (titulo, detalhe, ...acoes) => el('li', {}, el('div', {}, el('strong', { text: titulo }), el('small', { text: detalhe })), el('div', { class: 'adm-acoes' }, ...acoes));
      const botao = (texto, tipo, fn) => { const b = el('button', { type: 'button', class: `button ${tipo === 'perigo' ? 'adm-botao-perigo-suave' : tipo === 'ok' ? 'button-primary' : 'button-outline'} adm-botao-p`, text: texto }); b.addEventListener('click', () => fn(b)); return b; };
      alvo.replaceChildren(el('div', { class: 'adm-grade-2' },
        bloco('Professores aguardando aprovação', pendProfs.length, 'Só professores aprovados entram em turmas e no contador público.',
          pendProfs.map((x) => linha(x.nome || 'Sem nome', `${x.email} · pedido em ${data(x.criado_em)}${x.verificacao === 'review' ? ' · pediu reanálise' : ''}`,
            botao('Ver ficha', '', () => usuarios.abrirFicha(x.id)),
            botao('Recusar', 'perigo', (b) => revisarProfessor(x.id, 'rejected', b, recarregar)),
            botao('Aprovar', 'ok', (b) => revisarProfessor(x.id, 'verified', b, recarregar)))), 'Nenhum professor aguardando.'),
        bloco('Escolas aguardando aprovação', (escolas || []).length, 'Confira os dados institucionais na ficha antes de aprovar.',
          (escolas || []).map((x) => linha(x.nome || 'Escola', `${x.email} · pedido em ${data(x.criado_em)}`,
            botao('Ver ficha', '', () => usuarios.abrirFicha(x.id)),
            botao('Recusar', 'perigo', (b) => mudarSituacao(x.id, 'escola', 'pending', 'blocked', b, recarregar)),
            botao('Aprovar', 'ok', (b) => mudarSituacao(x.id, 'escola', 'pending', 'active', b, recarregar)))), 'Nenhuma escola aguardando.'),
        bloco('Atividades aguardando aprovação', ativs.length, 'Enviadas por professores em turmas que exigem aprovação.',
          ativs.map((a) => linha(a.title, `${a.subject || 'Sem disciplina'} · enviada em ${data(a.created_at)}`,
            botao('Recusar', 'perigo', async (b) => { const r = await confirmar({ titulo: 'Recusar a atividade?', texto: 'O professor recebe o aviso com o motivo.', botao: 'Recusar', perigo: true, pedirNota: true }); if (!r.ok) return; carregando(b, true); try { await rpc('admin_review_activity', { p_activity: a.id, p_status: 'rejected', p_note: r.nota }); await recarregar(); } catch (e) { carregando(b, false); alert(erroTexto(e)); } }),
            botao('Pedir ajustes', '', async (b) => { const r = await confirmar({ titulo: 'Pedir ajustes?', texto: 'A atividade volta para o professor revisar.', botao: 'Enviar pedido', pedirNota: true, rotuloNota: 'O que precisa mudar' }); if (!r.ok) return; carregando(b, true); try { await rpc('admin_review_activity', { p_activity: a.id, p_status: 'changes_requested', p_note: r.nota }); await recarregar(); } catch (e) { carregando(b, false); alert(erroTexto(e)); } }),
            botao('Aprovar e publicar', 'ok', async (b) => { carregando(b, true); try { await rpc('admin_review_activity', { p_activity: a.id, p_status: 'approved', p_note: '' }); await recarregar(); } catch (e) { carregando(b, false); alert(erroTexto(e)); } }))), 'Nenhuma atividade aguardando.'),
        bloco('Contas aguardando exclusão', (excl || []).length, 'A própria pessoa pediu; ela pode desistir até a data. Depois, a exclusão roda sozinha.',
          (excl || []).map((x) => linha(x.nome || 'Conta', `${x.email || ''} · pedido em ${data(x.pedido_em)} · exclusão em ${data(x.excluir_em)}${x.tentativas ? ` · ${x.tentativas} tentativa(s) com falha` : ''}`,
            botao('Ver ficha', '', () => usuarios.abrirFicha(x.user_id)))), 'Nenhuma conta aguardando exclusão.')));
    } catch (e) { alvo.replaceChildren(el('p', { class: 'adm-erro', role: 'alert', text: erroTexto(e) })); }
  };

  /* ---------- Usuários */
  const usuarios = (() => {
    const estado = { busca: '', papel: '', situacao: '', pagina: 0, total: 0, linhas: [], visitas: new Map(), desvio: 0 };
    const fBusca = el('input', { type: 'search', id: 'adm-u-busca', placeholder: 'Nome ou e-mail' });
    const fPapel = el('select', { id: 'adm-u-papel' }, el('option', { value: '', text: 'Todos os tipos' }), ...Object.entries(PAPEL).map(([v, t]) => el('option', { value: v, text: t })));
    const fSit = el('select', { id: 'adm-u-situacao' }, el('option', { value: '', text: 'Todas as situações' }),
      el('option', { value: 'online', text: 'Online agora' }), el('option', { value: 'active', text: 'Ativas' }), el('option', { value: 'pending', text: 'Pendentes' }), el('option', { value: 'blocked', text: 'Bloqueadas' }),
      el('option', { value: 'sem_confirmar', text: 'E-mail não confirmado' }), el('option', { value: 'exclusao', text: 'Exclusão agendada' }));
    const corpo = el('tbody');
    const info = el('p', { class: 'adm-nota', role: 'status', 'aria-live': 'polite' });
    const ant = el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Anterior' });
    const prox = el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Próxima' });
    const exportar = el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Exportar CSV' });
    let timer = 0;
    const filtros = el('form', { class: 'adm-filtros', role: 'search', onsubmit: (e) => { e.preventDefault(); estado.pagina = 0; buscarAgora(); } },
      el('label', { class: 'adm-campo', for: 'adm-u-busca' }, el('span', { text: 'Buscar' }), fBusca),
      el('label', { class: 'adm-campo', for: 'adm-u-papel' }, el('span', { text: 'Tipo de conta' }), fPapel),
      el('label', { class: 'adm-campo', for: 'adm-u-situacao' }, el('span', { text: 'Situação' }), fSit), exportar);
    fBusca.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { estado.pagina = 0; buscarAgora(); }, 350); });
    [fPapel, fSit].forEach((s) => s.addEventListener('change', () => { estado.pagina = 0; buscarAgora(); }));
    ant.addEventListener('click', () => { if (estado.pagina > 0) { estado.pagina--; buscarAgora(); } });
    prox.addEventListener('click', () => { if ((estado.pagina + 1) * POR_PAGINA < estado.total) { estado.pagina++; buscarAgora(); } });
    exportar.addEventListener('click', async () => {
      carregando(exportar, true, 'Gerando…');
      try {
        const todas = await rpc('admin_listar_usuarios', { p_busca: fBusca.value, p_papel: fPapel.value, p_situacao: fSit.value, p_limite: 5000, p_deslocamento: 0 });
        baixarCsv('usuarios-diario-dos-bns', [['Nome', 'E-mail', 'Tipo', 'Situação', 'Verificação docente', 'Cadastro', 'Última visita', 'Último login', 'E-mail confirmado', 'Exclusão agendada para'],
          ...todas.map((x) => [x.nome, x.email, PAPEL[x.papel] || x.papel || '', SITUACAO[x.situacao] || x.situacao || '', VERIFICACAO[x.verificacao] || '', x.criado_em, x.ultima_visita || '', x.ultimo_acesso || '', x.email_confirmado ? 'sim' : 'não', x.exclusao_em || ''])]);
      } catch (e) { alert(erroTexto(e)); }
      carregando(exportar, false);
    });
    const selosDe = (x) => [
      x.situacao ? selo(SITUACAO[x.situacao] || x.situacao, x.situacao === 'active' ? 'ok' : x.situacao === 'pending' ? 'aviso' : 'erro') : selo('Sem papel', 'erro'),
      x.papel === 'professor' && x.verificacao ? selo(VERIFICACAO[x.verificacao] || x.verificacao, x.verificacao === 'verified' ? 'ok' : ['rejected', 'blocked'].includes(x.verificacao) ? 'erro' : 'aviso') : null,
      x.email_confirmado ? null : selo('E-mail não confirmado', 'aviso'),
      x.exclusao_em ? selo(`Exclusão em ${data(x.exclusao_em, { day: '2-digit', month: 'short' })}`, 'erro') : null];
    /* ---- última visita e "online agora", ao vivo */
    const agoraServidor = () => Date.now() + estado.desvio;
    const vivo = el('p', { class: 'adm-nota adm-vivo', 'data-estado': 'parado', text: 'Atualização ao vivo: conectando…' });
    function pintarVisita(td) {
      const t = estado.visitas.get(td.dataset.conta) || 0, agora = agoraServidor();
      const online = t && agora - t < ONLINE_MS;
      const login = td.dataset.login ? `Último login: ${dataHora(td.dataset.login)}` : 'Nunca fez login';
      td.title = t ? `Último sinal: ${dataHora(t)} · ${login}` : login;
      const novo = online ? 'online' : visitaTexto(t, agora);
      if (td.dataset.mostra === novo) return;
      td.dataset.mostra = novo;
      td.replaceChildren(online ? selo('Online agora', 'ok adm-online') : document.createTextNode(novo));
    }
    const repintar = (id) => corpo.querySelectorAll(id ? `td[data-conta="${CSS.escape(id)}"]` : 'td[data-conta]').forEach(pintarVisita);
    let canal = null, relogio = 0, ultimaBusca = 0, atrasada = 0;
    const naTela = () => document.visibilityState === 'visible' && corpo.isConnected && !document.querySelector('dialog.adm-ficha[open]');
    const atualizarDepois = () => { clearTimeout(atrasada); atrasada = setTimeout(() => { if (naTela() && !corpo.contains(document.activeElement)) buscarAgora(true); }, 1500); };
    function ligarAoVivo() {
      if (!relogio) relogio = setInterval(() => {
        if (!corpo.isConnected) return;
        repintar();
        // novas contas, mudanças de situação e quem saiu do filtro "online": nova leitura a cada minuto
        if (naTela() && Date.now() - ultimaBusca > 60000 && !corpo.contains(document.activeElement)) buscarAgora(true);
      }, 20000);
      if (canal || !supabase.channel) return;
      canal = supabase.channel('admin-atividade-contas')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'usage_days' }, (m) => {
          const r = m.new || {}, t = Date.parse(r.last_ping || '');
          if (!r.user_id || !t) return;
          estado.desvio = Math.max(estado.desvio, t - Date.now()); // o aviso nunca vem do futuro: corrige relógio atrasado
          const conhecida = estado.visitas.has(r.user_id);
          if (t > (estado.visitas.get(r.user_id) || 0)) { estado.visitas.set(r.user_id, t); repintar(r.user_id); }
          if (!conhecida && estado.situacao === 'online') atualizarDepois();
        })
        .subscribe((status) => {
          const ok = status === 'SUBSCRIBED';
          vivo.dataset.estado = ok ? 'ok' : 'parado';
          vivo.textContent = ok ? 'Atualização ao vivo ativa.' : 'Atualização ao vivo indisponível agora; a lista é relida a cada minuto.';
        });
      addEventListener('pagehide', () => { if (canal) supabase.removeChannel(canal); canal = null; clearInterval(relogio); relogio = 0; }, { once: true });
    }
    async function buscarAgora(silencioso = false) {
      ultimaBusca = Date.now();
      estado.busca = fBusca.value; estado.papel = fPapel.value; estado.situacao = fSit.value;
      if (!silencioso) info.textContent = 'Carregando…';
      try {
        const pedido = Date.now();
        const linhas = await rpc('admin_listar_usuarios', { p_busca: estado.busca, p_papel: estado.papel, p_situacao: estado.situacao, p_limite: POR_PAGINA, p_deslocamento: estado.pagina * POR_PAGINA });
        estado.linhas = linhas || []; estado.total = Number(linhas?.[0]?.total || 0);
        if (linhas?.[0]?.agora) estado.desvio = Date.parse(linhas[0].agora) - (pedido + Date.now()) / 2;
        for (const x of estado.linhas) { const t = Date.parse(x.ultima_visita || ''); if (t && t > (estado.visitas.get(x.id) || 0)) estado.visitas.set(x.id, t); }
        corpo.replaceChildren(...estado.linhas.map((x) => el('tr', {},
          el('td', {}, el('button', { type: 'button', class: 'adm-link adm-nome', text: x.nome || 'Sem nome', onclick: () => abrirFicha(x.id) }), el('small', { text: x.email })),
          el('td', { text: PAPEL[x.papel] || '—' }), el('td', {}, el('div', { class: 'adm-selos' }, ...selosDe(x))),
          el('td', { text: data(x.criado_em) }), el('td', { class: 'adm-visita', 'data-conta': x.id, 'data-login': x.ultimo_acesso || '' }),
          el('td', { class: 'num' }, el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Abrir', 'aria-label': `Abrir ficha de ${x.nome || x.email}`, onclick: () => abrirFicha(x.id) })))));
        repintar();
        if (!estado.linhas.length) corpo.append(el('tr', {}, el('td', { colspan: '6', class: 'adm-vazio', text: 'Nenhuma conta com esses filtros.' })));
        const ini = estado.total ? estado.pagina * POR_PAGINA + 1 : 0;
        info.textContent = `${nf.format(ini)}–${nf.format(Math.min(estado.total, (estado.pagina + 1) * POR_PAGINA))} de ${nf.format(estado.total)} conta(s)`;
        ant.disabled = estado.pagina === 0; prox.disabled = (estado.pagina + 1) * POR_PAGINA >= estado.total;
      } catch (e) { if (!silencioso) { corpo.replaceChildren(); info.textContent = erroTexto(e); } }
    }
    async function abrirFicha(id) {
      const corpoFicha = el('div', { class: 'adm-ficha-corpo' }, el('p', { class: 'adm-nota', text: 'Carregando a ficha…' }));
      const fechar = el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': 'Fechar a ficha' }, svg('fechar'));
      const dlg = el('dialog', { class: 'adm-ficha', 'aria-labelledby': 'adm-ficha-titulo' }, el('div', { class: 'adm-ficha-topo' }, el('h2', { id: 'adm-ficha-titulo', text: 'Ficha da conta' }), fechar), corpoFicha);
      fechar.addEventListener('click', () => dlg.close());
      dlg.addEventListener('close', () => dlg.remove());
      document.body.append(dlg); dlg.showModal();
      const depois = async () => { dlg.close(); carregadas.delete('pendencias'); await buscarAgora(); atualizarPendencias(); };
      try {
        const f = await rpc('admin_usuario_detalhe', { p_user: id });
        if (!f) { corpoFicha.replaceChildren(el('p', { class: 'adm-erro', text: 'Conta não encontrada.' })); return; }
        const p = f.perfil || {}, papel = f.papel?.papel, sit = f.papel?.situacao, v = f.verificacao, a = f.atividade || {}, esc = f.escola;
        dlg.querySelector('#adm-ficha-titulo').textContent = p.display_name || f.email;
        const dl = (pares) => el('dl', { class: 'adm-dl' }, ...pares.filter(([, val]) => val !== null && val !== undefined && val !== '').flatMap(([k, val]) => [el('dt', { text: k }), el('dd', { text: String(val) })]));
        const acoes = el('div', { class: 'adm-acoes adm-acoes-ficha' });
        const b = (texto, tipo, fn) => { const x = el('button', { type: 'button', class: `button ${tipo === 'perigo' ? 'adm-botao-perigo-suave' : tipo === 'ok' ? 'button-primary' : 'button-outline'} adm-botao-p`, text: texto }); x.addEventListener('click', () => fn(x)); acoes.append(x); };
        if (id === user.id || papel === 'admin') acoes.append(el('p', { class: 'adm-nota', text: 'Contas de administrador são geridas pelo proprietário, direto no banco.' }));
        else if (papel === 'professor') {
          if (sit === 'pending') { b('Recusar professor', 'perigo', (x) => revisarProfessor(id, 'rejected', x, depois)); b('Aprovar professor', 'ok', (x) => revisarProfessor(id, 'verified', x, depois)); }
          else if (sit === 'active') b('Suspender acesso docente', 'perigo', (x) => revisarProfessor(id, 'blocked', x, depois));
          else if (sit === 'blocked') b('Reativar professor', 'ok', (x) => revisarProfessor(id, 'verified', x, depois));
        } else if (papel === 'escola') {
          if (sit === 'pending') { b('Recusar escola', 'perigo', (x) => mudarSituacao(id, 'escola', 'pending', 'blocked', x, depois)); b('Aprovar escola', 'ok', (x) => mudarSituacao(id, 'escola', 'pending', 'active', x, depois)); }
          else if (sit === 'active') b('Suspender escola', 'perigo', (x) => mudarSituacao(id, 'escola', 'active', 'blocked', x, depois));
          else b('Reativar escola', 'ok', (x) => mudarSituacao(id, null, null, 'active', x, depois));
        } else if (papel) {
          if (sit === 'blocked') b('Reativar conta', 'ok', (x) => mudarSituacao(id, null, null, 'active', x, depois));
          else b('Bloquear conta', 'perigo', (x) => mudarSituacao(id, null, null, 'blocked', x, depois));
        }
        corpoFicha.replaceChildren(...[
          el('div', { class: 'adm-selos' }, selo(PAPEL[papel] || 'Sem papel'), sit ? selo(SITUACAO[sit] || sit, sit === 'active' ? 'ok' : sit === 'pending' ? 'aviso' : 'erro') : null,
            f.segundo_fator ? selo('Verificação em duas etapas', 'ok') : null, f.exclusao ? selo(`Exclusão em ${data(f.exclusao.excluir_em)}`, 'erro') : null),
          el('h3', { text: 'Conta' }),
          dl([['E-mail', f.email], ['E-mail confirmado em', f.email_confirmado_em ? dataHora(f.email_confirmado_em) : 'não confirmado'], ['Cadastro', dataHora(f.criado_em)],
            ['Última visita', f.ultima_visita ? (Date.parse(f.agora) - Date.parse(f.ultima_visita) < ONLINE_MS ? 'online agora' : dataHora(f.ultima_visita)) : 'nunca'],
            ['Último login', f.ultimo_acesso ? dataHora(f.ultimo_acesso) : 'nunca'],
            ['Faixa etária', p.age_range], ['Etapa de ensino', [p.education_level, p.education_detail].filter(Boolean).join(' · ')], ['Formação', [p.teacher_degree_level, p.teacher_degree_program].filter(Boolean).join(' · ')], ['Instituição', p.teacher_institution],
            ['Termos aceitos', p.terms_accepted_at ? `${data(p.terms_accepted_at)} (versão ${p.terms_version || '—'})` : null]]),
          v ? el('h3', { text: 'Verificação docente' }) : null,
          v ? dl([['Situação', VERIFICACAO[v.situacao] || v.situacao], ['Pedido em', dataHora(v.pedido_em)], ['Revisado em', v.revisado_em ? dataHora(v.revisado_em) : 'ainda não'], ['Observação', v.nota]]) : null,
          esc ? el('h3', { text: 'Escola' }) : null,
          esc ? dl([['Nome', esc.school_name], ['Tipo', esc.school_type], ['INEP', esc.inep_code || 'não informado'], ['Direção', esc.director_name], ['Responsável', `${p.display_name || ''} (${esc.responsible_position || ''})`], ['Telefone', esc.contact_phone], ['E-mail institucional', esc.institutional_email], ['Endereço', [esc.street, esc.address_number, esc.address_complement, esc.neighborhood, esc.city, esc.state, esc.postal_code].filter(Boolean).join(', ')], ['Etapas', (esc.education_levels || []).join(', ')]]) : null,
          el('h3', { text: 'Atividade na plataforma' }),
          el('div', { class: 'adm-mini-kpis' }, ...[['Turmas (aluno)', a.turmas_aluno], ['Turmas (professor)', a.turmas_professor], ['Atividades enviadas', a.envios], ['Atividades criadas', a.atividades_criadas], ['Aulas concluídas', a.aulas_concluidas], ['Laboratórios usados', a.laboratorios], ['Favoritos', a.favoritos]]
            .map(([k, val]) => el('div', {}, el('strong', { text: num(val) }), el('span', { text: k })))),
          a.ultimo_envio ? el('p', { class: 'adm-nota', text: `Último envio de atividade: ${dataHora(a.ultimo_envio)}` }) : null,
          f.exclusao ? el('p', { class: 'adm-nota', text: `A pessoa pediu a exclusão em ${dataHora(f.exclusao.pedido_em)}. Só ela pode desistir, entrando com a senha até ${dataHora(f.exclusao.excluir_em)}.` }) : null,
          el('h3', { text: 'Ações' }), acoes,
          el('p', { class: 'adm-nota', text: 'Permissões de cada turma (criar e publicar atividades, aulas e materiais) ficam em Turmas e salas.' })].filter(Boolean));
      } catch (e) { corpoFicha.replaceChildren(el('p', { class: 'adm-erro', role: 'alert', text: erroTexto(e) })); }
    }
    carregar.usuarios = () => {
      paginas.usuarios.replaceChildren(el('article', { class: 'adm-cartao' }, filtros,
        el('div', { class: 'adm-tabela-rolagem' }, el('table', { class: 'adm-tabela adm-tabela-usuarios' },
          el('thead', {}, el('tr', {}, ...['Conta', 'Tipo', 'Situação', 'Cadastro', 'Última visita'].map((t) => el('th', { text: t })), el('th', { class: 'num' }, el('span', { class: 'adm-sr', text: 'Ações' })))), corpo)),
        el('div', { class: 'adm-paginacao' }, info, el('div', { class: 'adm-acoes' }, ant, prox)), vivo,
        el('p', { class: 'adm-nota', text: '“Online agora”: a pessoa está com uma página do site aberta e visível (sinal nos últimos 2 min e meio). “Última visita”: o último sinal enviado com a conta conectada. O painel não lê nem altera senhas. Novos administradores são configurados pelo proprietário, direto no banco.' })));
      ligarAoVivo();
      return buscarAgora();
    };
    return { abrirFicha, buscar: (t) => { fBusca.value = t || ''; estado.pagina = 0; if (carregadas.has('usuarios')) buscarAgora(); } };
  })();

  /* ---------- Relatórios */
  carregar.relatorios = async () => {
    const alvo = paginas.relatorios;
    const periodo = el('select', { id: 'adm-periodo' }, ...[[4, 'Últimas 4 semanas'], [12, 'Últimas 12 semanas'], [26, 'Últimos 6 meses'], [52, 'Último ano']].map(([v, t]) => el('option', { value: v, text: t, selected: v === 12 })));
    const area = el('div', { class: 'adm-relatorio' });
    alvo.replaceChildren(el('div', { class: 'adm-filtros' }, el('label', { class: 'adm-campo', for: 'adm-periodo' }, el('span', { text: 'Período' }), periodo)), area);
    const montar = async () => {
      area.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Calculando…' }));
      try {
        const [r, labs, hist] = await Promise.all([rpc('admin_painel_resumo', { p_semanas: Number(periodo.value) }), contarLaboratorios(), rpc('admin_auditoria', { p_tabela: 'teacher_verifications', p_limite: 100, p_antes_de: null })]);
        const s = r.semanas || [];
        const csvSemanas = el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Exportar semanas (CSV)', onclick: () => baixarCsv('relatorio-semanal', [['Semana (início)', 'Alunos novos', 'Professores novos', 'Escolas e administração', 'Contas ao fim da semana', 'Atividades enviadas', 'Aulas concluídas', 'Laboratórios novos'], ...s.map((x) => [x.inicio.slice(0, 10), x.alunos, x.professores, x.outros, x.acumulado, x.envios, x.aulas, x.laboratorios_novos])]) });
        const nomeLab = (k) => labs.nomes?.[k]?.tituloLongo || labs.nomes?.[k]?.titulo || k;
        const csvLabs = el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Exportar laboratórios (CSV)', onclick: () => baixarCsv('uso-laboratorios', [['Laboratório', 'Pessoas', 'Visitas', 'Última visita'], ...(r.laboratorios || []).map((x) => [nomeLab(x.lab), x.pessoas, x.visitas, x.ultima])]) });
        const aprov = (hist || []).filter((x) => x.mudancas?.status);
        area.replaceChildren(
          el('div', { class: 'adm-acoes' }, csvSemanas, csvLabs),
          el('div', { class: 'adm-grade-graficos' }, ...graficosSemanais(r)),
          el('div', { class: 'adm-grade-2' },
            el('article', { class: 'adm-cartao' }, el('h3', { text: 'Laboratórios mais usados' }), el('p', { class: 'adm-nota', text: 'Desde 08/12/2026, quando o registro começou. Conta só quem estava com a conta conectada.' }),
              (r.laboratorios || []).length ? el('div', { class: 'adm-tabela-rolagem' }, el('table', { class: 'adm-tabela' }, el('thead', {}, el('tr', {}, el('th', { text: 'Laboratório' }), el('th', { class: 'num', text: 'Pessoas' }), el('th', { class: 'num', text: 'Visitas' }), el('th', { text: 'Última' }))),
                el('tbody', {}, ...(r.laboratorios || []).map((x) => el('tr', {}, el('td', { text: nomeLab(x.lab) }), el('td', { class: 'num', text: num(x.pessoas) }), el('td', { class: 'num', text: num(x.visitas) }), el('td', { text: data(x.ultima) })))))) : el('p', { class: 'adm-vazio', text: 'Nenhum uso registrado ainda.' })),
            el('article', { class: 'adm-cartao' }, el('h3', { text: 'Histórico de aprovações de professores' }), el('p', { class: 'adm-nota', text: 'Da trilha de auditoria, que não pode ser alterada.' }),
              aprov.length ? el('ul', { class: 'adm-fila', role: 'list' }, ...aprov.map((x) => el('li', {}, el('div', {}, el('strong', { text: x.registro || 'Professor' }),
                el('small', { text: `${VERIFICACAO[x.mudancas.status.antes] || x.mudancas.status.antes || '—'} → ${VERIFICACAO[x.mudancas.status.depois] || x.mudancas.status.depois} · por ${x.ator_nome} · ${dataHora(x.ocorrido_em)}` }))))) : el('p', { class: 'adm-vazio', text: 'Nenhuma decisão registrada ainda.' }))));
      } catch (e) { area.replaceChildren(el('p', { class: 'adm-erro', role: 'alert', text: erroTexto(e) })); }
    };
    periodo.addEventListener('change', montar);
    return montar();
  };

  /* ---------- Monitoramento */
  carregar.monitoramento = async () => {
    const alvo = paginas.monitoramento;
    alvo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Lendo a situação do sistema…' }));
    const filtroTabela = el('select', { id: 'adm-aud-tabela' }, el('option', { value: '', text: 'Todas as áreas' }), ...Object.entries(TABELA).map(([v, t]) => el('option', { value: v, text: t })));
    const corpoAud = el('tbody');
    const mais = el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Carregar mais' });
    const csvAud = el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Exportar CSV' });
    let ultimo = null; let linhasAud = [];
    const descrever = (m) => Object.entries(m || {}).map(([k, v]) => {
      const rot = { status: 'situação', role: 'papel', is_published: 'publicado', approval_status: 'aprovação', is_open: 'aberta', visibility: 'visibilidade' }[k] || k;
      const t = (x) => (x === true ? 'sim' : x === false ? 'não' : x === null || x === undefined ? '—' : SITUACAO[x] || VERIFICACAO[x] || PAPEL[x] || String(x));
      return `${rot}: ${t(v.antes)} → ${t(v.depois)}`;
    }).join(' · ');
    const lerAud = async (reiniciar) => {
      if (reiniciar) { ultimo = null; linhasAud = []; corpoAud.replaceChildren(); }
      carregando(mais, true);
      try {
        const lote = await rpc('admin_auditoria', { p_tabela: filtroTabela.value, p_limite: 50, p_antes_de: ultimo });
        linhasAud.push(...lote);
        corpoAud.append(...lote.map((x) => el('tr', {}, el('td', { text: dataHora(x.ocorrido_em) }), el('td', {}, x.ator_nome, x.aal === 'aal2' ? ' ' : null, x.aal === 'aal2' ? selo('com código', 'ok') : null),
          el('td', { text: `${OPERACAO[x.operacao] || x.operacao} · ${TABELA[x.tabela] || x.tabela}` }), el('td', { text: [x.registro, descrever(x.mudancas)].filter(Boolean).join(' — ') || (x.colunas || []).join(', ') }))));
        if (!linhasAud.length) corpoAud.append(el('tr', {}, el('td', { colspan: '4', class: 'adm-vazio', text: 'Nenhum registro.' })));
        ultimo = lote.length ? lote[lote.length - 1].id : ultimo;
        carregando(mais, false); mais.hidden = lote.length < 50;
      } catch (e) { carregando(mais, false); corpoAud.replaceChildren(el('tr', {}, el('td', { colspan: '4', class: 'adm-erro', text: erroTexto(e) }))); }
    };
    filtroTabela.addEventListener('change', () => lerAud(true));
    mais.addEventListener('click', () => lerAud(false));
    csvAud.addEventListener('click', () => baixarCsv('auditoria', [['Quando', 'Quem', 'Com segundo fator', 'Ação', 'Área', 'Registro', 'Mudanças'], ...linhasAud.map((x) => [x.ocorrido_em, x.ator_nome, x.aal === 'aal2' ? 'sim' : 'não', OPERACAO[x.operacao] || x.operacao, TABELA[x.tabela] || x.tabela, x.registro, descrever(x.mudancas)])]));
    try {
      const e = await rpc('admin_estado_sistema');
      const tarefas = (e.tarefas || []).map((t) => el('li', {}, el('div', {}, el('strong', { text: t.nome === 'exclusoes-agendadas' ? 'Exclusões agendadas (de hora em hora)' : t.nome }),
        el('small', { text: t.ultima ? `última execução ${dataHora(t.ultima.inicio)}${t.ultima.mensagem ? ` · ${t.ultima.mensagem}` : ''}` : 'ainda não rodou' })),
        selo(!t.ativa ? 'Desligada' : !t.ultima ? 'Aguardando' : t.ultima.situacao === 'succeeded' ? 'Funcionando' : t.ultima.situacao === 'failed' ? 'Falhou' : t.ultima.situacao, !t.ativa || t.ultima?.situacao === 'failed' ? 'erro' : 'ok')));
      alvo.replaceChildren(
        el('div', { class: 'adm-kpis' },
          kpi('Exclusões com falha', num(e.exclusoes_com_falha), 'contas que o sistema tentou apagar e não conseguiu', 'pendencias', Number(e.exclusoes_com_falha) ? 'erro' : 'ok'),
          kpi('Códigos de turma errados (24 h)', num(e.codigo_turma_erros_24h), `${num(e.codigo_turma_contas_suspeitas)} conta(s) com 5 erros ou mais`, null, Number(e.codigo_turma_contas_suspeitas) ? 'aviso' : ''),
          kpi('Alertas de segurança (30 dias)', num(e.alertas_seguranca_30d), 'mudanças de administrador e falhas automáticas'),
          kpi('Banco de dados', `${String(e.banco_mb).replace('.', ',')} MB`, 'plano gratuito: 500 MB'),
          ...(e.arquivos || []).map((b) => kpi(`Arquivos: ${b.bucket}`, `${num(b.arquivos)}`, `${String(b.mb).replace('.', ',')} MB · ${b.publico ? 'público' : 'privado'}`))),
        el('article', { class: 'adm-cartao' }, el('h3', { text: 'Tarefas automáticas' }), el('ul', { class: 'adm-fila', role: 'list' }, ...tarefas)),
        el('article', { class: 'adm-cartao' }, el('div', { class: 'adm-cartao-topo' }, el('div', {}, el('h3', { text: 'Registro de ações' }), el('p', { class: 'adm-nota', text: 'Toda mudança em papéis, verificações, turmas, permissões, animações e exclusões, com quem fez e se a sessão tinha o código do aplicativo. O registro não pode ser alterado nem apagado.' })),
          el('div', { class: 'adm-acoes' }, el('label', { class: 'adm-campo', for: 'adm-aud-tabela' }, el('span', { text: 'Área' }), filtroTabela), csvAud)),
          el('div', { class: 'adm-tabela-rolagem' }, el('table', { class: 'adm-tabela' }, el('thead', {}, el('tr', {}, ...['Quando', 'Quem', 'Ação', 'Detalhes'].map((t) => el('th', { text: t })))), corpoAud)), mais),
        el('article', { class: 'adm-cartao' }, el('h3', { text: 'Erros da aplicação e acessos' }),
          el('p', { class: 'adm-nota', text: 'Os registros de login, erros do servidor e chamadas à API ficam no painel do Supabase (Logs), que guarda tudo com segurança e não expõe dados ao site. Tentativas de senha erradas aparecem ali, em Auth.' }),
          el('a', { class: 'button button-outline adm-botao-p', href: 'https://supabase.com/dashboard/project/glzerebxnlkdtsbrwbhh/logs/explorer', target: '_blank', rel: 'noopener noreferrer', text: 'Abrir os registros no Supabase' })));
      lerAud(true);
    } catch (err) { alvo.replaceChildren(el('p', { class: 'adm-erro', role: 'alert', text: erroTexto(err) })); }
  };

  /* ---------- Configurações */
  carregar.configuracoes = async () => {
    const temaAtual = (() => { try { return localStorage.getItem('diario-bns-theme') || 'auto'; } catch { return 'auto'; } })();
    const temas = el('fieldset', { class: 'adm-opcoes' }, el('legend', { text: 'Tema' }),
      ...[['dark', 'Escuro'], ['light', 'Claro'], ['auto', 'Igual ao aparelho']].map(([v, t]) => el('label', {}, el('input', { type: 'radio', name: 'adm-tema', value: v, checked: v === temaAtual }), el('span', { text: t }))));
    temas.addEventListener('change', (e) => {
      const v = e.target.value;
      try { if (v === 'auto') localStorage.removeItem('diario-bns-theme'); else localStorage.setItem('diario-bns-theme', v); } catch { /* sem localStorage */ }
      document.documentElement.dataset.theme = v === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : v;
    });
    const menuFechado = el('input', { type: 'checkbox', id: 'adm-pref-menu', checked: lerPref('menu-recolhido', false) });
    menuFechado.addEventListener('change', () => { gravarPref('menu-recolhido', menuFechado.checked); raiz.classList.toggle('is-recolhido', menuFechado.checked); });
    let nivel = '—';
    try { const m = await import('/seguranca/mfa.js?v=seg-20261203-1'); const d = await m.nivel(supabase); nivel = d.currentLevel === 'aal2' ? 'Ativa nesta sessão' : d.nextLevel === 'aal2' ? 'Ativa (código pendente)' : 'Desativada'; } catch { /* sem leitura */ }
    const atalho = (texto, pagina) => el('a', { href: `#${pagina}`, class: 'adm-link', text: texto, onclick: (e) => { e.preventDefault(); irPara(pagina); } });
    paginas.configuracoes.replaceChildren(el('div', { class: 'adm-grade-2' },
      el('article', { class: 'adm-cartao' }, el('h3', { text: 'Aparência' }), temas, el('p', { class: 'adm-nota', text: 'Vale para este navegador, em todo o site.' })),
      el('article', { class: 'adm-cartao' }, el('h3', { text: 'Preferências do painel' }),
        el('label', { class: 'adm-check', for: 'adm-pref-menu' }, menuFechado, el('span', { text: 'Abrir o painel com o menu lateral recolhido' }))),
      el('article', { class: 'adm-cartao' }, el('h3', { text: 'Sua conta de administrador' }),
        el('dl', { class: 'adm-dl' }, el('dt', { text: 'E-mail' }), el('dd', { text: user.email || '' }), el('dt', { text: 'Verificação em duas etapas' }), el('dd', { text: nivel })),
        el('p', { class: 'adm-nota', text: 'Com a verificação ativa, o banco só libera ações de administrador em sessões que passaram pelo código do aplicativo.' }),
        el('a', { class: 'button button-outline adm-botao-p', href: '/perfil/#seguranca', text: 'Senha, verificação e aparelhos conectados' })),
      el('article', { class: 'adm-cartao' }, el('h3', { text: 'Onde muda cada configuração do site' }),
        el('ul', { class: 'adm-lista', role: 'list' },
          el('li', {}, atalho('Transmissão ao vivo', 'ao-vivo'), ' — área de vídeo da página inicial.'),
          el('li', {}, atalho('PIX e contribuições', 'pix'), ' — chave, beneficiário, QR Code e textos da página Apoie.'),
          el('li', {}, el('a', { href: '/admin-laboratorios/', class: 'adm-link', text: 'Laboratórios' }), ' — quais simulações aparecem no catálogo.'),
          el('li', {}, atalho('Turmas e salas', 'turmas'), ' — permissões de cada turma.')),
        el('p', { class: 'adm-nota', text: 'Regras de senha, confirmação de e-mail, limites de envio e modelos de e-mail ficam em Authentication, no painel do Supabase: não podem ser mudadas pelo site, de propósito.' }),
        el('a', { class: 'button button-outline adm-botao-p', href: 'https://supabase.com/dashboard/project/glzerebxnlkdtsbrwbhh/auth/providers', target: '_blank', rel: 'noopener noreferrer', text: 'Abrir Authentication no Supabase' }))));
  };

  /* ---------- início */
  const inicial = location.hash.slice(1);
  irPara(PAGINAS.some((p) => p.id === inicial.split('/')[0] && !p.href) ? inicial : 'painel');
  if (!carregadas.has('painel')) atualizarPendencias();
  carregarNotificacoes();
  h.wireLogout();
  return legado;
}
