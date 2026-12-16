import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

import type { Tone } from '@/ui/theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface EventCategory {
  key: string;
  label: string;
  tone: Tone;
  icon: IconName;
}

/** Visual categories for timeline events. Keys are stored in the database. */
export const EVENT_CATEGORIES: EventCategory[] = [
  { key: 'founding', label: 'Fundação', tone: 'lime', icon: 'castle' },
  { key: 'war', label: 'Guerra', tone: 'coral', icon: 'sword-cross' },
  { key: 'politics', label: 'Política', tone: 'sun', icon: 'crown-outline' },
  { key: 'discovery', label: 'Descoberta', tone: 'sky', icon: 'compass-outline' },
  { key: 'magic', label: 'Magia', tone: 'lavender', icon: 'auto-fix' },
  { key: 'faith', label: 'Fé', tone: 'butter', icon: 'candle' },
  { key: 'catastrophe', label: 'Catástrofe', tone: 'peach', icon: 'fire' },
  { key: 'person', label: 'Personagem', tone: 'lilac', icon: 'account-outline' },
  { key: 'culture', label: 'Cultura', tone: 'mint', icon: 'feather' },
  { key: 'other', label: 'Outro', tone: 'stone', icon: 'circle-small' },
];

const byKey = new Map(EVENT_CATEGORIES.map((c) => [c.key, c]));

export function categoryFor(key: string | null | undefined): EventCategory {
  return (key && byKey.get(key)) || byKey.get('other')!;
}
