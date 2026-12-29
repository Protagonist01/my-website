import React, { useEffect, useRef, useState } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";
// Starting a video (fetch, decoder, first frame) is the costly moment, and it used to land in
// the middle of a scroll. Covers wait until the page has been still for this long instead.
const SETTLE_MS = 160;
// Smooth scrolling creeps over its last few pixels for about 0.4 s after the page looks still, so
// movement slower than this (pixels per millisecond) already counts as still.
const CREEP_SPEED = .15;

let lastScroll = -Infinity;
let lastEvent = 0;
let lastY = 0;
let listening = false;
function trackScroll() {
  if (listening) return;
  listening = true;
  lastY = window.scrollY;
  window.addEventListener("scroll", () => {
    const now = performance.now();
    const y = window.scrollY;
    // A pause before this event would make a fresh, fast movement look slow, so the gap is capped.
    if (Math.abs(y - lastY) / Math.min(50, Math.max(1, now - lastEvent)) > CREEP_SPEED) lastScroll = now;
    lastEvent = now;
    lastY = y;
  }, { passive: true });
}

// Clips are downloaded whole before they play, ahead of time where possible: a cover's own as it
// comes near, and the next two in a stack, one at a time and at low priority. This is network
// only; nothing decodes until the cover settles. A dropped or stalled connection is retried, so a
// bad moment on the network delays a clip instead of leaving it as a still.
const WARM_AHEAD = 2;
const STALL_MS = 8000;
const TRIES = 6;
const ready = new Map(); // src -> address of the downloaded copy
const loading = new Map(); // src -> promise of that address, or null if it could not be fetched
let queue = [];
let warming = false;

async function download(src, priority) {
  const controller = new AbortController();
  let timer = 0;
  // Counts from the last data received, so a slow download is left alone and a dead one is not.
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => controller.abort(), STALL_MS); };
  try {
    alive();
    const response = await fetch(src, { priority, signal: controller.signal });
    if (!response.ok) throw Object.assign(new Error(String(response.status)), { missing: response.status < 500 });
    const parts = [];
    const reader = response.body.getReader();
    for (let part = await reader.read(); !part.done; part = await reader.read()) { alive(); parts.push(part.value); }
    return URL.createObjectURL(new Blob(parts, { type: "video/mp4" }));
  } finally {
    clearTimeout(timer);
  }
}

// Waits before another try, but not past the moment the connection returns.
const pause = (ms) => new Promise((resolve) => {
  const done = () => { clearTimeout(timer); window.removeEventListener("online", done); resolve(); };
  const timer = setTimeout(done, ms);
  window.addEventListener("online", done);
});

function load(src, priority = "auto") {
  if (ready.has(src)) return Promise.resolve(ready.get(src));
  if (loading.has(src)) return loading.get(src);
  const attempt = async () => {
    for (let tries = 1; tries <= TRIES; tries++) {
      try {
        const url = await download(src, priority);
        ready.set(src, url);
        return url;
      } catch (error) {
        if (error.missing || tries === TRIES) return null;
        await pause(Math.min(1000 * 2 ** (tries - 1), 10000));
      }
    }
    return null;
  };
  // Forgotten once finished, so a clip that failed is tried afresh the next time it is wanted.
  const promise = attempt().finally(() => loading.delete(src));
  loading.set(src, promise);
  return promise;
}

// The most recent request goes first, so a fast scroll does not leave the covers in view waiting
// behind ones long gone.
function warm(sources) {
  if (navigator.connection?.saveData) return;
  const fresh = sources.filter((src) => src && !ready.has(src) && !loading.has(src));
  queue = [...fresh, ...queue.filter((src) => !fresh.includes(src))];
  pump();
}

function pump() {
  if (warming || !queue.length) return;
  warming = true;
  load(queue.shift(), "low").finally(() => { warming = false; pump(); });
}

// A silent, looping project cover. What sits in the page is the still picture, which is also
// the loop's first frame. The video is only added on top once the cover is on screen and the
// page has stopped moving, and it is removed again after the cover leaves, so at most one video
// is decoding however many covers a page has. Visitors who ask for less motion get the still.
// Most loops open by holding the still for half a second or more, which reads as a late start.
// `start` (seconds, coverStart in data.js) is where movement begins; the first play opens there
// and later loops run whole.
export default function CoverVideo({ src, start = 0, poster, label = "", className = "", style, loading: imageLoading = "eager" }) {
  const boxRef = useRef(null);
  const videoRef = useRef(null);
  const [still, setStill] = useState(() => typeof window !== "undefined" && Boolean(window.matchMedia?.(REDUCED).matches));
  // The address the video plays from, or null while only the still is in the page.
  const [source, setSource] = useState(null);
  const [showing, setShowing] = useState(false);

  useEffect(() => {
    const query = window.matchMedia?.(REDUCED);
    if (!query) return undefined;
    const update = () => setStill(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const box = boxRef.current;
    if (still || !box || typeof IntersectionObserver === "undefined") return undefined;
    trackScroll();
    // On the home page each cover slides over the last one, so a cover can be on screen but
    // hidden. Watching the next layer too hands playback over once it covers half of this one.
    const nextLayer = box.closest("[data-work-image-layer]")?.nextElementSibling;
    const isCovered = () => Boolean(nextLayer) && Math.abs(nextLayer.getBoundingClientRect().left - box.getBoundingClientRect().left) < 2;
    const warmNext = () => {
      const sources = [];
      for (let layer = nextLayer; layer && sources.length < WARM_AHEAD; layer = layer.nextElementSibling) {
        sources.push(layer.querySelector("[data-cover-video]")?.dataset.coverVideo);
      }
      warm(sources);
    };
    let own = 0;
    let over = 0;
    let timer = 0;
    let gone = false;
    // play() rejects if the browser blocks autoplay (phones in low-power mode do). The still
    // stays up, and the first touch or click below tries again.
    const play = () => videoRef.current?.play()?.catch(() => {});
    const wanted = () => own >= .35 && over < .5;
    const settle = () => {
      window.clearTimeout(timer);
      const left = SETTLE_MS - (performance.now() - lastScroll);
      timer = window.setTimeout(() => {
        if (performance.now() - lastScroll < SETTLE_MS) { settle(); return; }
        if (wanted()) {
          if (ready.has(src)) { setSource(ready.get(src)); play(); }
          // Comes back through here once it has arrived, to start only if the page is still.
          else load(src).then((url) => { if (url && !gone && wanted()) settle(); });
        }
        // Only dropped once nobody can see it, because the still is a different frame.
        else if (own < .02 || over >= .98) { setSource(null); setShowing(false); }
      }, Math.max(40, left));
    };
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target === box) own = entry.intersectionRatio;
        // Landed exactly on top still counts as covering while both scroll off the screen.
        else over = Math.abs(entry.boundingClientRect.left - box.getBoundingClientRect().left) < 2 ? 1 : entry.intersectionRatio;
      });
      if (!wanted()) videoRef.current?.pause();
      else warmNext();
      settle();
    }, { threshold: [0, .02, .35, .5, .98] });
    const retry = () => { if (wanted() && videoRef.current?.paused) play(); };
    const reconnect = () => { if (wanted()) settle(); };
    const near = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !isCovered()) warm([src]);
    }, { rootMargin: "150% 0px" });
    near.observe(box);
    observer.observe(box);
    if (nextLayer) observer.observe(nextLayer);
    window.addEventListener("pointerup", retry, { passive: true });
    window.addEventListener("online", reconnect);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      observer.disconnect();
      near.disconnect();
      window.removeEventListener("pointerup", retry);
      window.removeEventListener("online", reconnect);
      setSource(null);
      setShowing(false);
    };
  }, [still, src]);

  useEffect(() => {
    if (source) videoRef.current?.play()?.catch(() => {});
  }, [source]);

  return (
    <span ref={boxRef} className={`hf-cover ${className}`.trim()} data-cover-video={src} style={style}>
      <img src={poster} alt={label} loading={imageLoading} decoding="async" />
      {source && !still && (
        <video ref={videoRef} className={`hf-cover__video${showing ? " is-showing" : ""}`} src={source} aria-hidden="true" tabIndex={-1} muted loop playsInline disablePictureInPicture preload="auto" onLoadedMetadata={(event) => { if (start) event.currentTarget.currentTime = start; }} onPlaying={() => setShowing(true)} />
      )}
    </span>
  );
}
