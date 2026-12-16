// D1 giả chạy trên node:sqlite, đủ cho những gì server/community.ts dùng:
// prepare().bind().run() / first() / all() và batch() (chạy trong một transaction như D1 thật).
// Nạp đúng các file trong migrations/ nên test chạy trên schema thật.
import { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Env } from '../../server/lib.ts'

type Param = string | number | null

class Statement {
  db: DatabaseSync
  sql: string
  params: Param[]
  constructor(db: DatabaseSync, sql: string, params: Param[] = []) {
    this.db = db
    this.sql = sql
    this.params = params
  }
  bind(...params: Param[]) {
    return new Statement(this.db, this.sql, params)
  }
  async run() {
    const info = this.db.prepare(this.sql).run(...this.params)
    return { success: true, results: [], meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) } }
  }
  async all<T>() {
    const results = this.db.prepare(this.sql).all(...this.params).map((row) => ({ ...row })) as T[]
    return { success: true, results, meta: { changes: 0 } }
  }
  async first<T>() {
    const row = this.db.prepare(this.sql).get(...this.params)
    return row ? ({ ...row } as T) : null
  }
}

export interface TestDb {
  env: Env
  /** Truy vấn thẳng để kiểm tra kết quả. */
  rows: <T = Record<string, unknown>>(sql: string, ...params: Param[]) => T[]
  close: () => void
}

export function createTestDb(): TestDb {
  const db = new DatabaseSync(':memory:')
  const dir = fileURLToPath(new URL('../../migrations/', import.meta.url))
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    db.exec(readFileSync(dir + file, 'utf8'))
  }
  const d1 = {
    prepare: (sql: string) => new Statement(db, sql),
    async batch(statements: Statement[]) {
      db.exec('BEGIN')
      try {
        const out = []
        for (const statement of statements) out.push(await statement.run())
        db.exec('COMMIT')
        return out
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
    }
  }
  return {
    env: { DB: d1 as unknown as Env['DB'], FIREBASE_PROJECT_ID: 'test-project' },
    rows: <T>(sql: string, ...params: Param[]) => db.prepare(sql).all(...params).map((row) => ({ ...row })) as T[],
    close: () => db.close()
  }
}
