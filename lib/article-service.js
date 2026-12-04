import { parseSections, parseRatings } from "./editorial-content.js";
import { games } from "./catalog.js";
import { CATEGORIES } from "./publishing-store.mjs";
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseArticle(raw, slug, validateLive) {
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
export async function readBody(request, max) {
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
