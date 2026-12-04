import { overallRating } from "./rubric.js";
import { games, categoryLabels } from "./catalog.js";

export const origin = "https://ai-rpg-scout.betterwood6.chatgpt.site";
export const domainOrigin = "https://airpgscout.com";

export function publicationOrigin(url, env) {
  return url.origin === domainOrigin || env.SCOUT_CUSTOM_DOMAIN_LIVE === "1"
    ? domainOrigin
    : env.SCOUT_HOST === "cloudflare" && url.hostname.endsWith(".workers.dev")
      ? url.origin
      : origin;
}
export const contact = "ashdhiraarsh@gmail.com";
export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
export const articleUrl = (article) =>
  "/articles/" + encodeURIComponent(article.slug) + "/";
export const gameUrl = (game) =>
  "/games/" + encodeURIComponent(game.slug) + "/";
export const fmtDate = (date) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date + "T12:00:00Z"));
const paths = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="m3 6 9 7 9-7"/>',
  book: '<path d="M12 5C9 3 6 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7-1-10 1Zm0 0v15"/>',
  map: '<path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3Zm7-3v15m6-12v15"/>',
  compass:
    '<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1Z"/>',
  feather:
    '<path d="M20 3C10 2 4 8 6 16c7 2 15-3 14-13ZM3 21l12-12M6.5 15.5h5m-1-4v-3"/>',
  scales: '<path d="M12 3v17m-5 1h10M3 7l9-2 9 2M5 7l-4 8h8Zm14 0-4 8h8Z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  cross: '<path d="m5 5 14 14m0-14L5 19"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  spark:
    '<path d="M12 1c1.1 6.7 4.3 9.5 10 11-5.7 1.5-9 4.2-10 11-1.2-6.7-4.3-9.4-10-11C7.6 10.5 10.7 7.7 12 1Z"/>',
  stack: '<path d="m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5m-20 5 10 5 10-5"/>',
  dice: '<path d="m12 2 9 5v10l-9 5-9-5V7Zm-9 5 9 5 9-5m-9 5v10"/>',
  link: '<path d="M14 4h6v6M20 4l-9 9M9 5H5v15h15v-5"/>',
  flag: '<path d="M5 21V3c5-3 9 3 15 0v10c-6 3-10-3-15 0"/>',
  scroll:
    '<path d="M5 4h13a3 3 0 0 1 3 3v2h-5V7a3 3 0 0 1 3-3M5 4a3 3 0 0 1 3 3v11a3 3 0 1 1-6 0v-2h6m-3 5h10a3 3 0 0 0 3-3V9"/>',
};
export function icon(name, size = 20) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.spark}</svg>`;
}
const nav = [
  ["Games", "/games/"],
  ["Reviews", "/reviews/"],
  ["Comparisons", "/comparisons/"],
  ["Blog", "/blog/"],
  ["About", "/about/"],
];
const logo =
  '<a class="brand" href="/" aria-label="AI RPG Scout home"><img src="/compass.svg" alt="" width="47" height="47"><span>AI RPG <i>Scout</i></span></a>';
const navLinks = (path) =>
  nav
    .map(
      ([name, url]) =>
        `<a href="${url}"${path.startsWith(url) ? ' aria-current="page"' : ""}>${name}</a>`,
    )
    .join("");
const header = (path) =>
  `<a class="skip" href="#main">Skip to content</a><header class="masthead"><div class="wrap mast-inner">${logo}<nav class="main-nav" aria-label="Primary">${navLinks(path)}</nav><div class="header-actions"><a class="search-toggle icon-button" href="/search/" aria-label="Search AI RPG Scout">${icon("search", 21)}</a><a class="subscribe-button" href="#newsletter">${icon("mail", 17)}<span>Newsletter</span></a><details class="mobile-menu"><summary aria-label="Navigation menu">${icon("menu")}</summary><nav aria-label="Mobile navigation">${navLinks(path)}<a href="#newsletter">Newsletter</a></nav></details></div></div></header>`;
const footer = (invite) =>
  `<footer><section class="newsletter" id="newsletter"><div class="wrap newsletter-inner"><div><div class="eyebrow"><span class="short-rule"></span>THE SCOUT’S DISPATCH</div><h2>News from the field.</h2><p>Get new reviews, game discoveries, and guides in your inbox.</p></div><form class="newsletter-form" action="/api/newsletter" method="post"><label for="newsletter-email">Your email address</label><div class="email-row"><input required type="email" name="email" id="newsletter-email" autocomplete="email" maxlength="254" placeholder="you@example.com"><button type="submit">Subscribe</button></div><label class="signup-consent"><input type="checkbox" name="consent" value="yes" required> Email me the AI RPG Scout newsletter.</label><p class="form-status" role="status">Unsubscribe any time. <a href="/privacy/">Privacy policy</a></p></form></div></section><div class="wrap footer-main">${logo}<nav aria-label="Footer"><a href="/about/">About us</a><a href="/methodology/">Methodology</a><a href="mailto:${contact}">Contact</a>${invite ? `<a href="${esc(invite)}" rel="external">Discord</a>` : ""}<a href="/feed.xml">RSS</a><a href="/admin/">Editor login</a></nav><small>© AI RPG Scout</small></div></footer>`;
export const gameBySlug = (slug) => games.find((game) => game.slug === slug);
export function readingTime(article) {
  const words = [article.summary];
  for (const { heading, paragraphs, artifact } of article.sections) {
    words.push(heading, ...paragraphs);
    if (!artifact) continue;
    words.push(artifact.caption);
    if (artifact.type === "table")
      words.push(...artifact.columns, ...artifact.rows.flat());
    if (artifact.type === "checklist") words.push(...artifact.items);
    if (artifact.type === "example") words.push(artifact.text);
  }
  for (const entry of Object.values(article.ratings || {}))
    words.push(entry.reason);
  return Math.max(
    1,
    Math.ceil(words.join(" ").trim().split(/\s+/).length / 225),
  );
}
export const artNames = new Set([
  "ai-dungeon",
  "friends-and-fables",
  "novelai",
]);
const extraArt = {
  "hidden-door": "hidden-door",
  "ai-game-master": "ai-game-master",
  everweave: "everweave",
  "deep-realms": "deep-realms",
  voyage: "voyage",
  "ai-realm": "ai-realm",
  "character-ai": "character-ai",
  "isekai-zero": "isekai-zero",
  "infinite-worlds": "infinite-worlds",
};
export const illustration = (slug) =>
  "/art/" + (artNames.has(slug) ? slug : extraArt[slug] || "hero") + ".webp";
export function art(src, alt = "", priority = false) {
  return `<img src="${esc(src)}" alt="${esc(alt)}" loading="${priority ? "eager" : "lazy"}" decoding="async"${priority ? ' fetchpriority="high"' : ""}>`;
}
export function page(
  {
    title,
    summary,
    path,
    body,
    invite,
    schema = [],
    image = "/art/hero.webp",
    noindex = false,
    article = false,
  },
  publicOrigin = origin,
) {
  const origin = publicOrigin;
  const fullTitle =
    path === "/"
      ? "AI RPG Scout | Reviews and guides to AI role-playing games"
      : title + " | AI RPG Scout";
  const canonical = origin + path;
  const graph = [
    {
      "@type": "Organization",
      "@id": origin + "/#organization",
      name: "AI RPG Scout",
      url: origin,
      logo: origin + "/compass.svg",
      email: contact,
    },
    ...schema,
  ];
  const xml = esc;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#183c32"><title>${xml(fullTitle)}</title><meta name="description" content="${xml(summary)}"><link rel="canonical" href="${xml(canonical)}">${noindex ? '<meta name="robots" content="noindex,follow">' : ""}<meta property="og:type" content="${article ? "article" : "website"}"><meta property="og:site_name" content="AI RPG Scout"><meta property="og:title" content="${xml(fullTitle)}"><meta property="og:description" content="${xml(summary)}"><meta property="og:url" content="${xml(canonical)}"><meta property="og:image" content="${xml(origin + image)}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/compass.svg" type="image/svg+xml"><link rel="alternate" type="application/rss+xml" href="/feed.xml" title="AI RPG Scout"><link rel="preload" href="/fonts/gloock.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/site.css?v=5"><script defer src="/site.js?v=5"></script><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c")}</script></head><body>${header(path)}<main id="main">${body}</main>${footer(invite)}</body></html>`;
}
export function crumbs(entries) {
  return `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a>${entries.map(([label, url]) => `<span aria-hidden="true">/</span>${url ? `<a href="${esc(url)}">${esc(label)}</a>` : `<span aria-current="page">${esc(label)}</span>`}`).join("")}</nav>`;
}
export function crumbSchema(entries, publicOrigin = origin) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [["Home", "/"], ...entries].map(([name, url], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: publicOrigin + url,
    })),
  };
}
export function sources(items) {
  return `<section class="sources" id="sources"><h2>Sources &amp; further reading</h2><ul>${items.map(({ url, label }) => `<li><a href="${esc(url)}" rel="external">${esc(label)} ${icon("link", 14)}</a><span>${esc(new URL(url).hostname.replace(/^www\./, ""))}</span></li>`).join("")}</ul></section>`;
}
export function sectionHeading(title, label, link, mark = "compass") {
  return `<div class="section-head"><div class="head-title">${icon(mark, 25)}<h2>${esc(title)}</h2></div><span class="heading-rule"></span>${link ? `<a class="directory-link" href="${link}">${label}</a>` : ""}</div>`;
}
const spotlightNotes = {
  "ai-dungeon":
    "An open-ended text adventure where one choice can take a story anywhere.",
  "friends-and-fables":
    "An AI game master, a character sheet, and a seat at your own tabletop campaign.",
  novelai:
    "A writing-first sandbox for players who want a hand in every line of the story.",
};
const coverTags = {
  "ai-dungeon": "Text adventure",
  "friends-and-fables": "Tabletop RPG",
  novelai: "Storytelling",
};
export function gameCard(game, spotlight = false) {
  return `<article class="game-card"><a class="cover-link" href="${gameUrl(game)}" aria-label="Explore ${esc(game.name)}">${art(illustration(game.slug))}<span class="image-label">${icon("dice", 14)} ${esc(coverTags[game.slug] || game.genre)}</span></a><div class="game-card-copy"><h3><a href="${gameUrl(game)}">${esc(game.name)}</a></h3><p>${esc(spotlight ? spotlightNotes[game.slug] || game.summary : game.summary)}</p></div></article>`;
}
const articleIcons = {
  Guide: "map",
  Review: "feather",
  Comparison: "scales",
  Feature: "book",
  News: "scroll",
};
export function storyCard(article) {
  const g = gameBySlug(article.games[0]);
  const score =
    article.category === "Review" ? overallRating(article.ratings) : null;
  return `<article class="story-card"><div class="story-meta">${icon(articleIcons[article.category], 15)} ${esc(article.category)}${score !== null ? `<span class="card-rating" aria-label="Scout rating: ${score.toFixed(1)} out of 5">★ ${score.toFixed(1)}/5</span>` : ""}<span class="meta-dot">·</span><span>${readingTime(article)} min read</span></div><h3><a href="${articleUrl(article)}">${esc(article.title)}</a></h3><p>${esc(article.summary)}</p><div class="story-end">${g ? `<a href="${gameUrl(g)}">${esc(g.name)}</a><span> / </span>` : ""}<time datetime="${esc(article.date)}">${fmtDate(article.date)}</time></div></article>`;
}
export function pageIntro(title, summary, parent, mark = "compass") {
  return `<div class="archive-intro">${crumbs([[parent || title]])}<div class="intro-icon">${icon(mark, 25)}</div><h1>${esc(title)}</h1><p>${esc(summary)}</p></div>`;
}
