/* Diário dos BNs — laboratório de lentes divergentes: o aplicativo.
   optica.js calcula, cena.js desenha e trata o arraste, roteiro.js traz etapas e desafios, ui.js dá as peças da interface.
   Aqui fica o estado único. Todo controle, menu, atalho e arraste passa por mudar() ou mostrar(); atualizar() redesenha tudo. */
import { LIMITES, PADRAO, TOPO, resolver, raiosNotaveis, limitar, arredondar, vergencia } from './optica.js?v=lente-20261229-1';
import { cm, num, lerNumero } from './formato.js?v=lente-20261229-1';
import { criarCena, s } from './cena.js?v=lente-20261229-1';
import { icone } from './icones.js?v=lente-20261229-1';
import { h, texto, V, botIcone, trocarIcone, criarMenus, interruptor, marcar, campoNumerico } from './ui.js?v=lente-20261229-1';
import { ETAPAS, DESAFIOS, LENTES_MISTERIO, contexto, explicarImagem } from './roteiro.js?v=lente-20261229-1';

const app = document.getElementById('ld'), topo = document.getElementById('ld-topo');
const CHAVE = 'diario-bns-lente-divergente', CHAVE_UI = `${CHAVE}-interface`;
const ler = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const gravar = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const estreita = matchMedia('(max-width: 899px)');

/* ================= estado ================= */
const VER = Object.freeze({ r1: true, r2: true, r3: true, prolong: true, imagem: true, focos: true, centro: true, plano: true, escala: true, medidas: true, valores: true, grade: true, regua: false, comparar: false, intensidade: 90, espessura: 2.6 });
const GOSTO = ['grade', 'escala', 'plano', 'intensidade', 'espessura'];      // aparência: não muda ao trocar de modo e fica guardada
const UI = Object.freeze({ painel: true, barra: true, largura: 356, passo: 0.5, cores: {} });
const CORES = { r1: '--ld-r1', r2: '--ld-r2', r3: '--ld-r3', obj: '--ld-obj', img: '--ld-img' };
const guardado = ler(CHAVE_UI) || {};
let ui = { ...UI, cores: {} };
if (typeof guardado.painel === 'boolean') ui.painel = guardado.painel;
if (typeof guardado.barra === 'boolean') ui.barra = guardado.barra;
if (Number.isFinite(guardado.largura)) ui.largura = Math.min(520, Math.max(300, guardado.largura));
if ([0.1, 0.5, 1].includes(guardado.passo)) ui.passo = guardado.passo;
for (const k in CORES) if (/^#[0-9a-f]{6}$/i.test(guardado.cores?.[k] || '')) ui.cores[k] = guardado.cores[k];
let v = { ...VER };
for (const k of GOSTO) if (typeof guardado.ver?.[k] === typeof VER[k]) v[k] = typeof VER[k] === 'number' ? Math.min(k === 'espessura' ? 6 : 100, Math.max(1, guardado.ver[k])) : guardado.ver[k];
const guardarUi = () => gravar(CHAVE_UI, { ...ui, ver: Object.fromEntries(GOSTO.map((k) => [k, v[k]])) });

let est = { ...PADRAO }, modo = 'livre', lenteSolta = false, ferramenta = 'selecionar', sel = null, aba = 'objeto', gaveta = false;
let marcas = [], prox = 1;
let ctx = { tipo: '', antes: resolver(PADRAO) }, gesto = false, tGesto = 0;
let passo = 0, previsto = null, etapaOk = false;
let desafio = 0, desafioIni = null, revelado = false, retorno = null, pistaAberta = false, respostaTxt = '';
const feitos = new Set((Array.isArray(ler(CHAVE)) ? ler(CHAVE) : []).filter((x) => typeof x === 'string'));
const marcarFeito = (id) => { feitos.add(id); gravar(CHAVE, [...feitos]); };
const livre = (k) => (modo === 'livre' ? true : k === 'b' ? false : modo === 'guiado' ? previsto != null && ETAPAS[passo].livre.includes(k) : DESAFIOS[desafio].livre.includes(k));
const oculto = () => { const d = modo === 'desafio' && !revelado; return { pl: d, A: d, i: d, f: d && Boolean(DESAFIOS[desafio].misterio) }; };

/** Muda parâmetros: respeita travas e faixas, atualiza tudo e escolhe a explicação de contexto. */
function mudar(parte, tipo, passoMin = ui.passo) {
  const novo = { ...est };
  for (const [k, bruto] of Object.entries(parte)) if (k in LIMITES && livre(k) && Number.isFinite(Number(bruto))) novo[k] = limitar(k, arredondar(limitar(k, bruto), passoMin));
  /* a ponta do objeto não passa da altura que a lente alcança */
  if ('b' in parte) novo.b = Math.min(novo.b, TOPO - novo.o); else novo.o = Math.min(novo.o, TOPO - novo.b);
  if (['f', 'p', 'o', 'b'].every((k) => novo[k] === est[k])) return false;
  /* no arraste contínuo, a frase compara com o ponto de partida do gesto */
  if (!gesto || ctx.tipo !== tipo) ctx = { tipo, antes: resolver(est) };
  gesto = true; clearTimeout(tGesto); tGesto = setTimeout(() => { gesto = false; }, 700);
  est = novo; esquecerErro(); atualizar(); return true;
}
const esquecerErro = () => { if (retorno && !retorno.ok) { retorno = null; faixa.querySelector('.ld-retorno')?.remove(); } };
/** Move a lente com o objeto parado: muda xL e, por consequência, p. */
function moverLente(x, passoMin = ui.passo) {
  if (!livre('p')) return;
  const xo = est.xL - est.p, novo = limitar('xL', Math.min(xo + LIMITES.p.max, Math.max(xo + LIMITES.p.min, arredondar(x, passoMin))));
  if (novo === est.xL) return;
  est = { ...est, xL: novo, p: arredondar(novo - xo) }; ctx = { tipo: 'xL', antes: ctx.antes }; esquecerErro(); atualizar();
}
const seSumiu = () => { if (cena.foraDaVista()) cena.ajustar(); };
function mostrar(k, valor, tipo = { prolong: 'prolong', imagem: 'comparar', comparar: 'comparar', regua: 'regua' }[k]) { v = { ...v, [k]: valor }; if (tipo && valor === true) ctx = { tipo, antes: resolver(est) }; if (GOSTO.includes(k)) guardarUi(); atualizar(); }
const alternar = (k) => mostrar(k, !v[k]);

/* ---------- seleção, ferramentas e marcações ---------- */
const ABA_DE = { objeto: 'objeto', lente: 'lente', foco: 'lente', imagem: 'resultados' };
function selecionar(id, semAba = false) { if (sel === id) return; sel = id; if (!semAba && ABA_DE[id]) trocarAba(ABA_DE[id]); atualizar(); }
const FERRAMENTAS = [
  { id: 'selecionar', nome: 'Selecionar', ic: 'selecionar', tecla: 'V' }, { id: 'objeto', nome: 'Mover objeto', ic: 'objeto', tecla: 'O' }, { id: 'lente', nome: 'Mover lente', ic: 'lente', tecla: 'L' }, null,
  { id: 'regua', nome: 'Régua', ic: 'regua', tecla: 'R', no: 'ld-f-regua' }, { id: 'medir', nome: 'Medir distância', ic: 'medir', tecla: 'M' }, { id: 'marcador', nome: 'Marcador', ic: 'marcador', tecla: 'K' }, { id: 'zoom', nome: 'Zoom', ic: 'zoom', tecla: 'Z' }];
const podeUsar = (id) => (id === 'objeto' ? ['p', 'o'].some(livre) : id === 'lente' ? livre('p') : true);
function usar(id) {
  if (!podeUsar(id)) return;
  /* clicar de novo na régua ativa guarda a régua */
  if (id === 'regua' && ferramenta === 'regua') { v = { ...v, regua: false }; id = 'selecionar'; } else if (id === 'regua') v = { ...v, regua: true };
  ferramenta = id; if (id === 'objeto') sel = 'objeto'; if (id === 'lente') sel = 'lente'; ctx = { tipo: id === 'selecionar' ? '' : id, antes: resolver(est) }; atualizar();
}
const NOMES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function marcarPonto(p) { const nome = [...NOMES].find((n) => !marcas.some((m) => m.nome === n)) || String(prox), id = `m${prox++}`; marcas = [...marcas, { id, tipo: 'mar', x: p.x, y: p.y, nome }]; sel = id; atualizar(); return id; }
function medir(a, b) { const id = `m${prox++}`; marcas = [...marcas, { id, tipo: 'med', a, b }]; sel = id; atualizar(); return id; }
function moverMarca(id, parte) { marcas = marcas.map((m) => (m.id === id ? { ...m, ...parte } : m)); atualizar(); }
const marcaSel = () => marcas.find((m) => m.id === sel);
function apagarSel() { if (!marcaSel()) return; marcas = marcas.filter((m) => m.id !== sel); sel = null; atualizar(); svg.focus({ preventScroll: true }); }
function apagarMarcas() { marcas = []; sel = ABA_DE[sel] ? sel : null; atualizar(); }

/* ================= cena ================= */
const svg = s('svg', { class: 'ld-svg', id: 'ld-svg', role: 'group', tabindex: '0', 'aria-label': 'Bancada óptica. Tab percorre objeto, focos, régua e marcações; as setas movem.', 'aria-describedby': 'ld-descricao' });
const zoomTxt = h('output', { class: 'ld-zoom-v', id: 'ld-zoom-v', 'aria-label': 'Zoom' });
const cena = criarCena(svg, { mudar, moverLente, selecionar, medir, moverMarca, marcar: marcarPonto, ferramenta: () => ferramenta, vista: (z) => { texto(zoomTxt, `${num(z * 100, 0)}%`); campos.zoom?.atualizar(); }, fim: () => { gesto = false; seSumiu(); } });
const luz = h('p', { class: 'ld-luz', 'aria-hidden': 'true' }, 'Sentido da luz', s('svg', { viewBox: '0 0 44 12' }, s('path', { d: 'M1 6h40m-6-4.5L41 6l-6 4.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));
const palco = h('div', { class: 'ld-palco', id: 'ld-palco' }, svg, luz);

/* ================= barra inferior: explicação, legenda e vista ================= */
const nota = h('p', { class: 'ld-nota', id: 'ld-nota', role: 'status' }), descricao = h('p', { class: 'sr-only', id: 'ld-descricao' });
const ligados = [];                                      // [chave de v, função que recebe o valor]
const numero = (n) => h('b', { class: `ld-num ld-c${n}` }, String(n));
const traco = (n, tr) => s('svg', { viewBox: '0 0 26 10', class: `ld-traco ld-c${n}${tr ? ' is-tracejado' : ''}`, 'aria-hidden': 'true' }, s('path', { d: 'M1 5h24' }));
const itemLegenda = (k, nome, id, dica, ...marca) => { const b = h('button', { type: 'button', class: 'ld-leg', id, 'aria-label': `${nome}: mostrar ou ocultar`, 'data-dica': dica, 'data-lado': 'cima', onclick: () => alternar(k) }, marca, h('span', {}, nome)); ligados.push([k, (x) => b.setAttribute('aria-pressed', String(x))]); return b; };
const legenda = h('div', { class: 'ld-legenda', id: 'ld-legenda', role: 'group', 'aria-label': 'Legenda dos raios' },
  itemLegenda('r1', 'Paralelo', 'ld-raio-1', 'Chega paralelo e sai como se viesse de F′', numero(1), traco(1)), itemLegenda('r2', 'Central', 'ld-raio-2', 'Passa por O sem desviar', numero(2), traco(2)),
  itemLegenda('r3', 'Focal', 'ld-raio-3', 'Mira F e sai paralelo ao eixo', numero(3), traco(3)), itemLegenda('prolong', 'Prolongamentos', 'ld-prolong', 'Continuação dos raios: não é luz', traco(0, true)));
const bGrade = botIcone('Mostrar grade', 'grade', () => alternar('grade'), { lado: 'cima', atalho: 'G', id: 'ld-b-grade' }); ligados.push(['grade', (x) => bGrade.setAttribute('aria-pressed', String(x))]);
const bCheia2 = botIcone('Tela cheia', 'cheia', () => telaCheia(), { lado: 'cima', atalho: 'F', id: 'ld-cheia-2' });
const vista = h('div', { class: 'ld-vista', id: 'ld-zoom', role: 'group', 'aria-label': 'Vista' }, botIcone('Afastar', 'menos', () => cena.zoom(1 / 1.25), { lado: 'cima', atalho: '-', id: 'ld-z-menos' }), zoomTxt, botIcone('Aproximar', 'mais', () => cena.zoom(1.25), { lado: 'cima', atalho: '+', id: 'ld-z-mais' }),
  botIcone('Ajustar à tela', 'ajustar', () => cena.ajustar(), { lado: 'cima', atalho: '0', id: 'ld-z-ajustar' }), botIcone('Centralizar a lente', 'centralizar', () => cena.centralizar(), { lado: 'cima', atalho: 'C', id: 'ld-z-centro' }), bGrade, bCheia2);
const bApagar = h('button', { type: 'button', class: 'ld-apagar', id: 'ld-apagar', hidden: true, onclick: apagarSel }, icone('apagar'), h('span', {}));
const rodape = h('div', { class: 'ld-rodape' }, nota, h('div', { class: 'ld-rodape-l' }, legenda, bApagar, vista));

/* ================= barra de ferramentas ================= */
const botFerr = {};
const bOlho = botIcone('Mostrar ou ocultar elementos', 'olho', () => { abrirPainel(true); trocarAba('aparencia'); painel.querySelector('#ld-elementos input')?.focus(); }, { lado: 'direita', id: 'ld-b-olho' });
const bFecharBarra = botIcone('Recolher ferramentas', 'esquerda', () => abrirBarra(false), { lado: 'direita', atalho: 'B', id: 'ld-barra-fechar' });
const ferramentas = h('div', { class: 'ld-ferr', id: 'ld-ferramentas', role: 'toolbar', 'aria-orientation': 'vertical', 'aria-label': 'Ferramentas' },
  FERRAMENTAS.map((f) => { if (!f) return h('hr'); const b = botIcone(f.nome, f.ic, () => usar(f.id), { atalho: f.tecla, lado: 'direita', id: f.no || `ld-f-${f.id}` }); botFerr[f.id] = b; return b; }), h('hr'), bOlho, h('span', { class: 'ld-espaco' }), bFecharBarra);
const abreBarra = h('button', { type: 'button', class: 'ld-aba-lateral', id: 'ld-barra-abrir', 'aria-label': 'Mostrar ferramentas', title: 'Mostrar ferramentas (B)', onclick: () => abrirBarra(true) }, icone('direita'));

/* ================= painel de propriedades ================= */
const campos = {};
const campo = (k, o) => { campos[k] = campoNumerico({ fim: seSumiu, passoMouse: () => ui.passo, ...o }); return campos[k].e; };
const chaves = {};                                      // o mesmo item pode aparecer em mais de uma aba
const inter = (k, id, rotulo, extra) => { const { e, i } = interruptor(id, rotulo, (x) => mostrar(k, x), extra); ligados.push([k, (x) => { i.checked = Boolean(x); }]); chaves[id] = i; return e; };
const check = (k, id, rotulo) => { const { e, i } = marcar(id, rotulo, (x) => mostrar(k, x)); ligados.push([k, (x) => { i.checked = Boolean(x); }]); return e; };
const grupo = (titulo, id, ...f) => h('section', { class: 'ld-grupo', id }, titulo ? h('h2', {}, titulo) : null, ...f);
const cor = (k, rotulo) => { const i = h('input', { type: 'color', id: `ld-cor-${k}`, 'aria-label': rotulo, title: rotulo, oninput: () => { ui.cores = { ...ui.cores, [k]: i.value }; guardarUi(); pintar(); } }); coresI[k] = i; return i; };
const coresI = {};
const linhaCor = (k, rotulo) => h('label', { class: 'ld-cor' }, h('span', {}, rotulo), cor(k, `Cor: ${rotulo.toLowerCase()}`));
const dado = (k, nome, simb) => { const d = h('td', { 'data-r': k }); linhas[k] = d; return h('tr', {}, h('th', { scope: 'row' }, nome, simb ? [' ', V(simb)] : null), d); };
const linhas = {};
const conta = h('div', { class: 'ld-conta', id: 'ld-conta' }), miniatura = s('svg', { class: 'ld-mini', viewBox: '0 0 220 116', role: 'img' }), sobre = h('p', { class: 'ld-fraco' });
const vergTxt = h('output', { id: 'ld-vergencia' });
const presetLente = (nome, f) => h('button', { type: 'button', class: 'ld-op', onclick: () => { mudar({ f }, 'f', 0.1); seSumiu(); } }, nome);
const lentes = h('div', { class: 'ld-ops', role: 'group', 'aria-label': 'Lentes prontas' }, presetLente('Forte', -10), presetLente('Média', -20), presetLente('Fraca', -45));
const solta = interruptor('ld-solta', 'Arrastar a lente ao selecionar', (x) => { lenteSolta = x; if (x) ctx = { tipo: 'xL', antes: ctx.antes }; atualizar(); });
const selTema = h('select', { id: 'ld-tema', onchange: () => tema(selTema.value) }, h('option', { value: 'dark' }, 'Escuro'), h('option', { value: 'light' }, 'Claro'));
const linhaRaio = (n, nome) => h('div', { class: 'ld-raio-l' }, inter(`r${n}`, `ld-ver-r${n}`, nome, numero(n)), cor(`r${n}`, `Cor do raio ${n}`));

const ABAS = [
  ['objeto', 'Objeto', () => [grupo('Em relação à lente', null, campo('p', { id: 'ld-p', faixaId: 'ld-p-faixa', rotulo: 'Distância até a lente', simbolo: 'p', ...LIMITES.p, mudar: (n, k) => mudar({ p: n }, 'p', k), ler: () => est.p }), campo('o', { id: 'ld-o', rotulo: 'Altura', simbolo: 'o', ...LIMITES.o, mudar: (n, k) => mudar({ o: n }, 'o', k), ler: () => est.o })),
    grupo('Na bancada', null, campo('xo', { id: 'ld-xo', rotulo: 'Posição horizontal', min: -150, max: 0, mudar: (n, k) => mudar({ p: est.xL - n }, 'p', k), ler: () => arredondar(est.xL - est.p) }), campo('b', { id: 'ld-b', rotulo: 'Posição vertical', ...LIMITES.b, mudar: (n, k) => mudar({ b: n }, 'b', k), ler: () => est.b }), h('p', { class: 'ld-fraco' }, 'O zero horizontal é o centro da bancada. O zero vertical é o eixo principal.'))]],
  ['lente', 'Lente', () => [grupo('Lente divergente', null, campo('f', { id: 'ld-f', faixaId: 'ld-f-faixa', rotulo: 'Distância focal', simbolo: 'f', ...LIMITES.f, mudar: (n, k) => mudar({ f: n }, 'f', k), ler: () => est.f, normalizar: (n) => -Math.abs(n) }), lentes, h('p', { class: 'ld-par' }, h('span', {}, 'Vergência ', V('V'), ' = 1/', V('f')), vergTxt)),
    grupo('Posição', null, campo('xL', { id: 'ld-xl', rotulo: 'Posição da lente', ...LIMITES.xL, mudar: (n, k) => moverLente(n, k), ler: () => est.xL }), solta.e),
    grupo('Identificação', null, inter('centro', 'ld-ver-centro', 'Centro óptico O'), inter('focos', 'ld-ver-focos-l', 'Focos F, F′, 2F e 2F′'), inter('plano', 'ld-ver-plano', 'Plano da lente delgada'))]],
  ['raios', 'Raios', () => [grupo('Raios notáveis', null, linhaRaio(1, 'Paralelo ao eixo'), linhaRaio(2, 'Pelo centro óptico'), linhaRaio(3, 'Rumo ao foco F'), inter('prolong', 'ld-ver-prolong', 'Prolongamentos virtuais', traco(0, true))),
    grupo('Traço', null, campo('espessura', { id: 'ld-espessura', rotulo: 'Espessura', min: 1, max: 6, unidade: 'px', mudar: (n) => mostrar('espessura', arredondar(Math.min(6, Math.max(1, n)), 0.1)), ler: () => v.espessura, passoMouse: () => 0.2 }), campo('intensidade', { id: 'ld-intensidade', rotulo: 'Intensidade', min: 10, max: 100, unidade: '%', casas: 0, mudar: (n) => mostrar('intensidade', Math.round(Math.min(100, Math.max(10, n)))), ler: () => v.intensidade, passoMouse: () => 5 })), h('button', { type: 'button', class: 'ld-op', onclick: () => coresPadrao(['r1', 'r2', 'r3']) }, 'Voltar às cores originais')]],
  ['resultados', 'Resultados', () => [h('table', { class: 'ld-tabela', id: 'ld-resultados' }, h('caption', { class: 'sr-only' }, 'Resultados calculados'), h('tbody', {}, dado('f', 'Distância focal', 'f'), dado('p', 'Distância do objeto', 'p'), dado('pl', 'Distância da imagem', 'p′'), dado('A', 'Ampliação linear', 'A'), dado('o', 'Altura do objeto', 'o'), dado('i', 'Altura da imagem', 'i'), dado('nat', 'Natureza'), dado('ori', 'Orientação'), dado('tam', 'Tamanho'))),
    grupo('Objeto e imagem na mesma escala', null, miniatura, sobre), grupo('As contas', null, conta)]],
  ['aparencia', 'Aparência', () => [grupo('Elementos', 'ld-elementos', h('div', { class: 'ld-checks' }, check('grade', 'ld-ver-grade', 'Grade'), check('escala', 'ld-ver-escala', 'Escala'), check('focos', 'ld-ver-focos', 'Focos'), check('medidas', 'ld-ver-medidas', 'Distâncias'), check('imagem', 'ld-ver-imagem', 'Imagem virtual'), check('valores', 'ld-ver-valores', 'Valores'), check('comparar', 'ld-ver-comparar', 'Comparar alturas'), check('regua', 'ld-ver-regua', 'Régua'))),
    grupo('Vista', null, campo('zoom', { id: 'ld-zoom-n', rotulo: 'Zoom', min: 25, max: 400, unidade: '%', casas: 0, mudar: (n) => cena.zoomPara(n / 100), ler: () => Math.round(cena.nivel() * 100), passoMouse: () => 5, fim: () => {} })),
    grupo('Cores', null, h('label', { class: 'ld-cor' }, h('span', {}, 'Tema'), selTema), linhaCor('obj', 'Objeto'), linhaCor('img', 'Imagem'), h('button', { type: 'button', class: 'ld-op', onclick: () => coresPadrao(Object.keys(CORES)) }, 'Voltar às cores originais'))]]
];
const abasBot = {}, abasPag = {};
const listaAbas = h('div', { class: 'ld-abas', role: 'tablist', 'aria-label': 'Propriedades', id: 'ld-abas' }), corpoPainel = h('div', { class: 'ld-painel-c' });
ABAS.forEach(([id, nome, montar], n) => {
  abasBot[id] = h('button', { type: 'button', role: 'tab', class: 'ld-aba', id: `ld-t-${id}`, 'data-aba': id, 'aria-controls': `ld-a-${id}`, onclick: () => trocarAba(id), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1, Home: -n, End: ABAS.length - 1 - n }[e.key]; if (d != null) { e.preventDefault(); const k = ABAS[(n + d + ABAS.length) % ABAS.length][0]; trocarAba(k); abasBot[k].focus(); } } }, nome);
  abasPag[id] = h('div', { role: 'tabpanel', id: `ld-a-${id}`, 'aria-labelledby': `ld-t-${id}`, class: 'ld-pag', 'data-aba': id }, montar()); listaAbas.append(abasBot[id]); corpoPainel.append(abasPag[id]);
});
function trocarAba(id) { aba = id; for (const k in abasBot) { const on = k === id; abasBot[k].setAttribute('aria-selected', String(on)); abasBot[k].tabIndex = on ? 0 : -1; abasPag[k].hidden = !on; } corpoPainel.scrollTop = 0; abasBot[id].scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
const bFecharPainel = botIcone('Recolher painel', 'direita', () => abrirPainel(false, true), { atalho: 'P', id: 'ld-painel-fechar', lado: 'esquerda' });
/* "pnl-painel" avisa ao tutorial que os controles daqui podem estar numa aba fechada */
const painel = h('aside', { class: 'ld-painel pnl-painel', id: 'ld-painel', 'aria-label': 'Propriedades e resultados' }, h('div', { class: 'ld-painel-t' }, listaAbas, bFecharPainel), corpoPainel);
const abrePainel = h('button', { type: 'button', class: 'ld-aba-lateral', id: 'ld-painel-abrir', 'aria-label': 'Mostrar painel', title: 'Mostrar painel (P)', onclick: () => abrirPainel(true, true) }, icone('esquerda'));
const divisor = h('div', { class: 'ld-divisor', id: 'ld-divisor', role: 'separator', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': 'Largura do painel', 'aria-valuemin': 300, 'aria-valuemax': 520, title: 'Arraste para mudar a largura do painel' });
const largura = (n) => { ui.largura = Math.round(Math.min(520, innerWidth * 0.5, Math.max(300, n))); arrumar(); guardarUi(); };
divisor.addEventListener('pointerdown', (e) => { divisor.setPointerCapture(e.pointerId); const x = e.clientX, w = ui.largura, mover = (q) => largura(w + x - q.clientX), sair = () => { divisor.removeEventListener('pointermove', mover); }; divisor.addEventListener('pointermove', mover); divisor.addEventListener('pointerup', sair, { once: true }); divisor.addEventListener('pointercancel', sair, { once: true }); e.preventDefault(); });
divisor.addEventListener('keydown', (e) => { const d = { ArrowLeft: 20, ArrowRight: -20 }[e.key]; if (d) { e.preventDefault(); largura(ui.largura + d); } });
divisor.addEventListener('dblclick', () => largura(UI.largura));

/* ---------- painéis recolhíveis: no computador dividem o espaço; em telas estreitas o painel vira gaveta ---------- */
const painelAberto = () => (estreita.matches ? gaveta : ui.painel);
function abrirPainel(on, focar = false) { if (estreita.matches) gaveta = on; else { ui.painel = on; guardarUi(); } arrumar(); if (focar) (on ? abasBot[aba] : estreita.matches ? bPainel : abrePainel).focus({ preventScroll: true }); }
function abrirBarra(on) { ui.barra = on; guardarUi(); arrumar(); (on ? bFecharBarra : abreBarra).focus({ preventScroll: true }); }
function arrumar() {
  const p = painelAberto(); app.classList.toggle('sem-painel', !p); app.classList.toggle('sem-barra', !ui.barra); app.style.setProperty('--ld-largura', `${ui.largura}px`);
  painel.inert = !p; divisor.hidden = !p || estreita.matches; abrePainel.hidden = p || estreita.matches; ferramentas.hidden = !ui.barra; abreBarra.hidden = ui.barra;
  divisor.setAttribute('aria-valuenow', ui.largura); bPainel.setAttribute('aria-pressed', String(p)); bPainel.setAttribute('aria-expanded', String(p));
}
estreita.addEventListener('change', () => { gaveta = false; arrumar(); });

/* ================= cores e tema ================= */
const pagina = document.querySelector('.ld-pagina');
function pintar() { for (const k in CORES) { if (ui.cores[k]) pagina.style.setProperty(CORES[k], ui.cores[k]); else pagina.style.removeProperty(CORES[k]); const c = getComputedStyle(pagina).getPropertyValue(CORES[k]).trim(); if (/^#[0-9a-f]{6}$/i.test(c)) coresI[k].value = c; } selTema.value = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
function coresPadrao(l) { ui.cores = Object.fromEntries(Object.entries(ui.cores).filter(([k]) => !l.includes(k))); guardarUi(); pintar(); }
function tema(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem('diario-bns-theme', t); } catch { /* sem armazenamento */ } }
new MutationObserver(pintar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

/* ================= barra superior e menus ================= */

const camada = (k, t, atalho) => ({ t, tipo: 'check', on: v[k], atalho, fn: () => alternar(k) });
const dialogo = (id) => { const d = document.getElementById(`ld-d-${id}`); menus.fechar(); if (id === 'config') montarConfig(); d.showModal(); };
const menus = criarMenus([
  { id: 'arquivo', nome: 'Arquivo', itens: () => [{ t: 'Novo experimento', dica: 'Bancada limpa, no modo livre', fn: novoExperimento }, { t: 'Reiniciar configuração', dica: 'Objeto e lente voltam ao começo', fn: reiniciar }, { t: 'Restaurar configuração inicial', dica: 'Também as cores, os painéis e a vista', fn: restaurarTudo }, null, { t: 'Voltar aos laboratórios', href: '/laboratorio/' }] },
  { id: 'experimento', nome: 'Experimento', itens: () => [{ t: 'Modo livre', tipo: 'radio', on: modo === 'livre', fn: () => trocarModo('livre') }, { t: 'Experimento guiado', dica: `${ETAPAS.filter((e) => feitos.has(`g:${e.id}`)).length} de ${ETAPAS.length} etapas feitas`, tipo: 'radio', on: modo === 'guiado', fn: () => trocarModo('guiado') }, { t: 'Desafios', dica: `${DESAFIOS.filter((d) => feitos.has(`d:${d.id}`)).length} de ${DESAFIOS.length} resolvidos`, tipo: 'radio', on: modo === 'desafio', fn: () => trocarModo('desafio') }, null, { t: 'Configurações experimentais…', focaFora: true, fn: () => dialogo('config') }] },
  { id: 'visualizacao', nome: 'Visualização', itens: () => [camada('r1', 'Raio 1, paralelo', '1'), camada('r2', 'Raio 2, central', '2'), camada('r3', 'Raio 3, focal', '3'), camada('prolong', 'Prolongamentos', 'T'), null, camada('imagem', 'Imagem virtual'), camada('focos', 'Focos'), camada('medidas', 'Distâncias', 'D'), camada('grade', 'Grade', 'G'), camada('escala', 'Escala'), camada('valores', 'Valores'), null,
    { t: 'Aproximar', atalho: '+', fn: () => cena.zoom(1.25) }, { t: 'Afastar', atalho: '-', fn: () => cena.zoom(1 / 1.25) }, { t: 'Ajustar à tela', atalho: '0', fn: () => cena.ajustar() }, { t: 'Centralizar a lente', atalho: 'C', fn: () => cena.centralizar() }, null,
    { t: 'Barra de ferramentas', tipo: 'check', on: ui.barra, atalho: 'B', fn: () => { ui.barra = !ui.barra; guardarUi(); arrumar(); } }, { t: 'Painel de propriedades', tipo: 'check', on: painelAberto(), atalho: 'P', fn: () => abrirPainel(!painelAberto()) }] },
  { id: 'ferramentas', nome: 'Ferramentas', itens: () => [...FERRAMENTAS.filter(Boolean).map((f) => ({ t: { selecionar: 'Seleção de objetos', medir: 'Medição de distâncias', marcador: 'Marcadores' }[f.id] || f.nome, tipo: 'radio', on: ferramenta === f.id, off: !podeUsar(f.id), atalho: f.tecla, fn: () => { if (ferramenta !== f.id) usar(f.id); } })), null, camada('regua', 'Mostrar a régua'), { t: 'Apagar a marcação selecionada', atalho: 'Del', off: !marcaSel(), fn: apagarSel }, { t: 'Apagar todas as marcações', off: !marcas.length, fn: apagarMarcas }] },
  { id: 'ajuda', nome: 'Ajuda', itens: () => [{ t: 'Como utilizar o laboratório', dica: 'Tutorial na própria bancada', focaFora: true, off: !window.__tutorialBNs?.abrir, fn: () => window.__tutorialBNs.abrir('boas-vindas') }, { t: 'Conceitos de óptica', focaFora: true, fn: () => dialogo('conceitos') }, { t: 'Significado dos raios', focaFora: true, fn: () => dialogo('raios') }, { t: 'O modelo e os sinais', focaFora: true, fn: () => dialogo('modelo') }, { t: 'Atalhos do teclado', atalho: '?', focaFora: true, fn: () => dialogo('atalhos') }, null, { t: 'Para o professor', focaFora: true, fn: () => dialogo('professor') }, { t: 'Acessibilidade', focaFora: true, off: !document.getElementById('a11y-launcher'), fn: () => document.getElementById('a11y-launcher').click() }] }
]);
const bPainel = botIcone('Painel de propriedades', 'painel', () => abrirPainel(!painelAberto()), { atalho: 'P', id: 'ld-b-painel', 'aria-controls': 'ld-painel' });
const bCheia = botIcone('Tela cheia', 'cheia', () => telaCheia(), { atalho: 'F', id: 'ld-cheia', lado: 'baixo-fim' });
topo.append(menus.unico, menus.barra, h('span', { class: 'ld-espaco' }), h('div', { class: 'ld-topo-d', id: 'ld-topo-d' }, h('button', { type: 'button', class: 'ld-op', id: 'ld-reiniciar', onclick: () => reiniciar(), 'aria-label': 'Reiniciar', 'data-dica': 'Objeto e lente voltam ao começo', 'data-lado': 'baixo' }, icone('reiniciar'), h('span', {}, 'Reiniciar')), bPainel, bCheia));

/* ================= montagem ================= */
const faixa = h('section', { class: 'ld-faixa', id: 'ld-faixa', hidden: true, 'aria-live': 'polite' });
app.replaceChildren(h('div', { class: 'ld-lat ld-lat-e' }, ferramentas, abreBarra), h('div', { class: 'ld-centro' }, faixa, palco, rodape), divisor, h('div', { class: 'ld-lat ld-lat-d' }, painel, abrePainel), descricao);
pagina.append(menus.caixa);

/* ================= desenho da interface ================= */
let tDesc = 0;
function atualizar() {
  const r = resolver(est), oc = oculto(), solto = (lenteSolta || ferramenta === 'lente') && livre('p');
  cena.mostrar({ r, raios: raiosNotaveis(est), ver: v, oculto: oc, lenteSolta: solto, baseLivre: livre('b'), sel, marcas, fDesenho: oc.f ? -20 : est.f });
  svg.dataset.ferramenta = ferramenta;
  campos.f.atualizar({ livre: livre('f'), escondido: oc.f }); campos.p.atualizar({ livre: livre('p') }); campos.o.atualizar({ livre: livre('o') }); campos.b.atualizar({ livre: livre('b'), min: LIMITES.b.min, max: Math.min(LIMITES.b.max, TOPO - est.o) });
  campos.xo.atualizar({ livre: livre('p'), min: arredondar(est.xL - LIMITES.p.max), max: arredondar(est.xL - LIMITES.p.min) }); campos.xL.atualizar({ livre: livre('p') }); campos.espessura.atualizar(); campos.intensidade.atualizar();
  for (const [k, fn] of ligados) fn(v[k]);
  solta.i.checked = lenteSolta; solta.i.disabled = !livre('p'); for (const b of lentes.children) b.disabled = !livre('f');
  for (const f of FERRAMENTAS) if (f) { const b = botFerr[f.id]; b.setAttribute('aria-pressed', String(ferramenta === f.id)); b.disabled = !podeUsar(f.id); }
  texto(vergTxt, oc.f ? '?' : `${num(vergencia(r.f), 1)} di`);
  /* resultados: "?" quando o desafio esconde; "—" quando o estudante desliga os valores */
  const T = { virtual: 'Virtual', real: 'Real', direita: 'Direita', invertida: 'Invertida', menor: 'Menor que o objeto', maior: 'Maior que o objeto', igual: 'Igual ao objeto' };
  const mostra = { f: cm(r.f), p: cm(r.p), pl: cm(r.pl), A: num(r.A, 2), o: cm(r.o), i: cm(r.i) };
  for (const k in mostra) { texto(linhas[k], oc[k] ? '?' : v.valores ? mostra[k] : '—'); linhas[k].classList.toggle('is-oculto', Boolean(oc[k]) || !v.valores); }
  texto(linhas.nat, T[r.natureza]); texto(linhas.ori, T[r.orientacao]); texto(linhas.tam, T[r.tamanho]);
  const m = marcaSel(); bApagar.hidden = !m; if (m) texto(bApagar.lastChild, m.tipo === 'med' ? 'Apagar medição' : `Apagar marcador ${m.nome}`);
  const fixo = ['', 'medir', 'marcador', 'zoom', 'objeto', 'lente', 'regua'];
  texto(nota, modo === 'desafio' && !revelado && !(ctx.tipo && fixo.includes(ctx.tipo)) ? 'Os resultados da imagem estão escondidos. Calcule, meça na bancada e confira.' : contexto(ctx.tipo, r, ctx.antes));
  desenharConta(r, oc); desenharMini(r, oc);
  clearTimeout(tDesc); tDesc = setTimeout(() => texto(descricao, `Objeto a ${cm(r.p)} da lente, com ${cm(r.o)} de altura.${oc.i ? '' : ` Imagem virtual, direita e menor, a ${cm(Math.abs(r.pl))} da lente, do mesmo lado do objeto, com ${cm(r.i)} de altura.`}`), 500);
  if (modo === 'guiado') conferirEtapa();
}
const par = (x) => (x < 0 ? `(${num(x)})` : num(x));
function desenharConta(r, oc) {
  if (!v.valores || oc.pl) { conta.replaceChildren(h('p', { class: 'ld-fraco' }, oc.pl ? 'As contas aparecem depois que você acertar o desafio.' : 'Ligue “Valores” em Aparência para ver os cálculos.'), h('dl', {}, h('dt', {}, 'Equação de Gauss'), h('dd', {}, '1/', V('f'), ' = 1/', V('p'), ' + 1/', V('p′')), h('dt', {}, 'Ampliação'), h('dd', {}, V('A'), ' = −', V('p′'), '/', V('p'), ' = ', V('i'), '/', V('o')))); return; }
  conta.replaceChildren(h('dl', {},
    h('dt', {}, 'Equação de Gauss'), h('dd', {}, '1/', V('p′'), ' = 1/', V('f'), ' − 1/', V('p')), h('dd', {}, '1/', V('p′'), ` = 1/${par(r.f)} − 1/${num(r.p)}`), h('dd', { class: 'is-final' }, V('p′'), ` = ${cm(r.pl)}`),
    h('dt', {}, 'Ampliação'), h('dd', {}, V('A'), ' = −', V('p′'), '/', V('p'), ` = −${par(r.pl)}/${num(r.p)}`), h('dd', { class: 'is-final' }, V('A'), ` = ${num(r.A, 2)}`),
    h('dt', {}, 'Altura da imagem'), h('dd', {}, V('i'), ' = ', V('A'), ' · ', V('o'), ` = ${num(r.A, 2)} · ${num(r.o)}`), h('dd', { class: 'is-final' }, V('i'), ` = ${cm(r.i)}`)));
}
function desenharMini(r, oc) {
  const alt = 82, y0 = 92, seta = (x, a, c) => { const H = a * alt, p = Math.min(12, H * 0.5); return s('path', { class: `ld-mini-${c}`, d: `M${x} ${y0}V${y0 - H + p}M${x} ${y0 - H}l-${p * 0.55} ${p}h${p * 1.1}z` }); };
  miniatura.setAttribute('aria-label', oc.i ? 'Objeto; a imagem está escondida no desafio' : `Objeto com ${cm(r.o)} e imagem com ${cm(r.i)}, lado a lado, na mesma escala`);
  miniatura.replaceChildren(s('line', { class: 'ld-mini-eixo', x1: 10, x2: 210, y1: y0, y2: y0 }), seta(60, 1, 'obj'), s('text', { x: 60, y: 110 }, 'objeto'), oc.i ? s('text', { x: 160, y: 66, class: 'ld-mini-q' }, '?') : seta(160, r.A, 'img'), s('text', { x: 160, y: 110 }, 'imagem'));
  texto(sobre, oc.i ? '' : explicarImagem(r));
}

/* ================= modos ================= */
const camadasDoModo = (extra = {}) => ({ ...VER, ...Object.fromEntries(GOSTO.map((k) => [k, v[k]])), ...extra });
function limparBancada() { marcas = []; sel = null; ferramenta = 'selecionar'; lenteSolta = false; cena.reiniciarRegua(); }
function trocarModo(m) {
  if (m === modo) return; modo = m; retorno = null; limparBancada(); faixa.hidden = m === 'livre'; gaveta = false; arrumar();
  if (m === 'livre') { faixa.replaceChildren(); v = camadasDoModo(); ctx = { tipo: '', antes: resolver(est) }; atualizar(); cena.ajustar(); } else if (m === 'guiado') abrirEtapa(passo); else abrirDesafio(desafio);
}
/** Objeto e lente voltam ao começo do experimento atual; marcações, camadas e painéis ficam. */
function reiniciar() {
  if (modo === 'guiado') return abrirEtapa(passo); if (modo === 'desafio') return abrirDesafio(desafio, true);
  est = { ...PADRAO }; ctx = { tipo: '', antes: resolver(PADRAO) }; atualizar(); cena.ajustar();
}
function novoExperimento() { if (modo !== 'livre') trocarModo('livre'); limparBancada(); v = camadasDoModo(); reiniciar(); trocarAba('objeto'); }
function restaurarTudo() { gravar(CHAVE_UI, null); ui = { ...UI, cores: {} }; v = { ...VER }; gaveta = false; pintar(); arrumar(); novoExperimento(); }

/* --- guiado --- */
const bSair = () => botIcone('Sair para o modo livre', 'fechar', () => trocarModo('livre'), { lado: 'baixo-fim', class: 'ld-bi ld-sair' });
const botao = (t, tipo, fn, at = {}) => h('button', { type: 'button', class: `ld-op ${tipo === 'primario' ? 'is-primario' : tipo === 'discreto' ? 'is-discreto' : ''}`, onclick: fn, ...at }, t);
function abrirEtapa(n) {
  passo = n; previsto = null; etapaOk = false; limparBancada(); const e = ETAPAS[n]; est = { ...PADRAO, ...e.inicio }; v = camadasDoModo(e.ver); ctx = { tipo: '', antes: resolver(est) };
  atualizar(); montarEtapa(); cena.ajustar(); if (e.livre.length === 1) trocarAba(e.livre[0] === 'f' ? 'lente' : 'objeto'); else if (!e.livre.length) trocarAba('raios');
}
function conferirEtapa() {
  const e = ETAPAS[passo]; if (previsto == null) return;
  if (etapaOk) { const t = faixa.querySelector('.ld-explica span'); if (t) texto(t, e.explica(resolver(est))); return; }
  if (e.feito({ ...est, inicio: e.inicio, ver: v })) { etapaOk = true; marcarFeito(`g:${e.id}`); montarEtapa(); }
}
function montarEtapa() {
  const e = ETAPAS[passo], fim = passo === ETAPAS.length - 1, q = e.previsao;
  const corpo = previsto == null
    ? h('div', { class: 'ld-pergunta' }, h('p', { id: 'ld-q' }, h('b', {}, 'Preveja. '), q.pergunta), h('div', { class: 'ld-opcoes', role: 'group', 'aria-labelledby': 'ld-q' }, q.opcoes.map((o, i) => h('button', { type: 'button', class: 'ld-opcao', onclick: () => { previsto = i; atualizar(); if (!etapaOk) montarEtapa(); faixa.querySelector('.ld-tarefa,.ld-explica')?.focus({ preventScroll: true }); } }, o))))
    : etapaOk ? h('p', { class: 'ld-explica', tabindex: '-1' }, h('b', {}, previsto === q.certa ? 'Sua previsão se confirmou. ' : `Você previu “${q.opcoes[previsto]}”, e o experimento mostrou outra coisa. `), h('span', {}, e.explica(resolver(est))))
      : h('p', { class: 'ld-tarefa', tabindex: '-1' }, h('b', {}, 'Agora experimente. '), e.tarefa);
  faixa.replaceChildren(h('div', { class: 'ld-f-corpo' }, h('h2', {}, h('small', {}, `Etapa ${passo + 1} de ${ETAPAS.length}`), e.titulo), previsto == null ? h('p', {}, e.texto) : null, corpo),
    h('div', { class: 'ld-f-acoes' }, passo ? botao('Voltar', 'discreto', () => abrirEtapa(passo - 1)) : null,
      fim ? (etapaOk ? botao('Ir para os desafios', 'primario', () => trocarModo('desafio')) : null) : botao(etapaOk ? 'Próxima etapa' : 'Pular', etapaOk ? 'primario' : 'discreto', () => { abrirEtapa(passo + 1); })), bSair());
}
/* --- desafio --- */
function abrirDesafio(n, mesma = false) {
  desafio = n; revelado = false; retorno = null; pistaAberta = false; respostaTxt = ''; limparBancada(); const d = DESAFIOS[n];
  let f = d.inicio.f; if (d.misterio) { if (mesma && desafioIni) f = desafioIni.f; else { const l = LENTES_MISTERIO.filter((x) => x !== desafioIni?.f); f = l[Math.floor(Math.random() * l.length)]; } }
  desafioIni = { ...PADRAO, ...d.inicio, f }; est = { ...desafioIni }; v = camadasDoModo({ regua: Boolean(d.regua) }); ctx = { tipo: '', antes: resolver(est) };
  atualizar(); montarDesafio(); cena.ajustar(); trocarAba(d.livre[0] === 'f' ? 'lente' : 'objeto');
}
function conferir() {
  const d = DESAFIOS[desafio], r = resolver(est); retorno = d.conferir(r, desafioIni, lerNumero(respostaTxt));
  if (retorno.ok) { revelado = true; marcarFeito(`d:${d.id}`); trocarAba('resultados'); }
  atualizar(); montarDesafio(); faixa.querySelector('.ld-retorno')?.focus({ preventScroll: true });
}
function montarDesafio() {
  const d = DESAFIOS[desafio], r = resolver(est), nFeitos = DESAFIOS.filter((x) => feitos.has(`d:${x.id}`)).length, fim = desafio === DESAFIOS.length - 1;
  const lista = h('ol', { class: 'ld-lista', 'aria-label': `Desafios: ${nFeitos} de ${DESAFIOS.length} resolvidos` }, DESAFIOS.map((x, i) => { const ok = feitos.has(`d:${x.id}`); return h('li', {}, h('button', { type: 'button', 'aria-current': i === desafio ? 'step' : null, 'aria-label': `Desafio ${i + 1}: ${x.titulo}${ok ? ' (resolvido)' : ''}`, title: x.titulo, class: `ld-lb${ok ? ' is-ok' : ''}`, onclick: () => abrirDesafio(i) }, ok ? icone('certo') : String(i + 1))); }));
  const resp = d.misterio && !revelado ? h('div', { class: 'ld-resp' }, h('label', { for: 'ld-resposta' }, d.rotuloResposta), h('input', { type: 'text', id: 'ld-resposta', inputmode: 'text', autocomplete: 'off', value: respostaTxt, oninput: (e) => { respostaTxt = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') conferir(); } })) : null;
  faixa.replaceChildren(h('div', { class: 'ld-f-corpo' }, h('h2', {}, h('small', {}, `Desafio ${desafio + 1} de ${DESAFIOS.length}`), d.titulo), h('p', {}, d.pede),
    retorno ? h('p', { class: `ld-retorno ${retorno.ok ? 'is-ok' : 'is-nao'}`, tabindex: '-1' }, h('b', {}, retorno.ok ? 'Certo. ' : 'Ainda não. '), retorno.ok ? d.explica(r) : retorno.dica) : null,
    pistaAberta && !revelado ? h('p', { class: 'ld-pista' }, h('b', {}, 'Pista. '), d.pista) : null),
  h('div', { class: 'ld-f-acoes' }, lista, resp, revelado ? (fim ? botao('Outra lente', 'secundario', () => abrirDesafio(desafio)) : botao('Próximo desafio', 'primario', () => abrirDesafio(desafio + 1)))
    : [pistaAberta ? null : botao('Pista', 'discreto', () => { pistaAberta = true; montarDesafio(); }), botao('Conferir', 'primario', conferir, { id: 'ld-conferir' })]), bSair());
}

/* ================= configurações experimentais ================= */
const PRONTAS = [['Objeto distante', 'p = 150 cm: a imagem encosta em F′', { p: 150 }], ['Objeto em 2F′', 'p = 2|f|', () => ({ p: 2 * Math.abs(est.f) })], ['Objeto em F′', 'p = |f|: a imagem tem metade da altura', () => ({ p: Math.abs(est.f) })], ['Objeto junto à lente', 'p = 5 cm: imagem quase do tamanho do objeto', { p: 5 }], ['Lente forte', 'f = −10 cm', { f: -10 }], ['Lente fraca', 'f = −45 cm', { f: -45 }]];
function montarConfig() {
  const fechar = () => document.getElementById('ld-d-config').close(), pode = (o) => Object.keys(o).every(livre);
  const passos = h('select', { id: 'ld-passo', onchange: () => { ui.passo = Number(passos.value); guardarUi(); } }, [[0.1, '0,1 cm'], [0.5, '0,5 cm'], [1, '1 cm']].map(([n, t]) => h('option', { value: n }, t))); passos.value = String(ui.passo);
  const l = marcar('ld-solta-2', 'Permitir arrastar a lente ao selecionar', (x) => { lenteSolta = x; atualizar(); }); l.i.checked = lenteSolta; l.i.disabled = !livre('p');
  document.getElementById('ld-config').replaceChildren(h('h3', {}, 'Montagens prontas'), h('div', { class: 'ld-prontas' }, PRONTAS.map(([t, dica, o]) => { const q = typeof o === 'function' ? o() : o; return h('button', { type: 'button', class: 'ld-pronta', disabled: !pode(q), onclick: () => { mudar(q, Object.keys(q)[0], 0.1); cena.ajustar(); fechar(); } }, h('b', {}, t), h('small', {}, dica)); })),
    ...(modo === 'livre' ? [] : [h('p', { class: 'ld-fraco' }, 'Neste modo, só algumas grandezas podem mudar.')]), h('h3', {}, 'Precisão do arraste'), h('label', { class: 'ld-cor' }, h('span', {}, 'O objeto, a lente e os focos andam de'), passos), l.e);
}
for (const d of document.querySelectorAll('.ld-dialogo')) { d.querySelector('[data-fechar]').addEventListener('click', () => d.close()); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); d.addEventListener('close', () => { if (document.activeElement === document.body) svg.focus({ preventScroll: true }); }); }

/* ================= tela cheia (com alternativa onde o navegador não oferece) ================= */
const raizDoc = document.documentElement, emCheia = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
function marcarCheia() { const on = emCheia(); for (const b of [bCheia, bCheia2]) { trocarIcone(b, on ? 'sair' : 'cheia', on ? 'Sair da tela cheia' : 'Tela cheia'); b.setAttribute('aria-pressed', String(on)); } }
async function telaCheia() {
  try { if (emCheia()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else await (raizDoc.requestFullscreen || raizDoc.webkitRequestFullscreen).call(raizDoc); } catch { texto(nota, 'Este navegador não permite tela cheia. O laboratório já ocupa a janela inteira.'); }
  marcarCheia();
}
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, marcarCheia);

/* ================= atalhos ================= */
const ATALHOS = { 1: () => alternar('r1'), 2: () => alternar('r2'), 3: () => alternar('r3'), t: () => alternar('prolong'), d: () => alternar('medidas'), g: () => alternar('grade'), f: () => telaCheia(), 0: () => cena.ajustar(), c: () => cena.centralizar(), '+': () => cena.zoom(1.25), '=': () => cena.zoom(1.25), '-': () => cena.zoom(1 / 1.25), b: () => abrirBarra(!ui.barra), p: () => abrirPainel(!painelAberto()), '?': () => dialogo('atalhos'), ...Object.fromEntries(FERRAMENTAS.filter(Boolean).map((f) => [f.tecla.toLowerCase(), () => usar(f.id)])) };
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || menus.aberto || document.querySelector('dialog[open]') || e.target.closest?.('input[type=text], select, textarea, .tut-raiz')) return;
  if (e.key === 'Escape') { if (gaveta) abrirPainel(false, true); else if (ferramenta !== 'selecionar') usar('selecionar'); else if (sel) selecionar(null); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && marcaSel()) { e.preventDefault(); apagarSel(); return; }
  if (e.key === 'Enter' && document.activeElement === svg && ['marcador', 'medir'].includes(ferramenta)) { e.preventDefault(); const { centro, focar } = cena.pontos(); focar(ferramenta === 'marcador' ? marcarPonto(centro) : medir(centro, { x: centro.x + 10, y: centro.y })); return; }
  const fn = ATALHOS[e.key.toLowerCase()]; if (fn) { e.preventDefault(); fn(); }
});

/* o tutorial abre a aba do controle que vai mostrar e devolve o painel como estava */
window.__paineisBNs = {
  revelar(no) { const p = no.closest('.ld-pag'); if (!p && !painel.contains(no)) return false; abrirPainel(true); if (p) trocarAba(p.dataset.aba); return true; },
  instantaneo: () => ({ aba, gaveta, painel: ui.painel }), restaurar(st) { if (!st) return; gaveta = st.gaveta; ui.painel = st.painel; trocarAba(st.aba); arrumar(); }
};

trocarAba('objeto'); arrumar(); pintar(); atualizar(); marcarCheia();
/* para os testes de navegador */
window.__lente = { estado: () => ({ ...est, modo, ferramenta, sel, aba, marcas: structuredClone(marcas), ver: { ...v }, ui: structuredClone(ui) }), resultado: () => resolver(est), raios: () => raiosNotaveis(est), cena, solucao: () => (DESAFIOS[desafio].misterio ? est.f : DESAFIOS[desafio].solucao) };
