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
// 보충할 때 먼저 다질 바로 앞 계산
const BEFORE = { s1: 'r1', s2: 'r1', s3: 'r2', s4: 'r2', s5: 's4', s6: 's4', s7: 's3', s8: 's7', s9: 's6', s10: 's7', s11: 's10', s13: 's12', s14: 'r1', s15: 's14', s18: 'r2', s17: 'r2', s19: 's17', s20: 's19', s21: 's19', s22: 's6', s23: 's19', s24: 's21', s25: 's8', s26: 's25', s27: 's24', s28: 's25' };
/** 실수마다 교사에게 권하는 보충 방법 */
const HELP = {
  carry: '받아올린 수를 다음 숫자 위에 꼭 쓰게 해 주세요.', borrow: '빗금을 긋고 남은 수를 위에 쓰는 연습을 해 주세요.', add: '자리를 맞추어 한 자리씩 소리 내어 더하게 해 주세요.', sub: '한 자리씩 빼고, 답과 뺀 수를 더해 확인하게 해 주세요.',
  times: '곱셈구구부터 다시 다져 주세요.', align: '모눈종이에 써서 곱을 쓰는 자리를 맞추게 해 주세요.', quo: '나누는 수를 몇십으로 어림해서 몫을 정하는 연습을 해 주세요.', down: '내려 쓸 숫자에 화살표를 그리며 풀게 해 주세요.', order: '먼저 계산할 곳에 밑줄을 긋고 시작하게 해 주세요.',
  gcd: '두 수의 약수를 모두 쓰고 같은 수에 동그라미를 치게 해 주세요.', lcm: '두 수의 배수를 차례로 쓰고 처음 같아지는 수를 찾게 해 주세요.', den: '분수 막대로 분모는 그대로이고 조각 수만 바뀌는 것을 보여 주세요.', top: '분모를 같게 했는지 먼저 보고, 분자끼리만 따로 계산하게 해 주세요.',
  mixed: '분모만큼 모이면 1이 되는 것을 그림으로 묶어 보게 해 주세요.', improper: '자연수 1을 분모만큼의 조각으로 바꾸는 그림을 그려 보게 해 주세요.', common: '분모에 곱한 수를 분자에도 곱하도록 곱한 수를 옆에 쓰게 해 주세요.', reduce: '나눌 수 있는 수가 더 있는지 끝까지 확인하게 해 주세요.',
  fmul: '분자끼리, 분모끼리 곱하는 자리를 선으로 이어 보게 해 주세요.', flip: '나누는 수만 뒤집는다는 것을 표시하고 풀게 해 주세요.', quofrac: '나누어지는 수를 분자에 쓴다고 말하면서 쓰게 해 주세요.', point: '답을 쓰기 전에 어느 정도의 수가 될지 어림해 보게 해 주세요.', shift: '두 수의 소수점을 같은 칸만큼 옮겼는지 화살표로 표시하게 해 주세요.',
};
/** rc: recent()의 결과. 세 문제 넘게 풀고 한 번에 맞힌 비율이 80%보다 낮은 계산을 낮은 것부터 셋까지. 푼 문제가 모자라면 null */
export function remedy(rc) {
  const seen = Object.entries(rc).filter(([, r]) => r.n >= 3);
  if (!seen.length) return null;
  return seen.filter(([, r]) => r.ok / r.n < 0.8).sort(([, a], [, b]) => a.ok / a.n - b.ok / b.n || b.n - a.n).slice(0, 3).map(([s, r]) => {
    const slip = Object.entries(r.m).filter(([k]) => HELP[k]).sort((a, b) => b[1] - a[1])[0]?.[0], first = slip === 'times' && s !== 'r2' ? 'r2' : BEFORE[s];
    // 앞 계산을 이미 잘하면 돌아갈 필요가 없다
    const known = first && rc[first] && rc[first].n >= 3 && rc[first].ok / rc[first].n >= 0.8;
    return { s, n: r.n, ok: r.ok, few: r.n < 6, slip, how: HELP[slip] || '', first: first && !known ? first : null };
  });
}
