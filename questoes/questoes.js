import {filterQuestions,filterByView,sortQuestions as sortQuestionList,recordAnswer,toggleFavorite,summarizeProgress,normalizeQuestionList,loadProgress,saveProgress} from "./questoes-core.mjs?v=ufsc-somatorio-20261103-1";
import {supabasePromise} from "/src-supabase.js?v=single-client-20261130-1";
import "./questoes-data.js?v=questoes-sem-autoral-20261029-1";

(() => {
  "use strict";

  let allQuestions = Array.isArray(window.DIARIO_QUESTIONS) ? window.DIARIO_QUESTIONS.flat(Infinity) : [];
  const allowedLabs = new Set(["/laboratorio-movimento-retilineo/","/laboratorio-mru/","/laboratorio-mruv/","/laboratorio-espelhos/","/laboratorio-magnetismo/"]);
  const localQuestionFigures = {
    "419cde9d-839c-49c4-b111-a1d1cfd95f75":[{src:"/questoes/imagens/ita-misseis-2020.svg",alt:"Esquema didático do alvo em movimento e das trajetórias dos dois mísseis; fora de escala."}],
    "5513e8aa-0cae-4bc5-92ca-96f8b3311fe8":[{src:"/questoes/imagens/fuvest-ciclo-pv-2015.svg",alt:"Diagrama p-V do ciclo triangular descrito no enunciado."}],
    "e22cc610-98bf-44e5-aa8e-c9b882f79d03":[{src:"/questoes/imagens/uerj-campo-eletrico-pontos.svg",alt:"Pontos I a IV alinhados no sentido do campo elétrico uniforme."}],
    "e6abd983-48e7-403a-927b-cf6bc31912d6":[{src:"/questoes/imagens/fuvest-trajetorias-pv-2019.svg",alt:"Esquema p-V de três trajetórias entre os mesmos estados, com C acima de B e B acima de A."}],
    "87165235-09a4-499b-909b-ce801271e9de":[{src:"/questoes/imagens/ufrgs-ciclos-pv-2022.svg",alt:"Esquema p-V mostrando os sentidos dos quatro ciclos."}],
    "6fabcb18-45dd-4b48-b7a2-dabcbbcf133f":[{src:"/questoes/imagens/fuvest-ciclo-adiabatico-2024.svg",alt:"Esquema qualitativo das etapas adiabáticas e isovolumétricas do ciclo."}],
    "08482649-c19f-4d58-bf9d-c1d33134c71e":[{src:"/questoes/imagens/enem-absorcao-tecidos-2017.svg",alt:"Gráfico qualitativo de absorção por melanina, oxi-hemoglobina e água."}]
  };
  const pageSize = 6;
  const storageKey = "diario-bns-questoes-v1";
  const filterConfig = [
    {key:"disciplina",label:"Disciplina",field:"discipline"},
    {key:"assunto",label:"Assunto",field:"subject"},
    {key:"banca",label:"Banca",field:"bank"},
    {key:"instituicao",label:"Instituição",field:"institution"},
    {key:"ano",label:"Ano",field:"year"},
    {key:"dificuldade",label:"Dificuldade",field:"difficulty"}
  ];
  const filterSets = Object.fromEntries(filterConfig.map(item => [item.key,new Set()]));
  const el = id => document.getElementById(id);
  const questionList = el("question-list");
  const filtersRoot = el("question-filters");
  const searchInput = el("question-search");
  const questionCount = el("question-count");
  const pagination = el("question-pagination");
  const emptyPanel = el("question-empty");
  const imageDialog = el("question-image-dialog");
  const progressBar = document.querySelector(".q-progress-bar");
  let progressStorage = null;
  try { progressStorage = window.localStorage; } catch {}
  let state = loadProgress(progressStorage,storageKey);

  const eliminatedOptionsStorageKey = "diario-bns-questoes-eliminadas-v1";
  let eliminatedOptionsState = null;
  function getEliminatedOptionsState() {
    if (eliminatedOptionsState) return eliminatedOptionsState;
    eliminatedOptionsState = {};
    try {
      const saved = JSON.parse(progressStorage?.getItem(eliminatedOptionsStorageKey) || "{}");
      if (saved && typeof saved === "object" && !Array.isArray(saved)) {
        for (const [questionId, letters] of Object.entries(saved)) {
          if (Array.isArray(letters)) {
            eliminatedOptionsState[questionId] = letters.filter(letter => typeof letter === "string");
          }
        }
      }
    } catch {}
    return eliminatedOptionsState;
  }
  function setOptionEliminated(questionId, letter, eliminated) {
    const key = String(questionId);
    const options = new Set(getEliminatedOptionsState()[key] || []);
    if (eliminated) options.add(String(letter));
    else options.delete(String(letter));
    if (options.size) getEliminatedOptionsState()[key] = [...options];
    else delete getEliminatedOptionsState()[key];
    try {
      progressStorage?.setItem(eliminatedOptionsStorageKey, JSON.stringify(getEliminatedOptionsState()));
    } catch {}
  }

  let activeView = "all";
  let currentPage = 1;
  let paginationWindowStart = 1;
  let paginationWindowExpanded = false;
  let searchTimer = 0;
  let quizSession = null;
  let listaAtiva = null; // lista de exercícios aberta por ?lista=<id>
  let quizTimer = 0;
  const simulations = allowedLabs;

  function saveState() {
    if (!saveProgress(progressStorage,storageKey,state)) setStatus("O navegador não permitiu salvar o progresso local.");
  }
  function setStatus(message) { questionCount.textContent = message; }
  function showQuestionLoadError(error) {
    console.error("Não foi possível carregar as questões.",error);
    if (questions.length === 0) {
      questionList.replaceChildren();
      questionList.hidden = true;
      emptyPanel.hidden = true;
    }
    questionCount.replaceChildren(document.createTextNode("Não foi possível carregar as questões. Confira sua conexão e tente novamente. "));
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "q-button q-button-outline";
    retry.textContent = "Tentar novamente";
    retry.addEventListener("click",() => {
      retry.disabled = true;
      retry.textContent = "Carregando…";
      setStatus("Carregando questões…");
      loadPublishedQuestions().catch(showQuestionLoadError);
    },{once:true});
    questionCount.append(retry);
  }

  function questionRecord(question) {
    const value = state.answers[question.id];
    if (!value || typeof value !== "object") return {attempts:0,correct:0,lastCorrect:null,selectedLetter:null};
    return {
      attempts:Number.isFinite(value.attempts) ? Math.max(0,value.attempts) : 0,
      correct:Number.isFinite(value.correct) ? Math.max(0,value.correct) : 0,
      lastCorrect:typeof value.lastCorrect === "boolean" ? value.lastCorrect : null,
      selectedLetter:typeof value.selectedLetter === "string" ? value.selectedLetter : null
    };
  }
  let validation = normalizeQuestionList(allQuestions);
  let questions = validation.questions;

  function uniqueOptions(field) {
    return [...new Set(questions.map(question => question[field]).filter(value => value !== null && value !== undefined && String(value).trim() !== "").map(String))]
      .sort((a,b) => {
        if (/^\d+$/.test(a) && /^\d+$/.test(b)) return Number(b)-Number(a);
        return a.localeCompare(b,"pt-BR",{numeric:true,sensitivity:"base"});
      });
  }
  function readUrlFilters() {
    const params = new URLSearchParams(location.search);
    searchInput.value = params.get("q") || "";
    for (const item of filterConfig) {
      filterSets[item.key].clear();
      (params.get(item.key) || "").split(",").filter(Boolean).forEach(value => filterSets[item.key].add(value));
    }
  }
  function updateUrl() {
    const url = new URL(location.href);
    url.search = "";
    if (listaAtiva) url.searchParams.set("lista",listaAtiva.id);
    const query = searchInput.value.trim();
    if (query) url.searchParams.set("q",query);
    for (const item of filterConfig) {
      const selected = [...filterSets[item.key]];
      if (selected.length) url.searchParams.set(item.key,selected.join(","));
    }
    history.replaceState(history.state,"",url.pathname + url.search + url.hash);
  }
  function renderFilters() {
    filtersRoot.replaceChildren();
    for (const item of filterConfig) {
      const details = document.createElement("details");
      details.className = "q-filter";
      details.dataset.filterKey = item.key;
      const summary = document.createElement("summary");
      const label = document.createElement("span");
      label.className = "q-filter-label";
      label.textContent = item.label;
      const selectedCount = document.createElement("span");
      selectedCount.className = "q-filter-selected";
      selectedCount.dataset.selectedCount = item.key;
      summary.append(label,selectedCount);
      const menu = document.createElement("div");
      menu.className = "q-filter-menu";
      menu.addEventListener("click",event => event.stopPropagation());
      const optionSearch = document.createElement("input");
      optionSearch.type = "search";
      optionSearch.className = "q-filter-option-search";
      optionSearch.placeholder = "Buscar " + item.label.toLocaleLowerCase("pt-BR") + "…";
      optionSearch.setAttribute("aria-label","Buscar opções de " + item.label.toLocaleLowerCase("pt-BR"));
      const options = document.createElement("div");
      options.className = "q-filter-options";
      options.setAttribute("role","group");
      options.setAttribute("aria-label",item.label);
      for (const value of uniqueOptions(item.field)) {
        const optionLabel = document.createElement("label");
        optionLabel.className = "q-filter-option";
        optionLabel.dataset.optionText = value.toLocaleLowerCase("pt-BR");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.value = value;
        checkbox.checked = filterSets[item.key].has(value);
        checkbox.addEventListener("change",() => {
          if (checkbox.checked) filterSets[item.key].add(value);
          else filterSets[item.key].delete(value);
          currentPage = 1;
          updateFilterCount();
          updateUrl();
          renderQuestions();
        });
        const text = document.createElement("span");
        text.textContent = value;
        optionLabel.append(checkbox,text);
        options.append(optionLabel);
      }
      if (!options.children.length) {
        const note = document.createElement("p");
        note.className = "q-filter-empty";
        note.textContent = "Nenhuma opção cadastrada.";
        options.append(note);
      }
      optionSearch.addEventListener("input",() => {
        const query = optionSearch.value.trim().toLocaleLowerCase("pt-BR");
        for (const option of options.querySelectorAll(".q-filter-option")) option.hidden = !option.dataset.optionText.includes(query);
      });
      menu.append(optionSearch,options);
      details.append(summary,menu);
      details.addEventListener("toggle",() => {
        if (details.open) {
          for (const other of filtersRoot.querySelectorAll(".q-filter[open]")) if (other !== details) other.open = false;
          optionSearch.focus({preventScroll:true});
        }
      });
      filtersRoot.append(details);
    }
    updateFilterCount();
  }
  function updateFilterCount() {
    let count = searchInput.value.trim() ? 1 : 0;
    for (const item of filterConfig) {
      const selected = filterSets[item.key];
      count += selected.size;
      const badge = document.querySelector('[data-selected-count="' + item.key + '"]');
      if (badge) badge.textContent = selected.size ? selected.size + " selecionado" + (selected.size === 1 ? "" : "s") : "";
      const details = filtersRoot.querySelector('[data-filter-key="' + item.key + '"]');
      if (details) details.querySelector("summary").setAttribute("aria-label",item.label + (selected.size ? ", " + selected.size + " selecionados" : ""));
    }
    el("active-filter-count").textContent = count + " filtro" + (count === 1 ? "" : "s") + " ativo" + (count === 1 ? "" : "s");
  }
  function baseMatches() {
    const selectedFilters = Object.fromEntries(filterConfig.map(item => [item.field,filterSets[item.key]]));
    return filterQuestions(questions,selectedFilters,searchInput.value);
  }
  function sortedQuestions(list) {
    return sortQuestionList(list,el("question-sort").value);
  }
  function getVisibleQuestions() {
    if (quizSession) return quizSession.ids.map(id => questions.find(question => question.id === id)).filter(Boolean);
    let result = baseMatches();
    if (listaAtiva) {
      const daLista = filterByView(result.filter(question => listaAtiva.ordem.has(question.id)),activeView,state.favorites,state.answers);
      return el("question-sort").value === "recent" ? daLista.sort((a,b) => listaAtiva.ordem.get(a.id)-listaAtiva.ordem.get(b.id)) : sortedQuestions(daLista);
    }
    return sortedQuestions(filterByView(result,activeView,state.favorites,state.answers));
  }
  function makeChip(text,extraClass) {
    const chip = document.createElement("span");
    chip.className = "q-chip" + (extraClass ? " " + extraClass : "");
    chip.textContent = text;
    return chip;
  }
  function formatQuestionStatement(value) {
    let statement = String(value ?? "").replace(/\r\n?/g,"\n").replace(/[ \t]+/g," ").trim();
    const itemMarker = "(?:[IVXLCDM]{1,8}[.)]|\\([IVXLCDM]{1,8}\\)|\\d{1,3}[.)]|\\(\\d{1,3}\\))";
    statement = statement.replace(new RegExp("([^\\n])\\s+(?=" + itemMarker + "\\s)","g"),"$1\n");
    statement = statement.replace(new RegExp("(^|\\s)(" + itemMarker + ")(?=\\S)","g"),"$1$2 ");
    return statement;
  }

  function formatQuestionAttribution(question) {
    const bank = String(question?.bank ?? "").trim();
    const institution = String(question?.institution ?? "").trim();
    const examName = bank || institution;
    const year = String(question?.year ?? "").trim();
    if (!examName && !year) return "(Fonte não informada)";
    if (!examName) return `(Concurso-${year})`;
    if (!year) return `(${examName})`;
    return `(${examName}-${year})`;
  }

  function formatAttributedQuestionStatement(question) {
    const statement = formatQuestionStatement(question?.statement);
    const attribution = formatQuestionAttribution(question);
    return statement.startsWith(attribution) ? statement : `${attribution}\n${statement}`;
  }

  function displayQuestionTitle(value) {
    return String(value ?? "").replace(/^ *quest[aã]o +[0-9]+ *[—–-] */i,"").trim();
  }

  function renderCard(question,position) {
    const card = document.createElement("article");
    card.className = "q-card";
    card.id = "questao-" + question.id;
    const head = document.createElement("header");
    head.className = "q-card-head";
    const titleBlock = document.createElement("div");
    const title = document.createElement("h3");
    title.className = "q-card-title";
    title.textContent = displayQuestionTitle(question.title);
    titleBlock.append(title);
    const meta = document.createElement("div");
    meta.className = "q-card-meta";
    if (question.discipline) meta.append(makeChip(question.discipline));
    meta.append(makeChip(question.subject));
    if (question.subtopic) meta.append(makeChip(question.subtopic));
    if (question.bank) meta.append(makeChip(question.bank + (question.year ? " " + question.year : "")));
    if (question.institution && question.institution !== question.bank) meta.append(makeChip(question.institution));
    meta.append(makeChip(question.difficulty,"difficulty"));
    titleBlock.append(meta);
    const favorite = document.createElement("button");
    favorite.type = "button";
    favorite.className = "q-favorite";
    favorite.setAttribute("aria-pressed",String(state.favorites.includes(question.id)));
    favorite.setAttribute("aria-label",state.favorites.includes(question.id) ? "Remover questão dos favoritos" : "Salvar questão nos favoritos");
    favorite.title = state.favorites.includes(question.id) ? "Remover dos favoritos" : "Salvar nos favoritos";
    favorite.textContent = state.favorites.includes(question.id) ? "★" : "☆";
    favorite.addEventListener("click",() => {
      state.favorites = toggleFavorite(state.favorites,question.id);
      saveState();
      updateProgress();
      renderQuestions();
    });
    head.append(titleBlock,favorite);

    const body = document.createElement("div");
    body.className = "q-card-body";
    const statement = document.createElement("p");
    statement.className = "q-statement";
    statement.textContent = formatAttributedQuestionStatement(question);
    body.append(statement);
    const rawQuestionImages = Array.isArray(question.images) && question.images.length
      ? question.images
      : question.image ? [{src:question.image,alt:question.imageAlt || "Figura da questão"}] : [];
    const questionImages = rawQuestionImages.map((item,index) => {
      if (typeof item === "string") return {src:item,alt:question.imageAlt || "Figura " + (index+1) + " da questão"};
      if (!item || typeof item !== "object") return null;
      return {...item,src:item.src || item.url || item.path || "",alt:item.alt || "Figura " + (index+1) + " da questão"};
    }).filter(item => typeof item?.src === "string" && item.src.trim());
    for (const item of questionImages) {
      const imageButton = document.createElement("button");
      imageButton.type = "button";
      imageButton.className = "q-diagram-button";
      imageButton.setAttribute("aria-label","Ampliar figura: " + (item.alt || displayQuestionTitle(question.title)));
      const image = document.createElement("img");
      image.src = item.src;
      image.alt = item.alt || "Figura da questão";
      image.loading = "lazy";
      imageButton.append(image);
      image.addEventListener("error",() => {
        imageButton.disabled = true;
        imageButton.classList.add("q-diagram-unavailable");
        imageButton.replaceChildren();
        const notice = document.createElement("span");
        notice.textContent = "A imagem desta questão está temporariamente indisponível.";
        imageButton.append(notice);
      },{once:true});
      imageButton.addEventListener("click",() => {
        el("question-image-large").src = item.src;
        el("question-image-large").alt = item.alt || "Figura da questão";
        el("question-image-caption").textContent = item.alt || displayQuestionTitle(question.title);
        if (typeof imageDialog.showModal === "function") imageDialog.showModal();
      });
      body.append(imageButton);
    }
    const multiSelect = question.multiSelect === true;
    const choices = document.createElement("fieldset");
    choices.className = "q-choice-group";
    const legend = document.createElement("legend");
    legend.textContent = multiSelect ? "Marque os itens corretos para somar os códigos; use ✂ para eliminar/restaurar itens." : "Selecione uma alternativa; use ✂ para eliminar/restaurar opções.";
    choices.append(legend);
    const feedback = document.createElement("div");
    feedback.className = "q-answer-feedback";
    feedback.hidden = true;
    feedback.setAttribute("role","status");
    const savedAnswer = questionRecord(question);
    const alreadyAnswered = savedAnswer.attempts > 0;
    const savedLetter = savedAnswer.selectedLetter || (savedAnswer.lastCorrect === true ? question.correct : null);
    const savedSum = Number(savedLetter);
    const correctSum = Number(question.correct);
    let checked = alreadyAnswered;
    const eliminatedOptions = new Set(getEliminatedOptionsState()[String(question.id)] || []);
    for (const choice of question.choices) {
      const row = document.createElement("div");
      row.className = "q-choice-row";
      const label = document.createElement("label");
      label.className = "q-choice";
      const input = document.createElement("input");
      input.type = multiSelect ? "checkbox" : "radio";
      input.name = "answer-" + question.id;
      input.value = choice.letter;
      const isEliminated = eliminatedOptions.has(String(choice.letter));
      input.checked = !isEliminated && (multiSelect
        ? Number.isInteger(savedSum) && savedSum >= 0 && (savedSum & Number(choice.letter)) !== 0
        : savedLetter === choice.letter);
      input.disabled = alreadyAnswered || isEliminated;
      input.addEventListener("change",() => {
        for (const other of choices.querySelectorAll(".q-choice")) other.classList.toggle("is-selected",other.querySelector("input").checked);
      });
      const text = document.createElement("span");
      const optionLetter = question.lowercaseChoiceLetters ? choice.letter.toLowerCase() : choice.letter;
      text.textContent = multiSelect
        ? (String(question.institution || "").toUpperCase() === "UFSC" ? choice.letter + ". " + choice.text : choice.letter + ") " + choice.text)
        : question.imageOnly ? "(" + optionLetter + ")" : question.lowercaseChoiceLetters ? optionLetter + ") " + choice.text : "(" + optionLetter + ") " + choice.text;
      label.append(input,text);
      label.classList.toggle("is-cut",isEliminated);
      const cutButton = document.createElement("button");
      cutButton.type = "button";
      cutButton.className = "q-choice-cut";
      cutButton.textContent = "✂";
      cutButton.setAttribute("aria-pressed",String(isEliminated));
      cutButton.setAttribute("aria-label",(isEliminated ? "Restaurar opção " : "Cortar opção ") + choice.letter);
      cutButton.title = (isEliminated ? "Restaurar opção " : "Cortar opção ") + choice.letter;
      cutButton.disabled = alreadyAnswered;
      cutButton.addEventListener("click",() => {
        const shouldCut = cutButton.getAttribute("aria-pressed") !== "true";
        setOptionEliminated(question.id,choice.letter,shouldCut);
        cutButton.setAttribute("aria-pressed",String(shouldCut));
        cutButton.setAttribute("aria-label",(shouldCut ? "Restaurar opção " : "Cortar opção ") + choice.letter);
        cutButton.title = (shouldCut ? "Restaurar opção " : "Cortar opção ") + choice.letter;
        label.classList.toggle("is-cut",shouldCut);
        input.disabled = alreadyAnswered || shouldCut;
        if (shouldCut && input.checked) {
          input.checked = false;
          label.classList.remove("is-selected");
        }
      });
      row.append(label,cutButton);
      choices.append(row);
    }
    if (alreadyAnswered) {
      choices.disabled = true;
      for (const label of choices.querySelectorAll(".q-choice")) {
        const input = label.querySelector("input");
        const isCorrectChoice = multiSelect
          ? (correctSum & Number(input.value)) !== 0
          : input.value === question.correct;
        if (isCorrectChoice) label.classList.add("is-correct");
        if (input.checked) {
          label.classList.add("is-selected");
          if (!isCorrectChoice) label.classList.add("is-wrong");
        }
      }
    }
    const actions = document.createElement("div");
    actions.className = "q-card-actions";
    const verify = document.createElement("button");
    verify.type = "button";
    verify.className = "q-button q-button-save";
    verify.textContent = alreadyAnswered ? "Questão respondida" : "Verificar resposta";
    verify.disabled = alreadyAnswered;
    verify.addEventListener("click",() => {
      if (checked) return;
      const selectedInputs = [...choices.querySelectorAll("input:checked")];
      if ((!multiSelect && !selectedInputs.length) || (multiSelect && !selectedInputs.length && correctSum !== 0)) {
        feedback.hidden = false;
        feedback.className = "q-answer-feedback";
        feedback.textContent = multiSelect ? "Marque ao menos um item antes de conferir." : "Escolha uma alternativa antes de conferir.";
        return;
      }
      checked = true;
      choices.disabled = true;
      const submittedValue = multiSelect
        ? String(selectedInputs.reduce((sum,input) => sum + Number(input.value),0)).padStart(2,"0")
        : selectedInputs[0].value;
      const correctValue = multiSelect ? String(correctSum).padStart(2,"0") : question.correct;
      const correct = multiSelect ? Number(submittedValue) === correctSum : submittedValue === question.correct;
      const answerUpdate = recordAnswer(state.answers,question.id,submittedValue,correctValue);
      if (answerUpdate.alreadyAnswered) return;
      state.answers = answerUpdate.answers;
      saveState();
      for (const label of choices.querySelectorAll(".q-choice")) {
        const input = label.querySelector("input");
        const isCorrectChoice = multiSelect
          ? (correctSum & Number(input.value)) !== 0
          : input.value === question.correct;
        if (isCorrectChoice) label.classList.add("is-correct");
        else if (input.checked) label.classList.add("is-wrong");
      }
      feedback.hidden = false;
      feedback.className = "q-answer-feedback " + (correct ? "is-correct" : "is-wrong");
      const heading = document.createElement("strong");
      heading.textContent = correct
        ? (multiSelect ? "Resposta correta. Soma: " + correctValue + "." : "Resposta correta.")
        : (multiSelect ? "Ainda não. A soma correta é " + correctValue + "." : "Ainda não. A alternativa correta é " + question.correct + ".");
      const note = document.createElement("span");
      note.textContent = question.solution?.trim() ? " Sua resposta foi salva e não pode ser alterada. Confira a resolução para revisar o raciocínio." : " Sua resposta foi salva e não pode ser alterada. A resolução detalhada ainda não foi revisada; consulte a fonte e o gabarito oficial ao final.";
      feedback.replaceChildren(heading,note);
      verify.disabled = true;
      if (solutionButton) { solutionButton.hidden = false; solutionButton.disabled = false; }
      updateProgress();
      if (quizSession && quizSession.ids.includes(question.id) && !quizSession.checked.has(question.id)) {
        quizSession.checked.set(question.id,correct);
        updateQuizBanner();
        if (quizSession.checked.size >= quizSession.ids.length) finishQuiz();
      }
    });
    const hasSolution = typeof question.solution === "string" && question.solution.trim().length > 0;
    let solutionButton = null;
    let solution = null;
    if (hasSolution) {
      solutionButton = document.createElement("button");
      solutionButton.type = "button";
      solutionButton.className = "q-button q-button-outline";
      solutionButton.textContent = "Ver resolução";
      solutionButton.hidden = !alreadyAnswered;
      solutionButton.disabled = !alreadyAnswered;
      solution = document.createElement("div");
      solution.className = "q-solution";
      solution.hidden = true;
      const solutionTitle = document.createElement("strong");
      solutionTitle.textContent = "Resolução passo a passo";
      const solutionText = document.createElement("div");
      solutionText.textContent = question.solution;
      solution.append(solutionTitle,solutionText);
    }
    if (alreadyAnswered) {
      feedback.hidden = false;
      feedback.className = "q-answer-feedback" + (savedAnswer.lastCorrect === true ? " is-correct" : savedAnswer.lastCorrect === false ? " is-wrong" : "");
      const heading = document.createElement("strong");
      heading.textContent = savedAnswer.lastCorrect === true
        ? (multiSelect ? "Resposta correta, salva anteriormente. Soma: " + String(correctSum).padStart(2,"0") + "." : "Resposta correta, salva anteriormente.")
        : savedAnswer.lastCorrect === false
          ? (multiSelect ? "Resposta incorreta, salva anteriormente. A soma correta é " + String(correctSum).padStart(2,"0") + "." : "Resposta incorreta, salva anteriormente. A alternativa correta é " + question.correct + ".")
          : "Questão já respondida anteriormente.";
      const note = document.createElement("span");
      note.textContent = savedLetter ? " Sua resposta foi salva neste navegador e não pode ser alterada." + (hasSolution ? "" : " A resolução detalhada ainda não foi revisada.") : " O progresso foi preservado neste navegador. Não é possível responder novamente.";
      feedback.replaceChildren(heading,note);
    }
    if (solutionButton) {
      solutionButton.setAttribute("aria-expanded","false");
      solutionButton.addEventListener("click",() => {
        solution.hidden = !solution.hidden;
        solutionButton.textContent = solution.hidden ? "Ver resolução" : "Ocultar resolução";
        solutionButton.setAttribute("aria-expanded",String(!solution.hidden));
      });
      actions.append(verify,solutionButton);
    } else {
      actions.append(verify);
    }
    const footer = document.createElement("div");
    footer.className = "q-card-footer";
    if (question.simulation && simulations.has(question.simulation)) {
      const simulation = document.createElement("a");
      simulation.className = "q-simulation";
      simulation.href = question.simulation;
      simulation.textContent = "Explorar em uma simulação →";
      footer.append(simulation);
    } else {
      const empty = document.createElement("span");
      empty.className = "q-card-id";
      empty.textContent = "Questão " + question.id;
      footer.append(empty);
    }
    if (question.source) {
      const source = document.createElement("p");
      source.className = "q-source";
      source.textContent = "Fonte: " + question.source + (question.license ? " " + question.license : "");
      if (question.sourceUrl) {
        const sourceLink = document.createElement("a");
        sourceLink.className = "q-source-link";
        sourceLink.href = question.sourceUrl;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer";
        sourceLink.textContent = "Ver prova original";
        source.append(document.createTextNode(" "), sourceLink);
      }
      if (question.keyUrl) {
        const keyLink = document.createElement("a");
        keyLink.className = "q-source-link";
        keyLink.href = question.keyUrl;
        keyLink.target = "_blank";
        keyLink.rel = "noopener noreferrer";
        keyLink.textContent = "Consultar gabarito oficial";
        source.append(document.createTextNode(" · "), keyLink);
      }
      footer.append(source);
    }
    body.append(choices,actions,feedback);
    if (solution) body.append(solution);
    body.append(footer);
    card.append(head,body);
    return card;
  }
  function renderPagination(total,preserveWindow=false) {
    pagination.replaceChildren();
    const pages = Math.ceil(total/pageSize);
    if (pages <= 1) return;

    let windowSize = paginationWindowExpanded && pages >= 6 ? 5 : 4;
    let maxStart = Math.max(1,pages-windowSize+1);
    paginationWindowStart = Math.max(1,Math.min(paginationWindowStart,maxStart));
    let windowEnd = Math.min(pages,paginationWindowStart+windowSize-1);

    if (!preserveWindow && (currentPage < paginationWindowStart || currentPage > windowEnd)) {
      if (currentPage <= 4) {
        paginationWindowStart = 1;
        paginationWindowExpanded = false;
        windowSize = 4;
      } else {
        paginationWindowExpanded = true;
        windowSize = Math.min(5,pages);
        paginationWindowStart = Math.max(1,Math.min(currentPage-2,pages-windowSize+1));
      }
      windowEnd = Math.min(pages,paginationWindowStart+windowSize-1);
    }

    const pageHasAnsweredQuestion = page => Boolean(quizSession && quizSession.ids.slice((page-1)*pageSize,page*pageSize).some(id => Number(state.answers[id]?.attempts) > 0));
    const previousRange = document.createElement("button");
    previousRange.type = "button";
    previousRange.className = "q-page-range-arrow";
    previousRange.textContent = "‹";
    previousRange.setAttribute("aria-label","Mostrar páginas anteriores");
    previousRange.disabled = paginationWindowStart <= 1;
    previousRange.addEventListener("click",() => {
      paginationWindowStart = paginationWindowStart <= 2 ? 1 : paginationWindowStart <= 4 ? 2 : paginationWindowStart-4;
      paginationWindowExpanded = paginationWindowStart > 1;
      renderPagination(total,true);
    });
    pagination.append(previousRange);

    const window = document.createElement("div");
    window.className = "q-pagination-window";
    window.setAttribute("role","group");
    window.setAttribute("aria-label","Arraste para ver outros números de página");
    let dragStartX = null;
    let dragPointerId = null;
    let dragCaptured = false;
    let dragConsumed = false;
    window.addEventListener("pointerdown",event => {
      if (event.button !== undefined && event.button !== 0) return;
      dragStartX = event.clientX;
      dragPointerId = event.pointerId;
      dragCaptured = false;
    });
    window.addEventListener("pointermove",event => {
      if (dragStartX === null || Math.abs(event.clientX-dragStartX) <= 20) return;
      event.preventDefault();
      if (!dragCaptured) {
        try { window.setPointerCapture(event.pointerId); dragCaptured = true; } catch {}
      }
    });
    window.addEventListener("pointerup",event => {
      if (dragStartX === null || event.pointerId !== dragPointerId) return;
      const delta = event.clientX-dragStartX;
      dragStartX = null;
      dragPointerId = null;
      dragCaptured = false;
      if (Math.abs(delta) < 28) return;
      dragConsumed = true;
      paginationWindowExpanded = true;
      const max = Math.max(1,pages-4);
      paginationWindowStart = Math.max(1,Math.min(max,paginationWindowStart + (delta < 0 ? 1 : -1)));
      renderPagination(total,true);
    });
    window.addEventListener("pointercancel",() => { dragStartX = null; dragPointerId = null; dragCaptured = false; });
    window.addEventListener("click",event => {
      if (dragConsumed) {
        event.preventDefault();
        event.stopPropagation();
        dragConsumed = false;
      }
    },true);

    for (let page=paginationWindowStart; page<=windowEnd; page++) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(page);
      if (page === currentPage) button.setAttribute("aria-current","page");
      button.disabled = Boolean(quizSession && page < currentPage && pageHasAnsweredQuestion(page));
      if (button.disabled) button.title = "Esta página já contém questões respondidas.";
      button.setAttribute("aria-label","Página " + page);
      button.addEventListener("click",() => { currentPage=page; renderQuestions(); });
      window.append(button);
    }
    pagination.append(window);

    const nextRange = document.createElement("button");
    nextRange.type = "button";
    nextRange.className = "q-page-range-arrow";
    nextRange.textContent = "›";
    nextRange.setAttribute("aria-label","Mostrar próximas páginas");
    nextRange.disabled = windowEnd >= pages;
    nextRange.addEventListener("click",() => {
      const candidate = paginationWindowStart === 1
        ? (pages >= 8 ? 4 : Math.max(2,pages-4))
        : paginationWindowStart === 2 ? 4 : paginationWindowStart+4;
      paginationWindowExpanded = true;
      paginationWindowStart = Math.max(1,Math.min(Math.max(1,pages-4),candidate));
      renderPagination(total,true);
    });
    pagination.append(nextRange);
  }
  function renderQuestions() {
    const visible = getVisibleQuestions();
    if (currentPage > Math.max(1,Math.ceil(visible.length/pageSize))) currentPage = Math.max(1,Math.ceil(visible.length/pageSize));
    const start = (currentPage-1)*pageSize;
    const pageItems = visible.slice(start,start+pageSize);
    questionList.replaceChildren();
    pageItems.forEach((question,index) => questionList.append(renderCard(question,start+index+1)));
    emptyPanel.hidden = visible.length > 0;
    questionList.hidden = visible.length === 0;
    const prefix = quizSession ? "Simulado · " : "";
    const questionWord = visible.length === 1 ? "questão" : "questões";
    const foundWord = visible.length === 1 ? "encontrada" : "encontradas";
    questionCount.textContent = prefix + visible.length + " " + questionWord + " " + foundWord + (visible.length > pageSize ? " · mostrando " + (start+1) + "–" + Math.min(start+pageSize,visible.length) : "") + ".";
    renderPagination(visible.length);
    updateFilterCount();
    updateQuizBanner();
  }
  function updateProgress() {
    const progress = summarizeProgress(questions,state.answers);
    el("progress-accuracy").textContent = progress.accuracy + "%";
    el("progress-answered").textContent = String(progress.answered);
    el("progress-correct").textContent = String(progress.correct);
    el("progress-attempts").textContent = String(progress.attempts);
    progressBar.setAttribute("aria-valuenow",String(progress.accuracy));
    el("progress-bar-fill").style.width = progress.accuracy + "%";
    el("favorite-count").textContent = String(state.favorites.length);
  }
  function shuffle(list) {
    const copy = [...list];
    for (let index=copy.length-1; index>0; index--) {
      const target = Math.floor(Math.random()*(index+1));
      [copy[index],copy[target]] = [copy[target],copy[index]];
    }
    return copy;
  }
  function updateQuizBanner() {
    const banner = el("quiz-banner");
    if (!quizSession) { banner.hidden = true; return; }
    banner.hidden = false;
    const completed = quizSession.checked.size;
    el("quiz-progress").textContent = "Questão " + Math.min(completed+1,quizSession.ids.length) + " de " + quizSession.ids.length + " · " + completed + " respondida" + (completed === 1 ? "" : "s") + (quizSession.shortage ? " · quantidade ajustada aos filtros" : "");
    if (quizSession.secondsLeft !== null) {
      const minutes = Math.floor(quizSession.secondsLeft/60).toString().padStart(2,"0");
      const seconds = (quizSession.secondsLeft%60).toString().padStart(2,"0");
      el("quiz-timer").textContent = "Tempo restante: " + minutes + ":" + seconds;
    } else el("quiz-timer").textContent = "Sem cronômetro";
  }
  function finishQuiz() {
    if (!quizSession) return;
    if (quizTimer) window.clearInterval(quizTimer);
    quizTimer = 0;
    const session = quizSession;
    quizSession = null;
    currentPage = 1;
    const attempted = session.checked.size;
    const correct = [...session.checked.values()].filter(Boolean).length;
    const wrongIds = [...session.checked.entries()].filter(([,isCorrect]) => !isCorrect).map(([id]) => id);
    const summary = document.createElement("section");
    summary.className = "q-answer-feedback " + (correct === attempted && attempted > 0 ? "is-correct" : "is-wrong");
    summary.setAttribute("role","status");
    const heading = document.createElement("strong");
    heading.textContent = "Simulado encerrado: " + correct + " acerto" + (correct === 1 ? "" : "s") + " em " + attempted + " respondida" + (attempted === 1 ? "" : "s") + ".";
    const note = document.createElement("span");
    note.textContent = attempted < session.ids.length ? " " + (session.ids.length-attempted) + " questão(ões) ficaram sem resposta. " : " ";
    summary.append(heading,note);
    if (wrongIds.length) {
      const review = document.createElement("button");
      review.type = "button";
      review.className = "q-button q-button-outline";
      review.textContent = "Revisar erros";
      review.addEventListener("click",() => {
        activeView = "wrong";
        el("question-list").scrollIntoView({behavior:"smooth",block:"start"});
        document.querySelector('[data-view="wrong"]').click();
      });
      summary.append(review);
    }
    const close = document.createElement("button");
    close.type = "button";
    close.className = "q-button q-button-outline";
    close.textContent = "Fechar resultado";
    close.addEventListener("click",() => summary.remove());
    summary.append(close);
    const previous = el("quiz-summary");
    if (previous) previous.remove();
    summary.id = "quiz-summary";
    el("quiz-banner").after(summary);
    el("quiz-banner").hidden = true;
    activeView = "all";
    renderQuestions();
  }
  function startQuiz(event) {
    event.preventDefault();
    if (quizTimer) window.clearInterval(quizTimer);
    const matches = baseMatches();
    const candidates = matches.filter(question => !(Number(state.answers[question.id]?.attempts) > 0));
    if (!candidates.length) {
      setStatus(matches.length ? "Todas as questões deste filtro já foram respondidas. Ajuste os filtros para continuar." : "Nenhuma questão corresponde aos filtros atuais. Ajuste a busca para começar o simulado.");
      document.querySelector(".q-study-details").open = false;
      return;
    }
    const wanted = Number(el("quiz-amount").value) || 5;
    const ids = shuffle(candidates).slice(0,Math.min(wanted,candidates.length)).map(question => question.id);
    quizSession = {ids,checked:new Map(),secondsLeft:el("quiz-timer-enabled").checked ? Number(el("quiz-time").value)*60 : null,shortage:candidates.length<wanted};
    const previous = el("quiz-summary");
    if (previous) previous.remove();
    activeView = "all";
    currentPage = 1;
    document.querySelector(".q-study-details").open = false;
    renderQuestions();
    if (quizSession.secondsLeft !== null) {
      quizTimer = window.setInterval(() => {
        if (!quizSession) return;
        quizSession.secondsLeft--;
        updateQuizBanner();
        if (quizSession.secondsLeft <= 0) finishQuiz();
      },1000);
    }
    el("quiz-banner").scrollIntoView({behavior:"smooth",block:"center"});
  }
  function clearFilters() {
    searchInput.value = "";
    for (const item of filterConfig) filterSets[item.key].clear();
    activeView = "all";
    currentPage = 1;
    renderFilters();
    updateUrl();
    renderQuestions();
  }

  readUrlFilters();
  renderFilters();
  searchInput.addEventListener("input",() => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      currentPage = 1;
      updateFilterCount();
      updateUrl();
      renderQuestions();
    },180);
  });
  searchInput.addEventListener("keydown",event => { if (event.key === "Enter") { window.clearTimeout(searchTimer); currentPage=1; updateUrl(); renderQuestions(); } });
  el("clear-filters").addEventListener("click",clearFilters);
  el("empty-clear").addEventListener("click",clearFilters);
  el("question-sort").addEventListener("change",() => { currentPage=1; renderQuestions(); });
  for (const button of document.querySelectorAll("[data-view]")) {
    button.addEventListener("click",() => {
      activeView = button.dataset.view;
      currentPage = 1;
      for (const other of document.querySelectorAll("[data-view]")) other.setAttribute("aria-pressed",String(other === button));
      renderQuestions();
    });
  }
  el("quiz-timer-enabled").addEventListener("change",event => { el("quiz-time-label").hidden = !event.target.checked; });
  el("quiz-form").addEventListener("submit",startQuiz);
  el("end-quiz").addEventListener("click",finishQuiz);
  el("reset-progress").addEventListener("click",() => {
    if (!window.confirm("Apagar as tentativas e o progresso salvo neste navegador? As questões favoritas serão mantidas.")) return;
    state.answers = {};
    saveState();
    updateProgress();
    currentPage=1;
    renderQuestions();
  });
  el("share-search").addEventListener("click",() => {
    updateUrl();
    el("share-search-url").value = location.href;
    el("share-search-panel").hidden = false;
    el("share-search-url").focus();
    el("share-search-url").select();
  });
  el("copy-search-url").addEventListener("click",async () => {
    const input = el("share-search-url");
    try {
      await navigator.clipboard.writeText(input.value);
      el("share-search-status").textContent = "Link copiado.";
    } catch {
      input.focus(); input.select();
      el("share-search-status").textContent = "Selecione e copie o link.";
    }
  });
  window.addEventListener("popstate",() => {
    readUrlFilters();
    renderFilters();
    currentPage=1;
    renderQuestions();
  });
  imageDialog.addEventListener("click",event => {
    if (event.target === imageDialog) imageDialog.close();
  });
  window.addEventListener("keydown",event => {
    if (event.key === "Escape") for (const details of filtersRoot.querySelectorAll(".q-filter[open]")) details.open = false;
  });
  updateProgress();
  renderQuestions();
  if (validation.invalidCount > 0) setStatus("A página carregou " + questions.length + " questões válidas; " + validation.invalidCount + " registros foram ignorados por estarem incompletos.");

  async function loadPublishedQuestions() {
    setStatus("Carregando questões…");
    const database = await supabasePromise;
    if (!database) throw new Error("Conexão com o banco indisponível.");
    const {data,error} = await database.from("physics_questions").select("*").eq("status","published").order("created_at",{ascending:false}).limit(1000);
    if (error) throw error;
    const databaseQuestions = (data || []).map(record => {
      const paths = [record.cover_image_path,...(record.illustration_image_paths || [])].filter(Boolean);
      const images = paths.map((path,index) => ({
        src:/^(https?:\/\/|\/)/i.test(path) ? path : database.storage.from("question-images").getPublicUrl(path).data.publicUrl,
        alt:["IME","UEM","UFSC","MACKENZIE","UEL"].includes(String(record.institution || "").toUpperCase()) ? `Figura original da questão de ${String(record.institution).toUpperCase()}` : `Imagem ilustrativa ${index + 1}`
      }));
      if (!images.length && localQuestionFigures[record.id]) images.push(...localQuestionFigures[record.id]);
      const institutionCode = String(record.institution || "").toUpperCase();
      const officialSource = institutionCode === "ITA"
        ? (() => {
          const year = Number(record.year);
          const proofBase = "https://vestibular.ita.br/provas/";
          const sources = {
            2008:{cycle:"Vestibular 2008 · Física",proof:`${proofBase}fisica_2008.pdf`,key:`${proofBase}gabarito_2008.pdf`},
            2009:{cycle:"Vestibular 2009 · Física",proof:`${proofBase}fisica_2009.pdf`,key:`${proofBase}gabarito_2009.pdf`},
            2010:{cycle:"Vestibular 2010 · Física",proof:`${proofBase}fisica_2010.pdf`,key:`${proofBase}gabarito_2010.pdf`},
            2011:{cycle:"Vestibular 2011 · Física",proof:`${proofBase}fisica_2011.pdf`,key:`${proofBase}gabarito_2011.pdf`},
            2012:{cycle:"Vestibular 2012 · Física",proof:`${proofBase}fisica_2012.pdf`,key:`${proofBase}gabarito_2012.pdf`},
            2013:{cycle:"Vestibular 2013 · Física",proof:`${proofBase}fisica_2013.pdf`,key:`${proofBase}gabarito_2013.pdf`},
            2014:{cycle:"Vestibular 2014 · Física",proof:`${proofBase}fisica_2014.pdf`,key:`${proofBase}gabarito_2014.pdf`},
            2015:{cycle:"Vestibular 2015 · Física",proof:`${proofBase}fisica_2015.pdf`,key:`${proofBase}gabarito_2015.pdf`},
            2016:{cycle:"Vestibular 2016 · Física",proof:`${proofBase}fisica_2016.pdf`,key:`${proofBase}gabarito_2016.pdf`},
            2017:{cycle:"Vestibular 2017 · Física",proof:`${proofBase}fisica_2017.pdf`,key:`${proofBase}gabarito_2017.pdf`},
            2018:{cycle:"Vestibular 2018 · Física",proof:`${proofBase}fisica_2018.pdf`,key:`${proofBase}gabarito_2018.pdf`},
            2019:{cycle:"Vestibular 2019 · 1ª fase",proof:`${proofBase}2019_fase1.pdf`,key:`${proofBase}gabarito_2019.pdf`},
            2020:{cycle:"Vestibular 2020 · 1ª fase",proof:`${proofBase}2020_fase1.pdf`,key:`${proofBase}gabarito_2020.pdf`},
            2021:{cycle:"Vestibular 2021 · 1ª fase",proof:`${proofBase}2021_fase1.pdf`,key:`${proofBase}gabarito_2021.pdf`},
            2022:{cycle:"Vestibular 2022 · 1ª fase",proof:`${proofBase}2022_fase1.pdf`,key:`${proofBase}gabarito_2022.pdf`},
            2023:{cycle:"Vestibular 2023 · 1ª fase",proof:`${proofBase}2023_fase1.pdf`,key:`${proofBase}gabarito_2023.pdf`},
            2024:{cycle:"Vestibular 2024 · 1ª fase",proof:`${proofBase}2024_fase1.pdf`,key:`${proofBase}gabarito_2024.pdf`},
            2025:{cycle:"Vestibular 2025 · 1ª fase",proof:`${proofBase}2025_fase1.pdf`,key:`${proofBase}gabarito_2025.pdf`}
          };
          return sources[year] || null;
        })()
        : institutionCode === "UNICAMP"
        ? {cycle:`Vestibular ${record.year} · 1ª fase`,proof:`https://www.comvest.unicamp.br/vestibulares-anteriores/vestibular-${record.year}/`,key:`https://www.comvest.unicamp.br/vestibulares-anteriores/vestibular-${record.year}/`}
        : institutionCode === "UEL"
        ? {cycle:`Vestibular ${record.year}`,proof:"https://www.cops.uel.br/?content=vestibular%2Fanteriores%2Fprovas.php",key:"https://www.cops.uel.br/?content=vestibular%2Fanteriores%2Fprovas.php"}
        : institutionCode === "MACKENZIE"
        ? {cycle:Number(record.year) === 2016 ? "Vestibular 2016 · 2º semestre" : `Vestibular ${record.year} · 1º semestre`,proof:"https://www.mackenzie.br/processos-seletivos/vestibular-graduacao/sao-paulo-higienopolis",key:"https://www.mackenzie.br/processos-seletivos/vestibular-graduacao/sao-paulo-higienopolis"}
        : institutionCode === "UEM"
        ? (() => {
          const year = Number(record.year);
          const title = String(record.title || "");
          if (year === 2013) return title.includes("Inverno 2013")
            ? {cycle:"Vestibular de Inverno 2013",proof:"https://www.cvu.uem.br/provas-gabaritos.html",key:"https://www.cvu.uem.br/provas-gabaritos.html"}
            : {cycle:"Vestibular de Verão 2013",proof:"https://www.cvu.uem.br/provas-gabaritos.html",key:"https://www.cvu.uem.br/provas-gabaritos.html"};
          if (year === 2022) return {cycle:"Vestibular de Verão 2022",proof:"https://www.cvu.uem.br/provas-gabaritos.html",key:"https://www.cvu.uem.br/provas-gabaritos.html"};
          if (year === 2023) return title.includes("Inverno 2023")
            ? {cycle:"Vestibular de Inverno 2023",proof:"https://www.vestibular.uem.br/provas/in23/P1.pdf",key:"https://www.vestibular.uem.br/provas/in23/gabdef.pdf"}
            : {cycle:"Vestibular de Verão 2023",proof:"https://www.vestibular.uem.br/provas/ve23/P1.pdf",key:"https://www.vestibular.uem.br/provas/ve23/gabdef.pdf"};
          if (year === 2024) return title.includes("Inverno 2024")
            ? {cycle:"Vestibular de Inverno 2024",proof:"https://www.vestibular.uem.br/provas/in24/P1.pdf",key:"https://www.vestibular.uem.br/provas/in24/gabdef.pdf"}
            : {cycle:"Vestibular de Verão 2024",proof:"https://www.vestibular.uem.br/provas/ve24/P1.pdf",key:"https://www.vestibular.uem.br/provas/ve24/gabdef.pdf"};
          if (year === 2025) return title.includes("Inverno 2025")
            ? {cycle:"Vestibular de Inverno 2025",proof:"https://www.vestibular.uem.br/provas/in25/P1.pdf",key:"https://www.vestibular.uem.br/provas/in25/gabdef.pdf"}
            : {cycle:"Vestibular de Verão 2025",proof:"https://www.vestibular.uem.br/provas/ve25/P1.pdf",key:"https://www.vestibular.uem.br/provas/ve25/gabdef.pdf"};
          if (year === 2019 && title.includes("Inverno 2019")) return {cycle:"Vestibular de Inverno 2019",proof:"https://www.vestibular.uem.br/provas/in19/P2G1-FIS.pdf",key:"https://www.vestibular.uem.br/provas/in19/gabdef.pdf"};
          if (year === 2019 && title.includes("Verão 2019")) return {cycle:"Vestibular de Verão 2019",proof:"https://www.vestibular.uem.br/provas/ve19/P2G1-FIS.pdf",key:"https://www.vestibular.uem.br/provas/ve19/gabdef.pdf"};
          return null;
        })()
        : String(record.institution || "").toUpperCase() === "IME"
        ? (Number(record.year) === 2007
          ? {cycle:"2006/2007",proof:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas06_07/fme.pdf",key:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas06_07/Gabarito.pdf"}
          : Number(record.year) === 2008
            ? {cycle:"2007/2008",proof:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas07_08/provaobj_2007-2008.pdf",key:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas07_08/gabaritodefinitivo_2007-2008.pdf"}
            : Number(record.year) === 2022
          ? {cycle:"2021/2022",proof:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2021-2022/CFG1fase2021.pdf",key:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2021-2022/GabaritoDEFINITIVO.pdf"}
          : Number(record.year) === 2023
            ? {cycle:"2022/2023",proof:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2022-2023/provaobjetiva2022.pdf",key:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2022-2023/gabaritooficialbjetiva20222023.pdf"}
            : Number(record.year) === 2024
              ? {cycle:"2023/2024",proof:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2023-2024/Prova_Objetiva_1_FASE.pdf",key:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2023-2024/Gabarito_Prova_Objetiva_1_FASE.pdf"}
              : Number(record.year) === 2025
                ? {cycle:"2024/2025",proof:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2024-2025/CFG_Objetiva_24_25.pdf",key:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2024-2025/GabaritoFINAL20242025.pdf"}
                : Number(record.year) === 2026
                  ? {cycle:"2025/2026",proof:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2025-2026/Prova1fase2025OBJETIVA.pdf",key:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2025-2026/Gabarito_FINAL_2025-2026OBJETIVA.pdf"}
                  : Number(record.year) === 2021
                    ? {cycle:"2020/2021",proof:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2020-2021/Prova_Objetiva_1_FASE.pdf",key:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2020-2021/Gabarito_Prova_Objetiva_1_FASE.pdf"}
                    : Number(record.year) === 2020
                      ? {cycle:"2019/2020",proof:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2019-2020/CFG_PROVA_OBJETIVA_2019_20.pdf",key:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2019-2020/CFG_GABARITO_DEFINITIVO_PROVA_OBJETIVA_2019_20.pdf"}
                      : Number(record.year) === 2019
                        ? {cycle:"2018/2019",proof:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2018-2019/CFG_Prova_Objetiva_2018_2019.pdf",key:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/2018-2019/CFG_Gabarito_Objetiva_2018_2019.pdf"}
                        : Number(record.year) === 2018
                          ? {cycle:"2017/2018",proof:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/CFG_Prova_Objetiva_2017_2018.pdf",key:"https://www.ime.eb.mil.br/images/arquivos/admissao/cfg/provas-anteriores/CFG_Gabarito_Objetiva_2017_2018.pdf"}
                          : Number(record.year) === 2017
                            ? {cycle:"2016/2017",proof:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas16_17/CFG-Objetiva-2016-2017.pdf",key:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas16_17/CFG-Objetiva-2016-2017-Gabarito.pdf"}
                            : Number(record.year) === 2016
                              ? {cycle:"2015/2016",proof:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas15_16/CFG-Objetiva-2015-2016.pdf",key:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas15_16/CFG-Objetiva-2015-2016-Gabarito.pdf"}
                              : Number(record.year) === 2015
                                ? {cycle:"2014/2015",proof:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas14_15/CFG-Objetiva-2014-2015.pdf",key:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas14_15/gab_def_1f_2014_2015.pdf"}
                                : Number(record.year) === 2014
                                  ? {cycle:"2013/2014",proof:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas13_14/CFG-Objetiva-2013-2014.pdf",key:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas13_14/CFG-Objetiva-2013-2014-Gabarito.pdf"}
                                  : Number(record.year) === 2013
                                    ? {cycle:"2012/2013",proof:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas12_13/Provas_Objetivas_CFG.pdf",key:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas12_13/Gabarito_CFG-Objetiva-Definitivo.pdf"}
                                    : Number(record.year) === 2012
                                      ? {cycle:"2011/2012",proof:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas11_12/ProvaObjetiva_CA_CFG_2011_2012.pdf",key:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Resultados/2011-2012/Gabarito_Definitivo_Prova_Objetiva_CA_CFG_2011_2012.pdf"}
                                      : Number(record.year) === 2011
                                        ? {cycle:"2010/2011",proof:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas10_11/Objetiva.pdf",key:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Resultados/2010-2011/GABARITO_Prova_Objetiva_2010_final.pdf"}
                                        : Number(record.year) === 2010
                                          ? {cycle:"2009/2010",proof:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Provas_Anteriores/provas09_10/Objetiva_Final_Formato_A3_02-10.pdf",key:"https://www.ime.eb.mil.br/arquivos/Admissao/Vestibular_CFG/Resultados/2009-2010/Gabarito_definitivo_objetiva_2009.pdf"}
                                          : null)
        : null;
      const originalQuestionNumber = record.title?.match(/questão\s*(\d+)/i)?.[1] || "";
      return {
        id:"admin-" + record.id,
        title:record.title,
        discipline:record.discipline,
        subject:record.subject,
        subtopic:"",
        bank:record.bank || "",
        institution:record.institution || "",
        year:record.year == null ? null : Number(record.year),
        difficulty:record.difficulty,
        statement:record.statement?.trim() || "Analise a imagem completa da questão.",
        image:images[0]?.src || "",
        imageAlt:images[0]?.alt || "",
        images,
        choices:Array.isArray(record.choices) ? record.choices : [],
        correct:record.correct_option,
        multiSelect:["UEM","UFSC"].includes(String(record.institution || "").toUpperCase()),
        lowercaseChoiceLetters:institutionCode === "UEL" || Number(record.year) === 2025,
        imageOnly:record.display_format === "image",
        solution:record.resolution || "",
        source:officialSource ? `${institutionCode === "UEM" ? "UEM" : institutionCode === "IME" ? "IME · CFG" : institutionCode} · ${officialSource.cycle}.` : "",
        sourceUrl:officialSource?.proof || "",
        keyUrl:officialSource?.key || "",
        license:officialSource ? (institutionCode === "UNICAMP" ? "Reprodução integral autorizada pela COMVEST/UNICAMP." : institutionCode === "UEM" ? "Prova oficial da UEM." : institutionCode === "MACKENZIE" ? "Reprodução integral autorizada pelo Mackenzie." : institutionCode === "UEL" ? "Reprodução integral autorizada pela UEL." : institutionCode === "IME" ? "Reprodução integral autorizada pelo IME." : institutionCode === "ITA" ? "Reprodução integral autorizada pelo ITA." : "") : "",
        tags:[]
      };
    });
    allQuestions = [...databaseQuestions,...(Array.isArray(window.DIARIO_QUESTIONS) ? window.DIARIO_QUESTIONS.flat(Infinity) : [])];
    validation = normalizeQuestionList(allQuestions);
    questions = validation.questions;
    currentPage = 1;
    renderFilters();
    updateProgress();
    renderQuestions();
    carregarListas(database).catch(error => console.warn("Não foi possível carregar as listas de exercícios.",error));
    const adminLink = el("question-admin-link");
    if (adminLink) {
      try {
        const {data:authData} = await database.auth.getUser();
        if (authData?.user) {
          const {data:role} = await database.from("user_roles").select("role,status").eq("user_id",authData.user.id).maybeSingle();
          if (role?.role === "admin" && role?.status === "active") adminLink.hidden = false;
        }
      } catch (error) {
        console.warn("Não foi possível verificar o acesso administrativo às questões.",error);
      }
    }
  }

  /* listas de exercícios montadas pela equipe (painel → Banco de questões → Listas) */
  function criar(tag,classe,texto) { const n = document.createElement(tag); if (classe) n.className = classe; if (texto !== undefined) n.textContent = texto; return n; }
  async function carregarListas(database) {
    const caixa = el("q-listas"), faixa = el("q-lista-banner");
    if (!caixa || !faixa) return;
    const [rl,ri] = await Promise.all([
      database.from("question_lists").select("id,title,description,discipline").eq("is_published",true).order("updated_at",{ascending:false}).limit(30),
      database.from("question_list_items").select("list_id,question_id,position")
    ]);
    if (rl.error || ri.error) return;
    const itens = ri.data || [];
    const listas = (rl.data || []).map(lista => ({...lista,itens:itens.filter(item => item.list_id === lista.id).sort((a,b) => a.position-b.position)})).filter(lista => lista.itens.length);
    const pedida = new URLSearchParams(location.search).get("lista");
    if (pedida) {
      const lista = listas.find(item => item.id === pedida);
      faixa.replaceChildren(); faixa.hidden = false;
      const sair = criar("a","q-text-button","Ver todas as questões"); sair.href = "/questoes/";
      if (!lista) {
        faixa.append(criar("strong","","Esta lista não está disponível."),criar("p","","Ela pode ter sido retirada pela equipe."),sair);
      } else {
        listaAtiva = {id:lista.id,ordem:new Map(lista.itens.map((item,i) => ["admin-" + item.question_id,i]))};
        const total = lista.itens.length;
        const partes = [criar("p","q-eyebrow","LISTA DE EXERCÍCIOS" + (lista.discipline ? " · " + lista.discipline.toUpperCase() : "")),criar("h2","",lista.title)];
        if (lista.description) partes.push(criar("p","q-lista-desc",lista.description));
        partes.push(criar("p","q-lista-meta",total + (total === 1 ? " questão, na ordem escolhida pelo professor." : " questões, na ordem escolhida pelo professor.")),sair);
        faixa.append(...partes);
        currentPage = 1;
        renderQuestions();
      }
    }
    if (!listas.length) return;
    caixa.replaceChildren();
    const titulo = criar("h2","q-listas-titulo","Listas de exercícios"); titulo.id = "q-listas-titulo";
    const grade = criar("div","q-listas-grade");
    for (const lista of listas.slice(0,12)) {
      const a = criar("a","q-lista-card" + (lista.id === pedida ? " is-ativa" : "")); a.href = "/questoes/?lista=" + encodeURIComponent(lista.id);
      if (lista.id === pedida) a.setAttribute("aria-current","page");
      a.append(criar("b","",lista.title),criar("span","",lista.itens.length + (lista.itens.length === 1 ? " questão" : " questões") + (lista.discipline ? " · " + lista.discipline : "")));
      grade.append(a);
    }
    caixa.append(titulo,grade);
    caixa.hidden = false;
  }

  loadPublishedQuestions().catch(showQuestionLoadError);
})();


