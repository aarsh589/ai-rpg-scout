import { CATEGORIES } from "./publishing-store.mjs";

export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const styles = `:root{color-scheme:dark;--bg:#101311;--paper:#1a1e1a;--border:#40463d;--ink:#eeeee3;--dim:#b6bcaf;--gold:#e5c779}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:1rem/1.6 system-ui,sans-serif}a{color:var(--gold);text-underline-offset:.2em}a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid var(--gold);outline-offset:3px}header{border-bottom:1px solid var(--border)}header>nav,main{max-width:65rem;margin:auto;padding:1.2rem clamp(1.1rem,5vw,3rem)}header>nav{display:flex;gap:1.2rem;align-items:center;justify-content:space-between}header a:first-child{font-family:Georgia,serif;font-size:1.3rem;font-weight:bold;text-decoration:none;color:var(--ink)}main{padding-top:2.5rem;padding-bottom:5rem}h1,h2{font-family:Georgia,serif;line-height:1.12;letter-spacing:-.025em}h1{font-size:clamp(2rem,7vw,3.8rem);margin:.35em 0}h2{font-size:1.65rem;margin:.5em 0}.muted,small{color:var(--dim)}.panel,fieldset{min-width:0;background:var(--paper);border:1px solid var(--border);border-radius:.5rem;padding:clamp(1rem,3vw,1.7rem);margin:1rem 0}fieldset legend{font-weight:bold;padding:0 .4rem}.bar,.actions,.checks{display:flex;gap:.8rem;align-items:center;flex-wrap:wrap}.bar{justify-content:space-between}.actions{margin:1.1rem 0}.button,button{display:inline-block;background:var(--gold);border:1px solid var(--gold);border-radius:.25rem;color:#181a14;cursor:pointer;font:600 1rem/1.3 system-ui;text-decoration:none;padding:.75rem 1rem}.secondary{background:transparent;color:var(--ink);border-color:var(--border)}.article-list{padding:0;list-style:none}.article-list li{padding:.75rem 0;display:grid;grid-template-columns:1fr auto;gap:.75rem;border-bottom:1px solid var(--border)}.article-list li>a{font-weight:550}.note{border-left:3px solid var(--gold);background:#292c20;padding:.75rem 1rem}.error{border-color:#eaa497;background:#352723}label.field{display:block;font-weight:600;margin:1rem 0 .25rem}textarea,input:not([type=checkbox]),select{font:inherit;background:#101411;color:var(--ink);border:1px solid #656c60;border-radius:.25rem;display:block;width:100%;padding:.55rem .7rem}textarea{resize:vertical;min-height:4rem}.columns{display:grid;grid-template-columns:1fr 1fr;gap:0 1rem}input[type=checkbox]{accent-color:var(--gold)}.checks label{display:flex;gap:.4rem;align-items:center}code{color:var(--gold)}@media(max-width:35rem){.columns,.article-list li{grid-template-columns:1fr}.article-list li{gap:0}header>nav{flex-wrap:wrap}}`;

export function page(title, html, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} | AI RPG Scout</title><style>${styles}</style></head><body><header><nav aria-label="Site"><a href="/">AI RPG Scout</a><a href="/">Return to the publication</a></nav></header><main id="main">${html}</main></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'",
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
    `<a href="/admin/">Editorial desk</a><h1>${heading}</h1>${message ? `<p role="${error ? "alert" : "status"}" class="note${error ? " error" : ""}">${esc(message)}</p>` : ""}<form method="post" action="${action}"><input type="hidden" name="revision" value="${esc(revision)}"><label class="field" for="title">Title</label><input id="title" name="title" required maxlength="190" value="${esc(raw.title)}">${creating ? `<label class="field" for="slug">URL slug</label><small>Leave blank to use the title. The slug stays fixed after the first save.</small><input id="slug" name="slug" maxlength="120" value="${esc(raw.slug)}">` : `<small>Article URL: /articles/${esc(slug)}/</small>`}<label class="field" for="summary">Short summary</label><textarea id="summary" name="summary" rows="3" maxlength="650">${esc(raw.summary)}</textarea><div class="columns"><div><label class="field" for="category">Category</label><select name="category" id="category">${CATEGORIES.map((c) => `<option${raw.category === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></div><div><label class="field" for="date">Publication date</label><input name="date" id="date" type="date" required value="${esc(raw.date)}"></div></div><fieldset><legend>Games covered</legend><div class="checks">${games.map((g) => `<label><input type="checkbox" name="games" value="${esc(g.slug)}"${raw.games.includes(g.slug) ? " checked" : ""}> ${esc(g.name)}</label>`).join("")}</div></fieldset><label class="field" for="body">Article text</label><small id="body-help">Start each section with ## followed by its heading. Leave a blank line between paragraphs.</small><textarea name="body" id="body" aria-describedby="body-help" rows="18" maxlength="60000" placeholder="## Section heading&#10;&#10;First paragraph.">${esc(raw.body)}</textarea><label class="field" for="sources">Sources</label><small id="sources-help">Enter one source per line as Publication or page title | https://example.com/article</small><textarea name="sources" id="sources" aria-describedby="sources-help" rows="5" maxlength="18000">${esc(raw.sources)}</textarea><div class="actions"><button class="secondary" name="action" value="draft">Save draft</button><button name="action" value="publish">Publish article</button>${visible ? `<a href="/articles/${encodeURIComponent(slug)}/">Read published article</a>` : ""}</div>${visible ? `<details><summary>Withdraw from publication</summary><p>Readers will lose access to the live article. The editorial desk will keep your draft.</p><button class="secondary" name="action" value="withdraw">Withdraw article</button></details>` : ""}</form>`,
    status,
  );
}

export function desk(entries, count, invite, state) {
  return page(
    "Editorial desk",
    `<div class="bar"><h1>Editorial desk</h1><a class="button" href="/admin/articles/new/">New article</a></div><div class="panel"><h2>Articles</h2><ul class="article-list">${entries.map((entry) => `<li><a href="/admin/articles/${encodeURIComponent(entry.slug)}/">${esc(entry.title)}</a><small>${esc(entry.category)} · ${esc(entry.state)}</small></li>`).join("")}</ul></div><section class="panel"><h2>Newsletter</h2><p>${count} subscribed ${count === 1 ? "address" : "addresses"}. The CSV includes a personal unsubscribe link for each reader. Include that link in every issue.</p><a href="/admin/newsletter.csv" download>Export subscriber CSV</a></section><section class="panel" id="community"><h2>Discord community</h2>${state === "community" ? '<p class="note" role="status">Community invite saved.</p>' : ""}<form method="post" action="/admin/community/"><label for="discord" class="field">Discord invite URL</label><small>Use a permanent discord.gg or discord.com/invite link. Clear the field to remove it.</small><input id="discord" name="invite" type="url" maxlength="250" value="${esc(invite || "")}"><div class="actions"><button>Save invite</button></div></form></section>`,
  );
}
