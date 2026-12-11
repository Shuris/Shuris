import type { AppData } from '../store';

/** Fora do Android não há widget. */
export async function updateWidget(_s: AppData): Promise<void> {}
