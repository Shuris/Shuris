import { openDatabaseAsync } from 'expo-sqlite';
import type { Driver } from './db';

export async function expoDriver(name: string): Promise<Driver> {
  const db = await openDatabaseAsync(name);
  await db.execAsync('PRAGMA journal_mode = WAL');
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params) => { await db.runAsync(sql, params); },
    all: (sql, params = []) => db.getAllAsync(sql, params),
    close: () => db.closeAsync(),
  };
}
