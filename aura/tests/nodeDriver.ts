import { DatabaseSync } from 'node:sqlite';
import type { Driver, SqlValue } from '@/data/db';
export function nodeDriver(path = ':memory:'): Driver {
  const db = new DatabaseSync(path);
  return {
    async exec(sql) { db.exec(sql); },
    async run(sql, params) { db.prepare(sql).run(...params); },
    async all<T>(sql: string, params: SqlValue[] = []) { return db.prepare(sql).all(...params) as T[]; },
    async close() { db.close(); },
  };
}
