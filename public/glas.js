/* Läkarjobb Radar – glas och rörelse (Marc 2027-01-01, CK-20270101-jobbradarglas).
   Fristående lager ovanpå app.js: läser och klassar bara DOM:en, rör aldrig data
   eller filter. Laddas som vanligt skript med defer före app.js, så att
   observatörerna finns på plats när app.js ritar jobbkorten.

   1. Jobbkort, kategorirubriker och verktygsytor tonar in (opacitet + oskärpa +
      glid) när de kommer in i bild, i små trappsteg som på Apples sidor.
      När app.js ritar om listan (sök, filter) blir intoningen kort och snabb.
   2. En ljusreflex följer muspekaren över jobbkorten.
   3. Siffrorna i översikten räknas upp första gången de fylls i.
   Allt stängs av vid "reducera rörelse". */
(() => {
  "use strict";

  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  /* ---------- 2. Ljusreflex på jobbkorten ---------- */

  let pointerFrame = 0;
  let pointerEvent = null;

  const paintReflex = () => {
    pointerFrame = 0;
    const event = pointerEvent;
    if (!event || !(event.target instanceof Element)) {
      return;
    }
    const card = event.target.closest(".job-card");
    if (!card) {
      return;
    }
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--glas-x", `${Math.round(event.clientX - rect.left)}px`);
    card.style.setProperty("--glas-y", `${Math.round(event.clientY - rect.top)}px`);
  };

  document.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse" || !finePointer.matches) {
        return;
      }
      pointerEvent = event;
      if (!pointerFrame) {
        pointerFrame = window.requestAnimationFrame(paintReflex);
      }
    },
    { passive: true }
  );

  if (reduceMotion) {
    return;
  }

  /* ---------- 3. Uppräkning av översiktssiffrorna ---------- */

  const NUMBER_PATTERN = /^\d[\d\s\u00a0\u202f]*$/;

  const countUp = (element) => {
    let started = false;

    const run = () => {
      const finalText = element.textContent.trim();
      if (!NUMBER_PATTERN.test(finalText)) {
        return false;
      }
      const target = Number(finalText.replace(/[\s\u00a0\u202f]/g, ""));
      if (!Number.isFinite(target) || target <= 0) {
        return false;
      }

      const duration = Math.min(1400, 600 + target * 0.9);
      const startTime = performance.now();
      let written = "0";
      element.textContent = written;

      const step = (now) => {
        // app.js har skrivit ett nytt värde under tiden: släpp det orört.
        if (element.textContent !== written) {
          return;
        }
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 4);
        written = progress < 1 ? Math.round(target * eased).toLocaleString("sv-SE") : finalText;
        element.textContent = written;
        if (progress < 1) {
          window.requestAnimationFrame(step);
        }
      };
      window.requestAnimationFrame(step);
      // Reserv: om bildrutor stryps (bakgrundsflik) landar siffran ändå rätt.
      window.setTimeout(() => {
        if (element.textContent === written && written !== finalText) {
          written = finalText;
          element.textContent = finalText;
        }
      }, duration + 400);
      return true;
    };

    const watcher = new MutationObserver(() => {
      if (started) {
        return;
      }
      if (run()) {
        started = true;
        watcher.disconnect();
      }
    });
    watcher.observe(element, { childList: true, characterData: true, subtree: true });
  };

  for (const id of ["heroLiveCount", "heroSourceCount", "heroDuplicateCount"]) {
    const element = document.getElementById(id);
    if (element) {
      countUp(element);
    }
  }

  /* ---------- 1. Intoning när ytor kommer in i bild ---------- */

  if (!("IntersectionObserver" in window) || !("MutationObserver" in window)) {
    return;
  }

  root.classList.add("glas-rorelse");

  const REVEAL_SELECTOR = ".job-card, .category-section-head, .tool-section, .empty-state";
  const QUICK_WINDOW_MS = 300;
  const born = new WeakMap();
  let cardRenders = 0;

  const reveal = (element, delay, quick) => {
    if (quick) {
      element.classList.add("glas-snabb");
    }
    element.style.transitionDelay = `${delay}ms`;
    // Observatören körs efter stilberäkningen, så startläget finns redan:
    // klasserna kan tas bort direkt och övergången startar från osynligt.
    element.classList.remove("glas-direkt", "glas-vantar");
    // Fördröjningen ska bara gälla intoningen, inte senare hovring.
    window.setTimeout(() => {
      element.style.transitionDelay = "";
      element.classList.remove("glas-snabb");
    }, delay + 900);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const now = performance.now();
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          continue;
        }
        const element = entry.target;
        observer.unobserve(element);
        const info = born.get(element) || { time: 0, first: true };
        // Omritning efter sök/filter: kort som redan syns byts snabbt.
        const quick = !info.first && now - info.time < QUICK_WINDOW_MS;
        const delay = Math.min(order, 6) * (quick ? 30 : 80);
        order += 1;
        reveal(element, delay, quick);
      }
    },
    { rootMargin: "0px 0px -4% 0px", threshold: 0.06 }
  );

  const track = (element, first) => {
    if (element.classList.contains("glas-led")) {
      return;
    }
    // glas-direkt: dölj utan övergång, även om app.js redan hunnit mäta kortet
    // synligt. Annars kan kortet tona ut och in i stället för bara in.
    element.classList.add("glas-led", "glas-vantar", "glas-direkt");
    born.set(element, { time: performance.now(), first });
    observer.observe(element);
  };

  const collect = (node, found) => {
    if (!(node instanceof Element)) {
      return;
    }
    if (node.matches(REVEAL_SELECTOR)) {
      found.push(node);
    }
    for (const element of node.querySelectorAll(REVEAL_SELECTOR)) {
      found.push(element);
    }
  };

  const handle = (nodes) => {
    const found = [];
    for (const node of nodes) {
      collect(node, found);
    }
    if (!found.length) {
      return;
    }
    const hasCards = found.some((element) => element.classList.contains("job-card"));
    if (hasCards) {
      cardRenders += 1;
    }
    const first = cardRenders <= 1;
    for (const element of found) {
      track(element, first);
    }
  };

  new MutationObserver((records) => {
    const added = [];
    for (const record of records) {
      for (const node of record.addedNodes) {
        added.push(node);
      }
    }
    handle(added);
  }).observe(document.body, { childList: true, subtree: true });

  handle([document.body]);
})();
