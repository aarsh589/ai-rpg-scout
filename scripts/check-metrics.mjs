import assert from "node:assert/strict";
import { openLocalDatabase } from "./local-d1.mjs";
import { countPageView, metricsReport } from "../lib/metrics.js";
import { editorialRoutes } from "../lib/editorial.js";

const db = openLocalDatabase(":memory:");
const secret = crypto.randomUUID();
const env = {
  DB: db,
  SCOUT_METRICS_TOKEN: secret,
  SCOUT_EDITOR_EMAIL: "editor@example.test",
};
const origin = "https://airpgscout.com";
const article = "/articles/novelai-review/";
async function view({ path = article, headers = {}, method = "GET" } = {}) {
  const url = new URL(path, origin);
  return countPageView(
    new Request(url, {
      method,
      headers: { "user-agent": "Mozilla/5.0", ...headers },
    }),
    db,
    url,
    url.pathname,
  );
}
async function report(query = "", token = secret) {
  const url = new URL("/api/hermes/metrics" + query, origin);
  return metricsReport(
    new Request(url, { headers: { authorization: "Bearer " + token } }),
    env,
    url,
  );
}
await view({ headers: { referer: "https://chatgpt.com/c/private" } });
await view({ path: article + "?utm_source=chatgpt.com&token=secret" });
await view({
  headers: { referer: "https://chatgpt.com.example.test/private" },
});
await view({
  headers: { referer: "https://www.airpgscout.com/member/sensitive" },
});
for (const headers of [
  { DNT: "1" },
  { "Sec-GPC": "1" },
  { "Sec-Purpose": "prefetch;prerender" },
  { "user-agent": "Googlebot" },
  { "user-agent": "Mozilla/5.0 (compatible; ChatGPT-User/1.0)" },
  { "sec-fetch-dest": "image" },
])
  await view({ headers });
await view({ method: "HEAD" });
assert.equal((await report("", "wrong")).status, 401);
assert.equal((await report("?days=200")).status, 400);
assert.equal((await report("?cursor=bad")).status, 400);
const result = await (await report()).json();
assert.equal(
  result.rows.reduce((s, r) => s + r.views, 0),
  4,
);
assert.ok(
  result.rows.every((r) => r.path === article && /^[0-9-]{10}$/.test(r.day)),
);
assert.equal(result.rows.find((r) => r.source === "chatgpt").views, 2);
assert.equal(result.rows.find((r) => r.source === "other_referral").views, 1);
assert.equal(result.rows.find((r) => r.source === "internal").views, 1);
assert.equal(result.search_rankings.status, "unconnected");
for (let i = 0; i < 510; i++)
  await view({ path: "/articles/sample-" + i + "/" });
const first = await (await report()).json();
assert.equal(first.rows.length, 500);
const second = await (
  await report("?cursor=" + encodeURIComponent(first.next_cursor))
).json();
assert.equal(second.rows.length, 13);
assert.equal(second.next_cursor, null);
assert.equal(
  new Set(
    [...first.rows, ...second.rows].map((r) =>
      [r.day, r.path, r.source].join("|"),
    ),
  ).size,
  513,
);
const admin = origin + "/admin/metrics/";
assert.equal((await editorialRoutes(new Request(admin), env)).status, 401);
const desk = await editorialRoutes(
  new Request(admin, {
    headers: {
      "oai-authenticated-user-id": "reader",
      "oai-authenticated-user-email": "editor@example.test",
    },
  }),
  env,
);
assert.equal(desk.status, 200);
assert.ok((await desk.text()).includes("ChatGPT"));
db.close();
console.log(
  "Verified private page-view aggregates, referral attribution, privacy signals, read-only reporting and owner access.",
);
