import React, { useEffect, useRef, useState } from "react";
import { automationCatalog, caseHref, demoHref } from "./catalog.js";
import "./showcase.css";

// The home page Automation section, a "decision desk". A fictional request runs through three
// automatic steps on a paper sheet. At review the sheet dims and a decision card rises with
// the question and its evidence. Approve or Send back presses a stamp, the card files itself,
// and the result is filed below as a small document. The result line times the run on this
// page (workflow time and the visitor's decision time); no saving is claimed.

const STEP_MS = 1000;
const STAMP_MS = 700;
const FILE_MS = 520;
const REST_MS = 2600;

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

const STATE_LABEL = { run: "Running", hold: "Waiting for you", done: "Finished" };

export default function AutomationShowcase() {
  const sectionRef = useRef(null);
  const inView = useInView(sectionRef);
  const [index, setIndex] = useState(1);
  const item = automationCatalog[index];
  const run = item.run;

  const [requestId, setRequestId] = useState("");
  const [step, setStep] = useState(-1);
  const [mode, setMode] = useState("run");
  const [deciding, setDeciding] = useState(false);
  const [stamp, setStamp] = useState(null);
  const [filing, setFiling] = useState(false);
  const [summary, setSummary] = useState(null);
  const [filed, setFiled] = useState([]);
  const decide = useRef(null);

  // The run loop. It restarts when another automation is picked and pauses while the section
  // is off screen, so nothing runs unseen.
  useEffect(() => {
    if (!inView) return undefined;
    let cancelled = false;
    let serial = 0;
    const timers = new Set();
    const wait = (ms) => new Promise((resolve) => { const t = setTimeout(() => { timers.delete(t); resolve(); }, ms); timers.add(t); });

    setFiled([]);
    (async () => {
      while (!cancelled) {
        const n = serial++;
        const id = `${run.pre}${run.start + n} · ${run.names[n % run.names.length]}`;
        setRequestId(id); setSummary(null); setStamp(null); setFiling(false); setStep(-1); setMode("run");
        const started = performance.now();
        for (let k = 0; k < run.steps.length; k++) {
          setStep(k);
          await wait(STEP_MS); if (cancelled) return;
        }
        const work = performance.now() - started;
        setStep(run.steps.length);
        await wait(STEP_MS * .5); if (cancelled) return;
        setMode("hold"); setDeciding(true);
        const askedAt = performance.now();
        const approved = await new Promise((resolve) => { decide.current = resolve; });
        decide.current = null;
        if (cancelled) return;
        const decided = performance.now() - askedAt;
        setStamp(approved ? "ok" : "back");
        await wait(STAMP_MS); if (cancelled) return;
        setFiling(true);
        await wait(FILE_MS); if (cancelled) return;
        setDeciding(false); setFiling(false); setStep(run.steps.length + 1); setMode("done");
        setSummary({ text: approved ? run.done : run.back, work, decided });
        setFiled((list) => [{ id, ok: approved, kind: run.output }, ...list].slice(0, 6));
        await wait(REST_MS);
      }
    })();

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      decide.current?.(false);
      setDeciding(false);
    };
  }, [index, inView, run]);

  const answer = (approved) => decide.current?.(approved);
  const steps = [...run.steps, "Your decision"];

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

      <div className="automation-picker" role="group" aria-label="Choose an automation">
        {automationCatalog.map((entry, i) => (
          <button type="button" key={entry.id} aria-pressed={i === index} onClick={() => setIndex(i)} style={{ "--automation-accent": entry.accent }}>
            <i aria-hidden="true" />{entry.shortTitle}
          </button>
        ))}
      </div>

      <p className={`automation-state is-${mode}`} aria-live="polite">{STATE_LABEL[mode]}</p>

      <div className={`automation-stage${deciding ? " is-deciding" : ""}`}>
        <article className="automation-run">
          <div className="automation-run__top">
            <h3>{item.shortTitle}</h3>
            <span>{requestId}</span>
          </div>
          <ol className="automation-steps">
            {steps.map((label, k) => {
              const isPerson = k === steps.length - 1;
              const state = step > k ? " is-done" : step === k ? " is-working" : "";
              return (
                <li key={`${index}-${label}`} className={`automation-step${isPerson ? " is-person" : ""}${state}${step >= k ? " is-shown" : ""}`}>
                  <span className="automation-step__mark" aria-hidden="true" />
                  <span>{label}</span>
                </li>
              );
            })}
          </ol>
          <p className="automation-summary" aria-live="polite">
            {summary && <><b>{summary.text}.</b> Workflow {seconds(summary.work)} · <em>you {seconds(summary.decided)}</em></>}
          </p>
        </article>

        <div className={`automation-decision${filing ? " is-filing" : ""}`} role="group" aria-label="Decision needed" aria-hidden={!deciding}>
          <span className={`automation-stamp${stamp ? ` is-${stamp} is-pressed` : ""}`} aria-hidden="true">{stamp === "back" ? "Sent back" : "Approved"}</span>
          <span className="automation-decision__eyebrow">Needs your call</span>
          <h4>{run.ask}</h4>
          <ul>{run.evidence.map((line) => <li key={line}>{line}</li>)}</ul>
          <div className="automation-decision__actions">
            <button type="button" className="is-approve" onClick={() => answer(true)} tabIndex={deciding ? 0 : -1} disabled={!!stamp}>Approve</button>
            <button type="button" onClick={() => answer(false)} tabIndex={deciding ? 0 : -1} disabled={!!stamp}>Send back</button>
          </div>
        </div>
      </div>

      {/* The row keeps its height from the start, so filing the first result never moves the page. */}
      <div className={`automation-filed${filed.length ? " has-items" : ""}`} aria-label="Filed results">
        <span className="automation-filed__label">Filed</span>
        <div className="automation-filed__shelf">
          {filed.map((doc) => (
            <div className="automation-doc" key={doc.id}>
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
