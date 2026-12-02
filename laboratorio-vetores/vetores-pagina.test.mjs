import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (p) => readFile(new URL(p, import.meta.url), "utf8");
const [page, sim, advanced] = await Promise.all([read("./index.html"), read("./vetores-sim.js"), read("../laboratorio-vetores-avancado/index.html")]);

test("a página nova carrega o simulador com a versão de cache", () => {
  assert.match(page, /laboratorio-vetores\/vetores-sim\.js\?v=vetores-20261202-1/);
  assert.match(page, /laboratorio-vetores\/vetores-lab\.css\?v=vetores-20261202-1/);
  assert.match(sim, /const VERSION = "vetores-20261202-1"/);
  for (const tab of ["explorar", "operacoes", "escalar", "vetorial", "fisica", "desafios"]) assert.match(page, new RegExp(`data-scene="${tab}"`));
});

test("todos os IDs usados pelo simulador existem na página", () => {
  const ids = [...sim.matchAll(/\$\("#([\w-]+)"\)/g)].map((m) => m[1]);
  assert.ok(ids.length > 15);
  for (const id of new Set(ids)) if (id !== "sim-selected-title") assert.match(page, new RegExp(`id="${id}"`), id);
});

test("a matemática vem dos módulos testados", () => {
  assert.match(sim, /from "\.\/vector-core\.mjs\?v=vetores-20261202-1"/);
  assert.match(sim, /from "\.\/vetores-desafios\.mjs\?v=vetores-20261202-1"/);
});

test("a versão anterior continua disponível, sem indexação e com link de volta", () => {
  assert.match(advanced, /laboratorio-vetores\/vector-lab\.js\?v=/);
  assert.match(advanced, /name="robots" content="noindex"/);
  assert.match(advanced, /href="\/laboratorio-vetores\/"/);
  assert.match(page, /href="\/laboratorio-vetores-avancado\/"/);
});
