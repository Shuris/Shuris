/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeStats, getCycleInfo, markDay, ovulationDayFor, phaseForDay, phaseRanges, predictCycles } from '../src/engine/cycle';
import { addDays, diffDays, nextAnnual, parseBR } from '../src/utils/date';

const defaults = { cycleLength: 28, periodLength: 5 };

test('utilitários de data', () => {
  assert.equal(addDays('2026-02-27', 2), '2026-03-01');
  assert.equal(diffDays('2026-01-01', '2026-03-01'), 59);
  assert.equal(parseBR('05/03/2026'), '2026-03-05');
  assert.equal(parseBR('31/02/2026'), null);
  assert.equal(nextAnnual('2020-12-25', '2026-12-11'), '2026-12-25');
  assert.equal(nextAnnual('2020-01-10', '2026-12-11'), '2027-01-10');
});

test('sem registros: sem dados e sem fase', () => {
  const info = getCycleInfo([], '2026-12-11', defaults);
  assert.equal(info.hasData, false);
  assert.equal(info.phase, null);
  assert.equal(info.confidence, 'sem-dados');
});

test('ovulação estimada pela fase lútea (~14 dias antes), não fixa no dia 14', () => {
  assert.equal(ovulationDayFor(28, 5), 14);
  assert.equal(ovulationDayFor(35, 5), 21);
  assert.equal(ovulationDayFor(24, 5), 10);
  // ciclo muito curto: ovulação nunca antes do fim da menstruação + 2
  assert.equal(ovulationDayFor(20, 7), 9);
});

test('fases cobrem o ciclo inteiro sem buracos', () => {
  for (const L of [21, 24, 28, 32, 35, 40]) {
    const ranges = phaseRanges(L, 5);
    assert.equal(ranges[0].start, 1);
    assert.equal(ranges[ranges.length - 1].end, L);
    for (let i = 1; i < ranges.length; i++) assert.equal(ranges[i].start, ranges[i - 1].end + 1);
  }
  assert.equal(phaseForDay(1, 28, 5), 'menstrual');
  assert.equal(phaseForDay(8, 28, 5), 'folicular');
  assert.equal(phaseForDay(14, 28, 5), 'ovulatoria');
  assert.equal(phaseForDay(20, 28, 5), 'lutea');
});

test('médias usam histórico e confiança cresce com dados', () => {
  const one = [{ id: 'a', start: '2026-11-01' }];
  assert.equal(computeStats(one, defaults).confidence, 'baixa');
  const three = [
    { id: 'a', start: '2026-09-01', end: '2026-09-05' },
    { id: 'b', start: '2026-10-01', end: '2026-10-04' },
    { id: 'c', start: '2026-10-31', end: '2026-11-05' },
  ];
  const s = computeStats(three, defaults);
  assert.equal(s.avgCycle, 30);
  assert.equal(s.confidence, 'media');
  assert.equal(s.avgPeriod, 5);
});

test('ciclos irregulares reduzem a confiança', () => {
  const starts = ['2026-01-01', '2026-01-23', '2026-03-04', '2026-03-26', '2026-05-08', '2026-05-30'];
  const periods = starts.map((start, i) => ({ id: String(i), start }));
  const s = computeStats(periods, defaults);
  assert.notEqual(s.confidence, 'boa');
});

test('informação do dia: fase, dia do ciclo e próxima menstruação', () => {
  const periods = [{ id: 'a', start: '2026-12-01', end: '2026-12-05' }];
  const info = getCycleInfo(periods, '2026-12-11', defaults);
  assert.equal(info.cycleDay, 11);
  assert.equal(info.phase, 'folicular');
  assert.equal(info.nextPeriod, '2026-12-29');
  assert.equal(info.ovulationDate, '2026-12-14');
  assert.equal(info.fertileStart, '2026-12-09');
  assert.equal(info.fertileEnd, '2026-12-15');
  assert.equal(info.onPeriod, false);
});

test('menstruação em andamento conta como fase menstrual', () => {
  const info = getCycleInfo([{ id: 'a', start: '2026-12-09' }], '2026-12-11', defaults);
  assert.equal(info.phase, 'menstrual');
  assert.equal(info.onPeriod, true);
});

test('atraso é sinalizado e dados antigos ficam "desatualizados"', () => {
  const late = getCycleInfo([{ id: 'a', start: '2026-11-05', end: '2026-11-09' }], '2026-12-11', defaults);
  assert.equal(late.late, true);
  assert.equal(late.phase, 'lutea');
  const stale = getCycleInfo([{ id: 'a', start: '2026-08-01' }], '2026-12-11', defaults);
  assert.equal(stale.stale, true);
  assert.equal(stale.phase, null);
});

test('previsões e marcações do calendário', () => {
  const periods = [{ id: 'a', start: '2026-12-01', end: '2026-12-05' }];
  const pred = predictCycles(periods, '2026-12-11', defaults, 3);
  assert.equal(pred.upcoming.length, 3);
  assert.equal(pred.upcoming[0].start, '2026-12-29');
  assert.equal(pred.upcoming[1].start, '2027-01-26');
  const logged = markDay('2026-12-03', periods, '2026-12-11', defaults, pred);
  assert.equal(logged.period, 'logged');
  const ov = markDay('2026-12-14', periods, '2026-12-11', defaults, pred);
  assert.equal(ov.ovulation, true);
  assert.equal(ov.fertile, true);
  const predicted = markDay('2026-12-30', periods, '2026-12-11', defaults, pred);
  assert.equal(predicted.period, 'predicted');
});

test('previsão com atraso nunca cai no passado', () => {
  const periods = [{ id: 'a', start: '2026-11-05', end: '2026-11-09' }];
  const pred = predictCycles(periods, '2026-12-11', defaults, 2);
  assert.ok(pred.upcoming[0].start > '2026-12-11');
});
