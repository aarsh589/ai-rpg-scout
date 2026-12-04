import assert from "node:assert/strict";
import { editorialRoutes, publishedArticles } from "../lib/editorial.js";
import { seedArticles } from "../lib/catalog.js";
import { saveArticle } from "../lib/publishing-store.mjs";
import { openLocalDatabase } from "./local-d1.mjs";

const env = {
  DB: openLocalDatabase(":memory:"),
  SCOUT_EDITOR_TOKEN: crypto.randomUUID(),
  SCOUT_WRITER_TOKEN: crypto.randomUUID(),
};
const base = "/api/hermes/commissions";
async function request(path, token, body) {
  const headers = token ? { Authorization: "Bearer " + token } : {};
  if (body) headers["Content-Type"] = "application/json";
  return editorialRoutes(
    new Request("https://scout.example" + path, {
      method: body ? "POST" : "GET",
      headers,
      body: body ? JSON.stringify(body) : undefined,
    }),
    env,
  );
}
const editor = (path, body) => request(path, env.SCOUT_EDITOR_TOKEN, body);
const writer = (path, body) => request(path, env.SCOUT_WRITER_TOKEN, body);
const form = {
  slug: "source-led-guide",
  brief: "Compare which free tiers include group hosting.",
};
const article = {
  title: "Who pays for group play?",
  category: "Guide",
  date: "2025-01-01",
  summary: "Hosting differs across games.",
  games: ["ai-dungeon"],
  body: "## One subscription can cover a party\n\nCompare the host and guest terms before signing up.",
  sources: "Documentation | https://example.com/terms",
};
const readArticle = async (slug) =>
  (await publishedArticles(seedArticles(), env.DB)).find(
    (a) => a.slug === slug,
  );
assert.equal((await request(base, null)).status, 401);
assert.equal((await writer(base, form)).status, 403);
assert.ok(
  (await (await editor("/api/hermes/catalogue")).json()).articles.length >= 54,
);
const response = await editor(base, form);
assert.equal(response.status, 201);
const commission = (await response.json()).commission;
assert.equal((await editor(base, form)).status, 409);
const url = base + "/" + commission.id;
const submission = {
  revision: 1,
  article,
  evidence: "The linked plan terms describe who is billed.",
};
assert.equal((await editor(url + "/draft", submission)).status, 403);
assert.equal(
  (
    await writer(url + "/draft", {
      ...submission,
      article: { ...article, category: "Review" },
    })
  ).status,
  422,
);
assert.equal((await writer(url + "/draft", submission)).status, 200);
assert.equal((await writer(url + "/draft", submission)).status, 409);
assert.equal(await readArticle(form.slug), undefined);
const approval = {
  revision: 2,
  decision: "publish",
  feedback: "Confirmed source, table and audience.",
};
assert.equal((await writer(url + "/decision", approval)).status, 403);
assert.equal(
  (await editor(url + "/decision", { ...approval, decision: "revise" })).status,
  200,
);
assert.equal(
  (await writer(url + "/draft", { ...submission, revision: 3 })).status,
  200,
);
assert.equal((await editor(url + "/decision", approval)).status, 409);
approval.revision = 4;
assert.equal((await editor(url + "/decision", approval)).status, 200);
assert.equal((await editor(url + "/decision", approval)).status, 200);
assert.equal((await readArticle(form.slug)).title, article.title);
assert.equal(
  await env.DB.prepare("SELECT revision FROM editorial_article WHERE slug=?")
    .bind(form.slug)
    .first("revision"),
  1,
);
const refresh = (await (await editor(base, form)).json()).commission;
assert.equal(refresh.baseArticle.title, article.title);
const refreshURL = base + "/" + refresh.id;
assert.equal((await writer(refreshURL + "/draft", submission)).status, 200);
const changed = { ...refresh.baseArticle, title: "An owner’s correction" };
assert.ok(
  await saveArticle(env.DB, {
    article: changed,
    visibility: "published",
    revision: 1,
  }),
);
assert.equal(
  (await editor(refreshURL + "/decision", { ...approval, revision: 2 })).status,
  409,
);
assert.equal((await readArticle(form.slug)).title, changed.title);
assert.equal(
  (
    await editor(refreshURL + "/decision", {
      ...approval,
      decision: "reject",
      revision: 2,
    })
  ).status,
  200,
);
assert.ok(
  await saveArticle(env.DB, {
    article: { ...changed, title: "Pending owner copy" },
    visibility: null,
    revision: 2,
  }),
);
assert.equal((await editor(base, form)).status, 409);
const seed = seedArticles()[0];
const seedJob = (
  await (await editor(base, { ...form, slug: seed.slug })).json()
).commission;
assert.equal(seedJob.baseArticle.title, seed.title);
assert.equal(
  (await writer(base + "/" + seedJob.id + "/draft", submission)).status,
  200,
);
assert.equal(
  (
    await editor(base + "/" + seedJob.id + "/decision", {
      ...approval,
      revision: 2,
    })
  ).status,
  200,
);
assert.equal((await readArticle(seed.slug)).title, article.title);
assert.equal((await writer("/admin/newsletter/")).status, 401);
const emailRoute = "/api/hermes/owner-email";
const notice = {event: "publish/test", subject: "Scout article published", text: "The article is live."};
assert.equal((await writer(emailRoute, notice)).status, 403);
assert.equal((await editor(emailRoute, notice)).status, 503);
const sent = [];
env.SCOUT_OWNER_EMAIL = "owner@example.org";
env.SCOUT_OWNER_MAIL = {send: async message => {
  sent.push(message);
  return {messageId: "test-message-id"};
}};
assert.equal((await editor(emailRoute, {...notice, to: "other@example.org"})).status, 422);
assert.equal((await editor(emailRoute, notice)).status, 200);
assert.equal((await editor(emailRoute, notice)).status, 200);
assert.equal(sent.length, 1);
assert.equal(sent[0].to, env.SCOUT_OWNER_EMAIL);
assert.equal(sent[0].from.email, "editor@airpgscout.com");
assert.equal((await editor(emailRoute, {...notice, text: "Different content"})).status, 409);
env.SCOUT_OWNER_MAIL.send = async () => { throw new Error("Uncertain"); };
const retry = {...notice, event: "publish/unknown"};
assert.equal((await editor(emailRoute, retry)).status, 503);
assert.equal((await editor(emailRoute, retry)).status, 409);
env.SCOUT_EDITOR_TOKEN = env.SCOUT_WRITER_TOKEN;
assert.equal((await writer(base)).status, 503);
env.DB.close();
console.log(
  "Verified commissioned writing, scoped decisions, exact-revision publishing, retry safety and owner edit protection.",
);
