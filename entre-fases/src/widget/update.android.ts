import type { AppData } from '../store';

/** Redesenha o widget (se houver algum na tela inicial). Silencioso no Expo Go. */
export async function updateWidget(s: AppData): Promise<void> {
  try {
    await (require('./native') as typeof import('./native')).update(s);
  } catch {
    // Expo Go ou build sem o módulo nativo: sem widget.
  }
}
