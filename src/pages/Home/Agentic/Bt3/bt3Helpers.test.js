import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOverlayBox,
  parseMappingJson,
  formatReviewTime,
  summarizeTrackBMetrics,
  canAccessTrackB,
  canApproveBt3,
} from './bt3Helpers.js';

test('computeOverlayBox converts PDF and image bboxes accurately and clamps bounds', () => {
  const box = computeOverlayBox([100, 200, 400, 300], 1000, 1000);
  assert.deepEqual(box, { left: '10.00%', top: '20.00%', width: '30.00%', height: '10.00%' });
  assert.equal(computeOverlayBox(null, 1000, 1000), null);
  assert.equal(computeOverlayBox([1, 2, 3, 4], 0, 1000), null);
});

test('parseMappingJson accepts valid cell override JSON and rejects malformed or array input', () => {
  assert.deepEqual(parseMappingJson('{"o":{"ho_ten":"E4"}}'), { o: { ho_ten: 'E4' } });
  assert.equal(parseMappingJson('   '), null);
  assert.throws(() => parseMappingJson('not-json'));
  assert.throws(() => parseMappingJson('[1,2,3]'));
});

test('summarizeTrackBMetrics calculates review rate, duplicates, and average review seconds', () => {
  const m = summarizeTrackBMetrics([
    { must_review: false, status: 'approved', duplicate_of: null, review_seconds: 10 },
    { must_review: true, status: 'pending_review', duplicate_of: 'PDK-2026-001', review_seconds: 20 },
  ]);
  assert.equal(m.total, 2);
  assert.equal(m.autoProposed, 1);
  assert.equal(m.autoRate, 0.5);
  assert.equal(m.approved, 1);
  assert.equal(m.duplicates, 1);
  assert.equal(m.avgReviewSeconds, 15);
  assert.match(formatReviewTime(15), /15[,.]0 giây/);
});

test('permission helpers enforce DENY-wins for gaa.table.khach_hang and gaa.approve', () => {
  assert.equal(canAccessTrackB({ perms: ['gaa.table.khach_hang'], denied_perms: [] }), true);
  assert.equal(canAccessTrackB({ perms: ['gaa.table.khach_hang'], denied_perms: ['gaa.table.khach_hang'] }), false);
  assert.equal(canApproveBt3({ perms: ['gaa.approve', 'gaa.view_proposed'], denied_perms: [] }), true);
  assert.equal(canApproveBt3({ perms: ['gaa.approve'], denied_perms: [] }), false);
});
