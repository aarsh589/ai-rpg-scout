import assert from "node:assert/strict";
import {
  editorialRoutes,
  publishedArticles,
  discordInvite,
} from "../lib/editorial.js";
import { seedArticles } from "../lib/catalog.js";
import { openLocalDatabase } from "./local-d1.mjs";

const origin = "https://scout.example";
const env = {
  DB: openLocalDatabase(":memory:"),
  SCOUT_EDITOR_EMAIL: "editor@example.test",
};
const auth = {
  "oai-authenticated-user-id": "test-editor",
  "oai-authenticated-user-email": "Editor@example.test",
};
const makeRequest = (path, options = {}) =>
  editorialRoutes(new Request(origin + path, options), env);
const get = (path, headers = auth) => makeRequest(path, { headers });
const post = (path, fields, headers = auth) =>
  makeRequest(path, {
    method: "POST",
    headers: { origin, ...headers },
    body: new URLSearchParams(fields),
  });
const article = {
  slug: "test-log",
  title: "A campaign report",
  summary: "How a campaign holds together.",
  category: "Guide",
  date: "2025-01-01",
  body: "## The second turn\n\nOur source describes a turn.",
  sources: "Source | https://example.com/guide",
  revision: "0",
  action: "draft",
};
const url = "/admin/articles/test-log/";
const base = seedArticles();
const reader = async () =>
  (await publishedArticles(base, env.DB)).find((a) => a.slug === "test-log");

const anon = await get("/admin/", {});
assert.equal(anon.status, 401);
assert.match(
  await anon.text(),
  /target="_top" href="\/signin-with-chatgpt\?return_to=%2Fadmin%2F"/,
);
for (const configuredEmail of [undefined, "   "]) {
  const response = await editorialRoutes(
    new Request(origin + "/admin/newsletter.csv", { headers: auth }),
    { DB: env.DB, SCOUT_EDITOR_EMAIL: configuredEmail },
  );
  assert.equal(response.status, 403);
}
assert.equal(
  (
    await get("/admin/", {
      "oai-authenticated-user-email": env.SCOUT_EDITOR_EMAIL,
    })
  ).status,
  401,
);
assert.equal(
  (
    await get("/admin/", {
      ...auth,
      "oai-authenticated-user-email": "elsewhere@example.com",
    })
  ).status,
  403,
);
assert.equal((await post("/admin/articles/new/", article, {})).status, 403);
assert.equal(
  (
    await post("/admin/articles/new/", article, {
      ...auth,
      origin: "https://unrelated.example",
    })
  ).status,
  403,
);
assert.equal((await post("/admin/articles/new/", article)).status, 303);
assert.equal(await reader(), undefined);
assert.equal((await post("/admin/articles/new/", article)).status, 409);
assert.equal(
  (await post(url, { ...article, revision: "1", action: "publish" })).status,
  303,
);
assert.equal((await reader()).title, article.title);
assert.equal(
  (await post(url, { ...article, revision: "1", action: "draft" })).status,
  409,
);
assert.equal(
  (await post(url, { ...article, title: "Private correction", revision: "2" }))
    .status,
  303,
);
assert.equal((await reader()).title, article.title);
assert.equal(
  (
    await post(url, {
      ...article,
      action: "publish",
      sources: "Bad | javascript:alert(1)",
      revision: "3",
    })
  ).status,
  422,
);
assert.equal(
  (await post(url, { ...article, action: "withdraw", revision: "3" })).status,
  303,
);
assert.equal(await reader(), undefined);
if (base.length) {
  const entry = base[0];
  const path = "/admin/articles/" + entry.slug + "/";
  assert.equal((await get(path)).status, 200);
  assert.equal(
    (await post(path, { ...article, title: "Unpublished revision" })).status,
    303,
  );
  assert.equal(
    (await publishedArticles(base, env.DB)).find((a) => a.slug === entry.slug)
      .title,
    entry.title,
  );
  assert.equal(
    (await post(path, { ...article, revision: "1", action: "withdraw" }))
      .status,
    303,
  );
  assert.equal(
    (await publishedArticles(base, env.DB)).find((a) => a.slug === entry.slug),
    undefined,
  );
}
assert.equal(
  (await post("/admin/community/", { invite: "https://example.com/invite" }))
    .status,
  422,
);
assert.equal(
  (
    await post("/admin/community/", {
      invite: "https://discord.com/invite/test-code",
    })
  ).status,
  303,
);
assert.equal(await discordInvite(env.DB), "https://discord.gg/test-code");
assert.equal(
  (await post("/api/newsletter", { email: "  reader@Example.com " })).status,
  200,
);
assert.equal(
  (await post("/api/newsletter", { email: "reader@example.com" })).status,
  200,
);
const jsonSignup = (email) =>
  makeRequest("/api/newsletter", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
assert.equal((await jsonSignup("bad address")).status, 422);
assert.equal(
  (await (await jsonSignup("reader@example.com")).json()).message,
  "You’re on the Scout newsletter list.",
);
assert.equal(
  (
    await post(
      "/api/newsletter",
      { email: "hello@example.com" },
      { origin: "https://unrelated.example" },
    )
  ).status,
  403,
);
const csv = await (await get("/admin/newsletter.csv")).text();
assert.equal(csv.trim().split("\r\n").length, 2);
assert.equal((await get("/admin/newsletter.csv", {})).status, 401);
const token = /token=([\da-f]{64})/.exec(csv)[1];
const unsub = "/unsubscribe/?token=" + token;
assert.equal((await get(unsub, {})).status, 200);
assert.equal(
  await env.DB.prepare("SELECT count(*) AS total FROM newsletter_member").first(
    "total",
  ),
  1,
);
assert.equal((await post(unsub, { token }, {})).status, 200);
assert.equal(
  await env.DB.prepare("SELECT count(*) AS total FROM newsletter_member").first(
    "total",
  ),
  0,
);
assert.equal((await get("/admin/")).status, 200);
env.DB.close();
console.log(
  "Verified CMS authorization, drafts, publishing, revisions, withdrawal, newsletter signup, CSV export and unsubscribe.",
);
