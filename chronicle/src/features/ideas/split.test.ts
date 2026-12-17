import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitIdea } from './split.ts';

test('short single line becomes the title', () => {
  assert.deepEqual(splitIdea('  Uma criatura que só aparece durante eclipses  '), {
    title: 'Uma criatura que só aparece durante eclipses',
    body: null,
  });
});

test('several lines: first is title, rest is body', () => {
  assert.deepEqual(splitIdea('O Rei Apagado\nEle riscou o próprio nome de todos os livros.\n\nNinguém lembra.'), {
    title: 'O Rei Apagado',
    body: 'Ele riscou o próprio nome de todos os livros.\n\nNinguém lembra.',
  });
});

test('long single line: first sentence is the title, full text kept', () => {
  const text =
    'Uma cidade construída dentro de um organismo gigantesco. Os moradores pagam impostos em sangue e a cidade cresce quando eles dormem.';
  const r = splitIdea(text);
  assert.equal(r.title, 'Uma cidade construída dentro de um organismo gigantesco');
  assert.equal(r.body, text);
});

test('long line without sentence break is cut at a word', () => {
  const text = 'palavra '.repeat(30).trim();
  const r = splitIdea(text);
  assert.ok(r.title.endsWith('…'));
  assert.ok(r.title.length <= 91);
  assert.ok(!r.title.includes('palavr…'));
  assert.equal(r.body, text);
});

test('empty', () => {
  assert.deepEqual(splitIdea('   '), { title: '', body: null });
});
