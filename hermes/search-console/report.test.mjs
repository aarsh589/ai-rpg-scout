import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collectReport, reportWindow } from "./report.mjs";

test("uses Pacific calendar dates at month and DST boundaries", () => {
  assert.deepEqual(reportWindow(28, new Date("2026-03-10T01:00Z")), {
    startDate: "2026-02-07",
    endDate: "2026-03-06",
  });
  assert.throws(() => reportWindow(91), /90 days/);
});

test("unknown property and missing configuration cannot produce invented measurements", async () => {
  await assert.rejects(
    collectReport({ property: "https://another-site.example" }),
    /verified Scout property/,
  );
  await assert.rejects(
    collectReport({ credentials: "/no-such-credential" }),
    /GOOGLE_APPLICATION_CREDENTIALS/,
  );
});

test("signs a read-only request and keeps page and page/query metrics separate", async () => {
  const temp = await mkdtemp(join(tmpdir(), "scout-gsc-"));
  try {
    const { publicKey, privateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
    });
    const credentials = join(temp, "fixture.json");
    await writeFile(
      credentials,
      JSON.stringify({
        type: "service_account",
        client_email: "test@example.invalid",
        private_key: privateKey.export({ format: "pem", type: "pkcs8" }),
        token_uri: "https://untrusted.invalid/token",
      }),
      { mode: 0o600 },
    );
    const page = "https://airpgscout.com/articles/novelai-review/";
    const fetcher = async (url, options) => {
      assert.equal(options.redirect, "error");
      if (url === "https://oauth2.googleapis.com/token") {
        const [header, payload, signature] = options.body
          .get("assertion")
          .split(".");
        const claims = JSON.parse(
          Buffer.from(payload, "base64url").toString("utf8"),
        );
        assert.equal(
          claims.scope,
          "https://www.googleapis.com/auth/webmasters.readonly",
        );
        assert.ok(
          verify(
            "RSA-SHA256",
            Buffer.from(header + "." + payload),
            publicKey,
            Buffer.from(signature, "base64url"),
          ),
        );
        return Response.json({ access_token: "test-only" });
      }
      assert.equal(
        url,
        "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Aairpgscout.com/searchAnalytics/query",
      );
      assert.equal(options.headers.Authorization, "Bearer test-only");
      const request = JSON.parse(options.body);
      const filter = new RegExp(
        request.dimensionFilterGroups[0].filters[0].expression,
      );
      assert.ok(filter.test(page));
      assert.ok(filter.test("https://www.airpgscout.com/"));
      for (const path of [
        "/unsubscribe/?token=example",
        "/admin/",
        "/?q=private",
      ])
        assert.ok(!filter.test("https://airpgscout.com" + path));
      const query = request.dimensions.includes("query");
      return Response.json({
        rows: [
          {
            keys: query ? [page, "novelai"] : [page],
            clicks: query ? 2 : 3,
            impressions: 4,
            ctr: query ? 0.5 : 0.75,
            position: 4.7,
          },
        ],
      });
    };
    const result = await collectReport({ credentials, fetcher });
    assert.equal(result.pages[0].clicks, 3);
    assert.equal(result.pageQueries[0].clicks, 2);
    assert.equal(result.pageQueries[0].averagePosition, 4.7);
    assert.equal(result.pageQueries[0].query, "novelai");
    await assert.rejects(
      collectReport({
        credentials,
        fetcher: async (url, opts) =>
          url.includes("oauth2.googleapis.com")
            ? fetcher(url, opts)
            : new Response(null, { status: 403 }),
      }),
      /HTTP 403/,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
