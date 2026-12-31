/* Diário dos BNs — entrada dos laboratórios de Física (30/12/2026). A página carrega este arquivo no lugar do módulo:
     <script type="module" src="/laboratorio-fisica-acesso.js?v=…" data-modulo="laboratorio-X/app.js?v=…"></script>
   Vários módulos são separados por espaço e carregados em ordem. Em /laboratorio-experimento/ o tópico do endereço decide:
   data-modulo-lab vale para os tópicos "lab-…". A regra de acesso está em laboratorio-acesso.js. */
import { registroFisicaPorEndereco, publicadosOuPadrao } from './laboratorio-publicacao.js?v=pub-20261230-1';
import { lerPublicados } from './laboratorio-estado.js?v=pub-20261230-1';
import { entrar } from './laboratorio-acesso.js?v=pub-20261230-1';

const tag = document.querySelector('script[src*="laboratorio-fisica-acesso.js"][data-modulo]');
const topico = new URLSearchParams(location.search).get('topico') || '';
const lista = ((topico.startsWith('lab-') && tag?.dataset.moduloLab) || tag?.dataset.modulo || '').split(' ').filter(Boolean);
const registro = registroFisicaPorEndereco(location.pathname, location.search);

if (lista.length && lista.every((m) => /^[a-z0-9-]+(\/[a-z0-9-]+)?\.js\?v=[a-z0-9-]+$/.test(m))) void entrar({
  modulos: lista.map((m) => new URL(`./${m}`, import.meta.url).href),
  situacao: registro && (async () => ({
    visivel: publicadosOuPadrao((await lerPublicados()).publicados).has(registro.slug),
    aviso: { texto: 'Este laboratório está temporariamente fora do ar. Ele volta em breve.',
      links: [['/laboratorio/', 'Ver os laboratórios de Física', 'button button-primary'], ['/laboratorios/', 'Todos os laboratórios', 'button']] }
  })),
  faixa: () => 'Este laboratório está fora do ar para os visitantes. Você o vê porque é administrador.'
});
