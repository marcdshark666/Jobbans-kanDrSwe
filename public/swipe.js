// Svep-läge: går igenom de annonser som just nu passerar valda filter, ett kort i taget.
// Höger = öppna annonsen (ny flik) och gå vidare. Vänster = hoppa över (ingen ändring sparas).
// Upp = spara bokmärke utan att öppna. Dela-knappen använder systemets delningsmeny eller kopierar länken.
// Kortet följer fingret/musen; släpp efter tillräckligt drag så flyger det iväg i riktningen.
// Texten från skrapade källor sätts alltid med textContent, aldrig innerHTML.

const SWIPE_THRESHOLD = 70;    // pixlar som krävs för att räknas som svep
const SWIPE_AXIS_RATIO = 1.2;  // dominant riktning (horisontell/vertikal)
const FLY_MS = 260;            // längd på utflygningen

const ACTION_DIRECTION = { open: "right", skip: "left", save: "up" };
const STAMP_TEXT = { right: "ÖPPNA", left: "HOPPA ÖVER", up: "SPARA" };

export function createSwipeMode({ getJobs, isBookmarked, setBookmarked, openJob, shareJob, onChange, isSafeUrl, clearFilters, hasActiveFilters }) {
  const button = document.querySelector("#swipeModeButton");
  let overlay = null;
  let queue = [];
  let index = 0;
  let drag = null;       // { id, x, y }
  let busy = false;      // under utflygning, ignorera nya inmatningar
  let cardEl = null;
  let stampEl = null;

  function buildOverlay() {
    const root = document.createElement("div");
    root.className = "swipe-overlay";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Svep-läge");

    const top = document.createElement("div");
    top.className = "swipe-top";
    const counter = document.createElement("span");
    counter.className = "swipe-counter";
    const filterNote = document.createElement("span");
    filterNote.className = "swipe-filter-note";
    filterNote.hidden = true;
    const showAllBtn = document.createElement("button");
    showAllBtn.type = "button";
    showAllBtn.className = "ghost-button swipe-show-all";
    showAllBtn.textContent = "Visa alla";
    showAllBtn.addEventListener("click", showAll);
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "ghost-button swipe-close";
    closeBtn.textContent = "Stäng";
    closeBtn.addEventListener("click", close);
    const topRight = document.createElement("div");
    topRight.className = "swipe-top-right";
    topRight.append(showAllBtn, closeBtn);
    top.append(counter, topRight);
    const filterRow = document.createElement("div");
    filterRow.className = "swipe-filter-row";
    filterRow.append(filterNote);

    const stage = document.createElement("div");
    stage.className = "swipe-stage";

    cardEl = document.createElement("article");
    cardEl.className = "swipe-card";
    cardEl.addEventListener("pointerdown", onPointerDown);
    cardEl.addEventListener("pointermove", onPointerMove);
    cardEl.addEventListener("pointerup", onPointerUp);
    cardEl.addEventListener("pointercancel", onPointerCancel);

    stampEl = document.createElement("div");
    stampEl.className = "swipe-stamp";
    stampEl.setAttribute("aria-hidden", "true");

    stage.append(cardEl, stampEl);

    const hints = document.createElement("div");
    hints.className = "swipe-hints";
    hints.innerHTML = '<span>← Hoppa över</span><span>↑ Spara</span><span>Öppna →</span>';

    const actions = document.createElement("div");
    actions.className = "swipe-actions";
    const skipBtn = makeButton("← Hoppa över", () => decide("skip"));
    const saveBtn = makeButton("↑ Spara", () => decide("save"));
    const openBtn = makeButton("Öppna →", () => decide("open"));
    const shareBtn = makeButton("Dela", () => {
      const job = queue[index];
      if (job) shareJob(job);
    });
    shareBtn.classList.add("swipe-share");
    actions.append(skipBtn, saveBtn, openBtn, shareBtn);

    root.append(top, filterRow, stage, hints, actions);
    return root;
  }

  // Visar att urvalet är filtrerat, så det syns varför det inte är alla annonser.
  function updateTopInfo() {
    const filtered = typeof hasActiveFilters === "function" && hasActiveFilters();
    const note = overlay.querySelector(".swipe-filter-note");
    note.hidden = !filtered;
    note.textContent = filtered ? "Filtrerat urval: bara annonser som matchar valda filter" : "";
  }

  function showAll() {
    if (typeof clearFilters === "function") clearFilters();
    queue = getJobs();
    index = 0;
    updateTopInfo();
    renderCard();
  }

  function makeButton(label, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ghost-button swipe-action";
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function currentJob() {
    return queue[index] ?? null;
  }

  function setStamp(direction, strength) {
    if (!direction || strength <= 0) {
      stampEl.style.opacity = "0";
      stampEl.textContent = "";
      stampEl.dataset.dir = "";
      cardEl.dataset.drag = "";
      return;
    }
    stampEl.textContent = STAMP_TEXT[direction];
    stampEl.dataset.dir = direction;
    stampEl.style.opacity = String(Math.min(1, strength));
    cardEl.dataset.drag = direction;
  }

  function renderCard() {
    const job = currentJob();
    overlay.querySelector(".swipe-counter").textContent = queue.length
      ? `${Math.min(index + 1, queue.length)} av ${queue.length}`
      : "0 annonser";

    cardEl.replaceChildren();
    cardEl.style.transition = "";
    cardEl.style.transform = "";
    cardEl.style.opacity = "";
    setStamp(null, 0);

    if (!job) {
      const done = document.createElement("p");
      done.className = "swipe-empty";
      done.textContent = queue.length
        ? "Klart. Inga fler annonser i det här urvalet."
        : "Inga annonser matchar dina filter.";
      cardEl.append(done);
      const again = document.createElement("button");
      again.type = "button";
      again.className = "ghost-button swipe-action";
      again.textContent = "Visa alla annonser";
      again.addEventListener("click", showAll);
      cardEl.append(again);
      cardEl.classList.remove("is-saved");
      return;
    }

    const rows = [
      ["swipe-category", job.category],
      ["swipe-title", job.title],
      ["swipe-employer", job.employer],
      ["swipe-location", job.location],
      ["swipe-source", job.sourceName || job.source],
      ["swipe-deadline", job.applicationDeadline ? `Sista ansökningsdag: ${job.applicationDeadline}` : ""],
    ];
    for (const [cls, text] of rows) {
      if (!text) continue;
      const el = document.createElement(cls === "swipe-title" ? "h2" : "p");
      el.className = cls;
      el.textContent = String(text);
      cardEl.append(el);
    }
    const saved = isBookmarked(job);
    cardEl.classList.toggle("is-saved", saved);
    const savedNote = document.createElement("p");
    savedNote.className = "swipe-saved-note";
    savedNote.textContent = saved ? "Sparad" : "";
    cardEl.append(savedNote);
  }

  function vibrate() {
    if (navigator.vibrate) navigator.vibrate(12);
  }

  // Kortet flyger ut i riktningen, sedan görs åtgärden och nästa kort visas.
  function flyOut(direction, done) {
    busy = true;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const x = direction === "right" ? w : direction === "left" ? -w : 0;
    const y = direction === "up" ? -h : 0;
    cardEl.style.transition = `transform ${FLY_MS}ms ease-in, opacity ${FLY_MS}ms ease-in`;
    cardEl.style.transform = `translate(${x}px, ${y}px) rotate(${x / 25}deg)`;
    cardEl.style.opacity = "0";
    setStamp(direction, 1);
    window.setTimeout(() => {
      done();
      busy = false;
    }, FLY_MS);
  }

  function perform(action) {
    const job = currentJob();
    if (!job) return;
    vibrate();

    if (action === "open") {
      if (isSafeUrl(job.link)) openJob(job);
    } else if (action === "save") {
      setBookmarked(job, true);
      onChange();
    }
    // skip: ingen ändring av sparad status
    index += 1;
    renderCard();
  }

  function decide(action) {
    if (busy || !currentJob()) return;
    flyOut(ACTION_DIRECTION[action], () => perform(action));
  }

  function snapBack() {
    cardEl.style.transition = "transform 200ms ease-out, opacity 200ms";
    cardEl.style.transform = "";
    setStamp(null, 0);
    window.setTimeout(() => {
      cardEl.style.transition = "";
    }, 220);
  }

  function onPointerDown(event) {
    if (busy || !currentJob()) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    cardEl.style.transition = "";
    cardEl.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    cardEl.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 25}deg)`;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (absX > absY * SWIPE_AXIS_RATIO && dx > 0) setStamp("right", absX / SWIPE_THRESHOLD);
    else if (absX > absY * SWIPE_AXIS_RATIO && dx < 0) setStamp("left", absX / SWIPE_THRESHOLD);
    else if (absY > absX * SWIPE_AXIS_RATIO && dy < 0) setStamp("up", absY / SWIPE_THRESHOLD);
    else setStamp(null, 0);
  }

  function onPointerUp(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag = null;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (absX >= SWIPE_THRESHOLD && absX > absY * SWIPE_AXIS_RATIO) {
      decide(dx > 0 ? "open" : "skip");
    } else if (-dy >= SWIPE_THRESHOLD && absY > absX * SWIPE_AXIS_RATIO) {
      decide("save");
    } else {
      snapBack();
    }
  }

  function onPointerCancel() {
    if (!drag) return;
    drag = null;
    snapBack();
  }

  function onKey(event) {
    if (event.key === "Escape") close();
    else if (event.key === "ArrowRight") decide("open");
    else if (event.key === "ArrowLeft") decide("skip");
    else if (event.key === "ArrowUp") decide("save");
  }

  function open() {
    queue = getJobs();
    index = 0;
    busy = false;
    if (!overlay) {
      overlay = buildOverlay();
      document.body.append(overlay);
    }
    overlay.hidden = false;
    document.addEventListener("keydown", onKey);
    updateTopInfo();
    renderCard();
    overlay.querySelector(".swipe-close")?.focus();
  }

  function close() {
    if (overlay) overlay.hidden = true;
    document.removeEventListener("keydown", onKey);
    onChange();
  }

  button?.addEventListener("click", open);
  return { open, close };
}
