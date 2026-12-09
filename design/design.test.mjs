/* Diário dos BNs — testes do sistema de design (node --test design/design.test.mjs).
   Confere contraste WCAG de todos os pares de texto e fundo nos temas escuro, claro e alto contraste,
   e que componentes e referência só usam tokens. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..');
const ler = (rel) => readFileSync(path.join(RAIZ, rel), 'utf8');
const TOKENS = ler('design/tokens.css');

/* ---------- leitura dos blocos de tokens ---------- */
function bloco(seletorInicio) {
  const i = TOKENS.indexOf(seletorInicio);
  assert.ok(i >= 0, `bloco ${seletorInicio} não encontrado`);
  const abre = TOKENS.indexOf('{', i), fecha = TOKENS.indexOf('}', abre);
  const mapa = {};
  for (const m of TOKENS.slice(abre + 1, fecha).matchAll(/(--bn-[\w-]+)\s*:\s*([^;]+);/g)) mapa[m[1]] = m[2].trim();
  return mapa;
}
const ESCALAS = bloco(':root {');
const ESCURO = bloco(':root,\n[data-theme="dark"]');
const CLARO = bloco('[data-theme="light"] {');
const ALTO = bloco('body.a11y-high-contrast,');
const TEMAS = { escuro: ESCURO, claro: CLARO, 'alto contraste': ALTO };

/* ---------- cor ---------- */
function cor(valor) {
  let m = valor.match(/^#([0-9a-f]{6})$/i);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16) / 255, g: parseInt(m[1].slice(2, 4), 16) / 255, b: parseInt(m[1].slice(4, 6), 16) / 255, a: 1 };
  m = valor.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+))?\s*\)$/);
  if (m) return { r: +m[1] / 255, g: +m[2] / 255, b: +m[3] / 255, a: m[4] === undefined ? 1 : +m[4] };
  throw new Error(`cor não reconhecida: ${valor}`);
}
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
const sobre = (c, f) => ({ r: c.r * c.a + f.r * (1 - c.a), g: c.g * c.a + f.g * (1 - c.a), b: c.b * c.a + f.b * (1 - c.a), a: 1 });
const razao = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const FUNDOS = ['--bn-fundo', '--bn-fundo-2', '--bn-superficie', '--bn-superficie-2'];
function pior(t, frente, fundos = FUNDOS, camada = null) {
  let menor = Infinity, onde = '';
  for (const f of fundos) {
    const base = cor(t[f]);
    const atras = camada ? sobre(cor(t[camada]), base) : base;
    const r = razao(sobre(cor(t[frente]), atras), atras);
    if (r < menor) { menor = r; onde = camada ? `${camada} sobre ${f}` : f; }
  }
  return { r: menor, onde };
}

for (const [nome, t] of Object.entries(TEMAS)) {
  test(`${nome}: textos com 4,5:1 sobre todos os fundos`, () => {
    for (const frente of ['--bn-texto', '--bn-texto-2', '--bn-texto-3', '--bn-destaque', '--bn-fisica', '--bn-quimica', '--bn-sucesso', '--bn-aviso', '--bn-erro']) {
      const { r, onde } = pior(t, frente);
      assert.ok(r >= 4.5, `${frente} sobre ${onde}: ${r.toFixed(2)}:1`);
    }
  });
  test(`${nome}: cor de estado e de área legível sobre o próprio fundo`, () => {
    for (const k of ['destaque', 'fisica', 'quimica', 'sucesso', 'aviso', 'erro']) {
      for (const frente of [`--bn-${k}`, '--bn-texto']) {
        const { r, onde } = pior(t, frente, FUNDOS, `--bn-${k}-fundo`);
        assert.ok(r >= 4.5, `${frente} sobre ${onde}: ${r.toFixed(2)}:1`);
      }
    }
  });
  test(`${nome}: texto sobre preenchimentos`, () => {
    const pares = [['--bn-sobre-primario', '--bn-primario'], ['--bn-sobre-primario', '--bn-primario-forte'], ['--bn-sobre-destaque', '--bn-destaque'], ['--bn-fundo', '--bn-erro']];
    for (const [frente, fundo] of pares) {
      const r = razao(cor(t[frente]), cor(t[fundo]));
      assert.ok(r >= 4.5, `${frente} sobre ${fundo}: ${r.toFixed(2)}:1`);
    }
  });
  test(`${nome}: contorno de campo e foco com 3:1`, () => {
    for (const frente of ['--bn-borda-campo', '--bn-foco']) {
      const { r, onde } = pior(t, frente);
      assert.ok(r >= 3, `${frente} sobre ${onde}: ${r.toFixed(2)}:1`);
    }
  });
}

test('séries de gráfico no tema escuro passam 3:1 sobre a superfície', () => {
  for (let i = 1; i <= 5; i++) {
    const r = razao(cor(ESCURO[`--bn-serie-${i}`]), cor(ESCURO['--bn-superficie']));
    assert.ok(r >= 3, `série ${i}: ${r.toFixed(2)}:1`);
  }
});

test('os três temas definem os mesmos tokens de cor', () => {
  const nomes = (t) => Object.keys(t).filter((k) => !k.startsWith('--bn-serie')).sort();
  assert.deepEqual(nomes(CLARO), nomes(ESCURO));
  for (const k of nomes(ESCURO)) assert.ok(k in ALTO, `alto contraste sem ${k}`);
});

/* ---------- escalas ---------- */
test('quatro raios e nove tamanhos de fonte', () => {
  assert.deepEqual(Object.keys(ESCALAS).filter((k) => k.startsWith('--bn-raio-')).sort(), ['--bn-raio-1', '--bn-raio-2', '--bn-raio-3', '--bn-raio-pilula']);
  assert.equal(Object.keys(ESCALAS).filter((k) => k.startsWith('--bn-fs-')).length, 9);
  assert.equal(Object.keys(ESCALAS).filter((k) => k.startsWith('--bn-esp-')).length, 9);
});
test('nenhuma frase abaixo de 12 px', () => {
  for (const [k, v] of Object.entries(ESCALAS).filter(([k]) => k.startsWith('--bn-fs-'))) {
    const rem = Number((v.match(/^([\d.]+)rem$/) || v.match(/^clamp\(([\d.]+)rem/) || [])[1]);
    assert.ok(rem * 16 >= 12, `${k} = ${v}`);
  }
});
test('movimento: durações até 280 ms e zeradas com movimento reduzido', () => {
  for (const k of ['--bn-dur-rapida', '--bn-dur-media', '--bn-dur-lenta']) assert.ok(parseInt(ESCALAS[k], 10) <= 280, k);
  assert.match(TOKENS, /prefers-reduced-motion: reduce\)\s*\{\s*:root \{ --bn-dur-rapida: 0ms; --bn-dur-media: 0ms; --bn-dur-lenta: 0ms; \}/);
  assert.match(TOKENS, /body\.a11y-motion-reduced,\s*body\.a11y-motion-minimal \{ --bn-dur-rapida: 0ms;/);
});

/* ---------- componentes só com tokens ---------- */
for (const arq of ['design/componentes.css', 'sistema-de-design/referencia.css']) {
  const css = ler(arq).replace(/\/\*[\s\S]*?\*\//g, '');
  test(`${arq}: sem cor solta`, () => {
    const soltas = css.replace(/url\("data:[^"]*"\)/g, '').match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/gi) || [];
    assert.deepEqual(soltas, []);
  });
  test(`${arq}: tamanho de fonte, raio e sombra só por token`, () => {
    for (const m of css.matchAll(/(font-size|border-radius|box-shadow|font-family)\s*:\s*([^;}]+)/g)) {
      const v = m[2].trim();
      const ok = /^var\(--bn-[\w-]+\)$/.test(v) || v === 'inherit' || v === 'none' || v === '0' || v === '0.9em' || /^calc\(var\(--bn-/.test(v);
      assert.ok(ok, `${m[1]}: ${v}`);
    }
  });
  test(`${arq}: sem gradiente decorativo, desfoque ou animação infinita fora do indicador de espera`, () => {
    assert.equal((css.match(/backdrop-filter|filter:\s*blur/g) || []).length, 0);
    const gradientes = css.match(/(?:linear|radial|conic)-gradient\([^)]*/g) || [];
    for (const g of gradientes) assert.ok(/var\(--bn-grade|to right, transparent/.test(g), `gradiente: ${g}`);
    const infinitas = css.match(/animation:[^;]*infinite/g) || [];
    assert.ok(infinitas.every((a) => a.includes('bn-girar')), infinitas.join(' | '));
  });
}

test('a referência não é indexada e carrega os tokens', () => {
  const html = ler('sistema-de-design/index.html');
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /\/design\/tokens\.css\?v=/);
  assert.match(html, /\/design\/componentes\.css\?v=/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
});
