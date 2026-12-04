CREATE TABLE hermes_owner_email (
  event_key TEXT PRIMARY KEY NOT NULL,
  payload_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  provider_id TEXT,
  accepted INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX hermes_owner_email_created ON hermes_owner_email(created_at);
