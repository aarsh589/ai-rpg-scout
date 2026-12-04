import { editorVersion } from "./editorial-content.js";
import { criteria } from "./rubric.js";
import { CATEGORIES } from "./publishing-store.mjs";

export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const styles = `:root{color-scheme:dark;--bg:#101311;--paper:#1a1e1a;--border:#40463d;--ink:#eeeee3;--dim:#b6bcaf;--gold:#e5c779}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:1rem/1.6 system-ui,sans-serif}a{color:var(--gold);text-underline-offset:.2em}a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid var(--gold);outline-offset:3px}header{border-bottom:1px solid var(--border)}header>nav,main{max-width:65rem;margin:auto;padding:1.2rem clamp(1.1rem,5vw,3rem)}header>nav{display:flex;gap:1.2rem;align-items:center;justify-content:space-between}header a:first-child{font-family:Georgia,serif;font-size:1.3rem;font-weight:bold;text-decoration:none;color:var(--ink)}main{padding-top:2.5rem;padding-bottom:5rem}h1,h2{font-family:Georgia,serif;line-height:1.12;letter-spacing:-.025em}h1{font-size:clamp(2rem,7vw,3.8rem);margin:.35em 0}h2{font-size:1.65rem;margin:.5em 0}.muted,small{color:var(--dim)}.panel,fieldset{min-width:0;background:var(--paper);border:1px solid var(--border);border-radius:.5rem;padding:clamp(1rem,3vw,1.7rem);margin:1rem 0}fieldset legend{font-weight:bold;padding:0 .4rem}.bar,.actions,.checks{display:flex;gap:.8rem;align-items:center;flex-wrap:wrap}.bar{justify-content:space-between}.actions{margin:1.1rem 0}.button,button{display:inline-block;background:var(--gold);border:1px solid var(--gold);border-radius:.25rem;color:#181a14;cursor:pointer;font:600 1rem/1.3 system-ui;text-decoration:none;padding:.75rem 1rem}.secondary{background:transparent;color:var(--ink);border-color:var(--border)}.article-list{padding:0;list-style:none}.article-list li{padding:.75rem 0;display:grid;grid-template-columns:1fr auto;gap:.75rem;border-bottom:1px solid var(--border)}.article-list li>a{font-weight:550}.note{border-left:3px solid var(--gold);background:#292c20;padding:.75rem 1rem}.error{border-color:#eaa497;background:#352723}label.field{display:block;font-weight:600;margin:1rem 0 .25rem}textarea,input:not([type=checkbox]),select{font:inherit;background:#101411;color:var(--ink);border:1px solid #656c60;border-radius:.25rem;display:block;width:100%;padding:.55rem .7rem}textarea{resize:vertical;min-height:4rem}.columns{display:grid;grid-template-columns:1fr 1fr;gap:0 1rem}input[type=checkbox]{accent-color:var(--gold)}.checks label{display:flex;gap:.4rem;align-items:center}code{color:var(--gold)}pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:1rem;background:var(--paper)}[hidden]{display:none!important}.rating-row{display:grid;grid-template-columns:minmax(8rem,1fr) 2fr;gap:1rem}form:has(#category option[value="Review"]:not(:checked)) .rating-fields{display:none}@media(max-width:35rem){.columns,.article-list li,.rating-row{grid-template-columns:1fr}.article-list li{gap:0}header>nav{flex-wrap:wrap}}`;

const sectionTemplates = {
  table: `:::table What each choice changes
Decision | First option | Second option
Starting cost | Value | Value
Setup time | Value | Value
Best fit | Value | Value
:::`,
  checklist: `:::checklist Before starting a campaign
- First action
- Second action
- Third action
:::`,
  example: `:::example A reusable opening prompt
Write the prompt, character card or worked example here.
:::`,
};

const editorScript = `
const body = document.getElementById('body');
for (const button of document.querySelectorAll('[data-insert]')) {
  button.hidden = false;
  button.addEventListener('click', () => {
    const template = document.getElementById('template-' + button.dataset.insert).textContent;
    const text = body.value;
    const from = body.selectionEnd;
    const endOfLine = text.indexOf('\\n', from);
    const at = endOfLine < 0 ? text.length : endOfLine;
    const intro = text.trim() ? '\\n\\n' : '## Section heading\\n\\n';
    body.setRangeText(intro + template + '\\n\\n', at, at, 'end');
    body.focus();
    const captionStart = at + intro.length + template.indexOf(' ') + 1;
    const captionEnd = at + intro.length + template.indexOf('\\n');
    body.setSelectionRange(captionStart, captionEnd);
  });
}`;

function blockControls() {
  return `<div class="actions">${Object.keys(sectionTemplates)
    .map(
      (kind) =>
        `<button type="button" class="secondary" hidden data-insert="${kind}">Insert ${kind}</button>`,
    )
    .join(
      "",
    )}</div><details><summary>How to add tables, checklists and examples</summary><p>Place one block under the heading it belongs to. Give it a caption and finish with three colons on a line of their own. Insert a template at your cursor, or copy one below.</p><p>Use a vertical bar between table cells and a backslash before a literal vertical bar. Tables need two to four columns and at least three data rows. Checklists need at least three actions. Examples preserve their line breaks.</p>${Object.entries(
    sectionTemplates,
  )
    .map(
      ([kind, template]) =>
        `<p><strong>${kind[0].toUpperCase() + kind.slice(1)}</strong></p><pre id="template-${kind}">${esc(template)}</pre>`,
    )
    .join("")}</details>`;
}

function previousScorecard(ratings) {
  if (!ratings) return "";
  const labels = {
    agency: "Player agency",
    continuity: "Campaign continuity",
    rules: "Rules and consequences",
    usability: "Ease of play and cost",
  };
  return `<details><summary>Read the previous four-axis assessment</summary><p>Use the earlier reasons as reference while assessing this game under the current rubric.</p><dl>${Object.entries(
    labels,
  )
    .filter(([key]) => ratings[key])
    .map(
      ([key, label]) =>
        `<dt>${esc(label)}${ratings[key].score == null ? "" : ` (${esc(ratings[key].score)}/5)`}</dt><dd>${esc(ratings[key].reason)}</dd>`,
    )
    .join("")}</dl></details>`;
}

function ratingFields(values = {}, previousRatings) {
  return `<fieldset class="rating-fields"><legend>Review ratings</legend><p>Rate each axis from 1 to 5 in half-star steps and explain the score with one specific sentence. The published percentage beside each criterion determines its contribution to the Scout rating. <a href="/methodology/#star-ratings" target="_blank" rel="noopener">Read the rating scale</a>.</p>${previousScorecard(previousRatings)}${criteria
    .map(({ key, label, weight, description }) => {
      const score = values[key]?.score ?? "";
      const reason = values[key]?.reason ?? "";
      return `<div class="rating-row"><div><label class="field" for="score-${key}">${esc(label)} · ${weight}%</label><input id="score-${key}" name="score-${key}" aria-describedby="hint-${key}" type="number" min="1" max="5" step="0.5" value="${esc(score)}"><small id="hint-${key}">${esc(description)}</small></div><div><label class="field" for="reason-${key}">Reason for ${esc(label.toLowerCase())}</label><textarea id="reason-${key}" name="reason-${key}" rows="2" maxlength="1000">${esc(reason)}</textarea></div></div>`;
    })
    .join("")}</fieldset>`;
}

export function page(title, html, status = 200, withEditorTools = false) {
  const nonce = withEditorTools ? crypto.randomUUID() : null;
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} | AI RPG Scout</title><style>${styles}</style></head><body><header><nav aria-label="Site"><a href="/">AI RPG Scout</a><a href="/">Return to the publication</a></nav></header><main id="main">${html}</main>${nonce ? `<script nonce="${nonce}">${editorScript}</script>` : ""}</body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'${nonce ? `; script-src 'nonce-${nonce}'` : ""}`,
      },
    },
  );
}
export function responseMessage(title, text, status) {
  return page(title, `<h1>${esc(title)}</h1><p>${esc(text)}</p>`, status);
}

export function articleForm(
  raw,
  {
    creating,
    slug,
    revision,
    games,
    visible,
    previousRatings,
    message = "",
    error = false,
    status = 200,
  },
) {
  const heading = creating ? "New article" : "Edit article";
  const action = creating
    ? "/admin/articles/new/"
    : `/admin/articles/${encodeURIComponent(slug)}/`;
  return page(
    heading,
    `<a href="/admin/">Editorial desk</a><h1>${heading}</h1>${message ? `<p role="${error ? "alert" : "status"}" class="note${error ? " error" : ""}">${esc(message)}</p>` : ""}<form method="post" action="${action}"><input type="hidden" name="editor-version" value="${editorVersion}"><input type="hidden" name="revision" value="${esc(revision)}"><label class="field" for="title">Title</label><input id="title" name="title" required maxlength="190" value="${esc(raw.title)}">${creating ? `<label class="field" for="slug">URL slug</label><small>Leave blank to use the title. The slug stays fixed after the first save.</small><input id="slug" name="slug" maxlength="120" value="${esc(raw.slug)}">` : `<small>Article URL: /articles/${esc(slug)}/</small>`}<label class="field" for="summary">Short summary</label><textarea id="summary" name="summary" rows="3" maxlength="650">${esc(raw.summary)}</textarea><div class="columns"><div><label class="field" for="category">Category</label><select name="category" id="category">${CATEGORIES.map((c) => `<option value="${esc(c)}"${raw.category === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></div><div><label class="field" for="date">Publication date</label><input name="date" id="date" type="date" required value="${esc(raw.date)}"></div></div><fieldset><legend>Games covered</legend><div class="checks">${games.map((g) => `<label><input type="checkbox" name="games" value="${esc(g.slug)}"${raw.games.includes(g.slug) ? " checked" : ""}> ${esc(g.name)}</label>`).join("")}</div></fieldset>${ratingFields(raw.ratings, previousRatings)}<label class="field" for="body">Article text</label><small id="body-help">Start each section with ## and a heading that tells the reader what the game does or what to do next. Read the headings together before publishing. Leave a blank line between paragraphs. <a href="/articles/novelai-review/#contents-heading" target="_blank" rel="noopener">See a review outline</a>.</small><textarea name="body" id="body" aria-describedby="body-help" rows="18" maxlength="60000" placeholder="## Section heading&#10;&#10;First paragraph.">${esc(raw.body)}</textarea>${blockControls()}<label class="field" for="sources">Sources</label><small id="sources-help">Enter one source per line as Publication or page title | https://example.com/article</small><textarea name="sources" id="sources" aria-describedby="sources-help" rows="5" maxlength="18000">${esc(raw.sources)}</textarea><div class="actions"><button class="secondary" name="action" value="draft">Save draft</button><button name="action" value="publish">Publish article</button>${visible ? `<a href="/articles/${encodeURIComponent(slug)}/">Read published article</a>` : ""}</div>${visible ? `<details><summary>Withdraw from publication</summary><p>Readers will lose access to the live article. The editorial desk will keep your draft.</p><button class="secondary" name="action" value="withdraw">Withdraw article</button></details>` : ""}</form>`,
    status,
    true,
  );
}

export function desk(entries, count, invite, state) {
  return page(
    "Editorial desk",
    `<div class="bar"><h1>Editorial desk</h1><a href="/admin/metrics/">Page views</a><a class="button" href="/admin/articles/new/">New article</a></div><div class="panel"><h2>Articles</h2><ul class="article-list">${entries.map((entry) => `<li><a href="/admin/articles/${encodeURIComponent(entry.slug)}/">${esc(entry.title)}</a><small>${esc(entry.category)} · ${esc(entry.state)}</small></li>`).join("")}</ul></div><section class="panel"><h2>Newsletter</h2><p><a href="/admin/newsletter/">Manage subscribers and newsletter issues</a></p><p>${count} subscribed ${count === 1 ? "address" : "addresses"}. The CSV includes a personal unsubscribe link for each reader. Include that link in every issue.</p><a href="/admin/newsletter.csv" download>Export subscriber CSV</a></section><section class="panel" id="community"><h2>Discord community</h2>${state === "community" ? '<p class="note" role="status">Community invite saved.</p>' : ""}<form method="post" action="/admin/community/"><label for="discord" class="field">Discord invite URL</label><small>Use a permanent discord.gg or discord.com/invite link. Clear the field to remove it.</small><input id="discord" name="invite" type="url" maxlength="250" value="${esc(invite || "")}"><div class="actions"><button>Save invite</button></div></form></section>`,
  );
}
