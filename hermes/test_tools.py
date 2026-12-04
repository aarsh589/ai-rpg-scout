import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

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
