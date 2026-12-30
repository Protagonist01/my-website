import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pageMeta } from "./scripts/page-meta.js";
import { syncedProjects } from "./src/v2/synced-work/index.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const syncedCaseInputs = Object.fromEntries(syncedProjects.map(({ id }) =>
  [`v2-case-${id}`, resolve(__dirname, `v2/work/${id}/index.html`)]
));

// StoreCraft is not public. Its pages work in `npm run dev`, but a build leaves them out (and so
// out of the sitemap) unless STORECRAFT_PUBLIC=1. To launch it, set that variable in Vercel and
// swap the StoreCraft redirects in vercel.json back; see README.
const storecraftInputs = {
  "v2-storecraft": resolve(__dirname, "v2/storecraft/index.html"),
  "v2-offer-revenue-leak-audit": resolve(__dirname, "v2/storecraft/revenue-leak-audit/index.html"),
  "v2-offer-ai-support-concierge": resolve(__dirname, "v2/storecraft/ai-support-concierge/index.html"),
  "v2-offer-ai-ops-dashboard": resolve(__dirname, "v2/storecraft/ai-ops-dashboard/index.html"),
  "v2-offer-retention-automation": resolve(__dirname, "v2/storecraft/retention-automation/index.html"),
  "v2-offer-inventory-intelligence": resolve(__dirname, "v2/storecraft/inventory-intelligence/index.html"),
  "v2-offer-returns-automation": resolve(__dirname, "v2/storecraft/returns-automation/index.html"),
  "v2-offer-custom-automation": resolve(__dirname, "v2/storecraft/custom-automation/index.html"),
};

function localApiRoutes() {
  const routes = new Map([
    ["/api/automation", () => import("./api/automation.js")],
    ["/api/chat", () => import("./scripts/local-python-chat.js")],
    ["/api/feedback", () => import("./scripts/local-python-feedback.js")],
    ["/api/referrals", () => import("./scripts/local-python-referrals.js")],
    ["/api/cal/slots", () => import("./api/cal/slots.js")],
    ["/api/cal/book", () => import("./api/cal/book.js")],
    ["/api/cal/verify", () => import("./api/cal/verify.js")],
  ]);
  return {
    name: "local-api-routes",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = new URL(req.url || "/", "http://localhost").pathname;
        const loadHandler = routes.get(pathname);
        if (!loadHandler) return next();
        try {
          const { default: handler } = await loadHandler();
          await handler(req, res);
        } catch (error) {
          console.error("Local API route failed:", error);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json; charset=utf-8");
          }
          if (!res.writableEnded) res.end(JSON.stringify({ error: "Local API route failed." }));
        }
      });
    },
  };
}

export default defineConfig(({ mode, command }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  if (command === "serve") process.env.STORECRAFT_PUBLIC ??= "1";
  const storecraftPublic = process.env.STORECRAFT_PUBLIC === "1";
  const resumeAvailable = existsSync(resolve(__dirname, "public/assets/Henry-Fadeni-Software-AI-Engineer-Resume.pdf")) || existsSync(resolve(__dirname, "assets/Henry-Fadeni-Software-AI-Engineer-Resume.pdf"));
  if (!resumeAvailable) {
    console.warn("\n[resume] Henry-Fadeni-Software-AI-Engineer-Resume.pdf not found - resume links are omitted from this build.\n");
  }
  return {
    base: "./",
    appType: "mpa",
    define: {
      __RESUME_AVAILABLE__: JSON.stringify(resumeAvailable),
      __STORECRAFT_PUBLIC__: JSON.stringify(storecraftPublic),
    },
    plugins: [react(), localApiRoutes(), pageMeta(__dirname)],
    build: {
      rollupOptions: {
        input: {
        ...syncedCaseInputs,
        home: resolve(__dirname, "index.html"),
        "demo-proposal-operations": resolve(__dirname, "v2/demos/proposal-operations/index.html"),
        "case-proposal-operations": resolve(__dirname, "v2/work/proposal-operations/index.html"),
        "demo-receivables-operations": resolve(__dirname, "v2/demos/receivables-operations/index.html"),
        "case-receivables-operations": resolve(__dirname, "v2/work/receivables-operations/index.html"),
        "demo-customer-operations": resolve(__dirname, "v2/demos/customer-operations/index.html"),
        "case-customer-operations": resolve(__dirname, "v2/work/customer-operations/index.html"),
        "demo-purchase-invoice-operations": resolve(__dirname, "v2/demos/purchase-invoice-operations/index.html"),
        "case-purchase-invoice-operations": resolve(__dirname, "v2/work/purchase-invoice-operations/index.html"),
        "demo-onboarding-operations": resolve(__dirname, "v2/demos/onboarding-operations/index.html"),
        "case-onboarding-operations": resolve(__dirname, "v2/work/onboarding-operations/index.html"),
        "demo-employee-access-operations": resolve(__dirname, "v2/demos/employee-access-operations/index.html"),
        "case-employee-access-operations": resolve(__dirname, "v2/work/employee-access-operations/index.html"),
        "v2-home": resolve(__dirname, "v2/index.html"),
        "v2-case-clear-skin": resolve(__dirname, "v2/work/clear-skin/index.html"),
        "v2-case-retrieval-analytics": resolve(__dirname, "v2/work/retrieval-analytics/index.html"),
        "v2-case-self-healing-monitor": resolve(__dirname, "v2/work/self-healing-monitor/index.html"),
        "v2-case-aboutface-chatbot": resolve(__dirname, "v2/work/aboutface-chatbot/index.html"),
        "v2-case-code-review-agent": resolve(__dirname, "v2/work/code-review-agent/index.html"),
        "v2-case-url-shortener": resolve(__dirname, "v2/work/url-shortener/index.html"),
        "v2-case-realtime-chat": resolve(__dirname, "v2/work/realtime-chat/index.html"),
        "v2-note-portfolio-website": resolve(__dirname, "v2/work/portfolio-website/index.html"),
        "v2-case-fruit-quality": resolve(__dirname, "v2/work/archive/fruit-quality/index.html"),
        "v2-contact": resolve(__dirname, "v2/contact/index.html"),
        "v2-referrals": resolve(__dirname, "v2/referrals/index.html"),
        "v2-referral-dashboard": resolve(__dirname, "v2/referrals/dashboard/index.html"),
        "v2-journal": resolve(__dirname, "v2/journal/index.html"),
        ...(storecraftPublic ? storecraftInputs : {}),
        }
      }
    }
  };
});
