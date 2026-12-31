import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [app,migration,page,ui]=await Promise.all([
  readFile(new URL("./src-app.js",import.meta.url),"utf8"),
  readFile(new URL("./supabase/migrations/20261011031216_admin_only_animation_publication.sql",import.meta.url),"utf8"),
  readFile(new URL("./admin-laboratorios.html",import.meta.url),"utf8"),
  readFile(new URL("./laboratorio-catalogo-ui.js",import.meta.url),"utf8")
]);
const panel=app.slice(app.indexOf("async function loadAdminLaboratoryRecords"),app.indexOf("async function loadAdminTools"));
const {laboratoryPublicationRecords,registroFisicaPorEndereco}=await import("./laboratorio-publicacao.js");
const lista=await import("./laboratorio-lista.js");
const [gravar,estado]=await Promise.all(["./admin/publicar-laboratorio.js","./laboratorio-estado.js"].map((f)=>readFile(new URL(f,import.meta.url),"utf8")));
const {experiments}=await import("./laboratorio-catalogo.js");

test("painel possui rota estática protegida para administradores",()=>{
  assert.match(app,/'admin-laboratorios':'\/admin\/laboratorios'/);
  assert.match(app,/'\/admin\/laboratorios':'admin-laboratorios\.html'/);
  assert.match(app,/const protectedRoutes = \[[^\]]*'\/admin\/laboratorios'/);
  assert.match(app,/route==='\/admin\/laboratorios'\?'admin'/);
  assert.match(page,/src-app\.js\?v=pub-20261230-1/);
});

test("painel permite selecionar todos, resultados filtrados e seleção individual",()=>{
  assert.match(panel,/data-select-all/);
  assert.match(panel,/data-select-visible/);
  assert.match(panel,/data-admin-lab-select/);
  assert.match(panel,/selected\.clear\(\)/);
  assert.match(panel,/selected\.add\(slug\)/);
});

test("publicar e retirar do ar pede confirmação e grava o estado no Supabase",()=>{
  assert.match(panel,/window\.confirm\(/);
  assert.match(panel,/await gravarPublicacao\(supabase,slug,publish\)/);
  assert.match(gravar,/\.update\(\{ is_published: publicar \}\)\.eq\('slug', slug\)\.neq\('is_published', publicar\)\.select\(/);
  assert.match(gravar,/data\?\.length === 1 && data\[0\]\.is_published === publicar/,"sucesso só com a linha confirmada pelo banco");
  assert.match(panel,/messageIsError=/);
  assert.match(app,/retry-admin-labs/);
});

test("banco impede alteração direta por quem não é administrador",()=>{
  assert.match(migration,/before update of is_published on public\.animations/i);
  assert.match(migration,/new\.is_published is distinct from old\.is_published/i);
  assert.match(migration,/not public\.is_admin\(\)/i);
  assert.match(migration,/using errcode = '42501'/i);
  assert.match(migration,/security invoker/i);
});

test("todo laboratório de Física que o site abre tem um registro e obedece ao painel",()=>{
  const ids=new Set(laboratoryPublicationRecords.map((item)=>item.id));
  for(const item of experiments)if(!["mru","muv","optics-mirrors"].includes(item.id))assert.ok(ids.has(item.id),`sem registro: ${item.id}`);
  for(const id of ["lab-vectors","pendulum","lab-circuits","freefall","faraday-induction"])assert.ok(ids.has(id),id);
  assert.equal(new Set(laboratoryPublicationRecords.map((item)=>item.slug)).size,laboratoryPublicationRecords.length);
  for(const item of lista.allowedExperiments){
    assert.equal(lista.isPublishedCatalogExperiment(item,new Set()),false,`${item.id} aparece sem estar publicado`);
    assert.equal(lista.isPublishedCatalogExperiment(item,new Set(laboratoryPublicationRecords.map((x)=>x.slug))),true,item.id);
  }
  assert.match(panel,/\.insert\(seeds\)/);
  assert.match(panel,/data-admin-lab-action/);
});

test("o site público lê o estado sempre como visitante, nunca com a sessão de quem está na conta",async()=>{
  assert.match(estado,/is_published=eq\.true/);
  assert.match(estado,/Bearer \$\{cfg\.publishableKey\}/);
  assert.match(estado,/cache: 'no-store'/);
  for(const f of ["./laboratorio-catalogo-ui.js","./navegacao/navegacao.js","./lab-antigo/labs.js","./laboratorio-quimica-publicacao.js"]){
    const s=await readFile(new URL(f,import.meta.url),"utf8");
    assert.match(s,/lerPublicados/,f);
    assert.doesNotMatch(s,/from\(["']animations["']\)/,`${f} consulta com a sessão da pessoa`);
  }
});

test("cada página de Física passa pela entrada e encontra o seu registro",async()=>{
  const paginas={"movimento-retilineo":"lab-movimento-retilineo","relatividade-geral":"lab-relatividade-geral","queda-livre":"lab-queda-livre",faraday:"lab-inducao-faraday","lente-divergente":"lab-lente-divergente","optica-visao":"lab-optica-visao",magnetismo:"lab-imas-e-eletroimas","magnetismo-completo":"lab-imas-e-eletroimas",vetores:"lab-vetores","vetores-avancado":"lab-vetores"};
  for(const [p,slug] of Object.entries(paginas)){
    for(const c of [`/laboratorio-${p}/`,`/laboratorio-${p}`,`/laboratorio-${p}.html`,`/laboratorio-${p}/index.html`])assert.equal(registroFisicaPorEndereco(c)?.slug,slug,c);
    const html=await readFile(new URL(`./laboratorio-${p}/index.html`,import.meta.url),"utf8");
    const m=html.match(/src="\/laboratorio-fisica-acesso\.js\?v=pub-20261230-1" data-modulo="([^"]+)"/);assert.ok(m,p);
    assert.ok(!html.includes(`src="${m[1]}"`),`${p} ainda carrega o módulo direto`);
  }
  assert.equal(registroFisicaPorEndereco("/laboratorio-experimento/","?topico=spring").slug,"lab-massa-mola");
  assert.equal(registroFisicaPorEndereco("/laboratorio-experimento/","?topico=optics-concave-mirror").slug,"lab-espelho-concavo");
  assert.equal(registroFisicaPorEndereco("/laboratorio/"),null);
});
