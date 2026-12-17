import { router } from 'expo-router';

import type { NotebookKind } from '@/db/notebooks';

/** Typed-ish navigation helpers so screens never assemble paths by hand. */
export const go = {
  library: () => router.dismissTo('/'),
  universe: (uid: string) => router.push({ pathname: '/u/[uid]', params: { uid } }),
  newUniverse: () => router.push('/universe-form'),
  editUniverse: (id: string) => router.push({ pathname: '/universe-form', params: { id } }),
  switcher: (current: string) => router.push({ pathname: '/switcher', params: { current } }),
  event: (uid: string, eid: string) => router.push({ pathname: '/u/[uid]/event/[eid]', params: { uid, eid } }),
  newEvent: (uid: string, opts: { after?: string; before?: string; year?: number; idea?: string } = {}) =>
    router.push({
      pathname: '/u/[uid]/event-form',
      params: {
        uid,
        ...(opts.after ? { after: opts.after } : {}),
        ...(opts.before ? { before: opts.before } : {}),
        ...(opts.year != null ? { year: String(opts.year) } : {}),
        ...(opts.idea ? { idea: opts.idea } : {}),
      },
    }),
  editEvent: (uid: string, eid: string) => router.push({ pathname: '/u/[uid]/event-form', params: { uid, eid } }),
  category: (uid: string, kind: NotebookKind, cid: string | null) =>
    router.push({ pathname: '/u/[uid]/category/[cid]', params: { uid, cid: cid ?? 'none', kind } }),
  categoryForm: (uid: string, kind: NotebookKind, cid?: string) =>
    router.push({ pathname: '/u/[uid]/category-form', params: cid ? { uid, kind, cid } : { uid, kind } }),
  entry: (uid: string, id: string) => router.push({ pathname: '/u/[uid]/entry/[id]', params: { uid, id } }),
  entryForm: (uid: string, kind: NotebookKind, opts: { id?: string; cid?: string | null; idea?: string } = {}) =>
    router.push({
      pathname: '/u/[uid]/entry-form',
      params: {
        uid,
        kind,
        ...(opts.id ? { id: opts.id } : {}),
        ...(opts.cid ? { cid: opts.cid } : {}),
        ...(opts.idea ? { idea: opts.idea } : {}),
      },
    }),
  character: (uid: string, id: string) => router.push({ pathname: '/u/[uid]/character/[id]', params: { uid, id } }),
  characterForm: (uid: string, id?: string, opts: { idea?: string } = {}) =>
    router.push({
      pathname: '/u/[uid]/character-form',
      params: { uid, ...(id ? { id } : {}), ...(opts.idea ? { idea: opts.idea } : {}) },
    }),
  idea: (uid: string, id: string) => router.push({ pathname: '/u/[uid]/idea/[id]', params: { uid, id } }),
  era: (uid: string, eid?: string) =>
    router.push({ pathname: '/u/[uid]/era-form', params: eid ? { uid, eid } : { uid } }),
};
