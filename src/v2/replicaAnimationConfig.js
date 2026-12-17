export const replicaAnimation = {
  introEnd: "bottom bottom",
  // Scenes follow the scroll position exactly. Lenis already smooths the wheel on desktop and a
  // finger is smooth by itself, so a catch-up delay here smoothed everything twice: the page
  // stopped and the scenes were still arriving, which read as lag.
  scrub: true,
  mobileScrub: true,
  cardPerspective: 1200,
  desktopCardScale: 2,
  desktopCardLift: -244,
  // Breathing room left between the mobile portrait's resting edge and the intro line that sits
  // under it. useReplicaMotion adds this to the hole it reserves in the about copy.
  mobilePortraitClearance: 18,
};
