import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { CHEM_EXPERIMENTS, CHEM_AREAS, CHEM_LEVELS } from "./laboratorio-quimica-lista.js";
import { chemCardHtml } from "./laboratorio-quimica-catalogo.js";

const read = (p) => readFile(new URL(p, import.meta.url), "utf8");

test("a biblioteca de Química tem os experimentos pedidos (construção, geometria e polaridade num laboratório só), com assunto, nível e visualização", () => {
  const ids = CHEM_EXPERIMENTS.map((e) => e.id);
  for (const id of ["modelos-atomicos", "tabela-periodica", "ligacoes-quimicas", "separacao-misturas", "solucoes", "diluicao", "ph-indicadores", "reacoes-quimicas", "balanceamento", "estequiometria", "cinetica-quimica"]) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(!ids.includes("geometria-molecular"), "geometria e polaridade fazem parte do laboratório de construção molecular");
  for (const e of CHEM_EXPERIMENTS) {
    assert.ok(CHEM_AREAS.some((a) => a.key === e.area), e.id);
    assert.ok(CHEM_LEVELS.includes(e.level), e.id);
    assert.ok(e.mode && e.description && e.title);
  }
});

test("cartões sem bancada não viram links quebrados; com bancada pronta, abrem a página", async () => {
  for (const e of CHEM_EXPERIMENTS) {
    const html = chemCardHtml(e);
    if (!e.available) { assert.doesNotMatch(html, /<a /); assert.match(html, /Em preparação/); }
    else { assert.ok(html.includes(`href="${e.destination}"`), e.id); await access(new URL(`.${e.destination.replace(/[?#].*$/, '')}index.html`, import.meta.url)); }
  }
  assert.match(chemCardHtml({ ...CHEM_EXPERIMENTS[0], available: true }), /<a class="lab-card" href="\/laboratorio-quimica-modelos-atomicos\/"/);
});

test("cada cartão mostra a disponibilidade; o que o painel tira do ar sai da lista", () => {
  const tabela = CHEM_EXPERIMENTS.find((e) => e.id === "tabela-periodica"), pilhas = CHEM_EXPERIMENTS.find((e) => e.id === "pilhas");
  assert.match(chemCardHtml(tabela), /href="\/laboratorio-quimica-tabela-periodica\/"/);
  const aberto = chemCardHtml(pilhas);
  assert.match(aberto, /<a class="lab-card" href="\/laboratorio-quimica-pilhas\/"/);
  assert.match(aberto, /data-situacao="disponivel">Disponível</); assert.match(aberto, /Abrir laboratório/);
  assert.match(chemCardHtml(CHEM_EXPERIMENTS.find((e) => !e.available)), /data-situacao="preparacao">Em preparação</);
});

test("a lista pública é filtrada pelo estado do banco", async () => {
  const c = await read("./laboratorio-quimica-catalogo.js");
  assert.match(c, /const lista = \(\) => CHEM_EXPERIMENTS\.filter\(\(e\) => !fora\(e\)\);/);
  assert.match(c, /aoVoltarParaPagina\(sincronizar\)/);
});

test("as duas cópias da página carregam a biblioteca e os filtros", async () => {
  for (const p of ["./laboratorio-quimica/index.html", "./laboratorio-quimica.html"]) {
    const html = await read(p);
    assert.match(html, /laboratorio-quimica-catalogo\.js\?v=pub-20261230-1/);
    assert.match(html, /laboratorio-quimica\.css\?v=labs-20261220-1/);
    for (const id of ["lab-area-chips", "lab-search", "lab-level", "lab-mode", "lab-cards", "lab-empty", "lab-clear", "lab-stats", "lab-result-count"]) assert.match(html, new RegExp(`id="${id}"`), id);
    assert.match(html, /href="\/laboratorio\/"/);
  }
});
