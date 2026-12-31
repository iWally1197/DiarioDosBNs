/* Diário dos BNs — publicar e tirar do ar (Física e Química usam a mesma função).
   Só devolve sucesso depois que o banco devolve a linha alterada. Quando nenhuma linha muda, descobre o motivo em vez de
   fingir que deu certo. Quem autoriza é o banco (RLS + gatilho); aqui só se explica a recusa. */
import { lerPublicados } from '../laboratorio-estado.js?v=pub-20261230-1';

export class ErroPublicacao extends Error { constructor(tipo, mensagem, causa) { super(mensagem); this.name = 'ErroPublicacao'; this.tipo = tipo; this.cause = causa; } }
const prazo = (p, ms = 15000) => { let t; return Promise.race([Promise.resolve(p), new Promise((_, r) => { t = setTimeout(() => r(new ErroPublicacao('tempo', 'O banco demorou demais para responder.')), ms); })]).finally(() => clearTimeout(t)); };

/** traduz o erro para o administrador */
export function explicarPublicacao(erro) {
  if (erro instanceof ErroPublicacao && erro.tipo !== 'tempo') return erro.message;
  const codigo = String(erro?.code || ''), bruto = String(erro?.message || '');
  if (erro?.tipo === 'tempo' || /failed to fetch|network|load failed|timeout/i.test(bruto)) return 'Sem resposta do banco. Confira a internet e tente de novo; a situação mostrada é a última confirmada.';
  if (/^PGRST30[0-3]$/.test(codigo) || /jwt|refresh token|session/i.test(bruto)) return 'Sua sessão expirou. Saia, entre de novo na conta de administrador e repita. Nada foi alterado.';
  if (codigo === '42501' || /row-level security|permission denied|Somente administradores/i.test(bruto)) return 'O banco recusou: esta conta não tem permissão de administrador ativa. Nada foi alterado.';
  if (codigo === '23505') return 'Já existe um registro com este identificador. Atualize a página.';
  return `Não foi possível salvar${codigo ? ` (código ${codigo})` : ''}. Tente de novo; se continuar, anote o código.`;
}
/* registro técnico para investigar depois: sem e-mail, token ou id de conta */
const registrar = (slug, publicar, erro) => console.error('[publicação de laboratórios]', { slug, acao: publicar ? 'publicar' : 'tirar do ar', tipo: erro?.tipo || null, codigo: erro?.code || null, mensagem: String(erro?.message || '').slice(0, 200), quando: new Date().toISOString() });

async function porQueNada(supabase, slug, publicar) {
  const { data, error } = await prazo(supabase.from('animations').select('slug,is_published').eq('slug', slug).maybeSingle());
  if (error) throw error;
  if (data?.is_published === publicar) return { slug, is_published: publicar, jaEstava: true }; // outro administrador (ou outra aba) fez antes
  const { data: s } = await prazo(supabase.auth.getSession());
  if (!s?.session?.user?.id) throw new ErroPublicacao('sessao', 'Sua sessão expirou. Entre de novo na conta de administrador e repita. Nada foi alterado.');
  const { data: papel } = await prazo(supabase.from('user_roles').select('role,status').eq('user_id', s.session.user.id).eq('role', 'admin').eq('status', 'active').maybeSingle());
  if (papel?.role !== 'admin') throw new ErroPublicacao('permissao', 'Esta conta não tem papel de administrador ativo. O banco não alterou nada.');
  let nivel = null; try { nivel = (await prazo(supabase.auth.mfa.getAuthenticatorAssuranceLevel())).data; } catch { /* segue sem a dica */ }
  if (nivel?.nextLevel === 'aal2' && nivel.currentLevel !== 'aal2') throw new ErroPublicacao('segundo-fator', 'Falta confirmar o segundo fator nesta sessão. Saia, entre de novo com o código do autenticador e repita. Nada foi alterado.');
  if (!data) throw new ErroPublicacao('inexistente', 'Este laboratório não tem registro no banco. Atualize a página para o painel criá-lo.');
  throw new ErroPublicacao('sem-efeito', 'O banco não aplicou a alteração. Atualize a página e tente de novo.');
}

/** altera um laboratório; devolve { slug, is_published, jaEstava? } confirmado pelo banco */
export async function gravarPublicacao(supabase, slug, publicar) {
  try {
    const { data, error } = await prazo(supabase.from('animations').update({ is_published: publicar }).eq('slug', slug).neq('is_published', publicar).select('slug,is_published'), 20000);
    if (error) throw error;
    if (data?.length === 1 && data[0].is_published === publicar) return data[0];
    return await porQueNada(supabase, slug, publicar);
  } catch (erro) { registrar(slug, publicar, erro); throw erro; }
}

/** confere o resultado como um visitante veria; true/false, ou null se não deu para conferir */
export async function conferirNoSite(slugs, publicar) {
  const { fonte, publicados } = await lerPublicados({ novo: true });
  return fonte === 'banco' ? slugs.every((s) => publicados.has(s) === publicar) : null;
}
export const notaDoSite = (ok) => ok === true ? 'O site já mostra a mudança.' : ok === null ? 'Gravado no banco; não deu para conferir o site agora.' : 'Gravado no banco, mas a leitura pública ainda mostra o estado anterior. Atualize o site e confira.';

/** quando o administrador volta para a aba, relê o banco: outro aparelho ou outro administrador pode ter mudado algo */
export function reler(root, ler) {
  let ultima = Date.now();
  const f = () => { if (document.visibilityState === 'visible' && root.isConnected && Date.now() - ultima > 4000) { ultima = Date.now(); void ler(); } };
  document.addEventListener('visibilitychange', f); addEventListener('focus', f);
}
