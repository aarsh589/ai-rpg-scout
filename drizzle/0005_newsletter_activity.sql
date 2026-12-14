CREATE TABLE newsletter_activity (
  day TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK(outcome IN ('joined','duplicate','rejected','removed')),
  events INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(day,outcome)
);
