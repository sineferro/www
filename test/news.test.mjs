import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dated, isScheduled } from '../src/dates.ts';

test('a piece goes out as its day begins, in UTC, and says so until then', () => {
  const date = new Date('2027-03-03');
  assert.equal(isScheduled(date, new Date('2027-03-02T23:59:59Z')), true);
  assert.equal(isScheduled(date, new Date('2027-03-03T00:00:00Z')), false);
  assert.equal(dated(date, new Date('2027-03-01')), 'Scheduled for March 3, 2027');
  assert.equal(dated(date, new Date('2027-03-04')), 'March 3, 2027');
});
