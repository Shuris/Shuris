import type { ReactNode } from 'react';

import { go } from '@/lib/routes';
import { IconButton } from '@/ui/Button';
import { Masthead } from '@/ui/Masthead';
import { useCurrentUniverse } from './context';

/** Masthead used by every universe tab: universe name opens the switcher. */
export function UniverseMasthead({ left, right, children }: { left?: ReactNode; right?: ReactNode; children?: ReactNode }) {
  const { id, universe } = useCurrentUniverse();
  return (
    <Masthead
      title={universe?.name ?? ' '}
      onTitlePress={() => go.switcher(id)}
      left={left}
      right={right ?? <IconButton icon="repeat" label="Trocar de universo" onPress={() => go.switcher(id)} size={36} />}
    >
      {children}
    </Masthead>
  );
}
