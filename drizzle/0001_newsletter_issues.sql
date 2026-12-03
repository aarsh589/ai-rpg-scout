CREATE TABLE newsletter_issue (
  id TEXT PRIMARY KEY NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE newsletter_delivery (
  issue_id TEXT NOT NULL,
  member_token TEXT NOT NULL REFERENCES newsletter_member(token) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued',
  PRIMARY KEY(issue_id, member_token)
);
