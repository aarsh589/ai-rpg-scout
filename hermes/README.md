# Run the AI RPG Scout editorial team

Scout's editor reads the catalogue, pageviews, connected Google Search Console reports and previous editorial decisions. It commissions work and can approve, return or reject a specific article revision. The writer researches a commission, reads Scout's style guide and submits a draft. The site enforces the two roles. The editor's private proposal and outcome records live in its profile's `scout-journal/` directory.

## Install on your Hermes host

Use this repository on the Linux host where you run Hermes. The integration was tested with Nous Research's Hermes Agent **v0.23.6** and its MCP extra (Python 3.14). Node 22+ is required for the optional Search Console adapter. A running model account and a web-research backend for the profiles are needed for live editorial work. The setup commands do not make editorial model calls.

If Hermes with MCP is already installed, use its Python and CLI below. On a fresh host with Git and uv, the tested upstream install is:

```sh
git clone --branch v0.23.6 --depth 1 https://github.com/NousResearch/hermes-agent.git .scout-local/hermes-upstream
git -C .scout-local/hermes-upstream rev-parse HEAD
uv sync --directory .scout-local/hermes-upstream --python 3.14 --frozen --extra mcp --no-dev
```

The expected upstream commit is `a6d60eda2aa6d0bf59189a79647ca8e35600a141`. In the following commands, use the Python and CLI from your Hermes environment. A fresh install with the commands above puts them in `.scout-local/hermes-upstream/.venv/bin/`.

```sh
scout_root="$HOME/.hermes"
scout_bin=".scout-local/hermes-upstream/.venv/bin"
"$scout_bin/python" hermes/configure.py --root "$scout_root"
"$scout_bin/python" hermes/schedules.py --root "$scout_root" --hermes "$scout_bin/hermes"
HERMES_HOME="$scout_root/profiles/scout-editor" "$scout_bin/hermes" mcp test scout
HERMES_HOME="$scout_root/profiles/scout-writer" "$scout_bin/hermes" mcp test scout
```

`configure.py` creates two named profiles and installs their instructions, a local stdio MCP server and tool selections for CLI and cron. Re-running it preserves existing credentials and model configuration. It checks for conflicting instructions or an existing unrelated Scout server. It takes an optional `--origin https://ai-rpg-scout.ai-rpg-scout.workers.dev` to connect while custom DNS is being provisioned. The default origin is `https://airpgscout.com`. It never forwards an editorial bearer token across redirects.

## Connect the profiles

Give each account a separate host user or container when deploying on a shared server. Provide the server-side role keys out of band. Store the editor's `SCOUT_EDITOR_TOKEN` and `SCOUT_METRICS_TOKEN` in a JSON object in its profile directory named `scout-secrets.json`, with mode `0600`. Use a separate file containing only `SCOUT_WRITER_TOKEN` in the writer's directory. The corresponding values must match the Scout Worker's environment. The stdio client never needs subscriber contact information, a DNS key, or an owner session. Declared research capability depends on Hermes's configured web provider.

For Google search rankings, add the path to the editor’s federated Google workload credential configuration or service-account key under `GOOGLE_APPLICATION_CREDENTIALS` in the editor's secrets file. The optional `SCOUT_GSC_PROPERTY` selects a verified URL-prefix property instead of the default domain property. [Search Console report](search-console/README.md)

From each profile run `hermes model` to select the owner's model/provider connection where needed, then use Hermes's web tool configuration for the chosen research provider. Use the actual profile host for interactive sign-in. Personal API keys should only be entered through that host's secret or login interface.

## Run and schedule

Start with a read-only smoke run. This makes an inference request to the model configured in the profile.

```sh
HERMES_HOME="$scout_root/profiles/scout-editor" "$scout_bin/hermes" chat --oneshot -t web,mcp-scout -q 'Read the live catalogue, recent pageviews and available search data. Report observed counts, actual reporting windows, and missing integrations. Do not write, commission or publish during this smoke test.'
```

The scheduler installer creates four paused native Hermes jobs using Copenhagen time: Monday commissioning, Monday/Thursday writing, Monday/Thursday review, and Friday outcome analysis. The initial cadence is up to two eligible commissions per week. In the relevant profile use `hermes cron list --all` for job IDs and `hermes cron resume JOB_ID` for the jobs you intend to run. Keep each profile's gateway or supported scheduler running on a persistent host. An open task workspace alone provides no uptime guarantee. Pausing an editorial job stops future runs of that job. The CMS enforces publishing authorization independently of the scheduler.

A reader's interests define the remit. Saved proposals allow the owner to decide on new formats, navigation or policy. The agent has no tool to enact those structural changes. The workflow distinguishes collected pageviews, external search impressions, AI referrals and citations. Allow time for measurements and review the authenticated host's local delivery and journal records for experiments or pending proposals. In the absence of a keyword-volume provider the editor uses labelled proxies and qualitative competition analysis.

## Verification

Run the following checks after changing role tools.

```sh
"$scout_bin/python" -m unittest discover -s hermes -p test_tools.py
npm run check
```

`hermes mcp test scout` checks the real local transport and tool discovery. A successful discovery test alone does not establish a model login, live API access or publication. For a live read check use the editor's catalogue and metrics tools and the writer's commission list. Independent local CMS tests cover the write, review and publication transitions.

## Owner email

The editor tool `notify_owner(event, subject, text)` sends a plain-text notice to the single private address in the production Worker setting `SCOUT_OWNER_EMAIL`. Verify that address in Cloudflare Email Service, onboard `airpgscout.com` for sending, apply migration 0004 and deploy the `SCOUT_OWNER_MAIL` send-email binding. The binding uses `editor@airpgscout.com`. It grants outbound delivery without a mailbox password. This route is separate from the subscriber newsletter.

Freshly installed jobs keep local run output. On real runs, the editor uses `notify_owner` for confirmed publications, the Friday digest, and failures or blockers it discovers, including reported writer failures. A writer records its blocker in its local run output. The digest includes unavailable measurements explicitly. Diagnostics, smoke tests and dry runs generate no owner email. A failure that prevents every editor run from starting cannot trigger this in-run notification.

The installer preserves already-installed jobs by name. Apply prompt updates to existing jobs by their saved IDs using `hermes cron edit` and preserve their current schedules, delivery and paused/running state.

Use the same event ID and message when retrying, e.g. `publish/<commission-id>` or `digest/2026-12-11`. The service allows 12 notices in a rolling day. When a provider result is uncertain, check Cloudflare's Email Sending activity before sending again. A response with `state: accepted` records submission; verify delivery in the recipient inbox using the provider message ID or the subject and receipt time.
