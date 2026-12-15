CREATE TABLE IF NOT EXISTS reminder_email (
 owner TEXT PRIMARY KEY REFERENCES users(name) ON DELETE CASCADE,
 address TEXT NOT NULL, code TEXT, verified INTEGER NOT NULL,
 issued INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reminder_jobs (
 owner TEXT REFERENCES reminder_email(owner) ON DELETE CASCADE,
 due INTEGER NOT NULL, PRIMARY KEY(owner,due)
);
PRAGMA user_version = 3;
