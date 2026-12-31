/* Diário dos BNs — circuitos elétricos: acesso.
   A bancada segue o painel (Admin → Laboratórios → Física, registro "lab-circuitos-eletricos"). Fora do ar, só uma conta de
   administrador ativa a carrega; qualquer outra pessoa (ou qualquer falha na consulta) vê o aviso, e o código do laboratório
   não é carregado. No computador de desenvolvimento (localhost) a bancada abre direto, para os testes. */
import { lerPublicados, contaAdministradora } from '/laboratorio-estado.js?v=pub-20261230-1';
const REGISTRO = 'lab-circuitos-eletricos';
const VERSAO = 'circuitos-20261230-1';
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && !new URLSearchParams(location.search).has('visitante');
const raiz = document.getElementById('ce');

function aviso() {
  const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
  const caixa = el('section', 'ce-restrito'), acoes = el('div', 'ce-restrito-acoes');
  for (const [href, texto, classe] of [['/laboratorios/', 'Ver os laboratórios', 'bn-botao bn-botao--primario'], ['/login/', 'Entrar', 'bn-botao bn-botao--secundario']]) { const a = el('a', classe, texto); a.href = href; acoes.append(a); }
  caixa.append(el('h1', 'bn-t2', 'Laboratório em preparação'), el('p', '', 'Esta página ainda não está aberta. Só a administração do site tem acesso por enquanto.'), acoes);
  raiz.replaceChildren(caixa);
}
let publicado = false, pode = local;
if (!pode) try { publicado = Boolean((await lerPublicados()).publicados?.has(REGISTRO)); pode = publicado || await contaAdministradora(); } catch { pode = false; }
if (pode) (await import(`./app.js?v=${VERSAO}`)).iniciar(raiz, { restrito: !publicado });
else aviso();
