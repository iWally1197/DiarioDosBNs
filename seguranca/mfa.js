/* Diário dos BNs — verificação em duas etapas (TOTP, aplicativo autenticador).
   Com um fator verificado, o banco só libera os poderes de administrador para sessões aal2
   (função public.is_admin → public.mfa_ok). Este módulo monta só com createElement e textContent as telas de:
     • pedir o código depois da senha (pedirSegundoFator);
     • ativar e desativar a verificação no perfil (montarPainel). */

const CLASSES_PADRAO = Object.freeze({
  formulario: 'account-form',
  botao: 'account-button account-button-primary',
  botaoSecundario: 'account-button',
  mensagem: 'account-message'
});

function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const f of filhos) if (f !== null && f !== undefined && f !== false) n.append(f);
  return n;
}

const aviso = (no, texto, tipo = '') => {
  if (!no) return;
  no.textContent = texto;
  no.dataset.state = tipo;
  no.classList.toggle('is-error', tipo === 'error');
  no.classList.toggle('is-success', tipo === 'success');
  no.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
};

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const codigoValido = (v) => /^\d{6}$/.test(v);

export async function nivel(client) {
  const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  return data || { currentLevel: 'aal1', nextLevel: 'aal1' };
}

/* verdadeiro quando a conta tem fator verificado e a sessão ainda não passou por ele */
export async function precisaSegundoFator(client) {
  try {
    const d = await nivel(client);
    return d.nextLevel === 'aal2' && d.currentLevel !== 'aal2';
  } catch {
    return false;
  }
}

async function fatores(client) {
  const { data, error } = await client.auth.mfa.listFactors();
  if (error) throw error;
  const todos = data?.all || [];
  return {
    verificado: (data?.totp || []).find((f) => f.status === 'verified') || todos.find((f) => f.factor_type === 'totp' && f.status === 'verified') || null,
    pendentes: todos.filter((f) => f.status !== 'verified')
  };
}

function campoCodigo(id) {
  const input = el('input', { id, name: 'codigo', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', maxlength: '6', minlength: '6', required: true, 'aria-describedby': `${id}-ajuda` });
  const label = el('label', { for: id }, 'Código de 6 dígitos', input);
  const ajuda = el('p', { id: `${id}-ajuda`, class: 'mfa-ajuda', text: 'Abra o aplicativo autenticador (Google Authenticator, Microsoft Authenticator, 2FAS ou outro) e digite o código do Diário dos BNs.' });
  return { input, label, ajuda };
}

/* Pede o código depois da senha. Resolve quando a sessão vira aal2; rejeita se a pessoa sair. */
export function pedirSegundoFator(container, client, { classes = {}, titulo = 'Verificação em duas etapas' } = {}) {
  const c = { ...CLASSES_PADRAO, ...classes };
  return new Promise((resolve, reject) => {
    const { input, label, ajuda } = campoCodigo('mfa-codigo');
    const mensagem = el('p', { class: c.mensagem, 'aria-live': 'polite' });
    const confirmar = el('button', { class: c.botao, type: 'submit', text: 'Confirmar código' });
    const sair = el('button', { class: c.botaoSecundario, type: 'button', text: 'Sair da conta' });
    const form = el('form', { class: `${c.formulario} mfa-form`, novalidate: true }, label, ajuda, confirmar, sair, mensagem);
    const bloco = el('section', { class: 'mfa-bloco', 'aria-labelledby': 'mfa-titulo' },
      el('h2', { id: 'mfa-titulo', text: titulo }),
      el('p', { text: 'Esta conta usa um segundo fator. Digite o código atual para continuar.' }),
      form);
    container.replaceChildren(bloco);
    input.focus();
    let falhas = 0;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const codigo = input.value.replace(/\s+/g, '');
      if (!codigoValido(codigo)) { aviso(mensagem, 'Digite os 6 números do código.', 'error'); input.focus(); return; }
      confirmar.disabled = true;
      aviso(mensagem, 'Conferindo o código…');
      try {
        const { verificado } = await fatores(client);
        if (!verificado) throw new Error('sem-fator');
        const { error } = await client.auth.mfa.challengeAndVerify({ factorId: verificado.id, code: codigo });
        if (error) throw error;
        aviso(mensagem, 'Código confirmado.', 'success');
        resolve();
      } catch (erro) {
        falhas += 1;
        if (falhas >= 3) await esperar(Math.min(10000, 1000 * 2 ** (falhas - 2)));
        aviso(mensagem, String(erro?.message || '') === 'sem-fator'
          ? 'Não encontramos o fator desta conta. Entre de novo ou fale com o responsável pelo site.'
          : 'Código incorreto ou expirado. Espere o próximo código do aplicativo e tente de novo.', 'error');
        input.select();
      } finally {
        confirmar.disabled = false;
      }
    });
    sair.addEventListener('click', async () => {
      sair.disabled = true;
      try { await client.auth.signOut(); } catch {}
      reject(new Error('mfa-cancelado'));
    });
  });
}

/* Painel do perfil: ativar ou desativar a verificação em duas etapas */
export async function montarPainel(container, client, { classes = {}, papel = '' } = {}) {
  const c = { ...CLASSES_PADRAO, ...classes };
  const corpo = el('div', { class: 'mfa-corpo' });
  const mensagem = el('p', { class: c.mensagem, 'aria-live': 'polite' });
  container.replaceChildren(
    el('h2', { text: 'Verificação em duas etapas' }),
    el('p', { text: papel === 'admin'
      ? 'Recomendado para a conta de administrador: depois de ativar, as ações administrativas só funcionam com o código do aplicativo.'
      : 'Proteja sua conta com um código do aplicativo autenticador, pedido depois da senha.' }),
    corpo, mensagem);

  const desenhar = async () => {
    aviso(mensagem, '');
    let estado;
    try { estado = await fatores(client); } catch (erro) { aviso(mensagem, 'Não foi possível consultar a verificação em duas etapas agora.', 'error'); return; }
    if (estado.verificado) {
      const desde = estado.verificado.created_at ? new Date(estado.verificado.created_at).toLocaleDateString('pt-BR') : '';
      const desativar = el('button', { class: c.botaoSecundario, type: 'button', text: 'Desativar verificação' });
      corpo.replaceChildren(el('p', { class: 'mfa-status mfa-ativa', text: `Ativada${desde ? ` desde ${desde}` : ''}.` }), desativar);
      desativar.addEventListener('click', async () => {
        if (!window.confirm('Desativar a verificação em duas etapas? A conta volta a depender só da senha.')) return;
        desativar.disabled = true;
        try {
          if (await precisaSegundoFator(client)) {
            const area = el('div');
            corpo.append(area);
            await pedirSegundoFator(area, client, { classes: c, titulo: 'Confirme com o código atual' });
          }
          const { error } = await client.auth.mfa.unenroll({ factorId: estado.verificado.id });
          if (error) throw error;
          aviso(mensagem, 'Verificação em duas etapas desativada.', 'success');
          await desenhar();
        } catch (erro) {
          desativar.disabled = false;
          if (String(erro?.message) !== 'mfa-cancelado') aviso(mensagem, 'Não foi possível desativar agora. Confira o código e tente de novo.', 'error');
        }
      });
      return;
    }
    const ativar = el('button', { class: c.botao, type: 'button', text: 'Ativar verificação em duas etapas' });
    corpo.replaceChildren(el('p', { class: 'mfa-status', text: 'Desativada.' }), ativar);
    ativar.addEventListener('click', async () => {
      ativar.disabled = true;
      aviso(mensagem, 'Preparando…');
      try {
        for (const f of estado.pendentes) await client.auth.mfa.unenroll({ factorId: f.id });
        const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Diário dos BNs ${new Date().toISOString().slice(0, 10)}` });
        if (error) throw error;
        const qr = String(data?.totp?.qr_code || '');
        const segredo = String(data?.totp?.secret || '');
        const { input, label, ajuda } = campoCodigo('mfa-codigo-ativar');
        const confirmar = el('button', { class: c.botao, type: 'submit', text: 'Confirmar e ativar' });
        const cancelar = el('button', { class: c.botaoSecundario, type: 'button', text: 'Cancelar' });
        const form = el('form', { class: `${c.formulario} mfa-form`, novalidate: true }, label, ajuda, confirmar, cancelar);
        const imagem = /^data:image\/svg\+xml/.test(qr)
          ? el('img', { class: 'mfa-qr', src: qr, width: '200', height: '200', style: 'display:block;background:#fff;padding:8px;border-radius:8px;margin:12px 0', alt: 'QR Code para cadastrar o Diário dos BNs no aplicativo autenticador' })
          : null;
        corpo.replaceChildren(
          el('ol', { class: 'mfa-passos' },
            el('li', { text: 'Instale um aplicativo autenticador no celular.' }),
            el('li', { text: 'No aplicativo, escolha adicionar conta e leia o QR Code (ou digite a chave abaixo).' }),
            el('li', { text: 'Digite o código de 6 números que o aplicativo mostrar.' })),
          imagem,
          el('p', { class: 'mfa-segredo' }, 'Chave para digitar: ', el('code', { text: segredo.replace(/(.{4})/g, '$1 ').trim() })),
          el('p', { class: 'mfa-ajuda', text: 'Não tire foto nem compartilhe o QR Code ou a chave: quem tiver os dois gera os seus códigos.' }),
          form);
        aviso(mensagem, '');
        input.focus();
        cancelar.addEventListener('click', async () => {
          try { await client.auth.mfa.unenroll({ factorId: data.id }); } catch {}
          await desenhar();
        });
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const codigo = input.value.replace(/\s+/g, '');
          if (!codigoValido(codigo)) { aviso(mensagem, 'Digite os 6 números do código.', 'error'); return; }
          confirmar.disabled = true;
          try {
            const { error: erroVerificar } = await client.auth.mfa.challengeAndVerify({ factorId: data.id, code: codigo });
            if (erroVerificar) throw erroVerificar;
            aviso(mensagem, 'Pronto! A partir de agora o site pede o código depois da senha.', 'success');
            await desenhar();
            aviso(mensagem, 'Pronto! A partir de agora o site pede o código depois da senha.', 'success');
          } catch {
            confirmar.disabled = false;
            aviso(mensagem, 'Código incorreto ou expirado. Confira o relógio do celular e tente o próximo código.', 'error');
          }
        });
      } catch (erro) {
        ativar.disabled = false;
        aviso(mensagem, 'Não foi possível iniciar a ativação agora. Tente de novo em instantes.', 'error');
      }
    });
  };
  await desenhar();
}
