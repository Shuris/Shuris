import type { SQLiteDatabase } from 'expo-sqlite';

import { toneKeys, type Tone } from '@/ui/theme';
import { newId, now } from '@/lib/id';
import { notify, useLiveQuery } from './live';

export interface CharacterRef {
  id: string;
  name: string;
  tone: Tone;
  portraitUri: string | null;
}

export async function listCharacterRefs(db: SQLiteDatabase, universeId: string): Promise<CharacterRef[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; tone: string; portrait_uri: string | null }>(
    'SELECT id, name, tone, portrait_uri FROM characters WHERE universe_id = ? ORDER BY name COLLATE NOCASE',
    universeId,
  );
  return rows.map((r) => ({ id: r.id, name: r.name, tone: r.tone as Tone, portraitUri: r.portrait_uri }));
}

/** Quick creation with just a name (from the event form). Details come later. */
export async function quickCreateCharacter(db: SQLiteDatabase, universeId: string, name: string): Promise<CharacterRef> {
  const id = newId();
  const t = now();
  const palette = toneKeys.filter((k) => k !== 'stone');
  const tone = palette[Math.floor(Math.random() * palette.length)];
  await db.runAsync(
    'INSERT INTO characters (id, universe_id, name, tone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    id, universeId, name.trim(), tone, t, t,
  );
  notify('characters');
  return { id, name: name.trim(), tone, portraitUri: null };
}

export function useCharacterRefs(universeId: string | undefined) {
  return useLiveQuery(
    (db) => (universeId ? listCharacterRefs(db, universeId) : Promise.resolve([])),
    universeId ?? '',
    ['characters'],
  );
}
