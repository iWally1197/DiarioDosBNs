/* Diário dos BNs — Gerenciar laboratórios → Química (20/12/2026).
   Fica na mesma página da categoria Física (/admin-laboratorios/) e usa os mesmos componentes dela
   (dashboard-cards, account-section, admin-lab-*, admin-table) e a mesma tabela do banco (animations).
   Cada laboratório tem o próprio estado; a chave geral suspende todos sem apagar esses estados.
   Os registros estão em laboratorio-quimica-publicacao.js. A autorização é conferida pelo banco. */
import { CHEM_AREAS, CHEM_EXPERIMENTS, areaName } from '../laboratorio-quimica-lista.js?v=quimica-20261220-2';
import { gravarPublicacao, explicarPublicacao, conferirNoSite, notaDoSite, reler } from './publicar-laboratorio.js?v=pub-20261230-1';
import { QUIMICA_PUBLICACAO, QUIMICA_SLUGS, CHAVE_GERAL_QUIMICA, MARCADOR_QUIMICA, ACOMPANHA_QUIMICA, registroQuimica } from '../laboratorio-quimica-publicacao.js?v=pub-20261230-1';

export async function montarQuimicaAdmin(root, { supabase, safeText, withDeadline, explicarErro }) {
  const { data: authData, error: authError } = await withDeadline(supabase.auth.getUser(), 'A validação da conta de administrador demorou demais.');
  if (authError) throw authError;
  if (!authData.user?.id) throw new Error('Entre novamente na conta de administrador para gerenciar os laboratórios.');

  // prepara os registros que faltarem (mesmo procedimento da categoria Física)
  const { data: existentes, error: erroExistentes } = await withDeadline(
    supabase.from('animations').select('slug').in('slug', QUIMICA_SLUGS),
    'Não foi possível verificar os controles dos laboratórios de Química. Tente novamente.');
  if (erroExistentes) throw erroExistentes;
  const ja = new Set((existentes || []).map((x) => x.slug));
  const sementes = [...QUIMICA_PUBLICACAO, CHAVE_GERAL_QUIMICA, MARCADOR_QUIMICA].filter((r) => !ja.has(r.slug))
    .map((r) => ({ slug: r.slug, title: r.title, topic: r.topic, summary: r.summary || '', level: r.level || 'Ensino médio', is_published: r.padrao === true, created_by: authData.user.id }));
  if (sementes.length) {
    const { error } = await withDeadline(supabase.from('animations').insert(sementes), 'Não foi possível preparar os controles dos laboratórios de Química. Tente novamente.');
    if (error && error.code !== '23505') throw error;
  }

  const estados = new Map();
  async function ler() {
    const { data, error } = await withDeadline(
      supabase.from('animations').select('slug,is_published').in('slug', QUIMICA_SLUGS),
      'A consulta dos laboratórios de Química demorou demais. Tente novamente.', 12000);
    if (error) throw error;
    estados.clear();
    for (const r of data || []) estados.set(r.slug, r.is_published === true);
    const faltando = QUIMICA_SLUGS.filter((s) => !estados.has(s));
    if (faltando.length) throw new Error('Não foi possível preparar os registros de controle: ' + faltando.join(', ') + '. Verifique as permissões de administrador no Supabase.');
    // o marcador fica sempre publicado; sem ele o site ignora o painel e usa o estado padrão
    if (estados.get(MARCADOR_QUIMICA.slug) !== true) {
      const { error: erroMarcador } = await supabase.from('animations').update({ is_published: true }).eq('slug', MARCADOR_QUIMICA.slug);
      if (erroMarcador) throw erroMarcador;
      estados.set(MARCADOR_QUIMICA.slug, true);
    }
  }
  await ler();

  let busca = '', assunto = '', situacao = 'all', ocupado = false, emCurso = null, mensagem = '', mensagemErro = false;
  const suspensa = () => estados.get(CHAVE_GERAL_QUIMICA.slug) !== true;
  const proprio = (item) => { const r = registroQuimica(item.id); return r ? estados.get(r.slug) === true : false; };
  /* situação de cada cartão do catálogo: preparacao | no-ar | fora | suspenso */
  const situacaoDe = (item) => !item.available || !registroQuimica(item.id) ? 'preparacao' : !proprio(item) ? 'fora' : suspensa() ? 'suspenso' : 'no-ar';
  const visiveis = () => CHEM_EXPERIMENTS.filter((item) => {
    const texto = `${item.title} ${areaName(item.area)} ${item.keywords || ''}`.toLocaleLowerCase('pt-BR');
    const s = situacaoDe(item);
    return (!busca || texto.includes(busca.toLocaleLowerCase('pt-BR'))) && (!assunto || item.area === assunto)
      && (situacao === 'all' || (situacao === 'fora' ? s === 'fora' || s === 'suspenso' : s === situacao));
  });

  const selo = (s, item) => {
    if (s === 'no-ar') return '<span class="admin-lab-state is-published"><span class="admin-lab-state__icon" aria-hidden="true">✓</span>Publicado</span>';
    if (s === 'fora') return `<span class="admin-lab-state is-unpublished"><span class="admin-lab-state__icon" aria-hidden="true">○</span>${item?.otimizacao ? 'Fora do ar · em otimização' : 'Fora do ar'}</span>`;
    if (s === 'suspenso') return '<span class="admin-lab-state is-unpublished"><span class="admin-lab-state__icon" aria-hidden="true">⏸</span>Suspenso pelo controle geral</span>';
    return '<span class="admin-lab-state"><span class="admin-lab-state__icon" aria-hidden="true">…</span>Em preparação</span>';
  };

  function render() {
    const foco = document.activeElement?.id, cursor = foco === 'admin-qui-search' ? document.activeElement.selectionStart : null;
    const lista = visiveis();
    const comBancada = CHEM_EXPERIMENTS.filter((e) => situacaoDe(e) !== 'preparacao');
    const noAr = comBancada.filter((e) => situacaoDe(e) === 'no-ar').length;
    const fora = comBancada.length - noAr;
    const preparacao = CHEM_EXPERIMENTS.length - comBancada.length;
    const ligadosProprios = QUIMICA_PUBLICACAO.filter((r) => estados.get(r.slug)).length;
    const geral = suspensa();
    const opcoes = CHEM_AREAS.map((a) => `<option value="${safeText(a.key)}" ${assunto === a.key ? 'selected' : ''}>${safeText(a.name)}</option>`).join('');
    const linhas = lista.map((item) => {
      const s = situacaoDe(item), r = registroQuimica(item.id), segue = ACOMPANHA_QUIMICA[item.id];
      let acao;
      if (s === 'preparacao') acao = '<small class="admin-user-detail">Sem bancada ainda</small>';
      else if (segue) acao = `<small class="admin-user-detail">Acompanha ${safeText(r.title)} (mesma página)</small>`;
      else acao = `<button class="button button-outline" type="button" data-qui-acao="${safeText(r.slug)}" ${ocupado ? 'disabled' : ''}>${emCurso?.slug === r.slug ? (emCurso.publicar ? 'Publicando…' : 'Tirando do ar…') : proprio(item) ? 'Tirar do ar' : 'Publicar'}</button>`;
      const detalhe = s === 'suspenso' ? 'Volta ao ar quando o controle geral for reativado.' : r ? r.pagina : 'Bancada ainda não construída.';
      return `<tr>
        <td><b>${r ? `<a href="${safeText(r.pagina)}" target="_blank" rel="noopener">${safeText(item.title)}</a>` : safeText(item.title)}</b><small class="admin-user-detail">${safeText(detalhe)}</small></td>
        <td>${safeText(areaName(item.area))}</td>
        <td>${selo(s, item)}</td>
        <td>${acao}</td>
      </tr>`;
    }).join('');
    root.innerHTML = `<div class="dashboard-cards admin-lab-stats">
      <article><b>${CHEM_EXPERIMENTS.length}</b><span>laboratórios de Química</span></article>
      <article><b>${noAr}</b><span>publicados</span></article>
      <article><b>${fora}</b><span>fora do ar</span></article>
      <article><b>${preparacao}</b><span>em preparação</span></article>
    </div>
    <section class="account-section">
      <div class="section-kicker">QUÍMICA</div>
      <h2>Escolha quais laboratórios de Química ficam no ar</h2>
      <p>Fora do ar, o laboratório sai do catálogo de Química, do menu e da busca, e quem abrir o endereço direto vê um aviso no lugar da bancada. Contas de administrador continuam vendo o laboratório, com uma faixa de aviso.</p>
      <div class="admin-lab-visibility-guide" role="group" aria-label="Legenda da situação dos laboratórios de Química">
        <span>${selo('no-ar')}<small>Aparece para todos.</small></span>
        <span>${selo('fora')}<small>Retirado individualmente.</small></span>
        <span>${selo('suspenso')}<small>No ar por si, mas suspenso pelo controle geral.</small></span>
      </div>
      <h3>Controle geral</h3>
      <div class="admin-lab-actions" role="group" aria-label="Controle geral dos laboratórios de Química">
        ${geral
          ? '<span class="admin-lab-state is-unpublished"><span class="admin-lab-state__icon" aria-hidden="true">⏸</span>Todos suspensos</span>'
          : '<span class="admin-lab-state is-published"><span class="admin-lab-state__icon" aria-hidden="true">✓</span>Liberados</span>'}
        ${geral
          ? `<button class="button button-primary" type="button" data-qui-geral="true" ${ocupado ? 'disabled' : ''}>${ocupado ? 'Salvando…' : 'Reativar laboratórios de Química'}</button>`
          : `<button class="button button-outline" type="button" data-qui-geral="false" ${ocupado ? 'disabled' : ''}>${ocupado ? 'Aguarde…' : 'Suspender todos os laboratórios de Química'}</button>`}
      </div>
      <p class="admin-lab-feedback">${geral
        ? `Ao reativar, voltam ao ar os ${ligadosProprios} laboratório(s) que estavam no ar antes da suspensão; os retirados individualmente continuam fora do ar.`
        : 'Suspender tira todos do ar de uma vez e guarda o estado de cada um.'}</p>
      <div class="admin-lab-toolbar">
        <label for="admin-qui-search">Buscar por nome ou assunto<input id="admin-qui-search" type="search" value="${safeText(busca)}" placeholder="Ex.: pilhas, tabela, reações" autocomplete="off" ${ocupado ? 'disabled' : ''}></label>
        <label for="admin-qui-area">Assunto<select id="admin-qui-area" ${ocupado ? 'disabled' : ''}><option value="">Todos os assuntos</option>${opcoes}</select></label>
        <label for="admin-qui-situacao">Situação<select id="admin-qui-situacao" ${ocupado ? 'disabled' : ''}>
          <option value="all" ${situacao === 'all' ? 'selected' : ''}>Todas</option>
          <option value="no-ar" ${situacao === 'no-ar' ? 'selected' : ''}>Publicado</option>
          <option value="fora" ${situacao === 'fora' ? 'selected' : ''}>Fora do ar ou suspenso</option>
          <option value="preparacao" ${situacao === 'preparacao' ? 'selected' : ''}>Em preparação</option>
        </select></label>
      </div>
      <p class="admin-lab-feedback" role="status" aria-live="polite" data-error="${mensagemErro}">${safeText(mensagem || `Mostrando ${lista.length} de ${CHEM_EXPERIMENTS.length} laboratórios de Química.`)}</p>
      <div class="table-scroll"><table class="admin-table"><thead><tr><th>Laboratório</th><th>Assunto</th><th>Situação</th><th>Ação</th></tr></thead><tbody>${linhas || '<tr><td colspan="4">Nenhum laboratório corresponde aos filtros.</td></tr>'}</tbody></table></div>
      <p class="privacy-note">A autorização também é conferida pelo Supabase. Somente uma sessão com papel de administrador ativo pode alterar o estado de publicação; a interface não é a barreira de segurança.</p>
    </section>`;
    if (foco === 'admin-qui-search') { const i = root.querySelector('#admin-qui-search'); i?.focus(); if (i && cursor !== null) i.setSelectionRange(cursor, cursor); }
  }

  async function gravar(slug, publicar, confirmacao, sucesso) {
    if (ocupado || !window.confirm(confirmacao)) return;
    ocupado = true; emCurso = { slug, publicar }; mensagem = ''; mensagemErro = false; render();
    try {
      const linha = await gravarPublicacao(supabase, slug, publicar);
      estados.set(slug, linha.is_published === true);
      const site = await conferirNoSite([slug], publicar).catch(() => null);
      mensagem = `${sucesso}${linha.jaEstava ? ' (Já estava assim: alguém mudou antes.)' : ''} ${notaDoSite(site)}`; mensagemErro = site === false;
    } catch (erro) {
      let relido = true; try { await ler(); } catch { relido = false; }
      mensagem = `Não foi possível alterar: ${explicarPublicacao(erro)}${relido ? '' : ' Não consegui reler o estado; atualize a página antes de tentar de novo.'}`; mensagemErro = true;
    } finally { ocupado = false; emCurso = null; render(); }
  }

  root.addEventListener('input', (e) => { if (e.target.id === 'admin-qui-search') { busca = e.target.value; mensagem = ''; render(); } });
  root.addEventListener('change', (e) => {
    if (e.target.id === 'admin-qui-area') { assunto = e.target.value; mensagem = ''; render(); }
    if (e.target.id === 'admin-qui-situacao') { situacao = e.target.value; mensagem = ''; render(); }
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-qui-acao]')) {
      const r = QUIMICA_PUBLICACAO.find((x) => x.slug === b.dataset.quiAcao); if (!r) return;
      const publicar = estados.get(r.slug) !== true;
      const nota = publicar && suspensa() ? ' Ele só aparece para os visitantes quando o controle geral for reativado.' : '';
      void gravar(r.slug, publicar,
        `${publicar ? `Publicar “${r.title}”? Fica disponível para todos.` : `Tirar “${r.title}” do ar? Sai das listas e o endereço direto deixa de abrir para os visitantes. Nada é apagado.`}${nota}`,
        `“${r.title}” ${publicar ? 'publicado' : 'fora do ar'}.${nota}`);
    } else if (b.matches('[data-qui-geral]')) {
      const reativar = b.dataset.quiGeral === 'true';
      const n = QUIMICA_PUBLICACAO.filter((r) => estados.get(r.slug)).length;
      void gravar(CHAVE_GERAL_QUIMICA.slug, reativar,
        reativar
          ? `Reativar os laboratórios de Química? Voltam ao ar os ${n} que estavam no ar antes da suspensão.`
          : `Suspender todos os laboratórios de Química? Os ${n} que estão no ar saem do ar para os visitantes. O estado de cada um fica guardado e volta ao reativar.`,
        reativar ? `Laboratórios de Química reativados: ${n} no ar.` : 'Todos os laboratórios de Química foram suspensos.');
    }
  });
  reler(root, async () => { if (ocupado) return; const antes = JSON.stringify([...estados]); try { await ler(); } catch { return; } if (antes !== JSON.stringify([...estados])) render(); });
  render();
}
