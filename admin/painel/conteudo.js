/* Painel administrativo — etapa 2 (09/12/2026).
   Páginas: Gerenciador de conteúdo, Transmissões (agenda), Cursos e módulos, Central de downloads
   (categorias, capas, envio), Laboratórios (cadastro), Banco de questões (listas, importar, exportar)
   e PIX (alteração confirmada e histórico). Toda regra é conferida no banco (RLS + funções admin_*).
   Texto vindo do banco entra só por textContent. */

const BUCKET = 'downloads';
const IMG_TIPOS = ['image/png', 'image/jpeg', 'image/webp'];
const AREAS = { fisica: 'Física', quimica: 'Química', matematica: 'Matemática', biologia: 'Biologia', astronomia: 'Astronomia', outra: 'Outra' };
const VISIB = { public: 'Todos (até sem conta)', students: 'Estudantes e professores', teachers: 'Somente professores' };
const TIPOS = { animacao: 'Animação', curso: 'Curso', download: 'Download', laboratorio: 'Laboratório', transmissao: 'Transmissão', lista: 'Lista de exercícios', questao: 'Questão' };
const DIFICULDADES = ['Fácil', 'Média', 'Difícil'];

export function criarConteudo({ supabase, rpc, erroTexto, u, user, irParaPagina }) {
  const { el, svg, num, data, dataHora, selo, carregando, baixarCsv, confirmar } = u;

  /* ------------------------------------------------------------ utilitários comuns */
  const toast = (texto, erro = false) => {
    const n = el('div', { class: `adm-toast${erro ? ' is-erro' : ''}`, role: erro ? 'alert' : 'status', text: texto });
    document.body.append(n); requestAnimationFrame(() => n.classList.add('is-visivel'));
    setTimeout(() => { n.classList.remove('is-visivel'); setTimeout(() => n.remove(), 300); }, 3600);
  };
  const vazio = (icone, titulo, texto, acao) => el('div', { class: 'adm-t-vazio' }, svg(icone, 'adm-ic adm-t-vazio-ic'), el('strong', { text: titulo }), texto ? el('p', { text: texto }) : null, acao || null);
  const erroBox = (e, tentar) => el('div', { class: 'adm-erro', role: 'alert' }, el('p', { text: erroTexto(e) }), tentar ? el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Tentar de novo', onclick: tentar }) : null);
  const botao = (texto, classe, fn, icone) => { const b = el('button', { type: 'button', class: classe }, icone ? svg(icone) : null, texto); b.addEventListener('click', () => fn(b)); return b; };
  const primario = (texto, fn, icone) => botao(texto, 'button button-primary adm-botao-p', fn, icone);
  const secundario = (texto, fn, icone) => botao(texto, 'button button-outline adm-botao-p', fn, icone);
  const acao = (texto, icone, fn, perigo) => botao(texto, `adm-t-acao${perigo ? ' is-perigo' : ''}`, fn, icone);
  let seq = 0;
  const campo = (rotulo, controle, ajuda, largo) => {
    const id = controle.id || `adm-c-${++seq}`; controle.id = id;
    return el('div', { class: `adm-t-campo${largo ? ' is-largo' : ''}` }, el('label', { for: id, text: rotulo }), controle, ajuda ? el('small', { text: ajuda }) : null);
  };
  const entrada = (attrs = {}) => el('input', { type: 'text', ...attrs });
  const area = (attrs = {}) => el('textarea', { rows: '3', ...attrs });
  const escolha = (opcoes, valor, attrs = {}) => el('select', attrs, ...opcoes.map(([v, t]) => el('option', { value: v, text: t, selected: String(v) === String(valor ?? '') })));
  const marca = (rotulo, marcado, ajuda) => { const i = el('input', { type: 'checkbox', checked: Boolean(marcado) }); return { input: i, no: el('label', { class: 'adm-t-check' }, i, el('span', {}, rotulo, ajuda ? el('small', { text: ajuda }) : null)) }; };
  const msg = () => el('p', { class: 'adm-t-msg', role: 'status', 'aria-live': 'polite' });
  const definir = (no, texto, erro) => { no.textContent = texto; no.dataset.estado = erro ? 'erro' : 'ok'; };
  const tamanho = (b) => (b == null ? '—' : b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
  const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const slugDe = (t) => semAcento(t).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const idYoutube = (u2) => { const m = String(u2 || '').match(/(?:youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : ''; };
  const URL_YT = /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\/[^\s<>"]+$/;
  const paraLocal = (iso) => { const d = iso ? new Date(iso) : null; if (!d || Number.isNaN(d.getTime())) return ''; const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

  /* gaveta lateral (mesmo visual da página de turmas) */
  function gaveta(titulo, { largo } = {}) {
    const corpo = el('div', { class: 'adm-t-form' });
    const fechar = el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': 'Fechar' }, svg('fechar'));
    const idT = `adm-g-${++seq}`;
    const dlg = el('dialog', { class: `adm-ficha adm-t-gaveta${largo ? ' adm-g-larga' : ''}`, 'aria-labelledby': idT },
      el('div', { class: 'adm-ficha-topo' }, el('h2', { id: idT, text: titulo }), fechar), corpo);
    let sujo = false;
    corpo.addEventListener('input', () => { sujo = true; });
    fechar.addEventListener('click', () => dlg.close());
    dlg.addEventListener('cancel', (e) => { if (sujo && !window.confirm('Descartar as alterações?')) e.preventDefault(); });
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg); dlg.showModal();
    return { dlg, corpo, fechar: () => { sujo = false; dlg.close(); } };
  }
  const rodape = (...b) => el('div', { class: 'adm-t-acoes-form' }, ...b);
  const conf = async (titulo, texto, botaoTxt = 'Confirmar', perigo = true) => (await conf({ titulo, texto, botao: botaoTxt, perigo })).ok;

  /* lê imagem (capa) com validação */
  function validarImagem(file, maxMb = 2) {
    if (!file) return 'Escolha uma imagem.';
    if (!IMG_TIPOS.includes(file.type)) return 'A capa precisa ser PNG, JPG ou WebP.';
    if (file.size > maxMb * 1048576) return `A capa pode ter até ${maxMb} MB.`;
    return '';
  }
  async function enviarCapa(pasta, file) {
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const caminho = `capas/${pasta}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(caminho, file, { upsert: false, contentType: file.type });
    if (error) throw error;
    return caminho;
  }
  const urlsAssinadas = new Map();
  async function urlCapa(caminho) {
    if (!caminho) return '';
    if (urlsAssinadas.has(caminho)) return urlsAssinadas.get(caminho);
    const { data: d } = await supabase.storage.from(BUCKET).createSignedUrl(caminho, 3600);
    const url = d?.signedUrl || '';
    urlsAssinadas.set(caminho, url);
    return url;
  }
  function miniCapa(caminho, classe = 'adm-c-capa') {
    const box = el('span', { class: classe, 'aria-hidden': 'true' });
    if (caminho) urlCapa(caminho).then((url) => { if (url) box.append(el('img', { src: url, alt: '', loading: 'lazy' })); });
    return box;
  }
  /* campo de capa com prévia; devolve { no, arquivo(), remover } */
  function campoCapa(atual, pasta) {
    const input = el('input', { type: 'file', accept: IMG_TIPOS.join(',') });
    const previa = el('div', { class: 'adm-c-capa-previa' });
    const aviso = el('small', { text: 'PNG, JPG ou WebP, até 2 MB. Proporção 16:9 fica melhor.' });
    let arquivo = null; let remover = false;
    const mostrar = (url) => { previa.replaceChildren(url ? el('img', { src: url, alt: 'Prévia da capa' }) : el('span', { text: 'Sem capa' })); };
    if (atual) urlCapa(atual).then(mostrar); else mostrar('');
    const limpar = el('button', { type: 'button', class: 'adm-link', text: 'Remover capa', hidden: !atual });
    limpar.addEventListener('click', () => { arquivo = null; remover = true; input.value = ''; mostrar(''); limpar.hidden = true; });
    input.addEventListener('change', () => {
      const f = input.files[0]; const erro = validarImagem(f);
      if (erro) { aviso.textContent = erro; aviso.dataset.estado = 'erro'; input.value = ''; return; }
      aviso.textContent = `${f.name} (${tamanho(f.size)})`; aviso.dataset.estado = '';
      arquivo = f; remover = false; limpar.hidden = false; mostrar(URL.createObjectURL(f));
    });
    input.id = `adm-c-${++seq}`;
    return {
      no: el('div', { class: 'adm-t-campo is-largo' }, el('label', { for: input.id, text: 'Capa' }), el('div', { class: 'adm-c-capa-linha' }, previa, el('div', {}, input, aviso, limpar))),
      async resolver() { // envia a nova capa se houver; devolve o caminho final (ou null)
        if (arquivo) return enviarCapa(pasta, arquivo);
        if (remover) return null;
        return atual || null;
      },
      mudou: () => Boolean(arquivo) || remover
    };
  }
  async function apagarArquivos(caminhos) { const l = caminhos.filter(Boolean); if (l.length) await supabase.storage.from(BUCKET).remove(l).catch(() => {}); }

  /* ================================================================ GERENCIADOR DE CONTEÚDO */
  function gerenciador(alvo) {
    const f = { tipo: '', situacao: '', busca: '', pagina: 0 };
    const POR = 30;
    const kpis = el('div', { class: 'adm-kpis adm-c-kpis' });
    const fBusca = el('input', { type: 'search', placeholder: 'Buscar por título, banca, assunto…', 'aria-label': 'Buscar conteúdo' });
    const fTipo = escolha([['', 'Todos os tipos'], ...Object.entries(TIPOS)], '', { 'aria-label': 'Tipo' });
    const fSit = escolha([['', 'Publicados e rascunhos'], ['publicado', 'Só publicados'], ['rascunho', 'Só rascunhos']], '', { 'aria-label': 'Situação' });
    const tabela = el('div', { class: 'adm-tabela-rolagem adm-t-tabela' });
    const pag = el('div', { class: 'adm-paginacao' });
    alvo.replaceChildren(
      el('div', { class: 'adm-t-cabeca' }, el('div', {}, el('h2', { class: 'adm-titulo', text: 'Todo o conteúdo do site' }),
        el('p', { class: 'adm-nota', text: 'Animações, cursos, downloads, laboratórios cadastrados, transmissões, listas e questões num só lugar. Publique, tire do ar ou abra para editar.' }))),
      kpis,
      el('div', { class: 'adm-filtros adm-t-barra' }, el('label', { class: 'adm-t-busca' }, svg('busca'), fBusca), fTipo, fSit),
      tabela, pag);
    let timer;
    fBusca.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { f.busca = fBusca.value; f.pagina = 0; carregar(); }, 300); });
    fTipo.addEventListener('change', () => { f.tipo = fTipo.value; f.pagina = 0; carregar(); });
    fSit.addEventListener('change', () => { f.situacao = fSit.value; f.pagina = 0; carregar(); });
    // contagem por tipo
    Promise.all(Object.keys(TIPOS).map(async (t) => {
      const [todos, pub] = await Promise.all([rpc('admin_conteudos', { p_tipo: t, p_limite: 1 }), rpc('admin_conteudos', { p_tipo: t, p_situacao: 'publicado', p_limite: 1 })]);
      return [t, Number(todos?.[0]?.total || 0), Number(pub?.[0]?.total || 0)];
    })).then((linhas) => {
      kpis.replaceChildren(...linhas.map(([t, n, p]) => el('button', { type: 'button', class: 'adm-kpi adm-c-kpi', onclick: () => { fTipo.value = t; f.tipo = t; f.pagina = 0; carregar(); } },
        el('span', { class: 'adm-kpi-rotulo', text: TIPOS[t] }), el('span', { class: 'adm-kpi-valor', text: num(n) }), el('small', { text: `${num(p)} publicado(s)` }))));
    }).catch(() => kpis.replaceChildren());
    const abrir = (r) => {
      const rotas = { animacao: 'animacoes', curso: `cursos/${r.id}`, download: 'downloads', laboratorio: `laboratorios/${r.id}`, transmissao: 'ao-vivo', lista: `questoes/listas/${r.id}` };
      if (r.tipo === 'questao') { location.href = `/admin/questoes/?editar=${encodeURIComponent(r.id)}`; return; }
      irParaPagina(rotas[r.tipo]);
    };
    async function carregar() {
      tabela.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando…' }));
      let linhas;
      try { linhas = await rpc('admin_conteudos', { p_tipo: f.tipo || null, p_busca: f.busca || null, p_situacao: f.situacao || null, p_limite: POR, p_pagina: f.pagina }) || []; }
      catch (e) { tabela.replaceChildren(erroBox(e, carregar)); return; }
      const total = Number(linhas[0]?.total || 0);
      if (!linhas.length) { tabela.replaceChildren(vazio('busca', 'Nada encontrado', 'Mude a busca ou os filtros.')); pag.replaceChildren(); return; }
      tabela.replaceChildren(el('table', { class: 'adm-tabela' },
        el('thead', {}, el('tr', {}, ...['Título', 'Tipo', 'Detalhes', 'Situação', 'Atualizado', ''].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, ...linhas.map((r) => {
          const pub = el('button', { type: 'button', class: 'adm-link', text: r.publicado ? 'Tirar do ar' : 'Publicar' });
          pub.addEventListener('click', async () => {
            if (r.publicado && !(await conf('Tirar do ar?', `"${r.titulo}" deixa de aparecer no site até ser publicado de novo.`, 'Tirar do ar'))) return;
            carregando(pub, true);
            try { await rpc('admin_conteudo_publicar', { p_tipo: r.tipo, p_id: r.id, p_publicar: !r.publicado }); toast(r.publicado ? 'Tirado do ar.' : 'Publicado.'); carregar(); }
            catch (e) { carregando(pub, false); toast(erroTexto(e), true); }
          });
          return el('tr', {},
            el('td', {}, el('button', { type: 'button', class: 'adm-link adm-c-titulo', text: r.titulo || '(sem título)', onclick: () => abrir(r) })),
            el('td', {}, selo(TIPOS[r.tipo] || r.tipo, 'neutro')),
            el('td', { class: 'adm-c-detalhe', text: r.detalhe || '—' }),
            el('td', {}, r.publicado ? selo('Publicado', 'ok') : selo('Rascunho', 'aviso')),
            el('td', { text: data(r.atualizado_em) }),
            el('td', { class: 'adm-c-acoes' }, pub, el('button', { type: 'button', class: 'adm-link', text: 'Abrir', onclick: () => abrir(r) })));
        }))));
      const paginas = Math.max(1, Math.ceil(total / POR));
      pag.replaceChildren(el('span', { text: `${num(total)} item(ns) · página ${f.pagina + 1} de ${paginas}` }),
        el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Anterior', disabled: f.pagina === 0, onclick: () => { f.pagina -= 1; carregar(); } }),
        el('button', { type: 'button', class: 'button button-outline adm-botao-p', text: 'Próxima', disabled: f.pagina + 1 >= paginas, onclick: () => { f.pagina += 1; carregar(); } }));
    }
    carregar();
  }

  /* ================================================================ TRANSMISSÕES */
  function transmissoes(alvo) {
    const lista = el('div', { class: 'adm-c-agenda' });
    alvo.replaceChildren(
      el('div', { class: 'adm-t-cabeca' },
        el('div', {}, el('h2', { class: 'adm-titulo', text: 'Transmissões e agenda' }),
          el('p', { class: 'adm-nota', text: 'Cadastre quantas transmissões quiser, com data e hora. A página inicial mostra a que está no ar, a próxima agendada e, se não houver nenhuma, o vídeo fixado.' })),
        primario('Nova transmissão', () => formulario(), 'mais')),
      lista);
    const situacao = (s) => {
      const agora = Date.now(), ini = new Date(s.starts_at).getTime(), fim = new Date(s.ends_at).getTime();
      if (s.cancelled) return ['cancelada', 'Cancelada', 'neutro'];
      if (!s.is_published) return ['rascunho', 'Rascunho', 'aviso'];
      if (ini <= agora && fim > agora) return ['ao_vivo', 'No ar agora', 'erro'];
      if (ini > agora) return ['agendada', 'Agendada', 'ok'];
      return ['encerrada', 'Encerrada', 'neutro'];
    };
    async function carregar() {
      lista.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando a agenda…' }));
      const { data: itens, error } = await supabase.from('live_streams').select('*').order('starts_at', { ascending: false }).limit(200);
      if (error) { lista.replaceChildren(erroBox(error, carregar)); return; }
      if (!itens.length) { lista.replaceChildren(vazio('aovivo', 'Nenhuma transmissão cadastrada', 'Cadastre a primeira com o link do YouTube e a data.', primario('Nova transmissão', () => formulario(), 'mais'))); return; }
      const grupos = { ao_vivo: [], agendada: [], rascunho: [], encerrada: [], cancelada: [] };
      for (const s of itens) grupos[situacao(s)[0]].push(s);
      grupos.agendada.sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
      const fixada = itens.find((s) => s.pinned);
      const bloco = (titulo, l, nota) => l.length ? el('section', { class: 'adm-t-secao' }, el('h3', {}, titulo, el('span', { class: 'adm-t-aba-num', text: num(l.length) })), nota ? el('p', { class: 'adm-nota', text: nota }) : null, el('ul', { class: 'adm-c-lista', role: 'list' }, ...l.map(linha))) : null;
      lista.replaceChildren(...[
        fixada ? el('div', { class: 'adm-c-fixada' }, svg('aovivo'), el('div', {}, el('strong', { text: 'Fixada na página inicial: ' }), fixada.title, el('small', { text: ' — aparece quando não há transmissão no ar nem agendada.' }))) : el('p', { class: 'adm-nota', text: 'Nenhum vídeo fixado: sem transmissão no ar ou agendada, a seção ao vivo some da página inicial.' }),
        bloco('No ar agora', grupos.ao_vivo), bloco('Próximas', grupos.agendada), bloco('Rascunhos', grupos.rascunho, 'Não aparecem no site.'),
        bloco('Encerradas', grupos.encerrada.slice(0, 30)), bloco('Canceladas', grupos.cancelada.slice(0, 15))].filter(Boolean));
    }
    function linha(s) {
      const [chave, rot, tipo] = situacao(s);
      const ini = new Date(s.starts_at), fim = new Date(s.ends_at);
      const dur = Math.round((fim - ini) / 60000);
      const acoes = [acao('Editar', 'editar', () => formulario(s))];
      if (chave === 'ao_vivo') acoes.push(acao('Encerrar agora', 'fechar', () => atualizar(s, { ends_at: new Date(Math.max(Date.now(), ini.getTime() + 60000)).toISOString() }, 'Transmissão encerrada.')));
      if (chave === 'agendada' || chave === 'ao_vivo') acoes.push(acao('Cancelar', 'arquivo', async () => { if (await conf('Cancelar a transmissão?', 'Ela sai da página inicial e da agenda. Você pode reativar depois.', 'Cancelar transmissão')) atualizar(s, { cancelled: true }, 'Transmissão cancelada.'); }));
      if (s.cancelled) acoes.push(acao('Reativar', 'arquivo', () => atualizar(s, { cancelled: false }, 'Transmissão reativada.')));
      acoes.push(acao(s.pinned ? 'Desafixar' : 'Fixar na página inicial', 'aovivo', () => fixar(s)));
      acoes.push(acao('Excluir', 'lixeira', async () => {
        if (!(await conf('Excluir a transmissão?', `"${s.title}" será apagada da agenda. O vídeo no YouTube não é afetado.`, 'Excluir'))) return;
        const { error } = await supabase.from('live_streams').delete().eq('id', s.id);
        if (error) toast(erroTexto(error), true); else { toast('Transmissão excluída.'); carregar(); }
      }, true));
      return el('li', { class: `adm-c-item is-${chave}` },
        el('span', { class: 'adm-c-thumb', 'aria-hidden': 'true' }, svg('aovivo')),
        el('div', { class: 'adm-c-item-txt' },
          el('div', { class: 'adm-t-titulo-linha' }, el('strong', { text: s.title }), selo(rot, tipo), s.pinned ? selo('Fixada', 'ok') : null),
          el('p', { class: 'adm-t-meta', text: `${ini.toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${dur} min` }),
          s.description ? el('p', { class: 'adm-c-desc', text: s.description }) : null),
        el('div', { class: 'adm-t-acoes adm-c-item-acoes' }, ...acoes));
    }
    async function atualizar(s, campos, okTxt) {
      const { error } = await supabase.from('live_streams').update({ ...campos, updated_at: new Date().toISOString() }).eq('id', s.id);
      if (error) toast(erroTexto(error), true); else { toast(okTxt); carregar(); }
    }
    async function fixar(s) {
      if (!s.pinned) { const { error } = await supabase.from('live_streams').update({ pinned: false }).eq('pinned', true).neq('id', s.id); if (error) { toast(erroTexto(error), true); return; } }
      atualizar(s, { pinned: !s.pinned }, s.pinned ? 'Vídeo desafixado.' : 'Vídeo fixado na página inicial.');
    }
    function formulario(s) {
      const g = gaveta(s ? 'Editar transmissão' : 'Nova transmissão');
      const titulo = entrada({ maxlength: '140', value: s?.title || '', required: true });
      const url = entrada({ type: 'url', maxlength: '300', value: s?.youtube_url || '', placeholder: 'https://www.youtube.com/watch?v=…', required: true });
      const previa = el('div', { class: 'adm-c-yt' });
      const mostrarPrevia = () => {
        const id = idYoutube(url.value);
        previa.dataset.estado = id ? 'ok' : url.value ? 'erro' : '';
        previa.replaceChildren(...[el('span', { text: id ? `Vídeo reconhecido (código ${id}).` : url.value ? 'Link não reconhecido como vídeo do YouTube.' : 'Cole o link e confira aqui se ele foi reconhecido.' }),
          id ? el('a', { href: `https://www.youtube.com/watch?v=${id}`, target: '_blank', rel: 'noopener noreferrer', class: 'adm-link', text: 'Abrir no YouTube' }) : null].filter(Boolean));
      };
      url.addEventListener('input', mostrarPrevia); mostrarPrevia();
      const desc = area({ maxlength: '1000', rows: '3' }); desc.value = s?.description || '';
      const inicioPadrao = new Date(Date.now() + 864e5); inicioPadrao.setMinutes(0, 0, 0);
      const inicio = entrada({ type: 'datetime-local', value: paraLocal(s?.starts_at || inicioPadrao.toISOString()), required: true });
      const durAtual = s ? Math.round((new Date(s.ends_at) - new Date(s.starts_at)) / 60000) : 60;
      const opcoesDur = [[30, '30 minutos'], [45, '45 minutos'], [60, '1 hora'], [90, '1h30'], [120, '2 horas'], [180, '3 horas'], [240, '4 horas'], [480, '8 horas']];
      if (!opcoesDur.some(([v]) => v === durAtual)) opcoesDur.push([durAtual, `${durAtual} minutos`]);
      const duracao = escolha(opcoesDur, durAtual);
      const pub = marca('Publicada', s ? s.is_published : true, 'Rascunhos não aparecem no site.');
      const fix = marca('Fixar na página inicial', s?.pinned, 'Aparece quando não há transmissão no ar nem agendada. Só um vídeo fica fixado.');
      const m = msg();
      const salvar = primario(s ? 'Salvar' : 'Cadastrar', async (b) => {
        const t = titulo.value.trim(), link = url.value.trim();
        if (t.length < 3) { definir(m, 'O título precisa de pelo menos 3 letras.', true); titulo.focus(); return; }
        if (!URL_YT.test(link) || !idYoutube(link)) { definir(m, 'Cole o link de um vídeo ou transmissão do YouTube (começando com https://).', true); url.focus(); return; }
        const ini = new Date(inicio.value);
        if (Number.isNaN(ini.getTime())) { definir(m, 'Informe a data e a hora de início.', true); inicio.focus(); return; }
        const fim = new Date(ini.getTime() + Number(duracao.value) * 60000);
        carregando(b, true, 'Salvando…');
        try {
          if (fix.input.checked && !s?.pinned) { const r0 = await supabase.from('live_streams').update({ pinned: false }).eq('pinned', true); if (r0.error) throw r0.error; }
          const valores = { title: t, youtube_url: link, description: desc.value.trim(), starts_at: ini.toISOString(), ends_at: fim.toISOString(), is_published: pub.input.checked, pinned: fix.input.checked, updated_at: new Date().toISOString() };
          const { error } = s ? await supabase.from('live_streams').update(valores).eq('id', s.id) : await supabase.from('live_streams').insert(valores);
          if (error) throw error;
          g.fechar(); toast(s ? 'Transmissão atualizada.' : 'Transmissão cadastrada.'); carregar();
        } catch (e) { carregando(b, false); definir(m, erroTexto(e), true); }
      });
      g.corpo.append(
        el('fieldset', {}, el('legend', { text: 'Vídeo' }), campo('Título', titulo, null, true), campo('Link do YouTube', url, 'Pode ser o link da transmissão agendada no YouTube.', true), el('div', { class: 'adm-t-campo is-largo' }, previa), campo('Descrição (opcional)', desc, null, true)),
        el('fieldset', {}, el('legend', { text: 'Agenda' }), campo('Início', inicio, 'Horário de Brasília do seu computador.'), campo('Duração', duracao)),
        el('fieldset', {}, el('legend', { text: 'Exibição' }), el('div', { class: 'adm-t-checks is-largo' }, pub.no, fix.no)),
        m, rodape(secundario('Cancelar', () => g.fechar()), salvar));
      titulo.focus();
    }
    carregar();
  }

  /* ================================================================ CURSOS E MÓDULOS */
  function cursos(alvo) {
    let atual = null;
    async function lista() {
      atual = null;
      alvo.replaceChildren(
        el('div', { class: 'adm-t-cabeca' }, el('div', {}, el('h2', { class: 'adm-titulo', text: 'Cursos e aulas' }),
          el('p', { class: 'adm-nota', text: 'Organize cada curso em módulos e aulas. Os estudantes veem os cursos publicados em Minha área, na ordem definida aqui.' })),
          primario('Novo curso', () => formCurso(), 'mais')),
        el('p', { class: 'adm-nota', role: 'status', text: 'Carregando cursos…' }));
      const [rc, rm, rl] = await Promise.all([
        supabase.from('courses').select('id,title,description,level,cover_path,is_published,position,updated_at').order('position').order('title'),
        supabase.from('course_modules').select('id,course_id'), supabase.from('lessons').select('id,course_id')]);
      const err = rc.error || rm.error || rl.error;
      if (err) { alvo.lastChild.replaceWith(erroBox(err, lista)); return; }
      const conta = (l, id) => (l.data || []).filter((x) => x.course_id === id).length;
      alvo.lastChild.replaceWith(rc.data.length ? el('div', { class: 'adm-c-grade' }, ...rc.data.map((c) => el('article', { class: 'adm-cartao adm-c-cartao' },
        miniCapa(c.cover_path, 'adm-c-capa adm-c-capa-g'),
        el('div', { class: 'adm-c-cartao-txt' },
          el('div', { class: 'adm-t-titulo-linha' }, el('strong', { text: c.title }), c.is_published ? selo('Publicado', 'ok') : selo('Rascunho', 'aviso')),
          el('p', { class: 'adm-t-meta', text: [c.level, `${conta(rm, c.id)} módulo(s)`, `${conta(rl, c.id)} aula(s)`].filter(Boolean).join(' · ') }),
          c.description ? el('p', { class: 'adm-c-desc', text: c.description }) : null),
        el('div', { class: 'adm-t-acoes' }, primario('Abrir', () => irParaPagina(`cursos/${c.id}`)))))) :
        vazio('cursos', 'Nenhum curso ainda', 'Crie o primeiro curso e depois adicione módulos e aulas.', primario('Novo curso', () => formCurso(), 'mais')));
    }
    function formCurso(c) {
      const g = gaveta(c ? 'Dados do curso' : 'Novo curso');
      const titulo = entrada({ maxlength: '140', value: c?.title || '' });
      const desc = area({ maxlength: '2000', rows: '4' }); desc.value = c?.description || '';
      const nivel = entrada({ maxlength: '60', value: c?.level || '', placeholder: 'Ex.: Iniciante' });
      const ordem = entrada({ type: 'number', min: '0', max: '999', value: String(c?.position ?? 0) });
      const capa = campoCapa(c?.cover_path, 'cursos');
      const pub = marca('Publicado', c?.is_published, 'Só cursos publicados aparecem para os estudantes.');
      const m = msg();
      const salvar = primario(c ? 'Salvar' : 'Criar curso', async (b) => {
        const t = titulo.value.trim();
        if (t.length < 2) { definir(m, 'Dê um nome ao curso.', true); titulo.focus(); return; }
        carregando(b, true, 'Salvando…');
        let novaCapa = null;
        try {
          const capaFinal = await capa.resolver();
          if (capa.mudou() && capaFinal) novaCapa = capaFinal;
          const valores = { title: t, description: desc.value.trim(), level: nivel.value.trim(), position: Number(ordem.value) || 0, cover_path: capaFinal, is_published: pub.input.checked, updated_at: new Date().toISOString() };
          const r = c ? await supabase.from('courses').update(valores).eq('id', c.id).select('id').single() : await supabase.from('courses').insert({ ...valores, created_by: user.id }).select('id').single();
          if (r.error) throw r.error;
          if (c && capa.mudou() && c.cover_path) apagarArquivos([c.cover_path]);
          g.fechar(); toast(c ? 'Curso atualizado.' : 'Curso criado. Agora adicione módulos e aulas.');
          irParaPagina(`cursos/${r.data.id}`); if (c) detalhe(c.id);
        } catch (e) { if (novaCapa) apagarArquivos([novaCapa]); carregando(b, false); definir(m, erroTexto(e), true); }
      });
      g.corpo.append(el('fieldset', {}, el('legend', { text: 'Curso' }), campo('Nome', titulo, null, true), campo('Descrição', desc, null, true), campo('Nível', nivel), campo('Ordem na lista', ordem, 'Menor aparece primeiro.'), capa.no, el('div', { class: 'adm-t-checks is-largo' }, pub.no)), m, rodape(secundario('Cancelar', () => g.fechar()), salvar));
      titulo.focus();
    }
    async function detalhe(id) {
      atual = id;
      alvo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Abrindo o curso…' }));
      const [rc, rm, rl] = await Promise.all([
        supabase.from('courses').select('*').eq('id', id).maybeSingle(),
        supabase.from('course_modules').select('*').eq('course_id', id).order('position').order('created_at'),
        supabase.from('lessons').select('id,course_id,module_id,title,body,position,video_url,duration_minutes,created_at').eq('course_id', id).order('position').order('created_at')]);
      const err = rc.error || rm.error || rl.error;
      if (err) { alvo.replaceChildren(erroBox(err, () => detalhe(id))); return; }
      const c = rc.data;
      if (!c) { alvo.replaceChildren(vazio('cursos', 'Curso não encontrado', 'Ele pode ter sido excluído.', secundario('Ver os cursos', () => irParaPagina('cursos')))); return; }
      const modulos = rm.data, aulas = rl.data;
      const aulasDe = (mid) => aulas.filter((a) => (a.module_id || null) === mid);
      const trocar = async (tabela, a, b) => {
        const [r1, r2] = await Promise.all([supabase.from(tabela).update({ position: b.position }).eq('id', a.id), supabase.from(tabela).update({ position: a.position }).eq('id', b.id)]);
        if (r1.error || r2.error) toast(erroTexto(r1.error || r2.error), true); else detalhe(id);
      };
      // garante posições distintas antes de reordenar
      const normalizar = async (tabela, lista2) => { await Promise.all(lista2.map((x, i) => (x.position !== i + 1 ? supabase.from(tabela).update({ position: i + 1 }).eq('id', x.id) : null)).filter(Boolean)); lista2.forEach((x, i) => { x.position = i + 1; }); };
      const mover = async (tabela, lista2, i, d) => { const j = i + d; if (j < 0 || j >= lista2.length) return; await normalizar(tabela, lista2); trocar(tabela, lista2[i], lista2[j]); };
      const linhaAula = (a, i, lista2) => el('li', { class: 'adm-c-aula' },
        el('span', { class: 'adm-c-aula-n', text: String(i + 1) }),
        el('div', { class: 'adm-c-aula-txt' }, el('strong', { text: a.title }),
          el('small', { text: [a.duration_minutes ? `${a.duration_minutes} min` : '', a.video_url ? 'com vídeo' : 'sem vídeo', a.body ? 'com texto' : ''].filter(Boolean).join(' · ') })),
        el('div', { class: 'adm-c-ordem' },
          el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': `Subir ${a.title}`, disabled: i === 0, onclick: () => mover('lessons', lista2, i, -1), text: '↑' }),
          el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': `Descer ${a.title}`, disabled: i === lista2.length - 1, onclick: () => mover('lessons', lista2, i, 1), text: '↓' }),
          acao('Editar', 'editar', () => formAula(c, modulos, aulas, a)),
          acao('Excluir', 'lixeira', async () => { if (!(await conf('Excluir a aula?', `"${a.title}" e o progresso dos estudantes nela serão apagados.`, 'Excluir'))) return; const { error } = await supabase.from('lessons').delete().eq('id', a.id); if (error) toast(erroTexto(error), true); else { toast('Aula excluída.'); detalhe(id); } }, true)));
      const blocoModulo = (m, i) => {
        const l = aulasDe(m ? m.id : null);
        return el('section', { class: `adm-c-modulo${m ? '' : ' is-solto'}` },
          el('header', { class: 'adm-c-modulo-topo' },
            el('div', {}, el('p', { class: 'adm-c-modulo-n', text: m ? `Módulo ${i + 1}` : 'Sem módulo' }), el('h3', { text: m ? m.title : 'Aulas fora de módulo' }), m?.description ? el('p', { class: 'adm-nota', text: m.description }) : null),
            m ? el('div', { class: 'adm-c-ordem' },
              el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': `Subir módulo ${m.title}`, disabled: i === 0, onclick: () => mover('course_modules', modulos, i, -1), text: '↑' }),
              el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': `Descer módulo ${m.title}`, disabled: i === modulos.length - 1, onclick: () => mover('course_modules', modulos, i, 1), text: '↓' }),
              acao('Editar', 'editar', () => formModulo(c, m)),
              acao('Excluir', 'lixeira', async () => { if (!(await conf('Excluir o módulo?', l.length ? `As ${l.length} aula(s) dele ficam em "Sem módulo" (não são apagadas).` : 'O módulo está vazio.', 'Excluir módulo'))) return; const { error } = await supabase.from('course_modules').delete().eq('id', m.id); if (error) toast(erroTexto(error), true); else { toast('Módulo excluído.'); detalhe(id); } }, true)) : null),
          l.length ? el('ol', { class: 'adm-c-aulas', role: 'list' }, ...l.map((a, k) => linhaAula(a, k, l))) : el('p', { class: 'adm-nota', text: 'Nenhuma aula neste módulo.' }),
          secundario('Adicionar aula', () => formAula(c, modulos, aulas, null, m?.id || ''), 'mais'));
      };
      const pubBotao = secundario(c.is_published ? 'Tirar do ar' : 'Publicar', async (b) => { carregando(b, true); const { error } = await supabase.from('courses').update({ is_published: !c.is_published, updated_at: new Date().toISOString() }).eq('id', id); if (error) { carregando(b, false); toast(erroTexto(error), true); } else { toast(c.is_published ? 'Curso tirado do ar.' : 'Curso publicado.'); detalhe(id); } });
      alvo.replaceChildren(
        el('a', { href: '#cursos', class: 'adm-t-voltar', onclick: (e) => { e.preventDefault(); irParaPagina('cursos'); } }, svg('voltar'), 'Todos os cursos'),
        el('header', { class: 'adm-t-titulo adm-c-curso-topo' }, miniCapa(c.cover_path, 'adm-c-capa adm-c-capa-m'),
          el('div', {}, el('div', { class: 'adm-t-titulo-linha' }, el('h2', { text: c.title }), c.is_published ? selo('Publicado', 'ok') : selo('Rascunho', 'aviso')),
            el('p', { class: 'adm-t-meta', text: [c.level, `${modulos.length} módulo(s)`, `${aulas.length} aula(s)`, `${aulas.reduce((s2, a) => s2 + (a.duration_minutes || 0), 0)} min no total`].filter(Boolean).join(' · ') })),
          el('div', { class: 'adm-t-acoes' }, acao('Editar dados', 'editar', () => formCurso(c)), pubBotao,
            acao('Excluir curso', 'lixeira', async () => { if (!(await conf('Excluir o curso?', `"${c.title}", seus módulos, aulas e o progresso dos estudantes serão apagados. Não dá para desfazer.`, 'Excluir curso'))) return; const { error } = await supabase.from('courses').delete().eq('id', id); if (error) toast(erroTexto(error), true); else { if (c.cover_path) apagarArquivos([c.cover_path]); toast('Curso excluído.'); irParaPagina('cursos'); } }, true))),
        el('div', { class: 'adm-c-modulos' }, ...modulos.map(blocoModulo), aulasDe(null).length || !modulos.length ? blocoModulo(null, -1) : null),
        el('div', { class: 'adm-t-acoes' }, primario('Novo módulo', () => formModulo(c), 'mais')));
    }
    function formModulo(c, m) {
      const g = gaveta(m ? 'Editar módulo' : 'Novo módulo');
      const titulo = entrada({ maxlength: '140', value: m?.title || '' });
      const desc = area({ maxlength: '1000' }); desc.value = m?.description || '';
      const mm = msg();
      g.corpo.append(campo('Nome do módulo', titulo, null, true), campo('Descrição (opcional)', desc, null, true), mm, rodape(secundario('Cancelar', () => g.fechar()), primario('Salvar', async (b) => {
        if (titulo.value.trim().length < 2) { definir(mm, 'Dê um nome ao módulo.', true); return; }
        carregando(b, true);
        let error;
        if (m) ({ error } = await supabase.from('course_modules').update({ title: titulo.value.trim(), description: desc.value.trim() }).eq('id', m.id));
        else {
          const { data: ult } = await supabase.from('course_modules').select('position').eq('course_id', c.id).order('position', { ascending: false }).limit(1);
          ({ error } = await supabase.from('course_modules').insert({ course_id: c.id, title: titulo.value.trim(), description: desc.value.trim(), position: (ult?.[0]?.position || 0) + 1 }));
        }
        if (error) { carregando(b, false); definir(mm, erroTexto(error), true); return; }
        g.fechar(); toast(m ? 'Módulo atualizado.' : 'Módulo criado.'); detalhe(c.id);
      })));
      titulo.focus();
    }
    function formAula(c, modulos, aulas, a, moduloPadrao = '') {
      const g = gaveta(a ? 'Editar aula' : 'Nova aula', { largo: true });
      const titulo = entrada({ maxlength: '180', value: a?.title || '' });
      const modulo = escolha([['', 'Sem módulo'], ...modulos.map((m) => [m.id, m.title])], a ? a.module_id || '' : moduloPadrao);
      const video = entrada({ type: 'url', maxlength: '300', value: a?.video_url || '', placeholder: 'https://www.youtube.com/watch?v=… (opcional)' });
      const dur = entrada({ type: 'number', min: '1', max: '600', value: a?.duration_minutes ? String(a.duration_minutes) : '' });
      const texto = area({ rows: '10', maxlength: '20000' }); texto.value = a?.body || '';
      const mm = msg();
      g.corpo.append(el('fieldset', {}, el('legend', { text: 'Aula' }), campo('Título', titulo, null, true), campo('Módulo', modulo), campo('Duração (minutos)', dur),
        campo('Vídeo', video, 'Link https do YouTube ou de um arquivo de vídeo.', true), campo('Texto da aula', texto, 'Parágrafos separados por linha em branco.', true)), mm,
      rodape(secundario('Cancelar', () => g.fechar()), primario('Salvar aula', async (b) => {
        const t = titulo.value.trim(), v = video.value.trim(), d = dur.value ? Number(dur.value) : null;
        if (t.length < 2) { definir(mm, 'Dê um título à aula.', true); titulo.focus(); return; }
        if (v && !/^https:\/\/[^\s<>"]+$/.test(v)) { definir(mm, 'O vídeo precisa ser um link https.', true); video.focus(); return; }
        if (d !== null && (!Number.isInteger(d) || d < 1 || d > 600)) { definir(mm, 'A duração vai de 1 a 600 minutos.', true); dur.focus(); return; }
        carregando(b, true);
        const valores = { title: t, module_id: modulo.value || null, video_url: v || null, duration_minutes: d, body: texto.value.trim() };
        let error;
        if (a) ({ error } = await supabase.from('lessons').update(valores).eq('id', a.id));
        else ({ error } = await supabase.from('lessons').insert({ ...valores, course_id: c.id, position: aulas.filter((x) => (x.module_id || '') === (modulo.value || '')).reduce((mx, x) => Math.max(mx, x.position || 0), 0) + 1 }));
        if (error) { carregando(b, false); definir(mm, erroTexto(error), true); return; }
        g.fechar(); toast(a ? 'Aula atualizada.' : 'Aula adicionada.'); detalhe(c.id);
      })));
      titulo.focus();
    }
    return { rota: (sub) => { const id = String(sub || '').split('/')[0]; if (/^[0-9a-f-]{36}$/i.test(id)) { if (atual !== id) detalhe(id); } else lista(); } };
  }

  /* ================================================================ CENTRAL DE DOWNLOADS */
  const MIME_ARQ = ['application/pdf', 'application/octet-stream', 'application/zip', 'application/x-zip-compressed', 'video/mp4', 'model/gltf-binary', 'application/x-blender', 'image/png', 'image/jpeg', 'image/webp'];
  function tipoArquivo(file) {
    if (file.type && MIME_ARQ.includes(file.type)) return file.type;
    const ext = file.name.split('.').pop().toLowerCase();
    return { pdf: 'application/pdf', zip: 'application/zip', mp4: 'video/mp4', glb: 'model/gltf-binary', blend: 'application/x-blender', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }[ext] || (file.type ? '' : 'application/octet-stream');
  }
  function downloads(alvo) {
    const f = { busca: '', cat: '', vis: '', sit: '' };
    let cats = [], itens = [];
    const corpo = el('div', {});
    const chips = el('div', { class: 'adm-c-chips' });
    const fBusca = el('input', { type: 'search', placeholder: 'Buscar por título ou arquivo', 'aria-label': 'Buscar downloads' });
    const fCat = el('select', { 'aria-label': 'Categoria' });
    const fVis = escolha([['', 'Qualquer público'], ...Object.entries(VISIB)], '', { 'aria-label': 'Quem vê' });
    const fSit = escolha([['', 'Publicados e rascunhos'], ['pub', 'Só publicados'], ['ras', 'Só rascunhos']], '', { 'aria-label': 'Situação' });
    alvo.replaceChildren(
      el('div', { class: 'adm-t-cabeca' }, el('div', {}, el('h2', { class: 'adm-titulo', text: 'Central de downloads' }),
        el('p', { class: 'adm-nota', text: 'Arquivos privados (PDF, ZIP, .blend, MP4, imagens; até 50 MB). Cada arquivo tem categoria, capa e quem pode baixar. Os estudantes veem os publicados em Minha área.' })),
        el('div', { class: 'adm-t-acoes' }, secundario('Categorias', () => gerirCategorias()), primario('Enviar arquivo', () => formArquivo(), 'mais'))),
      chips,
      el('div', { class: 'adm-filtros adm-t-barra' }, el('label', { class: 'adm-t-busca' }, svg('busca'), fBusca), fCat, fVis, fSit),
      corpo);
    fBusca.addEventListener('input', () => { f.busca = fBusca.value; desenhar(); });
    fCat.addEventListener('change', () => { f.cat = fCat.value; desenhar(); });
    fVis.addEventListener('change', () => { f.vis = fVis.value; desenhar(); });
    fSit.addEventListener('change', () => { f.sit = fSit.value; desenhar(); });
    async function carregar() {
      corpo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando…' }));
      const [rc, rd] = await Promise.all([supabase.from('download_categories').select('*').order('position').order('name'),
        supabase.from('downloads').select('id,title,description,file_name,storage_bucket,storage_path,visibility,is_published,category_id,cover_path,file_size,created_at,updated_at').order('created_at', { ascending: false })]);
      if (rc.error || rd.error) { corpo.replaceChildren(erroBox(rc.error || rd.error, carregar)); return; }
      cats = rc.data; itens = rd.data;
      fCat.replaceChildren(el('option', { value: '', text: 'Todas as categorias' }), el('option', { value: '-', text: 'Sem categoria', selected: f.cat === '-' }), ...cats.map((k) => el('option', { value: k.id, text: k.name, selected: f.cat === k.id })));
      chips.replaceChildren(...(cats.length ? cats.map((k) => el('span', { class: 'adm-selo adm-selo-neutro', text: `${k.name} · ${itens.filter((x) => x.category_id === k.id).length}` }))
        : [el('span', { class: 'adm-nota', text: 'Nenhuma categoria criada ainda. Use "Categorias" para organizar os arquivos.' })]));
      desenhar();
    }
    function desenhar() {
      const q = semAcento(f.busca);
      const vis = itens.filter((x) => (!q || semAcento(`${x.title} ${x.file_name}`).includes(q)) && (!f.cat || (f.cat === '-' ? !x.category_id : x.category_id === f.cat))
        && (!f.vis || x.visibility === f.vis) && (!f.sit || (f.sit === 'pub' ? x.is_published : !x.is_published)));
      if (!itens.length) { corpo.replaceChildren(vazio('downloads', 'Nenhum arquivo enviado', 'Envie o primeiro arquivo. Ele fica como rascunho até você publicar.', primario('Enviar arquivo', () => formArquivo(), 'mais'))); return; }
      if (!vis.length) { corpo.replaceChildren(vazio('busca', 'Nada com esses filtros', 'Mude a busca ou os filtros.')); return; }
      const nomeCat = (id) => cats.find((k) => k.id === id)?.name || 'Sem categoria';
      corpo.replaceChildren(el('div', { class: 'adm-tabela-rolagem adm-t-tabela' }, el('table', { class: 'adm-tabela' },
        el('thead', {}, el('tr', {}, ...['', 'Arquivo', 'Categoria', 'Quem baixa', 'Tamanho', 'Situação', ''].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, ...vis.map((x) => el('tr', {},
          el('td', {}, miniCapa(x.cover_path)),
          el('td', {}, el('strong', { text: x.title }), el('small', { class: 'adm-c-sub', text: x.file_name })),
          el('td', { text: nomeCat(x.category_id) }),
          el('td', { text: VISIB[x.visibility] || x.visibility }),
          el('td', { text: tamanho(x.file_size) }),
          el('td', {}, x.is_published ? selo('Publicado', 'ok') : selo('Rascunho', 'aviso')),
          el('td', { class: 'adm-c-acoes' },
            el('button', { type: 'button', class: 'adm-link', text: x.is_published ? 'Tirar do ar' : 'Publicar', onclick: async (e) => { carregando(e.currentTarget, true); const { error } = await supabase.from('downloads').update({ is_published: !x.is_published, updated_at: new Date().toISOString() }).eq('id', x.id); if (error) { toast(erroTexto(error), true); carregando(e.target, false); } else { toast(x.is_published ? 'Tirado do ar.' : 'Publicado.'); carregar(); } } }),
            el('button', { type: 'button', class: 'adm-link', text: 'Editar', onclick: () => formArquivo(x) }),
            el('button', { type: 'button', class: 'adm-link', text: 'Baixar', onclick: async () => { const { data: d, error } = await supabase.storage.from(x.storage_bucket || BUCKET).createSignedUrl(x.storage_path, 120, { download: x.file_name }); if (error) toast(erroTexto(error), true); else location.assign(d.signedUrl); } }),
            el('button', { type: 'button', class: 'adm-link is-perigo', text: 'Excluir', onclick: async () => {
              if (!(await conf('Excluir o arquivo?', `"${x.title}" e o arquivo ${x.file_name} serão apagados. Não dá para desfazer.`, 'Excluir'))) return;
              const { error } = await supabase.from('downloads').delete().eq('id', x.id);
              if (error) { toast(erroTexto(error), true); return; }
              await supabase.storage.from(x.storage_bucket || BUCKET).remove([x.storage_path]).catch(() => {});
              apagarArquivos([x.cover_path]); toast('Arquivo excluído.'); carregar();
            } }))))))));
    }
    function formArquivo(x) {
      const g = gaveta(x ? 'Editar arquivo' : 'Enviar arquivo', { largo: true });
      const arq = el('input', { type: 'file' });
      const infoArq = el('small', { text: x ? `Atual: ${x.file_name} (${tamanho(x.file_size)}). Escolha outro só para substituir.` : 'Até 50 MB: PDF, ZIP, .blend, .glb, MP4, PNG, JPG ou WebP.' });
      const titulo = entrada({ maxlength: '160', value: x?.title || '' });
      const desc = area({ maxlength: '1000' }); desc.value = x?.description || '';
      const cat = escolha([['', 'Sem categoria'], ...cats.map((k) => [k.id, k.name])], x?.category_id || '');
      const vis = escolha(Object.entries(VISIB), x?.visibility || 'students');
      const capa = campoCapa(x?.cover_path, 'downloads');
      const pub = marca('Publicar agora', x ? x.is_published : false, 'Se desmarcado, fica como rascunho (ninguém além dos administradores vê).');
      const mm = msg();
      arq.addEventListener('change', () => {
        const file = arq.files[0]; if (!file) return;
        if (file.size > 52428800) { infoArq.textContent = `O arquivo tem ${tamanho(file.size)}; o limite é 50 MB.`; infoArq.dataset.estado = 'erro'; arq.value = ''; return; }
        if (!tipoArquivo(file)) { infoArq.textContent = 'Tipo de arquivo não aceito.'; infoArq.dataset.estado = 'erro'; arq.value = ''; return; }
        infoArq.textContent = `${file.name} · ${tamanho(file.size)}`; infoArq.dataset.estado = '';
        if (!titulo.value.trim()) titulo.value = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 160);
      });
      const salvar = primario(x ? 'Salvar' : 'Enviar', async (b) => {
        const file = arq.files[0];
        if (!x && !file) { definir(mm, 'Escolha o arquivo.', true); return; }
        if (titulo.value.trim().length < 2) { definir(mm, 'Dê um título ao arquivo.', true); titulo.focus(); return; }
        carregando(b, true, file ? 'Enviando o arquivo…' : 'Salvando…');
        let novoCaminho = null, novaCapa = null;
        try {
          if (file) {
            novoCaminho = `admin/${crypto.randomUUID()}-${file.name.normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-120)}`;
            const up = await supabase.storage.from(BUCKET).upload(novoCaminho, file, { upsert: false, contentType: tipoArquivo(file) });
            if (up.error) { novoCaminho = null; throw up.error; }
          }
          const capaFinal = await capa.resolver(); if (capa.mudou() && capaFinal) novaCapa = capaFinal;
          const valores = { title: titulo.value.trim(), description: desc.value.trim(), category_id: cat.value || null, visibility: vis.value, cover_path: capaFinal, is_published: pub.input.checked, updated_at: new Date().toISOString() };
          if (file) Object.assign(valores, { file_name: file.name.slice(0, 200), storage_bucket: BUCKET, storage_path: novoCaminho, file_size: file.size });
          const r = x ? await supabase.from('downloads').update(valores).eq('id', x.id) : await supabase.from('downloads').insert({ ...valores, created_by: user.id });
          if (r.error) throw r.error;
          if (x && file) await supabase.storage.from(x.storage_bucket || BUCKET).remove([x.storage_path]).catch(() => {});
          if (x && capa.mudou() && x.cover_path) apagarArquivos([x.cover_path]);
          g.fechar(); toast(x ? 'Arquivo atualizado.' : 'Arquivo enviado.'); carregar();
        } catch (e) {
          if (novoCaminho) await supabase.storage.from(BUCKET).remove([novoCaminho]).catch(() => {});
          if (novaCapa) apagarArquivos([novaCapa]);
          carregando(b, false); definir(mm, erroTexto(e), true);
        }
      });
      g.corpo.append(
        el('fieldset', {}, el('legend', { text: 'Arquivo' }), el('div', { class: 'adm-t-campo is-largo' }, el('label', { for: (arq.id = `adm-c-${++seq}`), text: x ? 'Substituir arquivo (opcional)' : 'Arquivo' }), arq, infoArq),
          campo('Título', titulo, null, true), campo('Descrição', desc, null, true)),
        el('fieldset', {}, el('legend', { text: 'Organização' }), campo('Categoria', cat), campo('Quem pode baixar', vis), capa.no, el('div', { class: 'adm-t-checks is-largo' }, pub.no)),
        mm, rodape(secundario('Cancelar', () => g.fechar()), salvar));
    }
    function gerirCategorias() {
      const g = gaveta('Categorias de downloads');
      const lista2 = el('ul', { class: 'adm-c-cats', role: 'list' });
      const nova = entrada({ maxlength: '60', placeholder: 'Nome da categoria' });
      const mm = msg();
      const recarregar = async () => { const { data: d, error } = await supabase.from('download_categories').select('*').order('position').order('name'); if (error) { definir(mm, erroTexto(error), true); return; } cats = d; desenhar2(); carregar(); };
      const desenhar2 = () => {
        lista2.replaceChildren(...(cats.length ? cats.map((k, i) => {
          const nome = entrada({ maxlength: '60', value: k.name, 'aria-label': `Nome da categoria ${k.name}` });
          nome.addEventListener('change', async () => { const v = nome.value.trim(); if (v.length < 2) { nome.value = k.name; return; } const { error } = await supabase.from('download_categories').update({ name: v }).eq('id', k.id); if (error) { definir(mm, erroTexto(error), true); nome.value = k.name; } else { definir(mm, 'Categoria renomeada.'); recarregar(); } });
          const mover = async (d) => { const j = i + d; if (j < 0 || j >= cats.length) return; await Promise.all(cats.map((c2, n) => supabase.from('download_categories').update({ position: n === i ? j : n === j ? i : n }).eq('id', c2.id))); recarregar(); };
          return el('li', { class: 'adm-c-cat' }, nome, el('small', { text: `${itens.filter((x) => x.category_id === k.id).length} arquivo(s)` }),
            el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': `Subir ${k.name}`, disabled: i === 0, text: '↑', onclick: () => mover(-1) }),
            el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': `Descer ${k.name}`, disabled: i === cats.length - 1, text: '↓', onclick: () => mover(1) }),
            el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': `Excluir ${k.name}`, onclick: async () => { if (!(await conf('Excluir a categoria?', 'Os arquivos dela ficam "Sem categoria" (não são apagados).', 'Excluir'))) return; const { error } = await supabase.from('download_categories').delete().eq('id', k.id); if (error) definir(mm, erroTexto(error), true); else recarregar(); } }, svg('lixeira')));
        }) : [el('li', { class: 'adm-nota', text: 'Nenhuma categoria ainda.' })]));
      };
      const add = primario('Adicionar', async (b) => {
        const v = nova.value.trim(); if (v.length < 2) { definir(mm, 'O nome precisa de pelo menos 2 letras.', true); return; }
        carregando(b, true);
        const { error } = await supabase.from('download_categories').insert({ name: v, position: cats.length });
        carregando(b, false);
        if (error) { definir(mm, /duplicate|unique/i.test(error.message) ? 'Já existe uma categoria com esse nome.' : erroTexto(error), true); return; }
        nova.value = ''; definir(mm, 'Categoria criada.'); recarregar();
      }, 'mais');
      nova.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add.click(); } });
      g.corpo.append(el('p', { class: 'adm-nota', text: 'Renomeie direto no campo. A ordem aqui é a ordem em que aparecem para os estudantes.' }), lista2, el('div', { class: 'adm-t-linha-form' }, nova, add), mm);
      desenhar2();
    }
    carregar();
  }

  /* ================================================================ LABORATÓRIOS (cadastro) */
  const URL_LAB = /^(\/[a-z0-9/_-]*\/?(\?[a-z0-9=&_-]*)?|https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s<>"]*)?)$/;
  function laboratorios(alvo) {
    let atual = '';
    async function lista() {
      alvo.replaceChildren(
        el('div', { class: 'adm-t-cabeca' }, el('div', {}, el('h2', { class: 'adm-titulo', text: 'Laboratórios' }),
          el('p', { class: 'adm-nota', text: 'Cadastre laboratórios novos por formulário (uma página do site ou um simulador externo). Os publicados aparecem no catálogo de laboratórios, junto dos que já existem.' })),
          el('div', { class: 'adm-t-acoes' }, el('a', { class: 'button button-outline adm-botao-p', href: '/admin-laboratorios/' }, 'Publicação dos laboratórios do site', svg('externo')), primario('Cadastrar laboratório', () => form(), 'mais'))),
        el('p', { class: 'adm-nota', role: 'status', text: 'Carregando…' }));
      const { data: labs, error } = await supabase.from('lab_catalog').select('*').order('position').order('title');
      if (error) { alvo.lastChild.replaceWith(erroBox(error, lista)); return; }
      alvo.lastChild.replaceWith(labs.length ? el('div', { class: 'adm-c-grade' }, ...labs.map(cartaoLab)) :
        vazio('laboratorios', 'Nenhum laboratório cadastrado', 'Os laboratórios que já existem no site continuam no catálogo. Cadastre aqui os novos.', primario('Cadastrar laboratório', () => form(), 'mais')));
    }
    const cartaoLab = (l) => el('article', { class: `adm-cartao adm-c-lab is-${l.area}` },
      el('div', { class: 'adm-t-titulo-linha' }, el('strong', { text: l.title }), l.status === 'published' ? selo('Publicado', 'ok') : selo('Rascunho', 'aviso'), l.featured ? selo('Destaque', 'neutro') : null),
      el('p', { class: 'adm-t-meta', text: `${AREAS[l.area]} · ${l.level}` }),
      l.summary ? el('p', { class: 'adm-c-desc', text: l.summary }) : null,
      el('p', { class: 'adm-c-sub', text: l.url }),
      el('div', { class: 'adm-t-acoes' },
        acao('Editar', 'editar', () => form(l)),
        acao(l.status === 'published' ? 'Tirar do ar' : 'Publicar', 'laboratorios', async () => { try { await rpc('admin_conteudo_publicar', { p_tipo: 'laboratorio', p_id: l.slug, p_publicar: l.status !== 'published' }); toast(l.status === 'published' ? 'Laboratório tirado do ar.' : 'Laboratório publicado no catálogo.'); lista(); } catch (e) { toast(erroTexto(e), true); } }),
        el('a', { class: 'adm-t-acao', href: l.url, target: '_blank', rel: 'noopener noreferrer' }, svg('externo'), 'Abrir'),
        acao('Excluir', 'lixeira', async () => { if (!(await conf('Excluir o cadastro?', `"${l.title}" sai do catálogo. A página do laboratório em si não é apagada.`, 'Excluir'))) return; const { error } = await supabase.from('lab_catalog').delete().eq('slug', l.slug); if (error) toast(erroTexto(error), true); else { toast('Cadastro excluído.'); lista(); } }, true)));
    function form(l) {
      const g = gaveta(l ? 'Editar laboratório' : 'Cadastrar laboratório', { largo: true });
      const titulo = entrada({ maxlength: '120', value: l?.title || '' });
      const slug = entrada({ maxlength: '60', value: l?.slug || '', disabled: Boolean(l), pattern: '[a-z0-9-]+' });
      let slugManual = Boolean(l);
      titulo.addEventListener('input', () => { if (!slugManual) slug.value = slugDe(titulo.value); atualizarPrevia(); });
      slug.addEventListener('input', () => { slugManual = true; slug.value = slugDe(slug.value); });
      const ar = escolha(Object.entries(AREAS), l?.area || 'fisica');
      const nivel = entrada({ maxlength: '60', value: l?.level || 'Ensino médio' });
      const url = entrada({ maxlength: '300', value: l?.url || '', placeholder: '/laboratorio-exemplo/  ou  https://…' });
      const resumo = area({ maxlength: '300', rows: '3' }); resumo.value = l?.summary || '';
      const ordem = entrada({ type: 'number', min: '0', max: '999', value: String(l?.position ?? 0) });
      const dest = marca('Destaque', l?.featured, 'Aparece primeiro no catálogo.');
      const pub = marca('Publicado', l ? l.status === 'published' : false, 'Rascunhos não aparecem no catálogo.');
      const previa = el('div', { class: 'adm-c-lab-previa' });
      const atualizarPrevia = () => previa.replaceChildren(el('p', { class: 'adm-c-previa-rot', text: 'Como aparece no catálogo' }),
        el('div', { class: `adm-cartao adm-c-lab is-${ar.value}` }, el('strong', { text: titulo.value || 'Nome do laboratório' }), el('p', { class: 'adm-t-meta', text: `${AREAS[ar.value]} · ${nivel.value}` }), el('p', { class: 'adm-c-desc', text: resumo.value || 'Resumo do que o estudante faz no laboratório.' })));
      [ar, nivel, resumo].forEach((n) => n.addEventListener('input', atualizarPrevia)); atualizarPrevia();
      const mm = msg();
      g.corpo.append(
        el('fieldset', {}, el('legend', { text: 'Identificação' }), campo('Nome', titulo, null, true), campo('Identificador', slug, 'Letras minúsculas, números e hífen. Não muda depois.'), campo('Área', ar), campo('Nível', nivel), campo('Ordem', ordem, 'Menor aparece primeiro.')),
        el('fieldset', {}, el('legend', { text: 'Conteúdo' }), campo('Endereço', url, 'Página do site (começando com /) ou link https de um simulador externo.', true), campo('Resumo', resumo, 'Até 300 caracteres.', true), el('div', { class: 'adm-t-checks is-largo' }, dest.no, pub.no)),
        previa, mm,
        rodape(secundario('Cancelar', () => g.fechar()), primario(l ? 'Salvar' : 'Cadastrar', async (b) => {
          const t = titulo.value.trim(), s = slug.value.trim(), u2 = url.value.trim();
          if (t.length < 3) { definir(mm, 'O nome precisa de pelo menos 3 letras.', true); titulo.focus(); return; }
          if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) || s.length < 2) { definir(mm, 'Identificador inválido: use letras minúsculas, números e hífen.', true); slug.focus(); return; }
          if (!URL_LAB.test(u2)) { definir(mm, 'Endereço inválido. Use uma página do site (ex.: /laboratorio-circuitos/) ou um link https.', true); url.focus(); return; }
          carregando(b, true);
          const valores = { title: t, area: ar.value, level: nivel.value.trim() || 'Ensino médio', url: u2, summary: resumo.value.trim(), position: Number(ordem.value) || 0, featured: dest.input.checked, status: pub.input.checked ? 'published' : 'draft', updated_at: new Date().toISOString() };
          const { error } = l ? await supabase.from('lab_catalog').update(valores).eq('slug', l.slug) : await supabase.from('lab_catalog').insert({ ...valores, slug: s });
          if (error) { carregando(b, false); definir(mm, /duplicate|unique|pkey/i.test(error.message) ? 'Já existe um laboratório com esse identificador.' : erroTexto(error), true); return; }
          g.fechar(); toast(l ? 'Laboratório atualizado.' : 'Laboratório cadastrado.'); lista();
        })));
      titulo.focus();
    }
    return { rota: async (sub) => { const s = String(sub || ''); if (s && s !== atual) { atual = s; await lista(); const { data: l } = await supabase.from('lab_catalog').select('*').eq('slug', s).maybeSingle(); if (l) form(l); } else if (!s) { atual = ''; lista(); } } };
  }

  /* ================================================================ BANCO DE QUESTÕES: listas, importar, exportar */
  const COLUNAS = ['titulo', 'enunciado', 'A', 'B', 'C', 'D', 'E', 'gabarito', 'resolucao', 'disciplina', 'assunto', 'dificuldade', 'banca', 'instituicao', 'ano'];
  function lerCsv(texto) {
    const t = texto.replace(/^﻿/, '');
    const primeira = t.split(/\r?\n/, 1)[0] || '';
    const sep = (primeira.match(/;/g) || []).length >= (primeira.match(/,/g) || []).length ? ';' : ',';
    const linhas = []; let linha = [], campo2 = '', aspas = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (aspas) { if (ch === '"') { if (t[i + 1] === '"') { campo2 += '"'; i++; } else aspas = false; } else campo2 += ch; continue; }
      if (ch === '"') aspas = true;
      else if (ch === sep) { linha.push(campo2); campo2 = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; linha.push(campo2); campo2 = ''; if (linha.some((c) => c.trim() !== '')) linhas.push(linha); linha = []; }
      else campo2 += ch;
    }
    linha.push(campo2); if (linha.some((c) => c.trim() !== '')) linhas.push(linha);
    if (!linhas.length) return [];
    const cab = linhas[0].map((c) => semAcento(c).trim().replace(/\s+/g, '_'));
    return linhas.slice(1).map((l) => Object.fromEntries(cab.map((c, i) => [c, l[i] ?? ''])));
  }
  /* converte um registro (CSV ou JSON, nomes em português ou do banco) para a linha do banco e diz o que está errado */
  function normalizarQuestao(o) {
    const g = (...k) => { for (const x of k) { const v = o[x] ?? o[semAcento(x)]; if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim(); } return ''; };
    const erros = [];
    let choices = [];
    const alt = o.alternativas ?? o.choices;
    if (Array.isArray(alt)) choices = alt.map((a, i) => ({ letter: String(a.letter ?? a.letra ?? 'ABCDE'[i]).trim().toUpperCase(), text: String(a.text ?? a.texto ?? '').trim() }));
    else if (alt && typeof alt === 'object') choices = Object.entries(alt).map(([k, v]) => ({ letter: k.trim().toUpperCase(), text: String(v ?? '').trim() }));
    else choices = ['A', 'B', 'C', 'D', 'E'].map((L) => ({ letter: L, text: g(L, L.toLowerCase()) }));
    choices = choices.filter((c) => c.text);
    const enunciado = g('enunciado', 'statement');
    const titulo = (g('titulo', 'title') || enunciado.replace(/\s+/g, ' ').slice(0, 90)).slice(0, 180);
    const gab = g('gabarito', 'correct_option', 'resposta').toUpperCase() || null;
    const dif = g('dificuldade', 'difficulty') || 'Média';
    const difOk = DIFICULDADES.find((d) => semAcento(d) === semAcento(dif));
    const anoTxt = g('ano', 'year'); const ano = anoTxt ? Number(anoTxt) : null;
    if (!enunciado) erros.push('sem enunciado');
    if (enunciado.length > 20000) erros.push('enunciado longo demais');
    if (choices.length < 2) erros.push('menos de 2 alternativas');
    if (choices.length > 5) erros.push('mais de 5 alternativas');
    if (choices.some((c) => !['A', 'B', 'C', 'D', 'E'].includes(c.letter))) erros.push('alternativas devem ser A a E');
    if (new Set(choices.map((c) => c.letter)).size !== choices.length) erros.push('letras repetidas');
    if (gab && !choices.some((c) => c.letter === gab)) erros.push(`gabarito ${gab} não está nas alternativas`);
    if (!difOk) erros.push('dificuldade deve ser Fácil, Média ou Difícil');
    if (ano !== null && (!Number.isInteger(ano) || ano < 1900 || ano > 2100)) erros.push('ano inválido');
    const banca = g('banca', 'bank').slice(0, 100), inst = g('instituicao', 'institution').slice(0, 140), assunto = g('assunto', 'subject').slice(0, 120);
    const res = g('resolucao', 'resolution'); if (res.length > 20000) erros.push('resolução longa demais');
    return {
      linha: { title: titulo || 'Questão importada', display_format: 'typed', statement: enunciado, choices, correct_option: gab, resolution: res, discipline: (g('disciplina', 'discipline') || 'Física').slice(0, 100), subject: assunto, difficulty: difOk || 'Média', bank: banca, institution: inst, year: ano },
      erros, podePublicar: !erros.length && Boolean(gab)
    };
  }
  const paraLinhaExport = (q) => {
    const alt = Object.fromEntries((q.choices || []).map((c) => [c.letter, c.text]));
    return { titulo: q.title, enunciado: q.statement || '', A: alt.A || '', B: alt.B || '', C: alt.C || '', D: alt.D || '', E: alt.E || '', gabarito: q.correct_option || '', resolucao: q.resolution || '', disciplina: q.discipline || '', assunto: q.subject || '', dificuldade: q.difficulty || '', banca: q.bank || '', instituicao: q.institution || '', ano: q.year ?? '', situacao: q.status === 'published' ? 'publicada' : 'rascunho', formato: q.display_format === 'image' ? 'imagem' : 'digitada' };
  };
  function baixarTexto(nome, texto, tipo) {
    const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
    const a = el('a', { href: url, download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function todasQuestoes(colunas) {
    const out = [];
    for (let i = 0; i < 20; i++) {
      const { data: d, error } = await supabase.from('physics_questions').select(colunas).order('created_at', { ascending: true }).range(i * 1000, i * 1000 + 999);
      if (error) throw error;
      out.push(...d); if (d.length < 1000) break;
    }
    return out;
  }

  function questoes(alvo) {
    const abas = [['listas', 'Listas de exercícios'], ['importar', 'Importar questões'], ['exportar', 'Exportar']];
    const barra = el('div', { class: 'adm-t-abas', role: 'tablist', 'aria-label': 'Banco de questões' });
    const corpo = el('div', { class: 'adm-t-aba', role: 'tabpanel' });
    alvo.replaceChildren(
      el('div', { class: 'adm-t-cabeca' }, el('div', {}, el('h2', { class: 'adm-titulo', text: 'Banco de questões' }),
        el('p', { class: 'adm-nota', text: 'Monte listas de exercícios com as questões do banco, importe questões em lote (CSV ou JSON) e exporte o banco. Para escrever ou corrigir uma questão, use o editor.' })),
        el('a', { class: 'button button-outline adm-botao-p', href: '/admin/questoes/' }, 'Editor de questões', svg('externo'))),
      barra, corpo);
    for (const [k, n] of abas) barra.append(el('button', { type: 'button', role: 'tab', 'data-aba': k, 'aria-selected': 'false', text: n, onclick: () => irParaPagina(`questoes/${k}`) }));
    let atual = '';
    const marcar = (k) => barra.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === k)));

    /* ----- listas */
    async function listas() {
      corpo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando listas…' }));
      const [rl, ri] = await Promise.all([supabase.from('question_lists').select('*').order('updated_at', { ascending: false }), supabase.from('question_list_items').select('list_id')]);
      if (rl.error || ri.error) { corpo.replaceChildren(erroBox(rl.error || ri.error, listas)); return; }
      const n = (id) => ri.data.filter((x) => x.list_id === id).length;
      corpo.replaceChildren(el('div', { class: 'adm-t-acoes adm-c-topo-aba' }, primario('Nova lista', () => formLista(), 'mais')),
        rl.data.length ? el('div', { class: 'adm-tabela-rolagem adm-t-tabela' }, el('table', { class: 'adm-tabela' },
          el('thead', {}, el('tr', {}, ...['Lista', 'Disciplina', 'Questões', 'Situação', 'Atualizada', ''].map((t) => el('th', { scope: 'col', text: t })))),
          el('tbody', {}, ...rl.data.map((l) => el('tr', {},
            el('td', {}, el('button', { type: 'button', class: 'adm-link adm-c-titulo', text: l.title, onclick: () => irParaPagina(`questoes/listas/${l.id}`) })),
            el('td', { text: l.discipline || '—' }), el('td', { class: 'num', text: num(n(l.id)) }),
            el('td', {}, l.is_published ? selo('Publicada', 'ok') : selo('Rascunho', 'aviso')), el('td', { text: data(l.updated_at) }),
            el('td', {}, el('button', { type: 'button', class: 'adm-link', text: 'Abrir', onclick: () => irParaPagina(`questoes/listas/${l.id}`) }))))))) :
          vazio('questoes', 'Nenhuma lista ainda', 'Uma lista reúne questões escolhidas por você. Os estudantes abrem pelo link na página de Questões.', primario('Nova lista', () => formLista(), 'mais')));
    }
    function formLista(l) {
      const g = gaveta(l ? 'Editar lista' : 'Nova lista');
      const titulo = entrada({ maxlength: '140', value: l?.title || '' });
      const disc = entrada({ maxlength: '60', value: l?.discipline || 'Física' });
      const desc = area({ maxlength: '2000', rows: '4' }); desc.value = l?.description || '';
      const pub = marca('Publicada', l?.is_published, 'Aparece na página de Questões para todos.');
      const mm = msg();
      g.corpo.append(campo('Nome', titulo, null, true), campo('Disciplina', disc), campo('Orientações (opcional)', desc, null, true), el('div', { class: 'adm-t-checks is-largo' }, pub.no), mm,
        rodape(secundario('Cancelar', () => g.fechar()), primario('Salvar', async (b) => {
          if (titulo.value.trim().length < 3) { definir(mm, 'O nome precisa de pelo menos 3 letras.', true); return; }
          carregando(b, true);
          const v = { title: titulo.value.trim(), discipline: disc.value.trim(), description: desc.value.trim(), is_published: pub.input.checked, updated_at: new Date().toISOString() };
          const r = l ? await supabase.from('question_lists').update(v).eq('id', l.id).select('id').single() : await supabase.from('question_lists').insert(v).select('id').single();
          if (r.error) { carregando(b, false); definir(mm, erroTexto(r.error), true); return; }
          g.fechar(); toast(l ? 'Lista atualizada.' : 'Lista criada. Agora adicione as questões.');
          if (l) detalheLista(l.id); else irParaPagina(`questoes/listas/${r.data.id}`);
        })));
      titulo.focus();
    }
    async function detalheLista(id) {
      corpo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Abrindo a lista…' }));
      const [rl, ri] = await Promise.all([supabase.from('question_lists').select('*').eq('id', id).maybeSingle(),
        supabase.from('question_list_items').select('question_id,position,physics_questions(id,title,statement,bank,year,subject,status,difficulty)').eq('list_id', id).order('position')]);
      if (rl.error || ri.error) { corpo.replaceChildren(erroBox(rl.error || ri.error, () => detalheLista(id))); return; }
      const l = rl.data;
      if (!l) { corpo.replaceChildren(vazio('questoes', 'Lista não encontrada', '', secundario('Ver as listas', () => irParaPagina('questoes/listas')))); return; }
      const itens = ri.data.filter((x) => x.physics_questions);
      const link = `${location.origin}/questoes/?lista=${l.id}`;
      const tocar = () => supabase.from('question_lists').update({ updated_at: new Date().toISOString() }).eq('id', id);
      const reordenar = async (novo) => { const rs = await Promise.all(novo.map((x, i) => supabase.from('question_list_items').update({ position: i + 1 }).eq('list_id', id).eq('question_id', x.question_id))); const e = rs.find((r) => r.error); if (e) toast(erroTexto(e.error), true); await tocar(); detalheLista(id); };
      const lista2 = el('ol', { class: 'adm-c-qlista', role: 'list' }, ...itens.map((x, i) => {
        const q = x.physics_questions;
        return el('li', { class: 'adm-c-qitem' },
          el('span', { class: 'adm-c-aula-n', text: String(i + 1) }),
          el('div', { class: 'adm-c-aula-txt' }, el('strong', { text: q.title }), el('small', { text: [q.bank, q.year, q.subject, q.difficulty].filter(Boolean).join(' · ') }), q.status !== 'published' ? selo('Rascunho: estudantes não veem', 'aviso') : null),
          el('div', { class: 'adm-c-ordem' },
            el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': 'Subir', disabled: i === 0, text: '↑', onclick: () => { const n2 = [...itens]; [n2[i - 1], n2[i]] = [n2[i], n2[i - 1]]; reordenar(n2); } }),
            el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': 'Descer', disabled: i === itens.length - 1, text: '↓', onclick: () => { const n2 = [...itens]; [n2[i + 1], n2[i]] = [n2[i], n2[i + 1]]; reordenar(n2); } }),
            el('button', { type: 'button', class: 'adm-icone-botao', 'aria-label': `Tirar ${q.title} da lista`, onclick: async () => { const { error } = await supabase.from('question_list_items').delete().eq('list_id', id).eq('question_id', q.id); if (error) toast(erroTexto(error), true); else { await tocar(); detalheLista(id); } } }, svg('lixeira'))));
      }));
      // busca para adicionar
      const busca = el('input', { type: 'search', placeholder: 'Buscar no banco por título, enunciado, banca ou assunto', 'aria-label': 'Buscar questões para adicionar' });
      const fBanca = el('select', { 'aria-label': 'Banca' }, el('option', { value: '', text: 'Todas as bancas' }));
      const resultados = el('ul', { class: 'adm-c-busca-res', role: 'list', 'aria-live': 'polite' });
      supabase.from('physics_questions').select('bank').limit(2000).then(({ data: d }) => { [...new Set((d || []).map((x) => x.bank).filter(Boolean))].sort().forEach((b) => fBanca.append(el('option', { value: b, text: b }))); });
      const naLista = new Set(itens.map((x) => x.question_id));
      let t2;
      const buscar = async () => {
        const termo = busca.value.trim().replace(/[%_,()]/g, ' ');
        if (termo.length < 2 && !fBanca.value) { resultados.replaceChildren(el('li', { class: 'adm-nota', text: 'Digite ao menos 2 letras ou escolha uma banca.' })); return; }
        let q = supabase.from('physics_questions').select('id,title,bank,year,subject,status').order('year', { ascending: false }).limit(30);
        if (termo.length >= 2) q = q.or(`title.ilike.%${termo}%,statement.ilike.%${termo}%,subject.ilike.%${termo}%`);
        if (fBanca.value) q = q.eq('bank', fBanca.value);
        const { data: d, error } = await q;
        if (error) { resultados.replaceChildren(el('li', { class: 'adm-erro', text: erroTexto(error) })); return; }
        resultados.replaceChildren(...(d.length ? d.map((q2) => el('li', { class: 'adm-c-res' },
          el('div', {}, el('strong', { text: q2.title }), el('small', { text: [q2.bank, q2.year, q2.subject, q2.status !== 'published' ? 'rascunho' : ''].filter(Boolean).join(' · ') })),
          naLista.has(q2.id) ? selo('Na lista', 'ok') : secundario('Adicionar', async (b) => {
            carregando(b, true);
            const { error: e2 } = await supabase.from('question_list_items').insert({ list_id: id, question_id: q2.id, position: itens.length + naLista.size + 1 });
            if (e2) { carregando(b, false); toast(erroTexto(e2), true); return; }
            naLista.add(q2.id); b.replaceWith(selo('Adicionada', 'ok')); await tocar();
          }, 'mais'))) : [el('li', { class: 'adm-nota', text: 'Nenhuma questão encontrada.' })]));
      };
      busca.addEventListener('input', () => { clearTimeout(t2); t2 = setTimeout(buscar, 350); });
      fBanca.addEventListener('change', buscar);
      const copiar = secundario('Copiar link', async () => { try { await navigator.clipboard.writeText(link); toast('Link copiado.'); } catch { toast('Não foi possível copiar. Selecione o link e copie.', true); } }, 'copiar');
      corpo.replaceChildren(
        el('a', { href: '#questoes/listas', class: 'adm-t-voltar', onclick: (e) => { e.preventDefault(); irParaPagina('questoes/listas'); } }, svg('voltar'), 'Todas as listas'),
        el('header', { class: 'adm-t-titulo' },
          el('div', {}, el('div', { class: 'adm-t-titulo-linha' }, el('h2', { text: l.title }), l.is_published ? selo('Publicada', 'ok') : selo('Rascunho', 'aviso')),
            el('p', { class: 'adm-t-meta', text: [l.discipline, `${itens.length} questão(ões)`, `atualizada ${data(l.updated_at)}`].filter(Boolean).join(' · ') }),
            l.description ? el('p', { class: 'adm-c-desc', text: l.description }) : null),
          el('div', { class: 'adm-t-acoes' }, acao('Editar', 'editar', () => formLista(l)),
            acao(l.is_published ? 'Tirar do ar' : 'Publicar', 'questoes', async () => { const { error } = await supabase.from('question_lists').update({ is_published: !l.is_published, updated_at: new Date().toISOString() }).eq('id', id); if (error) toast(erroTexto(error), true); else { toast(l.is_published ? 'Lista tirada do ar.' : 'Lista publicada.'); detalheLista(id); } }),
            acao('Excluir', 'lixeira', async () => { if (!(await conf('Excluir a lista?', 'As questões continuam no banco; só a lista é apagada.', 'Excluir lista'))) return; const { error } = await supabase.from('question_lists').delete().eq('id', id); if (error) toast(erroTexto(error), true); else { toast('Lista excluída.'); irParaPagina('questoes/listas'); } }, true))),
        el('div', { class: 'adm-c-link-lista' }, el('span', { text: 'Link para os estudantes:' }), el('code', { text: link }), copiar, l.is_published ? null : el('small', { text: 'Publique a lista para o link funcionar.' })),
        el('div', { class: 'adm-grade-2 adm-c-lista-grade' },
          el('section', { class: 'adm-t-secao' }, el('h3', {}, 'Questões da lista', el('span', { class: 'adm-t-aba-num', text: num(itens.length) })), itens.length ? lista2 : el('p', { class: 'adm-nota', text: 'Busque ao lado e adicione as questões.' })),
          el('section', { class: 'adm-t-secao' }, el('h3', { text: 'Adicionar do banco' }), el('div', { class: 'adm-filtros' }, el('label', { class: 'adm-t-busca' }, svg('busca'), busca), fBanca), resultados)));
    }

    /* ----- importar */
    function importar() {
      const arq = el('input', { type: 'file', accept: '.csv,.json,text/csv,application/json' });
      const previa = el('div', {});
      const mm = msg();
      const modeloCsv = () => baixarTexto('modelo-questoes.csv', '﻿' + [COLUNAS.join(';'), ['Velocidade média', 'Um carro percorre 120 km em 2 h. Qual a velocidade média?', '30 km/h', '60 km/h', '90 km/h', '120 km/h', '240 km/h', 'B', 'v = Δs/Δt = 120/2 = 60 km/h', 'Física', 'Cinemática', 'Fácil', 'Autoral', '', '2026'].map((c) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(';')].join('\r\n'), 'text/csv;charset=utf-8');
      const modeloJson = () => baixarTexto('modelo-questoes.json', JSON.stringify([{ titulo: 'Velocidade média', enunciado: 'Um carro percorre 120 km em 2 h. Qual a velocidade média?', alternativas: { A: '30 km/h', B: '60 km/h', C: '90 km/h', D: '120 km/h', E: '240 km/h' }, gabarito: 'B', resolucao: 'v = Δs/Δt = 120/2 = 60 km/h', disciplina: 'Física', assunto: 'Cinemática', dificuldade: 'Fácil', banca: 'Autoral', instituicao: '', ano: 2026 }], null, 2), 'application/json');
      corpo.replaceChildren(
        el('section', { class: 'adm-t-secao' }, el('h3', { text: 'Importar questões em lote' }),
          el('p', { class: 'adm-nota', text: 'Envie um arquivo CSV (separado por ponto e vírgula ou vírgula) ou JSON com as colunas abaixo. As questões entram como digitadas (sem imagem). Confira a prévia antes de importar; nada é gravado até você confirmar.' }),
          el('p', { class: 'adm-c-colunas' }, ...COLUNAS.map((c) => el('code', { text: c }))),
          el('p', { class: 'adm-nota', text: 'Questões de somatório (UEM/UFSC) e com imagem continuam pelo editor de questões.' }),
          el('div', { class: 'adm-t-acoes' }, secundario('Baixar modelo CSV', modeloCsv, 'downloads'), secundario('Baixar modelo JSON', modeloJson, 'downloads')),
          el('div', { class: 'adm-t-campo' }, el('label', { for: (arq.id = `adm-c-${++seq}`), text: 'Arquivo (até 5 MB, até 500 questões)' }), arq), mm),
        previa);
      arq.addEventListener('change', async () => {
        const file = arq.files[0]; previa.replaceChildren(); if (!file) return;
        if (file.size > 5 * 1048576) { definir(mm, 'O arquivo passa de 5 MB.', true); return; }
        let registros;
        try {
          const texto = await file.text();
          if (/\.json$/i.test(file.name) || /^\s*[[{]/.test(texto)) { const j = JSON.parse(texto); registros = Array.isArray(j) ? j : Array.isArray(j.questoes) ? j.questoes : [j]; }
          else registros = lerCsv(texto);
        } catch { definir(mm, 'Não consegui ler o arquivo. Confira se é um CSV ou JSON válido (use o modelo).', true); return; }
        if (!registros.length) { definir(mm, 'O arquivo não tem nenhuma questão.', true); return; }
        if (registros.length > 500) { definir(mm, `O arquivo tem ${registros.length} questões; importe no máximo 500 por vez.`, true); return; }
        definir(mm, 'Conferindo duplicadas no banco…');
        let existentes = new Set();
        try { existentes = new Set((await todasQuestoes('statement')).map((q) => semAcento(q.statement).replace(/\s+/g, ' ').trim())); } catch { /* segue sem checar */ }
        const linhas = registros.map((r, i) => { const n = normalizarQuestao(r); const chave = semAcento(n.linha.statement).replace(/\s+/g, ' ').trim(); n.dup = chave && existentes.has(chave); n.n = i + 1; return n; });
        const validas = linhas.filter((l) => !l.erros.length && !l.dup);
        definir(mm, `${linhas.length} lida(s): ${validas.length} pronta(s) para importar, ${linhas.filter((l) => l.dup).length} já existe(m) no banco, ${linhas.filter((l) => l.erros.length).length} com problema.`, !validas.length);
        const publicar = marca('Publicar as que têm gabarito', false, 'As sem gabarito entram como rascunho.');
        const botaoImp = primario(`Importar ${validas.length} questão(ões)`, async (b) => {
          if (!validas.length) return;
          carregando(b, true, 'Importando…');
          let feitas = 0;
          try {
            for (let i = 0; i < validas.length; i += 50) {
              const lote = validas.slice(i, i + 50).map((v) => ({ ...v.linha, status: publicar.input.checked && v.podePublicar ? 'published' : 'draft', published_at: publicar.input.checked && v.podePublicar ? new Date().toISOString() : null, created_by: user.id }));
              const { error } = await supabase.from('physics_questions').insert(lote);
              if (error) throw error;
              feitas += lote.length; b.textContent = `Importando… ${feitas}/${validas.length}`;
            }
            toast(`${feitas} questão(ões) importada(s).`); previa.replaceChildren(el('p', { class: 'adm-nota', text: `${feitas} questão(ões) importada(s). Elas já aparecem no editor e podem entrar em listas.` })); arq.value = '';
          } catch (e) { carregando(b, false); definir(mm, `${feitas} importada(s) antes do erro: ${erroTexto(e)}`, true); }
        }, 'mais');
        botaoImp.disabled = !validas.length;
        previa.append(...[el('section', { class: 'adm-t-secao' }, el('h3', { text: 'Prévia' }),
          el('div', { class: 'adm-tabela-rolagem adm-t-tabela' }, el('table', { class: 'adm-tabela' },
            el('thead', {}, el('tr', {}, ...['#', 'Título', 'Alternativas', 'Gabarito', 'Situação'].map((t) => el('th', { scope: 'col', text: t })))),
            el('tbody', {}, ...linhas.slice(0, 200).map((l) => el('tr', { class: l.erros.length || l.dup ? 'adm-c-linha-erro' : '' },
              el('td', { class: 'num', text: String(l.n) }), el('td', { text: l.linha.title }), el('td', { class: 'num', text: String(l.linha.choices.length) }), el('td', { text: l.linha.correct_option || '—' }),
              el('td', {}, l.erros.length ? selo(l.erros.join('; '), 'erro') : l.dup ? selo('Já existe no banco', 'aviso') : selo(l.podePublicar ? 'Pronta' : 'Pronta (sem gabarito)', 'ok'))))))),
          linhas.length > 200 ? el('p', { class: 'adm-nota', text: `Mostrando 200 de ${linhas.length}.` }) : null,
          el('div', { class: 'adm-t-checks' }, publicar.no), rodape(botaoImp))].filter(Boolean));
      });
    }

    /* ----- exportar */
    async function exportar() {
      corpo.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando filtros…' }));
      let base;
      try { base = await todasQuestoes('id,bank,year,subject,status'); } catch (e) { corpo.replaceChildren(erroBox(e, exportar)); return; }
      const ops = (k) => [...new Set(base.map((q) => q[k]).filter((v) => v !== null && v !== ''))].sort((a, b) => String(b).localeCompare(String(a), 'pt-BR', { numeric: true }));
      const fSit = escolha([['', 'Publicadas e rascunhos'], ['published', 'Só publicadas'], ['draft', 'Só rascunhos']], '');
      const fBanca = escolha([['', 'Todas as bancas'], ...ops('bank').reverse().map((b) => [b, b])], '');
      const fAno = escolha([['', 'Todos os anos'], ...ops('year').map((a) => [a, a])], '');
      const fAss = escolha([['', 'Todos os assuntos'], ...ops('subject').reverse().map((a) => [a, a])], '');
      const contagem = el('p', { class: 'adm-nota', 'aria-live': 'polite' });
      const filtrar = (l) => l.filter((q) => (!fSit.value || q.status === fSit.value) && (!fBanca.value || q.bank === fBanca.value) && (!fAno.value || String(q.year) === fAno.value) && (!fAss.value || q.subject === fAss.value));
      const contar = () => { contagem.textContent = `${num(filtrar(base).length)} questão(ões) com esses filtros.`; };
      [fSit, fBanca, fAno, fAss].forEach((s) => s.addEventListener('change', contar)); contar();
      const gerar = async (b, formato) => {
        carregando(b, true, 'Gerando…');
        try {
          const todas = filtrar(await todasQuestoes('*'));
          const linhas = todas.map(paraLinhaExport);
          const nome = `questoes-${new Date().toISOString().slice(0, 10)}`;
          if (formato === 'json') baixarTexto(`${nome}.json`, JSON.stringify(linhas.map((l) => ({ ...l, alternativas: Object.fromEntries(['A', 'B', 'C', 'D', 'E'].filter((k) => l[k]).map((k) => [k, l[k]])), A: undefined, B: undefined, C: undefined, D: undefined, E: undefined })), null, 2), 'application/json');
          else baixarCsv('questoes', [[...COLUNAS, 'situacao', 'formato'], ...linhas.map((l) => [...COLUNAS.map((c) => l[c]), l.situacao, l.formato])]);
          toast(`${todas.length} questão(ões) exportada(s).`);
        } catch (e) { toast(erroTexto(e), true); }
        carregando(b, false);
      };
      corpo.replaceChildren(el('section', { class: 'adm-t-secao' }, el('h3', { text: 'Exportar o banco' }),
        el('p', { class: 'adm-nota', text: 'O arquivo usa as mesmas colunas da importação, então serve de cópia de segurança e para editar em planilha. Questões com imagem saem sem a imagem (formato "imagem").' }),
        el('div', { class: 'adm-filtros' }, fSit, fBanca, fAno, fAss), contagem,
        el('div', { class: 'adm-t-acoes' }, primario('Baixar CSV (planilha)', (b) => gerar(b, 'csv'), 'downloads'), secundario('Baixar JSON', (b) => gerar(b, 'json'), 'downloads'))));
    }

    return { rota: (sub) => {
      const [aba, id] = String(sub || 'listas').split('/');
      const k = abas.some(([x]) => x === aba) ? aba : 'listas';
      marcar(k);
      const chave = `${k}/${id || ''}`; if (chave === atual) return; atual = chave;
      if (k === 'importar') importar(); else if (k === 'exportar') exportar(); else if (id) detalheLista(id); else listas();
    } };
  }

  /* ================================================================ PIX: alteração confirmada e histórico */
  function pix(alvo) {
    const atualBox = el('div', {});
    const hist = el('div', {});
    alvo.replaceChildren(
      el('div', { class: 'adm-t-cabeca' }, el('div', {}, el('h2', { class: 'adm-titulo', text: 'PIX e contribuições' }),
        el('p', { class: 'adm-nota', text: 'O que aparece na página Apoie. Toda alteração pede confirmação (os 4 últimos caracteres da chave nova), fica no histórico e avisa os administradores se a chave mudar.' })),
        el('a', { class: 'button button-outline adm-botao-p', href: '/apoie/', target: '_blank', rel: 'noopener' }, 'Ver a página Apoie', svg('externo'))),
      atualBox, el('section', { class: 'adm-t-secao' }, el('h3', { text: 'Histórico de alterações' }), hist));
    let atual = {};
    async function carregar() {
      atualBox.replaceChildren(el('p', { class: 'adm-nota', role: 'status', text: 'Carregando…' }));
      const { data: d, error } = await supabase.from('site_settings').select('value,updated_at').eq('key', 'pix').maybeSingle();
      if (error) { atualBox.replaceChildren(erroBox(error, carregar)); return; }
      atual = d?.value || {};
      const qr = String(atual.qr_image_data || '').startsWith('data:image/') ? atual.qr_image_data : '';
      atualBox.replaceChildren(el('section', { class: 'adm-cartao adm-c-pix' },
        el('div', { class: 'adm-c-pix-qr' }, qr ? el('img', { src: qr, alt: 'QR Code PIX atual' }) : el('span', { text: 'Sem QR Code' })),
        el('div', { class: 'adm-c-pix-txt' },
          el('p', { class: 'adm-c-previa-rot', text: 'Publicado agora' }),
          el('dl', { class: 'adm-dl' }, el('dt', { text: 'Chave' }), el('dd', {}, atual.pix_key ? el('code', { text: atual.pix_key }) : el('span', { class: 'adm-kpi-aviso', text: 'Nenhuma chave cadastrada' })),
            el('dt', { text: 'Texto de apoio' }), el('dd', { text: atual.instructions || '—' }),
            el('dt', { text: 'Última alteração' }), el('dd', { text: dataHora(d?.updated_at) })),
          el('div', { class: 'adm-t-acoes' }, primario('Alterar dados do PIX', () => formulario(), 'editar')))));
      carregarHist();
    }
    async function carregarHist() {
      hist.replaceChildren(el('p', { class: 'adm-nota', text: 'Carregando…' }));
      let linhas;
      try { linhas = await rpc('admin_pix_historico', { p_limite: 50 }) || []; } catch (e) { hist.replaceChildren(erroBox(e, carregarHist)); return; }
      if (!linhas.length) { hist.replaceChildren(el('p', { class: 'adm-nota', text: 'Nenhuma alteração registrada desde que o histórico foi ativado (09/12/2026).' })); return; }
      hist.replaceChildren(el('div', { class: 'adm-tabela-rolagem adm-t-tabela' }, el('table', { class: 'adm-tabela' },
        el('thead', {}, el('tr', {}, ...['Quando', 'Quem', 'Chave', 'O que mudou', 'Observação', ''].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, ...linhas.map((h) => el('tr', {},
          el('td', { text: dataHora(h.quando) }), el('td', { text: h.autor }),
          el('td', {}, h.chave_antes === h.chave_depois ? el('code', { text: h.chave_depois }) : el('span', {}, el('code', { class: 'adm-c-antes', text: h.chave_antes || '(vazia)' }), ' → ', el('code', { text: h.chave_depois }))),
          el('td', { text: [h.chave_antes !== h.chave_depois ? 'chave' : '', h.texto_mudou ? 'texto' : '', h.qr_mudou ? 'QR Code' : ''].filter(Boolean).join(', ') || 'nada (mesmos dados)' }),
          el('td', { text: h.nota || '—' }),
          el('td', {}, h.restauravel ? el('button', { type: 'button', class: 'adm-link', text: 'Restaurar a versão anterior', onclick: () => restaurar(h) }) : null)))))));
    }
    function confirmarChave(titulo, chave, resumo, aoConfirmar) {
      const g = gaveta(titulo);
      const conf2 = entrada({ maxlength: '4', autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'adm-pix-ajuda' });
      const nota = entrada({ maxlength: '300', placeholder: 'Ex.: troca da conta do projeto' });
      const mm = msg();
      g.corpo.append(resumo,
        el('div', { class: 'adm-c-pix-alerta', role: 'note' }, svg('pix'), el('p', { text: 'Confira com atenção: quem doar vai enviar dinheiro para esta chave.' })),
        campo('Digite os 4 últimos caracteres da chave', conf2, null, true),
        el('small', { id: 'adm-pix-ajuda', class: 'adm-nota', text: 'Isso evita salvar uma chave digitada errada.' }),
        campo('Observação para o histórico (opcional)', nota, null, true), mm,
        rodape(secundario('Voltar', () => g.fechar()), primario('Confirmar e publicar', async (b) => {
          if (conf2.value.trim().toLowerCase() !== chave.slice(-4).toLowerCase()) { definir(mm, 'Os caracteres não conferem com o final da chave.', true); conf2.focus(); return; }
          carregando(b, true, 'Publicando…');
          try { await aoConfirmar(conf2.value.trim(), nota.value.trim()); g.fechar(); toast('PIX atualizado na página Apoie.'); carregar(); }
          catch (e) { carregando(b, false); definir(mm, erroTexto(e), true); }
        })));
      conf2.focus();
    }
    function formulario() {
      const g = gaveta('Alterar dados do PIX');
      const chave = entrada({ maxlength: '200', value: atual.pix_key || '', autocomplete: 'off', spellcheck: 'false' });
      const texto = area({ maxlength: '500', rows: '4' }); texto.value = atual.instructions || '';
      const qrIn = el('input', { type: 'file', accept: IMG_TIPOS.join(',') });
      let qr = String(atual.qr_image_data || '').startsWith('data:image/') ? atual.qr_image_data : '';
      const qrPrev = el('div', { class: 'adm-c-pix-qr' });
      const mostrarQr = () => qrPrev.replaceChildren(qr ? el('img', { src: qr, alt: 'Prévia do QR Code' }) : el('span', { text: 'Sem QR Code' }));
      mostrarQr();
      const qrInfo = el('small', { text: 'PNG, JPG ou WebP, até 512 KB.' });
      const tirarQr = el('button', { type: 'button', class: 'adm-link', text: 'Remover QR Code', onclick: () => { qr = ''; qrIn.value = ''; mostrarQr(); } });
      qrIn.addEventListener('change', () => {
        const f2 = qrIn.files[0]; if (!f2) return;
        if (!IMG_TIPOS.includes(f2.type) || f2.size > 524288) { qrInfo.textContent = 'A imagem precisa ser PNG, JPG ou WebP de até 512 KB.'; qrInfo.dataset.estado = 'erro'; qrIn.value = ''; return; }
        const r = new FileReader(); r.onload = () => { qr = String(r.result); mostrarQr(); qrInfo.textContent = f2.name; qrInfo.dataset.estado = ''; }; r.readAsDataURL(f2);
      });
      const mm = msg();
      g.corpo.append(
        campo('Chave PIX', chave, 'E-mail, telefone, CPF/CNPJ ou chave aleatória, exatamente como no banco.', true),
        campo('Texto de apoio', texto, 'Até 500 caracteres.', true),
        el('div', { class: 'adm-t-campo is-largo' }, el('label', { for: (qrIn.id = `adm-c-${++seq}`), text: 'QR Code' }), el('div', { class: 'adm-c-capa-linha' }, qrPrev, el('div', {}, qrIn, qrInfo, tirarQr))),
        mm,
        rodape(secundario('Cancelar', () => g.fechar()), primario('Revisar alteração', () => {
          const k = chave.value.trim();
          if (k.length < 5) { definir(mm, 'Informe a chave PIX completa.', true); chave.focus(); return; }
          const mudou = (a, b) => (a || '') !== (b || '');
          const linhaR = (rot, antes, depois, mostrarValor = true) => el('div', { class: `adm-c-diff${mudou(antes, depois) ? ' is-mudou' : ''}` }, el('strong', { text: rot }),
            mudou(antes, depois) ? (mostrarValor ? el('span', {}, el('code', { class: 'adm-c-antes', text: antes || '(vazio)' }), ' → ', el('code', { text: depois || '(vazio)' })) : el('span', { text: 'alterado' })) : el('span', { class: 'adm-nota', text: 'sem mudança' }));
          const resumo = el('div', { class: 'adm-c-diffs' }, el('p', { class: 'adm-c-previa-rot', text: 'Resumo da alteração' }),
            linhaR('Chave', atual.pix_key, k), linhaR('Texto', atual.instructions, texto.value.trim(), false), linhaR('QR Code', atual.qr_image_data, qr, false));
          if (!mudou(atual.pix_key, k) && !mudou(atual.instructions, texto.value.trim()) && !mudou(atual.qr_image_data, qr)) { definir(mm, 'Nada mudou.', true); return; }
          const valores = { k, t: texto.value.trim(), qr };
          g.fechar();
          confirmarChave('Confirmar a alteração do PIX', k, resumo, (c, nota) => rpc('admin_pix_salvar', { p_chave: valores.k, p_instrucoes: valores.t, p_qr: valores.qr, p_confirmacao: c, p_nota: nota }));
        })));
      chave.focus();
    }
    function restaurar(h) {
      const resumo = el('div', { class: 'adm-c-diffs' }, el('p', { class: 'adm-c-previa-rot', text: `Voltar para a versão anterior à alteração de ${dataHora(h.quando)}` }),
        el('div', { class: 'adm-c-diff is-mudou' }, el('strong', { text: 'Chave' }), el('span', {}, el('code', { class: 'adm-c-antes', text: atual.pix_key || '(vazia)' }), ' → ', el('code', { text: h.chave_antes }))));
      confirmarChave('Restaurar versão do PIX', h.chave_antes, resumo, (c) => rpc('admin_pix_restaurar', { p_historico: h.id, p_confirmacao: c }));
    }
    carregar();
  }

  return { gerenciador, transmissoes, cursos, downloads, laboratorios, questoes, pix, toast, gaveta, campo, entrada, area, escolha, marca, msg, definir, rodape, primario, secundario, acao, vazio, erroBox, tamanho, semAcento, slugDe, campoCapa, miniCapa, urlCapa, apagarArquivos, paraLocal, BUCKET, AREAS, VISIB, DIFICULDADES };
}
