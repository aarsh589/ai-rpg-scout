"""Role-scoped Scout tools for Hermes's local MCP transport."""

import argparse
from datetime import datetime, timezone
from tempfile import NamedTemporaryFile
import json
import os
import subprocess
from pathlib import Path
from typing import Annotated, Literal
from typing_extensions import TypedDict
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import UUID, uuid4

from mcp.server import MCPServer
from pydantic import AfterValidator, Field

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
DEFAULT_SITE = "https://airpgscout.com"
TRUSTED_SITES = {
    DEFAULT_SITE,
    "https://ai-rpg-scout.ai-rpg-scout.workers.dev",
    "https://ai-rpg-scout.betterwood6.chatgpt.site",
}


# ECMAScript String.trim includes the BOM and excludes some Python-only whitespace.
JS_WHITESPACE = "\t\n\v\f\r \u00a0\u1680" + "".join(chr(c) for c in range(0x2000, 0x200b)) + "\u2028\u2029\u202f\u205f\u3000\ufeff"


def cms_text(max_units, *, trim=False):
    """Expose the limit in JSON Schema and match the Worker's UTF-16 length check."""
    def validate(value: str) -> str:
        stripped = value.strip(JS_WHITESPACE)
        if not stripped:
            raise ValueError("Supply nonempty text.")
        if trim:
            value = stripped
        units = len(value.encode("utf-16-le", errors="surrogatepass")) // 2
        if units > max_units:
            raise ValueError(f"Shorten this field to {max_units} UTF-16 code units or fewer (received {units}).")
        return value

    return Annotated[str, AfterValidator(validate), Field(json_schema_extra={"minLength": 1, "maxLength": max_units})]


Headline = cms_text(190, trim=True)
Summary = cms_text(650, trim=True)
Body = cms_text(60000)
Sources = cms_text(18000)
RatingReason = cms_text(1000, trim=True)
Evidence = cms_text(20000)


class DraftFields(TypedDict):
    title: Annotated[Headline, Field(description="Nonempty headline, up to 190 characters.")]
    summary: Annotated[Summary, Field(description="Nonempty opening summary, up to 650 characters.")]
    date: Annotated[str, Field(description="Publication date as YYYY-MM-DD, today (UTC) or earlier.")]
    games: Annotated[list[str], Field(description="Game slugs from catalogue(), such as ai-dungeon. Select the reviewed game for Review.")]
    body: Annotated[Body, Field(
        description="One plain-text string of up to 60,000 characters. Start with ## Heading. Give every section a paragraph. "
                    "Separate paragraphs with blank lines. For a table, use :::table Caption, two to four column names, "
                    "then at least three data rows. Separate cells with spaced pipes; omit outer pipes and Markdown divider rows. "
                    "End the block with ::: on its own line. Other blocks are :::checklist Caption with at least three '- ' items, "
                    "or :::example Caption with example text. Use at most one block per section. "
                    "The site renders inline Markdown as literal text. Put clickable links in sources.",
        examples=["## Choose a format\n\nMatch the format to the task.\n\n:::table Formats\nTask | Format\nCompare | Table\nPrepare | Checklist\nPractice | Example\n:::"],
    )]
    sources: Annotated[Sources, Field(
        description="One string, up to 18,000 characters. Each line is a label, a spaced pipe and a full http(s) URL. "
                    "Use verified https://airpgscout.com/ URLs for internal further reading.",
        examples=["AI Dungeon | https://aidungeon.com/\nScout game directory | https://airpgscout.com/games/"],
    )]


class ReviewRating(TypedDict):
    score: Annotated[float | str, Field(description="1 through 5 in half-star steps, as a number or numeric string.")]
    reason: Annotated[RatingReason, Field(description="Nonempty reason grounded in evidence, up to 1,000 characters.")]


class ReviewRatings(TypedDict):
    continuity: ReviewRating
    npc: ReviewRating
    agency: ReviewRating
    mechanics: ReviewRating
    fairness: ReviewRating
    visuals: ReviewRating
    access: ReviewRating
    xFactor: ReviewRating


class ReviewDraft(DraftFields):
    category: Literal["Review"]
    ratings: ReviewRatings


class OtherDraft(DraftFields):
    category: Literal["Guide", "Feature", "Comparison", "News"]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def role_secrets(profile):
    path = profile / "scout-secrets.json"
    if not path.exists():
        return {}
    if path.stat().st_mode & 0o077:
        raise ValueError("Restrict scout-secrets.json to the host account (chmod 600).")
    return json.loads(path.read_text())


class SiteClient:
    def __init__(self, origin, role, profile):
        if origin not in TRUSTED_SITES:
            raise ValueError("Choose the verified Scout site hostname.")
        self.base = origin + "/api/hermes"
        self.role = role
        self.profile = profile

    def request(self, route, payload=None, metrics=False):
        key = "SCOUT_METRICS_TOKEN" if metrics else f"SCOUT_{self.role.upper()}_TOKEN"
        token = role_secrets(self.profile).get(key) or os.environ.get(key)
        if not token:
            raise ValueError(f"{key} must be supplied by the owner.")
        body = json.dumps(payload).encode() if payload is not None else None
        req = Request(self.base + route, data=body, headers={
            "Content-Type": "application/json", "Authorization": "Bearer " + token,
            "User-Agent": "AI-RPG-Scout-Hermes/1.0 (+https://airpgscout.com/about/)",
        })
        try:
            with build_opener(NoRedirect()).open(req, timeout=30) as response:
                return json.load(response)
        except HTTPError as e:
            # Validation feedback can help the writer repair the draft. Never
            # copy response headers, tokens or HTML error pages into the session.
            try:
                error = json.loads(e.read(3000)).get("error")
            except (ValueError, AttributeError):
                error = None
            reason = error[:350] if isinstance(error, str) else "check the saved revision and role"
            raise ValueError(f"Scout returned HTTP {e.code}: {reason}") from None
        except (URLError, TimeoutError, json.JSONDecodeError):
            raise ValueError("Scout is unavailable or returned an invalid response. Read the current commission before retrying a write.") from None


def create_server(role, client, profile):
    server = MCPServer(f"Scout {role}", version="1.0")
    prefix = "/commissions"

    @server.tool()
    def catalogue() -> dict:
        """Read Scout's live inventory. Use gameCount and articleCount when reporting totals."""
        inventory = client.request("/catalogue")
        return {
            "gameCount": len(inventory["games"]),
            "articleCount": len(inventory["articles"]),
            **inventory,
        }

    @server.tool()
    def commissions() -> dict:
        """List commissions, their states and revisions."""
        return client.request(prefix)

    @server.tool()
    def commission(commission_id: UUID) -> dict:
        """Read a commission's current brief, draft, evidence, feedback and revision."""
        return client.request(f"{prefix}/{commission_id}")

    @server.tool()
    def writing_guide() -> str:
        """Read Scout's editorial guide, format examples, rubric and field notes."""
        files = ["research/editorial-style.md", "lib/rubric.js", "research/field-notes.md"]
        return "\n\n".join((REPO / f).read_text() for f in files)

    if role == "writer":
        @server.tool()
        def submit_draft(
            commission_id: UUID, revision: int, article: Annotated[OtherDraft | ReviewDraft, Field(discriminator="category")],
            evidence: Annotated[Evidence, Field(description="One nonempty private text string up to 20,000 characters with claim checks, source URLs and dates.")],
        ) -> dict:
            """Submit a complete draft against the revision returned by commission(). The commission supplies the slug.
            Use the CMS section blocks for tables and checklists. Review requires all eight rubric ratings.
            """
            return client.request(f"{prefix}/{commission_id}/draft", {
                "revision": revision, "article": article, "evidence": evidence,
            })
        return server

    @server.tool()
    def notify_owner(event: str, subject: str, text: str) -> dict:
        """Email the configured Scout owner a plain-text publication notice, digest or job alert. Use one stable event ID per submission, e.g. publish/<commission UUID> or digest/YYYY-MM-DD. Acceptance is distinct from inbox receipt."""
        return client.request("/owner-email", {"event": event, "subject": subject, "text": text})

    @server.tool()
    def assign(slug: str, brief: str) -> dict:
        """Commission one article or refresh with a specific reader decision, sources to verify and dated performance hypothesis."""
        return client.request(prefix, {"slug": slug, "brief": brief})

    @server.tool()
    def decide(commission_id: UUID, revision: int, decision: Literal["publish", "revise", "reject"], feedback: str) -> dict:
        """Return, reject, or approve and publish this exact submitted revision after independent review."""
        return client.request(f"{prefix}/{commission_id}/decision", {
            "revision": revision, "decision": decision, "feedback": feedback,
        })

    @server.tool()
    def write_editorial_note(kind: Literal["outcome", "proposal"], finding: str, next_action: str, basis: str) -> dict:
        """Save a private outcome or owner proposal with the observed metric window, comparison, and uncertainty. Proposals require the owner's separate approval before implementation."""
        if any(not value.strip() or len(value) > 8000 for value in (finding, next_action, basis)):
            raise ValueError("Supply nonempty notes under 8,000 characters per field.")
        directory = profile / "scout-journal"
        directory.mkdir(mode=0o700, exist_ok=True)
        record = {"id": str(uuid4()), "date": datetime.now(timezone.utc).isoformat(),
                  "kind": kind, "finding": finding, "next_action": next_action, "basis": basis}
        with NamedTemporaryFile(mode="w", dir=directory, delete=False) as handle:
            json.dump(record, handle)
        os.replace(handle.name, directory / (record["date"].replace(":", "-") + "-" + record["id"] + ".json"))
        return {"id": record["id"], "date": record["date"]}

    @server.tool()
    def recent_editorial_notes(limit: int = 12) -> dict:
        """Read the latest private outcome notes and proposals before selecting another topic."""
        if not 1 <= limit <= 50:
            raise ValueError("Request 1 to 50 entries.")
        files = sorted((profile / "scout-journal").glob("*.json"), reverse=True)
        return {"entries": [json.loads(f.read_text()) for f in files[:limit]]}

    @server.tool()
    def pageviews(days: int = 28, cursor: str = "") -> dict:
        """Read aggregate pageviews by page, date and source. Follow next_cursor with the same window."""
        if not 1 <= days <= 90:
            raise ValueError("Use a window from 1 to 90 days.")
        params = {"days": days}
        if cursor:
            params["cursor"] = cursor
        return client.request("/metrics?" + urlencode(params), metrics=True)

    @server.tool()
    def search_performance(days: int = 28) -> dict:
        """Read Search Console's page impressions, clicks, CTR and mean position when connected."""
        if not 1 <= days <= 90:
            raise ValueError("Use a window from 1 to 90 days.")
        settings = role_secrets(profile)
        credential = settings.get("GOOGLE_APPLICATION_CREDENTIALS") or os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
        if not credential:
            raise ValueError("Search Console access has not been configured.")
        script = HERE / "search-console/report.mjs"
        env = {**os.environ, "GOOGLE_APPLICATION_CREDENTIALS": credential}
        args = ["node", str(script), "--days", str(days)]
        if settings.get("SCOUT_GSC_PROPERTY"):
            args.extend(["--property", settings["SCOUT_GSC_PROPERTY"]])
        result = subprocess.run(args, capture_output=True, timeout=120, env=env)
        if result.returncode:
            raise ValueError("Search Console report unavailable. Check the property grant, reporting window and host configuration.")
        return json.loads(result.stdout)

    return server


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--role", required=True, choices=["editor", "writer"])
    parser.add_argument("--profile", required=True, type=Path)
    parser.add_argument("--origin", default=DEFAULT_SITE)
    args = parser.parse_args()
    client = SiteClient(args.origin, args.role, args.profile)
    create_server(args.role, client, args.profile).run()
