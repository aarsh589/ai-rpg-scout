"""Install paused editorial jobs into these two named Hermes profiles."""
import argparse
import os
import subprocess
from pathlib import Path

# Every editor job can discover a blocker, even when it did not originate the failed run.
EDITOR_NOTICES = (
    " For real editorial runs, send owner notices only with notify_owner; its recipient is fixed on the server. "
    "Never send mail for diagnostics, smoke tests or dry runs. If you have evidence that an editor or writer job "
    "failed or cannot continue, alert the owner when you discover it. Include the affected job, commission or URL, "
    "observed error and next action. Use blocked/<job-id>/<run-id> for the affected run, or its scheduled "
    "Copenhagen date in place of a missing run ID. Use lowercase event IDs. An empty queue is normal. "
    "Keep the event ID, subject and body identical on retries; for uncertain delivery record it locally for "
    "reconciliation. Claim inbox receipt only with independent receipt evidence."
)

JOBS = [
    ("editor", "Scout commissions", "0 9 * * 1",
     "Read the charter in your profile. Review real metrics and competitor evidence. Record one worthwhile new pitch, "
     "one refresh opportunity, and one idea to skip. Commission only supported work within the pilot limit." + EDITOR_NOTICES),
    ("writer", "Scout assigned draft", "0 10 * * 1,4",
     "Read your profile and assigned work. Draft or revise one commissioned article using research and the current Scout "
     "style. Stop after submitting. If blocked, record the affected commission, observed failure and next action in "
     "your local job output for the editor. Only the editor sends owner notices."),
    ("editor", "Scout draft review", "0 15 * * 1,4",
     "Review pending submitted revisions independently. Return specific defects, reject weak drafts, or approve and "
     "publish exact revisions that pass your editorial review. After confirming the CMS publication and checking the "
     "live canonical URL, send one publication notice with notify_owner using publish/<commission-id>. Include the "
     "title, URL, what was published or refreshed, and the result of your checks." + EDITOR_NOTICES),
    ("editor", "Scout outcomes", "0 9 * * 5",
     "Read published commissions, forecasts and metrics. Record outcomes due at 7, 28 or 90 days. State uncertainty and "
     "one justified change to the next commission. Record structural suggestions as private owner proposals. For a real "
     "Friday run, send one owner digest with notify_owner using digest/YYYY-MM-DD for the scheduled Copenhagen Friday. "
     "List published or refreshed canonical URLs, dated Google clicks and impressions, site views by source, lessons, "
     "decisions needed, known blockers and observed costs. Send it even in a quiet week or when a metric is unavailable. "
     "Name missing sources or costs and mark them unavailable; reserve zero for a measured zero." + EDITOR_NOTICES),
]

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path)
    parser.add_argument("--hermes", required=True, type=Path)
    args = parser.parse_args()
    for role, name, schedule, prompt in JOBS:
        profile = args.root.expanduser().resolve() / "profiles" / f"scout-{role}"
        if not (profile / "SOUL.md").is_file():
            raise SystemExit(f"Configure {role} first.")
        env = {**os.environ, "HERMES_HOME": str(profile)}
        cli = [str(args.hermes.resolve()), "cron"]
        listing = subprocess.run([*cli, "list", "--all"], env=env, text=True, capture_output=True, check=True)
        if name in listing.stdout:
            print(f"Existing job: {name}")
            continue
        subprocess.run([*cli, "create", schedule, prompt, "--name", name,
                        "--timezone", "Europe/Copenhagen", "--deliver", "local", "--paused"],
                       env=env, check=True)
