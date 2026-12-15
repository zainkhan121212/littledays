export const migrations = [
  `CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, value TEXT NOT NULL);
 PRAGMA user_version=1;`,
  `CREATE TABLE IF NOT EXISTS journals (owner TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 1, payload TEXT NOT NULL);
 INSERT OR IGNORE INTO journals (owner,payload) SELECT substr(id,9),value FROM records WHERE id LIKE 'journal/%';
 DELETE FROM records WHERE id LIKE 'journal/%';
 PRAGMA user_version=2;`,
]
export const writeJournal =
  'INSERT INTO journals(owner,payload) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET revision=revision+1,payload=excluded.payload'
export const readJournal = 'SELECT payload FROM journals WHERE owner=?'
