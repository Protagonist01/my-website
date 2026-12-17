import React, { useEffect, useRef, useState } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";
// Starting a video (fetch, decoder, first frame) is the costly moment, and it used to land in
// the middle of a scroll. Covers wait until the page has been still for this long instead.
const SETTLE_MS = 160;

let lastScroll = -Infinity;
let listening = false;
function trackScroll() {
  if (listening) return;
  listening = true;
  window.addEventListener("scroll", () => { lastScroll = performance.now(); }, { passive: true });
}

// A silent, looping project cover. What sits in the page is the still picture, which is also
// the loop's first frame. The video is only added on top once the cover is on screen and the
// page has stopped moving, and it is removed again after the cover leaves, so at most one video
// is decoding however many covers a page has. Visitors who ask for less motion get the still.
export default function CoverVideo({ src, poster, label = "", className = "", style, loading = "eager" }) {
  const boxRef = useRef(null);
  const videoRef = useRef(null);
  const [still, setStill] = useState(() => typeof window !== "undefined" && Boolean(window.matchMedia?.(REDUCED).matches));
  const [mounted, setMounted] = useState(false);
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
        if (wanted()) { setMounted(true); play(); }
        // Only dropped once nobody can see it, because the still is a different frame.
        else if (own < .02 || over >= .98) { setMounted(false); setShowing(false); }
      }, Math.max(40, left));
    };
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target === box) own = entry.intersectionRatio;
        // Landed exactly on top still counts as covering while both scroll off the screen.
        else over = Math.abs(entry.boundingClientRect.left - box.getBoundingClientRect().left) < 2 ? 1 : entry.intersectionRatio;
      });
      if (!wanted()) videoRef.current?.pause();
      settle();
    }, { threshold: [0, .02, .35, .5, .98] });
    const retry = () => { if (wanted() && videoRef.current?.paused) play(); };
    observer.observe(box);
    if (nextLayer) observer.observe(nextLayer);
    window.addEventListener("pointerup", retry, { passive: true });
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("pointerup", retry);
      setMounted(false);
      setShowing(false);
    };
  }, [still, src]);

  useEffect(() => {
    if (mounted) videoRef.current?.play()?.catch(() => {});
  }, [mounted]);

  return (
    <span ref={boxRef} className={`hf-cover ${className}`.trim()} style={style}>
      <img src={poster} alt={label} loading={loading} decoding="async" />
      {mounted && !still && (
        <video ref={videoRef} className={`hf-cover__video${showing ? " is-showing" : ""}`} src={src} aria-hidden="true" tabIndex={-1} muted loop playsInline disablePictureInPicture preload="auto" onPlaying={() => setShowing(true)} />
      )}
    </span>
  );
}
