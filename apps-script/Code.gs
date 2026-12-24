/**
 * 매일 연산 서버 (Apps Script)
 * 반마다 구글 시트 하나, 서버 하나. 빈 원본 시트의 사본을 만들면 이 코드도 함께 복사된다.
 * 탭: '반'(반 정보, 하루 문제 수, 고른 계산), '학생'(번호, 이름, 변환한 비밀번호, 학생별 설정), '하루기록'(하루에 한 줄), '더풀기'(학생이 골라 더 푼 묶음마다 한 줄), '오답노트'
 * 문제는 앱(js/stages.js, js/calc.js)에 모두 들어 있고, 여기에는 담임이 고른 범위만 저장한다.
 * 비밀번호는 그대로 저장하지 않고, 스크립트 속성의 비밀값(SECRET)으로 변환해 저장한다.
 */
const VERSION = 7; // js/config.js의 SERVER_VERSION과 같아야 한다
const TZ = 'Asia/Seoul', MAX_FAILS = 5, LOCK_SEC = 600, TEACHER_HOURS = 12, KEEP_DAYS = 30;
const CLASS_HEAD = ['반', '이름', '학년', '반 코드', '(쓰지 않음)', '교사 비밀번호(변환)', '하루 문제 수', '고른 계산'];
const DAY_HEAD = ['id', '날짜', '번호', '첫 문제', '한 번에 맞힘', '문제 수', '고쳐서 맞힘', '오답', '(쓰지 않음)', '(쓰지 않음)', '걸린 시간(초)', '완료', '문제별 기록', '로그인(초)', '가장 느린 저장(초)', '계산별 기록'];
const MORE_HEAD = ['id', '날짜', '번호', '푼 문제', '한 번에 맞힘', '걸린 시간(초)', '계산별 기록'];
const TEST_HEAD = ['id', '날짜', '평가', '만점', '점수(번호: 점수)'], MEMO_HEAD = ['id', '날짜', '번호', '메모']; // 교사만 읽고 쓴다
const NOTE_HEAD = ['id', '날짜', '번호', '계산', '문제', '입력한 답', '실수', '해결한 날', '복습 횟수', '풀이'];
const STUDENT_HEAD = ['번호', '이름', '비밀번호(변환)', '사용', '(쓰지 않음)', '학생별 설정'];
// js/stages.js와 같은 순서. [id, 학년, 지금 쓸 수 있는지]
const STAGES = [['r1', 2, 1], ['r2', 2, 1], ['s1', 3, 1], ['s2', 3, 1], ['s3', 3, 1], ['s4', 3, 1], ['s5', 3, 1], ['s6', 3, 1], ['s7', 3, 1], ['s8', 3, 1],
  ['s9', 4, 1], ['s10', 4, 1], ['s11', 4, 1], ['s12', 4, 1], ['s13', 4, 1], ['s14', 4, 1], ['s15', 4, 1], ['s16', 5, 1], ['s17', 5, 1], ['s18', 5, 1],
  ['s19', 5, 1], ['s20', 5, 1], ['s21', 5, 1], ['s22', 5, 1], ['s23', 6, 1], ['s24', 6, 1], ['s25', 6, 1], ['s26', 6, 1], ['s27', 6, 1], ['s28', 6, 1]];
const at_ = function (id) { return STAGES.findIndex(function (s) { return s[0] === id; }); };
const ready_ = function (id) { const i = at_(id); return i >= 0 && !!STAGES[i][2]; };

// ---------- 메뉴 ----------
function onOpen() {
  SpreadsheetApp.getUi().createMenu('매일 연산').addItem('우리 반 만들기', 'menuMakeClass').addItem('교사 비밀번호 정하기', 'menuResetTeacher').addToUi();
}
function menuMakeClass() {
  const ui = SpreadsheetApp.getUi(), r = ui.prompt('우리 반 만들기', '학년-반을 넣으세요. 예: 4-1', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const c = makeClass_(r.getResponseText().trim());
  ui.alert(c.error || '반 코드: ' + c.code + '\n교사 비밀번호: ' + c.pw + '\n\n비밀번호는 지금만 보입니다. 적어 두세요.');
}
function menuResetTeacher() {
  const ui = SpreadsheetApp.getUi(), c = classes_()[0];
  if (!c) { ui.alert('먼저 우리 반 만들기를 눌러 주세요.'); return; }
  const r = ui.prompt('교사 비밀번호 정하기', '쓰고 싶은 비밀번호를 넣으세요. 여섯 글자 이상이면 됩니다.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pw = r.getResponseText().trim();
  if (weak_(pw, c)) { ui.alert(WEAK); return; }
  setPw_(c, pw);
  ui.alert('비밀번호를 바꿨습니다. 교사 화면에서 다시 로그인해 주세요.');
}
const WEAK = '여섯 글자 이상으로, 123456이나 같은 글자만 반복한 것, 반 코드는 빼고 정해 주세요.';
function weak_(pw, c) { return pw.length < 6 || pw.length > 50 || /^(.)\1+$/.test(pw) || '01234567890'.indexOf(pw) >= 0 || '09876543210'.indexOf(pw) >= 0 || pw === c.code; }
function setPw_(c, pw) {
  c.pw = hash_('t|' + c.id + '|' + pw);
  classSheet_().getRange(c.row, 6).setValue(c.pw);
  CacheService.getScriptCache().remove('t|' + c.id);
}
function makeClass_(id) {
  const m = /^([3-6])-([1-9])$/.exec(id);
  if (!m) return { error: '3-1처럼 넣어 주세요. 3~6학년만 만들 수 있습니다.' };
  // 다른 반 시트를 복사하면 그 반의 학생과 기록이 따라오므로 막는다
  if (classes_().length) return { error: '이 시트에는 이미 ' + classes_()[0].name + '이 있습니다. 빈 원본 시트의 사본에서 만들어 주세요.' };
  // 반 코드 앞 두 자리는 학년과 반. 앱이 이것으로 그 반의 서버를 찾는다
  const grade = Number(m[1]), code = m[1] + m[2] + String(rand_(10000)).padStart(4, '0');
  tab_('학생', STUDENT_HEAD); tab_('하루기록', DAY_HEAD); tab_('오답노트', NOTE_HEAD);
  const pw = randomPw_(), stages = {};
  STAGES.forEach(function (s) { if (s[2] && (s[1] === grade || s[1] === grade - 1)) stages[s[0]] = { on: true, from: '' }; });
  const cs = classSheet_();
  const row = cs.getLastRow() + 1;
  cs.getRange(row, 1, 1, 8).setNumberFormat('@').setValues([[id, grade + '학년 ' + m[2] + '반', String(grade), code, '', hash_('t|' + id + '|' + pw), '10', JSON.stringify(stages)]]);
  return { code: code, pw: pw };
}

// ---------- 요청 ----------
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return json_({ ok: true, service: 'maeil-yeonsan' }); }
function doPost(e) {
  try { return json_(handle_(JSON.parse(e.postData.contents))); }
  catch (err) { console.error(err); return json_({ ok: false, error: 'server' }); }
}
function handle_(q) {
  switch (q.action) {
    case 'classInfo': {
      const c = classes_().filter(function (x) { return x.code === String(q.code); })[0];
      if (!c) return no_('no_class');
      return { ok: true, classId: c.id, name: c.name, nos: students_(c).filter(function (s) { return s.active; }).map(function (s) { return s.no; }) };
    }
    case 'classes': return { ok: true, classes: classes_().map(function (c) { return { id: c.id, name: c.name }; }) };
    case 'login': return login_(q);
    case 'me': {
      const r = byToken_(q.token);
      return r ? { ok: true, me: me_(r.c, r.st) } : no_('unauthorized');
    }
    case 'save': {
      const r = byToken_(q.token);
      if (!r) return no_('unauthorized');
      const res = locked_(function () { return saveDay_(r.c, r.st, q); });
      if (res.ok) res.me = me_(r.c, r.st); // 읽기는 줄을 비켜 준 뒤에
      return res;
    }
    case 'saveMore': {
      const r = byToken_(q.token);
      if (!r) return no_('unauthorized');
      const res = locked_(function () { return saveMore_(r.c, r.st, q); });
      if (res.ok) res.me = me_(r.c, r.st);
      return res;
    }
    case 'dayLog': {
      if (q.teacher) break; // 교사는 아래에서 확인한다
      const r = byToken_(q.token);
      return r ? dayLog_(r.c, r.st.no, q.date) : no_('unauthorized');
    }
    case 'teacherLogin': return teacherLogin_(q);
  }
  const c = teacherClass_(q.teacher);
  if (!c) return no_('unauthorized');
  switch (q.action) {
    case 'getClass': return { ok: true, version: VERSION, cls: clsView_(c), students: students_(c).map(view_), done: days_(c).filter(function (d) { return d.done && d.date === day_(); }).map(function (d) { return d.no; }), tests: tests_(), times: times_(c), speed: speed_(c), stats: stats_(c), extra: more_().filter(function (m) { return m.date === day_(); }).reduce(function (o, m) { o[m.no] = (o[m.no] || 0) + m.n; return o; }, {}) };
    case 'record': return { ok: true, days: daysOf_(c, Number(q.no)), notes: notesOf_(c, Number(q.no)), extra: extraOf_(Number(q.no)), memos: memos_(Number(q.no)) };
    case 'dayLog': return dayLog_(c, Number(q.no), q.date);
    case 'saveTest': return locked_(function () { return saveTest_(q.test || {}); });
    case 'deleteTest': return locked_(function () { remove_(tab_('단원평가', TEST_HEAD), String(q.id)); return { ok: true, tests: tests_() }; });
    case 'saveMemo': return locked_(function () { return saveMemo_(c, Number(q.no), q.memo || {}); });
    case 'deleteMemo': return locked_(function () { remove_(tab_('교사메모', MEMO_HEAD), Number(q.no) + '-' + q.id); return { ok: true, memos: memos_(Number(q.no)) }; });
    case 'setPassword': {
      const bad = guard_('t|' + c.id, c.pw === hash_('t|' + c.id + '|' + String(q.old || '')));
      if (bad) return bad;
      const pw = String(q.pw || '').trim();
      if (weak_(pw, c)) return no_('weak');
      return locked_(function () { setPw_(c, pw); return { ok: true, token: teacherToken_(c, String(q.teacher).split('.')[1]) }; });
    }
    case 'saveStages': return locked_(function () { return saveStages_(c, q); });
    case 'saveStudent': return locked_(function () { return saveStudent_(c, q); });
    case 'addStudents': return locked_(function () { return addStudents_(c, q); });
    case 'resetPins': return locked_(function () { return resetPins_(c, q); });
    case 'resetPin': return locked_(function () {
      const st = students_(c).filter(function (s) { return s.no === Number(q.no); })[0];
      if (!st) return no_('not_found');
      const pin = pin_();
      studentSheet_().getRange(st.row, 3).setValue(hash_('s|' + c.id + '|' + st.no + '|' + pin));
      CacheService.getScriptCache().remove('f|' + c.id + '|' + st.no);
      return { ok: true, pin: pin };
    });
    default: return no_('unknown_action');
  }
}
function no_(error, more) { return Object.assign({ ok: false, error: error }, more || {}); }
function locked_(fn) { const l = LockService.getScriptLock(); if (!l.tryLock(12000)) return no_('busy'); try { return fn(); } finally { l.releaseLock(); } }

// ---------- 시트 ----------
function classSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('반');
  if (!sh) { sh = ss.insertSheet('반'); sh.getRange(1, 1, 1, CLASS_HEAD.length).setValues([CLASS_HEAD]); sh.setFrozenRows(1); }
  return sh;
}
function read_(sh, n) { const last = sh.getLastRow(); return last < 2 ? [] : sh.getRange(2, 1, last - 1, n).getValues(); }
function parse_(t) { try { return JSON.parse(t) || {}; } catch (e) { return {}; } }
// 예전 시트에는 이 칸에 'auto'가 들어 있어 기본값 10으로 읽는다
function count_(v) { const n = Math.round(Number(v)); return n ? Math.min(30, Math.max(3, n)) : 10; }
function classes_() {
  return read_(classSheet_(), 8).map(function (r, i) {
    return { row: i + 2, id: String(r[0]), name: String(r[1]), grade: Number(r[2]), code: String(r[3]), pw: String(r[5]), count: count_(r[6]), stages: parse_(r[7]) };
  }).filter(function (c) { return c.id; });
}
function findClass_(id) { return classes_().filter(function (c) { return c.id === String(id); })[0] || null; }
function clsView_(c) { return { id: c.id, name: c.name, grade: c.grade, code: c.code, count: c.count, stages: c.stages }; }
function studentSheet_() { return tab_('학생', STUDENT_HEAD); }
function students_(c) {
  return read_(studentSheet_(), 6).map(function (r, i) {
    return { row: i + 2, no: Number(r[0]), name: String(r[1]), pin: String(r[2]), active: String(r[3]) !== 'N', over: parse_(r[5]) };
  }).filter(function (s) { return s.no; }).sort(function (a, b) { return a.no - b.no; });
}
function view_(s) { return { no: s.no, name: s.name, active: s.active, over: s.over }; }

// ---------- 비밀값과 토큰 ----------
function secret_() {
  const p = PropertiesService.getScriptProperties();
  let s = p.getProperty('SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SECRET', s); }
  return s;
}
function hash_(text) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret_())).replace(/=+$/, ''); }
function rand_(n) { return parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 8), 16) % n; }
function pin_() { return String(rand_(10000)).padStart(4, '0'); }
function randomPw_() { const abc = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < 10; i++) s += abc[rand_(abc.length)]; return s; }
function day_(ms) { return Utilities.formatDate(ms ? new Date(ms) : new Date(), TZ, 'yyyy-MM-dd'); }
function sig_(kind, id, no, issued, pw) { return hash_(['token', kind, id, no, issued, pw].join('|')); }

function guard_(key, good) {
  const cache = CacheService.getScriptCache(), n = Number(cache.get(key) || 0);
  if (n >= MAX_FAILS) return no_('locked');
  if (good) { cache.remove(key); return null; }
  cache.put(key, String(n + 1), LOCK_SEC);
  return n + 1 >= MAX_FAILS ? no_('locked') : no_('wrong', { left: MAX_FAILS - n - 1 });
}
function login_(q) {
  const c = findClass_(q.classId);
  if (!c) return no_('no_class');
  const no = Number(q.no), st = students_(c).filter(function (s) { return s.no === no && s.active; })[0];
  const bad = guard_('f|' + c.id + '|' + no, !!st && /^\d{4}$/.test(String(q.pin)) && st.pin === hash_('s|' + c.id + '|' + no + '|' + q.pin));
  if (bad) return bad;
  const issued = String(Date.now());
  return { ok: true, token: [c.id, no, issued, sig_('s', c.id, no, issued, st.pin)].join('.'), me: me_(c, st) };
}
// 학생 토큰은 그날 하루만 쓸 수 있다. 비밀번호를 바꾸면 바로 끊긴다
function byToken_(token) {
  const p = String(token || '').split('.');
  if (p.length !== 4 || day_(Number(p[2])) !== day_()) return null;
  const c = findClass_(p[0]), st = c && students_(c).filter(function (s) { return s.no === Number(p[1]) && s.active; })[0];
  return st && sig_('s', c.id, st.no, p[2], st.pin) === p[3] ? { c: c, st: st } : null;
}
function teacherLogin_(q) {
  const c = findClass_(q.classId);
  if (!c) return no_('no_class');
  const bad = guard_('t|' + c.id, c.pw === hash_('t|' + c.id + '|' + String(q.pw || '')));
  if (bad) return bad;
  return { ok: true, token: teacherToken_(c, q.keep ? 'k' : 't') };
}
// t: 12시간, k: 30일(로그인 유지). 비밀번호를 바꾸면 모두 끊긴다
function teacherToken_(c, kind) {
  const issued = String(Date.now());
  return [c.id, kind, issued, sig_('t', c.id, kind, issued, c.pw)].join('.');
}
function teacherClass_(token) {
  const p = String(token || '').split('.');
  if (p.length !== 4 || (p[1] !== 't' && p[1] !== 'k')) return null;
  if (!(Date.now() - Number(p[2]) < (p[1] === 'k' ? KEEP_DAYS * 24 : TEACHER_HOURS) * 3600e3)) return null;
  const c = findClass_(p[0]);
  return c && sig_('t', c.id, p[1], p[2], c.pw) === p[3] ? c : null;
}

// ---------- 낼 계산 ----------
function open_(c, over) {
  const t = day_();
  return STAGES.filter(function (s) {
    if (!s[2] || over[s[0]] === 'off') return false;
    if (over[s[0]] === 'on' || over[s[0]] === 'more') return true;
    const x = c.stages[s[0]];
    return !!(x && x.on && (!x.from || x.from <= t));
  }).map(function (s) { return s[0]; });
}
function me_(c, st) {
  const open = open_(c, st.over), days = days_(c).filter(function (d) { return d.no === st.no; }), now = days.filter(function (d) { return d.date === day_(); })[0];
  return { no: st.no, name: st.name, className: c.name, open: open, more: open.filter(function (id) { return st.over[id] === 'more'; }), count: c.count, days: days.filter(function (d) { return d.done; }), notes: notesOf_(c, st.no), extra: extraOf_(st.no),
    day: now ? parse_(tab_('하루기록', DAY_HEAD).getRange(now.row, 13).getValues()[0][0]) : null };
}

// ---------- 하루 기록과 오답 노트 ----------
function tab_(name, head) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]); sh.setFrozenRows(1); }
  return sh;
}
// 문제별 기록(13번째 칸)은 길어서 필요할 때 한 줄만 읽는다
function days_(c) {
  return read_(tab_('하루기록', DAY_HEAD), 12).map(function (r, i) {
    return { row: i + 2, date: String(r[1]), no: Number(r[2]), stage: String(r[3]), score: Number(r[4]), total: Number(r[5]), fixed: Number(r[6]), failed: Number(r[7]), ms: Number(r[10]) * 1000, done: String(r[11]) === 'Y' };
  });
}
// 오늘 학생 태블릿에서 잰 시간: 로그인 평균, 가장 느린 저장
// 계산별 기록 {s4: [푼 문제, 한 번에 맞힘, {실수: 문제 수}]}. js/practice.js의 byType과 같은 규칙
function byType_(items) {
  const t = {};
  items.forEach(function (x) {
    if (!x.st || !x.p || at_(x.p.s) < 0) return;
    const r = t[x.p.s] || (t[x.p.s] = [0, 0, {}]), seen = {};
    r[0] += 1; if (x.st === 'ok') r[1] += 1;
    (Array.isArray(x.m) ? x.m : []).slice(0, 5).forEach(function (k) { if (/^[a-z]{2,8}$/.test(k) && !seen[k]) { seen[k] = 1; r[2][k] = (r[2][k] || 0) + 1; } });
  });
  return t;
}
/** 학생마다 최근 4주의 계산별 기록 {5: [{date, t}]} */
function stats_(c) {
  heads_();
  const from = day_(Date.now() - 28 * 864e5), rows = days_(c).filter(function (d) { return d.date >= from; }), out = {};
  more_().forEach(function (m) { if (m.date >= from) (out[m.no] = out[m.no] || []).push({ date: m.date, t: parse_(m.t) }); });
  if (!rows.length) return out;
  const a = rows[0].row, v = tab_('하루기록', DAY_HEAD).getRange(a, 16, rows[rows.length - 1].row - a + 1, 1).getValues();
  rows.forEach(function (d) { const t = v[d.row - a][0]; if (t) (out[d.no] = out[d.no] || []).push({ date: d.date, t: parse_(t) }); });
  return out;
}
/** 예전 시트의 첫 줄 이름을 지금 것으로 한 번 바꾼다 */
function heads_() {
  const sh = tab_('하루기록', DAY_HEAD);
  if (String(sh.getRange(1, 16).getValues()[0][0]) === DAY_HEAD[15]) return;
  [[sh, DAY_HEAD], [classSheet_(), CLASS_HEAD], [studentSheet_(), STUDENT_HEAD], [tab_('오답노트', NOTE_HEAD), NOTE_HEAD]].forEach(function (x) { x[0].getRange(1, 1, 1, x[1].length).setValues([x[1]]); });
}
function speed_(c) {
  const rows = days_(c).filter(function (d) { return d.date === day_(); });
  if (!rows.length) return null;
  const a = rows[0].row, b = rows[rows.length - 1].row, v = tab_('하루기록', DAY_HEAD).getRange(a, 14, b - a + 1, 2).getValues();
  const pick = function (k) { return v.map(function (r) { return Number(r[k]) || 0; }).filter(Boolean); }, login = pick(0), save = pick(1);
  return { n: rows.length, login: login.length ? login.reduce(function (x, y) { return x + y; }, 0) / login.length : 0, save: save.length ? Math.max.apply(null, save) : 0 };
}
/** 오늘 문제를 다 푼 학생이 걸린 시간(초) {5: 293} */
function times_(c) { const t = day_(), o = {}; days_(c).forEach(function (d) { if (d.done && d.date === t) o[d.no] = Math.round(d.ms / 1000); }); return o; }
/** 더 푼 묶음들 */
function more_() {
  return read_(tab_('더풀기', MORE_HEAD), 7).map(function (r) { return { date: String(r[1]), no: Number(r[2]), n: Number(r[3]), ok: Number(r[4]), t: r[6] }; });
}
/** 날마다 더 푼 문제 수 {'2027-02-10': 10} */
function extraOf_(no) { const o = {}; more_().forEach(function (m) { if (m.no === no) o[m.date] = (o[m.date] || 0) + m.n; }); return o; }
/** 달력에서 누른 날 하루의 문제별 기록과 더 푼 묶음 */
function dayLog_(c, no, date) {
  if (!DATE.test(date)) return no_('bad_input');
  const d = days_(c).filter(function (x) { return x.no === no && x.date === date; })[0];
  const body = d ? parse_(tab_('하루기록', DAY_HEAD).getRange(d.row, 13).getValues()[0][0]) : {};
  return { ok: true, items: (body.items || []).filter(function (x) { return x.st && x.p; }).map(function (x) { return { p: x.p, st: x.st, m: x.m || [], v: x.v }; }),
    more: more_().filter(function (m) { return m.no === no && m.date === date; }).map(function (m) { return { n: m.n, ok: m.ok, t: parse_(m.t) }; }) };
}
function sec_(ms) { const n = Number(ms); return n > 0 && n < 6e5 ? Math.round(n / 100) / 10 : ''; }
function daysOf_(c, no) { return days_(c).filter(function (d) { return d.no === no && d.done; }); }
function notesOf_(c, no) {
  return read_(tab_('오답노트', NOTE_HEAD), 10).filter(function (r) { return Number(r[2]) === no; }).map(function (r) {
    const x = parse_(r[9]);
    return { id: String(r[0]).split('|')[1], date: String(r[1]), p: x.p, v: x.v, m: x.m || [], g: String(r[5]), fixed: String(r[7]), rv: Number(r[8]) || 0 };
  }).filter(function (n) { return n.p; });
}
function upsert_(sh, row) {
  const ids = read_(sh, 1);
  let at = ids.length + 2;
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === row[0]) { at = i + 2; break; }
  sh.getRange(at, 1, 1, row.length).setNumberFormat('@').setValues([row.map(function (v) { return String(v).replace(/^[=+@]+/, ''); })]);
}
const DATE = /^\d{4}-\d{2}-\d{2}$/;
function remove_(sh, id) { read_(sh, 1).forEach(function (r, i) { if (String(r[0]) === id) id = i + 2; }); if (typeof id === 'number') sh.deleteRow(id); }

// ---------- 단원평가와 교사 메모 ----------
function tests_() {
  return read_(tab_('단원평가', TEST_HEAD), 5).filter(function (r) { return r[0]; }).map(function (r) { return { id: String(r[0]), date: String(r[1]), name: String(r[2]), max: Number(r[3]), scores: parse_(r[4]) }; });
}
function saveTest_(t) {
  const name = String(t.name || '').trim().slice(0, 40), max = Number(t.max), scores = {};
  if (!/^[a-z0-9]{4,12}$/.test(t.id) || !DATE.test(t.date) || !name || !(max >= 1 && max <= 1000)) return no_('bad_input');
  Object.keys(t.scores || {}).forEach(function (no) { const v = Number(t.scores[no]); if (/^[1-9][0-9]?$/.test(no) && t.scores[no] !== '' && t.scores[no] !== null && v >= 0 && v <= max) scores[no] = v; });
  upsert_(tab_('단원평가', TEST_HEAD), [t.id, t.date, name, max, JSON.stringify(scores)]);
  return { ok: true, tests: tests_() };
}
function memos_(no) {
  return read_(tab_('교사메모', MEMO_HEAD), 4).filter(function (r) { return Number(r[2]) === no; }).map(function (r) { return { id: String(r[0]).split('-')[1], date: String(r[1]), text: String(r[3]) }; });
}
function saveMemo_(c, no, m) {
  const text = String(m.text || '').trim().slice(0, 2000);
  if (!students_(c).some(function (s) { return s.no === no; }) || !/^[a-z0-9]{4,12}$/.test(m.id) || !DATE.test(m.date) || !text) return no_('bad_input');
  upsert_(tab_('교사메모', MEMO_HEAD), [no + '-' + m.id, m.date, no, text]);
  return { ok: true, memos: memos_(no) };
}

function saveDay_(c, st, q) {
  const d = q.day || {}, items = d.items, oldest = day_(Date.now() - 14 * 864e5);
  if (!DATE.test(d.date) || d.date > day_() || d.date < oldest || at_(d.stage) < 0 || !Array.isArray(items) || !items.length || items.length > 30) return no_('bad_input');
  const body = JSON.stringify({ date: d.date, stage: d.stage, items: items, ms: Number(d.ms) || 0 });
  if (body.length > 45000) return no_('bad_input');
  const n = function (f) { return items.filter(f).length; }, is = function (s) { return function (x) { return x.st === s; }; };
  const done = items.every(function (x) { return x.st === 'ok' || x.st === 'fixed' || x.st === 'fail'; });
  const had = days_(c).some(function (x) { return x.no === st.no && x.date === d.date && x.done; });
  // 이미 끝낸 날을 덜 푼 기록으로 덮어쓰지 않는다
  if (!had || done) upsert_(tab_('하루기록', DAY_HEAD), [d.date + '-' + st.no, d.date, st.no, d.stage, n(is('ok')), items.length, n(is('fixed')), n(is('fail')),
    '', '', Math.round((Number(d.ms) || 0) / 1000), done ? 'Y' : 'N', body, sec_(q.lag && q.lag.login), sec_(q.lag && q.lag.save), JSON.stringify(byType_(items))]);
  saveNotes_(st, q.notes);
  return { ok: true };
}
/** 학생이 골라 더 푼 한 묶음. 푼 문제만 세고, 같은 묶음을 다시 보내면 덮어쓴다 */
function saveMore_(c, st, q) {
  const d = q.more || {}, items = (Array.isArray(d.items) ? d.items : []).filter(function (x) { return x && (x.st === 'ok' || x.st === 'fixed' || x.st === 'fail'); });
  if (!DATE.test(d.date) || d.date > day_() || d.date < day_(Date.now() - 14 * 864e5) || !/^[a-z0-9]{4,12}$/.test(d.id) || !items.length || items.length > 30) return no_('bad_input');
  upsert_(tab_('더풀기', MORE_HEAD), [d.date + '-' + st.no + '-' + d.id, d.date, st.no, items.length, items.filter(function (x) { return x.st === 'ok'; }).length, Math.round((Number(d.ms) || 0) / 1000), JSON.stringify(byType_(items))]);
  saveNotes_(st, q.notes);
  return { ok: true };
}
function saveNotes_(st, notes) {
  (Array.isArray(notes) ? notes : []).slice(0, 30).forEach(function (x) {
    if (!/^\d{4}-\d{2}-\d{2}-\d{2}$/.test(x.id) || !DATE.test(x.date) || !x.p || at_(x.p.s) < 0) return;
    const work = JSON.stringify({ p: x.p, v: x.v, m: x.m });
    if (work.length > 5000) return;
    upsert_(tab_('오답노트', NOTE_HEAD), [st.no + '|' + x.id, x.date, st.no, x.p.s, String(x.p.text || x.p.a + ' ' + x.p.op + ' ' + x.p.b).slice(0, 60), String(x.g || '').slice(0, 30), (Array.isArray(x.m) ? x.m : []).join(', ').slice(0, 60),
      DATE.test(x.fixed) ? x.fixed : '', Number(x.rv) || 0, work]);
  });
}
function saveStages_(c, q) {
  const out = {};
  Object.keys(q.stages || {}).forEach(function (id) {
    const v = q.stages[id];
    if (ready_(id) && v && v.on) out[id] = { on: true, from: /^\d{4}-\d{2}-\d{2}$/.test(v.from) ? v.from : '' };
  });
  c.stages = out;
  c.count = count_(q.count);
  classSheet_().getRange(c.row, 7, 1, 2).setValues([[String(c.count), JSON.stringify(out)]]);
  return { ok: true, cls: clsView_(c) };
}
const pinHash_ = function (c, no, pin) { return hash_('s|' + c.id + '|' + no + '|' + pin); };
const name_ = function (v) { return String(v || '').trim().replace(/^[=+\-@]+/, '').slice(0, 20); };
// 명단 한꺼번에 추가. 이미 있는 번호는 건드리지 않고 건너뛴다. 비밀번호는 이 응답에서만 볼 수 있다
function addStudents_(c, q) {
  const used = {}, pins = [], rows = [], skipped = [];
  if (!Array.isArray(q.list) || !q.list.length || q.list.length > 60) return no_('bad_input');
  students_(c).forEach(function (s) { used[s.no] = true; });
  for (let i = 0; i < q.list.length; i++) {
    const x = q.list[i] || {}, no = Number(x.no), name = name_(x.name);
    if (!(no >= 1 && no <= 99 && no % 1 === 0) || !name) return no_('bad_input');
    if (used[no]) { skipped.push(no); continue; }
    used[no] = true;
    const pin = /^\d{4}$/.test(String(x.pin || '')) ? String(x.pin) : pin_();
    pins.push({ no: no, name: name, pin: pin });
    rows.push([String(no), name, pinHash_(c, no, pin), 'Y', '', '{}']);
  }
  const sh = studentSheet_();
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, 6).setNumberFormat('@').setValues(rows);
  return { ok: true, pins: pins, skipped: skipped, students: students_(c).map(view_) };
}
function resetPins_(c, q) {
  const want = Array.isArray(q.nos) ? q.nos.map(Number) : [], sh = studentSheet_(), cache = CacheService.getScriptCache();
  const pins = students_(c).filter(function (s) { return want.indexOf(s.no) >= 0; }).map(function (s) {
    const pin = pin_();
    sh.getRange(s.row, 3).setValue(pinHash_(c, s.no, pin));
    cache.remove('f|' + c.id + '|' + s.no);
    return { no: s.no, name: s.name, pin: pin };
  });
  return pins.length ? { ok: true, pins: pins } : no_('not_found');
}
function saveStudent_(c, q) {
  const no = Number(q.no), name = String(q.name || '').trim().replace(/^[=+\-@]+/, '').slice(0, 20); // 수식으로 읽히는 글자는 뺀다
  if (!(no >= 1 && no <= 99 && no % 1 === 0) || !name) return no_('bad_input');
  const over = {};
  Object.keys(q.over || {}).forEach(function (id) { if (ready_(id) && ['on', 'more', 'off'].indexOf(q.over[id]) >= 0) over[id] = q.over[id]; });
  const sh = studentSheet_(), old = students_(c).filter(function (s) { return s.no === no; })[0];
  const pin = old ? null : pin_();
  const row = old ? old.row : sh.getLastRow() + 1;
  sh.getRange(row, 1, 1, 6).setNumberFormat('@').setValues([[String(no), name, old ? old.pin : hash_('s|' + c.id + '|' + no + '|' + pin), q.active === false ? 'N' : 'Y', '', JSON.stringify(over)]]);
  const res = { ok: true, students: students_(c).map(view_) };
  if (pin) res.pin = pin;
  return res;
}
