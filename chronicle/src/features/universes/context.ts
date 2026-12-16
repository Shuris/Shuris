import { createContext, useContext } from 'react';

import type { Universe } from '@/db/universes';

export interface UniverseContextValue {
  id: string;
  universe: Universe | null;
  loading: boolean;
}

export const UniverseContext = createContext<UniverseContextValue | null>(null);

/** Current universe (inside /u/[uid]). */
export function useCurrentUniverse(): UniverseContextValue {
  const ctx = useContext(UniverseContext);
  if (!ctx) throw new Error('useCurrentUniverse must be used inside a universe route');
  return ctx;
}
