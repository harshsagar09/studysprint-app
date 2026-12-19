import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  buildHistoryCsv,
  buildSmartAlerts,
  computeWeeklyStats,
  createSeedRecords,
  diffDays,
  escapeCsvCell,
  filterHistoryRecords,
  formatDuration,
  isValidDate,
  validateSessionInput,
} from './studyStats';
import type { StudyRecord } from '../types/study';

test('date helpers validate leap years and reject impossible dates', () => {
  assert.equal(isValidDate('2024-02-29'), true);
  assert.equal(isValidDate('2026-02-29'), false);
  assert.equal(isValidDate('2026-02-30'), false);
  assert.equal(isValidDate('2026-13-01'), false);
  assert.equal(isValidDate('1999-12-31'), false);
  assert.equal(isValidDate('2026-12-19'), true);
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(diffDays('2026-12-19', '2026-12-16'), 3);
});

test('validateSessionInput enforces required fields, date bounds, integer minutes, and confidence', () => {
  const errs = validateSessionInput(
    { date: '2026-12-20', subject: '   ', minutesRaw: '25.5', confidence: null },
    { today: '2026-12-19' },
  );
  assert.ok(errs.date);
  assert.ok(errs.subject);
  assert.ok(errs.minutes);
  assert.ok(errs.confidence);

  const ok = validateSessionInput(
    { date: '2026-12-19', subject: 'Physics', minutesRaw: '45', confidence: 4 },
    { today: '2026-12-19' },
  );
  assert.deepEqual(ok, {});

  const zero = validateSessionInput(
    { date: '2026-12-19', subject: 'Physics', minutesRaw: '0', confidence: 3 },
    { today: '2026-12-19' },
  );
  assert.ok(zero.minutes);
});

test('computeWeeklyStats aggregates exact 7-day window, over-target pct, weakest subject tie-break, and streak', () => {
  const today = '2026-12-19';
  const records: StudyRecord[] = [
    { id: '1', at: 1, date: '2026-12-19', subject: 'Maths', topic: 'Alg', minutes: 120, confidence: 4, mood: 'Focused', mode: 'timer' },
    { id: '2', at: 2, date: '2026-12-18', subject: 'Physics', topic: 'Optics', minutes: 90, confidence: 2, mood: 'Tired', mode: 'manual' },
    { id: '3', at: 3, date: '2026-12-15', subject: 'Chemistry', topic: 'Salts', minutes: 60, confidence: 2, mood: 'Neutral', mode: 'manual' },
    // Outside 7-day window (7 days ago)
    { id: '4', at: 4, date: '2026-12-12', subject: 'Maths', topic: 'Old', minutes: 180, confidence: 4, mood: 'Focused', mode: 'manual' },
  ];

  const stats = computeWeeklyStats(records, 3, today);
  assert.equal(stats.weekMinutes, 270);
  assert.equal(stats.targetMinutes, 180);
  assert.equal(stats.rawPct, 150);
  assert.equal(stats.cappedPct, 100);
  assert.equal(stats.remainingMinutes, 0);
  assert.equal(stats.overMinutes, 90);
  assert.equal(stats.weekSessionCount, 3);
  assert.equal(stats.streak, 2);
  // Both Physics (2026-12-18) and Chemistry (2026-12-15) have avg confidence 2; tie-break picks oldest lastDate
  assert.equal(stats.weakestSubject?.name, 'Chemistry');
  assert.equal(stats.weakestSubject?.daysAgo, 4);
  assert.equal(stats.daily.length, 7);
});

test('buildSmartAlerts always returns at least two dynamic alerts', () => {
  const today = '2026-12-19';
  const emptyAlerts = buildSmartAlerts(computeWeeklyStats([], 10, today), 0);
  assert.ok(emptyAlerts.length >= 2);

  const seed = createSeedRecords(today);
  const alerts = buildSmartAlerts(computeWeeklyStats(seed, 10, today), seed.length);
  assert.ok(alerts.length >= 2);
  assert.ok(alerts.some((a) => /left to reach/i.test(a.text)));
  assert.ok(alerts.some((a) => /History|Science|Physics/i.test(a.text)));
});

test('filterHistoryRecords filters by subject, date range, query, and session mode', () => {
  const today = '2026-12-19';
  const seed = createSeedRecords(today);

  const onlyTimer = filterHistoryRecords(seed, {
    subjectKey: '',
    from: '',
    to: '',
    query: '',
    type: 'timer',
  });
  assert.ok(onlyTimer.length > 0 && onlyTimer.every((r) => r.mode === 'timer'));

  const searchTopic = filterHistoryRecords(seed, {
    subjectKey: '',
    from: '',
    to: '',
    query: 'kinematics',
    type: 'all',
  });
  assert.equal(searchTopic.length, 1);
  assert.equal(searchTopic[0].subject, 'Physics');

  const ranged = filterHistoryRecords(seed, {
    subjectKey: 'maths',
    from: addDays(today, -1),
    to: today,
    query: '',
    type: 'all',
  });
  assert.equal(ranged.length, 2);
});

test('CSV export neutralizes formula injection and escapes quotes', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('He said "hi"'), `"He said ""hi"""`);
  const csv = buildHistoryCsv([
    {
      id: '1',
      at: 1,
      date: '2026-12-19',
      subject: 'Maths',
      topic: 'Sets, Relations',
      minutes: 30,
      confidence: 4,
      mood: 'Focused',
      mode: 'timer',
    },
  ]);
  assert.ok(csv.startsWith('\ufeff"Date"'));
  assert.ok(csv.includes('"Sets, Relations"'));
  assert.equal(formatDuration(95), '1h 35m');
});
