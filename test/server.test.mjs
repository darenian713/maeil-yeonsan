// Code.gs를 가짜 Apps Script 위에서 돌려 로그인, 권한, 단계 규칙을 확인한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { STAGES, openIds, recommended } from '../js/stages.js';

function world() {
  const w0 = { busy: false }, books = new Map(), cache = new Map(), props = new Map(); let id = 0, now = Date.parse('2027-02-10T01:00:00Z');
  const Sheet = () => { const rows = []; const sh = { rows, deleteRow: (n) => { rows.splice(n - 1, 1); }, setName(n) { sh.name = n; return sh; }, setFrozenRows() {}, getLastRow: () => rows.length,
    getRange: (r, c, h = 1, w = 1) => { const rg = { setNumberFormat: () => rg, getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => rows[r - 1 + i]?.[c - 1 + j] ?? '')),
      setValues(v) { v.forEach((l, i) => { const row = (rows[r - 1 + i] ||= []); l.forEach((x, j) => { row[c - 1 + j] = x; }); }); return rg; }, setValue: (v) => rg.setValues([[v]]) }; return rg; } }; return sh; };
  const Book = () => { const list = [Sheet().setName('Sheet1')], b = { id: `b${id++}`, getId: () => b.id, getSheets: () => list, getSheetByName: (n) => list.find((s) => s.name === n) || null, insertSheet: (n) => { const s = Sheet().setName(n); list.push(s); return s; } }; books.set(b.id, b); return b; };
  const master = Book();
  class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
  const ctx = vm.createContext({ console, Date: FakeDate, SpreadsheetApp: { getActiveSpreadsheet: () => master, openById: (x) => books.get(x), create: Book },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !w0.busy, releaseLock() {} }) },
    Utilities: { getUuid: () => crypto.randomUUID(), computeHmacSha256Signature: (t, s) => crypto.createHmac('sha256', s).update(t).digest(), base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      formatDate: (d) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ setMimeType: () => t }) } });
  vm.runInContext(fs.readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8') + ';this.S=STAGES', ctx);
  const post = (o) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(o) } }));
  return { w0, ctx, post, books, master, tick: (ms) => { now += ms; } };
}
function ready() {
  const w = world(), a = w.ctx.makeClass_('4-1'), other = world(), b = other.ctx.makeClass_('3-1');
  const teacher = w.post({ action: 'teacherLogin', classId: '4-1', pw: a.pw }).token;
  const kid = w.post({ action: 'saveStudent', teacher, no: 5, name: '가나다' });
  return { ...w, other, a, b, teacher, pin: kid.pin };
}

test('화면과 서버의 계산 목록이 같다', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(world().ctx.S)), STAGES.map((s) => [s.id, s.grade, s.ready ? 1 : 0]));
});
test('추천: 우리 학년과 바로 아래 학년', () => {
  assert.deepEqual(Object.keys(recommended(4)), Array.from({ length: 15 }, (_, i) => `s${i + 1}`));
  assert.deepEqual(Object.keys(recommended(3)).slice(0, 3), ['r1', 'r2', 's1']);
});
test('여는 날이 되어야 열리고, 학생별 설정이 우선한다', () => {
  const c = { s1: { on: true, from: '2027-02-11' }, s2: { on: true, from: '' } };
  assert.deepEqual(openIds(c, {}, '2027-02-10'), ['s2']); assert.deepEqual(openIds(c, {}, '2027-02-11'), ['s1', 's2']);
  assert.deepEqual(openIds(c, { s2: 'off', s3: 'on' }, '2027-02-10'), ['s3']); assert.deepEqual(openIds({}, { s5: 'more' }), ['s5']); assert.deepEqual(openIds({}, { zz: 'on' }), []);
});
test('학생 로그인, 하루 뒤 만료, 비밀번호는 시트에 그대로 남지 않는다', () => {
  const w = ready(), info = w.post({ action: 'classInfo', code: w.a.code });
  assert.deepEqual(info.nos, [5]); assert.ok(!JSON.stringify(info).includes('가나다'));
  const r = w.post({ action: 'login', classId: '4-1', no: 5, pin: w.pin });
  assert.equal(r.me.count, 10); assert.equal(w.post({ action: 'me', token: r.token }).ok, true);
  const text = JSON.stringify([...w.books.values()].flatMap((b) => b.getSheets().map((s) => s.rows)));
  assert.ok(!text.includes(`"${w.pin}"`)); assert.ok(!text.includes(w.a.pw));
  w.tick(24 * 3600e3); assert.equal(w.post({ action: 'me', token: r.token }).error, 'unauthorized');
});
test('5번 틀리면 그 번호만 잠기고, 비밀번호를 새로 만들면 풀린다', () => {
  const w = ready(), bad = w.pin === '0000' ? '1111' : '0000';
  w.post({ action: 'saveStudent', teacher: w.teacher, no: 6, name: '라마바' });
  for (let i = 0; i < 5; i++) w.post({ action: 'login', classId: '4-1', no: 5, pin: bad });
  assert.equal(w.post({ action: 'login', classId: '4-1', no: 5, pin: w.pin }).error, 'locked');
  assert.equal(w.post({ action: 'login', classId: '4-1', no: 6, pin: 'x' }).error, 'wrong');
  const { pin } = w.post({ action: 'resetPin', teacher: w.teacher, no: 5 });
  assert.equal(w.post({ action: 'login', classId: '4-1', no: 5, pin }).ok, true);
});
test('한 반의 교사 잠금은 다른 반에 영향을 주지 않는다', () => {
  const w = ready();
  for (let i = 0; i < 6; i++) w.post({ action: 'teacherLogin', classId: '4-1', pw: 'x' });
  assert.equal(w.post({ action: 'teacherLogin', classId: '4-1', pw: w.a.pw }).error, 'locked');
  assert.equal(w.other.post({ action: 'teacherLogin', classId: '3-1', pw: w.b.pw }).ok, true);
});
test('교사는 자기 반만 보고, 토큰을 고치거나 학생 토큰을 쓰면 거절한다', () => {
  const w = ready(), g = w.post({ action: 'getClass', teacher: w.teacher });
  assert.equal(g.cls.id, '4-1'); assert.ok(!('pin' in g.students[0]) && !('pw' in g.cls));
  assert.equal(w.post({ action: 'getClass', teacher: w.teacher.replace('4-1', '3-1') }).error, 'unauthorized');
  assert.equal(w.other.post({ action: 'getClass', teacher: w.teacher }).error, 'unauthorized'); assert.equal(w.other.post({ action: 'getClass', teacher: w.teacher.replace('4-1', '3-1') }).error, 'unauthorized');
  const s = w.post({ action: 'login', classId: '4-1', no: 5, pin: w.pin }).token;
  assert.equal(w.post({ action: 'saveStages', teacher: s, stages: {} }).error, 'unauthorized');
  assert.equal(w.post({ action: 'resetPin', no: 5 }).error, 'unauthorized');
  w.tick(13 * 3600e3); assert.equal(w.post({ action: 'getClass', teacher: w.teacher }).error, 'unauthorized');
});
test('범위와 하루 문제 수를 저장하면 학생에게 반영되고, 없는 계산은 켜지지 않는다', () => {
  const w = ready();
  const r = w.post({ action: 'saveStages', teacher: w.teacher, stages: { s6: { on: true, from: '' }, zz: { on: true } }, count: 15 });
  assert.deepEqual(Object.keys(r.cls.stages), ['s6']); assert.equal(r.cls.count, 15);
  w.post({ action: 'saveStudent', teacher: w.teacher, no: 5, name: '가나다', over: { s8: 'more', s2: 'x' } });
  const me = w.post({ action: 'login', classId: '4-1', no: 5, pin: w.pin }).me;
  assert.deepEqual([me.count, me.open, me.more], [15, ['s6', 's8'], ['s8']]);
});
test('이름이 수식이 되지 않고, 같은 반을 두 번 만들 수 없다', () => {
  const w = ready();
  const r = w.post({ action: 'saveStudent', teacher: w.teacher, no: 7, name: '=IMPORTXML(1)' });
  assert.equal(r.students.find((s) => s.no === 7).name, 'IMPORTXML(1)');
  assert.ok(w.ctx.makeClass_('4-1').error); assert.ok(w.ctx.makeClass_('4-2').error); assert.ok(world().ctx.makeClass_('7-1').error);
});
test('하루 기록, 도장, 오답 노트, 계산별 기록이 저장된다', async () => {
  const { makeDay, byType } = await import('../js/practice.js');
  const w = ready(); let me, n;
  const play = (date, half) => {
    const token = w.post({ action: 'login', classId: '4-1', no: 5, pin: w.pin }).token, cur = w.post({ action: 'me', token }).me;
    const day = makeDay({ date, classId: '4-1', no: 5, open: cur.open, more: cur.more, count: cur.count, notes: cur.notes });
    day.items.forEach((x, i) => { if (!half || i < 2) x.st = 'ok'; });
    return { token, day };
  };
  const a = play('2027-02-10', true);
  me = w.post({ action: 'save', token: a.token, day: a.day }).me;
  assert.equal(me.days.length, 0); assert.deepEqual(me.day.items, a.day.items);
  a.day.items.forEach((x) => { x.st = 'ok'; });
  n = { id: '2027-02-10-01', date: '2027-02-10', p: a.day.items[0].p, v: ['1'], g: '=1', m: ['times'], fixed: '', rv: 0 };
  w.post({ action: 'save', token: a.token, day: a.day, notes: [n] }); me = w.post({ action: 'save', token: a.token, day: a.day, notes: [n] }).me;
  assert.equal(me.days.length, 1); assert.equal(me.notes.length, 1); assert.deepEqual(me.notes[0].p, n.p);
  a.day.items[0].st = ''; me = w.post({ action: 'save', token: a.token, day: a.day }).me; assert.equal(me.days.length, 1); a.day.items[0].st = 'ok';
  w.tick(24 * 3600e3);
  const b = play('2027-02-11'); assert.ok(b.day.items.some((x) => x.role === 'review'));
  me = w.post({ action: 'save', token: b.token, day: b.day, notes: [{ ...n, fixed: '2027-02-11', rv: 1 }] }).me;
  assert.equal(me.notes[0].fixed, '2027-02-11');
  const t = w.post({ action: 'teacherLogin', classId: '4-1', pw: w.a.pw }).token;
  const g = w.post({ action: 'getClass', teacher: t }); assert.deepEqual(g.stats[5], [a, b].map((x) => ({ date: x.day.date, t: byType(x.day.items) })));
  assert.deepEqual(g.done, [5]); assert.deepEqual(g.times, { 5: Math.round(b.day.ms / 1000) }); assert.equal(w.post({ action: 'record', teacher: t, no: 5 }).days.length, 2);
  assert.equal(w.post({ action: 'record', teacher: b.token, no: 5 }).error, 'unauthorized');
  assert.equal(w.post({ action: 'save', token: b.token, day: { ...b.day, date: '2028-01-01' } }).error, 'bad_input'); assert.equal(w.post({ action: 'save', day: b.day }).error, 'unauthorized');
});

test('반 코드로 서버를 찾고, 붐비면 알려 주고, 걸린 시간을 남긴다', async () => {
  const { classOf, pause } = await import('../js/api.js'), { makeDay } = await import('../js/practice.js');
  const w = ready(), token = w.post({ action: 'login', classId: '4-1', no: 5, pin: w.pin }).token;
  assert.match(w.a.code, /^41\d{4}$/); assert.equal(classOf({ code: w.a.code }), '4-1'); assert.equal(classOf({ token }), '4-1'); assert.equal(classOf({ teacher: w.teacher }), '4-1'); assert.equal(classOf({ classId: '3-2' }), '3-2');
  assert.ok(pause(0, 0) === 1000 && pause(2, 1) === 8000);
  const day = makeDay({ date: '2027-02-10', classId: '4-1', no: 5, open: ['s9'] }), save = () => w.post({ action: 'save', token, day, lag: { login: 2140, save: 3050 } });
  w.w0.busy = true; assert.equal(save().error, 'busy'); w.w0.busy = false; assert.equal(save().ok, true);
  assert.deepEqual(w.post({ action: 'getClass', teacher: w.teacher }).speed, { n: 1, login: 2.1, save: 3.1 });
});
test('실제 주소로 부를 때: 붐비면 저절로 다시 보내고, 새 비밀번호 요청은 되풀이하지 않는다', async () => {
  const { CONFIG } = await import('../js/config.js'); CONFIG.SERVERS['4-1'] = 'https://a'; CONFIG.SERVERS['3-1'] = 'https://b';
  const { api, isDemo } = await import('../js/api.js?live'); assert.equal(isDemo, false);
  const seen = []; let fail = 2; globalThis.dispatchEvent = () => {};
  globalThis.fetch = async (url) => { seen.push(url); if (fail-- > 0) throw new Error('x'); return { json: async () => ({ ok: true }) }; };
  const real = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => real(f, ms > 20000 ? ms : 0);
  try {
    await api('login', { classId: '4-1' }); assert.deepEqual(seen, ['https://a', 'https://a', 'https://a']);
    fail = 1; await assert.rejects(api('resetPin', { teacher: '3-1.t.1.x', no: 1 }), { code: 'network' }); assert.equal(seen.at(-1), 'https://b'); assert.equal(seen.length, 4);
    await assert.rejects(api('classInfo', { code: '620000' }), { code: 'no_class' });
  } finally { globalThis.setTimeout = real; }
});

test('교사가 비밀번호를 정하고, 로그인 유지는 30일 간다', () => {
  const w = ready(), set = (old, pw, teacher = w.teacher) => w.post({ action: 'setPassword', teacher, old, pw });
  assert.equal(set('x', 'haeundae7').error, 'wrong');
  for (const p of ['abc', '123456', '777777', w.a.code]) assert.equal(set(w.a.pw, p).error, 'weak');
  const r = set(w.a.pw, ' haeundae7 '); assert.ok(r.ok); assert.equal(w.post({ action: 'getClass', teacher: r.token }).ok, true);
  assert.equal(w.post({ action: 'getClass', teacher: w.teacher }).error, 'unauthorized');
  const login = (keep) => w.post({ action: 'teacherLogin', classId: '4-1', pw: 'haeundae7', keep }).token, short = login(false), long = login(true), day = 24 * 3600e3;
  w.tick(day); assert.equal(w.post({ action: 'getClass', teacher: short }).error, 'unauthorized'); assert.equal(w.post({ action: 'getClass', teacher: long }).ok, true);
  assert.equal(w.post({ action: 'getClass', teacher: short.replace('.t.', '.k.') }).error, 'unauthorized');
  w.tick(30 * day); assert.equal(w.post({ action: 'getClass', teacher: long }).error, 'unauthorized');
});

test('명단을 한꺼번에 추가하고 비밀번호를 한꺼번에 새로 만든다', () => {
  const w = ready(), add = (list, teacher = w.teacher) => w.post({ action: 'addStudents', teacher, list });
  const r = add([{ no: 1, name: '가' }, { no: 5, name: '덮어쓰기' }, { no: 2, name: '=나', pin: '0420' }]);
  assert.deepEqual(r.pins.map((p) => [p.no, p.name]), [[1, '가'], [2, '나']]); assert.equal(r.pins[1].pin, '0420'); assert.deepEqual(r.skipped, [5]);
  assert.deepEqual(r.students.map((s) => [s.no, s.name]), [[1, '가'], [2, '나'], [5, '가나다']]);
  const login = (no, pin) => w.post({ action: 'login', classId: '4-1', no, pin });
  for (const p of r.pins) assert.equal(login(p.no, p.pin).me.no, p.no);
  assert.ok(login(5, w.pin).ok);
  const n = w.post({ action: 'resetPins', teacher: w.teacher, nos: [1, 5, 77] }).pins; assert.deepEqual(n.map((p) => p.no), [1, 5]);
  for (const p of n) assert.ok(login(p.no, p.pin).ok);
  assert.ok(login(2, '0420').ok);
  assert.equal(add([{ no: 0, name: 'x' }]).error, 'bad_input'); assert.equal(add([{ no: 9, name: 'x' }], 'x').error, 'unauthorized'); assert.equal(w.post({ action: 'resetPins', nos: [1] }).error, 'unauthorized');
});

test('예전 시트도 그대로 이어 쓴다: 첫 줄 이름, 하루 문제 수, 계산별 기록이 없는 날', async () => {
  const w = ready(), sh = (n) => w.master.getSheetByName(n).rows;
  sh('반')[1][6] = 'auto'; sh('하루기록')[0].length = 15; sh('하루기록').push(['2027-02-09-5', '2027-02-09', '5', 's9', '4', '6', '1', '1', '3', '4', '300', 'Y', '{}', '', '']);
  const g = w.post({ action: 'getClass', teacher: w.teacher });
  assert.equal(g.cls.count, 10); assert.equal(g.version, (await import('../js/config.js')).CONFIG.SERVER_VERSION); assert.deepEqual(g.stats, {}); assert.equal(sh('하루기록')[0][15], '계산별 기록'); assert.equal(sh('반')[0][6], '하루 문제 수');
  assert.equal(w.post({ action: 'record', teacher: w.teacher, no: 5 }).days.length, 1);
});

test('더 풀기: 하루 기록은 그대로 두고, 더 푼 수와 계산별 기록과 오답이 남는다', async () => {
  const { makeDay, byType } = await import('../js/practice.js');
  const w = ready(), token = w.post({ action: 'login', classId: '4-1', no: 5, pin: w.pin }).token, o = { date: '2027-02-10', classId: '4-1', no: 5, open: ['s6', 's20'], count: 5 };
  const day = makeDay({ ...o, salt: '|a' }); assert.notDeepEqual(day.items, makeDay({ ...o, salt: '|b' }).items); assert.notDeepEqual(day.items, makeDay(o).items);
  day.items.forEach((x, i) => { if (i < 4) x.st = i ? 'ok' : 'fail'; });
  const note = { id: '2027-02-10-31', date: '2027-02-10', p: day.items[0].p, v: ['1'], g: '1', m: ['top'], fixed: '', rv: 0 }, save = (id, items = day.items, t = token) => w.post({ action: 'saveMore', token: t, more: { id, date: day.date, items, ms: 9000 }, notes: [note] });
  let me = save('abcd1').me; me = save('abcd1').me; assert.deepEqual(me.extra, { '2027-02-10': 4 }); assert.equal(me.days.length, 0); assert.equal(me.notes.length, 1);
  me = save('abcd2').me; assert.deepEqual(me.extra, { '2027-02-10': 8 });
  const g = w.post({ action: 'getClass', teacher: w.teacher }); assert.deepEqual(g.extra, { 5: 8 }); assert.deepEqual(g.done, []); assert.deepEqual(g.times, {}); assert.deepEqual(g.stats[5][0], { date: day.date, t: byType(day.items) });
  assert.deepEqual(w.post({ action: 'record', teacher: w.teacher, no: 5 }).extra, { '2027-02-10': 8 });
  assert.equal(save('abcd3', []).error, 'bad_input'); assert.equal(save('../x').error, 'bad_input'); assert.equal(save('abcd4', day.items, w.teacher).error, 'unauthorized');
});

test('단원평가와 메모: 교사만 읽고 쓰고, 고치고 지울 수 있고, 학생에게는 가지 않는다', () => {
  const w = ready(), T = (o) => w.post({ teacher: w.teacher, ...o }), t = { id: 'abcd1', date: '2027-02-09', name: '3단원 곱셈과 나눗셈', max: 100, scores: { 5: 85, 6: 40.5, 7: 101, 8: -1, 0: 3, x: 3, 9: '' } };
  assert.deepEqual(T({ action: 'saveTest', test: t }).tests, [{ ...t, scores: { 5: 85, 6: 40.5 }, seq: 0, unit: '', term: 0 }]);
  assert.deepEqual(T({ action: 'saveTest', test: { ...t, scores: { 5: 90 } } }).tests[0].scores, { 5: 90 }); T({ action: 'saveTest', test: { ...t, id: 'abcd2', name: '4단원' } });
  for (const bad of [{ id: '../x' }, { date: 'x' }, { name: ' ' }, { max: 0 }]) assert.equal(T({ action: 'saveTest', test: { ...t, ...bad } }).error, 'bad_input');
  T({ action: 'saveStudent', no: 6, name: '라마바' });
  const m = { id: 'memo1', date: '2027-02-10', text: '=분수에서 자주 막힘\n보충 필요' };
  assert.equal(T({ action: 'saveMemo', no: 5, memo: m }).memos[0].text, '분수에서 자주 막힘\n보충 필요'); assert.deepEqual(T({ action: 'saveMemo', no: 6, memo: { ...m, text: '여섯' } }).memos.map((x) => x.text), ['여섯']);
  assert.deepEqual(T({ action: 'record', no: 5 }).memos.map((x) => x.id), ['memo1']); assert.equal(T({ action: 'saveMemo', no: 50, memo: m }).error, 'bad_input');
  const r = w.post({ action: 'login', classId: '4-1', no: 5, pin: w.pin }), seen = JSON.stringify([r, w.post({ action: 'me', token: r.token })]); assert.ok(r.ok && !/곱셈과 나눗셈|막힘|"tests"|"memos"/.test(seen));
  for (const action of ['saveTest', 'deleteTest', 'saveMemo', 'deleteMemo', 'record', 'getClass']) assert.equal(w.post({ action, teacher: r.token, token: r.token, no: 5, id: 'abcd1', test: t, memo: m }).error, 'unauthorized');
  assert.deepEqual(T({ action: 'deleteTest', id: 'abcd1' }).tests.map((x) => x.id), ['abcd2']); assert.deepEqual(T({ action: 'deleteTest', id: 'abcd1' }).tests.length, 1);
  assert.deepEqual(T({ action: 'deleteMemo', no: 5, id: 'memo1' }).memos, []); assert.equal(T({ action: 'record', no: 6 }).memos.length, 1); assert.equal(T({ action: 'getClass' }).tests.length, 1);
});

test('달력에서 하루 기록 보기: 자기 것만, 문제별 결과와 더 푼 묶음까지', async () => {
  const { makeDay, byType } = await import('../js/practice.js'), { addTypes } = await import('../js/records.js');
  const w = ready(), token = w.post({ action: 'login', classId: '4-1', no: 5, pin: w.pin }).token, six = w.post({ action: 'saveStudent', teacher: w.teacher, no: 6, name: '라마바' }), t6 = w.post({ action: 'login', classId: '4-1', no: 6, pin: six.pin }).token;
  const date = '2027-02-10', day = { ...makeDay({ date, classId: '4-1', no: 5, open: ['s6', 's9'], count: 5 }), ms: 60000 };
  day.items.forEach((x, i) => { x.st = i === 0 ? 'fail' : i === 1 ? 'fixed' : 'ok'; if (i < 2) x.m = ['carry']; if (!i) x.v = ['1']; });
  w.post({ action: 'save', token, day, notes: [] }); w.post({ action: 'saveMore', token, more: { id: 'abcd1', date, items: day.items.slice(0, 3), ms: 1 }, notes: [] });
  const r = w.post({ action: 'dayLog', token, date });
  assert.deepEqual(r.items.map((x) => x.st), ['fail', 'fixed', 'ok', 'ok', 'ok']); assert.deepEqual(r.items[0], { p: JSON.parse(JSON.stringify(day.items[0].p)), st: 'fail', m: ['carry'], v: ['1'] });
  assert.deepEqual(r.more, [{ n: 3, ok: 1, t: byType(day.items.slice(0, 3)) }]);
  assert.deepEqual(w.post({ action: 'dayLog', token: t6, no: 5, date }), { ok: true, items: [], more: [] }); // 다른 학생 번호를 넣어도 자기 것만
  assert.deepEqual(w.post({ action: 'dayLog', teacher: w.teacher, no: 5, date }), r);
  assert.equal(w.post({ action: 'dayLog', token: 'x', date }).error, 'unauthorized'); assert.equal(w.post({ action: 'dayLog', teacher: 'x', no: 5, date }).error, 'unauthorized'); assert.equal(w.post({ action: 'dayLog', token, date: 'x' }).error, 'bad_input');
  assert.deepEqual(addTypes([{ s6: [2, 1, { carry: 1 }] }, { s6: [3, 3, {}], s9: [1, 0, { carry: 1 }] }]), { s6: [5, 4, { carry: 1 }], s9: [1, 0, { carry: 1 }] });
});

test('기록이 많이 쌓이면 지난달부터만 읽고, 앞의 기록과 못 푼 오답은 빠지지 않는다', async () => {
  const { makeDay, byType } = await import('../js/practice.js'), w = ready(), sh = (n) => w.master.getSheetByName(n), iso = (back) => new Date(Date.parse('2027-02-10T01:00:00Z') - back * 864e5).toISOString().slice(0, 10);
  const login = () => w.post({ action: 'login', classId: '4-1', no: 5, pin: w.pin }), day = { ...makeDay({ date: '2027-02-10', classId: '4-1', no: 5, open: ['s6'], count: 5 }), ms: 9000 };
  w.post({ action: 'getClass', teacher: w.teacher }); day.items.forEach((x) => { x.st = 'ok'; });
  const t = JSON.stringify(byType(day.items)), work = JSON.stringify({ p: day.items[0].p, v: ['1'], m: ['carry'] });
  w.post({ action: 'saveMore', token: login().token, more: { id: 'zzzz', date: day.date, items: day.items, ms: 1 }, notes: [] });
  const add = (days) => { for (const back of days) for (const no of [5, 15, 6]) { const d = iso(back);
    sh('하루기록').rows.push([`${d}-${no}`, d, no, 's6', 4, 5, 0, 1, '', '', 60, 'Y', JSON.stringify(day), 2, 3, t]); sh('오답노트').rows.push([`${no}|${d}-01`, d, no, 's6', 'x', '1', 'carry', back > 100 && back < 398 ? d : '', 1, work]); sh('더풀기').rows.push([`${d}-${no}-ab${back}`, d, no, 3, 2, 9, t]); } };
  const old = Array.from({ length: 400 }, (_, i) => 400 - i);
  add(old.slice(0, 200)); assert.equal(login().me.since, undefined); assert.equal(login().me.days.length, 200); // 적을 때는 모두 준다
  add(old.slice(200)); [sh('하루기록').rows[1190], sh('하루기록').rows[1100]] = [sh('하루기록').rows[1100], sh('하루기록').rows[1190]]; // 늦게 보낸 기록은 차례가 바뀌어 있다
  const { me, token } = login(), all = w.post({ action: 'history', token }), key = (l) => l.map((x) => x.id || x.date).sort();
  assert.equal(me.since, '2027-01-01'); assert.equal(all.days.length, 400); assert.equal(all.notes.length, 400); assert.equal(Object.keys(all.extra).length, 401);
  assert.deepEqual(key(me.days), key(all.days.filter((d) => d.date >= me.since))); assert.deepEqual(me.extra, Object.fromEntries(Object.entries(all.extra).filter(([d]) => d >= me.since)));
  const left = all.notes.filter((n) => !n.fixed && n.date < me.since).slice(0, 10); assert.equal(left.length, 10); // 오래된 것부터 열 개
  assert.deepEqual(key(me.notes), key([...left, ...all.notes.filter((n) => n.date >= me.since)]));
  // 저장: 새 줄은 한 번만 생기고, 오래된 오답도 제 줄에서 해결된다
  const rows = sh('하루기록').rows.length, fix = { ...left[0], fixed: day.date }, n = sh('오답노트').rows.length;
  w.post({ action: 'save', token, day, notes: [fix] }); const after = w.post({ action: 'save', token, day, notes: [fix] }).me;
  assert.equal(sh('하루기록').rows.length, rows + 1); assert.equal(sh('오답노트').rows.length, n); assert.ok(after.days.some((d) => d.date === day.date)); assert.deepEqual(after.day.items, JSON.parse(JSON.stringify(day.items))); assert.ok(!after.notes.some((x) => x.id === fix.id));
  const cut = { ...day, items: day.items.map((x, i) => (i ? x : { ...x, st: '' })) }; assert.ok(w.post({ action: 'save', token, day: cut, notes: [] }).me.days.some((d) => d.date === day.date)); // 끝낸 날은 덜 푼 기록으로 덮이지 않는다
  const g = w.post({ action: 'getClass', teacher: w.teacher }); assert.deepEqual(g.done, [5]); assert.deepEqual(g.times, { 5: 9 }); assert.deepEqual(g.extra, { 5: 5 }); assert.equal(g.stats[15].length, 56); assert.equal(g.stats[5].length, 58); assert.equal(g.speed.n, 1);
  const r = w.post({ action: 'record', teacher: w.teacher, no: 15 }); assert.equal(r.since, me.since); assert.equal(w.post({ action: 'history', teacher: w.teacher, no: 15 }).days.length, 400);
  assert.equal(w.post({ action: 'dayLog', token, date: iso(390) }).items.length, 5); assert.deepEqual(w.post({ action: 'dayLog', token, date: iso(390) }).more, [{ n: 3, ok: 2, t: JSON.parse(t) }]); assert.equal(w.post({ action: 'history', token: 'x' }).error, 'unauthorized');
});

test('단원평가: 날짜 없이, 맞은 개수로 넣고, 정한 순서를 지킨다', async () => {
  const { inOrder, shown, pointsOf } = await import('../js/card.js'), w = ready(), id = (d) => Date.parse(d).toString(36), post = (o) => w.post({ teacher: w.teacher, ...o });
  const save = (t) => post({ action: 'saveTest', test: { max: 100, scores: { 5: 80 }, date: '', ...t } }), names = (r) => inOrder(r.tests).map((t) => t.name).join('');
  w.master.insertSheet('단원평가').rows.push(['id', '날짜', '평가', '만점', '점수(번호: 점수)'], ['old00', '2027-01-20', 'ㄴ', 100, '{"5":70}']); // 칸이 다섯 개이던 예전 시트
  save({ id: id('2027-01-10'), name: 'ㄱ' }); let r = save({ id: id('2027-02-01'), name: 'ㄷ', max: 20, unit: 'count', scores: { 5: 15 } });
  assert.equal(names(r), 'ㄱㄴㄷ'); assert.equal(w.master.getSheetByName('단원평가').rows[0][6], '방식');
  const c = r.tests.find((t) => t.name === 'ㄷ'); assert.equal(c.unit, 'count'); assert.equal(c.date, ''); assert.deepEqual(c.scores, { 5: 15 }); assert.equal(shown(c, 15), 75); assert.equal(shown({ unit: 'count', max: 12 }, 7), 58.3); assert.equal(shown({ max: 50 }, 40), 40);
  const p = pointsOf(r.tests, [{ no: 5, active: true }], 5)[2]; assert.equal(p.me, 75); assert.equal(p.score, 75); assert.equal(p.avgScore, 75);
  r = post({ action: 'orderTests', ids: [c.id, 'old00', id('2027-01-10')] }); assert.equal(names(r), 'ㄷㄴㄱ');
  assert.equal(names(save({ ...c, scores: { 5: 16 } })), 'ㄷㄴㄱ'); assert.equal(names(save({ id: id('2026-01-01'), name: 'ㄹ' })), 'ㄷㄴㄱㄹ'); // 고쳐도 그대로, 새것은 맨 뒤
  assert.equal(save({ id: 'abcd', name: 'x', date: '2월' }).error, 'bad_input'); assert.equal(w.post({ action: 'orderTests', ids: [] }).error, 'unauthorized');
});

test('단원평가 학기: 예전 이름의 4-2를 읽어 정리하고, 학기끼리 모은다', async () => {
  const { inOrder, tidy } = await import('../js/card.js'), w = ready(), T = (o) => w.post({ teacher: w.teacher, ...o });
  const n = (name, date = '2026-12-02') => { const t = tidy({ id: 'aaaa', name, date }); return [t.term, t.name]; };
  assert.deepEqual(n('4-2 / 3.소수의 덧셈과 뺄셈'), [2, '3.소수의 덧셈과 뺄셈']); assert.deepEqual(n('4-2 /4. 사각형'), [2, '4. 사각형']); assert.deepEqual(n('4-1 3단원'), [1, '3단원']); assert.deepEqual(n('4-1'), [2, '4-1']);
  assert.deepEqual(n('3단원', '2026-05-02'), [1, '3단원']); assert.deepEqual(n('3단원', '2027-01-02'), [2, '3단원']); assert.deepEqual(n('4-12 어림', '2026-05-02'), [1, '4-12 어림']);
  const save = (id, name, term) => T({ action: 'saveTest', test: { id, name, term, max: 100, date: '', scores: { 5: 1 } } });
  save('aaaa', 'ㄴ', 2); const r = save('bbbb', 'ㄱ', 1); assert.equal(inOrder(r.tests).map((t) => t.name + t.term).join(), 'ㄱ1,ㄴ2'); assert.equal(save('cccc', 'x', 7).tests[2].term, 0);
});
