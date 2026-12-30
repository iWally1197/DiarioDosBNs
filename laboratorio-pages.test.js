import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { experiments } from "./laboratorio-catalogo.js";
import { experimentPageUrl } from "./laboratorio-catalogo-ui.js";

const [catalogHtml, detailHtml, catalogUiScript, detailScript, physicsScript, mruHtml, mruvHtml, movimentoHtml, catalogListScript, catalogCommonScript] = await Promise.all([
  readFile(new URL("./laboratorio.html", import.meta.url), "utf8"),
  readFile(new URL("./laboratorio-experimento.html", import.meta.url), "utf8"),
  readFile(new URL("./laboratorio-catalogo-ui.js", import.meta.url), "utf8"),
  readFile(new URL("./laboratorio-workspace.js", import.meta.url), "utf8"),
  readFile(new URL("./laboratorio.js", import.meta.url), "utf8"),
  readFile(new URL("./laboratorio-mru/index.html", import.meta.url), "utf8"),
  readFile(new URL("./laboratorio-mruv/index.html", import.meta.url), "utf8"),
  readFile(new URL("./laboratorio-movimento-retilineo/index.html", import.meta.url), "utf8"),
  readFile(new URL("./laboratorio-lista.js", import.meta.url), "utf8"),
  readFile(new URL("./laboratorio-catalogo-comum.js", import.meta.url), "utf8")
]);
// a lógica de links do catálogo fica na lista única (laboratorio-lista.js), usada também pela central 3D
// o cartão é o mesmo nas duas disciplinas (laboratorio-catalogo-comum.js)
const catalogScript = `${catalogUiScript}\n${catalogListScript}\n${catalogCommonScript}`;

test("catálogo lista links para páginas individuais e não hospeda animações", () => {
  assert.match(catalogHtml, /laboratorio-catalogo-ui\.js/);
  assert.doesNotMatch(catalogHtml, /workspace-canvas|projectile-canvas|pendulum-canvas/);
  assert.match(catalogScript, /\/laboratorio-movimento-retilineo\//);
  assert.match(catalogScript, /laboratorio-experimento\/\?topico=/);
  assert.match(catalogScript, /<a class="lab-card" href=/);
});

test("cada tópico do catálogo possui rota de página individual reconhecida pelo detalhe", () => {
  assert.equal(new Set(experiments.map((item) => item.id)).size, experiments.length);
  assert.match(detailHtml, /data-lab-experiment-page/);
  assert.match(detailScript, /new URLSearchParams\(location\.search\)\.get\("topico"\)/);
  assert.match(detailScript, /experimentById\.has\(topicId\)/);
  const urls = experiments.map((experiment) => experimentPageUrl(experiment.id));
  assert.equal(new Set(urls).size, experiments.length);
  const dedicatedRoutes = new Map([["movimento-retilineo", "/laboratorio-movimento-retilineo/"], ["relatividade-geral", "/laboratorio-relatividade-geral/"], ["mru", "/laboratorio-movimento-retilineo/?modo=mru"], ["muv", "/laboratorio-movimento-retilineo/?modo=mruv"], ["lab-magnetic-field", "/laboratorio-magnetismo/"], ["freefall", "/laboratorio-queda-livre/"], ["lens-diverging", "/laboratorio-lente-divergente/"], ["optica-visao", "/laboratorio-optica-visao/"], ["faraday-induction", "/laboratorio-faraday/"]]);
  experiments.forEach((experiment, index) => assert.equal(urls[index], dedicatedRoutes.get(experiment.id) || `/laboratorio-experimento/?topico=${encodeURIComponent(experiment.id)}`));
  // MRU e MRUV viraram um laboratório só; os endereços antigos redirecionam para ele no tipo certo
  assert.match(mruHtml, /http-equiv="refresh" content="0; url=\/laboratorio-movimento-retilineo\/\?modo=mru"/);
  assert.match(mruvHtml, /http-equiv="refresh" content="0; url=\/laboratorio-movimento-retilineo\/\?modo=mruv"/);
  assert.match(movimentoHtml, /<h1 class="mr-h1">Movimento retilíneo<\/h1>/);
  assert.ok(experiments.filter((x) => x.id === "mru" || x.id === "muv").every((x) => x.hiddenFromCatalog), "MRU e MRUV antigos fora do catálogo");
});

test("páginas individuais mostram as simulações legadas só quando o tópico corresponde", () => {
  assert.match(detailHtml, /data-lab-special="projectile"[^>]*hidden/);
  assert.match(detailHtml, /data-lab-special="pendulum"[^>]*hidden/);
  assert.match(physicsScript, /section\.hidden = section\.dataset\.labSpecial !== activeTopic/);
  assert.match(physicsScript, /if \(activeTopic === "projectile"\) drawProjectile\(\)/);
  assert.match(physicsScript, /if \(activeTopic === "pendulum"\) resetPendulum\(\)/);
});

test("a explicação do pêndulo identifica o integrador numérico realmente usado", () => {
  assert.match(detailHtml, /Velocity-Verlet/);
  assert.doesNotMatch(detailHtml, /Euler semi-implícito/);
});

