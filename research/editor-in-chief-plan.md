# AI RPG Scout editorial agent implementation plan

**Decision.** Use Nous Research’s Hermes Agent for the editor-in-chief and writer. Run the agents outside the public web Worker. Let Scout’s existing CMS own article revisions, editorial approvals and publication. Give the editor one measurable objective: grow visits from people looking to choose or play AI RPGs. Measure total sessions and use organic landing sessions as the primary measure for search-led commissions.

**First milestone.** Have the editor pitch one new article, one update and one idea to drop, backed by real search results and an inventory of what Scout already covers. Get this working before automating publication. The 54 existing articles and 12 game profiles give the editor a back catalogue to learn from on day one.

## 1. Give each role a written remit and a limited account

| Role | Decisions and access |
| --- | --- |
| Owner | Owns audience, site goal, methodology, budget and structural changes. Can pause the editor, withdraw an article or restore a revision. |
| Editor-in-chief | Reads aggregate analytics and the live catalogue. Selects topics and titles, commissions work, requests revisions, rejects drafts and approves specific revisions for publication. Can shift assignments between existing formats. |
| Writer | Reads the brief, public sources, Scout’s style guide and relevant existing coverage. Submits a draft and private evidence notes. Its credentials allow draft submission on assigned work only. |
| Publishing service | Accepts a valid editor approval, runs deterministic checks and publishes the approved revision. Records the result. Has no discretion over the subject or verdict. |

Put the remit in an owner-controlled file such as `editorial/charter.md`. Reference `research/editorial-style.md`, its six worked examples, `research/field-notes.md`, and the current `lib/rubric.js`. Have the agents read the current versions for each commission. Keep the repository checkout read-only for routine editorial work. The research and learning tools should have access to aggregate counts only. Keep subscriber addresses, mail credentials, deployment keys and human editor sessions outside both agents.

**Owner approval boundary.** An extra comparison between existing games is an ordinary commission. A permanent new “Pricing Tracker” format, navigation change, new rubric or new content vertical goes to an owner-only proposal queue. Include the reader problem, observed demand, expected gain, work required, success measure and reversal plan. Only an authenticated owner can approve a proposal. Approval creates an implementation task or PR. Audience and site goal are owner-authored fields with no agent write path. Writing more articles for an unrelated audience is outside the commissioning remit even if the keyword volume is attractive.

## 2. Establish what gets visits and where pages rank

Use three data sources with different jobs. Start with one spelling of each canonical URL and keep publication date, last substantial update, category, primary game and topic cluster alongside it.

| Source | Collect | What the editor can answer |
| --- | --- | --- |
| Google Analytics 4 | Sessions and engaged sessions by landing page, date and channel. Add country and device views. Track comparison use, official-game clicks and completed newsletter signup as aggregate secondary events. | Which articles attract visits? Which traffic sources grow? Do visitors go on to use Scout? |
| Google Search Console | Daily page totals plus separate query/page reports with clicks, impressions, CTR and average position. Segment by country and device where useful. | Which searches already show Scout? Where are impressions growing without clicks? Which pages compete for the same query? |
| Keyword and search-results provider | Estimated monthly searches and trends by language/market, plus dated results for a shortlist of queries. DataForSEO can supply both. | What do people search for outside Scout’s current reach? Which sites answer them today? |

Verify a URL-prefix Search Console property for the public Scout origin using a supported ownership method, submit its sitemap, and grant the ingestion account read access. Configure a GA4 property and install its measurement tag on public pages with the appropriate consent controls. Exclude editorial and unsubscribe routes. Strip query strings that can contain tokens or user-entered text. Record a newsletter event only after a successful signup. Keep emails out of events. Validate one test visit, one entry page and one conversion before enabling production reporting.

Fetch the last available history and record the coverage dates. New analytics instrumentation starts collecting from installation. Import daily with overlapping windows and upserts so late data settles. Keep independent page-total and query tables because Search Console can omit queries. Show its average position with impressions and the reporting window. Use dated, locale-specific rank checks for a small watchlist when the editor needs an actual result position. GA4 sessions, Search Console clicks and point-in-time rankings have different definitions.

**Acceptance check.** Select an actual page and reconcile its last complete reporting window to each provider’s UI using the same filters and timezone. The dashboard should display the last successful import, empty data versus a measured zero, and filters for page, game, format, channel and period. Preserve an “unclassified” group for new URLs.

## 3. Teach the editor to find topics Scout can win

1. Seed candidates from Search Console queries, game launches and patch notes, official pricing changes, gaps in existing comparison tables, and questions from player communities. Use the live CMS inventory as well as repo files so previously commissioned articles are visible.
2. Cluster by the reader’s decision. “AI Dungeon alternatives for groups” and “multiplayer games like AI Dungeon” may belong on one page. Record country, language, date and confidence for the demand estimate. Keep low-volume product questions eligible when first-party impressions or an important product change support them.
3. Fetch the first ten organic results for shortlisted clusters. Count unique competing domains. For each, record whether its page answers the exact question, uses current game details, and gives the reader enough evidence to act. Count the strong direct answers separately. Note official pages, forums, video and result features that may absorb clicks. A search engine’s approximate number of results and an advertiser-competition metric both make poor organic competition measures.
4. Record what Scout could add: a verified comparison of host charges, a reproducible procedure, or an answer that changed after a patch. Inspect Scout’s closest existing page. Choose **write**, **refresh**, **merge proposal** or **skip**. Prefer updating a useful URL when it already owns the intent. Merges that require redirects go through owner review.
5. Rank eligible ideas by **expected incremental organic clicks per unit of editorial effort**. Start with broad low/base/high scenarios for likely impressions and CTR, using comparable Scout pages where possible. Discount the cost of displacing an existing Scout result and account for research effort. Record uncertainty, sources and spend. Use an ordinal priority until observations support numeric estimates. A quota of new URLs would reward the wrong behavior.

**Illustrative decision, with invented figures.** Suppose a broad “best AI RPG” cluster has 2,000 monthly searches and eight strong domains in the first ten results. A “who pays for multiplayer turns?” cluster has 180 searches and one direct answer. Scout already has comparisons, so the first action is to inspect their pricing rows. If one ranks for this question, update its host/guest table and measure the cluster. If relevant impressions are split across unrelated pages and no page answers the full decision, commission a comparison. The lower-volume idea earns priority only if Scout can verify provider terms and expects enough additional visits for the work.

**Brief handed to the writer.** Include reader and decision, primary cluster, working title, content type, existing URL or proposed slug, why now, current Scout coverage, top competitors, the missing answer, required sources or test, desired artifact, predicted outcome range, effort ceiling and evaluation date. Tag all forecasts as predictions. Leave room for the writer to change the title or conclusion when research contradicts the premise.

## 4. Implement the two Hermes roles

A small persistent Linux host can run the Hermes scheduler and two separately credentialed workers. Pin the Hermes version and model configuration. Use the editor profile for commissioning and review, the writer profile for research and drafting. Mount only the files and secrets each worker needs. A Hermes profile organizes state; separate OS users or containers and server-enforced API scopes provide the permission boundary.

Give the editor narrow tools to read aggregate metrics, inspect the catalogue, commission work, review a revision, approve publication, record an outcome and submit a site proposal. Give the writer tools to fetch public evidence, read its brief and submit its draft. Use a durable assignment ID for handoff. A writer can resume or be replaced without losing the brief. If using the Hermes task board, store the Scout assignment ID there and keep lifecycle and approval authority in Scout. Avoid building two competing task queues.

A basic scheduled script calling two model APIs is also viable. It saves a service if all you want is a scheduled draft. Hermes earns its place here through distinct persistent roles, scheduled reviews and repeatable research skills. Build the Scout tools as ordinary typed HTTP interfaces so changing agent runtimes later leaves analytics, evidence and approvals intact. Hermes memory may help a writer remember a useful technique. Search outcomes and permission changes belong in records the owner can inspect.

## 5. Make the writer research and write like Scout

The writer returns a CMS-compatible article and a private claim ledger. For material claims, record the source URL, date checked, version or plan when relevant, supporting passage or observation and unresolved conflict. Prefer official terms and release notes for current features and prices. Use independent reports for how those features behave. Check mutable claims again at approval. If there is no evidence for a conclusion, narrow it or return the brief.

The first paragraph should resolve the reader’s decision. Read the headings in isolation: a reader scanning them should learn the findings. Use a table for comparable options or costs, a checklist for a task, and a short example when the input itself matters. Write the verdict in Scout’s voice and place supporting references at the end. Use firsthand language only for a documented Scout test. For a review, require the eight current criterion scores, specific reasons and the existing weighted rating calculation. Article agents cannot edit the rubric or the reader’s chosen weights.

The editor reads the underlying evidence for the central verdict and volatile facts, then reviews the rendered page, headings alone, evidence ledger and nearest existing article. It records **approve**, **revise** with specific defects, or **reject** with a reason. Suggested initial limit: two revision rounds before shelving a brief or narrowing its scope. Calibration examples should include the vague fictional-storyline heading, a price with no plan or date, a source-roundup opening, and a good comparison table. This gives both agents concrete examples of the owner’s taste.

## 6. Connect approval to automatic publication

The existing Worker already renders D1-backed CMS articles through the archive, search, feed and sitemap. `lib/editorial.js` validates articles and `lib/publishing-store.mjs` applies revision checks. Extract a shared article service for both the owner UI and a new authenticated agent API. Keep the existing browser sign-in. Issue narrowly scoped service identities for agent calls. GitHub PRs remain the route for site code, templates and policy changes.

Add records for commissions, immutable draft revisions, approval decisions, publication events, performance snapshots, experiments and site proposals. Start with this lifecycle:

`pitched → commissioned → drafted → in review → approved → published → measured`

Allow `in review → changes requested → drafted` and terminal rejection. Enforce transitions on the server. An approval binds article ID, content digest and revision. Any edit invalidates it. A publish transaction checks editor authority, expected live revision and a unique idempotency key before promoting the approved content. Keep the preceding public revision for rollback. Respect owner edits made while an agent was writing. A retried job should return the original result.

Run schema, slug, related-game, source-link, duplicate-intent and format checks. Render the draft at phone and desktop widths and check tables, headings, metadata, canonical URL and internal links. Give editorial judgments to the editor and deterministic rules to code. After publication check the live route, archive, RSS and sitemap. An owner-visible event records the outcome. Include a global publishing pause, retryable job leases and provider spend caps. On missing research data, defer a forecast or keep a brief in the queue.

**Acceptance check.** A writer cannot publish. Changing an approved headline requires fresh approval. Repeated publish calls produce one article. A concurrent human edit is preserved. An owner can restore the prior version. An article credential cannot access newsletter members, send email, alter the audience or approve a site proposal.

## 7. Make wins and losses change the next commission

Before publishing, freeze the target query cluster, outcome range, baseline, comparable pages and measurement dates. Use 7 days to catch discovery or indexing problems, 28 days for an early read and 90 days for evergreen outcomes. News needs a shorter useful-life window. Compare like formats at similar ages, account for market-wide traffic changes, and evaluate total cluster traffic across related Scout pages. Use seasonally matched windows where available.

| Observed outcome | Editor’s next move |
| --- | --- |
| Few impressions, page absent from the index | Check indexing, canonical and internal discovery first. Mark the topic result pending. |
| Impressions and position are steady, CTR trails comparable pages | Inspect the live results and title promise. Test a more precise title and log its date. |
| Search clicks rise, organic sessions lag | Reconcile instrumentation, consent and date ranges before changing editorial policy. |
| New article gains clicks while an older Scout page loses the same amount | Inspect query overlap and total cluster visits. Improve or consolidate coverage. |
| A format repeatedly beats its forecast across comparable topics | Commission another in that format, keeping an exploration slot for an untested idea. |

Learning should be explicit. A weekly report lists each prediction, result, likely explanation, confounders, confidence and next action. For a loss, distinguish weak demand, tough competition, a weak article and a tracking failure. For sparse data record “inconclusive” and revisit. Monthly, test one change to the prioritization rules against held-out or subsequently commissioned topics. Version every change, record how to reverse it and preserve unsuccessful examples. Traffic may influence topic selection. A game’s review score continues to reflect the published methodology.

## 8. Deliver in stages the owner can verify

| Stage | Implement | Exit test |
| --- | --- | --- |
| 1. Measurement | Owner charter, read-only catalogue, Search Console verification, GA4 setup, daily imports and page dashboard | Reconcile real traffic and rankings for one existing article. Record how much history exists. |
| 2. Commissioning | Search-volume and results adapters, cache, intent clustering, deduplication and a weekly pitch report | Show a new pitch, refresh and rejection with dated demand, competitor URLs and an effort estimate. |
| 3. Drafting | Two Hermes roles, brief contract, evidence ledger, mobile preview, editorial feedback and saved revisions | Produce one guide and one comparison in staging. Seed a wrong price and a vague heading. Both must come back for revision. |
| 4. Publishing | Scoped CMS API, expiring job leases, exact-revision approval, rollback, audit log and owner pause | Run assignment through publish in staging. Pass denial, retry, stale-edit and rollback checks. Verify the page is discoverable. |
| 5. Bounded production | Start with two existing-format commissions per week as a proposed ceiling. The editor can publish approved articles itself. Owner receives the weekly report and structural proposals. | Audit the first production articles and confirm that evidence quality, spend and duplicate rates support increasing throughput. |
| 6. Learning | Scheduled outcome reviews, cluster comparisons, a versioned decision journal and a monthly experiment | Trace one new commission to an observed result. Show one instance where evidence was too weak to change the policy. |

Suggested initial cadence: import metrics daily, commission weekly, review drafts when ready and evaluate each article when its evidence window closes. Cache volume lookups by market and refresh search results on shortlisted topics. Set separate monthly limits for keyword data, search-result requests and model usage. Report spend per approved article and per incremental visit once sufficiently measured. Select caps after a dry run shows actual usage.

**Owner setup to plan for.** Provide access to the verified Search Console property, an analytics property, a keyword/SERP account with a budget, and a host/model account for the two agents. US-English is a reasonable pilot market only if early audience data supports it. Keep the target market configurable and the existing audience charter fixed. Delivery time will depend on provider access and engineering capacity. Search-performance validation will take weeks even if the implementation ships earlier.

## Implementation references

- [Scout editorial guide and worked examples](editorial-style.md) and [documented play observations](field-notes.md)
- [Hermes profiles](https://hermes-agent.nousresearch.com/docs/user-guide/profiles/), [scheduled jobs](https://hermes-agent.nousresearch.com/docs/user-guide/features/cron/) and [task handoff](https://hermes-agent.nousresearch.com/docs/user-guide/features/kanban/)
- [Search Console ownership verification](https://support.google.com/webmasters/answer/9008080), [Search Analytics API](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) and [interpreting Search Console alongside Analytics](https://developers.google.com/search/docs/monitor-debug/google-analytics-search-console)
- [GA4 reporting dimensions and metrics](https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema)
- [DataForSEO search-volume endpoint](https://docs.dataforseo.com/v3/keywords_data/google_ads/search_volume/live/) and [organic search results](https://docs.dataforseo.com/v3/serp/google/organic/live/advanced/)
- [Google guidance on generative AI and useful search content](https://developers.google.com/search/docs/fundamentals/using-gen-ai-content/)
