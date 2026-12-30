import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GuideBooking } from "./GuideBooking.jsx";
import BrandMark from "./BrandMark.jsx";
import { GuideInquiry } from "./GuideInquiry.jsx";
import {
  buildChatFeedbackPayload,
  canRequestChatFeedback,
  createChatFeedbackSession,
  readChatFeedbackSession,
  saveChatFeedbackSession,
  withFeedbackStatus,
} from "./chatFeedback.js";
import { guideBrandForPage } from "./guideBrands.js";
import { caseStudies } from "./data.js";
import { navigateToTarget } from "./sectionNavigation.js";
import { trackChatFeedbackEvent } from "./analytics.js";

// No cloud appears sooner than this after the page has gone still, the first one included.
const INITIAL_PROMPT_DELAY_MS = 3_000;
const FOLLOW_UP_PROMPT_DELAY_MIN_MS = 15_000;
const FOLLOW_UP_PROMPT_DELAY_MAX_MS = 20_000;
const SECTION_PROMPT_SETTLE_MIN_MS = 3_000;
const SECTION_PROMPT_SETTLE_MAX_MS = 5_000;
const PROMPT_VISIBLE_MS = 5_000;
// The cloud is a nudge, not a ticker: a few per page, gone once the reader scrolls on,
// and faded out rather than unmounted so it never blinks off mid-read.
const MAX_PROMPTS_PER_PAGE = 3;
const PROMPT_EXIT_MS = 220;
const PROMPT_SCROLL_DISMISS_PX = 160;
// Desktop: the avatar's corner unfolds into the panel and folds back into it on close.
// These match the morph keyframes in guide.css; the panel unmounts when the close ends.
const PANEL_OPEN_MS = 560;
const PANEL_CLOSE_MS = 320;
// On phones the chat is a bottom sheet that slides, which wants a quicker, lighter motion than
// the desktop panel growing out of the avatar.
const SHEET_OPEN_MS = 560;
const SHEET_CLOSE_MS = 260;
const PHONE_QUERY = "(max-width: 760px)";
const isPhoneNow = () => typeof window !== "undefined" && window.matchMedia(PHONE_QUERY).matches;
const COMMERCE_CONTEXT_PATTERN = /\b(e-?commerce|shopify|online store|store pressure|revenue leak|cart|checkout|returns?|retention|inventory|margin|commerce brief)\b/i;
const COMMERCE_ROUTE_PATTERN = /\/storecraft(?:\/|%20|$)|\/work\/clear-skin(?:\/|$)/i;

function hasCommerceInquiryContext(brand, route, context = "") {
  return brand.alwaysCommerceInquiry
    || COMMERCE_ROUTE_PATTERN.test(route)
    || COMMERCE_CONTEXT_PATTERN.test(context);
}

function icon(name) {
  const paths = {
    send: (
      <>
        <path d="m5 12 14-7-4 14-3.2-6.2L5 12Z" />
        <path d="m11.8 12.8 3.5-3.3" />
      </>
    ),
    expand: (
      <>
        <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
      </>
    ),
    collapse: (
      <>
        <path d="M9 9H4V4M15 9h5V4M9 15H4v5M15 15h5v5" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    clear: (
      <>
        <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13" />
        <path d="M10 11v5M14 11v5" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    thumbUp: (
      <>
        <path d="M7 10v10H4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h3Z" />
        <path d="M7 18h9.2a2 2 0 0 0 1.95-1.56l1.15-5A2 2 0 0 0 17.35 9H13l.7-3.3A2.25 2.25 0 0 0 9.85 3.65L7 7.5V18Z" />
      </>
    ),
    thumbDown: (
      <>
        <path d="M17 14V4h3a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-3Z" />
        <path d="M17 6H7.8a2 2 0 0 0-1.95 1.56l-1.15 5A2 2 0 0 0 6.65 15H11l-.7 3.3a2.25 2.25 0 0 0 3.85 2.05L17 16.5V6Z" />
      </>
    ),
  };

  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

function uid() {
  return globalThis.crypto?.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function randomDelay(minimum, maximum) {
  return Math.round(minimum + (Math.random() * (maximum - minimum)));
}

function createWelcomeMessage(brand, page, section = "") {
  return {
    id: uid(),
    role: "assistant",
    content: brand.welcome,
    suggestions: brand.suggestions(page, section),
    actions: [],
    outcome: "welcome",
  };
}

function readSessionMessages(brand, page) {
  try {
    const stored = JSON.parse(sessionStorage.getItem(brand.storage.history) || "null");
    if (!Array.isArray(stored) || !stored.length) return [createWelcomeMessage(brand, page)];

    const messages = stored.map((message, index) => {
      if (!message || !["assistant", "user"].includes(message.role)) return null;
      if (typeof message.content !== "string" || !message.content.trim()) return null;
      return {
        id: typeof message.id === "string" ? message.id : uid(),
        role: message.role,
        content: message.content,
        suggestions: Array.isArray(message.suggestions)
          ? message.suggestions.filter((item) => typeof item === "string").slice(0, 6)
          : [],
        actions: Array.isArray(message.actions)
          ? message.actions.filter((action) => action && typeof action === "object").slice(0, 6)
          : [],
        sources: Array.isArray(message.sources)
          ? message.sources.filter((item) => typeof item === "string").slice(0, 3)
          : [],
        outcome: ["welcome", "success", "error"].includes(message.outcome)
          ? message.outcome
          : message.role === "assistant" && index === 0 ? "welcome" : "success",
      };
    }).filter(Boolean);

    return messages.length ? messages : [createWelcomeMessage(brand, page)];
  } catch {
    return [createWelcomeMessage(brand, page)];
  }
}

// Case studies an answer can point to, as cards. Matched by the project's title in the
// answer text, so a card appears only for a project the answer actually names.
const PROJECT_INDEX = caseStudies.map((project) => ({
  id: project.id,
  titles: [project.title, project.shortTitle].filter((title) => typeof title === "string" && title.length > 4),
  title: project.title,
  href: project.href,
  cover: typeof project.coverImage === "string" ? project.coverImage : null,
  background: project.coverBackground || "#e7e4da",
  line: project.summary || project.outcome || "",
}));

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function projectsNamedIn(text, limit = 3) {
  const found = [];
  for (const project of PROJECT_INDEX) {
    let at = -1;
    for (const title of project.titles) {
      const match = new RegExp(`\\b${escapeRegExp(title)}\\b`, "i").exec(text);
      if (match && (at < 0 || match.index < at)) at = match.index;
    }
    if (at >= 0) found.push({ ...project, at });
  }
  return found.sort((a, b) => a.at - b.at).slice(0, limit);
}

// Knowledge-base section names, as a visitor would recognise them.
const SOURCE_LABELS = {
  "Built Projects and Public Demos": "Case studies",
  "Technical Skills": "Working stack",
  "Core Identity": "About Henry",
  Positioning: "About Henry",
  "Professional Experience": "Experience",
  "Education and Professional Development": "Education",
  "Availability and Cal.com Booking": "Availability",
  "Project Inquiry Form": "Let’s talk",
  "Business Automation Demonstrations": "Automation demos",
  "E-commerce Offers": "E-commerce work",
  Services: "Capabilities",
  "Engagement Options": "Ways to work together",
  "What StoreCraft Is": "About StoreCraft",
  "Operating Pressures": "Store pressures",
  "The Seven Systems": "The systems",
  "How the Work Runs": "How the work runs",
};

function sourceLabels(headings = []) {
  const labels = headings.map((heading) => SOURCE_LABELS[heading] || heading.replace(/^System:\s*/, ""));
  return [...new Set(labels)];
}

function AnswerExtras({ message, brand }) {
  if (message.role !== "assistant" || message.outcome !== "success") return null;
  const projects = brand.projectCards ? projectsNamedIn(message.content) : [];
  const sources = sourceLabels(message.sources);
  if (!projects.length && !sources.length) return null;
  return (
    <div className="hf-guide-extras">
      {projects.length > 0 && (
        <div className="hf-guide-pcards">
          {projects.map((project) => (
            <a className="hf-guide-pcard" href={project.href} key={project.id}>
              <span className="hf-guide-pcard__thumb" style={{ background: project.background }} aria-hidden="true">
                {project.cover && <img src={project.cover} alt="" loading="lazy" decoding="async" />}
              </span>
              <span className="hf-guide-pcard__text">
                <b>{project.title}</b>
                {project.line && <small>{project.line}</small>}
                <em>Open the case study</em>
              </span>
            </a>
          ))}
        </div>
      )}
      {sources.length > 0 && (
        <p className="hf-guide-sources">
          {sources.map((label) => <span key={label}>From: {label}</span>)}
        </p>
      )}
    </div>
  );
}

function Avatar({ brand, large = false }) {
  return (
    <span className={`hf-guide-avatar${large ? " is-large" : ""}`} aria-hidden="true">
      <span className="hf-guide-avatar__glow" />
      <span className="hf-guide-avatar__figure">
        {brand.avatar
          ? <img src={brand.avatar} alt="" />
          : <span className="hf-guide-avatar__monogram">{brand.markName ? <BrandMark name={brand.markName} /> : brand.monogram}</span>}
      </span>
    </span>
  );
}

function FeedbackPrompt({ feedback, onDismiss, onRate, onCommentChange, onSendNote, onFinish }) {
  const isRating = feedback.stage === "rating";
  const isNote = feedback.stage === "note";

  return (
    <aside className={`hf-guide-feedback is-${feedback.stage}`} aria-label="Chat experience feedback" aria-live="polite">
      <span className="hf-guide-feedback__signal" aria-hidden="true" />
      <button
        className="hf-guide-feedback__close"
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss chat feedback"
      >
        {icon("close")}
      </button>

      {isRating && (
        <>
          <span className="hf-guide-feedback__eyebrow">Quick check · 10 seconds</span>
          <h2>Did this chat help?</h2>
          <p>Your answer helps me make the guide sharper.</p>
          <div className="hf-guide-feedback__ratings" aria-label="Rate this chat">
            <button type="button" disabled={feedback.sending} onClick={() => onRate("positive")}>
              {icon("thumbUp")}
              <span>Yes, it helped</span>
            </button>
            <button type="button" disabled={feedback.sending} onClick={() => onRate("negative")}>
              {icon("thumbDown")}
              <span>Needs work</span>
            </button>
          </div>
          {feedback.sending && <small className="hf-guide-feedback__status">Saving your rating…</small>}
          {feedback.error && <small className="hf-guide-feedback__error" role="alert">{feedback.error}</small>}
        </>
      )}

      {isNote && (
        <>
          <span className="hf-guide-feedback__eyebrow">Rating saved</span>
          <h2>{feedback.rating === "positive" ? "What worked well?" : "What should improve?"}</h2>
          <p>This note is optional. No chat transcript is attached.</p>
          <label className="hf-guide-feedback__note">
            <span>Optional note</span>
            <textarea
              rows="3"
              maxLength="500"
              value={feedback.comment}
              onChange={(event) => onCommentChange(event.target.value)}
              placeholder="A short note…"
              disabled={feedback.sending}
            />
          </label>
          <div className="hf-guide-feedback__note-actions">
            <button type="button" className="is-primary" disabled={!feedback.comment.trim() || feedback.sending} onClick={onSendNote}>
              {feedback.sending ? "Saving…" : "Send note"}
            </button>
            <button type="button" disabled={feedback.sending} onClick={onFinish}>Done</button>
          </div>
          {feedback.error && <small className="hf-guide-feedback__error" role="alert">{feedback.error}</small>}
        </>
      )}

      {feedback.stage === "thanks" && (
        <div className="hf-guide-feedback__thanks">
          <span aria-hidden="true">✓</span>
          <div>
            <strong>Thank you.</strong>
            <small>Your feedback is saved.</small>
          </div>
        </div>
      )}
    </aside>
  );
}

export default function PortfolioGuide({ page }) {
  const isWorkflowDemo = page?.startsWith("demo-");
  const route = `${window.location.pathname}${window.location.hash}`;
  const isCasePage = page?.startsWith("case-") || page?.startsWith("offer-");
  // The brand is fixed for the life of the page: every visitor-facing string, the
  // session keys, and the `brand` sent to /api/chat all come from this one record.
  const brand = useMemo(() => guideBrandForPage(page || ""), [page]);
  const [open, setOpen] = useState(false);
  const [panelPhase, setPanelPhase] = useState("idle");
  const [maximized, setMaximized] = useState(false);
  const [activeSection, setActiveSection] = useState("");
  const [atFloor, setAtFloor] = useState(false);
  const [prompt, setPrompt] = useState(null);
  const [promptLeaving, setPromptLeaving] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeCard, setActiveCard] = useState(null);
  const [mobileCase, setMobileCase] = useState(false);
  const [phone, setPhone] = useState(isPhoneNow);
  const [messages, setMessages] = useState(() => readSessionMessages(brand, route));
  const [feedbackSession, setFeedbackSession] = useState(() => readChatFeedbackSession(sessionStorage));
  const [feedback, setFeedback] = useState(null);
  const promptContextKey = `${route}:${activeSection || "hero"}`;
  // What the visitor is looking at, offered as a one-tap question: the case study on a case
  // page, otherwise the home section in view.
  const pageContext = useMemo(() => {
    if (isCasePage) {
      const id = window.location.pathname.match(/\/v2\/work\/([^/]+)/)?.[1];
      const project = caseStudies.find((item) => item.id === id);
      return project ? { lead: "You’re reading", label: project.title, question: `Give me the short version of ${project.title}.` } : null;
    }
    const label = brand.sectionLabels?.[activeSection];
    return label ? { lead: "You’re on", label, question: `Tell me about the ${label} section.` } : null;
  }, [isCasePage, brand, activeSection]);
  const inputRef = useRef(null);
  const scrollRef = useRef(null);
  const launcherRef = useRef(null);
  const shellRef = useRef(null);
  const lookFrameRef = useRef(0);
  const transitionTimerRef = useRef(0);
  const requestAbortRef = useRef(null);
  const feedbackTriggerRef = useRef("chat_close");
  const promptIndexRef = useRef(
    Number.parseInt(sessionStorage.getItem(brand.storage.promptCount) || "0", 10) || 0,
  );
  const lastPromptContextRef = useRef(
    sessionStorage.getItem(brand.storage.promptContext) || "",
  );
  const observedPromptContextRef = useRef(promptContextKey);
  const hasShownPromptOnPageRef = useRef(false);
  const promptsShownOnPageRef = useRef(0);

  useEffect(() => {
    const query = window.matchMedia(PHONE_QUERY);
    const sync = () => setPhone(query.matches);
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isCasePage) return undefined;
    const query = window.matchMedia("(max-width: 760px)");
    const sync = () => setMobileCase(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [isCasePage]);

  const syncHeadOrigin = useCallback(() => {
    const launcher = launcherRef.current;
    const shell = shellRef.current;
    if (!launcher || !shell) return;

    const launcherRect = launcher.getBoundingClientRect();
    const headX = launcherRect.left + (launcherRect.width * .5);
    const headY = launcherRect.top + (launcherRect.height * .24);
    shell.style.setProperty("--hf-head-origin-x", `${(headX - shell.offsetLeft).toFixed(2)}px`);
    shell.style.setProperty("--hf-head-origin-y", `${(headY - shell.offsetTop).toFixed(2)}px`);
  }, []);

  const openChat = useCallback(() => {
    window.clearTimeout(transitionTimerRef.current);
    if (feedback) {
      if (feedbackSession.status === "unrated") {
        setFeedbackSession((current) => withFeedbackStatus(current, "dismissed"));
      }
      setFeedback(null);
    }
    setPrompt(null);
    setPanelPhase("opening");
    setOpen(true);
    transitionTimerRef.current = window.setTimeout(() => {
      setPanelPhase("idle");
    }, isPhoneNow() ? SHEET_OPEN_MS : PANEL_OPEN_MS);
  }, [feedback, feedbackSession.status]);

  const closeChat = useCallback((afterClose, { offerFeedback = true } = {}) => {
    if (!open) {
      if (typeof afterClose === "function") afterClose();
      return;
    }
    if (panelPhase === "closing") return;

    window.clearTimeout(transitionTimerRef.current);
    setPanelPhase("closing");
    transitionTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      setPanelPhase("idle");
      if (offerFeedback && canRequestChatFeedback(messages, feedbackSession, { busy, activeCard: Boolean(activeCard) })) {
        setPrompt(null);
        setFeedback({
          stage: "rating",
          rating: null,
          comment: "",
          trigger: feedbackTriggerRef.current,
          sending: false,
          error: "",
        });
      }
      if (typeof afterClose === "function") afterClose();
    }, isPhoneNow() ? SHEET_CLOSE_MS : PANEL_CLOSE_MS);
  }, [open, panelPhase, messages, feedbackSession, busy, activeCard]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    syncHeadOrigin();
    window.addEventListener("resize", syncHeadOrigin, { passive: true });
    return () => window.removeEventListener("resize", syncHeadOrigin);
  }, [open, panelPhase, maximized, syncHeadOrigin]);

  const suggestions = useMemo(
    () => brand.suggestions(route, activeSection),
    [brand, route, activeSection],
  );
  const contextualPrompts = useMemo(
    () => brand.prompts(route, activeSection),
    [brand, route, activeSection],
  );
  const contextualPromptsRef = useRef(contextualPrompts);

  useEffect(() => {
    contextualPromptsRef.current = contextualPrompts;
  }, [contextualPrompts]);

  useEffect(() => {
    if (observedPromptContextRef.current === promptContextKey) return;
    observedPromptContextRef.current = promptContextKey;
    if (!open) setPrompt(null);
  }, [open, promptContextKey]);

  useEffect(() => {
    try {
      sessionStorage.setItem(brand.storage.history, JSON.stringify(messages));
    } catch {
      // The assistant remains usable when session storage is unavailable.
    }
  }, [brand, messages]);

  useEffect(() => {
    saveChatFeedbackSession(sessionStorage, feedbackSession);
  }, [feedbackSession]);

  useEffect(() => {
    if (!feedback || feedback.sending) return undefined;
    if (feedback.stage !== "rating" && feedback.stage !== "thanks") return undefined;
    const delay = feedback.stage === "rating" ? 8_000 : 2_400;
    const timer = window.setTimeout(() => {
      if (feedback.stage === "rating" && feedbackSession.status === "unrated") {
        setFeedbackSession((current) => withFeedbackStatus(current, "dismissed"));
      }
      setFeedback(null);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [feedback, feedbackSession.status]);

  useEffect(() => () => {
    window.clearTimeout(transitionTimerRef.current);
    requestAbortRef.current?.abort();
  }, []);

  useEffect(() => {
    const selector = brand.sectionIds.map((id) => `#${id}`).join(", ");

    const isHomeHero = () => (
      ["/", "/v2/"].includes(window.location.pathname)
      && window.scrollY < Math.min(320, window.innerHeight * .4)
    );

    // Reads the scroll position only once the scroll pauses: reading it on every event forces
    // an extra layout pass per frame.
    let heroTimer = 0;
    const keepHeroContextAccurate = () => {
      window.clearTimeout(heroTimer);
      heroTimer = window.setTimeout(() => { if (isHomeHero()) setActiveSection(""); }, 100);
    };

    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible?.target?.id) {
        setActiveSection(isHomeHero() ? "" : visible.target.id);
      }
    }, { rootMargin: "-25% 0px -55%", threshold: [0.05, 0.25, 0.5] });

    // Page bodies are lazy-loaded, so the sections may not exist yet when the guide mounts.
    // Watch for them and start observing each one as it appears.
    const observed = new Set();
    let pending = 0;
    const mutations = new MutationObserver(() => {
      if (pending) return;
      pending = window.setTimeout(() => { pending = 0; watchSections(); }, 300);
    });
    function watchSections() {
      document.querySelectorAll(selector).forEach((target) => {
        if (observed.has(target)) return;
        observed.add(target);
        observer.observe(target);
      });
      if (observed.size >= brand.sectionIds.length) mutations.disconnect();
    }
    mutations.observe(document.body, { childList: true, subtree: true });
    watchSections();
    // The hero check only matters on the home page, so other pages skip the scroll listener.
    const onHome = ["/", "/v2/"].includes(window.location.pathname);
    if (onHome) window.addEventListener("scroll", keepHeroContextAccurate, { passive: true });
    keepHeroContextAccurate();
    return () => {
      observer.disconnect();
      mutations.disconnect();
      window.clearTimeout(pending);
      window.clearTimeout(heroTimer);
      window.removeEventListener("scroll", keepHeroContextAccurate);
    };
  }, [brand, page]);

  // The footer wordmark spans the full page width and is seated on the floor, so the launcher's
  // resting corner lands on its last letters. No selector can express "scrolled to the bottom",
  // hence the observer; the wordmark is only ever visible at the floor, so this is the only place
  // the launcher is in the way.
  //
  // This used to lift the launcher by the wordmark's own height, which worked while the mobile
  // footer sat in a fixed-height panel with ~100px of dead air above the letters. That panel is
  // now sized to its content and the air is 40px, so a 98px lift overshoots into the footer's
  // own /Contact heading. Fade the launcher out at the floor instead of trying to find a gap:
  // the footer's links are the same links the guide would hand out, so nothing is lost, and a
  // height-independent rule cannot be broken by the next footer change.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setAtFloor(entry.isIntersecting);
    });
    // Page bodies are lazy-loaded, so the footer can arrive after the guide. Wait for it.
    const watch = () => {
      const mask = document.querySelector(".replica-footer__wordmark");
      if (mask) observer.observe(mask);
      return Boolean(mask);
    };
    const arrival = new MutationObserver(() => { if (watch()) arrival.disconnect(); });
    if (!watch()) arrival.observe(document.body, { childList: true, subtree: true });
    return () => {
      arrival.disconnect();
      observer.disconnect();
      setAtFloor(false);
    };
  }, [page]);

  useEffect(() => {
    if (
      open
      || mobileCase
      || isWorkflowDemo
      || document.visibilityState === "hidden"
      || sessionStorage.getItem(brand.storage.promptMuted) === "1"
      || prompt
      || feedback
      || promptsShownOnPageRef.current >= MAX_PROMPTS_PER_PAGE
    ) return undefined;

    const isFirstPromptOnPage = !hasShownPromptOnPageRef.current;
    const isNewContext = (
      lastPromptContextRef.current
      && lastPromptContextRef.current !== promptContextKey
    );
    // The visitor is reading, so every cloud waits until they have stopped scrolling for at
    // least the settle time, whichever cloud it is and wherever they are on the page.
    const baseDelay = isNewContext
      ? randomDelay(SECTION_PROMPT_SETTLE_MIN_MS, SECTION_PROMPT_SETTLE_MAX_MS)
      : isFirstPromptOnPage
        ? INITIAL_PROMPT_DELAY_MS
        : randomDelay(FOLLOW_UP_PROMPT_DELAY_MIN_MS, FOLLOW_UP_PROMPT_DELAY_MAX_MS);
    const delay = Math.max(baseDelay, SECTION_PROMPT_SETTLE_MIN_MS);

    let showTimer = 0;
    const showPrompt = () => {
      const currentPrompts = contextualPromptsRef.current;
      if (!currentPrompts.length) return;
      const nextPrompt = currentPrompts[promptIndexRef.current % currentPrompts.length];
      promptIndexRef.current += 1;
      lastPromptContextRef.current = promptContextKey;
      hasShownPromptOnPageRef.current = true;
      promptsShownOnPageRef.current += 1;
      sessionStorage.setItem(brand.storage.promptCount, String(promptIndexRef.current));
      sessionStorage.setItem(brand.storage.promptContext, promptContextKey);
      setPrompt(nextPrompt);
    };
    const arm = () => {
      window.clearTimeout(showTimer);
      showTimer = window.setTimeout(showPrompt, delay);
    };
    arm();
    // Any scroll restarts the wait, so the count starts once the page is still.
    window.addEventListener("scroll", arm, { passive: true });

    return () => {
      window.clearTimeout(showTimer);
      window.removeEventListener("scroll", arm);
    };
  }, [activeSection, brand, mobileCase, isWorkflowDemo, open, prompt, promptContextKey, feedback]);

  useEffect(() => {
    if (!prompt) return undefined;
    let exitTimer = 0;
    const startY = window.scrollY;
    const retire = () => {
      if (exitTimer) return;
      setPromptLeaving(true);
      exitTimer = window.setTimeout(() => {
        setPrompt(null);
        setPromptLeaving(false);
      }, PROMPT_EXIT_MS);
    };
    const onScroll = () => {
      if (Math.abs(window.scrollY - startY) > PROMPT_SCROLL_DISMISS_PX) retire();
    };
    const hideTimer = window.setTimeout(retire, PROMPT_VISIBLE_MS);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(exitTimer);
      window.removeEventListener("scroll", onScroll);
      setPromptLeaving(false);
    };
  }, [prompt]);

  useEffect(() => {
    if (open) return undefined;

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!finePointer.matches || reducedMotion.matches) return undefined;

    const resetLook = () => {
      const launcher = launcherRef.current;
      if (!launcher) return;
      launcher.style.setProperty("--hf-look-x-shift", "0px");
      launcher.style.setProperty("--hf-look-y-shift", "0px");
      launcher.style.setProperty("--hf-look-x-rotate", "0deg");
      launcher.style.setProperty("--hf-look-y-rotate", "0deg");
    };

    const followPointer = (event) => {
      if (lookFrameRef.current) window.cancelAnimationFrame(lookFrameRef.current);
      lookFrameRef.current = window.requestAnimationFrame(() => {
        const launcher = launcherRef.current;
        if (!launcher) return;
        const rect = launcher.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height * .38;
        const x = Math.max(-1, Math.min(1, (event.clientX - centerX) / 420));
        const y = Math.max(-1, Math.min(1, (event.clientY - centerY) / 300));

        launcher.style.setProperty("--hf-look-x-shift", `${(x * 5).toFixed(2)}px`);
        launcher.style.setProperty("--hf-look-y-shift", `${(y * 3).toFixed(2)}px`);
        launcher.style.setProperty("--hf-look-x-rotate", `${(x * 9).toFixed(2)}deg`);
        launcher.style.setProperty("--hf-look-y-rotate", `${(-y * 6).toFixed(2)}deg`);
      });
    };

    window.addEventListener("pointermove", followPointer, { passive: true });
    window.addEventListener("blur", resetLook);
    document.addEventListener("mouseleave", resetLook);
    return () => {
      window.removeEventListener("pointermove", followPointer);
      window.removeEventListener("blur", resetLook);
      document.removeEventListener("mouseleave", resetLook);
      if (lookFrameRef.current) window.cancelAnimationFrame(lookFrameRef.current);
    };
  }, [open]);

  useEffect(() => {
    // On a phone, focusing the input on open would throw the keyboard over half the sheet before
    // the visitor has read anything, so the input waits for a tap there.
    if (open && !activeCard && !isPhoneNow()) window.setTimeout(() => inputRef.current?.focus(), 180);
    if (!open) {
      setMaximized(false);
      setActiveCard(null);
    }
  }, [open, activeCard]);

  useEffect(() => {
    document.body.classList.toggle("hf-guide-max-open", open && maximized);
    return () => document.body.classList.remove("hf-guide-max-open");
  }, [open, maximized]);

  // Phone sheet: hold the page still behind it, and keep the sheet sitting on top of the
  // on-screen keyboard. The visual viewport is the part of the page the keyboard leaves visible;
  // the sheet takes its height and lifts by the keyboard's height so the composer stays in view.
  useEffect(() => {
    if (!open || !phone) return undefined;
    const root = document.documentElement;
    root.classList.add("hf-guide-sheet-open");
    const viewport = window.visualViewport;
    const sync = () => {
      const shell = shellRef.current;
      if (!shell || !viewport) return;
      const keyboard = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      shell.style.setProperty("--hf-vvh", `${Math.round(viewport.height)}px`);
      shell.style.setProperty("--hf-kb", `${Math.round(keyboard)}px`);
    };
    sync();
    viewport?.addEventListener("resize", sync);
    viewport?.addEventListener("scroll", sync);
    return () => {
      root.classList.remove("hf-guide-sheet-open");
      viewport?.removeEventListener("resize", sync);
      viewport?.removeEventListener("scroll", sync);
    };
  }, [open, phone]);

  // Swipe the sheet down by its header to close it, like a native sheet.
  const dragRef = useRef(null);
  const onSheetPointerDown = (event) => {
    if (!phone || panelPhase !== "idle" || event.target.closest("button")) return;
    const shell = shellRef.current;
    if (!shell) return;
    dragRef.current = { startY: event.clientY, lastY: event.clientY, lastT: event.timeStamp, velocity: 0, offset: 0 };
    shell.classList.add("is-dragging");
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onSheetPointerMove = (event) => {
    const drag = dragRef.current;
    const shell = shellRef.current;
    if (!drag || !shell) return;
    const dt = Math.max(1, event.timeStamp - drag.lastT);
    drag.velocity = (event.clientY - drag.lastY) / dt;
    drag.lastY = event.clientY;
    drag.lastT = event.timeStamp;
    const raw = event.clientY - drag.startY;
    // Pulling up gives a little resistance instead of nothing, so the sheet still feels alive.
    drag.offset = raw > 0 ? raw : raw * .18;
    shell.style.transform = `translate3d(0, ${drag.offset.toFixed(1)}px, 0)`;
  };
  const onSheetPointerUp = () => {
    const drag = dragRef.current;
    const shell = shellRef.current;
    dragRef.current = null;
    if (!drag || !shell) return;
    shell.classList.remove("is-dragging");
    const fling = drag.offset > 110 || (drag.offset > 24 && drag.velocity > .55);
    if (fling) {
      shell.classList.add("is-flung");
      shell.style.transform = "translate3d(0, 100%, 0)";
      closeChat();
      return;
    }
    shell.style.transform = "";
  };

  useEffect(() => {
    if (activeCard) return;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, busy, activeCard]);

  useEffect(() => {
    const close = (event) => {
      if (event.key !== "Escape" || !open) return;
      if (activeCard) setActiveCard(null);
      else if (maximized) setMaximized(false);
      else closeChat();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, maximized, activeCard, closeChat]);

  useEffect(() => {
    if (!open || panelPhase !== "idle") return undefined;

    const closeOnOutsidePointer = (event) => {
      if (shellRef.current?.contains(event.target)) return;
      closeChat();
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [open, panelPhase, closeChat]);

  const send = async (text) => {
    const content = (text || draft).trim();
    if (!content || busy) return;

    const userMessage = {
      id: uid(),
      role: "user",
      content,
      suggestions: [],
      actions: [],
    };
    const history = messages.map((message) => ({
      role: message.role,
      content: message.content,
    }));

    setMessages((current) => [...current, userMessage]);
    setDraft("");
    setActiveCard(null);
    setBusy(true);
    const requestController = new AbortController();
    requestAbortRef.current = requestController;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: requestController.signal,
        body: JSON.stringify({
          message: content,
          history,
          page: `${window.location.pathname}${window.location.hash}`,
          brand: brand.id,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "I couldn’t answer that just now.");

      setMessages((current) => [...current, {
        id: uid(),
        role: "assistant",
        content: payload.message,
        suggestions: payload.suggestions || [],
        actions: payload.actions || [],
        sources: Array.isArray(payload.sources) ? payload.sources : [],
        outcome: "success",
      }]);
    } catch (error) {
      if (error.name === "AbortError") return;
      setMessages((current) => [...current, {
        id: uid(),
        role: "assistant",
        content: error.message,
        suggestions,
        actions: [brand.errorAction],
        outcome: "error",
      }]);
    } finally {
      if (requestAbortRef.current === requestController) {
        requestAbortRef.current = null;
        setBusy(false);
      }
    }
  };

  const dismissFeedback = () => {
    if (feedbackSession.status === "unrated") {
      setFeedbackSession((current) => withFeedbackStatus(current, "dismissed"));
    }
    setFeedback(null);
  };

  const saveFeedback = async ({ rating, comment = "" }) => {
    const payload = buildChatFeedbackPayload({
      messages,
      session: feedbackSession,
      rating,
      comment,
      page: `${window.location.pathname}${window.location.hash}`,
      trigger: feedback?.trigger || "chat_close",
    });
    const response = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Your feedback could not be saved. Please try again.");
    // Mirrors the stored row: counts and IDs only, never chat transcript contents.
    trackChatFeedbackEvent(comment.trim() ? "note" : "rating", {
      rating: payload.rating,
      trigger: payload.trigger,
      brand: brand.id,
      conversation_id: payload.conversation_id,
      user_message_count: payload.user_message_count,
      assistant_message_count: payload.assistant_message_count,
    });
  };

  const submitFeedbackRating = async (rating) => {
    if (!feedback || feedback.sending) return;
    setFeedback((current) => ({ ...current, rating, sending: true, error: "" }));
    try {
      await saveFeedback({ rating });
      setFeedbackSession((current) => withFeedbackStatus(current, "rated"));
      setFeedback((current) => ({ ...current, stage: "note", rating, sending: false, error: "" }));
    } catch (error) {
      setFeedback((current) => ({ ...current, sending: false, error: error.message }));
    }
  };

  const submitFeedbackNote = async () => {
    if (!feedback?.comment.trim() || feedback.sending) return;
    setFeedback((current) => ({ ...current, sending: true, error: "" }));
    try {
      await saveFeedback({ rating: feedback.rating, comment: feedback.comment });
      setFeedback((current) => ({ ...current, stage: "thanks", sending: false, error: "" }));
    } catch (error) {
      setFeedback((current) => ({ ...current, sending: false, error: error.message }));
    }
  };

  const finishFeedback = () => {
    setFeedback((current) => ({ ...current, stage: "thanks", sending: false, error: "" }));
  };

  const clearChatHistory = () => {
    requestAbortRef.current?.abort();
    requestAbortRef.current = null;
    setBusy(false);
    setDraft("");
    setActiveCard(null);
    try {
      sessionStorage.removeItem(brand.storage.history);
    } catch {
      // State still clears when session storage is unavailable.
    }
    setFeedback(null);
    setFeedbackSession(createChatFeedbackSession());
    feedbackTriggerRef.current = "chat_close";
    setMessages([createWelcomeMessage(brand, route, activeSection)]);
  };

  const runAction = (action) => {
    if (action.type === "navigate" || action.type === "show_projects") {
      closeChat(() => navigateToTarget(action.target), { offerFeedback: false });
      return;
    }
    if (action.type === "show_booking") {
      setActiveCard({ type: "booking", slug: action.eventTypeSlug || null });
      return;
    }
    if (action.type === "show_inquiry") {
      const recentUserContext = messages
        .filter((message) => message.role === "user")
        .slice(-3)
        .map((message) => message.content)
        .join(" / ");
      setActiveCard({
        type: "inquiry",
        service: action.service || null,
        commerce: hasCommerceInquiryContext(
          brand,
          route,
          `${action.service || ""} ${recentUserContext}`,
        ),
      });
    }
  };

  const askPrompt = (item) => {
    setPrompt(null);
    openChat();
    if (item.query) window.setTimeout(() => send(item.query), 0);
  };

  const mutePrompts = () => {
    setPrompt(null);
    sessionStorage.setItem(brand.storage.promptMuted, "1");
  };

  const conversationContext = messages
    .filter((message) => message.role === "user")
    .slice(-3)
    .map((message) => message.content)
    .join(" / ");
  const lastAssistantId = [...messages]
    .reverse()
    .find((message) => message.role === "assistant")?.id;

  return createPortal(
    <div className={`hf-guide${brand.className ? ` ${brand.className}` : ""}${open ? " is-open" : ""}${prompt ? " has-prompt" : ""}${feedback ? " has-feedback" : ""}${maximized ? " is-maximized" : ""}${panelPhase === "opening" ? " is-opening" : ""}${panelPhase === "closing" ? " is-closing" : ""}${mobileCase ? " is-mobile-case" : ""}${atFloor && !open ? " is-at-floor" : ""}`}>
      {!open && feedback && (
        <FeedbackPrompt
          feedback={feedback}
          onDismiss={dismissFeedback}
          onRate={submitFeedbackRating}
          onCommentChange={(comment) => setFeedback((current) => ({ ...current, comment, error: "" }))}
          onSendNote={submitFeedbackNote}
          onFinish={finishFeedback}
        />
      )}

      {!open && !feedback && prompt && (
        <div className={`hf-guide-prompt${promptLeaving ? " is-leaving" : ""}`} role="status">
          <span className="hf-guide-prompt__cloud" aria-hidden="true">
            {Array.from({ length: 8 }, (_, index) => (
              <i key={index} />
            ))}
          </span>
          <button
            className="hf-guide-prompt__question"
            type="button"
            onClick={() => askPrompt(prompt)}
          >
            <span>{prompt.label}</span>
          </button>
          <button
            className="hf-guide-prompt__dismiss"
            type="button"
            onClick={mutePrompts}
            aria-label="Stop showing chat suggestions"
          >
            {icon("close")}
          </button>
          <span className="hf-guide-prompt__trail" aria-hidden="true">
            <i />
            <i />
          </span>
        </div>
      )}

      {(!open || panelPhase === "opening" || panelPhase === "closing") && (
        <button
          className="hf-guide-launcher"
          ref={launcherRef}
          type="button"
          aria-label={brand.launcherLabel}
          aria-expanded={open}
          aria-hidden={open ? "true" : undefined}
          disabled={open}
          onClick={openChat}
        >
          <Avatar brand={brand} large />
          <span className="hf-guide-launcher__status" aria-hidden="true" />
        </button>
      )}

      {open && phone && <div className="hf-guide-scrim" aria-hidden="true" />}

      {open && (
        <section
          className="hf-guide-shell"
          ref={shellRef}
          role="dialog"
          aria-modal={maximized ? "true" : undefined}
          aria-label={brand.dialogLabel}
          aria-hidden={panelPhase === "closing" ? "true" : undefined}
        >
          <div className="hf-guide-panel">
            <header
              className="hf-guide-header"
              onPointerDown={onSheetPointerDown}
              onPointerMove={onSheetPointerMove}
              onPointerUp={onSheetPointerUp}
              onPointerCancel={onSheetPointerUp}
            >
              <div className="hf-guide-header__identity">
                <Avatar brand={brand} />
                <span>
                  <strong>{brand.panelName}</strong>
                  <small><i /> {brand.panelRole}</small>
                </span>
              </div>
              <div className="hf-guide-header__actions">
                <button
                  type="button"
                  onClick={clearChatHistory}
                  aria-label="Start a new chat"
                  title="Start a new chat"
                >
                  {icon("plus")}
                </button>
                <button
                  type="button"
                  className="hf-guide-header__expand"
                  onClick={() => setMaximized((value) => !value)}
                  aria-label={maximized ? "Return to compact chat" : "Open full screen"}
                  title={maximized ? "Return to compact chat" : "Open full screen"}
                >
                  {icon(maximized ? "collapse" : "expand")}
                </button>
                <button
                  type="button"
                  onClick={() => closeChat()}
                  aria-label="Close chat"
                  title="Close chat"
                >
                  {icon("close")}
                </button>
              </div>
            </header>

            {activeCard ? (
              <div className="hf-guide-action-view">
                {activeCard.type === "booking" && (
                  <GuideBooking
                    onClose={() => setActiveCard(null)}
                    onBooked={(booking) => {
                      setMessages((current) => [...current, {
                        id: uid(),
                        role: "assistant",
                        content: `Your ${booking.title || "meeting"} is confirmed. Cal.com sent the details to your email.`,
                        suggestions: brand.bookingSuggestions,
                        actions: [],
                        outcome: "success",
                      }]);
                      feedbackTriggerRef.current = "booking_complete";
                      setActiveCard(null);
                    }}
                  />
                )}
                {activeCard.type === "inquiry" && (
                  <GuideInquiry
                    initialService={activeCard.service}
                    conversationContext={conversationContext}
                    commerceContext={activeCard.commerce}
                    onClose={() => setActiveCard(null)}
                    onSubmitted={() => {
                      setMessages((current) => [...current, {
                        id: uid(),
                        role: "assistant",
                        content: activeCard.commerce
                          ? brand.inquirySuccess.commerce
                          : brand.inquirySuccess.project,
                        suggestions: brand.inquirySuggestions,
                        actions: [],
                        outcome: "success",
                      }]);
                      feedbackTriggerRef.current = "inquiry_complete";
                      setActiveCard(null);
                    }}
                  />
                )}
              </div>
            ) : (
              <>
                {pageContext && (
                  <div className="hf-guide-context">
                    <span>{pageContext.lead} <b>{pageContext.label}</b></span>
                    <button type="button" onClick={() => send(pageContext.question)} disabled={busy}>Ask about this</button>
                  </div>
                )}
                <div className="hf-guide-messages" ref={scrollRef} aria-live="polite">
                  {messages.map((message, messageIndex) => (
                    <article
                      className={`hf-guide-message is-${message.role}`}
                      key={message.id}
                      aria-label={message.role === "assistant" ? brand.panelName : "You"}
                    >
                      <div className="hf-guide-message__content">
                        {message.content
                          .split("\n")
                          .filter(Boolean)
                          .map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                      </div>

                      <AnswerExtras message={message} brand={brand} />

                      {message.actions?.length > 0 && (
                        <div className="hf-guide-message__actions">
                          {message.actions.map((action, index) => (
                            <button
                              type="button"
                              onClick={() => runAction(action)}
                              key={`${action.type}-${action.label}-${index}`}
                            >
                              <span>{action.label}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {message.role === "assistant"
                        && message.id === lastAssistantId
                        && message.suggestions?.length > 0 && (
                        <div
                          className={`hf-guide-suggestions${messageIndex === 0 ? " is-starter" : ""}`}
                          aria-label="Suggested questions"
                        >
                          {/* The opening offers up to four starting points as tiles; later answers
                              offer two follow-ups as pills. Nothing scrolls sideways or gets cut. */}
                          {message.suggestions.slice(0, messageIndex === 0 ? 4 : 2).map((item) => (
                            <button type="button" onClick={() => send(item)} key={item}>
                              <span>{item}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}

                  {busy && (
                    <div className="hf-guide-thinking" role="status">
                      <span><i /><i /><i /></span>
                      <small>Thinking…</small>
                    </div>
                  )}
                </div>

                <form
                  className="hf-guide-composer"
                  onSubmit={(event) => {
                    event.preventDefault();
                    send();
                  }}
                >
                  <label htmlFor="hf-guide-input">{brand.composerLabel}</label>
                  <div>
                    <textarea
                      id="hf-guide-input"
                      ref={inputRef}
                      rows="1"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value.slice(0, 1_200))}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault();
                          send();
                        }
                      }}
                      placeholder={brand.placeholder}
                      disabled={busy}
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim() || busy}
                      aria-label="Send message"
                    >
                      {icon("send")}
                    </button>
                  </div>
                  <div className="hf-guide-composer__note">
                    <span>Can make mistakes. Check the case studies.</span>
                    <button type="button" onClick={() => setActiveCard({ type: "inquiry" })}>Message Henry directly</button>
                  </div>
                </form>
              </>
            )}
          </div>
        </section>
      )}
    </div>,
    document.body,
  );
}
