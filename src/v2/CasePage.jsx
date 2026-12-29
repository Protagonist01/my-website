import React, { useEffect, useRef, useState } from "react";
import { caseStudies, paths } from "./data.js";
import { commerceOffers } from "./offersData.js";
import CoverVideo from "./CoverVideo.jsx";

// One layout for every case study. Each section is a labelled block of plain
// content: a verified fact, a decision with its trade-off, or an explicit
// statement of what is not proven. Project pages read as a story of five or six
// questions; on wide screens a sticky contents list tracks the chapter being read.

const reducedMotion = () => typeof window !== "undefined"
  && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Plain counts ("7", "~74%", "3600s") count up once when they scroll into view. Anything
// else ("21 / 21", "R² > 0.99") stays as written. The final value is in the markup, so the
// figure is correct before and without the animation.
const COUNTABLE = /^(~?)(\d+(?:\.\d+)?)(%|s)?$/;

function CountUp({ value }) {
  const ref = useRef(null);
  useEffect(() => {
    const match = COUNTABLE.exec(value);
    const element = ref.current;
    if (!match || !element || reducedMotion() || typeof IntersectionObserver === "undefined") return undefined;
    const [, prefix, number, suffix = ""] = match;
    const target = Number(number);
    const decimals = number.includes(".") ? number.split(".")[1].length : 0;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const step = (now) => {
        const progress = Math.min(1, (now - start) / 1100);
        const eased = 1 - (1 - progress) ** 3;
        element.textContent = `${prefix}${(target * eased).toFixed(decimals)}${suffix}`;
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, { threshold: .6 });
    observer.observe(element);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); element.textContent = value; };
  }, [value]);
  return <strong ref={ref}>{value}</strong>;
}

function firstSentence(text = "") {
  const match = /^.+?[.!?](?=\s|$)/.exec(text.trim());
  return match ? match[0] : text;
}

const EVIDENCE_TAG = {
  built: "Built product",
  demo: "Public demo",
  client: "Client system",
  engagement: "Engagement",
};

function Arrow() {
  // Links carry no arrow glyphs; the label says where they go.
  return null;
}

function Block({ label, id, wide = false, children }) {
  return (
    <section className={`v2-cs__block${wide ? " v2-cs__block--wide" : ""}`} id={id} data-reveal>
      <h2 className="v2-cs__label">{label}</h2>
      <div className="v2-cs__body">{children}</div>
    </section>
  );
}

function Facts({ rows }) {
  return (
    <dl className="v2-cs__facts">
      {rows.filter(([, value]) => Boolean(value)).map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Numbers({ items, note, count = false }) {
  return (
    <>
      <ul className="v2-cs__numbers">
        {items.map((item) => (
          <li key={item.label}>
            {count ? <CountUp value={item.value} /> : <strong>{item.value}</strong>}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
      {note && <p className="v2-cs__note">{note}</p>}
    </>
  );
}

// The same cover visitors clicked on the home page, so arriving feels continuous.
function Cover({ project }) {
  if (!project.coverImage) return null;
  return (
    <figure className="v2-cs__cover" style={project.coverBackground ? { "--cs-cover-bg": project.coverBackground } : undefined}>
      {project.coverVideo
        ? <CoverVideo src={project.coverVideo} start={project.coverStart} poster={project.coverImage} label={project.imageAlt} />
        : <img src={project.coverImage} alt={project.imageAlt || ""} decoding="async" fetchPriority="high" />}
    </figure>
  );
}

// The whole story in three lines, for readers who will not scroll.
function Summary({ project }) {
  const story = project.story || {};
  const rows = [
    ["Problem", story.problem || firstSentence(project.challenge)],
    ["Built", project.summary],
    // Only a written result line: the outcome itself is the body of "What did I build?".
    ["Result", story.result],
  ].filter(([, text]) => Boolean(text));
  if (rows.length < 2) return null;
  return (
    <section className="v2-cs__summary" aria-label="In 20 seconds">
      <span className="v2-cs__summary-label">In 20 seconds</span>
      <dl>
        {rows.map(([term, text]) => (
          <div key={term} className={`v2-cs__summary-row v2-cs__summary-row--${term.toLowerCase()}`}>
            <dt>{term}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const LANES = [
  { id: "story", label: "The story" },
  { id: "engineer", label: "For engineers" },
];

function readLane() {
  try { return window.localStorage.getItem("case-lane") === "engineer" ? "engineer" : "story"; } catch { return "story"; }
}

// Two depths of the same page: the plain story, or the story plus the technical detail.
function LaneSwitch({ lane, onChange, className = "" }) {
  return (
    <div className={`v2-cs__lanes ${className}`} role="group" aria-label="Reading depth">
      {LANES.map((item) => (
        <button type="button" key={item.id} aria-pressed={lane === item.id} onClick={() => onChange(item.id)}>{item.label}</button>
      ))}
    </div>
  );
}

const WORDS_PER_MINUTE = 220;

// Wraps the chapters. On wide screens a sticky list names each chapter, marks the one being
// read, fills a progress line and counts the minutes left. Every width gets a thin progress
// line along the top of the window.
function Chapters({ children, aside = null, recount = "" }) {
  const ref = useRef(null);
  const barRef = useRef(null);
  const lineRef = useRef(null);
  const minutesRef = useRef(null);
  const [chapters, setChapters] = useState([]);
  const [active, setActive] = useState("");

  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const blocks = [...root.querySelectorAll(":scope > .v2-cs__content > .v2-cs__block[id]")];
    setChapters(blocks.map((block) => ({
      id: block.id,
      label: block.dataset.toc || block.querySelector(".v2-cs__label")?.textContent || block.id,
    })));
    setActive((current) => current || blocks[0]?.id || "");

    // Hidden lanes are display: none, so innerText counts only what this reader will read.
    const words = (root.querySelector(".v2-cs__content")?.innerText || "").split(/\s+/).filter(Boolean).length;
    const totalMinutes = Math.max(1, Math.round(words / WORDS_PER_MINUTE));

    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting);
      if (visible.length) setActive(visible[visible.length - 1].target.id);
    }, { rootMargin: "-35% 0px -60% 0px" });
    blocks.forEach((block) => observer?.observe(block));

    // One cheap write per element per frame while scrolling.
    let top = 0; let span = 1; let frame = 0; let lastMinutes = "";
    const measure = () => {
      const rect = root.getBoundingClientRect();
      top = rect.top + window.scrollY;
      span = Math.max(1, rect.height - window.innerHeight * .6);
    };
    const paint = () => {
      frame = 0;
      const progress = Math.min(1, Math.max(0, (window.scrollY + window.innerHeight * .4 - top) / span));
      if (barRef.current) barRef.current.style.transform = `scaleY(${progress})`;
      if (lineRef.current) lineRef.current.style.transform = `scaleX(${progress})`;
      const left = progress > .97 ? "Finished" : `${Math.max(1, Math.ceil(totalMinutes * (1 - progress)))} min left`;
      if (left !== lastMinutes && minutesRef.current) { minutesRef.current.textContent = left; lastMinutes = left; }
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const onResize = () => { measure(); onScroll(); };
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onResize);
    resizeObserver?.observe(root);
    measure(); paint();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      observer?.disconnect();
      resizeObserver?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [recount]);

  return (
    <div className="v2-cs__chapters" ref={ref}>
      <span className="v2-cs__progress" aria-hidden="true"><span ref={lineRef} /></span>
      {chapters.length > 1 && (
        <nav className="v2-cs__toc" aria-label="On this page">
          <div className="v2-cs__toc-head">
            <span className="v2-cs__toc-minutes" ref={minutesRef} aria-live="off" />
            {aside}
          </div>
          <div className="v2-cs__toc-list">
            <span className="v2-cs__toc-track" aria-hidden="true"><span ref={barRef} /></span>
            <ol>
              {chapters.map((chapter, index) => (
                <li key={chapter.id}>
                  <a href={`#${chapter.id}`} className={chapter.id === active ? "is-active" : undefined} aria-current={chapter.id === active ? "location" : undefined}>
                    <em>{String(index + 1).padStart(2, "0")}</em>{chapter.label}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>
      )}
      <div className="v2-cs__content">{children}</div>
    </div>
  );
}

// One chapter of the story: where the reader is, the question it answers, the point in one
// sentence, then the detail. The question is said once: the short label only names the
// chapter in the contents list, and the next chapter's own heading follows directly.
function StoryChapter({ id, number, total, label, question, takeaway, wide = false, children }) {
  return (
    <section className={`v2-cs__block v2-cs__chapter${wide ? " v2-cs__chapter--wide" : ""}`} id={id} data-toc={label}>
      <span className="v2-cs__chapter-place"><b>{String(number).padStart(2, "0")}</b> / {String(total).padStart(2, "0")}</span>
      <h2 className="v2-cs__chapter-question">{question}</h2>
      {takeaway && <p className="v2-cs__takeaway">{takeaway}</p>}
      <div className="v2-cs__chapter-body">{children}</div>
    </section>
  );
}

// "00 · Overview. Evidence, the agreement check…" → number, title, detail.
function parseDiagramCaption(caption = "", index) {
  const match = /^(\d+)\s*·\s*([^.]+)\.\s*(.*)$/.exec(caption);
  return match
    ? { number: match[1], title: match[2], detail: match[3] }
    : { number: String(index).padStart(2, "0"), title: caption || `View ${index + 1}`, detail: "" };
}

// A diagram series as a guided tour: choose a view and it replaces the one on screen. Each
// still opens at full size, since the diagrams are dense.
function DiagramExplorer({ diagrams }) {
  const [current, setCurrent] = useState(0);
  const views = diagrams.map((diagram, index) => ({ ...diagram, ...parseDiagramCaption(diagram.caption, index) }));
  const view = views[current];
  return (
    <div className="v2-cs__explorer">
      <div className="v2-cs__explorer-tabs" role="group" aria-label="Choose a diagram">
        {views.map((item, index) => (
          <button type="button" key={item.src} aria-pressed={index === current} onClick={() => setCurrent(index)}>
            <em>{item.number}</em>{item.title}
          </button>
        ))}
      </div>
      <figure className="v2-cs__explorer-stage">
        <a href={view.src} target="_blank" rel="noopener noreferrer" aria-label={`Open full size: ${view.alt}`}>
          {views.map((item, index) => (
            <img key={item.src} src={item.src} alt={index === current ? item.alt : ""} aria-hidden={index !== current} className={index === current ? "is-current" : undefined} loading="lazy" decoding="async" />
          ))}
        </a>
        {view.detail && <figcaption><strong>{view.number} · {view.title}.</strong> {view.detail}</figcaption>}
      </figure>
    </div>
  );
}

function Flow({ items, grid = false }) {
  return (
    <ol className={`v2-cs__flow${grid ? " v2-cs__flow--grid" : ""}`}>
      {items.map((item, index) => (
        <li key={item.step}>
          <span>{String(index + 1).padStart(2, "0")}</span>
          <strong>{item.step}</strong>
          <p>{item.detail}</p>
        </li>
      ))}
    </ol>
  );
}

function Decisions({ items }) {
  return (
    <dl className="v2-cs__decisions">
      {items.map((item) => (
        <div key={item.decision}>
          <dt>{item.decision}</dt>
          {/* The reasoning behind each call is engineer-lane depth. */}
          <dd data-lane="engineer">{item.tradeoff}</dd>
        </div>
      ))}
    </dl>
  );
}

function Points({ items }) {
  return <ul className="v2-cs__list">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

function Gallery({ items }) {
  return (
    <div className="v2-cs__gallery">
      {items.map((item) => (
        <figure key={item.image || item.video}>
          {item.video
            // Silent clips stay muted; a narrated demo (`sound: true`) plays with its audio.
            ? (
              <video src={item.video} poster={item.poster} aria-label={item.alt} controls muted={!item.sound} playsInline preload="metadata">
                {item.captions && <track kind="captions" src={item.captions} srcLang="en" label="English" />}
              </video>
            )
            : <img src={item.image} alt={item.alt} width={item.width} height={item.height} loading="lazy" />}
          <figcaption>{item.caption}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function Head({ back, backLabel, eyebrow, category, evidence, live, title, lead, facts, children }) {
  return (
    <header className="v2-cs__head">
      <a className="v2-cs__back" href={back}>{backLabel}</a>
      <div className="v2-cs__eyebrow">
        <span>{eyebrow}</span>
        {category && <span className="v2-cs__tag v2-cs__tag--category">{category}</span>}
        <span className={`v2-cs__tag v2-cs__tag--${evidence}`}>{EVIDENCE_TAG[evidence]}</span>
        {live && <span className="v2-cs__tag v2-cs__tag--live">Live</span>}
      </div>
      <h1 className="v2-cs__title">{title}</h1>
      <p className="v2-cs__lead">{lead}</p>
      {children}
      {facts && <Facts rows={facts} />}
    </header>
  );
}

function Foot({ context, ctaLabel = "Discuss this work", live, demo, liveLabel = "Open the live app", repository, repositoryLabel = "Open the repository", next, nextLabel = "Next case" }) {
  return (
    <footer className="v2-cs__foot">
      <div className="v2-cs__actions">
        <a className="v2-cs__cta" href={paths.contact} data-contact-context={context}>{ctaLabel} <Arrow /></a>
        {demo && <a className="v2-cs__repo" href={demo}>Try the interactive demo <Arrow /></a>}
        {live && (
          <a className="v2-cs__repo" href={live} target="_blank" rel="noopener noreferrer">
            {liveLabel} <Arrow />
          </a>
        )}
        {repository && (
          <a className="v2-cs__repo" href={repository} target="_blank" rel="noopener noreferrer">
            {repositoryLabel} <Arrow />
          </a>
        )}
      </div>
      <a className="v2-cs__next" href={next.href}>
        <span className="v2-cs__next-text">
          <span>{nextLabel}</span>
          <strong>{next.title} <Arrow /></strong>
        </span>
        {typeof next.coverImage === "string" && (
          <span className="v2-cs__next-peek" aria-hidden="true" style={next.coverBackground ? { "--cs-cover-bg": next.coverBackground } : undefined}>
            <img src={next.coverImage} alt="" loading="lazy" decoding="async" />
          </span>
        )}
      </a>
    </footer>
  );
}

// Plain steps for the story lane: what happens, in order, without component names.
function Steps({ items }) {
  return (
    <ol className="v2-cs__steps">
      {items.map((item, index) => (
        <li key={item.step}>
          <i aria-hidden="true">{index + 1}</i>
          <span><strong>{item.step}.</strong> {item.detail}</span>
        </li>
      ))}
    </ol>
  );
}

function EngineerOnly({ children }) {
  return <div className="v2-cs__engineer" data-lane="engineer">{children}</div>;
}

// Every project reads as the same five or six questions, so a reader always knows where they
// are. Chapters without content are left out. `project.story` may supply a hook, the summary's
// problem and result lines, and a one-sentence takeaway for each chapter.
function buildChapters(project) {
  const story = project.story || {};
  const takeaways = story.takeaways || {};
  const plainSteps = project.flow?.length ? project.flow : project.systemDesign;
  const components = project.flow?.length && project.systemDesign?.length ? project.systemDesign : null;
  const diagrams = project.diagrams
    || (project.diagram ? [{ src: project.diagram, alt: project.diagramAlt, caption: project.diagramCaption }] : []);
  const gallery = project.gallery || [];
  const facts = [
    ["Status", project.status],
    ["Stack", project.stack?.join(" · ")],
    ["Live", project.liveUrl ? <a href={project.liveUrl} target="_blank" rel="noopener noreferrer">{project.liveLabel || "Open the deployment"}</a> : null],
    ["Source", project.repository ? <a href={project.repository} target="_blank" rel="noopener noreferrer">Open on GitHub</a> : project.sourceNote],
  ];

  return [
    project.challenge && {
      id: "problem", label: "The problem", question: "What was the problem?", takeaway: takeaways.problem,
      body: <p>{project.challenge}</p>,
    },
    {
      id: "built", label: "What I built", question: "What did I build?", takeaway: takeaways.built,
      body: (
        <>
          {/* The summary already gave the one-line description, so this chapter says what it
              does for the person using it, and who built it. */}
          {(project.outcome || project.summary) && <p>{project.outcome || project.summary}</p>}
          {project.role && <p>{project.role}</p>}
          {project.demoUrl && <p className="v2-cs__inline-cta"><a className="v2-cs__cta" href={project.demoUrl}>Try the interactive demo</a></p>}
          <EngineerOnly>
            <Facts rows={facts} />
            {project.targets?.length > 0 && (
              <div className="v2-cs__targets">
                <h3 className="v2-cs__label">Targets, not results</h3>
                <Numbers items={project.targets} note={project.targetsNote} />
              </div>
            )}
          </EngineerOnly>
        </>
      ),
    },
    (plainSteps?.length > 0 || diagrams.length > 0) && {
      id: "how-it-works", label: "How it works", question: "How does it work?", takeaway: takeaways.how,
      body: (
        <>
          {plainSteps?.length > 0 && <Steps items={plainSteps} />}
          {components && (
            <EngineerOnly>
              <h3 className="v2-cs__label">The components</h3>
              <Flow items={components} grid />
            </EngineerOnly>
          )}
          {diagrams.length > 1 ? <DiagramExplorer diagrams={diagrams} /> : diagrams.map((diagram) => (
            <figure className="v2-cs__diagram" key={diagram.src}>
              <a href={diagram.src} target="_blank" rel="noopener noreferrer" aria-label={`Open full size: ${diagram.alt}`}>
                <img src={diagram.src} alt={diagram.alt} loading="lazy" />
              </a>
              {diagram.caption && <figcaption>{diagram.caption}</figcaption>}
            </figure>
          ))}
        </>
      ),
    },
    project.decisions?.length > 0 && {
      id: "decisions", label: "Hard calls", question: "What were the hard calls?", takeaway: takeaways.decisions,
      body: <Decisions items={project.decisions} />,
    },
    project.limits?.length > 0 && {
      id: "limits", label: "Limits", question: "What does it not prove yet?", takeaway: takeaways.limits,
      body: (
        <>
          <Points items={project.limits} />
          {project.qualifier && <EngineerOnly><p className="v2-cs__note">{project.qualifier}</p></EngineerOnly>}
        </>
      ),
    },
    gallery.length > 0 && {
      // `demo` is the anchor the home page's "Watch demo" button opens.
      id: "demo", label: "See it working", question: "What does it look like in use?", wide: true,
      body: <Gallery items={gallery} />,
    },
  ].filter(Boolean);
}

export function ProjectCasePage({ project }) {
  const position = caseStudies.findIndex((item) => item.id === project.id);
  const next = caseStudies[(position + 1) % caseStudies.length];
  const evidence = project.evidence || "built";
  const story = project.story || {};
  const [lane, setLane] = useState(readLane);
  const chooseLane = (value) => {
    setLane(value);
    try { window.localStorage.setItem("case-lane", value); } catch { /* the choice still applies to this visit */ }
  };
  const chapters = buildChapters(project);
  const laneSwitch = <LaneSwitch lane={lane} onChange={chooseLane} />;

  return (
    <article className="v2-cs v2-cs--story" data-lane-active={lane}>
      <Head
        back={`${paths.home}#work`}
        backLabel="Work"
        eyebrow={`${project.index} / ${project.sector}`}
        category={project.category}
        evidence={evidence}
        live={Boolean(project.liveUrl)}
        title={project.title}
        lead={story.hook || project.lead || project.outcome}
      >
        <Cover project={project} />
        {project.measured?.length > 0 && (
          <section className="v2-cs__stats" aria-label={project.measuredLabel || "Measured"}>
            <h2 className="v2-cs__label">{project.measuredLabel || "Measured"}</h2>
            <Numbers items={project.measured} note={project.measuredNote} count />
          </section>
        )}
        <Summary project={project} />
      </Head>

      <LaneSwitch lane={lane} onChange={chooseLane} className="v2-cs__lanes--inline" />

      <Chapters aside={laneSwitch} recount={lane}>
        {chapters.map((chapter, index) => (
          <StoryChapter
            key={chapter.id}
            id={chapter.id}
            number={index + 1}
            total={chapters.length}
            label={chapter.label}
            question={chapter.question}
            takeaway={chapter.takeaway}
            wide={chapter.wide}

          >
            {chapter.body}
          </StoryChapter>
        ))}
      </Chapters>

      <Foot
        context={`I'd like to discuss ${project.title}.`}
        demo={project.demoUrl}
        live={project.liveUrl}
        liveLabel={project.liveLabel}
        repository={project.repository}
        next={next}
      />
    </article>
  );
}

export function OfferCasePage({ offer }) {
  const position = commerceOffers.findIndex((item) => item.id === offer.id);
  const next = commerceOffers[(position + 1) % commerceOffers.length];

  return (
    <article className="v2-cs v2-cs--offer">
      <Head
        back={`${paths.storecraft}#systems`}
        backLabel="All systems"
        eyebrow={`${offer.number} / ${offer.category}`}
        evidence="engagement"
        title={offer.title}
        lead={offer.description}
        facts={[
          ["Deliverables", offer.deliverables.join(" · ")],
          ["First step", offer.flow[0]?.step],
          ["Measured by", offer.measures.map((item) => item.metric).join(" · ")],
        ]}
      />

      <Chapters>
      <Block label="The pressure" id="pressure">
        <p>{offer.challenge}</p>
      </Block>

      <Block label="How it works" id="how-it-works">
        <Flow items={offer.flow} />
      </Block>

      <Block label="What we measure" id="measures">
        <dl className="v2-cs__measures">
          {offer.measures.map((item) => (
            <div key={item.metric}>
              <dt>{item.metric}</dt>
              <dd>{item.note}</dd>
            </div>
          ))}
        </dl>
        <p className="v2-cs__note">{offer.measurementNote}</p>
      </Block>

      <Block label="What you get" id="deliverables">
        <Points items={offer.deliverables} />
        <p className="v2-cs__prose">{offer.impact}</p>
      </Block>

      <Block label="Scope" id="scope">
        <p>{offer.scopeNote}</p>
      </Block>
      </Chapters>

      <Foot
        context={`I'm interested in ${offer.title}.`}
        ctaLabel="Discuss this system"
        next={next}
        nextLabel="Next system"
      />
    </article>
  );
}
