// 교사 화면: 학생 카드와 단원평가. 점수와 메모는 교사 로그인으로만 읽고 쓴다
import { STAGES, byId, today } from './stages.js';
import { $, $$, esc, app, mem, rod, took, toast } from './ui.js';
import { calendar, notebook } from './records.js';
import { MISTAKES } from './calc.js';
import { say } from './api.js';
import { koButton, bindKo } from './hangul.js';
import { recent, remedy } from './practice.js';

export const md = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
const newId = () => Date.now().toString(36);
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1);
const round = (n) => Math.round(n * 10) / 10;
const termAt = (date) => { const m = Number(date.slice(5, 7)); return m >= 3 && m <= 8 ? 1 : 2; };
const dayOf = (t) => t.date || today(new Date(parseInt(t.id, 36))); // 날짜가 없으면 추가한 날로 친다
/** 학기를 고르기 전에 넣은 평가: 이름 앞의 '4-2 /'에서 학기를 읽고 떼어 낸다. 없으면 날짜로 정한다 */
export const tidy = (t) => {
  if (t.term) return t;
  const m = /^\s*[3-6]\s*-\s*([12])(?!\d)\s*(?:학기)?\s*[/,:]?\s*(.+)$/.exec(t.name);
  return m ? { ...t, term: Number(m[1]), name: m[2] } : { ...t, term: termAt(dayOf(t)) };
};
/** 평가 차례: 학기, 담임이 정한 순서, 날짜순 */
export const inOrder = (tests) => {
  const key = dayOf;
  return tests.map(tidy).sort((a, b) => a.term - b.term || (a.seq || 1e9) - (b.seq || 1e9) || key(a).localeCompare(key(b)) || a.id.localeCompare(b.id));
};
/** 지난번에 고른 학기. 처음이면 마지막 평가의 학기, 평가도 없으면 오늘 날짜로 */
const lastTerm = (T) => mem.get('term') || inOrder(T.tests).at(-1)?.term || termAt(today());
/** 지금 보는 학기. 0은 전체 */
const viewTerm = (T) => mem.get('termView') ?? lastTerm(T);
const pickTerm = (n) => { mem.set('termView', n); if (n) mem.set('term', n); };
const termSeg = (T) => `<div class="seg" role="group" aria-label="볼 학기">${[[1, '1학기'], [2, '2학기'], [0, '전체']].map(([n, w]) => `<button type="button" data-view="${n}" aria-pressed="${n === viewTerm(T)}">${w}</button>`).join('')}</div>`;
const inView = (T, list) => { const n = viewTerm(T); return n ? list.filter((t) => t.term === n) : list; };
const bindTerm = (draw) => $$('[data-view]').forEach((b) => { b.onclick = () => { pickTerm(Number(b.dataset.view)); draw(); $(`[data-view="${b.dataset.view}"]`).focus({ preventScroll: true }); }; });
/** 화면에 보일 점수. 맞은 개수로 넣은 평가는 100점으로 바꾼다 */
export const shown = (t, v) => round(t.unit === 'count' ? v / t.max * 100 : v);
const maxOf = (t) => (t.unit === 'count' ? `${t.max}문제` : t.max === 100 ? '' : `${t.max}점 만점`);
/** 점수 글을 수로. 빈칸은 null, 잘못 쓴 것은 NaN */
export const scoreOf = (t, max) => { const s = String(t).trim(); if (!s) return null; const n = /^\d{1,4}(\.\d)?$/.test(s) ? Number(s) : NaN; return n <= max ? n : NaN; };
/** 더 쓸 숫자가 없는 점수인지. 만점이 100이면 75와 100은 끝, 7과 10은 뒤에 더 쓸 수 있다 */
export const full = (t, max) => { const n = scoreOf(t, max); return n !== null && !Number.isNaN(n) && (String(t).includes('.') || n === 0 || n * 10 > max); };
/** 평가 하나의 반 평균(만점 그대로). 명단에서 쓰는 학생만 */
export const average = (test, kids) => { const v = kids.filter((k) => k.active).map((k) => test.scores[k.no]).filter((x) => x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
/** 꺾은선에 쓸 점들. 만점이 달라도 견줄 수 있게 100점 기준으로 바꾼다 */
export const pointsOf = (tests, kids, no) => inOrder(tests).map((t) => { const avg = average(t, kids), s = t.scores[no]; return { id: t.id, name: t.name, term: t.term, date: t.date, max: t.max, unit: t.unit, raw: s, score: s === undefined ? null : shown(t, s), avgScore: avg === null ? null : shown(t, avg), me: s === undefined ? null : s / t.max * 100, avg: avg === null ? null : avg / t.max * 100}; });

// ---------- 꺾은선 그래프 ----------
export function scoreChart(host, pts, name) {
  const draw = () => {
    const W = Math.max(280, host.clientWidth), H = 260, L = 38, R = 58, T = 22, B = 46, n = pts.length;
    const x = (i) => (n === 1 ? (L + W - R) / 2 : L + 14 + i * (W - L - R - 14) / (n - 1)), y = (v) => T + (100 - v) * (H - T - B) / 100, slot = n === 1 ? W / 2 : (W - L - R) / (n - 1);
    const line = (key) => { const seg = [[]]; pts.forEach((p, i) => { if (p[key] === null) seg.push([]); else seg.at(-1).push(`${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`); }); return seg.filter((s) => s.length > 1).map((s) => `<polyline class="${key}" points="${s.join(' ')}"/>`).join(''); };
    const cut = (t, w) => { const m = Math.max(2, Math.floor(w / 13)); return t.length > m ? `${t.slice(0, m - 1)}…` : t; }, every = Math.ceil(44 / slot);
    const last = pts.findLastIndex((p) => p.me !== null), lastAvg = pts.findLastIndex((p) => p.avg !== null), low = pts.reduce((a, p, i) => (p.me !== null && (a < 0 || p.me < pts[a].me) ? i : a), -1);
    // 끝에 붙는 이름 둘이 겹치지 않게 벌린다
    let a = last >= 0 ? y(pts[last].me) : 0, b = lastAvg >= 0 ? y(pts[lastAvg].avg) : 0;
    if (last >= 0 && lastAvg >= 0 && Math.abs(a - b) < 17) { const mid = (a + b) / 2, up = a <= b ? -1 : 1; a = mid + up * 8.5; b = mid - up * 8.5; }
    host.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(name)} 학생의 단원평가 점수 변화. 값은 아래 표에 있어요.">
      ${[0, 20, 40, 60, 80, 100].map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
      ${pts.map((p, i) => (i % every ? '' : `<text class="tick" x="${x(i)}" y="${H - B + 20}" text-anchor="middle">${esc(cut(p.name, slot * every))}<title>${esc(p.name)}</title></text><text class="tick" x="${x(i)}" y="${H - B + 37}" text-anchor="middle">${p.date ? `${Number(p.date.slice(5, 7))}/${Number(p.date.slice(8, 10))}` : ''}</text>`)).join('')}
      <line class="hair" y1="${T}" y2="${H - B}" hidden/>${line('avg')}${line('me')}
      ${pts.map((p, i) => `${p.avg === null ? '' : `<circle class="avg" cx="${x(i)}" cy="${y(p.avg)}" r="3"/>`}${p.me === null ? '' : `<circle class="me" cx="${x(i)}" cy="${y(p.me)}" r="5"/>`}`).join('')}
      ${low >= 0 && low !== last ? `<text class="val" x="${x(low)}" y="${Math.min(H - B - 4, y(pts[low].me) + 20)}" text-anchor="middle">${round(pts[low].me)}</text>` : ''}
      ${last >= 0 ? `<text class="val" x="${x(last) + 10}" y="${a + 5}">${round(pts[last].me)}점</text>` : ''}${lastAvg >= 0 ? `<text class="tick" x="${x(lastAvg) + 10}" y="${b + 5}">평균</text>` : ''}</svg><div class="tip" hidden></div>`;
    const hair = $('.hair', host), tip = $('.tip', host), off = () => { hair.setAttribute('hidden', ''); tip.hidden = true; };
    host.onpointermove = host.onpointerdown = (e) => {
      const px = e.clientX - host.getBoundingClientRect().left, i = pts.reduce((m, _, k) => (Math.abs(x(k) - px) < Math.abs(x(m) - px) ? k : m), 0), p = pts[i];
      hair.removeAttribute('hidden'); hair.setAttribute('x1', x(i)); hair.setAttribute('x2', x(i));
      tip.hidden = false; tip.innerHTML = `<b>${esc(p.name)}</b>${p.date ? `<span>${md(p.date)}</span>` : ''}<span>${p.me === null ? '점수 없음' : p.unit === 'count' ? `${p.score}점 (${p.max}문제 중 ${p.raw})` : `${p.score}점${p.max === 100 ? '' : ` / ${p.max}점`}`}</span><span>반 평균 ${p.avg === null ? '없음' : `${p.avgScore}점`}</span>`;
      tip.style.left = `${Math.min(W - tip.offsetWidth - 4, Math.max(4, x(i) + (x(i) > W / 2 ? -tip.offsetWidth - 12 : 12)))}px`;
    };
    host.onpointerleave = off;
  };
  let w = 0;
  new ResizeObserver(() => { if (host.isConnected && host.clientWidth !== w) { w = host.clientWidth; draw(); } }).observe(host);
}

// ---------- 단원평가 (반 전체) ----------
export function testsView(T) {
  if (T.test) return editView(T);
  const tests = inView(T, inOrder(T.tests)), v = viewTerm(T), kids = T.kids.filter((k) => k.active);
  return `<div class="head"><div><h1>단원평가</h1><p class="soft">평가 이름을 누르면 점수를 고치고, 학생 이름을 누르면 학생 카드가 열려요.</p></div><div class="row">${tests.length > 1 ? '<button class="btn" id="test-order">순서 바꾸기</button>' : ''}<button class="btn main" id="test-new">새 평가 추가</button></div></div>
  ${T.tests.length ? termSeg(T) : ''}
    ${tests.length ? `<div class="sheet" tabindex="0" role="region" aria-label="단원평가 점수표"><table><thead><tr><th>학생</th>${tests.map((t) => `<th><button class="link" data-test="${esc(t.id)}">${esc(t.name)}</button><small>${[v ? '' : `${t.term}학기`, t.date && md(t.date), maxOf(t)].filter(Boolean).join(', ')}</small></th>`).join('')}</tr></thead>
    <tbody>${kids.map((k) => `<tr><th><button class="link" data-card="${Number(k.no)}">${Number(k.no)} ${esc(k.name)}</button></th>${tests.map((t) => `<td>${t.scores[k.no] === undefined ? '<span class="soft">없음</span>' : `${shown(t, t.scores[k.no])}${t.unit === 'count' ? ` <span class="soft small">${t.scores[k.no]}개</span>` : ''}`}</td>`).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><th>반 평균</th>${tests.map((t) => { const a = average(t, kids); return `<td>${a === null ? '' : shown(t, a)}</td>`; }).join('')}</tr></tfoot></table></div>`
    : T.tests.length ? `<p class="empty">${v}학기에 넣은 평가가 없어요.</p>` : '<p class="empty">아직 넣은 평가가 없어요. 새 평가를 추가하면 반 전체 점수를 한 번에 넣을 수 있어요.</p>'}`;
}
function editView(T) {
  const t = T.test, count = t.unit === 'count', kids = T.kids.filter((k) => k.active);
  return `<form id="test" class="testform" novalidate><div class="head"><div><h1>${t.fresh ? '새 평가 추가' : '점수 고치기'}</h1><p class="soft">점수를 쓰면 다음 학생으로 저절로 넘어가요. 바로 넘어가지 않으면 엔터를 눌러요. 엑셀에서 점수 칸을 복사해 첫 학생 칸에 붙여 넣어도 돼요.</p></div></div>
    <div class="seg term" role="group" aria-label="학기">${[1, 2].map((n) => `<button type="button" data-term="${n}" aria-pressed="${n === t.term}">${n}학기</button>`).join('')}</div>
    <div class="tri"><label class="field"><span>평가 이름 ${koButton('t-name')}</span><input id="t-name" maxlength="40" value="${esc(t.name)}" placeholder="예: 3단원 곱셈과 나눗셈"></label><label class="field"><span>날짜 <small class="soft">안 써도 돼요</small></span><input id="t-date" type="date" value="${esc(t.date)}"></label><label class="field"><span id="t-unit">${count ? '전체 문제 수' : '만점'}</span><input id="t-max" inputmode="numeric" value="${esc(t.max)}"></label></div>
    <div class="how"><div class="seg" role="group" aria-label="점수 넣는 방법"><button type="button" data-unit="" aria-pressed="${!count}">점수로 넣기</button><button type="button" data-unit="count" aria-pressed="${count}">맞은 개수로 넣기</button></div><p class="soft small" id="t-how"></p></div>
    <div class="marks">${kids.map((k) => `<label><span>${Number(k.no)} ${esc(k.name)}</span><output class="soft small"></output><input data-score="${Number(k.no)}" inputmode="decimal" autocomplete="off" value="${esc(t.scores[k.no] ?? '')}"></label>`).join('')}</div>
    <p class="soft small">시험을 안 본 학생은 비워 두세요. 평균에서 빠져요.</p><p class="err" role="alert"></p>
    <div class="row"><div class="row"><button class="btn main">저장</button><button type="button" class="btn" id="t-cancel">취소</button></div>${t.fresh ? '' : '<button type="button" class="btn" id="t-del">이 평가 지우기</button>'}</div></form>`;
}
/** 처음 누르면 되묻고, 한 번 더 눌러야 지운다 */
const twice = (b, ask, go) => { b.onclick = () => { if (b.dataset.sure) { b.disabled = true; go().catch(() => { b.disabled = false; }); return; } b.dataset.sure = 1; b.textContent = ask; b.classList.add('danger'); }; };
export function bindTests(T, { call, draw, open }) {
  $$('[data-card]').forEach((b) => { b.onclick = () => open(Number(b.dataset.card)); });
  $$('[data-test]').forEach((b) => { b.onclick = () => { T.test = structuredClone(tidy(T.tests.find((t) => t.id === b.dataset.test))); draw(); scrollTo(0, 0); }; });
  bindTerm(draw);
  if ($('#test-order')) $('#test-order').onclick = () => orderTests(T, { call, draw });
  if ($('#test-new')) $('#test-new').onclick = () => { T.test = { id: newId(), term: lastTerm(T), name: '', date: '', max: 100, scores: {}, fresh: true }; draw(); scrollTo(0, 0); $('#t-name').focus(); };
  const f = $('#test'); if (!f) return;
  bindKo(f);
  const cells = $$('[data-score]'), err = $('.err');
  let from = -1; // 방금 저절로 넘어온 앞 칸
  // 맞은 개수로 넣을 때는 칸 옆에 100점으로 바꾼 점수를 보여 준다
  let unit = T.test.unit || '', term = T.test.term;
  $$('[data-term]').forEach((b) => { b.onclick = () => { term = Number(b.dataset.term); T.dirty = true; $$('[data-term]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; });
  const convert = () => {
    const max = Number($('#t-max').value), count = unit === 'count';
    $('#t-unit').textContent = count ? '전체 문제 수' : '만점';
    $('#t-how').textContent = count ? `맞은 개수를 쓰면 100점으로 바꿔 줘요.${max >= 1 && max % 1 === 0 ? ` ${max}문제 중 ${Math.ceil(max * 0.75)}개를 맞으면 ${shown({ unit, max }, Math.ceil(max * 0.75))}점이에요.` : ''}` : '';
    $$('[data-unit]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.unit === unit));
    cells.forEach((c) => { const v = scoreOf(c.value, max); c.previousElementSibling.textContent = count && v !== null && !Number.isNaN(v) ? `${shown({ unit, max }, v)}점` : ''; });
  };
  $$('[data-unit]').forEach((b) => { b.onclick = () => { if (unit === b.dataset.unit) return; unit = b.dataset.unit; const m = $('#t-max'); if (unit === 'count' && m.value === '100') m.value = 20; else if (!unit && m.value === '20') m.value = 100; T.dirty = true; convert(); }; });
  convert();
  f.oninput = (e) => { T.dirty = true; e.target.classList.remove('bad'); convert(); };
  cells.forEach((c, i) => {
    c.addEventListener('input', (e) => {
      from = -1;
      if (e.isComposing || !/^insert(Text|CompositionText)$/.test(e.inputType) || c.selectionStart !== c.value.length || !cells[i + 1] || !full(c.value, Number($('#t-max').value))) return;
      cells[i + 1].focus(); cells[i + 1].select(); from = i;
    });
    // 75.5처럼 소수점을 이어 쓰면 앞 칸으로 돌아가서 붙인다
    c.addEventListener('beforeinput', (e) => {
      if (e.data !== '.' || from !== i - 1 || from < 0 || cells[from].value.includes('.')) return;
      e.preventDefault(); const p = cells[from]; p.value += '.'; p.focus(); p.setSelectionRange(p.value.length, p.value.length); from = -1;
    });
    c.addEventListener('pointerdown', () => { from = -1; });
    c.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); (cells[i + 1] || $('.btn.main', f)).focus(); cells[i + 1]?.select(); } };
    c.onpaste = (e) => { const list = e.clipboardData.getData('text').replace(/\r?\n$/, '').split(/\r?\n/); if (list.length < 2) return; e.preventDefault(); list.forEach((v, k) => { if (cells[i + k]) cells[i + k].value = v.split('\t').at(-1).trim(); }); T.dirty = true; convert(); };
  });
  const leave = () => { T.test = null; T.dirty = false; draw(); scrollTo(0, 0); };
  $('#t-cancel').onclick = leave;
  if ($('#t-del')) twice($('#t-del'), '점수도 모두 지워져요. 정말 지우기', async () => { T.tests = (await call('deleteTest', { id: T.test.id })).tests; leave(); toast('평가를 지웠어요'); });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const name = $('#t-name').value.trim(), date = $('#t-date').value, max = Number($('#t-max').value), scores = {}, b = $('.btn.main', f);
    // 화면에 없는(쓰지 않는) 학생의 점수는 그대로 둔다
    for (const [no, v] of Object.entries(T.test.scores)) if (!cells.some((c) => c.dataset.score === no)) scores[no] = v;
    if (!name) { err.textContent = '평가 이름을 넣어 주세요.'; $('#t-name').focus(); return; }
    if ($('#t-date').validity.badInput) { err.textContent = '날짜를 끝까지 쓰거나 비워 주세요.'; $('#t-date').focus(); return; }
    if (!(max >= 1 && max <= 1000) || max % 1) { err.textContent = `${unit ? '전체 문제 수는' : '만점은'} 1부터 1000까지 넣어 주세요.`; $('#t-max').focus(); return; }
    let bad; for (const c of cells) { const v = scoreOf(c.value, max); c.classList.toggle('bad', Number.isNaN(v)); if (Number.isNaN(v)) bad ||= c; else if (v !== null) scores[c.dataset.score] = v; }
    if (bad) { err.textContent = `빨간 칸을 고쳐 주세요. 0부터 ${max}까지 넣을 수 있어요.`; bad.focus(); return; }
    if (!Object.keys(scores).length) { err.textContent = '점수를 한 명 이상 넣어 주세요.'; cells[0]?.focus(); return; }
    b.disabled = true;
    try { T.tests = (await call('saveTest', { test: { id: T.test.id, name, date, max, unit, term, seq: T.test.seq || 0, scores } })).tests; pickTerm(term); leave(); toast('점수를 저장했어요'); } catch { b.disabled = false; }
  };
}

/** 평가 순서 바꾸기: 반 전체에 똑같이 적용된다 */
function orderTests(T, { call, draw }) {
  const d = document.createElement('dialog'), all = inOrder(T.tests), v = viewTerm(T); let list = inView(T, all);
  const wall = (i, j) => !list[j] || list[i].term !== list[j].term; // 다른 학기로는 넘어가지 않는다
  d.innerHTML = '<form><h2></h2><p class="soft">위에 있는 평가가 그래프 왼쪽에 나와요. 반 전체에 똑같이 적용돼요.</p><ol class="order"></ol><div class="row"><button type="button" class="btn" id="o-date">날짜순으로</button><div class="row"><button type="button" class="btn" id="o-close">취소</button><button class="btn main">저장</button></div></div></form>';
  $('h2', d).textContent = `${v ? `${v}학기 ` : ''}평가 순서 바꾸기`;
  const show = (at, up) => {
    $('.order', d).innerHTML = list.map((t, i) => `<li><span><b>${esc(t.name)}</b>${v ? '' : ` <small class="soft">${t.term}학기</small>`}${t.date ? ` <small class="soft">${md(t.date)}</small>` : ''}</span><button type="button" class="btn" data-up="${i}" aria-label="${esc(t.name)} 위로" ${wall(i, i - 1) ? 'disabled' : ''}>▲</button><button type="button" class="btn" data-down="${i}" aria-label="${esc(t.name)} 아래로" ${wall(i, i + 1) ? 'disabled' : ''}>▼</button></li>`).join('');
    const move = (i, j) => { [list[i], list[j]] = [list[j], list[i]]; show(j, j < i); };
    $$('[data-up]', d).forEach((b) => { b.onclick = () => move(Number(b.dataset.up), Number(b.dataset.up) - 1); });
    $$('[data-down]', d).forEach((b) => { b.onclick = () => move(Number(b.dataset.down), Number(b.dataset.down) + 1); });
    if (at !== undefined) ($(`[data-${up ? 'up' : 'down'}="${at}"]:enabled`, d) || $(`[data-${up ? 'down' : 'up'}="${at}"]`, d)).focus();
  };
  show(); document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  $('#o-close', d).onclick = () => d.close();
  $('#o-date', d).onclick = () => { list = inOrder(list.map((t) => ({ ...t, seq: 0 }))); show(); };
  $('form', d).onsubmit = async (e) => { e.preventDefault(); const b = $('.main', d); let n = 0; b.disabled = true; try { T.tests = (await call('orderTests', { ids: all.map((t) => (list.some((x) => x.id === t.id) ? list[n++] : t).id) })).tests; d.close(); draw(); toast('순서를 바꿨어요'); } catch { b.disabled = false; } };
}

// ---------- 학생 카드 ----------
export function cardView(T, k, { adviceOf, moreButton }) {
  const r = T.rec, from = new Date(); from.setDate(from.getDate() - 28);
  const days = r.days.filter((d) => d.date >= today(from)), sum = (f) => days.reduce((a, d) => a + f(d), 0), plus = Object.entries(r.extra || {}).filter(([d]) => d >= today(from)).reduce((a, [, n]) => a + n, 0);
  const facts = [['푼 날', `${days.length}일`], ['한 번에 맞힘', days.length ? `${Math.round(100 * sum((d) => d.score) / sum((d) => d.total))}%` : '없음'], ['하루 걸린 시간', days.length ? took(Math.round(sum((d) => d.ms) / days.length / 1000)) : '없음'], ['더 푼 문제', `${plus}개`]];
  const every = pointsOf(T.tests, T.kids, k.no), pts = inView(T, every), v = viewTerm(T), live = T.kids.filter((x) => x.active || x.no === k.no), at = live.findIndex((x) => x.no === k.no), prev = live[at - 1], next = live[at + 1];
  const weak = adviceOf(k).weak, rc = recent(T.stats?.[k.no]), slips = {}; for (const x of Object.values(rc)) for (const [m, n] of Object.entries(x.m)) if (MISTAKES[m]) slips[m] = (slips[m] || 0) + n;
  const top = Object.entries(slips).sort((a, b) => b[1] - a[1]).slice(0, 4), behind = every.filter((p) => p.me !== null && p.avg - p.me >= 10).sort((a, b) => (b.avg - b.me) - (a.avg - a.me)).slice(0, 3), types = STAGES.filter((s) => rc[s.id]);
  return `<div class="cardtop"><button class="link" id="c-back">명단으로</button><div class="row"><button class="btn" data-go="${prev?.no ?? ''}" ${prev ? '' : 'disabled'}>앞 학생</button><button class="btn" data-go="${next?.no ?? ''}" ${next ? '' : 'disabled'}>다음 학생</button><button class="btn" id="c-set">학생 설정</button></div></div>
  <h1>${Number(k.no)}번 ${esc(k.name)}</h1>
  <div class="cards">
    <section class="span"><h2>보충이 필요한 부분</h2>
      ${weak.length ? `<div class="need">${weak.map((x) => { const s = byId[x.s]; return `<article>${rod(s)}<div><b>${esc(s.name)}</b><p>최근 ${x.n}문제 가운데 ${x.ok}문제를 한 번에 맞혔어요.${x.slip ? ` ${MISTAKES[x.slip][0]} 실수가 많아요.` : ''}${x.more ? ' 문제를 더 넣고 있어요.' : ''}</p></div>${x.more ? '<span></span>' : moreButton(k, x)}</article>`; }).join('')}</div>` : `<p class="soft">${types.length ? '매일 연산에서 눈에 띄게 약한 계산은 없어요.' : '매일 연산 기록이 쌓이면 약한 계산을 찾아 여기에 보여 줘요.'}</p>`}
      ${top.length ? `<p><b>자주 하는 실수</b> ${top.map(([m, n]) => `${esc(MISTAKES[m][0])} ${n}문제`).join(', ')}</p>` : ''}
      ${behind.length ? `<p><b>반 평균보다 10점 이상 낮은 평가</b> ${behind.map((p) => `${p.term}학기 ${esc(p.name)} ${p.score}점(평균 ${p.avgScore}점)`).join(', ')}</p>` : ''}</section>
    <section><h2>매일 연산 <span class="soft small">최근 4주</span></h2><dl class="facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><div id="c-cal"></div></section>
    <section><h2>계산마다 한 번에 맞힌 비율</h2>${types.length ? `<div class="bars one">${types.map((s) => { const { n, ok } = rc[s.id]; return `<div class="${weak.some((x) => x.s === s.id) ? 'weak' : ''}"><span>${esc(s.name)}</span><i style="--c:var(--${s.op});--p:${Math.round(100 * ok / n)}%"></i><small>${n}문제 중 ${ok}</small></div>`; }).join('')}</div>` : '<p class="soft">아직 푼 문제가 없어요.</p>'}${types.length ? fixView(k, remedy(rc), moreButton) : ''}</section>
    <section class="span"><div class="row"><h2>단원평가 <span class="soft small">100점 기준</span></h2><div class="row">${pts.length > 1 ? '<button class="btn" id="c-order">순서 바꾸기</button>' : ''}<button class="btn" id="c-test">새 평가 추가</button></div></div>${every.length ? termSeg(T) : ''}
    ${pts.length ? `<div class="legend"><span class="me">${esc(k.name)}</span><span class="avg">반 평균</span></div><div class="chart" id="c-chart"></div>
      <div class="sheet"><table class="mine"><thead><tr><th>평가</th><th>날짜</th><th>점수</th><th>반 평균</th></tr></thead><tbody>${pts.map((p) => `<tr><th>${esc(p.name)}${v ? '' : ` <small class="soft">${p.term}학기</small>`}</th><td>${p.date ? md(p.date) : ''}</td><td><input data-one="${esc(p.id)}" inputmode="decimal" autocomplete="off" value="${p.raw ?? ''}" aria-label="${esc(p.name)} ${p.unit === 'count' ? '맞은 개수' : '점수'}"> / ${p.max}${p.unit === 'count' ? `문제${p.score === null ? '' : ` <b>${p.score}점</b>`}` : ''}</td><td>${p.avgScore ?? ''}</td></tr>`).join('')}</tbody></table></div><p class="soft small">점수를 고치면 바로 저장돼요.</p>` : every.length ? `<p class="soft">${v}학기에 넣은 평가가 없어요.</p>` : '<p class="soft">아직 넣은 평가가 없어요. 새 평가를 추가하면 점수 변화를 꺾은선으로 보여 줘요.</p>'}</section>
    <section><h2>교사 메모</h2><form id="memo-f" class="memo"><textarea id="c-memo" rows="3" maxlength="2000" placeholder="수업 태도, 상담 내용, 보충 계획 등" aria-label="새 메모">${esc(T.drafts[k.no]?.text || '')}</textarea><div class="row"><span class="soft small">점수와 메모는 선생님 화면에만 보여요. ${koButton('c-memo')}</span><button class="btn main">${T.drafts[k.no]?.id ? '고친 메모 저장' : '메모 저장'}</button></div></form>
      <ul class="memos">${[...r.memos || []].sort((a, b) => byDate(b, a)).map((m) => `<li><time>${md(m.date)}</time><p>${esc(m.text)}</p><div><button class="link" data-edit="${esc(m.id)}">고치기</button><button class="link" data-del="${esc(m.id)}">지우기</button></div></li>`).join('') || '<li class="soft">아직 메모가 없어요.</li>'}</ul></section>
    <section><h2>오답 노트</h2><div id="c-nb" class="nb"></div></section>
  </div>`;
}
/** 비율 아래의 보충 추천 */
function fixView(k, list, moreButton) {
  const add = (s, main) => (k.over?.[s] === 'more' ? '<span class="soft small">더 넣는 중</span>' : moreButton(k, { s }, false, main));
  return `<div class="fix"><h3>보충 추천</h3>${!list ? '<p class="soft">아직 푼 문제가 적어요. 한 계산을 세 문제 넘게 풀면 추천이 나와요.</p>' : !list.length ? '<p>모두 잘하고 있어요. 추천할 보충이 없어요.</p>'
    : list.map((x) => `<article><div><b>${esc(byId[x.s].name)}</b><p>${x.n}문제 중 ${x.ok}문제를 한 번에 맞혔어요.${x.slip ? ` ${esc(MISTAKES[x.slip][0])} 실수가 있어요. ${x.how}` : ''}${x.few ? ' <span class="soft">아직 푼 문제가 적으니 조금 더 지켜봐 주세요.</span>' : ''}</p></div>${add(x.s, true)}
      ${x.first ? `<div><p>먼저 <b>${esc(byId[x.first].name)}</b>부터 다시 풀어 보면 좋아요.</p></div>${add(x.first)}` : ''}</article>`).join('')}</div>`;
}
export function bindCard(T, k, { call, draw, open, settings, newTest }) {
  const save = () => { scrollTo(0, 0); };
  $('#c-back').onclick = () => { T.card = null; draw(); save(); };
  $$('[data-go]').forEach((b) => { b.onclick = () => open(Number(b.dataset.go)); });
  $('#c-set').onclick = () => settings(k); $('#c-test').onclick = newTest; if ($('#c-order')) $('#c-order').onclick = () => orderTests(T, { call, draw });
  const older = T.rec.since ? { since: T.rec.since, get: () => call('history', { no: k.no }) } : null;
  calendar($('#c-cal'), T.rec.days, T.rec.extra, (date) => call('dayLog', { no: k.no, date }).catch((e) => ({ items: [], more: [], failed: say(e) })), T.rec.notes, older); notebook($('#c-nb'), T.rec.notes, { teacher: true, older });
  if ($('#c-chart')) scoreChart($('#c-chart'), inView(T, pointsOf(T.tests, T.kids, k.no)), k.name); bindTerm(draw);
  $$('[data-one]').forEach((i) => {
    i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } };
    i.onchange = async () => {
      const t = structuredClone(T.tests.find((x) => x.id === i.dataset.one)), v = scoreOf(i.value, t.max);
      if (Number.isNaN(v)) { i.classList.add('bad'); toast(`0부터 ${t.max}까지 넣을 수 있어요`); return; }
      if (v === null) delete t.scores[k.no]; else t.scores[k.no] = v;
      i.disabled = true;
      try { T.tests = (await call('saveTest', { test: t })).tests; draw(); toast('점수를 저장했어요'); } catch { i.disabled = false; }
    };
  });
  bindKo($('#memo-f'));
  const box = $('#c-memo'), draft = T.drafts[k.no] || {};
  box.oninput = () => { T.drafts[k.no] = { ...T.drafts[k.no], text: box.value }; };
  $('#memo-f').onsubmit = async (e) => {
    e.preventDefault(); const text = box.value.trim(), b = $('#memo-f .btn'), d = T.drafts[k.no] || draft; if (!text) { box.focus(); return; }
    b.disabled = true;
    try { T.rec.memos = (await call('saveMemo', { no: k.no, memo: { id: d.id || newId(), date: d.date || today(), text } })).memos; delete T.drafts[k.no]; draw(); toast('메모를 저장했어요'); } catch { b.disabled = false; }
  };
  $$('[data-edit]').forEach((b) => { b.onclick = () => { const m = T.rec.memos.find((x) => x.id === b.dataset.edit); T.drafts[k.no] = { ...m }; draw(); $('#c-memo').focus(); }; });
  $$('[data-del]').forEach((b) => twice(b, '정말 지우기', async () => { T.rec.memos = (await call('deleteMemo', { no: k.no, id: b.dataset.del })).memos; if (T.drafts[k.no]?.id === b.dataset.del) delete T.drafts[k.no]; draw(); toast('메모를 지웠어요'); }));
}
