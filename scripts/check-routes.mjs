import assert from "node:assert/strict";
import { buildSite } from "./build.mjs";
import { openLocalDatabase } from "./local-d1.mjs";
import { games, seedArticles } from "../lib/catalog.js";
import { origin } from "../lib/view.js";

await buildSite();
const { default: worker } = await import("../dist/server/index.js");
const db = openLocalDatabase(":memory:");
const env = { DB: db };
const get = (path) => worker.fetch(new Request(new URL(path, origin)), env);
const sitemap = await (await get("/sitemap.xml")).text();
const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(
  ([, s]) => new URL(s).pathname,
);
assert.equal(paths.length, 8 + games.length + seedArticles().length);
assert.equal(new Set(paths).size, paths.length);

const targets = new Set();
for (const path of paths) {
  const response = await get(path);
  assert.equal(response.status, 200, path);
  const html = await response.text();
  assert.equal(
    (html.match(/<h1(?:\s|>)/g) || []).length,
    1,
    path + " primary heading",
  );
  assert.ok(
    html.includes('rel="canonical" href="' + origin + path + '"'),
    path + " canonical",
  );
  const json = JSON.parse(
    html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1],
  );
  assert.ok(json["@graph"].length, path + " structured data");
  for (const [, raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const target = new URL(raw.replaceAll("&amp;", "&"), origin + path);
    if (target.origin !== origin) continue;
    if (target.hash && target.pathname === path) {
      assert.ok(
        html.includes('id="' + target.hash.slice(1) + '"'),
        path + " broken anchor " + target.hash,
      );
    }
    targets.add(target.pathname + target.search);
  }
  for (const [, raw] of html.matchAll(/<form[^>]+action="([^"]+)"/g))
    assert.ok(
      [
        "/api/newsletter",
        "/search/",
        "/games/",
        "/reviews/",
        "/comparisons/",
        "/blog/",
      ].includes(raw),
      "expected form action",
    );
}
for (const target of targets) {
  const response = await get(target);
  assert.equal(
    response.status,
    target === "/admin/" ? 401 : 200,
    "linked " + target,
  );
}
for (const path of [
  "/games/missing-scout-title/",
  "/articles/missing-scout-title/",
  "/missing-path/",
])
  assert.equal((await get(path)).status, 404);
const search = await (await get("/search/?q=NovelAI")).text();
assert.ok(
  search.includes("/games/novelai/") &&
    search.includes("/articles/novelai-review/"),
  "site search",
);
const results = await (await get("/search/?q=ggxqqzz123")).text();
assert.ok(results.includes("No matches this time."), "empty search");
const sideBySide = await (
  await get("/comparisons/?left=novelai&right=deep-realms")
).text();
assert.ok(
  sideBySide.includes("Compare NovelAI and Deep Realms"),
  "comparison selection",
);
const duplicate = await (
  await get("/comparisons/?left=novelai&right=novelai")
).text();
assert.ok(
  duplicate.includes("Both selections are NovelAI") &&
    !duplicate.includes("<table>"),
  "duplicate comparison feedback",
);
assert.ok(
  (await (await get("/feed.xml")).text()).includes('<rss version="2.0"'),
);
assert.ok(
  (await (await get("/robots.txt")).text()).includes(
    "Sitemap: " + origin + "/sitemap.xml",
  ),
);
db.close();
console.log(
  "Verified " +
    paths.length +
    " indexable pages, " +
    targets.size +
    " distinct internal targets, article anchors, filters, comparisons, feeds and search.",
);
