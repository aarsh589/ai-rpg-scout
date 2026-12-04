import { esc, page } from "./editorial-views.js";

const sources = {
  chatgpt: ["chatgpt.com", "chat.openai.com"],
  perplexity: ["perplexity.ai"],
  gemini: ["gemini.google.com"],
  copilot: ["copilot.microsoft.com"],
  claude: ["claude.ai"],
  google: [
    "google.com",
    "google.co.uk",
    "google.dk",
    "google.de",
    "google.ca",
    "google.com.au",
    "google.co.in",
  ],
  bing: ["bing.com"],
  duckduckgo: ["duckduckgo.com"],
};
const firstParty = [
  "ai-rpg-scout.betterwood6.chatgpt.site",
  "airpgscout.com",
  "www.airpgscout.com",
];
const reportSize = 500;
const dayMs = 86400000;
const dayOf = (date) => new Date(date).toISOString().slice(0, 10);

function classify(host) {
  // Compare only service domains. Never persist an incoming hostname or URL.
  for (const [label, domains] of Object.entries(sources))
    if (
      domains.some((domain) => host === domain || host.endsWith("." + domain))
    )
      return label;
  return undefined;
}

function sourceOf(request, url) {
  const hint = url.searchParams.get("utm_source")?.toLowerCase();
  if (hint && (Object.hasOwn(sources, hint) || classify(hint)))
    return Object.hasOwn(sources, hint) ? hint : classify(hint);
  const ref = request.headers.get("referer");
  if (!ref) return "direct_or_unknown";
  try {
    const host = new URL(ref).hostname.toLowerCase();
    if (host === url.hostname || firstParty.includes(host)) return "internal";
    return classify(host) || "other_referral";
  } catch {
    return "direct_or_unknown";
  }
}

// Call only after routing has confirmed a public HTML page exists.
export async function countPageView(request, db, url, path) {
  if (!db || request.method !== "GET") return;
  const h = request.headers,
    ua = h.get("user-agent") || "";
  const destination = h.get("sec-fetch-dest");
  if (
    !ua ||
    h.get("dnt") === "1" ||
    h.get("sec-gpc") === "1" ||
    /bot|crawler|spider|preview|chatgpt-user|claude-user|perplexity-user|google-inspectiontool|headless|curl\/|wget\/|lighthouse|python-requests|facebookexternalhit|slurp|monitoring/i.test(
      ua,
    ) ||
    /prefetch|prerender/i.test(
      (h.get("purpose") || "") + " " + (h.get("sec-purpose") || ""),
    ) ||
    (destination && destination !== "document")
  )
    return;
  const canonical =
    "/" + path.split("/").filter(Boolean).join("/") + (path === "/" ? "" : "/");
  try {
    await db
      .prepare(
        `INSERT INTO page_view_daily (day,path,source,views) VALUES (?,?,?,1)
      ON CONFLICT(day,path,source) DO UPDATE SET views=views+1`,
      )
      .bind(dayOf(Date.now()), canonical, sourceOf(request, url))
      .run();
  } catch {
    console.warn("Scout page-view count unavailable.");
  }
}

function json(data, status = 200, extra = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
      ...extra,
    },
  });
}

function allowReader(request, secret) {
  if (typeof secret !== "string" || secret.length < 32) return false;
  const expected = "Bearer " + secret,
    provided = request.headers.get("authorization");
  if (!provided || expected.length !== provided.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++)
    diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function period(url) {
  const raw = url.searchParams.get("days") ?? "28";
  if (!/^([1-9]|[1-8][0-9]|90)$/.test(raw)) return null;
  const now = Date.now();
  return { from: dayOf(now - (Number(raw) - 1) * dayMs), to: dayOf(now) };
}

export async function metricsReport(request, env, url) {
  if (request.method !== "GET")
    return json({ error: "Use GET." }, 405, { Allow: "GET" });
  if (!allowReader(request, env.SCOUT_METRICS_TOKEN))
    return json({ error: "Metrics access required." }, 401);
  if (!env.DB) return json({ error: "Metrics storage is unavailable." }, 503);
  const range = period(url);
  if (!range)
    return json(
      { error: "days must be a whole number between 1 and 90." },
      400,
    );
  const cursor = url.searchParams.get("cursor");
  let after = ["", "", ""];
  if (cursor !== null) {
    try {
      if (cursor.length > 2000) throw new Error();
      const parts = JSON.parse(atob(cursor));
      if (
        !Array.isArray(parts) ||
        parts.length !== 5 ||
        parts[0] !== url.searchParams.get("days") ||
        !parts.slice(1).every((v) => typeof v === "string") ||
        !/^\d{4}-\d{2}-\d{2}$/.test(parts[1]) ||
        parts[1] > range.to ||
        parts[2] > parts[1]
      )
        throw new Error();
      range.to = parts[1];
      range.from = dayOf(
        Date.parse(range.to + "T00:00:00Z") -
          (Number(parts[0] ?? 28) - 1) * dayMs,
      );
      after = parts.slice(2);
    } catch {
      return json({ error: "Invalid cursor for this period." }, 400);
    }
  }
  try {
    const { results } = await env.DB.prepare(
      `SELECT day,path,source,views FROM page_view_daily
      WHERE day BETWEEN ? AND ? AND (day,path,source) > (?,?,?) ORDER BY day,path,source LIMIT ?`,
    )
      .bind(range.from, range.to, ...after, reportSize + 1)
      .all();
    const rows = results.slice(0, reportSize);
    const last = rows.at(-1);
    const next =
      results.length > rows.length
        ? btoa(
            JSON.stringify([
              url.searchParams.get("days"),
              range.to,
              last.day,
              last.path,
              last.source,
            ]),
          )
        : null;
    return json({
      metric: "pageviews",
      timezone: "UTC",
      ...range,
      rows,
      next_cursor: next,
      search_rankings: { status: "unconnected" },
      ai_citations: { status: "unconnected" },
      description:
        "Eligible public HTML page requests. Counts include repeat views. AI referral categories use an identifiable referrer or source tag. The current UTC day is partial.",
    });
  } catch {
    return json({ error: "Metrics report temporarily unavailable." }, 503);
  }
}

export async function metricsDesk(request, db, url) {
  if (request.method !== "GET")
    return new Response(null, { status: 405, headers: { Allow: "GET" } });
  const range = period(url);
  if (!range)
    return page("Invalid period", "<h1>Choose 1 to 90 days</h1>", 400);
  const results = await Promise.all([
    db
      .prepare(
        `SELECT path,SUM(views) AS views FROM page_view_daily WHERE day BETWEEN ? AND ? GROUP BY path ORDER BY views DESC,path`,
      )
      .bind(range.from, range.to)
      .all(),
    db
      .prepare(
        `SELECT source,SUM(views) AS views FROM page_view_daily WHERE day BETWEEN ? AND ? GROUP BY source ORDER BY views DESC,source`,
      )
      .bind(range.from, range.to)
      .all(),
  ]);
  const [pages, referrals] = results.map((r) => r.results);
  const labels = {
    direct_or_unknown: "Direct or unknown",
    other_referral: "Other referral",
    internal: "Within Scout",
    chatgpt: "ChatGPT",
    perplexity: "Perplexity",
    gemini: "Gemini",
    copilot: "Copilot",
    claude: "Claude",
    google: "Google",
    bing: "Bing",
    duckduckgo: "DuckDuckGo",
  };
  const list = (items, field) =>
    items.length
      ? `<ul class="article-list">${items.map((row) => `<li>${esc(field === "source" ? labels[row.source] || row.source : row.path)} <strong>${Number(row.views).toLocaleString("en")} views</strong></li>`).join("")}</ul>`
      : "<p>No recorded views in this period.</p>";
  return page(
    "Page views",
    `<p><a href="/admin/">Editorial desk</a></p><h1>Page views</h1><p>${range.from} through ${range.to} UTC, including today so far.</p><p><a href="?days=7">7 days</a> · <a href="?days=28">28 days</a> · <a href="?days=90">90 days</a></p><p>Each eligible visit to a public page adds one view. Returning to the same page can add another. Known crawlers and visitors with supported privacy signals are excluded.</p><section class="panel"><h2>Views by page</h2>${list(pages, "path")}</section><section class="panel"><h2>Views by referral source</h2><p>An AI referral appears when a link identifies the service that sent the reader. Links without an identifier may appear under direct or unknown.</p>${list(referrals, "source")}</section>`,
  );
}
