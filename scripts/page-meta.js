import { existsSync } from "node:fs";
import { resolve } from "node:path";

export const SITE_URL = "https://henryfadeni.com";
const HOME_IMAGE = "/og-home.png?v=4";

/** "/v2/work/clear-skin/index.html" -> "/v2/work/clear-skin/". Both home pages share "/". */
export function pageRoute(htmlPath) {
  const route = `/${htmlPath.replaceAll("\\", "/").replace(/^\//, "").replace(/index\.html$/, "")}`;
  return route === "/v2/" ? "/" : route;
}

/** A page's own preview image if public/og has one, StoreCraft's for its pages, else the home image. */
export function previewImage(route, root) {
  const slug = route.split("/").filter(Boolean).at(-1);
  const name = route.startsWith("/v2/storecraft/") ? "storecraft" : slug;
  return name && existsSync(resolve(root, `public/og/${name}.jpg`)) ? `/og/${name}.jpg` : HOME_IMAGE;
}

export function pageTags(html, route, root) {
  if (/name="robots"[^>]*noindex/.test(html)) return [];
  const url = `${SITE_URL}${route}`;
  const image = `${SITE_URL}${previewImage(route, root)}`;
  const property = (name, content) => ({ tag: "meta", attrs: { property: name, content }, injectTo: "head" });
  return [
    { tag: "link", attrs: { rel: "canonical", href: url }, injectTo: "head" },
    property("og:url", url),
    property("og:site_name", "Henry Fadeni"),
    property("og:image", image),
    property("og:image:width", "1200"),
    property("og:image:height", "630"),
    { tag: "meta", attrs: { name: "twitter:card", content: "summary_large_image" }, injectTo: "head" },
    { tag: "meta", attrs: { name: "twitter:image", content: image }, injectTo: "head" },
  ];
}

/**
 * Writes each page's canonical URL and link-preview tags as absolute URLs, and emits
 * sitemap.xml and robots.txt. Link-preview crawlers run no scripts and resolve no relative
 * URLs, so these cannot be set in the browser.
 */
export function pageMeta(root) {
  const routes = new Set();
  return {
    name: "page-meta",
    transformIndexHtml: {
      order: "post",
      handler(html, context) {
        const route = pageRoute(context.path);
        const tags = pageTags(html, route, root);
        if (tags.length) routes.add(route);
        return tags;
      },
    },
    generateBundle: {
      order: "post",
      handler() {
        const urls = [...routes].sort().map((route) => `  <url><loc>${SITE_URL}${route}</loc></url>`).join("\n");
        this.emitFile({
          type: "asset",
          fileName: "sitemap.xml",
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        });
        this.emitFile({
          type: "asset",
          fileName: "robots.txt",
          source: `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
        });
      },
    },
  };
}
