import type { SQLiteDatabase } from 'expo-sqlite';

import { clean, newId, now } from '@/lib/id';
import type { Tone } from '@/ui/theme';
import { notify, useLiveQuery } from './live';

/**
 * A "notebook" is a set of custom categories holding text entries.
 * The Enciclopédia (codex) and the Sistema de RPG (system) are both notebooks.
 */
export type NotebookKind = 'codex' | 'system';

export interface NotebookCategory {
  id: string;
  kind: NotebookKind;
  name: string;
  icon: string;
  tone: Tone;
  position: number;
  entryCount: number;
}

export interface NotebookEntry {
  id: string;
  kind: NotebookKind;
  categoryId: string | null;
  title: string;
  body: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface NotebookEntryWithCategory extends NotebookEntry {
  categoryName: string | null;
  categoryIcon: string | null;
  categoryTone: Tone | null;
}

type CategoryRow = { id: string; kind: string; name: string; icon: string; tone: string; position: number; entry_count: number };
type EntryRow = {
  id: string;
  kind: string;
  category_id: string | null;
  title: string;
  body: string | null;
  created_at: number;
  updated_at: number;
  category_name?: string | null;
  category_icon?: string | null;
  category_tone?: string | null;
};

const mapCategory = (r: CategoryRow): NotebookCategory => ({
  id: r.id,
  kind: r.kind as NotebookKind,
  name: r.name,
  icon: r.icon,
  tone: r.tone as Tone,
  position: r.position,
  entryCount: r.entry_count,
});

const mapEntry = (r: EntryRow): NotebookEntryWithCategory => ({
  id: r.id,
  kind: r.kind as NotebookKind,
  categoryId: r.category_id,
  title: r.title,
  body: r.body,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  categoryName: r.category_name ?? null,
  categoryIcon: r.category_icon ?? null,
  categoryTone: (r.category_tone as Tone) ?? null,
});

const ENTRY_SELECT = `
  SELECT n.*, c.name AS category_name, c.icon AS category_icon, c.tone AS category_tone
  FROM notebook_entries n LEFT JOIN notebook_categories c ON c.id = n.category_id`;

// ---------------------------------------------------------------- categories

export async function listCategories(db: SQLiteDatabase, universeId: string, kind: NotebookKind): Promise<NotebookCategory[]> {
  const rows = await db.getAllAsync<CategoryRow>(
    `SELECT c.*, (SELECT COUNT(*) FROM notebook_entries n WHERE n.category_id = c.id) AS entry_count
     FROM notebook_categories c WHERE c.universe_id = ? AND c.kind = ? ORDER BY c.position, c.created_at`,
    universeId, kind,
  );
  return rows.map(mapCategory);
}

export async function getCategory(db: SQLiteDatabase, id: string): Promise<NotebookCategory | null> {
  const r = await db.getFirstAsync<CategoryRow>(
    `SELECT c.*, (SELECT COUNT(*) FROM notebook_entries n WHERE n.category_id = c.id) AS entry_count
     FROM notebook_categories c WHERE c.id = ?`,
    id,
  );
  return r ? mapCategory(r) : null;
}

export interface CategoryInput {
  name: string;
  icon: string;
  tone: Tone;
}

export async function saveCategory(
  db: SQLiteDatabase,
  universeId: string,
  kind: NotebookKind,
  input: CategoryInput,
  id?: string,
): Promise<string> {
  const t = now();
  if (id) {
    await db.runAsync(
      'UPDATE notebook_categories SET name = ?, icon = ?, tone = ?, updated_at = ? WHERE id = ?',
      input.name.trim(), input.icon, input.tone, t, id,
    );
  } else {
    id = newId();
    const last = await db.getFirstAsync<{ p: number | null }>(
      'SELECT MAX(position) AS p FROM notebook_categories WHERE universe_id = ? AND kind = ?',
      universeId, kind,
    );
    await db.runAsync(
      `INSERT INTO notebook_categories (id, universe_id, kind, name, icon, tone, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id, universeId, kind, input.name.trim(), input.icon, input.tone, (last?.p ?? 0) + 1, t, t,
    );
  }
  notify('notebook_categories');
  return id;
}

/** Creates several categories at once (the one-tap suggestions). */
export async function createCategories(
  db: SQLiteDatabase,
  universeId: string,
  kind: NotebookKind,
  inputs: CategoryInput[],
): Promise<void> {
  const t = now();
  const last = await db.getFirstAsync<{ p: number | null }>(
    'SELECT MAX(position) AS p FROM notebook_categories WHERE universe_id = ? AND kind = ?',
    universeId, kind,
  );
  let pos = last?.p ?? 0;
  await db.withTransactionAsync(async () => {
    for (const c of inputs) {
      pos += 1;
      await db.runAsync(
        `INSERT INTO notebook_categories (id, universe_id, kind, name, icon, tone, position, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        newId(), universeId, kind, c.name, c.icon, c.tone, pos, t, t,
      );
    }
  });
  notify('notebook_categories');
}

/** Deletes a category. Its entries are kept, without category. */
export async function deleteCategory(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM notebook_categories WHERE id = ?', id);
  notify('notebook_categories', 'notebook_entries');
}

// ---------------------------------------------------------------- entries

export interface EntryQuery {
  /** A category id, `null` for entries without category, or undefined for all. */
  categoryId?: string | null;
  search?: string;
  /** Sort: alphabetical (default) or most recently edited first. */
  order?: 'title' | 'recent';
  limit?: number;
}

export async function listEntries(
  db: SQLiteDatabase,
  universeId: string,
  kind: NotebookKind,
  q: EntryQuery = {},
): Promise<NotebookEntryWithCategory[]> {
  const where = ['n.universe_id = ?', 'n.kind = ?'];
  const params: (string | number)[] = [universeId, kind];
  if (q.categoryId === null) where.push('n.category_id IS NULL');
  else if (q.categoryId) {
    where.push('n.category_id = ?');
    params.push(q.categoryId);
  }
  const term = q.search?.trim();
  if (term) {
    where.push("(n.title LIKE ? ESCAPE '\\' OR n.body LIKE ? ESCAPE '\\')");
    const like = `%${term.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    params.push(like, like);
  }
  const order = q.order === 'recent' ? 'n.updated_at DESC' : 'n.title COLLATE NOCASE';
  const limit = q.limit ? ` LIMIT ${Math.max(1, Math.floor(q.limit))}` : '';
  const rows = await db.getAllAsync<EntryRow>(`${ENTRY_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order}${limit}`, params);
  return rows.map(mapEntry);
}

export async function countUncategorized(db: SQLiteDatabase, universeId: string, kind: NotebookKind): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM notebook_entries WHERE universe_id = ? AND kind = ? AND category_id IS NULL',
    universeId, kind,
  );
  return r?.n ?? 0;
}

export async function getEntry(db: SQLiteDatabase, id: string): Promise<NotebookEntryWithCategory | null> {
  const r = await db.getFirstAsync<EntryRow>(`${ENTRY_SELECT} WHERE n.id = ?`, id);
  return r ? mapEntry(r) : null;
}

export interface EntryInput {
  title: string;
  body?: string | null;
  categoryId: string | null;
}

export async function saveEntry(
  db: SQLiteDatabase,
  universeId: string,
  kind: NotebookKind,
  input: EntryInput,
  id?: string,
): Promise<string> {
  const t = now();
  if (id) {
    await db.runAsync(
      'UPDATE notebook_entries SET title = ?, body = ?, category_id = ?, updated_at = ? WHERE id = ?',
      input.title.trim(), clean(input.body), input.categoryId, t, id,
    );
  } else {
    id = newId();
    await db.runAsync(
      `INSERT INTO notebook_entries (id, universe_id, kind, category_id, title, body, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id, universeId, kind, input.categoryId, input.title.trim(), clean(input.body), t, t,
    );
  }
  await db.runAsync('UPDATE universes SET updated_at = ? WHERE id = ?', t, universeId);
  notify('notebook_entries', 'universes');
  return id;
}

export async function deleteEntry(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM notebook_entries WHERE id = ?', id);
  notify('notebook_entries');
}

// ---------------------------------------------------------------- hooks

const NOTEBOOK_TABLES = ['notebook_categories', 'notebook_entries'] as const;

export function useNotebookHome(universeId: string, kind: NotebookKind, search: string) {
  return useLiveQuery(
    async (db) => {
      const [categories, recent, uncategorized] = await Promise.all([
        listCategories(db, universeId, kind),
        listEntries(db, universeId, kind, search.trim() ? { search, order: 'title' } : { order: 'recent', limit: 6 }),
        countUncategorized(db, universeId, kind),
      ]);
      return { categories, entries: recent, uncategorized };
    },
    `${universeId}|${kind}|${search}`,
    NOTEBOOK_TABLES,
  );
}

export function useCategories(universeId: string, kind: NotebookKind) {
  return useLiveQuery((db) => listCategories(db, universeId, kind), `${universeId}|${kind}`, NOTEBOOK_TABLES);
}

export function useCategoryEntries(universeId: string, kind: NotebookKind, categoryId: string | null) {
  return useLiveQuery(
    async (db) => ({
      category: categoryId ? await getCategory(db, categoryId) : null,
      entries: await listEntries(db, universeId, kind, { categoryId }),
    }),
    `${universeId}|${kind}|${categoryId ?? 'none'}`,
    NOTEBOOK_TABLES,
  );
}

export function useEntry(id: string | undefined) {
  return useLiveQuery((db) => (id ? getEntry(db, id) : Promise.resolve(null)), id ?? '', NOTEBOOK_TABLES);
}
