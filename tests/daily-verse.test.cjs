const assert = require('node:assert/strict');
const test = require('node:test');
const { passageForLocalDay } = require('../.build/learning-engine/src');

process.env.TZ = 'America/Los_Angeles';

const sampleCitations = ['BG 2.47', 'BG 2.48', 'BG 6.35'];
const at = (iso) => passageForLocalDay(sampleCitations, new Date(iso));

test('keeps the daily verse after UTC midnight until local midnight', () => {
  assert.equal(at('2026-12-13T23:59:59Z'), 'BG 2.48');
  assert.equal(at('2026-12-14T00:00:00Z'), 'BG 2.48');
  assert.equal(at('2026-12-14T07:59:59Z'), 'BG 2.48');
  assert.equal(at('2026-12-14T08:00:00Z'), 'BG 6.35');
});

test('advances once after short and long local days at daylight-saving transitions', () => {
  assert.equal(at('2026-03-08T08:00:00Z'), 'BG 2.47');
  assert.equal(at('2026-03-09T06:59:59Z'), 'BG 2.47');
  assert.equal(at('2026-03-09T07:00:00Z'), 'BG 2.48');

  assert.equal(at('2026-11-01T07:00:00Z'), 'BG 2.48');
  assert.equal(at('2026-11-02T07:59:59Z'), 'BG 2.48');
  assert.equal(at('2026-11-02T08:00:00Z'), 'BG 6.35');
});

test('wraps the sample rotation in order and handles an empty or invalid selection', () => {
  assert.equal(at('2026-12-15T08:00:00Z'), 'BG 2.47');
  assert.equal(at('1970-01-01T07:59:59Z'), 'BG 6.35');
  assert.equal(passageForLocalDay([], new Date()), undefined);
  assert.equal(passageForLocalDay(sampleCitations, new Date(NaN)), undefined);
});
