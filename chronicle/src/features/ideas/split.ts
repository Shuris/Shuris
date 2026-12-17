/**
 * Pure helpers to turn a loose idea into the fields of a concrete element.
 * No React imports (unit-tested with Node).
 */

export type IdeaTarget = 'event' | 'character' | 'codex' | 'system';

const MAX_TITLE = 90;

function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const space = slice.lastIndexOf(' ');
  return `${(space > max * 0.5 ? slice.slice(0, space) : slice).replace(/[\s,;:.–—-]+$/, '')}…`;
}

/**
 * Splits an idea into a title and a body.
 *  - several lines: first line is the title, the rest is the body;
 *  - one short line: it is the title, no body;
 *  - one long line: first sentence (or a word-cut) is the title, whole text is the body.
 */
export function splitIdea(raw: string): { title: string; body: string | null } {
  const text = raw.trim();
  if (!text) return { title: '', body: null };
  const lines = text.split('\n');
  const first = lines[0].trim();
  const rest = lines.slice(1).join('\n').trim();
  if (rest) {
    return first.length <= MAX_TITLE ? { title: first, body: rest } : { title: cutAtWord(first, MAX_TITLE), body: text };
  }
  if (first.length <= MAX_TITLE) return { title: first, body: null };
  const sentence = first.match(/^(.+?[.!?…])(\s|$)/)?.[1];
  const title = sentence && sentence.length <= MAX_TITLE ? sentence.replace(/\.$/, '') : cutAtWord(first, MAX_TITLE);
  return { title, body: text };
}
