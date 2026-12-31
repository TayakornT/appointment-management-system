// Tests the business rules that need no database.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actionsFor, bookingWindow, whyNot } from '../src/rules/booking.js';
import { toCsv } from '../src/rules/csv.js';
import { freeTimes } from '../src/rules/freeTimes.js';
import { pageOf } from '../src/rules/pages.js';
import { addDays, dateOf, isDate, isTime, minutesOf, timeOf, toInstant, weekdayOf } from '../src/rules/time.js';

const HOUR = 3600000;
const now = Date.parse('2027-01-05T04:20:00Z');
const inHours = (hours, status = 'confirmed') => ({ status, starts_at: new Date(now + hours * HOUR) });
const periods = (...list) => list.map(([a, b]) => [minutesOf(a), minutesOf(b)]);

test('Free times: the example in the design document', () => {
  const times = freeTimes({ working: periods(['10:00', '19:00']), busy: periods(['10:00', '12:00'], ['13:00', '13:45'], ['16:00', '17:00']), length: 45 }).map(timeOf);
  assert.deepEqual(times, ['12:00', '12:15', '13:45', '14:00', '14:15', '14:30', '14:45', '15:00', '15:15', '17:00', '17:15', '17:30', '17:45', '18:00', '18:15']);
});

test('Free times: lunch breaks, full days, days off and limits', () => {
  const working = periods(['10:00', '12:00'], ['13:00', '14:00']);
  assert.deepEqual(freeTimes({ working, busy: [], length: 60 }).map(timeOf), ['10:00', '10:15', '10:30', '10:45', '11:00', '13:00']);
  assert.deepEqual(freeTimes({ working, busy: periods(['09:00', '15:00']), length: 15 }), []);
  assert.deepEqual(freeTimes({ working: [], busy: [], length: 15 }), []);
  assert.deepEqual(freeTimes({ working, busy: [], length: 150 }), []); // longer than every period
  assert.deepEqual(freeTimes({ working, busy: [], length: 30, earliest: minutesOf('11:20'), latest: minutesOf('13:15') }).map(timeOf), ['11:30', '13:00', '13:15']);
});

test('BR-05: customers book from 2 hours to 60 days ahead', () => {
  assert.deepEqual(bookingWindow('customer', now), [now + 2 * HOUR, now + 60 * 24 * HOUR]);
  assert.equal(bookingWindow('administrator', now)[0], now);
});

test('BR-06: customers move and cancel until 24 hours before the start', () => {
  assert.deepEqual(actionsFor(inHours(24), 'customer', now), ['move', 'cancelled']);
  assert.deepEqual(actionsFor(inHours(23.9), 'customer', now), []);
  assert.match(whyNot('cancelled', inHours(23.9), 'customer', now), /call the salon/);
  assert.deepEqual(actionsFor(inHours(23.9), 'administrator', now), ['move', 'cancelled']);
});

test('Status changes: every allowed change, and nothing else', () => {
  assert.deepEqual(actionsFor(inHours(3, 'pending'), 'staff', now), ['confirmed', 'cancelled']);
  assert.deepEqual(actionsFor(inHours(3), 'staff', now), ['cancelled']);
  assert.deepEqual(actionsFor(inHours(-1), 'staff', now), ['completed', 'no_show']);
  assert.deepEqual(actionsFor(inHours(3, 'pending'), 'administrator', now), ['confirmed', 'move', 'cancelled']);
  assert.deepEqual(actionsFor(inHours(-1, 'pending'), 'administrator', now), ['cancelled']); // nobody answered in time
  assert.deepEqual(actionsFor(inHours(-1, 'pending'), 'staff', now), []);
  assert.deepEqual(actionsFor(inHours(-1), 'customer', now), []);
  for (const done of ['completed', 'cancelled', 'no_show']) for (const role of ['customer', 'staff', 'administrator']) assert.deepEqual(actionsFor(inHours(48, done), role, now), []);
});

test('BR-09: dates and times are in Thailand time', () => {
  assert.equal(toInstant('2027-01-07', '14:00').toISOString(), '2027-01-07T07:00:00.000Z');
  assert.equal(dateOf('2027-01-06T17:00:00Z'), '2027-01-07'); // already the next day in Thailand
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.deepEqual([weekdayOf('2027-01-04'), weekdayOf('2027-01-10')], [1, 7]);
  assert.deepEqual(['2027-02-29', '2028-02-29', '2027-1-1', 'x'].map(isDate), [false, true, false, false]);
  assert.deepEqual(['14:15', '14:10', '24:00', '9:00'].map(isTime), [true, false, false, false]);
});

test('Pages and CSV', () => {
  assert.deepEqual(pageOf(21, 9, 10), { page: 3, pages: 3, skip: 20 });
  assert.deepEqual(pageOf(0, 1, 10), { page: 1, pages: 1, skip: 0 });
  assert.equal(toCsv([['=1+1', 'a,b', 'มะลิ', -5]]), "\uFEFF'=1+1,\"a,b\",มะลิ,-5\r\n");
});
