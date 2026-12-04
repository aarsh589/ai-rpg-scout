import { criteria, overallRating } from "../lib/rubric.js";
import { execFile } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { isIP } from "node:net";
import { promisify } from "node:util";
import { CATEGORIES } from "../lib/publishing-store.mjs";

const directory = new URL("../content/", import.meta.url);
const errors = [];
const games = [];
const articles = [];
const urls = new Set();

function list(value, label) {
  if (Array.isArray(value)) return value;
  errors.push(`${label} must be an array`);
  return [];
}

function text(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    errors.push(`${label} needs text`);
    return "";
  }
  if (value.includes("\u2014")) errors.push(`${label} contains an em dash`);
  return value.trim();
}

function checkURL(value, label) {
  let link;
  try {
    link = new URL(value);
  } catch {
    errors.push(`${label} needs an absolute source URL`);
    return "";
  }
  const host = link.hostname.toLowerCase();
  if (
    !["https:", "http:"].includes(link.protocol) ||
    link.username ||
    link.password ||
    !host.includes(".") ||
    isIP(host) ||
    host.startsWith("[") ||
    /(^|\.)(?:example\.(?:com|org|net)|localhost|test|invalid|local)$/.test(
      host,
    )
  ) {
    errors.push(`${label} must point to a public web page`);
    return "";
  }
  urls.add(link.href);
  return host.replace(/^www\./, "");
}

function sources(item, label) {
  const sources = list(item.sources, `${label} sources`);
  const hosts = new Set();
  const links = new Set();
  if (!sources.length) errors.push(`${label} needs a source`);
  for (const [index, source] of sources.entries()) {
    const field = `${label} source ${index + 1}`;
    text(source?.label, `${field} label`);
    const host = checkURL(source?.url, field);
    if (host) hosts.add(host);
    if (links.has(source?.url)) errors.push(`${field} repeats a URL`);
    links.add(source?.url);
  }
  if (item.category === "Review" && hosts.size < 2) {
    errors.push(`${label} needs review evidence from multiple websites`);
  }
}

function checkArtifact(block, label) {
  text(block.caption, label + " caption");
  if (block.type === "table") {
    const cols = list(block.columns, label + " columns");
    const rows = list(block.rows, label + " rows");
    if (cols.length < 2 || cols.length > 4 || rows.length < 3)
      errors.push(label + " needs 2–4 columns and 3+ rows");
    for (const cell of cols) text(cell, label + " column");
    for (const row of rows) {
      const cells = list(row, label + " row");
      if (cells.length !== cols.length)
        errors.push(label + " has a mismatched row");
      for (const cell of cells) text(cell, label + " cell");
    }
  } else if (block.type === "checklist") {
    const items = list(block.items, label + " items");
    if (items.length < 3) errors.push(label + " needs 3+ checklist items");
    for (const item of items) text(item, label + " item");
  } else if (block.type === "example") {
    text(block.text, label + " example");
  } else errors.push(label + " has an unknown artifact type");
}

function checkIdentity(entries, kind, displayField) {
  const slugs = new Set();
  const titles = new Set();
  for (const item of entries) {
    const slug = item.slug;
    if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      errors.push(`Invalid ${kind} slug: ${slug}`);
    }
    if (slugs.has(slug)) errors.push(`Duplicate ${kind} slug: ${slug}`);
    slugs.add(slug);
    const title = text(
      item[displayField],
      `${kind} ${slug} ${displayField}`,
    ).toLowerCase();
    if (titles.has(title))
      errors.push(`Duplicate ${kind} ${displayField}: ${title}`);
    titles.add(title);
    text(item.summary, `${kind} ${slug} summary`);
    sources(item, `${kind} ${slug}`);
  }
  return slugs;
}

const files = (await readdir(directory))
  .filter((filename) => filename.endsWith(".json"))
  .sort();
for (const filename of files) {
  try {
    const collection = JSON.parse(
      await readFile(new URL(filename, directory), "utf8"),
    );
    for (const [key, entries] of [
      ["games", games],
      ["articles", articles],
    ]) {
      for (const entry of list(collection[key], `${filename} ${key}`)) {
        if (entry && typeof entry === "object" && !Array.isArray(entry))
          entries.push(entry);
        else errors.push(`${filename} contains an invalid ${key} entry`);
      }
    }
  } catch (error) {
    errors.push(`${filename}: ${error.message}`);
  }
}

const gameSlugs = checkIdentity(games, "game", "name");
checkIdentity(articles, "article", "title");
for (const game of games) {
  for (const key of [
    "genre",
    "platform",
    "playMode",
    "accessSummary",
    "description",
    "bestFor",
    "tradeoff",
  ]) {
    text(game[key], `${game.slug} ${key}`);
  }
  checkURL(game.official, `${game.slug} official website`);
}
const reviewed = new Set();
const categories = new Set();
const paragraphs = new Map();
for (const article of articles) {
  const { slug, category, date } = article;
  if (!CATEGORIES.includes(category))
    errors.push(`${slug} has unknown category ${category}`);
  categories.add(category);
  const iso = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date);
  const instant = iso ? new Date(`${date}T00:00:00.000Z`) : new Date(NaN);
  if (
    !Number.isFinite(instant.getTime()) ||
    instant.toISOString().slice(0, 10) !== date
  ) {
    errors.push(`${slug} needs a calendar date in YYYY-MM-DD format`);
  }
  const related = list(article.games, `${slug} games`);
  if (!related.length) errors.push(`${slug} needs at least one linked game`);
  if (new Set(related).size !== related.length)
    errors.push(`${slug} repeats a game link`);
  for (const game of related) {
    if (!gameSlugs.has(game))
      errors.push(`${slug} refers to missing game ${game}`);
    if (category === "Review") reviewed.add(game);
  }
  const sections = list(article.sections, `${slug} sections`);
  if (category === "Review") {
    if (
      overallRating(article.ratings) === null ||
      Object.keys(article.ratings || {}).length !== criteria.length
    )
      errors.push(
        slug + " needs a valid score and reason in each rubric criterion",
      );
    for (const { key } of criteria)
      text(article.ratings?.[key]?.reason, slug + " " + key + " reason");
  } else if (article.ratings)
    errors.push(slug + " has a rating outside an individual review");
  if (!sections.some((s) => s.artifact))
    errors.push(slug + " needs an editorial artifact");
  if (
    category === "Comparison" &&
    !sections
      .slice(0, 2)
      .some(
        (s) => s.artifact?.type === "table" && s.artifact.columns?.length === 3,
      )
  )
    errors.push(slug + " needs an early side-by-side decision table");
  if (!sections.length) errors.push(`${slug} has no article body`);
  for (const [index, section] of sections.entries()) {
    const label = `${slug} section ${index + 1}`;
    if (section?.artifact) checkArtifact(section.artifact, label + " artifact");
    text(section?.heading, `${label} heading`);
    const body = list(section?.paragraphs, `${label} paragraphs`);
    if (!body.length) errors.push(`${label} needs a paragraph`);
    for (const p of body) {
      const value = text(p, `${label} paragraph`);
      if (value.length < 100) continue;
      const previous = paragraphs.get(value);
      if (previous)
        errors.push(`${label} repeats a paragraph from ${previous}`);
      paragraphs.set(value, label);
    }
  }
}

if (games.length < 12) errors.push("The directory needs at least 12 games");
if (articles.length < 51)
  errors.push("The publication needs more than 50 articles");
for (const game of gameSlugs)
  if (!reviewed.has(game)) errors.push(`Missing review for ${game}`);
for (const category of CATEGORIES)
  if (!categories.has(category)) errors.push(`Missing ${category} coverage`);

if (process.argv.includes("--links")) {
  const run = promisify(execFile);
  const pending = urls.values();
  const checkLink = async () => {
    for (const url of pending) {
      try {
        const { stdout } = await run("curl", [
          "--silent",
          "--show-error",
          "--location",
          "--max-redirs",
          "6",
          "--proto",
          "=https,http",
          "--proto-redir",
          "=https,http",
          "--connect-timeout",
          "8",
          "--max-time",
          "25",
          "--output",
          "/dev/null",
          "--write-out",
          "%{http_code}",
          "--",
          url,
        ]);
        if (!/^2\d\d$/.test(stdout)) {
          const outcome = ["401", "403", "429"].includes(stdout)
            ? "requires manual verification"
            : "failed";
          errors.push(`External link ${outcome} (HTTP ${stdout}): ${url}`);
        }
      } catch (error) {
        errors.push(
          `External link could not be verified: ${url} (${error.code})`,
        );
      }
    }
  };
  await Promise.all(Array.from({ length: 5 }, checkLink));
}

console.log(
  `${files.length} content files, ${games.length} games, ${articles.length} articles, ${urls.size} distinct public URLs.`,
);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
