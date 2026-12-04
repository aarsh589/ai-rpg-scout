# How to launch the AI RPG Scout editorial team

**The first milestone is one good editorial decision.** Give Hermes a week’s worth of ideas and ask it to propose one new article, one existing article to improve, and one idea to drop. The editor should be able to explain which reader each choice serves, what evidence supports it, and how we will know whether it worked. Then let a writer complete one assignment and watch the editor decide whether it deserves publication.

## 1. Start with what already works

| Verified on 4 December 2026 | What still needs to happen |
| --- | --- |
| The public site runs on Cloudflare. The homepage loads over HTTPS. The www address redirects to the same path on the main domain. The sitemap contains 74 URLs on airpgscout.com. | Verify the domain in Google Search Console and submit the sitemap. Check that the workers.dev copy also points search engines toward the custom domain before comparing results across hosts. |
| The editor can read the catalogue and page-view report. The writer can read its commission queue. The CMS enforces role permissions and checks the revision before publishing. Scout already covers 12 games in 54 articles. | Connect working model and research providers and prove the full editorial loop on one real assignment. |
| The workspace has two profiles and four paused Hermes jobs. The editor has a journal for proposals and outcomes. | Choose a persistent host, keep its scheduler running, and back up the editor’s journal. The editor profile has no Search Console credential configured today. |

## 2. Give Hermes a home and a spending limit

Keep the website on Cloudflare. Run Hermes on a machine that stays on when your laptop closes. An existing always-on Linux host avoids another subscription. A sleeping laptop is fine for manually trying the first commission. Free website hosting does not cover the agents’ inference or research costs.

Use the current GitHub branch containing the Cloudflare deployment and Hermes profiles. Follow the [tested install and profile commands](README.md) on the chosen host. The integration was tested with Hermes v0.23.6. Configure both profiles against https://airpgscout.com and check that each can discover its own Scout tools. On a shared machine, isolate the two profiles under separate OS accounts or containers. Give the editor its editorial and reporting credentials and the writer its draft-only credential. Keep the owner’s CMS login and newsletter list outside both profiles.

Start with a model/provider you already pay for if it supports Hermes. Run one read-only inference call in each profile. Give the writer a research task that requires opening an official game page and an independent source. A valid answer includes a claim you can locate on each page. Choose a monthly spending ceiling before resuming the jobs and use a provider-side hard limit where available. Record actual cost for the pilot before choosing a cheaper writer model or a more expensive reviewing model.

**Ready when** both profiles complete a model-backed run, the editor reads live page counts, and the writer can read its queue after restarting the host.

## 3. Connect the two free measurements first

| Reader question | Source | What Hermes should record |
| --- | --- | --- |
| Which articles are people arriving at? | Scout’s own D1 page-view report | Daily views by page and source, including identifiable AI referrals. Keep direct or unknown traffic in its own group. Views can include repeat visits. |
| Which Google searches show our articles? | Google Search Console | Page, query where available, impressions, clicks, click-through rate and average position for the same reporting window. Use page totals for the headline measure because Google omits some queries. |
| How many people search for a topic we have never covered? | Initially use search results, related queries, current player questions and product changes. Add a keyword-volume provider only if this uncertainty regularly changes commissioning decisions. | For a measured estimate, save provider, market, language, month and range. Otherwise label demand high, medium or uncertain and explain the evidence. |

In Search Console, create the **Domain** property for airpgscout.com. Add Google’s TXT verification value to Cloudflare DNS and submit https://airpgscout.com/sitemap.xml. Enable the Search Console API, give the reporting service account restricted property access, and configure its credential path in the editor profile. Run the existing 28-day report and compare one URL against Google’s dashboard using the same dates. A new domain can return no rows for several days. [Search Console setup and report limits](search-console/README.md)

Use **organic Google clicks to the covered pages** as the first growth measure. Show it alongside per-page views by source and coverage dates. Separately report identifiable AI referrals. An answer engine can cite Scout without sending a click, and a visit can arrive without a referrer. If AI visibility becomes a priority, track a small fixed list of questions manually with the date, engine and cited URL. Keep that sample separate from observed traffic. Start without a paid SEO subscription.

## 4. Commission topics by demand and gaps in existing answers

Every Monday, read the live catalogue, open commissions, recent journal entries and performance reports. Group possible titles by the decision a reader wants to make. Check the nearest existing Scout page first. A title change alone is rarely a reason to create a second URL.

For each shortlisted idea, inspect the first ten organic results for one representative query. Save the query, date, locale and URLs. Count **distinct sites giving a current, direct answer**. A forum thread with a precise, up-to-date answer counts. An old list mentioning a game in passing is weak competition. Record official pages and search features that might answer the question before someone clicks.

| Evidence | Editor’s decision |
| --- | --- |
| Repeated demand, few strong answers, and concrete evidence Scout can add | Commission a new article if Scout lacks a page serving that intent. |
| A Scout URL already has impressions for the question, but its answer is incomplete or dated | Refresh that URL. Record its existing traffic and preserve its slug. |
| Strong existing answers, weak evidence, or an audience outside Scout’s remit | Skip or defer. Write down what future evidence would change the decision. |

When comparable monthly estimates exist, use demand divided by one plus the count of strong competing sites as a **shortlist tie-breaker**. Keep the estimate and competitor count visible. An uncertain forecast, a misleading title, or an article with nothing distinctive to add can still lose the commission.

**Illustrative pitch:** “Which AI RPGs let two friends play the same campaign?” The editor checks existing multiplayer coverage, verifies what shared play means in each game, and looks for results that confuse sharing a story link with playing together. A comparison table showing who can join, how turns work and what each player pays could earn the assignment. If Scout already answers the question, update that page. This example carries no assumed search volume.

Each accepted brief gets one reader question, a working title, target format, existing related URL, evidence to verify, proposed table or other artifact, effort limit, forecast and review date. Save the forecast before the writer starts.

## 5. Give the writer a brief and the editor the release decision

1. **Research.** The writer reads the live brief and the [Scout style guide and exemplars](../research/editorial-style.md). Verify current features and prices against the product’s own material. For game judgments, compare independent coverage and keep private notes linking each material claim to evidence. Flag disagreement or a missing fact.
2. **Draft.** Give the answer in the opening. Use headings that tell a skimming reader what the game does well, where it falls short, and who should choose it. Write an editorial judgment in a consistent voice. Claim firsthand play only when documented. Use a table for comparable facts, a checklist for a task, or a scorecard for a review. Go into enough detail to explain the trade-offs.
3. **Check the format.** A game page gives the basic facts, score and link to the full review. A review starts with the eight weighted criteria and explains the scores using the live rubric. A comparison names the better choice for each kind of player. A guide lets the reader complete a task. News explains what changed and whom it affects. The writer submits the draft and evidence to its assigned commission.
4. **Review and release.** The editor opens the primary sources, checks the most consequential claim and price, reads just the headings, verifies game links, and checks for overlap or borrowed phrasing. It returns specific revisions, rejects, or approves the exact draft it inspected. On publication the CMS updates the live article automatically. Check the public URL on mobile, the appropriate archive and sitemap. If publication times out, read the commission status before retrying.

Routine stories within the existing remit can go live on the editor’s approval. The writer cannot publish. You retain approval over new recurring formats, sections, navigation, changes to the scoring method, and additional spending. The editor saves those as private proposals with the reader problem, evidence, cost and a way to test the idea. Review proposals on Fridays. You decide the audience and site goal.

## 6. Run one pilot, then turn on the schedule

Keep the jobs paused for the first run. Start with the read-only smoke command in the [runtime guide](README.md). Ask the editor for its three choices, commission the best supported one, and run the writer once. Watch a revision request if the draft needs one. Check the released article, its evidence, elapsed time and model cost. Verify in a local test that the writer cannot publish and that approving an outdated revision fails.

If the pilot meets those checks, resume the existing jobs by their IDs on the persistent host. These are the installed Copenhagen times.

| When | Action |
| --- | --- |
| Monday 09:00 | Editor commissions up to two worthwhile assignments for the week. |
| Monday and Thursday 10:00 | Writer completes or revises one assignment. |
| Monday and Thursday 15:00 | Editor reviews the queue and publishes qualifying work. |
| Friday 09:00 | Editor records due outcomes, the next action and any owner proposals. |

Use two assignments as a ceiling. One good refresh can be the entire week’s output. Check that the first jobs actually run after a host restart. Pause the review job first if factual errors reach the site. Correct or withdraw the article in the CMS and inspect open commissions before resuming. Pausing all four jobs stops future scheduled work.

## 7. Make wins and losses change the next brief

| Checkpoint | Decision |
| --- | --- |
| Day 7 | Check discovery, canonical URL, internal links and indexing. Fix a technical problem before judging a topic. |
| Day 28 | Compare actual clicks and impressions against the saved forecast. For a refreshed URL, compare equal finalized windows before and after the edit. For a new URL, compare similar articles at the same age. Check total clicks for the topic cluster in case traffic shifted between Scout pages. |
| Day 90 | Decide whether to expand, update, consolidate or stop investing. Consider game launches, seasonality and indexing delays. Leave the outcome inconclusive when the sample is too small. |

Each Friday, write one short journal entry per due outcome with the URL, forecast, observed counts, dates, plausible explanation and the specific next decision. For example, if impressions rise while clicks stay flat, inspect the actual queries and search results before changing the headline. If a pricing comparison earns clicks across several related questions, test the same table format on one adjacent game pair. Require the editor to cite a previous journal entry in its next brief when one applies.

**Your weekly readout:** Which pages gained or lost clicks? What did the editor publish or refresh? What did it learn that changes next week? What decision needs you? Include links to the articles, reporting window, available cost figures and unresolved proposals. The current jobs deliver locally. If you want this report delivered elsewhere, choose the destination before enabling delivery.

**Launch criterion:** the team can research, revise, publish, measure and explain one article end to end on a host that survives restarts. Increase output only once that process produces decisions you trust.
