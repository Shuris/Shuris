import * as Crypto from 'expo-crypto';

export function newId(): string {
  return Crypto.randomUUID();
}

export function now(): number {
  return Date.now();
}

/** Trims and turns empty strings into null (optional text fields). */
export function clean(value: string | null | undefined): string | null {
  const t = value?.trim();
  return t ? t : null;
}
