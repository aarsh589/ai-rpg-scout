import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from mcp.server.mcpserver.exceptions import ToolError
from scout_server import SiteClient, create_server, role_secrets


class Capture:
    def request(self, route, payload=None, metrics=False):
        self.last = (route, payload, metrics)
        return {"ok": True}


class ScoutToolsTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.directory = Path(directory.name)
        self.client = Capture()
        self.editor = create_server("editor", self.client, self.directory)
        self.writer = create_server("writer", self.client, self.directory)

    async def test_roles(self):
        editor = {t.name for t in await self.editor.list_tools()}
        writer = {t.name for t in await self.writer.list_tools()}
        self.assertIn("decide", editor)
        self.assertIn("notify_owner", editor)
        self.assertNotIn("submit_draft", editor)
        self.assertEqual(writer, {"catalogue", "commissions", "commission", "writing_guide", "submit_draft"})

    async def test_catalogue_returns_exact_counts_with_the_inventory(self):
        for game_count, article_count in [(12, 55), (0, 0)]:
            inventory = {
                "games": [{"slug": f"game-{n}"} for n in range(game_count)],
                "articles": [{"slug": f"article-{n}"} for n in range(article_count)],
            }
            with self.subTest(games=game_count, articles=article_count):
                with patch.object(self.client, "request", return_value=inventory) as request:
                    result = await self.editor.call_tool("catalogue", {})
                request.assert_called_once_with("/catalogue")
                payload = json.loads(result.content[0].text)
                self.assertEqual(list(payload)[:2], ["gameCount", "articleCount"])
                self.assertEqual(payload, {"gameCount": game_count, "articleCount": article_count, **inventory})

    async def test_writer_draft_contract(self):
        tool = next(t for t in await self.writer.list_tools() if t.name == "submit_draft")
        schema = tool.model_dump(by_alias=True)["inputSchema"]
        definitions = schema["$defs"]
        forms = [definitions[ref["$ref"].split("/")[-1]] for ref in schema["properties"]["article"]["oneOf"]]
        guide = next(form for form in forms if "ratings" not in form["required"])
        review = next(form for form in forms if "ratings" in form["required"])
        fields = guide["properties"]
        self.assertEqual(set(fields["category"]["enum"]), {"Guide", "Feature", "Comparison", "News"})
        self.assertEqual(fields["games"]["items"]["type"], "string")
        self.assertEqual(fields["sources"]["type"], "string")
        self.assertEqual(schema["properties"]["evidence"]["type"], "string")
        article = {"category": "Guide", "date": "2026-01-01", "title": "Choose a format", "summary": "Compare three uses.",
                   "games": ["ai-dungeon"], "body": fields["body"]["examples"][0], "sources": fields["sources"]["examples"][0]}
        identifier = str(uuid4())
        args = {"commission_id": identifier, "revision": 2, "article": article, "evidence": "Checked sources on 2026-01-01"}
        await self.writer.call_tool("submit_draft", args)
        self.assertEqual(self.client.last, (f"/commissions/{identifier}/draft", {
            "article": article, "revision": 2, "evidence": args["evidence"]}, False))

        rating_keys = definitions[review["properties"]["ratings"]["$ref"].split("/")[-1]]["required"]
        self.assertEqual(set(rating_keys), {"continuity", "npc", "agency", "mechanics", "fairness", "visuals", "access", "xFactor"})
        article.update(category="Review", ratings={key: {"score": "3.5", "reason": "Evidence."} for key in rating_keys})
        await self.writer.call_tool("submit_draft", args)
        self.assertEqual(self.client.last[1]["article"], article)

    async def test_summary_limit_matches_cms_before_submission(self):
        tool = next(t for t in await self.writer.list_tools() if t.name == "submit_draft")
        schema = tool.model_dump(by_alias=True)["inputSchema"]
        for kind in ("OtherDraft", "ReviewDraft"):
            fields = schema["$defs"][kind]["properties"]
            for field, limit in {"summary": 650, "title": 190, "body": 60000, "sources": 18000}.items():
                self.assertEqual(fields[field]["maxLength"], limit)
        self.assertEqual(schema["properties"]["evidence"]["maxLength"], 20000)
        self.assertEqual(schema["$defs"]["ReviewRating"]["properties"]["reason"]["maxLength"], 1000)
        article = {"category": "Guide", "title": "Title", "date": "2026-01-01", "games": [],
                   "sources": "Source | https://example.com", "body": "## Heading\n\nProse."}
        args = {"commission_id": str(uuid4()), "revision": 1, "article": article, "evidence": "Checked."}
        for summary in ("a" * 650, "🦊" * 325):
            article["summary"] = "\ufeff" + summary + "\u00a0"
            await self.writer.call_tool("submit_draft", args)
            self.assertEqual(self.client.last[1]["article"]["summary"], summary)

            self.client.last = None
            article["summary"] = summary + "!"
            with self.assertRaisesRegex(ToolError, r"650 UTF-16 code units or fewer \(received 651\)"):
                await self.writer.call_tool("submit_draft", args)
            self.assertIsNone(self.client.last)

    async def test_decision_payload(self):
        identifier = str(uuid4())
        await self.editor.call_tool("decide", {"commission_id": identifier, "revision": 7,
                                              "decision": "revise", "feedback": "Verify the current price."})
        self.assertEqual(self.client.last, (f"/commissions/{identifier}/decision", {
            "revision": 7, "decision": "revise", "feedback": "Verify the current price."}, False))

    async def test_metrics_and_journal(self):
        await self.editor.call_tool("pageviews", {"days": 28, "cursor": "a/b+"})
        self.assertEqual(self.client.last, ("/metrics?days=28&cursor=a%2Fb%2B", None, True))
        await self.editor.call_tool("write_editorial_note", {"kind": "outcome", "finding": "Limited sample",
                                  "next_action": "Recheck in 28 days", "basis": "Four observed visits"})
        result = await self.editor.call_tool("recent_editorial_notes", {})
        self.assertIn("Limited sample", result.content[0].text)

    async def test_secret_boundaries(self):
        with self.assertRaises(ValueError):
            SiteClient("http://unknown.example", "editor", self.directory)
        path = self.directory / "scout-secrets.json"
        path.write_text("{}")
        path.chmod(0o644)
        with self.assertRaises(ValueError):
            role_secrets(self.directory)
        path.chmod(0o600)
        with patch.dict(os.environ, {}, clear=True), self.assertRaisesRegex(ValueError, "must be supplied"):
            SiteClient("https://airpgscout.com", "editor", self.directory).request("/catalogue")
