/**
 * Datas são guardadas como texto "YYYY-MM-DD" (data local), o que evita
 * problemas de fuso horário nos cálculos do ciclo.
 */

export const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
export const WEEKDAYS_SHORT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function todayKey(now: Date = new Date()): string {
  return toKey(now);
}

export function addDays(key: string, days: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

/** Diferença em dias inteiros: b - a */
export function diffDays(a: string, b: string): number {
  const ms = fromKey(b).getTime() - fromKey(a).getTime();
  return Math.round(ms / 86400000);
}

export function isValidKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = fromKey(key);
  return toKey(d) === key;
}

export function formatShort(key: string): string {
  const d = fromKey(key);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

export function formatLong(key: string): string {
  const d = fromKey(key);
  return `${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

export function formatFull(key: string): string {
  const d = fromKey(key);
  return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

export function formatWeekday(key: string): string {
  return WEEKDAYS[fromKey(key).getDay()];
}

/** "DD/MM/AAAA" → "YYYY-MM-DD" (ou null) */
export function parseBR(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const key = `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  return isValidKey(key) ? key : null;
}

export function toBR(key: string): string {
  const [y, m, d] = key.split('-');
  return `${d}/${m}/${y}`;
}

/** Próxima ocorrência (hoje ou depois) de uma data anual. */
export function nextAnnual(key: string, from: string): string {
  const [, m, d] = key.split('-').map(Number);
  const year = Number(from.slice(0, 4));
  let candidate = `${year}-${pad(m)}-${pad(d)}`;
  if (!isValidKey(candidate)) candidate = `${year}-${pad(m)}-28`;
  if (candidate < from) {
    candidate = `${year + 1}-${pad(m)}-${pad(d)}`;
    if (!isValidKey(candidate)) candidate = `${year + 1}-${pad(m)}-28`;
  }
  return candidate;
}

export function relativeLabel(days: number): string {
  if (days === 0) return 'hoje';
  if (days === 1) return 'amanhã';
  if (days === -1) return 'ontem';
  if (days > 1) return `em ${days} dias`;
  return `há ${-days} dias`;
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
