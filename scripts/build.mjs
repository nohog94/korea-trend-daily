// Builds dist/ from site/ and the data that n8n sends with workflow_dispatch.
// Data is never committed and never printed to the public log.
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const AGES = ['20대', '30대', '40대'];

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
const row = (r) => ({
  keyword: text(r.keyword, 60),
  category: text(r.category, 20),
  score: number(r.score, 0, 100),
  surge: number(r.surge, 0, 1e6),
  preference: number(r.preference, 0, 1e6),
  trend: list(r.trend, 28).map((n) => number(n, 0, 100)),
  news: text(r.news ?? '', 200),
  url: link(r.url),
});

/** Keeps only known fields. Throws when the data cannot make a useful page. */
export function validate(d) {
  if (d?.version !== 1) throw new Error('Unknown data version');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.baseDate)) throw new Error('Bad baseDate');
  if (Number.isNaN(Date.parse(d.generatedAt))) throw new Error('Bad generatedAt');
  const ages = list(d.ages, 3).map((a, i) => {
    if (a.age !== AGES[i]) throw new Error('Unexpected age group');
    return { age: a.age, trends: list(a.trends, 10).map(row), topics: list(a.topics, 10).map(row) };
  });
  if (ages.length !== 3 || ages.some((a) => !a.topics.length)) throw new Error('Age group without topics');
  const gaps = list(d.gaps, 8).map((g) => {
    const values = list(g.values, 3).map((n) => number(n, 0.001, 1e6));
    if (values.length !== 3) throw new Error('Expected three values');
    return { keyword: text(g.keyword, 60), values };
  });
  return { version: 1, generatedAt: d.generatedAt, baseDate: d.baseDate, ages, gaps };
}

/** New data from n8n, or the data that is already on the site when only code changed. */
export async function loadData(event, siteUrl, fetcher = fetch) {
  const sent = event?.inputs?.data;
  if (sent) return validate(JSON.parse(sent));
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
