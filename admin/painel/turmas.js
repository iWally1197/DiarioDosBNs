/* Painel administrativo — Turmas e salas (08/12/2026).
   Lista, filtros, criação/edição, página de cada turma (visão geral, estudantes, professores,
   materiais, atividades, configurações). Toda regra é conferida no banco (funções admin_turma_*). */

const SITUACAO = { active: ['Ativa', 'ok'], closed: ['Inativa', 'aviso'], completed: ['Concluída', ''], archived: ['Arquivada', 'neutro'] };
const ETAPAS = ['Ensino Fundamental I', 'Ensino Fundamental II', 'Ensino Médio', 'Ensino Técnico', 'Ensino Superior', 'Pós-graduação', 'Outro'];
const DISCIPLINAS = ['Física', 'Química', 'Matemática', 'Biologia', 'Ciências', 'Astronomia', 'Modelagem 3D'];
const LABS = ['movimento-retilineo', 'relatividade-geral', 'queda-livre', 'vetores', 'vetores-avancado', 'espelhos', 'magnetismo', 'magnetismo-completo', 'faraday', 'experimento', 'tabela-periodica', 'modelos-atomicos', 'experimentos-atomicos', 'construcao-molecular', 'lab-antigo', 'lab-digital'];
const CAPAS = [['', 'Automática (pela disciplina)'], ['ondas', 'Ondas'], ['orbitas', 'Órbitas'], ['moleculas', 'Moléculas'], ['grade', 'Grade'], ['celulas', 'Células'], ['estrelas', 'Estrelas'], ['circuito', 'Circuito']];
const PERMISSOES = [
  ['can_create_activities', 'Criar atividades'], ['can_edit_activities', 'Editar atividades'], ['can_publish_activities', 'Publicar atividades sem aprovação'],
  ['require_activity_approval', 'Exigir aprovação do administrador'], ['can_create_lessons', 'Criar aulas'], ['can_edit_lessons', 'Editar aulas'],
  ['can_send_materials', 'Enviar materiais'], ['can_view_progress', 'Ver a lista e o progresso dos estudantes']];
const CAMPOS_HIST = { name: 'nome', status: 'situação', discipline: 'disciplina', grade_level: 'série', academic_period: 'período', starts_on: 'início', ends_on: 'encerramento', is_open: 'aberta', join_code_enabled: 'código ativo', papel: 'função' };

export function montarTurmas({ supabase, alvo, rpc, erroTexto, u, abrirFicha, irParaPagina }) {
  const { el, svg, num, data, dataHora, selo, carregando, baixarCsv, confirmar } = u;
  const estado = { turmas: [], professores: null, busca: '', serie: '', disciplina: '', professor: '', situacao: 'abertas', vista: lerVista() };
  let atualId = null;

  function lerVista() { try { return localStorage.getItem('diario-bns-admin-turmas-vista') || 'lista'; } catch { return 'lista'; } }
  const situacao = (s) => { const [t, tipo] = SITUACAO[s] || [s, '']; return selo(t, tipo); };
  const responsavel = (t) => (t.professores || []).find((p) => p.papel === 'responsavel');
  const toast = (texto, erro = false) => {
    const n = el('div', { class: `adm-toast${erro ? ' is-erro' : ''}`, role: erro ? 'alert' : 'status', text: texto });
    document.body.append(n); requestAnimationFrame(() => n.classList.add('is-visivel'));
    setTimeout(() => { n.classList.remove('is-visivel'); setTimeout(() => n.remove(), 300); }, 3200);
  };
  const vazio = (titulo, texto, acao) => el('div', { class: 'adm-t-vazio' }, svg('turmas', 'adm-ic adm-t-vazio-ic'), el('strong', { text: titulo }), el('p', { text: texto }), acao || null);

  async function professoresAprovados() {
    if (estado.professores) return estado.professores;
    const lista = await rpc('admin_listar_usuarios', { p_busca: '', p_papel: 'professor', p_situacao: 'active', p_limite: 1000, p_deslocamento: 0 });
    estado.professores = (lista || []).filter((p) => p.verificacao === 'verified').map((p) => ({ id: p.id, nome: p.nome || p.email, email: p.email }));
    return estado.professores;
  }
  async function recarregar() { estado.turmas = await rpc('admin_turmas') || []; }

  /* ================================================================ lista */
  async function lista() {
    atualId = null;
    alvo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando turmas…' }));
    try { await recarregar(); } catch (e) { alvo.replaceChildren(el('p', { class: 'adm-erro', role: 'alert', text: erroTexto(e) })); return; }
    const ts = estado.turmas;
    const ativas = ts.filter((t) => t.situacao === 'active');
    const profs = new Set(ts.filter((t) => t.situacao !== 'archived').flatMap((t) => (t.professores || []).map((p) => p.id)));
    const matriculas = ts.filter((t) => t.situacao !== 'archived').reduce((a, t) => a + Number(t.alunos || 0), 0);
    const opcoes = (valores, rotulo) => [el('option', { value: '', text: rotulo }), ...[...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((v) => el('option', { value: v, text: v }))];
    const fBusca = el('input', { type: 'search', id: 'adm-t-busca', placeholder: 'Nome, código, professor ou disciplina', value: estado.busca });
    const fSerie = el('select', { id: 'adm-t-serie', 'aria-label': 'Série' }, ...opcoes(ts.map((t) => t.serie), 'Todas as séries'));
    const fDisc = el('select', { id: 'adm-t-disc', 'aria-label': 'Disciplina' }, ...opcoes(ts.map((t) => t.disciplina), 'Todas as disciplinas'));
    const fProf = el('select', { id: 'adm-t-prof', 'aria-label': 'Professor' }, el('option', { value: '', text: 'Todos os professores' }),
      ...[...new Map(ts.flatMap((t) => t.professores || []).map((p) => [p.id, p.nome])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')).map(([id, n]) => el('option', { value: id, text: n })));
    const fSit = el('select', { id: 'adm-t-sit', 'aria-label': 'Situação' }, ...[['abertas', 'Sem arquivadas'], ['', 'Todas'], ['active', 'Ativas'], ['closed', 'Inativas'], ['completed', 'Concluídas'], ['archived', 'Arquivadas']].map(([v, t]) => el('option', { value: v, text: t })));
    [[fSerie, 'serie'], [fDisc, 'disciplina'], [fProf, 'professor'], [fSit, 'situacao']].forEach(([s, k]) => { s.value = estado[k]; });
    const botaoVista = (v, icone, rotulo) => el('button', { type: 'button', class: 'adm-t-vista', 'aria-pressed': String(estado.vista === v), 'aria-label': rotulo, title: rotulo, 'data-vista': v }, svg(icone));
    const vistas = el('div', { class: 'adm-t-vistas', role: 'group', 'aria-label': 'Forma de exibição' }, botaoVista('lista', 'lista', 'Lista'), botaoVista('grade', 'grade', 'Grade'));
    const resultado = el('div', { class: 'adm-t-resultado' });
    const contagem = el('p', { class: 'adm-t-contagem', role: 'status', 'aria-live': 'polite' });
    const nova = el('button', { type: 'button', class: 'button button-primary adm-botao-p' }, svg('mais'), 'Nova turma');
    nova.addEventListener('click', () => formulario(null));

    const filtrar = () => {
      const q = estado.busca.trim().toLocaleLowerCase('pt-BR');
      return ts.filter((t) => (!q || [t.nome, t.codigo, t.disciplina, t.serie, t.periodo, ...(t.professores || []).map((p) => p.nome)].join(' ').toLocaleLowerCase('pt-BR').includes(q))
        && (!estado.serie || t.serie === estado.serie) && (!estado.disciplina || t.disciplina === estado.disciplina)
        && (!estado.professor || (t.professores || []).some((p) => p.id === estado.professor))
        && (estado.situacao === 'abertas' ? t.situacao !== 'archived' : !estado.situacao || t.situacao === estado.situacao));
    };
    const pintar = () => {
      const r = filtrar();
      contagem.textContent = r.length === ts.length ? `${num(r.length)} turma${r.length === 1 ? '' : 's'}` : `${num(r.length)} de ${num(ts.length)} turmas`;
      vistas.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vista === estado.vista)));
      if (!ts.length) { resultado.replaceChildren(vazio('Nenhuma turma ainda', 'Crie a primeira turma e vincule um professor aprovado.', nova.cloneNode(true))); resultado.querySelector('button')?.addEventListener('click', () => formulario(null)); return; }
      if (!r.length) { resultado.replaceChildren(vazio('Nenhuma turma com esses filtros', 'Limpe a busca ou mude os filtros.', el('button', { type: 'button', class: 'adm-link', text: 'Limpar filtros', onclick: () => { Object.assign(estado, { busca: '', serie: '', disciplina: '', professor: '', situacao: 'abertas' }); lista(); } }))); return; }
      const abrir = (t) => (e) => { e.preventDefault(); irParaPagina(`turmas/${t.id}`); };
      if (estado.vista === 'grade') {
        resultado.replaceChildren(el('ul', { class: 'adm-t-grade', role: 'list' }, ...r.map((t) => el('li', {}, el('a', { href: `#turmas/${t.id}`, class: 'adm-t-bloco', onclick: abrir(t) },
          el('div', { class: 'adm-t-bloco-topo' }, el('span', { class: 'adm-t-codigo', text: t.codigo }), situacao(t.situacao)),
          el('strong', { class: 'adm-t-nome', text: t.nome }),
          el('span', { class: 'adm-t-meta', text: [t.disciplina, t.serie, t.periodo].filter(Boolean).join(' · ') || 'Sem disciplina definida' }),
          el('span', { class: 'adm-t-rodape' }, el('span', {}, svg('usuarios'), `${num(t.alunos)} estudante${Number(t.alunos) === 1 ? '' : 's'}`), el('span', { text: responsavel(t)?.nome || 'Sem responsável' })))))));
        return;
      }
      resultado.replaceChildren(el('div', { class: 'adm-tabela-rolagem adm-t-tabela' }, el('table', { class: 'adm-tabela' },
        el('thead', {}, el('tr', {}, el('th', { text: 'Turma' }), el('th', { text: 'Disciplina' }), el('th', { text: 'Série' }), el('th', { class: 'num', text: 'Estudantes' }), el('th', { text: 'Professores' }), el('th', { text: 'Situação' }))),
        el('tbody', {}, ...r.map((t) => {
          const resp = responsavel(t); const outros = (t.professores || []).length - (resp ? 1 : 0);
          return el('tr', { class: 'adm-t-linha', tabindex: '-1' },
            el('td', {}, el('a', { href: `#turmas/${t.id}`, class: 'adm-nome', onclick: abrir(t), text: t.nome }), el('small', { class: 'adm-t-codigo', text: t.codigo })),
            el('td', { text: t.disciplina || '—' }), el('td', {}, t.serie || '—', t.periodo ? el('small', { text: t.periodo }) : null),
            el('td', { class: 'num', text: num(t.alunos) }),
            el('td', {}, resp ? resp.nome : el('span', { class: 'adm-t-falta', text: 'Sem responsável' }), outros > 0 ? el('small', { text: `+ ${outros} auxiliar${outros > 1 ? 'es' : ''}` }) : null),
            el('td', {}, situacao(t.situacao)));
        })))));
    };
    let timer = 0;
    fBusca.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { estado.busca = fBusca.value; pintar(); }, 150); });
    [[fSerie, 'serie'], [fDisc, 'disciplina'], [fProf, 'professor'], [fSit, 'situacao']].forEach(([s, k]) => s.addEventListener('change', () => { estado[k] = s.value; pintar(); }));
    vistas.addEventListener('click', (e) => { const b = e.target.closest('[data-vista]'); if (!b) return; estado.vista = b.dataset.vista; try { localStorage.setItem('diario-bns-admin-turmas-vista', estado.vista); } catch { /* sem localStorage */ } pintar(); });

    alvo.replaceChildren(
      el('header', { class: 'adm-t-cabeca' },
        el('div', {}, el('p', { class: 'adm-t-sobre', text: 'Crie turmas, vincule professores aprovados e organize os estudantes. Professores e estudantes só enxergam as turmas em que estão.' }),
          el('dl', { class: 'adm-t-numeros' },
            el('div', {}, el('dt', { text: 'Turmas ativas' }), el('dd', { text: num(ativas.length) })),
            el('div', {}, el('dt', { text: 'Matrículas' }), el('dd', { text: num(matriculas) })),
            el('div', {}, el('dt', { text: 'Professores vinculados' }), el('dd', { text: num(profs.size) })),
            el('div', {}, el('dt', { text: 'Arquivadas' }), el('dd', { text: num(ts.length - ts.filter((t) => t.situacao !== 'archived').length) })))),
        nova),
      el('div', { class: 'adm-t-barra' },
        el('label', { class: 'adm-t-busca', for: 'adm-t-busca' }, svg('busca'), el('span', { class: 'adm-sr', text: 'Buscar turmas' }), fBusca),
        fSerie, fDisc, fProf, fSit, vistas),
      contagem, resultado);
    pintar();
  }

  /* ================================================================ formulário (criar/editar) */
  async function formulario(t) {
    const editando = Boolean(t);
    const corpo = el('form', { class: 'adm-t-form', novalidate: true });
    const fechar = el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': 'Fechar' }, svg('fechar'));
    const dlg = el('dialog', { class: 'adm-ficha adm-t-gaveta', 'aria-labelledby': 'adm-t-form-titulo' },
      el('div', { class: 'adm-ficha-topo' }, el('h2', { id: 'adm-t-form-titulo', text: editando ? 'Editar turma' : 'Nova turma' }), fechar), corpo);
    let sujo = false;
    fechar.addEventListener('click', () => dlg.close());
    dlg.addEventListener('cancel', (e) => { if (sujo && !window.confirm('Descartar as alterações?')) e.preventDefault(); });
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg); dlg.showModal();
    corpo.append(el('p', { class: 'adm-nota', text: 'Carregando professores aprovados…' }));
    let profs = [];
    try { profs = await professoresAprovados(); } catch (e) { corpo.replaceChildren(el('p', { class: 'adm-erro', text: erroTexto(e) })); return; }
    const resp0 = t ? responsavel(t)?.id || '' : '';
    const aux0 = new Set(t ? (t.professores || []).filter((p) => p.papel !== 'responsavel').map((p) => p.id) : []);
    const campo = (id, rotulo, controle, ajuda, largo) => el('div', { class: `adm-t-campo${largo ? ' is-largo' : ''}` }, el('label', { for: id, text: rotulo }), controle, ajuda ? el('small', { text: ajuda }) : null);
    const inp = (id, v, a = {}) => { const n = el('input', { id, ...a }); n.value = v ?? ''; return n; };
    const fNome = inp('adm-t-nome', t?.nome, { required: true, maxlength: '100', autocomplete: 'off' });
    const fDesc = el('textarea', { id: 'adm-t-desc', maxlength: '1000', rows: '3' }); fDesc.value = t?.descricao || '';
    const fDisc = inp('adm-t-disc-f', t?.disciplina, { maxlength: '100', list: 'adm-t-disc-sug' });
    const fEtapa = el('select', { id: 'adm-t-etapa' }, ...ETAPAS.map((v) => el('option', { value: v, text: v, selected: (t?.etapa || 'Ensino Médio') === v })));
    const fSerie = inp('adm-t-serie-f', t?.serie, { maxlength: '100', placeholder: 'Ex.: 2º ano A' });
    const fPer = inp('adm-t-periodo', t?.periodo, { maxlength: '40', placeholder: 'Ex.: 2027.1' });
    const fIni = inp('adm-t-inicio', t?.inicio, { type: 'date' });
    const fFim = inp('adm-t-fim', t?.fim, { type: 'date' });
    const fSit = el('select', { id: 'adm-t-sit-f' }, ...Object.entries(SITUACAO).map(([v, [n]]) => el('option', { value: v, text: n, selected: (t?.situacao || 'active') === v })));
    const fResp = el('select', { id: 'adm-t-resp' }, el('option', { value: '', text: 'Sem responsável por enquanto' }), ...profs.map((p) => el('option', { value: p.id, text: p.nome, selected: p.id === resp0 })));
    const auxLista = el('div', { class: 'adm-t-checks', role: 'group', 'aria-labelledby': 'adm-t-aux-rot' });
    const pintarAux = () => auxLista.replaceChildren(...(profs.filter((p) => p.id !== fResp.value).length
      ? profs.filter((p) => p.id !== fResp.value).map((p) => el('label', { class: 'adm-t-check' }, el('input', { type: 'checkbox', value: p.id, checked: aux0.has(p.id) }), el('span', { text: p.nome }), el('small', { text: p.email })))
      : [el('p', { class: 'adm-nota', text: 'Nenhum outro professor aprovado.' })]));
    fResp.addEventListener('change', () => { auxLista.querySelectorAll('input:checked').forEach((c) => aux0.add(c.value)); pintarAux(); });
    pintarAux();
    const msg = el('p', { class: 'adm-t-msg', role: 'alert' });
    const salvar = el('button', { type: 'submit', class: 'button button-primary adm-botao-p', text: editando ? 'Salvar alterações' : 'Criar turma' });
    corpo.replaceChildren(
      el('fieldset', {}, el('legend', { text: 'Identificação' }),
        campo('adm-t-nome', 'Nome da turma', fNome, null, true), campo('adm-t-desc', 'Descrição', fDesc, 'Opcional. Aparece para professores e estudantes da turma.', true),
        campo('adm-t-disc-f', 'Disciplina', fDisc), el('datalist', { id: 'adm-t-disc-sug' }, ...DISCIPLINAS.map((d) => el('option', { value: d }))),
        campo('adm-t-etapa', 'Etapa de ensino', fEtapa), campo('adm-t-serie-f', 'Série ou ano', fSerie), campo('adm-t-periodo', 'Período letivo', fPer)),
      el('fieldset', {}, el('legend', { text: 'Calendário e situação' }),
        campo('adm-t-inicio', 'Início', fIni), campo('adm-t-fim', 'Encerramento', fFim), campo('adm-t-sit-f', 'Situação', fSit, 'Só turmas ativas aceitam entrada por código.')),
      el('fieldset', {}, el('legend', { text: 'Professores' }),
        campo('adm-t-resp', 'Professor responsável', fResp, profs.length ? 'Só aparecem professores aprovados.' : 'Nenhum professor aprovado ainda. Aprove em Pendências.', true),
        el('div', { class: 'adm-t-campo is-largo' }, el('span', { id: 'adm-t-aux-rot', class: 'adm-t-rotulo', text: 'Professores auxiliares' }), auxLista)),
      msg, el('div', { class: 'adm-t-acoes-form' }, el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Cancelar', onclick: () => dlg.close() }), salvar));
    corpo.addEventListener('input', () => { sujo = true; msg.textContent = ''; });
    corpo.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nome = fNome.value.trim();
      if (nome.length < 2) { msg.textContent = 'O nome precisa ter pelo menos 2 caracteres.'; fNome.focus(); return; }
      if (fIni.value && fFim.value && fFim.value < fIni.value) { msg.textContent = 'O encerramento não pode ser antes do início.'; fFim.focus(); return; }
      carregando(salvar, true, 'Salvando…');
      try {
        const id = await rpc('admin_turma_salvar', {
          p_turma: t?.id || null, p_responsavel: fResp.value || null,
          p_auxiliares: [...auxLista.querySelectorAll('input:checked')].map((c) => c.value),
          p_dados: { nome, descricao: fDesc.value.trim(), disciplina: fDisc.value.trim(), etapa: fEtapa.value, serie: fSerie.value.trim(), periodo: fPer.value.trim(), inicio: fIni.value, fim: fFim.value, situacao: fSit.value }
        });
        sujo = false; dlg.close();
        toast(editando ? 'Turma atualizada.' : 'Turma criada.');
        irParaPagina(`turmas/${id}`, true);
      } catch (err) { carregando(salvar, false); msg.textContent = erroTexto(err); }
    });
    fNome.focus();
  }

  /* ================================================================ página da turma */
  async function detalhe(id, aba = 'geral') {
    atualId = id;
    alvo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Abrindo a turma…' }));
    try { if (!estado.turmas.some((t) => t.id === id)) await recarregar(); else await recarregar(); }
    catch (e) { alvo.replaceChildren(el('p', { class: 'adm-erro', role: 'alert', text: erroTexto(e) })); return; }
    const t = estado.turmas.find((x) => x.id === id);
    if (!t) { alvo.replaceChildren(vazio('Turma não encontrada', 'Ela pode ter sido excluída.', el('a', { href: '#turmas', class: 'adm-link', text: 'Voltar para as turmas', onclick: (e) => { e.preventDefault(); irParaPagina('turmas'); } }))); return; }
    const abas = [['geral', 'Visão geral'], ['estudantes', `Estudantes`, t.alunos], ['professores', 'Professores', (t.professores || []).length], ['materiais', 'Materiais', t.materiais], ['atividades', 'Atividades', t.atividades], ['configuracoes', 'Configurações']];
    const corpo = el('div', { class: 'adm-t-aba', role: 'tabpanel', tabindex: '-1' });
    const barraAbas = el('div', { class: 'adm-t-abas', role: 'tablist', 'aria-label': 'Seções da turma' },
      ...abas.map(([k, n, c]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === aba), 'data-aba': k, id: `adm-t-aba-${k}` }, n, c !== undefined ? el('span', { class: 'adm-t-aba-num', text: num(c) }) : null)));
    const arquivada = t.situacao === 'archived';
    const acao = (texto, icone, fn, perigo) => { const b = el('button', { type: 'button', class: `adm-t-acao${perigo ? ' is-perigo' : ''}` }, svg(icone), texto); b.addEventListener('click', () => fn(b)); return b; };
    alvo.replaceChildren(
      el('a', { href: '#turmas', class: 'adm-t-voltar', onclick: (e) => { e.preventDefault(); irParaPagina('turmas'); } }, svg('voltar'), 'Todas as turmas'),
      el('header', { class: 'adm-t-titulo' },
        el('div', {}, el('div', { class: 'adm-t-titulo-linha' }, el('h2', { text: t.nome }), situacao(t.situacao)),
          el('p', { class: 'adm-t-meta', text: [t.disciplina, t.serie, t.etapa, t.periodo].filter(Boolean).join(' · ') })),
        el('div', { class: 'adm-t-acoes' },
          acao('Editar', 'editar', () => formulario(t)),
          acao('Duplicar', 'copiar', () => duplicar(t)),
          acao(arquivada ? 'Reativar' : 'Arquivar', 'arquivo', (b) => mudarSituacao(t, arquivada ? 'active' : 'archived', b)),
          acao('Excluir', 'lixeira', () => excluir(t), true))),
      barraAbas, corpo);
    const abrir = (k) => {
      barraAbas.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === k)));
      corpo.setAttribute('aria-labelledby', `adm-t-aba-${k}`);
      history.replaceState(null, '', `${location.pathname}${location.search}#turmas/${id}${k === 'geral' ? '' : `/${k}`}`);
      ({ geral: abaGeral, estudantes: abaEstudantes, professores: abaProfessores, materiais: abaMateriais, atividades: abaAtividades, configuracoes: abaConfig })[k](t, corpo);
    };
    barraAbas.addEventListener('click', (e) => { const b = e.target.closest('[role=tab]'); if (b) abrir(b.dataset.aba); });
    barraAbas.addEventListener('keydown', (e) => {
      const ids = abas.map((a) => a[0]); const i = ids.indexOf(barraAbas.querySelector('[aria-selected=true]').dataset.aba);
      const j = e.key === 'ArrowRight' ? (i + 1) % ids.length : e.key === 'ArrowLeft' ? (i - 1 + ids.length) % ids.length : null;
      if (j !== null) { e.preventDefault(); abrir(ids[j]); barraAbas.querySelector(`[data-aba="${ids[j]}"]`).focus(); }
    });
    abrir(abas.some((a) => a[0] === aba) ? aba : 'geral');
  }

  function abaGeral(t, corpo) {
    const resp = responsavel(t);
    const fato = (k, v) => [el('dt', { text: k }), el('dd', {}, v || '—')];
    corpo.replaceChildren(el('div', { class: 'adm-t-geral' },
      el('section', {}, el('h3', { text: 'Sobre a turma' }), t.descricao ? el('p', { class: 'adm-t-desc', text: t.descricao }) : el('p', { class: 'adm-nota', text: 'Sem descrição.' }),
        el('dl', { class: 'adm-t-fatos' }, ...fato('Disciplina', t.disciplina), ...fato('Etapa', t.etapa), ...fato('Série ou ano', t.serie), ...fato('Período letivo', t.periodo),
          ...fato('Início', t.inicio ? data(t.inicio + 'T12:00:00') : null), ...fato('Encerramento', t.fim ? data(t.fim + 'T12:00:00') : null),
          ...fato('Criada em', data(t.criada_em)), ...(t.arquivada_em ? fato('Arquivada em', data(t.arquivada_em)) : []))),
      el('section', {}, el('h3', { text: 'Resumo' }),
        el('ul', { class: 'adm-t-resumo', role: 'list' },
          el('li', {}, el('strong', { text: num(t.alunos) }), el('span', { text: 'estudantes' })),
          el('li', {}, el('strong', { text: num((t.professores || []).length) }), el('span', { text: 'professores' })),
          el('li', {}, el('strong', { text: num(t.atividades) }), el('span', { text: 'atividades' })),
          el('li', {}, el('strong', { text: num(t.materiais) }), el('span', { text: 'aulas e materiais' }))),
        el('dl', { class: 'adm-t-fatos' }, ...fato('Responsável', resp?.nome || 'Ninguém definido'),
          ...fato('Código de convite', el('span', {}, el('code', { class: 'adm-t-codigo', text: t.codigo }), ' ', t.codigo_ativo && t.situacao === 'active' && (!t.codigo_validade || new Date(t.codigo_validade) > new Date()) ? selo('aceitando entradas', 'ok') : selo('fechado', 'neutro')))))));
  }

  async function abaEstudantes(t, corpo) {
    corpo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando estudantes…' }));
    let alunos;
    try { alunos = await rpc('admin_turma_alunos', { p_turma: t.id }) || []; } catch (e) { corpo.replaceChildren(el('p', { class: 'adm-erro', text: erroTexto(e) })); return; }
    const busca = el('input', { type: 'search', placeholder: 'Buscar por nome ou e-mail', 'aria-label': 'Buscar estudante na turma' });
    const lista = el('tbody');
    const adicionar = el('button', { type: 'button', class: 'button button-primary adm-botao-p', disabled: t.situacao === 'archived' }, svg('mais'), 'Adicionar estudantes');
    adicionar.addEventListener('click', () => escolherAlunos(t, new Set(alunos.map((a) => a.user_id))));
    const exportar = el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Exportar CSV', onclick: () => baixarCsv(`estudantes-${t.codigo}`, [['Nome', 'E-mail', 'Entrou em', 'Situação', 'Último acesso'], ...alunos.map((a) => [a.nome, a.email, a.entrou_em, ativo(a) ? 'ativo' : 'inativo', a.ultimo_acesso || ''])]) });
    const ativo = (a) => a.situacao === 'active' && !a.exclusao_agendada;
    const pintar = () => {
      const q = busca.value.trim().toLocaleLowerCase('pt-BR');
      const r = alunos.filter((a) => !q || `${a.nome} ${a.email}`.toLocaleLowerCase('pt-BR').includes(q));
      lista.replaceChildren(...r.map((a) => {
        const remover = el('button', { type: 'button', class: 'adm-t-icone-acao', 'aria-label': `Remover ${a.nome} da turma`, title: 'Remover da turma' }, svg('fechar'));
        remover.addEventListener('click', async () => {
          const c = await confirmar({ titulo: `Remover ${a.nome}?`, texto: 'A pessoa sai da turma e perde o acesso aos materiais e atividades dela. Os envios já feitos continuam guardados.', botao: 'Remover', perigo: true });
          if (!c.ok) return;
          carregando(remover, true);
          const { error } = await supabase.from('student_classrooms').delete().eq('classroom_id', t.id).eq('user_id', a.user_id);
          if (error) { carregando(remover, false); toast(erroTexto(error), true); return; }
          alunos = alunos.filter((x) => x.user_id !== a.user_id); t.alunos = alunos.length; pintar(); toast(`${a.nome} saiu da turma.`);
        });
        return el('tr', {},
          el('td', {}, el('button', { type: 'button', class: 'adm-link adm-nome', text: a.nome, onclick: () => abrirFicha(a.user_id) }), el('small', { text: a.email || '' })),
          el('td', { text: data(a.entrou_em) }), el('td', { text: a.ultimo_acesso ? data(a.ultimo_acesso) : 'nunca' }),
          el('td', {}, ativo(a) ? selo('Ativo', 'ok') : selo(a.exclusao_agendada ? 'Exclusão agendada' : 'Inativo', 'neutro')),
          el('td', { class: 'num' }, remover));
      }));
      if (!r.length) lista.append(el('tr', {}, el('td', { colspan: '5' }, alunos.length ? el('p', { class: 'adm-vazio', text: 'Ninguém com esse nome ou e-mail.' }) : vazio('Nenhum estudante ainda', t.situacao === 'archived' ? 'Reative a turma para adicionar estudantes.' : 'Adicione estudantes cadastrados ou compartilhe o código de convite.'))));
    };
    busca.addEventListener('input', pintar);
    corpo.replaceChildren(
      el('div', { class: 'adm-t-subbarra' }, el('label', { class: 'adm-t-busca' }, svg('busca'), busca), el('span', { class: 'adm-t-contagem', text: `${num(alunos.length)} estudante${alunos.length === 1 ? '' : 's'} · ${num(alunos.filter(ativo).length)} ativo${alunos.filter(ativo).length === 1 ? '' : 's'}` }), exportar, adicionar),
      el('div', { class: 'adm-tabela-rolagem' }, el('table', { class: 'adm-tabela' }, el('thead', {}, el('tr', {}, ...['Estudante', 'Entrou em', 'Último acesso', 'Situação'].map((x) => el('th', { text: x })), el('th', { class: 'num' }, el('span', { class: 'adm-sr', text: 'Ações' })))), lista)));
    pintar();
  }

  async function escolherAlunos(t, jaNaTurma) {
    const busca = el('input', { type: 'search', id: 'adm-t-busca-aluno', placeholder: 'Nome ou e-mail', autocomplete: 'off' });
    const lista = el('ul', { class: 'adm-t-escolha', role: 'list' }, el('li', { class: 'adm-nota', text: 'Carregando estudantes ativos…' }));
    const escolhidos = new Map();
    const resumo = el('span', { class: 'adm-t-contagem', 'aria-live': 'polite', text: 'Nenhum selecionado' });
    const confirmarBtn = el('button', { type: 'button', class: 'button button-primary adm-botao-p', text: 'Adicionar', disabled: true });
    const todos = el('button', { type: 'button', class: 'adm-link', text: 'Selecionar todos da lista' });
    const fechar = el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': 'Fechar' }, svg('fechar'));
    const dlg = el('dialog', { class: 'adm-ficha adm-t-gaveta', 'aria-labelledby': 'adm-t-esc-titulo' },
      el('div', { class: 'adm-ficha-topo' }, el('h2', { id: 'adm-t-esc-titulo', text: `Adicionar a ${t.nome}` }), fechar),
      el('div', { class: 'adm-ficha-corpo' }, el('p', { class: 'adm-nota', text: 'Só aparecem estudantes com conta ativa. Quem já está na turma fica marcado e não é adicionado de novo.' }),
        el('label', { class: 'adm-t-busca', for: 'adm-t-busca-aluno' }, svg('busca'), busca), todos, lista,
        el('div', { class: 'adm-t-acoes-form' }, resumo, confirmarBtn)));
    fechar.addEventListener('click', () => dlg.close()); dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg); dlg.showModal(); busca.focus();
    let disponiveis = [];
    try { disponiveis = await rpc('admin_listar_usuarios', { p_busca: '', p_papel: 'aluno', p_situacao: 'active', p_limite: 2000, p_deslocamento: 0 }) || []; }
    catch (e) { lista.replaceChildren(el('li', { class: 'adm-erro', text: erroTexto(e) })); return; }
    const atualizar = () => { resumo.textContent = escolhidos.size ? `${escolhidos.size} selecionado${escolhidos.size > 1 ? 's' : ''}` : 'Nenhum selecionado'; confirmarBtn.disabled = !escolhidos.size; };
    let visiveis = [];
    const pintar = () => {
      const q = busca.value.trim().toLocaleLowerCase('pt-BR');
      visiveis = disponiveis.filter((a) => !q || `${a.nome} ${a.email}`.toLocaleLowerCase('pt-BR').includes(q)).slice(0, 200);
      lista.replaceChildren(...visiveis.map((a) => {
        const ja = jaNaTurma.has(a.id);
        const c = el('input', { type: 'checkbox', checked: ja || escolhidos.has(a.id), disabled: ja });
        c.addEventListener('change', () => { if (c.checked) escolhidos.set(a.id, a); else escolhidos.delete(a.id); atualizar(); });
        return el('li', {}, el('label', { class: `adm-t-check${ja ? ' is-ja' : ''}` }, c, el('span', { text: a.nome || 'Sem nome' }), el('small', { text: ja ? 'já está na turma' : a.email })));
      }));
      if (!visiveis.length) lista.append(el('li', { class: 'adm-vazio', text: 'Nenhum estudante encontrado.' }));
    };
    busca.addEventListener('input', pintar);
    todos.addEventListener('click', () => { visiveis.filter((a) => !jaNaTurma.has(a.id)).forEach((a) => escolhidos.set(a.id, a)); pintar(); atualizar(); });
    confirmarBtn.addEventListener('click', async () => {
      carregando(confirmarBtn, true, 'Adicionando…');
      try {
        const n = await rpc('admin_turma_alunos_adicionar', { p_turma: t.id, p_alunos: [...escolhidos.keys()] });
        dlg.close(); toast(n ? `${n} estudante${n > 1 ? 's' : ''} adicionado${n > 1 ? 's' : ''}.` : 'Ninguém novo para adicionar.');
        detalhe(t.id, 'estudantes');
      } catch (e) { carregando(confirmarBtn, false); toast(erroTexto(e), true); }
    });
    pintar();
  }

  async function abaProfessores(t, corpo) {
    corpo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando…' }));
    let profs;
    try { profs = await professoresAprovados(); } catch (e) { corpo.replaceChildren(el('p', { class: 'adm-erro', text: erroTexto(e) })); return; }
    const atuais = t.professores || [];
    const salvarEquipe = async (resp, aux, botao, texto) => {
      carregando(botao, true);
      try {
        await rpc('admin_turma_salvar', { p_turma: t.id, p_responsavel: resp, p_auxiliares: aux, p_dados: { nome: t.nome, descricao: t.descricao, disciplina: t.disciplina, etapa: t.etapa, serie: t.serie, periodo: t.periodo, inicio: t.inicio || '', fim: t.fim || '', situacao: t.situacao } });
        toast(texto); detalhe(t.id, 'professores');
      } catch (e) { carregando(botao, false); toast(erroTexto(e), true); }
    };
    const respId = responsavel(t)?.id || null;
    const auxIds = atuais.filter((p) => p.papel !== 'responsavel').map((p) => p.id);
    const turmasDe = (pid) => estado.turmas.filter((x) => x.id !== t.id && x.situacao !== 'archived' && (x.professores || []).some((p) => p.id === pid)).map((x) => x.nome);
    const linhas = atuais.map((p) => {
      const outras = turmasDe(p.id);
      const acoes = el('div', { class: 'adm-acoes' });
      if (p.papel !== 'responsavel') acoes.append(el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Tornar responsável', onclick: (e) => salvarEquipe(p.id, [...auxIds.filter((x) => x !== p.id), ...(respId ? [respId] : [])], e.currentTarget, `${p.nome} agora é o responsável.`) }));
      acoes.append(el('button', { type: 'button', class: 'adm-t-icone-acao', 'aria-label': `Remover ${p.nome} da turma`, title: 'Remover da turma', onclick: async (e) => {
        const b = e.currentTarget;
        const c = await confirmar({ titulo: `Remover ${p.nome}?`, texto: 'O professor perde o acesso a esta turma. As atividades criadas por ele continuam.', botao: 'Remover', perigo: true });
        if (c.ok) salvarEquipe(p.papel === 'responsavel' ? null : respId, auxIds.filter((x) => x !== p.id), b, `${p.nome} saiu da turma.`);
      } }, svg('fechar')));
      return el('li', {}, el('div', { class: 'adm-t-pessoa' }, el('span', { class: 'adm-avatar', 'aria-hidden': 'true', text: (p.nome || 'P')[0].toUpperCase() }),
        el('div', {}, el('button', { type: 'button', class: 'adm-link adm-nome', text: p.nome, onclick: () => abrirFicha(p.id) }),
          el('small', { text: `${p.papel === 'responsavel' ? 'Responsável' : 'Auxiliar'}${outras.length ? ` · também em ${outras.join(', ')}` : ''}` }))), acoes);
    });
    const livres = profs.filter((p) => !atuais.some((a) => a.id === p.id));
    const escolha = el('select', { 'aria-label': 'Professor aprovado para adicionar' }, el('option', { value: '', text: livres.length ? 'Escolha um professor aprovado' : 'Todos os professores aprovados já estão aqui' }), ...livres.map((p) => el('option', { value: p.id, text: `${p.nome} · ${p.email}` })));
    const papel = el('select', { 'aria-label': 'Função na turma' }, el('option', { value: 'auxiliar', text: 'como auxiliar' }), el('option', { value: 'responsavel', text: 'como responsável' }));
    const add = el('button', { type: 'button', class: 'button button-primary adm-botao-p', text: 'Adicionar', disabled: !livres.length });
    add.addEventListener('click', () => {
      if (!escolha.value) { escolha.focus(); return; }
      const nome = livres.find((p) => p.id === escolha.value)?.nome || 'Professor';
      if (papel.value === 'responsavel') salvarEquipe(escolha.value, [...auxIds, ...(respId ? [respId] : [])], add, `${nome} entrou como responsável.`);
      else salvarEquipe(respId, [...auxIds, escolha.value], add, `${nome} entrou como auxiliar.`);
    });
    corpo.replaceChildren(
      atuais.length ? el('ul', { class: 'adm-t-pessoas', role: 'list' }, ...linhas) : vazio('Nenhum professor vinculado', 'Adicione um professor aprovado como responsável.'),
      el('div', { class: 'adm-t-adicionar' }, el('h3', { text: 'Adicionar professor' }),
        el('p', { class: 'adm-nota', text: 'Só professores aprovados pelo administrador aparecem aqui; o banco recusa qualquer outro.' }),
        el('div', { class: 'adm-t-linha-form' }, escolha, papel, add)));
  }

  async function abaMateriais(t, corpo) {
    corpo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando…' }));
    const [rec, aulas, avisos] = await Promise.all([
      supabase.from('class_resources').select('id,title,description,resource_url,created_at').eq('classroom_id', t.id).order('created_at', { ascending: false }),
      supabase.from('class_lessons').select('id,title,position,is_published,created_at').eq('classroom_id', t.id).order('position'),
      supabase.from('class_announcements').select('id,title,created_at,is_important').eq('classroom_id', t.id).order('created_at', { ascending: false }).limit(10)]);
    const erro = rec.error || aulas.error || avisos.error;
    const { PAGINAS } = await import('/navegacao/mapa-do-site.js');
    if (erro) { corpo.replaceChildren(el('p', { class: 'adm-erro', text: erroTexto(erro) })); return; }
    const bloco = (titulo, itens, vazioTxt, linha) => el('section', { class: 'adm-t-secao' }, el('h3', {}, titulo, ' ', el('span', { class: 'adm-t-aba-num', text: num(itens.length) })),
      itens.length ? el('ul', { class: 'adm-t-itens', role: 'list' }, ...itens.map(linha)) : el('p', { class: 'adm-nota', text: vazioTxt }));
    const urlSegura = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
    corpo.replaceChildren(
      el('p', { class: 'adm-nota', text: 'Professores com permissão publicam aulas, materiais e avisos pela página da turma. Aqui você acompanha o que já foi publicado.' }),
      bloco('Aulas da turma', aulas.data || [], 'Nenhuma aula publicada.', (a) => el('li', {}, el('strong', { text: a.title }), el('small', { text: `${a.is_published ? 'Publicada' : 'Rascunho'} · ${data(a.created_at)}` }))),
      bloco('Materiais', rec.data || [], 'Nenhum material enviado.', (r) => el('li', {}, urlSegura(r.resource_url) ? el('a', { href: urlSegura(r.resource_url), target: '_blank', rel: 'noopener noreferrer', text: r.title }) : el('strong', { text: r.title }), el('small', { text: [r.description, data(r.created_at)].filter(Boolean).join(' · ') }))),
      bloco('Avisos recentes', avisos.data || [], 'Nenhum aviso.', (a) => {
        const chk = el('input', { type: 'checkbox', checked: a.is_important });
        chk.addEventListener('change', async () => {
          const { error: e } = await supabase.from('class_announcements').update({ is_important: chk.checked }).eq('id', a.id);
          if (e) { chk.checked = !chk.checked; toast(erroTexto(e), true); } else toast(chk.checked ? 'Aviso fixado como importante no mural.' : 'Aviso desafixado.');
        });
        return el('li', {}, el('strong', { text: a.title }), el('small', { text: data(a.created_at) }), el('label', { class: 'adm-t-check' }, chk, el('span', { text: 'Importante (fixa no topo do mural)' })));
      }),
      await blocoLabs(t, PAGINAS),
      el('a', { class: 'button button-outline adm-botao-p', href: `/turma/?id=${encodeURIComponent(t.id)}`, text: 'Abrir a página da turma' }));
  }

  async function blocoLabs(t, PAGINAS) {
    const secao = el('section', { class: 'adm-t-secao' });
    const desenhar = async () => {
      const { data: labs, error } = await supabase.from('class_labs').select('id,lab,instructions,created_at').eq('classroom_id', t.id).order('created_at', { ascending: false });
      if (error) { secao.replaceChildren(el('h3', { text: 'Laboratórios recomendados' }), el('p', { class: 'adm-erro', text: erroTexto(error) })); return; }
      const usados = new Set((labs || []).map((x) => x.lab));
      const escolha = el('select', { id: 'adm-t-lab', 'aria-label': 'Laboratório' }, el('option', { value: '', text: 'Escolha um laboratório' }),
        ...LABS.filter((k) => PAGINAS[k] && !usados.has(k)).map((k) => el('option', { value: k, text: PAGINAS[k].tituloLongo || PAGINAS[k].titulo })));
      const instr = el('textarea', { rows: '2', maxlength: '2000', placeholder: 'Orientação para os estudantes (opcional)', 'aria-label': 'Orientação para os estudantes' });
      const add = el('button', { type: 'button', class: 'button button-primary adm-botao-p', text: 'Recomendar' });
      add.addEventListener('click', async () => {
        if (!escolha.value) { toast('Escolha um laboratório.', true); return; }
        carregando(add, true);
        const { error: e } = await supabase.from('class_labs').insert({ classroom_id: t.id, lab: escolha.value, instructions: instr.value.trim() });
        carregando(add, false);
        if (e) { toast(erroTexto(e), true); return; }
        toast('Laboratório recomendado. Os estudantes recebem um aviso.'); desenhar();
      });
      secao.replaceChildren(el('h3', {}, 'Laboratórios recomendados ', el('span', { class: 'adm-t-aba-num', text: num((labs || []).length) })),
        (labs || []).length ? el('ul', { class: 'adm-t-itens', role: 'list' }, ...labs.map((x) => {
          const rem = el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Remover' });
          rem.addEventListener('click', async () => {
            const { error: e } = await supabase.from('class_labs').delete().eq('id', x.id);
            if (e) toast(erroTexto(e), true); else { toast('Recomendação removida.'); desenhar(); }
          });
          return el('li', {}, el('strong', { text: PAGINAS[x.lab]?.titulo || x.lab }), el('small', { text: [x.instructions, data(x.created_at)].filter(Boolean).join(' · ') }), rem);
        })) : el('p', { class: 'adm-nota', text: 'Nenhum laboratório recomendado. Eles aparecem na aba Laboratórios da turma, para os estudantes.' }),
        el('div', { class: 'adm-t-linha-form' }, escolha, instr, add));
    };
    await desenhar();
    return secao;
  }

  async function abaAtividades(t, corpo) {
    corpo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando…' }));
    const { data: ligacoes, error } = await supabase.from('classroom_activities').select('activity_id,due_at,created_at').eq('classroom_id', t.id).order('created_at', { ascending: false });
    if (error) { corpo.replaceChildren(el('p', { class: 'adm-erro', text: erroTexto(error) })); return; }
    const ids = (ligacoes || []).map((x) => x.activity_id);
    let ativs = []; let envios = [];
    if (ids.length) {
      const [a, e] = await Promise.all([supabase.from('activities').select('id,title,subject,approval_status,is_published,allow_files').in('id', ids), supabase.from('activity_submissions').select('activity_id').eq('classroom_id', t.id)]);
      ativs = a.data || []; envios = e.data || [];
    }
    const ROT = { draft: ['Rascunho', 'neutro'], pending: ['Aguardando aprovação', 'aviso'], approved: ['Aprovada', 'ok'], changes_requested: ['Ajustes pedidos', 'aviso'], rejected: ['Recusada', 'erro'] };
    corpo.replaceChildren(
      ids.length ? el('div', { class: 'adm-tabela-rolagem' }, el('table', { class: 'adm-tabela' },
        el('thead', {}, el('tr', {}, ...['Atividade', 'Prazo', 'Envios', 'Situação', 'Aceita arquivos'].map((x, i) => el('th', { class: i === 2 ? 'num' : null, text: x })))),
        el('tbody', {}, ...(ligacoes || []).map((l) => {
          const a = ativs.find((x) => x.id === l.activity_id) || {};
          const [rot, tipo] = a.is_published ? ['Publicada', 'ok'] : ROT[a.approval_status] || ['—', ''];
          return el('tr', {}, el('td', {}, el('strong', { text: a.title || 'Atividade' }), el('small', { text: a.subject || '' })), el('td', { text: l.due_at ? dataHora(l.due_at) : 'Sem prazo' }),
            el('td', { class: 'num', text: `${num(envios.filter((x) => x.activity_id === l.activity_id).length)} / ${num(t.alunos)}` }), el('td', {}, selo(rot, tipo)),
            el('td', {}, a.id ? (() => {
              const chk = el('input', { type: 'checkbox', checked: Boolean(a.allow_files), 'aria-label': `${a.title}: aceitar arquivos na entrega` });
              chk.addEventListener('change', async () => {
                const { error: e } = await supabase.from('activities').update({ allow_files: chk.checked }).eq('id', a.id);
                if (e) { chk.checked = !chk.checked; toast(erroTexto(e), true); } else toast(chk.checked ? 'Estudantes podem anexar arquivos (até 5, 20 MB cada).' : 'Entrega só por texto.');
              });
              return chk;
            })() : null));
        })))) : vazio('Nenhuma atividade nesta turma', 'Compartilhe uma atividade com a turma pela página de Atividades.'),
      el('a', { class: 'adm-link', href: '#atividades', text: 'Ir para Atividades', onclick: (e) => { e.preventDefault(); irParaPagina('atividades'); } }));
  }

  async function abaConfig(t, corpo) {
    corpo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando…' }));
    const { data: perm, error } = await supabase.from('class_permissions').select('*').eq('classroom_id', t.id).maybeSingle();
    if (error) { corpo.replaceChildren(el('p', { class: 'adm-erro', text: erroTexto(error) })); return; }
    // código de convite
    const ativo = el('input', { type: 'checkbox', role: 'switch', id: 'adm-t-cod-ativo', checked: t.codigo_ativo });
    const validade = el('input', { type: 'datetime-local', id: 'adm-t-cod-val' });
    if (t.codigo_validade) { const d = new Date(t.codigo_validade); validade.value = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); }
    const codigo = el('code', { class: 'adm-t-codigo adm-t-codigo-g', text: t.codigo });
    const msgCod = el('p', { class: 'adm-t-msg', role: 'status', 'aria-live': 'polite' });
    const salvarCod = async (renovar, botao) => {
      if (validade.value && new Date(validade.value) <= new Date()) { msgCod.textContent = 'A validade precisa ser uma data futura.'; return; }
      if (renovar) { const c = await confirmar({ titulo: 'Gerar um código novo?', texto: 'O código atual para de funcionar na hora. Quem já está na turma continua.', botao: 'Gerar novo código' }); if (!c.ok) return; }
      carregando(botao, true);
      try {
        const r = await rpc('admin_turma_codigo', { p_turma: t.id, p_ativo: ativo.checked, p_validade: validade.value ? new Date(validade.value).toISOString() : null, p_renovar: renovar });
        Object.assign(t, { codigo: r.codigo, codigo_ativo: r.ativo, codigo_validade: r.validade });
        codigo.textContent = r.codigo; msgCod.textContent = renovar ? 'Código novo gerado.' : 'Convite atualizado.';
      } catch (e) { msgCod.textContent = erroTexto(e); }
      carregando(botao, false);
    };
    const btnSalvarCod = el('button', { type: 'button', class: 'button button-primary adm-botao-p', text: 'Salvar convite' });
    btnSalvarCod.addEventListener('click', () => salvarCod(false, btnSalvarCod));
    const btnRenovar = el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Gerar código novo' });
    btnRenovar.addEventListener('click', () => salvarCod(true, btnRenovar));
    const copiar = el('button', { type: 'button', class: 'adm-t-icone-acao', 'aria-label': 'Copiar código', title: 'Copiar código' }, svg('copiar'));
    copiar.addEventListener('click', async () => { try { await navigator.clipboard.writeText(codigo.textContent); toast('Código copiado.'); } catch { toast('Não foi possível copiar; selecione o código.', true); } });
    // permissões
    const caixas = PERMISSOES.map(([k, rot]) => el('label', { class: 'adm-t-check' }, el('input', { type: 'checkbox', name: k, checked: Boolean(perm?.[k]) }), el('span', { text: rot })));
    const msgPerm = el('p', { class: 'adm-t-msg', role: 'status', 'aria-live': 'polite' });
    const btnPerm = el('button', { type: 'button', class: 'button button-primary adm-botao-p', text: 'Salvar permissões' });
    btnPerm.addEventListener('click', async () => {
      const v = (k) => caixas.find((c) => c.querySelector('input').name === k).querySelector('input').checked;
      carregando(btnPerm, true);
      try {
        await rpc('admin_set_class_permissions', { p_classroom: t.id, p_can_create_activities: v('can_create_activities'), p_can_edit_activities: v('can_edit_activities'), p_can_publish_activities: v('can_publish_activities'), p_require_activity_approval: v('require_activity_approval'), p_can_create_lessons: v('can_create_lessons'), p_can_edit_lessons: v('can_edit_lessons'), p_can_send_materials: v('can_send_materials'), p_can_view_progress: v('can_view_progress') });
        msgPerm.textContent = 'Permissões salvas.';
      } catch (e) { msgPerm.textContent = erroTexto(e); }
      carregando(btnPerm, false);
    });
    const hist = el('ol', { class: 'adm-t-historico' }, el('li', { class: 'adm-nota', text: 'Carregando…' }));
    const { data: aparencia } = await supabase.from('classrooms').select('cover').eq('id', t.id).maybeSingle();
    const capaSel = el('select', { id: 'adm-t-capa' }, ...CAPAS.map(([v, r]) => el('option', { value: v, text: r, selected: (aparencia?.cover || '') === v })));
    const msgCapa = el('p', { class: 'adm-t-msg', role: 'status', 'aria-live': 'polite' });
    capaSel.addEventListener('change', async () => {
      const { error: e } = await supabase.from('classrooms').update({ cover: capaSel.value }).eq('id', t.id);
      msgCapa.textContent = e ? erroTexto(e) : 'Capa salva. Os estudantes já veem a nova capa.';
    });
    corpo.replaceChildren(
      el('section', { class: 'adm-t-secao' }, el('h3', { text: 'Capa da turma' }),
        el('div', { class: 'adm-t-campo' }, el('label', { for: 'adm-t-capa', text: 'Desenho da capa nos cartões e na página da turma' }), capaSel), msgCapa),
      el('section', { class: 'adm-t-secao' }, el('h3', { text: 'Código de convite' }),
        el('p', { class: 'adm-nota', text: 'Estudantes com conta ativa entram digitando o código. A entrada só funciona com a turma ativa, o código ligado e dentro da validade e das datas da turma; tentativas erradas são limitadas.' }),
        el('div', { class: 'adm-t-codigo-linha' }, codigo, copiar),
        el('label', { class: 'adm-t-check', for: 'adm-t-cod-ativo' }, ativo, el('span', { text: 'Aceitar entradas pelo código' })),
        el('div', { class: 'adm-t-campo' }, el('label', { for: 'adm-t-cod-val', text: 'Válido até (opcional)' }), validade, el('small', { text: 'Deixe vazio para não expirar.' })),
        el('div', { class: 'adm-acoes' }, btnSalvarCod, btnRenovar), msgCod),
      el('section', { class: 'adm-t-secao' }, el('h3', { text: 'O que os professores podem fazer' }), el('div', { class: 'adm-t-checks' }, ...caixas), el('div', { class: 'adm-acoes' }, btnPerm), msgPerm),
      el('section', { class: 'adm-t-secao' }, el('h3', { text: 'Histórico de alterações' }), hist));
    try {
      const h = await rpc('admin_turma_historico', { p_turma: t.id });
      const TAB = { classrooms: 'turma', teacher_classrooms: 'professor', student_classrooms: 'estudante', class_permissions: 'permissões' };
      const OP = { INSERT: { classrooms: 'Criou a turma', teacher_classrooms: 'Vinculou', student_classrooms: 'Adicionou', class_permissions: 'Criou as permissões' }, DELETE: { classrooms: 'Excluiu', teacher_classrooms: 'Desvinculou', student_classrooms: 'Removeu', class_permissions: 'Apagou as permissões' } };
      const valor = (v) => (v === true ? 'sim' : v === false ? 'não' : v === null || v === undefined || v === '' ? '—' : SITUACAO[v]?.[0] || ({ responsavel: 'responsável', auxiliar: 'auxiliar' })[v] || String(v));
      hist.replaceChildren(...(h || []).map((x) => {
        const texto = x.operacao === 'UPDATE'
          ? Object.entries(x.mudancas || {}).map(([k, m]) => `${CAMPOS_HIST[k] || k.replace(/_/g, ' ')}: ${valor(m.antes)} → ${valor(m.depois)}`).join(' · ') || `Alterou ${TAB[x.tabela] || x.tabela}`
          : `${OP[x.operacao]?.[x.tabela] || x.operacao} ${x.tabela === 'classrooms' || x.tabela === 'class_permissions' ? '' : `${TAB[x.tabela]} ${x.pessoa || ''}`}`.trim();
        return el('li', {}, el('span', { class: 'adm-t-hist-quando', text: dataHora(x.ocorrido_em) }), el('span', {}, el('strong', { text: x.ator }), ` · ${texto}`));
      }));
      if (!(h || []).length) hist.replaceChildren(el('li', { class: 'adm-nota', text: 'Nenhuma alteração registrada.' }));
    } catch (e) { hist.replaceChildren(el('li', { class: 'adm-erro', text: erroTexto(e) })); }
  }

  /* ================================================================ ações */
  async function mudarSituacao(t, s, botao) {
    const arquivar = s === 'archived';
    const c = await confirmar({ titulo: arquivar ? `Arquivar ${t.nome}?` : `Reativar ${t.nome}?`, texto: arquivar ? 'A turma sai da lista principal, deixa de aceitar entradas pelo código e os professores param de publicar nela. Nada é apagado.' : 'A turma volta a ficar ativa.', botao: arquivar ? 'Arquivar' : 'Reativar' });
    if (!c.ok) return;
    carregando(botao, true);
    try { await rpc('admin_turma_situacao', { p_turma: t.id, p_situacao: s }); toast(arquivar ? 'Turma arquivada.' : 'Turma reativada.'); detalhe(t.id); }
    catch (e) { carregando(botao, false); toast(erroTexto(e), true); }
  }
  async function duplicar(t) {
    const nome = el('input', { id: 'adm-t-dup-nome', maxlength: '100' }); nome.value = `${t.nome} (cópia)`;
    const comProfs = el('input', { type: 'checkbox', checked: true });
    const comAlunos = el('input', { type: 'checkbox' });
    const msg = el('p', { class: 'adm-t-msg', role: 'alert' });
    const ok = el('button', { type: 'button', class: 'button button-primary adm-botao-p', text: 'Duplicar' });
    const dlg = el('dialog', { class: 'adm-dialogo', 'aria-labelledby': 'adm-t-dup-titulo' }, el('div', { class: 'adm-dialogo-corpo' },
      el('h2', { id: 'adm-t-dup-titulo', text: 'Duplicar turma' }),
      el('p', { text: 'A cópia leva os dados e as permissões, com um código de convite novo.' }),
      el('div', { class: 'adm-t-campo' }, el('label', { for: 'adm-t-dup-nome', text: 'Nome da nova turma' }), nome),
      el('label', { class: 'adm-t-check' }, comProfs, el('span', { text: 'Copiar os professores' })),
      el('label', { class: 'adm-t-check' }, comAlunos, el('span', { text: `Copiar os ${num(t.alunos)} estudantes` })), msg,
      el('div', { class: 'adm-acoes' }, el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Cancelar', onclick: () => dlg.close() }), ok)));
    dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); dlg.showModal(); nome.select();
    ok.addEventListener('click', async () => {
      carregando(ok, true);
      try { const id = await rpc('admin_turma_duplicar', { p_turma: t.id, p_nome: nome.value.trim(), p_professores: comProfs.checked, p_alunos: comAlunos.checked }); dlg.close(); toast('Turma duplicada.'); irParaPagina(`turmas/${id}`, true); }
      catch (e) { carregando(ok, false); msg.textContent = erroTexto(e); }
    });
  }
  async function excluir(t) {
    const campo = el('input', { id: 'adm-t-exc', autocomplete: 'off', spellcheck: 'false' });
    const ok = el('button', { type: 'button', class: 'button adm-botao-perigo adm-botao-p', text: 'Excluir para sempre', disabled: true });
    const msg = el('p', { class: 'adm-t-msg', role: 'alert' });
    const dlg = el('dialog', { class: 'adm-dialogo', 'aria-labelledby': 'adm-t-exc-titulo' }, el('div', { class: 'adm-dialogo-corpo' },
      el('h2', { id: 'adm-t-exc-titulo', text: `Excluir ${t.nome}?` }),
      el('p', { text: `Apaga a turma, as ${num(t.alunos)} matrículas, as aulas, os materiais, os avisos e os envios de atividades desta turma. Não dá para desfazer. Se só quiser tirá-la de uso, arquive.` }),
      el('div', { class: 'adm-t-campo' }, el('label', { for: 'adm-t-exc', text: `Digite o código ${t.codigo} para confirmar` }), campo), msg,
      el('div', { class: 'adm-acoes' }, el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Cancelar', onclick: () => dlg.close() }), ok)));
    campo.addEventListener('input', () => { ok.disabled = campo.value.trim().toUpperCase() !== t.codigo; });
    dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); dlg.showModal(); campo.focus();
    ok.addEventListener('click', async () => {
      carregando(ok, true);
      const { error } = await supabase.from('classrooms').delete().eq('id', t.id);
      if (error) { carregando(ok, false); msg.textContent = erroTexto(error); return; }
      dlg.close(); toast('Turma excluída.'); estado.turmas = estado.turmas.filter((x) => x.id !== t.id); irParaPagina('turmas', true);
    });
  }

  /* rota: "" (lista) ou "<id>[/aba]" */
  function rota(sub) {
    const [id, aba] = String(sub || '').split('/');
    if (id && /^[0-9a-f-]{36}$/i.test(id)) { if (id !== atualId || aba) detalhe(id, aba || 'geral'); }
    else lista();
  }
  return { rota };
}
