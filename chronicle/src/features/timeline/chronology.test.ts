import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSections, compareOrdered, formatEventDate, formatSpan, formatYear, gapYears,
  parseYearInput, positionBetween, sortChronologically, sortKeyForDate, toRoman,
} from './chronology.ts';

const ev = (id: string, sortKey: number | null, tiebreak: number) => ({ id, sortKey, tiebreak });

test('sorts by year, then tiebreak, undated last', () => {
  const out = sortChronologically([ev('c', 250, 1), ev('u', null, 0), ev('a', -100, 5), ev('b2', 203, 9), ev('b1', 203, 2)]);
  assert.deepEqual(out.map((e) => e.id), ['a', 'b1', 'b2', 'c', 'u']);
});

test('insert between different years stays between', () => {
  const prev = ev('p', 145, 10), next = ev('n', 203, 3);
  const pos = { id: 'x', ...positionBetween(prev, next) };
  assert.deepEqual(sortChronologically([next, pos, prev]).map((e) => e.id), ['p', 'x', 'n']);
});

test('insert between same year, repeatedly', () => {
  const a = ev('a', 10, 100), b = ev('b', 10, 101);
  const x = { id: 'x', ...positionBetween(a, b) };
  const y = { id: 'y', ...positionBetween(a, x) };
  assert.deepEqual(sortChronologically([b, y, x, a]).map((e) => e.id), ['a', 'y', 'x', 'b']);
});

test('insert at start / end / empty', () => {
  const a = ev('a', 0, 50);
  const first = { id: 'f', ...positionBetween(null, a) };
  const last = { id: 'l', ...positionBetween(a, null) };
  assert.deepEqual(sortChronologically([last, a, first]).map((e) => e.id), ['f', 'a', 'l']);
  assert.equal(positionBetween(null, null, 7).sortKey, 0);
  assert.ok(compareOrdered(first, a) < 0);
});

test('sortKeyForDate keeps placement for undated', () => {
  assert.equal(sortKeyForDate({ precision: 'exact', year: 12, endYear: null, label: null }), 12);
  assert.equal(sortKeyForDate({ precision: 'none', year: 12, endYear: null, label: null }, 40), 40);
  assert.equal(sortKeyForDate({ precision: 'approx', year: null, endYear: null, label: null }), null);
});

test('parseYearInput', () => {
  assert.deepEqual(parseYearInput(' 203 '), { ok: true, value: 203 });
  assert.deepEqual(parseYearInput('−500'), { ok: true, value: -500 });
  assert.deepEqual(parseYearInput('12.000'), { ok: true, value: 12000 });
  assert.deepEqual(parseYearInput(''), { ok: true, value: null });
  assert.deepEqual(parseYearInput('-0'), { ok: true, value: 0 });
  assert.deepEqual(parseYearInput('abc'), { ok: false });
  assert.deepEqual(parseYearInput('20a'), { ok: false });
});

test('formatting', () => {
  assert.equal(formatYear(203, 'D.R.'), '203 D.R.');
  assert.equal(formatYear(203, ''), 'Ano 203');
  assert.equal(formatYear(-12000, null), 'Ano −12.000');
  assert.equal(formatEventDate({ precision: 'approx', year: 1200, endYear: null, label: null }, 'AE').main, 'c. 1200 AE');
  assert.equal(formatEventDate({ precision: 'period', year: 203, endYear: 250, label: null }, null).main, 'Anos 203 – 250');
  const none = formatEventDate({ precision: 'none', year: null, endYear: null, label: 'Fim da Era Antiga' }, null);
  assert.deepEqual(none, { main: 'Fim da Era Antiga', sub: null, dated: false });
  assert.equal(formatEventDate({ precision: 'none', year: null, endYear: null, label: '' }, null).main, 'Sem data');
  assert.equal(formatSpan(1), '1 ano');
  assert.equal(formatSpan(58), '58 anos');
  assert.equal(toRoman(14), 'XIV');
});

test('gapYears uses period end', () => {
  const d = (year: number, endYear: number | null = null, precision: any = 'exact') => ({ precision, year, endYear, label: null });
  assert.equal(gapYears(d(100), d(158)), 58);
  assert.equal(gapYears(d(100, 150, 'period'), d(158)), 8);
  assert.equal(gapYears(d(100), d(100)), null);
  assert.equal(gapYears(d(100), { precision: 'none', year: null, endYear: null, label: null }), null);
});

test('buildSections splits into prologue, eras and drawer', () => {
  const eras = [{ id: 'e2', startYear: 200 }, { id: 'e1', startYear: 0 }, { id: 'e3', startYear: 900 }];
  const events = [ev('pre', -50, 1), ev('a', 0, 1), ev('b', 199, 1), ev('c', 200, 1), ev('u', null, 1)];
  const s = buildSections(events, eras);
  assert.deepEqual(s.map((x) => [x.key, x.data.map((e) => e.id)]), [
    ['prologue', ['pre']], ['era-e1', ['a', 'b']], ['era-e2', ['c']], ['era-e3', []], ['undated', ['u']],
  ]);
  assert.equal(s[3].eraIndex, 2);
});
