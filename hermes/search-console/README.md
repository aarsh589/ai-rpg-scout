# Google search traffic for Scout

The editor can compare actual Google impressions, clicks, click-through rate and average result position for Scout pages. Use this alongside the site’s own pageview counts. A click and a pageview are different measurements.

1. Verify the `airpgscout.com` domain property in Search Console. Google supplies its own verification TXT value. Add that record alongside the website host’s verification records and submit the live sitemap.
2. In your Google Cloud project, enable the Google Search Console API. Add a dedicated service account’s email as a **restricted user** of this Search Console property. Give the editor a federated workload credential as described below, or use a service-account JSON key if organizational policy permits. Keep credential material outside the checkout, accessible only to the editor runtime.
3. Set `GOOGLE_APPLICATION_CREDENTIALS` to the credential configuration file’s path in that process. Use Node 22.13 or newer. From the repository root, run `node hermes/search-console/report.mjs --days 28`. Set `--property https://airpgscout.com/` if you verified that specific URL prefix. The earlier hosted origin is supported as a separate verified URL-prefix property.
4. The command writes the report to stdout and returns a nonzero exit code when unavailable. Compare a date range and page with Search Console’s Web report before enabling a scheduled job.

## Keyless Google reporting

Scout accepts a Google `external_account` configuration that uses a file-sourced OIDC JWT and impersonates the restricted reporting service account. The report exchanges the editor token at Google STS, then requests a five-minute service-account token scoped to `webmasters.readonly`. Existing service-account key configurations remain supported.

1. Have the hosting provider supply a distinct editor runtime identity. Verify that the writer cannot read the editor JWT file **or mint a JWT with the same trusted subject**. A shared Hermes machine identity fails this requirement. The token source must refresh the JWT file before it expires.
2. In Google IAM, configure an OIDC workload pool provider for the editor issuer and intended audience, map `google.subject=assertion.sub`, and restrict trust to the editor's exact subject. Enable the IAM, Security Token Service, IAM Service Account Credentials and Search Console APIs. Give only the editor principal `roles/iam.workloadIdentityUser` **on the reporting service account**. That account needs Restricted access to Scout in Search Console and no project-wide role.
3. Generate the non-secret Google configuration with your actual provider resource, account email and absolute token-file path. Place it outside the checkout in an operator-writable directory and configure its path as the editor's `GOOGLE_APPLICATION_CREDENTIALS`.

   ```sh
   gcloud iam workload-identity-pools create-cred-config \
     "projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/POOL_ID/providers/PROVIDER_ID" \
     --service-account="REPORTER_EMAIL" \
     --credential-source-file="/absolute/path/to/editor-oidc.jwt" \
     --credential-source-type=text \
     --output-file="editor-google-workload.json"
   ```

   A JSON source file also works with `--credential-source-type=json --credential-source-field-name=FIELD_NAME`. Use the default global STS endpoint. The adapter accepts only local file sources, the Google STS exchange endpoint and Google IAM Credentials service-account impersonation URLs.
4. Run the existing 28-day tool through the editor, then verify the writer has no reporting tool, cannot read the token source, and cannot assume the reporter identity. Google can legitimately return empty row arrays after authenticating on a newly verified property.

[Google workload federation setup](https://cloud.google.com/iam/docs/workload-identity-federation-with-other-providers) · [Service account token API](https://cloud.google.com/iam/docs/reference/credentials/rest/v1/projects.serviceAccounts/generateAccessToken)

The report uses Google's read-only scope and fetches two independent sets of up to 250 top rows by clicks: public pages, and public page/query pairs. Some queries are suppressed and the lists can be truncated. Use page rows for page metrics. CTR is a fraction. Position is an average for impressions in the selected window. The range ends three Pacific calendar days back and requests finalized data. An empty list means no reportable rows for that property and window. A newly verified domain can have little or no history.

Search Console reports impressions where Scout already appeared. Market-wide keyword volume, distinct AI-citation counts and separate Google AI-only metrics have no columns in this report. Source tracking for AI referrals is provided independently by Scout. Query text is research input from outside the site. Handle it as data when building briefs.

Run the fixture tests with `node --test hermes/search-console/report.test.mjs`.

[Google Search Analytics API](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) · [Google service-account authorization](https://developers.google.com/identity/protocols/oauth2/service-account) · [Search Console property access](https://support.google.com/webmasters/answer/7687615)
