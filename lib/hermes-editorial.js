import { parseArticle, readBody, slugPattern } from "./article-service.js";
import { games, seedArticles } from "./catalog.js";
import { publishedFrom } from "./publishing-store.mjs";
import { criteria } from "./rubric.js";

const basePath = "/api/hermes/commissions";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
};
const reply = (value, status = 200) =>
  Response.json(value, { status, headers });

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function requireValue(condition, status, message) {
  if (!condition) throw new ApiError(status, message);
}

async function roleOf(request, env) {
  const values = [env.SCOUT_EDITOR_TOKEN, env.SCOUT_WRITER_TOKEN];
  requireValue(
    values.every((v) => typeof v === "string" && v.length >= 32) &&
      values[0] !== values[1],
    503,
    "Editorial automation is not configured.",
  );
  const match = /^Bearer ([^\s]{32,512})$/.exec(
    request.headers.get("Authorization") || "",
  );
  requireValue(match, 401, "A Scout service credential is required.");
  const hash = async (value) =>
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    );
  const [submitted, editor, writer] = await Promise.all(
    [match[1], ...values].map(hash),
  );
  function matches(expected) {
    let different = 0;
    for (let i = 0; i < expected.length; i++)
      different |= submitted[i] ^ expected[i];
    return different === 0;
  }
  const isEditor = matches(editor),
    isWriter = matches(writer);
  requireValue(isEditor || isWriter, 401, "Invalid Scout service credential.");
  return isEditor ? "editor" : "writer";
}

function clean(value, max, label) {
  requireValue(
    typeof value === "string" && value.trim().length > 0 && value.length <= max,
    422,
    "Enter " + label + " within " + max + " characters.",
  );
  return value.trim();
}

function articleFromPayload(raw, slug) {
  requireValue(
    raw &&
      typeof raw === "object" &&
      ["title", "summary", "category", "body", "sources", "date"].every(
        (k) => typeof raw[k] === "string",
      ) &&
      Array.isArray(raw.games) &&
      raw.games.every((g) => typeof g === "string"),
    422,
    "Enter valid article fields, source lines and game slugs.",
  );
  const ratings = {};
  if (raw.category === "Review") {
    for (const { key } of criteria) {
      const field = raw.ratings?.[key];
      requireValue(
        field &&
          ["string", "number"].includes(typeof field.score) &&
          typeof field.reason === "string",
        422,
        "Each review criterion needs a score and a reason.",
      );
      ratings[key] = {
        score: String(field.score).trim(),
        reason: field.reason.trim(),
      };
    }
  }
  try {
    return parseArticle(
      {
        ...raw,
        title: raw.title.trim(),
        summary: raw.summary.trim(),
        games: [...new Set(raw.games)],
        ratings,
      },
      slug,
      true,
    );
  } catch (error) {
    throw new ApiError(422, error.message);
  }
}

function describe(row) {
  return {
    id: row.id,
    slug: row.slug,
    state: row.state,
    revision: row.revision,
    brief: row.brief,
    feedback: row.feedback,
    evidence: row.evidence,
    draft: JSON.parse(row.draft_json),
    baseArticle: JSON.parse(row.base_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function requireRow(db, id) {
  const row = await db
    .prepare("SELECT * FROM hermes_commission WHERE id=?")
    .bind(id)
    .first();
  requireValue(row, 404, "Commission not found.");
  return row;
}
const conflict =
  "The article or commission changed. Read the current revision before continuing.";

async function createCommission(db, payload) {
  const slug = clean(payload.slug, 120, "a slug");
  requireValue(
    slugPattern.test(slug) && slug !== "new",
    422,
    "Use a lowercase hyphen-separated slug.",
  );
  const brief = clean(payload.brief, 12000, "the editorial brief");
  const existing = await db
    .prepare("SELECT * FROM editorial_article WHERE slug=?")
    .bind(slug)
    .first();
  requireValue(
    !existing ||
      (existing.visibility === "published" &&
        existing.draft_json === existing.live_json),
    409,
    "An owner draft or withdrawn article already uses this slug.",
  );
  const base = existing
    ? JSON.parse(existing.live_json)
    : seedArticles().find((a) => a.slug === slug);
  const id = crypto.randomUUID();
  const result = await db
    .prepare(
      "INSERT OR IGNORE INTO hermes_commission(id,slug,brief,base_revision,base_json) VALUES(?,?,?,?,?)",
    )
    .bind(
      id,
      slug,
      brief,
      existing?.revision || 0,
      base ? JSON.stringify(base) : null,
    )
    .run();
  requireValue(
    result.meta.changes,
    409,
    "An active commission already owns this slug.",
  );
  return reply({ commission: describe(await requireRow(db, id)) }, 201);
}

async function publish(db, row, feedback) {
  // D1 executes both statements in one transaction. The CMS write is gated by
  // both the submitted revision and the human editor's version at commission time.
  const [articleWrite, decision] = await db.batch([
    db
      .prepare(
        `INSERT INTO editorial_article(slug,draft_json,live_json,visibility,revision)
      SELECT slug,draft_json,draft_json,'published',1 FROM hermes_commission
      WHERE id=? AND revision=? AND state='submitted' AND
        (base_revision=0 OR EXISTS(SELECT 1 FROM editorial_article WHERE slug=? AND revision=?))
      ON CONFLICT(slug) DO UPDATE SET draft_json=excluded.draft_json, live_json=excluded.live_json,
        visibility='published', revision=editorial_article.revision+1
      WHERE editorial_article.revision=?`,
      )
      .bind(
        row.id,
        row.revision,
        row.slug,
        row.base_revision,
        row.base_revision,
      ),
    db
      .prepare(
        `UPDATE hermes_commission SET state='published', feedback=?, revision=revision+1, updated_at=CURRENT_TIMESTAMP
      WHERE id=? AND revision=? AND state='submitted' AND changes()=1`,
      )
      .bind(feedback, row.id, row.revision),
  ]);
  requireValue(
    articleWrite.meta.changes && decision.meta.changes,
    409,
    conflict,
  );
}

async function sendOwnerEmail(env, payload) {
  requireValue(payload && typeof payload === "object" && !Array.isArray(payload), 422, "Expected an object.");
  requireValue(Object.keys(payload).every(key => ["event", "subject", "text"].includes(key)), 422, "Only event, subject and text are accepted.");
  const event = clean(payload.event, 120, "a stable event ID");
  requireValue(/^[a-z0-9][a-z0-9./:_-]*$/.test(event), 422, "Use a lowercase event ID.");
  const subject = clean(payload.subject, 140, "a subject");
  requireValue(!/[\r\n]/.test(subject), 422, "Use a single-line subject.");
  const text = clean(payload.text, 12000, "a plain-text report");
  const to = env.SCOUT_OWNER_EMAIL;
  requireValue(typeof to === "string" && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to) && env.SCOUT_OWNER_MAIL?.send, 503, "Configure the verified owner address and the outbound email binding.");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([to, subject, text])));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  // Claim the event before submitting externally. A lost provider response must
  // be reconciled in the mail log before anyone retries it.
  const claim = await env.DB.prepare(
    `INSERT OR IGNORE INTO hermes_owner_email(event_key,payload_hash)
     SELECT ?,? WHERE (SELECT COUNT(*) FROM hermes_owner_email
     WHERE created_at >= datetime('now','-1 day')) < 12`
  ).bind(event, hash).run();
  if (!claim.meta.changes) {
    const previous = await env.DB.prepare("SELECT * FROM hermes_owner_email WHERE event_key=?").bind(event).first();
    requireValue(previous, 429, "Owner notification limit reached. Try again later.");
    requireValue(previous.payload_hash === hash, 409, "This event ID already belongs to a different message.");
    requireValue(previous.accepted, 409, "Submission in progress or uncertain. Check the provider log before retrying.");
    return reply({event, state: "accepted", messageId: previous.provider_id});
  }
  let result;
  try {
    result = await env.SCOUT_OWNER_MAIL.send({
      from: {email: "editor@airpgscout.com", name: "AI RPG Scout Editor-in-Chief"},
      to, subject, text,
    });
  } catch (error) {
    // These are pre-submission failures documented by the email provider.
    if (["E_SENDER_DOMAIN_NOT_AVAILABLE", "E_SENDER_NOT_VERIFIED", "E_RECIPIENT_NOT_ALLOWED", "E_RATE_LIMIT_EXCEEDED"].includes(error?.code)) {
      await env.DB.prepare("DELETE FROM hermes_owner_email WHERE event_key=? AND accepted=0").bind(event).run();
      throw new ApiError(503, "Mail provider refused the submission: " + error.code);
    }
    throw new ApiError(503, "Email submission unconfirmed. Compare the provider log before retrying.");
  }
  const messageId = result?.messageId || null;
  await env.DB.prepare("UPDATE hermes_owner_email SET accepted=1,provider_id=? WHERE event_key=?").bind(messageId, event).run();
  return reply({event, state: "accepted", messageId});
}

async function handle(request, env, path) {
  const role = await roleOf(request, env);
  const db = env.DB;
  requireValue(db, 503, "The publication database is unavailable.");
  if (path === "/api/hermes/owner-email") {
    requireValue(role === "editor", 403, "Only the editor can notify the owner.");
    requireValue(request.method === "POST", 405, "Use POST.");
    requireValue(request.headers.get("Content-Type")?.split(";")[0] === "application/json", 415, "Use application/json.");
    const body = await readBody(request, 30000);
    requireValue(body !== null, 413, "Owner notification is too large.");
    let payload;
    try { payload = JSON.parse(body); } catch { throw new ApiError(400, "Invalid JSON."); }
    return sendOwnerEmail(env, payload);
  }
  if (path === "/api/hermes/catalogue" && request.method === "GET") {
    const articles = await publishedFrom(db, seedArticles());
    return reply({
      games: games.map(({ slug, name, official }) => ({
        slug,
        name,
        official,
      })),
      articles: articles.map(
        ({ slug, title, summary, category, date, games }) => ({
          slug,
          title,
          summary,
          category,
          date,
          games,
        }),
      ),
    });
  }
  const match =
    /^\/api\/hermes\/commissions(?:\/([\da-f-]{36})(?:\/(draft|decision))?)?$/.exec(
      path,
    );
  requireValue(match, 404, "Unknown editorial route.");
  const [, id, action] = match;
  if (request.method === "GET" && !action) {
    if (id) return reply({ commission: describe(await requireRow(db, id)) });
    const { results } = await db
      .prepare(
        "SELECT id,slug,state,revision,brief,updated_at AS updatedAt FROM hermes_commission ORDER BY CASE WHEN state IN ('commissioned','submitted','revise') THEN 0 ELSE 1 END, updated_at DESC,id LIMIT 200",
      )
      .all();
    return reply({ commissions: results });
  }
  requireValue(
    request.method === "POST" && (!id || action),
    405,
    "Method not supported.",
  );
  requireValue(
    role === (action === "draft" ? "writer" : "editor"),
    403,
    "This service role cannot perform the requested operation.",
  );
  requireValue(
    request.headers.get("Content-Type")?.split(";")[0] === "application/json",
    415,
    "Use application/json.",
  );
  const body = await readBody(request, 320000);
  requireValue(body !== null, 413, "Editorial request is too large.");
  let payload;
  try {
    payload = JSON.parse(body);
  } catch {
    throw new ApiError(400, "Invalid JSON.");
  }
  requireValue(
    payload && typeof payload === "object" && !Array.isArray(payload),
    422,
    "Expected an object.",
  );
  if (!id) return createCommission(db, payload);
  const row = await requireRow(db, id);
  if (
    action === "decision" &&
    payload.decision === "publish" &&
    row.state === "published" &&
    payload.revision === row.revision - 1
  )
    return reply({ commission: describe(row) });
  requireValue(payload.revision === row.revision, 409, conflict);
  if (action === "draft") {
    requireValue(
      ["commissioned", "revise"].includes(row.state),
      409,
      "This commission is not awaiting a draft.",
    );
    const article = articleFromPayload(payload.article, row.slug);
    const evidence = clean(payload.evidence, 20000, "the evidence notes");
    const result = await db
      .prepare(
        "UPDATE hermes_commission SET state='submitted', draft_json=?, evidence=?, revision=revision+1, updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?",
      )
      .bind(JSON.stringify(article), evidence, id, row.revision)
      .run();
    requireValue(result.meta.changes, 409, conflict);
  } else {
    requireValue(
      ["publish", "revise", "reject"].includes(payload.decision),
      422,
      "Choose publish, revise or reject.",
    );
    requireValue(
      row.state === "submitted" ||
        (payload.decision === "reject" &&
          ["commissioned", "revise"].includes(row.state)),
      409,
      "This commission is not awaiting that decision.",
    );
    const feedback = clean(
      payload.feedback,
      8000,
      "an editorial decision reason",
    );
    if (payload.decision === "publish") await publish(db, row, feedback);
    else {
      const result = await db
        .prepare(
          "UPDATE hermes_commission SET state=?, feedback=?, revision=revision+1, updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?",
        )
        .bind(
          payload.decision === "reject" ? "rejected" : "revise",
          feedback,
          id,
          row.revision,
        )
        .run();
      requireValue(result.meta.changes, 409, conflict);
    }
  }
  return reply({ commission: describe(await requireRow(db, id)) });
}

export async function hermesRoutes(request, env, path) {
  try {
    return await handle(request, env, path);
  } catch (error) {
    if (error instanceof ApiError)
      return reply({ error: error.message }, error.status);
    console.error("Hermes editorial API failed", error.name);
    return reply(
      { error: "The editorial service is temporarily unavailable." },
      503,
    );
  }
}
