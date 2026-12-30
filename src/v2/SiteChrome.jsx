import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";
import { replicaContent } from "./replicaContent.js";
import { ConfettiSuccess } from "./FormSuccess.jsx";
import BrandMark from "./BrandMark.jsx";
import { CONTACT_ERROR_MESSAGE, recordContactReferral, submitContactForm } from "./contactSubmit.js";

// The navigation, contact surfaces, and ending sequence every V2 page shares. Kept in
// their own module so page bodies (ReplicaHome, the case pages, StoreCraft) can be
// lazy-loaded without dragging the shared chrome along, and so the chrome itself stays
// out of those page chunks. Loaded eagerly by V2App on every route.

export function FloatingNavigation({ items, brand = replicaContent }) {
  const links = items || brand.navigation;
  const [open, setOpen] = useState(false);
  const navRef = useRef(null);

  useEffect(() => {
    const outside = (event) => {
      if (open && !navRef.current?.contains(event.target)) setOpen(false);
    };
    const keyboard = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keyboard);
    };
  }, [open]);

  return (
    <nav className={`replica-nav${open ? " is-open" : ""}`} ref={navRef} aria-label="Primary navigation" style={{ "--replica-nav-open-height": `${74 + (links.length * 44)}px` }}>
      <div className="replica-nav__top">
        <a href={brand.home || "/"} onClick={() => setOpen(false)} aria-label={brand.name}><BrandMark name={brand.markName} className="replica-nav__mark" /><span className="replica-nav__name" data-wave aria-hidden="true">{[...brand.name].map((letter, index) => <span key={index} style={{ "--i": index }}>{letter}</span>)}</span></a>
        {/* delight.js writes the name of the section being read here. */}
        <span className="replica-nav__section" data-nav-section aria-hidden="true" />
        <button type="button" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="replica-menu" onClick={() => setOpen((value) => !value)}>
          {open ? <span className="replica-nav__close" aria-hidden="true" /> : <span className="replica-nav__dots" aria-hidden="true"><i /><i /><i /></span>}
        </button>
      </div>
      <div className="replica-nav__menu" id="replica-menu" aria-hidden={!open}>
        <div className="replica-nav__links">
          {links.map((item, index) => (
            <a
              href={item.href}
              key={item.label}
              tabIndex={open ? 0 : -1}
              target={item.target}
              rel={item.target === "_blank" ? "noopener" : undefined}
              data-header-contact={item.href.includes("#contact") ? "" : undefined}
              onClick={() => setOpen(false)}
              style={{ "--replica-nav-index": index }}
            ><span>{item.label}</span>{item.arrow && <span className="replica-nav__link-arrow" aria-hidden="true">{item.arrow}</span>}</a>
          ))}
        </div>
      </div>
    </nav>
  );
}

function SocialIcon({ name }) {
  if (name === "instagram") {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle className="is-filled" cx="17.6" cy="6.6" r="1" /></svg>;
  }
  if (name === "linkedin") {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9v10M5 5.6v.1M9.5 19V9m0 4.4c.7-2.7 5.8-3.2 5.8.8V19M3 9h4M3 19h4" /><circle className="is-filled" cx="5" cy="5.6" r="1.35" /></svg>;
  }
  if (name === "gmail") {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.5 12 13l8.5-6.5M4 6h16v12H4zM4 7v11m16-11v11" /></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.3 19.6c-4.7 1.4-4.7-2.3-6.5-2.8m13 5.2v-3.5c0-1 .1-1.7-.5-2.4 3.2-.4 6.5-1.6 6.5-7.1a5.5 5.5 0 0 0-1.5-3.9 5.2 5.2 0 0 0-.1-3.9s-1.2-.4-4 1.5a13.7 13.7 0 0 0-7.2 0C5.2.8 4 1.2 4 1.2a5.2 5.2 0 0 0-.1 3.9A5.5 5.5 0 0 0 2.4 9c0 5.5 3.3 6.7 6.5 7.1-.5.5-.6 1.1-.6 2.4V22" /></svg>;
}

// The signature row: each link is a pill with its icon, name and handle, so a visitor knows
// where it goes before clicking. Email copies the address instead of relying on a mail app,
// and says so; if copying is blocked it falls back to the mailto link.
function SocialLinks() {
  const [copied, setCopied] = useState(false);
  const copyEmail = async (event, href) => {
    event.preventDefault();
    try {
      await navigator.clipboard.writeText(replicaContent.contact.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = href;
    }
  };
  return (
    <div className="replica-socials" aria-label="Social links">
      {replicaContent.socials.map((social) => {
        const isEmail = social.href.startsWith("mailto:");
        return (
          <a
            href={social.href}
            key={social.label}
            className={`replica-social is-${social.icon}`}
            aria-label={isEmail ? "Copy Henry’s email address" : `${social.label}, ${social.handle}`}
            target={isEmail ? undefined : "_blank"}
            rel={isEmail ? undefined : "noreferrer"}
            onClick={isEmail ? (event) => copyEmail(event, social.href) : undefined}
          >
            <span className="replica-social__icon" aria-hidden="true"><SocialIcon name={social.icon} /></span>
            <span className="replica-social__name">{isEmail ? "Email" : social.label}</span>
            <small aria-live={isEmail ? "polite" : undefined}>{isEmail ? (copied ? "copied" : "copy") : social.handle}</small>
          </a>
        );
      })}
    </div>
  );
}

function getContactVariant(initialProject = "") {
  const commerceIntent = /e-?commerce|shopify|store|revenue|returns|retention|inventory|commerce audit/i.test(initialProject);
  if (!commerceIntent) {
    return {
      heading: replicaContent.contact.heading,
      introduction: replicaContent.contact.introduction,
      projectLabel: "Role or project",
      projectPlaceholder: "Tell me about the opportunity",
      submitLabel: "Send project brief",
      successTitle: "Project brief received",
      successSubtitle: "Thanks. I'll reply within one business day with a focused next step.",
      source: "V2 primary contact form",
      collectRoleIntent: true,
    };
  }
  return {
    eyebrow: "Commerce AI & automation",
    heading: "Find your first commerce opportunity.",
    introduction: "Share the store pressure you can already see. I’ll reply with the first evidence I would inspect and the smallest useful next step.",
    projectLabel: "Where is the store under pressure?",
    projectPlaceholder: "Support, returns, retention, inventory, reporting, margin, or repeated founder work…",
    submitLabel: "Send commerce brief",
    promise: "Direct reply from Henry within one business day. No generic discovery deck.",
    successTitle: "Commerce brief received",
    successSubtitle: "I’ll review the pressure point and reply with the first evidence to inspect and the most practical next step.",
    source: "V2 commerce contact form",
  };
}

// The contact form written as a short note to Henry, with blanks to fill. It sends the same
// fields as the boxed form (name, email, inquiry_intent, work_arrangement, description).
const INTENT_OPTIONS = [
  ["Full-time role", "a full-time role"],
  ["Contract role", "a contract role"],
  ["Freelance project", "a freelance project"],
  ["Technical collaboration", "a collaboration"],
  ["General inquiry", "something else"],
];
const ARRANGEMENT_OPTIONS = [
  ["", "any arrangement"],
  ["Remote", "working remotely"],
  ["Hybrid in Lagos", "hybrid in Lagos"],
  ["On-site in Lagos", "on-site in Lagos"],
  ["Relocation discussion", "with relocation"],
];

function SentenceForm({ formRef, formId, initialProject, errors, status, onSubmit, submitLabel }) {
  const errorList = [errors.name, errors.intent, errors.email, errors.description].filter(Boolean);
  const invalid = (key) => (errors[key] ? true : undefined);
  return (
    <form ref={formRef} className="replica-contact-form replica-contact-form--sentence" onSubmit={onSubmit} noValidate>
      <input type="hidden" name="inquiry_context" value={initialProject} />
      <p className="replica-sentence">
        Hi Henry, I'm{" "}
        <input id={`${formId}-name`} name="name" size={11} placeholder="your name" autoComplete="name" aria-label="Your name" aria-invalid={invalid("name")} />
        {" "}and I'd like to talk about{" "}
        <span className="replica-sentence__select">
          <select id={`${formId}-intent`} name="inquiry_intent" defaultValue="" aria-label="What you are reaching out about" aria-invalid={invalid("intent")}>
            <option value="" disabled>pick one</option>
            {INTENT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </span>
        ,{" "}
        <span className="replica-sentence__select">
          <select id={`${formId}-arrangement`} name="work_arrangement" defaultValue="" aria-label="Work arrangement">
            {ARRANGEMENT_OPTIONS.map(([value, label]) => <option key={label} value={value}>{label}</option>)}
          </select>
        </span>
        . You can reach me at{" "}
        <input id={`${formId}-email`} name="email" type="email" size={17} placeholder="you@company.com" autoComplete="email" aria-label="Your email" aria-invalid={invalid("email")} />.
      </p>
      <label className="replica-sentence__note" htmlFor={`${formId}-project`}>
        <span>A few words about it</span>
        <textarea id={`${formId}-project`} name="description" placeholder="The role, the project, or the question" aria-invalid={invalid("description")} />
      </label>
      {errorList.length > 0 && <p className="replica-sentence__errors" role="alert">{errorList.join(" ")}</p>}
      <div className="replica-sentence__actions">
        <button type="submit" disabled={status === "sending"}>{status === "sending" ? "Sending…" : submitLabel}</button>
        <CopyEmail />
      </div>
      <p className="replica-contact-form__status" role={status === "error" ? "alert" : undefined} aria-live="polite">{status === "error" ? CONTACT_ERROR_MESSAGE : ""}</p>
    </form>
  );
}

// For people who would rather write from their own inbox.
function CopyEmail() {
  const [copied, setCopied] = useState(false);
  const email = replicaContent.contact.email;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  };
  return <button type="button" className="replica-copy-email" onClick={copy} aria-live="polite">{copied ? "Email copied" : "Copy email instead"}</button>;
}

// Henry's local time, so a visitor knows when a reply is likely.
function useLagosTime() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit" }).format(now);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "numeric", hourCycle: "h23" }).format(now));
  return { time, night: hour >= 21 || hour < 7 };
}

function ContactStatus() {
  const { time, night } = useLagosTime();
  return (
    <p className="replica-contact__status">
      <span className="replica-contact__open">Open to roles and projects</span>
      <span>{time} in Lagos</span>
      <span>{night ? "Asleep now, replies in the morning" : "Replies within one business day"}</span>
    </p>
  );
}

function ContactForm({ initialProject = "", formId = "replica", variant }) {
  const [status, setStatus] = useState("idle");
  const [errors, setErrors] = useState({});
  const formRef = useRef(null);

  const validate = (form) => {
    const values = new FormData(form);
    const next = {};
    if (!String(values.get("name") || "").trim()) next.name = "Please enter your name.";
    const email = String(values.get("email") || "").trim();
    if (!email) next.email = "Please enter your email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = "Please enter a valid email.";
    if (variant.collectRoleIntent && !String(values.get("inquiry_intent") || "").trim()) next.intent = "Please select what you are reaching out about.";
    if (!String(values.get("description") || "").trim()) next.description = "Please tell me about your project.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    const form = formRef.current;
    if (status === "sending" || !validate(form)) return;
    setStatus("sending");
    const formData = new FormData(form);
    try {
      await submitContactForm(formData, { endpoint: replicaContent.contact.endpoint });
      recordContactReferral({
        name: formData.get("name"),
        email: formData.get("email"),
        description: formData.get("description"),
        source: variant.source,
      });
      form?.reset();
      setErrors({});
      setStatus("sent");
    } catch (submissionError) {
      console.error(submissionError);
      // Keep the visitor's message on screen so the lead is recoverable.
      setStatus("error");
    }
  };

  if (variant.collectRoleIntent) {
    return (
      <>
        <SentenceForm formRef={formRef} formId={formId} initialProject={initialProject} errors={errors} status={status} onSubmit={submit} submitLabel="Send" />
        {status === "sent" && <ConfettiSuccess title={variant.successTitle} subtitle={variant.successSubtitle} onClose={() => { formRef.current?.reset(); setErrors({}); setStatus("idle"); }} />}
      </>
    );
  }

  return (
    <>
      <form ref={formRef} className="replica-contact-form" onSubmit={submit} noValidate>
        <input type="hidden" name="inquiry_context" value={initialProject} />
        <div className="replica-field">
          <label htmlFor={`${formId}-name`}>Name</label>
          <input id={`${formId}-name`} name="name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? `${formId}-name-error` : undefined} />
          {errors.name && <span className="replica-field__error" id={`${formId}-name-error`}>{errors.name}</span>}
        </div>
        <div className="replica-field">
          <label htmlFor={`${formId}-email`}>Email</label>
          <input id={`${formId}-email`} name="email" type="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? `${formId}-email-error` : undefined} />
          {errors.email && <span className="replica-field__error" id={`${formId}-email-error`}>{errors.email}</span>}
        </div>
        {variant.collectRoleIntent && <>
          <div className="replica-field">
            <label htmlFor={`${formId}-intent`}>What are you reaching out about?</label>
            <span className="replica-field__select-wrap">
              <select id={`${formId}-intent`} name="inquiry_intent" defaultValue="" aria-invalid={Boolean(errors.intent)} aria-describedby={errors.intent ? `${formId}-intent-error` : undefined}><option value="" disabled>Select intent</option><option>Full-time role</option><option>Contract role</option><option>Freelance project</option><option>Technical collaboration</option><option>General inquiry</option></select>
              <span className="replica-field__select-mark" aria-hidden="true" />
            </span>
            {errors.intent && <span className="replica-field__error" id={`${formId}-intent-error`}>{errors.intent}</span>}
          </div>
          <div className="replica-field">
            <label htmlFor={`${formId}-arrangement`}>Work arrangement</label>
            <span className="replica-field__select-wrap">
              <select id={`${formId}-arrangement`} name="work_arrangement" defaultValue=""><option value="">Not applicable</option><option>Remote</option><option>Hybrid in Lagos</option><option>On-site in Lagos</option><option>Relocation discussion</option></select>
              <span className="replica-field__select-mark" aria-hidden="true" />
            </span>
          </div>
        </>}
        <div className="replica-field replica-field--project">
          <label htmlFor={`${formId}-project`}>{variant.projectLabel}</label>
          <textarea id={`${formId}-project`} name="description" aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? `${formId}-project-error` : undefined} />
          {errors.description && <span className="replica-field__error" id={`${formId}-project-error`}>{errors.description}</span>}
        </div>
        <button type="submit" disabled={status === "sending"}>{status === "sending" ? "Sending…" : variant.submitLabel}</button>
        <p className="replica-contact-form__status" role={status === "error" ? "alert" : undefined} aria-live="polite">{status === "error" ? CONTACT_ERROR_MESSAGE : ""}</p>
      </form>
      {status === "sent" && <ConfettiSuccess title={variant.successTitle} subtitle={variant.successSubtitle} onClose={() => { formRef.current?.reset(); setErrors({}); setStatus("idle"); }} />}
    </>
  );
}

export function ContactSection({ sectionId = "contact", initialProject = "", formId = "contact" }) {
  const variant = getContactVariant(initialProject);
  return (
    <section className={`replica-contact${variant.eyebrow ? " replica-contact--commerce" : ""}`} id={sectionId || undefined}>
      <div className="replica-end-container replica-contact__grid">
        <div className="replica-contact__copy">
          <div>{variant.eyebrow && <span className="replica-contact__eyebrow">{variant.eyebrow}</span>}<h2>{variant.collectRoleIntent ? <>Let’s talk<span className="replica-contact__dot">.</span></> : variant.heading}</h2><p>{variant.introduction}</p>{variant.collectRoleIntent && <ContactStatus />}</div>
          <SocialLinks />
        </div>
        <ContactForm initialProject={initialProject} formId={formId} variant={variant} />
      </div>
    </section>
  );
}

export function ContactOverlay({ open, onClose, initialProject = "" }) {
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("is-contact-modal-open");
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    window.requestAnimationFrame(() => closeRef.current?.focus());
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.classList.remove("is-contact-modal-open");
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="replica-contact-modal" role="dialog" aria-modal="true" aria-label="Contact Henry" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <div className="replica-contact-modal__panel">
        <button ref={closeRef} className="replica-contact-modal__close" type="button" onClick={onClose} aria-label="Close contact form">×</button>
        <ContactSection sectionId="contact-form" initialProject={initialProject} formId="contact-overlay" />
      </div>
    </div>,
    document.body,
  );
}

// The wordmark fills the footer edge to edge, tuned for HENRY. at six characters.
// STORECRAFT. is eleven, so at that size it runs off the viewport. Scaling by character
// count fixes the overflow and keeps the six-character case pixel-identical, but on its
// own it lands a long wordmark at HENRY.'s width and well short of its cap height, which
// reads as a caption rather than a wordmark. So this emits the ratio and nothing else,
// and replica.css decides per breakpoint how much of the space the ratio gave up to take
// back as size and as tracking. Both of those terms are multiplied by the shortfall, so
// at a ratio of 1 they vanish and no amount of that tuning can move HENRY.
const WORDMARK_REFERENCE_LENGTH = 6;

function RisingWordmark({ word }) {
  const fit = Math.min(1, WORDMARK_REFERENCE_LENGTH / Math.max(1, word.length));
  return (
    <strong className="replica-footer__wordmark" aria-hidden="true" style={{ "--wordmark-fit": fit }}>
      <span className="replica-footer__wordmark-text" data-wave style={{ "--letters": [...word].length }}>{[...word].map((letter, index) => <span key={index} data-letter={letter} style={{ "--i": index }}>{letter}</span>)}</span>
    </strong>
  );
}

export function SiteFooter({ brand = replicaContent }) {
  return (
    <footer className="replica-footer">
      <div className="replica-end-container replica-footer__shell">
        <div className="replica-footer__grid">
          <p className="replica-footer__statement">{brand.footerStatement.map((line) => <span key={line}>{line}</span>)}</p>
          <nav className="replica-footer__links" aria-label="Footer navigation">
            <h2>Quick links</h2>
            {/* The email column beside this is the contact route, so a Contact link here would repeat it. */}
            <div>{brand.navigation.filter((item) => !/#contact\b|\/contact\/?$/i.test(item.href)).map((item) => <a className="site-quick-link" href={item.href} key={item.label} target={item.target} rel={item.target === "_blank" ? "noopener" : undefined}>{item.label}</a>)}</div>
          </nav>
          <div className="replica-footer__contact"><h2>Email</h2><a href={`mailto:${brand.contact.email}`}>{brand.contact.email}</a></div>
        </div>
        <RisingWordmark word={brand.wordmark} />
      </div>
    </footer>
  );
}

// Where the footer is pinned behind Let's talk with position: sticky. Everywhere else (phones,
// tablets) the same reveal is done by shifting the footer with the scroll, see "Ending: the reveal
// on touch screens" in replica.css. Matches the media query there.
const REVEAL_QUERY = "(min-width: 701px) and (hover: hover) and (pointer: fine)";
// The shifted reveal needs the whole footer to fit the screen, or its top would stay hidden behind
// Let's talk. A phone on its side is too short, so the footer scrolls in plainly there.
const LIFT_QUERY = "(orientation: portrait), (min-height: 700px)";

// Clicking or tapping HENRY plays its exit and then its entrance. This is the scroll-linked rise from
// replica.css (hf-wordmark-letter and its animation-range) with the scroll distance turned into
// time: a letter takes .5 of the reveal and the starts are spread over .34 of it.
const REPLAY = {
  reveal: 1300,
  letter: .5,
  spread: .34,
  easing: "cubic-bezier(.3, .7, .45, 1)",
  pause: 90,
};

function replayLetters(letters) {
  const step = (REPLAY.reveal * REPLAY.spread) / Math.max(1, letters.length - 1);
  const duration = REPLAY.reveal * REPLAY.letter;
  const { easing } = REPLAY;
  const rise = [
    { offset: 0, opacity: 0, translate: "0 112%", easing },
    { offset: .45, opacity: 1, easing },
    { offset: 1, opacity: 1, translate: "0 0" },
  ];
  // Leaving is the same motion backwards, as it is when scrolling up: the last letter goes first.
  const leaving = letters.map((letter, index) => letter.animate(rise, {
    duration, delay: (letters.length - 1 - index) * step, direction: "reverse", fill: "both",
  }));
  const exit = duration + (letters.length - 1) * step + REPLAY.pause;
  const entering = letters.map((letter, index) => letter.animate(rise, {
    duration, delay: exit + index * step, fill: "none",
  }));
  // The held exit must not show through once a letter has landed.
  entering.forEach((animation, index) => { animation.onfinish = () => leaving[index].cancel(); });
  const all = [...leaving, ...entering];
  return {
    finished: Promise.allSettled(entering.map((animation) => animation.finished)),
    cancel: () => all.forEach((animation) => animation.cancel()),
  };
}

// The hover on the footer wordmark. The swell and the light trail the cursor and fade in and out,
// all by easing towards a target each frame, so nothing starts or stops abruptly. The page is
// measured once as the hover begins, and no frames run once it has faded.
const HOVER = {
  follow: 5, // how fast the effect catches up with the cursor, per second
  fadeIn: 3.2,
  fadeOut: 2,
  lift: .075, // height of the swell, in em
  spread: 1.1, // width of the swell, in em squared
  light: .85,
};

function createWordmarkHover(mask, letters) {
  let places = [];
  let size = 1;
  let target = 0;
  let x = 0;
  let strengthTarget = 0;
  let strength = 0;
  let frame = 0;
  let last = 0;

  const clear = () => {
    window.cancelAnimationFrame(frame);
    frame = 0;
    strength = 0;
    mask?.classList.remove("is-lit");
    letters.forEach((letter) => ["transform", "--light-x", "--light"].forEach((name) => letter.style.removeProperty(name)));
  };
  const draw = (now) => {
    const elapsed = Math.min(.05, Math.max(0, now - last) / 1000);
    last = now;
    x += (target - x) * (1 - Math.exp(-elapsed * HOVER.follow));
    strength += (strengthTarget - strength) * (1 - Math.exp(-elapsed * (strengthTarget ? HOVER.fadeIn : HOVER.fadeOut)));
    if (!strengthTarget && strength < .003) { clear(); return; }
    letters.forEach((letter, index) => {
      const { left, centre } = places[index];
      const distance = (centre - x) / size;
      const lift = HOVER.lift * strength * Math.exp((-distance * distance) / HOVER.spread);
      letter.style.transform = `translate3d(0, ${(-lift * size).toFixed(2)}px, 0)`;
      letter.style.setProperty("--light-x", `${(x - left).toFixed(1)}px`);
      letter.style.setProperty("--light", (strength * HOVER.light).toFixed(3));
    });
    frame = window.requestAnimationFrame(draw);
  };
  return {
    moveTo(clientX) {
      target = clientX;
      strengthTarget = 1;
      if (frame || !mask) return;
      size = parseFloat(getComputedStyle(mask).fontSize) || 240;
      places = letters.map((letter) => {
        const box = letter.getBoundingClientRect();
        return { left: box.left, centre: box.left + box.width / 2 };
      });
      x = clientX;
      last = performance.now();
      mask.classList.add("is-lit");
      frame = window.requestAnimationFrame(draw);
    },
    leave() { strengthTarget = 0; },
    stop: clear,
  };
}

// `cover` is the panel that slides up to reveal the footer. It defaults to Henry's
// contact section; StoreCraft passes its own inquiry form instead.
export function EndingSequence({ brand = replicaContent, cover }) {
  const endingRef = useRef(null);

  useEffect(() => {
    const ending = endingRef.current;
    if (!ending) return undefined;
    const wordmark = ending.querySelector(".replica-footer__wordmark-text");
    let floorReached = false;
    let wordmarkMotion = null;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: no-preference)");
    // Where the browser has scroll timelines, the footer and HENRY move with the scroll position
    // itself (see "Ending: motion tied to the scroll" in replica.css) and nothing here animates.
    // Elsewhere the wordmark keeps the timed rise below, played once the page reaches its floor.
    const scrollTimelines = Boolean(window.CSS?.supports?.("animation-timeline: scroll()"));
    const revealQuery = window.matchMedia(REVEAL_QUERY);
    const liftQuery = window.matchMedia(LIFT_QUERY);
    const isScrollLinked = () => ending.classList.contains("is-scroll-linked");
    const applyMode = () => {
      const linked = scrollTimelines && motionQuery.matches && (revealQuery.matches || liftQuery.matches);
      ending.classList.toggle("is-scroll-linked", linked);
      ending.classList.toggle("is-footer-lifted", linked && !revealQuery.matches);
      wordmarkMotion?.kill();
      if (linked || !motionQuery.matches) gsap.set(wordmark, { clearProps: "transform,opacity,visibility" });
      else gsap.set(wordmark, floorReached ? { y: 0, yPercent: 0, autoAlpha: 1 } : { y: 0, yPercent: 112, autoAlpha: 0 });
    };
    applyMode();
    const raiseWordmark = () => {
      wordmarkMotion?.kill();
      // Hops are a fraction of the cap height rather than a pixel count, so the same
      // settle reads at 390px on a wide screen and at 76px on a phone. Read at call
      // time because the font size is a clamp on the viewport.
      const cap = parseFloat(getComputedStyle(wordmark).fontSize) || 240;
      const hop = (fraction) => -Math.max(1, cap * fraction);
      // The rise (yPercent) and the hops (y) are separate properties, so the first
      // hop can start while the wordmark is still travelling up. Without that
      // overlap the eased rise settles to zero velocity and the bounce reads as a
      // second, disconnected animation.
      wordmarkMotion = gsap.timeline()
        .set(wordmark, { y: 0 })
        .to(wordmark, { autoAlpha: 1, duration: .34, ease: "none" }, 0)
        .to(wordmark, { yPercent: 0, duration: 1.12, ease: "power1.out" }, 0)
        .to(wordmark, { y: hop(.024), duration: .34, ease: "sine.out" }, .8)
        .to(wordmark, { y: 0, duration: .32, ease: "sine.in" })
        .to(wordmark, { y: hop(.0105), duration: .25, ease: "sine.out" })
        .to(wordmark, { y: 0, duration: .24, ease: "sine.in" })
        .to(wordmark, { y: hop(.0042), duration: .18, ease: "sine.out" })
        .to(wordmark, { y: 0, duration: .17, ease: "sine.in" });
    };
    const lowerWordmark = () => {
      wordmarkMotion?.kill();
      wordmarkMotion = gsap.timeline()
        .set(wordmark, { y: 0 })
        .to(wordmark, { yPercent: 112, autoAlpha: 0, duration: 1, ease: "power2.in" });
    };
    // Nothing here runs on scroll. The panel reveal is CSS (see "Ending: a native footer reveal"
    // in replica.css), and the wordmark only needs to know when the page reaches its floor,
    // which a marker along the last 32px of the section reports. It rises once the marker is
    // fully on screen and settles back once it has left, and that gap is the hysteresis that
    // keeps a small bounce at the bottom from replaying it.
    const floor = ending.querySelector(".replica-ending__floor");
    const sync = (entry) => {
      if (isScrollLinked() || (revealQuery.matches && !motionQuery.matches)) {
        floorReached = entry.intersectionRatio >= .9;
        return;
      }
      if (!revealQuery.matches) return;
      if (entry.intersectionRatio >= .9 && !floorReached) {
        floorReached = true;
        raiseWordmark();
      } else if (!entry.isIntersecting && floorReached) {
        floorReached = false;
        lowerWordmark();
      }
    };
    let lastEntry = null;
    const floorObserver = window.IntersectionObserver && floor
      ? new window.IntersectionObserver(([entry]) => { lastEntry = entry; sync(entry); }, { threshold: [0, .9, 1] })
      : null;
    if (floorObserver) floorObserver.observe(floor);
    else gsap.set(wordmark, { clearProps: "transform,opacity,visibility" });
    // Touch browsers without scroll timelines show the footer plainly in the page, with no floor to wait for: HENRY rises as it comes into
    // view and then stays, so scrolling back up never leaves an empty band where it was.
    const mask = ending.querySelector(".replica-footer__wordmark");
    const markObserver = window.IntersectionObserver && mask
      ? new window.IntersectionObserver(([entry]) => {
        if (isScrollLinked() || revealQuery.matches || !motionQuery.matches || floorReached || entry.intersectionRatio < .3) return;
        floorReached = true;
        raiseWordmark();
      }, { threshold: [0, .3] })
      : null;
    markObserver?.observe(mask);
    // Under a mouse, HENRY swells gently around the cursor and a warm light follows it.
    const letters = [...ending.querySelectorAll(".replica-footer__wordmark [data-letter]")];
    const hover = createWordmarkHover(mask, letters);
    let replay = null;
    const followCursor = (event) => {
      // Scrolling can move HENRY under a cursor that is still; only a real movement counts.
      if (event.pointerType === "touch" || replay || !motionQuery.matches || !(event.movementX || event.movementY)) return;
      hover.moveTo(event.clientX);
    };
    // A click or a tap plays its exit and entrance, once it has fully arrived, one at a time.
    const replayWordmark = () => {
      if (!motionQuery.matches || !floorReached || replay || wordmarkMotion?.isActive()) return;
      hover.leave();
      if (isScrollLinked()) {
        const run = replayLetters(letters);
        replay = run;
        run.finished.then(() => { if (replay === run) replay = null; });
        return;
      }
      lowerWordmark();
      wordmarkMotion.eventCallback("onComplete", raiseWordmark);
    };
    mask?.addEventListener("pointermove", followCursor, { passive: true });
    mask?.addEventListener("pointerleave", hover.leave);
    mask?.addEventListener("click", replayWordmark);
    const onMotionChange = () => { applyMode(); if (lastEntry) sync(lastEntry); };
    motionQuery.addEventListener?.("change", onMotionChange);
    revealQuery.addEventListener?.("change", onMotionChange);
    liftQuery.addEventListener?.("change", onMotionChange);
    // The reveal pins the footer from the top of the screen, so the stylesheet needs its height.
    // This only runs when the footer itself changes size, never on scroll. Until it has run the
    // section keeps its plain stacked layout (no is-measured class).
    const under = ending.querySelector(".replica-ending__under");
    const footerObserver = window.ResizeObserver && under
      ? new window.ResizeObserver(([entry]) => {
        // Unrounded: the panel is pulled up by exactly this much, and a rounded value would leave
        // a sub-pixel line of footer showing above Let's talk.
        const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height;
        if (!height) return;
        ending.style.setProperty("--footer-h", `${height}px`);
        ending.classList.add("is-measured");
      })
      : null;
    footerObserver?.observe(under);
    return () => {
      footerObserver?.disconnect();
      mask?.removeEventListener("pointermove", followCursor);
      mask?.removeEventListener("pointerleave", hover.leave);
      mask?.removeEventListener("click", replayWordmark);
      hover.stop();
      replay?.cancel();
      ending.classList.remove("is-measured", "is-scroll-linked", "is-footer-lifted");
      floorObserver?.disconnect();
      markObserver?.disconnect();
      motionQuery.removeEventListener?.("change", onMotionChange);
      revealQuery.removeEventListener?.("change", onMotionChange);
      liftQuery.removeEventListener?.("change", onMotionChange);
      wordmarkMotion?.kill();
      gsap.set(wordmark, { clearProps: "transform,opacity,visibility" });
    };
  }, []);

  return (
    <section ref={endingRef} className="replica-ending" id={brand.endingId || "contact"} aria-label="Contact and page footer">
      <div className="replica-ending__sticky">
        <div className="replica-ending__under"><SiteFooter brand={brand} /></div>
        <div className="replica-ending__cover">{cover || <ContactSection sectionId="" />}</div>
      </div>
      <span className="replica-ending__floor" aria-hidden="true" />
    </section>
  );
}
