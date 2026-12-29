const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const svg = (tag, attrs = {}, content = '') => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.textContent = content;
  return node;
};
const times = (n) => `${n >= 10 ? Math.round(n) : n.toFixed(1)}배`;
const AGES = ['20대', '30대', '40대'];
const CATEGORIES = ['먹거리', '취미·놀이', '볼거리', '음악', '게임', '스포츠', '밈·캐릭터', '가볼 곳'];
const ALL = '전체';
const color = (i) => `var(--a${i})`;

function growthText(n) {
  if (n >= 1.1) return `최근 1주 ${times(n)} ▲`;
  if (n <= 0.9) return `최근 1주 ${times(n)} ▼`;
  return '최근 1주 비슷함';
}

function dayLabel(baseDate, daysAgo) {
  const d = new Date(`${baseDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC' }).format(d);
}

function showTip(text, x, y) {
  const tip = $('tip');
  tip.textContent = text;
  tip.hidden = false;
  const { width } = tip.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, x - width / 2))}px`;
  tip.style.top = `${Math.max(8, y - 44)}px`;
}
const hideTip = () => { $('tip').hidden = true; };

function spark(row, i, baseDate) {
  const W = 96, H = 40, P = 6, last = row.trend.length - 1;
  const x = (k) => P + (k / Math.max(1, last)) * (W - 2 * P);
  const y = (v) => H - P - (v / 100) * (H - 2 * P);
  const peak = row.trend.indexOf(Math.max(...row.trend));
  const root = svg('svg', {
    class: 'spark', viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: 0,
    'aria-label': `${row.keyword} 최근 4주 추이. 최고였던 ${dayLabel(baseDate, last - peak)}을 100으로 볼 때 기준일은 ${row.trend[last]}`,
  });
  const dot = svg('circle', { r: 4, fill: color(i), stroke: 'var(--surface)', 'stroke-width': 2 });
  const cross = svg('line', { y1: 0, y2: H, stroke: 'var(--axis)', visibility: 'hidden' });
  root.append(cross, svg('polyline', {
    points: row.trend.map((v, k) => `${x(k)},${y(v)}`).join(' '),
    fill: 'none', stroke: color(i), 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
  }), dot);
  const place = (k) => { dot.setAttribute('cx', x(k)); dot.setAttribute('cy', y(row.trend[k])); };
  place(last);
  let current = last;
  const show = (k) => {
    current = Math.max(0, Math.min(last, k));
    place(current);
    cross.setAttribute('x1', x(current)); cross.setAttribute('x2', x(current)); cross.setAttribute('visibility', 'visible');
    const box = root.getBoundingClientRect();
    showTip(`${row.trend[current]} · ${dayLabel(baseDate, last - current)}`, box.left + x(current), box.top);
  };
  const reset = () => { place(last); current = last; cross.setAttribute('visibility', 'hidden'); hideTip(); };
  root.addEventListener('pointermove', (e) => {
    show(Math.round(((e.clientX - root.getBoundingClientRect().left - P) / (W - 2 * P)) * last));
  });
  root.addEventListener('pointerleave', reset);
  root.addEventListener('focus', () => show(last));
  root.addEventListener('blur', reset);
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(current - 1);
    else if (e.key === 'ArrowRight') show(current + 1);
    else return;
    e.preventDefault();
  });
  return root;
}

// The interactive material is written by AI. It runs in a frame that cannot read this page or use the network.
const FRAME_HEAD = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark">
<style>:root{--ink:#191919;--muted:#666;--line:#e7e7e7;--surface:#fff;--accent:#c2410c}
@media(prefers-color-scheme:dark){:root{--ink:#efefef;--muted:#9c9c9c;--line:#303030;--surface:#262626;--accent:#f59e6b}}
*{box-sizing:border-box}body{margin:0;padding:12px;display:flow-root;color:var(--ink);font:16px/1.5 system-ui,"Malgun Gothic",sans-serif;word-break:keep-all}</style>
<script>addEventListener('DOMContentLoaded',()=>new ResizeObserver(()=>parent.postMessage({height:document.body.getBoundingClientRect().height},'*')).observe(document.body))</script></head><body>`;

addEventListener('message', (e) => {
  const frame = [...document.querySelectorAll('.play-area')].find((f) => f.contentWindow === e.source);
  const height = Number(e.data?.height);
  if (frame && height > 0) frame.style.height = `${Math.min(900, Math.max(160, Math.ceil(height) + 2))}px`;
});

function material(row) {
  if (row.video) {
    const { id, title, channel } = row.video;
    const box = el('button', { type: 'button', className: 'video', ariaLabel: `영상 재생: ${title}` },
      el('img', { src: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, alt: '', loading: 'lazy' }), el('span', { className: 'play' }, '▶'));
    box.onclick = () => {
      const player = el('div', { className: 'video' }, el('iframe', {
        src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`, title, allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', referrerPolicy: 'strict-origin-when-cross-origin',
      }));
      box.replaceWith(player);
    };
    return [box, el('a', { className: 'muted', href: `https://www.youtube.com/watch?v=${id}`, target: '_blank', rel: 'noopener noreferrer' }, `${title} · ${channel}`)];
  }
  const frame = el('iframe', { className: 'play-area', title: `${row.keyword} 체험 자료: ${row.artifact.title}` });
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.loading = 'lazy';
  frame.srcdoc = FRAME_HEAD + row.artifact.html;
  return [frame];
}

/** The top 10 of one age group. The list of all categories takes only hot items; a category also uses the others to fill 10. */
function topTen(items, i, category) {
  return items.filter((r) => r.ages[i] && (category === ALL ? r.ages[i].hot : r.category === category))
    .sort((a, b) => b.ages[i].hot - a.ages[i].hot || b.ages[i].score - a.ages[i].score)
    .slice(0, 10);
}

function sharedWith(row, items, i, category) {
  const others = AGES.filter((_, k) => k !== i && topTen(items, k, category).includes(row));
  return others.length ? `${others.join('·')}도 함께` : `${AGES[i]}만`;
}

function item(row, rank, i, shared, baseDate) {
  const age = row.ages[i];
  const facts = el('div', { className: 'facts' }, el('b', {}, growthText(age.growth)), el('span', {}, `세대 선호 ${times(age.preference)}`));
  if (row.weekend !== null) facts.append(el('span', {}, `쉬는 날 ${times(row.weekend)}`));
  if (row.evidenceUrl) facts.append(el('a', { href: row.evidenceUrl, target: '_blank', rel: 'noopener noreferrer' }, '유행 근거'));
  const li = el('li', { className: 'card item' },
    el('div', { className: 'head' },
      el('div', {}, el('span', { className: 'muted' }, `${row.category} · ${shared}`), el('h2', {}, el('span', {}, String(rank)), row.keyword)),
      spark({ keyword: row.keyword, trend: age.trend }, i, baseDate)),
    el('p', {}, row.what), el('p', { className: 'why' }, row.why), ...material(row), facts);
  li.style.setProperty('--c', color(i));
  return li;
}

function render(data) {
  $('date').textContent = `${dayLabel(data.baseDate, 0)} 검색 기준 · ${new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(new Date(data.generatedAt))} 갱신`;
  if (Date.now() - Date.parse(data.generatedAt) > 36 * 3600e3) {
    $('notice').textContent = '하루 넘게 갱신되지 않았습니다. 아래는 마지막으로 받은 내용입니다.';
    $('notice').hidden = false;
  }

  let age = 0;
  let category = ALL;
  const buttons = (names, isOn, pick) => names.map((name, k) => {
    const b = el('button', { type: 'button', onclick: () => { pick(name, k); draw(); } }, name);
    b.setAttribute('aria-pressed', String(isOn(name, k)));
    return b;
  });
  const draw = () => {
    const categories = [ALL, ...CATEGORIES.filter((name) => topTen(data.items, age, name).length)];
    if (!categories.includes(category)) category = ALL;
    const focused = document.activeElement?.closest('.tabs, .chips') ? document.activeElement.textContent : null;
    $('tabs').replaceChildren(...buttons(AGES, (_, k) => k === age, (_, k) => { age = k; }));
    $('chips').replaceChildren(...buttons(categories, (name) => name === category, (name) => { category = name; }));
    if (focused) [...document.querySelectorAll('.tabs button, .chips button')].find((b) => b.textContent === focused)?.focus();
    const cards = topTen(data.items, age, category);
    $('items').replaceChildren(...(cards.length
      ? cards.map((r, k) => item(r, k + 1, age, sharedWith(r, data.items, age, category), data.baseDate))
      : [el('li', { className: 'empty' }, '이 세대에서 검색이 확인된 것이 없습니다.')]));
  };
  $('content').hidden = false;
  draw();
}

try {
  const res = await fetch(`data.json?t=${Date.now()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data) render(data);
  else $('date').textContent = '아직 받은 데이터가 없습니다. n8n에서 첫 실행을 마치면 표시됩니다.';
} catch {
  $('date').textContent = '데이터를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.';
}
