// 하루 문제 묶음, 점수, 약한 부분 찾기
import { byId } from './stages.js';
import { rngOf, makeProblem, textOf } from './calc.js';
export const MAX_TRIES = 3, COUNT = { min: 3, max: 30, base: 10 };
export const countOf = (v) => (Number(v) ? Math.min(COUNT.max, Math.max(COUNT.min, Math.round(Number(v)))) : COUNT.base);
const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * 담임이 고른 범위(open)에서 골고루 무작위로 낸다.
 * 다섯 문제에 하나꼴(많아야 둘)은 오답 복습, '더 넣기'(more)가 있으면 열에 셋은 그 계산으로 채운다.
 */
export function makeDay({ date, classId, no, open, more = [], count, notes = [], salt = '' }) {
  const rng = rngOf(`${date}|${classId}|${no}${salt}`), total = countOf(count), used = new Set(), items = [];
  const add = (s, role, from) => {
    let p; for (let i = 0; i < 60; i++) { p = makeProblem(s, rng); if (!used.has(textOf(p))) break; }
    used.add(textOf(p)); items.push({ p, role, ...(from ? { from } : {}), st: '', n: 0, m: [] });
  };
  const deal = (list, n, role) => { let bag = []; for (let i = 0; i < n; i++) { if (!bag.length) bag = shuffle(list, rng); add(bag.pop(), role); } };
  notes.filter((n) => !n.fixed && n.date < date && open.includes(n.p.s)).sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, Math.min(2, Math.floor(total / 5))).forEach((n) => add(n.p.s, 'review', n.id));
  const focus = more.filter((s) => open.includes(s));
  if (focus.length) deal(focus, Math.max(1, Math.round(total * 0.3)), 'focus');
  deal(open, total - items.length, 'now');
  const mixed = shuffle(items, rng);
  return { date, stage: mixed[0].p.s, items: mixed, ms: 0 };
}
/** 오답 노트에서 다시 풀기: 아직 못 푼 문제마다 비슷한 문제 하나씩, 오래된 것부터 열 개까지 */
export function makeRetry({ date, notes, salt }) {
  const rng = rngOf(`${date}${salt}`), items = notes.filter((n) => !n.fixed && byId[n.p.s]).sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, 10).map((n) => ({ p: makeProblem(n.p.s, rng), role: 'review', from: n.id, st: '', n: 0, m: [] }));
  return { date, stage: items[0]?.p.s, items, ms: 0 };
}
/** 계산별 기록 {s4: [푼 문제, 한 번에 맞힘, {실수: 문제 수}]}. Code.gs의 byType_와 같은 규칙 */
export function byType(items) {
  const t = {};
  for (const x of items) {
    if (!x.st) continue;
    const r = (t[x.p.s] ||= [0, 0, {}]);
    r[0] += 1; if (x.st === 'ok') r[1] += 1;
    for (const k of new Set(x.m || [])) r[2][k] = (r[2][k] || 0) + 1;
  }
  return t;
}
export function summary(day) {
  const n = (f) => day.items.filter(f).length;
  return { date: day.date, stage: day.stage, score: n((x) => x.st === 'ok'), total: day.items.length, fixed: n((x) => x.st === 'fixed'), failed: n((x) => x.st === 'fail'),
    ms: day.ms, done: day.items.length > 0 && day.items.every((x) => x.st) };
}
/** days: [{date, t}] → 계산별 최근 기록 {s4: {n, ok, m}}. 새 날부터 거슬러 열 문제가 모이면 그만 본다 */
export function recent(days = []) {
  const out = {};
  for (const d of [...days].sort((a, b) => (a.date < b.date ? 1 : -1))) for (const [s, [n, ok, m]] of Object.entries(d.t || {})) {
    if (!byId[s]) continue;
    const r = (out[s] ||= { n: 0, ok: 0, m: {} });
    if (r.n >= 10) continue;
    r.n += n; r.ok += ok; for (const k in m) r.m[k] = (r.m[k] || 0) + m[k];
  }
  return out;
}
/** 약한 계산(weak)과, 더 넣은 뒤 잘하게 된 계산(good) */
export function advise(days, open, over = {}) {
  const all = Object.entries(recent(days)).filter(([s]) => open.includes(s)).map(([s, r]) => {
    const [k, c] = Object.entries(r.m).sort((a, b) => b[1] - a[1])[0] || [];
    return { s, n: r.n, ok: r.ok, slip: c >= 2 ? k : null, more: over[s] === 'more' };
  });
  return {
    weak: all.filter((x) => (x.n >= 4 && x.ok / x.n < 0.6) || (x.n === 3 && !x.ok)).sort((a, b) => a.ok / a.n - b.ok / b.n || b.n - a.n),
    good: all.filter((x) => x.more && x.n >= 6 && x.ok / x.n >= 0.8),
  };
}
