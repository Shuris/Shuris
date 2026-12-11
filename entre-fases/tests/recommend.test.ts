/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIVITIES } from '../src/data/content/activities';
import { DATES } from '../src/data/content/dates';
import { FOODS } from '../src/data/content/foods';
import { GESTURES } from '../src/data/content/gestures';
import { LIBRARY } from '../src/data/library';
import type { Profile, Settings, ShownEntry } from '../src/data/types';
import { buildGuide } from '../src/engine/guide';
import { renderItem } from '../src/engine/personalize';
import { chooseItem, isAllowed, memoryItems, RecContext } from '../src/engine/recommend';
import { addDays } from '../src/utils/date';

const profile: Profile = {
  name: 'Ana', nickname: 'Aninha', cycleConsent: true, cycleLength: 28, periodLength: 5,
  symptoms: ['colica'], diet: [], allergies: [], favoriteFoods: ['brigadeiro'], flowers: ['girassóis'],
  colors: ['azul'], books: ['Torto Arado'], movies: ['Amélie'], hobbies: ['ler', 'cerâmica'], interests: ['livros'],
  places: [], dateTypes: ['casa'], vibe: 'calmo', dislikes: [], notes: '',
};
const settings: Settings = {
  budget: 2, timeAvailable: 90, notifyDaily: false, notifyHour: 9, notifyDates: false, notifyPeriod: false, widgetPhase: true, onboarded: true,
};

test('quantidade mínima de conteúdo exigida', () => {
  assert.ok(DATES.length >= 208, `dates: ${DATES.length}`);
  assert.ok(FOODS.length >= 168, `comidas: ${FOODS.length}`);
  assert.ok(GESTURES.length >= 186, `gestos: ${GESTURES.length}`);
  assert.ok(ACTIVITIES.length >= 123, `atividades: ${ACTIVITIES.length}`);
});

test('ids únicos e títulos distintos na biblioteca', () => {
  const ids = new Set(LIBRARY.map((i) => i.id));
  assert.equal(ids.size, LIBRARY.length);
  const titles = new Set(LIBRARY.map((i) => i.title.toLowerCase()));
  assert.equal(titles.size, LIBRARY.length);
});

test('todo item tem passos e conteúdo completo', () => {
  for (const i of LIBRARY) {
    assert.ok(i.steps.length >= 2, i.id);
    assert.ok(i.summary.length > 5, i.id);
    if (i.kind === 'comida') assert.ok(i.ingredients.length >= 2, i.id);
    if (i.kind === 'date') assert.ok(i.place && i.pairing && i.special, i.id);
    if (i.kind === 'gesto') assert.ok(i.why, i.id);
  }
});

test('personalização usa dados dela e cai no padrão sem dados', () => {
  const flowers = GESTURES.find((g) => g.id === 'g10')!;
  const r = renderItem(flowers, profile, 'x');
  assert.match(r.item.summary, /girassóis/);
  assert.ok(r.facts.includes('flor:girassóis'));
  const empty = renderItem(flowers, { ...profile, flowers: [] }, 'x');
  assert.match(empty.item.summary, /flores da estação/);
  assert.doesNotMatch(empty.item.summary, /[{}]/);
});

test('nenhum marcador sobra sem preencher em toda a biblioteca', () => {
  const blank: Profile = { ...profile, flowers: [], colors: [], books: [], movies: [], favoriteFoods: [], places: [], hobbies: [] };
  for (const i of LIBRARY) {
    const r = renderItem(i, blank, 's');
    const all = JSON.stringify(r.item);
    assert.doesNotMatch(all, /\{(nome|flor|cor|livro|filme|comida|lugar|hobby)\|/, i.id);
    for (const t of [r.item.title, r.item.summary, ...r.item.steps]) assert.doesNotMatch(t, /[{}|]/, i.id);
  }
});

test('restrições alimentares e alergias são respeitadas', () => {
  const vegan: Profile = { ...profile, diet: ['vegana'], allergies: ['amendoim'] };
  const allowed = FOODS.filter((f) => isAllowed(f, vegan));
  assert.ok(allowed.length >= 8);
  for (const f of allowed) {
    for (const c of ['carne', 'peixe', 'lactose', 'ovo', 'mel']) assert.ok(!f.contains.includes(c as never), f.id);
  }
  const nuts: Profile = { ...profile, allergies: ['castanhas'] };
  assert.ok(!FOODS.filter((f) => isAllowed(f, nuts)).some((f) => f.contains.includes('nozes')));
});

test('"coisas que ela não gosta" excluem ideias', () => {
  const p: Profile = { ...profile, dislikes: ['karaokê'] };
  assert.equal(isAllowed(DATES.find((d) => d.id === 'd14')!, p), false);
});

test('escolha diária é estável e não repete por 21 dias', () => {
  const shown: ShownEntry[] = [];
  const seen = new Set<string>();
  let day = '2026-12-01';
  for (let i = 0; i < 21; i++) {
    const ctx: RecContext = { today: day, phase: 'lutea', profile, settings, shown, done: [], favorites: [] };
    const a = chooseItem(GESTURES, ctx, 'surpresa', 0)!;
    const b = chooseItem(GESTURES, ctx, 'surpresa', 0)!;
    assert.equal(a.item.id, b.item.id, 'mesma semente → mesma escolha');
    assert.ok(!seen.has(a.item.id), `repetiu ${a.item.id} no dia ${i}`);
    seen.add(a.item.id);
    shown.push({ id: a.item.id, date: day, slot: 'surpresa', facts: a.facts, category: a.item.category });
    day = addDays(day, 1);
  }
});

test('"Outra ideia" traz algo diferente', () => {
  const ctx: RecContext = { today: '2026-12-11', phase: 'menstrual', profile, settings, shown: [], done: [], favorites: [] };
  const first = chooseItem(DATES, ctx, 'date', 0)!;
  const second = chooseItem(DATES, ctx, 'date', 1, [first.item.id])!;
  assert.notEqual(first.item.id, second.item.id);
});

test('orçamento e tempo filtram as surpresas', () => {
  const cheap: Settings = { ...settings, budget: 0, timeAvailable: 30 };
  for (let i = 0; i < 10; i++) {
    const ctx: RecContext = { today: addDays('2026-12-01', i), phase: null, profile, settings: cheap, shown: [], done: [], favorites: [] };
    const r = chooseItem(GESTURES, ctx, 'surpresa', 0)!;
    assert.equal(r.item.cost, 0);
    assert.ok(r.item.minutes <= 30);
  }
});

test('Pequenos detalhes viram ideias e ganham prioridade', () => {
  const mem = memoryItems([{ id: 'm1', type: 'livro', text: 'A Biblioteca da Meia-Noite', createdAt: '2026-12-01' }]);
  assert.equal(mem.length, 1);
  const ctx: RecContext = { today: '2026-12-11', phase: null, profile, settings, shown: [], done: [], favorites: [] };
  let hits = 0;
  for (let r = 0; r < 10; r++) if (chooseItem([...GESTURES, ...mem], ctx, 'surpresa', r)!.item.id === 'mem:m1') hits++;
  assert.ok(hits >= 2, `apareceu ${hits}x`);
});

test('guia do dia: 2 itens por seção, dica de sintoma na fase certa', () => {
  const g = buildGuide('menstrual', profile, '2026-12-11');
  assert.equal(g.sensations.length, 2);
  assert.equal(g.act.length, 2);
  assert.match(g.act[1], /cólica/);
  const neutral = buildGuide(null, profile, '2026-12-11');
  assert.equal(neutral.avoid.length, 2);
});
