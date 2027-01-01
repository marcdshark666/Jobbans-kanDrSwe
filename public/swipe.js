// Svep-läge: går igenom de annonser som just nu passerar valda filter, ett kort i taget.
// Höger = öppna annonsen (ny flik) och gå vidare. Vänster = hoppa över (ingen ändring sparas).
// Upp = spara bokmärke utan att öppna. Dela-knappen använder systemets delningsmeny eller kopierar länken.
// Texten från skrapade källor sätts alltid med textContent, aldrig innerHTML.

const SWIPE_THRESHOLD = 90;   // pixlar som krävs för att räknas som svep
const SWIPE_AXIS_RATIO = 1.3; // horisontell/vertikal dominans

export function createSwipeMode({ getJobs, isBookmarked, setBookmarked, openJob, shareJob, onChange, isSafeUrl }) {
  const button = document.querySelector("#swipeModeButton");
  let overlay = null;
  let queue = [];
  let index = 0;
  let pointerStart = null;
  let cardEl = null;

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
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "ghost-button swipe-close";
    closeBtn.textContent = "Stäng";
    closeBtn.addEventListener("click", close);
    top.append(counter, closeBtn);

    cardEl = document.createElement("article");
    cardEl.className = "swipe-card";
    cardEl.addEventListener("pointerdown", onPointerDown);
    cardEl.addEventListener("pointermove", onPointerMove);
    cardEl.addEventListener("pointerup", onPointerUp);
    cardEl.addEventListener("pointercancel", onPointerCancel);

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

    root.append(top, cardEl, hints, actions);
    return root;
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

  function renderCard() {
    const job = currentJob();
    overlay.querySelector(".swipe-counter").textContent = queue.length
      ? `${Math.min(index + 1, queue.length)} av ${queue.length}`
      : "0 annonser";

    cardEl.replaceChildren();
    if (!job) {
      const done = document.createElement("p");
      done.className = "swipe-empty";
      done.textContent = queue.length
        ? "Klart. Inga fler annonser i det här urvalet."
        : "Inga annonser matchar dina filter.";
      cardEl.append(done);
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
    cardEl.classList.toggle("is-saved", isBookmarked(job));
    const bookmarkNote = document.createElement("p");
    bookmarkNote.className = "swipe-saved-note";
    bookmarkNote.textContent = isBookmarked(job) ? "Sparad" : "";
    cardEl.append(bookmarkNote);
  }

  function advance() {
    index += 1;
    renderCard();
  }

  function decide(action) {
    const job = currentJob();
    if (!job) return;

    if (action === "open") {
      if (isSafeUrl(job.link)) {
        openJob(job);
      }
      advance();
      return;
    }
    if (action === "save") {
      setBookmarked(job, true);
      onChange();
      advance();
      return;
    }
    // skip: ingen ändring av sparad status
    advance();
  }

  function onPointerDown(event) {
    pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    cardEl.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    cardEl.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 30}deg)`;
  }

  function onPointerUp(event) {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;
    cardEl.style.transform = "";

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (absX >= SWIPE_THRESHOLD && absX > absY * SWIPE_AXIS_RATIO) {
      decide(dx > 0 ? "open" : "skip");
    } else if (-dy >= SWIPE_THRESHOLD && absY > absX * SWIPE_AXIS_RATIO) {
      decide("save");
    }
  }

  function onPointerCancel() {
    pointerStart = null;
    cardEl.style.transform = "";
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
    if (!overlay) {
      overlay = buildOverlay();
      document.body.append(overlay);
    }
    overlay.hidden = false;
    document.addEventListener("keydown", onKey);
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
