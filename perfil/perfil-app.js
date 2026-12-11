/* Página "Meu perfil" — Diário dos BNs.
   Montada por src-app.js depois da verificação de sessão (renderProfile).
   Todo texto vindo do banco entra por textContent (função el), nunca como HTML. */

const VERSAO = 'perfil-20261208-2';
const ROTULO = { aluno: 'Aluno', professor: 'Professor', escola: 'Escola', admin: 'Administrador' };
const DESTINO = { admin: '/admin/', professor: '/professor/', escola: '/escola/', aluno: '/aluno/' };
const FAIXAS = ['Até 12 anos', '13 a 15 anos', '16 a 17 anos', '18 a 24 anos', '25 a 39 anos', '40 anos ou mais'];
const ABAS = [
  ['geral', 'Visão geral', 'painel'],
  ['dados', 'Dados pessoais', 'pessoa'],
  ['atividade', 'Atividade e progresso', 'frasco'],
  ['turmas', 'Turmas e pessoas', 'turmas'],
  ['privacidade', 'Privacidade e dados', 'olho'],
  ['notificacoes', 'Notificações', 'sino'],
  ['seguranca', 'Segurança', 'escudo'],
  ['preferencias', 'Preferências', 'ajustes'],
  ['conta', 'Conta', 'sair']
];
const SUGESTOES_DISCIPLINAS = ['Física', 'Química', 'Matemática', 'Biologia', 'Astronomia', 'Ciências', 'Geografia', 'História', 'Língua Portuguesa', 'Inglês', 'Programação', 'Robótica', 'Modelagem 3D'];
const PRIVACIDADE_PADRAO = { colegas: false, foto: true, bio: true, instituicao: true, interesses: true, conquistas: false, laboratorios: false };
const NOTIFICACOES_PADRAO = { turmas: true, atividades: true, prazos: true };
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
  painel: '<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  olho: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  sino: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  ajustes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  estrela: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  frasco: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/>',
  medalha: '<circle cx="12" cy="14" r="6"/><path d="M8.5 9 6 3h4l2 4 2-4h4l-2.5 6"/><path d="m12 11.5.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z"/>'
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

/* Confirma a identidade: senha de novo (sessão nova, com horário registrado no token) e,
   se a conta tiver, o código do aplicativo. O servidor confere esse horário (até 5 minutos). */
async function reautenticar(supabase, email, senha, areaMfa, classes) {
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) throw new Error(/invalid|credenciais/i.test(error.message || '') ? 'Senha incorreta.' : 'Não foi possível confirmar a senha agora.');
  const mfa = await import('/seguranca/mfa.js?v=seg-20261203-1');
  if (await mfa.precisaSegundoFator(supabase)) {
    try { await mfa.pedirSegundoFator(areaMfa, supabase, { classes, titulo: 'Confirme com o código do aplicativo' }); }
    finally { areaMfa.replaceChildren(); }
  }
}
const campoSenha = (id, rotulo = 'Sua senha atual') => {
  const input = el('input', { id, type: 'password', autocomplete: 'current-password', required: true, maxlength: '72' });
  return { input, bloco: el('div', { class: 'pf-campo' }, el('label', { for: id, text: rotulo }), input) };
};

/* Tela mostrada quando a conta está com exclusão agendada (montada por src-app.js no lugar da área). */
export async function montarRecuperacao({ supabase, user, main, h, situacao }) {
  if (!document.querySelector('link[data-perfil-css]')) {
    document.head.append(el('link', { rel: 'stylesheet', href: `/perfil/perfil.css?v=${VERSAO}`, 'data-perfil-css': true }));
  }
  document.title = 'Conta aguardando exclusão — Diário dos BNs';
  main.dataset.diarioAuthReady = 'true';
  const dias = Number(situacao.dias_restantes);
  const { input: senha, bloco } = campoSenha('pf-rec-senha');
  const areaMfa = el('div', { class: 'pf-mfa-area' });
  const msg = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
  const botao = el('button', { type: 'submit', class: 'button button-primary', text: 'Cancelar exclusão e recuperar minha conta' });
  const sair = el('button', { type: 'button', class: 'button button-outline', text: 'Sair sem recuperar' });
  const form = el('form', { class: 'pf-rec-form', novalidate: true }, bloco, areaMfa, el('div', { class: 'pf-form-fim' }, botao, sair), msg);
  main.replaceChildren(el('div', { class: 'pf' }, el('section', { class: 'pf-cartao pf-recuperacao', 'aria-labelledby': 'pf-rec-titulo' },
    el('p', { class: 'pf-selo pf-selo-erro', text: 'Exclusão agendada' }),
    el('h1', { id: 'pf-rec-titulo', text: 'Sua conta está aguardando exclusão' }),
    el('p', {}, 'Pedido feito em ', el('strong', { text: dataHoraBR(situacao.solicitada_em) }), '. A exclusão definitiva acontece em ',
      el('strong', { text: dataHoraBR(situacao.excluir_em) }), dias > 0 ? ` (falta${dias > 1 ? 'm' : ''} ${dias} dia${dias > 1 ? 's' : ''}).` : ' (hoje).'),
    el('p', { class: 'pf-nota', text: 'Enquanto isso a conta fica suspensa: turmas, atividades, favoritos e o painel não abrem. Seus dados, sua foto e suas preferências continuam guardados e voltam todos se você desistir.' }),
    el('p', { class: 'pf-nota', text: 'Para recuperar, confirme que é você digitando a senha da conta.' }),
    form)));
  sair.addEventListener('click', async () => { sair.disabled = true; try { await supabase.auth.signOut(); } catch {} location.assign('/'); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!senha.value) { status(msg, 'Digite sua senha.', true); senha.focus(); return; }
    botao.disabled = true; status(msg, 'Confirmando sua identidade…');
    try {
      await reautenticar(supabase, user.email, senha.value, areaMfa, h.MFA_CLASSES);
      const { error } = await supabase.rpc('exclusao_cancelar');
      if (error) throw error;
      senha.value = '';
      status(msg, 'Exclusão cancelada. Sua conta foi recuperada; abrindo o perfil…');
      setTimeout(() => location.assign('/perfil/'), 1200);
    } catch (erro) {
      botao.disabled = false;
      status(msg, String(erro?.message) === 'mfa-cancelado' ? 'Verificação cancelada.' : h.mensagemSegura(erro), true);
    }
  });
  senha.focus();
}

/* Campo de lista (disciplinas): digite e tecle Enter ou vírgula; cada item vira uma etiqueta removível. */
function campoLista({ id, valores, sugestoes, rotulo, ajuda, limite = 12 }) {
  let itens = [...valores];
  const caixa = el('div', { class: 'pf-chips pf-chips-editavel' });
  const entrada = el('input', { id, list: `${id}-sug`, maxlength: '60', placeholder: 'Digite e tecle Enter', autocomplete: 'off' });
  const avisoLista = el('small', { class: 'pf-contador', 'aria-live': 'polite' });
  const bloco = el('div', { class: 'pf-campo' }, el('label', { for: id, text: rotulo }), caixa, entrada,
    el('datalist', { id: `${id}-sug` }, ...sugestoes.map((v) => el('option', { value: v }))), ajuda ? el('small', { text: ajuda }) : null, avisoLista);
  const avisar = () => bloco.dispatchEvent(new Event('input', { bubbles: true }));
  const desenhar = () => {
    caixa.replaceChildren(...itens.map((v, i) => el('span', { class: 'pf-chip' }, v,
      el('button', { type: 'button', class: 'pf-chip-x', 'aria-label': `Remover ${v}`, text: '×', onclick: () => { itens.splice(i, 1); desenhar(); avisar(); entrada.focus(); } }))));
    avisoLista.textContent = `${itens.length}/${limite}`;
  };
  const adicionar = () => {
    const v = entrada.value.replace(/[<>,]/g, ' ').replace(/\s+/g, ' ').trim();
    entrada.value = '';
    if (v.length < 2 || itens.length >= limite || itens.some((x) => x.toLocaleLowerCase('pt-BR') === v.toLocaleLowerCase('pt-BR'))) return;
    itens.push(v.slice(0, 60)); desenhar(); avisar();
  };
  entrada.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); adicionar(); } else if (e.key === 'Backspace' && !entrada.value && itens.length) { itens.pop(); desenhar(); avisar(); } });
  entrada.addEventListener('change', () => { if (sugestoes.includes(entrada.value)) adicionar(); });
  desenhar();
  return { bloco, ler: () => [...itens], definir: (v) => { itens = [...v]; desenhar(); } };
}

/* ------------------------------------------------------------ montagem */
export async function montarPerfil(ctx) {
  const { supabase, user, role, main, h } = ctx;
  if (!document.querySelector('link[data-perfil-css]')) {
    document.head.append(el('link', { rel: 'stylesheet', href: `/perfil/perfil.css?v=${VERSAO}`, 'data-perfil-css': true }));
  }
  // meu_perfil() devolve a linha inteira (inclui termos, privacidade e preferências, que não são legíveis direto)
  let perfil = null;
  try { const r = await supabase.rpc('meu_perfil'); if (!r.error && r.data) perfil = r.data; } catch { /* função indisponível */ }
  if (!perfil) {
    const { data, error } = await supabase.from('profiles')
      .select('display_name,bio,avatar_path,age_range,education_level,education_detail,teacher_degree_level,teacher_degree_program,teacher_institution,created_at')
      .eq('id', user.id).single();
    if (error) throw error;
    perfil = data;
  }
  const recursosNovos = 'privacy' in perfil;
  perfil.privacy = { ...PRIVACIDADE_PADRAO, ...(perfil.privacy || {}) };
  perfil.notification_prefs = { ...NOTIFICACOES_PADRAO, ...(perfil.notification_prefs || {}) };
  perfil.teacher_subjects = Array.isArray(perfil.teacher_subjects) ? perfil.teacher_subjects : [];
  perfil.interest_subjects = Array.isArray(perfil.interest_subjects) ? perfil.interest_subjects : [];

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

  /* ---------- menu lateral e seções */
  const lista = el('nav', { class: 'pf-nav', 'aria-label': 'Seções do perfil' });
  const paineis = {};
  for (const [id, nome, icone] of ABAS) {
    lista.append(el('a', { href: `#${id}`, class: 'pf-nav-item', id: `pf-aba-${id}`, 'data-aba': id }, svg(icone), el('span', { text: nome })));
    paineis[id] = el('section', { class: 'pf-painel', id: `pf-painel-${id}`, 'aria-labelledby': `pf-titulo-${id}`, tabindex: '-1', hidden: true },
      el('h2', { class: 'pf-painel-titulo', id: `pf-titulo-${id}`, text: nome }));
  }
  raiz.append(capa, el('div', { class: 'pf-layout' }, lista, el('div', { class: 'pf-paineis' }, ...Object.values(paineis))));

  const carregarAba = {};
  const abrirAba = (id, foco = false) => {
    if (!paineis[id]) id = 'geral';
    lista.querySelectorAll('.pf-nav-item').forEach((b) => { if (b.dataset.aba === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    for (const [k, p] of Object.entries(paineis)) p.hidden = k !== id;
    if (location.hash !== `#${id}`) history.replaceState(null, '', `${location.pathname}${location.search}#${id}`);
    if (carregarAba[id]) { const f = carregarAba[id]; delete carregarAba[id]; f(); }
    if (foco) paineis[id].focus({ preventScroll: true });
    if (paineis[id].getBoundingClientRect().top < 0) paineis[id].scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  lista.addEventListener('click', (e) => { const b = e.target.closest('.pf-nav-item'); if (b) { e.preventDefault(); abrirAba(b.dataset.aba, true); b.scrollIntoView({ block: 'nearest', inline: 'center' }); } });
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
    el('div', { class: 'pf-completo-topo' }, el('h3', { text: 'Seu perfil' }), medidorTxt), medidor, dicas);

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
  const vLabs = statCard('frasco', 'Laboratórios usados');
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
      return erro ? null : count;
    } catch { no.textContent = '—'; return null; }
  };
  const totais = Promise.all([
    contar(vTurmas, papel === 'professor' || papel === 'admin' ? 'teacher_classrooms' : 'student_classrooms', (q) => q.eq('user_id', user.id)),
    contar(vAtiv, 'activity_submissions', (q) => q.eq('student_id', user.id)),
    contar(vFav, 'favorites', (q) => q.eq('user_id', user.id)),
    contar(vAulas, 'lesson_progress', (q) => q.eq('user_id', user.id).not('completed_at', 'is', null))
  ]);

  /* laboratórios: registrados pela navegação quando a pessoa abre um laboratório logada */
  /* laboratórios: uso registrado pela navegação + favoritos da conta */
  const listaLabs = el('ul', { class: 'pf-labs', role: 'list' }, el('li', { class: 'pf-vazio', text: 'Carregando…' }));
  const listaFavs = el('ul', { class: 'pf-labs', role: 'list' });
  const escolhaFav = el('select', { id: 'pf-fav-escolha' });
  const botaoFav = el('button', { type: 'button', class: 'button button-outline pf-botao-p', text: 'Adicionar' });
  const statusFav = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
  let paginasSite = {};
  const nomeLab = (k) => paginasSite[k]?.tituloLongo || paginasSite[k]?.titulo || k;
  const urlLab = (k) => paginasSite[k]?.url || null;
  const favoritos = new Set();
  let usoLista = [];
  const estrela = (lab) => {
    const ativo = favoritos.has(lab);
    const b = el('button', { type: 'button', class: `pf-estrela${ativo ? ' is-ativa' : ''}`, 'aria-pressed': String(ativo), 'aria-label': `${ativo ? 'Tirar dos' : 'Colocar nos'} favoritos: ${nomeLab(lab)}` }, svg('estrela'));
    b.addEventListener('click', () => alternarFavorito(lab, b));
    return b;
  };
  const linhaLab = (lab, detalhe) => el('li', {}, el(urlLab(lab) ? 'a' : 'span', urlLab(lab) ? { href: urlLab(lab), class: 'pf-lab-link' } : { class: 'pf-lab-link' },
    el('span', { class: 'pf-rec-titulo', text: nomeLab(lab) }), detalhe ? el('small', { text: detalhe }) : null), estrela(lab));
  function desenharLabs() {
    listaLabs.replaceChildren(...usoLista.slice(0, 12).map((x) => linhaLab(x.lab, `${x.visits} visita${x.visits > 1 ? 's' : ''} · última em ${dataBR(x.last_at, { day: '2-digit', month: 'short' })}`)));
    if (!usoLista.length) listaLabs.append(el('li', { class: 'pf-vazio', text: 'Abra um laboratório com a conta conectada e ele aparece aqui.' }));
    listaFavs.replaceChildren(...[...favoritos].map((lab) => linhaLab(lab, null)));
    if (!favoritos.size) listaFavs.append(el('li', { class: 'pf-vazio', text: 'Marque a estrela de um laboratório para guardá-lo aqui.' }));
    escolhaFav.replaceChildren(el('option', { value: '', text: 'Escolha um laboratório' }),
      ...Object.entries(paginasSite).filter(([k, p]) => p.secao === 'laboratorios' && p.pai && !['laboratorios', 'lab-fisica', 'lab-quimica'].includes(k) && !favoritos.has(k))
        .map(([k, p]) => el('option', { value: k, text: p.tituloLongo || p.titulo })));
  }
  async function alternarFavorito(lab, botao) {
    if (botao) botao.disabled = true;
    const tirar = favoritos.has(lab);
    const { error: erro } = tirar
      ? await supabase.from('lab_favorites').delete().eq('user_id', user.id).eq('lab', lab)
      : await supabase.from('lab_favorites').insert({ user_id: user.id, lab });
    if (erro) { status(statusFav, h.mensagemSegura(erro), true); if (botao) botao.disabled = false; return; }
    if (tirar) favoritos.delete(lab); else favoritos.add(lab);
    status(statusFav, tirar ? `${nomeLab(lab)} saiu dos favoritos.` : `${nomeLab(lab)} entrou nos favoritos.`);
    desenharLabs();
  }
  botaoFav.addEventListener('click', () => { if (escolhaFav.value) alternarFavorito(escolhaFav.value, botaoFav).then(() => { botaoFav.disabled = false; }); });
  const usoLabs = (async () => {
    try { paginasSite = (await import('/navegacao/mapa-do-site.js?v=nav-20261211-1')).PAGINAS || {}; } catch { /* sem nomes */ }
    try {
      const [uso, favs] = await Promise.all([
        supabase.from('lab_usage').select('lab,first_at,last_at,visits').eq('user_id', user.id).order('last_at', { ascending: false }),
        supabase.from('lab_favorites').select('lab').eq('user_id', user.id).order('created_at')]);
      if (uso.error) throw uso.error;
      usoLista = uso.data || [];
      (favs.data || []).forEach((x) => favoritos.add(x.lab));
      vLabs.textContent = String(usoLista.length);
      desenharLabs();
      return usoLista;
    } catch {
      vLabs.textContent = '—';
      listaLabs.replaceChildren(el('li', { class: 'pf-vazio', text: 'O registro de laboratórios não está disponível agora.' }));
      return null;
    }
  })();

  /* tempo de uso: minutos por dia com a página aberta (contados pelo servidor, um por minuto no máximo) */
  const resumoTempo = el('p', { class: 'pf-tempo-total', text: '…' });
  const barrasTempo = el('div', { class: 'pf-barras', role: 'img', 'aria-label': 'Minutos de uso nos últimos 14 dias' });
  const tabelaTempo = el('table', { class: 'pf-sr' });
  const fmtTempo = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`);
  const tempoUso = (async () => {
    const desde = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);
    const { data, error: erro } = await supabase.from('usage_days').select('day,minutes').eq('user_id', user.id).gte('day', desde).order('day');
    if (erro) { resumoTempo.textContent = 'O registro de tempo não está disponível agora.'; return null; }
    const porDia = new Map((data || []).map((x) => [x.day, x.minutes]));
    const total = [...porDia.values()].reduce((a, b) => a + b, 0);
    const dias = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() - (13 - i) * 864e5); const k = d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }); return [k, porDia.get(k) || 0]; });
    const max = Math.max(30, ...dias.map((d) => d[1]));
    resumoTempo.replaceChildren(el('strong', { text: fmtTempo(total) }), ` nos últimos 30 dias · ${porDia.size} dia${porDia.size === 1 ? '' : 's'} com uso`);
    barrasTempo.replaceChildren(...dias.map(([k, m]) => el('div', { class: 'pf-barra-dia', title: `${dataBR(k + 'T12:00:00', { day: '2-digit', month: 'short' })}: ${fmtTempo(m)}` },
      el('span', { class: 'pf-barra-valor', style: `height:${Math.max(m ? 4 : 0, Math.round((m / max) * 100))}%` }), el('small', { text: k.slice(8) }))));
    tabelaTempo.replaceChildren(el('caption', { text: 'Minutos por dia' }), ...dias.map(([k, m]) => el('tr', {}, el('td', { text: k }), el('td', { text: String(m) }))));
    return total;
  })();


  /* conquistas: calculadas só com números reais da conta */
  const listaConq = el('ul', { class: 'pf-conquistas', role: 'list' });
  Promise.all([totais, usoLabs]).then(([[turmas, ativ, fav, aulas], labs]) => {
    const nLabs = labs ? labs.length : null;
    const regras = [
      ['Primeiro laboratório', 'Abriu um laboratório com a conta.', nLabs, 1],
      ['Explorador', 'Usou 5 laboratórios diferentes.', nLabs, 5],
      ['Cientista de bancada', 'Usou 10 laboratórios diferentes.', nLabs, 10],
      ['Primeira aula', 'Concluiu uma aula.', aulas, 1],
      ['Colecionador', 'Guardou 5 animações favoritas.', fav, 5]
    ];
    if (papel === 'aluno') regras.push(['Primeira atividade', 'Enviou uma atividade.', ativ, 1], ['Em turma', 'Entrou em uma turma.', turmas, 1]);
    if (papel === 'professor') regras.push(['Primeira turma', 'Leciona em uma turma.', turmas, 1]);
    listaConq.replaceChildren(...regras.filter((r) => r[2] !== null).map(([t, d, v, meta]) => {
      const ok = v >= meta;
      return el('li', { class: ok ? 'is-ok' : '' }, el('span', { class: 'pf-conq-ic' }, svg('medalha')),
        el('div', {}, el('strong', { text: t }), el('small', { text: ok ? d : `${d} (${Math.min(v, meta)}/${meta})` })));
    }));
  });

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
      el('article', { class: 'pf-cartao pf-sobre' }, el('h3', { text: 'Sobre você' }), el('p', { class: 'pf-bio', text: perfil.bio || 'Você ainda não escreveu uma apresentação.' }), el('button', { type: 'button', class: 'pf-link', text: 'Editar dados pessoais', onclick: () => abrirAba('dados', true) }))
    ),
    el('h3', { class: 'pf-subtitulo', text: 'Sua atividade' }),
    stats,
    el('p', { class: 'pf-nota', text: 'Questões e páginas visitadas ficam guardadas só neste navegador; turmas, atividades, favoritos, aulas e laboratórios vêm da sua conta.' }),
    el('div', { class: 'pf-grade' },
      el('article', { class: 'pf-cartao' }, el('h3', {}, svg('relogio'), 'Seu tempo na plataforma'), resumoTempo, barrasTempo, tabelaTempo,
        el('p', { class: 'pf-nota', text: 'Conta um minuto por vez enquanto uma página do site fica aberta e visível com a conta conectada. O registro começou em 08/12/2026.' })),
      el('article', { class: 'pf-cartao' }, el('h3', {}, svg('medalha'), 'Conquistas'), listaConq)
    ),
    el('div', { class: 'pf-grade' },
      el('article', { class: 'pf-cartao' }, el('h3', { text: 'Visitados recentemente' }), listaRecentes),
      el('article', { class: 'pf-cartao' }, el('h3', { text: 'Atalhos' }), atalhos)
    )
  );

  /* ---------- Atividade e progresso */
  const caixaProgresso = el('div', { class: 'pf-progresso' }, el('p', { class: 'pf-vazio', text: 'Carregando…' }));
  const listaHistorico = el('ul', { class: 'pf-historico', role: 'list' }, el('li', { class: 'pf-vazio', text: 'Carregando…' }));
  const interessesResumo = el('div', { class: 'pf-chips' });
  const desenharInteresses = () => {
    interessesResumo.replaceChildren(...(perfil.interest_subjects.length ? perfil.interest_subjects.map((x) => el('span', { class: 'pf-chip', text: x }))
      : [el('span', { class: 'pf-nota', text: 'Nenhuma disciplina escolhida ainda.' })]));
  };
  desenharInteresses();
  paineis.atividade.append(
    el('div', { class: 'pf-grade' },
      el('article', { class: 'pf-cartao' }, el('h3', {}, svg('frasco'), 'Laboratórios que você usou'), listaLabs),
      el('article', { class: 'pf-cartao' }, el('h3', {}, svg('estrela'), 'Laboratórios favoritos'), listaFavs,
        el('div', { class: 'pf-linha-form' }, el('label', { for: 'pf-fav-escolha', class: 'pf-sr', text: 'Laboratório para favoritar' }), escolhaFav, botaoFav), statusFav)),
    el('div', { class: 'pf-grade' },
      el('article', { class: 'pf-cartao' }, el('h3', {}, svg('aulas'), 'Progresso nos cursos'), caixaProgresso),
      el('article', { class: 'pf-cartao' }, el('h3', {}, svg('relogio'), 'Histórico recente'), listaHistorico)),
    el('article', { class: 'pf-cartao' }, el('h3', {}, 'Disciplinas de interesse'), interessesResumo,
      el('button', { type: 'button', class: 'pf-link', text: 'Escolher disciplinas', onclick: () => { abrirAba('dados'); document.getElementById('pf-interesses-campo')?.focus(); } })));
  carregarAba.atividade = async () => {
    try {
      const [cursos, feitas, envios] = await Promise.all([
        supabase.from('courses').select('id,title,lessons(id,title)').eq('is_published', true).order('title'),
        supabase.from('lesson_progress').select('lesson_id,completed_at,updated_at').eq('user_id', user.id),
        papel === 'aluno' ? supabase.from('activity_submissions').select('activity_id,submitted_at').eq('student_id', user.id).order('submitted_at', { ascending: false }).limit(10) : { data: [] }
      ]);
      const concluidas = new Map((feitas.data || []).filter((x) => x.completed_at).map((x) => [x.lesson_id, x.completed_at]));
      const comAulas = (cursos.data || []).filter((c) => (c.lessons || []).length);
      const iniciados = comAulas.filter((c) => c.lessons.some((l) => concluidas.has(l.id)));
      caixaProgresso.replaceChildren(...(iniciados.length ? iniciados.map((c) => {
        const feitasCurso = c.lessons.filter((l) => concluidas.has(l.id)).length;
        const pct = Math.round(feitasCurso / c.lessons.length * 100);
        return el('div', { class: 'pf-curso' }, el('div', { class: 'pf-curso-topo' }, el('strong', { text: c.title }), el('span', { text: `${feitasCurso} de ${c.lessons.length} aulas` })),
          el('div', { class: 'pf-medidor', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct), 'aria-label': `Progresso em ${c.title}` }, el('span', { style: `width:${pct}%` })));
      }) : [el('p', { class: 'pf-vazio', text: comAulas.length ? 'Conclua uma aula de algum curso e o progresso aparece aqui.' : 'Ainda não há cursos publicados com aulas.' })]));
      const aulaNome = new Map(comAulas.flatMap((c) => c.lessons.map((l) => [l.id, `${l.title} (${c.title})`])));
      const idsAtiv = [...new Set((envios.data || []).map((x) => x.activity_id))];
      const nomesAtiv = new Map();
      if (idsAtiv.length) { const { data } = await supabase.from('activities').select('id,title').in('id', idsAtiv); (data || []).forEach((a) => nomesAtiv.set(a.id, a.title)); }
      await usoLabs;
      const eventos = [
        ...usoLista.map((x) => ({ quando: x.last_at, texto: `Abriu ${nomeLab(x.lab)}`, tipo: 'Laboratório' })),
        ...[...concluidas].map(([id, quando]) => ({ quando, texto: `Concluiu ${aulaNome.get(id) || 'uma aula'}`, tipo: 'Aula' })),
        ...(envios.data || []).map((x) => ({ quando: x.submitted_at, texto: `Enviou ${nomesAtiv.get(x.activity_id) || 'uma atividade'}`, tipo: 'Atividade' }))
      ].filter((x) => x.quando).sort((a, b) => String(b.quando).localeCompare(String(a.quando))).slice(0, 12);
      listaHistorico.replaceChildren(...(eventos.length ? eventos.map((x) => el('li', {}, el('span', { class: 'pf-hist-tipo', text: x.tipo }), el('div', {}, el('strong', { text: x.texto }), el('small', { text: dataHoraBR(x.quando) }))))
        : [el('li', { class: 'pf-vazio', text: 'Suas aulas, atividades e laboratórios aparecem aqui.' })]));
    } catch (erro) { caixaProgresso.replaceChildren(el('p', { class: 'pf-vazio', text: h.mensagemSegura(erro) })); }
  };

  /* ---------- Turmas e pessoas */
  carregarAba.turmas = async () => {
    const corpo = el('div', { class: 'pf-turmas' }, el('p', { class: 'pf-vazio', text: 'Carregando…' }));
    paineis.turmas.append(
      el('p', { class: 'pf-nota', text: papel === 'aluno' ? 'Professores das suas turmas e colegas que aceitaram aparecer. Cada pessoa decide o que mostra no próprio perfil.' : 'Alunos e professores das turmas em que você leciona. Cada pessoa decide o que mostra no próprio perfil.' }),
      corpo);
    const { data, error: erro } = await supabase.rpc('turma_pessoas');
    if (erro) { corpo.replaceChildren(el('p', { class: 'pf-vazio', text: 'A lista de turmas não está disponível agora.' })); return; }
    const grupos = new Map();
    (data || []).forEach((x) => { if (!grupos.has(x.turma_id)) grupos.set(x.turma_id, { nome: x.turma, pessoas: [] }); grupos.get(x.turma_id).pessoas.push(x); });
    corpo.replaceChildren(...(grupos.size ? [...grupos.values()].map((g) => el('article', { class: 'pf-cartao' },
      el('h3', {}, svg('turmas'), g.nome, el('span', { class: 'pf-selo', text: `${g.pessoas.length} pessoa${g.pessoas.length > 1 ? 's' : ''}` })),
      el('ul', { class: 'pf-pessoas', role: 'list' }, ...g.pessoas.map((x) => el('li', {}, el('span', { class: 'pf-mini-avatar', 'aria-hidden': 'true', text: inicialDe(x.nome) }),
        el('div', {}, el('strong', { text: x.nome }), el('small', { text: x.papel === 'professor' ? 'Professor' : 'Aluno' })),
        el('button', { type: 'button', class: 'button button-outline pf-botao-p', text: 'Ver perfil', 'aria-label': `Ver perfil de ${x.nome}`, onclick: () => verPerfil(x.pessoa_id) }))))))
      : [el('p', { class: 'pf-vazio', text: papel === 'aluno' ? 'Você ainda não está em uma turma, ou ninguém da turma liberou o perfil.' : 'Nenhuma turma vinculada à sua conta.' })]));
    if (papel === 'professor') {
      const { data: ativs } = await supabase.from('activities').select('id,title,approval_status,is_published,created_at').eq('created_by', user.id).order('created_at', { ascending: false }).limit(20);
      const ROT = { draft: 'Rascunho', pending: 'Aguardando aprovação', approved: 'Aprovada', changes_requested: 'Ajustes pedidos', rejected: 'Recusada' };
      paineis.turmas.append(el('article', { class: 'pf-cartao' }, el('h3', {}, svg('atividades'), 'Atividades que você criou'),
        el('ul', { class: 'pf-historico', role: 'list' }, ...((ativs || []).length ? ativs.map((a) => el('li', {}, el('span', { class: 'pf-hist-tipo', text: a.is_published ? 'Publicada' : ROT[a.approval_status] || a.approval_status }), el('div', {}, el('strong', { text: a.title }), el('small', { text: dataBR(a.created_at) }))))
          : [el('li', { class: 'pf-vazio', text: 'Nenhuma atividade criada ainda.' })])),
        el('a', { class: 'button button-outline pf-botao-p', href: '/professor/', text: 'Gerenciar turmas, materiais e atividades' })));
    }
  };

  /* Cartão de perfil como outra pessoa vê (o banco aplica a privacidade de quem é visto) */
  async function verPerfil(id, comoOutros = false) {
    const corpo = el('div', { class: 'pf-cartao-pessoa' }, el('p', { class: 'pf-nota', text: 'Carregando…' }));
    const fechar = el('button', { type: 'button', class: 'button button-outline pf-botao-p', text: 'Fechar' });
    const dlg = el('dialog', { class: 'pf-dialogo', 'aria-label': comoOutros ? 'Seu perfil visto por outras pessoas' : 'Perfil' }, el('div', { class: 'pf-dialogo-corpo' }, corpo, el('div', { class: 'pf-form-fim' }, fechar)));
    fechar.addEventListener('click', () => dlg.close()); dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg); dlg.showModal();
    const { data: p, error: erro } = await supabase.rpc('perfil_visivel', { p_user: id, p_como_outros: comoOutros });
    if (erro || !p) { corpo.replaceChildren(el('p', { class: 'pf-vazio', text: 'Este perfil não está disponível para você.' })); return; }
    const c = p.conquistas;
    corpo.replaceChildren(...[
      comoOutros ? el('p', { class: 'pf-aviso', text: 'Prévia: é assim que professores e colegas veem o seu perfil.' }) : null,
      el('div', { class: 'pf-pessoa-topo' }, avatarNo(h.validAvatarData(p.foto) ? p.foto : '', p.nome, '', 'pf-avatar pf-avatar-m'),
        el('div', {}, el('h3', { text: p.nome || 'Sem nome' }), el('p', { class: 'pf-meta', text: [p.usuario ? `@${p.usuario}` : '', ROTULO[p.papel] || '', p.membro_desde ? `desde ${dataBR(p.membro_desde, { month: 'long', year: 'numeric', timeZone: 'UTC' })}` : ''].filter(Boolean).join(' · ') }))),
      p.bio ? el('p', { text: p.bio }) : null,
      p.instituicao || p.etapa ? el('p', { class: 'pf-nota', text: [p.instituicao, p.etapa].filter(Boolean).join(' · ') }) : null,
      (p.disciplinas || []).length ? el('div', {}, el('strong', { text: 'Disciplinas que ensina' }), el('div', { class: 'pf-chips' }, ...p.disciplinas.map((x) => el('span', { class: 'pf-chip', text: x })))) : null,
      (p.interesses || []).length ? el('div', {}, el('strong', { text: 'Interesses' }), el('div', { class: 'pf-chips' }, ...p.interesses.map((x) => el('span', { class: 'pf-chip', text: x })))) : null,
      c ? el('p', { class: 'pf-nota', text: `${c.laboratorios} laboratório(s) usados · ${c.aulas} aula(s) concluídas · ${c.envios} atividade(s) enviadas` }) : null,
      (p.laboratorios || []).length ? el('div', {}, el('strong', { text: 'Laboratórios mais usados' }), el('div', { class: 'pf-chips' }, ...p.laboratorios.map((x) => el('span', { class: 'pf-chip', text: nomeLab(x) })))) : null].filter(Boolean));
  }

  /* ---------- Dados pessoais */
  const opt = (lista, sel) => [el('option', { value: '', text: 'Selecione' }), ...lista.map((v) => el('option', { value: v, selected: v === sel, text: v }))];
  const campo = (rotuloTxt, controle, ajuda) => el('div', { class: 'pf-campo' }, el('label', { for: controle.id, text: rotuloTxt }), controle, ajuda ? el('small', { text: ajuda }) : null);
  const fNome = el('input', { id: 'pf-nome', maxlength: '100', required: true, autocomplete: 'name' }); fNome.value = estado.nome;
  const fBio = el('textarea', { id: 'pf-bio', maxlength: '500', rows: '4' }); fBio.value = perfil.bio || '';
  const contador = el('small', { class: 'pf-contador', 'aria-live': 'polite' });
  const campos = [campo('Nome completo ou de exibição', fNome, 'É assim que professores e colegas veem você.')];
  const fUsuario = el('input', { id: 'pf-usuario', maxlength: '30', autocomplete: 'username', spellcheck: 'false', autocapitalize: 'off', pattern: '[a-z0-9_.]{3,30}' }); fUsuario.value = perfil.username || '';
  const statusUsuario = el('small', { class: 'pf-usuario-status', 'aria-live': 'polite' });
  let timerUsuario = 0;
  fUsuario.addEventListener('input', () => {
    fUsuario.value = fUsuario.value.toLowerCase().replace(/[^a-z0-9_.]/g, '');
    clearTimeout(timerUsuario);
    const v = fUsuario.value;
    if (!v || v === (perfil.username || '')) { statusUsuario.textContent = ''; statusUsuario.dataset.state = ''; return; }
    if (v.length < 3) { statusUsuario.textContent = 'Use de 3 a 30 caracteres: letras minúsculas, números, ponto ou sublinhado.'; statusUsuario.dataset.state = 'error'; return; }
    statusUsuario.textContent = 'Conferindo…'; statusUsuario.dataset.state = '';
    timerUsuario = setTimeout(async () => {
      const { data: livre, error: erro } = await supabase.rpc('nome_usuario_livre', { p_username: v });
      if (fUsuario.value !== v) return;
      statusUsuario.textContent = erro ? '' : livre ? `@${v} está disponível.` : `@${v} já está em uso.`;
      statusUsuario.dataset.state = erro ? '' : livre ? 'ok' : 'error';
    }, 400);
  });
  if (recursosNovos) campos.push(el('div', { class: 'pf-campo' }, el('label', { for: 'pf-usuario', text: 'Nome de usuário' }), el('div', { class: 'pf-prefixo' }, el('span', { text: '@', 'aria-hidden': 'true' }), fUsuario), statusUsuario));
  let fInstAluno = null, listaDisc = null, listaInt = null;
  let fIdade = null, fEtapa = null, fSerie = null, fTit = null, fCurso = null, fInst = null;
  if (papel !== 'escola') { fIdade = el('select', { id: 'pf-idade', required: true }, ...opt(FAIXAS, perfil.age_range)); campos.push(campo('Faixa etária', fIdade)); }
  if (papel === 'aluno') {
    fEtapa = el('select', { id: 'pf-etapa' }, ...opt(h.educationStages, perfil.education_level));
    fSerie = el('input', { id: 'pf-serie', maxlength: '100', placeholder: 'Ex.: 2º ano' }); fSerie.value = perfil.education_detail || '';
    campos.push(campo('Etapa de ensino', fEtapa), campo('Ano, série ou período', fSerie));
    if (recursosNovos) { fInstAluno = el('input', { id: 'pf-escola', maxlength: '160', autocomplete: 'organization' }); fInstAluno.value = perfil.institution || ''; campos.push(campo('Instituição de ensino', fInstAluno, 'Escola, colégio ou faculdade em que você estuda.')); }
  }
  if (papel === 'professor') {
    fTit = el('select', { id: 'pf-titulacao' }, ...opt(h.degreeLevels, perfil.teacher_degree_level));
    fCurso = el('input', { id: 'pf-curso', maxlength: '160', list: 'pf-cursos' }); fCurso.value = perfil.teacher_degree_program || '';
    fInst = el('input', { id: 'pf-instituicao', maxlength: '160' }); fInst.value = perfil.teacher_institution || '';
    campos.push(campo('Titulação ou etapa da formação', fTit), campo('Curso / área de formação', fCurso), el('datalist', { id: 'pf-cursos' }, ...h.higherEducationCourses.map((c) => el('option', { value: c }))), campo('Faculdade ou instituição', fInst));
    if (recursosNovos) { listaDisc = campoLista({ id: 'pf-disciplinas', valores: perfil.teacher_subjects, sugestoes: SUGESTOES_DISCIPLINAS, rotulo: 'Disciplinas que você ensina', ajuda: 'Aparece no seu perfil para os alunos das suas turmas.' }); campos.push(listaDisc.bloco); }
  }
  if (recursosNovos && papel !== 'escola') listaInt = campoLista({ id: 'pf-interesses-campo', valores: perfil.interest_subjects, sugestoes: SUGESTOES_DISCIPLINAS, rotulo: 'Disciplinas de interesse', ajuda: 'Ajuda a organizar o que você mais estuda.' });
  const emailCampo = el('input', { id: 'pf-email', readonly: true }); emailCampo.value = user.email || '';
  const statusForm = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
  const novoEmail = el('input', { id: 'pf-novo-email', type: 'email', autocomplete: 'email', maxlength: '254', inputmode: 'email' });
  const statusEmail = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
  const botaoEmail = el('button', { type: 'button', class: 'button button-outline', text: 'Trocar e-mail' });
  novoEmail.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); botaoEmail.click(); } });
  botaoEmail.addEventListener('click', async () => {
    const novo = novoEmail.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(novo)) { status(statusEmail, 'Digite um e-mail válido.', true); novoEmail.focus(); return; }
    if (novo === String(user.email || '').toLowerCase()) { status(statusEmail, 'Esse já é o e-mail da conta.', true); return; }
    botaoEmail.disabled = true; status(statusEmail, 'Enviando o link de confirmação…');
    const { error: erro } = await supabase.auth.updateUser({ email: novo }, { emailRedirectTo: `${location.origin}/auth-callback/` });
    if (erro) { botaoEmail.disabled = false; status(statusEmail, h.mensagemSegura(erro), true); return; }
    novoEmail.value = '';
    status(statusEmail, `Link enviado para ${novo}. Confira também o spam. Até você confirmar, a conta continua com o e-mail atual.`);
    setTimeout(() => { botaoEmail.disabled = false; }, 60000);
  });
  const barra = el('div', { class: 'pf-barra', hidden: true }, el('span', { text: 'Você tem alterações não salvas.' }),
    el('button', { type: 'button', class: 'button button-outline', text: 'Descartar', onclick: () => preencher() }),
    el('button', { type: 'submit', class: 'button button-primary', text: 'Salvar perfil' }));
  const form = el('form', { class: 'pf-form', novalidate: true },
    el('div', { class: 'pf-cartao' }, el('h3', { text: 'Identificação' }), el('div', { class: 'pf-campos' }, ...campos)),
    el('div', { class: 'pf-cartao' }, el('h3', { text: 'Apresentação' }), el('div', { class: 'pf-campo' }, el('label', { for: 'pf-bio', text: 'Sobre você' }), fBio, contador), listaInt ? listaInt.bloco : null,
      recursosNovos ? el('button', { type: 'button', class: 'pf-link', text: 'Ver como os outros veem meu perfil', onclick: () => verPerfil(user.id, true) }) : null),
    el('div', { class: 'pf-cartao' }, el('h3', { text: 'E-mail da conta' }), campo('E-mail atual', emailCampo, 'Usado para entrar e para recuperar a senha.'),
      campo('Novo e-mail', novoEmail, 'Enviamos um link de confirmação; a troca só vale depois que você clicar nele.'),
      el('div', { class: 'pf-form-fim' }, botaoEmail), statusEmail),
    el('div', { class: 'pf-form-fim' }, el('button', { type: 'submit', class: 'button button-primary', text: 'Salvar perfil' }), statusForm),
    barra
  );
  paineis.dados.append(form);

  const valores = () => {
    const v = { display_name: fNome.value.trim(), bio: fBio.value.trim() };
    if (fIdade) v.age_range = fIdade.value;
    if (fEtapa) { v.education_level = fEtapa.value; v.education_detail = fSerie.value.trim(); }
    if (fTit) { v.teacher_degree_level = fTit.value; v.teacher_degree_program = fCurso.value.trim(); v.teacher_institution = fInst.value.trim(); }
    if (recursosNovos) v.username = fUsuario.value.trim() || null;
    if (fInstAluno) v.institution = fInstAluno.value.trim() || null;
    if (listaDisc) v.teacher_subjects = listaDisc.ler();
    if (listaInt) v.interest_subjects = listaInt.ler();
    return v;
  };
  let salvo = null;
  const preencher = () => {
    fNome.value = perfil.display_name || ''; fBio.value = perfil.bio || '';
    if (fIdade) fIdade.value = perfil.age_range || '';
    if (fEtapa) { fEtapa.value = perfil.education_level || ''; fSerie.value = perfil.education_detail || ''; }
    if (fTit) { fTit.value = perfil.teacher_degree_level || ''; fCurso.value = perfil.teacher_degree_program || ''; fInst.value = perfil.teacher_institution || ''; }
    fUsuario.value = perfil.username || ''; statusUsuario.textContent = '';
    if (fInstAluno) fInstAluno.value = perfil.institution || '';
    if (listaDisc) listaDisc.definir(perfil.teacher_subjects);
    if (listaInt) listaInt.definir(perfil.interest_subjects);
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
    if (v.username && !/^[a-z0-9_.]{3,30}$/.test(v.username)) { status(statusForm, 'O nome de usuário precisa ter de 3 a 30 caracteres: letras minúsculas, números, ponto ou sublinhado.', true); fUsuario.focus(); return; }
    form.querySelectorAll('[type=submit]').forEach((b) => { b.disabled = true; });
    status(statusForm, 'Salvando…');
    const { error: erro } = await supabase.from('profiles').update(v).eq('id', user.id);
    form.querySelectorAll('[type=submit]').forEach((b) => { b.disabled = false; });
    if (erro) { status(statusForm, erro.code === '23505' ? 'Esse nome de usuário já está em uso. Escolha outro.' : `Não foi possível salvar: ${h.mensagemSegura(erro)}`, true); return; }
    Object.assign(perfil, v);
    if (v.interest_subjects) desenharInteresses();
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
    el('h3', { text: 'Trocar senha' }),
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
  const listaSessoes = el('ul', { class: 'pf-sessoes', role: 'list' }, el('li', { class: 'pf-vazio', text: 'Carregando…' }));
  const descreverNavegador = (ua) => {
    const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
    const so = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
    return so ? `${nav} no ${so}` : nav;
  };
  async function carregarSessoes() {
    const { data, error: erro } = await supabase.rpc('minhas_sessoes');
    if (erro) { listaSessoes.replaceChildren(el('li', { class: 'pf-vazio', text: 'A lista de aparelhos não está disponível agora.' })); return; }
    listaSessoes.replaceChildren(...(data || []).map((x) => {
      const fim = x.atual ? el('span', { class: 'pf-selo pf-selo-ok', text: 'Este aparelho' }) : el('button', { type: 'button', class: 'pf-link', text: 'Encerrar' });
      if (!x.atual) fim.addEventListener('click', async () => {
        fim.disabled = true;
        const { error: e2 } = await supabase.rpc('encerrar_minha_sessao', { p_id: x.id });
        if (e2) { fim.disabled = false; status(statusGlobal, h.mensagemSegura(e2), true); return; }
        status(statusGlobal, 'Sessão encerrada. Aquele aparelho vai pedir login de novo em até 1 hora.');
        void carregarSessoes();
      });
      return el('li', {}, el('div', {}, el('strong', { text: descreverNavegador(x.navegador || '') }),
        el('small', { text: [`entrou em ${dataHoraBR(x.criada_em)}`, `último uso ${dataHoraBR(x.ultimo_uso)}`, x.ip ? `IP ${x.ip}` : ''].filter(Boolean).join(' · ') })), fim);
    }));
    if (!listaSessoes.children.length) listaSessoes.append(el('li', { class: 'pf-vazio', text: 'Nenhuma sessão encontrada.' }));
  }
  const botaoOutras = el('button', { type: 'button', class: 'button button-outline', text: 'Encerrar as outras sessões' });
  botaoOutras.addEventListener('click', async () => {
    botaoOutras.disabled = true;
    const { error: erro } = await supabase.auth.signOut({ scope: 'others' });
    botaoOutras.disabled = false;
    if (erro) { status(statusGlobal, h.mensagemSegura(erro), true); return; }
    status(statusGlobal, 'Pronto: só este aparelho continua conectado.');
    void carregarSessoes();
  });
  const listaAdmin = el('ul', { class: 'pf-sessoes', role: 'list' });
  const cartaoAdmin = papel === 'admin' ? el('article', { class: 'pf-cartao' }, el('h3', { text: 'Suas ações administrativas recentes' }),
    el('p', { class: 'pf-nota', text: 'Registradas pela trilha de auditoria do banco, que não pode ser alterada.' }), listaAdmin) : null;
  const NOME_TABELA = { user_roles: 'Papéis de conta', teacher_verifications: 'Verificação de professores', animations: 'Animações e laboratórios', physics_questions: 'Questões', site_settings: 'Configurações do site', classrooms: 'Turmas', activities: 'Atividades', class_permissions: 'Permissões de turma' };
  const NOME_OP = { INSERT: 'criou', UPDATE: 'alterou', DELETE: 'apagou' };
  async function carregarAcoesAdmin() {
    const { data, error: erro } = await supabase.rpc('admin_minhas_acoes');
    if (erro) { listaAdmin.replaceChildren(el('li', { class: 'pf-vazio', text: 'O histórico só abre em sessão com o código do aplicativo.' })); return; }
    listaAdmin.replaceChildren(...(data || []).map((x) => el('li', {}, el('div', {},
      el('strong', { text: `${NOME_OP[x.operacao] || x.operacao} · ${NOME_TABELA[x.tabela] || x.tabela}` }), el('small', { text: dataHoraBR(x.ocorrido_em) })))));
    if (!listaAdmin.children.length) listaAdmin.append(el('li', { class: 'pf-vazio', text: 'Nenhuma ação registrada ainda.' }));
  }
  const confirmado = user.email_confirmed_at || user.confirmed_at;
  paineis.seguranca.append(
    el('article', { class: 'pf-cartao pf-sessao' },
      el('h3', { text: 'Acesso à conta' }),
      el('dl', { class: 'pf-dl' },
        el('dt', { text: 'E-mail' }), el('dd', {}, user.email || '', el('span', { class: `pf-selo ${confirmado ? 'pf-selo-ok' : 'pf-selo-aviso'}`, text: confirmado ? 'Confirmado' : 'Não confirmado' })),
        el('dt', { text: 'Último acesso' }), el('dd', { text: dataHoraBR(user.last_sign_in_at) || '—' }),
        el('dt', { text: 'Conta criada em' }), el('dd', { text: dataBR(user.created_at) || '—' }))
    ),
    mfaBox,
    formSenha,
    el('article', { class: 'pf-cartao' }, el('h3', { text: 'Aparelhos conectados' }),
      el('p', { class: 'pf-nota', text: 'Cada linha é um navegador em que sua conta está aberta, do mais recente para o mais antigo.' }),
      listaSessoes, el('div', { class: 'pf-form-fim' }, botaoOutras, botaoGlobal), statusGlobal),
    cartaoAdmin
  );
  void carregarSessoes();
  if (cartaoAdmin) void carregarAcoesAdmin();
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
    el('article', { class: 'pf-cartao' }, el('h3', { text: 'Tema do site' }), temas, el('p', { class: 'pf-nota', text: 'Vale para este navegador.' })),
    el('article', { class: 'pf-cartao' }, el('h3', { text: 'Dados guardados neste navegador' }),
      el('ul', { class: 'pf-acoes-lista', role: 'list' },
        el('li', {}, el('div', {}, el('strong', { text: 'Histórico de páginas visitadas' }), el('small', { text: 'Usado em "Continue de onde parou".' })), el('button', { type: 'button', class: 'button button-outline', text: 'Limpar', onclick: limpar('diario-bns-recentes', 'Histórico de páginas apagado.') })),
        el('li', {}, el('div', {}, el('strong', { text: 'Progresso das questões' }), el('small', { text: `${respondidas} questão(ões) respondida(s) neste navegador.` })), el('button', { type: 'button', class: 'button button-outline', text: 'Zerar', onclick: limpar('diario-bns-questoes-v1', 'Progresso das questões zerado neste navegador.') }))
      ), statusPref)
  );

  /* ---------- Privacidade */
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
      laboratorios_usados: await ler('lab_usage', 'user_id', 'lab,first_at,last_at,visits'),
      laboratorios_favoritos: await ler('lab_favorites', 'user_id', 'lab,created_at'),
      tempo_de_uso_por_dia: await ler('usage_days', 'user_id', 'day,minutes'),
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
    cartaoVisibilidade(),
    el('article', { class: 'pf-cartao' }, el('h3', { text: 'Seus dados' }),
      el('p', { class: 'pf-nota', text: 'Baixe uma cópia de tudo o que sua conta guarda: perfil, turmas, atividades enviadas, favoritos e progresso.' }), exportar, statusExport),
    el('article', { class: 'pf-cartao' }, el('h3', { text: 'Termos aceitos' }),
      el('dl', { class: 'pf-dl' },
        el('dt', { text: 'Termos de uso' }), el('dd', {}, perfil.terms_version ? `versão ${perfil.terms_version}` : '—', ' · ', el('a', { href: '/termos/', text: 'ler' })),
        el('dt', { text: 'Política de privacidade' }), el('dd', {}, perfil.privacy_version ? `versão ${perfil.privacy_version}` : '—', ' · ', el('a', { href: '/privacidade/', text: 'ler' })),
        el('dt', { text: 'Aceitos em' }), el('dd', { text: dataBR(perfil.terms_accepted_at) || '—' })))
  );

  /* Visibilidade: o banco (perfil_visivel e turma_pessoas) aplica estas escolhas a quem vê o perfil */
  function cartaoVisibilidade() {
    const cartao = el('article', { class: 'pf-cartao' }, el('h3', { text: 'Quem vê o seu perfil' }));
    if (!recursosNovos) { cartao.append(el('p', { class: 'pf-nota', text: 'As opções de visibilidade ainda não estão disponíveis.' })); return cartao; }
    const pv = { ...perfil.privacy };
    const opcao = (chave, titulo, detalhe) => {
      const caixa = el('input', { type: 'checkbox', id: `pf-vis-${chave}`, checked: Boolean(pv[chave]) });
      caixa.addEventListener('change', () => { pv[chave] = caixa.checked; salvar.disabled = JSON.stringify(pv) === JSON.stringify(perfil.privacy); });
      return el('label', { class: 'pf-opcao', for: `pf-vis-${chave}` }, caixa, el('span', {}, el('strong', { text: titulo }), el('small', { text: detalhe })));
    };
    const salvar = el('button', { type: 'button', class: 'button button-primary pf-botao-p', text: 'Salvar visibilidade', disabled: true });
    const msg = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
    salvar.addEventListener('click', async () => {
      salvar.disabled = true; status(msg, 'Salvando…');
      const { error: erro } = await supabase.from('profiles').update({ privacy: pv }).eq('id', user.id);
      if (erro) { salvar.disabled = false; status(msg, h.mensagemSegura(erro), true); return; }
      perfil.privacy = { ...pv }; status(msg, 'Visibilidade salva.');
    });
    cartao.append(
      el('p', { class: 'pf-nota', text: papel === 'aluno'
        ? 'Professores das suas turmas sempre veem seu nome, para acompanhar as atividades. O resto você escolhe aqui. Visitantes e pessoas de fora das suas turmas não veem nada.'
        : 'Alunos das turmas em que você leciona sempre veem seu nome e as disciplinas que você ensina. O resto você escolhe aqui.' }),
      papel === 'aluno' ? opcao('colegas', 'Aparecer para colegas de turma', 'Colegas das suas turmas podem abrir o seu perfil.') : null,
      el('fieldset', { class: 'pf-opcoes' }, el('legend', { text: 'O que aparece no perfil' }),
        opcao('foto', 'Foto', 'Sem ela, aparece só a inicial do nome.'),
        opcao('bio', 'Apresentação', 'O texto "Sobre você".'),
        opcao('instituicao', 'Instituição e etapa de ensino', papel === 'aluno' ? 'Escola, etapa e série.' : 'Instituição de formação.'),
        opcao('interesses', 'Disciplinas de interesse', 'As disciplinas que você escolheu.'),
        opcao('conquistas', 'Números de atividade', 'Laboratórios usados, aulas concluídas e atividades enviadas.'),
        opcao('laboratorios', 'Laboratórios mais usados', 'Até seis laboratórios.')),
      el('div', { class: 'pf-form-fim' }, salvar, el('button', { type: 'button', class: 'pf-link', text: 'Ver como os outros veem', onclick: () => verPerfil(user.id, true) })), msg,
      el('p', { class: 'pf-nota', text: 'A administração do site vê os dados da conta para dar suporte e moderar.' }));
    return cartao;
  }

  /* ---------- Notificações */
  (() => {
    const cartao = el('article', { class: 'pf-cartao' }, el('h3', { text: 'Avisos dentro do site' }));
    if (!recursosNovos) { cartao.append(el('p', { class: 'pf-nota', text: 'As preferências de aviso ainda não estão disponíveis.' })); paineis.notificacoes.append(cartao); return; }
    const pref = { ...perfil.notification_prefs };
    const msg = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
    const opcao = (chave, titulo, detalhe) => {
      const caixa = el('input', { type: 'checkbox', role: 'switch', id: `pf-not-${chave}`, checked: pref[chave] !== false });
      caixa.addEventListener('change', async () => {
        caixa.disabled = true; pref[chave] = caixa.checked; status(msg, 'Salvando…');
        const { error: erro } = await supabase.from('profiles').update({ notification_prefs: pref }).eq('id', user.id);
        caixa.disabled = false;
        if (erro) { pref[chave] = !caixa.checked; caixa.checked = !caixa.checked; status(msg, h.mensagemSegura(erro), true); return; }
        perfil.notification_prefs = { ...pref }; status(msg, caixa.checked ? `Você volta a receber: ${titulo.toLocaleLowerCase('pt-BR')}.` : `Você não recebe mais: ${titulo.toLocaleLowerCase('pt-BR')}.`);
      });
      return el('label', { class: 'pf-opcao', for: `pf-not-${chave}` }, caixa, el('span', {}, el('strong', { text: titulo }), el('small', { text: detalhe })));
    };
    cartao.append(
      el('p', { class: 'pf-nota', text: 'Os avisos aparecem no sino do site. O que você desligar deixa de ser criado para você, direto no banco.' }),
      opcao('turmas', 'Novidades das turmas', 'Novas atividades, avisos, aulas e materiais.'),
      opcao('atividades', 'Correções e revisões', papel === 'professor' ? 'Aprovação ou pedidos de ajuste das suas atividades.' : 'Retorno do professor sobre o que você enviou.'),
      opcao('prazos', 'Prazos chegando', 'Lembretes de atividades perto de vencer.'),
      msg);
    paineis.notificacoes.append(cartao,
      el('article', { class: 'pf-cartao' }, el('h3', { text: 'Avisos que sempre chegam' }),
        el('p', { class: 'pf-nota', text: 'Verificação de professor, alertas de segurança e mudanças na sua conta não podem ser desligados.' })),
      el('article', { class: 'pf-cartao' }, el('h3', { text: 'E-mails' }),
        el('p', { class: 'pf-nota', text: 'O Diário dos BNs só envia e-mails necessários para a conta: confirmação de cadastro, recuperação de senha e troca de e-mail. Não enviamos propaganda nem boletins, então não há o que desligar aqui.' })),
      el('article', { class: 'pf-cartao' }, el('h3', { text: 'Idioma' }),
        el('p', { class: 'pf-nota', text: 'O site está disponível apenas em português do Brasil.' })));
  })();

  /* ---------- Conta */
  paineis.conta.append(
    el('article', { class: 'pf-cartao' }, el('h3', { text: 'Sua conta' }),
      el('dl', { class: 'pf-dl' },
        el('dt', { text: 'Tipo' }), el('dd', { text: rotulo + (pendente ? ' (aprovação pendente)' : '') }),
        el('dt', { text: 'E-mail' }), el('dd', { text: user.email || '' }),
        el('dt', { text: 'Criada em' }), el('dd', { text: dataBR(user.created_at) || '—' })),
      el('div', { class: 'pf-form-fim' },
        el('button', { type: 'button', class: 'button button-outline pf-botao-p', 'data-logout': true, text: 'Sair desta conta' }),
        el('button', { type: 'button', class: 'pf-link', text: 'Trocar e-mail', onclick: () => { abrirAba('dados'); document.getElementById('pf-novo-email')?.focus(); } }),
        el('button', { type: 'button', class: 'pf-link', text: 'Trocar senha', onclick: () => { abrirAba('seguranca'); document.getElementById('pf-senha')?.focus(); } }))),
    cartaoExclusao());

  function cartaoExclusao() {
    const cartao = el('article', { class: 'pf-cartao pf-zona-perigo' }, el('h3', { text: 'Excluir minha conta' }));
    if (papel === 'admin') {
      cartao.append(el('p', { class: 'pf-nota', text: 'Contas de administrador não podem ser excluídas por aqui, para o site não ficar sem administração. Transfira a função antes, direto no banco de dados.' }));
      return cartao;
    }
    const abrir = el('button', { type: 'button', class: 'button button-outline pf-perigo', text: 'Excluir minha conta' });
    abrir.addEventListener('click', () => janelaExclusao());
    cartao.append(el('p', { class: 'pf-nota', text: 'A conta fica suspensa por 30 dias e depois é apagada de vez, com perfil, foto, turmas, atividades enviadas, favoritos e progresso. Nesse prazo, basta entrar de novo com a senha para desistir.' }), abrir);
    return cartao;
  }

  function janelaExclusao() {
    const frase = el('p', { class: 'pf-frase', id: 'pf-frase', text: 'Gerando a frase…' });
    const digitada = el('input', { id: 'pf-frase-digitada', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', 'aria-describedby': 'pf-frase', disabled: true });
    const { input: senha, bloco } = campoSenha('pf-exc-senha');
    const areaMfa = el('div', { class: 'pf-mfa-area' });
    const msg = el('p', { class: 'pf-status', role: 'status', 'aria-live': 'polite' });
    const confirmar = el('button', { type: 'button', class: 'button pf-botao-perigo', text: 'Excluir minha conta', disabled: true });
    confirmar.addEventListener('click', () => form.requestSubmit()); // tipo button: escapa da cor verde dos botões de envio
    const cancelar = el('button', { type: 'button', class: 'button button-outline', text: 'Cancelar' });
    const outra = el('button', { type: 'button', class: 'pf-link', text: 'Gerar outra frase' });
    let atual = '';
    const conferir = () => { confirmar.disabled = !atual || digitada.value !== atual || !senha.value; };
    const gerar = async () => {
      atual = ''; digitada.value = ''; digitada.disabled = true; conferir();
      frase.textContent = 'Gerando a frase…';
      const { data, error: erro } = await supabase.rpc('exclusao_gerar_frase');
      if (erro || typeof data !== 'string') { frase.textContent = '—'; status(msg, erro ? h.mensagemSegura(erro) : 'Não foi possível gerar a frase agora.', true); return; }
      atual = data; frase.textContent = data; digitada.disabled = false; digitada.focus(); status(msg, '');
    };
    digitada.addEventListener('paste', (e) => { e.preventDefault(); status(msg, 'Digite a frase; colar não vale aqui.', true); });
    digitada.addEventListener('input', conferir);
    senha.addEventListener('input', conferir);
    outra.addEventListener('click', () => { void gerar(); });
    const form = el('form', { class: 'pf-dialogo-corpo', method: 'dialog', novalidate: true },
      el('h2', { id: 'pf-exc-titulo', text: 'Excluir sua conta?' }),
      el('ul', { class: 'pf-consequencias', role: 'list' },
        el('li', { text: 'A conta fica suspensa na hora: você sai de todos os aparelhos e turmas, atividades e o painel deixam de abrir.' }),
        el('li', { text: 'Depois de 30 dias, perfil, foto, turmas, atividades enviadas, favoritos e progresso são apagados para sempre.' }),
        el('li', { text: 'Até lá, entrar de novo com sua senha permite cancelar e recuperar tudo.' })),
      el('div', { class: 'pf-campo' }, el('label', { for: 'pf-frase-digitada', text: 'Para confirmar, digite exatamente esta frase:' }), frase, digitada, outra),
      bloco, areaMfa,
      el('div', { class: 'pf-form-fim' }, cancelar, confirmar), msg);
    const dlg = el('dialog', { class: 'pf-dialogo', 'aria-labelledby': 'pf-exc-titulo' }, form);
    document.body.append(dlg);
    cancelar.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => dlg.remove());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (confirmar.disabled) return;
      confirmar.disabled = true; cancelar.disabled = true;
      status(msg, 'Confirmando sua senha…');
      try {
        await reautenticar(supabase, user.email, senha.value, areaMfa, h.MFA_CLASSES);
        status(msg, 'Agendando a exclusão…');
        const { data, error: erro } = await supabase.rpc('exclusao_agendar', { p_frase: digitada.value });
        if (erro) throw erro;
        if (!data) { cancelar.disabled = false; status(msg, 'A frase não confere. Confira letra por letra ou gere outra.', true); conferir(); return; }
        try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* sessão já encerrada pelo servidor */ }
        form.replaceChildren(
          el('h2', { id: 'pf-exc-titulo', text: 'Exclusão agendada' }),
          el('p', {}, 'Sua conta será apagada em ', el('strong', { text: dataHoraBR(data) }), '.'),
          el('p', { class: 'pf-nota', text: 'Você saiu de todos os aparelhos. Se mudar de ideia até lá, entre com seu e-mail e senha e escolha recuperar a conta.' }),
          el('div', { class: 'pf-form-fim' }, el('a', { class: 'button button-primary', href: '/', text: 'Ir para a página inicial' })));
        dlg.addEventListener('close', () => location.assign('/'));
      } catch (erro) {
        cancelar.disabled = false; conferir();
        status(msg, String(erro?.message) === 'mfa-cancelado' ? 'Verificação cancelada.' : h.mensagemSegura(erro), true);
      }
    });
    dlg.showModal();
    void gerar();
  }

  h.wireLogout();
  abrirAba(location.hash.slice(1) || 'geral');
}
