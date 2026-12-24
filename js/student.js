import { api, say, isDemo } from './api.js';
import { STAGES, byId, today } from './stages.js';
import { $, $$, esc, math, app, mem, toast, gate, rod } from './ui.js';
import { makeDay, makeRetry, summary } from './practice.js';
import { calendar, notebook } from './records.js';
import { solve, result } from './solve.js';
import { textOf } from './calc.js';

const S = { cls: null, no: null, digits: '', busy: false };
const SUB = '날마다 조금씩, 꾸준히';
const pad = `<div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join('')}<button class="word" data-k="clear">모두 지우기</button><button data-k="0">0</button><button class="word" data-k="del">지우기</button></div>`;

export async function student() {
  const token = mem.get('token');
  if (token) {
    try { await enter((await api('me', { token })).me); return; } catch (e) {
      if (e.code !== 'unauthorized') { const old = mem.get('me'); if (old && mem.get('day')?.date === today()) { ME = old; home(); toast('인터넷이 끊겨 있어요. 푼 문제는 연결되면 보내요.'); } else code(say(e)); return; }
      mem.set('token', null);
    }
  }
  S.cls = mem.get('class'); S.no = mem.get('no');
  if (S.cls && S.no) pin(); else code();
}

/** 숫자판 화면: 자릿수를 다 채우면 done을 부른다 */
function keypad({ title, note, len, hide, extra, msg, done }) {
  S.digits = ''; S.busy = false;
  app().innerHTML = gate(`<div><h2>${title}</h2><p class="soft">${note}</p></div><div class="slots" role="img"></div><p class="err" role="alert">${esc(msg || '')}</p>${pad}${extra}`, SUB);
  const draw = () => {
    const box = $('.slots');
    box.className = 'slots';
    box.setAttribute('aria-label', `${len}자리 가운데 ${S.digits.length}자리 넣음`);
    box.innerHTML = Array.from({ length: len }, (_, i) => `<b class="${i === S.digits.length ? 'now' : ''}">${S.digits[i] ? (hide ? '●' : S.digits[i]) : ''}</b>`).join('');
  };
  const press = async (k) => {
    if (S.busy) return;
    if (k === 'clear') S.digits = ''; else if (k === 'del') S.digits = S.digits.slice(0, -1); else if (S.digits.length < len) S.digits += k;
    if (/\d/.test(k)) $('.err').textContent = '';
    draw();
    if (S.digits.length < len) return;
    S.busy = true;
    try { await done(S.digits); } catch (e) {
      const box = $('.slots'); if (!box) return;
      $('.err').textContent = e.code === 'wrong' ? `비밀번호가 달라요. ${e.data.left}번 더 틀리면 10분 동안 잠겨요.` : say(e) + (e.code === 'locked' ? ' 선생님께 말씀드려요.' : '');
      box.classList.add('no'); S.digits = '';
      setTimeout(() => { S.busy = false; if ($('.slots') === box) draw(); }, 450);
    }
  };
  $$('.pad button').forEach((b) => { b.onclick = () => press(b.dataset.k); });
  document.onkeydown = (e) => { if (e.ctrlKey || e.metaKey) return; if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
  draw();
}
const toTeacher = '<a class="link" href="#teacher">선생님 화면</a>';

function code(msg) {
  keypad({ title: '반 코드를 넣어요', note: '선생님이 알려 준 숫자 6개예요.', len: 6, msg,
    extra: `${isDemo ? '<p class="demo">체험용이에요. 반 코드 <b>410204</b>, 모든 학생 비밀번호 <b>1234</b></p>' : ''}<div>${toTeacher}</div>`,
    done: async (v) => { S.cls = await api('classInfo', { code: v }); numbers(); } });
}
function numbers() {
  document.onkeydown = null;
  app().innerHTML = gate(`<div><h2>${esc(S.cls.name)}, 내 번호는?</h2><p class="soft">한 번 고르면 이 태블릿이 기억해요.</p></div>
    <div class="nos">${S.cls.nos.map((n) => `<button data-n="${Number(n)}">${Number(n)}</button>`).join('') || '<p>아직 학생이 없어요. 선생님께 말씀드려요.</p>'}</div><div><button class="link" id="back">반 코드 다시 넣기</button></div>`, SUB);
  $$('.nos button').forEach((b) => { b.onclick = () => { S.no = Number(b.dataset.n); pin(); }; });
  $('#back').onclick = () => code();
}
function pin() {
  keypad({ title: `${esc(S.cls.name)} ${Number(S.no)}번`, note: '내 비밀번호 4자리를 넣어요.', len: 4, hide: true,
    extra: '<div class="row"><button class="link" id="other">내가 아니에요</button></div>',
    done: async (v) => {
      const t0 = performance.now(), r = await api('login', { classId: S.cls.classId, no: S.no, pin: v });
      mem.set('lag', { ...mem.get('lag', {}), login: Math.round(performance.now() - t0) });
      mem.set('class', { classId: S.cls.classId, name: S.cls.name, nos: S.cls.nos }); mem.set('no', S.no); mem.set('token', r.token);
      await enter(r.me);
    } });
  $('#other').onclick = () => { mem.set('class', null); mem.set('no', null); code(); };
}

/** 다음 문제를 크게: 덧셈·뺄셈·곱셈은 세로셈 모양으로 */
function sum(t) {
  const m = /^(\d+) ([+−×]) (\d+)$/.exec(t);
  return m ? `<div class="sum v" aria-label="${esc(t)}"><span><i></i>${m[1]}</span><span><i style="font-style:normal">${m[2]}</i>${m[3]}</span></div>` : `<div class="sum h">${math(t)}</div>`;
}

// ---------- 오늘 문제와 저장 ----------
let ME = null, DAY = null, MORE = null; // MORE: 학생이 골라 더 푸는 묶음
const keyOf = () => `${S.cls?.classId || mem.get('class')?.classId}:${ME.no}`;
const answered = (d) => d?.items.filter((x) => x.st).length ?? -1;
async function enter(me) {
  ME = me; mem.set('me', me);
  const local = mem.get('day'), mine = local?.key === keyOf() && local.date === today() ? local : null;
  const left = mem.get('more'); MORE = left?.key === keyOf() && left.date === today() && answered(left) < left.items.length ? left : null;
  DAY = !mine ? me.day : answered(mine) >= answered(me.day) ? mine : me.day;
  home(); // 저장소에 남은 기록을 보내는 동안에도 화면은 먼저 보여 준다
  await send();
}
function keepDay() { mem.set('day', { ...DAY, key: keyOf() }); }
/** 아직 못 보낸 하루 기록과 오답을 보낸다. 실패하면 남겨 두고 다음에 다시 보낸다 */
let sending = null;
function queue(notes = []) {
  const q = mem.get('out', {}), k = `${keyOf()}:${DAY.date}`, old = q[k]?.notes || [];
  q[k] = { owner: keyOf(), day: DAY, notes: [...old.filter((o) => !notes.some((n) => n.id === o.id)), ...notes] };
  mem.set('out', q);
}
async function send() {
  if (sending) await sending;
  sending = (async () => {
    const token = mem.get('token');
    for (const [k, v] of Object.entries(mem.get('out', {}))) {
      if (v.owner !== keyOf()) continue;
      const mark = JSON.stringify(v);
      try {
        // 걸린 시간을 재 두었다가 다음 저장 때 함께 보낸다
        if (v.more) {
          const r = await api('saveMore', { token, more: v.more, notes: v.notes }), q = mem.get('out', {});
          if (JSON.stringify(q[k]) === mark) { delete q[k]; mem.set('out', q); }
          ME = { ...r.me, day: ME.day }; mem.set('me', ME); continue;
        }
        const lag = mem.get('lag', {}), t0 = performance.now(), r = await api('save', { token, day: { ...v.day, key: undefined }, notes: v.notes, lag });
        mem.set('lag', { login: lag.login, save: Math.max(lag.day === v.day.date ? lag.save || 0 : 0, Math.round(performance.now() - t0)), day: v.day.date });
        const q = mem.get('out', {}); if (JSON.stringify(q[k]) === mark) { delete q[k]; mem.set('out', q); }
        ME = { ...r.me, day: ME.day }; mem.set('me', ME);
      } catch { return false; }
    }
    return true;
  })();
  const ok = await sending; sending = null; return ok;
}
const retry = () => { if (ME && mem.get('token') && Object.keys(mem.get('out', {})).length) send(); };
addEventListener('online', retry);
// 못 보낸 기록은 1분쯤마다 저절로 다시 보낸다 (태블릿마다 시간이 조금씩 다르게)
setInterval(retry, 50000 + Math.random() * 20000);

const newDay = () => makeDay({ date: today(), classId: keyOf().split(':')[0], no: ME.no, open: ME.open, more: ME.more, count: ME.count, notes: ME.notes });
function start() {
  if (!DAY) DAY = newDay();
  keepDay();
  const more = 'extra' in ME ? choose : null;
  if (summary(DAY).done) { result(DAY, { exit: home, book: notes, more }); return; }
  solve(DAY, {
    change: keepDay,
    exit: () => { queue(); send(); home(); },
    judged: (it, i) => {
      const changed = [];
      if (it.role === 'review') {
        const n = ME.notes.find((x) => x.id === it.from);
        if (n) { n.rv = (n.rv || 0) + 1; if (it.st !== 'fail') n.fixed = DAY.date; changed.push(n); }
      } else if (it.st === 'fail') {
        const n = { id: `${DAY.date}-${String(i + 1).padStart(2, '0')}`, date: DAY.date, p: it.p, v: it.v, g: it.g, m: it.m, fixed: '', rv: 0 };
        ME.notes = [...ME.notes.filter((x) => x.id !== n.id), n]; changed.push(n);
      }
      keepDay(); queue(changed);
      const r = summary(DAY);
      if (r.done) ME.days = [...ME.days.filter((d) => d.date !== r.date), r];
      mem.set('me', ME);
      if (!r.done && (r.score + r.fixed + r.failed) % 5 === 0) send();
    },
    done: async () => {
      result(DAY, { exit: home, book: notes, more, fresh: true });
      const ok = await send();
      if (!ok && $('.res')) result(DAY, { exit: home, book: notes, more, note: '아직 보내지 못했어요. 이 화면을 켜 두면 저절로 다시 보내요.' });
    },
  });
}

// ---------- 더 풀기: 기본 문제를 마친 뒤 학생이 골라서 푼다 ----------
const PICK = { grade: 0, ids: [], count: 10 };
function choose() {
  document.onkeydown = null;
  const own = Number(ME.className[0]) || 4, g = PICK.grade ||= own, n = PICK.ids.length, now = ME.open.length > 0 && ME.open.every((id) => PICK.ids.includes(id)), y = scrollY;
  app().innerHTML = `<div class="bar"><strong>더 풀기</strong><button class="link" id="back">첫 화면으로</button></div><main class="work"><div class="head"><div><h1>무엇을 더 풀까요?</h1><p class="soft">풀고 싶은 계산을 골라요. 여러 개를 고르면 섞여서 나와요.</p></div></div>
    <div><div class="badges" role="group" aria-label="볼 학년">${[2, 3, 4, 5, 6].map((x) => { const c = PICK.ids.filter((id) => byId[id].grade === x).length; return `<button data-g="${x}" aria-pressed="${x === g}">${x}학년${c ? ` <b>${c}개 고름</b>` : ''}</button>`; }).join('')}<button id="now" aria-pressed="${now}">요즘 나오는 계산 모두</button></div>
    <div class="choose">${STAGES.filter((s) => s.grade === g).map((s) => `<button data-id="${s.id}" id="p-${s.id}" aria-pressed="${PICK.ids.includes(s.id)}">${rod(s)}<span><b>${esc(s.name)}</b><small>${math(s.ex)}</small></span></button>`).join('')}</div></div>
    <div class="save"><div class="seg" role="group" aria-label="문제 수">${[5, 10, 20].map((c) => `<button data-c="${c}" id="c-${c}" aria-pressed="${c === PICK.count}">${c}문제</button>`).join('')}</div><button class="btn main" id="play" ${n ? '' : 'disabled'}>${n ? `고른 계산 ${n}가지로 시작` : '계산을 골라 주세요'}</button></div></main>`;
  const set = (sel, fn) => $$(sel).forEach((b) => { b.onclick = () => { fn(b); choose(); (b.id ? $(`#${b.id}`) : $(`[data-g="${b.dataset.g}"]`)).focus({ preventScroll: true }); }; });
  set('.badges [data-g]', (b) => { PICK.grade = Number(b.dataset.g); });
  set('.choose button', (b) => { const id = b.dataset.id; PICK.ids = PICK.ids.includes(id) ? PICK.ids.filter((x) => x !== id) : [...PICK.ids, id]; });
  set('.save [data-c]', (b) => { PICK.count = Number(b.dataset.c); });
  set('#now', () => { PICK.ids = now ? PICK.ids.filter((id) => !ME.open.includes(id)) : [...new Set([...PICK.ids, ...ME.open])]; });
  $('#back').onclick = home;
  $('#play').onclick = () => {
    const id = Date.now().toString(36);
    MORE = { ...makeDay({ date: today(), classId: keyOf().split(':')[0], no: ME.no, open: PICK.ids, count: PICK.count, salt: `|${id}` }), id, key: keyOf() };
    PICK.ids = []; playMore();
  };
  scrollTo(0, y);
}
function playMore() {
  const day = MORE, before = (ME.extra?.[day.date] || 0) - answered(day), keep = () => mem.set('more', day);
  keep();
  solve(day, {
    daily: (it) => ME.open.includes(it.p.s), change: keep, exit: () => { send(); home(); },
    judged: (it) => {
      const last = Math.max(30, ...ME.notes.filter((n) => n.date === day.date).map((n) => Number(n.id.slice(-2)))), fresh = [];
      const old = it.role === 'review' && ME.notes.find((x) => x.id === it.from);
      if (old) { old.rv = (old.rv || 0) + 1; if (it.st !== 'fail') old.fixed = day.date; fresh.push(old); } else if (it.st === 'fail' && last < 99) { fresh.push({ id: `${day.date}-${last + 1}`, date: day.date, p: it.p, v: it.v, g: it.g, m: it.m, fixed: '', rv: 0 }); ME.notes = [...ME.notes, ...fresh]; }
      ME.extra = { ...ME.extra, [day.date]: Math.max(0, before) + answered(day) };
      keep(); mem.set('me', ME);
      const q = mem.get('out', {}), k = `${keyOf()}:${day.date}:${day.id}`;
      q[k] = { owner: keyOf(), more: { id: day.id, date: day.date, ms: day.ms, items: day.items.filter((x) => x.st).map(({ p, st, m }) => ({ p, st, m })) }, notes: [...(q[k]?.notes || []).filter((x) => !fresh.some((y) => y.id === x.id)), ...fresh] };
      mem.set('out', q);
    },
    done: async () => {
      MORE = null; mem.set('more', null);
      const show = (note) => result(day, { exit: home, book: notes, more: choose, extra: true, note });
      show(''); if (!await send() && $('.res')) show('아직 보내지 못했어요. 이 화면을 켜 두면 저절로 다시 보내요.');
    },
  });
}

// ---------- 첫 화면과 오답 노트 ----------
const bar = (tab, open) => `<div class="bar"><strong>매일 연산</strong><div class="tabs" role="tablist"><button role="tab" id="t-home" aria-selected="${tab === 'home'}">오늘</button><button role="tab" id="t-notes" aria-selected="${tab === 'notes'}">오답 노트${open ? ` <b class="cnt">${open}</b>` : ''}</button></div><span class="soft">${esc(ME.className)} ${Number(ME.no)}번</span><button class="link" id="out">로그아웃</button></div>`;
function bindBar() {
  $('#t-home').onclick = home; $('#t-notes').onclick = notes;
  $('#out').onclick = () => { mem.set('token', null); ME = DAY = MORE = null; toast('로그아웃했어요'); student(); };
}
const openNotes = () => ME.notes.filter((n) => !n.fixed).length;
function notes() {
  document.onkeydown = null;
  // 다시 풀기도 더 풀기처럼 오늘 문제를 마친 뒤에 연다
  const retry = 'extra' in ME && openNotes() > 0 && DAY && summary(DAY).done;
  app().innerHTML = `${bar('notes', openNotes())}<main class="work"><div class="head"><div><h1>오답 노트</h1><p class="soft">세 번 안에 못 맞힌 문제예요. 다음 날 비슷한 문제가 나오고, 맞히면 해결돼요.</p></div>${retry ? `<button class="btn main" id="retry">비슷한 문제 다시 풀기 (${Math.min(10, openNotes())}문제)</button>` : ''}</div><div id="nb" class="nb"></div></main>`;
  bindBar(); notebook($('#nb'), ME.notes, { older: older() }); scrollTo(0, 0);
  if (retry) $('#retry').onclick = () => { const id = Date.now().toString(36); MORE = { ...makeRetry({ date: today(), notes: ME.notes, salt: `|${keyOf()}|${id}` }), id, key: keyOf() }; playMore(); };
}
/** 지난달보다 앞의 기록은 볼 때 한 번만 불러온다. since가 없으면 이미 다 받은 것이다 */
const older = () => (ME.since ? { since: ME.since, get: () => api('history', { token: mem.get('token') }) } : null);
/** 달력에서 누른 날의 기록. 오늘 것은 이 태블릿에 있는 기록을 먼저 쓴다 */
async function dayLog(date) {
  const mine = DAY?.date === date ? DAY.items.filter((x) => x.st) : null;
  try { const r = await api('dayLog', { token: mem.get('token'), date }); return { items: mine || r.items, more: r.more }; } catch { return { items: mine || [], more: [], failed: '기록을 다 불러오지 못했어요. 잠시 뒤에 다시 열어 보세요.' }; }
}
function home() {
  document.onkeydown = null;
  const me = ME;
  if (!DAY && !me.open.length) { app().innerHTML = `${bar('home', openNotes())}<p class="loading">아직 나온 문제가 없어요. 선생님이 문제를 고르면 여기에 나와요.</p>`; bindBar(); return; }
  const day = DAY || newDay(), r = summary(day), did = answered(day), next = day.items.find((x) => !x.st) || day.items[0], s = byId[next.p.s];
  const label = r.done ? '오늘 결과 보기' : DAY ? `이어서 풀기 (${did} / ${r.total})` : '오늘 문제 시작';
  // extra가 없으면 더 풀기를 모르는 예전 서버다
  const can = r.done && 'extra' in me, left = can && MORE, plus = me.extra?.[today()];
  app().innerHTML = `${bar('home', openNotes())}<main class="home"><section class="hero" style="--c:var(--${s.op})"><h1>${esc(me.name)}, 안녕!</h1><h2>${r.done ? `오늘 문제를 다 풀었어요${plus ? `. 더 푼 문제 ${plus}개` : ''}` : `오늘은 ${r.total}문제`}</h2>${sum(textOf(next.p))}
    ${left ? `<button class="btn" id="left">더 풀던 문제 이어서 (${answered(left)} / ${left.items.length})</button>` : ''}${can ? `<button class="btn ${left ? 'line' : ''}" id="more">${left ? '다른 계산 고르기' : '더 풀기'}</button>` : ''}<button class="btn ${can ? 'line' : ''}" id="go">${label}</button></section>
  <section class="way"><div id="cal"></div><div><h2>요즘 나오는 계산</h2><ul class="kinds">${me.open.map((id) => `<li>${rod(byId[id])}${esc(byId[id].name)}</li>`).join('')}</ul></div></section></main>`;
  bindBar(); calendar($('#cal'), me.days, me.extra, dayLog, me.notes, older()); $('#go').onclick = start;
  if (left) $('#left').onclick = playMore;
  if (can) $('#more').onclick = choose; scrollTo(0, 0);
}
