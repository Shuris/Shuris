/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getItem } from '../src/data/library';
import type { Profile, Settings } from '../src/data/types';
import type { AppData } from '../src/store';
import { buildSnapshot } from '../src/widget/snapshot';

const profile = {
  name: 'Ana', nickname: '', cycleConsent: true, cycleLength: 28, periodLength: 5, symptoms: [], diet: [], allergies: [],
  favoriteFoods: [], flowers: ['girassóis'], colors: [], books: [], movies: [], hobbies: [], interests: [], places: [],
  dateTypes: [], vibe: 'calmo', dislikes: [], notes: '',
} satisfies Profile;
const settings: Settings = {
  budget: 2, timeAvailable: 90, notifyDaily: false, notifyHour: 9, notifyDates: false, notifyPeriod: false, widgetPhase: true, onboarded: true,
};
const base: AppData = {
  profile, settings, periods: [{ id: 'p1', start: '2026-12-01', end: '2026-12-05' }], importantDates: [], memories: [],
  favorites: [], future: [], done: [], shown: [], daily: { '2026-12-11': { surpresa: { id: 'g10', reroll: 0 } } },
};

test('widget mostra dia, fase e surpresa personalizada', () => {
  const s = buildSnapshot(base, '2026-12-11');
  assert.equal(s.ready, true);
  assert.match(s.phaseLabel ?? '', /^Dia 11 · Fase /);
  assert.ok(getItem('g10'));
  assert.match(s.surpriseTitle ?? '', /^Flores sem motivo/);
  assert.equal(s.surpriseId, 'g10');
});

test('widget esconde a fase quando desativado ou sem consentimento', () => {
  const off = buildSnapshot({ ...base, settings: { ...settings, widgetPhase: false } }, '2026-12-11');
  assert.equal(off.phaseLabel, null);
  assert.ok(off.surpriseTitle);
  const noConsent = buildSnapshot({ ...base, profile: { ...profile, cycleConsent: false } }, '2026-12-11');
  assert.equal(noConsent.phaseLabel, null);
  assert.match(noConsent.phaseLine, /Ana/);
});

test('widget pede para começar antes do onboarding', () => {
  const s = buildSnapshot({ ...base, settings: { ...settings, onboarded: false } }, '2026-12-11');
  assert.equal(s.ready, false);
  assert.equal(s.surpriseTitle, null);
});
