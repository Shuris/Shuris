import type { SQLiteDatabase } from 'expo-sqlite';

import type { DatePrecision } from '@/features/timeline/chronology';
import { clean, newId, now } from '@/lib/id';
import { deleteStoredImages } from '@/lib/images';
import { toneKeys, type Tone } from '@/ui/theme';
import { notify, useLiveQuery } from './live';

export interface CharacterRef {
  id: string;
  name: string;
  tone: Tone;
  portraitUri: string | null;
}

export interface CharacterListItem extends CharacterRef {
  age: string | null;
  origin: string | null;
  eventCount: number;
  updatedAt: number;
}

export interface Character extends CharacterRef {
  age: string | null;
  origin: string | null;
  story: string | null;
  personality: string | null;
  goals: string | null;
  notes: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface CharacterRelation {
  id: string;
  other: CharacterRef;
  label: string | null;
  /** true when stored on the other character (shown from this one's side). */
  inverse: boolean;
}

export interface CharacterAppearance {
  id: string;
  title: string;
  category: string;
  precision: DatePrecision;
  year: number | null;
  endYear: number | null;
  label: string | null;
}

export interface CharacterDetail extends Character {
  relations: CharacterRelation[];
  appearances: CharacterAppearance[];
}

export interface RelationInput {
  otherId: string;
  label: string | null;
}

export interface CharacterInput {
  name: string;
  tone: Tone;
  portraitUri?: string | null;
  age?: string | null;
  origin?: string | null;
  story?: string | null;
  personality?: string | null;
  goals?: string | null;
  notes?: string | null;
  /** Relations owned by this character (from = this). Replaces existing ones when given. */
  relations?: RelationInput[];
}

type Row = {
  id: string;
  name: string;
  tone: string;
  portrait_uri: string | null;
  age: string | null;
  origin: string | null;
  story: string | null;
  personality: string | null;
  goals: string | null;
  notes: string | null;
  created_at: number;
  updated_at: number;
};

const ref = (r: { id: string; name: string; tone: string; portrait_uri: string | null }): CharacterRef => ({
  id: r.id,
  name: r.name,
  tone: r.tone as Tone,
  portraitUri: r.portrait_uri,
});

export function randomTone(): Tone {
  const palette = toneKeys.filter((k) => k !== 'stone');
  return palette[Math.floor(Math.random() * palette.length)];
}

export async function listCharacterRefs(db: SQLiteDatabase, universeId: string): Promise<CharacterRef[]> {
  const rows = await db.getAllAsync<Row>(
    'SELECT id, name, tone, portrait_uri FROM characters WHERE universe_id = ? ORDER BY name COLLATE NOCASE',
    universeId,
  );
  return rows.map(ref);
}

export async function listCharacters(db: SQLiteDatabase, universeId: string, search = ''): Promise<CharacterListItem[]> {
  const term = search.trim();
  const like = `%${term.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const rows = await db.getAllAsync<Row & { event_count: number }>(
    `SELECT c.*, (SELECT COUNT(*) FROM event_characters ec WHERE ec.character_id = c.id) AS event_count
     FROM characters c WHERE c.universe_id = ?
     ${term ? "AND (c.name LIKE ? ESCAPE '\\' OR c.origin LIKE ? ESCAPE '\\' OR c.story LIKE ? ESCAPE '\\')" : ''}
     ORDER BY c.name COLLATE NOCASE`,
    term ? [universeId, like, like, like] : [universeId],
  );
  return rows.map((r) => ({ ...ref(r), age: r.age, origin: r.origin, eventCount: r.event_count, updatedAt: r.updated_at }));
}

export async function getCharacter(db: SQLiteDatabase, id: string): Promise<CharacterDetail | null> {
  const r = await db.getFirstAsync<Row>('SELECT * FROM characters WHERE id = ?', id);
  if (!r) return null;
  const rel = await db.getAllAsync<{
    id: string;
    label: string | null;
    inverse: number;
    oid: string;
    name: string;
    tone: string;
    portrait_uri: string | null;
  }>(
    `SELECT r.id, r.label, 0 AS inverse, c.id AS oid, c.name, c.tone, c.portrait_uri
       FROM character_relations r JOIN characters c ON c.id = r.to_id WHERE r.from_id = ?
     UNION ALL
     SELECT r.id, r.label, 1 AS inverse, c.id AS oid, c.name, c.tone, c.portrait_uri
       FROM character_relations r JOIN characters c ON c.id = r.from_id WHERE r.to_id = ?
     ORDER BY name COLLATE NOCASE`,
    id, id,
  );
  const appearances = await db.getAllAsync<{
    id: string;
    title: string;
    category: string;
    precision: string;
    year: number | null;
    end_year: number | null;
    date_label: string | null;
  }>(
    `SELECT e.id, e.title, e.category, e.precision, e.year, e.end_year, e.date_label
     FROM events e JOIN event_characters ec ON ec.event_id = e.id
     WHERE ec.character_id = ? ORDER BY (e.sort_key IS NULL), e.sort_key, e.tiebreak`,
    id,
  );
  return {
    ...ref(r),
    age: r.age,
    origin: r.origin,
    story: r.story,
    personality: r.personality,
    goals: r.goals,
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    relations: rel.map((x) => ({
      id: x.id,
      label: x.label,
      inverse: !!x.inverse,
      other: ref({ id: x.oid, name: x.name, tone: x.tone, portrait_uri: x.portrait_uri }),
    })),
    appearances: appearances.map((a) => ({
      id: a.id,
      title: a.title,
      category: a.category,
      precision: a.precision as DatePrecision,
      year: a.year,
      endYear: a.end_year,
      label: a.date_label,
    })),
  };
}

/** Relations stored on this character (the editable ones in its form). */
export async function getOwnRelations(db: SQLiteDatabase, id: string): Promise<RelationInput[]> {
  const rows = await db.getAllAsync<{ to_id: string; label: string | null }>(
    'SELECT to_id, label FROM character_relations WHERE from_id = ? ORDER BY created_at',
    id,
  );
  return rows.map((r) => ({ otherId: r.to_id, label: r.label }));
}

export async function saveCharacter(
  db: SQLiteDatabase,
  universeId: string,
  input: CharacterInput,
  id?: string,
): Promise<string> {
  const t = now();
  let oldPortrait: string | null = null;
  const charId = id ?? newId();
  await db.withTransactionAsync(async () => {
    if (id) {
      const prev = await db.getFirstAsync<{ portrait_uri: string | null }>('SELECT portrait_uri FROM characters WHERE id = ?', id);
      oldPortrait = prev?.portrait_uri ?? null;
      await db.runAsync(
        `UPDATE characters SET name = ?, tone = ?, portrait_uri = ?, age = ?, origin = ?, story = ?, personality = ?,
          goals = ?, notes = ?, updated_at = ? WHERE id = ?`,
        input.name.trim(), input.tone, input.portraitUri ?? null, clean(input.age), clean(input.origin), clean(input.story),
        clean(input.personality), clean(input.goals), clean(input.notes), t, id,
      );
    } else {
      await db.runAsync(
        `INSERT INTO characters (id, universe_id, name, tone, portrait_uri, age, origin, story, personality, goals, notes,
          created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        charId, universeId, input.name.trim(), input.tone, input.portraitUri ?? null, clean(input.age), clean(input.origin),
        clean(input.story), clean(input.personality), clean(input.goals), clean(input.notes), t, t,
      );
    }
    if (input.relations) {
      await db.runAsync('DELETE FROM character_relations WHERE from_id = ?', charId);
      const seen = new Set<string>();
      for (const rel of input.relations) {
        if (rel.otherId === charId || seen.has(rel.otherId)) continue;
        seen.add(rel.otherId);
        await db.runAsync(
          'INSERT INTO character_relations (id, universe_id, from_id, to_id, label, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          newId(), universeId, charId, rel.otherId, clean(rel.label), t,
        );
      }
    }
    await db.runAsync('UPDATE universes SET updated_at = ? WHERE id = ?', t, universeId);
  });
  if (oldPortrait && oldPortrait !== (input.portraitUri ?? null)) deleteStoredImages([oldPortrait]);
  notify('characters', 'character_relations', 'universes');
  return charId;
}

/** Quick creation with just a name (from the event form). Details come later. */
export async function quickCreateCharacter(db: SQLiteDatabase, universeId: string, name: string): Promise<CharacterRef> {
  const tone = randomTone();
  const id = await saveCharacter(db, universeId, { name, tone });
  return { id, name: name.trim(), tone, portraitUri: null };
}

export async function deleteCharacter(db: SQLiteDatabase, id: string): Promise<void> {
  const r = await db.getFirstAsync<{ portrait_uri: string | null }>('SELECT portrait_uri FROM characters WHERE id = ?', id);
  await db.runAsync('DELETE FROM characters WHERE id = ?', id);
  deleteStoredImages([r?.portrait_uri]);
  notify('characters', 'character_relations', 'event_characters', 'events');
}

// ---------------------------------------------------------------- hooks

export function useCharacterRefs(universeId: string | undefined) {
  return useLiveQuery(
    (db) => (universeId ? listCharacterRefs(db, universeId) : Promise.resolve([])),
    universeId ?? '',
    ['characters'],
  );
}

export function useCharacters(universeId: string, search: string) {
  return useLiveQuery((db) => listCharacters(db, universeId, search), `${universeId}|${search}`, [
    'characters',
    'event_characters',
  ]);
}

export function useCharacter(id: string | undefined) {
  return useLiveQuery((db) => (id ? getCharacter(db, id) : Promise.resolve(null)), id ?? '', [
    'characters',
    'character_relations',
    'event_characters',
    'events',
  ]);
}
