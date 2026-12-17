import type { SQLiteDatabase } from 'expo-sqlite';

import type { Tone } from '@/ui/theme';
import { clean, newId, now } from '@/lib/id';
import { deleteStoredImages } from '@/lib/images';
import { notify, useLiveQuery } from './live';

export interface Universe {
  id: string;
  name: string;
  genre: string | null;
  calendar: string | null;
  tone: Tone;
  createdAt: number;
  updatedAt: number;
  openedAt: number | null;
}

export interface UniverseSummary extends Universe {
  eventCount: number;
  lastEventTitle: string | null;
}

export interface UniverseInput {
  name: string;
  genre?: string | null;
  calendar?: string | null;
  tone: Tone;
}

type Row = {
  id: string;
  name: string;
  genre: string | null;
  calendar: string | null;
  tone: string;
  created_at: number;
  updated_at: number;
  opened_at: number | null;
};

const map = (r: Row): Universe => ({
  id: r.id,
  name: r.name,
  genre: r.genre,
  calendar: r.calendar,
  tone: r.tone as Tone,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  openedAt: r.opened_at,
});

export async function listUniverses(db: SQLiteDatabase): Promise<UniverseSummary[]> {
  const rows = await db.getAllAsync<Row & { event_count: number; last_title: string | null }>(`
    SELECT u.*,
      (SELECT COUNT(*) FROM events e WHERE e.universe_id = u.id) AS event_count,
      (SELECT e.title FROM events e WHERE e.universe_id = u.id ORDER BY e.updated_at DESC LIMIT 1) AS last_title
    FROM universes u
    ORDER BY COALESCE(u.opened_at, u.updated_at) DESC
  `);
  return rows.map((r) => ({ ...map(r), eventCount: r.event_count, lastEventTitle: r.last_title }));
}

export async function getUniverse(db: SQLiteDatabase, id: string): Promise<Universe | null> {
  const r = await db.getFirstAsync<Row>('SELECT * FROM universes WHERE id = ?', id);
  return r ? map(r) : null;
}

export async function createUniverse(db: SQLiteDatabase, input: UniverseInput): Promise<string> {
  const id = newId();
  const t = now();
  await db.runAsync(
    'INSERT INTO universes (id, name, genre, calendar, tone, created_at, updated_at, opened_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id, input.name.trim(), clean(input.genre), clean(input.calendar), input.tone, t, t, t,
  );
  notify('universes');
  return id;
}

export async function updateUniverse(db: SQLiteDatabase, id: string, input: UniverseInput): Promise<void> {
  await db.runAsync(
    'UPDATE universes SET name = ?, genre = ?, calendar = ?, tone = ?, updated_at = ? WHERE id = ?',
    input.name.trim(), clean(input.genre), clean(input.calendar), input.tone, now(), id,
  );
  notify('universes');
}

export async function markUniverseOpened(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('UPDATE universes SET opened_at = ? WHERE id = ?', now(), id);
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('lastUniverse', ?)", id);
  notify('universes', 'settings');
}

export async function getLastUniverseId(db: SQLiteDatabase): Promise<string | null> {
  const r = await db.getFirstAsync<{ value: string | null }>(
    "SELECT s.value FROM settings s JOIN universes u ON u.id = s.value WHERE s.key = 'lastUniverse'",
  );
  return r?.value ?? null;
}

export async function deleteUniverse(db: SQLiteDatabase, id: string): Promise<void> {
  const images = await db.getAllAsync<{ uri: string }>(
    `SELECT uri FROM event_images WHERE event_id IN (SELECT id FROM events WHERE universe_id = ?)
     UNION ALL SELECT portrait_uri AS uri FROM characters WHERE universe_id = ? AND portrait_uri IS NOT NULL`,
    id, id,
  );
  await db.runAsync('DELETE FROM universes WHERE id = ?', id);
  await db.runAsync("DELETE FROM settings WHERE key = 'lastUniverse' AND value = ?", id);
  deleteStoredImages(images.map((i) => i.uri));
  notify(
    'universes',
    'eras',
    'events',
    'event_images',
    'characters',
    'event_characters',
    'character_relations',
    'notebook_categories',
    'notebook_entries',
    'ideas',
    'settings',
  );
}

export function useUniverses() {
  return useLiveQuery((db) => listUniverses(db), 'all', ['universes', 'events']);
}

export function useUniverse(id: string | undefined) {
  return useLiveQuery((db) => (id ? getUniverse(db, id) : Promise.resolve(null)), id ?? '', ['universes']);
}
