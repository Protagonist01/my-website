import React from "react";
import { caseStudies, paths } from "./data.js";
import { commerceOffers } from "./offersData.js";

// One layout for every case study. Each section is a labelled block of plain
// content: a verified fact, a decision with its trade-off, or an explicit
// statement of what is not proven. Nothing here is pinned, timed, or lensed.

const EVIDENCE_TAG = {
  built: "Built product",
  demo: "Public demo",
  client: "Client system",
  engagement: "Engagement",
};

function Arrow() {
  return <span className="v2-direction-arrow" aria-hidden="true">{"↗"}</span>;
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

function Numbers({ items, note }) {
  return (
    <>
      <ul className="v2-cs__numbers">
        {items.map((item) => (
          <li key={item.label}>
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
      {note && <p className="v2-cs__note">{note}</p>}
    </>
  );
}

function Flow({ items }) {
  return (
    <ol className="v2-cs__flow">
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
          <dd>{item.tradeoff}</dd>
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

function Head({ back, backLabel, eyebrow, category, evidence, live, title, lead, facts }) {
  return (
    <header className="v2-cs__head">
      <a className="v2-cs__back" href={back}>{"←"} {backLabel}</a>
      <div className="v2-cs__eyebrow">
        <span>{eyebrow}</span>
        {category && <span className="v2-cs__tag v2-cs__tag--category">{category}</span>}
        <span className={`v2-cs__tag v2-cs__tag--${evidence}`}>{EVIDENCE_TAG[evidence]}</span>
        {live && <span className="v2-cs__tag v2-cs__tag--live">Live</span>}
      </div>
      <h1 className="v2-cs__title">{title}</h1>
      <p className="v2-cs__lead">{lead}</p>
      <Facts rows={facts} />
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
        <span>{nextLabel}</span>
        <strong>{next.title}</strong>
        <Arrow />
      </a>
    </footer>
  );
}

// The concise layout: what the system is made of, the tradeoffs behind it, and the demo
// videos. Each section appears only when it has content, so a project can ship without a
// system design or before its video exists.
function SystemDesignBody({ project }) {
  const videos = (project.gallery || []).filter((item) => item.video);
  const hasDesign = project.systemDesign?.length > 0;
  // A diagram series (overview first, then zoom-ins) replaces the single diagram. The
  // diagrams are dense, so each opens at full size in a new tab.
  const diagrams = project.diagrams
    || (project.diagram ? [{ src: project.diagram, alt: project.diagramAlt, caption: project.diagramCaption }] : []);

  return (
    <>
      {hasDesign && (
        <Block label="System design" id="system-design">
          <Flow items={project.systemDesign} />
          {diagrams.map((diagram) => (
            <figure className="v2-cs__diagram" key={diagram.src}>
              <a href={diagram.src} target="_blank" rel="noopener noreferrer" aria-label={`Open full size: ${diagram.alt}`}>
                <img src={diagram.src} alt={diagram.alt} loading="lazy" />
              </a>
              {diagram.caption && <figcaption>{diagram.caption}</figcaption>}
            </figure>
          ))}
        </Block>
      )}

      {project.decisions?.length > 0 && (
        <Block label="Tradeoffs" id="tradeoffs">
          <Decisions items={project.decisions} />
          {project.limits?.map((limit) => <p className="v2-cs__note" key={limit}>{limit}</p>)}
        </Block>
      )}

      {videos.length > 0 && (
        <Block label={videos.length > 1 ? "Demo videos" : "Demo video"} id="demo" wide>
          <Gallery items={videos} />
        </Block>
      )}
    </>
  );
}

export function ProjectCasePage({ project }) {
  const position = caseStudies.findIndex((item) => item.id === project.id);
  const next = caseStudies[(position + 1) % caseStudies.length];
  const evidence = project.evidence || "built";

  if (project.caseLayout === "system-design") {
    return (
      <article className="v2-cs">
        <Head
          back={`${paths.home}#work`}
          backLabel="Work"
          eyebrow={`${project.index} / ${project.sector}`}
          category={project.category}
          evidence={evidence}
          live={Boolean(project.liveUrl)}
          title={project.title}
          lead={project.lead || project.outcome}
          facts={[
            ["Status", project.status],
            ["Stack", project.stack?.join(" · ")],
            ["Live", project.liveUrl
              ? <a href={project.liveUrl} target="_blank" rel="noopener noreferrer">{project.liveLabel || "Open the deployment"} <Arrow /></a>
              : null],
            ["Source", project.repository
              ? <a href={project.repository} target="_blank" rel="noopener noreferrer">Open on GitHub <Arrow /></a>
              : project.sourceNote],
          ]}
        />
        <SystemDesignBody project={project} />
        <Foot
          context={`I'd like to discuss ${project.title}.`}
          live={project.liveUrl}
          liveLabel={project.liveLabel}
          repository={project.repository}
          next={next}
        />
      </article>
    );
  }

  return (
    <article className="v2-cs">
      <Head
        back={`${paths.home}#work`}
        backLabel="Work"
        eyebrow={`${project.index} / ${project.sector}`}
        category={project.category}
        evidence={evidence}
        live={Boolean(project.liveUrl)}
        title={project.title}
        lead={project.lead || project.outcome}
        facts={[
          ["Status", project.status],
          ["Stack", project.stack?.join(" · ")],
          ["Role", project.role],
          ["Live", project.liveUrl
            ? <a href={project.liveUrl} target="_blank" rel="noopener noreferrer">{project.liveLabel || "Open the deployment"} <Arrow /></a>
            : null],
          ["Source", project.repository
            ? <a href={project.repository} target="_blank" rel="noopener noreferrer">Open on GitHub <Arrow /></a>
            : project.sourceNote],
        ]}
      />

      {project.demoUrl && <div className="v2-cs__demo-link"><a className="v2-cs__cta" href={project.demoUrl}>Try the interactive demo <Arrow /></a><p>Editable scenarios, review controls, and a simulated handoff.</p></div>}

      {project.measured?.length > 0 && (
        <Block label={project.measuredLabel || "Measured"} id="measured">
          <Numbers items={project.measured} note={project.measuredNote} />
        </Block>
      )}

      {project.targets?.length > 0 && (
        <Block label="Targets, not results" id="targets">
          <Numbers items={project.targets} note={project.targetsNote} />
        </Block>
      )}

      <Block label="The problem" id="problem">
        <p>{project.challenge}</p>
      </Block>

      <Block label="How it works" id="how-it-works">
        <Flow items={project.flow} />
        {project.diagram && (
          <figure className="v2-cs__diagram">
            <img src={project.diagram} alt={project.diagramAlt} loading="lazy" />
            {project.diagramCaption && <figcaption>{project.diagramCaption}</figcaption>}
          </figure>
        )}
      </Block>

      {project.decisions?.length > 0 && (
        <Block label="Decisions" id="decisions">
          <Decisions items={project.decisions} />
        </Block>
      )}

      {project.limits?.length > 0 && (
        <Block label="Boundaries" id="limits">
          <Points items={project.limits} />
          {project.qualifier && <p className="v2-cs__note">{project.qualifier}</p>}
        </Block>
      )}

      {project.gallery?.length > 0 && (
        <Block label="In use" id="gallery" wide>
          <Gallery items={project.gallery} />
        </Block>
      )}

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

      <Foot
        context={`I'm interested in ${offer.title}.`}
        ctaLabel="Discuss this system"
        next={next}
        nextLabel="Next system"
      />
    </article>
  );
}
