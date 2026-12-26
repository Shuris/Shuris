import { DEFAULT_SETTINGS, emptyData, type Data, type Settings } from '@/domain/types';
import { createStatements, SCHEMA_VERSION, splitType, TABLE_ORDER, TABLES, type TableName } from './schema';

export type SqlValue = string | number | null;
/** Porta mínima para o SQLite: expo-sqlite no app, node:sqlite nos testes. */
export interface Driver {
  exec(sql: string): Promise<void>;
  run(sql: string, params: SqlValue[]): Promise<void>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  close(): Promise<void>;
}
type Row<K extends TableName> = Data[K][number];
export type Op =
  | { [K in TableName]: { op: 'insert'; table: K; row: Row<K> } }[TableName]
  | { [K in TableName]: { op: 'update'; table: K; id: string; patch: Partial<Row<K>> } }[TableName]
  | { op: 'remove'; table: TableName; id: string }
  | { op: 'settings'; patch: Partial<Settings> };

export const insert = <K extends TableName>(table: K, row: Row<K>) => ({ op: 'insert', table, row }) as unknown as Op;
export const update = <K extends TableName>(table: K, id: string, patch: Partial<Row<K>>) => ({ op: 'update', table, id, patch }) as unknown as Op;
export const remove = (table: TableName, id: string): Op => ({ op: 'remove', table, id });
export const setSettings = (patch: Partial<Settings>): Op => ({ op: 'settings', patch });

const encode = (v: unknown, kind: string): SqlValue => (v === null || v === undefined ? null : kind === 'bool' ? (v ? 1 : 0) : kind === 'json' ? JSON.stringify(v) : (v as SqlValue));
const decode = (v: SqlValue, kind: string): unknown => (v === null ? null : kind === 'bool' ? v === 1 : kind === 'json' ? JSON.parse(v as string) : v);

export class DuplicateOperation extends Error {}

export class Database {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private driver: Driver) {}

  /** Serializa o acesso: nenhuma leitura ou escrita entra no meio de uma transação. */
  private lock<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => undefined);
    return next;
  }
  private async tx<T>(fn: () => Promise<T>): Promise<T> {
    await this.driver.exec('BEGIN IMMEDIATE');
    try {
      const r = await fn();
      await this.driver.exec('COMMIT');
      return r;
    } catch (e) {
      await this.driver.exec('ROLLBACK').catch(() => undefined);
      throw e;
    }
  }
  init(): Promise<void> {
    return this.lock(async () => {
      await this.driver.exec('PRAGMA foreign_keys = ON');
      const [{ user_version: v }] = await this.driver.all<{ user_version: number }>('PRAGMA user_version');
      if (v > SCHEMA_VERSION) throw new Error('Este banco foi criado por uma versão mais nova do Aura.');
      if (v < SCHEMA_VERSION) await this.tx(async () => {
        for (const s of createStatements()) await this.driver.exec(s);
        await this.driver.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
      });
    });
  }
  load(): Promise<Data> {
    return this.lock(async () => {
      const data = emptyData();
      const out = data as unknown as Record<string, unknown[]>;
      for (const name of TABLE_ORDER) {
        const def = TABLES[name];
        const kinds = Object.entries(def.cols).map(([c, t]) => [c, splitType(t).kind] as const);
        const order = 'sort' in def.cols ? ' ORDER BY sort, rowid' : ' ORDER BY rowid';
        const rows = await this.driver.all<Record<string, SqlValue>>(`SELECT * FROM ${def.sql}${order}`);
        out[name] = rows.map((r) => Object.fromEntries(kinds.map(([c, k]) => [c, decode(r[c], k)])));
      }
      const st = await this.driver.all<{ key: string; value: string }>('SELECT key, value FROM settings');
      const saved = Object.fromEntries(st.map((s) => [s.key, JSON.parse(s.value)])) as Partial<Settings>;
      data.settings = { ...DEFAULT_SETTINGS, ...saved, reminders: { ...DEFAULT_SETTINGS.reminders, ...saved.reminders } };
      return data;
    });
  }
  private async apply(o: Op) {
    if (o.op === 'settings') {
      for (const [k, v] of Object.entries(o.patch)) await this.driver.run('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [k, JSON.stringify(v ?? null)]);
      return;
    }
    const def = TABLES[o.table];
    if (o.op === 'remove') return this.driver.run(`DELETE FROM ${def.sql} WHERE id = ?`, [o.id]);
    const src = (o.op === 'insert' ? o.row : o.patch) as unknown as Record<string, unknown>;
    const cols = Object.keys(def.cols).filter((c) => (o.op === 'insert' ? true : c in src && c !== 'id'));
    if (!cols.length) return;
    const values = cols.map((c) => encode(src[c], splitType(def.cols[c]).kind));
    if (o.op === 'insert') await this.driver.run(`INSERT INTO ${def.sql} (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, values);
    else await this.driver.run(`UPDATE ${def.sql} SET ${cols.map((c) => `"${c}" = ?`).join(', ')} WHERE id = ?`, [...values, o.id]);
  }
  /** Aplica tudo ou nada. */
  commit(ops: Op[]): Promise<void> {
    return this.lock(async () => {
      try {
        await this.tx(async () => { for (const o of ops) await this.apply(o); });
      } catch (e) {
        if (/UNIQUE constraint failed: transactions\.opKey/i.test(String(e))) throw new DuplicateOperation('Operação já registrada.');
        throw e;
      }
    });
  }
  /** Substitui todo o conteúdo em uma única transação; se algo falhar, nada muda. */
  replaceAll(data: Data): Promise<void> {
    return this.lock(() => this.tx(async () => {
      for (const name of [...TABLE_ORDER].reverse()) await this.driver.exec(`DELETE FROM ${TABLES[name].sql}`);
      await this.driver.exec('DELETE FROM settings');
      for (const name of TABLE_ORDER) for (const row of data[name]) await this.apply({ op: 'insert', table: name, row } as unknown as Op);
      await this.apply({ op: 'settings', patch: data.settings });
      const bad = await this.driver.all('PRAGMA foreign_key_check');
      if (bad.length) throw new Error('Referências inconsistentes no arquivo.');
    }));
  }
  close() { return this.lock(() => this.driver.close()); }
}
