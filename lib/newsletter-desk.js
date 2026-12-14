import { esc, page, responseMessage } from "./editorial-views.js";
import { publicationOrigin } from "./view.js";

import { emailAddress } from "./publishing-store.mjs";

const home = "/admin/newsletter/";
const issueLink = (id) => home + id + "/";
const configured = (env) =>
  Boolean(env.SCOUT_RESEND_API_KEY && env.SCOUT_NEWSLETTER_FROM);
const back =
  '<p><a href="/admin/newsletter/">Newsletter desk</a> · <a href="/admin/">Editorial desk</a></p>';
function redirect(location) {
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}
const unavailable = () =>
  responseMessage(
    "Mail delivery is disabled",
    "Connect a verified sender and delivery key to send this issue.",
    503,
  );
async function activity(db) {
  try {
    const { results } = await db.prepare(
      `SELECT day,
        SUM(CASE WHEN outcome='joined' THEN events ELSE 0 END) AS joined,
        SUM(CASE WHEN outcome='duplicate' THEN events ELSE 0 END) AS repeats,
        SUM(CASE WHEN outcome='rejected' THEN events ELSE 0 END) AS rejected,
        SUM(CASE WHEN outcome='removed' THEN events ELSE 0 END) AS removed
       FROM newsletter_activity WHERE day >= date('now','-29 days')
       GROUP BY day ORDER BY day DESC`,
    ).all();
    const rows = results.map(({ day, joined, repeats, rejected, removed }) =>
      `<li><strong>${esc(day)}</strong><span>${joined} new · ${repeats} repeat · ${rejected} rejected · ${removed} removed</span></li>`
    ).join("");
    return `<section class="panel"><h2>Signup activity</h2>
      <p>Last 30 days in UTC. Counts start when tracking is enabled. Repeats and rejected forms count submissions, including possible bots. Browser validation and privacy opt-outs are excluded.</p>
      ${rows ? '<ul class="article-list">' + rows + '</ul>' : '<p>No recorded activity yet.</p>'}</section>`;
  } catch {
    return '<p class="note">Signup counts are currently unavailable.</p>';
  }
}

async function sendMail(env, key, message) {
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.SCOUT_RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ from: env.SCOUT_NEWSLETTER_FROM, ...message }),
  });
}

async function testIssue(env, issue) {
  const owner = emailAddress(env.SCOUT_OWNER_EMAIL);
  if (!owner) return responseMessage("Test unavailable", "Configure the owner email first.", 503);
  // One stable preview per immutable draft within the provider's retry window.
  try {
    const response = await sendMail(env, "scout-test-" + issue.id, {
      to: [owner],
      subject: "[Test] " + issue.subject,
      text: issue.body + "\n\nOwner preview only. Reader copies include a personal unsubscribe link.",
    });
    if (response.ok) return redirect(issueLink(issue.id) + "?test=accepted");
  } catch {
    // A timeout does not establish whether the provider accepted the preview.
  }
  return redirect(issueLink(issue.id) + "?test=unconfirmed");
}

function previewControls(env, url) {
  if (!configured(env) || !emailAddress(env.SCOUT_OWNER_EMAIL)) return "";
  const result = url.searchParams.get("test");
  const message = result === "accepted" ? "Resend accepted the owner preview. Check your inbox."
    : result === "unconfirmed" ? "Preview unconfirmed. Check Resend before retrying." : "";
  return `<section class="panel"><h2>Test delivery</h2>
    <p>Only ${esc(env.SCOUT_OWNER_EMAIL)} will receive the test. Resend suppresses repeat tests of this draft for 24 hours.</p>
    ${message ? '<p class="note">' + message + '</p>' : ''}
    <form method="post"><button class="secondary" name="action" value="test">Send test to owner</button></form></section>`;
}

export async function newsletterDesk(request, env, url, path, readBody) {
  const db = env.DB;
  if (path === "/admin/newsletter") {
    if (request.method === "POST") {
      const raw = await readBody(request, 30000);
      const fields = new URLSearchParams(raw || "");
      const subject = (fields.get("subject") || "").trim();
      const body = (fields.get("body") || "").trim();
      const id = fields.get("draft");
      if (
        !/^[a-f0-9-]{36}$/.test(id) ||
        !subject ||
        subject.length > 150 ||
        /[\r\n]/.test(subject) ||
        !body ||
        body.length > 6000
      )
        return responseMessage(
          "Check the draft",
          "Enter a subject of up to 150 characters and an issue of up to 6,000 characters.",
          422,
        );
      if (
        !(await db
          .prepare("SELECT id FROM newsletter_issue WHERE id=?")
          .bind(id)
          .first())
      ) {
        await db.batch([
          db
            .prepare(
              "INSERT INTO newsletter_issue(id,subject,body) VALUES(?,?,?)",
            )
            .bind(id, subject, body),
          db
            .prepare(
              "INSERT INTO newsletter_delivery(issue_id,member_token) SELECT ?, token FROM newsletter_member",
            )
            .bind(id),
        ]);
      }
      return redirect(issueLink(id));
    }
    if (request.method !== "GET")
      return new Response(null, {
        status: 405,
        headers: { Allow: "GET, POST" },
      });
    const after = (url.searchParams.get("after") || "").slice(0, 254);
    const [{ results: members }, { results: issues }, count] =
      await Promise.all([
        db
          .prepare(
            "SELECT email,joined_at,consent_version FROM newsletter_member WHERE email > ? ORDER BY email LIMIT 51",
          )
          .bind(after)
          .all(),
        db
          .prepare(
            "SELECT id,subject,created_at FROM newsletter_issue ORDER BY created_at DESC,id DESC LIMIT 50",
          )
          .all(),
        db.prepare("SELECT COUNT(*) AS n FROM newsletter_member").first("n"),
      ]);
    return page(
      "Newsletter desk",
      `<h1>Newsletter desk</h1><p><a href="/admin/">Editorial desk</a></p><section class="panel"><h2>Subscribers (${count})</h2><p><a href="/admin/newsletter.csv" download>Export subscriber CSV</a></p><ul class="article-list">${members
        .slice(0, 50)
        .map(
          (m) =>
            `<li>${esc(m.email)}<small>Subscribed ${esc(m.joined_at)} UTC · ${m.consent_version === "scout-newsletter-v2" ? "Newsletter permission checkbox" : "Newsletter signup form"}</small></li>`,
        )
        .join(
          "",
        )}</ul>${members.length === 0 ? "<p>No subscribers on this page.</p>" : ""}${members.length > 50 ? `<a href="?after=${encodeURIComponent(members[49].email)}">Next 50 subscribers</a>` : ""}</section>
    ${await activity(db)}
    <section class="panel"><h2>Draft a newsletter</h2>${configured(env) ? "" : '<p class="note">Signup and export are active. Sending requires a verified Resend sender and delivery key.</p>'}<form method="post"><input type="hidden" name="draft" value="${crypto.randomUUID()}"><label class="field">Subject<input name="subject" required maxlength="150"></label><label class="field">Issue text<textarea name="body" rows="8" required maxlength="6000"></textarea></label><p>Preview the issue and its audience before sending. Each copy includes a personal unsubscribe link.</p><button>Save and preview</button></form></section>
    <section class="panel"><h2>Recent issues</h2><ul class="article-list">${issues.map((i) => `<li><a href="${issueLink(i.id)}">${esc(i.subject)}</a><small>${esc(i.created_at)} UTC</small></li>`).join("")}</ul></section>`,
    );
  }

  const match = /^\/admin\/newsletter\/([a-f0-9-]{36})$/.exec(path);
  const issue =
    match &&
    (await db
      .prepare("SELECT * FROM newsletter_issue WHERE id=?")
      .bind(match[1])
      .first());
  if (!issue)
    return responseMessage(
      "Issue unavailable",
      "Open the newsletter desk to find an issue.",
      404,
    );
  if (request.method === "POST") {
    if (!configured(env)) return unavailable();
    const raw = await readBody(request, 128);
    const action = new URLSearchParams(raw || "").get("action");
    if (action === "test") return testIssue(env, issue);
    if (action !== "send")
      return responseMessage(
        "Check the action",
        "Open the issue preview to start delivery.",
        422,
      );
    const { results } = await db
      .prepare(
        "SELECT member_token FROM newsletter_delivery WHERE issue_id=? AND status='queued' ORDER BY member_token LIMIT 5",
      )
      .bind(issue.id)
      .all();
    for (const { member_token: token } of results) {
      // Only one request may dispatch a given copy. An interrupted or uncertain
      // delivery stays claimed for reconciliation rather than being sent twice.
      const claim = await db
        .prepare(
          "UPDATE newsletter_delivery SET status='checking' WHERE issue_id=? AND member_token=? AND status='queued'",
        )
        .bind(issue.id, token)
        .run();
      if (!claim.meta.changes) continue;
      const member = await db
        .prepare("SELECT email FROM newsletter_member WHERE token=?")
        .bind(token)
        .first();
      if (!member) continue;
      const unsub =
        publicationOrigin(url, env) + "/unsubscribe/?token=" + token;
      let status = "checking";
      try {
        const response = await sendMail(env, issue.id + "-" + token, {
          to: [member.email],
          subject: issue.subject,
          headers: {
            "List-Unsubscribe": "<" + unsub + ">",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
          text:
            issue.body +
            "\n\nYou subscribed to AI RPG Scout.\nUnsubscribe: " +
            unsub,
        });
        if (response.ok) status = "accepted";
        else if (
          response.status === 429 ||
          response.status === 401 ||
          response.status === 403 ||
          response.status === 422
        )
          status = "queued";
      } catch {
        /* The provider might have accepted the message. Keep the claim. */
      }
      await db
        .prepare(
          "UPDATE newsletter_delivery SET status=? WHERE issue_id=? AND member_token=?",
        )
        .bind(status, issue.id, token)
        .run();
      if (status !== "accepted")
        return redirect(issueLink(issue.id) + "?delivery=paused");
    }
    return redirect(issueLink(issue.id));
  }
  if (request.method !== "GET")
    return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
  const { results } = await db
    .prepare(
      "SELECT status,COUNT(*) AS n FROM newsletter_delivery WHERE issue_id=? GROUP BY status",
    )
    .bind(issue.id)
    .all();
  const stats = Object.fromEntries(results.map((r) => [r.status, r.n]));
  return page(
    "Newsletter preview",
    `${back}<h1>${esc(issue.subject)}</h1><section class="panel"><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(issue.body)}</p><small>Each recipient’s unsubscribe link appears here.</small></section>${previewControls(env, url)}<section class="panel"><h2>Delivery</h2><p>${stats.queued || 0} queued · ${stats.accepted || 0} accepted by provider · ${stats.checking || 0} awaiting provider verification</p>${url.searchParams.has("delivery") ? '<p class="note">Delivery paused. Check the provider account and rate limit before continuing.</p>' : ""}${!configured(env) ? "<p>Connect a verified sender and delivery key to enable sending.</p>" : stats.queued ? '<form method="post"><button name="action" value="send">Send next ' + Math.min(stats.queued, 5) + " copies</button></form>" : ""}</section>`,
  );
}
