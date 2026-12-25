// Motor för repetition av egna PDF-filer, TXT/MD/CSV/JSON-filer och obegränsad fri text.
// Lagring sker i IndexedDB (klarar hundratals MB utan att localStorage slår i taket)
// med automatisk fallback i minnet om webbläsaren blockerar IndexedDB.

const DB_NAME = "lakarjobb-repetition-db";
const DB_VERSION = 1;
const STORE_SOURCES = "sources";
const STORE_META = "meta";
const PROGRESS_LS_KEY = "lakarjobb-repetition-progress-v1";

const memoryFallback = {
  sources: new Map(),
  progress: null,
};

let dbPromise = null;
let pdfLibPromise = null;

function yieldToUi() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function openDb() {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  if (dbPromise) {
    return dbPromise;
  }
  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_SOURCES)) {
          db.createObjectStore(STORE_SOURCES, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function listStudySources() {
  const db = await openDb();
  if (!db) {
    return Array.from(memoryFallback.sources.values()).sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SOURCES, "readonly");
      const req = tx.objectStore(STORE_SOURCES).getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? req.result : [];
        items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        resolve(items);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveStudySource(source) {
  memoryFallback.sources.set(source.id, source);
  const db = await openDb();
  if (!db) {
    return source;
  }
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_SOURCES, "readwrite");
      tx.objectStore(STORE_SOURCES).put(source);
      tx.oncomplete = () => resolve(source);
      tx.onerror = () => reject(tx.error || new Error("Kunde inte spara källan i webbläsaren."));
    } catch (error) {
      reject(error);
    }
  });
}

export async function deleteStudySource(id) {
  memoryFallback.sources.delete(id);
  const db = await openDb();
  if (!db) {
    return;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SOURCES, "readwrite");
      tx.objectStore(STORE_SOURCES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadStudyProgress() {
  const db = await openDb();
  if (db) {
    const fromDb = await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_META, "readonly");
        const req = tx.objectStore(STORE_META).get("progress");
        req.onsuccess = () => resolve(req.result?.data || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (fromDb && typeof fromDb === "object") {
      return fromDb;
    }
  }
  if (memoryFallback.progress) {
    return memoryFallback.progress;
  }
  try {
    const raw = localStorage.getItem(PROGRESS_LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch {
    // ignorera
  }
  return { answered: {}, bestLadderLevel: 0, totalCorrect: 0, totalAnswered: 0 };
}

export async function saveStudyProgress(progress) {
  memoryFallback.progress = progress;
  try {
    localStorage.setItem(PROGRESS_LS_KEY, JSON.stringify(progress));
  } catch {
    // localStorage kan vara fullt/avstängt, IndexedDB tar hand om det
  }
  const db = await openDb();
  if (!db) {
    return;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, "readwrite");
      tx.objectStore(STORE_META).put({ key: "progress", data: progress });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ---------- PDF.js lazy-loader & extraktion ----------

async function loadPdfJs() {
  if (typeof window === "undefined") {
    throw new Error("PDF-läsning kräver webbläsarmiljö.");
  }
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.js";
    return window.pdfjsLib;
  }
  if (pdfLibPromise) {
    return pdfLibPromise;
  }
  pdfLibPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "./vendor/pdf.min.js";
    script.async = true;
    script.onload = () => {
      const lib = window.pdfjsLib;
      if (!lib) {
        pdfLibPromise = null;
        reject(new Error("PDF-biblioteket laddades men pdfjsLib saknas."));
        return;
      }
      lib.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.js";
      resolve(lib);
    };
    script.onerror = () => {
      pdfLibPromise = null;
      reject(new Error("Kunde inte ladda lokala PDF-biblioteket (vendor/pdf.min.js)."));
    };
    document.head.appendChild(script);
  });
  return pdfLibPromise;
}

function cleanExtractedPageText(raw) {
  return String(raw || "")
    .replace(/\u0000/g, "")
    .replace(/([A-Za-zÅÄÖåäö])-\s*\n\s*([a-zåäö])/g, "$1$2")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export async function extractTextFromPdfFile(file, onProgress = null) {
  const pdfjsLib = await loadPdfJs();
  const buffer = await file.arrayBuffer();
  let pdfDoc;
  try {
    pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  } catch (error) {
    const msg = String(error?.message || "");
    if (/password/i.test(msg)) {
      throw new Error(`"${file.name}" är lösenordsskyddad och kunde inte läsas.`);
    }
    throw new Error(`Kunde inte öppna PDF-filen "${file.name}". Kontrollera att filen inte är skadad.`);
  }

  const totalPages = pdfDoc.numPages || 0;
  if (totalPages === 0) {
    throw new Error(`PDF-filen "${file.name}" innehåller inga sidor.`);
  }

  const pages = [];
  for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const parts = [];
    let lastY = null;

    for (const item of textContent.items || []) {
      const str = typeof item.str === "string" ? item.str : "";
      if (!str) {
        if (item.hasEOL) parts.push("\n");
        continue;
      }
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
        parts.push("\n");
      } else if (parts.length > 0 && !parts[parts.length - 1].endsWith("\n") && !parts[parts.length - 1].endsWith(" ")) {
        parts.push(" ");
      }
      parts.push(str);
      if (item.hasEOL) {
        parts.push("\n");
      }
      if (y !== null) {
        lastY = y;
      }
    }

    const cleaned = cleanExtractedPageText(parts.join(""));
    if (cleaned) {
      pages.push({ page: pageNum, text: cleaned });
    }

    if (onProgress) {
      onProgress({
        page: pageNum,
        totalPages,
        percent: Math.round((pageNum / totalPages) * 100),
      });
    }

    if (pageNum % 4 === 0) {
      await yieldToUi();
    }
  }

  try {
    await pdfDoc.destroy();
  } catch {
    // ignorera städning
  }

  const combinedText = pages.map((p) => `[[SIDA ${p.page}]]\n${p.text}`).join("\n\n");
  if (combinedText.replace(/\[\[SIDA \d+\]\]/g, "").trim().length < 20) {
    throw new Error(
      `"${file.name}" verkar vara en inskannad bild-PDF utan markerbar text. Kopiera texten eller kör OCR först.`
    );
  }

  return {
    text: combinedText,
    pageCount: totalPages,
    extractedPages: pages.length,
  };
}

export async function extractTextFromTextFile(file) {
  const raw = await file.text();
  const cleaned = String(raw || "")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (!cleaned) {
    throw new Error(`Filen "${file.name}" är tom.`);
  }
  return {
    text: cleaned,
    pageCount: 1,
  };
}

// ---------- Frågegenerator (deterministisk, kraschsäker, klarar enorma texter) ----------

const STOPWORDS = new Set([
  // Svenska
  "och", "att", "det", "som", "för", "med", "till", "den", "har", "inte", "ett", "om", "på", "av",
  "var", "vid", "från", "eller", "men", "kan", "ska", "skall", "blir", "blev", "vara", "hade",
  "hon", "han", "dem", "sig", "sin", "sitt", "sina", "här", "där", "när", "hur", "vad", "vem",
  "vilken", "vilket", "vilka", "detta", "dessa", "denna", "efter", "före", "under", "över",
  "mellan", "genom", "utan", "inom", "samt", "även", "dock", "redan", "bara", "mycket", "mer",
  "mest", "fler", "flera", "alla", "allt", "andra", "annat", "olika", "stora", "stor", "stort",
  "liten", "litet", "små", "nya", "nytt", "första", "sista", "samma", "egen", "eget", "egna",
  "ofta", "alltid", "aldrig", "ibland", "också", "sedan", "därefter", "alltså", "exempel",
  "exempelvis", "bland", "annat", "enligt", "sådan", "sådant", "sådana", "kunde", "skulle",
  "måste", "får", "fick", "ger", "gav", "gör", "gjorde", "finns", "fanns", "kommer", "kom",
  "går", "gick", "tar", "tog", "ser", "såg", "kallas", "innebär", "betyder", "används",
  // Engelska
  "the", "and", "for", "that", "with", "from", "this", "these", "those", "have", "has", "had",
  "were", "been", "being", "into", "about", "after", "before", "between", "through", "during",
  "without", "within", "which", "where", "when", "what", "who", "whom", "whose", "their", "there",
  "they", "them", "than", "then", "also", "more", "most", "some", "many", "much", "very", "only",
  "other", "such", "each", "both", "will", "would", "could", "should", "must", "can", "may",
  "might", "are", "was", "not", "but", "all", "any", "one", "two", "three", "first", "second",
  "used", "using", "called", "known", "because", "while", "however", "therefore", "including",
]);

function normalizeOptionKey(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.,;:!?()[\]"'«»–—-]+$/g, "")
    .trim();
}

function truncateText(str, maxLen = 180) {
  const s = String(str || "").replace(/\s+/g, " ").trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, maxLen - 1).trimEnd()}…`;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function hashString(str) {
  let h = 2166136261;
  const s = String(str || "");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function validateQuestion(q) {
  if (!q || typeof q !== "object") return false;
  if (typeof q.question !== "string" || q.question.trim().length < 6) return false;
  if (!Array.isArray(q.options) || q.options.length !== 4) return false;
  if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) return false;

  const seen = new Set();
  for (const opt of q.options) {
    if (typeof opt !== "string" || opt.trim().length === 0) return false;
    const key = normalizeOptionKey(opt);
    if (!key || seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

function finalizeQuestion({
  sourceId,
  sourceLabel,
  category,
  level,
  question,
  correctAnswer,
  distractors,
  explanation,
  hint,
  rng,
  index,
}) {
  const cleanCorrect = truncateText(correctAnswer, 130);
  const correctKey = normalizeOptionKey(cleanCorrect);
  if (!cleanCorrect || !correctKey) return null;

  const uniqueDistractors = [];
  const usedKeys = new Set([correctKey]);

  for (const d of distractors) {
    const clean = truncateText(d, 130);
    const key = normalizeOptionKey(clean);
    if (!clean || !key || usedKeys.has(key)) continue;
    // Undvik att svaret råkar vara en ren delsträng av distraktorn eller tvärtom vid korta ord
    if (clean.length > 3 && cleanCorrect.length > 3 && (key === correctKey)) continue;
    usedKeys.add(key);
    uniqueDistractors.push(clean);
    if (uniqueDistractors.length === 3) break;
  }

  if (uniqueDistractors.length < 3) return null;

  const tagged = [
    { text: cleanCorrect, isCorrect: true },
    ...uniqueDistractors.map((text) => ({ text, isCorrect: false })),
  ];
  const shuffled = shuffleWithRng(tagged, rng);
  const correctIndex = shuffled.findIndex((item) => item.isCorrect);

  const built = {
    id: `${sourceId}-q-${index}-${hashString(question + cleanCorrect)}`,
    sourceId,
    sourceLabel,
    category: category || sourceLabel,
    level: Math.max(1, Math.min(15, Number(level) || 5)),
    question: truncateText(question, 280),
    options: shuffled.map((item) => item.text),
    correctIndex,
    explanation: truncateText(explanation || `Rätt svar: ${cleanCorrect}`, 360),
    hint: truncateText(
      hint || `Rätt svar börjar på "${cleanCorrect.slice(0, 1).toUpperCase()}" och består av ${cleanCorrect.length} tecken.`,
      180
    ),
  };

  return validateQuestion(built) ? built : null;
}

// 1. Försök tolka färdig JSON-frågebank om användaren laddar upp .json
function tryParseJsonQuestions(text, sourceId, sourceLabel, rng) {
  const trimmed = text.trim();
  if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) return [];
  try {
    const parsed = JSON.parse(trimmed);
    const arr = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.questions)
      ? parsed.questions
      : [];
    if (!arr.length) return [];

    const results = [];
    for (let i = 0; i < arr.length; i += 1) {
      const item = arr[i];
      if (!item || typeof item !== "object") continue;
      const qText = item.question || item.q || item.prompt || item.fraga || item.fråga;
      if (!qText) continue;

      if (Array.isArray(item.options) && item.options.length >= 4) {
        const opts = item.options.slice(0, 4).map((o) => String(o || "").trim());
        let cIdx = Number.isInteger(item.correctIndex) ? item.correctIndex : -1;
        if (cIdx < 0 && typeof item.answer === "string") {
          cIdx = opts.findIndex((o) => normalizeOptionKey(o) === normalizeOptionKey(item.answer));
        }
        if (cIdx >= 0 && cIdx < 4) {
          const built = finalizeQuestion({
            sourceId,
            sourceLabel,
            category: item.category || sourceLabel,
            level: item.level || ((i % 15) + 1),
            question: qText,
            correctAnswer: opts[cIdx],
            distractors: opts.filter((_, idx) => idx !== cIdx),
            explanation: item.explanation || item.forklaring || `Rätt svar: ${opts[cIdx]}`,
            hint: item.hint || item.ledtrad || "",
            rng,
            index: results.length,
          });
          if (built) results.push(built);
        }
      }
    }
    return results;
  } catch {
    return [];
  }
}

// 2. Tolka klistrade flervalsfrågor (t.ex. gamla Millionaire-listor med A) B) C) D) och Svar:)
// Delar upp klistrade flervalsfrågor i ett block per fråga. Fråga åtskiljs av tomrad
// ELLER av att nästa fråga börjar direkt under föregående svar/alternativ (utan tomrad),
// annars hamnar alternativ från en fråga på nästa frågas text.
function splitMultipleChoiceBlocks(text) {
  const isOpt = (l) => /^[A-Da-d]\s*[).:\-]\s*.+$/.test(l);
  const isAns = (l) => /^(?:svar|rätt svar|answer|correct|facit)\s*[:\-]/i.test(l);
  const isExp = (l) => /^(?:förklaring|explanation|källa)\s*[:\-]/i.test(l);
  const isQStart = (l) => /^(?:\d+\s*[).:\-]\s*|fråga\s*[:\-]|q\s*[:\-])/i.test(l);

  const out = [];
  for (const raw of String(text).split(/\n{2,}/)) {
    let cur = [];
    let seenOpt = false;
    let seenAns = false;
    for (const line of raw.split("\n").map((l) => l.trim()).filter(Boolean)) {
      const answered = seenOpt || seenAns;
      const startsNew =
        cur.length > 0 &&
        answered &&
        (isQStart(line) || (seenAns && !isAns(line) && !isExp(line)) || (seenOpt && !seenAns && !isOpt(line) && !isAns(line) && !isExp(line)));
      if (startsNew) {
        out.push(cur);
        cur = [];
        seenOpt = false;
        seenAns = false;
      }
      cur.push(line);
      if (isOpt(line)) seenOpt = true;
      if (isAns(line)) seenAns = true;
    }
    if (cur.length) out.push(cur);
  }
  return out;
}

function parseExplicitMultipleChoice(text, sourceId, sourceLabel, rng) {
  const results = [];
  const blocks = splitMultipleChoiceBlocks(text);

  for (const lines of blocks) {
    if (lines.length < 5) continue;

    const optLines = {};
    let answerLetter = null;
    let answerText = null;
    let explanation = "";
    const questionLines = [];

    for (const line of lines) {
      const optMatch = line.match(/^([A-Da-d])\s*[).:\-]\s*(.+)$/);
      if (optMatch) {
        optLines[optMatch[1].toUpperCase()] = optMatch[2].trim();
        continue;
      }
      const ansMatch = line.match(/^(?:svar|rätt svar|answer|correct|facit)\s*[:\-]\s*(.+)$/i);
      if (ansMatch) {
        const val = ansMatch[1].trim();
        const letterOnly = val.match(/^([A-Da-d])(?:\b|[).:\s])/);
        if (letterOnly) {
          answerLetter = letterOnly[1].toUpperCase();
        } else {
          answerText = val;
        }
        continue;
      }
      const expMatch = line.match(/^(?:förklaring|explanation|källa)\s*[:\-]\s*(.+)$/i);
      if (expMatch) {
        explanation = expMatch[1].trim();
        continue;
      }
      if (Object.keys(optLines).length === 0) {
        questionLines.push(line.replace(/^\d+\s*[).:\-]\s*/, "").replace(/^(?:fråga|q)\s*[:\-]\s*/i, ""));
      }
    }

    if (optLines.A && optLines.B && optLines.C && optLines.D && questionLines.length > 0) {
      const opts = [optLines.A, optLines.B, optLines.C, optLines.D];
      let cIdx = answerLetter ? ["A", "B", "C", "D"].indexOf(answerLetter) : -1;
      if (cIdx < 0 && answerText) {
        cIdx = opts.findIndex((o) => normalizeOptionKey(o) === normalizeOptionKey(answerText));
      }
      // Om ett alternativ är markerat med * eller ✓
      if (cIdx < 0) {
        cIdx = opts.findIndex((o) => /^\*|\*$|✓|✔|\(rätt\)/i.test(o));
      }
      if (cIdx >= 0) {
        const cleanedOpts = opts.map((o) => o.replace(/^\*+|\*+$/g, "").replace(/\s*(?:✓|✔|\(rätt\))\s*/gi, "").trim());
        const built = finalizeQuestion({
          sourceId,
          sourceLabel,
          category: sourceLabel,
          level: (results.length % 15) + 1,
          question: questionLines.join(" "),
          correctAnswer: cleanedOpts[cIdx],
          distractors: cleanedOpts.filter((_, idx) => idx !== cIdx),
          explanation: explanation || `Rätt svar: ${cleanedOpts[cIdx]}`,
          hint: "",
          rng,
          index: results.length,
        });
        if (built) results.push(built);
      }
    }
  }
  return results;
}

// 3. Tolka Fråga/Svar-par och Term: Definition-listor
function parseExplicitQaPairs(text, sourceId, sourceLabel, rng) {
  const pairs = [];

  // Mönster A: Fråga: ... \n Svar: ...  eller Q: ... \n A: ...
  const qaRegex = /(?:^|\n)\s*(?:fråga|q)\s*\d*\s*[:\-]\s*(.+?)\n\s*(?:svar|a|facit)\s*[:\-]\s*(.+?)(?=\n|$)/gi;
  let match;
  while ((match = qaRegex.exec(text)) !== null) {
    const q = match[1].trim();
    const a = match[2].trim();
    if (q.length >= 6 && a.length >= 1 && a.length <= 140) {
      pairs.push({ q, a, context: `${q} — ${a}` });
    }
  }

  // Mönster B: Tab-separerade eller "Term — Definition" / "Term: Definition" rader (om minst 4 rader)
  if (pairs.length < 4) {
    const linePairs = [];
    const lines = text.split("\n");
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith("[[SIDA") || line.length > 260) continue;
      const m = line.match(/^([^:\t–—-]{2,65})\s*(?:\t|–|—|:\s+|\s+-\s+)\s*(.{6,160})$/);
      if (m) {
        const term = m[1].replace(/^[\d•\-*]+\s*[).]\s*/, "").trim();
        const def = m[2].trim();
        if (term.split(/\s+/).length <= 7 && !/^(sida|page|kapitel|chapter|datum|date|källa)$/i.test(term)) {
          linePairs.push({ term, def });
        }
      }
    }
    if (linePairs.length >= 4) {
      for (const lp of linePairs) {
        pairs.push({
          q: `Vad stämmer bäst in på "${lp.term}"?`,
          a: lp.def,
          context: `${lp.term}: ${lp.def}`,
        });
      }
    }
  }

  if (pairs.length < 4) return [];

  const allAnswers = pairs.map((p) => p.a);
  const results = [];
  for (let i = 0; i < pairs.length; i += 1) {
    const item = pairs[i];
    const pool = shuffleWithRng(
      allAnswers.filter((a) => normalizeOptionKey(a) !== normalizeOptionKey(item.a)),
      rng
    );
    const built = finalizeQuestion({
      sourceId,
      sourceLabel,
      category: sourceLabel,
      level: (results.length % 15) + 1,
      question: item.q,
      correctAnswer: item.a,
      distractors: pool,
      explanation: item.context,
      hint: `Börjar på "${item.a.slice(0, 2)}..."`,
      rng,
      index: results.length,
    });
    if (built) results.push(built);
  }
  return results;
}

// 4. Dela upp obegränsad löptext i sektioner/meningar med sidreferens
function extractSentencesWithPages(text, maxCharsToProcess = 450000, seed = 1) {
  let workingText = text;

  // Om texten är gigantisk (t.ex. 2 miljoner tecken / 500-sidig bok), ta jämnt spridda
  // fönster över hela dokumentet baserat på seed så allt material kan repeteras utan att lagga.
  if (workingText.length > maxCharsToProcess) {
    const slices = 12;
    const sliceLen = Math.floor(maxCharsToProcess / slices);
    const step = Math.floor((workingText.length - sliceLen) / slices);
    const offset = ((seed * 1337) % Math.max(1, Math.floor(step / 2)));
    const parts = [];
    for (let i = 0; i < slices; i += 1) {
      const start = Math.min(workingText.length - sliceLen, i * step + offset);
      parts.push(workingText.slice(Math.max(0, start), start + sliceLen));
    }
    workingText = parts.join("\n\n");
  }

  const chunks = workingText.split(/(\[\[SIDA \d+\]\])/);
  let currentPage = null;
  const sentences = [];

  for (const chunk of chunks) {
    const pageMatch = chunk.match(/^\[\[SIDA (\d+)\]\]$/);
    if (pageMatch) {
      currentPage = Number(pageMatch[1]);
      continue;
    }

    // Skydda vanliga förkortningar från meningsbrytning
    const protectedText = chunk
      .replace(/\b(t\.ex|bl\.a|dvs|ca|osv|m\.fl|kl|dr|prof|st|nr|fig|tab|e\.g|i\.e|vs|etc)\./gi, "$1§")
      .replace(/(\d)\.(\d)/g, "$1¤$2");

    const rawParts = protectedText
      .replace(/\n{2,}/g, " . \n ")
      .split(/(?<=[.!?])\s+|\n+/);

    for (const part of rawParts) {
      const s = part
        .replace(/§/g, ".")
        .replace(/¤/g, ".")
        .replace(/\s+/g, " ")
        .trim();
      if (s.length < 35 || s.length > 320) continue;
      if (/\.{4,}|_{4,}|={4,}|-{5,}/.test(s)) continue; // innehållsförteckning/linjer
      const wordCount = s.split(/\s+/).length;
      if (wordCount < 6 || wordCount > 52) continue;
      // Kräv minst 65% bokstäver/mellanslag så tabellskräp filtreras bort
      const letters = (s.match(/[A-Za-zÅÄÖåäö]/g) || []).length;
      if (letters / s.length < 0.55) continue;

      sentences.push({ text: s, page: currentPage });
    }
  }

  return sentences;
}

function generateNumericDistractors(rawNum, rng) {
  const match = rawNum.match(/^(\d+(?:[.,]\d+)?)(.*)$/);
  if (!match) return [];
  const numStr = match[1];
  const suffix = match[2] || "";
  const usesComma = numStr.includes(",");
  const val = Number(numStr.replace(",", "."));
  if (!Number.isFinite(val)) return [];

  const isYear = Number.isInteger(val) && val >= 1400 && val <= 2035 && !suffix.trim();
  const candidates = new Set();

  const offsets = isYear
    ? [-12, -5, -3, -2, -1, 1, 2, 3, 5, 8, 12, 15]
    : val === 0
    ? [1, 2, 5, 10]
    : [-0.5, -0.25, -0.15, 0.15, 0.25, 0.5, 1.0];

  const shuffled = shuffleWithRng(offsets, rng);
  for (const off of shuffled) {
    let nextVal;
    if (isYear) {
      nextVal = Math.round(val + off);
      if (nextVal > 2027 || nextVal < 1000) continue;
    } else if (Number.isInteger(val)) {
      nextVal = Math.max(1, Math.round(val * (1 + off)));
      if (nextVal === val) nextVal = val + (off > 0 ? 2 : -1);
    } else {
      const decimals = (numStr.split(/[.,]/)[1] || "").length;
      nextVal = Number(Math.max(0.1, val * (1 + off)).toFixed(decimals));
    }
    if (nextVal === val || nextVal < 0) continue;
    let formatted = String(nextVal);
    if (usesComma) formatted = formatted.replace(".", ",");
    candidates.add(`${formatted}${suffix}`);
    if (candidates.size >= 5) break;
  }

  return Array.from(candidates);
}

function extractVocabularyPools(sentences) {
  const properNouns = new Map();
  const domainWords = new Map();
  const numbers = new Map();
  const extraWords = new Map();

  for (const { text } of sentences) {
    const words = text.match(/[A-Za-zÅÄÖåäö0-9][A-Za-zÅÄÖåäö0-9%.,/\-–]*/g) || [];
    for (let i = 0; i < words.length; i += 1) {
      const w = words[i].replace(/^[.,;:!?()"']+|[.,;:!?()"']+$/g, "");
      if (w.length < 3 || w.length > 36) continue;
      const lower = w.toLowerCase();

      if (/^\d+(?:[.,]\d+)?(?:\s?(?:%|mg|ml|kg|km|cm|mm|g|l|kr|år|h|min|mmol|µg))?$/i.test(w)) {
        numbers.set(w, (numbers.get(w) || 0) + 1);
        continue;
      }

      if (!/[A-Za-zÅÄÖåäö]{3,}/.test(w)) continue;
      if (w.length >= 4) {
        extraWords.set(lower, (extraWords.get(lower) || 0) + 1);
      }

      if (STOPWORDS.has(lower)) continue;

      if (i > 0 && /^[A-ZÅÄÖ][a-zåäö]{2,}/.test(w)) {
        properNouns.set(w, (properNouns.get(w) || 0) + 1);
      } else if (w.length >= 5) {
        domainWords.set(lower, (domainWords.get(lower) || 0) + 1);
      }
    }
  }

  return {
    properNouns: Array.from(properNouns.keys()),
    domainWords: Array.from(domainWords.keys()),
    numbers: Array.from(numbers.keys()),
    extraWords: Array.from(extraWords.keys()),
  };
}

function buildDefinitionQuestions(sentences, sourceId, sourceLabel, rng, startIndex) {
  const defs = [];
  const defRegex =
    /^([A-ZÅÄÖ][A-Za-zÅÄÖåäö0-9\s\-()]{2,55}?)\s+(är|innebär|kallas|betyder|definieras som|orsakas av|består av|is|refers to|means)\s+(.{18,190})[.!?]?$/;

  for (const s of sentences) {
    const m = s.text.match(defRegex);
    if (!m) continue;
    const term = m[1].trim();
    const verb = m[2].trim();
    const body = m[3].trim().replace(/[.!?]+$/, "");
    const termWords = term.split(/\s+/);
    if (termWords.length > 5) continue;
    if (STOPWORDS.has(term.toLowerCase())) continue;
    defs.push({ term, verb, body, page: s.page, full: s.text });
  }

  if (defs.length < 4) return [];

  const allTerms = defs.map((d) => d.term);
  const results = [];

  for (let i = 0; i < defs.length; i += 1) {
    const d = defs[i];
    const distractors = shuffleWithRng(
      allTerms.filter((t) => normalizeOptionKey(t) !== normalizeOptionKey(d.term)),
      rng
    );
    const pageNote = d.page ? ` (sida ${d.page})` : "";
    const built = finalizeQuestion({
      sourceId,
      sourceLabel,
      category: sourceLabel,
      level: ((startIndex + results.length) % 15) + 1,
      question: `Vilket begrepp stämmer in på beskrivningen: "… ${d.verb} ${truncateText(d.body, 170)}"?`,
      correctAnswer: d.term,
      distractors,
      explanation: `${d.full}${pageNote}`,
      hint: `Begreppet börjar på "${d.term.slice(0, 2)}"${pageNote}.`,
      rng,
      index: startIndex + results.length,
    });
    if (built) results.push(built);
  }

  return results;
}

function buildClozeQuestions(sentences, pools, sourceId, sourceLabel, rng, maxCount, startIndex) {
  const shuffledSentences = shuffleWithRng(sentences, rng);
  const results = [];
  const usedTargets = new Set();

  for (const s of shuffledSentences) {
    if (results.length >= maxCount) break;

    // Hitta en bra nyckelterm i meningen
    const tokenRegex = /\b([A-Za-zÅÄÖåäö0-9][A-Za-zÅÄÖåäö0-9%.,/\-]*)\b/g;
    const candidates = [];
    let m;
    while ((m = tokenRegex.exec(s.text)) !== null) {
      const token = m[1];
      const pos = m.index;
      const lower = token.toLowerCase();
      if (token.length < 3 || token.length > 34) continue;
      if (STOPWORDS.has(lower)) continue;

      let type = null;
      let score = 0;

      if (/^\d{4}$/.test(token) && Number(token) >= 1500 && Number(token) <= 2030) {
        type = "number";
        score = 10;
      } else if (/^\d+(?:[.,]\d+)?%$/.test(token)) {
        type = "number";
        score = 9;
      } else if (pos > 0 && /^[A-ZÅÄÖ][a-zåäö]{3,}/.test(token)) {
        type = "proper";
        score = 9;
      } else if (/^[A-Za-zÅÄÖåäö]{6,}$/.test(token)) {
        type = "word";
        score = Math.min(8, Math.floor(token.length / 2));
      } else if (/^\d+(?:[.,]\d+)?$/.test(token) && Number(token.replace(",", ".")) >= 2) {
        type = "number";
        score = 6;
      }

      if (type) {
        candidates.push({ token, pos, type, score });
      }
    }

    if (!candidates.length) continue;
    candidates.sort((a, b) => b.score - a.score);
    const chosen = candidates.find((c) => !usedTargets.has(normalizeOptionKey(c.token))) || candidates[0];

    // Skapa lucka i meningen
    const before = s.text.slice(0, chosen.pos);
    const after = s.text.slice(chosen.pos + chosen.token.length);
    const blanked = `${before}______${after}`;

    // Välj 3 matchande distraktorer
    let distractorPool = [];
    if (chosen.type === "number") {
      distractorPool = [
        ...generateNumericDistractors(chosen.token, rng),
        ...shuffleWithRng(pools.numbers, rng),
      ];
    } else if (chosen.type === "proper") {
      distractorPool = [
        ...shuffleWithRng(pools.properNouns, rng),
        ...shuffleWithRng(pools.domainWords, rng).map((w) => w.charAt(0).toUpperCase() + w.slice(1)),
        ...shuffleWithRng(pools.extraWords, rng).map((w) => w.charAt(0).toUpperCase() + w.slice(1)),
      ];
    } else {
      const sameLength = pools.domainWords.filter(
        (w) => Math.abs(w.length - chosen.token.length) <= 4
      );
      distractorPool = [
        ...shuffleWithRng(sameLength, rng),
        ...shuffleWithRng(pools.domainWords, rng),
        ...shuffleWithRng(pools.properNouns, rng),
        ...shuffleWithRng(pools.extraWords, rng),
      ];
    }

    const pageNote = s.page ? ` (sida ${s.page})` : "";
    const built = finalizeQuestion({
      sourceId,
      sourceLabel,
      category: sourceLabel,
      level: ((startIndex + results.length) % 15) + 1,
      question: `Fyll i rätt ord/värde${pageNote}: "${blanked}"`,
      correctAnswer: chosen.token,
      distractors: distractorPool,
      explanation: `Originaltext${pageNote}: "${s.text}"`,
      hint: `Ordet/värdet börjar på "${chosen.token.slice(0, 2)}" och har ${chosen.token.length} tecken.`,
      rng,
      index: startIndex + results.length,
    });

    if (built) {
      usedTargets.add(normalizeOptionKey(chosen.token));
      results.push(built);
    }
  }

  return results;
}

export async function generateQuestionsFromText(
  text,
  { sourceId = "custom", sourceLabel = "Eget material", maxQuestions = 60, seed = Date.now() } = {}
) {
  const raw = String(text || "").trim();
  if (!raw) return [];

  const rng = mulberry32(Number(seed) || 1);
  const allQuestions = [];
  const seenQuestions = new Set();

  const pushUnique = (items) => {
    for (const item of items) {
      if (!validateQuestion(item)) continue;
      const key = normalizeOptionKey(item.question);
      if (seenQuestions.has(key)) continue;
      seenQuestions.add(key);
      allQuestions.push(item);
      if (allQuestions.length >= maxQuestions) return true;
    }
    return false;
  };

  // 1. JSON-frågebank (om texten är en färdig JSON-frågebank, använd enbart den)
  const jsonParsed = tryParseJsonQuestions(raw, sourceId, sourceLabel, rng);
  if (jsonParsed.length > 0) {
    pushUnique(jsonParsed);
    return allQuestions;
  }

  // 2. Klistrade flervalsfrågor (A-D + Svar:) — om sådana hittas, kör inte lucktext på svarsalternativen
  const explicitMc = parseExplicitMultipleChoice(raw, sourceId, sourceLabel, rng);
  if (explicitMc.length > 0) {
    pushUnique(explicitMc);
    return allQuestions;
  }

  // 3. Klistrade Fråga/Svar eller Term: Definition
  const explicitQa = parseExplicitQaPairs(raw, sourceId, sourceLabel, rng);
  if (explicitQa.length > 0) {
    pushUnique(explicitQa);
    if (allQuestions.length >= Math.min(maxQuestions, 4)) {
      return allQuestions;
    }
  }

  await yieldToUi();

  // 4. Löptext / PDF / föreläsningsanteckningar
  const sentences = extractSentencesWithPages(raw, 450000, Number(seed) || 1);
  if (sentences.length > 0) {
    const pools = extractVocabularyPools(sentences);

    const defQuestions = buildDefinitionQuestions(
      sentences,
      sourceId,
      sourceLabel,
      rng,
      allQuestions.length
    );
    if (pushUnique(defQuestions)) {
      return allQuestions;
    }

    await yieldToUi();

    const remaining = maxQuestions - allQuestions.length;
    const clozeQuestions = buildClozeQuestions(
      sentences,
      pools,
      sourceId,
      sourceLabel,
      rng,
      remaining,
      allQuestions.length
    );
    pushUnique(clozeQuestions);
  }

  return allQuestions;
}

export function countWords(text) {
  const cleaned = String(text || "")
    .replace(/\[\[SIDA \d+\]\]/g, " ")
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}
