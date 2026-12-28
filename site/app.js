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
const color = (i) => `var(--a${i})`;

function surgeText(n) {
  if (n >= 1.1) return `평소의 ${times(n)} ▲`;
  if (n <= 0.9) return `평소의 ${Math.round(n * 100)}% ▼`;
  return '평소 수준';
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

function item(row, rank, i, baseDate, showCategory) {
  const name = el('div', { className: 'name' }, row.keyword);
  if (showCategory) name.append(el('small', {}, row.category));
  const fill = el('div', { className: 'fill' });
  fill.style.width = `${row.score}%`;
  fill.style.setProperty('--c', color(i));
  const main = el('div', {}, name,
    el('div', { className: 'score' }, el('div', { className: 'track' }, fill), el('span', {}, `${row.score}점`)),
    el('div', { className: 'facts' }, el('b', {}, surgeText(row.surge)), el('span', {}, `세대 선호 ${times(row.preference)}`)));
  const li = el('li', {}, el('span', { className: 'rank' }, String(rank)), main, spark(row, i, baseDate));
  if (row.news && row.url) {
    li.append(el('a', { className: 'news', href: row.url, target: '_blank', rel: 'noopener noreferrer' }, row.news));
  }
  return li;
}

function gapChart(gaps, ages) {
  const W = Math.max(280, Math.min(1000, $('gaps').clientWidth)), left = 92, right = 20, rowH = 40, top = 28;
  const all = gaps.flatMap((g) => g.values);
  const max = Math.max(2, ...all) * 1.08, min = Math.min(0.5, ...all) / 1.08;
  const x = (v) => left + (Math.log(v / min) / Math.log(max / min)) * (W - left - right);
  const H = top + gaps.length * rowH;
  const root = svg('svg', { class: 'plot', viewBox: `0 0 ${W} ${H}`, height: H, role: 'group', 'aria-label': '세대별 선호 배수 비교. 같은 값이 아래 표에 있습니다.' });
  for (const t of [0.25, 0.5, 1, 2, 4, 8].filter((v) => v >= min && v <= max)) {
    root.append(svg('line', { x1: x(t), x2: x(t), y1: top - 4, y2: H, stroke: t === 1 ? 'var(--axis)' : 'var(--line)' }),
      svg('text', { x: x(t), y: 14, 'text-anchor': 'middle' }, `${t}배`));
  }
  gaps.forEach((g, r) => {
    const y = top + r * rowH + rowH / 2;
    root.append(svg('text', { class: 'label', x: 0, y: y + 5 }, g.keyword),
      svg('line', { x1: x(Math.min(...g.values)), x2: x(Math.max(...g.values)), y1: y, y2: y, stroke: 'var(--axis)', 'stroke-width': 2 }));
    g.values.forEach((v, i) => root.append(svg('circle', { cx: x(v), cy: y, r: 6, fill: color(i), stroke: 'var(--surface)', 'stroke-width': 2 })));
    // The whole row is one target, so close dots stay readable.
    const hit = svg('rect', { x: 0, y: y - rowH / 2, width: W, height: rowH, fill: 'transparent', tabindex: 0, role: 'img',
      'aria-label': `${g.keyword}: ${ages.map((a, i) => `${a} ${times(g.values[i])}`).join(', ')}` });
    const show = () => {
      const box = hit.getBoundingClientRect();
      showTip(ages.map((a, i) => `${a} ${times(g.values[i])}`).join('  ·  '), box.left + box.width / 2, box.top + 4);
    };
    hit.addEventListener('pointermove', show);
    hit.addEventListener('focus', show);
    hit.addEventListener('pointerleave', hideTip);
    hit.addEventListener('blur', hideTip);
    root.append(hit);
  });
  return root;
}

function render(data) {
  const ages = data.ages.map((a) => a.age);
  $('date').textContent = `${dayLabel(data.baseDate, 0)} 검색 기준 · ${new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(new Date(data.generatedAt))} 갱신`;
  if (Date.now() - Date.parse(data.generatedAt) > 36 * 3600e3) {
    $('notice').textContent = '하루 넘게 갱신되지 않았습니다. 아래는 마지막으로 받은 내용입니다.';
    $('notice').hidden = false;
  }

  $('summary').replaceChildren(...data.ages.map((a, i) => {
    const best = a.trends[0] ?? a.topics[0];
    const dot = el('span', { className: 'dot' });
    dot.style.setProperty('--c', color(i));
    return el('div', { className: 'card' }, el('div', {}, dot, `${a.age} 1위`),
      el('div', { className: 'word' }, best.keyword),
      el('div', { className: 'muted' }, `${surgeText(best.surge)} · 세대 선호 ${times(best.preference)}`));
  }));

  const select = (i) => {
    [...$('tabs').children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    const { trends, topics } = data.ages[i];
    $('trends').replaceChildren(...(trends.length
      ? trends.map((r, k) => item(r, k + 1, i, data.baseDate, false))
      : [el('li', { className: 'empty' }, '이 날짜에는 평소보다 검색이 늘어난 급상승 키워드가 없습니다.')]));
    $('topics').replaceChildren(...topics.map((r, k) => item(r, k + 1, i, data.baseDate, true)));
  };
  $('tabs').replaceChildren(...ages.map((a, i) => el('button', { type: 'button', onclick: () => select(i) }, a)));

  $('legend').replaceChildren(...ages.map((a, i) => {
    const dot = el('span', { className: 'dot' });
    dot.style.setProperty('--c', color(i));
    return el('span', {}, dot, a);
  }));
  const head = el('tr', {}, ...['주제', ...ages].map((t) => el('th', { scope: 'col' }, t)));
  $('gapTable').replaceChildren(el('table', {}, el('thead', {}, head),
    el('tbody', {}, ...data.gaps.map((g) => el('tr', {}, el('td', {}, g.keyword), ...g.values.map((v) => el('td', {}, times(v))))))));

  $('content').hidden = false;
  select(0);
  const draw = () => $('gaps').replaceChildren(gapChart(data.gaps, ages));
  draw();
  addEventListener('resize', draw);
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
