import { PHASES } from '../data/phases';
import type { PhaseId } from '../data/types';
import { getCycleInfo } from '../engine/cycle';
import { renderItem } from '../engine/personalize';
import { getItem } from '../data/library';
import { memoryItems } from '../engine/recommend';
import type { AppData } from '../store';
import { formatLong, formatWeekday } from '../utils/date';

/** Tudo o que o widget da tela inicial mostra, já em texto. Sem dependências nativas. */
export interface WidgetSnapshot {
  ready: boolean;
  dateLabel: string;
  /** "Dia 12 · Fase folicular" ou null quando a fase está oculta/indisponível. */
  phaseId: PhaseId | null;
  phaseLabel: string | null;
  phaseLine: string;
  surpriseTitle: string | null;
  surpriseId: string | null;
}

export function buildSnapshot(s: AppData, today: string): WidgetSnapshot {
  const dateLabel = `${formatWeekday(today)} · ${formatLong(today)}`;
  if (!s.settings.onboarded) {
    return {
      ready: false, dateLabel, phaseId: null, phaseLabel: null,
      phaseLine: 'Toque para começar', surpriseTitle: null, surpriseId: null,
    };
  }

  const profile = s.profile;
  const info = getCycleInfo(s.periods, today, profile);
  const canShow = profile.cycleConsent && info.hasData && !info.stale && s.settings.widgetPhase !== false;
  const phaseId = canShow ? info.phase : null;
  const phaseLabel = phaseId ? `Dia ${info.cycleDay} · Fase ${PHASES[phaseId].name.toLowerCase()}` : null;
  const name = profile.nickname || profile.name || 'ela';
  const phaseLine = phaseId ? PHASES[phaseId].tagline : `Um novo jeito de cuidar ${name === 'ela' ? 'dela' : `de ${name}`}.`;

  const pick = s.daily[today]?.surpresa;
  const item = !pick
    ? undefined
    : pick.id.startsWith('mem:')
      ? memoryItems(s.memories.map((m) => ({ ...m, done: false }))).find((i) => i.id === pick.id)
      : getItem(pick.id);
  const surpriseTitle = item ? renderItem(item, profile, `${today}:${item.id}`).item.title : null;

  return { ready: true, dateLabel, phaseId, phaseLabel, phaseLine, surpriseTitle, surpriseId: item?.id ?? null };
}
