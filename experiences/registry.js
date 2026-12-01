/* Diário dos BNs — registro de experiências (a tela de escolha e os redirecionamentos leem só daqui).

   COMO ADICIONAR UMA NOVA EXPERIÊNCIA INTERATIVA (3 passos, sem mexer em mais nada):
   1. Crie a pasta da experiência (ex.: /minha-experiencia/index.html) com a página completa.
   2. Acrescente UM objeto na lista EXPERIENCES abaixo (copie o exemplo comentado).
   3. Na página nova, chame  DiarioExperiences.remember('seu-id')  quando ela abrir (marca a escolha da visita).
   A tela de escolha da página inicial desenha o cartão sozinha, o redirecionamento da escolha da visita
   e os atalhos do menu passam a reconhecer o novo id. Para tirar uma opção da escolha sem apagar a rota,
   use  chooser: false  (a página continua acessível pelo endereço direto).

   ESCOLHA A CADA VISITA (pedido do proprietário em 01/12/2026): a escolha vale só para a visita atual
   (sessionStorage 'diario-bns-experiencia', que some quando a aba ou o navegador fecham). Toda vez que
   alguém entra no site pela página inicial, precisa escolher de novo entre os modos. Dentro da mesma
   visita, voltar à página inicial não pergunta outra vez. A preferência permanente antiga (localStorage,
   mesma chave) é apagada no primeiro carregamento.

   Campos:
     id           identificador da escolha (sessionStorage 'diario-bns-experiencia'). Nunca reaproveite um id.
     type         'interactive' (abre uma rota própria) ou 'classic' (fica no site clássico).
     order        posição na tela de escolha (menor aparece primeiro).
     label        título do cartão.
     description  texto curto do cartão.
     route        rota que abre (só interactive).
     icon         'atom' | 'flask' | 'page' | 'orbit'  ou  iconSvg: '<svg …>' próprio.
     chooser      true para aparecer na tela de escolha.
     featured     true no cartão com borda animada.
*/
(function () {
  'use strict';
  var KEY = 'diario-bns-experiencia';

  var EXPERIENCES = [
    {
      id: 'interativo', type: 'interactive', order: 10, chooser: true, featured: true, icon: 'atom',
      label: 'Modo interativo',
      description: 'Entre num laboratório científico antigo em 3D: o quadro de giz, as telas de pesquisa, o auditório ao vivo e a escolha entre os laboratórios de Física e Química, guiado pela rolagem.',
      route: '/laboratorio-antigo/'
    },
    {
      id: 'classico', type: 'classic', order: 20, chooser: true, icon: 'page',
      label: 'Modo clássico',
      description: 'O site completo, como sempre: tópicos, laboratório, questões, downloads e turmas.',
      route: '/'
    },
    /* Fora da escolha (só pelo endereço direto ou por links internos): o Laboratório Digital 3D,
       que também abre a bancada de Química a partir do laboratório antigo. */
    {
      id: 'laboratorio-digital', type: 'interactive', order: 80, chooser: false, icon: 'flask',
      label: 'Laboratório Digital 3D',
      description: 'Bancadas de Física e Química com hologramas, moléculas, circuitos e simulações.',
      route: '/laboratorio-digital/'
    },
    /* Rota preservada, fora da escolha: a viagem pelo universo continua abrindo em /universo/ pelo endereço direto. */
    {
      id: 'universo', type: 'interactive', order: 90, chooser: false, icon: 'orbit',
      label: 'Viagem pelo universo (arquivo)',
      description: 'Viagem 3D por estrelas, planetas e um buraco negro. Disponível só pelo endereço direto.',
      route: '/universo/'
    }
    /* EXEMPLO de nova experiência (descomente, ajuste e crie a pasta):
    ,{
      id: 'minha-experiencia', type: 'interactive', order: 15, chooser: true, icon: 'flask',
      label: 'Modo exploração',
      description: 'Descreva em uma ou duas frases o que a pessoa vai encontrar.',
      route: '/minha-experiencia/'
    }
    */
  ];

  function byId(id) { for (var i = 0; i < EXPERIENCES.length; i++) if (EXPERIENCES[i].id === id) return EXPERIENCES[i]; return null; }
  /* escolha da visita atual: sessionStorage (cada aba nova, ou o navegador reaberto, começa sem escolha) */
  function read() { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } }
  function write(id) { try { if (id) sessionStorage.setItem(KEY, id); else sessionStorage.removeItem(KEY); } catch (e) {} }
  /* preferência permanente de antes de 01/12/2026: não vale mais e sai do navegador */
  function dropSaved() { try { localStorage.removeItem(KEY); } catch (e) {} }
  /* pede a escolha; se a tela de escolha não abrir (rede lenta ou erro), a página não fica travada */
  function ask(root) {
    root.classList.add('needs-experience-choice');
    setTimeout(function () { if (!root.classList.contains('xp-open')) root.classList.remove('needs-experience-choice'); }, 12000);
  }

  var api = {
    key: KEY,
    list: EXPERIENCES,
    get: byId,
    /* lista da tela de escolha, em ordem */
    chooserList: function () {
      return EXPERIENCES.filter(function (e) { return e.chooser; }).sort(function (a, b) { return a.order - b.order; });
    },
    /* a experiência interativa que o botão "Modo interativo" abre por padrão */
    defaultInteractive: function () { return byId('interativo'); },
    preferred: function () { var id = read(); return id ? byId(id) : null; },
    remember: function (id) { if (byId(id)) write(id); },
    forget: function () { write(null); },
    /* Chamado no <head> da página inicial. Decide: redirecionar, ficar no clássico ou mostrar a escolha. */
    boot: function () {
      try {
        var root = document.documentElement;
        dropSaved();
        var q = new URLSearchParams(location.search).get('modo');
        if (q === 'escolher') { write(null); ask(root); return; }
        if (q) {
          var wanted = byId(q);
          if (wanted) {
            write(wanted.id);
            if (wanted.type === 'interactive' && wanted.route) location.replace(wanted.route);
            return;
          }
        }
        var saved = read(), chosen = saved ? byId(saved) : null;
        if (chosen && chosen.type === 'interactive' && chosen.route && !location.hash) { location.replace(chosen.route); return; }
        if (chosen) return;          // já escolheu nesta visita (clássico, ou interativo com âncora): não pergunta de novo
        ask(root);                   // visita nova (ou id que não existe mais): a escolha é obrigatória
      } catch (e) { /* sem armazenamento: o site clássico abre normalmente */ }
    }
  };
  window.DiarioExperiences = api;
})();
