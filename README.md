# AI RPG Scout

AI RPG Scout is an illustrated field guide to AI role-playing games. The launch edition covers 12 games in 54 reviews, comparisons, guides, features, and news articles. It runs as a Cloudflare-compatible ES module Worker with a D1 database. Public pages, search, filters, comparison tables, metadata, RSS, and the sitemap render on the server.

## Run locally

Use Node.js 22.13 or newer. Run `npm ci`, then `npm run dev` and open the URL on the port printed by the server (3000 by default). Development data persists in the ignored `.scout-local/` directory. The local server strips identity headers and keeps the editor locked. The publishing checks exercise the authenticated workflow against a separate in-memory database.

## Edit the publication

Open `/admin/` on the hosted site and sign in with the editor’s ChatGPT account. Create an article, enter a headline and summary, select its category and related games, and add sections and source links. Save a draft to keep a revision private or publish to update the public article, archive, search, and feed. Withdrawing an article takes it out of the public directory and sitemap. The desk also exports newsletter subscribers with their personal unsubscribe links. This release collects subscriptions; sending issues requires a mailing service.

Seed game profiles and articles are stored in `content/`. The CMS stores revisions separately in D1. Editorial source mapping and public-demo field notes live in `research/`. Illustrations represent editorial themes and do not depict game interfaces.

## Build and verify

- `npm run build` bundles the Worker and its local fonts, art, stylesheet, and browser script. Deployable output is in `dist/`.
- `npm run check` validates the content, the publishing lifecycle, and every indexable page.
- `node scripts/check-content.mjs --links` also follows external game and source links. An HTTP result is an access check, not a factual endorsement.

The Sites hosting manifest declares the D1 binding as `DB`. The build includes SQL migrations and their journal under `dist/.openai/drizzle/`. Set the server-only runtime variable `SCOUT_EDITOR_EMAIL` to the authorized editor’s login email. The deployed gateway supplies authenticated identity headers. An alternative hosting setup must provide equivalent trusted authentication before exposing the editor.
