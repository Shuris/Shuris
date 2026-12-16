import { router } from 'expo-router';

/** Typed-ish navigation helpers so screens never assemble paths by hand. */
export const go = {
  library: () => router.dismissTo('/'),
  universe: (uid: string) => router.push({ pathname: '/u/[uid]', params: { uid } }),
  newUniverse: () => router.push('/universe-form'),
  editUniverse: (id: string) => router.push({ pathname: '/universe-form', params: { id } }),
  switcher: (current: string) => router.push({ pathname: '/switcher', params: { current } }),
  event: (uid: string, eid: string) => router.push({ pathname: '/u/[uid]/event/[eid]', params: { uid, eid } }),
  newEvent: (uid: string, opts: { after?: string; before?: string; year?: number } = {}) =>
    router.push({
      pathname: '/u/[uid]/event-form',
      params: {
        uid,
        ...(opts.after ? { after: opts.after } : {}),
        ...(opts.before ? { before: opts.before } : {}),
        ...(opts.year != null ? { year: String(opts.year) } : {}),
      },
    }),
  editEvent: (uid: string, eid: string) => router.push({ pathname: '/u/[uid]/event-form', params: { uid, eid } }),
  era: (uid: string, eid?: string) =>
    router.push({ pathname: '/u/[uid]/era-form', params: eid ? { uid, eid } : { uid } }),
};
