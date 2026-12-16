import type { CategoryInput, NotebookKind } from '@/db/notebooks';
import type { IconName } from '@/features/timeline/categories';
import type { Tone } from '@/ui/theme';

export interface NotebookConfig {
  kind: NotebookKind;
  title: string;
  /** Singular noun for one entry ("artigo", "regra"). */
  entry: string;
  entryPlural: string;
  newEntry: string;
  icon: IconName;
  tone: Tone;
  emptyTitle: string;
  emptyMessage: string;
  bodyPlaceholder: string;
  suggestions: (CategoryInput & { icon: IconName })[];
}

export const NOTEBOOKS: Record<NotebookKind, NotebookConfig> = {
  codex: {
    kind: 'codex',
    title: 'Enciclopédia',
    entry: 'artigo',
    entryPlural: 'artigos',
    newEntry: 'Novo artigo',
    icon: 'book-open-page-variant-outline',
    tone: 'sky',
    emptyTitle: 'Como este mundo funciona?',
    emptyMessage: 'Organize lugares, povos, crenças e mistérios em categorias suas.',
    bodyPlaceholder: 'Escreva livremente. Parágrafos, listas, rascunhos — tudo vale.',
    suggestions: [
      { name: 'Geografia', icon: 'map-outline', tone: 'mint' },
      { name: 'Reinos e nações', icon: 'castle', tone: 'sun' },
      { name: 'Religiões', icon: 'candle', tone: 'butter' },
      { name: 'Raças e espécies', icon: 'account-group-outline', tone: 'lilac' },
      { name: 'Criaturas', icon: 'paw', tone: 'peach' },
      { name: 'Organizações', icon: 'shield-outline', tone: 'sky' },
      { name: 'História geral', icon: 'script-text-outline', tone: 'stone' },
      { name: 'Cultura e costumes', icon: 'feather', tone: 'lime' },
      { name: 'Magia e sobrenatural', icon: 'auto-fix', tone: 'lavender' },
      { name: 'Tecnologia', icon: 'cog-outline', tone: 'coral' },
    ],
  },
  system: {
    kind: 'system',
    title: 'Sistema de RPG',
    entry: 'regra',
    entryPlural: 'regras',
    newEntry: 'Nova regra',
    icon: 'dice-d20-outline',
    tone: 'peach',
    emptyTitle: 'As regras da sua mesa.',
    emptyMessage: 'Documente atributos, classes, magias e combate do seu próprio sistema.',
    bodyPlaceholder: 'Descreva a regra, exemplos e exceções.',
    suggestions: [
      { name: 'Atributos', icon: 'chart-bar', tone: 'sky' },
      { name: 'Classes', icon: 'sword', tone: 'coral' },
      { name: 'Habilidades', icon: 'lightning-bolt-outline', tone: 'sun' },
      { name: 'Magias', icon: 'auto-fix', tone: 'lavender' },
      { name: 'Combate', icon: 'sword-cross', tone: 'peach' },
      { name: 'Progressão', icon: 'stairs-up', tone: 'lime' },
      { name: 'Equipamentos', icon: 'bag-personal-outline', tone: 'butter' },
      { name: 'Regras gerais', icon: 'book-outline', tone: 'stone' },
    ],
  },
};

/** Icons offered when creating a custom category. */
export const CATEGORY_ICONS: IconName[] = [
  'map-outline', 'castle', 'candle', 'account-group-outline', 'paw', 'shield-outline', 'script-text-outline',
  'feather', 'auto-fix', 'cog-outline', 'chart-bar', 'sword', 'lightning-bolt-outline', 'sword-cross',
  'stairs-up', 'bag-personal-outline', 'book-outline', 'crown-outline', 'skull-outline', 'leaf', 'water-outline',
  'fire', 'moon-waning-crescent', 'star-four-points-outline', 'eye-outline', 'flask-outline', 'ship-wheel',
  'rocket-launch-outline', 'bank-outline', 'music-note-outline', 'diamond-stone', 'key-variant',
];

export function isNotebookKind(v: unknown): v is NotebookKind {
  return v === 'codex' || v === 'system';
}
