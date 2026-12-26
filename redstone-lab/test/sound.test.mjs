import test from 'node:test';
import assert from 'node:assert/strict';
import { render, SOUNDS } from '../src/sound.js';

const peak = d => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const power = (d, f, sr = 48000) => { const k = 2 * Math.cos(2 * Math.PI * f / sr); let a = 0, b = 0; for (const v of d) [a, b] = [v + k * a - b, a]; return a * a + b * b - k * a * b; }; // Goertzel

test('todo som começa e termina em silêncio, sem estourar', () => {
  for (const n of SOUNDS) {
    const d = render(n);
    assert.ok(d.every(Number.isFinite), n);
    assert.ok(Math.abs(d[0]) < .01 && Math.abs(d[d.length - 1]) < 1e-6, n + ': estalo');
    assert.ok(peak(d) > .05 && peak(d) < .447, `${n}: pico ${peak(d)}`); // abaixo do limitador
    assert.ok(d.length <= 2.5 * 48000, n);
  }
});
test('bloco musical: 25 notas de fá#3 a fá#5, afinadas', () => {
  for (let n = 0; n < 25; n++) {
    const d = render('note', { n, under: 'ground' }), f = 440 * 2 ** ((n - 15) / 12), c = x => power(d, f * 2 ** (x / 1200));
    assert.ok(c(0) > c(15) && c(0) > c(-15), 'nota ' + n);
    assert.ok(peak(d) < .447);
  }
});
test('o bloco de baixo muda o instrumento', () => {
  const at = under => render('note', { n: 12, under }).length;
  const len = ['ground', 'oak_planks', 'smooth_stone', 'glass'].map(at);
  assert.equal(new Set(len).size, 4); assert.equal(at('obsidian'), at('quartz_block')); assert.equal(at('air'), at('dirt'));
});
test('acertos seguidos sobem o tom', () => {
  const low = render('good'), high = render('good', { combo: 4 });
  assert.ok(power(low, 739.99) > power(high, 739.99) && power(high, 1244.51) > power(low, 1244.51));
});
