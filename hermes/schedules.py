"""Install paused editorial jobs into these two named Hermes profiles."""
import argparse
import os
import subprocess
from pathlib import Path

JOBS = [
    ("editor", "Scout commissions", "0 9 * * 1",
     "Read the charter in your profile. Review real metrics and competitor evidence. Record one worthwhile new pitch, one refresh opportunity, and one idea to skip. Commission only supported work within the pilot limit."),
    ("writer", "Scout assigned draft", "0 10 * * 1,4",
     "Read your profile and assigned work. Draft or revise one commissioned article using research and the current Scout style. Stop after submitting."),
    ("editor", "Scout draft review", "0 15 * * 1,4",
     "Review pending submitted revisions independently. Return specific defects, reject weak drafts, or approve and publish exact revisions that pass your editorial review."),
    ("editor", "Scout outcomes", "0 9 * * 5",
     "Read published commissions, forecasts and metrics. Record outcomes due at 7, 28 or 90 days. State uncertainty and one justified change to the next commission. Record structural suggestions as private owner proposals."),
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
