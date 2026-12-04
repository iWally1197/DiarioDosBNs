/* Diário dos BNs — mensagens de erro seguras para o público.
   Mensagens que o próprio banco escreve para as pessoas (em português, nas funções do Supabase)
   passam como estão. Mensagens técnicas (nomes de tabelas, políticas, SQL, tokens, pilhas de
   execução) viram um texto simples, com o código do erro para quem for dar suporte. */

const TECNICO = /\b(relation|column|table|schema|function|policy|row[- ]level|violates|constraint|duplicate key|syntax|operator|permission denied|null value|invalid input|jwt|pgrst|sqlstate|postgres|supabase\.co|stack|exception|undefined|typeerror|referenceerror|cannot read|failed to execute|is not a function|is not defined|unexpected token)\b|\bat [\w$.]+ \(|https?:\/\//i;

const AMIGAVEIS = [
  [/failed to fetch|networkerror|load failed|fetch failed|err_|timed? ?out|abort/i, 'A conexão falhou ou demorou demais. Confira a internet e tente de novo.'],
  [/jwt expired|refresh token|session (?:not found|expired)|not authenticated|auth session missing/i, 'Sua sessão terminou. Entre novamente para continuar.'],
  [/duplicate key|already exists|23505/i, 'Já existe um registro com esses dados.'],
  [/row[- ]level security|permission denied|42501|not allowed|forbidden|unauthorized/i, 'Você não tem permissão para fazer isso com esta conta.'],
  [/violates check constraint|23514|value too long|22001/i, 'Algum campo está fora do formato ou do tamanho permitido.'],
  [/violates foreign key|23503/i, 'Esse item depende de outro que não existe mais. Atualize a página e tente de novo.'],
  [/invalid input syntax|22p02/i, 'Algum dado enviado não está no formato esperado.'],
  [/payload too large|413|exceeded the maximum allowed size|file size/i, 'O arquivo é maior do que o permitido.'],
  [/mime type|invalid_mime_type|415/i, 'Esse tipo de arquivo não é aceito aqui.'],
  [/rate limit|too many requests|429/i, 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.']
];

/* devolve um texto que pode ser mostrado ao público */
export function mensagemSegura(erro, padrao = 'Não foi possível concluir. Tente de novo em instantes.') {
  const bruto = String(erro?.message ?? erro ?? '').trim();
  const codigo = String(erro?.code ?? '').trim();
  if (!bruto) return padrao;
  // mensagens próprias do Diário dos BNs (português, sem nada técnico) passam
  if (!TECNICO.test(bruto) && /[ãáâàçéêíóôõú]|\b(não|você|turma|atividade|conta|senha|código|professor|aluno|administrador)\b/i.test(bruto) && bruto.length <= 300) return bruto;
  for (const [re, texto] of AMIGAVEIS) if (re.test(bruto) || (codigo && re.test(codigo))) return texto;
  return codigo && /^[A-Z0-9]{3,8}$/i.test(codigo) ? `${padrao} (código ${codigo})` : padrao;
}

/* registra o erro completo só no console de quem está usando, para diagnóstico */
export function registrarErro(contexto, erro) {
  try { console.warn(`[Diário dos BNs] ${contexto}:`, erro); } catch {}
}
