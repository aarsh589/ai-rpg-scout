import { countPageView, metricsReport } from "../lib/metrics.js";
import assets from "scout:assets";
import { games, seedArticles } from "../lib/catalog.js";
import {
  articleUrl,
  esc,
  gameUrl,
  domainOrigin,
  publicationOrigin,
  page,
} from "../lib/view.js";
import {
  home,
  directory,
  gameDetail,
  archive,
  articleDetail,
  searchPage,
} from "../lib/pages.js";
import { infoPage } from "../lib/info.js";
import {
  publishedArticles,
  discordInvite,
  editorialRoutes,
} from "../lib/editorial.js";

const sections = [
  "/",
  "/games/",
  "/reviews/",
  "/comparisons/",
  "/blog/",
  "/about/",
  "/methodology/",
  "/privacy/",
];
function response(body, type, status = 200, extra = {}) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      ...extra,
    },
  });
}
function serveFile(path, head = false) {
  if (!Object.hasOwn(assets, path)) return null;
  const [type, encoded] = assets[path];
  let body = null;
  if (!head) body = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  return response(body, type, 200, { "Cache-Control": "public, max-age=3600" });
}
function xmlList(articles, origin) {
  const urls = [
    ...sections,
    ...games.map(gameUrl),
    ...articles.map(articleUrl),
  ];
  return (
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls
      .map((path) => "<url><loc>" + esc(origin + path) + "</loc></url>")
      .join("") +
    "</urlset>"
  );
}
function feed(articles, origin) {
  const items = articles
    .slice(0, 40)
    .map(
      (a) =>
        `<item><title>${esc(a.title)}</title><link>${esc(origin + articleUrl(a))}</link><guid>${esc(origin + articleUrl(a))}</guid><pubDate>${new Date(a.date + "T00:00:00Z").toUTCString()}</pubDate><category>${esc(a.category)}</category><description>${esc(a.summary)}</description></item>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>AI RPG Scout</title><link>${origin}</link><description>Reviews, features, comparisons, and guides to AI role-playing games.</description><language>en</language><atom:link href="${origin}/feed.xml" rel="self" type="application/rss+xml"/>${items}</channel></rss>`;
}
export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (url.hostname === "www.airpgscout.com") {
      return Response.redirect(domainOrigin + path + url.search, 308);
    }
    const origin = publicationOrigin(url, env);
    if (path === "/api/hermes/metrics") return metricsReport(request, env, url);
    const routed = await editorialRoutes(request, env);
    if (routed) return routed;
    if (!["GET", "HEAD"].includes(request.method))
      return response("Method not allowed", "text/plain", 405, {
        Allow: "GET, HEAD",
      });
    const head = request.method === "HEAD";
    const file = serveFile(path, head);
    if (file) return file;
    if (path === "/robots.txt")
      return response(
        head
          ? null
          : "User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /unsubscribe\nDisallow: /search/\nSitemap: " +
              origin +
              "/sitemap.xml\n",
        "text/plain; charset=utf-8",
      );
    if (
      !path.endsWith("/") &&
      /^\/(?:games|articles|reviews|comparisons|blog|about|methodology|privacy|search)(?:\/[a-z\d-]+)?$/.test(
        path,
      )
    ) {
      return new Response(null, {
        status: 308,
        headers: { Location: path + "/" + url.search },
      });
    }
    const articles = (await publishedArticles(seedArticles(), env.DB)).sort(
      (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title),
    );
    if (path === "/sitemap.xml")
      return response(
        head ? null : xmlList(articles, origin),
        "application/xml; charset=utf-8",
      );
    if (path === "/feed.xml")
      return response(
        head ? null : feed(articles, origin),
        "application/rss+xml; charset=utf-8",
      );
    let body;
    let status = 200;
    const parts = path.split("/").filter(Boolean);
    const [section, slug] = parts;
    if (path === "/") body = home(articles, origin);
    else if (path === "/games/") body = directory(url, origin);
    else if (path === "/search/") body = searchPage(url, articles);
    else if (
      parts.length === 1 &&
      ["reviews", "blog", "comparisons"].includes(section)
    )
      body = archive(section, url, articles, origin);
    else if (
      parts.length === 1 &&
      ["about", "methodology", "privacy"].includes(section)
    )
      body = infoPage(section, origin);
    else if (parts.length === 2 && section === "games") {
      const game = games.find((g) => g.slug === slug);
      if (game) body = gameDetail(game, articles, origin);
    } else if (parts.length === 2 && section === "articles") {
      const article = articles.find((a) => a.slug === slug);
      if (article) body = articleDetail(article, articles, origin);
    }
    if (!body) {
      status = 404;
      body = {
        title: "Page not found",
        summary: "This page could not be found.",
        noindex: true,
        body: '<div class="wrap subpage"><section class="empty"><h1>Page not found</h1><p>The page may have moved. The game directory is a good place to pick up the trail.</p><a class="button green" href="/games/">Browse games</a></section></div>',
      };
    }
    const invite = await discordInvite(env.DB);
    if (status === 200) {
      const count = countPageView(request, env.DB, url, path);
      if (context?.waitUntil) context.waitUntil(count);
      else await count;
    }
    return response(
      head ? null : page({ ...body, path, invite }, origin),
      "text/html; charset=utf-8",
      status,
    );
  },
};
