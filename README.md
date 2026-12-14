# AI RPG Scout

AI RPG Scout is an illustrated field guide to AI role-playing games. The launch edition covers 12 games in 54 reviews, comparisons, guides, features, and news articles. It runs as a Cloudflare-compatible ES module Worker with a D1 database. Public pages, search, filters, comparison tables, metadata, RSS, and the sitemap render on the server.

## Run locally

Use Node.js 22.13 or newer. Run `npm ci`, then `npm run dev` and open the URL on the port printed by the server (3000 by default). Development data persists in the ignored `.scout-local/` directory. The local server strips identity headers and keeps the editor locked. The publishing checks exercise the authenticated workflow against a separate in-memory database.

## Deploy from GitHub on Cloudflare Workers Free

In Workers & Pages, import this existing GitHub repository and select the branch containing `wrangler.jsonc`. Use the Worker name `ai-rpg-scout` and deploy command `npm run deploy`. The command builds the Worker, creates or reuses its D1 database and applies pending migrations before uploading. A local deployment uses the same command after `wrangler login`. Initial deployments serve on the account’s workers.dev address.

Set the Worker secret `SCOUT_ADMIN_PASSWORD` to a long randomly generated ASCII password. Sign in at `/admin/` as `editor`. Configure the Hermes and email secrets on the new host before enabling those integrations. Existing production data requires a separate private transfer before the custom-domain cutover.

## Edit the publication

Open `/admin/` and use the sign-in for your host. ChatGPT Sites uses the editor’s ChatGPT account. Create an article, enter a headline and summary, select its category and related games, and add sections and source links. Save a draft to keep a revision private or publish to update the public article, archive, search, and feed. Withdrawing an article takes it out of the public directory and sitemap. The desk also exports newsletter subscribers with their personal unsubscribe links. At `/admin/newsletter/` the editor can see signup dates and permissions, prepare an issue and review its audience. To enable delivery, configure server-only variables `SCOUT_RESEND_API_KEY` and `SCOUT_NEWSLETTER_FROM` with a Resend sending key and an address on a verified domain. Send the reviewed issue in batches of up to five. An uncertain delivery stays held for comparison with the provider logs.

### Newsletter operations

Open the [newsletter desk](https://airpgscout.com/admin/newsletter/) with the editor login. Subscribers are stored in D1 when the consent form succeeds. Signup sends no welcome email. The list is independent of the Hermes owner notifications.

1. For delivery, verify a dedicated sending subdomain in Resend. Store a sending-only key limited to that subdomain as the Worker secret `SCOUT_RESEND_API_KEY`. Set `SCOUT_NEWSLETTER_FROM` to an address on it. Keep credentials outside Git. Set `SCOUT_OWNER_EMAIL` to the editor inbox to enable tests.
2. Save an issue to freeze its audience. Use **Send test to owner** and verify receipt before sending to readers. This action never advances the queue and includes no live unsubscribe link. Within 24 hours, repeated tests of the same draft use the same Resend idempotency key.
3. Send reviewed issues manually. Unsubscribing removes queued copies. An accepted response means the provider took the message. Check the Resend logs for delivery and any held copies.

The desk shows daily counts for the last 30 UTC days starting with deployment of migration 0005 and the new Worker. They count server submissions, including bots. There is no backfill. Missing consent, malformed addresses and invalid payloads count as rejected. Browser-blocked forms, privacy opt-outs, cross-origin requests and outages are excluded. The counts store no email addresses or request identifiers.

The [editorial guide and six worked examples](research/editorial-style.md) cover game profiles, reviews, comparisons, guides, news and features.

Start each section in the article text with `##` and a heading that states the takeaway. Leave a blank line between paragraphs. Use the editor’s insertion controls or copy a template from “How to add tables, checklists and examples.” Each block belongs to the preceding section. A table takes two to four column names, then at least three data rows, with a vertical bar between cells. A checklist takes at least three lines beginning with `- `. An example preserves prompt or character-card line breaks. Give every published block a caption. For example:

```text
:::table Campaign handoff checks
When | What to verify
Leaving a shop | Price deducted from the purse
Giving away an item | Recipient recorded as the holder
Returning to camp | Inventory still reflects the handoff
:::
```

For a review, select the game and score World memory (20%), Character fidelity (15%), Agency (20%), Game mechanics (15%), Coherence (15%), Visual quality (5%), Cost (5%), and X factor (5%). Use half-star steps from one to five. Give one specific reason for each score. The public review takes the weighted mean of the rubric scores and rounds it to one decimal place. The editor displays earlier four-axis assessments as a reference while you rescore the game. A saved reassessment draft keeps those earlier notes until publication. A draft can hold incomplete scores or a table still awaiting rows. Changing the category to a guide, feature, comparison, or news removes the scorecard from that revision.

Seed game profiles and articles are stored in `content/`. The CMS stores revisions separately in D1. Editorial source mapping and public-demo field notes live in `research/`. Illustrations represent editorial themes and do not depict game interfaces.

## Build and verify

- `npm run build` bundles the Worker and its local fonts, art, stylesheet, and browser script. Deployable output is in `dist/`.
- `npm run check` validates the content, the publishing lifecycle, and every indexable page.
- `node scripts/check-content.mjs --links` also follows external game and source links. An HTTP result is an access check, not a factual endorsement.

The Sites hosting manifest declares the D1 binding as `DB`. The build includes SQL migrations and their journal under `dist/.openai/drizzle/`. Set the server-only runtime variable `SCOUT_EDITOR_EMAIL` to the authorized editor’s login email. The deployed gateway supplies authenticated identity headers. An alternative hosting setup must provide equivalent trusted authentication before exposing the editor.

## Page-view reporting

The signed-in owner can open `/admin/metrics/` for page and referral totals covering the last 7, 28 or 90 UTC days. The Worker counts successful public HTML page requests in D1 and excludes identifiable crawlers, prefetches, administration, unsubscribe links, and requests carrying Global Privacy Control or Do Not Track. The counters store the UTC day, canonical page path, a short source label and the count. They do not measure unique people or sessions. An AI service can appear as a source when a referrer or recognized campaign tag identifies it. Search position and appearances in AI answers need separate verified webmaster data.

Give the editor-in-chief a reporting-only server credential in `SCOUT_METRICS_TOKEN` (a random secret of at least 32 characters). Read `GET /api/hermes/metrics?days=28` with that secret as a Bearer authorization header. The report returns up to 500 `{day,path,source,views}` rows at a time. Repeat the request with the returned `next_cursor` URL-encoded into the `cursor` parameter, using the same period, until `next_cursor` is null. Article and referral data starts with deployment of this collector. An empty period can predate collection.


## Custom domain and Hermes

Sites handles TLS and custom-domain routing for `airpgscout.com` and `www.airpgscout.com`. Use the A, CNAME and verification TXT records returned for this Sites project. Once both HTTPS names resolve publicly, set `SCOUT_CUSTOM_DOMAIN_LIVE=1` in Sites and deploy to publish the custom-domain canonical URLs on the original platform hostname as well. The www hostname redirects to the apex and preserves the page and query.

Hermes uses independent editor and writer profiles. Only the editor can commission and release a reviewed revision. Public article delivery does not require either agent to be running. See [the runtime setup](hermes/README.md) and [the optional Search Console connection](hermes/search-console/README.md).
