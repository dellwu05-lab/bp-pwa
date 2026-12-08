import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AHA_THRESHOLDS,
  WHO_THRESHOLDS,
  buildHomeSeries,
  classifyBpOverall,
  classifyDia,
  classifyPulse,
  classifySys,
  compute722Progress,
  computePercentages,
  isHypertensiveCrisis,
} from '../src/lib/bpClassification.ts';
import type { BpRecord } from '../src/lib/types.ts';

test('AHA pulse classification treats 60-100 bpm safely (not very_high at 81)', () => {
  assert.equal(classifyPulse(65, AHA_THRESHOLDS), 'good');
  assert.equal(classifyPulse(78, AHA_THRESHOLDS), 'normal');
  assert.equal(classifyPulse(81, AHA_THRESHOLDS), 'normal');
  assert.equal(classifyPulse(95, AHA_THRESHOLDS), 'high');
  assert.equal(classifyPulse(105, AHA_THRESHOLDS), 'very_high');
});

test('AHA & WHO systolic/diastolic classification', () => {
  assert.equal(classifySys(85, AHA_THRESHOLDS), 'low');
  assert.equal(classifySys(118, AHA_THRESHOLDS), 'normal');
  assert.equal(classifySys(125, AHA_THRESHOLDS), 'elevated');
  assert.equal(classifySys(135, AHA_THRESHOLDS), 'high');
  assert.equal(classifySys(135, WHO_THRESHOLDS), 'elevated');
  assert.equal(classifyDia(78, AHA_THRESHOLDS), 'normal');
  assert.equal(classifyBpOverall(118, 86, AHA_THRESHOLDS), 'high');
});

test('isHypertensiveCrisis detects >= 180/120', () => {
  assert.equal(isHypertensiveCrisis(179, 119), false);
  assert.equal(isHypertensiveCrisis(180, 90), true);
  assert.equal(isHypertensiveCrisis(140, 120), true);
});

test('computePercentages always sums to 100% for non-empty input', () => {
  const pct = computePercentages(['low', 'normal', 'high'], ['low', 'normal', 'elevated', 'high']);
  const total = pct.low + pct.normal + pct.elevated + pct.high;
  assert.equal(total, 100);
  assert.equal(pct.elevated, 0);
});

test('buildHomeSeries 7d aggregates multiple readings per day into daily averages', () => {
  const now = new Date();
  const day1a = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
  day1a.setHours(8, 0, 0, 0);
  const day1b = new Date(day1a);
  day1b.setHours(21, 0, 0, 0);

  const records: BpRecord[] = [
    { id: '1', sys: 120, dia: 80, pulse: 70, timestamp: day1a.toISOString(), tags: ['morning'] },
    { id: '2', sys: 130, dia: 84, pulse: 76, timestamp: day1b.toISOString(), tags: ['bedtime'] },
  ];

  const series = buildHomeSeries(records, '7d');
  assert.equal(series.length, 1);
  assert.equal(series[0].sys, 125);
  assert.equal(series[0].dia, 82);
  assert.equal(series[0].pulse, 73);
});

test('compute722Progress tracks completed morning+bedtime days', () => {
  const today = new Date();
  const m = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 7, 30);
  const b = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 22, 0);
  const records: BpRecord[] = [
    { id: 'm1', sys: 120, dia: 78, pulse: 68, timestamp: m.toISOString(), tags: ['morning'] },
    { id: 'b1', sys: 118, dia: 76, pulse: 66, timestamp: b.toISOString(), tags: ['bedtime'] },
  ];
  const progress = compute722Progress(records);
  assert.equal(progress.completedDays, 1);
  assert.equal(progress.totalReadings7d, 2);
});
