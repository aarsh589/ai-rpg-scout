import assert from "node:assert/strict";
import { buildSite } from "./build.mjs";
import { openLocalDatabase } from "./local-d1.mjs";
import { games, seedArticles } from "../lib/catalog.js";
import { criteria, overallRating, ratingGroups } from "../lib/rubric.js";
import { articleUrl, esc, gameUrl, origin } from "../lib/view.js";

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

const customOrigin = "https://airpgscout.com";
for (const path of [
  "/",
  "/articles/novelai-review/",
  "/games/novelai/",
  "/reviews/",
  "/about/",
  "/sitemap.xml",
  "/robots.txt",
  "/feed.xml",
]) {
  const page = await worker.fetch(new Request(customOrigin + path), env);
  assert.equal(page.status, 200);
  const markup = await page.text();
  assert.ok(markup.includes(customOrigin), "custom-domain URLs on " + path);
  assert.ok(
    !markup.includes(origin),
    "no legacy canonical or schema URLs on " + path,
  );
}
const www = await worker.fetch(
  new Request("https://www.airpgscout.com/comparisons/?left=novelai"),
  env,
);
assert.equal(www.status, 308);
assert.equal(
  www.headers.get("location"),
  customOrigin + "/comparisons/?left=novelai",
);
const articlesByPath = new Map(
  seedArticles().map((article) => [articleUrl(article), article]),
);
const gamesByPath = new Map(games.map((game) => [gameUrl(game), game]));
const gameReviews = new Map(
  seedArticles()
    .filter((article) => article.category === "Review")
    .map((article) => [article.games[0], article]),
);
const internalAnchors = new Map();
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
  const game = gamesByPath.get(path);
  if (game) {
    const review = gameReviews.get(game.slug);
    const total = overallRating(review.ratings);
    const entity = json["@graph"].find(
      (node) => node["@id"] === origin + path + "#game",
    );
    assert.equal(
      entity.review.reviewRating.ratingValue,
      total,
      path + " profile and review share a score",
    );
    assert.ok(
      html.includes('class="profile-overall"') &&
        html.includes("<strong>" + total.toFixed(1) + " / 5</strong>"),
      path,
    );
    for (const field of [game.playMode, game.platform, game.accessSummary])
      assert.ok(html.includes(esc(field)), path + " game facts");
    for (const { key, label } of criteria)
      assert.ok(
        html.includes(
          'href="' + articleUrl(review) + "#rating-" + key + '">' + esc(label),
        ),
        path + " link to analysis",
      );
  }
  if (path === "/methodology/") {
    for (const { label } of [...ratingGroups, ...criteria])
      assert.ok(html.includes(esc(label)), "rubric definition " + label);
    assert.ok(
      html.includes("20%") && html.includes("3.2 out of 5"),
      "rubric weights and example",
    );
  }
  const story = articlesByPath.get(path);
  if (story) {
    const contentsPosition = html.indexOf('class="contents-panel"');
    const bodyPosition = html.indexOf('<article class="prose">');
    assert.ok(
      contentsPosition >= 0 && contentsPosition < bodyPosition,
      path + " navigable outline before story",
    );
    const reviewSchema = json["@graph"].find((node) =>
      [node["@type"]].flat().includes("Review"),
    );
    if (story.category === "Review") {
      const score = overallRating(story.ratings);
      assert.equal(
        reviewSchema.itemReviewed["@id"],
        origin +
          gameUrl(games.find((g) => g.slug === story.games[0])) +
          "#game",
      );
      assert.equal(
        reviewSchema.reviewRating.ratingValue,
        score,
        path + " structured rating",
      );
      assert.ok(
        html.indexOf('class="scorecard"') < contentsPosition &&
          html.includes('id="score-heading"'),
        path + " rating first",
      );
      assert.ok(
        html.includes('class="score-number">' + score.toFixed(1)),
        path + " overall stars",
      );
      for (const { key, label } of criteria) {
        assert.ok(
          html.includes(esc(label)) &&
            html.includes(esc(story.ratings[key].reason)),
          path + " rating rationale",
        );
      }
    } else {
      assert.equal(reviewSchema, undefined, path + " editorial category");
      assert.ok(!html.includes('class="scorecard"'), path);
    }
    for (const [i, section] of story.sections.entries()) {
      assert.ok(
        html.includes('href="#section-' + (i + 1) + '"'),
        path + " outline link",
      );
      assert.ok(
        html.includes("<h2>" + esc(section.heading) + "</h2>"),
        path + " section heading",
      );
      if (!section.artifact) continue;
      assert.ok(
        html.includes(esc(section.artifact.caption)),
        path + " artifact caption",
      );
      if (section.artifact.type === "table") {
        assert.ok(
          html.includes('scope="row">' + esc(section.artifact.rows[0][0])),
          path + " row labels",
        );
      }
    }
  }
  for (const [, raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const target = new URL(raw.replaceAll("&amp;", "&"), origin + path);
    if (target.origin !== origin) continue;
    if (target.hash && target.pathname === path) {
      assert.ok(
        html.includes('id="' + target.hash.slice(1) + '"'),
        path + " broken anchor " + target.hash,
      );
    }
    if (target.hash && target.pathname !== path) {
      if (!internalAnchors.has(target.pathname))
        internalAnchors.set(target.pathname, new Set());
      internalAnchors.get(target.pathname).add(target.hash.slice(1));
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
for (const [path, ids] of internalAnchors) {
  const html = await (await get(path)).text();
  for (const id of ids)
    assert.ok(
      html.includes('id="' + id + '"'),
      path + " missing linked anchor #" + id,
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
const five = await (
  await get(
    "/comparisons/?left=novelai&right=deep-realms&third=ai-dungeon&fourth=hidden-door&fifth=voyage",
  )
).text();
assert.equal((five.match(/data-scores=/g) || []).length, 5);
assert.ok(five.includes('name="fifth"') && five.includes("noindex,follow"));
assert.equal(
  criteria.reduce((sum, c) => sum + c.weight, 0),
  100,
);
const weighted = Object.fromEntries(
  criteria.map((c) => [
    c.key,
    { score: c.key === "agency" ? 4 : 3, reason: "Test" },
  ]),
);
assert.equal(overallRating(weighted), 3.2);
const duplicate = await (
  await get("/comparisons/?left=novelai&right=novelai")
).text();
assert.ok(
  duplicate.includes("NovelAI appears twice") && !duplicate.includes("<table>"),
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
