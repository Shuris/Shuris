import type { SQLiteDatabase } from 'expo-sqlite';

import type { IdeaTarget } from '@/features/ideas/split';
import { newId, now } from '@/lib/id';
import { notify, useLiveQuery, type Table } from './live';

export interface Idea {
  id: string;
  text: string;
  pinned: boolean;
  convertedKind: IdeaTarget | null;
  convertedId: string | null;
  convertedAt: number | null;
  /** Title of the element the idea became; null if it was deleted since. */
  convertedTitle: string | null;
  createdAt: number;
  updatedAt: number;
}

type Row = {
  id: string;
  text: string;
  pinned: number;
  converted_kind: string | null;
  converted_id: string | null;
  converted_at: number | null;
  converted_title: string | null;
  created_at: number;
  updated_at: number;
};

const SELECT = `
  SELECT i.*,
    CASE i.converted_kind
      WHEN 'event' THEN (SELECT title FROM events WHERE id = i.converted_id)
      WHEN 'character' THEN (SELECT name FROM characters WHERE id = i.converted_id)
      WHEN 'codex' THEN (SELECT title FROM notebook_entries WHERE id = i.converted_id)
      WHEN 'system' THEN (SELECT title FROM notebook_entries WHERE id = i.converted_id)
    END AS converted_title
  FROM ideas i`;

const map = (r: Row): Idea => ({
  id: r.id,
  text: r.text,
  pinned: !!r.pinned,
  convertedKind: r.converted_kind as IdeaTarget | null,
  convertedId: r.converted_id,
  convertedAt: r.converted_at,
  convertedTitle: r.converted_title,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export type IdeaFilter = 'open' | 'converted';

export async function listIdeas(db: SQLiteDatabase, universeId: string, filter: IdeaFilter): Promise<Idea[]> {
  const rows = await db.getAllAsync<Row>(
    filter === 'open'
      ? `${SELECT} WHERE i.universe_id = ? AND i.converted_at IS NULL ORDER BY i.pinned DESC, i.created_at DESC`
      : `${SELECT} WHERE i.universe_id = ? AND i.converted_at IS NOT NULL ORDER BY i.converted_at DESC`,
    universeId,
  );
  return rows.map(map);
}

export async function countIdeas(db: SQLiteDatabase, universeId: string): Promise<{ open: number; converted: number }> {
  const r = await db.getFirstAsync<{ open: number; converted: number }>(
    `SELECT SUM(converted_at IS NULL) AS open, SUM(converted_at IS NOT NULL) AS converted FROM ideas WHERE universe_id = ?`,
    universeId,
  );
  return { open: r?.open ?? 0, converted: r?.converted ?? 0 };
}

export async function getIdea(db: SQLiteDatabase, id: string): Promise<Idea | null> {
  const r = await db.getFirstAsync<Row>(`${SELECT} WHERE i.id = ?`, id);
  return r ? map(r) : null;
}

export async function createIdea(db: SQLiteDatabase, universeId: string, text: string): Promise<string> {
  const id = newId();
  const t = now();
  await db.runAsync(
    'INSERT INTO ideas (id, universe_id, text, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    id, universeId, text.trim(), t, t,
  );
  await db.runAsync('UPDATE universes SET updated_at = ? WHERE id = ?', t, universeId);
  notify('ideas', 'universes');
  return id;
}

export async function updateIdeaText(db: SQLiteDatabase, id: string, text: string): Promise<void> {
  await db.runAsync('UPDATE ideas SET text = ?, updated_at = ? WHERE id = ?', text.trim(), now(), id);
  notify('ideas');
}

export async function setIdeaPinned(db: SQLiteDatabase, id: string, pinned: boolean): Promise<void> {
  await db.runAsync('UPDATE ideas SET pinned = ?, updated_at = ? WHERE id = ?', pinned ? 1 : 0, now(), id);
  notify('ideas');
}

/** Records that an idea became a concrete element of the universe. */
export async function markIdeaConverted(db: SQLiteDatabase, id: string, kind: IdeaTarget, elementId: string): Promise<void> {
  const t = now();
  await db.runAsync(
    'UPDATE ideas SET converted_kind = ?, converted_id = ?, converted_at = ?, pinned = 0, updated_at = ? WHERE id = ?',
    kind, elementId, t, t, id,
  );
  notify('ideas');
}

/** Puts a converted idea back among the loose ones (the element is kept). */
export async function reopenIdea(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync(
    'UPDATE ideas SET converted_kind = NULL, converted_id = NULL, converted_at = NULL, updated_at = ? WHERE id = ?',
    now(), id,
  );
  notify('ideas');
}

export async function deleteIdea(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM ideas WHERE id = ?', id);
  notify('ideas');
}

// ---------------------------------------------------------------- hooks

// Titles of converted elements come from other tables.
const IDEA_TABLES: Table[] = ['ideas', 'events', 'characters', 'notebook_entries'];

export function useIdeas(universeId: string, filter: IdeaFilter) {
  return useLiveQuery(
    async (db) => {
      const [ideas, counts] = await Promise.all([listIdeas(db, universeId, filter), countIdeas(db, universeId)]);
      return { ideas, counts };
    },
    `${universeId}|${filter}`,
    IDEA_TABLES,
  );
}

export function useIdea(id: string | undefined) {
  return useLiveQuery((db) => (id ? getIdea(db, id) : Promise.resolve(null)), id ?? '', IDEA_TABLES);
}

export function useOpenIdeaCount(universeId: string) {
  return useLiveQuery(async (db) => (await countIdeas(db, universeId)).open, universeId, ['ideas']);
}
