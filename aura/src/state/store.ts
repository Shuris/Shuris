import * as Crypto from 'expo-crypto';
import { useMemo, useSyncExternalStore } from 'react';
import { syncCardRecurrencesOps } from '@/data/actions';
import { Database, insert, setSettings, type Op } from '@/data/db';
import { expoDriver } from '@/data/expoDriver';
import { demoData, freshData } from '@/data/seed';
import { computeAvailable } from '@/domain/available';
import { todayLocal, type ISODate } from '@/domain/dates';
import { plannedReminders } from '@/domain/reminders';
import { emptyData, type Data, type Settings } from '@/domain/types';
import { syncReminders } from '@/platform/notify';

export interface AppState { ready: boolean; error: string | null; demo: boolean; data: Data; today: ISODate; locked: boolean }
let state: AppState = { ready: false, error: null, demo: false, data: emptyData(), today: todayLocal(), locked: false };
const listeners = new Set<() => void>();
const set = (p: Partial<AppState>) => { state = { ...state, ...p }; listeners.forEach((l) => l()); };
let db: Database | null = null;

export const newId = () => Crypto.randomUUID();
export const getState = () => state;
export function useApp(): AppState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => state);
}
export const useAvailable = () => { const { data, today } = useApp(); return useMemo(() => computeAvailable(data, today), [data, today]); };

let reminderTimer: ReturnType<typeof setTimeout> | undefined;
function scheduleReminders() {
  clearTimeout(reminderTimer);
  // A demonstração nunca agenda avisos.
  reminderTimer = setTimeout(() => { syncReminders(state.demo ? [] : plannedReminders(state.data, state.today)).catch(() => undefined); }, 1500);
}
async function reload(extra: Partial<AppState> = {}) {
  let data = await db!.load();
  const today = todayLocal();
  const ops = syncCardRecurrencesOps(data, today, newId);
  if (ops.length) { await db!.commit(ops); data = await db!.load(); }
  set({ data, today, ...extra });
  scheduleReminders();
}
async function open(demo: boolean, extra: Partial<AppState> = {}) {
  const next = new Database(await expoDriver(demo ? 'aura-demo.db' : 'aura.db'));
  await next.init();
  const loaded = await next.load();
  if (demo) await next.replaceAll(demoData(todayLocal(), newId));
  else if (!loaded.envelopes.length && !loaded.categories.length && !loaded.settings.onboardingDone) await next.replaceAll(freshData());
  await db?.close().catch(() => undefined);
  db = next;
  await reload({ demo, ready: true, error: null, ...extra });
}
/** O app sempre abre nos dados pessoais; a demonstração vive em outro arquivo e é recriada a cada entrada. */
export async function boot() {
  try {
    await open(false);
    if (state.data.settings.lockEnabled) set({ locked: true });
  } catch (e) { set({ error: e instanceof Error ? e.message : String(e) }); }
}
export const enterDemo = () => open(true);
export const leaveDemo = () => open(false, { locked: false });
export const setLocked = (locked: boolean) => set({ locked });

/** Única porta de escrita: transação no banco e só então a tela muda. */
export async function commit(ops: Op[]): Promise<void> {
  await db!.commit(ops);
  await reload();
}
export const patchSettings = (p: Partial<Settings>) => commit([setSettings(p)]);
export async function restore(data: Data) {
  // Bloqueio é deste aparelho e não vem do backup.
  const { lockEnabled, biometrics } = state.data.settings;
  await db!.replaceAll({ ...data, settings: { ...data.settings, lockEnabled, biometrics } });
  await reload();
}
export async function wipe() { await db!.replaceAll(freshData()); await reload(); }
/** Virada do dia: recalcula tudo quando a data local muda. */
export async function refreshDay() { if (state.ready && todayLocal() !== state.today) await reload(); }
export { insert };
