import React, { useEffect, useRef, useState } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";

// A silent, looping project cover. The poster is the loop's first frame, so nothing jumps
// when playback starts. The file is only fetched once the cover is on screen, and it pauses
// when it leaves. Visitors who ask for less motion get the still image.
export default function CoverVideo({ src, poster, label = "", className, style }) {
  const ref = useRef(null);
  const [still, setStill] = useState(() => typeof window !== "undefined" && Boolean(window.matchMedia?.(REDUCED).matches));

  useEffect(() => {
    const query = window.matchMedia?.(REDUCED);
    if (!query) return undefined;
    const update = () => setStill(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (still || !video || typeof IntersectionObserver === "undefined") return undefined;
    // On the home page each cover slides over the last one, so a cover can be on screen but
    // hidden. Watching the next layer too lets the one underneath pause once it is covered.
    const nextLayer = video.closest("[data-work-image-layer]")?.nextElementSibling;
    let onScreen = false;
    let covered = false;
    const sync = () => {
      // play() rejects if the browser blocks autoplay (phones in low-power mode do). The
      // poster stays up, and the first touch or click below tries again.
      if (onScreen && !covered) video.play()?.catch(() => {});
      else video.pause();
    };
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target === video) onScreen = entry.intersectionRatio >= .1;
        // Landed exactly on top still counts as covering while both scroll off the screen.
        else covered = entry.intersectionRatio >= .98
          || Math.abs(entry.boundingClientRect.left - video.getBoundingClientRect().left) < 2;
      });
      sync();
    }, { threshold: [.1, .98] });
    const retry = () => { if (video.paused) sync(); };
    observer.observe(video);
    if (nextLayer) observer.observe(nextLayer);
    window.addEventListener("pointerup", retry, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("pointerup", retry);
      video.pause();
    };
  }, [still, src]);

  if (still) return <img className={className} src={poster} alt={label} decoding="async" style={style} />;
  return <video ref={ref} className={className} src={src} poster={poster} role="img" aria-label={label} muted loop playsInline disablePictureInPicture preload="none" style={style} />;
}
