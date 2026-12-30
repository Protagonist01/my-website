"""Configuration shared by the Python portfolio assistant."""

from __future__ import annotations

import os

CAL_EVENT_SLUGS = frozenset(
    {
        "15-minute-quick-intro",
        "30-minute-ai-project-discovery",
        "60-minute-ai-strategy-session",
    }
)

RAA_REPOSITORY_URL = "https://github.com/Protagonist01/retrieval-augumented-analytics-dashboard"

APPROVED_ROUTES = {
    "/#automation": "Business automation demonstrations",
    "/v2/work/proposal-operations/": "Quote & Proposal Operations",
    "/v2/demos/proposal-operations/": "Quote & Proposal Operations interactive demo",
    "/v2/work/receivables-operations/": "Receivables & Dispute Operations",
    "/v2/demos/receivables-operations/": "Receivables & Dispute Operations interactive demo",
    "/v2/work/customer-operations/": "Customer Service Operations",
    "/v2/demos/customer-operations/": "Customer Service Operations interactive demo",
    "/v2/work/purchase-invoice-operations/": "Purchase Invoice Processing & Approval",
    "/v2/demos/purchase-invoice-operations/": "Purchase Invoice Processing & Approval interactive demo",
    "/v2/work/onboarding-operations/": "Client & Vendor Onboarding",
    "/v2/demos/onboarding-operations/": "Client & Vendor Onboarding interactive demo",
    "/v2/work/employee-access-operations/": "Employee Access & Offboarding",
    "/v2/demos/employee-access-operations/": "Employee Access & Offboarding interactive demo",
    "/": "Home",
    "/#about": "About Henry",
    "/#services": "Services",
    "/#work": "Featured work",
    "/#stack": "Working stack",
    "/#contact": "Contact",
    "/v2/contact/": "Contact",
    "/v2/storecraft/": "StoreCraft commerce systems",
    "/v2/referrals/": "Referral programme",
    "/v2/referrals/dashboard/": "Referral partner dashboard",
    "/v2/storecraft/revenue-leak-audit/": "Revenue Leak Audit",
    "/v2/storecraft/ai-support-concierge/": "AI Support Concierge",
    "/v2/storecraft/ai-ops-dashboard/": "AI Ops Dashboard",
    "/v2/storecraft/retention-automation/": "Retention Automation",
    "/v2/storecraft/inventory-intelligence/": "Inventory Intelligence",
    "/v2/storecraft/returns-automation/": "Returns Automation",
    "/v2/storecraft/custom-automation/": "Custom Automation",
    "/v2/work/olist-support/": "Olist Support Agent",
    "/v2/work/revenue-integrity/": "Revenue Integrity",
    "/v2/work/beautiful-md/": "Beautiful MD",
    "/v2/work/clear-skin/": "Clear Skin Concierge",
    "/v2/work/retrieval-analytics/": "Retrieval-Augmented Analytics",
    "/v2/work/self-healing-monitor/": "Self-Healing Monitor",
    "/v2/work/aboutface-chatbot/": "AboutFace Chatbot",
    "/v2/work/code-review-agent/": "AI Code Review Agent",
    "/v2/work/url-shortener/": "SnipURL",
    "/v2/work/realtime-chat/": "Realtime Chat Service",
    "/v2/work/portfolio-website/": "Portfolio Website build story",
    "/v2/work/archive/fruit-quality/": "Fruit Quality",
    "/v2/journal/": "Engineering Systems Design Journal",
    "https://github.com/Protagonist01/my-production-agentic-systems/tree/main/projects/olist-support": "Olist Support Agent repository",
    "https://github.com/Protagonist01/my-production-agentic-systems/tree/main/projects/revenue-integrity": "Revenue Integrity repository",
    "https://github.com/Protagonist01/beautiful-md": "Beautiful MD repository",
    RAA_REPOSITORY_URL: "Retrieval-Augmented Analytics Dashboard repository",
    "https://github.com/Protagonist01/self-healing-monitor": "Self-Healing Monitor repository",
    "https://github.com/Protagonist01/aboutface-chatbot-demo": "AboutFace Chatbot repository",
    "https://github.com/Protagonist01/code-review-agent": "AI Code Review Agent repository",
    "https://github.com/Protagonist01/url-shortener": "SnipURL repository",
    "https://github.com/Protagonist01/realtime-chat": "Realtime Chat Service repository",
    "https://github.com/Protagonist01/my-website": "Portfolio Website repository",
    # The only deployments a visitor can open. All run on a free tier, so the
    # assistant should offer them as demonstrations rather than production systems.
    "https://beautiful-md.netlify.app/": "Beautiful MD live app",
    "https://aboutface-chatbot-demo.vercel.app/": "AboutFace Chatbot live demo",
    "https://snipurl-f23p.onrender.com/": "SnipURL live app",
    "https://realtime-chat-9kwe.onrender.com/": "Realtime Chat Service live app",
}

# StoreCraft is a separate brand with its own page, knowledge base, and assistant, so
# it gets a narrower registry: the commerce pages, the commerce-relevant case studies,
# and the two routes out. Selecting from APPROVED_ROUTES keeps the labels identical and
# fails loudly at import if a route is ever renamed on one side only.
STORECRAFT_ROUTE_KEYS = (
    "/",
    "/v2/contact/",
    "/v2/storecraft/",
    "/v2/storecraft/revenue-leak-audit/",
    "/v2/storecraft/ai-support-concierge/",
    "/v2/storecraft/ai-ops-dashboard/",
    "/v2/storecraft/retention-automation/",
    "/v2/storecraft/inventory-intelligence/",
    "/v2/storecraft/returns-automation/",
    "/v2/storecraft/custom-automation/",
    "/v2/work/clear-skin/",
    "/v2/work/aboutface-chatbot/",
)
STORECRAFT_ROUTES = {route: APPROVED_ROUTES[route] for route in STORECRAFT_ROUTE_KEYS}

# StoreCraft is not public. While this is off, its assistant does not answer and Henry's
# neither links to its pages nor describes its offers. `npm run dev` turns it on.
STORECRAFT_PUBLIC = os.environ.get("STORECRAFT_PUBLIC") == "1"
HENRY_ROUTES = {
    route: label for route, label in APPROVED_ROUTES.items()
    if STORECRAFT_PUBLIC or not route.startswith("/v2/storecraft/")
}

DEFAULT_BRAND = "henry"
BRANDS = {
    "henry": {"knowledge": "henry-context.md", "routes": HENRY_ROUTES},
    "storecraft": {"knowledge": "storecraft-context.md", "routes": STORECRAFT_ROUTES},
}


def brand_for_page(page: str) -> str:
    """Pick the assistant brand from the visitor's route when the client omits one."""
    return "storecraft" if isinstance(page, str) and "/v2/storecraft/" in page else DEFAULT_BRAND


OPENAI_MODEL = os.environ.get("OPENAI_MODEL", "gpt-5.4-mini")
OPENROUTER_MODEL = os.environ.get("OPENROUTER_MODEL", "openai/gpt-5.4-mini")
