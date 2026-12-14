export const CATEGORIES = ["Review", "Guide", "Feature", "Comparison", "News"];

// A saved draft can coexist with the version readers currently see. Bundled
// articles inherit their published version until an editor explicitly changes it.
export async function publishedFrom(db, seeds) {
  const { results } = await db
    .prepare(
      "SELECT slug, visibility, live_json FROM editorial_article WHERE visibility != 'inherit'",
    )
    .all();
  const bySlug = new Map(seeds.map((article) => [article.slug, article]));
  for (const row of results) {
    if (row.visibility === "withdrawn") bySlug.delete(row.slug);
    else bySlug.set(row.slug, JSON.parse(row.live_json));
  }
  return [...bySlug.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export async function inviteFrom(db) {
  return await db
    .prepare("SELECT value FROM scout_setting WHERE name = 'discord_invite'")
    .first("value");
}

export function validInvite(value) {
  if (!value) return "";
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.port)
      return null;
    const pattern =
      u.hostname === "discord.gg"
        ? /^\/([\w-]+)\/?$/
        : u.hostname === "discord.com"
          ? /^\/invite\/([\w-]+)\/?$/
          : null;
    const match = pattern?.exec(u.pathname);
    return match ? `https://discord.gg/${match[1]}` : null;
  } catch {
    return null;
  }
}

export async function saveArticle(db, { article, visibility, revision }) {
  const data = JSON.stringify(article);
  const live = visibility === "published" ? data : null;
  if (revision === 0) {
    const result = await db
      .prepare(
        "INSERT OR IGNORE INTO editorial_article (slug, draft_json, live_json, visibility, revision) VALUES (?, ?, ?, ?, 1)",
      )
      .bind(article.slug, data, live, visibility || "inherit")
      .run();
    return result.meta.changes === 1;
  }
  const result = await db
    .prepare(
      `UPDATE editorial_article SET draft_json = ?, live_json = CASE WHEN ? IS NULL THEN live_json ELSE ? END,
    visibility = COALESCE(?, visibility), revision = revision + 1 WHERE slug = ? AND revision = ?`,
    )
    .bind(data, visibility, live, visibility, article.slug, revision)
    .run();
  return result.meta.changes === 1;
}

export function isEditor(request, configuredEmail) {
  const allowed =
    typeof configuredEmail === "string" && configuredEmail.trim().toLowerCase();
  const userId = request.headers.get("oai-authenticated-user-id")?.trim();
  const email = request.headers
    .get("oai-authenticated-user-email")
    ?.trim()
    .toLowerCase();
  return Boolean(allowed && userId && email === allowed);
}

export function sameOrigin(request) {
  const origin = request.headers.get("origin");
  return (
    origin === new URL(request.url).origin &&
    request.headers.get("sec-fetch-site") !== "cross-site"
  );
}

export function emailAddress(value) {
  if (typeof value !== "string") return null;
  const address = value.trim().toLowerCase();
  const parts = address.split("@");
  if (parts.length !== 2 || address.length > 254) return null;
  const [local, domain] = parts;
  if (
    local.length > 64 ||
    !/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i.test(
      local,
    )
  )
    return null;
  const labels = domain.split(".");
  const validLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (labels.length < 2 || labels.some((label) => !validLabel.test(label)))
    return null;
  if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i.test(labels.at(-1))) return null;
  return address;
}

export async function subscribe(db, email) {
  const token = [...crypto.getRandomValues(new Uint8Array(32))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const result = await db
    .prepare(
      "INSERT INTO newsletter_member (email, token, consent_version) VALUES (?, ?, 'scout-newsletter-v2') ON CONFLICT(email) DO NOTHING",
    )
    .bind(email, token)
    .run();
  return result.meta.changes > 0;
}

export function csvCell(value) {
  const safe = /^[=+\-@\t\r]/.test(String(value)) ? `'${value}` : String(value);
  return `"${safe.replaceAll('"', '""')}"`;
}
