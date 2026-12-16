/** "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias", "12 mar." */
export function formatRelative(ts: number, nowTs = Date.now()): string {
  const diff = Math.max(0, nowTs - ts);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'ontem';
  if (d < 7) return `há ${d} dias`;
  const months = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  const date = new Date(ts);
  const sameYear = date.getFullYear() === new Date(nowTs).getFullYear();
  return `${date.getDate()} ${months[date.getMonth()]}${sameYear ? '' : ` ${date.getFullYear()}`}`;
}

/** First non-empty line of a text, for list excerpts. */
export function excerpt(text: string | null | undefined): string | null {
  if (!text) return null;
  const line = text.split('\n').map((l) => l.trim()).find(Boolean);
  return line ?? null;
}
