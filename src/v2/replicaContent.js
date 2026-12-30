import { navigation, RESUME_PATH, resumeAvailable, workingStack } from "./data.js";

export const replicaContent = {
  name: "Henry",
  wordmark: "HENRY.",
  heroTitle: ["AI & Software", "Engineer"],
  heroSubline: "Building AI products and scalable software systems for real business impact.",
  heroActions: [
    { label: "See the work", href: "/#work", primary: true },
    { label: "Get in touch", href: "/#contact" },
    ...(resumeAvailable ? [{ label: "Resume", href: RESUME_PATH, target: "_blank" }] : []),
  ],
  heroAvailability: "Available for full-time roles and contract work",
  year: "©2026",
  since: "/DEVING SINCE 2022",
  aboutHeading: "Hey!",
  shortIntro: "I’m Henry, an AI and software engineer working with teams worldwide.",
  biography: [
    "I build software products and the agentic systems inside them, from the interface to the backend.",
    "The agents work from your own data, use your tools, and ask a person before anything important happens.",
  ],
  statement: "AI demos are easy now. Shipping a product that holds up at work is the hard part. I build software products and agentic systems that teams can check, trust, and use every day.",
  aboutActions: [
    { label: "Get Started", href: "#contact" },
    ...(resumeAvailable ? [{ label: "Download Resume", href: RESUME_PATH, download: true }] : []),
  ],
  servicesHeading: "Capabilities",
  // Stated, not linked: there are no per-capability pages behind these.
  services: [
    { title: "Applied AI Engineering", details: ["RAG & Agents", "Tool Use", "Evaluation & Guardrails"] },
    { title: "Full-Stack Product Engineering", details: ["Product UX", "Frontend & APIs", "Production Delivery"] },
    { title: "Automation", details: ["Workflows", "Integrations", "Scheduled Jobs"] },
  ],
  stackHeading: "Working stack",
  workingStack,
  navigation,
  contact: {
    heading: "Let’s talk.",
    introduction: "Currently open to full time roles, contract opportunities, and selected freelance projects in AI and software engineering.",
    email: "hello@henryfadeni.com",
    endpoint: "https://formspree.io/f/mqevwkpl",
  },
  socials: [
    // `handle` is shown beside the name in the Let's talk signature row.
    { label: "GitHub", href: "https://github.com/Protagonist01", icon: "github", handle: "Protagonist01" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/henry-fadeni-ai-engineer/", icon: "linkedin", handle: "Henry Fadeni" },
    { label: "Instagram", href: "https://www.instagram.com/henry_fadeni/", icon: "instagram", handle: "@henry_fadeni" },
    { label: "Email", href: "mailto:hello@henryfadeni.com", icon: "gmail" },
  ],
  footerStatement: ["AI &", "Software", "Engineering."],
};
