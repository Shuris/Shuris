import type { IconName } from '@/features/timeline/categories';
import { go } from '@/lib/routes';
import type { Tone } from '@/ui/theme';
import type { IdeaTarget } from './split';

export interface TargetConfig {
  key: IdeaTarget;
  /** "Acontecimento" */
  label: string;
  /** "Virou acontecimento" */
  became: string;
  icon: IconName;
  tone: Tone;
  /** Opens the creation form prefilled from the idea. */
  convert: (uid: string, ideaId: string) => void;
  /** Opens the element the idea became. */
  open: (uid: string, elementId: string) => void;
}

export const IDEA_TARGETS: TargetConfig[] = [
  {
    key: 'event',
    label: 'Acontecimento',
    became: 'Virou acontecimento',
    icon: 'timeline-text-outline',
    tone: 'lime',
    convert: (uid, idea) => go.newEvent(uid, { idea }),
    open: (uid, id) => go.event(uid, id),
  },
  {
    key: 'character',
    label: 'Personagem',
    became: 'Virou personagem',
    icon: 'account-outline',
    tone: 'lilac',
    convert: (uid, idea) => go.characterForm(uid, undefined, { idea }),
    open: (uid, id) => go.character(uid, id),
  },
  {
    key: 'codex',
    label: 'Artigo',
    became: 'Virou artigo da Enciclopédia',
    icon: 'book-open-page-variant-outline',
    tone: 'sky',
    convert: (uid, idea) => go.entryForm(uid, 'codex', { idea }),
    open: (uid, id) => go.entry(uid, id),
  },
  {
    key: 'system',
    label: 'Regra',
    became: 'Virou regra do Sistema',
    icon: 'dice-d20-outline',
    tone: 'peach',
    convert: (uid, idea) => go.entryForm(uid, 'system', { idea }),
    open: (uid, id) => go.entry(uid, id),
  },
];

export function targetFor(kind: IdeaTarget | null | undefined): TargetConfig | null {
  return IDEA_TARGETS.find((t) => t.key === kind) ?? null;
}
