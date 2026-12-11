/* Diário dos BNs — catálogo de corpos celestes e propriedades derivadas.

   Cada modelo do catálogo traz valores típicos com a fonte indicada. O estudante pode mudar massa, raio,
   temperatura e rotação; as grandezas derivadas são sempre recalculadas por relações físicas:
   - luminosidade L = 4πR²σT⁴ (Stefan–Boltzmann; estrela como corpo negro);
   - densidade média ρ = 3M/(4πR³); compacidade GM/(Rc²) (quão relativístico é o corpo);
   - anã branca: raio pela relação massa–raio de Nauenberg (ApJ 175, 417, 1972), ajuste à teoria de Chandrasekhar
     para μe = 2: R = R₀ √((M_Ch/M)^{2/3} − (M/M_Ch)^{2/3}), R₀ = 0,0112 R☉, M_Ch = 5,816/μe² M☉ ≈ 1,454 M☉;
   - estrela de nêutrons: raio entre 10 e 14 km; a massa máxima depende da equação de estado da matéria nuclear
     (não conhecida com exatidão); usamos 2,3 M☉ como teto, acima da maior massa medida (≈ 2,08 M☉, PSR J0740+6620,
     Fonseca et al. 2021);
   - buraco negro: o "raio" é o horizonte, calculado da massa (e do spin, em Kerr).
   Nebulosas, aglomerados e galáxias são CENÁRIO: aparecem na cena com informações, mas não entram na gravitação
   (suas escalas são milhões de vezes maiores que as de um sistema estelar). */

import { K } from './constantes.js';
import { raioSchwarzschild } from './schwarzschild.js';
import { horizontes, exigirChi } from './kerr.js';

const Ms = K.M_sol, Rs = K.R_sol, Mt = K.M_terra;
const Rt = 6.371e6; // raio médio da Terra

export const CATEGORIAS = Object.freeze({
  estrelas: 'Estrelas', compactos: 'Corpos compactos', planetas: 'Planetas', menores: 'Luas, asteroides e cometas', cenario: 'Cenário'
});

/* tipo: { nome, categoria, classe, m, R, T, rotacao (período, s), chi, fonte } */
export const CATALOGO = Object.freeze({
  'ana-vermelha': { nome: 'Anã vermelha', categoria: 'estrelas', classe: 'estrela', m: 0.12 * Ms, R: 0.15 * Rs, T: 3000, rotacao: 83 * K.dia, fonte: 'semelhante a Proxima Centauri (Boyajian et al. 2012; Suárez Mascareño et al. 2016)' },
  'ana-amarela': { nome: 'Anã amarela (tipo Sol)', categoria: 'estrelas', classe: 'estrela', m: Ms, R: Rs, T: K.T_sol, rotacao: 25.4 * K.dia, fonte: 'valores nominais do Sol, IAU 2015' },
  'estrela-azul': { nome: 'Estrela azul (tipo B)', categoria: 'estrelas', classe: 'estrela', m: 10 * Ms, R: 7 * Rs, T: 25000, rotacao: 4 * K.dia, fonte: 'semelhante a Spica A (Tkachenko et al. 2016)' },
  'gigante-vermelha': { nome: 'Gigante vermelha', categoria: 'estrelas', classe: 'estrela', m: 1.16 * Ms, R: 44 * Rs, T: 3900, rotacao: 520 * K.dia, fonte: 'semelhante a Aldebaran (Richichi & Roccatagliata 2005)' },
  'supergigante': { nome: 'Supergigante vermelha', categoria: 'estrelas', classe: 'estrela', m: 17 * Ms, R: 760 * Rs, T: 3600, rotacao: 36 * K.ano, fonte: 'semelhante a Betelgeuse (Joyce et al. 2020)' },
  'ana-branca': { nome: 'Anã branca', categoria: 'compactos', classe: 'ana-branca', m: 1.02 * Ms, R: null, T: 25000, rotacao: 0.6 * K.dia, fonte: 'semelhante a Sirius B (Bond et al. 2017); raio pela relação de Nauenberg' },
  'estrela-neutrons': { nome: 'Estrela de nêutrons', categoria: 'compactos', classe: 'estrela-neutrons', m: 1.4 * Ms, R: 12e3, T: 1e6, rotacao: 1, fonte: 'valores típicos (Lattimer 2012); temperatura de superfície ilustrativa' },
  'bn-schwarzschild': { nome: 'Buraco negro de Schwarzschild', categoria: 'compactos', classe: 'buraco-negro', m: 10 * Ms, chi: 0, fonte: 'massa estelar típica' },
  'bn-kerr': { nome: 'Buraco negro de Kerr', categoria: 'compactos', classe: 'buraco-negro', m: 10 * Ms, chi: 0.9, fonte: 'massa estelar típica; spin alto, comum em binárias de raios X' },
  'bn-supermassivo': { nome: 'Buraco negro supermassivo', categoria: 'compactos', classe: 'buraco-negro', m: 4.15e6 * Ms, chi: 0, fonte: 'Sagittarius A* (GRAVITY Collaboration 2019); spin não medido com segurança' },
  'planeta-rochoso': { nome: 'Planeta rochoso (tipo Terra)', categoria: 'planetas', classe: 'planeta', m: Mt, R: Rt, T: 288, rotacao: 86164, fonte: 'Terra (NASA Planetary Fact Sheet)' },
  'gigante-gasoso': { nome: 'Gigante gasoso (tipo Júpiter)', categoria: 'planetas', classe: 'planeta', m: 1.898e27, R: 6.9911e7, T: 165, rotacao: 35730, fonte: 'Júpiter (NASA Planetary Fact Sheet); T a 1 bar' },
  'gigante-gelo': { nome: 'Gigante de gelo (tipo Netuno)', categoria: 'planetas', classe: 'planeta', m: 1.024e26, R: 2.4622e7, T: 72, rotacao: 57996, fonte: 'Netuno (NASA Planetary Fact Sheet)' },
  'planeta-anao': { nome: 'Planeta anão (tipo Plutão)', categoria: 'planetas', classe: 'planeta', m: 1.303e22, R: 1.1883e6, T: 44, rotacao: 551856, fonte: 'Plutão (NASA, New Horizons)' },
  'exoplaneta': { nome: 'Exoplaneta (super-Terra)', categoria: 'planetas', classe: 'planeta', m: 5 * Mt, R: 1.7 * Rt, T: 300, rotacao: K.dia, fonte: 'exemplo típico de super-Terra; valores ilustrativos' },
  'planeta-hipotetico': { nome: 'Planeta hipotético', categoria: 'planetas', classe: 'planeta', m: Mt, R: Rt, T: 250, rotacao: K.dia, hipotetico: true, fonte: 'corpo inventado: escolha você as propriedades' },
  'lua': { nome: 'Lua', categoria: 'menores', classe: 'lua', m: 7.342e22, R: 1.7374e6, T: 250, rotacao: 27.32 * K.dia, fonte: 'Lua (NASA Moon Fact Sheet)' },
  'asteroide': { nome: 'Asteroide', categoria: 'menores', classe: 'asteroide', m: 2.59e20, R: 2.627e5, T: 200, rotacao: 19231, fonte: 'semelhante a Vesta (Russell et al. 2012)' },
  'cometa': { nome: 'Cometa', categoria: 'menores', classe: 'cometa', m: 2.2e14, R: 5.5e3, T: 200, rotacao: 2.2 * K.dia, fonte: 'núcleo semelhante ao do cometa Halley (ESA Giotto)' },
  'nebulosa': { nome: 'Nebulosa', categoria: 'cenario', classe: 'cenario', cenario: true, fonte: 'elemento de cenário' },
  'aglomerado': { nome: 'Aglomerado estelar', categoria: 'cenario', classe: 'cenario', cenario: true, fonte: 'elemento de cenário' },
  'galaxia': { nome: 'Galáxia', categoria: 'cenario', classe: 'cenario', cenario: true, fonte: 'elemento de cenário' }
});

export const M_CHANDRASEKHAR = 5.816 / 4 * Ms;
export const MASSA_MAXIMA_NEUTRONS = 2.3 * Ms;
const R0_NAUENBERG = 0.0112 * Rs;

/** Raio de uma anã branca de massa M (relação de Nauenberg). */
export function raioAnaBranca(M) {
  if (!(M > 0 && M < M_CHANDRASEKHAR)) throw new RangeError('Uma anã branca precisa ter massa positiva e abaixo do limite de Chandrasekhar (≈ 1,45 M☉).');
  const x = (M / M_CHANDRASEKHAR) ** (2 / 3);
  return R0_NAUENBERG * Math.sqrt(1 / x - x);
}

/** Cria um corpo a partir do tipo do catálogo, com alterações opcionais. Valida a combinação. */
export function criarCorpo(tipo, alteracoes = {}) {
  const base = CATALOGO[tipo];
  if (!base) throw new RangeError(`Tipo de corpo desconhecido: ${tipo}.`);
  const c = { tipo, ...base, ...alteracoes };
  if (c.cenario) return c;
  if (c.classe === 'ana-branca' && (c.R == null || alteracoes.m != null && alteracoes.R == null)) c.R = raioAnaBranca(c.m);
  if (c.classe === 'buraco-negro') { c.chi = c.chi ?? 0; exigirChi(c.chi); c.R = raioHorizonte(c); }
  const erros = validarCorpo(c).filter((a) => a.nivel === 'erro');
  if (erros.length) throw new RangeError(erros[0].texto);
  return c;
}

export function raioHorizonte(c) {
  return horizontes(c.chi ?? 0).externo * K.G * c.m / (K.c * K.c);
}

/** Avisos e erros físicos sobre uma combinação de propriedades. nivel: 'erro' (impossível) ou 'aviso'. */
export function validarCorpo(c) {
  const a = [];
  if (c.cenario) return a;
  if (!(Number.isFinite(c.m) && c.m > 0)) return [{ nivel: 'erro', texto: 'A massa precisa ser um número positivo.' }];
  if (c.classe !== 'buraco-negro') {
    if (!(Number.isFinite(c.R) && c.R > 0)) return [{ nivel: 'erro', texto: 'O raio precisa ser um número positivo.' }];
    if (c.R <= raioSchwarzschild(c.m)) a.push({ nivel: 'erro', texto: 'Com esse raio, o corpo estaria dentro do próprio raio de Schwarzschild: seria um buraco negro.' });
    else if (c.R < 9 / 8 * raioSchwarzschild(c.m)) a.push({ nivel: 'erro', texto: 'Nenhuma estrela estável pode ser tão compacta (limite de Buchdahl: R > 9/8 r_s).' });
  }
  if (c.classe === 'ana-branca' && c.m >= M_CHANDRASEKHAR) a.push({ nivel: 'erro', texto: 'Acima do limite de Chandrasekhar (≈ 1,45 M☉) a anã branca não se sustenta e colapsa.' });
  if (c.classe === 'estrela-neutrons') {
    if (c.m > MASSA_MAXIMA_NEUTRONS) a.push({ nivel: 'erro', texto: 'Acima de ≈ 2,3 M☉ uma estrela de nêutrons colapsaria em buraco negro (o limite exato depende da equação de estado).' });
    if (c.R < 10e3 || c.R > 14e3) a.push({ nivel: 'aviso', texto: 'Estrelas de nêutrons medidas têm raios entre cerca de 10 e 14 km.' });
  }
  if (c.classe === 'planeta' && c.m > 13 * 1.898e27) a.push({ nivel: 'aviso', texto: 'Acima de ~13 massas de Júpiter o corpo funde deutério: seria uma anã marrom, não um planeta.' });
  if (c.classe === 'estrela' && c.m < 0.075 * Ms) a.push({ nivel: 'aviso', texto: 'Abaixo de ~0,075 M☉ não há fusão de hidrogênio: seria uma anã marrom.' });
  return a;
}

/** Propriedades derivadas (SI) para o painel. */
export function propriedades(c) {
  if (c.cenario) return { cenario: true };
  const rs = raioSchwarzschild(c.m);
  const p = { massa: c.m, massaSolar: c.m / Ms, raio: c.R, raioSchwarzschild: rs, compacidade: K.G * c.m / (c.R * K.c * K.c) };
  if (c.classe !== 'buraco-negro') p.densidade = 3 * c.m / (4 * Math.PI * c.R ** 3);
  if (c.T) p.temperatura = c.T;
  if (['estrela', 'ana-branca', 'estrela-neutrons'].includes(c.classe)) {
    p.luminosidade = 4 * Math.PI * c.R ** 2 * K.sigma * c.T ** 4;
    p.luminosidadeSolar = p.luminosidade / K.L_sol;
  }
  if (c.classe === 'buraco-negro') {
    const h = horizontes(c.chi ?? 0), m = K.G * c.m / (K.c * K.c);
    p.chi = c.chi ?? 0; p.horizonteExterno = h.externo * m; p.horizonteInterno = h.interno * m;
  }
  if (c.rotacao) p.periodoRotacao = c.rotacao;
  return p;
}
