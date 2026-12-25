import {
  MILLIONAIRE_CATEGORIES,
  MILLIONAIRE_LADDER,
  MILLIONAIRE_QUESTIONS,
} from "./millionaire-bank.js";
import {
  countWords,
  deleteStudySource,
  extractTextFromPdfFile,
  extractTextFromTextFile,
  generateQuestionsFromText,
  listStudySources,
  loadStudyProgress,
  saveStudyProgress,
  saveStudySource,
} from "./study-engine.js";

const OPTION_LETTERS = ["A", "B", "C", "D"];

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString("sv-SE");
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function levelToPrize(level) {
  const entry = MILLIONAIRE_LADDER.find((item) => item.level === level);
  return entry ? entry.prize : `${level * 1000} kr`;
}

export async function initRepetitionStudio() {
  const root = document.getElementById("repetition");
  if (!root) return;

  const els = {
    tabs: root.querySelectorAll("[data-rep-tab]"),
    panes: root.querySelectorAll("[data-rep-pane]"),
    // Statistik
    statPool: document.getElementById("repStatPool"),
    statAccuracy: document.getElementById("repStatAccuracy"),
    statMissed: document.getElementById("repStatMissed"),
    statSources: document.getElementById("repStatSources"),
    // Filter
    sourceSelect: document.getElementById("repSourceSelect"),
    categorySelect: document.getElementById("repCategorySelect"),
    difficultySelect: document.getElementById("repDifficultySelect"),
    modeSelect: document.getElementById("repModeSelect"),
    startQuizButton: document.getElementById("repStartQuizButton"),
    resetProgressButton: document.getElementById("repResetProgressButton"),
    // Quiz-vy
    quizStatus: document.getElementById("repQuizStatus"),
    quizMeta: document.getElementById("repQuizMeta"),
    quizQuestion: document.getElementById("repQuizQuestion"),
    quizOptions: document.getElementById("repQuizOptions"),
    quizFeedback: document.getElementById("repQuizFeedback"),
    lifeline5050: document.getElementById("repLifeline5050"),
    lifelineAudience: document.getElementById("repLifelineAudience"),
    lifelineHint: document.getElementById("repLifelineHint"),
    lifelineOutput: document.getElementById("repLifelineOutput"),
    flagButton: document.getElementById("repFlagButton"),
    nextQuestionButton: document.getElementById("repNextQuestionButton"),
    ladderList: document.getElementById("repLadderList"),
    // Flashcards-vy
    flashCounter: document.getElementById("repFlashCounter"),
    flashCard: document.getElementById("repFlashCard"),
    flashFront: document.getElementById("repFlashFront"),
    flashBack: document.getElementById("repFlashBack"),
    flashRevealBtn: document.getElementById("repFlashRevealBtn"),
    flashKnownBtn: document.getElementById("repFlashKnownBtn"),
    flashRepeatBtn: document.getElementById("repFlashRepeatBtn"),
    flashStatus: document.getElementById("repFlashStatus"),
    // Uppladdning & Fri text
    dropzone: document.getElementById("repDropzone"),
    fileInput: document.getElementById("repFileInput"),
    uploadProgressWrap: document.getElementById("repUploadProgressWrap"),
    uploadProgressBar: document.getElementById("repUploadProgressBar"),
    uploadStatus: document.getElementById("repUploadStatus"),
    freeTitleInput: document.getElementById("repFreeTitleInput"),
    freeTextInput: document.getElementById("repFreeTextInput"),
    freeTextStats: document.getElementById("repFreeTextStats"),
    saveFreeTextButton: document.getElementById("repSaveFreeTextButton"),
    clearFreeTextButton: document.getElementById("repClearFreeTextButton"),
    sourceLibrary: document.getElementById("repSourceLibrary"),
  };

  const state = {
    activeTab: "quiz",
    sources: [],
    progress: { answered: {}, bestLadderLevel: 0, totalCorrect: 0, totalAnswered: 0 },
    selectedSource: "builtin-millionaire",
    selectedCategory: "all",
    selectedDifficulty: "all",
    selectedMode: "practice", // practice | ladder | missed | unseen
    // Aktiv quiz-session
    queue: [],
    currentIndex: 0,
    answeredCurrent: false,
    selectedOptionIndex: -1,
    eliminatedOptions: new Set(),
    usedLifelines: { fifty: false, audience: false, hint: false },
    ladderStep: 1, // 1..15 i ladder-läge
    ladderFinished: false,
    sessionCorrect: 0,
    sessionTotal: 0,
    // Flashcards
    flashQueue: [],
    flashIndex: 0,
    flashRevealed: false,
    // Uppladdningsstatus
    isImporting: false,
  };

  // Ladda sparade källor och framsteg från IndexedDB
  try {
    const [sources, progress] = await Promise.all([listStudySources(), loadStudyProgress()]);
    state.sources = Array.isArray(sources) ? sources : [];
    if (progress && typeof progress === "object") {
      state.progress = {
        answered: progress.answered && typeof progress.answered === "object" ? progress.answered : {},
        bestLadderLevel: Number(progress.bestLadderLevel || 0),
        totalCorrect: Number(progress.totalCorrect || 0),
        totalAnswered: Number(progress.totalAnswered || 0),
      };
    }
  } catch {
    // starta med tomt läge
  }

  function getQuestionStats(qId) {
    return state.progress.answered[qId] || { correct: 0, wrong: 0, flagged: false, lastSeen: 0 };
  }

  function isMissedOrFlagged(qId) {
    const st = getQuestionStats(qId);
    return Boolean(st.flagged || st.wrong > st.correct);
  }

  function getAllCustomQuestions() {
    return state.sources.flatMap((src) => (Array.isArray(src.questions) ? src.questions : []));
  }

  function getBasePool() {
    if (state.selectedSource === "builtin-millionaire") {
      return MILLIONAIRE_QUESTIONS;
    }
    if (state.selectedSource === "all-custom") {
      return getAllCustomQuestions();
    }
    if (state.selectedSource === "all-mixed") {
      return [...MILLIONAIRE_QUESTIONS, ...getAllCustomQuestions()];
    }
    const found = state.sources.find((s) => s.id === state.selectedSource);
    return found && Array.isArray(found.questions) ? found.questions : [];
  }

  function getFilteredPool() {
    let pool = getBasePool();

    if (
      state.selectedCategory !== "all" &&
      (state.selectedSource === "builtin-millionaire" || state.selectedSource === "all-mixed")
    ) {
      pool = pool.filter((q) => q.category === state.selectedCategory);
    }

    if (state.selectedDifficulty === "easy") {
      pool = pool.filter((q) => q.level <= 5);
    } else if (state.selectedDifficulty === "medium") {
      pool = pool.filter((q) => q.level >= 6 && q.level <= 10);
    } else if (state.selectedDifficulty === "hard") {
      pool = pool.filter((q) => q.level >= 11);
    }

    if (state.selectedMode === "missed") {
      pool = pool.filter((q) => isMissedOrFlagged(q.id));
    } else if (state.selectedMode === "unseen") {
      pool = pool.filter((q) => {
        const st = getQuestionStats(q.id);
        return st.correct === 0 && st.wrong === 0;
      });
    }

    return pool;
  }

  function buildQueueFromPool() {
    const pool = getFilteredPool();
    if (!pool.length) {
      state.queue = [];
      state.currentIndex = 0;
      state.flashQueue = [];
      state.flashIndex = 0;
      return;
    }

    if (state.selectedMode === "ladder") {
      // Plocka 15 frågor i stigande svårighetsgrad (1..15)
      const byLevel = [];
      const usedIds = new Set();
      for (let lvl = 1; lvl <= 15; lvl += 1) {
        const exact = shuffle(pool.filter((q) => q.level === lvl && !usedIds.has(q.id)));
        let pick = exact[0];
        if (!pick) {
          const nearby = shuffle(
            pool.filter((q) => Math.abs(q.level - lvl) <= 3 && !usedIds.has(q.id))
          );
          pick = nearby[0];
        }
        if (!pick) {
          const anyLeft = shuffle(pool.filter((q) => !usedIds.has(q.id)));
          pick = anyLeft[0];
        }
        if (pick) {
          usedIds.add(pick.id);
          byLevel.push({ ...pick, displayLevel: lvl });
        }
      }
      state.queue = byLevel;
      state.ladderStep = 1;
      state.ladderFinished = false;
      state.usedLifelines = { fifty: false, audience: false, hint: false };
    } else {
      // Sortera så att felbesvarade/obesvarade lätt blandas in tidigt
      state.queue = shuffle(pool);
      state.usedLifelines = { fifty: false, audience: false, hint: false };
    }

    state.currentIndex = 0;
    state.answeredCurrent = false;
    state.selectedOptionIndex = -1;
    state.eliminatedOptions = new Set();
    state.sessionCorrect = 0;
    state.sessionTotal = 0;

    // Flashcards-kö synkas med samma urval
    state.flashQueue = shuffle(pool);
    state.flashIndex = 0;
    state.flashRevealed = false;
  }

  function populateSelectors() {
    if (els.sourceSelect) {
      const prev = state.selectedSource;
      const customCount = getAllCustomQuestions().length;
      const options = [
        {
          value: "builtin-millionaire",
          label: `Klassiska Millionaire-frågor (${MILLIONAIRE_QUESTIONS.length} st)`,
        },
        {
          value: "all-mixed",
          label: `Blanda allt (${MILLIONAIRE_QUESTIONS.length + customCount} frågor)`,
        },
      ];
      if (state.sources.length > 0) {
        options.push({
          value: "all-custom",
          label: `Alla mina PDF:er & texter (${customCount} frågor)`,
        });
        for (const src of state.sources) {
          const tag = src.kind === "pdf" ? "PDF" : src.kind === "txt" ? "TXT" : "Fri text";
          options.push({
            value: src.id,
            label: `[${tag}] ${src.title} (${(src.questions || []).length} frågor)`,
          });
        }
      }

      els.sourceSelect.innerHTML = options
        .map((opt) => `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.label)}</option>`)
        .join("");

      const exists = options.some((o) => o.value === prev);
      state.selectedSource = exists ? prev : "builtin-millionaire";
      els.sourceSelect.value = state.selectedSource;
    }

    if (els.categorySelect) {
      const isBuiltinVisible =
        state.selectedSource === "builtin-millionaire" || state.selectedSource === "all-mixed";
      const prev = state.selectedCategory;
      const catOptions = [{ value: "all", label: "Alla kategorier" }];
      if (isBuiltinVisible) {
        for (const cat of MILLIONAIRE_CATEGORIES) {
          const count = MILLIONAIRE_QUESTIONS.filter((q) => q.category === cat).length;
          catOptions.push({ value: cat, label: `${cat} (${count})` });
        }
      }
      els.categorySelect.innerHTML = catOptions
        .map((opt) => `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.label)}</option>`)
        .join("");
      els.categorySelect.disabled = !isBuiltinVisible;
      state.selectedCategory = catOptions.some((o) => o.value === prev) ? prev : "all";
      els.categorySelect.value = state.selectedCategory;
    }
  }

  function renderStats() {
    const pool = getFilteredPool();
    const allKnown = [...MILLIONAIRE_QUESTIONS, ...getAllCustomQuestions()];
    const missedCount = allKnown.filter((q) => isMissedOrFlagged(q.id)).length;
    const accuracy =
      state.progress.totalAnswered > 0
        ? Math.round((state.progress.totalCorrect / state.progress.totalAnswered) * 100)
        : 0;

    if (els.statPool) els.statPool.textContent = formatNumber(pool.length);
    if (els.statAccuracy) {
      els.statAccuracy.textContent =
        state.progress.totalAnswered > 0
          ? `${accuracy}% (${state.progress.totalCorrect}/${state.progress.totalAnswered})`
          : "0%";
    }
    if (els.statMissed) els.statMissed.textContent = formatNumber(missedCount);
    if (els.statSources) els.statSources.textContent = formatNumber(state.sources.length);
  }

  function renderLadder() {
    if (!els.ladderList) return;
    const currentQ = state.queue[state.currentIndex];
    const activeLevel =
      state.selectedMode === "ladder"
        ? state.ladderStep
        : currentQ
        ? currentQ.level
        : 1;

    els.ladderList.innerHTML = [...MILLIONAIRE_LADDER]
      .reverse()
      .map((step) => {
        const isCurrent = step.level === activeLevel;
        const isPassed = state.selectedMode === "ladder" && step.level < state.ladderStep;
        const cls = [
          "rep-ladder-item",
          step.safe ? "is-safe" : "",
          isCurrent ? "is-current" : "",
          isPassed ? "is-passed" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return `<li class="${cls}"><span>${step.level}</span><strong>${escapeHtml(step.prize)}</strong></li>`;
      })
      .join("");
  }

  function renderQuiz() {
    renderStats();
    renderLadder();

    const currentQ = state.queue[state.currentIndex];
    if (!currentQ) {
      if (els.quizMeta) els.quizMeta.textContent = "Ingen fråga i detta urval";
      if (els.quizQuestion) {
        if (state.selectedMode === "missed") {
          els.quizQuestion.textContent =
            "Inga felbesvarade eller markerade frågor just nu. Byt till 'Fri repetition' eller spela en runda!";
        } else if (state.selectedSource === "all-custom" && state.sources.length === 0) {
          els.quizQuestion.textContent =
            "Du har inte lagt till någon egen PDF eller text än. Öppna fliken 'Lägg till PDF, TXT & Fri text' ovan.";
        } else {
          els.quizQuestion.textContent =
            "Inga frågor matchar valt filter. Prova att välja 'Alla kategorier' och 'Alla nivåer'.";
        }
      }
      if (els.quizOptions) els.quizOptions.innerHTML = "";
      if (els.quizFeedback) {
        els.quizFeedback.hidden = true;
        els.quizFeedback.innerHTML = "";
      }
      if (els.lifelineOutput) {
        els.lifelineOutput.hidden = true;
        els.lifelineOutput.textContent = "";
      }
      if (els.nextQuestionButton) els.nextQuestionButton.disabled = true;
      if (els.flagButton) els.flagButton.disabled = true;
      return;
    }

    const levelNum =
      state.selectedMode === "ladder" ? currentQ.displayLevel || state.ladderStep : currentQ.level;
    const prize = levelToPrize(levelNum);
    const qStats = getQuestionStats(currentQ.id);

    if (els.quizMeta) {
      els.quizMeta.innerHTML = `
        <span class="rep-pill">${escapeHtml(currentQ.category)}</span>
        <span class="rep-pill rep-pill-brand">Nivå ${levelNum} · ${escapeHtml(prize)}</span>
        <span class="rep-pill">${state.currentIndex + 1} / ${state.queue.length}</span>
        ${qStats.wrong > 0 ? `<span class="rep-pill rep-pill-warn">Tidigare fel: ${qStats.wrong}</span>` : ""}
      `;
    }

    if (els.quizQuestion) {
      els.quizQuestion.textContent = currentQ.question;
    }

    if (els.quizOptions) {
      els.quizOptions.innerHTML = currentQ.options
        .map((opt, idx) => {
          const isEliminated = state.eliminatedOptions.has(idx);
          const isCorrect = state.answeredCurrent && idx === currentQ.correctIndex;
          const isWrongPicked =
            state.answeredCurrent && idx === state.selectedOptionIndex && idx !== currentQ.correctIndex;
          const cls = [
            "rep-option",
            isEliminated ? "is-eliminated" : "",
            isCorrect ? "is-correct" : "",
            isWrongPicked ? "is-wrong" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const disabled = state.answeredCurrent || isEliminated ? "disabled" : "";
          return `
            <button type="button" class="${cls}" data-opt-idx="${idx}" ${disabled}>
              <span class="rep-option-letter">${OPTION_LETTERS[idx]}</span>
              <span class="rep-option-text">${escapeHtml(opt)}</span>
            </button>
          `;
        })
        .join("");
    }

    // Livlinor
    const lifelinesLocked = state.answeredCurrent || state.ladderFinished;
    if (els.lifeline5050) {
      els.lifeline5050.disabled = lifelinesLocked || state.usedLifelines.fifty;
    }
    if (els.lifelineAudience) {
      els.lifelineAudience.disabled = lifelinesLocked || state.usedLifelines.audience;
    }
    if (els.lifelineHint) {
      els.lifelineHint.disabled = lifelinesLocked || state.usedLifelines.hint;
    }

    if (els.flagButton) {
      els.flagButton.disabled = false;
      els.flagButton.textContent = qStats.flagged
        ? "Markerad för repetition ✓"
        : "Markera för repetition";
      els.flagButton.classList.toggle("is-active", Boolean(qStats.flagged));
    }

    if (els.nextQuestionButton) {
      els.nextQuestionButton.disabled = !state.answeredCurrent;
      els.nextQuestionButton.textContent =
        state.ladderFinished
          ? "Starta ny stege"
          : state.currentIndex + 1 >= state.queue.length
          ? "Börja om blandad runda"
          : "Nästa fråga";
    }

    if (els.quizStatus) {
      els.quizStatus.textContent =
        state.selectedMode === "ladder"
          ? `Miljonärsstegen: steg ${state.ladderStep} av 15 · Rätt i rundan: ${state.sessionCorrect}/${state.sessionTotal}`
          : `Runda: ${state.sessionCorrect} rätt av ${state.sessionTotal} besvarade · Genvägar: A–D (eller 1–4) och Enter`;
    }
  }

  async function handleAnswer(optIdx) {
    const currentQ = state.queue[state.currentIndex];
    if (!currentQ || state.answeredCurrent || state.eliminatedOptions.has(optIdx)) return;

    state.answeredCurrent = true;
    state.selectedOptionIndex = optIdx;
    state.sessionTotal += 1;

    const isCorrect = optIdx === currentQ.correctIndex;
    const prev = getQuestionStats(currentQ.id);
    state.progress.answered[currentQ.id] = {
      correct: prev.correct + (isCorrect ? 1 : 0),
      wrong: prev.wrong + (isCorrect ? 0 : 1),
      flagged: isCorrect ? prev.flagged : true,
      lastSeen: Date.now(),
    };
    state.progress.totalAnswered += 1;
    if (isCorrect) {
      state.progress.totalCorrect += 1;
      state.sessionCorrect += 1;
      if (state.selectedMode === "ladder") {
        if (state.ladderStep > state.progress.bestLadderLevel) {
          state.progress.bestLadderLevel = state.ladderStep;
        }
        if (state.ladderStep >= 15) {
          state.ladderFinished = true;
        }
      }
    } else if (state.selectedMode === "ladder") {
      state.ladderFinished = true;
    }

    await saveStudyProgress(state.progress);

    if (els.quizFeedback) {
      els.quizFeedback.hidden = false;
      els.quizFeedback.className = `rep-feedback ${isCorrect ? "is-ok" : "is-wrong"}`;
      const correctLetter = OPTION_LETTERS[currentQ.correctIndex];
      const correctText = currentQ.options[currentQ.correctIndex];
      let headline = isCorrect
        ? `Rätt! (${correctLetter}: ${correctText})`
        : `Fel. Rätt svar är ${correctLetter}: ${correctText}`;

      if (state.selectedMode === "ladder") {
        if (isCorrect && state.ladderStep >= 15) {
          headline = `GRATTIS! Du klarade alla 15 steg och vann 1 000 000 kr!`;
        } else if (!isCorrect) {
          const safePrize =
            state.ladderStep > 10
              ? "75 000 kr"
              : state.ladderStep > 5
              ? "10 000 kr"
              : "0 kr";
          headline += ` · Stegen avslutades på nivå ${state.ladderStep} (säkrad nivå: ${safePrize}).`;
        }
      }

      els.quizFeedback.innerHTML = `
        <strong>${escapeHtml(headline)}</strong>
        <p>${escapeHtml(currentQ.explanation || "")}</p>
      `;
    }

    renderQuiz();
  }

  function nextQuestion() {
    if (state.ladderFinished) {
      buildQueueFromPool();
      if (els.quizFeedback) els.quizFeedback.hidden = true;
      if (els.lifelineOutput) els.lifelineOutput.hidden = true;
      renderQuiz();
      return;
    }

    if (state.currentIndex + 1 >= state.queue.length) {
      buildQueueFromPool();
    } else {
      state.currentIndex += 1;
      if (state.selectedMode === "ladder") {
        state.ladderStep = Math.min(15, state.ladderStep + 1);
      } else {
        // I fri repetition återställs livlinor varje fråga så man kan öva fritt
        state.usedLifelines = { fifty: false, audience: false, hint: false };
      }
      state.answeredCurrent = false;
      state.selectedOptionIndex = -1;
      state.eliminatedOptions = new Set();
    }

    if (els.quizFeedback) els.quizFeedback.hidden = true;
    if (els.lifelineOutput) els.lifelineOutput.hidden = true;
    renderQuiz();
  }

  function use5050() {
    const currentQ = state.queue[state.currentIndex];
    if (!currentQ || state.answeredCurrent || state.usedLifelines.fifty) return;
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== currentQ.correctIndex);
    const toRemove = shuffle(wrongIndices).slice(0, 2);
    toRemove.forEach((i) => state.eliminatedOptions.add(i));
    state.usedLifelines.fifty = true;
    if (els.lifelineOutput) {
      els.lifelineOutput.hidden = false;
      els.lifelineOutput.textContent = `50:50 använd — två felaktiga alternativ togs bort.`;
    }
    renderQuiz();
  }

  function useAudience() {
    const currentQ = state.queue[state.currentIndex];
    if (!currentQ || state.answeredCurrent || state.usedLifelines.audience) return;
    state.usedLifelines.audience = true;
    const activeIndices = [0, 1, 2, 3].filter((i) => !state.eliminatedOptions.has(i));
    const weights = {};
    const correctBoost = currentQ.level <= 5 ? 62 : currentQ.level <= 10 ? 50 : 40;
    let remaining = 100 - correctBoost;
    weights[currentQ.correctIndex] = correctBoost;

    const others = activeIndices.filter((i) => i !== currentQ.correctIndex);
    others.forEach((idx, pos) => {
      if (pos === others.length - 1) {
        weights[idx] = remaining;
      } else {
        const share = Math.floor(Math.random() * (remaining + 1));
        weights[idx] = share;
        remaining -= share;
      }
    });

    if (els.lifelineOutput) {
      els.lifelineOutput.hidden = false;
      const summary = activeIndices
        .map((i) => `${OPTION_LETTERS[i]}: ${weights[i] || 0}%`)
        .join("  ·  ");
      els.lifelineOutput.textContent = `Publikhjälp: ${summary}`;
    }
    renderQuiz();
  }

  function useHint() {
    const currentQ = state.queue[state.currentIndex];
    if (!currentQ || state.answeredCurrent || state.usedLifelines.hint) return;
    state.usedLifelines.hint = true;
    if (els.lifelineOutput) {
      els.lifelineOutput.hidden = false;
      els.lifelineOutput.textContent = `Ledtråd: ${
        currentQ.hint || "Tänk igenom nyckelorden i frågan och uteslut orimliga alternativ."
      }`;
    }
    renderQuiz();
  }

  // ---------- Flashcards ----------

  function renderFlashcards() {
    const card = state.flashQueue[state.flashIndex];
    if (!card) {
      if (els.flashCounter) els.flashCounter.textContent = "0 / 0";
      if (els.flashFront) {
        els.flashFront.textContent =
          "Inga kort i valt urval. Välj en källa ovan eller lägg till egen PDF/text.";
      }
      if (els.flashBack) els.flashBack.hidden = true;
      if (els.flashRevealBtn) els.flashRevealBtn.disabled = true;
      if (els.flashKnownBtn) els.flashKnownBtn.disabled = true;
      if (els.flashRepeatBtn) els.flashRepeatBtn.disabled = true;
      return;
    }

    if (els.flashCounter) {
      els.flashCounter.textContent = `Kort ${state.flashIndex + 1} av ${state.flashQueue.length} · ${card.category}`;
    }
    if (els.flashFront) {
      els.flashFront.textContent = card.question;
    }
    if (els.flashBack) {
      els.flashBack.hidden = !state.flashRevealed;
      const answerText = card.options[card.correctIndex];
      els.flashBack.innerHTML = `
        <p class="rep-flash-answer"><strong>Svar:</strong> ${escapeHtml(answerText)}</p>
        <p class="rep-flash-exp">${escapeHtml(card.explanation || "")}</p>
      `;
    }
    if (els.flashRevealBtn) {
      els.flashRevealBtn.disabled = false;
      els.flashRevealBtn.textContent = state.flashRevealed ? "Dölj svar" : "Visa svar";
    }
    if (els.flashKnownBtn) els.flashKnownBtn.disabled = !state.flashRevealed;
    if (els.flashRepeatBtn) els.flashRepeatBtn.disabled = !state.flashRevealed;
  }

  async function markFlashcard(known) {
    const card = state.flashQueue[state.flashIndex];
    if (!card) return;
    const prev = getQuestionStats(card.id);
    state.progress.answered[card.id] = {
      correct: prev.correct + (known ? 1 : 0),
      wrong: prev.wrong + (known ? 0 : 1),
      flagged: !known,
      lastSeen: Date.now(),
    };
    await saveStudyProgress(state.progress);

    if (!known) {
      // Lägg in kortet igen lite senare i leken så det repeteras
      const insertAt = Math.min(state.flashQueue.length, state.flashIndex + 4);
      state.flashQueue.splice(insertAt, 0, card);
      if (els.flashStatus) {
        els.flashStatus.textContent = "Markerat för repetition — dyker upp igen om några kort.";
      }
    } else if (els.flashStatus) {
      els.flashStatus.textContent = "Bra! Markerad som känd.";
    }

    state.flashIndex = (state.flashIndex + 1) % state.flashQueue.length;
    state.flashRevealed = false;
    renderStats();
    renderFlashcards();
  }

  // ---------- Bibliotek (PDF, TXT & obegränsad fri text) ----------

  function setUploadProgress(percent, message, isError = false) {
    if (els.uploadProgressWrap) {
      els.uploadProgressWrap.hidden = percent === null;
    }
    if (els.uploadProgressBar && percent !== null) {
      els.uploadProgressBar.style.width = `${Math.max(0, Math.min(100, percent))}%`;
    }
    if (els.uploadStatus) {
      els.uploadStatus.textContent = message;
      els.uploadStatus.className = `rep-upload-status ${isError ? "is-error" : ""}`;
    }
  }

  function renderSourceLibrary() {
    if (!els.sourceLibrary) return;
    if (!state.sources.length) {
      els.sourceLibrary.innerHTML = `<p class="rep-empty-note">Inga egna PDF:er eller texter tillagda ännu. Ladda upp filer eller klistra in fri text ovan.</p>`;
      return;
    }

    els.sourceLibrary.innerHTML = state.sources
      .map((src) => {
        const badge = src.kind === "pdf" ? "PDF" : src.kind === "txt" ? "TXT" : "Fri text";
        const pagesText = src.pageCount > 1 ? `${src.pageCount} sidor · ` : "";
        const qCount = (src.questions || []).length;
        const dateStr = src.createdAt
          ? new Date(src.createdAt).toLocaleDateString("sv-SE")
          : "";
        return `
          <article class="rep-source-card" data-source-id="${escapeHtml(src.id)}">
            <div class="rep-source-head">
              <span class="rep-pill rep-pill-brand">${badge}</span>
              <strong>${escapeHtml(src.title)}</strong>
              <span class="rep-source-date">${escapeHtml(dateStr)}</span>
            </div>
            <p class="rep-source-meta">
              ${pagesText}${formatNumber(src.wordCount)} ord · ${formatNumber(src.charCount)} tecken · <strong>${qCount} frågor</strong>
            </p>
            <div class="rep-source-actions">
              <button type="button" class="primary-button rep-btn-sm" data-src-action="quiz" data-src-id="${escapeHtml(src.id)}">Repetera (Quiz)</button>
              <button type="button" class="ghost-button rep-btn-sm" data-src-action="flash" data-src-id="${escapeHtml(src.id)}">Flashcards</button>
              <button type="button" class="ghost-button rep-btn-sm" data-src-action="regen" data-src-id="${escapeHtml(src.id)}">Nya frågor</button>
              <button type="button" class="text-button rep-btn-sm rep-btn-danger" data-src-action="delete" data-src-id="${escapeHtml(src.id)}">Ta bort</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  async function ingestTextAsSource({ title, kind, fileName, text, pageCount = 1 }) {
    const cleanTitle =
      String(title || "").trim() ||
      String(fileName || "").replace(/\.[^.]+$/, "") ||
      `Egen text (${new Date().toLocaleDateString("sv-SE")})`;

    const sourceId = `src-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const maxQuestions = Math.min(120, Math.max(25, Math.floor(text.length / 600)));

    setUploadProgress(85, `Skapar repetitionsfrågor från "${cleanTitle}" …`);
    const questions = await generateQuestionsFromText(text, {
      sourceId,
      sourceLabel: cleanTitle,
      maxQuestions,
      seed: Date.now(),
    });

    if (!questions.length) {
      throw new Error(
        `Kunde inte skapa flervalsfrågor från "${cleanTitle}". Lägg till minst ett par fullständiga meningar eller Fråga:/Svar:-rader.`
      );
    }

    const record = {
      id: sourceId,
      title: cleanTitle,
      kind,
      fileName: fileName || "",
      charCount: text.length,
      wordCount: countWords(text),
      pageCount,
      createdAt: Date.now(),
      text,
      questions,
    };

    await saveStudySource(record);
    state.sources.unshift(record);
    populateSelectors();
    renderSourceLibrary();
    renderStats();
    return record;
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length || state.isImporting) return;
    state.isImporting = true;

    let importedCount = 0;
    let totalQuestions = 0;
    let lastSource = null;
    const errors = [];

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const lower = file.name.toLowerCase();
        const isPdf = lower.endsWith(".pdf") || file.type === "application/pdf";
        const isText =
          lower.endsWith(".txt") ||
          lower.endsWith(".md") ||
          lower.endsWith(".csv") ||
          lower.endsWith(".json") ||
          file.type.startsWith("text/");

        if (!isPdf && !isText) {
          errors.push(`"${file.name}" stöds inte (välj .pdf, .txt, .md, .csv eller .json).`);
          continue;
        }

        try {
          let extracted;
          if (isPdf) {
            setUploadProgress(5, `Läser PDF "${file.name}" …`);
            extracted = await extractTextFromPdfFile(file, ({ page, totalPages, percent }) => {
              setUploadProgress(
                Math.min(80, Math.round(percent * 0.8)),
                `Läser "${file.name}" (sida ${page} av ${totalPages}) …`
              );
            });
          } else {
            setUploadProgress(35, `Läser textfil "${file.name}" …`);
            extracted = await extractTextFromTextFile(file);
          }

          lastSource = await ingestTextAsSource({
            title: file.name.replace(/\.[^.]+$/, ""),
            kind: isPdf ? "pdf" : "txt",
            fileName: file.name,
            text: extracted.text,
            pageCount: extracted.pageCount || 1,
          });
          importedCount += 1;
          totalQuestions += lastSource.questions.length;
        } catch (err) {
          errors.push(err?.message || `Kunde inte läsa "${file.name}".`);
        }
      }

      if (importedCount > 0 && lastSource) {
        const errSuffix = errors.length ? ` (Varning: ${errors.join(" ")})` : "";
        setUploadProgress(
          100,
          `Klart! Lade till ${importedCount} fil${importedCount > 1 ? "er" : ""} med ${totalQuestions} repetitionsfrågor.${errSuffix}`,
          false
        );
        // Välj den senast uppladdade källan direkt om man vill starta
        state.selectedSource = lastSource.id;
        populateSelectors();
        buildQueueFromPool();
        renderQuiz();
        renderFlashcards();
      } else if (errors.length) {
        setUploadProgress(null, errors.join(" "), true);
      }
    } finally {
      state.isImporting = false;
      if (els.fileInput) els.fileInput.value = "";
    }
  }

  async function handleSaveFreeText() {
    if (state.isImporting) return;
    const text = String(els.freeTextInput?.value || "").trim();
    if (text.length < 25) {
      setUploadProgress(
        null,
        "Skriv eller klistra in minst ett par meningar (eller Fråga/Svar-par) först.",
        true
      );
      return;
    }

    state.isImporting = true;
    try {
      const title = els.freeTitleInput?.value?.trim() || "";
      const record = await ingestTextAsSource({
        title,
        kind: "text",
        fileName: "",
        text,
        pageCount: 1,
      });

      if (els.freeTitleInput) els.freeTitleInput.value = "";
      if (els.freeTextInput) els.freeTextInput.value = "";
      updateFreeTextCounter();

      setUploadProgress(
        100,
        `Sparade "${record.title}" (${formatNumber(record.wordCount)} ord) och skapade ${record.questions.length} repetitionsfrågor!`,
        false
      );

      state.selectedSource = record.id;
      populateSelectors();
      buildQueueFromPool();
      renderQuiz();
      renderFlashcards();
      switchTab("quiz");
    } catch (err) {
      setUploadProgress(null, err?.message || "Kunde inte spara fritexten.", true);
    } finally {
      state.isImporting = false;
    }
  }

  function updateFreeTextCounter() {
    if (!els.freeTextStats || !els.freeTextInput) return;
    const val = els.freeTextInput.value || "";
    const chars = val.length;
    const words = countWords(val);
    els.freeTextStats.textContent = `${formatNumber(words)} ord · ${formatNumber(chars)} tecken (ingen övre gräns)`;
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    els.tabs.forEach((btn) => {
      const active = btn.dataset.repTab === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    els.panes.forEach((pane) => {
      pane.hidden = pane.dataset.repPane !== tabName;
    });
    if (tabName === "flashcards") {
      renderFlashcards();
    } else if (tabName === "quiz") {
      renderQuiz();
    } else if (tabName === "library") {
      renderSourceLibrary();
    }
  }

  // ---------- Event listeners ----------

  els.tabs.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.repTab));
  });

  els.sourceSelect?.addEventListener("change", (e) => {
    state.selectedSource = e.target.value;
    populateSelectors();
    buildQueueFromPool();
    renderQuiz();
    renderFlashcards();
  });

  els.categorySelect?.addEventListener("change", (e) => {
    state.selectedCategory = e.target.value;
    buildQueueFromPool();
    renderQuiz();
    renderFlashcards();
  });

  els.difficultySelect?.addEventListener("change", (e) => {
    state.selectedDifficulty = e.target.value;
    buildQueueFromPool();
    renderQuiz();
    renderFlashcards();
  });

  els.modeSelect?.addEventListener("change", (e) => {
    state.selectedMode = e.target.value;
    buildQueueFromPool();
    renderQuiz();
    renderFlashcards();
  });

  els.startQuizButton?.addEventListener("click", () => {
    buildQueueFromPool();
    if (els.quizFeedback) els.quizFeedback.hidden = true;
    if (els.lifelineOutput) els.lifelineOutput.hidden = true;
    renderQuiz();
    renderFlashcards();
  });

  els.resetProgressButton?.addEventListener("click", async () => {
    state.progress = { answered: {}, bestLadderLevel: 0, totalCorrect: 0, totalAnswered: 0 };
    await saveStudyProgress(state.progress);
    buildQueueFromPool();
    renderQuiz();
    renderFlashcards();
  });

  els.quizOptions?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-opt-idx]");
    if (!btn) return;
    handleAnswer(Number(btn.dataset.optIdx));
  });

  els.lifeline5050?.addEventListener("click", use5050);
  els.lifelineAudience?.addEventListener("click", useAudience);
  els.lifelineHint?.addEventListener("click", useHint);

  els.flagButton?.addEventListener("click", async () => {
    const currentQ = state.queue[state.currentIndex];
    if (!currentQ) return;
    const prev = getQuestionStats(currentQ.id);
    state.progress.answered[currentQ.id] = {
      ...prev,
      flagged: !prev.flagged,
      lastSeen: Date.now(),
    };
    await saveStudyProgress(state.progress);
    renderQuiz();
  });

  els.nextQuestionButton?.addEventListener("click", nextQuestion);

  // Flashcards
  els.flashRevealBtn?.addEventListener("click", () => {
    state.flashRevealed = !state.flashRevealed;
    renderFlashcards();
  });
  els.flashKnownBtn?.addEventListener("click", () => markFlashcard(true));
  els.flashRepeatBtn?.addEventListener("click", () => markFlashcard(false));

  // Filuppladdning & drag-and-drop
  els.fileInput?.addEventListener("change", (e) => handleFiles(e.target.files));

  if (els.dropzone) {
    const prevent = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    ["dragenter", "dragover"].forEach((ev) => {
      els.dropzone.addEventListener(ev, (e) => {
        prevent(e);
        els.dropzone.classList.add("is-dragover");
      });
    });
    ["dragleave", "drop"].forEach((ev) => {
      els.dropzone.addEventListener(ev, (e) => {
        prevent(e);
        els.dropzone.classList.remove("is-dragover");
      });
    });
    els.dropzone.addEventListener("drop", (e) => {
      handleFiles(e.dataTransfer?.files);
    });
  }

  // Fri text
  els.freeTextInput?.addEventListener("input", updateFreeTextCounter);
  els.saveFreeTextButton?.addEventListener("click", handleSaveFreeText);
  els.clearFreeTextButton?.addEventListener("click", () => {
    if (els.freeTitleInput) els.freeTitleInput.value = "";
    if (els.freeTextInput) els.freeTextInput.value = "";
    updateFreeTextCounter();
  });

  // Biblioteksknappar
  els.sourceLibrary?.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-src-action]");
    if (!btn) return;
    const action = btn.dataset.srcAction;
    const id = btn.dataset.srcId;
    const src = state.sources.find((s) => s.id === id);
    if (!src) return;

    if (action === "quiz") {
      state.selectedSource = src.id;
      populateSelectors();
      buildQueueFromPool();
      switchTab("quiz");
      return;
    }

    if (action === "flash") {
      state.selectedSource = src.id;
      populateSelectors();
      buildQueueFromPool();
      switchTab("flashcards");
      return;
    }

    if (action === "regen") {
      btn.disabled = true;
      btn.textContent = "Skapar …";
      try {
        const maxQuestions = Math.min(120, Math.max(25, Math.floor((src.text || "").length / 600)));
        const fresh = await generateQuestionsFromText(src.text || "", {
          sourceId: src.id,
          sourceLabel: src.title,
          maxQuestions,
          seed: Date.now() + Math.floor(Math.random() * 100000),
        });
        if (fresh.length > 0) {
          src.questions = fresh;
          await saveStudySource(src);
          populateSelectors();
          renderSourceLibrary();
          if (state.selectedSource === src.id || state.selectedSource === "all-custom" || state.selectedSource === "all-mixed") {
            buildQueueFromPool();
            renderQuiz();
            renderFlashcards();
          }
          setUploadProgress(100, `Skapade ${fresh.length} nya frågor från "${src.title}".`);
        }
      } finally {
        btn.disabled = false;
        btn.textContent = "Nya frågor";
      }
      return;
    }

    if (action === "delete") {
      await deleteStudySource(src.id);
      state.sources = state.sources.filter((s) => s.id !== src.id);
      if (state.selectedSource === src.id) {
        state.selectedSource = "builtin-millionaire";
      }
      populateSelectors();
      buildQueueFromPool();
      renderSourceLibrary();
      renderQuiz();
      renderFlashcards();
      setUploadProgress(null, `Tog bort "${src.title}".`);
    }
  });

  // Tangentbordsgenvägar (endast när man inte skriver i ett input/textarea-fält och rutan är synlig)
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (state.activeTab !== "quiz") return;

    const rect = root.getBoundingClientRect();
    const inView = rect.top < window.innerHeight && rect.bottom > 0;
    if (!inView) return;

    const key = e.key.toUpperCase();
    const map = { A: 0, B: 1, C: 2, D: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
    if (key in map && !state.answeredCurrent) {
      e.preventDefault();
      handleAnswer(map[key]);
    } else if (e.key === "Enter" && state.answeredCurrent) {
      e.preventDefault();
      nextQuestion();
    }
  });

  // Initiera
  populateSelectors();
  buildQueueFromPool();
  updateFreeTextCounter();
  renderSourceLibrary();
  renderQuiz();
  renderFlashcards();
}
