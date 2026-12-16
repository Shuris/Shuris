import type { SQLiteDatabase } from 'expo-sqlite';

import {
  sortKeyForDate,
  type DatePrecision,
  type EventDate,
  type Ordered,
} from '@/features/timeline/chronology';
import { clean, newId, now } from '@/lib/id';
import { deleteStoredImages } from '@/lib/images';
import { notify, useLiveQuery } from './live';

// ---------------------------------------------------------------- types

export interface Era {
  id: string;
  universeId: string;
  name: string;
  startYear: number;
}

export interface TimelineEvent extends EventDate, Ordered {
  id: string;
  universeId: string;
  title: string;
  summary: string | null;
  notes: string | null;
  category: string;
  location: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface TimelineEventListItem extends TimelineEvent {
  imageCount: number;
  characterCount: number;
}

export interface EventImage {
  id: string;
  uri: string;
  position: number;
}

export interface LinkedCharacter {
  id: string;
  name: string;
  tone: string;
  portraitUri: string | null;
}

export interface TimelineEventDetail extends TimelineEvent {
  images: EventImage[];
  characters: LinkedCharacter[];
}

export interface EventInput {
  title: string;
  summary?: string | null;
  notes?: string | null;
  category: string;
  date: EventDate;
  location?: string | null;
  characterIds?: string[];
  imageUris?: string[];
}

type EventRow = {
  id: string;
  universe_id: string;
  title: string;
  summary: string | null;
  notes: string | null;
  category: string;
  precision: string;
  year: number | null;
  end_year: number | null;
  date_label: string | null;
  sort_key: number | null;
  tiebreak: number;
  location: string | null;
  created_at: number;
  updated_at: number;
};

const mapEvent = (r: EventRow): TimelineEvent => ({
  id: r.id,
  universeId: r.universe_id,
  title: r.title,
  summary: r.summary,
  notes: r.notes,
  category: r.category,
  precision: r.precision as DatePrecision,
  year: r.year,
  endYear: r.end_year,
  label: r.date_label,
  sortKey: r.sort_key,
  tiebreak: r.tiebreak,
  location: r.location,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const ORDER = 'ORDER BY (e.sort_key IS NULL), e.sort_key, e.tiebreak';

/** Normalises a date so stored rows are always consistent with precision. */
export function normaliseDate(d: EventDate): EventDate {
  const label = clean(d.label);
  if (d.precision === 'none' || d.year == null) return { precision: 'none', year: null, endYear: null, label };
  if (d.precision === 'period') {
    if (d.endYear == null || d.endYear === d.year) return { precision: 'exact', year: d.year, endYear: null, label };
    const [a, b] = d.endYear < d.year ? [d.endYear, d.year] : [d.year, d.endYear];
    return { precision: 'period', year: a, endYear: b, label };
  }
  return { precision: d.precision, year: d.year, endYear: null, label };
}

// ---------------------------------------------------------------- eras

export async function listEras(db: SQLiteDatabase, universeId: string): Promise<Era[]> {
  const rows = await db.getAllAsync<{ id: string; universe_id: string; name: string; start_year: number }>(
    'SELECT id, universe_id, name, start_year FROM eras WHERE universe_id = ? ORDER BY start_year, id',
    universeId,
  );
  return rows.map((r) => ({ id: r.id, universeId: r.universe_id, name: r.name, startYear: r.start_year }));
}

export async function saveEra(
  db: SQLiteDatabase,
  universeId: string,
  input: { name: string; startYear: number },
  id?: string,
): Promise<string> {
  const t = now();
  if (id) {
    await db.runAsync('UPDATE eras SET name = ?, start_year = ?, updated_at = ? WHERE id = ?', input.name.trim(), input.startYear, t, id);
  } else {
    id = newId();
    await db.runAsync(
      'INSERT INTO eras (id, universe_id, name, start_year, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      id, universeId, input.name.trim(), input.startYear, t, t,
    );
  }
  notify('eras');
  return id;
}

export async function deleteEra(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM eras WHERE id = ?', id);
  notify('eras');
}

// ---------------------------------------------------------------- events

export async function listEvents(db: SQLiteDatabase, universeId: string): Promise<TimelineEventListItem[]> {
  const rows = await db.getAllAsync<EventRow & { image_count: number; character_count: number }>(
    `SELECT e.*,
       (SELECT COUNT(*) FROM event_images i WHERE i.event_id = e.id) AS image_count,
       (SELECT COUNT(*) FROM event_characters c WHERE c.event_id = e.id) AS character_count
     FROM events e WHERE e.universe_id = ? ${ORDER}`,
    universeId,
  );
  return rows.map((r) => ({ ...mapEvent(r), imageCount: r.image_count, characterCount: r.character_count }));
}

export async function getEvent(db: SQLiteDatabase, id: string): Promise<TimelineEventDetail | null> {
  const r = await db.getFirstAsync<EventRow>('SELECT * FROM events WHERE id = ?', id);
  if (!r) return null;
  const images = await db.getAllAsync<EventImage>(
    'SELECT id, uri, position FROM event_images WHERE event_id = ? ORDER BY position',
    id,
  );
  const characters = await db.getAllAsync<{ id: string; name: string; tone: string; portrait_uri: string | null }>(
    `SELECT c.id, c.name, c.tone, c.portrait_uri FROM characters c
     JOIN event_characters ec ON ec.character_id = c.id WHERE ec.event_id = ? ORDER BY c.name COLLATE NOCASE`,
    id,
  );
  return {
    ...mapEvent(r),
    images,
    characters: characters.map((c) => ({ id: c.id, name: c.name, tone: c.tone, portraitUri: c.portrait_uri })),
  };
}

async function writeLinks(db: SQLiteDatabase, eventId: string, input: EventInput) {
  if (input.characterIds) {
    await db.runAsync('DELETE FROM event_characters WHERE event_id = ?', eventId);
    for (const cid of new Set(input.characterIds)) {
      await db.runAsync('INSERT INTO event_characters (event_id, character_id) VALUES (?, ?)', eventId, cid);
    }
  }
  if (input.imageUris) {
    const old = await db.getAllAsync<{ uri: string }>('SELECT uri FROM event_images WHERE event_id = ?', eventId);
    await db.runAsync('DELETE FROM event_images WHERE event_id = ?', eventId);
    const t = now();
    for (const [i, uri] of input.imageUris.entries()) {
      await db.runAsync(
        'INSERT INTO event_images (id, event_id, uri, position, created_at) VALUES (?, ?, ?, ?, ?)',
        newId(), eventId, uri, i, t,
      );
    }
    const kept = new Set(input.imageUris);
    return old.map((o) => o.uri).filter((u) => !kept.has(u));
  }
  return [];
}

/**
 * Creates an event. `placement` positions an undated event between two
 * neighbours (from "insert here"); dated events are always ordered by year.
 */
export async function createEvent(
  db: SQLiteDatabase,
  universeId: string,
  input: EventInput,
  placement?: Ordered | null,
): Promise<string> {
  const id = newId();
  const t = now();
  const date = normaliseDate(input.date);
  const sortKey = sortKeyForDate(date, placement?.sortKey ?? null);
  const tiebreak = placement?.tiebreak ?? t;
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO events (id, universe_id, title, summary, notes, category, precision, year, end_year, date_label,
        sort_key, tiebreak, location, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id, universeId, input.title.trim(), clean(input.summary), clean(input.notes), input.category,
      date.precision, date.year, date.endYear, date.label, sortKey, tiebreak, clean(input.location), t, t,
    );
    await writeLinks(db, id, input);
    await db.runAsync('UPDATE universes SET updated_at = ? WHERE id = ?', t, universeId);
  });
  notify('events', 'event_images', 'event_characters', 'universes');
  return id;
}

export async function updateEvent(db: SQLiteDatabase, id: string, input: EventInput): Promise<void> {
  const existing = await db.getFirstAsync<{ sort_key: number | null; universe_id: string }>(
    'SELECT sort_key, universe_id FROM events WHERE id = ?',
    id,
  );
  if (!existing) throw new Error('Este acontecimento não existe mais.');
  const t = now();
  const date = normaliseDate(input.date);
  // An undated event keeps its place in the line instead of falling into the drawer.
  const sortKey = sortKeyForDate(date, existing.sort_key);
  let removed: string[] = [];
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE events SET title = ?, summary = ?, notes = ?, category = ?, precision = ?, year = ?, end_year = ?,
        date_label = ?, sort_key = ?, location = ?, updated_at = ? WHERE id = ?`,
      input.title.trim(), clean(input.summary), clean(input.notes), input.category, date.precision, date.year,
      date.endYear, date.label, sortKey, clean(input.location), t, id,
    );
    removed = await writeLinks(db, id, input);
    await db.runAsync('UPDATE universes SET updated_at = ? WHERE id = ?', t, existing.universe_id);
  });
  deleteStoredImages(removed);
  notify('events', 'event_images', 'event_characters', 'universes');
}

/** Moves an event back to the "Sem data" drawer (removes its date and position). */
export async function unplaceEvent(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync(
    "UPDATE events SET precision = 'none', year = NULL, end_year = NULL, sort_key = NULL, updated_at = ? WHERE id = ?",
    now(), id,
  );
  notify('events');
}

export async function deleteEvent(db: SQLiteDatabase, id: string): Promise<void> {
  const images = await db.getAllAsync<{ uri: string }>('SELECT uri FROM event_images WHERE event_id = ?', id);
  await db.runAsync('DELETE FROM events WHERE id = ?', id);
  deleteStoredImages(images.map((i) => i.uri));
  notify('events', 'event_images', 'event_characters', 'universes');
}

// ---------------------------------------------------------------- hooks

export function useTimeline(universeId: string | undefined) {
  return useLiveQuery(
    async (db) => {
      if (!universeId) return { events: [] as TimelineEventListItem[], eras: [] as Era[] };
      const [events, eras] = await Promise.all([listEvents(db, universeId), listEras(db, universeId)]);
      return { events, eras };
    },
    universeId ?? '',
    ['events', 'eras', 'event_images', 'event_characters'],
  );
}

export function useEvent(id: string | undefined) {
  return useLiveQuery(
    (db) => (id ? getEvent(db, id) : Promise.resolve(null)),
    id ?? '',
    ['events', 'event_images', 'event_characters', 'characters'],
  );
}
