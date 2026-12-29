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

// Downloading only once a cover had settled is what made it start late, so files are fetched ahead
// of time: a cover's own as it comes near, and the next two in a stack. This is network only, one
// file at a time at low priority; nothing decodes until the cover settles. The most recent request
// goes first, so a fast scroll does not leave the covers in view waiting behind ones long gone.
const WARM_AHEAD = 2;
const warmed = new Map();
let queue = [];
let current = null;

function pump() {
  if (current || !queue.length) return;
  const src = queue.shift();
  const controller = new AbortController();
  current = { src, controller };
  fetch(src, { priority: "low", signal: controller.signal })
    .then((response) => { if (!response.ok) throw new Error(String(response.status)); return response.blob(); })
    .then((blob) => { warmed.set(src, URL.createObjectURL(blob)); })
    .catch(() => {}) // The cover still streams the file itself when it settles.
    .finally(() => { current = null; pump(); });
}

function warm(sources) {
  if (navigator.connection?.saveData) return;
  const fresh = sources.filter((src) => src && !warmed.has(src) && current?.src !== src);
  if (!fresh.length) return;
  queue = [...fresh, ...queue.filter((src) => !fresh.includes(src))];
  pump();
}

// The downloaded copy if it is ready. If not, the video streams the file, which can start before
// the whole of it has arrived, and the background download steps aside.
function takeSource(src) {
  if (warmed.has(src)) return warmed.get(src);
  queue = queue.filter((item) => item !== src);
  if (current?.src === src) current.controller.abort();
  return src;
}

// A silent, looping project cover. What sits in the page is the still picture, which is also
// the loop's first frame. The video is only added on top once the cover is on screen and the
// page has stopped moving, and it is removed again after the cover leaves, so at most one video
// is decoding however many covers a page has. Visitors who ask for less motion get the still.
// Most loops open by holding the still for half a second or more, which reads as a late start.
// `start` (seconds, coverStart in data.js) is where movement begins; the first play opens there
// and later loops run whole.
export default function CoverVideo({ src, start = 0, poster, label = "", className = "", style, loading = "eager" }) {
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
    // play() rejects if the browser blocks autoplay (phones in low-power mode do). The still
    // stays up, and the first touch or click below tries again.
    const play = () => videoRef.current?.play()?.catch(() => {});
    const wanted = () => own >= .35 && over < .5;
    const settle = () => {
      window.clearTimeout(timer);
      const left = SETTLE_MS - (performance.now() - lastScroll);
      timer = window.setTimeout(() => {
        if (performance.now() - lastScroll < SETTLE_MS) { settle(); return; }
        if (wanted()) { setSource((value) => value || takeSource(src)); play(); }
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
    const near = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !isCovered()) warm([src]);
    }, { rootMargin: "150% 0px" });
    near.observe(box);
    observer.observe(box);
    if (nextLayer) observer.observe(nextLayer);
    window.addEventListener("pointerup", retry, { passive: true });
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      near.disconnect();
      window.removeEventListener("pointerup", retry);
      setSource(null);
      setShowing(false);
    };
  }, [still, src]);

  useEffect(() => {
    if (source) videoRef.current?.play()?.catch(() => {});
  }, [source]);

  return (
    <span ref={boxRef} className={`hf-cover ${className}`.trim()} data-cover-video={src} style={style}>
      <img src={poster} alt={label} loading={loading} decoding="async" />
      {source && !still && (
        <video ref={videoRef} className={`hf-cover__video${showing ? " is-showing" : ""}`} src={source} aria-hidden="true" tabIndex={-1} muted loop playsInline disablePictureInPicture preload="auto" onLoadedMetadata={(event) => { if (start) event.currentTarget.currentTime = start; }} onPlaying={() => setShowing(true)} />
      )}
    </span>
  );
}
