/* Diário dos BNs — Construção Molecular 3D: painel de informações (átomo, ligação, molécula, composto iônico,
   cristal, metal). Gera HTML; os botões usam data-acao e são tratados pelo controlador. */
import { byZ, categoryOf, corHex, en, eletronsValencia, cargasIon, estruturaMetal, RETICULOS, pontoFusao, comprimentoLigacao, raioIonico, raioAtomico, raioMetalico, classe } from '../quimica/dados.js?v=construcao-20261208-1';
import { supCarga, IONICOS } from '../quimica/biblioteca.js?v=construcao-20261208-1';
import { geometriaDoAtomo, angulosDistintos } from '../quimica/geometria.js?v=construcao-20261208-1';
import { polaridadeLigacao, explicarLigacao, opcoesLigacao, deltaEN } from '../quimica/regras.js?v=construcao-20261208-1';
import { textoPolaridade } from '../quimica/polaridade.js?v=construcao-20261208-1';
import { forcaPredominante, TIPOS_IMF, eletronsTotais } from '../quimica/intermolecular.js?v=construcao-20261208-1';
import { tipoCristal, TIPOS_CRISTAL } from '../quimica/cristais.js?v=construcao-20261208-1';
import { comportamento, massaTexto } from './tabela.js?v=construcao-20261208-1';
import { svgEstrutural } from './estrutural.js?v=construcao-20261208-1';

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const num = (x, d = 1) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d });
const grau = (a) => `${num(Math.round(a * 2) / 2, 1)}°`;
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const sinal = (q) => (q > 0 ? `+${q}` : q < 0 ? `−${-q}` : '0');
const dado = (dt, dd, dica = '') => `<div${dica ? ` title="${esc(dica)}"` : ''}><dt>${dt}</dt><dd>${dd}</dd></div>`;
const bola = (z, extra = '') => `<span class="cm-bola" style="--el:#${corHex(z)}">${byZ(z).symbol}${extra}</span>`;
const btn = (acao, txt, extra = '', cls = '') => `<button type="button" class="cm-pbtn${cls ? ' ' + cls : ''}" data-acao="${acao}" ${extra}>${txt}</button>`;

const NOTAS_METAL = {
  Fe: 'Ferro α (ccc) até 912 °C; entre 912 °C e 1394 °C vira ferro γ (cfc) — é essa mudança que permite temperar o aço.',
  Ti: 'Hexagonal compacta até 882 °C; acima disso, cúbica de corpo centrado.',
  Co: 'Hexagonal compacta até ≈ 420 °C; acima disso, cúbica de face centrada.',
  Na: 'Cúbica de corpo centrado à temperatura ambiente; muito abaixo de 0 °C (≈ −237 °C), muda de arranjo.',
  Sn: 'O estanho branco (metálico) se converte lentamente em estanho cinzento, quebradiço, abaixo de 13 °C.',
  Hg: 'À temperatura ambiente o mercúrio é líquido: os átomos não ficam presos num retículo.',
  Ca: 'Cúbica de face centrada até 443 °C; acima disso, cúbica de corpo centrado.',
  Zr: 'Hexagonal compacta até 863 °C; acima disso, cúbica de corpo centrado.',
  Mn: 'O manganês α tem uma célula complexa, com 58 átomos. A representação mostra um arranjo cúbico simplificado.'
};

/* ---------- átomo ---------- */
export function painelAtomo(c, id) {
  const { b, A } = c;
  const a = b.atomo(id), el = byZ(a.z);
  const u = A.unidades[A.porAtomo.get(id)];
  const x = u.eletrons.info.get(id);
  const nox = u.nox.get(id);
  const nb = b.vizinhos(id, 'covalente').length;
  let estado = '';
  if (a.grupo != null) estado = b.grupos.get(a.grupo)?.tipo === 'metal' ? 'Cátion numa estrutura metálica: seus elétrons de valência estão deslocalizados.' : `Íon ${el.symbol}${supCarga(a.carga)} no retículo cristalino.`;
  else if (a.carga && !nb) estado = `Íon ${el.symbol}${supCarga(a.carga)}: ${a.carga > 0 ? `cedeu ${a.carga} ${a.carga === 1 ? 'elétron' : 'elétrons'}` : `recebeu ${-a.carga} ${a.carga === -1 ? 'elétron' : 'elétrons'}`} e ficou com ${a.carga > 0 ? 'a configuração do gás nobre anterior' : 'o octeto completo'}.`;
  else if (u.estado === 'completa' || u.estado === 'gas-nobre') estado = 'Camada de valência completa nesta estrutura.';
  else if (x.vagas > 0) estado = `Pode fazer mais ${x.vagas} ${x.vagas === 1 ? 'ligação' : 'ligações'}.`;
  else if (x.d < 0) estado = 'Tem elétron(s) além do octeto: pode cedê-lo(s) numa ligação iônica.';
  const ions = !nb && a.grupo == null && cargasIon(a.z).length > 1 && !a.carga
    ? `<div class="cm-p-escolha"><span>Íon que vai formar:</span>${cargasIon(a.z).map((q) => btn('ion', `${el.symbol}${supCarga(q)}`, `data-q="${q}" aria-pressed="${(a.ionAlvo ?? c.ionPadrao(a.z)) === q}"`, 'is-chip')).join('')}</div>` : '';
  const metal = classe(a.z) === 'metal';
  const noMetal = a.grupo != null && b.grupos.get(a.grupo)?.tipo === 'metal';
  const raio = noMetal ? `${num(raioMetalico(a.z), 0)} pm (raio metálico)` : a.carga ? `${num(raioIonico(a.z, a.carga), 0)} pm (íon) · ${num(raioAtomico(a.z), 0)} pm (átomo neutro)` : `${num(raioAtomico(a.z), 0)} pm`;
  return `<section class="cm-p-sec" aria-label="Átomo selecionado">
    <header class="cm-p-cab">${bola(a.z)}<div><h3>${el.name}${a.carga ? ` <span class="cm-p-ion">${el.symbol}${supCarga(a.carga)}</span>` : ''}</h3><p>${categoryOf(el.category).one}</p></div></header>
    <dl class="cm-p-dados">
      ${dado('Número atômico', el.z)}
      ${dado('Massa atômica', `${massaTexto(el)} u`)}
      ${dado('Elétrons de valência', el.superheavy ? '—' : eletronsValencia(a.z), el.group >= 3 && el.group <= 12 ? 'Nos metais de transição contamos os elétrons s da camada mais externa; os elétrons d também podem participar das ligações' : '')}
      ${dado('Eletronegatividade', el.en != null ? num(el.en, 2) : '—', 'Escala de Pauling')}
      ${dado('Nº de oxidação', nox != null && u.estado !== 'incompleta' && u.estado !== 'excesso' ? sinal(nox) : '—', 'Calculado nesta estrutura: os elétrons de cada ligação são contados para o átomo mais eletronegativo')}
      ${nb ? dado('Ligações', `${nb} (${x.S} ${x.S === 1 ? 'par compartilhado' : 'pares compartilhados'})`) : ''}
      ${!metal && (nb || x.L) ? dado('Pares isolados', x.L) : ''}
      ${u.eletrons.fechada && x.f ? dado('Carga formal', sinal(x.f), 'Carga formal = elétrons de valência − elétrons não ligantes − ligações') : ''}
      ${dado('Raio', raio)}
    </dl>
    ${estado ? `<p class="cm-p-estado">${estado}</p>` : ''}
    ${ions}
    <p class="cm-p-nota">${comportamento(a.z)}</p>
  </section>`;
}

/* ---------- ligação ---------- */
export function painelLigacao(c, lid) {
  const { b } = c;
  const l = b.ligacao(lid);
  if (!l) return '';
  const A = b.atomo(l.a), B = b.atomo(l.b);
  const sa = byZ(A.z).symbol, sb = byZ(B.z).symbol;
  const tipo = l.tipo === 'covalente' ? `Covalente ${['', 'simples', 'dupla', 'tripla'][l.ordem]}` : l.tipo === 'ionica' ? 'Iônica' : 'Metálica';
  const d = deltaEN(A.z, B.z);
  const pol = polaridadeLigacao(A.z, B.z, l.tipo);
  const comp = l.tipo === 'covalente' ? comprimentoLigacao(A.z, B.z, l.ordem) : null;
  const arom = c.aromatica?.(l.id);
  const ops = l.tipo === 'covalente' ? opcoesLigacao(b, l.a, l.b, c.A).opcoes.filter((o) => o.tipo === 'covalente' && !o.atual) : [];
  return `<section class="cm-p-sec" aria-label="Ligação selecionada">
    <header class="cm-p-cab">${bola(A.z)}<span class="cm-p-lig cm-p-lig-${l.tipo}${l.tipo === 'covalente' ? ' o' + l.ordem : ''}" aria-hidden="true"></span>${bola(B.z)}<div><h3>${tipo}</h3><p>${sa}${l.tipo === 'covalente' ? ['', '–', '=', '≡'][l.ordem] : l.tipo === 'ionica' ? '⁺ ··· ' : ' · '}${sb}${l.tipo === 'ionica' ? '⁻' : ''}</p></div></header>
    <dl class="cm-p-dados">
      ${l.tipo === 'covalente' ? dado('Ordem de ligação', `${l.ordem} (${l.ordem === 1 ? '1 σ' : l.ordem === 2 ? '1 σ + 1 π' : '1 σ + 2 π'})`) : ''}
      ${l.tipo === 'ionica' ? dado('Elétrons transferidos', `${l.transf} (${byZ(b.atomo(l.doador).z).symbol} → ${byZ((l.doador === l.a ? B : A).z).symbol})`) : ''}
      ${dado('Diferença de eletronegatividade', d != null ? `ΔEN = ${num(d, 2)}` : '—')}
      ${comp ? dado('Comprimento', arom ? `≈ ${num((comp.pm + comprimentoLigacao(A.z, B.z, 1).pm) / 2 - 5, 0)} pm (intermediário: ressonância)` : `≈ ${num(comp.pm, 0)} pm${comp.tipico ? '' : ' (estimado)'}`, comp.tipico ? 'Valor típico medido em moléculas' : 'Soma dos raios covalentes') : ''}
    </dl>
    <p class="cm-p-estado">${pol.texto}.</p>
    <p class="cm-p-nota">${explicarLigacao(b, l)}</p>
    <div class="cm-p-acoes">${ops.map((o) => btn('ordem', `Mudar para ${o.rotulo.replace('Covalente ', '')}`, `data-l="${l.id}" data-o="${o.ordem}"`)).join('')}${btn('remover-ligacao', l.tipo === 'ionica' ? 'Desfazer a transferência' : 'Remover ligação', `data-l="${l.id}"`, 'is-perigo')}</div>
  </section>`;
}

/* ---------- estrutura ---------- */
export function painelEstrutura(c, e) {
  if (!e) return '';
  if (e.tipo === 'molecula') return painelMolecula(c, e);
  if (e.tipo === 'ionico') return painelIonico(c, e);
  if (e.tipo === 'cristal') return painelCristal(c, e);
  if (e.tipo === 'metal') return painelMetal(c, e);
  return '';
}

function estadoBadge(u) {
  const m = { completa: ['ok', 'Estrutura completa'], 'radical-estavel': ['aviso', 'Radical estável conhecido'], incompleta: ['aviso', 'Em construção'], excesso: ['erro', 'Elétron(s) sobrando'], atomo: ['neutro', 'Átomo isolado'], 'gas-nobre': ['ok', 'Gás nobre'], ion: ['neutro', 'Íon'] }[u.estado] || ['neutro', u.estado];
  return `<span class="cm-badge is-${m[0]}">${m[1]}</span>`;
}

function painelMolecula(c, e) {
  const { b, A } = c;
  const u = e.unidades[0];
  const ui = A.unidades.indexOf(u);
  const pd = c.pol?.get(ui);
  const lib = u.conhecida;
  const titulo = u.nome ? cap(u.nome) : (u.estado === 'completa' ? 'Molécula' : 'Estrutura em construção');
  const centros = u.ids.map((id) => ({ id, g: geometriaDoAtomo(b, A, id) })).filter((x) => x.g);
  const geo = centros.slice(0, 6).map(({ id, g }) => {
    const atual = angulosDistintos(g.atuais, 1.5);
    const um = centros.length === 1;
    const med = um && lib?.ang ? `<li>Medido experimentalmente: <b>${grau(lib.ang)}</b></li>` : '';
    return `<li class="cm-p-geo"><div>${bola(b.atomo(id).z)}<b>${g.nome}</b>${g.hibr && !g.vagas ? `<span class="cm-chip" title="Hibridização (modelo)">${g.hibr}</span>` : ''}</div>
      <ul>${g.vagas ? '' : `<li>${g.SN} regiões de elétrons (${g.nViz} ${g.nViz === 1 ? 'ligação' : 'ligações'}${g.L ? ` + ${g.L} ${g.L === 1 ? 'par isolado' : 'pares isolados'}` : ''}) → arranjo ${g.arranjo}</li>`}
      ${g.vagas ? '' : `<li>Previsto pelo VSEPR: <b>${g.previstos.map(grau).join(', ')}</b></li>`}
      <li>Na bancada agora: ${atual.map(grau).join(', ')}</li>${med}</ul></li>`;
  }).join('');
  const pol = pd && u.ids.length > 1 && u.estado !== 'incompleta' ? textoPolaridade(u, pd.d) : null;
  const imf = u.estado === 'completa' && u.ids.length > 1 ? forcaPredominante(b, u, pd) : null;
  const pe = lib?.pe != null ? `${num(lib.pe, 1)} °C${lib.sub ? ' (sublima)' : ''}` : null;
  const manual = u.ids.some((id) => b.atomo(id).manual);
  const svg = svgEstrutural(b, u.ids, { largura: 300, altura: 170, livres: c.livres, info: (id) => u.eletrons.info.get(id), rotulo: `Fórmula estrutural de ${u.nome || u.formula}` });
  return `<section class="cm-p-sec" aria-label="Molécula">
    <header class="cm-p-cab cm-p-cab-mol"><div><h3>${esc(titulo)}</h3><p class="cm-p-formula">${u.formula}</p></div>${estadoBadge(u)}</header>
    ${u.motivo ? `<p class="cm-p-alerta">${u.motivo}</p>` : ''}
    <div class="cm-p-svg">${svg}</div>
    <dl class="cm-p-dados">
      ${dado('Massa molecular', `${num(u.massa, 2)} u <small>(${num(u.massa, 2)} g/mol)</small>`)}
      ${dado('Ligações', `${u.nLig} <small>(${u.nLig} σ${u.nPi ? ` + ${u.nPi} π` : ''})</small>`)}
      ${dado('Pares isolados', u.pares)}
      ${u.carga ? dado('Carga', sinal(u.carga)) : ''}
      ${pol ? dado('Polaridade', `<b class="cm-pol-${pol.chave}">${pol.titulo}</b>`) : ''}
      ${imf ? dado('Força intermolecular mais forte', TIPOS_IMF[imf].nome) : ''}
      ${pe ? dado('Ebulição (1 atm)', pe, 'Valor medido') : ''}
    </dl>
    ${geo ? `<h4 class="cm-p-sub">Geometria (modelo VSEPR)</h4><ul class="cm-p-geos">${geo}</ul><p class="cm-p-nota">Os ângulos previstos são aproximados: os valores reais variam de molécula para molécula, e o VSEPR não explica todos os casos.</p>` : ''}
    ${pol ? `<h4 class="cm-p-sub">Polaridade</h4><p class="cm-p-nota">${pol.texto}</p>${c.modo !== 'polaridade' ? '<p class="cm-p-nota"><button type="button" class="cm-pbtn" data-acao="ver-polaridade">Ver dipolos e cargas na bancada</button></p>' : ''}` : ''}
    ${lib?.nota ? `<p class="cm-p-nota cm-p-nota-lib">${lib.nota}</p>` : ''}
    <div class="cm-p-acoes">${manual ? btn('reorganizar', 'Reorganizar geometria', '', 'is-destaque') : ''}${btn('selecionar-estrutura', 'Selecionar molécula', `data-id="${u.ids[0]}"`)}${btn('duplicar', 'Duplicar')}</div>
  </section>`;
}

function painelIonico(c, e) {
  const ions = e.ions.map((x) => `<span class="cm-ionchip${x.q > 0 ? ' is-cat' : ' is-an'}">${x.n} × ${x.formula}</span>`).join('');
  const mono = e.ions.every((x) => x.u.ids.length === 1);
  let cristal = '';
  if (e.completo) {
    if (!mono) cristal = '<p class="cm-p-nota">Retículos com íons poliatômicos não são montados nesta bancada.</p>';
    else {
      const cat = e.ions.find((x) => x.q > 0), an = e.ions.find((x) => x.q < 0);
      const t = tipoCristal(cat.formula.replace(/[⁰-⁹⁺⁻]/g, ''), an.formula.replace(/[⁰-⁹⁺⁻]/g, ''), e.proporcao[0], e.proporcao[1]);
      cristal = t.tipo ? `<div class="cm-p-acoes">${btn('cristal', 'Montar retículo cristalino', `data-id="${e.ids[0]}"`, 'is-destaque')}</div><p class="cm-p-nota">Retículo ${TIPOS_CRISTAL[t.tipo].nome}.</p>` : `<p class="cm-p-nota">${t.motivo}</p>`;
    }
  }
  const pf = e.formula ? IONICOS.find((x) => x.f === e.formula)?.pf : null;
  const transf = [...c.b.ligacoes.values()].filter((l) => l.tipo === 'ionica' && e.ids.includes(l.a)).map((l) => `${byZ(c.b.atomo(l.doador).z).symbol} → ${byZ(c.b.atomo(l.doador === l.a ? l.b : l.a).z).symbol}: ${l.transf} e⁻`).join(' · ');
  return `<section class="cm-p-sec" aria-label="Composto iônico">
    <header class="cm-p-cab cm-p-cab-mol"><div><h3>${e.nome ? cap(e.nome) : 'Conjunto de íons'}</h3><p class="cm-p-formula">${e.formula || 'Fórmula ainda incompleta'}</p></div><span class="cm-badge is-${e.completo ? 'ok' : 'aviso'}">${e.completo ? 'Composto iônico' : 'Em construção'}</span></header>
    ${e.problemas.length ? `<p class="cm-p-alerta">${e.problemas.join(' ')}</p>` : ''}
    <div class="cm-ions">${ions}</div>
    <dl class="cm-p-dados">
      ${dado('Transferências', transf || '—')}
      ${e.proporcao ? dado('Proporção cátion : ânion', e.proporcao.join(' : ')) : ''}
      ${dado('Massa da fórmula', `${num(e.massa, 2)} u`)}
      ${pf ? dado('Fusão (1 atm)', `${num(pf, 0)} °C`) : ''}
    </dl>
    <p class="cm-p-nota">Não existe par de elétrons compartilhado: os íons se atraem eletrostaticamente, em todas as direções. ${e.formula ? `A fórmula ${e.formula} indica a proporção entre os íons — no sólido não há moléculas isoladas.` : ''}</p>
    ${cristal}
  </section>`;
}

function painelCristal(c, e) {
  const g = e.grupo;
  const T = TIPOS_CRISTAL[g.reticulo];
  const pf = e.formula ? IONICOS.find((x) => x.f === e.formula)?.pf : null;
  return `<section class="cm-p-sec" aria-label="Cristal iônico">
    <header class="cm-p-cab cm-p-cab-mol"><div><h3>${e.nome ? cap(e.nome) : 'Cristal iônico'}</h3><p class="cm-p-formula">${e.formula || ''}</p></div><span class="cm-badge is-ok">Retículo cristalino</span></header>
    <dl class="cm-p-dados">
      ${dado('Arranjo', cap(T.nome))}
      ${dado('Coordenação (cátion : ânion)', T.nc)}
      ${dado('Íons na representação', e.ions.map((x) => `${x.n} ${x.formula}`).join(' + '))}
      ${dado('Aresta da célula (a)', `≈ ${num(g.a, 2)} Å`, 'Calculada pelos raios iônicos de Shannon')}
      ${pf ? dado('Fusão (1 atm)', `${num(pf, 0)} °C`) : ''}
    </dl>
    <p class="cm-p-nota">${T.desc}</p>
    ${g.nota ? `<p class="cm-p-nota cm-p-nota-lib">${g.nota}</p>` : ''}
    <div class="cm-p-escolha"><span>Tamanho:</span>${[1, 2, 3].map((t) => btn('tamanho-cristal', ['Pequeno', 'Médio', 'Grande'][t - 1], `data-g="${g.id}" data-t="${t}" aria-pressed="${g.tamanho === t}"`, 'is-chip')).join('')}</div>
    <p class="cm-p-nota">A proporção entre os íons é a mesma em qualquer tamanho. Um cristal real tem trilhões de íons.</p>
  </section>`;
}

function painelMetal(c, e) {
  const { b } = c;
  const g = e.grupo;
  const membros = b.membros(g.id);
  const els = [...new Set(membros.map((a) => a.z))];
  const est = estruturaMetal(g.z);
  const R = RETICULOS[g.reticulo];
  const eDesl = membros.reduce((s, a) => s + c.eletronsDesloc(a.z), 0);
  const pf = pontoFusao(g.z);
  const nome = els.length === 1 ? `${byZ(g.z).name} metálico` : `Liga de ${els.map((z) => byZ(z).name.toLowerCase()).join(' e ')}`;
  return `<section class="cm-p-sec" aria-label="Estrutura metálica">
    <header class="cm-p-cab cm-p-cab-mol"><div><h3>${nome}</h3><p class="cm-p-formula">${els.map((z) => byZ(z).symbol).join(' + ')} · ${membros.length} átomos</p></div><span class="cm-badge is-ok">Ligação metálica</span></header>
    <dl class="cm-p-dados">
      ${dado('Retículo', cap(R.nome))}
      ${dado('Vizinhos de cada átomo', R.nc)}
      ${dado('Espaço ocupado pelos átomos', `${num(R.empacotamento * 100, 0)} %`)}
      ${dado('Elétrons deslocalizados', `${eDesl} <small>(${c.eletronsDesloc(g.z)} por átomo, no modelo)</small>`)}
      ${dado('Raio metálico', `${num(g.raio * 100, 0)} pm`)}
      ${pf != null ? dado('Fusão (1 atm)', `${num(pf, 1)} °C`) : ''}
    </dl>
    ${est?.simplificada ? `<p class="cm-p-alerta">Estrutura real: ${est.real}. Mostramos uma versão simplificada.</p>` : ''}
    ${NOTAS_METAL[byZ(g.z).symbol] ? `<p class="cm-p-nota cm-p-nota-lib">${NOTAS_METAL[byZ(g.z).symbol]}</p>` : ''}
    <p class="cm-p-nota">Os cátions ficam organizados e os elétrons de valência se espalham por toda a estrutura: a ligação é coletiva. A organização depende do metal e das condições (temperatura e pressão).${els.length > 1 ? ' Numa liga, os átomos do outro metal ocupam posições do retículo do metal principal (representação simplificada).' : ''}</p>
    <div class="cm-p-acoes">${btn('metal-mais', '+1 átomo', `data-g="${g.id}" data-n="1"`)}${btn('metal-mais', '+6 átomos', `data-g="${g.id}" data-n="6"`)}${btn('metal-menos', '−1 átomo', `data-g="${g.id}"`)}</div>
    <div class="cm-p-escolha"><label for="cm-comparar">Comparar com:</label><select id="cm-comparar">${c.metaisComparar.map((s) => `<option${s === byZ(g.z).symbol ? ' disabled' : ''}>${s}</option>`).join('')}</select>${btn('metal-comparar', 'Montar ao lado', `data-g="${g.id}"`)}</div>
  </section>`;
}

/* ---------- forças intermoleculares (resumo) ---------- */
export function painelForcas(c) {
  const { b, A, imf } = c;
  const cont = { 'lig-h': 0, 'ion-dipolo': 0, dipolo: 0, london: 0 };
  for (const x of imf || []) cont[x.tipo]++;
  const mols = A.unidades.filter((u) => u.ids.length > 1 && (u.estado === 'completa' || u.estado === 'radical-estavel') && !u.ids.some((id) => b.atomo(id).grupo != null));
  const tipos = new Map();
  for (const u of mols) {
    const k = u.formula;
    if (!tipos.has(k)) tipos.set(k, { u, n: 0 });
    tipos.get(k).n++;
  }
  const linhas = [...tipos.values()].map(({ u, n }) => {
    const pd = c.pol?.get(A.unidades.indexOf(u));
    const f = forcaPredominante(b, u, pd);
    return `<tr><th scope="row">${u.formula}${n > 1 ? ` <small>×${n}</small>` : ''}</th><td>${pd?.d.polar ? 'Polar' : 'Apolar'}</td><td><span class="cm-imf-dot is-${f}"></span>${TIPOS_IMF[f].curto}</td><td>${u.conhecida?.pe != null ? `${num(u.conhecida.pe, 0)} °C` : '—'}</td><td>${eletronsTotais(b, u)}</td></tr>`;
  }).join('');
  return `<section class="cm-p-sec" aria-label="Forças intermoleculares">
    <header class="cm-p-cab cm-p-cab-mol"><div><h3>Forças intermoleculares</h3><p>Interações entre moléculas próximas</p></div></header>
    <ul class="cm-imf-leg">
      ${['lig-h', 'ion-dipolo', 'dipolo', 'london'].map((t) => `<li><span class="cm-imf-dot is-${t}"></span><span>${TIPOS_IMF[t].nome}</span><b>${cont[t]}</b></li>`).join('')}
    </ul>
    ${linhas ? `<div class="cm-p-tabela-wrap"><table class="cm-p-tabela"><thead><tr><th>Substância</th><th>Molécula</th><th>Força mais forte</th><th title="Temperatura de ebulição a 1 atm">Ebulição</th><th title="Número de elétrons: quanto mais elétrons, mais intensas as forças de London">e⁻</th></tr></thead><tbody>${linhas}</tbody></table></div>` : '<p class="cm-p-nota">Coloque duas ou mais moléculas na bancada (use Duplicar) e aproxime-as.</p>'}
    <p class="cm-p-nota">As linhas tracejadas <b>não são ligações químicas</b>: são atrações entre moléculas, bem mais fracas e mais longas. Toda molécula sofre forças de London; as polares somam a elas as de dipolo-dipolo; quando há H ligado a N, O ou F, surgem as ligações de hidrogênio, as mais fortes das três.</p>
  </section>`;
}

/* ---------- bancada vazia / visão geral ---------- */
export function painelGeral(c) {
  const { A, b } = c;
  if (b.vazia) return `<section class="cm-p-sec cm-p-inicio">
    <h3>Comece a construir</h3>
    <ol class="cm-p-passos"><li><b>Arraste</b> um elemento da tabela até a bancada (ou clique nele e depois na bancada).</li><li><b>Clique</b> num átomo e depois em outro para escolher a ligação entre eles.</li><li>Observe a <b>geometria</b>, a <b>polaridade</b> e as <b>forças</b> entre as moléculas.</li></ol>
    <div class="cm-p-acoes">${btn('exemplo', 'Exemplo: água', 'data-ex="h2o"')}${btn('exemplo', 'Exemplo: NaCl', 'data-ex="nacl"')}${btn('exemplo', 'Exemplo: ferro', 'data-ex="Fe"')}</div>
  </section>`;
  const itens = A.estruturas.map((e) => {
    const u = e.unidades[0];
    let nome, form, st;
    if (e.tipo === 'molecula') { nome = u.nome ? cap(u.nome) : 'Molécula'; form = u.formula; st = u.estado; }
    else if (e.tipo === 'atomo' || e.tipo === 'ion') { nome = cap(u.nome); form = u.formula; st = u.estado; }
    else if (e.tipo === 'metal') { nome = `${byZ(e.grupo.z).name} metálico`; form = `${e.ids.length} átomos`; st = 'completa'; }
    else { nome = e.nome ? cap(e.nome) : (e.tipo === 'cristal' ? 'Cristal iônico' : 'Íons'); form = e.formula || '…'; st = e.completo ? 'completa' : 'incompleta'; }
    return `<li><button type="button" data-acao="selecionar-estrutura" data-id="${e.ids[0]}"><span class="cm-p-ponto is-${st === 'completa' || st === 'radical-estavel' || st === 'gas-nobre' ? 'ok' : st === 'atomo' || st === 'ion' ? 'neutro' : 'aviso'}"></span><b>${form}</b><span>${esc(nome)}</span></button></li>`;
  }).join('');
  return `<section class="cm-p-sec"><h3 class="cm-p-sub">Na bancada</h3><ul class="cm-p-lista">${itens}</ul><p class="cm-p-nota">Clique numa estrutura para ver suas propriedades. Duplo clique num átomo seleciona a molécula inteira.</p></section>`;
}

/* ---------- experimento ---------- */
export function painelExperimento(exp, feitos) {
  const n = exp.passos.filter((_, i) => feitos.has(i)).length;
  const fim = n === exp.passos.length;
  return `<section class="cm-p-sec cm-p-exp" aria-label="Experimento">
    <header class="cm-p-cab cm-p-cab-mol"><div><p class="cm-p-kicker">Experimento guiado</p><h3>${exp.titulo}</h3></div><button type="button" class="cm-p-x" data-acao="fechar-exp" aria-label="Fechar o experimento">×</button></header>
    <p class="cm-p-nota">${exp.resumo}</p>
    <div class="cm-p-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${exp.passos.length}" aria-valuenow="${n}" aria-label="Passos concluídos"><span style="width:${n / exp.passos.length * 100}%"></span></div>
    <ol class="cm-p-check">${exp.passos.map((p, i) => `<li class="${feitos.has(i) ? 'is-feito' : ''}"><span aria-hidden="true">${feitos.has(i) ? '✓' : i + 1}</span><p>${p.texto}${feitos.has(i) ? '<span class="sr-only"> (concluído)</span>' : ''}</p></li>`).join('')}</ol>
    <details class="cm-p-det" open><summary>Para investigar</summary><ul>${exp.perguntas.map((q) => `<li>${q}</li>`).join('')}</ul></details>
    <details class="cm-p-det"><summary>Desafios</summary><ul>${exp.desafios.map((q) => `<li>${q}</li>`).join('')}</ul></details>
    ${fim ? `<div class="cm-p-concl"><b>Conclusão</b><p>${exp.conclusao}</p></div>` : '<p class="cm-p-nota">A conclusão aparece quando todos os passos estiverem feitos — mas investigue à vontade, na ordem que quiser.</p>'}
    <div class="cm-p-acoes">${btn('limpar', 'Limpar a bancada')}</div>
  </section>`;
}
