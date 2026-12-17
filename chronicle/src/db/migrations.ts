import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Versioned schema. Each entry upgrades from version (index) to (index + 1).
 * Never edit a shipped migration — append a new one.
 */
const MIGRATIONS: string[] = [
  // v1 — universes, timeline (eras, events, images), characters (linked to events), settings
  `
  CREATE TABLE universes (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    genre TEXT,
    calendar TEXT,
    tone TEXT NOT NULL DEFAULT 'lime',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    opened_at INTEGER
  );

  CREATE TABLE eras (
    id TEXT PRIMARY KEY NOT NULL,
    universe_id TEXT NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    start_year INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX eras_universe ON eras(universe_id, start_year);

  CREATE TABLE events (
    id TEXT PRIMARY KEY NOT NULL,
    universe_id TEXT NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    summary TEXT,
    notes TEXT,
    category TEXT NOT NULL DEFAULT 'other',
    precision TEXT NOT NULL DEFAULT 'none',
    year INTEGER,
    end_year INTEGER,
    date_label TEXT,
    sort_key REAL,
    tiebreak REAL NOT NULL,
    location TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX events_order ON events(universe_id, sort_key, tiebreak);

  CREATE TABLE event_images (
    id TEXT PRIMARY KEY NOT NULL,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    uri TEXT NOT NULL,
    position INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX event_images_event ON event_images(event_id, position);

  CREATE TABLE characters (
    id TEXT PRIMARY KEY NOT NULL,
    universe_id TEXT NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    portrait_uri TEXT,
    age TEXT,
    origin TEXT,
    story TEXT,
    personality TEXT,
    goals TEXT,
    notes TEXT,
    tone TEXT NOT NULL DEFAULT 'stone',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX characters_universe ON characters(universe_id, name);

  CREATE TABLE event_characters (
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    PRIMARY KEY (event_id, character_id)
  );
  CREATE INDEX event_characters_character ON event_characters(character_id);

  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT
  );
  `,

  // v2 — notebooks (Enciclopédia / Sistema: categories + entries) and character relations
  `
  CREATE TABLE notebook_categories (
    id TEXT PRIMARY KEY NOT NULL,
    universe_id TEXT NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    tone TEXT NOT NULL,
    position REAL NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX notebook_categories_universe ON notebook_categories(universe_id, kind, position);

  CREATE TABLE notebook_entries (
    id TEXT PRIMARY KEY NOT NULL,
    universe_id TEXT NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    category_id TEXT REFERENCES notebook_categories(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    body TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX notebook_entries_universe ON notebook_entries(universe_id, kind, updated_at);
  CREATE INDEX notebook_entries_category ON notebook_entries(category_id, title);

  CREATE TABLE character_relations (
    id TEXT PRIMARY KEY NOT NULL,
    universe_id TEXT NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    from_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    to_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    label TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX character_relations_from ON character_relations(from_id);
  CREATE INDEX character_relations_to ON character_relations(to_id);
  `,

  // v3 — idea inbox
  `
  CREATE TABLE ideas (
    id TEXT PRIMARY KEY NOT NULL,
    universe_id TEXT NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    converted_kind TEXT,
    converted_id TEXT,
    converted_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX ideas_universe ON ideas(universe_id, converted_at, pinned, created_at);
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export async function migrate(db: SQLiteDatabase): Promise<void> {
  // Connection settings must be applied outside the migration transaction.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (!row) throw new Error('Não foi possível ler a versão do banco de dados.');
  const current = row.user_version;
  if (current > SCHEMA_VERSION) {
    throw new Error('Os dados foram criados por uma versão mais nova do Chronicle.');
  }
  if (current === SCHEMA_VERSION) return;

  await db.withTransactionAsync(async () => {
    for (let v = current; v < SCHEMA_VERSION; v++) {
      await db.execAsync(MIGRATIONS[v]);
    }
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}
