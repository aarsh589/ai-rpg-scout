import { newsletterDesk } from "./newsletter-desk.js";
import {
  editorVersion,
  hasRetiredCriteria,
  formatSections,
  parseSections,
  readRatings,
  parseRatings,
} from "./editorial-content.js";
import { games, seedArticles } from "./catalog.js";
import {
  CATEGORIES,
  csvCell,
  emailAddress,
  inviteFrom,
  isEditor,
  publishedFrom,
  sameOrigin,
  saveArticle,
  subscribe,
  validInvite,
} from "./publishing-store.mjs";
import {
  articleForm,
  desk,
  esc,
  page,
  responseMessage,
} from "./editorial-views.js";

export const publishedArticles = (base, db) =>
  db ? publishedFrom(db, base) : Promise.resolve(base);
export const discordInvite = (db) =>
  db ? inviteFrom(db) : Promise.resolve(null);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const tokenPattern = /^[0-9a-f]{64}$/;
const emptyArticle = () => ({
  slug: "",
  title: "",
  category: "Guide",
  summary: "",
  date: new Date().toISOString().slice(0, 10),
  games: [],
  sections: [],
  sources: [],
});
const redirect = (path) =>
  new Response(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "private, no-store" },
  });
const denied = () =>
  responseMessage(
    "Request declined",
    "Open the form on AI RPG Scout and try again.",
    403,
  );
const missing = () =>
  responseMessage(
    "Page unavailable",
    "The editorial page could not be found.",
    404,
  );
const unavailable = () =>
  responseMessage(
    "Temporarily unavailable",
    "The publication database could not be reached. Please try again later.",
    503,
  );
const methodError = (methods) =>
  new Response("Method not allowed", {
    status: 405,
    headers: { Allow: methods, "Cache-Control": "no-store" },
  });

function toForm(article) {
  return {
    ...article,
    ratings: hasRetiredCriteria(article.ratings) ? {} : article.ratings,
    body: formatSections(article.sections),
    sources: article.sources.map((s) => `${s.label} | ${s.url}`).join("\n"),
  };
}
function fromForm(form) {
  return Object.fromEntries([
    ...["title", "slug", "category", "summary", "date", "body", "sources"].map(
      (name) => [name, (form.get(name) || "").trim()],
    ),
    ["games", [...new Set(form.getAll("games"))]],
    ["ratings", readRatings(form)],
  ]);
}
function parseArticle(raw, slug, validateLive) {
  const { title, category, summary, date } = raw;
  if (!slugPattern.test(slug) || slug.length > 120 || slug === "new")
    throw Error(
      "Choose a URL slug using lowercase letters, digits and single hyphens.",
    );
  if (!title || title.length > 190 || summary.length > 650)
    throw Error(
      "Enter a title of up to 190 characters and a summary of up to 650 characters.",
    );
  if (!CATEGORIES.includes(category))
    throw Error("Select a category from the list.");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error("Enter a valid publication date.");
  if (validateLive && date > new Date().toISOString().slice(0, 10))
    throw Error(
      "Choose today or an earlier publication date before publishing.",
    );
  if (raw.games.some((slug) => !games.some((game) => game.slug === slug)))
    throw Error("Select games in the directory.");
  if (raw.body.length > 60000 || raw.sources.length > 18000)
    throw Error("The article or its source list is too long for one entry.");
  const sections = parseSections(raw.body, validateLive);
  let ratings;
  if (category === "Review") {
    if (validateLive && !raw.games.length)
      throw Error("Select the game being reviewed before publishing.");
    ratings = parseRatings(raw.ratings, validateLive);
  }
  const sources = raw.sources
    .split(/\r?\n/)
    .filter((x) => x.trim())
    .map((line) => {
      const separator = line.lastIndexOf(" | ");
      const label = line.slice(0, separator).trim();
      const url = line.slice(separator + 3).trim();
      let source;
      try {
        source = new URL(url);
      } catch {}
      if (
        separator < 1 ||
        !label ||
        !source ||
        !["https:", "http:"].includes(source.protocol) ||
        source.username ||
        source.password
      )
        throw Error(
          "Give each source a label, a spaced | separator and a full web URL.",
        );
      return { label, url };
    });
  if (validateLive && (!summary || !sections.length || !sources.length))
    throw Error(
      "Add a short summary, at least one section and a source before publishing.",
    );
  return {
    slug,
    title,
    category,
    summary,
    date,
    games: raw.games,
    sections,
    sources,
    ...(ratings ? { ratings } : {}),
  };
}
async function readBody(request, max) {
  if (Number(request.headers.get("content-length")) > max) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let size = 0,
    text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}
async function newsletter(request, db) {
  if (request.method !== "POST") return methodError("POST");
  const type = request.headers.get("content-type")?.split(";")[0];
  const json = type === "application/json";
  function reply(message, status = 200) {
    return json
      ? Response.json(
          { message },
          { status, headers: { "Cache-Control": "no-store" } },
        )
      : responseMessage(
          status === 200 ? "Newsletter signup" : "Check your signup",
          message,
          status,
        );
  }
  if (!sameOrigin(request))
    return reply(
      "Open the newsletter form on AI RPG Scout and try again.",
      403,
    );
  if (!db)
    return reply(
      "Signup is temporarily unavailable. Please try again later.",
      503,
    );
  if (!json && type !== "application/x-www-form-urlencoded")
    return reply("Use the email signup form to subscribe.", 415);
  const body = await readBody(request, 4096);
  if (body === null) return reply("Enter one email address.", 413);
  let value, consent;
  try {
    const fields = json
      ? JSON.parse(body)
      : Object.fromEntries(new URLSearchParams(body));
    value = fields?.email;
    consent = json ? fields?.consent === true : fields?.consent === "yes";
  } catch {
    return reply("Enter a valid email address.", 400);
  }
  const email = emailAddress(value);
  if (!email) return reply("Enter a valid email address.", 422);
  if (!consent)
    return reply("Select the newsletter permission box to subscribe.", 422);
  try {
    await subscribe(db, email);
  } catch {
    return reply("Signup could not be saved. Please try again later.", 503);
  }
  return reply("You’re on the Scout newsletter list.");
}
async function unsubscribe(request, db, token) {
  if (!tokenPattern.test(token))
    return responseMessage(
      "Invalid unsubscribe link",
      "Use the personal unsubscribe link in your newsletter.",
      400,
    );
  if (request.method === "GET")
    return page(
      "Unsubscribe",
      `<h1>Unsubscribe</h1><p>Remove your address from the AI RPG Scout newsletter list.</p><form method="post"><input type="hidden" name="token" value="${esc(token)}"><button>Unsubscribe from the newsletter</button></form>`,
    );
  if (request.method !== "POST") return methodError("GET, POST");
  const body = await readBody(request, 1024);
  const fields = new URLSearchParams(body || "");
  const providerRequest = fields.get("List-Unsubscribe") === "One-Click";
  const confirmedForm = sameOrigin(request) && fields.get("token") === token;
  if (!providerRequest && !confirmedForm) return denied();
  await db
    .prepare("DELETE FROM newsletter_member WHERE token = ?")
    .bind(token)
    .run();
  return responseMessage(
    "Unsubscribed",
    "This unsubscribe link is complete. You can sign up again on the homepage.",
    200,
  );
}
async function csvExport(db, origin) {
  const encoder = new TextEncoder();
  let lastEmail = "",
    first = true;
  const stream = new ReadableStream({
    async pull(controller) {
      if (first) {
        first = false;
        controller.enqueue(
          encoder.encode(
            "email,subscribed_utc,consent_version,unsubscribe_url\r\n",
          ),
        );
        return;
      }
      const { results } = await db
        .prepare(
          "SELECT email, joined_at, consent_version, token FROM newsletter_member WHERE email > ? ORDER BY email LIMIT 250",
        )
        .bind(lastEmail)
        .all();
      if (!results.length) {
        controller.close();
        return;
      }
      const lines = results
        .map((r) =>
          [
            r.email,
            r.joined_at,
            r.consent_version,
            `${origin}/unsubscribe/?token=${r.token}`,
          ]
            .map(csvCell)
            .join(","),
        )
        .join("\r\n");
      lastEmail = results.at(-1).email;
      controller.enqueue(encoder.encode(lines + "\r\n"));
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="scout-newsletter.csv"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
async function editor(request, env, url, path) {
  const db = env.DB;
  if (!isEditor(request, env.SCOUT_EDITOR_EMAIL)) {
    if (
      request.method === "GET" &&
      !request.headers.get("oai-authenticated-user-id")
    ) {
      const target = url.pathname + url.search;
      return page(
        "Editorial sign-in",
        `<h1>Editorial desk</h1><p>Sign in with the publication’s editor account to manage articles and newsletter subscribers.</p><a class="button" target="_top" href="/signin-with-chatgpt?return_to=${encodeURIComponent(target)}">Sign in with ChatGPT</a>`,
        401,
      );
    }
    return responseMessage(
      "Editor access required",
      "This page is available to the publication’s editor account.",
      403,
    );
  }
  if (!db) return unavailable();
  if (request.method === "POST" && !sameOrigin(request)) return denied();
  if (path === "/admin/newsletter" || path.startsWith("/admin/newsletter/"))
    return newsletterDesk(request, env, url, path, readBody);
  if (path === "/admin/newsletter.csv")
    return request.method === "GET"
      ? csvExport(db, url.origin)
      : methodError("GET");
  if (path === "/admin/community") {
    if (request.method !== "POST") return methodError("POST");
    const body = await readBody(request, 1024);
    if (body === null)
      return responseMessage(
        "Invalid invite",
        "Use a Discord invite URL.",
        422,
      );
    const invite = validInvite(
      (new URLSearchParams(body).get("invite") || "").trim(),
    );
    if (invite === null)
      return responseMessage(
        "Invalid invite",
        "Enter an HTTPS discord.gg or discord.com/invite link.",
        422,
      );
    await db
      .prepare(
        "INSERT INTO scout_setting (name,value) VALUES ('discord_invite',?) ON CONFLICT(name) DO UPDATE SET value=excluded.value",
      )
      .bind(invite)
      .run();
    return redirect("/admin/?saved=community#community");
  }
  const base = seedArticles();
  if (path === "/admin") {
    if (request.method !== "GET") return methodError("GET");
    const [{ results }, count, invite] = await Promise.all([
      db
        .prepare(
          "SELECT slug, draft_json, live_json, visibility FROM editorial_article",
        )
        .all(),
      db
        .prepare("SELECT count(*) AS total FROM newsletter_member")
        .first("total"),
      discordInvite(db),
    ]);
    const entries = new Map(
      base.map((a) => [a.slug, { ...a, state: "Published" }]),
    );
    for (const r of results) {
      const draft = JSON.parse(r.draft_json);
      const state =
        r.visibility === "published"
          ? r.live_json === r.draft_json
            ? "Published"
            : "Unpublished changes"
          : r.visibility === "inherit" && entries.has(r.slug)
            ? "Unpublished changes"
            : "Draft";
      entries.set(r.slug, { ...draft, state });
    }
    return desk(
      [...entries.values()].sort((a, b) => a.title.localeCompare(b.title)),
      count,
      invite,
      url.searchParams.get("saved"),
    );
  }
  const match = /^\/admin\/articles\/([a-z0-9-]+)$/.exec(path);
  if (!match) return missing();
  const key = match[1],
    creating = key === "new";
  const baseArticle = base.find((a) => a.slug === key);
  const row = creating
    ? null
    : await db
        .prepare("SELECT * FROM editorial_article WHERE slug = ?")
        .bind(key)
        .first();
  if (!creating && !row && !baseArticle) return missing();
  const visible =
    row?.visibility === "published" ||
    (row?.visibility !== "withdrawn" && Boolean(baseArticle));
  const current = row
    ? JSON.parse(row.draft_json)
    : baseArticle || emptyArticle();
  const previousRatings =
    current.previousRatings ||
    (hasRetiredCriteria(current.ratings) ? current.ratings : null);
  const options = {
    creating,
    slug: key,
    revision: row?.revision || 0,
    games,
    visible,
    previousRatings,
  };
  if (request.method === "GET") {
    const states = {
      draft: "Draft saved.",
      publish: "Article published.",
      withdraw: "Article withdrawn. Your draft is saved.",
    };
    return articleForm(toForm(current), {
      ...options,
      message: Object.hasOwn(states, url.searchParams.get("saved"))
        ? states[url.searchParams.get("saved")]
        : "",
    });
  }
  if (request.method !== "POST") return methodError("GET, POST");
  const body = await readBody(request, 320000);
  if (body === null)
    return responseMessage(
      "Article too large",
      "Shorten the article or source list and try again.",
      413,
    );
  const form = new URLSearchParams(body),
    raw = fromForm(form),
    revision = Number(form.get("revision"));
  const action = form.get("action");
  const slug = creating
    ? raw.slug ||
      raw.title
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    : key;
  function reject(message, status = 422) {
    return articleForm(raw, {
      ...options,
      revision,
      message,
      error: true,
      status,
    });
  }
  if (
    !["draft", "publish", "withdraw"].includes(action) ||
    !form.has("revision") ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    (creating && (revision !== 0 || action === "withdraw"))
  )
    return reject(
      "Open the article again and use one of the editorial actions.",
    );
  if (creating && base.some((x) => x.slug === slug))
    return reject(
      "That URL belongs to an existing article. Choose a different URL slug.",
      409,
    );
  if (
    form.get("editor-version") !== editorVersion &&
    (raw.category === "Review" ||
      current.ratings ||
      current.sections.some((section) => section.artifact))
  ) {
    return page(
      "Reopen the updated editor",
      `<h1>Reopen the updated editor</h1><p>Your older form cannot display this article’s ratings or section blocks. Use your browser’s Back button to copy your changes, then <a href="/admin/articles/${encodeURIComponent(key)}/">open the current editor</a> to apply them.</p>`,
      409,
    );
  }
  let article;
  try {
    article = parseArticle(raw, slug, action === "publish");
    if (
      previousRatings &&
      action !== "publish" &&
      article.category === "Review"
    ) {
      article.previousRatings = previousRatings;
    }
  } catch (e) {
    return reject(e.message);
  }
  const saved = await saveArticle(db, {
    article,
    revision,
    visibility:
      action === "publish"
        ? "published"
        : action === "withdraw"
          ? "withdrawn"
          : null,
  });
  if (!saved)
    return reject(
      creating
        ? "That URL slug is already in use. Choose another."
        : "Another edit was saved first. Copy your changes, reopen the article and reconcile the versions.",
      409,
    );
  return redirect(`/admin/articles/${slug}/?saved=${action}`);
}

export async function editorialRoutes(request, env) {
  const url = new URL(request.url),
    path = url.pathname.replace(/\/+$/, "");
  if (path === "/api/newsletter") return newsletter(request, env.DB);
  if (
    path !== "/unsubscribe" &&
    path !== "/admin" &&
    !path.startsWith("/admin/")
  )
    return null;
  try {
    if (path === "/unsubscribe")
      return env.DB
        ? await unsubscribe(
            request,
            env.DB,
            url.searchParams.get("token") || "",
          )
        : unavailable();
    return await editor(request, env, url, path);
  } catch (error) {
    console.error(
      "Editorial database operation failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return unavailable();
  }
}
