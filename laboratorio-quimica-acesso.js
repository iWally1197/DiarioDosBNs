/* Diário dos BNs — entrada dos laboratórios de Química (20/12/2026; comum às duas disciplinas desde 30/12/2026).
   A página carrega este arquivo no lugar do módulo do laboratório:
     <script type="module" src="laboratorio-quimica-acesso.js?v=…" data-modulo="laboratorio-quimica-X/laboratorio.js?v=…"></script>
   A regra (no ar, fora do ar, administrador, testes locais) está em laboratorio-acesso.js. */
import { lerEstadoQuimica, registroPorCaminho } from './laboratorio-quimica-publicacao.js?v=pub-20261230-1';
import { entrar } from './laboratorio-acesso.js?v=pub-20261230-1';

const tag = document.querySelector('script[src*="laboratorio-quimica-acesso.js"][data-modulo]');
const modulo = tag?.dataset.modulo || '';
const registro = registroPorCaminho(location.pathname);

if (/^laboratorio-quimica-[a-z0-9-]+\/[a-z0-9-]+\.js\?v=[a-z0-9-]+$/.test(modulo)) void entrar({
  modulos: [new URL(`./${modulo}`, import.meta.url).href],
  situacao: registro && (async () => {
    const estado = await lerEstadoQuimica(), { suspensa } = estado;
    return { suspensa, visivel: estado.visivel(registro.id), aviso: {
      texto: suspensa ? 'Os laboratórios de Química estão temporariamente fora do ar. Eles voltam em breve.' : 'Este laboratório está temporariamente fora do ar. Ele volta em breve.',
      links: suspensa
        ? [['/laboratorios/', 'Ver todos os laboratórios', 'button button-primary'], ['/', 'Página inicial', 'button']]
        : [['/laboratorio-quimica/', 'Ver os laboratórios de Química', 'button button-primary'], ['/laboratorios/', 'Todos os laboratórios', 'button']]
    } };
  }),
  faixa: ({ suspensa }) => suspensa
    ? 'Os laboratórios de Química estão suspensos para os visitantes. Você vê este laboratório porque é administrador.'
    : 'Este laboratório está fora do ar para os visitantes. Você o vê porque é administrador.'
});
