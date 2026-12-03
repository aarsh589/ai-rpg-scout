import { weightEditor, personalScore } from "./weights.js";
import { criteria, overallRating, ratingGroups } from "./rubric.js";
import { art, esc, gameBySlug, gameUrl, icon } from "./view.js";

function stars(score) {
  const full = Math.floor(score);
  const fraction = Math.round((score - full) * 10);
  return `<span class="stars" aria-hidden="true">${Array.from(
    { length: 5 },
    (_, i) =>
      `<span class="star" style="--fill:${i < full ? 100 : i === full ? fraction * 10 : 0}%">★</span>`,
  ).join("")}</span>`;
}

export function scorecard(ratings, verdict) {
  const overall = overallRating(ratings);
  if (overall === null) return "";
  const groups = ratingGroups.map((group) => {
    const groupCriteria = criteria.filter(
      (criterion) => criterion.group === group.key,
    );
    const rows = groupCriteria.map(({ key, label, weight }) => {
      const { score, reason } = ratings[key];
      return `<details class="criterion" id="rating-${esc(key)}">
        <summary><span class="criterion-label">${esc(label)} <small>${weight}%</small></span><span class="criterion-score">${stars(score)} <span class="criterion-number">${score.toFixed(1)}<span class="sr-only"> out of 5</span></span></span></summary>
        <p class="criterion-reason">${esc(reason)}</p></details>`;
    });
    const groupId = `score-group-${esc(group.key)}`;
    return `<div class="score-group" role="group" aria-labelledby="${groupId}"><h4 id="${groupId}">${esc(group.label)}</h4>${rows.join("")}</div>`;
  });

  return `<section class="scorecard" aria-labelledby="score-heading">
    <div class="score-intro">
      <div class="score-overall"><div class="score-label">${icon("compass", 21)} <h2 id="score-heading">Scout rating</h2></div>
      <div class="overall-figures"><span class="score-number">${overall.toFixed(1)}<small> / 5</small></span>${stars(overall)}</div></div>
      <p class="score-verdict">${esc(verdict)}</p><a class="score-method" href="/methodology/#star-ratings">How the stars work</a>
    </div>
    <div class="score-criteria"><div class="breakdown-heading"><h3>Rating breakdown</h3><span>Open a rating to read why</span></div>
      <div class="score-groups">${groups.join("")}</div>${personalScore(ratings)}${weightEditor()}</div></section>`;
}

export function articleOutline(article, image) {
  const profiles = article.games.map(gameBySlug).filter(Boolean);
  return `<aside class="article-aside">
    <nav class="contents-panel" aria-labelledby="contents-heading"><h2 id="contents-heading">On this page</h2><ol>${article.sections
      .map(
        ({ heading }, i) =>
          `<li><a href="#section-${i + 1}"><span aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>${esc(heading)}</a></li>`,
      )
      .join("")}</ol>
    <a class="contents-sources" href="#sources">Sources &amp; further reading</a></nav>
    ${
      profiles.length
        ? `<div class="aside-profiles"><div class="aside-plate">${art(image)}</div><div class="aside-game-links"><h2>Game profiles</h2>${profiles
            .map(
              (g) =>
                `<a href="${gameUrl(g)}">${esc(g.name)} <span aria-hidden="true">↗</span></a>`,
            )
            .join("")}</div></div>`
        : ""
    }</aside>`;
}

export function renderArtifact(block, id) {
  if (!block) return "";
  const caption = esc(block.caption);
  if (block.type === "table") {
    return `<figure class="article-artifact field-table"><figcaption id="${id}">${icon("grid", 19)} ${caption}</figcaption>
      <div class="table-hint" hidden>Scroll sideways to read all columns <span aria-hidden="true">↔</span></div><div class="table-scroll" tabindex="0" role="region" aria-labelledby="${id}"><table data-columns="${block.columns.length}" aria-labelledby="${id}"><thead><tr>${block.columns.map((col) => `<th scope="col">${esc(col)}</th>`).join("")}</tr></thead>
      <tbody>${block.rows.map((row) => `<tr>${row.map((cell, i) => (i === 0 ? `<th scope="row">${esc(cell)}</th>` : `<td>${esc(cell)}</td>`)).join("")}</tr>`).join("")}</tbody></table></div></figure>`;
  }
  if (block.type === "checklist") {
    return `<figure class="article-artifact field-list"><figcaption>${icon("scroll", 19)} ${caption}</figcaption><ul>${block.items.map((item) => `<li><span aria-hidden="true">✓</span>${esc(item)}</li>`).join("")}</ul></figure>`;
  }
  if (block.type === "example") {
    return `<figure class="article-artifact field-example"><figcaption>${icon("feather", 19)} ${caption}</figcaption><div class="example-text">${esc(block.text)}</div><button class="copy-example" type="button" hidden>Copy example</button><span class="sr-only" role="status"></span></figure>`;
  }
  return "";
}

export function articleSection(section, i) {
  const artifact = renderArtifact(section.artifact, `artifact-${i + 1}`);
  const body = section.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("");
  const tableFirst = section.artifact?.type === "table";
  return `<section id="section-${i + 1}"><h2>${esc(section.heading)}</h2>${tableFirst ? artifact + body : body + artifact}</section>`;
}
