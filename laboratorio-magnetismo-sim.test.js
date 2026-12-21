import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (p) => readFile(new URL(p, import.meta.url), "utf8");
const [page, pageRoot, sim, advanced, advancedRoot, catalogUi] = await Promise.all([
  read("./laboratorio-magnetismo/index.html"), read("./laboratorio-magnetismo.html"), read("./laboratorio-magnetismo-sim.js"),
  read("./laboratorio-magnetismo-completo/index.html"), read("./laboratorio-magnetismo-completo.html"), read("./laboratorio-catalogo-ui.js").then(async (ui) => `${ui}\n${await read("./laboratorio-catalogo-comum.js")}`)
]);

test("a página de ímãs carrega o simulador novo nas duas cópias", () => {
  for (const html of [page, pageRoot]) {
    assert.match(html, /laboratorio-magnetismo-sim\.js\?v=ima-20261202-3/);
    assert.match(html, /laboratorio-simulador\.css\?v=ima-20261202-3/);
    for (const id of ["sim-canvas", "sim-play", "sim-reset", "sim-step", "sim-zoom-in", "sim-zoom-out", "sim-zoom-fit", "sim-fullscreen", "sim-settings-open", "sim-help-open", "sim-panel"]) assert.match(html, new RegExp(`id="${id}"`));
    assert.match(html, /href="\/laboratorio-magnetismo-completo\/"/);
  }
});

test("todos os seletores por ID usados pelo simulador existem na página", () => {
  const ids = [...sim.matchAll(/\$\("#([\w-]+)"\)/g)].map((m) => m[1]);
  assert.ok(ids.length > 10);
  for (const id of new Set(ids)) assert.match(page, new RegExp(`id="${id}"`), id);
});

test("o simulador usa a física das fontes cilíndricas e não valores fixos", () => {
  assert.match(sim, /from "\.\/laboratorio-magnetismo-fontes\.js\?v=ima-20261202-3"/);
  assert.match(sim, /forceTorqueOn/);
  assert.match(sim, /const VERSION = "ima-20261202-3"/);
});

test("a bancada avançada anterior continua disponível e sem indexação", () => {
  for (const html of [advanced, advancedRoot]) {
    assert.match(html, /laboratorio-magnetismo\.js\?v=/);
    assert.match(html, /name="robots" content="noindex"/);
    assert.match(html, /href="\/laboratorio-magnetismo\/"/);
  }
});

test("o catálogo agrupa por área e mantém os cartões com link", () => {
  assert.match(catalogUi, /lab-area-chips|#lab-area-chips/);
  assert.match(catalogUi, /<a class="lab-card" href=/);
});
