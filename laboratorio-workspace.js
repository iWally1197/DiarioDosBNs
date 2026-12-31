import { experiments, experimentById, initialParameters } from "./laboratorio-catalogo.js?v=rg-20261211-1";
import { durationFor, graphFor, sampleValues, stateAt } from "./laboratorio-advanced-core.js?v=movimento-20261210-1";
import { drawOpticalScene } from "./laboratorio-optica-render.js?v=infinite-world-optics-20261028-1";
import { opticalModelFor, opticalViewFor } from "./laboratorio-optica-core.js?v=mirror-optics-physics-20261023-5";
import { createCamera, panCameraBy, resetCamera, zoomCameraAtPoint } from "./laboratorio-camera.js?v=lab-camera-20261023-1";

const $ = (selector) => document.querySelector(selector);
const MIRROR_EXPERIMENTS = new Set(["optics-reflection", "optics-concave-mirror", "optics-concave-parabolic-mirror", "optics-convex-mirror"]);
const requestedId = new URLSearchParams(location.search).get("topico");
if ($("[data-lab-experiment-page]")) initializeExperimentPage(requestedId);
initializeSpecialExperimentFullscreen();
initializeCanvasViewControls();

function initializeCanvasViewControls() {
  const topicId = new URLSearchParams(location.search).get("topico") || "";
  document.querySelectorAll("#workspace-canvas, #projectile-canvas, #pendulum-canvas, #freefall-scene").forEach((canvas) => {
    const wrapper = canvas.parentElement;
    if (!wrapper || wrapper.dataset.viewControlsReady === "true") return;
    wrapper.dataset.viewControlsReady = "true";
    wrapper.style.position = wrapper.style.position || "relative";
    wrapper.style.backgroundImage = "linear-gradient(to right, rgba(164,188,220,.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(164,188,220,.14) 1px, transparent 1px)";
    wrapper.style.backgroundSize = "42px 42px";
    const camera = createCamera();
    const isOpticalScene = canvas.id === "workspace-canvas" && topicId.startsWith("optics-");
    const isPendulumScene = canvas.id === "pendulum-canvas";
    const controls = document.createElement("div");
    controls.className = "lab-view-controls-overlay";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Controles da perspectiva da animação");
    Object.assign(controls.style, { width: "min(760px, calc(100% - 20px))", flexWrap: "wrap", justifyContent: "flex-end" });
    const label = document.createElement("span");
    label.className = "lab-view-controls-label";
    label.textContent = "Perspectiva";
    const makeButton = (className, text, labelText) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = className;
      button.textContent = text;
      button.setAttribute("aria-label", labelText);
      return button;
    };
    const moveToggle = makeButton("lab-view-pan-toggle", "Mover", "Ativar ferramenta para mover a vista");
    if (!isOpticalScene) {
      canvas.classList.add("lab-view-pan-mode");
      moveToggle.setAttribute("aria-pressed", "true");
    } else moveToggle.setAttribute("aria-pressed", "false");
    const zoomOut = makeButton("lab-view-control-button", "−", "Afastar a perspectiva");
    const zoomValue = document.createElement("output");
    zoomValue.className = "lab-view-zoom";
    zoomValue.setAttribute("aria-live", "polite");
    const zoomIn = makeButton("lab-view-control-button", "+", "Aproximar a perspectiva");
    const center = makeButton("lab-view-reset", "Centralizar", "Centralizar o experimento");
    const fitAll = makeButton("lab-view-reset", "Enquadrar tudo", "Enquadrar todos os objetos e restaurar a perspectiva");
    const resetZoom = makeButton("lab-view-reset", "Restaurar zoom", "Restaurar apenas o zoom");
    controls.append(label, moveToggle, zoomOut, zoomValue, zoomIn, center, fitAll, resetZoom);
    const hint = document.createElement("span");
    hint.className = "lab-view-hint";
    hint.textContent = isOpticalScene
      ? "Arraste o espelho, a fonte ou o objeto. Para mover a vista, ative Mover, use o botão central ou segure Espaço; dois dedos deslocam e fazem pinça."
      : isPendulumScene
        ? "Arraste o pêndulo. Para mover a vista, ative Mover, use o botão central ou segure Espaço; dois dedos deslocam e fazem pinça."
        : "Arraste objetos com o botão esquerdo. Para mover a vista, ative Mover, use o botão central ou segure Espaço; no touchpad, use dois dedos.";
    wrapper.append(controls, hint);

    canvas.style.transformOrigin = "0 0";
    canvas.style.touchAction = "none";
    wrapper.style.touchAction = "none";
    const apply = () => {
      if (isOpticalScene) {
        canvas.style.removeProperty("transform");
        window.dispatchEvent(new CustomEvent("diario-optics-camera-change", {
          detail: { canvasId: canvas.id, x: camera.x, y: camera.y, zoom: camera.zoom }
        }));
      } else if (camera.zoom === 1 && camera.x === 0 && camera.y === 0) canvas.style.removeProperty("transform");
      else canvas.style.transform = `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.zoom})`;
      zoomValue.textContent = `${Math.round(camera.zoom * 100)}%`;
    };
    const wrapperPoint = (clientX, clientY) => {
      const rect = wrapper.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    };
    const canvasOrigin = () => {
      const wrapperRect = wrapper.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      const translateX = isOpticalScene ? 0 : camera.x;
      const translateY = isOpticalScene ? 0 : camera.y;
      return { x: canvasRect.left - wrapperRect.left - translateX, y: canvasRect.top - wrapperRect.top - translateY };
    };
    const zoomAt = (point, factor) => { zoomCameraAtPoint(camera, factor, point, canvasOrigin()); apply(); };
    const zoomAtCenter = (factor) => {
      const origin = canvasOrigin();
      zoomAt({ x: origin.x + canvas.clientWidth / 2, y: origin.y + canvas.clientHeight / 2 }, factor);
    };
    moveToggle.addEventListener("click", () => {
      const enabled = canvas.classList.toggle("lab-view-pan-mode");
      moveToggle.setAttribute("aria-pressed", String(enabled));
      moveToggle.setAttribute("aria-label", enabled ? "Desativar ferramenta para mover a vista" : "Ativar ferramenta para mover a vista");
    });
    zoomOut.addEventListener("click", () => zoomAtCenter(1 / 1.2));
    zoomIn.addEventListener("click", () => zoomAtCenter(1.2));
    center.addEventListener("click", () => { resetCamera(camera, { position: true, zoom: false }); apply(); });
    fitAll.addEventListener("click", () => { resetCamera(camera); apply(); });
    resetZoom.addEventListener("click", () => { resetCamera(camera, { position: false, zoom: true }); apply(); });

    canvas.addEventListener("wheel", (event) => {
      const point = wrapperPoint(event.clientX, event.clientY);
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? (wrapper.clientHeight || 600) : 1;
      const deltaX = Math.max(-240, Math.min(240, event.deltaX * unit));
      const deltaY = Math.max(-240, Math.min(240, event.deltaY * unit));
      event.preventDefault();
      if (event.shiftKey) { panCameraBy(camera, -deltaX, -deltaY); apply(); }
      else zoomAt(point, Math.exp(-deltaY * 0.002));
    }, { passive: false });

    let drag = null;
    let spacePressed = false;
    let pointerInside = false;
    const touchPoints = new Map();
    let touchGesture = null;
    wrapper.addEventListener("pointerenter", () => { pointerInside = true; });
    wrapper.addEventListener("pointerleave", () => { pointerInside = false; });
    document.addEventListener("keydown", (event) => {
      if (event.code !== "Space" || !pointerInside || event.repeat || event.target.closest?.("input,textarea,select,button,[contenteditable=true]")) return;
      spacePressed = true;
      event.preventDefault();
    });
    document.addEventListener("keyup", (event) => {
      if (event.code === "Space") spacePressed = false;
    });
    const capture = (event) => { try { wrapper.setPointerCapture(event.pointerId); } catch {} };
    const intercept = (event) => { event.preventDefault(); event.stopImmediatePropagation(); };
    const beginTouchGesture = () => {
      const points = [...touchPoints.entries()].slice(-2);
      if (points.length < 2) return;
      const [[firstId, first], [secondId, second]] = points;
      const centerPoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      touchGesture = {
        ids: [firstId, secondId],
        start: centerPoint,
        distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
        camera: { ...camera }
      };
      drag = null;
      canvas.classList.remove("is-view-dragging");
      canvas.classList.add("lab-view-multitouch");
      points.forEach(([id]) => { try { canvas.setPointerCapture(id); } catch {} });
    };
    wrapper.addEventListener("pointerdown", (event) => {
      if (controls.contains(event.target) || hint.contains(event.target)) return;
      if (event.pointerType === "touch") {
        touchPoints.set(event.pointerId, wrapperPoint(event.clientX, event.clientY));
        if (touchPoints.size >= 2) {
          beginTouchGesture();
          intercept(event);
          return;
        }
        if (isOpticalScene && !canvas.classList.contains("lab-view-pan-mode")) return;
      }
      const shouldPan = event.pointerType === "touch"
        ? (!isOpticalScene || canvas.classList.contains("lab-view-pan-mode"))
        : event.button === 1 || event.button === 2 || event.shiftKey || spacePressed
          || (event.button === 0 && (canvas.classList.contains("lab-view-pan-mode") || !isOpticalScene));
      if (!shouldPan) return;
      intercept(event);
      drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.classList.add("is-view-dragging");
      capture(event);
    }, true);
    wrapper.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" && touchPoints.has(event.pointerId)) {
        touchPoints.set(event.pointerId, wrapperPoint(event.clientX, event.clientY));
        if (touchGesture?.ids.includes(event.pointerId)) {
          const first = touchPoints.get(touchGesture.ids[0]);
          const second = touchPoints.get(touchGesture.ids[1]);
          if (first && second) {
            const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
            const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
            camera.x = touchGesture.camera.x;
            camera.y = touchGesture.camera.y;
            camera.zoom = touchGesture.camera.zoom;
            zoomCameraAtPoint(camera, distance / touchGesture.distance, touchGesture.start, canvasOrigin());
            panCameraBy(camera, midpoint.x - touchGesture.start.x, midpoint.y - touchGesture.start.y);
            apply();
            event.preventDefault();
            return;
          }
        }
      }
      if (!drag || event.pointerId !== drag.pointerId) return;
      panCameraBy(camera, event.clientX - drag.x, event.clientY - drag.y);
      drag.x = event.clientX;
      drag.y = event.clientY;
      apply();
    }, true);
    const finishGesture = (event) => {
      if (event.pointerType === "touch") {
        touchPoints.delete(event.pointerId);
        if (touchGesture?.ids.includes(event.pointerId)) {
          const remaining = [...touchPoints.entries()];
          if (remaining.length) {
            const [id, point] = remaining[0];
            touchGesture = null;
            drag = { pointerId: id, x: point.x + wrapper.getBoundingClientRect().left, y: point.y + wrapper.getBoundingClientRect().top };
          } else touchGesture = null;
        }
        if (touchPoints.size === 0) canvas.classList.remove("lab-view-multitouch");
      }
      if (drag?.pointerId === event.pointerId) {
        drag = null;
        canvas.classList.remove("is-view-dragging");
      }
    };
    wrapper.addEventListener("pointerup", finishGesture, true);
    wrapper.addEventListener("pointercancel", finishGesture, true);
    wrapper.addEventListener("lostpointercapture", finishGesture, true);
    wrapper.addEventListener("contextmenu", (event) => event.preventDefault());
    canvas.classList.add("lab-view-canvas");
    if (isOpticalScene) canvas.classList.add("lab-view-canvas--optics");
    if (isPendulumScene) canvas.classList.add("lab-view-canvas--pendulum");
    apply();
  });
}
function initializeSpecialExperimentFullscreen() {
  document.querySelectorAll("[data-lab-special]").forEach((section) => {
    const fullscreenButton = section.querySelector("[data-lab-special-fullscreen]");
    const controlsToggleButton = section.querySelector("[data-lab-special-controls]");
    const controlsSidebar = section.querySelector(".lab-controls");
    const graphCanvas = section.querySelector(".lab-chart-wrap canvas, .lab-graph-canvas-wrap canvas");
    const graphPanel = graphCanvas?.closest(".lab-workspace-panel");
    const graphHome = graphPanel?.parentElement;
    if (!fullscreenButton || !controlsToggleButton || !controlsSidebar || !graphPanel || !graphHome) return;

    const refreshCanvas = () => window.dispatchEvent(new Event("resize"));
    if (typeof ResizeObserver !== "undefined") {
      const specialResizeObserver = new ResizeObserver(refreshCanvas);
      [section, graphPanel, graphCanvas.parentElement, section.querySelector(".lab-canvas-wrap")].filter(Boolean).forEach((element) => specialResizeObserver.observe(element));
    }
    fullscreenButton.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement === section) await document.exitFullscreen();
        else await section.requestFullscreen({ navigationUI: "hide" });
      } catch {
        const status = section.querySelector(".lab-status");
        if (status) status.textContent = "Não foi possível abrir em tela cheia neste navegador. Verifique a permissão de tela cheia.";
      }
    });
    controlsToggleButton.addEventListener("click", () => {
      const open = controlsSidebar.classList.toggle("is-open");
      controlsToggleButton.setAttribute("aria-expanded", String(open));
      controlsToggleButton.textContent = open ? "Fechar menu" : "Gráficos e parâmetros";
      requestAnimationFrame(refreshCanvas);
    });
    document.addEventListener("fullscreenchange", () => {
      const isFullscreen = document.fullscreenElement === section;
      fullscreenButton.textContent = isFullscreen ? "Sair da tela cheia" : "Tela cheia";
      fullscreenButton.setAttribute("aria-label", isFullscreen ? "Sair da tela cheia" : "Abrir o experimento em tela cheia");
      if (isFullscreen) {
        if (graphPanel.parentElement !== controlsSidebar) controlsSidebar.insertBefore(graphPanel, controlsSidebar.children[1] || null);
        controlsSidebar.classList.remove("is-open");
        controlsToggleButton.hidden = false;
        controlsToggleButton.setAttribute("aria-expanded", "false");
        controlsToggleButton.textContent = "Gráficos e parâmetros";
      } else {
        if (graphPanel.parentElement !== graphHome) graphHome.append(graphPanel);
        controlsSidebar.classList.remove("is-open");
        controlsToggleButton.hidden = true;
        controlsToggleButton.setAttribute("aria-expanded", "false");
        controlsToggleButton.textContent = "Gráficos e parâmetros";
      }
      requestAnimationFrame(refreshCanvas);
    });
  });
}

function initializeExperimentPage(topicId) {
  const workspace = $("#lab-workspace");
  const canvas = $("#workspace-canvas");
  const graphCanvas = $("#workspace-graph");
  const graphPanel = graphCanvas?.closest(".lab-workspace-panel");
  const animationPanels = graphPanel?.parentElement;
  const fullscreenButton = $("#workspace-fullscreen");
  const controlsToggleButton = $("#workspace-controls-toggle");
  const mirrorModeToggleButton = $("#mirror-mode-toggle");
  const mirrorModeSelector = $("#mirror-mode-selector");
  const controlsSidebar = $("#workspace-controls-sidebar");
  const sceneContext = canvas.getContext("2d");
  const graphContext = graphCanvas.getContext("2d");
  const state = { id: null, mode: "human", parameters: {}, time: 0, running: false, lastFrame: 0, frame: 0, records: [], graph: null, plot: null, opticalBounds: null, opticalCamera: { x: 0, y: 0, zoom: 1 } };
  const panelPlayButton = $("#workspace-panel-play");
  const syncPanelPlay = () => { if (panelPlayButton) { const play = $("#workspace-play"); panelPlayButton.textContent = play?.textContent || (state.running ? "Pausar" : "Continuar"); panelPlayButton.setAttribute("aria-pressed", String(state.running)); panelPlayButton.disabled = Boolean(play?.disabled); } };
  panelPlayButton?.addEventListener("click", () => { $("#workspace-play")?.click(); syncPanelPlay(); });
  const palette = () => {
    const css = getComputedStyle(document.documentElement);
    const read = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
    return { bg: read("--surface-2", "#131f32"), surface: read("--surface", "#101a2c"), text: read("--text", "#f4f5f8"), muted: read("--muted", "#9aa6b9"), subtle: read("--subtle", "#6b7890"), gold: read("--gold", "#d6b87a"), blue: read("--blue", "#79a8ff"), line: read("--line", "rgba(206,218,240,.18)") };
  };
  const fmt = (value, digits = 2) => {
    if (value === null || value === undefined) return "—";
    if (typeof value === "string") return value;
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return numeric === Infinity ? "∞" : numeric === -Infinity ? "−∞" : "—";
    return numeric.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits });
  };
  const currentTimeUnit = () => state.id?.startsWith("optics-") ? "ns" : experimentById.get(state.id)?.timeUnit || "s";
  function mirrorSceneCaption() {
    if (state.id === "optics-concave-mirror") {
      const model = state.parameters.concaveModel === "exact" ? "exato" : "paraxial";
      const base = state.mode === "parallel"
        ? "Feixe colimado na calota esférica: "
        : state.mode === "lantern"
          ? "Cone da lanterna refletido na calota esférica: "
          : "Objeto e imagem no espelho côncavo esférico: ";
      const method = model === "exact"
        ? "interseção com a esfera e reflexão pela normal local; a abertura revela a aberração esférica."
        : "aproximação paraxial próxima do eixo; os raios selecionados representam o limite de pequenos ângulos.";
      return base + method + " A óptica geométrica não mostra difração nem interferência.";
    }
    if (state.id === "optics-concave-parabolic-mirror") {
      const modeLabel = state.mode === "human" ? "Objeto e imagem na parábola" : state.mode === "parallel" ? "Feixe paralelo na parábola" : "Cone da lanterna na parábola";
      return modeLabel + ": cada raio intersecta x=−y²/(4f) e reflete pela normal local; raios paralelos ao eixo convergem no foco. A óptica geométrica não mostra difração nem interferência.";
    }
    if (state.mode === "parallel") {
      return "Raios colimados chegam paralelos à superfície e são refletidos pela normal local. O gráfico e as medidas acompanham o mesmo modelo.";
    }
    if (state.mode === "lantern") {
      return "A fonte luminosa é calculada separadamente do corpo: os raios saem da lanterna e são refletidos pela normal local. Ajuste abertura, emissão e velocidade visual no menu.";
    }
    return "Arraste o corpo humano para alterar sua distância. A imagem é calculada pelas equações paraxiais do espelho; as medidas e linhas de referência podem ser ocultadas no menu de parâmetros.";
  }
  function selectExperiment(id) {
    const experiment = experimentById.get(id);
    if (!experiment) return;
    stop();
    state.id = id;
    state.opticalBounds = null;
    state.mode = MIRROR_EXPERIMENTS.has(id) ? (id === "optics-concave-mirror" || id === "optics-concave-parabolic-mirror" ? "parallel" : "lantern") : "human";
    state.time = 0;
    state.records = [];
    state.parameters = initialParameters(experiment);
    const isMirror = MIRROR_EXPERIMENTS.has(id);
    if (isMirror) {
      Object.assign(state.parameters, {
        experimentMode: "lantern", showImage: true, showReferences: true, showMeasures: true,
        showRays: true, showNormal: true, showAngles: true, showTrails: true, showParticles: true, showLanternImage: true,
        showGrid: true, showLabels: true, highContrast: false, reducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false, didacticMode: "intermediate", compareMirrors: false,
        concaveModel: "exact", particleCount: 8, lightMode: state.mode,
        beamMode: state.mode === "parallel" ? "parallel" : "divergent", flashlightAngle: 0, flashlightHeight: 0.6, beamOpening: 20, emissionRate: 0.65, visualSpeed: 1, beamIntensity: 0.8
      });
      if (id === "optics-reflection") Object.assign(state.parameters, { objectDistance: 1.2, objectHeight: 1.7 });
      else state.parameters.objectHeight = 1.7;
      if (id === "optics-concave-parabolic-mirror") state.parameters.focalLength = Number(state.parameters.radius ?? 2) / 2;
    }
    mirrorModeSelector.hidden = true;
    mirrorModeToggleButton.hidden = !isMirror;
    mirrorModeToggleButton.setAttribute("aria-expanded", "false");
    syncMirrorModeButtons();
    $("#workspace-reset").textContent = isMirror ? "Restaurar valores" : "Reiniciar";
    $("#lab-topic-not-found").hidden = true;
    $("#lab-topic-kicker").textContent = `${experiments.findIndex((item) => item.id === id) + 1} · ${experiment.category.toLocaleUpperCase("pt-BR")}`;
    $("#lab-topic-name").textContent = experiment.title;
    $("#lab-topic-description").textContent = experiment.description;
    // a migalha gerada pela navegação não tem mais #lab-topic-crumb: atualiza o item atual, se existir
    const crumb = $("#lab-topic-crumb") || document.querySelector(".nav2-migalhas [aria-current=\"page\"]");
    if (crumb) crumb.textContent = experiment.title;
    document.title = `${experiment.title} — Laboratório Virtual de Física`;
    document.querySelectorAll("[data-lab-special]").forEach((section) => { section.hidden = section.dataset.labSpecial !== id; });
    if (experiment.anchor) {
      workspace.hidden = true;
      const special = document.querySelector(`[data-lab-special="${id}"]`);
      special?.scrollIntoView({ behavior: "auto", block: "start" });
      special?.focus({ preventScroll: true });
      return;
    }
    workspace.hidden = false;
    fullscreenButton.hidden = false;
    controlsToggleButton.hidden = true;
    controlsSidebar.classList.remove("is-open");
    controlsToggleButton.setAttribute("aria-expanded", "false");
    controlsToggleButton.textContent = "Gráficos e parâmetros";
    $("#workspace-title").textContent = experiment.title;
    $("#workspace-description").textContent = experiment.description;
    const sceneCaptions = {
      mru: "O trilho e a régua ficam fixos. O é a origem do referencial; o carrinho avança com velocidade constante e sua posição é medida em relação à pista.",
      muv: "A pista, a origem O e a escala permanecem fixas durante toda a reprodução. Assim você vê o carrinho ganhar ou perder velocidade no mesmo referencial enquanto x(t) e v(t) mudam.",
      newton: "O carrinho está em uma pista fixa. As setas mostram as forças e o movimento é calculado em relação à origem O; se o atrito estático equilibrar a força, ele permanece em repouso.",
      energy: "Um carrinho desce a rampa ideal. A coordenada s parte da origem O no alto; altura, velocidade e energias vêm do mesmo movimento.",
      collision: "Os dois carrinhos percorrem uma pista e uma régua fixas. As posições e velocidades antes e depois do contato usam esse mesmo referencial.",
      spring: "Um carrinho oscila preso à mola. O é o ponto de equilíbrio fixo; x indica o deslocamento do carrinho em relação a essa origem.",
      wave: "A corda e o eixo x formam o referencial fixo: os pontos materiais da corda oscilam verticalmente enquanto o padrão da onda se desloca para +x.",
      "optics-reflection": "Espelho, normal e feixe são calculados pela geometria do raio. Arraste o centro para reposicionar o espelho, uma extremidade para girá-lo ou use os controles para mover o ponto de incidência.",
      "optics-refraction": "A direção do raio atravessando a interface é calculada pela lei de Snell. Se o ângulo crítico for ultrapassado, o modelo mostra reflexão interna total.",
      "optics-concave-mirror": "A calota é esférica. Compare a aproximação paraxial com a interseção exata dos raios na esfera e a lei vetorial da reflexão.",
      "optics-concave-parabolic-mirror": "A superfície é parabólica; cada raio é refletido pela normal local e o feixe paralelo converge no foco da parábola.",
      "optics-convex-mirror": "O espelho convexo espalha os raios; seus prolongamentos tracejados localizam a imagem virtual. A posição calculada usa a aproximação paraxial.",
      "lens-diverging": "A distância focal é negativa; os raios emergem divergentes e seus prolongamentos localizam uma imagem virtual, direita e menor. O modelo usa a equação das lentes delgadas na aproximação paraxial."
    };
    $("#workspace-scene-caption").textContent = MIRROR_EXPERIMENTS.has(state.id) ? mirrorSceneCaption() : (sceneCaptions[state.id] || "A cena, a animação e o gráfico representam o mesmo modelo físico e compartilham seus parâmetros.");
    canvas.setAttribute("aria-label", `${experiment.title}. ${MIRROR_EXPERIMENTS.has(state.id) ? mirrorSceneCaption() : sceneCaptions[state.id] || "Animação física interativa."}`);
    canvas.style.cursor = state.id === "optics-reflection" ? "grab" : "default";
    $("#workspace-mode").textContent = experiment.mode;
    $("#workspace-equation").textContent = experiment.equation;
    $("#workspace-method").textContent = state.id === "optics-concave-mirror"
      ? (state.parameters.concaveModel === "exact"
        ? "Interseção raio–esfera e reflexão vetorial na normal local; foco mostrado como melhor ajuste do feixe."
        : "Equação de conjugação do espelho esférico na aproximação paraxial; válida para pequenos ângulos e raios próximos ao eixo.")
      : state.id === "optics-concave-parabolic-mirror"
        ? "Interseção com a parábola x=−y²/(4f) e reflexão vetorial pela normal local; para objeto finito, a posição de imagem é a previsão paraxial."
        : `Modelo analítico · unidades SI · ${experiment.assumptions}`;
    $("#workspace-question").textContent = experiment.question;
    $("#workspace-independent").textContent = experiment.independent;
    $("#workspace-dependent").textContent = experiment.dependent;
    $("#workspace-controlled").textContent = experiment.controlled;
    $("#workspace-assumptions").textContent = experiment.assumptions;
    $("#workspace-hypothesis").value = "";
    $("#workspace-chart").innerHTML = (experiment.charts || []).map((chart) => `<option value="${chart.id}">${chart.label}</option>`).join("");
    buildControls({ ...experiment, controls: controlsForExperiment(experiment) });
    syncMirrorModeButtons();
    syncProbeRange();
    updateTimeControls();
    updateRecords();
    $("#workspace-step").textContent = `Avançar ${fmt(durationFor(state.id, state.parameters) / 20, 2)} ${currentTimeUnit()}`;
    $("#workspace-status").textContent = "Pronto. Inicie, avance em passos ou selecione um ponto do gráfico.";
    render();
    workspace.scrollIntoView({ behavior: "auto", block: "start" });
    workspace.setAttribute("tabindex", "-1");
    workspace.focus({ preventScroll: true });
  }

  function opticsControlLevel(id) {
    if (["flashlightAngle", "beamOpening", "particleCount", "visualSpeed", "beamIntensity", "wavelengthNm"].includes(id)) return "advanced";
    if (id === "beamWidth") return "intermediate";
    if (["apertureRatio", "mirrorTilt", "mirrorX", "mirrorY", "incidenceAngle", "showAngles", "showNormal", "showTrails", "showParticles", "showMeasures", "showReferences"].includes(id)) return "intermediate";
    return "basic";
  }

  function buildControls(experiment) {
    const container = $("#workspace-controls");
    container.innerHTML = (experiment.controls || []).map((control) => `<label class="lab-dynamic-control" data-control-id="${control.id}" data-optics-level="${opticsControlLevel(control.id)}" for="control-${control.id}"><span class="lab-control-header"><span>${control.label}</span><output id="control-out-${control.id}"></output></span><span class="lab-control-row"><input id="control-${control.id}" type="range" min="${control.min}" max="${control.max}" step="${control.step}" value="${control.value}" aria-label="${control.label}"><input id="control-number-${control.id}" type="number" min="${control.min}" max="${control.max}" step="${control.step}" value="${control.value}" aria-label="${control.label} em ${control.unit}"></span><span class="lab-control-unit">Unidade: ${control.unit}</span></label>`).join("");
    for (const control of experiment.controls || []) {
      const range = $(`#control-${control.id}`);
      const numeric = $(`#control-number-${control.id}`);
      const output = $(`#control-out-${control.id}`);
      const currentValue = state.parameters[control.id] ?? control.value;
      if (output) output.textContent = `${formatControlValue(currentValue, control.step)} ${control.unit}`;
      if (range) range.value = String(currentValue);
      if (numeric) numeric.value = String(currentValue);
      range.addEventListener("input", () => setParameter(control, range.value));
      numeric.addEventListener("change", () => {
        const value = Number(numeric.value);
        if (!Number.isFinite(value)) { numeric.value = state.parameters[control.id]; return; }
        setParameter(control, Math.max(control.min, Math.min(control.max, value)));
      });
    }
  }

  function formatControlValue(value, step) {
    const decimals = Math.min(4, String(step ?? "").split(".")[1]?.length || 0);
    return Number(value).toLocaleString("pt-BR", { maximumFractionDigits: decimals });
  }

  function controlsForExperiment(experiment) {
    if (!MIRROR_EXPERIMENTS.has(experiment.id)) return experiment.controls || [];
    const defaults = experiment.controls || [];
    const plane = experiment.id === "optics-reflection";
    const parabolic = experiment.id === "optics-concave-parabolic-mirror";
    const bodyControls = [
      { id: "objectDistance", label: "Distância do corpo ao espelho", unit: "m", min: 0.4, max: 2.5, step: 0.05, value: 1.2 },
      { id: "objectHeight", label: "Altura do corpo", unit: "m", min: 0.5, max: 2.2, step: 0.05, value: 1.7 }
    ];
    const sourceControls = [
      { id: "flashlightAngle", label: "Orientação da lanterna", unit: "°", min: -50, max: 50, step: 1, value: 0 },
      { id: "beamOpening", label: "Abertura do feixe", unit: "°", min: 2, max: 50, step: 1, value: 20 },
      { id: "beamWidth", label: "Largura do feixe colimado", unit: "m", min: 0.1, max: 2.4, step: 0.05, value: 0.8 },
      { id: "particleCount", label: "Quantidade de pontos luminosos por raio", unit: "pontos", min: 1, max: 24, step: 1, value: 8 },
      { id: "visualSpeed", label: "Velocidade visual (didática)", unit: "× base visual", min: 0.25, max: 2, step: 0.25, value: 1 },
      { id: "beamIntensity", label: "Intensidade visual do feixe", unit: "0–1", min: 0.1, max: 1, step: 0.05, value: 0.8 }
    ];
    let controls;
    if (state.mode === "human") {
      if (plane) controls = [...bodyControls, ...defaults.filter((item) => ["mirrorTilt", "mirrorX", "mirrorY"].includes(item.id))];
      else if (parabolic) controls = [
        { id: "focalLength", label: "Distância focal f", unit: "m", min: 0.4, max: 2, step: 0.05, value: 1 },
        ...defaults.filter((item) => ["apertureRatio", "objectDistance", "objectHeight"].includes(item.id))
      ];
      else controls = defaults.filter((item) => ["radius", "apertureRatio", "objectDistance", "objectHeight"].includes(item.id)).map((item) =>
        item.id === "radius" && experiment.id === "optics-convex-mirror" ? { ...item, label: "Módulo do raio geométrico |R|" } : item
      );
    } else if (plane) {
      const ids = ["incidenceAngle", "sourceDistance", "mirrorTilt", "mirrorX", "mirrorY", "wavelengthNm", "impactOffset"];
      controls = [
        ...defaults.filter((item) => ids.includes(item.id)).map((item) => item.id === "sourceDistance" ? { ...item, label: "Distância da lanterna ao espelho" } : item),
        ...sourceControls
      ];
    } else {
      const geometryControls = parabolic
        ? [
            { id: "focalLength", label: "Distância focal f", unit: "m", min: 0.4, max: 2, step: 0.05, value: 1 },
            ...defaults.filter((item) => ["apertureRatio", "objectDistance"].includes(item.id))
          ]
        : defaults.filter((item) => ["radius", "apertureRatio", "objectDistance", "wavelengthNm"].includes(item.id));
      controls = [
        ...geometryControls.map((item) => ({ ...item, label: item.id === "objectDistance" ? "Distância da lanterna ao espelho" : item.label })),
        { id: "flashlightHeight", label: "Altura da lanterna", unit: "m", min: 0, max: 2.2, step: 0.05, value: 0.6 },
        ...sourceControls
      ];
    }
    return controls.map((item) => ({ ...item, value: state.parameters[item.id] ?? item.value }));
  }

  function syncMirrorModeButtons() {
    document.querySelectorAll("[data-mirror-mode]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.mirrorMode === state.mode));
    });
    const isMirror = MIRROR_EXPERIMENTS.has(state.id);
    const isConcave = state.id === "optics-concave-mirror";
    const isParabolic = state.id === "optics-concave-parabolic-mirror";
    const currentMode = state.mode === "human" ? "Corpo humano" : state.mode === "parallel" ? "Lançamento paralelo" : "Lançamento de lanterna";
    if (mirrorModeToggleButton) {
      mirrorModeToggleButton.textContent = state.mode === "human" ? "Modo: Corpo humano" : "Luz: " + (state.mode === "parallel" ? "Paralela" : "Lanterna");
      mirrorModeToggleButton.setAttribute("aria-label", (mirrorModeSelector.hidden ? "Mostrar" : "Ocultar") + " opções de lançamento. Atual: " + currentMode + ".");
    }
    $("#mirror-human-options").hidden = !isMirror || state.mode !== "human";
    $("#mirror-lantern-options").hidden = !isMirror || state.mode === "human";
    $("#mirror-concave-model-options").hidden = !isConcave;
    $("#mirror-visual-options").hidden = !isMirror;
    $("#mirror-keyboard-hint").hidden = !isMirror;
    const didacticSelector = $("#mirror-didactic-mode");
    const didacticMode = ["basic", "intermediate", "advanced"].includes(state.parameters.didacticMode) ? state.parameters.didacticMode : "intermediate";
    if (didacticSelector) { didacticSelector.closest("label").hidden = !isMirror; didacticSelector.value = didacticMode; }
    const didacticRank = { basic: 0, intermediate: 1, advanced: 2 };
    const comparisonEligible = isConcave || isParabolic;
    if (!comparisonEligible || didacticMode === "basic") state.parameters.compareMirrors = false;
    document.querySelectorAll("[data-optics-level]").forEach((element) => {
      const required = element.dataset.opticsLevel || "basic";
      const unavailableComparison = element.hasAttribute("data-mirror-comparison-only") && !comparisonEligible;
      /* o nível didático é só dos espelhos: nos demais experimentos os parâmetros (massa, tensão, foco…) ficam sempre à mão */
      const mirrorOnly = !element.classList.contains("lab-dynamic-control");
      element.hidden = !isMirror ? mirrorOnly : didacticRank[required] > didacticRank[didacticMode] || unavailableComparison;
    });
    const comparisonToggle = $("#mirror-comparison-toggle");
    if (comparisonToggle) comparisonToggle.checked = state.parameters.compareMirrors === true;
    const comparisonLabel = $("#mirror-comparison-label");
    if (comparisonLabel) comparisonLabel.hidden = !comparisonEligible || didacticMode === "basic";
    const comparisonPanel = $("#mirror-comparison");
    if (comparisonPanel) comparisonPanel.hidden = !comparisonEligible || state.parameters.compareMirrors !== true;
    const primaryScenePanel = $("#workspace-scene-panel");
    if (primaryScenePanel) primaryScenePanel.hidden = comparisonEligible && state.parameters.compareMirrors === true;
    const modelSelector = $("#mirror-concave-model");
    if (modelSelector) modelSelector.value = state.parameters.concaveModel === "exact" ? "exact" : "paraxial";
    const modelLabel = state.parameters.concaveModel === "exact" ? "traçado geométrico exato" : "aproximação paraxial";
    const beamModel = state.parameters.beamMode || "divergent";
    const beamDescription = beamModel === "parallel"
      ? "Raios paralelos chegam ao espelho e refletem pela normal local."
      : beamModel === "focus"
        ? "A fonte está no foco; os raios refletidos saem paralelos ao eixo."
        : beamModel === "single"
          ? "Um raio luminoso individual é traçado pela interseção real e reflexão na normal local."
          : "Ajuste o cone divergente da lanterna e acompanhe as reflexões calculadas.";
    $("#mirror-mode-description").textContent = isConcave
      ? currentMode + " · " + modelLabel + ". " + beamDescription + " A esfera é a mesma nos dois modelos; muda o cálculo das trajetórias."
      : isParabolic
        ? currentMode + " · parábola côncava; " + beamDescription
        : state.mode === "parallel"
          ? beamDescription
          : state.mode === "lantern"
            ? beamDescription
            : "Posicione o corpo e compare a altura e a distância da imagem calculada.";
    const lanternCardDescription = document.querySelector('[data-mirror-mode="lantern"] small');
    if (lanternCardDescription) lanternCardDescription.textContent = isConcave
      ? "Escolha o modelo paraxial ou o traçado por reflexão na esfera."
      : "Feixe divergente emitido pela lanterna; ajuste a abertura e a direção.";
    const bindings = {
      "mirror-show-image": "showImage", "mirror-show-reference": "showReferences", "mirror-show-measures": "showMeasures",
      "mirror-show-lantern-image": "showLanternImage", "mirror-show-rays": "showRays", "mirror-show-normal": "showNormal", "mirror-show-angles": "showAngles",
      "mirror-show-trails": "showTrails", "mirror-show-particles": "showParticles",
      "mirror-show-grid": "showGrid", "mirror-show-labels": "showLabels", "mirror-high-contrast": "highContrast", "mirror-reduced-motion": "reducedMotion"
    };
    for (const [elementId, key] of Object.entries(bindings)) {
      const input = document.getElementById(elementId);
      if (input && state.parameters[key] !== undefined) input.checked = state.parameters[key] !== false;
    }
    const imageChartOption = $("#workspace-chart")?.querySelector('option[value="image"]');
    if (imageChartOption) imageChartOption.textContent = state.mode === "human"
      ? "Distância da imagem × objeto"
      : "Distância do foco × fonte";
    const beamMode = $("#mirror-beam-mode");
    const beamModeLabel = beamMode?.closest("label");
    if (beamModeLabel) beamModeLabel.hidden = !isMirror || state.mode === "human";
    if (beamMode) {
      const focusOption = beamMode.querySelector('option[value="focus"]');
      if (focusOption) {
        focusOption.disabled = !(isConcave || isParabolic);
        focusOption.hidden = !(isConcave || isParabolic);
      }
      if (state.parameters.beamMode === "focus" && !(isConcave || isParabolic)) state.parameters.beamMode = "divergent";
      beamMode.value = state.parameters.beamMode || "divergent";
    }
    const beamWidthLabel = $("#control-beamWidth")?.closest("label");
    if (beamWidthLabel) beamWidthLabel.hidden = !isMirror || state.mode === "human" || state.parameters.beamMode !== "parallel" || didacticRank[didacticMode] < didacticRank.intermediate;
  }
  function setMirrorMode(mode) {
    if (!MIRROR_EXPERIMENTS.has(state.id) || !["human", "parallel", "lantern"].includes(mode)) return;
    state.mode = mode;
    state.opticalBounds = null;
    mirrorModeSelector.hidden = true;
    mirrorModeToggleButton?.setAttribute("aria-expanded", "false");
    state.parameters.experimentMode = mode === "human" ? "human" : "lantern";
    state.parameters.lightMode = mode;
    if (mode === "parallel") state.parameters.beamMode = "parallel";
    if (mode === "lantern") {
      state.parameters.beamMode = "divergent";
    }
    $("#workspace-scene-caption").textContent = mirrorSceneCaption();
    const experiment = experimentById.get(state.id);
    canvas.setAttribute("aria-label", experiment.title + ". " + mirrorSceneCaption());
    syncMirrorModeButtons();
    buildControls({ ...experiment, controls: controlsForExperiment(experiment) });
    syncMirrorModeButtons();
    updateTimeControls();
    try { render(); } catch (error) { showError(error); }
    $("#workspace-status").textContent = state.id === "optics-concave-mirror"
      ? (state.parameters.concaveModel === "exact"
        ? "Traçado exato ativo: os raios intersectam a superfície esférica e refletem pela normal local. O menor espalhamento indica o foco geométrico de melhor ajuste."
        : "Modelo paraxial ativo: usa 1/f = 1/p + 1/q e dᵣ = dᵢ − 2(dᵢ·n)n na aproximação próxima do eixo.")
      : state.id === "optics-concave-parabolic-mirror"
        ? "Espelho parabólico ativo: a interseção e a reflexão vetorial usam a superfície x=−y²/(4f)."
        : mode === "parallel"
        ? "Lançamento paralelo: raios colimados são refletidos pela superfície."
        : mode === "lantern"
          ? "Lançamento de lanterna: trajetórias, normais e reflexões são calculadas para cada raio."
          : "Modo corpo humano: a posição e a escala da imagem vêm das equações do espelho.";
  }

  mirrorModeToggleButton?.addEventListener("click", () => {
    const open = mirrorModeSelector.hidden;
    mirrorModeSelector.hidden = !open;
    mirrorModeToggleButton.setAttribute("aria-expanded", String(open));
    const currentMode = state.mode === "human" ? "Corpo humano" : state.mode === "parallel" ? "Lançamento paralelo" : "Lançamento de lanterna";
    mirrorModeToggleButton.setAttribute("aria-label", (open ? "Ocultar" : "Mostrar") + " opções de lançamento. Atual: " + currentMode + ".");
  });
  document.querySelectorAll("[data-mirror-mode]").forEach((button) => {
    button.addEventListener("click", () => setMirrorMode(button.dataset.mirrorMode));
  });
  const mirrorOptionBindings = {
    "mirror-show-image": "showImage", "mirror-show-reference": "showReferences", "mirror-show-measures": "showMeasures",
    "mirror-show-lantern-image": "showLanternImage", "mirror-show-rays": "showRays", "mirror-show-normal": "showNormal", "mirror-show-angles": "showAngles",
    "mirror-show-trails": "showTrails", "mirror-show-particles": "showParticles",
    "mirror-show-grid": "showGrid", "mirror-show-labels": "showLabels", "mirror-high-contrast": "highContrast", "mirror-reduced-motion": "reducedMotion"
  };
  for (const [elementId, key] of Object.entries(mirrorOptionBindings)) {
    document.getElementById(elementId)?.addEventListener("change", (event) => {
      state.parameters[key] = event.currentTarget.checked;
      try { render(); } catch (error) { showError(error); }
    });
  }
  $("#mirror-concave-model")?.addEventListener("change", (event) => {
    if (state.id !== "optics-concave-mirror") return;
    state.parameters.concaveModel = event.currentTarget.value === "exact" ? "exact" : "paraxial";
    state.time = 0;
    state.opticalBounds = null;
    $("#workspace-scene-caption").textContent = mirrorSceneCaption();
    const experiment = experimentById.get(state.id);
    canvas.setAttribute("aria-label", experiment.title + ". " + mirrorSceneCaption());
    syncMirrorModeButtons();
    $("#workspace-method").textContent = state.parameters.concaveModel === "exact"
      ? "Interseção raio–esfera e reflexão vetorial na normal local; o menor espalhamento é mostrado como foco geométrico de melhor ajuste."
      : "Equação de conjugação do espelho esférico na aproximação paraxial, válida para pequenos ângulos e raios próximos ao eixo.";
    updateTimeControls();
    $("#workspace-status").textContent = state.parameters.concaveModel === "exact"
      ? "Traçado exato ativo: cada interseção usa a esfera e cada reflexão usa a normal local. A área focal mostra a dispersão dos raios."
      : "Modelo paraxial ativo: imagem calculada por 1/f = 1/p + 1/q; o feixe é interpretado perto do eixo e para ângulos pequenos.";
    try { render(); } catch (error) { showError(error); }
  });
  $("#mirror-beam-mode")?.addEventListener("change", (event) => {
    const selected = event.currentTarget.value;
    if (selected === "parallel") {
      setMirrorMode("parallel");
      return;
    }
    setMirrorMode("lantern");
    state.parameters.beamMode = selected === "focus" ? "focus" : selected === "single" ? "single" : "divergent";
    syncMirrorModeButtons();
    state.time = 0;
    try { render(); } catch (error) { showError(error); }
  });
  $("#mirror-didactic-mode")?.addEventListener("change", (event) => {
    state.parameters.didacticMode = ["basic", "intermediate", "advanced"].includes(event.currentTarget.value) ? event.currentTarget.value : "intermediate";
    syncMirrorModeButtons();
    render();
  });
  $("#mirror-comparison-toggle")?.addEventListener("change", (event) => {
    state.parameters.compareMirrors = event.currentTarget.checked;
    syncMirrorModeButtons();
    render();
  });

  canvas.addEventListener("keydown", (event) => {
    if (!MIRROR_EXPERIMENTS.has(state.id)) return;
    const direction = event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1
      : event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : 0;
    if (!direction) return;
    const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
    const plane = state.id === "optics-reflection";
    let controlId;
    if (state.mode === "human") controlId = horizontal ? "objectDistance" : "objectHeight";
    else if (plane) controlId = horizontal ? "sourceDistance" : "impactOffset";
    else if (state.parameters.beamMode === "focus") controlId = horizontal ? "apertureRatio" : "beamOpening";
    else controlId = horizontal ? (state.mode === "parallel" ? "apertureRatio" : "objectDistance") : "flashlightHeight";
    const experiment = experimentById.get(state.id);
    const control = controlsForExperiment(experiment).find((item) => item.id === controlId);
    if (!control) return;
    const input = $(`#control-${controlId}`);
    const step = Number(input?.step || control.step || 0.05) * (event.shiftKey ? 5 : 1);
    const current = Number(state.parameters[controlId] ?? control.value);
    if (!Number.isFinite(current)) return;
    event.preventDefault();
    setParameter(control, current + direction * step);
  });

  function setParameter(control, rawValue) {
    const value = Number(rawValue);
    if (!Number.isFinite(value)) return;
    const existingRange = $(`#control-${control.id}`);
    const minimum = existingRange ? Number(existingRange.min) : control.min;
    const maximum = existingRange ? Number(existingRange.max) : control.max;
    const step = Number(existingRange?.step || control.step || 0.01);
    const bounded = Math.max(minimum, Math.min(maximum, value));
    const snapped = Math.max(minimum, Math.min(maximum, minimum + Math.round((bounded - minimum) / step) * step));
    state.parameters[control.id] = snapped;
    state.opticalBounds = null;
    let frictionAdjusted = false;
    if (state.id === "newton" && control.id === "muStatic" && state.parameters.muStatic < state.parameters.muKinetic) {
      state.parameters.muKinetic = state.parameters.muStatic;
      frictionAdjusted = true;
    } else if (state.id === "newton" && control.id === "muKinetic" && state.parameters.muKinetic > state.parameters.muStatic) {
      state.parameters.muStatic = state.parameters.muKinetic;
      frictionAdjusted = true;
    }
    for (const key of [control.id, ...(frictionAdjusted ? [control.id === "muStatic" ? "muKinetic" : "muStatic"] : [])]) {
      const range = $(`#control-${key}`);
      const numeric = $(`#control-number-${key}`);
      const output = $(`#control-out-${key}`);
      if (range && range.value !== String(state.parameters[key])) range.value = String(state.parameters[key]);
      if (numeric) numeric.value = String(state.parameters[key]);
      if (output) output.textContent = `${formatControlValue(state.parameters[key], range?.step || control.step)} ${control.unit}`;
    }
    syncProbeRange();
    state.time = 0;
    updateTimeControls();
    $("#workspace-status").textContent = frictionAdjusted ? "Os coeficientes foram ajustados para manter μₛ ≥ μₖ. Modelo, gráfico e animação foram recalculados." : "Parâmetro alterado. A visualização e o gráfico foram recalculados; o tempo voltou ao início.";
    try { render(); } catch (error) { showError(error); }
  }

  function syncProbeRange() {
    if (!state.id) return;
    const key = state.id === "wave" || state.id === "field" ? "xProbe" : null;
    if (!key) return;
    const range = $(`#control-${key}`);
    const numeric = $(`#control-number-${key}`);
    if (!range || !numeric) return;
    const extent = state.id === "wave" ? Number(state.parameters.wavelength) : 3 * Number(state.parameters.separation);
    range.min = numeric.min = String(-extent);
    range.max = numeric.max = String(extent);
    state.parameters.xProbe = Math.max(-extent, Math.min(extent, Number(state.parameters.xProbe)));
    range.value = numeric.value = String(state.parameters.xProbe);
  }

  function updateTimeControls() {
    const experiment = experimentById.get(state.id);
    if (!experiment || experiment.anchor) return;
    const duration = durationFor(state.id, state.parameters);
    const time = $("#workspace-time");
    time.min = "0";
    time.max = String(duration);
    time.step = String(Math.max(0.001, duration / 1000));
    time.value = String(Math.min(state.time, duration));
    time.disabled = duration === 0;
    $(".lab-time-control").hidden = duration === 0;
    $("#workspace-play").disabled = duration === 0;
    $("#workspace-step").disabled = duration === 0;
    $("#workspace-speed").disabled = duration === 0;
    $("#workspace-time-out").textContent = duration === 0 ? "sem evolução temporal" : `${fmt(state.time)} ${currentTimeUnit()}`;
    $("#workspace-speed-out").textContent = `${fmt($("#workspace-speed").value, 2).replace(/,00$/, "")}×`;
    syncPanelPlay();
  }

  $("#workspace-chart").addEventListener("change", () => { try { render(); } catch (error) { showError(error); } });
  $("#workspace-time").addEventListener("input", (event) => {
    state.time = Number(event.target.value);
    stop(false);
    updateTimeControls();
    try { render(); } catch (error) { showError(error); }
  });
  $("#workspace-speed").addEventListener("input", updateTimeControls);
  $("#workspace-play").addEventListener("click", () => {
    if (state.running) { stop(); $("#workspace-status").textContent = "Simulação pausada; o cursor permanece no instante atual."; }
    else {
      const duration = durationFor(state.id, state.parameters);
      if (state.time >= duration) state.time = 0;
      state.running = true;
      state.lastFrame = 0;
      $("#workspace-play").textContent = "Pausar";
      $("#workspace-play").setAttribute("aria-pressed", "true");
      $("#workspace-status").textContent = "Simulação em andamento. O estado é calculado pelas equações descritas.";
      state.frame = requestAnimationFrame(tick);
    }
  });
  $("#workspace-step").addEventListener("click", () => {
    const duration = durationFor(state.id, state.parameters);
    state.time = Math.min(duration, state.time + duration / 20);
    stop(false); updateTimeControls(); render();
  });
  $("#workspace-reset").addEventListener("click", () => {
    stop();
    if (MIRROR_EXPERIMENTS.has(state.id)) {
      const experiment = experimentById.get(state.id);
      state.mode = state.id === "optics-concave-mirror" || state.id === "optics-concave-parabolic-mirror" ? "parallel" : "lantern";
      state.parameters = initialParameters(experiment);
      Object.assign(state.parameters, {
        experimentMode: "lantern", showImage: true, showReferences: true, showMeasures: true,
        showRays: true, showNormal: true, showAngles: true, showTrails: true, showParticles: true, showLanternImage: true,
        beamMode: state.id === "optics-concave-mirror" || state.id === "optics-concave-parabolic-mirror" ? "parallel" : "divergent", flashlightAngle: 0, flashlightHeight: 0.6, beamOpening: 20, emissionRate: 0.65, visualSpeed: 1, beamIntensity: 0.8
      });
      if (state.id === "optics-reflection") Object.assign(state.parameters, { objectDistance: 1.2, objectHeight: 1.7 });
      else state.parameters.objectHeight = 1.7;
      syncMirrorModeButtons();
      buildControls({ ...experiment, controls: controlsForExperiment(experiment) });
    syncMirrorModeButtons();
    }
    state.time = 0; state.records = []; updateRecords(); updateTimeControls();
    $("#workspace-status").textContent = "Valores iniciais restaurados e tabela de medições limpa.";
    try { render(); } catch (error) { showError(error); }
  });

  function stop(resetButton = true) {
    state.running = false;
    state.lastFrame = 0;
    cancelAnimationFrame(state.frame);
    const play = $("#workspace-play");
    if (play) { play.textContent = state.time > 0 ? "Continuar" : "Iniciar"; play.setAttribute("aria-pressed", "false"); }
    if (resetButton && state.id) updateTimeControls();
  }

  fullscreenButton.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement === workspace) await document.exitFullscreen();
      else await workspace.requestFullscreen({ navigationUI: "hide" });
    } catch {
      $("#workspace-status").textContent = "Não foi possível abrir em tela cheia neste navegador. Verifique se a permissão de tela cheia está liberada.";
    }
  });

  controlsToggleButton.addEventListener("click", () => {
    const open = controlsSidebar.classList.toggle("is-open");
    controlsToggleButton.setAttribute("aria-expanded", String(open));
    controlsToggleButton.textContent = open ? "Fechar menu" : "Gráficos e parâmetros";
    requestAnimationFrame(() => { try { render(); } catch (error) { showError(error); } });
  });

  document.addEventListener("fullscreenchange", () => {
    const isFullscreen = document.fullscreenElement === workspace;
    fullscreenButton.textContent = isFullscreen ? "Sair da tela cheia" : "Tela cheia";
    fullscreenButton.setAttribute("aria-label", isFullscreen ? "Sair da tela cheia" : "Abrir a simulação em tela cheia");
    if (isFullscreen) {
      if (graphPanel && graphPanel.parentElement !== controlsSidebar) controlsSidebar.insertBefore(graphPanel, panelPlayButton?.nextElementSibling || controlsSidebar.children[1] || null);
      controlsToggleButton.hidden = false;
      if (panelPlayButton) panelPlayButton.hidden = false;
      controlsSidebar.classList.remove("is-open");
      controlsToggleButton.setAttribute("aria-expanded", "false");
      controlsToggleButton.textContent = "Gráficos e parâmetros";
    } else {
      if (graphPanel && animationPanels && graphPanel.parentElement !== animationPanels) animationPanels.append(graphPanel);
      controlsToggleButton.hidden = true;
      if (panelPlayButton) panelPlayButton.hidden = true;
      controlsSidebar.classList.remove("is-open");
      controlsToggleButton.setAttribute("aria-expanded", "false");
      controlsToggleButton.textContent = "Gráficos e parâmetros";
    }
    if (state.id && !workspace.hidden) requestAnimationFrame(() => { try { render(); } catch (error) { showError(error); } });
  });

  function tick(timestamp) {
    if (!state.running) return;
    if (state.lastFrame) {
      const clockRate = state.id?.startsWith("optics-") ? 4 : 1;
      state.time += Math.min(0.05, (timestamp - state.lastFrame) / 1000) * Number($("#workspace-speed").value) * clockRate;
    }
    state.lastFrame = timestamp;
    const duration = durationFor(state.id, state.parameters);
    if (duration > 0 && state.time >= duration) {
      state.time %= duration;
      $("#workspace-status").textContent = "Ciclo completo; a animação começou novamente.";
    }
    try { updateTimeControls(); render(); } catch (error) { showError(error); }
    if (state.running) state.frame = requestAnimationFrame(tick);
  }

  function prepareCanvas(element, context) {
    const box = element.getBoundingClientRect();
    // Keep the drawing buffer tied to the layout size, not the camera transform.
    const width = Math.max(1, element.clientWidth || box.width || 280);
    const height = Math.max(1, element.clientHeight || box.height || 220);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (element.width !== pixelWidth || element.height !== pixelHeight) { element.width = pixelWidth; element.height = pixelHeight; }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { width, height };
  }

  function lineTo(context, a, b, color, width = 2, dash = []) {
    context.beginPath(); context.setLineDash(dash); context.strokeStyle = color; context.lineWidth = width; context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke(); context.setLineDash([]);
  }
  function arrow(context, x1, y1, x2, y2, color, label = "") {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    lineTo(context, { x: x1, y: y1 }, { x: x2, y: y2 }, color, 2.5);
    context.beginPath(); context.moveTo(x2, y2); context.lineTo(x2 - 8 * Math.cos(angle - 0.48), y2 - 8 * Math.sin(angle - 0.48)); context.lineTo(x2 - 8 * Math.cos(angle + 0.48), y2 - 8 * Math.sin(angle + 0.48)); context.closePath(); context.fillStyle = color; context.fill();
    if (label) { context.fillStyle = color; context.font = "11px system-ui"; context.fillText(label, x2 + 5, y2 - 5); }
  }
  function roundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath(); context.moveTo(x + r, y); context.lineTo(x + width - r, y); context.quadraticCurveTo(x + width, y, x + width, y + r);
    context.lineTo(x + width, y + height - r); context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    context.lineTo(x + r, y + height); context.quadraticCurveTo(x, y + height, x, y + height - r); context.lineTo(x, y + r); context.quadraticCurveTo(x, y, x + r, y); context.closePath();
  }
  function drawBackgroundGrid(context, width, height, color, spacing = 44, alpha = 0.4) {
    context.save();
    context.strokeStyle = color;
    context.lineWidth = 1;
    context.globalAlpha = alpha;
    context.beginPath();
    const centerX = Math.round(width / 2 / spacing) * spacing;
    const centerY = Math.round(height / 2 / spacing) * spacing;
    for (let x = centerX; x >= 0; x -= spacing) { context.moveTo(x + 0.5, 0); context.lineTo(x + 0.5, height); }
    for (let x = centerX + spacing; x <= width; x += spacing) { context.moveTo(x + 0.5, 0); context.lineTo(x + 0.5, height); }
    for (let y = centerY; y >= 0; y -= spacing) { context.moveTo(0, y + 0.5); context.lineTo(width, y + 0.5); }
    for (let y = centerY + spacing; y <= height; y += spacing) { context.moveTo(0, y + 0.5); context.lineTo(width, y + 0.5); }
    context.stroke();
    context.restore();
  }
  function drawBackdrop(context, width, height, c) {
    const gradient = context.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, c.surface); gradient.addColorStop(0.58, c.bg); gradient.addColorStop(1, c.surface);
    context.fillStyle = gradient; context.fillRect(0, 0, width, height);
    drawBackgroundGrid(context, width, height, c.line);
  }
  function drawCart(context, centerX, wheelLineY, bodyColor, c, label = "A", orientation = 0, wheelRotation = 0, size = 1) {
    context.save(); context.translate(centerX, wheelLineY); context.rotate(orientation); context.scale(size, size);
    context.fillStyle = "rgba(0,0,0,.28)"; context.beginPath(); context.ellipse(0, 9, 37, 7, 0, 0, 2 * Math.PI); context.fill();
    const body = context.createLinearGradient(0, -34, 0, -5); body.addColorStop(0, c.text); body.addColorStop(0.22, bodyColor); body.addColorStop(1, bodyColor);
    context.fillStyle = body; roundedRect(context, -34, -31, 68, 22, 7); context.fill();
    context.fillStyle = c.line; roundedRect(context, -15, -28, 25, 9, 3); context.fill();
    context.fillStyle = c.text; context.globalAlpha = 0.8; roundedRect(context, -13, -27, 20, 6, 2); context.fill(); context.globalAlpha = 1;
    context.fillStyle = bodyColor; roundedRect(context, 10, -25, 19, 13, 4); context.fill();
    context.fillStyle = c.muted; roundedRect(context, -37, -14, 75, 5, 2); context.fill();
    for (const wheelX of [-21, 21]) {
      context.fillStyle = "#111722"; context.beginPath(); context.arc(wheelX, -1, 8, 0, 2 * Math.PI); context.fill();
      context.fillStyle = c.text; context.beginPath(); context.arc(wheelX, -1, 3.5, 0, 2 * Math.PI); context.fill();
      context.save(); context.translate(wheelX, -1); context.rotate(wheelRotation); context.strokeStyle = c.muted; context.lineWidth = 1.2;
      for (let spoke = 0; spoke < 4; spoke += 1) { context.rotate(Math.PI / 2); context.beginPath(); context.moveTo(0, -2); context.lineTo(0, -6); context.stroke(); }
      context.restore();
    }
    context.fillStyle = c.bg; context.font = "bold 10px system-ui"; context.textAlign = "center"; context.fillText(label, 0, -15); context.textAlign = "start";
    context.restore();
  }
  function drawTrack(context, width, y, c, left = 18, right = width - 18) {
    context.fillStyle = "rgba(0,0,0,.13)"; context.fillRect(left, y + 5, right - left, 18);
    context.fillStyle = c.muted; context.globalAlpha = 0.7;
    for (let x = left + 3; x < right; x += 24) { roundedRect(context, x, y - 4, 5, 13, 2); context.fill(); }
    context.globalAlpha = 1;
    lineTo(context, { x: left, y }, { x: right, y }, c.text, 2);
    lineTo(context, { x: left, y: y + 5 }, { x: right, y: y + 5 }, c.line, 2);
  }
  function drawReferenceAxis(context, range, mapX, y, c, topY) {
    const left = mapX(range.min), right = mapX(range.max);
    lineTo(context, { x: left, y }, { x: right, y }, c.text, 1.5);
    arrow(context, right - 12, y, right, y, c.text, "x (m)");
    context.font = "10px system-ui"; context.fillStyle = c.muted; context.textAlign = "center";
    for (let i = 0; i <= 4; i += 1) {
      const value = range.min + (range.max - range.min) * i / 4; const x = mapX(value);
      lineTo(context, { x, y: y - 4 }, { x, y: y + 5 }, c.muted, 1);
      context.fillText(fmt(value, Math.abs(value) >= 10 ? 0 : 1), x, y + 18);
    }
    context.textAlign = "start";
    if (range.min <= 0 && range.max >= 0) {
      const origin = mapX(0); context.strokeStyle = c.blue; context.setLineDash([4, 4]); context.beginPath(); context.moveTo(origin, topY); context.lineTo(origin, y - 4); context.stroke(); context.setLineDash([]);
      context.fillStyle = c.blue; context.font = "bold 10px system-ui"; context.textAlign = "center"; context.fillText("O · origem fixa", origin, y - 9); context.textAlign = "start";
    }
  }
  function motionRange(id, p) {
    const duration = durationFor(id, p);
    const times = [0, duration];
    if (id === "muv" && Number(p.acceleration)) {
      const turningTime = -Number(p.velocity) / Number(p.acceleration);
      if (turningTime > 0 && turningTime < duration) times.push(turningTime);
    }
    const positions = times.map((time) => stateAt(id, p, time).values.x);
    let min = Math.min(0, ...positions), max = Math.max(0, ...positions);
    if (max - min < 2) { min -= 2; max += 2; }
    const padding = Math.max(1, (max - min) * 0.1);
    return { min: min - padding, max: max + padding };
  }
  function drawMotionCartScene(id, p, model, width, height, c) {
    drawBackdrop(sceneContext, width, height, c);
    const ctx = sceneContext; const trackY = height * 0.64; const axisY = height - 30; const range = motionRange(id, p);
    const left = 44, right = width - 22; const mapX = (x) => left + (x - range.min) / (range.max - range.min) * (right - left);
    drawTrack(ctx, width, trackY, c, left - 20, right);
    drawReferenceAxis(ctx, range, mapX, axisY, c, trackY - 58);
    const initialX = stateAt(id, p, 0).values.x; const x = mapX(model.values.x); const originX = mapX(initialX);
    if (Math.abs(x - originX) > 1) { ctx.strokeStyle = c.gold; ctx.globalAlpha = 0.7; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(originX, trackY - 39); ctx.lineTo(x, trackY - 39); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    const startX = stateAt(id, p, 0).values.x;
    drawCart(ctx, x, trackY, id === "muv" ? c.blue : c.gold, c, id === "newton" ? "N" : "A", 0, (model.values.x - startX) / 0.16);
    const velocity = model.values.v; const acceleration = model.values.a;
    if (Math.abs(velocity) > 0.01) {
      const length = Math.min(66, 20 + Math.abs(velocity) * 3.5); const direction = Math.sign(velocity);
      arrow(ctx, x, trackY - 40, x + direction * length, trackY - 40, c.blue, `v ${fmt(velocity, 1)} m/s`);
    }
    if (id === "muv" && Math.abs(acceleration) > 0.01) {
      const accelerationLength = Math.min(48, 18 + Math.abs(acceleration) * 9);
      arrow(ctx, x, trackY - 57, x + Math.sign(acceleration) * accelerationLength, trackY - 57, c.gold, `a ${fmt(acceleration, 1)} m/s²`);
    }
    ctx.font = "12px system-ui"; ctx.fillStyle = c.text;
    ctx.fillText(`Referencial fixo da pista · t = ${fmt(model.time)} s`, 14, 21);
    ctx.fillStyle = c.muted; ctx.fillText(`x = ${fmt(model.values.x)} m   ·   v = ${fmt(velocity, 2)} m/s   ·   a = ${fmt(acceleration, 2)} m/s²`, 14, 41);
    if (id === "newton") {
      const forceScale = Math.min(58, 12 + Math.abs(model.values.force) * 1.4);
      if (Math.abs(model.values.force) > 0.01) arrow(ctx, x, trackY - 57, x + Math.sign(model.values.force) * forceScale, trackY - 57, c.gold, `F ${fmt(model.values.force, 1)} N`);
      if (Math.abs(acceleration) > 0.01) arrow(ctx, x, trackY - 73, x + Math.sign(acceleration) * Math.min(42, 18 + Math.abs(acceleration) * 4), trackY - 73, c.blue, `a ${fmt(acceleration, 1)} m/s²`);
      if (Math.abs(velocity) < 0.01) { ctx.fillStyle = c.muted; ctx.fillText("Carrinho em repouso neste referencial", 14, 61); }
    }
  }
  function drawMotionCollisionScene(p, model, width, height, c) {
    const ctx = sceneContext; drawBackdrop(ctx, width, height, c);
    const trackY = height * 0.64; const axisY = height - 30; const collisionTime = model.values.collisionTime;
    const times = [0, collisionTime, durationFor("collision", p)];
    const positions = times.flatMap((time) => { const values = stateAt("collision", p, time).values; return [values.x1, values.x2]; });
    let min = Math.min(0, ...positions), max = Math.max(0, ...positions); const padding = Math.max(2, (max - min) * 0.12); min -= padding; max += padding;
    const range = { min, max }; const left = 44, right = width - 22; const mapX = (x) => left + (x - min) / (max - min) * (right - left);
    drawTrack(ctx, width, trackY, c, left - 20, right); drawReferenceAxis(ctx, range, mapX, axisY, c, trackY - 58);
    const x1 = mapX(model.values.x1), x2 = mapX(model.values.x2);
    const initialState = stateAt("collision", p, 0).values;
    const wheelA = (model.values.x1 - initialState.x1) / 0.16; const wheelB = (model.values.x2 - initialState.x2) / 0.16;
    const cartsLocked = model.time >= collisionTime && Number(p.restitution) < 0.01;
    if (cartsLocked) {
      const groupX = (x1 + x2) / 2;
      drawCart(ctx, groupX - 22, trackY, c.gold, c, "A", 0, wheelA, 0.72);
      drawCart(ctx, groupX + 22, trackY, c.blue, c, "B", 0, wheelB, 0.72);
      lineTo(ctx, { x: groupX - 5, y: trackY - 15 }, { x: groupX + 5, y: trackY - 15 }, c.text, 3);
    } else {
      drawCart(ctx, x1, trackY, c.gold, c, "A", 0, wheelA, 0.72);
      drawCart(ctx, x2, trackY, c.blue, c, "B", 0, wheelB, 0.72);
    }
    const arrowLength1 = Math.min(52, 16 + Math.abs(model.values.v1) * 3); const arrowLength2 = Math.min(52, 16 + Math.abs(model.values.v2) * 3);
    if (cartsLocked) {
      if (Math.abs(model.values.v1) > 0.01) arrow(ctx, (x1 + x2) / 2, trackY - 47, (x1 + x2) / 2 + Math.sign(model.values.v1) * arrowLength1, trackY - 47, c.blue, `unidos · v ${fmt(model.values.v1, 1)} m/s`);
    } else {
      if (Math.abs(model.values.v1) > 0.01) arrow(ctx, x1, trackY - 43, x1 + Math.sign(model.values.v1) * arrowLength1, trackY - 43, c.gold, `vA ${fmt(model.values.v1, 1)}`);
      if (Math.abs(model.values.v2) > 0.01) arrow(ctx, x2, trackY - 59, x2 + Math.sign(model.values.v2) * arrowLength2, trackY - 59, c.blue, `vB ${fmt(model.values.v2, 1)}`);
    }
    ctx.fillStyle = c.text; ctx.font = "12px system-ui"; ctx.fillText(`Pista fixa · t = ${fmt(model.time)} s`, 14, 21);
    ctx.fillStyle = c.muted; ctx.fillText(cartsLocked ? "Após o contato inelástico, A e B seguem acoplados" : model.time < collisionTime ? "A se aproxima de B" : "Após o contato: velocidades recalculadas", 14, 41);
    if (Math.abs(model.time - collisionTime) < 0.12) {
      const impactX = (x1 + x2) / 2; ctx.strokeStyle = c.text; ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) { const angle = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(impactX + Math.cos(angle) * 13, trackY - 25 + Math.sin(angle) * 13); ctx.lineTo(impactX + Math.cos(angle) * 24, trackY - 25 + Math.sin(angle) * 24); ctx.stroke(); }
    }
  }
  function drawRollingRampCart(p, model, width, height, c) {
    const ctx = sceneContext; drawBackdrop(ctx, width, height, c);
    const start = { x: width * 0.17, y: height * 0.31 }; const end = { x: width * 0.83, y: height * 0.69 };
    const dx = end.x - start.x, dy = end.y - start.y; const angle = Math.atan2(dy, dx); const lengthPx = Math.hypot(dx, dy); const ratio = Math.max(0, Math.min(1, model.values.s / p.length));
    ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(angle);
    ctx.fillStyle = "rgba(0,0,0,.14)"; ctx.fillRect(-8, 6, lengthPx + 18, 15);
    ctx.fillStyle = c.muted; ctx.globalAlpha = 0.7;
    for (let x = 0; x < lengthPx; x += 24) { roundedRect(ctx, x, -3, 5, 14, 2); ctx.fill(); }
    ctx.globalAlpha = 1; lineTo(ctx, { x: 0, y: 0 }, { x: lengthPx, y: 0 }, c.text, 3); lineTo(ctx, { x: 0, y: 5 }, { x: lengthPx, y: 5 }, c.line, 2);
    ctx.restore();
    const x = start.x + dx * ratio; const y = start.y + dy * ratio;
    drawCart(ctx, x, y, c.gold, c, "A", angle, model.values.s / 0.16);
    ctx.fillStyle = c.blue; ctx.font = "bold 11px system-ui"; ctx.fillText("O · s = 0", start.x - 10, start.y - 18);
    arrow(ctx, start.x + 24, start.y - 31, start.x + 65, start.y - 31, c.blue, "+s");
    ctx.fillStyle = c.text; ctx.font = "12px system-ui"; ctx.fillText(`Carrinho na rampa · s = ${fmt(model.values.s)} m · h = ${fmt(model.values.height)} m`, 14, 21);
    ctx.fillStyle = c.muted; ctx.fillText(`Eₘ = ${fmt(model.values.total)} J  ·  Eₖ = ${fmt(model.values.kinetic)} J  ·  Eₚ = ${fmt(model.values.potential)} J`, 14, 42);
    lineTo(ctx, { x: end.x + 4, y: start.y + 12 }, { x: end.x + 4, y: end.y + 15 }, c.blue, 1.5, [4, 4]);
  }
  function drawBall(context, x, y, radius, c) {
    const gradient = context.createRadialGradient(x - radius * 0.35, y - radius * 0.4, 1, x, y, radius * 1.2);
    gradient.addColorStop(0, "#fff0bc"); gradient.addColorStop(0.3, c.gold); gradient.addColorStop(1, "#9c581d");
    context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2); context.fillStyle = gradient; context.fill();
    context.save(); context.beginPath(); context.arc(x, y, radius - 0.5, 0, Math.PI * 2); context.clip(); context.strokeStyle = "rgba(35,24,14,.75)"; context.lineWidth = Math.max(1, radius * 0.09);
    context.beginPath(); context.arc(x - radius * 0.65, y, radius * 0.9, -1.15, 1.15); context.stroke();
    context.beginPath(); context.arc(x + radius * 0.65, y, radius * 0.9, Math.PI - 1.15, Math.PI + 1.15); context.stroke();
    context.beginPath(); context.moveTo(x - radius * 0.95, y - radius * 0.2); context.quadraticCurveTo(x, y - radius * 0.48, x + radius * 0.95, y - radius * 0.2); context.stroke();
    context.beginPath(); context.moveTo(x - radius * 0.95, y + radius * 0.2); context.quadraticCurveTo(x, y + radius * 0.48, x + radius * 0.95, y + radius * 0.2); context.stroke(); context.restore();
    context.strokeStyle = c.text; context.lineWidth = 1.3; context.beginPath(); context.arc(x, y, radius, 0, 2 * Math.PI); context.stroke();
  }
  function drawScene(id, p, model) {
    const { width, height } = prepareCanvas(canvas, sceneContext);
    const c = palette();
    const ctx = sceneContext;
    ctx.fillStyle = c.bg; ctx.fillRect(0, 0, width, height);
    drawBackgroundGrid(ctx, width, height, c.line);
    ctx.font = "12px system-ui"; ctx.fillStyle = c.muted;
    const baseline = height * 0.72;
    const values = model.values;
    if (id.startsWith("optics-")) {
      drawOpticalScene(ctx, width, height, id, p, model, c, opticalDrag?.view || opticalCameraView(state.opticalBounds || model.geometry.bounds, width, height, state.opticalCamera));
      return;
    }
    if (["mru", "muv", "newton"].includes(id)) {
      drawMotionCartScene(id, p, model, width, height, c);
    } else if (id === "energy") {
      drawRollingRampCart(p, model, width, height, c);
    } else if (id === "collision") {
      drawMotionCollisionScene(p, model, width, height, c);
    } else if (id === "spring") {
      drawBackdrop(ctx, width, height, c);
      const trackY = height * 0.67; const center = width * 0.55; const amplitude = Math.max(0, Number(p.amplitude)); const scale = width * 0.28 / Math.max(amplitude, 0.08); const cartX = center + values.x * scale;
      drawTrack(ctx, width, trackY, c, 20, width - 16);
      lineTo(ctx, { x: center, y: trackY - 58 }, { x: center, y: height - 27 }, c.blue, 1.3, [4, 4]);
      ctx.fillStyle = c.blue; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center"; ctx.fillText("O · x = 0", center, height - 40); ctx.textAlign = "start";
      const axisY = height - 27; const axisExtent = amplitude * scale; lineTo(ctx, { x: center - axisExtent, y: axisY }, { x: center + axisExtent, y: axisY }, c.text, 1.2);
      ctx.fillStyle = c.muted; ctx.font = "10px system-ui"; ctx.textAlign = "center";
      const springTicks = amplitude > 0 ? [[-1, `−${fmt(amplitude, 2)} m`], [0, "0"], [1, `+${fmt(amplitude, 2)} m`]] : [[0, "0"]];
      for (const [tick, label] of springTicks) { const x = center + tick * axisExtent; lineTo(ctx, { x, y: axisY - 4 }, { x, y: axisY + 4 }, c.muted, 1); ctx.fillText(label, x, axisY + 15); }
      ctx.textAlign = "start";
      const anchor = 38, springEnd = cartX - 37, segments = 14;
      lineTo(ctx, { x: anchor, y: trackY - 27 }, { x: anchor, y: trackY + 6 }, c.muted, 4);
      ctx.beginPath(); ctx.moveTo(anchor, trackY - 12);
      for (let i = 1; i <= segments; i += 1) { const x = anchor + (springEnd - anchor) * i / segments; const y = trackY - 12 + (i === segments ? 0 : (i % 2 ? -1 : 1) * 8); ctx.lineTo(x, y); }
      ctx.strokeStyle = c.gold; ctx.lineWidth = 3; ctx.stroke();
      drawCart(ctx, cartX, trackY, c.blue, c, "m", 0, values.x / 0.16);
      ctx.fillStyle = c.text; ctx.font = "12px system-ui"; ctx.fillText(`Carrinho-massa · x = ${fmt(values.x)} m · v = ${fmt(values.v)} m/s`, 14, 21);
      ctx.fillStyle = c.muted; ctx.fillText(`Referencial fixo no equilíbrio · T = ${fmt(values.period)} s`, 14, 41);
    } else if (id === "wave") {
      drawBackdrop(ctx, width, height, c);
      const amplitudeScale = Math.min(72, height * 0.22 / Math.max(p.amplitude, 0.01)); const mid = height * 0.57; const xMin = -p.wavelength; const xMax = p.wavelength; const left = 28, right = width - 26;
      const mapX = (x) => left + (x - xMin) / (xMax - xMin) * (right - left);
      lineTo(ctx, { x: left, y: mid }, { x: right, y: mid }, c.muted, 1.2);
      ctx.beginPath();
      for (let i = 0; i <= 240; i += 1) { const xValue = xMin + (xMax - xMin) * i / 240; const yValue = p.amplitude * Math.sin(2 * Math.PI * (xValue / p.wavelength - p.frequency * state.time)); const x = mapX(xValue); const y = mid - yValue * amplitudeScale; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.strokeStyle = c.gold; ctx.lineWidth = 3; ctx.stroke();
      for (let i = 0; i <= 24; i += 1) { const xValue = xMin + (xMax - xMin) * i / 24; const yValue = p.amplitude * Math.sin(2 * Math.PI * (xValue / p.wavelength - p.frequency * state.time)); const x = mapX(xValue), y = mid - yValue * amplitudeScale; const radius = i % 3 === 0 ? 4.5 : 2.3; ctx.beginPath(); ctx.arc(x, y, radius, 0, 2 * Math.PI); ctx.fillStyle = i % 3 === 0 ? c.blue : c.text; ctx.globalAlpha = i % 3 === 0 ? 0.95 : 0.52; ctx.fill(); ctx.globalAlpha = 1; }
      const markerX = mapX(p.xProbe); const markerY = mid - values.y * amplitudeScale;
      lineTo(ctx, { x: markerX, y: mid }, { x: markerX, y: markerY }, c.blue, 1.5, [4, 4]);
      ctx.fillStyle = c.blue; ctx.beginPath(); ctx.arc(markerX, markerY, 7, 0, 7); ctx.fill();
      ctx.fillStyle = c.text; ctx.font = "12px system-ui"; ctx.fillText("Corda com partículas · a onda propaga-se para +x", 14, 21);
      ctx.fillStyle = c.muted; ctx.fillText(`Cada ponto da corda oscila verticalmente · v = λf = ${fmt(values.waveSpeed)} m/s`, 14, 41);
      const axisY = height - 25; lineTo(ctx, { x: left, y: axisY }, { x: right, y: axisY }, c.text, 1.2);
      ctx.font = "10px system-ui"; ctx.fillStyle = c.muted; ctx.textAlign = "center";
      for (let i = 0; i <= 4; i += 1) { const value = xMin + (xMax - xMin) * i / 4; const x = mapX(value); lineTo(ctx, { x, y: axisY - 4 }, { x, y: axisY + 4 }, c.muted, 1); ctx.fillText(`${fmt(value, 1)} m`, x, axisY + 16); }
      ctx.textAlign = "start";
    } else if (id === "ohm") {
      const left = 45, right = width - 44, top = 55, bottom = height - 55;
      ctx.strokeStyle = c.text; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bottom); ctx.lineTo(right, bottom); ctx.lineTo(right, top); ctx.lineTo(left, top); ctx.stroke();
      ctx.fillStyle = c.gold; ctx.fillRect(left - 5, height / 2 - 18, 10, 36); ctx.strokeStyle = c.bg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(left - 7, height / 2 - 8); ctx.lineTo(left + 7, height / 2 - 8); ctx.moveTo(left - 4, height / 2 + 6); ctx.lineTo(left + 4, height / 2 + 6); ctx.stroke();
      ctx.strokeStyle = c.blue; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(width * 0.52, height / 2 - 18); ctx.lineTo(width * 0.65, height / 2 - 18); ctx.lineTo(width * 0.69, height / 2 - 27); ctx.lineTo(width * 0.75, height / 2 - 9); ctx.lineTo(width * 0.81, height / 2 - 27); ctx.lineTo(width * 0.87, height / 2 - 9); ctx.lineTo(width * 0.91, height / 2 - 18); ctx.stroke();
      ctx.fillStyle = c.text; ctx.font = "13px system-ui"; ctx.fillText("+", left - 4, height / 2 - 25); ctx.fillText("−", left - 4, height / 2 + 29); ctx.fillStyle = c.muted; ctx.fillText(`V=${fmt(values.voltage, 1)} V`, width * 0.54, height / 2 + 12); ctx.fillText(`R=${fmt(values.resistance, 1)} Ω`, width * 0.71, height / 2 + 13); ctx.fillText(`I=${fmt(values.current, 3)} A · P=${fmt(values.power, 2)} W`, 14, 24);
      const loopLength = 2 * (right - left) + 2 * (bottom - top);
      const loopPhase = (state.time % 24) / 24;
      for (let index = 0; index < 4; index += 1) {
        let travel = ((loopPhase + index / 4) % 1) * loopLength;
        let point;
        if (travel < bottom - top) point = { x: left, y: top + travel };
        else if ((travel -= bottom - top) < right - left) point = { x: left + travel, y: bottom };
        else if ((travel -= right - left) < bottom - top) point = { x: right, y: bottom - travel };
        else { travel -= bottom - top; point = { x: right - travel, y: top }; }
        ctx.fillStyle = c.gold; ctx.beginPath(); ctx.arc(point.x, point.y, 4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === "lens" || id === "lens-diverging") {
      const center = width * 0.54; const axisY = height * 0.67; const scale = Math.min(60, (width * 0.42) / Math.max(p.objectDistance, Math.abs(Number.isFinite(values.imageDistance) ? values.imageDistance : 0), Math.abs(values.f), 0.5));
      lineTo(ctx, { x: 12, y: axisY }, { x: width - 12, y: axisY }, c.muted, 1.5);
      ctx.strokeStyle = c.blue; ctx.lineWidth = 3; ctx.beginPath();
      if (id === "lens-diverging") {
        ctx.moveTo(center - 8, axisY - 52); ctx.quadraticCurveTo(center - 2, axisY, center - 8, axisY + 52);
        ctx.moveTo(center + 8, axisY - 52); ctx.quadraticCurveTo(center + 2, axisY, center + 8, axisY + 52);
      } else ctx.ellipse(center, axisY - 42, 9, 52, 0, 0, 2 * Math.PI);
      ctx.stroke();
      const objectX = center - p.objectDistance * scale; const objectH = 43; arrow(ctx, objectX, axisY, objectX, axisY - objectH, c.gold, "objeto");
      if (Number.isFinite(values.imageDistance) && Math.abs(values.imageDistance) < 30) {
        const imageX = center + values.imageDistance * scale; const imageH = objectH * values.magnification; const imageTop = axisY - imageH; const objectTop = axisY - objectH; const rightEdge = width - 10; const lensPoint = { x: center, y: objectTop };
        if (values.imageDistance > 0) {
          lineTo(ctx, { x: objectX, y: objectTop }, { x: imageX, y: imageTop }, c.gold, 1.4);
          lineTo(ctx, { x: objectX, y: objectTop }, lensPoint, c.blue, 1.4);
          lineTo(ctx, lensPoint, { x: imageX, y: imageTop }, c.blue, 1.4);
        } else {
          const centralSlope = (axisY - objectTop) / (center - objectX);
          lineTo(ctx, { x: objectX, y: objectTop }, { x: rightEdge, y: axisY + centralSlope * (rightEdge - center) }, c.gold, 1.4);
          lineTo(ctx, { x: imageX, y: imageTop }, { x: center, y: axisY }, c.gold, 1.2, [4, 4]);
          lineTo(ctx, { x: objectX, y: objectTop }, lensPoint, c.blue, 1.4);
          const outgoingY = lensPoint.y + (rightEdge - center) * (lensPoint.y - imageTop) / (center - imageX);
          lineTo(ctx, lensPoint, { x: rightEdge, y: outgoingY }, c.blue, 1.4);
          lineTo(ctx, { x: imageX, y: imageTop }, lensPoint, c.blue, 1.2, [4, 4]);
        }
        arrow(ctx, imageX, axisY, imageX, imageTop, c.blue, `imagem ${values.image}`);
        const f = values.f * scale; ctx.fillStyle = c.muted; ctx.fillText("F", center - f - 3, axisY + 17); ctx.fillText("F", center + f - 3, axisY + 17);
      } else { ctx.fillStyle = c.blue; ctx.fillText("Imagem no infinito (objeto no foco)", center + 12, 25); }
      ctx.fillStyle = c.muted; ctx.fillText(`f=${fmt(values.f)} m · dᵢ=${fmt(values.imageDistance)} m · m=${fmt(values.magnification)}`, 12, 24);
      const rayStart = { x: objectX, y: axisY - objectH };
      const rayEnd = { x: center, y: axisY - objectH };
      const rayPhase = (state.time % 24) / 24;
      for (let index = 0; index < 3; index += 1) {
        const progress = (rayPhase + index / 3) % 1;
        ctx.fillStyle = c.gold; ctx.beginPath(); ctx.arc(rayStart.x + (rayEnd.x - rayStart.x) * progress, rayStart.y + (rayEnd.y - rayStart.y) * progress, 4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === "calorimetry") {
      const valuesRange = [0, 100]; const lefts = [width * 0.28, width * 0.68]; const temps = [values.temperature1, values.temperature2];
      for (let i = 0; i < 2; i += 1) {
        const x = lefts[i]; const top = 48, bottom = height - 46, barHeight = bottom - top; ctx.strokeStyle = c.line; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); const y = bottom - (temps[i] - valuesRange[0]) / (valuesRange[1] - valuesRange[0]) * barHeight; ctx.strokeStyle = i ? c.blue : c.gold; ctx.beginPath(); ctx.moveTo(x, bottom); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = i ? c.blue : c.gold; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill(); ctx.fillStyle = c.text; ctx.fillText(`${fmt(temps[i], 1)} °C`, x - 26, top - 10); ctx.fillStyle = c.muted; ctx.fillText(i ? "Corpo frio" : "Corpo quente", x - 28, bottom + 22);
      }
      ctx.fillStyle = c.muted; ctx.fillText(`Equilíbrio previsto: ${fmt(values.equilibrium, 1)} °C`, 12, 23);
    } else if (id === "field") {
      const separation = p.separation; const center = width / 2; const scale = Math.min(100, width * 0.32 / (3 * separation)); const y = height * 0.55; const chargeX = [-separation / 2, separation / 2].map((x) => center + x * scale);
      lineTo(ctx, { x: 22, y }, { x: width - 22, y }, c.muted, 1.5);
      for (let i = 0; i < 2; i += 1) { const charge = Number(i ? p.q2 : p.q1); ctx.fillStyle = charge > 0 ? c.gold : charge < 0 ? c.blue : c.muted; ctx.beginPath(); ctx.arc(chargeX[i], y, 12, 0, 7); ctx.fill(); ctx.fillStyle = c.bg; ctx.font = "bold 14px system-ui"; ctx.fillText(charge > 0 ? "+" : charge < 0 ? "−" : "0", chargeX[i] - 4, y + 5); }
      const probeX = center + p.xProbe * scale; ctx.strokeStyle = c.text; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(probeX, 25); ctx.lineTo(probeX, height - 25); ctx.stroke(); ctx.setLineDash([]);
      if (Number.isFinite(values.electricField)) arrow(ctx, probeX, y - 35, probeX + Math.sign(values.electricField) * Math.min(75, 16 + Math.log10(1 + Math.abs(values.electricField)) * 12), y - 35, c.blue, `Eₓ=${fmt(values.electricField, 1)} N/C`);
      else { ctx.fillStyle = c.text; ctx.fillText("Campo singular na posição da carga ideal", 14, 24); }
      ctx.fillStyle = c.muted; ctx.fillText(`q₁=${fmt(p.q1, 2)} nC · q₂=${fmt(p.q2, 2)} nC`, 12, height - 10);
      const movingProbeX = center + Math.sin(2 * Math.PI * (state.time % 24) / 24) * separation * 0.4 * scale;
      ctx.fillStyle = c.gold; ctx.beginPath(); ctx.arc(movingProbeX, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.gold; ctx.font = "10px system-ui"; ctx.fillText("sonda móvel", movingProbeX + 8, y - 11);
    }
  }

  function drawGraph(id, p, time) {
    const { width, height } = prepareCanvas(graphCanvas, graphContext);
    const ctx = graphContext; const c = palette();
    ctx.fillStyle = c.bg; ctx.fillRect(0, 0, width, height);
    const graph = graphFor(id, p, time, $("#workspace-chart").value);
    const valid = graph.series.flatMap((series) => series.points.filter(Boolean));
    let xMin = graph.xMin ?? Math.min(...valid.map((point) => point.x));
    let xMax = graph.xMax ?? Math.max(...valid.map((point) => point.x));
    let yMin = graph.valueRange?.[0] ?? Math.min(...valid.map((point) => point.y));
    let yMax = graph.valueRange?.[1] ?? Math.max(...valid.map((point) => point.y));
    const cursors = graph.series.map((series) => series.cursor).filter((point) => point && Number.isFinite(point.y));
    if (cursors.length) { yMin = Math.min(yMin, ...cursors.map((point) => point.y)); yMax = Math.max(yMax, ...cursors.map((point) => point.y)); }
    if (!Number.isFinite(xMin) || !Number.isFinite(xMax)) { xMin = 0; xMax = 1; }
    if (Math.abs(xMax - xMin) < 1e-12) { xMin -= 1; xMax += 1; }
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) { yMin = -1; yMax = 1; }
    if (Math.abs(yMax - yMin) < 1e-10) { const pad = Math.max(1, Math.abs(yMin) * 0.15); yMin -= pad; yMax += pad; }
    else { const pad = (yMax - yMin) * 0.1; yMin -= pad; yMax += pad; }
    const plot = { left: 48, right: width - 13, top: 18, bottom: height - 42 };
    const px = (x) => plot.left + (x - xMin) / (xMax - xMin) * (plot.right - plot.left);
    const py = (y) => plot.bottom - (y - yMin) / (yMax - yMin) * (plot.bottom - plot.top);
    ctx.font = "10px system-ui"; ctx.lineWidth = 1; ctx.strokeStyle = c.line; ctx.fillStyle = c.muted;
    for (let i = 0; i <= 4; i += 1) {
      const x = plot.left + (plot.right - plot.left) * i / 4; const y = plot.top + (plot.bottom - plot.top) * i / 4;
      ctx.beginPath(); ctx.moveTo(x, plot.top); ctx.lineTo(x, plot.bottom); ctx.stroke(); ctx.beginPath(); ctx.moveTo(plot.left, y); ctx.lineTo(plot.right, y); ctx.stroke();
      ctx.fillText(fmt(xMin + (xMax - xMin) * i / 4, 2), x - 12, plot.bottom + 15);
      ctx.fillText(fmt(yMax - (yMax - yMin) * i / 4, 2), 3, y + 3);
    }
    ctx.strokeStyle = c.text; ctx.beginPath(); ctx.moveTo(plot.left, plot.top); ctx.lineTo(plot.left, plot.bottom); ctx.lineTo(plot.right, plot.bottom); ctx.stroke();
    graph.series.forEach((series, index) => {
      ctx.beginPath(); let drawing = false;
      for (const point of series.points) {
        if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) { drawing = false; continue; }
        const x = px(point.x), y = py(point.y);
        if (!drawing) { ctx.moveTo(x, y); drawing = true; } else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = index % 2 ? c.blue : c.gold; ctx.lineWidth = 2.2; ctx.stroke();
      if (series.cursor && Number.isFinite(series.cursor.y)) {
        const x = px(series.cursor.x), y = py(series.cursor.y);
        if (Number.isFinite(x) && Number.isFinite(y) && x >= plot.left && x <= plot.right && y >= plot.top && y <= plot.bottom) {
          ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = index % 2 ? c.blue : c.gold; ctx.fill(); ctx.strokeStyle = c.text; ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
    });
    if (graph.reference && Number.isFinite(graph.reference.y)) { const y = py(graph.reference.y); ctx.strokeStyle = c.subtle; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(plot.left, y); ctx.lineTo(plot.right, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = c.muted; ctx.fillText(graph.reference.label, plot.left + 3, Math.max(12, y - 4)); }
    ctx.fillStyle = c.text; ctx.font = "10px system-ui"; ctx.fillText(graph.xLabel, Math.max(plot.left, (plot.left + plot.right) / 2 - 38), height - 5); ctx.save(); ctx.translate(11, (plot.top + plot.bottom) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(graph.yLabel, -42, 0); ctx.restore();
    if (graph.series.length > 1) { graph.series.forEach((series, index) => { ctx.fillStyle = index % 2 ? c.blue : c.gold; ctx.fillRect(plot.left + index * 110, 3, 8, 8); ctx.fillStyle = c.muted; ctx.fillText(series.label, plot.left + index * 110 + 12, 11); }); }
    state.graph = graph; state.plot = { ...plot, xMin, xMax };
  }

  const readoutDefinitions = {
    mru: [["x", "Posição", "m"], ["v", "Velocidade", "m/s"], ["a", "Aceleração", "m/s²"]],
    muv: [["x", "Posição", "m"], ["v", "Velocidade", "m/s"], ["a", "Aceleração", "m/s²"]],
    newton: [["force", "Força aplicada", "N"], ["friction", "Atrito resultante", "N"], ["normal", "Força normal", "N"], ["a", "Aceleração", "m/s²"], ["x", "Deslocamento", "m"]],
    energy: [["kinetic", "Energia cinética", "J"], ["potential", "Energia potencial", "J"], ["total", "Energia mecânica", "J"], ["v", "Velocidade", "m/s"]],
    collision: [["v1", "Velocidade carrinho 1", "m/s"], ["v2", "Velocidade carrinho 2", "m/s"], ["momentum", "Momento linear total", "kg·m/s"], ["kinetic", "Energia cinética total", "J"]],
    spring: [["x", "Posição", "m"], ["v", "Velocidade", "m/s"], ["kinetic", "Energia cinética", "J"], ["potential", "Energia potencial elástica", "J"], ["period", "Período", "s"]],
    wave: [["y", "Deslocamento no marcador", "m"], ["waveSpeed", "Velocidade da onda", "m/s"], ["wavelength", "Comprimento de onda", "m"], ["frequency", "Frequência", "Hz"]],
    ohm: [["voltage", "Tensão", "V"], ["resistance", "Resistência", "Ω"], ["current", "Corrente", "A"], ["power", "Potência", "W"]],
    lens: [["imageDistance", "Distância da imagem", "m"], ["magnification", "Ampliação", "adimensional"], ["f", "Distância focal", "m"]],
    "optics-reflection": [["objectDistance", "Distância do corpo/lanterna", "m"], ["imageDistance", "Distância da imagem ao espelho", "m"], ["objectImageSeparation", "Corpo ↔ imagem", "m"], ["objectHeight", "Altura do corpo", "m"], ["imageHeight", "Altura da imagem", "m"], ["imageNature", "Natureza da imagem", ""], ["orientation", "Orientação", ""], ["imageScale", "Tamanho relativo", ""], ["angleIncident", "Ângulo de incidência", "°"], ["angleReflected", "Ângulo refletido", "°"]],
    "optics-refraction": [["angleIncident", "Ângulo no meio 1", "°"], ["angleTransmitted", "Ângulo no meio 2", "°"], ["speed1", "Velocidade no meio 1", "m/s"], ["speed2", "Velocidade no meio 2", "m/s"], ["wavelength1Nm", "Comprimento de onda no meio 1", "nm"], ["wavelength2Nm", "Comprimento de onda no meio 2", "nm"], ["frequencyTHz", "Frequência constante", "THz"], ["criticalAngle", "Ângulo crítico", "°"]],
    "optics-concave-mirror": [["radius", "Raio de curvatura", "m"], ["focalLength", "Distância focal", "m"], ["objectDistance", "Distância do corpo/lanterna", "m"], ["imageDistance", "Distância da imagem", "m"], ["objectHeight", "Altura do corpo", "m"], ["imageHeight", "Altura da imagem", "m"], ["magnification", "Aumento linear", "adimensional"], ["imageNature", "Natureza da imagem", ""], ["orientation", "Orientação", ""], ["imageScale", "Tamanho relativo", ""], ["objectImageSeparation", "Corpo ↔ imagem", "m"]],
    "optics-concave-parabolic-mirror": [["radius", "Raio de curvatura no vértice Rᵥ", "m"], ["focalLength", "Distância focal", "m"], ["objectDistance", "Distância do corpo/lanterna", "m"], ["imageDistance", "Distância da imagem", "m"], ["objectHeight", "Altura do corpo", "m"], ["imageHeight", "Altura da imagem", "m"], ["magnification", "Aumento linear", "adimensional"], ["imageNature", "Natureza da imagem", ""], ["orientation", "Orientação", ""], ["imageScale", "Tamanho relativo", ""]],
    "optics-convex-mirror": [["radius", "Raio de curvatura", "m"], ["focalLength", "Distância focal", "m"], ["objectDistance", "Distância do corpo/lanterna", "m"], ["imageDistance", "Distância da imagem", "m"], ["objectHeight", "Altura do corpo", "m"], ["imageHeight", "Altura da imagem", "m"], ["magnification", "Aumento linear", "adimensional"], ["imageNature", "Natureza da imagem", ""], ["orientation", "Orientação", ""], ["imageScale", "Tamanho relativo", ""], ["objectImageSeparation", "Corpo ↔ imagem", "m"]],
    calorimetry: [["temperature1", "Temperatura do corpo quente", "°C"], ["temperature2", "Temperatura do corpo frio", "°C"], ["equilibrium", "Equilíbrio previsto", "°C"], ["energyBalance", "Balanço de energia", "J"]],
    field: [["electricField", "Campo elétrico Eₓ", "N/C"], ["xProbe", "Posição do marcador", "m"], ["q1", "Carga 1", "nC"], ["q2", "Carga 2", "nC"]]
  };

  function renderReadouts(values) {
    const definitions = (readoutDefinitions[state.id] || []).map(([key, label, unit]) => [
      key,
      MIRROR_EXPERIMENTS.has(state.id) && state.mode !== "human"
        ? key === "objectDistance" ? "Distância da fonte"
          : key === "objectHeight" ? "Altura da fonte"
            : key === "imageHeight" ? "Altura da imagem da fonte"
              : key === "objectImageSeparation" ? "Fonte ↔ imagem" : label
        : MIRROR_EXPERIMENTS.has(state.id) && key === "objectDistance" ? "Distância do corpo"
          : MIRROR_EXPERIMENTS.has(state.id) && key === "objectHeight" ? "Altura do corpo"
            : state.id === "optics-convex-mirror" && key === "radius" ? "Raio assinado R"
              : label,
      unit
    ]);
    const plane = state.id === "optics-reflection";
    if (plane) definitions.push(
      ["objectX", "Objeto x", "m"], ["objectY", "Objeto y", "m"], ["imageX", "Imagem x", "m"], ["imageY", "Imagem y", "m"],
      ["hitX", "Incidência x", "m"], ["hitY", "Incidência y", "m"], ["normalX", "Normal nₓ", ""], ["normalY", "Normal nᵧ", ""],
      ["reflectedDirectionX", "Raio refletido dₓ", ""], ["reflectedDirectionY", "Raio refletido dᵧ", ""]
    );
    else definitions.push(
      ["focusX", "Foco paraxial x", "m"], ["focusY", "Foco paraxial y", "m"], ["centerX", "Centro x", "m"], ["centerY", "Centro y", "m"],
      ["imageX", "Imagem x", "m"], ["imageY", "Imagem y", "m"], ["hitX", "Incidência x", "m"], ["hitY", "Incidência y", "m"],
      ["normalX", "Normal nₓ", ""], ["normalY", "Normal nᵧ", ""], ["reflectedDirectionX", "Raio refletido dₓ", ""], ["reflectedDirectionY", "Raio refletido dᵧ", ""],
      ["angleIncident", "Ângulo de incidência", "°"], ["angleReflected", "Ângulo de reflexão", "°"]
    );
    if (state.id === "optics-concave-mirror" || state.id === "optics-concave-parabolic-mirror") {
      definitions.push(["aperture", "Semiabertura a", "m"], ["rayModel", "Modelo dos raios", ""]);
      if (values.rayModel === "Traçado exato") definitions.push(["exactImageBlurRadius", "Raio RMS do melhor foco", "m"], ["paraxialImageDistance", "Distância paraxial prevista", "m"]);
    }
    const levelOrder = { basic: 0, intermediate: 1, advanced: 2 };
    const level = state.parameters.didacticMode || "intermediate";
    const levelForReadout = (key) => ["imageDistance", "imageHeight", "imageNature", "orientation", "imageScale"].includes(key) ? "basic"
      : ["objectDistance", "objectHeight", "magnification", "focalLength", "radius"].includes(key) ? "intermediate" : "advanced";
    $("#workspace-readouts").innerHTML = definitions
      .filter(([key]) => !MIRROR_EXPERIMENTS.has(state.id) || levelOrder[levelForReadout(key)] <= levelOrder[level])
      .map(([key, label, unit]) => `<div><span>${label}</span><b>${fmt(values[key])} ${unit}</b></div>`).join("");
    $("#workspace-time-label").textContent = durationFor(state.id, state.parameters) ? `t = ${fmt(state.time)} ${currentTimeUnit()}` : "modelo estático";
  }

  function drawMirrorComparison() {
    const sphericalCanvas = $("#mirror-comparison-spherical");
    const parabolicCanvas = $("#mirror-comparison-parabolic");
    if (!sphericalCanvas || !parabolicCanvas) return;
    const current = state.parameters;
    const focalLength = state.id === "optics-concave-mirror"
      ? Number(current.radius) / 2
      : Number(current.focalLength);
    const radius = focalLength * 2;
    const apertureRatio = Number(current.apertureRatio ?? 0.55);
    const common = {
      experimentMode: "lantern", beamMode: "parallel", objectDistance: Math.max(Number(current.objectDistance) || 0, radius * 2 + 1, 3),
      objectHeight: 0, flashlightHeight: 0, flashlightAngle: 0, beamOpening: 20, particleCount: 1,
      wavelengthNm: Number(current.wavelengthNm ?? 550), apertureRatio, concaveModel: "exact",
      showGrid: current.showGrid !== false, showLabels: current.showLabels !== false,
      highContrast: current.highContrast === true, showParticles: false, showRays: true,
      showNormal: false, showAngles: false, showTrails: false, showLanternImage: false, beamIntensity: 1
    };
    const scenes = [
      { canvas: sphericalCanvas, id: "optics-concave-mirror", parameters: { ...common, radius } },
      { canvas: parabolicCanvas, id: "optics-concave-parabolic-mirror", parameters: { ...common, radius, focalLength } }
    ];
    const colors = palette();
    for (const scene of scenes) {
      const context = scene.canvas.getContext("2d");
      const size = prepareCanvas(scene.canvas, context);
      const model = opticalModelFor(scene.id, scene.parameters, state.time);
      drawOpticalScene(context, size.width, size.height, scene.id, scene.parameters, model, colors);
    }
  }

  function render(options = {}) {
    const model = stateAt(state.id, state.parameters, state.time);
    drawScene(state.id, state.parameters, model);
    if (state.parameters.compareMirrors && (state.id === "optics-concave-mirror" || state.id === "optics-concave-parabolic-mirror")) drawMirrorComparison();
    if (!options.skipGraph) drawGraph(state.id, state.parameters, state.time);
    if (!options.skipReadouts) renderReadouts(model.values);
    if (!options.skipTimeControls) updateTimeControls();
  }

  window.addEventListener("diario-optics-camera-change", (event) => {
    if (!state.id?.startsWith("optics-")) return;
    const camera = event.detail || {};
    state.opticalCamera = {
      x: Number.isFinite(Number(camera.x)) ? Number(camera.x) : 0,
      y: Number.isFinite(Number(camera.y)) ? Number(camera.y) : 0,
      zoom: Number.isFinite(Number(camera.zoom)) ? Number(camera.zoom) : 1
    };
    try { render({ skipGraph: true, skipReadouts: true, skipTimeControls: true }); }
    catch (error) { showError(error); }
  });

  function showError(error) {
    stop();
    $("#workspace-status").textContent = `Não foi possível atualizar esta simulação: ${error.message}`;
  }

  const scheduleWorkspaceRender = () => {
    if (!state.id || workspace.hidden) return;
    requestAnimationFrame(() => {
      if (!state.id || workspace.hidden) return;
      try { render(); } catch (error) { showError(error); }
    });
  };
  if (typeof ResizeObserver !== "undefined") {
    const workspaceResizeObserver = new ResizeObserver(scheduleWorkspaceRender);
    [workspace, canvas.parentElement, graphCanvas.parentElement].filter(Boolean).forEach((element) => workspaceResizeObserver.observe(element));
  }
  window.addEventListener("resize", scheduleWorkspaceRender, { passive: true });

  function graphSelection(x) {
    const id = state.id;
    if (["mru", "muv", "newton", "energy", "collision", "spring", "calorimetry", "optics-reflection", "optics-refraction", "optics-concave-mirror", "optics-concave-parabolic-mirror", "optics-convex-mirror"].includes(id)) {
      state.time = Math.max(0, Math.min(durationFor(id, state.parameters), x)); stop(false); updateTimeControls();
    } else {
      const key = { wave: "xProbe", lens: "objectDistance", field: "xProbe", ohm: "voltage" }[id];
      if (!key) return;
      const control = experimentById.get(id).controls.find((item) => item.id === key);
      const input = $(`#control-${key}`);
      const min = Math.max(Number(input.min), state.plot.xMin); const max = Math.min(Number(input.max), state.plot.xMax);
      const value = Math.max(min, Math.min(max, x));
      setParameter(control, value);
    }
    try { render(); } catch (error) { showError(error); }
  }
  let opticalDrag = null;
  let opticalDragFrame = 0;
  let opticalDragWasRunning = false;

  function opticalCameraView(bounds, width, height, camera = state.opticalCamera) {
    const base = opticalViewFor(bounds, width, height);
    const zoom = Math.max(0.01, Number(camera?.zoom) || 1);
    const x = Number(camera?.x) || 0, y = Number(camera?.y) || 0;
    return {
      ...base,
      camera: { x, y, zoom },
      toScreen(point) {
        const screen = base.toScreen(point);
        return { x: x + screen.x * zoom, y: y + screen.y * zoom };
      },
      toWorld(point) {
        return base.toWorld({ x: (point.x - x) / zoom, y: (point.y - y) / zoom });
      }
    };
  }

  function pointerCanvasPoint(event, view) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * view.width / Math.max(1, rect.width),
      y: (event.clientY - rect.top) * view.height / Math.max(1, rect.height)
    };
  }

  function pointerWorldPoint(event, view) {
    return view.toWorld(pointerCanvasPoint(event, view));
  }

  function beginOpticalDrag(kind, event, model, view, extra = {}) {
    const pointer = pointerWorldPoint(event, view);
    const controls = controlsForExperiment(experimentById.get(state.id));
    opticalDrag = {
      kind, pointerId: event.pointerId, view, controls, geometry: model.geometry,
      grabOffset: extra.anchor ? { x: extra.anchor.x - pointer.x, y: extra.anchor.y - pointer.y } : { x: 0, y: 0 },
      hit: extra.hit || model.geometry.flashlight?.primaryInteraction?.hit || model.geometry.hit,
      endSign: extra.endSign || 1,
      lastPointer: { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY }
    };
    opticalDragWasRunning = state.running;
    if (state.running) stop(false);
    state.time = 0;
    event.preventDefault();
    try { canvas.setPointerCapture(event.pointerId); } catch {}
    canvas.style.cursor = "grabbing";
    $("#workspace-status").textContent = kind === "lantern"
      ? "Arraste a lanterna para reposicionar a fonte luminosa."
      : "Arraste o elemento para ajustar sua posição.";
  }

  function setOpticalDragParameters(updates) {
    if (!opticalDrag) return false;
    const experiment = experimentById.get(state.id);
    const controls = new Map([
      ...(experiment?.controls || []),
      ...opticalDrag.controls
    ].map((control) => [control.id, control]));
    let changed = false;
    for (const [id, rawValue] of updates) {
      const control = controls.get(id);
      if (!control) continue;
      const range = $(`#control-${id}`);
      const minimum = Number(range?.min ?? control.min);
      const maximum = Number(range?.max ?? control.max);
      if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) continue;
      const value = Math.max(minimum, Math.min(maximum, Number(rawValue)));
      if (!Number.isFinite(value)) continue;
      const smoothValue = Math.round(value * 10000) / 10000;
      if (Math.abs((Number(state.parameters[id]) || 0) - smoothValue) < 0.00005) continue;
      state.parameters[id] = smoothValue;
      const numeric = $(`#control-number-${id}`);
      const output = $(`#control-out-${id}`);
      if (range) range.value = String(smoothValue);
      if (numeric) numeric.value = String(smoothValue);
      if (output) output.textContent = `${formatControlValue(smoothValue, range?.step || control.step)} ${control.unit}`;
      changed = true;
    }
    if (changed) state.time = 0;
    return changed;
  }

  function updateOpticalDrag(pointer) {
    if (!opticalDrag || !pointer || pointer.pointerId !== opticalDrag.pointerId) return;
    if (canvas.classList.contains("lab-view-multitouch")) {
      finishOpticalDrag(null, false);
      return;
    }
    const drag = opticalDrag;
    const model = stateAt(state.id, state.parameters, 0);
    const point = pointerWorldPoint(pointer, drag.view);
    const world = { x: point.x + drag.grabOffset.x, y: point.y + drag.grabOffset.y };
    const geometry = model.geometry;
    const center = geometry.center;
    let updates = [];

    if (drag.kind === "body-position") {
      const distance = state.id === "optics-reflection"
        ? (world.x - center.x) * geometry.normal.x + (world.y - center.y) * geometry.normal.y
        : -world.x;
      updates = [["objectDistance", distance]];
    } else if (drag.kind === "body-height") {
      updates = [["objectHeight", world.y - geometry.objectBase.y]];
    } else if (drag.kind === "lantern") {
      if (state.id === "optics-reflection") {
        const hit = drag.hit || geometry.hit;
        const dx = hit.x - world.x;
        const dy = hit.y - world.y;
        updates = [
          ["sourceDistance", Math.hypot(dx, dy)],
          ["incidenceAngle", Math.atan2(dy, dx) * 180 / Math.PI],
          ["flashlightAngle", 0]
        ];
      } else {
        updates = [["objectDistance", -world.x], ["flashlightHeight", world.y]];
      }
    } else if (drag.kind === "source") {
      const hit = drag.hit || geometry.hit;
      const towardHit = { x: hit.x - world.x, y: hit.y - world.y };
      updates = [
        ["incidenceAngle", Math.atan2(towardHit.y, towardHit.x) * 180 / Math.PI],
        ["sourceDistance", Math.hypot(towardHit.x, towardHit.y)]
      ];
    } else if (drag.kind === "move") {
      updates = [["mirrorX", world.x], ["mirrorY", world.y]];
    } else if (drag.kind === "tilt") {
      const dx = (world.x - center.x) * drag.endSign;
      const dy = (world.y - center.y) * drag.endSign;
      updates = [["mirrorTilt", Math.atan2(-dx, dy) * 180 / Math.PI]];
    } else if (drag.kind === "impact") {
      const tangent = geometry.tangent;
      updates = [["impactOffset", (world.x - center.x) * tangent.x + (world.y - center.y) * tangent.y]];
    }

    if (setOpticalDragParameters(updates)) {
      try { render({ skipGraph: true, skipReadouts: true, skipTimeControls: true }); }
      catch (error) { showError(error); }
    }
  }

  function queueOpticalDrag(event) {
    if (!opticalDrag || event.pointerId !== opticalDrag.pointerId) return;
    opticalDrag.lastPointer = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY };
    if (opticalDragFrame) return;
    opticalDragFrame = requestAnimationFrame(() => {
      opticalDragFrame = 0;
      const drag = opticalDrag;
      if (drag) updateOpticalDrag(drag.lastPointer);
    });
  }

  function finishOpticalDrag(event, resume = true) {
    if (!opticalDrag) return;
    if (event && event.pointerId === opticalDrag.pointerId) {
      opticalDrag.lastPointer = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY };
    }
    if (opticalDragFrame) {
      cancelAnimationFrame(opticalDragFrame);
      opticalDragFrame = 0;
    }
    const drag = opticalDrag;
    if (drag.lastPointer) updateOpticalDrag(drag.lastPointer);
    if (opticalDrag) {
      state.opticalBounds = drag.view.bounds;
      opticalDrag = null;
    }
    canvas.style.cursor = "grab";
    try { if (canvas.hasPointerCapture(drag.pointerId)) canvas.releasePointerCapture(drag.pointerId); } catch {}
    try { render(); } catch (error) { showError(error); }
    if (resume && opticalDragWasRunning) {
      opticalDragWasRunning = false;
      $("#workspace-play")?.click();
    } else {
      opticalDragWasRunning = false;
    }
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!MIRROR_EXPERIMENTS.has(state.id) || event.button !== 0 || event.shiftKey || event.altKey
      || canvas.classList.contains("lab-view-pan-mode") || canvas.classList.contains("lab-view-multitouch")) return;
    const model = stateAt(state.id, state.parameters, state.time);
    const rect = canvas.getBoundingClientRect();
    const view = opticalCameraView(state.opticalBounds || model.geometry.bounds, canvas.clientWidth || rect.width, canvas.clientHeight || rect.height, state.opticalCamera);
    const point = pointerCanvasPoint(event, view);
    const near = (handle, tolerance = 30) => {
      if (!handle) return false;
      const screen = view.toScreen(handle);
      return Math.hypot(screen.x - point.x, screen.y - point.y) < tolerance;
    };

    if (state.mode === "human") {
      const base = model.geometry.objectBase;
      const tip = model.geometry.object;
      if (base && tip) {
        if (near(tip, 32)) beginOpticalDrag("body-height", event, model, view, { anchor: tip });
        else if (near(base, 32) || near({ x: (base.x + tip.x) / 2, y: (base.y + tip.y) / 2 }, 28)) {
          beginOpticalDrag("body-position", event, model, view, { anchor: base });
        } else return;
        return;
      }
    } else if (model.geometry.flashlight?.source && near(model.geometry.flashlight.source, 36)) {
      beginOpticalDrag("lantern", event, model, view, { anchor: model.geometry.flashlight.source });
      return;
    }

    if (state.id !== "optics-reflection") return;
    const handles = model.geometry.handles || {};
    if (near(handles.top, 26)) beginOpticalDrag("tilt", event, model, view, { anchor: handles.top, endSign: 1 });
    else if (near(handles.bottom, 26)) beginOpticalDrag("tilt", event, model, view, { anchor: handles.bottom, endSign: -1 });
    else if (near(handles.center, 26)) beginOpticalDrag("move", event, model, view, { anchor: handles.center });
    else if (near(handles.hit, 26)) beginOpticalDrag("impact", event, model, view, { anchor: handles.hit });
    else if (near(handles.source, 32)) beginOpticalDrag("source", event, model, view, { anchor: handles.source });
  });

  canvas.addEventListener("pointermove", queueOpticalDrag);
  canvas.addEventListener("pointerup", (event) => finishOpticalDrag(event));
  canvas.addEventListener("pointercancel", (event) => finishOpticalDrag(event));
  canvas.addEventListener("lostpointercapture", () => finishOpticalDrag(null));

  graphCanvas.addEventListener("click", (event) => {
    if (!state.plot) return;
    const rect = graphCanvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    if (x < state.plot.left || x > state.plot.right) return;
    graphSelection(state.plot.xMin + (x - state.plot.left) / (state.plot.right - state.plot.left) * (state.plot.xMax - state.plot.xMin));
  });
  graphCanvas.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = (state.plot.xMax - state.plot.xMin) / 100 * (event.shiftKey ? 10 : 1);
    const current = ["mru", "muv", "newton", "energy", "collision", "spring", "calorimetry", "optics-reflection", "optics-refraction", "optics-concave-mirror", "optics-convex-mirror"].includes(state.id) ? state.time : Number(state.parameters[{ wave: "xProbe", lens: "objectDistance", field: "xProbe", ohm: "voltage" }[state.id]]);
    graphSelection(current + (event.key === "ArrowRight" ? step : -step));
  });

  $("#workspace-record").addEventListener("click", () => {
    const record = sampleValues(state.id, state.parameters, state.time);
    state.records.push(record);
    updateRecords();
    $("#workspace-status").textContent = `Medição ${state.records.length} registrada no instante ${fmt(state.time)} ${currentTimeUnit()}.`;
  });
  $("#workspace-export").addEventListener("click", () => {
    if (!state.records.length) return;
    const keys = [...new Set(state.records.flatMap((row) => Object.keys(row)))];
    const csv = [keys.join(","), ...state.records.map((row) => keys.map((key) => {
      const value = row[key];
      return typeof value === "string" ? `"${value.replaceAll('"', '""')}"` : Number.isFinite(value) ? String(value) : "";
    }).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `medicoes-${state.id}.csv`; link.click(); URL.revokeObjectURL(url);
  });

  function updateRecords() {
    const head = $("#workspace-table-head"); const body = $("#workspace-table-body");
    const keys = state.records.length ? [...new Set(state.records.flatMap((row) => Object.keys(row)))] : ["time"];
    const headings = { time: `Tempo (${currentTimeUnit()})`, x: "x (m)", v: "v (m/s)", a: "a (m/s²)", y: "y (m)", force: "Força (N)", friction: "Atrito (N)", normal: "Normal (N)", s: "Percurso (m)", kinetic: "E cinética (J)", potential: "E potencial (J)", total: "E total (J)", x1: "x₁ (m)", x2: "x₂ (m)", v1: "v₁ (m/s)", v2: "v₂ (m/s)", momentum: "Momento (kg·m/s)", period: "Período (s)", waveSpeed: "v onda (m/s)", wavelength: "λ (m)", frequency: "f (Hz)", voltage: "V (V)", resistance: "R (Ω)", current: "I (A)", power: "P (W)", imageDistance: "dᵢ (m)", magnification: "Ampliação", f: "foco (m)", temperature1: "T₁ (°C)", temperature2: "T₂ (°C)", equilibrium: "T equilíbrio (°C)", energyBalance: "Balanço (J)", electricField: "Eₓ (N/C)", xProbe: "x marcador (m)", q1: "q₁ (nC)", q2: "q₂ (nC)", restitution: "Restituição", kineticBefore: "E antes (J)", kineticAfter: "E depois (J)", momentumBefore: "p antes", momentumAfter: "p depois", collisionTime: "t colisão (s)", singular: "Singularidade", image: "Imagem", omega: "ω (rad/s)", angleIncident: "Ângulo incidente (°)", angleReflected: "Ângulo refletido (°)", angleTransmitted: "Ângulo refratado (°)", index1: "Índice n₁", index2: "Índice n₂", criticalAngle: "Ângulo crítico (°)", wavelengthVacuumNm: "λ no vácuo (nm)", wavelength1Nm: "λ no meio 1 (nm)", wavelength2Nm: "λ no meio 2 (nm)", frequencyTHz: "Frequência (THz)", speed: "Velocidade da luz (m/s)", speed1: "Velocidade no meio 1 (m/s)", speed2: "Velocidade no meio 2 (m/s)", pathPosition: "Posição do marcador (m)", pathLength: "Comprimento do feixe (m)", totalInternalReflection: "Reflexão total", radius: "Raio assinado (m)" };
    head.innerHTML = `<tr>${keys.map((key) => `<th scope="col">${headings[key] || key}</th>`).join("")}</tr>`;
    body.innerHTML = state.records.map((row) => `<tr>${keys.map((key) => `<td>${typeof row[key] === "boolean" ? (row[key] ? "sim" : "não") : typeof row[key] === "number" ? fmt(row[key], 3) : row[key] ?? "—"}</td>`).join("")}</tr>`).join("");
    $("#workspace-export").disabled = !state.records.length;
    $("#workspace-table-caption").textContent = state.records.length ? `${state.records.length} medição(ões) simulada(s); valores calculados, não observações de experimento real.` : "Medições simuladas; não são observações de um experimento real.";
  }

  const resizeObserver = new ResizeObserver(() => { if (state.id && !workspace.hidden) { try { render(); } catch { /* O próximo evento de controle informará erros do modelo. */ } } });
  resizeObserver.observe(workspace);
  if (experimentById.has(topicId)) selectExperiment(topicId);
  else {
    workspace.hidden = true;
    $("#lab-topic-not-found").hidden = false;
    $("#lab-topic-kicker").textContent = "LABORATÓRIO VIRTUAL DE FÍSICA";
    $("#lab-topic-name").textContent = "Experimento não encontrado";
    $("#lab-topic-description").textContent = "Escolha um tópico no catálogo para abrir a simulação.";
    document.title = "Experimento não encontrado — Laboratório de Física";
  }
  window.addEventListener("beforeunload", () => { stop(); resizeObserver.disconnect(); });
}

