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
  "editor-version": "3",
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
// Save exactly the rich values present in the GET form. These checks cover
// both the stored representation and the editor's HTML serialization.
const unescapeHtml = (text) =>
  text.replace(
    /&(amp|quot|lt|gt|#39);/g,
    (entity) =>
      ({ "&amp;": "&", "&quot;": '"', "&lt;": "<", "&gt;": ">", "&#39;": "'" })[
        entity
      ],
  );
const textareaValue = (html, name) =>
  unescapeHtml(
    html.match(
      new RegExp(`<textarea[^>]*name="${name}"[^>]*>([\\s\\S]*?)</textarea>`),
    )[1],
  );
const inputValue = (html, name) =>
  unescapeHtml(
    html.match(new RegExp(`<input[^>]*name="${name}"[^>]*value="([^"]*)"`))[1],
  );
const richBody = `## Which outcome changes

Choose what you value.

:::table Costs & tradeoffs
Task | Result
Move | Free\\|paid
Save | Keeps your progress
Return | Reopens last scene
:::

## Check the next turn

Inspect the sheet.

:::checklist Things to verify
- Check the holder
- Check the coin total
- Check the date
:::

## Carry the prompt across

Copy the following.

:::example A reusable <prompt>
## Prompt heading

Ask who has the key.
\\:::
</textarea>
:::`;
const review = {
  ...article,
  slug: "test-rich-review",
  category: "Review",
  games: "ai-dungeon",
  body: richBody,
};
const scoreValues = {
  continuity: "3",
  npc: "4",
  agency: "4.5",
  mechanics: "3.5",
  fairness: "3",
  visuals: "2",
  access: "2.5",
  xFactor: "4.5",
};
const rubric = {};
for (const [criterion, score] of Object.entries(scoreValues)) {
  rubric["score-" + criterion] = score;
  rubric["reason-" + criterion] =
    `The published example demonstrates ${criterion} with <visible> consequences.`;
}
const richPath = "/admin/articles/test-rich-review/";
const storedDraft = async (slug) =>
  JSON.parse(
    await env.DB.prepare(
      "SELECT draft_json FROM editorial_article WHERE slug = ?",
    )
      .bind(slug)
      .first("draft_json"),
  );
// Partial ratings and unfinished blocks survive a draft, but cannot go live.
const unfinished = {
  ...review,
  "reason-agency": "Evidence still to collect",
  body: "## Working title\n\n:::checklist\n- First action\n:::",
};
assert.equal((await post("/admin/articles/new/", unfinished)).status, 303);
const draft = await storedDraft(review.slug);
assert.deepEqual(draft.ratings, {
  agency: { reason: unfinished["reason-agency"] },
});
assert.equal(draft.sections[0].artifact.items.length, 1);
assert.equal(
  (await post(richPath, { ...unfinished, revision: "1", action: "publish" }))
    .status,
  422,
);
assert.equal(
  (await post(richPath, { ...review, revision: "1", action: "publish" }))
    .status,
  422,
);
assert.equal(
  (
    await post(richPath, {
      ...review,
      ...rubric,
      games: "",
      revision: "1",
      action: "publish",
    })
  ).status,
  422,
);
assert.equal(
  (
    await post(richPath, {
      ...review,
      ...rubric,
      "score-agency": "4.25",
      revision: "1",
      action: "publish",
    })
  ).status,
  422,
);
assert.equal(
  (
    await post(richPath, {
      ...review,
      ...rubric,
      "reason-access": "",
      revision: "1",
      action: "publish",
    })
  ).status,
  422,
);
const missingAccess = {
  ...review,
  ...rubric,
  revision: "1",
  action: "publish",
};
delete missingAccess["score-access"];
delete missingAccess["reason-access"];
assert.equal((await post(richPath, missingAccess)).status, 422);
for (const [before, after] of [
  ["Move | Free\\|paid", "Move |"],
  ["Save | Keeps your progress\n", ""],
  ["Task | Result", "Task | Result | Extra"],
  ["- Check the holder\n", ""],
  [":::checklist Things to verify", ":::checklist"],
  [":::example A reusable <prompt>", ":::unknown Caption"],
  [
    ":::table Costs & tradeoffs",
    ":::table Costs & tradeoffs\nTask | Two | Three | Four | Five",
  ],
  [
    ":::table Costs & tradeoffs",
    ":::example Existing block\nPrompt\n:::\n:::table Costs & tradeoffs",
  ],
]) {
  const invalid = {
    ...review,
    ...rubric,
    body: richBody.replace(before, after),
    revision: "1",
    action: "publish",
  };
  assert.notEqual(invalid.body, richBody);
  assert.equal((await post(richPath, invalid)).status, 422);
}
assert.equal(
  (
    await post(richPath, {
      ...review,
      ...rubric,
      revision: "1",
      action: "publish",
    })
  ).status,
  303,
);
const live = (await publishedArticles(base, env.DB)).find(
  (x) => x.slug === review.slug,
);
assert.deepEqual(Object.keys(live.ratings), Object.keys(scoreValues));
assert.equal(live.ratings.agency.score, 4.5);
assert.equal(live.sections[0].artifact.rows[0][1], "Free|paid");
assert.deepEqual(live.sections[1].artifact.items, [
  "Check the holder",
  "Check the coin total",
  "Check the date",
]);
assert.equal(
  live.sections[2].artifact.text,
  "## Prompt heading\n\nAsk who has the key.\n:::\n</textarea>",
);
const reopen = await (await get(richPath)).text();
assert.match(reopen, /&lt;\/textarea&gt;/);
assert.match(reopen, /data-insert="table"/);
const fromPage = {
  ...review,
  body: textareaValue(reopen, "body"),
  revision: inputValue(reopen, "revision"),
  action: "draft",
};
for (const key of Object.keys(scoreValues)) {
  fromPage["score-" + key] = inputValue(reopen, "score-" + key);
  fromPage["reason-" + key] = textareaValue(reopen, "reason-" + key);
}
assert.equal((await post(richPath, fromPage)).status, 303);
assert.deepEqual(await storedDraft(review.slug), live);
assert.equal((await post(richPath, fromPage)).status, 409);
const olderForm = { ...article, revision: "3" };
delete olderForm["editor-version"];
assert.equal((await post(richPath, olderForm)).status, 409);
assert.deepEqual(await storedDraft(review.slug), live);
assert.equal(
  (
    await post(richPath, {
      ...fromPage,
      category: "Feature",
      revision: "3",
      action: "publish",
    })
  ).status,
  303,
);
assert.equal(Object.hasOwn(await storedDraft(review.slug), "ratings"), false);
// A pre-migration D1 entry remains available while its creator starts a fresh assessment.
const retiredRatings = {
  agency: { score: 4, reason: "Earlier agency assessment" },
  continuity: { score: 3, reason: "Earlier notes on memory" },
  rules: { score: 4.5, reason: "Earlier combined rules judgment" },
  usability: { score: 3.5, reason: "Earlier price and setup evidence" },
};
const legacy = { ...live, slug: "legacy-review", ratings: retiredRatings };
await env.DB.prepare(
  "INSERT INTO editorial_article(slug,draft_json,live_json,visibility,revision) VALUES (?,?,?,'published',1)",
)
  .bind(legacy.slug, JSON.stringify(legacy), JSON.stringify(legacy))
  .run();
const legacyPath = "/admin/articles/legacy-review/";
const legacyForm = await (await get(legacyPath)).text();
assert.match(legacyForm, /Read the previous four-axis assessment/);
assert.match(legacyForm, /Earlier price and setup evidence/);
for (const key of Object.keys(scoreValues)) {
  assert.equal(inputValue(legacyForm, "score-" + key), "");
  assert.equal(textareaValue(legacyForm, "reason-" + key), "");
}
assert.equal(
  (await post(legacyPath, { ...review, "editor-version": "2", revision: "1" }))
    .status,
  409,
);
const partial = {
  ...review,
  "score-npc": "3.5",
  "reason-npc": "NPC motives need an occasional reminder.",
  revision: "1",
};
assert.equal((await post(legacyPath, partial)).status, 303);
const partialForm = await (await get(legacyPath)).text();
assert.match(partialForm, /Earlier price and setup evidence/);
assert.equal(inputValue(partialForm, "score-npc"), "3.5");
assert.equal(inputValue(partialForm, "score-continuity"), "");
assert.deepEqual(
  (await storedDraft(legacy.slug)).previousRatings,
  retiredRatings,
);
assert.deepEqual(
  (await publishedArticles(base, env.DB)).find((a) => a.slug === legacy.slug)
    .ratings,
  retiredRatings,
);
assert.equal(
  (await post(legacyPath, { ...partial, revision: "2", action: "publish" }))
    .status,
  422,
);
assert.equal(
  (
    await post(legacyPath, {
      ...review,
      ...rubric,
      revision: "2",
      action: "publish",
    })
  ).status,
  303,
);
const rescored = (await publishedArticles(base, env.DB)).find(
  (a) => a.slug === legacy.slug,
);
assert.deepEqual(rescored.ratings, live.ratings);
assert.equal(Object.hasOwn(rescored, "previousRatings"), false);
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
  (
    await post("/api/newsletter", {
      email: "  reader@Example.com ",
      consent: "yes",
    })
  ).status,
  200,
);
assert.equal(
  (
    await post("/api/newsletter", {
      email: "reader@example.com",
      consent: "yes",
    })
  ).status,
  200,
);
const jsonSignup = (email) =>
  makeRequest("/api/newsletter", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify({ email, consent: true }),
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
assert.equal(
  (await post("/api/newsletter", { email: "no-consent@example.test" })).status,
  422,
);
for (const privacy of [{ dnt: "1" }, { "sec-gpc": "1" }]) {
  assert.equal((await post("/api/newsletter", { email: "reader@example.com", consent: "yes" }, privacy)).status, 200);
}
const crm = "/admin/newsletter/";
assert.equal((await get(crm, {})).status, 401);
const view = await (await get(crm)).text();
assert.match(view, /1 new · 2 repeat · 2 rejected · 0 removed/);
assert.ok(
  view.includes("reader@example.com") &&
    view.includes("Newsletter permission checkbox"),
);
const issueDraft = {
  draft: crypto.randomUUID(),
  subject: "A test issue",
  body: "Local delivery test.",
};
const createdIssue = await post(crm, issueDraft);
assert.equal(createdIssue.status, 303);
const issue = createdIssue.headers.get("location");
assert.ok((await (await get(issue)).text()).includes("1 queued"));
assert.equal((await post(issue, { action: "send" })).status, 503);
assert.equal((await post(crm, issueDraft)).headers.get("location"), issue);
const second = { ...issueDraft, draft: crypto.randomUUID() };
const held = (await post(crm, second)).headers.get("location");
const captured = [];
const keys = [];
const savedFetch = globalThis.fetch;
globalThis.fetch = async (target, options) => {
  assert.equal(target, "https://api.resend.com/emails");
  keys.push(options.headers["Idempotency-Key"]);
  captured.push(JSON.parse(options.body));
  return Response.json({ id: "simulated-provider-receipt" });
};
try {
  env.SCOUT_NEWSLETTER_FROM = "test@example.test";
  env.SCOUT_RESEND_API_KEY = "test";
  assert.equal((await post(issue, { action: "test" })).status, 503);
  env.SCOUT_OWNER_EMAIL = "owner@example.test";
  assert.equal((await post(issue, { action: "test" }, {})).status, 403);
  assert.equal((await post(issue, { action: "test" }, { ...auth, origin: "https://other.example" })).status, 403);
  assert.equal(captured.length, 0);
  assert.match(await (await get(issue)).text(), /Send test to owner/);
  const preview = await post(issue, { action: "test", to: "other@example.test" });
  assert.equal(preview.headers.get("location"), issue + "?test=accepted");
  assert.equal(captured.length, 1);
  assert.deepEqual(captured[0].to, ["owner@example.test"]);
  assert.equal(captured[0].subject, "[Test] A test issue");
  assert.equal(captured[0].headers, undefined);
  assert.doesNotMatch(captured[0].text, /token=/);
  assert.equal(keys[0], "scout-test-" + issueDraft.draft);
  assert.match(await (await get(issue)).text(), /1 queued/);
  captured.length = 0;
  assert.equal((await post(issue, { action: "send" }, {})).status, 403);
  assert.equal((await post(issue, { action: "send" })).status, 303);
  assert.equal((await post(issue, { action: "send" })).status, 303);
  assert.equal(captured.length, 1);
  assert.deepEqual(captured[0].to, ["reader@example.com"]);
  assert.match(captured[0].text, /unsubscribe\/\?token=[0-9a-f]{64}/);
  assert.ok((await (await get(issue)).text()).includes("1 accepted"));
  assert.notEqual(keys[0], keys[1]);
  assert.equal(captured[0].headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  globalThis.fetch = async () => new Response(null, { status: 429 });
  assert.equal((await post(held, { action: "test" })).headers.get("location"), held + "?test=unconfirmed");
  assert.match(await (await get(held)).text(), /1 queued/);
} finally {
  globalThis.fetch = savedFetch;
}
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
assert.ok((await (await get(held)).text()).includes("0 queued"));
assert.equal(
  (
    await post("/api/newsletter", {
      email: "mail-client@example.test",
      consent: "yes",
    })
  ).status,
  200,
);
const clientToken = await env.DB.prepare(
  "SELECT token FROM newsletter_member WHERE email=?",
)
  .bind("mail-client@example.test")
  .first("token");
const clientUnsub = "/unsubscribe/?token=" + clientToken;
assert.equal(
  (
    await makeRequest(clientUnsub, {
      method: "POST",
      body: new URLSearchParams({ "List-Unsubscribe": "One-Click" }),
    })
  ).status,
  200,
);
assert.equal(
  await env.DB.prepare("SELECT COUNT(*) AS n FROM newsletter_member").first(
    "n",
  ),
  0,
);
assert.equal((await get("/admin/")).status, 200);
assert.match(await (await get(crm)).text(), /2 new · 2 repeat · 2 rejected · 2 removed/);
env.DB.close();
console.log(
  "Verified CMS authorization, drafts, rich section blocks, review scores, publishing, revisions, withdrawal, newsletter signup, CSV export and unsubscribe.",
);
