import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pageRoute, pageTags, previewImage, SITE_URL } from "../scripts/page-meta.js";
import { homeFeaturedProjects } from "../src/v2/data.js";

const root = fileURLToPath(new URL("..", import.meta.url));

test("page paths become canonical routes, with one home page", () => {
  assert.equal(pageRoute("/v2/work/clear-skin/index.html"), "/v2/work/clear-skin/");
  assert.equal(pageRoute("/index.html"), "/");
  assert.equal(pageRoute("/v2/index.html"), "/");
});

test("every featured project has its own link-preview image", () => {
  for (const project of homeFeaturedProjects) {
    const image = previewImage(project.href, root);
    assert.match(image, /^\/og\//, `${project.id} falls back to the home image`);
    assert.ok(existsSync(`${root}/public${image}`));
  }
});

test("preview tags are absolute, and private pages get none", () => {
  const tags = pageTags("<html></html>", "/v2/storecraft/", root);
  const urls = tags.map(({ attrs }) => attrs.href || attrs.content).filter((value) => value.includes("/"));
  assert.ok(urls.length >= 4);
  assert.ok(urls.every((url) => url.startsWith(SITE_URL)));
  assert.deepEqual(pageTags('<meta name="robots" content="noindex">', "/v2/referrals/dashboard/", root), []);
});
