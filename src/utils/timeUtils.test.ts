import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  formatDurationCompact,
  formatDurationFa,
  formatHourAxisLabel,
  formatMinutesToHHMM,
  formatMinutesToTime,
  from12HourParts,
  getWeekDateKeys,
  parseHHMMToMinutes,
  snapMinutes,
  to12HourParts,
} from './timeUtils';
import {generateRepeatedTasks} from './repeatUtils';

test('snapMinutes snaps accurately to 5-minute intervals and clamps bounds', () => {
  assert.equal(snapMinutes(403, 5), 405); // 06:45
  assert.equal(snapMinutes(401, 5), 400); // 06:40
  assert.equal(snapMinutes(-20, 5), 0);
  assert.equal(snapMinutes(1500, 5), 1440);
  assert.equal(snapMinutes(97, 15), 90);
});

test('formatMinutesToHHMM and formatMinutesToTime format 12h AM/PM and 24h cleanly', () => {
  assert.equal(formatMinutesToHHMM(0), '00:00');
  assert.equal(formatMinutesToHHMM(405), '06:45');
  assert.equal(formatMinutesToHHMM(1440), '00:00');
  assert.equal(formatMinutesToHHMM(1440, true), '24:00');
  assert.equal(parseHHMMToMinutes('06:45'), 405);
  assert.equal(parseHHMMToMinutes('24:00'), 1440);

  assert.equal(formatMinutesToTime(0, '12h'), '12:00 AM');
  assert.equal(formatMinutesToTime(570, '12h'), '9:30 AM');
  assert.equal(formatMinutesToTime(720, '12h'), '12:00 PM');
  assert.equal(formatMinutesToTime(810, '12h'), '1:30 PM');
  assert.equal(formatMinutesToTime(1440, '12h'), '12:00 AM');
  assert.equal(formatMinutesToTime(810, '24h'), '13:30');

  assert.equal(formatHourAxisLabel(0, '12h'), '12 AM');
  assert.equal(formatHourAxisLabel(780, '12h'), '1 PM');
  assert.equal(formatHourAxisLabel(780, '24h'), '13:00');

  const parts = to12HourParts(810);
  assert.deepEqual(parts, {hour12: 1, minute: 30, period: 'PM'});
  assert.equal(from12HourParts(1, 30, 'PM'), 810);
  assert.equal(from12HourParts(12, 0, 'AM'), 0);
});

test('duration formatters produce accurate Persian and compact labels', () => {
  assert.equal(formatDurationCompact(75), '1h 15m');
  assert.equal(formatDurationCompact(45), '45m');
  assert.equal(formatDurationCompact(120), '2h');
  assert.equal(formatDurationFa(75), '۱ ساعت و ۱۵ دقیقه');
  assert.equal(formatDurationFa(120), '۲ ساعت');
  assert.equal(formatDurationFa(45), '۴۵ دقیقه');
});

test('addDays and getWeekDateKeys step cleanly across date boundaries', () => {
  assert.equal(addDays('2026-11-20', 1), '2026-11-21');
  assert.equal(addDays('2026-11-20', -1), '2026-11-19');
  const week = getWeekDateKeys('2026-11-20');
  assert.equal(week.length, 7);
  assert.ok(week.includes('2026-11-20'));
});

test('generateRepeatedTasks creates accurate tomorrow, daily, and weekly copies', () => {
  const base = {
    id: 't1',
    title: 'مطالعه زبان',
    date: '2026-11-20',
    startMin: 600,
    endMin: 660,
    categoryId: 'cat-lang',
    completed: true,
    trackInStats: true,
  };
  const tom = generateRepeatedTasks(base, 'tomorrow');
  assert.equal(tom.length, 1);
  assert.equal(tom[0].date, '2026-11-21');
  assert.equal(tom[0].completed, false);

  const daily = generateRepeatedTasks(base, 'daily', 3);
  assert.equal(daily.length, 3);
  assert.deepEqual(
    daily.map((t) => t.date),
    ['2026-11-21', '2026-11-22', '2026-11-23']
  );

  const weekly = generateRepeatedTasks(base, 'weekly', 2);
  assert.equal(weekly.length, 2);
  assert.deepEqual(
    weekly.map((t) => t.date),
    ['2026-11-27', '2026-12-04']
  );
});
