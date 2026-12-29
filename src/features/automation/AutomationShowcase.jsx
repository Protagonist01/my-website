import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { automationCatalog, caseHref, demoHref } from "./catalog.js";
import "./showcase.css";

// The home page Automation section, a "decision desk". A fictional request runs through three
// automatic steps on a paper sheet. At review the sheet dims and a decision card rises with
// the question and its evidence. Approve or Send back presses a stamp, then everything moves at
// once: the card drops to the shelf as a small document while the next automation slides in.
// The result line times the run on this page (workflow time and the visitor's decision time);
// no saving is claimed.

const STEP_MS = 750;
// Just long enough to see the stamp land; it is still on the card as the card leaves.
const STAMP_MS = 300;

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

function useInView(ref) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") { setInView(true); return undefined; }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: .15 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return inView;
}

const STATE_LABEL = { run: "Running", hold: "Waiting for you" };
const EASE = "cubic-bezier(.22, .8, .24, 1)";
const prefersCalm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// What is written on the paper: one automation's request and its steps. During a handover the
// outgoing sheet stays mounted while it slides out under the incoming one.
function Sheet({ turn, leaving, onGone }) {
  const item = automationCatalog[turn.index];
  const steps = [...item.run.steps, "Your decision"];
  return (
    <div
      className={`automation-sheet${leaving ? " is-leaving" : ""}`}
      style={{ "--automation-accent": item.accent }}
      aria-hidden={leaving || undefined}
      onAnimationEnd={leaving ? (event) => { if (event.target === event.currentTarget) onGone(turn.key); } : undefined}
    >
      <div className="automation-run__top">
        <h3>{item.shortTitle}</h3>
        <span>{turn.id}</span>
      </div>
      <ol className="automation-steps">
        {steps.map((label, k) => {
          const isPerson = k === steps.length - 1;
          const state = turn.step > k ? " is-done" : turn.step === k ? " is-working" : "";
          return (
            <li key={label} className={`automation-step${isPerson ? " is-person" : ""}${state}${turn.step >= k ? " is-shown" : ""}`}>
              <span className="automation-step__mark" aria-hidden="true" />
              <span>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function AutomationShowcase() {
  const sectionRef = useRef(null);
  const pickerRef = useRef(null);
  const inView = useInView(sectionRef);
  // Requests decided so far per automation, so each one continues its numbering when it returns.
  const decidedCount = useRef({});
  const requestFor = (index) => {
    const { id, run } = automationCatalog[index];
    const n = decidedCount.current[id] || 0;
    return `${run.pre}${run.start + n} · ${run.names[n % run.names.length]}`;
  };
  // The automation on the desk and the one on its way out. They change together, in one render,
  // so the new sheet never shows the old one's progress.
  const [desk, setDesk] = useState(() => ({ turn: { key: 0, index: 1, id: requestFor(1), step: 0 }, leaving: null }));
  const { turn, leaving } = desk;
  const { index } = turn;
  const item = automationCatalog[index];
  const run = item.run;

  const [mode, setMode] = useState("run");
  // The decision card keeps its own automation, so its words hold still while it leaves.
  const [card, setCard] = useState({ index: 1, phase: "away" });
  const [stamp, setStamp] = useState(null);
  const [summary, setSummary] = useState(null);
  const [filed, setFiled] = useState([]);
  const decide = useRef(null);
  // Set once a request is decided and cleared by moving on, so scrolling away right after a
  // decision still brings up the next automation on return.
  const moveOn = useRef(false);

  const setStep = (step) => setDesk((now) => ({ ...now, turn: { ...now.turn, step } }));
  const show = (next) => {
    moveOn.current = false;
    const id = requestFor(next);
    setMode("run");
    setDesk((now) => ({ turn: { key: now.turn.key + 1, index: next, id, step: 0 }, leaving: now.turn }));
  };
  const clearLeaving = (key) => setDesk((now) => (now.leaving?.key === key ? { ...now, leaving: null } : now));

  // One request, start to finish. It restarts when the automation changes, by decision or by
  // hand, and pauses while the section is off screen, so nothing runs unseen.
  useEffect(() => {
    if (!inView) return undefined;
    const next = (index + 1) % automationCatalog.length;
    if (moveOn.current) { show(next); return undefined; }
    let cancelled = false;
    const timers = new Set();
    const wait = (ms) => new Promise((resolve) => { const t = setTimeout(() => { timers.delete(t); resolve(); }, ms); timers.add(t); });

    (async () => {
      const id = requestFor(index);
      setMode("run");
      const started = performance.now();
      for (let k = 0; k < run.steps.length; k++) {
        setStep(k);
        await wait(STEP_MS); if (cancelled) return;
        // The last card has long finished leaving; put it back below, ready to rise.
        if (k === 0) setCard((now) => ({ ...now, phase: "away" }));
      }
      const work = performance.now() - started;
      setStep(run.steps.length);
      await wait(STEP_MS * .4); if (cancelled) return;
      setMode("hold"); setStamp(null); setCard({ index, phase: "up" });
      const askedAt = performance.now();
      const approved = await new Promise((resolve) => { decide.current = resolve; });
      decide.current = null;
      if (cancelled) return;
      const decided = performance.now() - askedAt;
      decidedCount.current[item.id] = (decidedCount.current[item.id] || 0) + 1;
      moveOn.current = true;
      setStamp(approved ? "ok" : "back");
      await wait(STAMP_MS); if (cancelled) return;
      // The handover, all in one render.
      setCard({ index, phase: "filing" });
      setSummary({ id, text: approved ? run.done : run.back, work, decided });
      setFiled((list) => [{ id, ok: approved, kind: run.output, accent: item.accent }, ...list].slice(0, 9));
      show(next);
    })();

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      decide.current?.(false);
      setCard((now) => (now.phase === "up" ? { ...now, phase: "away" } : now));
    };
  }, [turn.key, inView]);

  // The highlight glides from the last category to the new one.
  const pillRef = useRef(null);
  const pillFrom = useRef(null);
  useLayoutEffect(() => {
    const pill = pillRef.current;
    const button = pill?.parentElement;
    if (!button) return;
    const from = pillFrom.current;
    const to = { x: button.offsetLeft, y: button.offsetTop, width: button.offsetWidth };
    pillFrom.current = to;
    if (!from || !pill.animate || prefersCalm()) return;
    pill.animate(
      [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scaleX(${from.width / to.width})` }, { transform: "none" }],
      { duration: 420, easing: EASE },
    );
  }, [index]);

  // A new document takes the first place on the shelf; the others glide along to make room.
  const shelfRef = useRef(null);
  useLayoutEffect(() => {
    const docs = [...(shelfRef.current?.children || [])];
    if (docs.length < 2 || !docs[0].animate || prefersCalm()) return;
    const shift = docs[1].offsetLeft - docs[0].offsetLeft;
    docs.slice(1).forEach((doc) => doc.animate([{ transform: `translateX(${-shift}px)` }, { transform: "none" }], { duration: 460, easing: EASE }));
  }, [filed]);

  // On phones the picker scrolls sideways, so bring the current name into it. Only the picker
  // moves, never the page.
  useEffect(() => {
    const picker = pickerRef.current;
    const button = picker?.children[index];
    if (!button || picker.scrollWidth <= picker.clientWidth) return;
    const box = picker.getBoundingClientRect();
    const pill = button.getBoundingClientRect();
    picker.scrollBy({ left: pill.left + pill.width / 2 - (box.left + box.width / 2), behavior: prefersCalm() ? "auto" : "smooth" });
  }, [index]);

  const answer = (approved) => decide.current?.(approved);
  const asking = card.phase === "up";
  const asked = automationCatalog[card.index].run;

  return (
    // The hold: on screens tall enough to show the whole desk, this wrapper is taller than the
    // viewport and the section is sticky inside it, so the desk stays put for a short stretch of
    // scrolling before the page moves on. Plain native scrolling, so it stays smooth.
    <div className="automation-hold">
    <section ref={sectionRef} className="automation-showcase" id="automation" data-section-static aria-labelledby="automation-title" style={{ "--automation-accent": item.accent }}>
      <header className="automation-showcase__head">
        <h2 id="automation-title">Automation</h2>
        <p className="automation-thesis">Software does the checking. <b>People make the call.</b></p>
      </header>

      <div ref={pickerRef} className="automation-picker" role="group" aria-label="Choose an automation">
        {automationCatalog.map((entry, i) => (
          <button type="button" key={entry.id} aria-pressed={i === index} onClick={() => { if (i !== index) show(i); }} style={{ "--automation-accent": entry.accent }}>
            {i === index && <span ref={pillRef} className="automation-picker__pill" aria-hidden="true" />}
            <i aria-hidden="true" />{entry.shortTitle}
          </button>
        ))}
      </div>

      <p className={`automation-state is-${mode}`} aria-live="polite">{STATE_LABEL[mode]}</p>

      <div className={`automation-stage${asking ? " is-deciding" : ""}`}>
        <article className="automation-run">
          <div className="automation-sheets">
            {leaving && <Sheet key={leaving.key} turn={leaving} leaving onGone={clearLeaving} />}
            <Sheet key={turn.key} turn={turn} />
          </div>
          {/* The last result stays readable here while the next request runs. */}
          <p className="automation-summary" aria-live="polite">
            {summary && <span key={summary.id}>Just filed: <b>{summary.text}.</b> Workflow {seconds(summary.work)} · <em>you {seconds(summary.decided)}</em></span>}
          </p>
        </article>

        <div className={`automation-decision${card.phase === "filing" ? " is-filing" : ""}`} role="group" aria-label="Decision needed" aria-hidden={!asking}>
          <span className={`automation-stamp${stamp ? ` is-${stamp} is-pressed` : ""}`} aria-hidden="true">{stamp === "back" ? "Sent back" : "Approved"}</span>
          <span className="automation-decision__eyebrow">Needs your call</span>
          <h4>{asked.ask}</h4>
          <ul>{asked.evidence.map((line) => <li key={line}>{line}</li>)}</ul>
          <div className="automation-decision__actions">
            <button type="button" className="is-approve" onClick={() => answer(true)} tabIndex={asking ? 0 : -1} disabled={!asking || !!stamp}>Approve</button>
            <button type="button" onClick={() => answer(false)} tabIndex={asking ? 0 : -1} disabled={!asking || !!stamp}>Send back</button>
          </div>
        </div>
      </div>

      {/* The row keeps its height from the start, so filing the first result never moves the page. */}
      <div className={`automation-filed${filed.length ? " has-items" : ""}`} aria-label="Filed results">
        <span className="automation-filed__label">Filed</span>
        <div ref={shelfRef} className="automation-filed__shelf">
          {filed.map((doc) => (
            <div className="automation-doc" key={doc.id} style={{ "--automation-accent": doc.accent }}>
              <span className="automation-doc__kind">{doc.kind}</span>
              <b>{doc.id}</b>
              <i aria-hidden="true" />
              <span className={`automation-doc__stamp${doc.ok ? "" : " is-back"}`}>{doc.ok ? "Approved" : "Returned"}</span>
            </div>
          ))}
        </div>
      </div>

      <footer className="automation-showcase__foot">
        <small>Fictional data · Simulated integrations</small>
        <div>
          <a className="site-quick-link automation-link--solid" href={demoHref(item.id)}>Try the demo</a>
          <a className="site-quick-link" href={caseHref(item.id)}>Case study</a>
        </div>
      </footer>
    </section>
    </div>
  );
}
