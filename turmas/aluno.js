/* Turmas do aluno — Diário dos BNs.
   Montado por account-system.js quando a conta é de aluno ativo:
   - /turmas/  → painel "Minhas turmas" (busca, filtros, entrar com código, prazos, avisos)
   - /turma/?id=… → página da turma (Mural, Atividades, Materiais, Laboratórios, Pessoas)
     e a atividade em #atividade/<id> (respostas, rascunho automático, arquivos, entrega, correção).
   Os dados vêm só do banco (funções aluno_turmas, turma_mural, aluno_atividades, aluno_entregar),
   sempre filtrados pelo próprio servidor. Todo texto do banco entra por textContent. */

import { PAGINAS } from '/navegacao/mapa-do-site.js';

const VERSAO = 'turmas-aluno-20261208-1';
const BUCKET = 'class-materials';
const MAX_ARQUIVO = 20 * 1024 * 1024;
const TIPOS_ARQUIVO = '.pdf,.png,.jpg,.jpeg,.webp,.zip,.mp4';
const MIME_OK = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/zip', 'application/x-zip-compressed', 'video/mp4']);

const SITUACAO = {
  pendente: { rotulo: 'Pendente', icone: 'circulo' },
  em_andamento: { rotulo: 'Em andamento', icone: 'lapis' },
  entregue: { rotulo: 'Entregue', icone: 'check' },
  corrigida: { rotulo: 'Corrigida', icone: 'medalha' },
  atrasada: { rotulo: 'Atrasada', icone: 'alerta' }
};
const ABAS = [
  ['mural', 'Mural', 'mural'],
  ['atividades', 'Atividades', 'atividades'],
  ['materiais', 'Materiais', 'livro'],
  ['laboratorios', 'Laboratórios', 'frasco'],
  ['pessoas', 'Pessoas', 'pessoas']
];
const CAPA_DISCIPLINA = { fisica: 'ondas', quimica: 'moleculas', matematica: 'grade', biologia: 'celulas', astronomia: 'estrelas', ciencias: 'orbitas', programacao: 'circuito', robotica: 'circuito' };
const TONS = ['azul', 'verde', 'laranja', 'violeta', 'petroleo', 'vinho'];
const TOM_DISCIPLINA = { fisica: 'azul', quimica: 'verde', matematica: 'laranja', biologia: 'petroleo', astronomia: 'violeta', ciencias: 'petroleo', programacao: 'vinho', robotica: 'vinho' };

const ICONES = {
  mural: '<path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/>',
  atividades: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  livro: '<path d="M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5zM19 4h-4a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h4z"/>',
  frasco: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/>',
  pessoas: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.6-3.3 3-5 6-5s5.4 1.7 6 5"/><path d="M16 4.8a3 3 0 0 1 0 6M18 14.8c1.6.6 2.7 2 3 4.7"/>',
  sino: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  busca: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  seta: '<path d="M9 5l7 7-7 7"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16 9.8"/>',
  circulo: '<circle cx="12" cy="12" r="9"/>',
  lapis: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  alerta: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  medalha: '<circle cx="12" cy="14" r="6"/><path d="M8.5 9 6 3h4l2 4 2-4h4l-2.5 6"/>',
  clipe: '<path d="M20 11.5 12 19.5a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.7 17.2a1.7 1.7 0 0 1-2.4-2.4L15 7.2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  aula: '<path d="M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3z"/><path d="M8 9h6M8 13h6"/>',
  pino: '<path d="M9 4h6l-1 5 3 3v2H7v-2l3-3z"/><path d="M12 14v6"/>',
  sair: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>',
  pontos: '<circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/>',
  enviar: '<path d="M4 12 20 4l-6 16-3-7z"/><path d="m11 13 9-9"/>',
  lixo: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  vazio: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 10h17M9 14.5h6"/>'
};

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
function svg(nome, classe = 'ta-ic') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', class: classe, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v);
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = ICONES[nome] || ''; // conteúdo fixo deste arquivo
  s.append(...g.childNodes);
  return s;
}
const botao = (texto, classe, aoClicar, icone) => el('button', { type: 'button', class: classe, onclick: aoClicar }, icone ? svg(icone) : null, texto ? el('span', { text: texto }) : null);
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const chave = (t) => semAcento(t).replace(/[^a-z]/g, '');
function dataValida(v) { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d : null; }
function dataCurta(v) { const d = dataValida(v); return d ? d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '') : ''; }
function dataCompleta(v) { const d = dataValida(v); return d ? d.toLocaleString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; }
function horaCurta(v) { const d = dataValida(v); return d ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''; }
function inicioDoDia(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function diasAte(v) { const d = dataValida(v); return d ? Math.round((inicioDoDia(d) - inicioDoDia(new Date())) / 864e5) : null; }
function quandoRelativo(v) {
  const d = dataValida(v); if (!d) return '';
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400 && diasAte(d) === 0) return `há ${Math.floor(s / 3600)} h`;
  if (diasAte(d) === -1) return `ontem, ${horaCurta(d)}`;
  const mesmoAno = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('pt-BR', mesmoAno ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
}
function textoPrazo(v) {
  const d = dataValida(v); if (!d) return 'Sem prazo';
  const n = diasAte(d); const h = horaCurta(d);
  if (d < new Date()) return `Venceu ${n === 0 ? 'hoje' : n === -1 ? 'ontem' : 'em ' + dataCurta(d)}, ${h}`;
  if (n === 0) return `Entrega hoje, ${h}`;
  if (n === 1) return `Entrega amanhã, ${h}`;
  if (n < 7) return `Entrega ${d.toLocaleDateString('pt-BR', { weekday: 'long' })}, ${h}`;
  return `Entrega em ${dataCurta(d)}, ${h}`;
}
function inicialDe(nome) { return ((nome || '?').trim()[0] || '?').toLocaleUpperCase('pt-BR'); }
function avatar(nome, foto, classe = 'ta-av') {
  const box = el('span', { class: classe, 'aria-hidden': 'true' });
  if (foto && /^data:image\/(png|jpe?g|webp);base64,/i.test(foto)) box.append(el('img', { src: foto, alt: '' }));
  else box.textContent = inicialDe(nome);
  return box;
}
function urlSegura(u) { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } }
function idYoutube(u) { const m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : ''; }
function hash(t) { let h = 0; for (const c of String(t || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function tomDe(turma) { return TOM_DISCIPLINA[chave(turma.disciplina)] || TONS[hash(turma.id) % TONS.length]; }
function capaDe(turma) { return turma.capa || CAPA_DISCIPLINA[chave(turma.disciplina)] || 'orbitas'; }
function primeiroNome(n) { return String(n || '').trim().split(/\s+/)[0] || ''; }
function plural(n, um, varios) { return `${n} ${n === 1 ? um : varios}`; }
function nomeArquivo(caminho) { return String(caminho || '').split('/').pop().replace(/^[0-9a-f-]{36}_/, ''); }
function tamanho(b) { return b > 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`; }

/* Texto do professor com formatação simples: parágrafos, listas com "- ", **negrito**, *itálico* e links https. */
function formatar(texto) {
  const frag = document.createDocumentFragment();
  const blocos = String(texto || '').replace(/\r/g, '').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  for (const bloco of blocos) {
    const linhas = bloco.split('\n');
    if (linhas.every((l) => /^\s*[-*•]\s+/.test(l))) {
      frag.append(el('ul', {}, linhas.map((l) => el('li', {}, linhaFormatada(l.replace(/^\s*[-*•]\s+/, ''))))));
    } else if (linhas.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
      frag.append(el('ol', {}, linhas.map((l) => el('li', {}, linhaFormatada(l.replace(/^\s*\d+[.)]\s+/, ''))))));
    } else {
      const p = el('p');
      linhas.forEach((l, i) => { if (i) p.append(el('br')); p.append(linhaFormatada(l)); });
      frag.append(p);
    }
  }
  return frag;
}
function linhaFormatada(t) {
  const frag = document.createDocumentFragment();
  const partes = String(t).split(/(\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*|https:\/\/[^\s<>()]+)/g);
  for (const p of partes) {
    if (!p) continue;
    if (/^\*\*.+\*\*$/.test(p)) frag.append(el('strong', { text: p.slice(2, -2) }));
    else if (/^\*.+\*$/.test(p)) frag.append(el('em', { text: p.slice(1, -1) }));
    else if (/^https:\/\//.test(p)) {
      const limpo = p.replace(/[.,;:!?]+$/, ''); const sobra = p.slice(limpo.length);
      const u = urlSegura(limpo);
      frag.append(u ? el('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: limpo.replace(/^https:\/\/(www\.)?/, '') }) : limpo, sobra);
    } else frag.append(p);
  }
  return frag;
}
function videos(...fontes) {
  const ids = [...new Set(fontes.flatMap((f) => String(f || '').match(/https:\/\/\S+/g) || []).map(idYoutube).filter(Boolean))].slice(0, 2);
  return ids.map((id) => el('div', { class: 'ta-video' }, el('iframe', {
    src: `https://www.youtube-nocookie.com/embed/${id}`, title: 'Vídeo do YouTube', loading: 'lazy',
    allow: 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen', referrerpolicy: 'strict-origin-when-cross-origin', allowfullscreen: true
  })));
}
function erroAmigavel(e, padrao = 'Não foi possível concluir. Confira sua conexão e tente de novo.') {
  const t = String(e?.message || e || '');
  if (/failed to fetch|networkerror|abort|timeout/i.test(t)) return 'A conexão caiu ou demorou. Confira a internet e tente de novo.';
  if (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][^\n]{6,160}\.$/.test(t) && !/permission|violates|relation|column|function|syntax/i.test(t)) return t;
  if (/código|code/i.test(t) && /inv[áa]lid|não confere/i.test(t)) return 'O código não confere. Confira com o professor e tente de novo.';
  if (/mime|file type|not allowed/i.test(t)) return 'Esse tipo de arquivo não é aceito. Envie PDF, imagem (PNG, JPG, WEBP), ZIP ou MP4.';
  if (/size|too large|payload/i.test(t)) return 'O arquivo é grande demais. O limite é 20 MB por arquivo.';
  return padrao;
}

/* ------------------------------------------------------------ estado e montagem */
let db, eu, raiz, nomeAluno = '';
let toastTimer;

export async function montar({ client, session, pagina, main }) {
  db = client; eu = session.user;
  if (!document.querySelector('link[data-ta-css]')) document.head.append(el('link', { rel: 'stylesheet', href: `/turmas/aluno.css?v=${VERSAO}`, 'data-ta-css': true }));
  main.className = 'ta';
  main.replaceChildren();
  raiz = main;
  db.from('profiles').select('display_name').eq('id', eu.id).maybeSingle().then(({ data }) => { nomeAluno = data?.display_name || ''; const s = raiz.querySelector('[data-saudacao]'); if (s) s.textContent = saudacao(); }).catch(() => {});
  if (pagina === 'classroom') {
    const id = new URLSearchParams(location.search).get('id');
    await paginaTurma(id);
  } else {
    await paginaHub();
  }
}
function saudacao() {
  const h = new Date().getHours();
  const p = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return nomeAluno ? `${p}, ${primeiroNome(nomeAluno)}` : p;
}
function aviso(texto, tipo = 'ok') {
  let t = document.querySelector('.ta-toast');
  if (!t) { t = el('div', { class: 'ta-toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
  t.textContent = texto; t.dataset.tipo = tipo; t.classList.add('is-on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('is-on'), 4200);
}
function estadoVazio(titulo, texto, ...acoes) {
  return el('div', { class: 'ta-vazio' }, svg('vazio', 'ta-vazio-ic'), el('h3', { text: titulo }), texto ? el('p', { text: texto }) : null, acoes.length ? el('div', { class: 'ta-acoes' }, acoes) : null);
}
function estadoErro(texto, tentar) {
  return el('div', { class: 'ta-vazio ta-vazio-erro', role: 'alert' }, svg('alerta', 'ta-vazio-ic'), el('h3', { text: 'Algo não carregou' }), el('p', { text: texto }), tentar ? el('div', { class: 'ta-acoes' }, botao('Tentar de novo', 'ta-btn', tentar)) : null);
}
function esqueleto(n, classe) { return Array.from({ length: n }, () => el('div', { class: `ta-esq ${classe}`, 'aria-hidden': 'true' })); }

/* Capa com padrão geométrico conforme a turma (desenhado em CSS, sem imagens externas). */
function capa(turma, classe = 'ta-capa') {
  return el('div', { class: classe, 'data-capa': capaDe(turma), 'data-tom': tomDe(turma), 'aria-hidden': 'true' });
}

/* ------------------------------------------------------------ avisos (notificações) */
function botaoAvisos() {
  const contador = el('span', { class: 'ta-badge', hidden: true });
  const b = el('button', { type: 'button', class: 'ta-btn ta-btn-icone', 'aria-label': 'Avisos', title: 'Avisos', 'aria-haspopup': 'dialog' }, svg('sino'), contador);
  const atualizar = async () => {
    const { count } = await db.from('notifications').select('id', { count: 'exact', head: true }).eq('recipient_id', eu.id).is('read_at', null);
    const n = count || 0;
    contador.hidden = !n; contador.textContent = n > 99 ? '99+' : String(n);
    b.setAttribute('aria-label', n ? `Avisos, ${n} não ${n === 1 ? 'lido' : 'lidos'}` : 'Avisos');
  };
  b.addEventListener('click', () => abrirAvisos(atualizar));
  Promise.resolve(db.rpc('notify_student_upcoming_deadlines')).catch(() => null).then(atualizar).catch(() => {});
  return b;
}
function abrirAvisos(aoMudar) {
  const lista = el('ul', { class: 'ta-avisos', role: 'list' });
  const rodape = el('div', { class: 'ta-gaveta-rodape' });
  const fechar = () => { dlg.close(); };
  const dlg = el('dialog', { class: 'ta-gaveta', 'aria-labelledby': 'ta-avisos-titulo' },
    el('header', { class: 'ta-gaveta-topo' },
      el('h2', { id: 'ta-avisos-titulo', text: 'Avisos' }),
      botao('Marcar todos como lidos', 'ta-btn ta-btn-texto', async () => {
        const { error } = await db.from('notifications').update({ read_at: new Date().toISOString() }).eq('recipient_id', eu.id).is('read_at', null);
        if (error) { aviso(erroAmigavel(error), 'erro'); return; }
        lista.querySelectorAll('.is-novo').forEach((x) => x.classList.remove('is-novo'));
        aoMudar();
      }),
      el('button', { type: 'button', class: 'ta-btn ta-btn-icone', 'aria-label': 'Fechar', onclick: fechar }, svg('fechar'))),
    lista, rodape);
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) fechar(); });
  document.body.append(dlg);
  dlg.showModal();
  let pagina = 0;
  const carregar = async () => {
    rodape.replaceChildren(el('p', { class: 'ta-nota', text: 'Carregando…' }));
    const { data, error } = await db.from('notifications').select('id,kind,title,body,href,created_at,read_at').eq('recipient_id', eu.id).order('created_at', { ascending: false }).range(pagina * 20, pagina * 20 + 19);
    rodape.replaceChildren();
    if (error) { rodape.append(estadoErro(erroAmigavel(error), carregar)); return; }
    if (!pagina && !data.length) { lista.append(el('li', {}, estadoVazio('Nenhum aviso por enquanto', 'Quando houver atividade nova, prazo perto do fim ou correção, ela aparece aqui.'))); return; }
    for (const n of data) {
      const destino = destinoAviso(n.href);
      const item = el('li', { class: `ta-aviso${n.read_at ? '' : ' is-novo'}` },
        el(destino ? 'a' : 'div', { class: 'ta-aviso-corpo', href: destino || null, onclick: async (e) => {
          if (!n.read_at) { e.preventDefault(); await db.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id); n.read_at = 1; item.classList.remove('is-novo'); aoMudar(); if (destino) location.href = destino; }
        } },
          el('span', { class: 'ta-aviso-ponto', 'aria-hidden': 'true' }),
          el('span', { class: 'ta-aviso-txt' }, el('strong', { text: n.title }), n.body ? el('span', { text: n.body }) : null, el('time', { datetime: n.created_at, title: dataCompleta(n.created_at), text: quandoRelativo(n.created_at) })),
          n.read_at ? null : el('span', { class: 'ta-sr', text: '(não lido)' })));
      lista.append(item);
    }
    if (data.length === 20) rodape.append(botao('Ver avisos mais antigos', 'ta-btn', () => { pagina += 1; carregar(); }));
  };
  carregar();
}
function destinoAviso(href) {
  if (!href) return '';
  const m = String(href).match(/^\/?turma(?:\.html|\/)?\?id=([0-9a-f-]{36})(#[\w/-]*)?$/i);
  if (m) return `/turma/?id=${m[1]}${m[2] || ''}`;
  return /^\/[\w/-]*\/?(\?[\w=&-]*)?$/.test(href) ? href : '';
}

/* ------------------------------------------------------------ painel "Minhas turmas" */
async function paginaHub() {
  document.title = 'Minhas turmas — Diário dos BNs';
  const filtros = { busca: '', disciplina: '', periodo: '', arquivadas: false };
  const grade = el('div', { class: 'ta-grade', 'aria-live': 'polite', 'aria-busy': 'true' }, esqueleto(3, 'ta-esq-card'));
  const lado = el('aside', { class: 'ta-lado', 'aria-labelledby': 'ta-fazer-titulo' }, el('h2', { id: 'ta-fazer-titulo', text: 'Para fazer' }), esqueleto(3, 'ta-esq-linha'));
  const resumo = el('p', { class: 'ta-resumo', text: 'Carregando suas turmas…' });
  const selDisc = el('select', { id: 'ta-f-disc', class: 'ta-campo' }, el('option', { value: '', text: 'Todas as disciplinas' }));
  const selPer = el('select', { id: 'ta-f-per', class: 'ta-campo' }, el('option', { value: '', text: 'Todos os períodos' }));
  const busca = el('input', { id: 'ta-f-busca', class: 'ta-campo', type: 'search', placeholder: 'Buscar por turma, disciplina ou professor', autocomplete: 'off' });
  const arq = el('input', { type: 'checkbox', id: 'ta-f-arq' });
  const contagem = el('p', { class: 'ta-sr', 'aria-live': 'polite' });

  raiz.append(
    el('header', { class: 'ta-topo' },
      el('div', {}, el('p', { class: 'ta-kicker', text: 'Minhas turmas' }), el('h1', { 'data-saudacao': true, tabindex: '-1', text: saudacao() }), resumo),
      el('div', { class: 'ta-acoes' }, botaoAvisos(), botao('Entrar com código', 'ta-btn ta-btn-principal', () => abrirEntrar(), 'mais'))),
    el('div', { class: 'ta-hub' },
      el('section', { class: 'ta-principal', 'aria-label': 'Turmas' },
        el('div', { class: 'ta-filtros', role: 'search' },
          el('label', { class: 'ta-busca' }, svg('busca'), el('span', { class: 'ta-sr', text: 'Buscar turmas' }), busca),
          el('label', { class: 'ta-sr', for: 'ta-f-disc', text: 'Disciplina' }), selDisc,
          el('label', { class: 'ta-sr', for: 'ta-f-per', text: 'Período' }), selPer,
          el('label', { class: 'ta-check' }, arq, el('span', { text: 'Arquivadas' }))),
        contagem, grade),
      lado));

  let turmas = [];
  const desenhar = () => {
    const q = semAcento(filtros.busca);
    const vis = turmas.filter((t) => (filtros.arquivadas ? t.situacao !== 'active' : t.situacao === 'active')
      && (!filtros.disciplina || t.disciplina === filtros.disciplina)
      && (!filtros.periodo || t.periodo === filtros.periodo)
      && (!q || semAcento([t.nome, t.disciplina, t.professor, t.serie].join(' ')).includes(q)));
    grade.setAttribute('aria-busy', 'false');
    contagem.textContent = plural(vis.length, 'turma encontrada', 'turmas encontradas');
    if (!turmas.length) {
      grade.replaceChildren(estadoVazio('Você ainda não está em nenhuma turma', 'Peça ao seu professor o código da turma e entre por aqui. Assim você recebe atividades, materiais e avisos.', botao('Entrar com código', 'ta-btn ta-btn-principal', () => abrirEntrar(), 'mais')));
      return;
    }
    if (!vis.length) {
      grade.replaceChildren(estadoVazio(filtros.arquivadas ? 'Nenhuma turma arquivada' : 'Nenhuma turma com esses filtros', filtros.arquivadas ? 'Turmas encerradas pelo professor aparecem aqui.' : 'Limpe a busca ou escolha outra disciplina.'));
      return;
    }
    grade.replaceChildren(...vis.map(cartaoTurma));
  };
  for (const [no, campo] of [[busca, 'busca'], [selDisc, 'disciplina'], [selPer, 'periodo']]) no.addEventListener('input', () => { filtros[campo] = no.value; desenhar(); });
  arq.addEventListener('change', () => { filtros.arquivadas = arq.checked; desenhar(); });

  const carregar = async () => {
    const [r1, r2] = await Promise.all([db.rpc('aluno_turmas'), db.rpc('aluno_atividades')]);
    if (r1.error) { grade.replaceChildren(estadoErro(erroAmigavel(r1.error), () => { grade.replaceChildren(...esqueleto(3, 'ta-esq-card')); carregar(); })); resumo.textContent = ''; return; }
    turmas = r1.data || [];
    const opcoes = (campo) => [...new Set(turmas.map((t) => t[campo]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    selDisc.replaceChildren(el('option', { value: '', text: 'Todas as disciplinas' }), ...opcoes('disciplina').map((d) => el('option', { value: d, text: d })));
    selPer.replaceChildren(el('option', { value: '', text: 'Todos os períodos' }), ...opcoes('periodo').map((d) => el('option', { value: d, text: d })));
    selPer.hidden = !opcoes('periodo').length; selDisc.hidden = opcoes('disciplina').length < 2;
    const ativas = turmas.filter((t) => t.situacao === 'active');
    const abertas = (r2.data || []).filter((a) => ['pendente', 'em_andamento', 'atrasada'].includes(a.situacao));
    const semana = abertas.filter((a) => a.situacao !== 'atrasada' && a.prazo && diasAte(a.prazo) <= 7).length;
    resumo.textContent = !turmas.length ? 'Entre em uma turma para começar.'
      : [plural(ativas.length, 'turma ativa', 'turmas ativas'), abertas.length ? plural(abertas.length, 'atividade para fazer', 'atividades para fazer') : 'nenhuma atividade pendente', semana ? `${semana} com prazo nesta semana` : ''].filter(Boolean).join(' · ');
    desenhar();
    lado.replaceChildren(el('h2', { id: 'ta-fazer-titulo', text: 'Para fazer' }), r2.error ? estadoErro(erroAmigavel(r2.error)) : listaPrazos(abertas));
  };
  await carregar();
}
function cartaoTurma(t) {
  const href = `/turma/?id=${encodeURIComponent(t.id)}`;
  const menu = el('div', { class: 'ta-menu' });
  const abrir = el('button', { type: 'button', class: 'ta-btn ta-btn-icone ta-cartao-menu', 'aria-label': `Opções de ${t.nome}`, 'aria-expanded': 'false', 'aria-haspopup': 'menu' }, svg('pontos'));
  const opcoes = el('div', { class: 'ta-menu-lista', role: 'menu', hidden: true },
    el('button', { type: 'button', role: 'menuitem', class: 'ta-menu-item', onclick: () => { fecharMenu(); confirmarSaida(t); } }, svg('sair'), 'Sair da turma'));
  const fecharMenu = () => { opcoes.hidden = true; abrir.setAttribute('aria-expanded', 'false'); };
  abrir.addEventListener('click', (e) => { e.stopPropagation(); const aberto = opcoes.hidden; document.querySelectorAll('.ta-menu-lista').forEach((m) => { m.hidden = true; }); opcoes.hidden = !aberto; abrir.setAttribute('aria-expanded', String(aberto)); if (aberto) opcoes.querySelector('button').focus(); });
  opcoes.addEventListener('keydown', (e) => { if (e.key === 'Escape') { fecharMenu(); abrir.focus(); } });
  document.addEventListener('click', fecharMenu);
  menu.append(abrir, opcoes);
  const meta = [t.disciplina, t.serie, t.periodo].filter(Boolean).join(' · ');
  return el('article', { class: `ta-cartao${t.situacao !== 'active' ? ' is-arquivada' : ''}` },
    el('div', { class: 'ta-cartao-capa' }, capa(t),
      t.novidades > 0 ? el('span', { class: 'ta-novidade', text: plural(t.novidades, 'novidade', 'novidades') }) : null),
    el('div', { class: 'ta-cartao-corpo' },
      el('h2', { class: 'ta-cartao-titulo' }, el('a', { href, class: 'ta-cartao-link', text: t.nome })),
      meta ? el('p', { class: 'ta-meta', text: meta }) : null,
      el('p', { class: 'ta-prof' }, avatar(t.professor, '', 'ta-av ta-av-p'), el('span', { text: t.professor || 'Professor a definir' })),
      el('dl', { class: 'ta-numeros' },
        el('div', {}, el('dt', { text: 'Para fazer' }), el('dd', { class: t.pendentes ? 'is-destaque' : '', text: String(t.pendentes) })),
        el('div', {}, el('dt', { text: 'Atividades' }), el('dd', { text: String(t.atividades) })),
        el('div', {}, el('dt', { text: 'Materiais' }), el('dd', { text: String(t.materiais) }))),
      t.situacao !== 'active' ? el('p', { class: 'ta-selo', text: 'Arquivada' }) : null),
    menu);
}
function listaPrazos(abertas) {
  if (!abertas.length) return el('div', { class: 'ta-fazer-vazio' }, svg('check', 'ta-ic ta-ic-g'), el('p', { text: 'Tudo em dia. Nenhuma atividade pendente nas suas turmas.' }));
  const grupos = [['Atrasadas', []], ['Hoje', []], ['Amanhã', []], ['Próximos 7 dias', []], ['Mais adiante', []], ['Sem prazo', []]];
  for (const a of abertas) {
    const n = diasAte(a.prazo);
    const i = a.situacao === 'atrasada' ? 0 : !a.prazo ? 5 : n <= 0 ? 1 : n === 1 ? 2 : n <= 7 ? 3 : 4;
    grupos[i][1].push(a);
  }
  return el('div', { class: 'ta-fazer' }, grupos.filter(([, l]) => l.length).map(([titulo, l]) => el('section', { class: 'ta-fazer-grupo' },
    el('h3', { class: titulo === 'Atrasadas' ? 'is-alerta' : '', text: `${titulo} (${l.length})` }),
    el('ul', { role: 'list' }, l.slice(0, 6).map((a) => el('li', {}, el('a', { class: 'ta-fazer-item', href: `/turma/?id=${a.turma_id}#atividade/${a.activity_id}` },
      el('span', { class: 'ta-fazer-titulo', text: a.titulo }),
      el('span', { class: 'ta-fazer-meta', text: `${a.turma} · ${a.prazo ? textoPrazo(a.prazo) : 'sem prazo'}` }),
      a.situacao === 'em_andamento' ? el('span', { class: 'ta-pill', 'data-s': 'em_andamento', text: 'Em andamento' }) : null)))),
    l.length > 6 ? el('p', { class: 'ta-nota', text: `e mais ${l.length - 6}` }) : null)));
}
function dialogo(titulo, ...conteudo) {
  const dlg = el('dialog', { class: 'ta-dialogo', 'aria-labelledby': 'ta-dlg-t' },
    el('div', { class: 'ta-dialogo-topo' }, el('h2', { id: 'ta-dlg-t', text: titulo }), el('button', { type: 'button', class: 'ta-btn ta-btn-icone', 'aria-label': 'Fechar', onclick: () => dlg.close() }, svg('fechar'))),
    ...conteudo);
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg); dlg.showModal();
  return dlg;
}
function abrirEntrar() {
  const entrada = el('input', { id: 'ta-codigo', class: 'ta-campo ta-campo-codigo', maxlength: '20', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', required: true, 'aria-describedby': 'ta-codigo-ajuda ta-codigo-st' });
  const st = el('p', { id: 'ta-codigo-st', class: 'ta-status', role: 'status', 'aria-live': 'polite' });
  const enviar = botao('Entrar na turma', 'ta-btn ta-btn-principal', async () => {
    const codigo = entrada.value.trim().toUpperCase().replace(/\s+/g, '');
    if (codigo.length < 4) { st.textContent = 'Digite o código completo.'; st.dataset.tipo = 'erro'; entrada.focus(); return; }
    enviar.disabled = true; st.textContent = 'Conferindo o código…'; st.dataset.tipo = '';
    const { data, error } = await db.rpc('join_class_by_code', { p_code: codigo });
    enviar.disabled = false;
    if (error) {
      const t = String(error.message || '');
      st.textContent = /muitas tentativas/i.test(t) ? 'Muitos códigos errados em pouco tempo. Aguarde 15 minutos e tente de novo.'
        : /não está mais aceitando|fechad|expir|arquiv/i.test(t) ? 'Esta turma não está aceitando novos alunos agora. Fale com o professor.'
        : /c[óo]digo/i.test(t) ? 'O código não confere. Confira com o professor e tente de novo.' : erroAmigavel(error);
      st.dataset.tipo = 'erro'; entrada.focus(); return;
    }
    st.textContent = 'Pronto! Abrindo a turma…'; st.dataset.tipo = 'ok';
    location.href = `/turma/?id=${encodeURIComponent(data)}`;
  });
  const form = el('form', { class: 'ta-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); enviar.click(); } },
    el('label', { for: 'ta-codigo', text: 'Código da turma' }), entrada,
    el('p', { id: 'ta-codigo-ajuda', class: 'ta-nota', text: 'O professor compartilha o código na sala ou por mensagem. Maiúsculas e minúsculas não importam.' }),
    st, el('div', { class: 'ta-acoes ta-acoes-fim' }, enviar));
  dialogo('Entrar em uma turma', form);
  entrada.focus();
}
function confirmarSaida(t) {
  const st = el('p', { class: 'ta-status', role: 'status', 'aria-live': 'polite' });
  const sim = botao('Sair da turma', 'ta-btn ta-btn-perigo', async () => {
    sim.disabled = true;
    const { error } = await db.from('student_classrooms').delete().eq('classroom_id', t.id).eq('user_id', eu.id);
    if (error) { sim.disabled = false; st.textContent = erroAmigavel(error); st.dataset.tipo = 'erro'; return; }
    location.reload();
  });
  const dlg = dialogo(`Sair de ${t.nome}?`,
    el('p', { text: 'Você deixa de ver o mural, as atividades e os materiais desta turma. Suas entregas continuam guardadas para o professor. Para voltar, será preciso o código da turma de novo.' }),
    st, el('div', { class: 'ta-acoes ta-acoes-fim' }, botao('Cancelar', 'ta-btn', () => dlg.close()), sim));
}

/* ------------------------------------------------------------ página da turma */
let T = null; // turma aberta
let cache = {};

async function paginaTurma(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id || '')) { raiz.append(voltarHub(), estadoVazio('Turma não encontrada', 'O endereço está incompleto. Volte para suas turmas e abra pelo cartão.')); return; }
  raiz.append(el('div', { class: 'ta-banner ta-esq', 'aria-hidden': 'true' }));
  const { data, error } = await db.rpc('aluno_turmas');
  raiz.replaceChildren();
  if (error) { raiz.append(voltarHub(), estadoErro(erroAmigavel(error), () => location.reload())); return; }
  T = (data || []).find((t) => t.id === id);
  if (!T) { raiz.append(voltarHub(), estadoVazio('Você não participa desta turma', 'Confira se entrou com o código certo ou se o professor removeu sua matrícula.', el('a', { class: 'ta-btn', href: '/turmas/', text: 'Ver minhas turmas' }))); return; }
  document.title = `${T.nome} — Diário dos BNs`;
  db.from('class_visits').upsert({ classroom_id: T.id, last_seen: new Date().toISOString() }, { onConflict: 'user_id,classroom_id' }).then(() => {}, () => {});

  const abas = el('nav', { class: 'ta-abas', 'aria-label': 'Seções da turma' },
    el('ul', { role: 'list' }, ABAS.map(([k, rotulo, ic]) => el('li', {}, el('a', { href: aqui(`${k}`), 'data-aba': k }, svg(ic), el('span', { text: rotulo }))))));
  const conteudo = el('div', { class: 'ta-conteudo', id: 'ta-conteudo' });
  raiz.append(
    voltarHub(),
    el('header', { class: 'ta-banner' }, capa(T, 'ta-capa ta-capa-banner'),
      el('div', { class: 'ta-banner-txt' },
        el('h1', { tabindex: '-1', text: T.nome }),
        el('p', { class: 'ta-meta', text: [T.disciplina, T.serie, T.etapa, T.periodo].filter(Boolean).join(' · ') }),
        el('p', { class: 'ta-prof' }, avatar(T.professor, '', 'ta-av ta-av-p'), el('span', { text: T.professor ? `Prof. ${T.professor}` : 'Professor a definir' })),
        T.situacao !== 'active' ? el('p', { class: 'ta-selo', text: 'Turma arquivada: só leitura' }) : null),
      el('div', { class: 'ta-banner-acoes' }, botaoAvisos())),
    abas, conteudo);

  const rotear = async () => {
    const h = decodeURIComponent(location.hash.slice(1));
    const [aba, sub] = h.split('/');
    const atual = aba === 'atividade' ? 'atividades' : ABAS.some(([k]) => k === aba) ? aba : 'mural';
    abas.querySelectorAll('a').forEach((a) => { if (a.dataset.aba === atual) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    conteudo.replaceChildren(el('div', { class: 'ta-carregando', role: 'status' }, el('span', { class: 'ta-sr', text: 'Carregando…' }), ...esqueleto(3, 'ta-esq-post')));
    try {
      if (aba === 'atividade' && /^[0-9a-f-]{36}$/i.test(sub || '')) await abaAtividade(conteudo, sub);
      else if (atual === 'atividades') await abaAtividades(conteudo);
      else if (atual === 'materiais') await abaMateriais(conteudo);
      else if (atual === 'laboratorios') await abaLabs(conteudo);
      else if (atual === 'pessoas') await abaPessoas(conteudo);
      else await abaMural(conteudo);
    } catch (e) {
      console.error('[turmas]', e);
      conteudo.replaceChildren(estadoErro(erroAmigavel(e), rotear));
    }
  };
  window.addEventListener('hashchange', () => { rotear().then(() => conteudo.querySelector('h2')?.focus({ preventScroll: true })); });
  await rotear();
}
function aqui(h) { return `${location.pathname}${location.search}#${h}`; }
function voltarHub() { return el('a', { class: 'ta-voltar', href: '/turmas/' }, svg('voltar'), 'Minhas turmas'); }

async function mural(forcar) {
  if (!cache.mural || forcar) {
    const { data, error } = await db.rpc('turma_mural', { p_turma: T.id });
    if (error) throw error;
    cache.mural = data || [];
  }
  return cache.mural;
}
async function atividades(forcar) {
  if (!cache.atividades || forcar) {
    const { data, error } = await db.rpc('aluno_atividades', { p_turma: T.id });
    if (error) throw error;
    cache.atividades = data || [];
  }
  return cache.atividades;
}
const fotos = new Map();
async function fotosDe(ids) {
  const faltam = [...new Set(ids)].filter((id) => id && !fotos.has(id)).slice(0, 30);
  await Promise.all(faltam.map(async (id) => {
    fotos.set(id, '');
    const { data } = await db.rpc('perfil_visivel', { p_user: id, p_como_outros: false });
    if (data?.foto) fotos.set(id, data.foto);
  }));
}

/* Mural */
async function abaMural(alvo) {
  const [itens, ativs] = await Promise.all([mural(), atividades().catch(() => [])]);
  await fotosDe(itens.filter((i) => i.tipo !== 'atividade').map((i) => i.autor_id)).catch(() => {});
  const importantes = itens.filter((i) => i.importante);
  const demais = itens.filter((i) => !i.importante);
  const proximas = ativs.filter((a) => ['pendente', 'em_andamento', 'atrasada'].includes(a.situacao)).slice(0, 4);
  const feed = el('section', { class: 'ta-feed', 'aria-labelledby': 'ta-mural-t' }, el('h2', { id: 'ta-mural-t', class: 'ta-sr', tabindex: '-1', text: 'Mural' }));
  if (!itens.length) feed.append(estadoVazio('O mural ainda está vazio', 'Avisos, aulas, materiais e atividades do professor aparecem aqui, do mais novo para o mais antigo.'));
  if (importantes.length) feed.append(el('div', { class: 'ta-fixados' }, el('h3', { class: 'ta-fixados-t' }, svg('pino'), 'Importante'), importantes.map(post)));
  feed.append(...demais.map(post));
  alvo.replaceChildren(el('div', { class: 'ta-mural' },
    el('aside', { class: 'ta-mural-lado', 'aria-label': 'Próximas entregas' },
      el('div', { class: 'ta-caixa' }, el('h3', { text: 'Próximas entregas' }),
        proximas.length ? el('ul', { role: 'list', class: 'ta-mini' }, proximas.map((a) => el('li', {}, el('a', { href: aqui(`atividade/${a.activity_id}`) }, el('strong', { text: a.titulo }), el('span', { class: a.situacao === 'atrasada' ? 'is-alerta' : '', text: textoPrazo(a.prazo) })))))
          : el('p', { class: 'ta-nota', text: 'Nada para entregar agora.' }),
        el('a', { class: 'ta-link-mais', href: aqui('atividades') }, 'Ver todas as atividades', svg('seta')))),
    feed));
}
function post(i) {
  const tipoRotulo = { aviso: 'Aviso', aula: 'Aula', material: 'Material', laboratorio: 'Laboratório', atividade: 'Atividade' }[i.tipo] || '';
  if (i.tipo === 'atividade') {
    return el('article', { class: 'ta-post ta-post-curto' },
      el('span', { class: 'ta-post-ic', 'data-tipo': 'atividade' }, svg('atividades')),
      el('div', {}, el('p', {}, el('span', { text: `${i.autor_nome} publicou uma atividade: ` }), el('a', { href: aqui(`atividade/${i.id}`), text: i.titulo })),
        el('p', { class: 'ta-meta' }, el('time', { datetime: i.criado_em, title: dataCompleta(i.criado_em), text: quandoRelativo(i.criado_em) }), i.prazo ? ` · ${textoPrazo(i.prazo)}` : '')));
  }
  const corpo = el('div', { class: 'ta-texto' });
  let titulo = i.titulo;
  let anexo = null;
  if (i.tipo === 'laboratorio') {
    const lab = PAGINAS[i.titulo];
    titulo = lab ? (lab.tituloLongo || lab.titulo) : 'Laboratório recomendado';
    if (i.corpo) corpo.append(formatar(i.corpo));
    if (lab) anexo = el('a', { class: 'ta-anexo', href: lab.url }, svg('frasco'), el('span', {}, el('strong', { text: lab.titulo }), el('small', { text: lab.descricao || 'Abrir laboratório' })));
  } else {
    if (i.corpo) corpo.append(formatar(i.corpo));
    const u = urlSegura(i.url);
    if (u && !idYoutube(u)) anexo = el('a', { class: 'ta-anexo', href: u, target: '_blank', rel: 'noopener noreferrer' }, svg(/\.(pdf|zip|png|jpe?g|webp|mp4)(\?|$)/i.test(u) ? 'clipe' : 'link'), el('span', {}, el('strong', { text: i.titulo }), el('small', { text: new URL(u).hostname.replace(/^www\./, '') })));
  }
  return el('article', { class: `ta-post${i.importante ? ' is-importante' : ''}` },
    el('header', { class: 'ta-post-topo' },
      avatar(i.autor_nome, fotos.get(i.autor_id), 'ta-av'),
      el('div', {}, el('p', { class: 'ta-post-autor', text: i.autor_nome }),
        el('p', { class: 'ta-meta' }, el('time', { datetime: i.criado_em, title: dataCompleta(i.criado_em), text: quandoRelativo(i.criado_em) }))),
      el('span', { class: 'ta-tag', 'data-tipo': i.tipo, text: tipoRotulo })),
    titulo ? el('h3', { class: 'ta-post-titulo', text: titulo }) : null,
    corpo.childNodes.length ? corpo : null,
    videos(i.corpo, i.url),
    anexo);
}

/* Atividades */
async function abaAtividades(alvo) {
  const lista = await atividades(true);
  const filtros = [['todas', 'Todas', () => true], ['fazer', 'Para fazer', (a) => ['pendente', 'em_andamento'].includes(a.situacao)], ['atrasada', 'Atrasadas', (a) => a.situacao === 'atrasada'], ['entregue', 'Entregues', (a) => a.situacao === 'entregue'], ['corrigida', 'Corrigidas', (a) => a.situacao === 'corrigida']];
  let atual = 'todas';
  const ul = el('ul', { class: 'ta-lista-ativ', role: 'list' });
  const chips = el('div', { class: 'ta-chips', role: 'group', 'aria-label': 'Filtrar por situação' });
  const desenhar = () => {
    const f = filtros.find((x) => x[0] === atual)[2];
    const vis = lista.filter(f);
    chips.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === atual)));
    ul.replaceChildren(...(vis.length ? vis.map(linhaAtividade) : [el('li', {}, estadoVazio(lista.length ? 'Nada aqui com esse filtro' : 'Nenhuma atividade ainda', lista.length ? 'Escolha outro filtro para ver as demais.' : 'Quando o professor publicar uma atividade, ela aparece aqui com o prazo.'))]));
  };
  for (const [k, rotulo, f] of filtros) {
    const n = lista.filter(f).length;
    chips.append(el('button', { type: 'button', class: 'ta-chip', 'data-f': k, 'aria-pressed': 'false', onclick: () => { atual = k; desenhar(); } }, rotulo, el('span', { class: 'ta-chip-n', text: String(n) })));
  }
  alvo.replaceChildren(el('section', { 'aria-labelledby': 'ta-ativ-t' },
    el('div', { class: 'ta-secao-topo' }, el('h2', { id: 'ta-ativ-t', tabindex: '-1', text: 'Atividades' }), chips), ul));
  desenhar();
}
function pillSituacao(s) { const x = SITUACAO[s] || SITUACAO.pendente; return el('span', { class: 'ta-pill', 'data-s': s }, svg(x.icone, 'ta-ic ta-ic-s'), x.rotulo); }
function notaTexto(a) { return a.nota !== null && a.nota !== undefined ? `${String(a.nota).replace('.', ',')}${a.pontos ? ' / ' + String(a.pontos).replace('.', ',') : ''}` : ''; }
function linhaAtividade(a) {
  const nota = notaTexto(a);
  return el('li', {}, el('a', { class: 'ta-ativ', href: aqui(`atividade/${a.activity_id}`), 'data-s': a.situacao },
    el('span', { class: 'ta-ativ-ic', 'data-s': a.situacao }, svg('atividades')),
    el('span', { class: 'ta-ativ-txt' }, el('strong', { text: a.titulo }),
      el('span', { class: 'ta-meta', text: [a.disciplina, `publicada ${quandoRelativo(a.publicada_em)}`, a.pontos ? `${String(a.pontos).replace('.', ',')} pontos` : ''].filter(Boolean).join(' · ') })),
    el('span', { class: 'ta-ativ-fim' },
      nota ? el('span', { class: 'ta-nota-valor', text: nota }) : el('span', { class: `ta-meta${a.situacao === 'atrasada' ? ' is-alerta' : ''}`, text: a.situacao === 'entregue' ? `Entregue ${quandoRelativo(a.entregue_em)}` : textoPrazo(a.prazo) }),
      pillSituacao(a.situacao))));
}

/* Atividade: leitura, respostas, rascunho, arquivos, entrega e correção */
async function abaAtividade(alvo, id) {
  const lista = await atividades(true);
  const a = lista.find((x) => x.activity_id === id);
  if (!a) { alvo.replaceChildren(el('a', { class: 'ta-voltar', href: aqui('atividades') }, svg('voltar'), 'Atividades'), estadoVazio('Atividade indisponível', 'Ela pode ter sido removida da turma ou ainda não foi publicada.')); return; }
  const [rq, rr, rs, rd] = await Promise.all([
    db.from('activity_questions').select('id,position,prompt,kind,choices').eq('activity_id', id).order('position').order('created_at'),
    db.from('activity_resources').select('id,title,resource_url,storage_bucket,storage_path').eq('activity_id', id),
    db.from('activity_submissions').select('id,response,answers,files,submitted_at').eq('activity_id', id).eq('classroom_id', T.id).eq('student_id', eu.id).maybeSingle(),
    db.from('submission_drafts').select('answers,updated_at').eq('activity_id', id).eq('classroom_id', T.id).maybeSingle()
  ]);
  for (const r of [rq, rs]) if (r.error) throw r.error;
  const questoes = rq.data || [];
  const entrega = rs.data;
  let correcao = null;
  if (entrega) { const { data } = await db.from('submission_feedback').select('feedback,score,updated_at').eq('submission_id', entrega.id).maybeSingle(); correcao = data; }
  const aberta = T.situacao === 'active' && (!a.prazo || new Date(a.prazo) > new Date()) && !correcao;

  const lado = el('aside', { class: 'ta-ativ-lado' },
    el('div', { class: 'ta-caixa' },
      el('h3', { text: 'Sua entrega' }), pillSituacao(a.situacao),
      el('dl', { class: 'ta-fatos' },
        el('div', {}, el('dt', { text: 'Prazo' }), el('dd', { text: a.prazo ? dataCompleta(a.prazo) : 'Sem prazo' })),
        a.pontos ? el('div', {}, el('dt', { text: 'Vale' }), el('dd', { text: `${String(a.pontos).replace('.', ',')} pontos` })) : null,
        entrega ? el('div', {}, el('dt', { text: 'Entregue em' }), el('dd', { text: dataCompleta(entrega.submitted_at) })) : null,
        el('div', {}, el('dt', { text: 'Professor' }), el('dd', { text: a.professor })))),
    correcao ? el('div', { class: 'ta-caixa ta-correcao' },
      el('h3', { text: 'Correção' }),
      correcao.score !== null && correcao.score !== undefined ? el('p', { class: 'ta-nota-grande' }, el('strong', { text: String(correcao.score).replace('.', ',') }), a.pontos ? el('span', { text: ` de ${String(a.pontos).replace('.', ',')}` }) : null) : null,
      correcao.feedback ? el('div', { class: 'ta-texto' }, formatar(correcao.feedback)) : el('p', { class: 'ta-nota', text: 'O professor marcou como corrigida, sem comentário.' }),
      el('p', { class: 'ta-meta', text: `Corrigida ${quandoRelativo(correcao.updated_at)}` })) : null);

  const recursos = (rr.data || []);
  const principal = el('div', { class: 'ta-ativ-principal' },
    el('div', { class: 'ta-ativ-cabeca' },
      el('p', { class: 'ta-kicker', text: [a.disciplina, `publicada em ${dataCurta(a.publicada_em)}`].filter(Boolean).join(' · ') }),
      el('h2', { tabindex: '-1', text: a.titulo }),
      a.descricao ? el('div', { class: 'ta-texto' }, formatar(a.descricao)) : null,
      videos(a.descricao),
      recursos.length ? el('div', { class: 'ta-anexos' }, recursos.map(anexoRecurso)) : null));
  alvo.replaceChildren(el('a', { class: 'ta-voltar', href: aqui('atividades') }, svg('voltar'), 'Atividades'), el('div', { class: 'ta-ativ-pagina' }, principal, lado));

  const area = el('section', { class: 'ta-resposta', 'aria-labelledby': 'ta-resp-t' });
  principal.append(area);
  const mostrarLeitura = () => {
    area.replaceChildren(...[el('h3', { id: 'ta-resp-t', text: 'Sua resposta' }), leituraEntrega(questoes, entrega),
      aberta ? el('div', { class: 'ta-acoes' }, botao('Editar entrega', 'ta-btn', () => mostrarForm(entrega.answers || {}), 'lapis'), el('p', { class: 'ta-nota', text: 'Você pode alterar até o fim do prazo ou até o professor corrigir.' })) : null].filter(Boolean));
  };
  const mostrarForm = (inicial) => formularioResposta(area, a, questoes, inicial, entrega, async () => { cache.atividades = null; await abaAtividade(alvo, id); aviso('Entrega enviada. O professor já pode ver.'); });
  if (entrega) mostrarLeitura();
  else if (aberta) mostrarForm(rd.data?.answers || {});
  else area.replaceChildren(el('h3', { id: 'ta-resp-t', text: 'Sua resposta' }), el('div', { class: 'ta-fechada' }, svg('relogio'), el('p', { text: T.situacao !== 'active' ? 'A turma foi arquivada e não aceita novas entregas.' : 'O prazo acabou e você não entregou esta atividade. Se precisar, fale com o professor.' })));
}
function anexoRecurso(r) {
  const u = urlSegura(r.resource_url);
  if (u) return el('a', { class: 'ta-anexo', href: u, target: '_blank', rel: 'noopener noreferrer' }, svg('link'), el('span', {}, el('strong', { text: r.title || 'Material' }), el('small', { text: new URL(u).hostname.replace(/^www\./, '') })));
  if (r.storage_path) return el('button', { type: 'button', class: 'ta-anexo', onclick: () => baixar(r.storage_bucket || BUCKET, r.storage_path) }, svg('clipe'), el('span', {}, el('strong', { text: r.title || nomeArquivo(r.storage_path) }), el('small', { text: 'Arquivo do professor' })));
  return null;
}
async function baixar(bucket, caminho) {
  const { data, error } = await db.storage.from(bucket).createSignedUrl(caminho, 300);
  if (error || !data?.signedUrl) { aviso('Não foi possível abrir o arquivo agora.', 'erro'); return; }
  window.open(data.signedUrl, '_blank', 'noopener');
}
function leituraEntrega(questoes, entrega) {
  const ans = entrega.answers || {};
  const box = el('div', { class: 'ta-leitura' });
  if (questoes.length) {
    for (const q of questoes) {
      const v = ans[q.id];
      let resposta;
      if (q.kind === 'objetiva') resposta = Number.isInteger(v) && q.choices?.[v] !== undefined ? `${String.fromCharCode(65 + v)}) ${q.choices[v]}` : '';
      else resposta = typeof v === 'string' ? v.trim() : '';
      box.append(el('div', { class: 'ta-leitura-q' }, el('p', { class: 'ta-q-enunciado' }, el('span', { class: 'ta-q-n', text: `${q.position}.` }), q.prompt),
        resposta ? el('div', { class: 'ta-texto' }, formatar(resposta)) : el('p', { class: 'ta-nota', text: 'Sem resposta' })));
    }
  }
  if (typeof ans.geral === 'string' && ans.geral.trim()) box.append(el('div', { class: 'ta-texto' }, formatar(ans.geral)));
  else if (!questoes.length && !Object.keys(ans).length && entrega.response) box.append(el('div', { class: 'ta-texto' }, formatar(entrega.response)));
  if ((entrega.files || []).length) box.append(el('div', { class: 'ta-anexos' }, entrega.files.map((f) => el('button', { type: 'button', class: 'ta-anexo', onclick: () => baixar(BUCKET, f) }, svg('clipe'), el('span', {}, el('strong', { text: nomeArquivo(f) }), el('small', { text: 'Arquivo enviado' }))))));
  return box;
}
function formularioResposta(area, a, questoes, inicial, entrega, aoEntregar) {
  const respostas = { ...inicial };
  const arquivos = [...(entrega?.files || [])];
  const stRasc = el('p', { class: 'ta-rascunho', role: 'status', 'aria-live': 'polite' });
  const stEnvio = el('p', { class: 'ta-status', role: 'status', 'aria-live': 'polite' });
  let timer;
  const salvarRascunho = () => {
    clearTimeout(timer);
    stRasc.textContent = 'Salvando rascunho…';
    timer = setTimeout(async () => {
      const { error } = await db.from('submission_drafts').upsert({ activity_id: a.activity_id, classroom_id: T.id, answers: respostas, updated_at: new Date().toISOString() }, { onConflict: 'student_id,activity_id,classroom_id' });
      stRasc.textContent = error ? 'Não foi possível salvar o rascunho. Sua resposta continua nesta tela.' : `Rascunho salvo às ${horaCurta(new Date())}`;
      if (!error && a.situacao === 'pendente') { a.situacao = 'em_andamento'; }
    }, 1200);
  };
  const form = el('form', { class: 'ta-form ta-form-resp', novalidate: true, onsubmit: (e) => e.preventDefault() });
  if (questoes.length) {
    for (const q of questoes) {
      const idQ = `q-${q.id}`;
      if (q.kind === 'objetiva') {
        const fs = el('fieldset', { class: 'ta-q' }, el('legend', { class: 'ta-q-enunciado' }, el('span', { class: 'ta-q-n', text: `${q.position}.` }), q.prompt));
        (q.choices || []).forEach((c, i) => {
          fs.append(el('label', { class: 'ta-opcao' },
            el('input', { type: 'radio', name: idQ, value: String(i), checked: respostas[q.id] === i, onchange: () => { respostas[q.id] = i; salvarRascunho(); } }),
            el('span', { class: 'ta-opcao-letra', text: String.fromCharCode(65 + i) }), el('span', { text: c })));
        });
        form.append(fs);
      } else {
        const cont = el('span', { class: 'ta-contador' });
        const ta = el('textarea', { id: idQ, class: 'ta-campo', rows: '5', maxlength: '4000', 'aria-describedby': `${idQ}-c` });
        ta.value = typeof respostas[q.id] === 'string' ? respostas[q.id] : '';
        const conta = () => { cont.textContent = `${ta.value.length} / 4.000`; };
        conta(); cont.id = `${idQ}-c`;
        ta.addEventListener('input', () => { respostas[q.id] = ta.value; conta(); salvarRascunho(); });
        form.append(el('div', { class: 'ta-q' }, el('label', { for: idQ, class: 'ta-q-enunciado' }, el('span', { class: 'ta-q-n', text: `${q.position}.` }), q.prompt), ta, cont));
      }
    }
  } else {
    const ta = el('textarea', { id: 'q-geral', class: 'ta-campo', rows: '7', maxlength: '4000', placeholder: a.aceita_arquivos ? 'Escreva sua resposta ou um comentário para o professor (opcional se enviar arquivo)' : 'Escreva sua resposta' });
    ta.value = typeof respostas.geral === 'string' ? respostas.geral : '';
    const cont = el('span', { class: 'ta-contador', text: `${ta.value.length} / 4.000` });
    ta.addEventListener('input', () => { respostas.geral = ta.value; cont.textContent = `${ta.value.length} / 4.000`; salvarRascunho(); });
    form.append(el('div', { class: 'ta-q' }, el('label', { for: 'q-geral', class: 'ta-q-enunciado', text: 'Resposta' }), ta, cont));
  }

  const listaArq = el('ul', { class: 'ta-arquivos', role: 'list' });
  const desenharArq = () => {
    listaArq.replaceChildren(...arquivos.map((f) => el('li', {}, svg('clipe'), el('span', { text: nomeArquivo(f) }),
      el('button', { type: 'button', class: 'ta-btn ta-btn-icone', 'aria-label': `Remover ${nomeArquivo(f)}`, onclick: async () => {
        arquivos.splice(arquivos.indexOf(f), 1); desenharArq();
        if (!(entrega?.files || []).includes(f)) await db.storage.from(BUCKET).remove([f]).catch(() => {});
      } }, svg('lixo')))));
  };
  if (a.aceita_arquivos) {
    const entrada = el('input', { type: 'file', id: 'ta-arq', multiple: true, accept: TIPOS_ARQUIVO, class: 'ta-sr' });
    const stArq = el('p', { class: 'ta-status', role: 'status', 'aria-live': 'polite' });
    entrada.addEventListener('change', async () => {
      const novos = [...entrada.files]; entrada.value = '';
      for (const file of novos) {
        if (arquivos.length >= 5) { stArq.textContent = 'Limite de 5 arquivos por entrega.'; stArq.dataset.tipo = 'erro'; break; }
        if (file.size > MAX_ARQUIVO) { stArq.textContent = `${file.name} tem ${tamanho(file.size)}. O limite é 20 MB por arquivo.`; stArq.dataset.tipo = 'erro'; continue; }
        if (file.type && !MIME_OK.has(file.type)) { stArq.textContent = `${file.name}: envie PDF, imagem (PNG, JPG, WEBP), ZIP ou MP4.`; stArq.dataset.tipo = 'erro'; continue; }
        const limpo = file.name.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]/g, '_').replace(/_+/g, '_').slice(-100) || 'arquivo';
        const caminho = `entregas/${T.id}/${a.activity_id}/${eu.id}/${crypto.randomUUID()}_${limpo}`;
        stArq.textContent = `Enviando ${file.name}…`; stArq.dataset.tipo = '';
        const { error } = await db.storage.from(BUCKET).upload(caminho, file, { upsert: false, contentType: file.type || 'application/octet-stream' });
        if (error) { stArq.textContent = erroAmigavel(error, `Não foi possível enviar ${file.name}.`); stArq.dataset.tipo = 'erro'; continue; }
        arquivos.push(caminho); desenharArq();
        stArq.textContent = `${file.name} anexado. Ele só vai para o professor quando você entregar.`; stArq.dataset.tipo = 'ok';
      }
    });
    form.append(el('div', { class: 'ta-q' }, el('p', { class: 'ta-q-enunciado', text: 'Arquivos' }),
      el('p', { class: 'ta-nota', text: 'Até 5 arquivos de 20 MB: PDF, imagens (PNG, JPG, WEBP), ZIP ou MP4.' }),
      listaArq, entrada, el('label', { for: 'ta-arq', class: 'ta-btn ta-btn-arquivo' }, svg('clipe'), 'Anexar arquivo'), stArq));
    // arquivos anexados antes, ainda não entregues (ficam guardados na pasta do aluno)
    if (!entrega) db.storage.from(BUCKET).list(`entregas/${T.id}/${a.activity_id}/${eu.id}`, { limit: 10 }).then(({ data }) => {
      for (const o of data || []) { const c = `entregas/${T.id}/${a.activity_id}/${eu.id}/${o.name}`; if (o.id && !arquivos.includes(c) && arquivos.length < 5) arquivos.push(c); }
      desenharArq();
    }).catch(() => {});
    desenharArq();
  }

  const entregar = botao(entrega ? 'Reenviar entrega' : 'Entregar atividade', 'ta-btn ta-btn-principal', async () => {
    const sem = questoes.filter((q) => (q.kind === 'objetiva' ? !Number.isInteger(respostas[q.id]) : !String(respostas[q.id] || '').trim())).length;
    const temAlgo = questoes.length ? sem < questoes.length : !!String(respostas.geral || '').trim();
    if (!temAlgo && !arquivos.length) { stEnvio.textContent = 'Responda ao menos uma questão ou anexe um arquivo antes de entregar.'; stEnvio.dataset.tipo = 'erro'; return; }
    if (sem && !entregar.dataset.confirmado) { entregar.dataset.confirmado = '1'; entregar.querySelector('span').textContent = 'Entregar mesmo assim'; stEnvio.textContent = `${plural(sem, 'questão está', 'questões estão')} sem resposta. Confira antes de entregar.`; stEnvio.dataset.tipo = 'erro'; return; }
    entregar.disabled = true; clearTimeout(timer);
    stEnvio.textContent = 'Enviando…'; stEnvio.dataset.tipo = '';
    const limpas = {};
    for (const [k, v] of Object.entries(respostas)) if ((typeof v === 'string' && v.trim()) || Number.isInteger(v)) limpas[k] = v;
    const { error } = await db.rpc('aluno_entregar', { p_atividade: a.activity_id, p_turma: T.id, p_respostas: limpas, p_arquivos: arquivos });
    if (error) { entregar.disabled = false; stEnvio.textContent = erroAmigavel(error, 'Não foi possível entregar. Sua resposta continua salva nesta tela.'); stEnvio.dataset.tipo = 'erro'; return; }
    aoEntregar();
  }, 'enviar');
  form.append(el('div', { class: 'ta-entregar' }, stRasc, stEnvio, el('div', { class: 'ta-acoes' }, entrega ? botao('Cancelar', 'ta-btn', () => aoEntregar()) : null, entregar)));
  area.replaceChildren(el('h3', { id: 'ta-resp-t', text: entrega ? 'Editar entrega' : 'Sua resposta' }),
    a.prazo ? el('p', { class: 'ta-nota', text: `${textoPrazo(a.prazo)}. O rascunho é salvo automaticamente e só você vê.` }) : el('p', { class: 'ta-nota', text: 'O rascunho é salvo automaticamente e só você vê.' }), form);
}

/* Materiais */
async function abaMateriais(alvo) {
  const itens = (await mural()).filter((i) => i.tipo === 'aula' || i.tipo === 'material');
  let filtro = 'todos', q = '';
  const lista = el('ul', { class: 'ta-materiais', role: 'list' });
  const busca = el('input', { type: 'search', class: 'ta-campo', placeholder: 'Buscar material', 'aria-label': 'Buscar material' });
  const chips = el('div', { class: 'ta-chips', role: 'group', 'aria-label': 'Tipo de material' });
  const desenhar = () => {
    chips.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filtro)));
    const s = semAcento(q);
    const vis = itens.filter((i) => (filtro === 'todos' || i.tipo === filtro) && (!s || semAcento(`${i.titulo} ${i.corpo || ''}`).includes(s)));
    lista.replaceChildren(...(vis.length ? vis.map(itemMaterial) : [el('li', {}, estadoVazio(itens.length ? 'Nada encontrado' : 'Nenhum material ainda', itens.length ? 'Tente outra palavra.' : 'Aulas, apostilas, links e vídeos enviados pelo professor ficam guardados aqui.'))]));
  };
  for (const [k, r] of [['todos', 'Todos'], ['aula', 'Aulas'], ['material', 'Arquivos e links']]) chips.append(el('button', { type: 'button', class: 'ta-chip', 'data-f': k, onclick: () => { filtro = k; desenhar(); } }, r));
  busca.addEventListener('input', () => { q = busca.value; desenhar(); });
  alvo.replaceChildren(el('section', { 'aria-labelledby': 'ta-mat-t' },
    el('div', { class: 'ta-secao-topo' }, el('h2', { id: 'ta-mat-t', tabindex: '-1', text: 'Materiais' }), chips, busca), lista));
  desenhar();
}
function itemMaterial(i) {
  const u = urlSegura(i.url);
  const corpo = el('div', { class: 'ta-texto' }, i.corpo ? formatar(i.corpo) : '');
  const meta = el('span', { class: 'ta-meta', text: `${i.tipo === 'aula' ? 'Aula' : 'Material'} · ${dataCurta(i.criado_em)} · ${i.autor_nome}` });
  if (i.tipo === 'aula') {
    return el('li', {}, el('details', { class: 'ta-material' },
      el('summary', {}, el('span', { class: 'ta-post-ic', 'data-tipo': 'aula' }, svg('aula')), el('span', { class: 'ta-material-txt' }, el('strong', { text: i.titulo }), meta), svg('seta', 'ta-ic ta-seta')),
      el('div', { class: 'ta-material-corpo' }, corpo, videos(i.corpo))));
  }
  return el('li', {}, el('div', { class: 'ta-material' },
    el('div', { class: 'ta-material-linha' }, el('span', { class: 'ta-post-ic', 'data-tipo': 'material' }, svg(u && idYoutube(u) ? 'mural' : 'clipe')),
      el('span', { class: 'ta-material-txt' }, el('strong', { text: i.titulo }), meta),
      u ? el('a', { class: 'ta-btn', href: u, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir', el('span', { class: 'ta-sr', text: ` ${i.titulo} (abre em nova aba)` })) : null),
    i.corpo ? el('div', { class: 'ta-material-corpo' }, corpo) : null, videos(i.url)));
}

/* Laboratórios recomendados */
async function abaLabs(alvo) {
  const itens = (await mural()).filter((i) => i.tipo === 'laboratorio');
  alvo.replaceChildren(el('section', { 'aria-labelledby': 'ta-lab-t' },
    el('div', { class: 'ta-secao-topo' }, el('h2', { id: 'ta-lab-t', tabindex: '-1', text: 'Laboratórios recomendados' }), el('a', { class: 'ta-link-mais', href: '/laboratorios/' }, 'Todos os laboratórios do site', svg('seta'))),
    itens.length ? el('ul', { class: 'ta-labs', role: 'list' }, itens.map((i) => {
      const lab = PAGINAS[i.titulo];
      return el('li', { class: 'ta-lab', 'data-area': lab?.area || '' },
        el('span', { class: 'ta-lab-ic' }, svg('frasco')),
        el('h3', { text: lab ? (lab.tituloLongo || lab.titulo) : i.titulo }),
        lab?.descricao ? el('p', { class: 'ta-meta', text: lab.descricao }) : null,
        i.corpo ? el('div', { class: 'ta-lab-instrucao' }, el('p', { class: 'ta-lab-quem', text: `Orientação de ${i.autor_nome}` }), el('div', { class: 'ta-texto' }, formatar(i.corpo))) : null,
        lab ? el('a', { class: 'ta-btn ta-btn-principal', href: lab.url }, 'Abrir laboratório', svg('seta')) : el('p', { class: 'ta-nota', text: 'Este laboratório não está disponível no momento.' }));
    })) : estadoVazio('Nenhum laboratório recomendado ainda', 'Quando o professor indicar uma simulação para a turma, ela aparece aqui com as orientações.', el('a', { class: 'ta-btn', href: '/laboratorios/', text: 'Explorar laboratórios' }))));
}

/* Pessoas */
async function abaPessoas(alvo) {
  const { data, error } = await db.rpc('turma_pessoas');
  if (error) throw error;
  const daTurma = (data || []).filter((p) => p.turma_id === T.id);
  await fotosDe(daTurma.filter((p) => p.tem_foto).map((p) => p.pessoa_id)).catch(() => {});
  const profs = daTurma.filter((p) => p.papel === 'professor');
  const colegas = daTurma.filter((p) => p.papel !== 'professor');
  const pessoa = (p) => el('li', { class: 'ta-pessoa' }, avatar(p.nome, fotos.get(p.pessoa_id), 'ta-av ta-av-m'), el('span', { text: p.nome }));
  alvo.replaceChildren(el('section', { 'aria-labelledby': 'ta-pes-t', class: 'ta-pessoas' },
    el('h2', { id: 'ta-pes-t', tabindex: '-1', text: 'Pessoas' }),
    el('div', { class: 'ta-pessoas-bloco' }, el('h3', { text: profs.length > 1 ? 'Professores' : 'Professor' }),
      profs.length ? el('ul', { role: 'list' }, profs.map(pessoa)) : el('p', { class: 'ta-nota', text: 'Nenhum professor vinculado ainda.' })),
    el('div', { class: 'ta-pessoas-bloco' }, el('h3', {}, 'Colegas', colegas.length ? el('span', { class: 'ta-chip-n', text: String(colegas.length) }) : null),
      colegas.length ? el('ul', { role: 'list' }, colegas.map(pessoa)) : el('p', { class: 'ta-nota', text: 'Nenhum colega visível por enquanto.' }),
      el('p', { class: 'ta-nota', text: 'Por privacidade, só aparecem colegas que escolheram ser vistos pela turma. Você também decide isso em Perfil → Privacidade.' }),
      el('a', { class: 'ta-link-mais', href: '/perfil/#privacidade' }, 'Ajustar minha privacidade', svg('seta')))));
}
