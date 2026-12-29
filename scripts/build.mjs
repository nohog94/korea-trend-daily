// Builds dist/ from site/ and the data that n8n sends with workflow_dispatch.
// Data is never committed and never printed to the public log.
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

const text = (v, max) => {
  if (typeof v !== 'string') throw new Error('Expected text');
  return v.slice(0, max);
};
const number = (v, min, max) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error('Number out of range');
  return v;
};
const list = (v, max) => {
  if (!Array.isArray(v) || v.length > max) throw new Error('Expected a list');
  return v;
};
const link = (v) => {
  try {
    const url = new URL(v);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
};
const video = (v) => {
  if (!v) return null;
  if (!/^[\w-]{11}$/.test(v.id)) throw new Error('Bad video id');
  return { id: v.id, title: text(v.title, 150), channel: text(v.channel, 80) };
};
const artifact = (v) => {
  if (!v) return null;
  // Cutting HTML would break it, so a value that is too long is an error.
  if (typeof v.html !== 'string' || !v.html || v.html.length > 20000) throw new Error('Bad interactive material');
  return { title: text(v.title, 100), html: v.html };
};
const age = (v) => v && {
  hot: v.hot !== false, // false: only good enough to fill the top 10 of its category
  score: number(v.score, 0, 100),
  growth: number(v.growth, 0, 1e6),
  preference: number(v.preference, 0, 1e6),
  trend: list(v.trend, 28).map((n) => number(n, 0, 100)),
};

/** Keeps only known fields. Throws when the data cannot make a useful page. */
export function validate(d) {
  if (d?.version !== 2) throw new Error('Unknown data version');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.baseDate)) throw new Error('Bad baseDate');
  if (Number.isNaN(Date.parse(d.generatedAt))) throw new Error('Bad generatedAt');
  const items = list(d.items, 240).map((r) => {
    const out = {
      keyword: text(r.keyword, 60), category: text(r.category, 20), what: text(r.what, 300), why: text(r.why, 300),
      evidenceUrl: link(r.evidenceUrl), video: video(r.video), artifact: artifact(r.artifact),
      weekend: r.weekend === null ? null : number(r.weekend, 0, 1e6),
      ages: list(r.ages, 3).map((v) => age(v) ?? null),
    };
    if (!out.video && !out.artifact) throw new Error('Item without a video or interactive material');
    if (out.ages.length !== 3) throw new Error('Expected three age groups');
    return out;
  });
  if (!items.some((r) => r.ages.some(Boolean))) throw new Error('No items to show');
  return { version: 2, generatedAt: d.generatedAt, baseDate: d.baseDate, items };
}

/** n8n sends gzip as base64, because GitHub limits the input to 65,535 characters. */
const unpack = (sent) => gunzipSync(Buffer.from(sent, 'base64'), { maxOutputLength: 2_000_000 }).toString('utf8');

/** New data from n8n, or the data that is already on the site when only code changed. */
export async function loadData(event, siteUrl, fetcher = fetch) {
  const sent = event?.inputs?.data;
  if (sent) return validate(JSON.parse(unpack(sent)));
  const res = await fetcher(`${siteUrl}data.json?t=${Date.now()}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Cannot read the current data: HTTP ${res.status}`);
  const current = await res.json();
  return current === null ? null : validate(current);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const data = await loadData(event, process.env.SITE_URL);
  await rm('dist', { recursive: true, force: true });
  await cp('site', 'dist', { recursive: true });
  await writeFile('dist/data.json', JSON.stringify(data));
  console.log(data ? `Built page for ${data.baseDate}` : 'Built page without data');
}
