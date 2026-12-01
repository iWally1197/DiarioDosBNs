/* Diário dos BNs — registro de experiências (a tela de escolha e os redirecionamentos leem só daqui).

   COMO ADICIONAR UMA NOVA EXPERIÊNCIA INTERATIVA (3 passos, sem mexer em mais nada):
   1. Crie a pasta da experiência (ex.: /minha-experiencia/index.html) com a página completa.
   2. Acrescente UM objeto na lista EXPERIENCES abaixo (copie o exemplo comentado).
   3. Na página nova, chame  DiarioExperiences.remember('seu-id')  quando ela abrir (grava a preferência).
   A tela de escolha da página inicial desenha o cartão sozinha, o redirecionamento da preferência salva
   e os atalhos do menu passam a reconhecer o novo id. Para tirar uma opção da escolha sem apagar a rota,
   use  chooser: false  (a página continua acessível pelo endereço direto).

   Campos:
     id           identificador salvo no navegador (localStorage 'diario-bns-experiencia'). Nunca reaproveite um id.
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
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function write(id) { try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch (e) {} }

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
        var q = new URLSearchParams(location.search).get('modo');
        var saved = read();
        var root = document.documentElement;
        if (q === 'escolher') { write(null); root.classList.add('needs-experience-choice'); return; }
        if (q) {
          var wanted = byId(q);
          if (wanted) {
            write(wanted.id);
            if (wanted.type === 'interactive' && wanted.route) location.replace(wanted.route);
            return;
          }
        }
        var pref = saved ? byId(saved) : null;
        if (pref && pref.type === 'interactive' && pref.route && !location.hash) { location.replace(pref.route); return; }
        if (pref) return;            // preferência válida (clássico, ou interativo com âncora): não pergunta de novo
        root.classList.add('needs-experience-choice');   // sem preferência (ou id antigo que não existe mais)
      } catch (e) { /* sem localStorage: o site clássico abre normalmente */ }
    }
  };
  window.DiarioExperiences = api;
})();
