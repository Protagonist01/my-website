export async function initialisePostHog() {
  const apiKey = import.meta.env.VITE_POSTHOG_KEY;
  const apiHost = import.meta.env.VITE_POSTHOG_HOST;
  if (!apiKey || !apiHost || typeof window === "undefined") return false;

  const { default: posthog } = await import("posthog-js");
  posthog.init(apiKey, {
    api_host: apiHost,
    person_profiles: "identified_only",
    capture_pageview: true,
    capture_pageleave: true,
    autocapture: false,
    disable_session_recording: true,
    // Each of these attaches its own scroll or click listeners that read layout on the main
    // thread. On a phone they cost tens of milliseconds per scroll and tap, in the middle of
    // the home page's scroll-linked scenes, and project settings can switch them on even
    // though autocapture is off here. Pageviews and the explicit events are unaffected.
    disable_scroll_properties: true,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    respect_dnt: true,
  });
  return true;
}
