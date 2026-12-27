import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData, validate } from '../scripts/build.mjs';

const row = { keyword: '영화', category: '여가', score: 59, surge: 1.2, preference: 1.6, trend: [0, 100], news: '', url: '' };
const sample = () => ({
  version: 1,
  generatedAt: '2026-01-02T00:00:00.000Z',
  baseDate: '2026-01-01',
  ages: ['20대', '30대', '40대'].map((age) => ({ age, trends: [], topics: [{ ...row }] })),
  gaps: [{ keyword: '헬스', values: [2, 1, 0.8] }],
});

test('accepts valid data and drops unknown fields', () => {
  const d = sample();
  d.extra = 1;
  d.ages[0].topics[0].raw = 5;
  const out = validate(d);
  assert.equal('extra' in out, false);
  assert.equal('raw' in out.ages[0].topics[0], false);
});

test('removes links that are not http or https', () => {
  const d = sample();
  d.ages[0].topics[0].url = 'javascript:alert(1)';
  assert.equal(validate(d).ages[0].topics[0].url, '');
});

test('rejects data that would make an empty or broken page', () => {
  const empty = sample();
  empty.ages[1].topics = [];
  assert.throws(() => validate(empty));
  const nan = sample();
  nan.ages[0].topics[0].surge = null;
  assert.throws(() => validate(nan));
  assert.throws(() => validate(null));
});

test('uses sent data before the published data', async () => {
  const out = await loadData({ inputs: { data: JSON.stringify(sample()) } }, 'x/', () => assert.fail('must not fetch'));
  assert.equal(out.baseDate, '2026-01-01');
});

test('a code change keeps the published data, and an outage does not erase it', async () => {
  const ok = async () => ({ ok: true, status: 200, json: async () => sample() });
  assert.equal((await loadData({}, 'x/', ok)).baseDate, '2026-01-01');
  assert.equal(await loadData({}, 'x/', async () => ({ ok: false, status: 404 })), null);
  await assert.rejects(loadData({}, 'x/', async () => ({ ok: false, status: 503 })));
});
