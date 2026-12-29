import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { loadData, validate } from '../scripts/build.mjs';

const age = () => ({ score: 59, growth: 1.2, preference: 1.6, trend: [0, 100] });
const sample = () => ({
  version: 2,
  generatedAt: '2026-01-02T00:00:00.000Z',
  baseDate: '2026-01-01',
  items: [
    { keyword: '머랭롤', category: '먹거리', what: '무엇', why: '왜', evidenceUrl: 'https://example.com/', weekend: 1.4,
      video: { id: 'c-hmSvuPQzM', title: '제목', channel: '채널' }, artifact: null, ages: [age(), null, age()] },
    { keyword: '왁뿌볼', category: '취미·놀이', what: '무엇', why: '왜', evidenceUrl: '', weekend: null,
      video: null, artifact: { title: '체험', html: '<p>hi</p>' }, ages: [age(), age(), age()] },
  ],
});

test('accepts valid data and drops unknown fields', () => {
  const d = sample();
  d.extra = 1;
  d.items[0].raw = 5;
  const out = validate(d);
  assert.equal('extra' in out, false);
  assert.equal('raw' in out.items[0], false);
  assert.equal(out.items[0].ages[1], null);
});

test('keeps the mark that separates hot items from items that only fill a category', () => {
  const d = sample();
  d.items[0].ages[0].hot = false;
  const [first, second] = validate(d).items;
  assert.equal(first.ages[0].hot, false);
  assert.equal(second.ages[0].hot, true);
});

test('removes links that are not http or https', () => {
  const d = sample();
  d.items[0].evidenceUrl = 'javascript:alert(1)';
  assert.equal(validate(d).items[0].evidenceUrl, '');
});

test('rejects data that would make an empty or broken page', () => {
  const change = (edit) => { const d = sample(); edit(d); return () => validate(d); };
  assert.throws(change((d) => { d.items = []; }));
  assert.throws(change((d) => { d.items[0].video = null; }));
  assert.throws(change((d) => { d.items[0].video.id = 'x" onload="'; }));
  assert.throws(change((d) => { d.items[1].artifact.html = 'x'.repeat(20001); }));
  assert.throws(change((d) => { d.items[0].ages[0].growth = null; }));
  assert.throws(() => validate(null));
});

test('uses sent data before the published data', async () => {
  const out = await loadData({ inputs: { data: gzipSync(JSON.stringify(sample())).toString('base64') } }, 'x/', () => assert.fail('must not fetch'));
  assert.equal(out.baseDate, '2026-01-01');
});

test('a code change keeps the published data, and an outage does not erase it', async () => {
  const ok = async () => ({ ok: true, status: 200, json: async () => sample() });
  assert.equal((await loadData({}, 'x/', ok)).baseDate, '2026-01-01');
  assert.equal(await loadData({}, 'x/', async () => ({ ok: false, status: 404 })), null);
  await assert.rejects(loadData({}, 'x/', async () => ({ ok: false, status: 503 })));
});
