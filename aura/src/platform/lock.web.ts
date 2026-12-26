/** Prévia no navegador: PIN só em memória. O app Android usa lock.ts. */
let saved: string | null = null;
export const setPin = async (p: string) => { saved = p; };
export const clearPin = async () => { saved = null; };
export const hasPin = async () => !!saved;
export const lockedFor = async () => 0;
export const checkPin = async (p: string) => !saved || p === saved;
export const biometricsAvailable = async () => false;
export const askBiometrics = async () => false;
