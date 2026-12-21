CREATE TABLE feedback (
 id TEXT PRIMARY KEY NOT NULL,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 kind TEXT NOT NULL CHECK (kind IN ('guide','sim','website')),
 raid TEXT NOT NULL,
 phase TEXT NOT NULL,
 view TEXT NOT NULL,
 page TEXT NOT NULL,
 title TEXT NOT NULL CHECK (length(title) BETWEEN 8 AND 120),
 body TEXT NOT NULL CHECK (length(body) BETWEEN 20 AND 4000),
 seed TEXT NOT NULL CHECK (length(seed) <= 80)
);
--> statement-breakpoint
CREATE INDEX feedback_created_at ON feedback (created_at);
