import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

/**
 * Tiny reactive layer: repositories call `notify()` after writes; hooks built
 * with `useLiveQuery` re-run when one of the tables they read changes.
 */
export type Table =
  | 'universes'
  | 'eras'
  | 'events'
  | 'event_images'
  | 'characters'
  | 'event_characters'
  | 'character_relations'
  | 'notebook_categories'
  | 'notebook_entries'
  | 'ideas'
  | 'settings';

type Listener = (tables: ReadonlySet<Table>) => void;
const listeners = new Set<Listener>();

export function notify(...tables: Table[]) {
  const set = new Set(tables);
  listeners.forEach((l) => l(set));
}

export interface LiveResult<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
  reload: () => void;
}

/**
 * Runs `query` and re-runs it when `key` changes or when one of `tables` is
 * written to. `key` identifies the query's inputs (e.g. the universe id).
 */
export function useLiveQuery<T>(
  query: (db: SQLiteDatabase) => Promise<T>,
  key: string,
  tables: readonly Table[],
): LiveResult<T> {
  const db = useSQLiteContext();
  const [state, setState] = useState<{ data: T | undefined; error: Error | null; loading: boolean }>({
    data: undefined,
    error: null,
    loading: true,
  });
  const [version, setVersion] = useState(0);
  const tablesKey = tables.join('|');

  useEffect(() => {
    const watched = tablesKey.split('|');
    const listener: Listener = (changed) => {
      if (watched.some((t) => changed.has(t as Table))) setVersion((v) => v + 1);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [tablesKey]);

  useEffect(() => {
    let alive = true;
    query(db)
      .then((data) => {
        if (alive) setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (alive)
          setState((s) => ({ ...s, error: error instanceof Error ? error : new Error(String(error)), loading: false }));
      });
    return () => {
      alive = false;
    };
    // `query` is recreated each render; `key` captures its inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}
