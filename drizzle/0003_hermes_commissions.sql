CREATE TABLE hermes_commission (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL,
  brief TEXT NOT NULL,
  base_revision INTEGER NOT NULL,
  base_json TEXT,
  revision INTEGER NOT NULL DEFAULT 1,
  state TEXT NOT NULL DEFAULT 'commissioned',
  draft_json TEXT,
  evidence TEXT,
  feedback TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX hermes_active_slug ON hermes_commission(slug)
WHERE state IN ('commissioned','submitted','revise');
