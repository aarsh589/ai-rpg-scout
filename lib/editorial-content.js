import { criteria, overallRating, validScore } from "./rubric.js";

export const editorVersion = "3";

// Four-axis records predate the current rubric. Show their evidence to the
// editor without assigning an old number to a new judgment.
export function hasRetiredCriteria(ratings) {
  return Boolean(
    ratings &&
      (Object.hasOwn(ratings, "rules") || Object.hasOwn(ratings, "usability")),
  );
}

// A block travels with its section when an editor moves the heading and prose.
// Escape only the format's delimiters so ordinary Markdown and prompts stay readable.
const reservedLine = /^(?=\\|:::|## )/gm;
const literalLine = /^\\(?=\\|:::|## )/;
const escapeCell = (value) =>
  value.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll("|", "\\|");
const decodeCell = (value) =>
  value.replace(/\\([\\|n])/g, (_, c) => (c === "n" ? "\n" : c));
const fields = (line) =>
  (line.match(/(?:\\.|[^|\\]|\\$)+|\|/g) || [])
    .reduce(
      (cells, part) => {
        if (part === "|") cells.push("");
        else cells[cells.length - 1] += decodeCell(part);
        return cells;
      },
      [""],
    )
    .map((cell) => cell.trim());

function formatArtifact(block) {
  let content;
  if (block.type === "table") {
    content = [block.columns, ...block.rows]
      .map((row) => row.map(escapeCell).join(" | "))
      .join("\n");
  } else if (block.type === "checklist") {
    content = block.items.map((item) => "- " + escapeCell(item)).join("\n");
  } else {
    content = block.text.replace(/^(?=\\|:::$)/gm, "\\");
  }
  return `:::${block.type} ${block.caption}\n${content}\n:::`;
}

export function formatSections(sections) {
  return sections
    .map((section) => {
      const prose = section.paragraphs.map((p) =>
        p.replace(reservedLine, "\\"),
      );
      if (section.artifact) prose.push(formatArtifact(section.artifact));
      return [`## ${section.heading}`, ...prose].join("\n\n");
    })
    .join("\n\n");
}

function parseArtifact(type, caption, lines, live) {
  if (caption.length > 500 || (live && !caption))
    throw Error(
      "Add a short, descriptive caption to each section block before publishing.",
    );
  const block = { type, caption };
  if (type === "example") {
    block.text = lines
      .map((line) => line.replace(/^\\(?=\\|:::$)/, ""))
      .join("\n");
    if (block.text.length > 16000 || (live && !block.text.trim()))
      throw Error(
        "Add the text of the example before publishing, up to 16,000 characters.",
      );
  } else if (type === "checklist") {
    block.items = lines
      .filter((line) => line.trim())
      .map((line) => {
        if (!/^-\s/.test(line))
          throw Error(
            "Start each checklist item on a new line with a hyphen and a space.",
          );
        return decodeCell(line.slice(2).trim());
      });
    if (
      block.items.length > 100 ||
      block.items.some((item) => item.length > 2000)
    )
      throw Error(
        "Keep each checklist within 100 items and 2,000 characters per item.",
      );
    if (live && (block.items.length < 3 || block.items.some((item) => !item)))
      throw Error(
        "Enter at least three nonempty actions in each checklist before publishing.",
      );
  } else {
    const records = lines.filter((line) => line.trim()).map(fields);
    [block.columns = [], ...block.rows] = records;
    if (
      records.length > 151 ||
      records.some(
        (row) => row.length > 4 || row.some((cell) => cell.length > 2000),
      )
    )
      throw Error(
        "Use up to four columns and 150 data rows per table, with at most 2,000 characters per cell.",
      );
    if (
      live &&
      (block.columns.length < 2 ||
        block.rows.length < 3 ||
        records.some(
          (row) =>
            row.length !== block.columns.length || row.some((cell) => !cell),
        ))
    )
      throw Error(
        "Give the table two to four named columns and at least three complete data rows. Each row needs one cell per column.",
      );
  }
  return block;
}

export function parseSections(body, live) {
  const sections = [];
  let section,
    start,
    blockLines,
    prose = [];
  function flushProse() {
    if (!section) return;
    const paragraphs = prose
      .join("\n")
      .trim()
      .split(/\n\s*\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    section.paragraphs.push(...paragraphs);
    prose = [];
  }
  for (const line of body.replace(/\r\n?/g, "\n").split("\n")) {
    if (start) {
      if (line === ":::") {
        section.artifact = parseArtifact(
          start[1],
          (start[2] || "").trim(),
          blockLines,
          live,
        );
        start = null;
      } else blockLines.push(line);
    } else if (line.startsWith("## ")) {
      flushProse();
      const heading = line.slice(3).trim();
      if (!heading || heading.length > 500)
        throw Error("Give each section a heading of up to 500 characters.");
      section = { heading, paragraphs: [] };
      sections.push(section);
    } else if (section && line.startsWith(":::")) {
      flushProse();
      start = /^:::(table|checklist|example)(?: (.*))?$/.exec(line);
      if (!start)
        throw Error(
          "Start a section block with :::table, :::checklist or :::example and end it with ::: on its own line.",
        );
      if (section.artifact)
        throw Error(
          "Use one table, checklist or example per section. Give a second block its own section.",
        );
      blockLines = [];
    } else if (section) {
      prose.push(line.replace(literalLine, ""));
    } else if (line.trim()) {
      throw Error("Start the article with ## followed by its first heading.");
    }
  }
  if (start)
    throw Error("Finish the open section block with ::: on its own line.");
  flushProse();
  if (live && sections.some((s) => !s.paragraphs.length))
    throw Error(
      "Add at least one paragraph of prose to each section before publishing.",
    );
  return sections;
}

export function readRatings(form) {
  return Object.fromEntries(
    criteria.map(({ key }) => [
      key,
      {
        score: (form.get("score-" + key) || "").trim(),
        reason: (form.get("reason-" + key) || "").trim(),
      },
    ]),
  );
}

export function parseRatings(raw, live) {
  const ratings = {};
  for (const { key, label } of criteria) {
    const { score, reason } = raw[key];
    if (!score && !reason) continue;
    const number = score === "" ? undefined : Number(score);
    if (number !== undefined && !validScore(number))
      throw Error(`${label} needs a score from 1 to 5 in half-star steps.`);
    if (reason.length > 1000)
      throw Error(
        `Keep the reason for ${label.toLowerCase()} to 1,000 characters or fewer.`,
      );
    ratings[key] = {
      ...(number !== undefined ? { score: number } : {}),
      reason,
    };
  }
  if (live && overallRating(ratings) === null)
    throw Error(
      `Choose a score and explain your judgment for all ${criteria.length} review criteria before publishing.`,
    );
  return Object.keys(ratings).length ? ratings : undefined;
}
