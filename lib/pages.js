import { weightEditor, personalScore } from "./weights.js";
import {
  articleOutline,
  articleSection,
  scorecard,
} from "./article-components.js";
import { criteria, overallRating, ratingGroups } from "./rubric.js";
import { games, categories, categoryLabels } from "./catalog.js";
import {
  art,
  articleUrl,
  contact,
  crumbs,
  crumbSchema,
  esc,
  fmtDate,
  gameBySlug,
  gameCard,
  gameUrl,
  icon,
  illustration,
  origin as defaultOrigin,
  pageIntro,
  readingTime,
  sectionHeading,
  sources,
  storyCard,
} from "./view.js";

const featured = ["ai-dungeon", "friends-and-fables", "novelai"];
const plural = (n, s) => n + " " + s + (n === 1 ? "" : "s");
function pickStories(articles, types) {
  const chosen = [];
  for (const type of types) {
    const pool = articles.filter(
      (a) => a.category === type && !chosen.includes(a),
    );
    const item =
      pool.find(
        (a) => !chosen.some((other) => other.games[0] === a.games[0]),
      ) || pool[0];
    if (item) chosen.push(item);
  }
  return chosen;
}
export function home(articles, origin = defaultOrigin) {
  const comparison =
    articles.find((a) => a.slug === "ai-dungeon-vs-friends-and-fables") ||
    articles.find((a) => a.category === "Comparison");
  return {
    title: "AI RPG Scout",
    summary:
      "Find your next AI role-playing game. Explore the game directory, compare campaign tools, and read independent, source-linked reviews and guides.",
    schema: [
      {
        "@type": "WebSite",
        "@id": origin + "/#website",
        url: origin,
        name: "AI RPG Scout",
        potentialAction: {
          "@type": "SearchAction",
          target: origin + "/search/?q={search_term_string}",
          "query-input": "required name=search_term_string",
        },
      },
    ],
    body: `<div class="wrap home-wrap"><section class="hero"><div class="hero-image">${art("/art/hero.webp", "A cloaked scout looks across a sunlit valley toward a mountain citadel.", true)}</div><div class="hero-shade"></div><div class="hero-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="hero-copy"><div class="hero-eyebrow"><span></span>${icon("spark", 13)} THE INDEPENDENT FIELD GUIDE</div><h1>Find your next<br><em>AI adventure.</em></h1><p>Explore AI role-playing games, read in-depth reviews, and find the right world for your next campaign.</p><div class="hero-actions"><a class="button gold" href="/games/">${icon("map", 19)} Explore games</a><a class="button transparent" href="/comparisons/">${icon("scales", 18)} Compare games</a></div></div></section>
    <div class="trail"><span class="trail-label">${icon("compass", 16)} Scout’s trail</span><div class="trail-links"><a href="/reviews/">Game reviews</a><i>✦</i><a href="/blog/?category=Guide">Beginner guides</a><i>✦</i><a href="${comparison ? articleUrl(comparison) : "/comparisons/"}">${comparison?.slug === "ai-dungeon-vs-friends-and-fables" ? "AI Dungeon vs Friends &amp; Fables" : "Game comparisons"}</a></div></div>
    <section class="home-section spotlight">${sectionHeading("Games in the spotlight", "View all games", "/games/", "compass")}<div class="game-grid">${featured
      .map(gameBySlug)
      .filter(Boolean)
      .map((g) => gameCard(g, true))
      .join("")}</div></section>
    <section class="home-section">${sectionHeading("From the field journal", "Visit the blog", "/blog/", "feather")}<div class="stories-grid">${pickStories(articles, ["Guide", "News", "Feature"]).map(storyCard).join("")}</div></section>
    <section class="method-strip"><div class="seal">${icon("scales", 33)}</div><div><h2>How we review AI RPGs</h2><p>We trace what a game remembers, which rules it enforces, and where players have to step in.</p></div><a class="button outline" href="/methodology/">Our methodology</a></section></div>`,
  };
}
function filtered(items, q, toText) {
  const query = q.toLowerCase().trim();
  return query
    ? items.filter((item) => toText(item).toLowerCase().includes(query))
    : items;
}
function searchForm(path, q, placeholder, hidden = "") {
  return `<form class="filter-form" action="${path}" method="get" role="search">${hidden}<label class="sr-only" for="query">${esc(placeholder)}</label><div class="query-box">${icon("search", 18)}<input id="query" type="search" name="q" value="${esc(q)}" placeholder="${esc(placeholder)}" maxlength="160"></div><button class="button green" type="submit">Search</button></form>`;
}
const noResults = (path) =>
  `<div class="empty"><h2>No matches this time.</h2><p>Try a game name or a shorter search term.</p><a class="text-link" href="${path}">Clear filters</a></div>`;
export function directory(url, origin = defaultOrigin) {
  const q = (url.searchParams.get("q") || "").trim().slice(0, 160);
  const items = filtered(games, q, (g) =>
    [g.name, g.genre, g.platform, g.bestFor, g.summary].join(" "),
  );
  const title = "Game directory",
    summary =
      "Explore AI role-playing games by premise, platform, and play style. Every profile includes an official link, a verdict, and further reading.";
  return {
    title,
    summary,
    noindex: !!q,
    schema: [crumbSchema([[title, "/games/"]], origin)],
    body: `<div class="wrap subpage">${pageIntro(title, summary, "Games", "map")}<div class="list-controls"><h2>${plural(items.length, "game")}</h2>${searchForm("/games/", q, "Search games or play styles")}</div><div class="game-grid directory-grid">${items.map((g) => gameCard(g)).join("")}</div>${items.length ? "" : noResults("/games/")}</div>`,
  };
}
function profileScores(review) {
  return `<section class="profile-scores" aria-labelledby="profile-scores-heading"><div class="profile-scores-heading"><h2 id="profile-scores-heading">Scout scores</h2><a href="/methodology/#star-ratings">How we score</a></div>
    ${ratingGroups
      .map(
        (group) =>
          `<div class="profile-score-group"><h3>${esc(group.label)}</h3><dl>${criteria
            .filter((c) => c.group === group.key)
            .map(
              ({ key, label, weight }) =>
                `<div><dt><a href="${articleUrl(review)}#rating-${key}">${esc(label)}</a> <small>${weight}%</small></dt><dd><span aria-hidden="true">★</span> ${review.ratings[key].score.toFixed(1)}<span class="sr-only"> out of 5</span></dd></div>`,
            )
            .join("")}</dl></div>`,
      )
      .join("")}${personalScore(review.ratings)}${weightEditor()}</section>`;
}
export function gameDetail(g, articles, origin = defaultOrigin) {
  const coverage = articles.filter((a) => a.games.includes(g.slug));
  const review = coverage.find(
    (a) => a.category === "Review" && a.games[0] === g.slug,
  );
  const reviewScore = review && overallRating(review.ratings);
  const facts = [
    ["Play style", g.genre],
    ["Platforms", g.platform],
    ["Play mode", g.playMode],
    ["Access and cost", g.accessSummary],
    ["Best for", g.bestFor],
    ["Tradeoff", g.tradeoff],
  ];
  const title = g.name,
    path = gameUrl(g);
  const studio = ["novelai", "character-ai"].includes(g.slug);
  const entity = studio
    ? {
        "@type": "WebApplication",
        applicationCategory: "EntertainmentApplication",
        operatingSystem: g.platform,
      }
    : { "@type": "VideoGame", gamePlatform: g.platform.split(/,\s*/) };
  return {
    title,
    summary: g.summary,
    image: illustration(g.slug),
    schema: [
      crumbSchema(
        [
          ["Games", "/games/"],
          [title, path],
        ],
        origin,
      ),
      {
        ...entity,
        "@id": origin + path + "#game",
        ...(reviewScore != null
          ? {
              review: {
                "@type": "Review",
                "@id": origin + articleUrl(review) + "#review",
                url: origin + articleUrl(review),
                name: review.title,
                author: { "@id": origin + "/#organization" },
                reviewRating: {
                  "@type": "Rating",
                  ratingValue: reviewScore,
                  bestRating: 5,
                  worstRating: 1,
                },
              },
            }
          : {}),
        name: title,
        description: g.description,
        url: g.official,
        genre: g.genre,
        image: origin + illustration(g.slug),
      },
    ],
    body: `<div class="wrap subpage game-profile">${crumbs([["Games", "/games/"], [title]])}
      <section class="game-lead"><div class="lead-plate">${art(illustration(g.slug), "", true)}</div>
      <div class="game-lead-copy"><div class="eyebrow">${icon("dice", 17)} Game profile</div><h1>${esc(g.name)}</h1>
      ${reviewScore != null ? `<a class="profile-overall" href="#profile-scores-heading"><span aria-hidden="true">★</span> Scout rating <strong>${reviewScore.toFixed(1)} / 5</strong></a>` : ""}
      <p class="lead-summary">${esc(g.summary)}</p><div class="button-row">${review ? `<a class="button green" href="${articleUrl(review)}">Read the full review</a>` : ""}<a class="button outline" href="${esc(g.official)}" rel="external">Official game site ${icon("link", 15)}</a></div></div></section>
      <div class="game-details"><div class="profile-info"><section><h2>Game facts</h2><dl class="facts">${facts
        .filter(([, v]) => v)
        .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
        .join("")}</dl></section>
      <section class="profile-about"><h2>About ${esc(g.name)}</h2><p>${esc(g.description)}</p></section></div>
      ${reviewScore != null ? profileScores(review) : ""}</div>
      ${sectionHeading("Related reading", "", "", "book")}<div class="stories-grid">${coverage.map(storyCard).join("")}</div>${sources(g.sources)}</div>`,
  };
}
const archiveDefinitions = {
  reviews: {
    title: "Game reviews",
    summary:
      "Find the right game for the campaign you have in mind, from a one-night mystery to a party that meets every week.",
    mark: "feather",
    category: "Review",
  },
  blog: {
    title: "The field journal",
    summary:
      "News, reviews, features, and practical guides for playing AI RPGs.",
    mark: "book",
  },
  comparisons: {
    title: "Game comparisons",
    summary:
      "Choose two to five games to compare their play styles, platforms, strengths, and tradeoffs side by side.",
    mark: "scales",
    category: "Comparison",
  },
};
const comparisonSlots = [
  ["left", "First"],
  ["right", "Second"],
  ["third", "Third"],
  ["fourth", "Fourth"],
  ["fifth", "Fifth"],
];
function compareTable(url, articles) {
  if (games.length < 2) return "";
  const picks = comparisonSlots.map(([name]) =>
    gameBySlug(url.searchParams.get(name)),
  );
  picks[0] ||= gameBySlug("ai-dungeon") || games[0];
  const fallback = gameBySlug("friends-and-fables");
  picks[1] ||=
    fallback && fallback !== picks[0]
      ? fallback
      : games.find((g) => g !== picks[0]);
  const selected = picks.filter(Boolean);
  const fields = comparisonSlots.map(
    ([name, ordinal], i) =>
      `<label>${ordinal} game${i > 1 ? " (optional)" : ""}<select name="${name}">${i > 1 ? '<option value="">None</option>' : ""}${games.map((g) => `<option value="${esc(g.slug)}"${g === picks[i] ? " selected" : ""}>${esc(g.name)}</option>`).join("")}</select></label>`,
  );
  const controls = `<form class="compare-controls" method="get" action="/comparisons/">${fields.join("")}<div class="compare-actions"><button type="button" class="compare-add" hidden>Add a game</button><button class="button green">Compare games</button></div></form>`;
  const duplicate = selected.find((g, i) => selected.indexOf(g) !== i);
  if (duplicate)
    return `<section class="compare-box">${controls}<p class="comparison-message" role="status">${esc(duplicate.name)} appears twice. Choose a different game for each column.</p></section>`;
  const reviews = selected.map((g) =>
    articles.find((a) => a.category === "Review" && a.games[0] === g.slug),
  );
  const row = (label, cells) =>
    `<tr><th scope="row">${esc(label)}</th>${cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`;
  const values = [
    ["Play style", "genre"],
    ["Platform", "platform"],
    ["Base cost", "accessSummary"],
    ["Who it suits", "bestFor"],
    ["Tradeoff", "tradeoff"],
  ];
  const names = new Intl.ListFormat("en").format(selected.map((g) => g.name));
  return `<section class="compare-box">${controls}${weightEditor()}<div class="table-hint compare-hint" hidden>Scroll sideways to see every game <span aria-hidden="true">↔</span></div><div class="compare-scroll" role="region" aria-label="Game comparison" tabindex="0"><table style="min-width:${9 + 12 * selected.length}rem"><caption class="sr-only">Compare ${esc(names)}</caption><thead><tr><th scope="col">At a glance</th>${selected.map((g) => `<th scope="col"><a href="${gameUrl(g)}">${esc(g.name)}</a></th>`).join("")}</tr></thead><tbody>${row(
    "Scout rating",
    reviews.map((a) =>
      a && overallRating(a.ratings) !== null
        ? `<a href="${articleUrl(a)}">${overallRating(a.ratings).toFixed(1)} / 5</a>`
        : "Unrated",
    ),
  )}<tr data-personal-row hidden><th scope="row">Your rating</th>${reviews.map((a) => `<td>${a && overallRating(a.ratings) !== null ? personalScore(a.ratings, false) : "Unrated"}</td>`).join("")}</tr>${criteria
    .map(({ key, label, weight }) =>
      row(
        `${label} · ${weight}% Scout weight`,
        reviews.map((a) =>
          esc(a?.ratings?.[key]?.score?.toFixed(1) ?? "Unrated"),
        ),
      ),
    )
    .join("")}${values
    .map(([label, key]) =>
      row(
        label,
        selected.map((g) => esc(g[key])),
      ),
    )
    .join("")}</tbody></table></div></section>`;
}
export function archive(kind, url, articles, origin = defaultOrigin) {
  const { title, summary, mark, category } = archiveDefinitions[kind];
  const chosen =
    category ||
    (categories.includes(url.searchParams.get("category"))
      ? url.searchParams.get("category")
      : "");
  const path = "/" + kind + "/",
    q = (url.searchParams.get("q") || "").trim().slice(0, 160);
  const matched = filtered(
    articles.filter((a) => !chosen || a.category === chosen),
    q,
    (a) =>
      [
        a.title,
        a.summary,
        ...a.games.map((s) => gameBySlug(s)?.name || ""),
      ].join(" "),
  );
  const tabs =
    kind === "blog"
      ? `<nav class="tabs" aria-label="Article categories">${["", ...categories].map((c) => `<a href="/blog/${c ? "?category=" + c : ""}"${c === chosen ? ' aria-current="true"' : ""}>${categoryLabels[c] || "All articles"}</a>`).join("")}</nav>`
      : "";
  return {
    title,
    summary,
    noindex:
      !!q || comparisonSlots.some(([name]) => url.searchParams.has(name)),
    schema: [crumbSchema([[title, path]], origin)],
    body: `<div class="wrap subpage">${pageIntro(title, summary, kind === "blog" ? "Blog" : title, mark)}${kind === "comparisons" ? compareTable(url, articles) : ""}${tabs}<div class="list-controls"><h2>${kind === "comparisons" ? "Editorial comparisons" : plural(matched.length, chosen === "Review" ? "review" : "article")}</h2>${searchForm(path, q, "Search " + (kind === "blog" ? "articles" : kind), kind === "blog" && chosen ? `<input type="hidden" name="category" value="${esc(chosen)}">` : "")}</div>${matched.length ? `<div class="stories-grid">${matched.map(storyCard).join("")}</div>` : noResults(path)}</div>`,
  };
}
export function articleDetail(a, all, origin = defaultOrigin) {
  const game = gameBySlug(a.games[0]);
  const image = illustration(game?.slug),
    url = articleUrl(a);
  const type = a.category === "News" ? "NewsArticle" : "Article";
  const schema = {
    "@type": type,
    headline: a.title,
    description: a.summary,
    datePublished: a.date + "T00:00:00Z",
    image: origin + image,
    mainEntityOfPage: origin + url,
    author: { "@id": origin + "/#organization" },
    publisher: { "@id": origin + "/#organization" },
    articleSection: a.category,
    citation: a.sources.map((s) => s.url),
    about: a.games.map((s) => ({
      "@type": "Thing",
      name: gameBySlug(s)?.name || s,
    })),
  };
  const rating = a.category === "Review" ? overallRating(a.ratings) : null;
  if (rating !== null && game) {
    Object.assign(schema, {
      "@type": ["Article", "Review"],
      name: a.title,
      "@id": origin + url + "#review",
      reviewRating: {
        "@type": "Rating",
        ratingValue: rating,
        bestRating: 5,
        worstRating: 1,
      },
      itemReviewed: {
        "@id": origin + gameUrl(game) + "#game",
        "@type": ["novelai", "character-ai"].includes(game.slug)
          ? "WebApplication"
          : "VideoGame",
        name: game.name,
        url: game.official,
      },
    });
  }
  const related = all
    .filter(
      (other) => other !== a && other.games.some((s) => a.games.includes(s)),
    )
    .slice(0, 3);
  const [label, archiveLink] =
    a.category === "Review"
      ? ["Reviews", "/reviews/"]
      : a.category === "Comparison"
        ? ["Comparisons", "/comparisons/"]
        : ["Blog", "/blog/"];
  return {
    title: a.title,
    summary: a.summary,
    image,
    article: true,
    schema: [
      schema,
      crumbSchema(
        [
          [label, archiveLink],
          [a.title, url],
        ],
        origin,
      ),
    ],
    body: `<div class="wrap subpage article-wrap">${crumbs([[label, archiveLink], [a.title]])}
      <header class="article-title"><div class="eyebrow">${icon("feather", 16)} ${esc(a.category)}${game ? " <span> / </span> " + esc(game.name) : ""}</div>
      <h1>${esc(a.title)}</h1>${rating !== null ? scorecard(a.ratings, a.summary) : `<p class="lead-summary">${esc(a.summary)}</p>`}
      <div class="byline"><img src="/compass.svg" alt="" width="29" height="29"><a href="/about/">AI RPG Scout</a><span>·</span><time datetime="${esc(a.date)}">${fmtDate(a.date)}</time><span>·</span><span>${readingTime(a)} min read</span></div></header>
      <div class="article-layout">${articleOutline(a, image)}<article class="prose">${a.sections.map(articleSection).join("")}${sources(a.sources)}</article></div>
      ${related.length ? `${sectionHeading("Keep reading", "", "", "book")}<div class="stories-grid">${related.map(storyCard).join("")}</div>` : ""}</div>`,
  };
}
export function searchPage(url, articles) {
  const q = (url.searchParams.get("q") || "").trim().slice(0, 160);
  const g = filtered(games, q, (x) => [x.name, x.summary, x.genre].join(" "));
  const a = filtered(articles, q, (x) =>
    [
      x.title,
      x.summary,
      x.category,
      ...x.games.map((s) => gameBySlug(s)?.name || ""),
    ].join(" "),
  );
  return {
    title: "Search",
    summary: "Search the AI RPG Scout game directory and editorial archive.",
    noindex: true,
    body: `<div class="wrap subpage">${pageIntro("Search the field guide", "Find a game, a review, or a guide by name or topic.", "Search", "search")}${searchForm("/search/", q, "Search AI RPG Scout")}${q ? `<p class="result-count">${plural(g.length + a.length, "result")} for “${esc(q)}”</p>${g.length ? `${sectionHeading("Games", "", "", "dice")}<div class="game-grid">${g.map((x) => gameCard(x)).join("")}</div>` : ""}${a.length ? `${sectionHeading("Articles", "", "", "book")}<div class="stories-grid">${a.map(storyCard).join("")}</div>` : ""}${g.length + a.length ? "" : noResults("/search/")}` : `<div class="search-start"><h2>Browse by section</h2><a href="/games/">Game directory</a><a href="/reviews/">Game reviews</a><a href="/comparisons/">Comparisons</a><a href="/blog/">The field journal</a></div>`}</div>`,
  };
}
