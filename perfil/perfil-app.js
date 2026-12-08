/* Página "Meu perfil" — Diário dos BNs.
   Montada por src-app.js depois da verificação de sessão (renderProfile).
   Todo texto vindo do banco entra por textContent (função el), nunca como HTML. */

const VERSAO = 'perfil-20261204-2';
const ROTULO = { aluno: 'Aluno', professor: 'Professor', escola: 'Escola', admin: 'Administrador' };
const DESTINO = { admin: '/admin/', professor: '/professor/', escola: '/escola/', aluno: '/aluno/' };
const FAIXAS = ['Até 12 anos', '13 a 15 anos', '16 a 17 anos', '18 a 24 anos', '25 a 39 anos', '40 anos ou mais'];
const ABAS = [
  ['geral', 'Visão geral'],
  ['dados', 'Dados pessoais'],
  ['seguranca', 'Segurança'],
  ['preferencias', 'Preferências'],
  ['privacidade', 'Privacidade e dados']
];
const ICONES = {
  turmas: '<path d="M3 7h18v12H3z"/><path d="M8 7V4h8v3"/><path d="M3 12h18"/>',
  atividades: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  favoritos: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  aulas: '<path d="M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3z"/><path d="M8 9h6M8 13h6"/>',
  questoes: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14"/><path d="M12 17.5h.01"/>',
  acerto: '<path d="M4 19h16"/><path d="M6 15l4-5 4 3 5-7"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  escudo: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/>',
  sair: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>',
  painel: '<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>'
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
function svg(nome, classe = 'pf-ic') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
  s.setAttribute('class', classe); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.7'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  const tpl = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  tpl.innerHTML = ICONES[nome] || ''; // conteúdo fixo deste arquivo
  s.append(...tpl.childNodes);
  return s;
}
const dataBR = (v, opcoes = { day: '2-digit', month: 'long', year: 'numeric' }) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('pt-BR', opcoes) : '';
};
const dataHoraBR = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
};
function status(no, texto, erro = false) { if (!no) return; no.textContent = texto; no.dataset.state = erro ? 'error' : 'ok'; }
function lerLocal(chave, padrao) { try { return JSON.parse(localStorage.getItem(chave) || 'null') ?? padrao; } catch { return padrao; } }
function inicialDe(nome, email) { return ((nome || email || 'U').trim()[0] || 'U').toLocaleUpperCase('pt-BR'); }

function avatarNo(foto, nome, email, classe) {
  const box = el('span', { class: classe });
  if (foto) box.append(el('img', { src: foto, alt: '' }));
  else box.textContent = inicialDe(nome, email);
  return box;
}
function atualizarCabecalho(nome, foto) {
  const botao = document.querySelector('.nav2-conta-botao');
  if (!botao) return;
  const primeiro = String(nome || '').trim().split(/\s+/)[0];
  const span = botao.querySelector('span:not(.nav2-avatar)');
  if (span && primeiro) span.textContent = primeiro;
  const av = botao.querySelector('.nav2-avatar');
  if (av) { av.replaceChildren(); if (foto) av.append(el('img', { src: foto, alt: '', width: 26, height: 26 })); else av.textContent = inicialDe(nome); }
}

/* ------------------------------------------------------------ montagem */
export async function montarPerfil(ctx) {
  const { supabase, user, role, main, h } = ctx;
  if (!document.querySelector('link[data-perfil-css]')) {
    document.head.append(el('link', { rel: 'stylesheet', href: `/perfil/perfil.css?v=${VERSAO}`, 'data-perfil-css': true }));
  }
  const { data: perfil, error } = await supabase.from('profiles')
    .select('display_name,bio,avatar_path,age_range,education_level,education_detail,teacher_degree_level,teacher_degree_program,teacher_institution,created_at,terms_version,privacy_version,terms_accepted_at')
    .eq('id', user.id).single();
  if (error) throw error;

  const estado = {
    nome: perfil.display_name || '',
    foto: h.validAvatarData(perfil.avatar_path) ? perfil.avatar_path : ''
  };
  const papel = role.role;
  const rotulo = ROTULO[papel] || 'Conta';
  const pendente = role.status === 'pending';
  const bloqueado = role.status === 'blocked';
  const desde = dataBR(perfil.created_at || user.created_at, { month: 'long', year: 'numeric' });

  document.title = 'Meu perfil — Diário dos BNs';
  main.dataset.diarioAuthReady = 'true';
  const raiz = el('div', { class: 'pf' });
  main.replaceChildren(raiz);

  /* ---------- capa */
  const fotoBox = avatarNo(estado.foto, estado.nome, user.email, 'pf-avatar');
  const inputFoto = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', class: 'pf-sr', id: 'pf-foto', 'aria-label': 'Escolher foto de perfil' });
  const statusFoto = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
  const botaoRemover = el('button', { type: 'button', class: 'pf-link', text: 'Remover foto', hidden: !estado.foto });
  const nomeH1 = el('h1', { class: 'pf-nome', text: estado.nome || 'Seu perfil' });
  const capa = el('section', { class: 'pf-capa', 'aria-label': 'Resumo da conta' },
    el('div', { class: 'pf-capa-fundo', 'aria-hidden': 'true' }),
    el('div', { class: 'pf-capa-corpo' },
      el('div', { class: 'pf-avatar-area' },
        fotoBox,
        el('label', { for: 'pf-foto', class: 'pf-avatar-botao', title: 'Trocar foto' }, svg('camera'), el('span', { class: 'pf-sr', text: 'Trocar foto de perfil' })),
        inputFoto
      ),
      el('div', { class: 'pf-id' },
        el('div', { class: 'pf-selos' },
          el('span', { class: `pf-selo pf-selo-${papel}`, text: rotulo }),
          pendente ? el('span', { class: 'pf-selo pf-selo-aviso', text: 'Aprovação pendente' }) : null,
          bloqueado ? el('span', { class: 'pf-selo pf-selo-erro', text: 'Conta bloqueada' }) : null
        ),
        nomeH1,
        el('p', { class: 'pf-meta' }, user.email || '', desde ? el('span', { text: ` · membro desde ${desde}` }) : null),
        el('div', { class: 'pf-foto-acoes' }, botaoRemover, statusFoto)
      ),
      el('div', { class: 'pf-capa-acoes' },
        !bloqueado ? el('a', { class: 'button button-primary pf-botao', href: DESTINO[papel] || '/' }, svg('painel'), `Painel de ${rotulo.toLocaleLowerCase('pt-BR')}`) : null,
        el('button', { type: 'button', class: 'button button-outline pf-botao', 'data-logout': true }, svg('sair'), 'Sair')
      )
    )
  );

  /* ---------- abas */
  const lista = el('div', { class: 'pf-abas', role: 'tablist', 'aria-label': 'Seções do perfil' });
  const paineis = {};
  for (const [id, nome] of ABAS) {
    lista.append(el('button', { type: 'button', role: 'tab', id: `pf-aba-${id}`, 'aria-controls': `pf-painel-${id}`, 'aria-selected': 'false', tabindex: '-1', 'data-aba': id, text: nome }));
    paineis[id] = el('section', { class: 'pf-painel', role: 'tabpanel', id: `pf-painel-${id}`, 'aria-labelledby': `pf-aba-${id}`, tabindex: '0', hidden: true });
  }
  raiz.append(capa, lista, ...Object.values(paineis));

  const abrirAba = (id, foco = false) => {
    if (!paineis[id]) id = 'geral';
    lista.querySelectorAll('[role=tab]').forEach((b) => { const sel = b.dataset.aba === id; b.setAttribute('aria-selected', String(sel)); b.tabIndex = sel ? 0 : -1; if (sel && foco) b.focus(); });
    for (const [k, p] of Object.entries(paineis)) p.hidden = k !== id;
    if (location.hash !== `#${id}`) history.replaceState(null, '', `${location.pathname}${location.search}#${id}`);
    if (lista.getBoundingClientRect().top < 0 || paineis[id].getBoundingClientRect().top < 0) capa.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  lista.addEventListener('click', (e) => { const b = e.target.closest('[role=tab]'); if (b) abrirAba(b.dataset.aba); });
  lista.addEventListener('keydown', (e) => {
    const ids = ABAS.map((a) => a[0]);
    const atual = ids.indexOf(lista.querySelector('[aria-selected=true]')?.dataset.aba);
    let prox = null;
    if (e.key === 'ArrowRight') prox = (atual + 1) % ids.length;
    else if (e.key === 'ArrowLeft') prox = (atual - 1 + ids.length) % ids.length;
    else if (e.key === 'Home') prox = 0;
    else if (e.key === 'End') prox = ids.length - 1;
    if (prox !== null) { e.preventDefault(); abrirAba(ids[prox], true); }
  });
  window.addEventListener('hashchange', () => abrirAba(location.hash.slice(1)));

  /* ---------- foto (salva na hora) */
  const salvarFoto = async (valor) => {
    status(statusFoto, 'Salvando a foto…');
    const { error: erro } = await supabase.from('profiles').update({ avatar_path: valor || null }).eq('id', user.id);
    if (erro) { status(statusFoto, `Não foi possível salvar a foto: ${h.mensagemSegura(erro)}`, true); return false; }
    estado.foto = valor;
    const novo = avatarNo(valor, estado.nome, user.email, 'pf-avatar');
    fotoBox.replaceChildren(...novo.childNodes);
    botaoRemover.hidden = !valor;
    atualizarCabecalho(estado.nome, valor);
    status(statusFoto, valor ? 'Foto atualizada.' : 'Foto removida.');
    calcularCompleto();
    return true;
  };
  inputFoto.addEventListener('change', async () => {
    const arq = inputFoto.files?.[0];
    inputFoto.value = '';
    if (!arq) return;
    if (!/^image\/(jpeg|png|webp)$/.test(arq.type) || arq.size > 8 * 1024 * 1024) { status(statusFoto, 'Escolha uma imagem JPG, PNG ou WebP com até 8 MB.', true); return; }
    try {
      const reduzida = await h.compressAvatar(arq);
      if (reduzida.length > 450000) throw new Error('grande');
      await salvarFoto(reduzida);
    } catch { status(statusFoto, 'Não foi possível reduzir essa foto. Escolha uma imagem menor.', true); }
  });
  botaoRemover.addEventListener('click', () => { void salvarFoto(''); });

  /* ---------- Visão geral */
  const medidor = el('div', { class: 'pf-medidor', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': 'Perfil completo' }, el('span'));
  const medidorTxt = el('strong', { class: 'pf-completo-num' });
  const dicas = el('ul', { class: 'pf-dicas', role: 'list' });
  const cartaoCompleto = el('article', { class: 'pf-cartao pf-completo' },
    el('div', { class: 'pf-completo-topo' }, el('h2', { text: 'Seu perfil' }), medidorTxt), medidor, dicas);

  const stats = el('div', { class: 'pf-stats' });
  const statCard = (icone, rotuloTxt, dica) => {
    const valor = el('strong', { class: 'pf-stat-valor', text: '…' });
    const card = el('article', { class: 'pf-stat' }, el('span', { class: 'pf-stat-ic' }, svg(icone)), el('div', {}, valor, el('span', { class: 'pf-stat-rotulo', text: rotuloTxt }), dica ? el('small', { text: dica }) : null));
    stats.append(card);
    return valor;
  };
  const vTurmas = statCard('turmas', papel === 'professor' || papel === 'admin' ? 'Turmas que leciona' : 'Turmas');
  const vAtiv = papel === 'aluno' ? statCard('atividades', 'Atividades enviadas') : null;
  const vFav = statCard('favoritos', 'Animações favoritas');
  const vAulas = statCard('aulas', 'Aulas concluídas');
  const progresso = lerLocal('diario-bns-questoes-v1', {});
  const respostas = progresso && typeof progresso.answers === 'object' && progresso.answers ? Object.values(progresso.answers) : [];
  const respondidas = respostas.filter((r) => Number(r?.attempts) > 0).length;
  const acertos = respostas.filter((r) => r?.lastCorrect === true).length;
  statCard('questoes', 'Questões respondidas', 'neste navegador').textContent = String(respondidas);
  statCard('acerto', 'Taxa de acerto', 'neste navegador').textContent = respondidas ? `${Math.round(acertos / respondidas * 100)}%` : '—';

  const contar = async (no, tabela, filtro) => {
    if (!no) return;
    try {
      let q = supabase.from(tabela).select('*', { count: 'exact', head: true });
      q = filtro(q);
      const { count, error: erro } = await q;
      no.textContent = erro || typeof count !== 'number' ? '—' : String(count);
    } catch { no.textContent = '—'; }
  };
  void contar(vTurmas, papel === 'professor' || papel === 'admin' ? 'teacher_classrooms' : 'student_classrooms', (q) => q.eq('user_id', user.id));
  void contar(vAtiv, 'activity_submissions', (q) => q.eq('student_id', user.id));
  void contar(vFav, 'favorites', (q) => q.eq('user_id', user.id));
  void contar(vAulas, 'lesson_progress', (q) => q.eq('user_id', user.id).not('completed_at', 'is', null));

  const recentes = lerLocal('diario-bns-recentes', []);
  const listaRecentes = el('ul', { class: 'pf-recentes', role: 'list' });
  (Array.isArray(recentes) ? recentes : []).filter((x) => x && typeof x.u === 'string' && x.u.startsWith('/') && x.t).slice(0, 6).forEach((x) => {
    listaRecentes.append(el('li', {}, el('a', { href: x.u }, el('span', { class: 'pf-rec-titulo', text: x.t }), el('small', { text: [x.s, x.h ? dataBR(x.h, { day: '2-digit', month: 'short' }) : ''].filter(Boolean).join(' · ') }))));
  });
  if (!listaRecentes.children.length) listaRecentes.append(el('li', { class: 'pf-vazio', text: 'As páginas que você visitar aparecem aqui.' }));

  const atalhosPorPapel = {
    aluno: [['/aluno/', 'Minha área'], ['/turmas/', 'Minhas turmas'], ['/questoes/', 'Questões de Física'], ['/laboratorios/', 'Laboratórios']],
    professor: [['/professor/', 'Painel do professor'], ['/turmas/', 'Turmas'], ['/professores/', 'Materiais pedagógicos'], ['/downloads/', 'Downloads']],
    escola: [['/escola/', 'Painel da escola'], ['/turmas/', 'Turmas'], ['/professores/', 'Materiais pedagógicos']],
    admin: [['/admin/', 'Administração'], ['/admin/questoes/', 'Questões'], ['/admin/laboratorios/', 'Laboratórios'], ['/turmas/', 'Turmas']]
  };
  const atalhos = el('div', { class: 'pf-atalhos' }, ...(atalhosPorPapel[papel] || atalhosPorPapel.aluno).map(([u, t]) => el('a', { href: u, class: 'pf-atalho' }, el('span', { text: t }), el('span', { 'aria-hidden': 'true', text: '→' }))));

  paineis.geral.append(
    el('div', { class: 'pf-grade' },
      cartaoCompleto,
      el('article', { class: 'pf-cartao pf-sobre' }, el('h2', { text: 'Sobre você' }), el('p', { class: 'pf-bio', text: perfil.bio || 'Você ainda não escreveu uma apresentação.' }), el('button', { type: 'button', class: 'pf-link', text: 'Editar dados pessoais', onclick: () => abrirAba('dados', true) }))
    ),
    el('h2', { class: 'pf-subtitulo', text: 'Sua atividade' }),
    stats,
    el('p', { class: 'pf-nota', text: 'Questões e páginas visitadas ficam guardadas só neste navegador; turmas, atividades, favoritos e aulas vêm da sua conta.' }),
    el('div', { class: 'pf-grade' },
      el('article', { class: 'pf-cartao' }, el('h2', { text: 'Visitados recentemente' }), listaRecentes),
      el('article', { class: 'pf-cartao' }, el('h2', { text: 'Atalhos' }), atalhos)
    )
  );

  /* ---------- Dados pessoais */
  const opt = (lista, sel) => [el('option', { value: '', text: 'Selecione' }), ...lista.map((v) => el('option', { value: v, selected: v === sel, text: v }))];
  const campo = (rotuloTxt, controle, ajuda) => el('div', { class: 'pf-campo' }, el('label', { for: controle.id, text: rotuloTxt }), controle, ajuda ? el('small', { text: ajuda }) : null);
  const fNome = el('input', { id: 'pf-nome', maxlength: '100', required: true, autocomplete: 'name' }); fNome.value = estado.nome;
  const fBio = el('textarea', { id: 'pf-bio', maxlength: '500', rows: '4' }); fBio.value = perfil.bio || '';
  const contador = el('small', { class: 'pf-contador', 'aria-live': 'polite' });
  const campos = [campo('Nome de exibição', fNome, 'É assim que professores e colegas veem você.')];
  let fIdade = null, fEtapa = null, fSerie = null, fTit = null, fCurso = null, fInst = null;
  if (papel !== 'escola') { fIdade = el('select', { id: 'pf-idade', required: true }, ...opt(FAIXAS, perfil.age_range)); campos.push(campo('Faixa etária', fIdade)); }
  if (papel === 'aluno') {
    fEtapa = el('select', { id: 'pf-etapa' }, ...opt(h.educationStages, perfil.education_level));
    fSerie = el('input', { id: 'pf-serie', maxlength: '100', placeholder: 'Ex.: 2º ano' }); fSerie.value = perfil.education_detail || '';
    campos.push(campo('Etapa de ensino', fEtapa), campo('Ano, série ou período', fSerie));
  }
  if (papel === 'professor') {
    fTit = el('select', { id: 'pf-titulacao' }, ...opt(h.degreeLevels, perfil.teacher_degree_level));
    fCurso = el('input', { id: 'pf-curso', maxlength: '160', list: 'pf-cursos' }); fCurso.value = perfil.teacher_degree_program || '';
    fInst = el('input', { id: 'pf-instituicao', maxlength: '160' }); fInst.value = perfil.teacher_institution || '';
    campos.push(campo('Titulação ou etapa da formação', fTit), campo('Curso / área de formação', fCurso), el('datalist', { id: 'pf-cursos' }, ...h.higherEducationCourses.map((c) => el('option', { value: c }))), campo('Faculdade ou instituição', fInst));
  }
  const emailCampo = el('input', { id: 'pf-email', readonly: true }); emailCampo.value = user.email || '';
  const statusForm = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
  const barra = el('div', { class: 'pf-barra', hidden: true }, el('span', { text: 'Você tem alterações não salvas.' }),
    el('button', { type: 'button', class: 'button button-outline', text: 'Descartar', onclick: () => preencher() }),
    el('button', { type: 'submit', class: 'button button-primary', text: 'Salvar perfil' }));
  const form = el('form', { class: 'pf-form', novalidate: true },
    el('div', { class: 'pf-cartao' }, el('h2', { text: 'Identificação' }), el('div', { class: 'pf-campos' }, ...campos)),
    el('div', { class: 'pf-cartao' }, el('h2', { text: 'Apresentação' }), el('div', { class: 'pf-campo' }, el('label', { for: 'pf-bio', text: 'Sobre você' }), fBio, contador)),
    el('div', { class: 'pf-cartao' }, el('h2', { text: 'E-mail da conta' }), campo('E-mail', emailCampo, 'O e-mail é usado para entrar e recuperar a senha. Para trocá-lo, fale com a administração.')),
    el('div', { class: 'pf-form-fim' }, el('button', { type: 'submit', class: 'button button-primary', text: 'Salvar perfil' }), statusForm),
    barra
  );
  paineis.dados.append(form);

  const valores = () => {
    const v = { display_name: fNome.value.trim(), bio: fBio.value.trim() };
    if (fIdade) v.age_range = fIdade.value;
    if (fEtapa) { v.education_level = fEtapa.value; v.education_detail = fSerie.value.trim(); }
    if (fTit) { v.teacher_degree_level = fTit.value; v.teacher_degree_program = fCurso.value.trim(); v.teacher_institution = fInst.value.trim(); }
    return v;
  };
  let salvo = null;
  const preencher = () => {
    fNome.value = perfil.display_name || ''; fBio.value = perfil.bio || '';
    if (fIdade) fIdade.value = perfil.age_range || '';
    if (fEtapa) { fEtapa.value = perfil.education_level || ''; fSerie.value = perfil.education_detail || ''; }
    if (fTit) { fTit.value = perfil.teacher_degree_level || ''; fCurso.value = perfil.teacher_degree_program || ''; fInst.value = perfil.teacher_institution || ''; }
    salvo = JSON.stringify(valores());
    atualizarForm();
  };
  const atualizarForm = () => {
    contador.textContent = `${fBio.value.length}/500`;
    barra.hidden = JSON.stringify(valores()) === salvo;
  };
  form.addEventListener('input', atualizarForm);
  form.addEventListener('change', atualizarForm);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = valores();
    if (!v.display_name) { status(statusForm, 'Informe um nome de exibição.', true); fNome.focus(); return; }
    if (fIdade && !v.age_range) { status(statusForm, 'Selecione a faixa etária.', true); fIdade.focus(); return; }
    form.querySelectorAll('[type=submit]').forEach((b) => { b.disabled = true; });
    status(statusForm, 'Salvando…');
    const { error: erro } = await supabase.from('profiles').update(v).eq('id', user.id);
    form.querySelectorAll('[type=submit]').forEach((b) => { b.disabled = false; });
    if (erro) { status(statusForm, `Não foi possível salvar: ${h.mensagemSegura(erro)}`, true); return; }
    Object.assign(perfil, v);
    estado.nome = v.display_name;
    nomeH1.textContent = v.display_name;
    paineis.geral.querySelector('.pf-bio').textContent = v.bio || 'Você ainda não escreveu uma apresentação.';
    if (!estado.foto) fotoBox.textContent = inicialDe(v.display_name, user.email);
    atualizarCabecalho(v.display_name, estado.foto);
    salvo = JSON.stringify(valores());
    atualizarForm();
    calcularCompleto();
    status(statusForm, 'Perfil atualizado.');
  });
  window.addEventListener('beforeunload', (e) => { if (!barra.hidden) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- completude */
  function calcularCompleto() {
    const itens = [
      ['Foto de perfil', Boolean(estado.foto), () => document.getElementById('pf-foto').click()],
      ['Nome de exibição', Boolean(perfil.display_name), () => { abrirAba('dados'); fNome.focus(); }],
      ['Apresentação (sobre você)', Boolean(perfil.bio), () => { abrirAba('dados'); fBio.focus(); }]
    ];
    if (fIdade) itens.push(['Faixa etária', Boolean(perfil.age_range), () => { abrirAba('dados'); fIdade.focus(); }]);
    if (fEtapa) itens.push(['Etapa de ensino', Boolean(perfil.education_level), () => { abrirAba('dados'); fEtapa.focus(); }]);
    if (fTit) itens.push(['Formação', Boolean(perfil.teacher_degree_level && perfil.teacher_institution), () => { abrirAba('dados'); fTit.focus(); }]);
    const feitos = itens.filter((i) => i[1]).length;
    const pct = Math.round(feitos / itens.length * 100);
    medidor.firstChild.style.width = `${pct}%`;
    medidor.setAttribute('aria-valuenow', String(pct));
    medidorTxt.textContent = `${pct}% completo`;
    dicas.replaceChildren(...itens.map(([t, ok, acao]) => el('li', { class: ok ? 'is-ok' : '' },
      el('span', { class: 'pf-check', 'aria-hidden': 'true', text: ok ? '✓' : '' }),
      ok ? el('span', { text: t }) : el('button', { type: 'button', class: 'pf-link', text: `Adicionar: ${t.toLocaleLowerCase('pt-BR')}`, onclick: acao }))));
  }
  preencher();
  calcularCompleto();

  /* ---------- Segurança */
  const mfaBox = el('section', { class: 'pf-cartao mfa-card', id: 'mfa-painel', 'aria-live': 'polite' });
  const s1 = el('input', { id: 'pf-senha', type: 'password', autocomplete: 'new-password', minlength: '10', maxlength: '72' });
  const s2 = el('input', { id: 'pf-senha2', type: 'password', autocomplete: 'new-password', minlength: '10', maxlength: '72' });
  const forca = el('div', { class: 'pf-forca', 'aria-hidden': 'true' }, el('span'));
  const forcaTxt = el('small', { class: 'pf-forca-txt', 'aria-live': 'polite' });
  const statusSenha = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
  const linkEmail = el('button', { type: 'button', class: 'pf-link', hidden: true, text: 'Receber um link de troca de senha por e-mail' });
  const mostrar = el('button', { type: 'button', class: 'pf-link', text: 'Mostrar senhas', 'aria-pressed': 'false' });
  mostrar.addEventListener('click', () => { const ver = s1.type === 'password'; s1.type = s2.type = ver ? 'text' : 'password'; mostrar.textContent = ver ? 'Ocultar senhas' : 'Mostrar senhas'; mostrar.setAttribute('aria-pressed', String(ver)); });
  s1.addEventListener('input', () => {
    const v = s1.value;
    let p = 0;
    if (v.length >= 10) p++;
    if (v.length >= 14) p++;
    if (/[a-z]/.test(v) && /[A-Z]/.test(v)) p++;
    if (/\d/.test(v)) p++;
    if (/[^A-Za-z0-9]/.test(v)) p++;
    const nivel = !v ? 0 : v.length < 10 ? 1 : Math.min(4, Math.max(2, p));
    forca.dataset.nivel = String(nivel);
    forcaTxt.textContent = ['', 'Muito curta (mínimo 10 caracteres)', 'Razoável', 'Boa', 'Forte'][nivel];
  });
  const formSenha = el('form', { class: 'pf-cartao pf-senha', novalidate: true },
    el('h2', { text: 'Trocar senha' }),
    el('p', { class: 'pf-nota', text: 'Use pelo menos 10 caracteres, com maiúscula, minúscula e número. Uma frase longa e fácil de lembrar é melhor que uma palavra curta com símbolos.' }),
    el('div', { class: 'pf-campos' }, campo('Nova senha', s1), campo('Repita a nova senha', s2)),
    forca, forcaTxt,
    el('div', { class: 'pf-form-fim' }, el('button', { type: 'submit', class: 'button button-primary', text: 'Trocar senha' }), mostrar),
    statusSenha, linkEmail
  );
  formSenha.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (s1.value.length < 10 || !/[a-z]/.test(s1.value) || !/[A-Z]/.test(s1.value) || !/\d/.test(s1.value)) { status(statusSenha, 'Use pelo menos 10 caracteres, com letra minúscula, maiúscula e número.', true); s1.focus(); return; }
    if (s1.value !== s2.value) { status(statusSenha, 'As duas senhas não são iguais.', true); s2.focus(); return; }
    const b = formSenha.querySelector('[type=submit]'); b.disabled = true;
    status(statusSenha, 'Trocando a senha…');
    const { error: erro } = await supabase.auth.updateUser({ password: s1.value });
    b.disabled = false;
    if (erro) { status(statusSenha, `Não foi possível trocar a senha agora: ${h.mensagemSegura(erro)}`, true); linkEmail.hidden = false; return; }
    s1.value = s2.value = ''; forca.dataset.nivel = '0'; forcaTxt.textContent = '';
    status(statusSenha, 'Senha trocada. Use a nova senha na próxima vez que entrar.');
  });
  window.dbnRecuperacao?.vigiar(linkEmail);
  linkEmail.addEventListener('click', async () => {
    if (window.dbnRecuperacao?.restante()) return;
    linkEmail.disabled = true;
    const { error: erro } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: `${location.origin}/recuperar-senha/?mode=update` });
    linkEmail.disabled = false;
    if (!erro || window.dbnRecuperacao?.limitado(erro)) {
      window.dbnRecuperacao?.iniciar(linkEmail);
      status(statusSenha, `Enviamos um link para ${user.email}. Confira também a caixa de spam.`, false);
      return;
    }
    status(statusSenha, erro ? `Não foi possível enviar o link: ${h.mensagemSegura(erro)}` : `Enviamos um link para ${user.email}. Confira também a caixa de spam.`, Boolean(erro));
  });

  const statusGlobal = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
  const botaoGlobal = el('button', { type: 'button', class: 'button button-outline pf-perigo', text: 'Sair de todos os dispositivos' });
  let confirmar = 0;
  botaoGlobal.addEventListener('click', async () => {
    if (Date.now() - confirmar > 5000) { confirmar = Date.now(); botaoGlobal.textContent = 'Clique de novo para confirmar'; status(statusGlobal, 'Você será desconectado aqui e em todos os outros aparelhos.'); return; }
    botaoGlobal.disabled = true;
    const { error: erro } = await supabase.auth.signOut({ scope: 'global' });
    if (erro) { botaoGlobal.disabled = false; botaoGlobal.textContent = 'Sair de todos os dispositivos'; status(statusGlobal, `Não foi possível sair: ${h.mensagemSegura(erro)}`, true); return; }
    location.assign('/login/');
  });
  const confirmado = user.email_confirmed_at || user.confirmed_at;
  paineis.seguranca.append(
    el('article', { class: 'pf-cartao pf-sessao' },
      el('h2', { text: 'Acesso à conta' }),
      el('dl', { class: 'pf-dl' },
        el('dt', { text: 'E-mail' }), el('dd', {}, user.email || '', el('span', { class: `pf-selo ${confirmado ? 'pf-selo-ok' : 'pf-selo-aviso'}`, text: confirmado ? 'Confirmado' : 'Não confirmado' })),
        el('dt', { text: 'Último acesso' }), el('dd', { text: dataHoraBR(user.last_sign_in_at) || '—' }),
        el('dt', { text: 'Conta criada em' }), el('dd', { text: dataBR(user.created_at) || '—' }))
    ),
    mfaBox,
    formSenha,
    el('article', { class: 'pf-cartao' }, el('h2', { text: 'Sessões' }), el('p', { class: 'pf-nota', text: 'Usou o site em um computador emprestado ou perdeu o celular? Encerre o acesso em todos os aparelhos de uma vez.' }), botaoGlobal, statusGlobal)
  );
  import('/seguranca/mfa.js?v=seg-20261203-1').then((m) => m.montarPainel(mfaBox, supabase, { papel, classes: h.MFA_CLASSES }))
    .catch(() => { mfaBox.textContent = 'A verificação em duas etapas não pôde ser carregada agora.'; });

  /* ---------- Preferências */
  const temaAtual = (() => { try { return localStorage.getItem('diario-bns-theme') || 'auto'; } catch { return 'auto'; } })();
  const temas = el('fieldset', { class: 'pf-temas' }, el('legend', { text: 'Aparência' }),
    ...[['dark', 'Escuro'], ['light', 'Claro'], ['auto', 'Igual ao aparelho']].map(([v, t]) => el('label', { class: 'pf-tema' },
      el('input', { type: 'radio', name: 'pf-tema', value: v, checked: v === temaAtual }), el('span', { class: `pf-tema-amostra pf-tema-${v}`, 'aria-hidden': 'true' }), el('span', { text: t }))));
  temas.addEventListener('change', (e) => {
    const v = e.target.value;
    const raizDoc = document.documentElement;
    try { if (v === 'auto') localStorage.removeItem('diario-bns-theme'); else localStorage.setItem('diario-bns-theme', v); } catch { /* sem localStorage */ }
    raizDoc.dataset.theme = v === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : v;
  });
  const statusPref = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
  const limpar = (chave, msg) => () => { try { localStorage.removeItem(chave); } catch { /* sem localStorage */ } status(statusPref, msg); };
  paineis.preferencias.append(
    el('article', { class: 'pf-cartao' }, el('h2', { text: 'Tema do site' }), temas, el('p', { class: 'pf-nota', text: 'Vale para este navegador.' })),
    el('article', { class: 'pf-cartao' }, el('h2', { text: 'Dados guardados neste navegador' }),
      el('ul', { class: 'pf-acoes-lista', role: 'list' },
        el('li', {}, el('div', {}, el('strong', { text: 'Histórico de páginas visitadas' }), el('small', { text: 'Usado em "Continue de onde parou".' })), el('button', { type: 'button', class: 'button button-outline', text: 'Limpar', onclick: limpar('diario-bns-recentes', 'Histórico de páginas apagado.') })),
        el('li', {}, el('div', {}, el('strong', { text: 'Progresso das questões' }), el('small', { text: `${respondidas} questão(ões) respondida(s) neste navegador.` })), el('button', { type: 'button', class: 'button button-outline', text: 'Zerar', onclick: limpar('diario-bns-questoes-v1', 'Progresso das questões zerado neste navegador.') }))
      ), statusPref)
  );

  /* ---------- Privacidade */
  const contato = document.querySelector('a[href^="mailto:"]')?.getAttribute('href') || '';
  const statusExport = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
  const exportar = el('button', { type: 'button', class: 'button button-primary', text: 'Baixar meus dados (JSON)' });
  exportar.addEventListener('click', async () => {
    exportar.disabled = true; status(statusExport, 'Reunindo seus dados…');
    const ler = async (tabela, col, campos = '*') => { try { const { data } = await supabase.from(tabela).select(campos).eq(col, user.id); return data || []; } catch { return []; } };
    const pacote = {
      gerado_em: new Date().toISOString(),
      conta: { id: user.id, email: user.email, criada_em: user.created_at, ultimo_acesso: user.last_sign_in_at, papel: role.role, situacao: role.status },
      perfil: { ...perfil, avatar_path: estado.foto ? '(imagem incluída no perfil)' : null },
      turmas_como_aluno: await ler('student_classrooms', 'user_id'),
      turmas_como_professor: await ler('teacher_classrooms', 'user_id'),
      atividades_enviadas: await ler('activity_submissions', 'student_id'),
      favoritos: await ler('favorites', 'user_id'),
      progresso_aulas: await ler('lesson_progress', 'user_id'),
      neste_navegador: { questoes: progresso || {}, paginas_visitadas: recentes || [] }
    };
    const blob = new Blob([JSON.stringify(pacote, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: `meus-dados-diario-dos-bns-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    exportar.disabled = false; status(statusExport, 'Arquivo baixado.');
  });
  paineis.privacidade.append(
    el('article', { class: 'pf-cartao' }, el('h2', { text: 'Seus dados' }),
      el('p', { class: 'pf-nota', text: 'Baixe uma cópia de tudo o que sua conta guarda: perfil, turmas, atividades enviadas, favoritos e progresso.' }), exportar, statusExport),
    el('article', { class: 'pf-cartao' }, el('h2', { text: 'Termos aceitos' }),
      el('dl', { class: 'pf-dl' },
        el('dt', { text: 'Termos de uso' }), el('dd', {}, perfil.terms_version ? `versão ${perfil.terms_version}` : '—', ' · ', el('a', { href: '/termos/', text: 'ler' })),
        el('dt', { text: 'Política de privacidade' }), el('dd', {}, perfil.privacy_version ? `versão ${perfil.privacy_version}` : '—', ' · ', el('a', { href: '/privacidade/', text: 'ler' })),
        el('dt', { text: 'Aceitos em' }), el('dd', { text: dataBR(perfil.terms_accepted_at) || '—' }))),
    el('article', { class: 'pf-cartao' }, el('h2', { text: 'Excluir a conta' }),
      el('p', { class: 'pf-nota', text: 'Para apagar sua conta e seus dados, envie um pedido pelo e-mail de contato do site, a partir do e-mail da conta. A exclusão é feita pela administração e não pode ser desfeita.' }),
      contato ? el('a', { class: 'button button-outline pf-perigo', href: `${contato}?subject=${encodeURIComponent('Pedido de exclusão de conta')}`, text: 'Pedir exclusão por e-mail' }) : null)
  );

  h.wireLogout();
  abrirAba(location.hash.slice(1) || 'geral');
}
