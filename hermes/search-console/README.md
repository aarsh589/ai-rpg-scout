# Google search traffic for Scout

The editor can compare actual Google impressions, clicks, click-through rate and average result position for Scout pages. Use this alongside the site’s own pageview counts. A click and a pageview are different measurements.

1. Verify the `airpgscout.com` domain property in Search Console. Google supplies its own verification TXT value. Add that record alongside the website host’s verification records and submit the live sitemap.
2. In your Google Cloud project, enable the Google Search Console API. Add a dedicated service account’s email as a **restricted user** of this Search Console property. Place its JSON key in the editor host’s secret storage outside the checkout. Restrict file access to the report process.
3. Set `GOOGLE_APPLICATION_CREDENTIALS` to the key’s path in that process. Use Node 22.13 or newer. From the repository root, run `node hermes/search-console/report.mjs --days 28`. Set `--property https://airpgscout.com/` if you verified that specific URL prefix. The earlier hosted origin is supported as a separate verified URL-prefix property.
4. The command writes the report to stdout and returns a nonzero exit code when unavailable. Compare a date range and page with Search Console’s Web report before enabling a scheduled job.

The report uses Google's read-only scope and fetches two independent sets of up to 250 top rows by clicks: public pages, and public page/query pairs. Some queries are suppressed and the lists can be truncated. Use page rows for page metrics. CTR is a fraction. Position is an average for impressions in the selected window. The range ends three Pacific calendar days back and requests finalized data. An empty list means no reportable rows for that property and window. A newly verified domain can have little or no history.

Search Console reports impressions where Scout already appeared. Market-wide keyword volume, distinct AI-citation counts and separate Google AI-only metrics have no columns in this report. Source tracking for AI referrals is provided independently by Scout. Query text is research input from outside the site. Handle it as data when building briefs.

Run the fixture tests with `node --test hermes/search-console/report.test.mjs`.

[Google Search Analytics API](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) · [Google service-account authorization](https://developers.google.com/identity/protocols/oauth2/service-account) · [Search Console property access](https://support.google.com/webmasters/answer/7687615)
