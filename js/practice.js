// 하루 문제 묶음, 점수, 단계 이동 규칙
import { STAGES, byId } from './stages.js';
import { rngOf, makeProblem, textOf } from './calc.js';
export const MAX_TRIES = 3;
/** [지금 단계, 앞 단계 섞기, 오답 복습] */
export const mixOf = (s) => (s === 's9' || s === 's11' ? [4, 1, 1] : [6, 2, 2]);

export function makeDay({ date, classId, no, stage, open, notes = [] }) {
  const rng = rngOf(`${date}|${classId}|${no}|${stage}`), [now, mix, rev] = mixOf(stage), used = new Set(), items = [];
  const add = (s, role, from) => {
    let p; for (let i = 0; i < 60; i++) { p = makeProblem(s, rng); if (!used.has(textOf(p))) break; }
    used.add(textOf(p)); items.push({ p, role, ...(from ? { from } : {}), st: '', n: 0, m: [] });
  };
  const back = notes.filter((n) => !n.fixed && n.date < date && byId[n.p.s]?.ready).sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, rev);
  const before = open.filter((id) => byId[id].i < byId[stage].i);
  const mixN = before.length ? mix : 0;
  for (let i = 0; i < now + mix + rev - mixN - back.length; i++) add(stage, 'now');
  for (let i = 0; i < mixN; i++) add(before[Math.floor(rng() * before.length)], 'mix');
  back.forEach((n) => add(n.p.s, 'review', n.id));
  return { date, stage, items, ms: 0 };
}
export function summary(day) {
  const n = (f) => day.items.filter(f).length;
  return { date: day.date, stage: day.stage, score: n((x) => x.st === 'ok'), total: day.items.length, fixed: n((x) => x.st === 'fixed'), failed: n((x) => x.st === 'fail'),
    nowOk: n((x) => x.role === 'now' && x.st === 'ok'), nowN: n((x) => x.role === 'now'), ms: day.ms, done: day.items.length > 0 && day.items.every((x) => x.st) };
}
/** 같은 단계에서 최근 이틀 모두 80% 이상이면 위로, 모두 50% 미만이면 아래로 (열린 단계 안에서) */
export function moveStage(current, open, doneDays) {
  const two = [...doneDays].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 2), at = open.indexOf(current);
  if (two.length < 2 || at < 0 || two.some((d) => d.stage !== current || !d.nowN)) return current;
  if (two.every((d) => d.nowOk / d.nowN >= 0.8)) return open[at + 1] || current;
  if (two.every((d) => d.nowOk / d.nowN < 0.5)) return open[at - 1] || current;
  return current;
}
export { STAGES };
