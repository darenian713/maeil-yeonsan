// 체험용 서버: Apps Script와 같은 요청을 이 기기 안에서 처리한다. 실제 학생 자료를 넣지 않는다.
import { CONFIG } from './config.js';
import { recommended, openIds, moreIds, byId, today } from './stages.js';
import { makeDay, summary, byType, countOf } from './practice.js';
import { buildModel, solved, given, check, rngOf } from './calc.js';
const KEY = 'my:demo7';
const NAMES = '김하늘 이도윤 박서아 최지호 정유나 강민재 조은서 윤시우 장하린 임준서 한소율 오건우 서지안 신태오 권나은 황이안 안채원 송우진 류다인 전하준 홍세아 고은찬'.split(' ');
// 약한 계산을 가진 학생 (번호: 계산)
const SPOT = { 2: 's6', 5: 's11', 9: 's9', 12: 's6', 14: 's2', 17: 's13', 21: 's8' };
/** 지어낸 단원평가 다섯 번 */
const someTests = () => { const rng = rngOf('tests'); return [150, 118, 82, 45, 12].map((back, i) => { const d = new Date(); d.setDate(d.getDate() - back); return { id: `demo${i}`, date: today(d), name: `${i + 1}단원 평가`, max: 100,
  scores: Object.fromEntries(NAMES.map((_, k) => [k + 1, Math.min(100, Math.max(20, Math.round((86 - (SPOT[k + 1] ? 22 : 0) + (i - 2) * ((k % 5) - 2) * 3 + (rng() - 0.5) * 22) / 5) * 5))]).filter(([n]) => !(n === 2 && i === 2))) }; }); };
const seed = () => ({
  tests: someTests(), memos: {},
  cls: { id: '4-1', name: '4학년 1반', grade: 4, code: '410204', count: 10, stages: recommended(4) },
  pw: 'yeonsan41',
  students: NAMES.map((name, i) => ({ no: i + 1, name, pin: '1234', active: true, over: i === 19 ? { r2: 'on' } : i === 7 ? { s4: 'more' } : {} })),
});
let mem = null;
/** 지난 4주의 지어낸 기록: 도장과 오답 노트가 비어 보이지 않게 */
function past(st) {
  const rng = rngOf(`past${st.no}`), days = [], notes = [], logs = {}, open = openIds(recommended(4), st.over);
  for (let back = 28; back > 0; back--) {
    const d = new Date(); d.setDate(d.getDate() - back);
    if ([0, 6].includes(d.getDay()) || rng() < 0.15) continue;
    const date = today(d), day = makeDay({ date, classId: 'demo', no: st.no, open, more: moreIds(st.over), count: 10 }), great = rng() < 0.25;
    day.ms = 300000 + Math.floor(rng() * 240000);
    for (const it of day.items) {
      const weak = it.p.s === SPOT[st.no];
      if (rng() < (weak ? 0.3 : great ? 1 : 0.92)) { it.st = 'ok'; continue; }
      const m = buildModel(it.p); let v = solved(m);
      if (m.type === 'answer') v = String(Number(v) + 1); else if (m.type === 'form') { const i = Math.floor(rng() * v.length); v = v.map((x, k) => (k === i ? String(Number(x) + 1) : x)); } else { v = [...v]; const i = m.order[Math.floor(rng() * Math.min(3, m.order.length))]; v[i] = String((Number(v[i] || 0) + 1 + Math.floor(rng() * 7)) % 10); if (m.cells[i].ok.includes(v[i])) v[i] = String((Number(v[i]) + 1) % 10); }
      it.m = [check(m, v).type]; it.st = 'fixed'; const slip = v;
      if (notes.length < 5 && !notes.some((n) => n.date === date) && rng() < 0.5) { it.st = 'fail'; it.v = slip; notes.push({ id: `${date}-01`, date, p: it.p, v, g: given(m, v), m: it.m, fixed: notes.length % 2 && days.length > 3 ? today(new Date(d.getTime() + 864e5)) : '', rv: notes.length % 2 }); }
    }
    days.push({ ...summary(day), t: byType(day.items) }); logs[date] = day.items.map(({ p, st: s, m, v }) => ({ p, st: s, m, v }));
  }
  return { days, notes, logs, works: {} };
}
const load = () => { if (!mem) { try { mem = JSON.parse(localStorage.getItem(KEY)); } catch { /* 저장소를 못 쓰면 메모리만 */ } mem ||= seed(); mem.rec ||= {}; } return mem; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* 메모리만 */ } };
export const resetDemo = () => { mem = seed(); save(); };
const fails = {};
const no = (error, more) => ({ ok: false, error, ...more });
const extraOf = (r) => { const o = {}; for (const m of Object.values(r.more || {})) o[m.date] = (o[m.date] || 0) + m.n; return o; };
const view = ({ pin, ...s }) => s;
const rec = (db, st) => (db.rec[st.no] ||= past(st));

export function demo(req) {
  const db = load(), a = req.action;
  const me = (st) => {
    const open = openIds(db.cls.stages, st.over);
    return { no: st.no, name: st.name, className: db.cls.name, open, more: moreIds(st.over), count: db.cls.count, days: rec(db, st).days, notes: rec(db, st).notes, extra: extraOf(rec(db, st)), day: rec(db, st).works[today()] || null };
  };
  if (a === 'classInfo') return req.code === db.cls.code
    ? { ok: true, classId: db.cls.id, name: db.cls.name, nos: db.students.filter((s) => s.active).map((s) => s.no) } : no('no_class');
  if (a === 'login') {
    const st = db.students.find((s) => s.no === req.no && s.active), k = `s${req.no}`;
    if ((fails[k] || 0) >= 5) return no('locked');
    if (!st || st.pin !== req.pin) { fails[k] = (fails[k] || 0) + 1; return fails[k] >= 5 ? no('locked') : no('wrong', { left: 5 - fails[k] }); }
    fails[k] = 0;
    return { ok: true, token: `demo.${st.no}`, me: me(st) };
  }
  if (a === 'me') {
    const st = db.students.find((s) => `demo.${s.no}` === req.token && s.active);
    return st ? { ok: true, me: me(st) } : no('unauthorized');
  }
  if (a === 'save') {
    const st = db.students.find((s) => `demo.${s.no}` === req.token && s.active);
    if (!st) return no('unauthorized');
    const r = rec(db, st), sm = { ...summary(req.day), t: byType(req.day.items) };
    r.works = { [req.day.date]: req.day };
    for (const n of req.notes || []) r.notes = [...r.notes.filter((x) => x.id !== n.id), n];
    r.logs[req.day.date] = req.day.items.filter((x) => x.st);
    if (sm.done) r.days = [...r.days.filter((d) => d.date !== sm.date), sm];
    save();
    return { ok: true, me: me(st) };
  }
  if (a === 'saveMore') {
    const st = db.students.find((s) => `demo.${s.no}` === req.token && s.active);
    if (!st) return no('unauthorized');
    const r = rec(db, st);
    (r.more ||= {})[req.more.id] = { date: req.more.date, n: req.more.items.length, ok: req.more.items.filter((x) => x.st === 'ok').length, t: byType(req.more.items) };
    for (const n of req.notes || []) r.notes = [...r.notes.filter((x) => x.id !== n.id), n];
    save();
    return { ok: true, me: me(st) };
  }
  if (a === 'dayLog') {
    const st = db.students.find((s) => (req.teacher === 'demo.teacher' ? s.no === req.no : `demo.${s.no}` === req.token && s.active));
    if (!st) return no('unauthorized');
    const r = rec(db, st);
    return { ok: true, items: r.logs[req.date] || [], more: Object.values(r.more || {}).filter((m) => m.date === req.date).map(({ n, ok, t }) => ({ n, ok, t })) };
  }
  if (a === 'history') {
    const st = db.students.find((s) => (req.teacher === 'demo.teacher' ? s.no === req.no : `demo.${s.no}` === req.token && s.active));
    return st ? { ok: true, days: rec(db, st).days, notes: rec(db, st).notes, extra: extraOf(rec(db, st)) } : no('unauthorized');
  }
  if (a === 'classes') return { ok: true, classes: [{ id: db.cls.id, name: db.cls.name }] };
  if (a === 'teacherLogin') {
    if ((fails.t || 0) >= 5) return no('locked');
    if (req.pw !== db.pw) { fails.t = (fails.t || 0) + 1; return fails.t >= 5 ? no('locked') : no('wrong', { left: 5 - fails.t }); }
    fails.t = 0;
    return { ok: true, token: 'demo.teacher' };
  }
  if (req.teacher !== 'demo.teacher') return no('unauthorized');
  if (a === 'setPassword') {
    if (req.old !== db.pw) return no('wrong', { left: 4 });
    if (String(req.pw).trim().length < 6) return no('weak');
    db.pw = String(req.pw).trim(); save();
    return { ok: true, token: 'demo.teacher' };
  }
  if (a === 'getClass') return { ok: true, version: CONFIG.SERVER_VERSION, cls: db.cls, tests: db.tests, students: db.students.map(view), done: db.students.filter((s) => rec(db, s).days.some((d) => d.date === today())).map((s) => s.no),
    times: Object.fromEntries(db.students.map((s) => [s.no, rec(db, s).days.find((d) => d.date === today())]).filter(([, d]) => d).map(([n, d]) => [n, Math.round(d.ms / 1000)])),
    stats: Object.fromEntries(db.students.map((s) => [s.no, [...rec(db, s).days, ...Object.values(rec(db, s).more || {})].map(({ date, t }) => ({ date, t }))])),
    extra: Object.fromEntries(db.students.map((s) => [s.no, extraOf(rec(db, s))[today()]])) };
  if (a === 'record') {
    const st = db.students.find((s) => s.no === req.no);
    return st ? { ok: true, days: rec(db, st).days, notes: rec(db, st).notes, extra: extraOf(rec(db, st)), memos: db.memos[st.no] || [] } : no('not_found');
  }
  if (a === 'orderTests') { db.tests.forEach((t) => { t.seq = req.ids.indexOf(t.id) + 1; }); save(); return { ok: true, tests: db.tests }; }
  if (a === 'saveTest' || a === 'deleteTest') {
    const id = a === 'saveTest' ? req.test.id : req.id;
    db.tests = [...db.tests.filter((t) => t.id !== id), ...(a === 'saveTest' ? [req.test] : [])]; save();
    return { ok: true, tests: db.tests };
  }
  if (a === 'saveMemo' || a === 'deleteMemo') {
    const id = a === 'saveMemo' ? req.memo.id : req.id;
    db.memos[req.no] = [...(db.memos[req.no] || []).filter((m) => m.id !== id), ...(a === 'saveMemo' ? [req.memo] : [])]; save();
    return { ok: true, memos: db.memos[req.no] };
  }
  if (a === 'saveStages') {
    db.cls.stages = Object.fromEntries(Object.entries(req.stages).filter(([id, v]) => byId[id]?.ready && v.on));
    db.cls.count = countOf(req.count);
    save();
    return { ok: true, cls: db.cls };
  }
  if (a === 'saveStudent') {
    let st = db.students.find((s) => s.no === req.no), pin;
    if (!st) { pin = newPin(); st = { no: req.no, pin }; db.students.push(st); db.students.sort((x, y) => x.no - y.no); }
    Object.assign(st, { name: req.name, active: req.active !== false, over: req.over || {} });
    save();
    return { ok: true, students: db.students.map(view), pin };
  }
  if (a === 'addStudents') {
    const pins = [], skipped = [];
    for (const x of req.list) {
      if (db.students.some((s) => s.no === x.no)) { skipped.push(x.no); continue; }
      const pin = x.pin || newPin();
      db.students.push({ no: x.no, name: x.name, pin, active: true, over: {} });
      db.rec[x.no] = { days: [], notes: [], works: {} };
      pins.push({ no: x.no, name: x.name, pin });
    }
    db.students.sort((x, y) => x.no - y.no); save();
    return { ok: true, pins, skipped, students: db.students.map(view) };
  }
  if (a === 'resetPins') {
    const pins = db.students.filter((s) => req.nos.includes(s.no)).map((s) => { s.pin = newPin(); fails[`s${s.no}`] = 0; return { no: s.no, name: s.name, pin: s.pin }; });
    save();
    return { ok: true, pins };
  }
  if (a === 'resetPin') {
    const st = db.students.find((s) => s.no === req.no);
    if (!st) return no('not_found');
    st.pin = newPin(); fails[`s${st.no}`] = 0; save();
    return { ok: true, pin: st.pin };
  }
  return no('unknown_action');
}
const newPin = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0');
