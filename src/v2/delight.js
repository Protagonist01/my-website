// Small touches that make moving through the site feel cared for. Each one is optional:
// if a piece of markup is missing, or the browser lacks a feature, that touch is skipped.
//
// - The nav pill names the section (or case study chapter) being read.
// - Clicking a Featured Projects cover lets it grow into the case page (View Transitions).
// - Case study headings rise into place once.
// - Typing "henry" makes the wordmarks wave; the footer wordmark leans toward the cursor.
// - "?" opens keyboard shortcuts.
// - A note in the console, a tab title for when the visitor looks away.
// - Weighted wheel scrolling on mouse and trackpad devices.

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function isTyping(target) {
  const tag = target?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable;
}

// ---------------------------------------------------------------- section names in the nav

const SECTION_LABELS = [
  ["#about", "About"],
  ["#services", "Capabilities"],
  ["#work", "Featured Projects"],
  ["#automation", "Automation"],
  ["#stack", "Working stack"],
  [".replica-ending", "Let’s talk"],
  [".v2-cs__head", ""],
  [".v2-cs__chapter", (element) => element.dataset.toc || ""],
  [".v2-cs__foot", "Next case"],
];

function labelFor(element) {
  for (const [selector, label] of SECTION_LABELS) {
    if (element.matches(selector)) return typeof label === "function" ? label(element) : label;
  }
  return element.dataset.navLabel || "";
}

function initSectionLabels() {
  let current = null;
  const show = (text) => {
    const slot = document.querySelector("[data-nav-section]");
    if (!slot || text === current) return;
    current = text;
    const next = document.createElement("span");
    next.textContent = text;
    if (!reducedMotion()) next.className = "is-entering";
    slot.replaceChildren(next);
  };

  const observed = new WeakSet();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => { if (entry.isIntersecting) show(labelFor(entry.target)); });
  }, { rootMargin: "-42% 0px -56% 0px" });

  const scan = () => {
    const selector = [...SECTION_LABELS.map(([value]) => value), "[data-nav-label]"].join(",");
    document.querySelectorAll(selector).forEach((element) => {
      if (!observed.has(element)) { observed.add(element); io.observe(element); }
    });
  };
  scan();
  // Home sections and case chapters render after load, so keep watching for them.
  let pending = 0;
  new MutationObserver(() => {
    if (pending) return;
    pending = window.setTimeout(() => { pending = 0; scan(); }, 400);
  }).observe(document.body, { childList: true, subtree: true });
  // Reading scrollY makes the browser settle the page's layout on the spot, so it waits until the
  // scroll has paused rather than doing that on every event.
  let topTimer = 0;
  window.addEventListener("scroll", () => {
    window.clearTimeout(topTimer);
    topTimer = window.setTimeout(() => { if (window.scrollY < 40) show(""); }, 100);
  }, { passive: true });
}

// ---------------------------------------------------------------- cover grows into the case page

function initCoverTransition() {
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    const match = /^\/v2\/work\/([^/]+)\/?$/.exec(new URL(link.href, window.location.href).pathname);
    if (!match) return;
    const cover = [...document.querySelectorAll(`[data-cover-for="${match[1]}"]`)].find((element) => {
      const box = element.getBoundingClientRect();
      const frame = (element.closest(".v2-works-media") || element).getBoundingClientRect();
      const overlapX = Math.min(box.right, frame.right) - Math.max(box.left, frame.left);
      const overlapY = Math.min(box.bottom, frame.bottom) - Math.max(box.top, frame.top);
      return box.width > 0 && overlapX > box.width * .5 && overlapY > box.height * .5 && box.bottom > 0 && box.top < window.innerHeight;
    });
    if (cover) cover.style.viewTransitionName = "project-cover";
  }, true);
  // Coming back from the case page (back/forward cache), clear the name so it cannot clash.
  window.addEventListener("pageshow", () => {
    document.querySelectorAll("[data-cover-for]").forEach((element) => { element.style.viewTransitionName = ""; });
  });
  window.addEventListener("pagereveal", (event) => {
    if (event.viewTransition) document.documentElement.classList.add("arrived-by-transition");
  });
}

// ---------------------------------------------------------------- case study headings rise

function initHeadingRise() {
  if (reducedMotion() || typeof IntersectionObserver === "undefined") return;
  document.documentElement.classList.add("has-rise");
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-risen");
      io.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  const scan = () => document.querySelectorAll(".v2-cs__title, .v2-cs__chapter-question").forEach((element) => {
    if (!element.dataset.riseWatched) { element.dataset.riseWatched = "1"; io.observe(element); }
  });
  scan();
  // Debounced: the Automation log adds lines every second, and this only needs to catch
  // case study headings when the page first renders.
  let pending = 0;
  new MutationObserver(() => {
    if (pending) return;
    pending = window.setTimeout(() => { pending = 0; scan(); }, 400);
  }).observe(document.body, { childList: true, subtree: true });
}

// ---------------------------------------------------------------- "henry" wave, wordmark lean

function wave() {
  document.querySelectorAll("[data-wave]").forEach((element) => {
    element.classList.remove("is-waving");
    void element.offsetWidth;
    element.classList.add("is-waving");
    window.setTimeout(() => element.classList.remove("is-waving"), 1400);
  });
}

function initWordmarkLean() {
  if (reducedMotion() || !window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return;
  let frame = 0;
  document.addEventListener("pointermove", (event) => {
    const mark = event.target.closest?.(".replica-footer__wordmark");
    if (!mark) return;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      mark.querySelectorAll("[data-letter]").forEach((letter) => {
        const box = letter.getBoundingClientRect();
        const reach = Math.max(1, box.width * 1.4);
        const pull = Math.max(0, 1 - Math.abs(event.clientX - (box.left + box.width / 2)) / reach);
        letter.style.setProperty("--lean", pull.toFixed(3));
      });
    });
  }, { passive: true });
  document.addEventListener("pointerout", (event) => {
    const mark = event.target.closest?.(".replica-footer__wordmark");
    if (mark && !mark.contains(event.relatedTarget)) mark.querySelectorAll("[data-letter]").forEach((letter) => letter.style.setProperty("--lean", "0"));
  });
}

// ---------------------------------------------------------------- keyboard shortcuts

const SHORTCUTS = [
  ["?", "Show these shortcuts"],
  ["W", "Featured Projects"],
  ["C", "Contact Henry"],
  ["N", "Next case study"],
  ["E", "Switch case study reading depth"],
  ["T", "Back to top"],
  ["Esc", "Close"],
];

function shortcutSheet() {
  let sheet = document.querySelector(".hf-keys");
  if (sheet) return sheet;
  sheet = document.createElement("div");
  sheet.className = "hf-keys";
  sheet.hidden = true;
  sheet.innerHTML = `<div class="hf-keys__panel" role="dialog" aria-modal="true" aria-labelledby="hf-keys-title"><h2 id="hf-keys-title">Shortcuts</h2><dl>${SHORTCUTS.map(([key, label]) => `<div><dt>${label}</dt><dd><kbd>${key}</kbd></dd></div>`).join("")}</dl><p>Psst: type <kbd>henry</kbd> anywhere.</p></div>`;
  sheet.addEventListener("click", (event) => { if (event.target === sheet) sheet.hidden = true; });
  document.body.append(sheet);
  return sheet;
}

function initShortcuts() {
  let typed = "";
  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
    const key = event.key;
    if (key.length === 1) {
      typed = (typed + key.toLowerCase()).slice(-5);
      if (typed === "henry") { typed = ""; wave(); return; }
    }
    const sheet = document.querySelector(".hf-keys");
    if (key === "Escape" && sheet && !sheet.hidden) { sheet.hidden = true; return; }
    if (key === "?") { const panel = shortcutSheet(); panel.hidden = !panel.hidden; return; }
    // Letters that also spell "henry" would fire mid-word, so only act when the buffer is not
    // partway through it.
    if ([2, 3, 4].some((length) => typed.slice(-length) === "henry".slice(0, length))) return;
    const lower = key.toLowerCase();
    if (lower === "t") { window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" }); return; }
    if (lower === "w") {
      const work = document.getElementById("work");
      if (work) work.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
      else window.location.href = "/#work";
      return;
    }
    if (lower === "c") { document.querySelector('a[href*="#contact"], a[href="/v2/contact/"], a[data-contact-context]')?.click(); return; }
    if (lower === "n") { document.querySelector(".v2-cs__next")?.click(); return; }
    if (lower === "e") { document.querySelector(".v2-cs__toc .v2-cs__lanes button[aria-pressed='false'], .v2-cs__lanes button[aria-pressed='false']")?.click(); }
  });
}

// ---------------------------------------------------------------- console note, tab title

function initConsoleNote() {
  // eslint-disable-next-line no-console
  console.log(
    "%cHi, curious engineer.%c\nThis site is React, GSAP and a lot of small decisions. Press ? on any page for shortcuts.\nSource: https://github.com/Protagonist01",
    "font: 600 15px system-ui; color: #c9a74c",
    "font: 12px system-ui; color: inherit",
  );
}

function initTabTitle() {
  let title = document.title;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { title = document.title; document.title = "Still here when you’re back"; }
    else document.title = title;
  });
}

// ---------------------------------------------------------------- weighted wheel scrolling

async function initSmoothScroll() {
  if (reducedMotion() || !window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return;
  const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([import("lenis"), import("gsap"), import("gsap/ScrollTrigger")]);
  gsap.registerPlugin(ScrollTrigger);
  const lenis = new Lenis({
    // One clock for everything: Lenis advances on GSAP's ticker, so the smoothed scroll and
    // every scroll-linked GSAP animation are computed in the same frame and never drift.
    autoRaf: false,
    // Enough to round off wheel steps without the page trailing the hand.
    lerp: .16,
    wheelMultiplier: 1,
    smoothWheel: true,
    allowNestedScroll: true,
    // Scrollable panels (the contact modal, the guide chat) keep their own native scrolling.
    // Form fields are deliberately not listed. Chrome latches a wheel gesture to whatever sits
    // under the cursor when it starts, so resting on Let's talk with the cursor over the message
    // box sent the whole next gesture to native scrolling, which then collided with Lenis
    // mid-motion. allowNestedScroll above already hands the wheel to a textarea only while it
    // has text to scroll in that direction.
    prevent: (node) => Boolean(node.closest?.(".replica-contact-modal, .hf-keys, [data-lenis-prevent]")),
  });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  // Pause while a modal has locked the page.
  const sync = () => {
    const locked = document.body.style.overflow === "hidden" || document.body.classList.contains("is-contact-modal-open");
    if (locked) lenis.stop(); else lenis.start();
  };
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["style", "class"] });
}

let started = false;

export function initialiseDelight() {
  if (started || typeof window === "undefined") return;
  started = true;
  const run = (fn) => { try { fn(); } catch (error) { console.warn("[delight]", error); } };
  run(initConsoleNote);
  run(initTabTitle);
  run(initShortcuts);
  run(initWordmarkLean);
  run(initCoverTransition);
  run(initHeadingRise);
  run(initSectionLabels);
  initSmoothScroll().catch((error) => console.warn("[delight] smooth scroll", error));
}
