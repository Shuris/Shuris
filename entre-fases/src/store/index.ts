import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DATES } from '../data/content/dates';
import { FOODS } from '../data/content/foods';
import { GESTURES } from '../data/content/gestures';
import { getItem } from '../data/library';
import type {
  DailyPick, DoneEntry, ImportantDate, Item, Kind, Memory, PeriodLog, PhaseId, Profile, Settings, ShownEntry, Slot,
} from '../data/types';
import { getCycleInfo } from '../engine/cycle';
import { chooseItem, memoryItems, RecContext } from '../engine/recommend';
import { addDays, todayKey, uid } from '../utils/date';

export const DEFAULT_PROFILE: Profile = {
  name: '',
  nickname: '',
  cycleConsent: false,
  cycleLength: 28,
  periodLength: 5,
  symptoms: [],
  diet: [],
  allergies: [],
  favoriteFoods: [],
  flowers: [],
  colors: [],
  books: [],
  movies: [],
  hobbies: [],
  interests: [],
  places: [],
  dateTypes: [],
  vibe: 'equilibrado',
  dislikes: [],
  notes: '',
};

export const DEFAULT_SETTINGS: Settings = {
  budget: 2,
  timeAvailable: 90,
  notifyDaily: false,
  notifyHour: 9,
  notifyDates: true,
  notifyPeriod: false,
  widgetPhase: true,
  onboarded: false,
};

export interface AppData {
  profile: Profile;
  settings: Settings;
  periods: PeriodLog[];
  importantDates: ImportantDate[];
  memories: Memory[];
  favorites: string[];
  future: string[];
  done: DoneEntry[];
  shown: ShownEntry[];
  daily: Record<string, Partial<Record<Slot, DailyPick>>>;
}

interface Actions {
  updateProfile: (patch: Partial<Profile>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  startPeriod: (date: string) => void;
  endPeriod: (date: string) => void;
  updatePeriod: (id: string, patch: Partial<PeriodLog>) => void;
  removePeriod: (id: string) => void;
  saveImportantDate: (d: Omit<ImportantDate, 'id'> & { id?: string }) => void;
  removeImportantDate: (id: string) => void;
  saveMemory: (m: Omit<Memory, 'id' | 'createdAt'> & { id?: string }) => void;
  removeMemory: (id: string) => void;
  toggleMemoryDone: (id: string) => void;
  toggleFavorite: (id: string) => void;
  toggleFuture: (id: string) => void;
  markDone: (item: { id: string; title: string; kind: Kind }, note?: string) => void;
  unmarkDone: (id: string, date: string) => void;
  ensureDaily: (today?: string) => void;
  reroll: (slot: Slot, today?: string) => void;
  importData: (data: Partial<AppData>) => void;
  resetAll: () => void;
}

export type Store = AppData & Actions & { hydrated: boolean };

const initialData: AppData = {
  profile: DEFAULT_PROFILE,
  settings: DEFAULT_SETTINGS,
  periods: [],
  importantDates: [],
  memories: [],
  favorites: [],
  future: [],
  done: [],
  shown: [],
  daily: {},
};

export const SLOTS: Slot[] = ['surpresa', 'date', 'comida'];

export function slotPool(slot: Slot, memories: Memory[]): Item[] {
  const dyn = memoryItems(memories);
  if (slot === 'surpresa') return [...GESTURES, ...dyn.filter((i) => i.kind === 'gesto')];
  if (slot === 'date') return [...DATES, ...dyn.filter((i) => i.kind === 'date')];
  return FOODS;
}

export function currentPhase(s: AppData, today: string): PhaseId | null {
  if (!s.profile.cycleConsent) return null;
  const info = getCycleInfo(s.periods, today, s.profile);
  return info.hasData && !info.stale ? info.phase : null;
}

function context(s: AppData, today: string): RecContext {
  return {
    today,
    phase: currentPhase(s, today),
    profile: s.profile,
    settings: s.settings,
    shown: s.shown,
    done: s.done,
    favorites: s.favorites,
  };
}

function trimDaily(daily: AppData['daily'], today: string) {
  const limit = addDays(today, -7);
  const out: AppData['daily'] = {};
  for (const [k, v] of Object.entries(daily)) if (k >= limit) out[k] = v;
  return out;
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...initialData,
      hydrated: false,

      updateProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      startPeriod: (date) =>
        set((s) => {
          if (s.periods.some((p) => p.start === date)) return {};
          // fecha um período aberto anterior, se houver
          const periods = s.periods.map((p) =>
            !p.end && p.start < date ? { ...p, end: minKey(addDays(date, -1), addDays(p.start, s.profile.periodLength - 1)) } : p,
          );
          return { periods: [...periods, { id: uid(), start: date }] };
        }),
      endPeriod: (date) =>
        set((s) => {
          const candidates = s.periods.filter((p) => p.start <= date).sort((a, b) => (a.start < b.start ? 1 : -1));
          const target = candidates[0];
          if (!target) return {};
          return { periods: s.periods.map((p) => (p.id === target.id ? { ...p, end: date } : p)) };
        }),
      updatePeriod: (id, patch) =>
        set((s) => ({ periods: s.periods.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      removePeriod: (id) => set((s) => ({ periods: s.periods.filter((p) => p.id !== id) })),

      saveImportantDate: (d) =>
        set((s) => {
          if (d.id) return { importantDates: s.importantDates.map((x) => (x.id === d.id ? { ...x, ...d, id: x.id } : x)) };
          return { importantDates: [...s.importantDates, { ...d, id: uid() }] };
        }),
      removeImportantDate: (id) => set((s) => ({ importantDates: s.importantDates.filter((d) => d.id !== id) })),

      saveMemory: (m) =>
        set((s) => {
          if (m.id) return { memories: s.memories.map((x) => (x.id === m.id ? { ...x, ...m, id: x.id } : x)) };
          return { memories: [{ ...m, id: uid(), createdAt: todayKey() }, ...s.memories] };
        }),
      removeMemory: (id) => set((s) => ({ memories: s.memories.filter((m) => m.id !== id) })),
      toggleMemoryDone: (id) =>
        set((s) => ({ memories: s.memories.map((m) => (m.id === id ? { ...m, done: !m.done } : m)) })),

      toggleFavorite: (id) =>
        set((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [id, ...s.favorites] })),
      toggleFuture: (id) =>
        set((s) => ({ future: s.future.includes(id) ? s.future.filter((f) => f !== id) : [id, ...s.future] })),

      markDone: (item, note) =>
        set((s) => {
          const today = todayKey();
          if (s.done.some((d) => d.id === item.id && d.date === today)) return {};
          const entry: DoneEntry = { id: item.id, date: today, title: item.title, kind: item.kind, note };
          // ideias dos Pequenos detalhes: marca a anotação como realizada
          const memId = item.id.startsWith('mem:') ? item.id.slice(4) : null;
          return {
            done: [...s.done, entry],
            future: s.future.filter((f) => f !== item.id),
            memories: memId ? s.memories.map((m) => (m.id === memId ? { ...m, done: true } : m)) : s.memories,
          };
        }),
      unmarkDone: (id, date) => set((s) => ({ done: s.done.filter((d) => !(d.id === id && d.date === date)) })),

      ensureDaily: (today = todayKey()) => {
        const s = get();
        const day = s.daily[today] ?? {};
        const missing = SLOTS.filter((slot) => !day[slot] || !isPickValid(day[slot] as DailyPick, slot, s.memories));
        if (!missing.length) return;
        const ctx = context(s, today);
        const newDay = { ...day };
        const shown: ShownEntry[] = [];
        for (const slot of missing) {
          const reroll = (day[slot]?.reroll ?? -1) + 1;
          const r = chooseItem(slotPool(slot, s.memories), ctx, slot, reroll);
          if (!r) continue;
          newDay[slot] = { id: r.item.id, reroll };
          shown.push({ id: r.item.id, date: today, slot, facts: r.facts, category: r.item.category });
        }
        set({ daily: trimDaily({ ...s.daily, [today]: newDay }, today), shown: [...s.shown, ...shown].slice(-500) });
      },

      reroll: (slot, today = todayKey()) => {
        const s = get();
        const day = s.daily[today] ?? {};
        const current = day[slot];
        const reroll = (current?.reroll ?? 0) + 1;
        const ctx = context(s, today);
        const r = chooseItem(slotPool(slot, s.memories), ctx, slot, reroll, current ? [current.id] : []);
        if (!r) return;
        set({
          daily: { ...s.daily, [today]: { ...day, [slot]: { id: r.item.id, reroll } } },
          shown: [...s.shown, { id: r.item.id, date: today, slot, facts: r.facts, category: r.item.category }].slice(-500),
        });
      },

      importData: (data) =>
        set(() => ({
          ...initialData,
          ...data,
          profile: { ...DEFAULT_PROFILE, ...(data.profile ?? {}) },
          settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}), onboarded: true },
        })),
      resetAll: () => set({ ...initialData }),
    }),
    {
      name: 'entre-fases',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => {
        const { hydrated: _h, ...rest } = s;
        const data: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(rest)) if (typeof v !== 'function') data[k] = v;
        return data as unknown as Store;
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppData>;
        return {
          ...current,
          ...p,
          profile: { ...DEFAULT_PROFILE, ...(p.profile ?? {}) },
          settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
        };
      },
      onRehydrateStorage: () => () => {
        useStore.setState({ hydrated: true });
      },
    },
  ),
);

function isPickValid(pick: DailyPick, slot: Slot, memories: Memory[]): boolean {
  if (!pick.id.startsWith('mem:')) return true;
  return slotPool(slot, memories).some((i) => i.id === pick.id);
}

function minKey(a: string, b: string) {
  return a < b ? a : b;
}

/** Resolve um id (biblioteca ou Pequenos detalhes) para o item. */
export function resolveItem(id: string, memories: Memory[]): Item | undefined {
  if (id.startsWith('mem:')) return memoryItems(memories.map((m) => ({ ...m, done: false }))).find((i) => i.id === id);
  return getItem(id);
}
