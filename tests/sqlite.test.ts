import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { migrations, writeJournal, readJournal } from '../src/schema'
import { fresh, save, empty, sample } from '../src/journal'
test('migrate separated journals, close and open SQLite with no network', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'little-test-')),
    path = join(root, 'test.sqlite')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  let db = new DatabaseSync(path)
  db.exec(migrations[0])
  db.prepare('INSERT INTO records VALUES(?,?)').run('journal/sample', JSON.stringify(sample()))
  db.exec(migrations[1])
  const person = save(empty(), fresh('2026-12-14', 'دسمبر'), '2026-12-14')
  db.prepare(writeJournal).run('personal', JSON.stringify(person))
  db.close()
  db = new DatabaseSync(path)
  const read = (key: string) => JSON.parse(String(db.prepare(readJournal).get(key)?.payload))
  assert.deepEqual(read('personal'), person)
  assert.equal(read('sample').entries.length, 12)
  assert.equal(db.prepare('PRAGMA user_version').get()?.user_version, 2)
  db.close()
})
