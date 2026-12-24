import { CONFIG } from './config.js';
import { api, say, isDemo } from './api.js';
import { STAGES, byId, recommended, openIds, today } from './stages.js';
import { $, $$, esc, math, took, app, mem, toast, rod, gate } from './ui.js';
import { calendar, notebook } from './records.js';
import { parseRoster, slips } from './roster.js';
import { MISTAKES } from './calc.js';
import { advise, recent, countOf, COUNT } from './practice.js';

const T = { token: null, cls: null, kids: [], draft: null, count: COUNT.base, tab: 'pick', past: [], stats: null, all: false, grade: 0 };
const clone = (o) => JSON.parse(JSON.stringify(o));
const call = async (a, p) => {
  try { return await api(a, { teacher: T.token, ...p }); } catch (e) {
    if (e.code === 'unauthorized') { mem.set('teacher', null); T.token = null; $('dialog')?.close(); login(say(e)); } else toast(say(e));
    throw e;
  }
};

export async function teacher() {
  document.onkeydown = null;
  T.token ||= mem.get('teacher');
  if (!T.token) { login(); return; }
  try { await load(); } catch { if (T.token) login('불러오지 못했어요. 다시 로그인해 주세요.'); }
}
async function load() {
  const r = await call('getClass');
  Object.assign(T, { cls: r.cls, kids: r.students, draft: clone(r.cls.stages), count: countOf(r.cls.count), past: [], done: r.done || [], speed: r.speed, extra: r.extra || {}, times: r.times || {}, stats: r.stats || null, old: r.version !== CONFIG.SERVER_VERSION });
  draw();
}

async function login(msg = '') {
  app().innerHTML = gate(`<form id="f" style="display:grid;gap:16px"><div><h2>선생님 로그인</h2><p class="soft">낼 문제와 학생을 관리해요.</p></div>
    <label class="field">반<select id="class-pick"></select></label><label class="field">비밀번호<input id="teacher-password" type="password" autocomplete="current-password"></label>
    <label class="check"><input type="checkbox" id="keep" ${mem.get('keep') ? 'checked' : ''}><span>이 컴퓨터에서 30일 동안 로그인 유지<small>학생이 쓰는 기기에서는 켜지 마세요.</small></span></label>
    <p class="err" role="alert">${esc(msg)}</p><button class="btn main">로그인</button>
    ${isDemo ? '<p class="demo">체험용이에요. 비밀번호 <b>yeonsan41</b></p>' : ''}<div><a class="link" href="#">학생 화면</a></div></form>`, '우리 반에 낼 문제를 골라요');
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    const b = $('#f .main'); b.disabled = true;
    try {
      T.token = (await api('teacherLogin', { classId: $('#class-pick').value, pw: $('#teacher-password').value, keep: $('#keep').checked })).token;
      mem.set('keep', $('#keep').checked);
      mem.set('teacher', T.token);
      await load();
    } catch (x) { if ($('.err')) { $('.err').textContent = x.code === 'wrong' ? `비밀번호가 달라요. ${x.data.left}번 더 틀리면 10분 동안 잠겨요.` : say(x); b.disabled = false; } }
  };
  try { $('#class-pick').innerHTML = (await api('classes')).classes.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join(''); } catch (e) { $('.err').textContent = say(e); }
}

// ---------- 공통 틀 ----------
const same = (id) => { const a = T.cls.stages[id], b = T.draft[id]; return !!a?.on === !!b?.on && (a?.from || '') === (b?.from || ''); };
const changed = () => STAGES.filter((s) => !same(s.id)).length + (T.count !== countOf(T.cls.count) ? 1 : 0);
const adviceOf = (k) => advise(T.stats?.[k.no], openIds(T.cls.stages, k.over), k.over);

const OLD = '<div class="note"><span><b>우리 반 시트의 서버 코드가 예전 것이에요.</b> 새 코드로 바꿔 배포해야 새 기능이 모두 작동해요.</span></div>';
function draw() {
  const y = scrollY;
  app().innerHTML = `<div class="bar"><strong>매일 연산 <span class="soft">${esc(T.cls.name)}</span></strong>
    <div class="tabs" role="tablist"><button role="tab" data-tab="pick" aria-selected="${T.tab === 'pick'}">문제 고르기</button><button role="tab" data-tab="kids" aria-selected="${T.tab === 'kids'}">학생</button></div>
    <button class="link" id="out">로그아웃</button></div><main class="work">${T.old ? OLD : ''}${T.tab === 'pick' ? pickView() : kidsView()}</main>`;
  $$('[data-tab]').forEach((b) => { b.onclick = () => { T.tab = b.dataset.tab; draw(); scrollTo(0, 0); }; });
  $('#out').onclick = () => { if (changed()) { toast('저장하지 않은 것이 있어요. 저장하거나 되돌린 뒤 로그아웃해요.'); return; } mem.set('teacher', null); T.token = null; login(); };
  (T.tab === 'pick' ? bindPick : bindKids)();
  scrollTo(0, y);
}

// ---------- 문제 고르기 ----------
const GRADES = [2, 3, 4, 5, 6];
/** 학년 배지. on(학년)은 그 학년에서 켠 계산 수 */
const badges = (now, on, word) => `<div class="badges" role="group" aria-label="볼 학년">${GRADES.map((g) => { const n = on(g); return `<button type="button" data-g="${g}" aria-pressed="${g === now}">${g}학년${g === T.cls.grade ? ' <span>우리 학년</span>' : ''}${n ? ` <b>${n}개 ${word}</b>` : ''}</button>`; }).join('')}</div>`;
function pickView() {
  const g = T.grade ||= T.cls.grade, list = STAGES.filter((s) => s.grade === g), all = list.every((s) => T.draft[s.id]?.on), n = changed(), t = today(), open = openIds(T.draft).length;
  const row = (s) => {
    const d = T.draft[s.id], on = !!d?.on;
    return `<div class="st ${on ? 'on' : 'off'}">${rod(s)}<div><b>${esc(s.name)}</b><span class="soft small">${s.grade === 2 ? '2학년 과정' : `교과서 ${s.unit}`}</span></div>
      <span class="ex">${math(s.ex)}</span>
      <span class="when">${on ? `<input class="date" type="date" id="from-${s.id}" data-from="${s.id}" value="${esc(d.from)}" aria-label="${esc(s.name)} 내기 시작할 날, 비우면 바로 나옴"><span class="dw">${d.from > t ? '이날부터 나와요' : '나오고 있어요'}</span>` : ''}</span>
      <button class="sw" role="switch" id="sw-${s.id}" data-sw="${s.id}" aria-checked="${on}" aria-label="${esc(s.name)} 내기"></button></div>`;
  };
  return `<div class="head"><div><h1>문제 고르기</h1><p class="soft">켠 계산이 골고루 섞여서, 학생마다 다른 문제로 나와요.</p></div>
    <div class="row"><button class="btn" id="rec">추천대로 켜기</button><button class="btn" id="none">모든 학년 끄기</button></div></div>
  <div class="note"><div><b>하루 문제 수</b><p class="soft small">${open ? `고른 계산 ${open}가지 가운데 하루에 ${T.count}문제가 나와요.` : '지금 나오는 계산이 없어요. 아래에서 하나 이상 켜 주세요.'}</p></div>
    <div class="step"><button id="less" aria-label="한 문제 줄이기" ${T.count <= COUNT.min ? 'disabled' : ''}>−</button><input id="count" type="number" inputmode="numeric" min="${COUNT.min}" max="${COUNT.max}" value="${T.count}" aria-label="하루 문제 수"><button id="plus" aria-label="한 문제 늘리기" ${T.count >= COUNT.max ? 'disabled' : ''}>+</button></div></div>
  <div>${badges(g, (x) => STAGES.filter((s) => s.grade === x && T.draft[s.id]?.on).length, '켜짐')}
    <section class="grade"><header><h2>${g}학년 과정</h2><button class="link" data-grade="${g}" data-on="${!all}">${all ? '모두 끄기' : '모두 켜기'}</button></header>${list.map(row).join('')}</section></div>
  ${n ? `<div class="save"><span>바꾼 것 ${n}개</span><button class="btn" id="undo">되돌리기</button><button class="btn main" id="save">저장</button></div>` : ''}`;
}
function edit(fn) { T.past.push(clone([T.draft, T.count])); fn(); const id = document.activeElement?.id; draw(); if (id) document.getElementById(id)?.focus({ preventScroll: true }); }
const set = (id, on) => { if (on && byId[id].ready) T.draft[id] = { on: true, from: T.draft[id]?.from || '' }; else delete T.draft[id]; };
function bindPick() {
  $$('.badges [data-g]').forEach((b) => { b.onclick = () => { T.grade = Number(b.dataset.g); draw(); $(`.badges [data-g="${T.grade}"]`).focus({ preventScroll: true }); }; });
  $$('[data-sw]').forEach((b) => { b.onclick = () => edit(() => set(b.dataset.sw, b.getAttribute('aria-checked') !== 'true')); });
  $$('[data-from]').forEach((i) => { i.onchange = () => edit(() => { T.draft[i.dataset.from].from = i.value; }); });
  $$('[data-grade]').forEach((b) => { b.onclick = () => edit(() => STAGES.filter((s) => s.grade === Number(b.dataset.grade)).forEach((s) => set(s.id, b.dataset.on === 'true'))); });
  $('#less').onclick = () => edit(() => { T.count = countOf(T.count - 1); });
  $('#plus').onclick = () => edit(() => { T.count = countOf(T.count + 1); });
  $('#count').onchange = (e) => edit(() => { T.count = e.target.value === '' ? T.count : countOf(Number(e.target.value) || COUNT.min); });
  $('#rec').onclick = () => edit(() => { T.draft = recommended(T.cls.grade); });
  $('#none').onclick = () => edit(() => { T.draft = {}; });
  if (!$('#save')) return;
  $('#undo').onclick = () => { [T.draft, T.count] = T.past.pop() || clone([T.cls.stages, countOf(T.cls.count)]); draw(); };
  $('#save').onclick = async (e) => {
    e.target.disabled = true;
    try { T.cls = (await call('saveStages', { stages: T.draft, count: T.count })).cls; T.draft = clone(T.cls.stages); T.count = countOf(T.cls.count); T.past = []; draw(); toast('저장했어요. 오늘 문제를 이미 시작한 학생은 내일부터 바뀌어요.'); } catch { if ($('#save')) $('#save').disabled = false; }
  };
}

// ---------- 학생 ----------
function kidsView() {
  const live = T.kids.filter((k) => k.active);
  return `<div class="head"><div><h1>학생 ${live.length}명</h1><p class="soft">이름을 누르면 기록을 보고 낼 문제를 바꿀 수 있어요.${isDemo ? ' 체험용으로 지어낸 명단이에요.' : ''}</p></div><div class="row"><button class="btn" id="slip">비밀번호 쪽지</button><button class="btn" id="add">한 명 추가</button><button class="btn main" id="bulk">명단 붙여 넣기</button></div></div>
  <p><b>오늘 다 푼 학생 ${live.filter((k) => T.done.includes(k.no)).length}명</b>${T.speed?.login ? ` <span class="soft small">로그인 평균 ${T.speed.login.toFixed(1)}초${T.speed.save ? `, 가장 느린 저장 ${T.speed.save.toFixed(1)}초` : ''}</span>` : ''}</p>
  ${lookView(live)}
  <div class="note"><span>학생이 처음 들어올 때 넣는 반 코드</span><span class="code">${esc(T.cls.code)}</span></div>
  <div class="note"><span>교사 비밀번호</span><button class="btn" id="pw">바꾸기</button></div>
  <div class="kids">${T.kids.map((k) => { const w = k.active && adviceOf(k).weak[0], s = w && byId[w.s], o = Object.keys(k.over || {}).length;
    return `<button data-no="${Number(k.no)}"><em>${Number(k.no)}</em><span>${esc(k.name)}${k.active && T.times[k.no] !== undefined ? ` <i class="took" title="오늘 문제를 푸는 데 걸린 시간">${took(T.times[k.no])}</i>` : ''}<small>${!k.active ? '사용 안 함' : T.done.includes(k.no) ? `오늘 다 풀었어요${T.extra[k.no] ? `, 더 푼 문제 ${T.extra[k.no]}개` : ''}` : o ? `따로 정한 계산 ${o}개` : ''}</small></span>${s ? rod(s) : '<span></span>'}</button>`; }).join('')}</div>`;
}
/** 틀린 문제가 한 계산에 몰린 학생과, 더 넣은 뒤 잘하게 된 학생 */
function lookView(live) {
  if (!T.stats) return '';
  const list = live.flatMap((k) => { const a = adviceOf(k); return [...a.weak.slice(0, 2).map((x) => ({ k, x })), ...a.good.map((x) => ({ k, x, good: true }))]; }).sort((a, b) => a.x.ok / a.x.n + (a.good || a.x.more ? 1 : 0) - b.x.ok / b.x.n - (b.good || b.x.more ? 1 : 0));
  const count = {}; list.filter((r) => !r.good).forEach((r) => { count[r.x.s] = (count[r.x.s] || 0) + 1; });
  const many = Object.entries(count).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1])[0], show = T.all ? list : list.slice(0, 5);
  return `<section class="look"><h2>살펴볼 학생</h2>${list.length ? '' : '<p class="soft" style="padding-top:12px">아직 없어요. 학생이 같은 계산을 서너 문제 넘게 풀면, 틀린 문제가 몰린 곳을 찾아 여기에 알려 줘요.</p>'}
    ${many ? `<p style="padding-top:12px"><b>${esc(byId[many[0]].name)}</b>에서 ${many[1]}명이 함께 어려워해요. 반 전체가 다시 짚어 보면 좋아요.</p>` : ''}
    ${show.map(({ k, x, good }) => { const s = byId[x.s], who = `${Number(k.no)}번 ${esc(k.name)}`, got = x.ok ? `최근 ${x.n}문제 가운데 ${x.ok}문제를 한 번에 맞혔어요.` : `최근 ${x.n}문제를 한 번에 맞히지 못했어요.`;
    return `<article>${rod(s)}<div><b>${who}, ${esc(s.name)}</b><p>${good ? `이제 잘해요. ${got} 그만 더 넣어도 괜찮아요.` : `이 친구는 이 부분이 약해요. ${got}${x.slip ? ` ${MISTAKES[x.slip][0]} 실수가 많아요.` : ''} ${x.more ? '문제를 더 넣고 있어요.' : '이 문제를 더 넣는 것을 추천해요.'}`}</p></div>${!good && x.more ? '<span></span>' : `<button class="btn ${good ? '' : 'main'}" data-more="${Number(k.no)}" data-s="${x.s}" data-to="${good ? '' : 'more'}" aria-label="${who}, ${esc(s.name)} ${good ? '그만 더 넣기' : '더 넣기'}">${good ? '그만 더 넣기' : '더 넣기'}</button>`}</article>`; }).join('')}
    ${list.length > 5 ? `<button class="link" id="all">${T.all ? '줄여 보기' : `${list.length - 5}개 더 보기`}</button>` : ''}</section>`;
}
const store = (k) => call('saveStudent', { no: k.no, name: k.name, active: k.active, current: 's1', over: k.over }); // current는 예전 서버 코드가 찾는 값
function bindKids() {
  if ($('#all')) $('#all').onclick = () => { T.all = !T.all; draw(); };
  $$('[data-more]').forEach((b) => { b.onclick = async () => {
    const k = clone(T.kids.find((x) => x.no === Number(b.dataset.more))), s = b.dataset.s, to = b.dataset.to;
    // 반 범위에 없던 계산을 더 넣고 있었다면, 그만 더 넣어도 '넣기'로 남긴다
    if (to) k.over[s] = to; else if (openIds(T.cls.stages).includes(s)) delete k.over[s]; else k.over[s] = 'on';
    b.disabled = true;
    try { T.kids = (await store(k)).students; draw(); toast(to ? `다음 문제부터 ${byId[s].name} 문제를 더 넣어요` : '다시 다른 계산과 똑같이 나와요'); } catch { b.disabled = false; }
  }; });
  $$('[data-no]').forEach((b) => { b.onclick = () => kid(T.kids.find((k) => k.no === Number(b.dataset.no))); });
  $('#add').onclick = () => kid(null);
  $('#pw').onclick = password;
  $('#bulk').onclick = bulk;
  $('#slip').onclick = pickSlips;
}
function kid(k) {
  const isNew = !k;
  const v = k ? clone(k) : { no: Math.max(0, ...T.kids.map((x) => x.no)) + 1, name: '', active: true, over: {} };
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog"><div class="row"><h2>${isNew ? '학생 추가' : `${Number(v.no)}번 ${esc(v.name)}`}</h2>${isNew ? '' : '<button type="button" class="btn main" id="rec-open">기록 보기</button>'}</div>
    <div class="two"><label class="field">번호<input id="kid-no" type="number" min="1" max="99" value="${Number(v.no)}" ${isNew ? '' : 'disabled'}></label><label class="field">이름<input id="kid-name" maxlength="20" value="${esc(v.name)}"></label></div>
    <div class="field">이 학생만 다르게 내기<div id="ov-g"></div><div class="ov">${STAGES.map((s) => `<div data-grade="${s.grade}">${rod(s)}<span>${esc(s.name)}</span><select data-ov="${s.id}" id="ov-${s.id}" aria-label="${esc(s.name)}"><option value="">반과 같게</option><option value="more" ${v.over[s.id] === 'more' ? 'selected' : ''}>더 넣기</option><option value="on" ${v.over[s.id] === 'on' ? 'selected' : ''}>넣기</option><option value="off" ${v.over[s.id] === 'off' ? 'selected' : ''}>빼기</option></select></div>`).join('')}</div></div>
    ${isNew ? '' : `<div class="row"><div><b>비밀번호</b><p class="soft small" id="pin-out">저장된 비밀번호는 볼 수 없어요. 잊었으면 새로 만들어요.</p></div><button type="button" class="btn" id="pin-new">새로 만들기</button></div>
    <label class="row" style="justify-content:flex-start;min-height:44px"><input type="checkbox" id="kid-on" style="width:22px;height:22px;accent-color:var(--main)" ${v.active ? 'checked' : ''}>이 학생이 앱을 써요</label>`}
    <p class="err" role="alert"></p><div class="row" style="justify-content:flex-end"><button class="btn" value="cancel" formnovalidate>닫기</button><button type="button" class="btn main" id="kid-save">저장</button></div></form>`;
  document.body.append(d); d.showModal();
  d.onclose = () => d.remove();
  const showGrade = (g) => {
    $('#ov-g', d).innerHTML = badges(g, (x) => STAGES.filter((s) => s.grade === x && v.over[s.id]).length, '따로');
    $$('.ov [data-grade]', d).forEach((x) => { x.hidden = Number(x.dataset.grade) !== g; });
    $$('.badges button', d).forEach((b) => { b.onclick = () => { showGrade(Number(b.dataset.g)); $(`.badges [data-g="${b.dataset.g}"]`, d).focus(); }; });
  };
  showGrade(T.cls.grade);
  $$('[data-ov]', d).forEach((x) => { x.onchange = () => { if (x.value) v.over[x.dataset.ov] = x.value; else delete v.over[x.dataset.ov]; showGrade(byId[x.dataset.ov].grade); }; });
  if ($('#pin-new', d)) $('#pin-new', d).onclick = async (e) => {
    e.target.disabled = true;
    try { const { pin } = await call('resetPin', { no: v.no }); $('#pin-out', d).innerHTML = `새 비밀번호 <span class="pin">${esc(pin)}</span><br>지금만 보여요. 학생에게 알려 주세요.`; } catch { /* 알림은 call이 띄운다 */ }
    e.target.disabled = false;
  };
  if ($('#rec-open', d)) $('#rec-open', d).onclick = async () => { try { const r = await call('record', { no: v.no }); d.close(); record(v, r); } catch { /* 알림은 call이 띄운다 */ } };
  $('#kid-save', d).onclick = async (e) => {
    const no = Number($('#kid-no', d).value), name = $('#kid-name', d).value.trim(), err = $('.err', d);
    if (!(no >= 1 && no <= 99) || no % 1) { err.textContent = '번호는 1부터 99까지 넣어 주세요.'; return; }
    if (isNew && T.kids.some((x) => x.no === no)) { err.textContent = `${no}번은 이미 있어요.`; return; }
    if (!name) { err.textContent = '이름을 넣어 주세요.'; return; }
    e.target.disabled = true;
    try {
      const r = await store({ no, name, active: $('#kid-on', d)?.checked ?? true, over: v.over });
      T.kids = r.students; draw();
      if (r.pin) d.innerHTML = `<form method="dialog"><h2>${no}번 ${esc(name)} 학생을 추가했어요</h2><p>비밀번호 <span class="pin">${esc(r.pin)}</span></p><p class="soft">지금만 보여요. 학생에게 알려 주세요.</p><button class="btn main">확인</button></form>`;
      else { d.close(); toast('저장했어요'); }
    } catch { e.target.disabled = false; }
  };
}

function typesView(k) {
  const r = recent(T.stats?.[k.no]), weak = new Set(adviceOf(k).weak.map((x) => x.s)), list = STAGES.filter((s) => r[s.id]);
  if (!list.length) return '';
  return `<div><h2>계산마다 한 번에 맞힌 비율</h2><div class="bars">${list.map((s) => { const { n, ok } = r[s.id]; return `<div class="${weak.has(s.id) ? 'weak' : ''}"><span>${esc(s.name)}</span><i style="--c:var(--${s.op});--p:${Math.round(100 * ok / n)}%"></i><small>${n}문제 중 ${ok}</small></div>`; }).join('')}</div></div>`;
}
function record(k, r) {
  const d = document.createElement('dialog'); d.className = 'wide';
  d.innerHTML = `<form method="dialog"><div class="row"><h2>${Number(k.no)}번 ${esc(k.name)}</h2><button class="btn">닫기</button></div>${typesView(k)}<div class="rec2"><div id="r-cal"></div><div id="r-nb" class="nb"></div></div></form>`;
  document.body.append(d);
  calendar($('#r-cal', d), r.days, r.extra); notebook($('#r-nb', d), r.notes, { teacher: true });
  $$('.nav, .seg button, .notes button', d).forEach((b) => { b.type = 'button'; });
  d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.classList.contains('btn')) e.preventDefault(); });
  d.showModal(); d.onclose = () => d.remove();
}

function password() {
  const d = document.createElement('dialog');
  d.innerHTML = `<form><h2>교사 비밀번호 바꾸기</h2>
    <label class="field">지금 비밀번호<input id="pw-old" type="password" autocomplete="current-password"></label>
    <label class="field">새 비밀번호<input id="pw-new" type="password" autocomplete="new-password"></label>
    <label class="field">새 비밀번호 한 번 더<input id="pw-again" type="password" autocomplete="new-password"></label>
    <p class="soft small">여섯 글자 이상이면 돼요. 바꾸면 다른 기기의 교사 로그인은 풀려요.</p><p class="err" role="alert"></p>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="pw-close">닫기</button><button class="btn main">바꾸기</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  $('#pw-close', d).onclick = () => d.close();
  $('form', d).onsubmit = async (e) => {
    e.preventDefault();
    const err = $('.err', d), pw = $('#pw-new', d).value, b = $('.main', d);
    if (pw !== $('#pw-again', d).value) { err.textContent = '새 비밀번호 두 개가 서로 달라요.'; return; }
    b.disabled = true;
    try {
      T.token = (await api('setPassword', { teacher: T.token, old: $('#pw-old', d).value, pw })).token;
      mem.set('teacher', T.token); d.close(); toast('비밀번호를 바꿨어요');
    } catch (x) { err.textContent = x.code === 'wrong' ? `지금 비밀번호가 달라요. ${x.data.left}번 더 틀리면 10분 동안 잠겨요.` : say(x); b.disabled = false; }
  };
}

function bulk() {
  const d = document.createElement('dialog');
  d.innerHTML = `<form><h2>명단 붙여 넣기</h2><p class="soft">한 줄에 한 명씩, 엑셀이나 한글에서 번호와 이름을 복사해 붙여 넣어요. 이름만 넣으면 1번부터 차례로 번호를 매겨요.</p>
    <label class="field">명단<textarea id="roster" rows="9" placeholder="1 김하늘&#10;2 이도윤&#10;3 박서아"></textarea></label>
    <div id="look" class="small" aria-live="polite"></div><p class="soft small">비밀번호는 저절로 만들어져요. 직접 정하려면 이름 뒤에 숫자 네 자리를 적어요.</p>
    <p class="err" role="alert"></p><div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="bulk-close">닫기</button><button class="btn main" disabled>추가</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  const go = $('.main', d);
  let r = { list: [], errors: [], skipped: [] };
  $('#roster', d).oninput = (e) => {
    r = parseRoster(e.target.value, T.kids.map((k) => k.no));
    const names = r.list.map((x) => `${x.no} ${esc(x.name)}`);
    $('#look', d).innerHTML = [r.list.length ? `<b>${r.list.length}명을 추가해요.</b> ${names.length > 4 ? `${names.slice(0, 3).join(', ')}, …, ${names.at(-1)}` : names.join(', ')}` : '',
      r.skipped.length ? `이미 있는 번호는 건너뛰어요: ${r.skipped.join(', ')}번` : '', ...r.errors.slice(0, 4).map((x) => `<span style="color:var(--bad)">${esc(x)}</span>`)].filter(Boolean).join('<br>');
    go.disabled = !r.list.length || r.errors.length > 0;
    go.textContent = r.list.length ? `${r.list.length}명 추가` : '추가';
  };
  $('#bulk-close', d).onclick = () => d.close();
  $('form', d).onsubmit = async (e) => {
    e.preventDefault(); if (go.disabled) return;
    go.disabled = true; go.textContent = '추가하는 중';
    try {
      const x = await call('addStudents', { list: r.list, current: 's1' });
      T.kids = x.students; d.close(); draw(); slips(T.cls, x.pins, `학생 ${x.pins.length}명을 추가했어요.`);
    } catch { go.disabled = false; go.textContent = `${r.list.length}명 추가`; $('.err', d).textContent = '추가하지 못했어요. 닫고 학생 목록을 새로 고쳐 확인한 뒤 다시 해 보세요.'; }
  };
}
function pickSlips() {
  const live = T.kids.filter((k) => k.active), d = document.createElement('dialog');
  if (!live.length) { toast('먼저 학생을 추가해 주세요'); return; }
  d.innerHTML = `<form><h2>비밀번호 쪽지</h2><p>고른 학생의 비밀번호를 <b>새로 만들어서</b> 쪽지로 출력해요. 전에 나눠 준 비밀번호는 쓸 수 없게 돼요.</p>
    <label class="check"><input type="checkbox" id="all" checked><span>모두 고르기</span></label>
    <div class="picks">${live.map((k) => `<label class="check"><input type="checkbox" class="one" value="${Number(k.no)}" checked><span>${Number(k.no)} ${esc(k.name)}</span></label>`).join('')}</div>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="pick-close">닫기</button><button class="btn main"></button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  const go = $('.main', d), one = $$('.one', d), count = () => { const n = one.filter((x) => x.checked).length; go.textContent = `${n}명 새로 만들기`; go.disabled = !n; $('#all', d).checked = n === one.length; };
  $('#all', d).onchange = (e) => { one.forEach((x) => { x.checked = e.target.checked; }); count(); };
  one.forEach((x) => { x.onchange = count; });
  $('#pick-close', d).onclick = () => d.close();
  count();
  $('form', d).onsubmit = async (e) => {
    e.preventDefault(); go.disabled = true;
    try { const { pins } = await call('resetPins', { nos: one.filter((x) => x.checked).map((x) => Number(x.value)) }); d.close(); slips(T.cls, pins); } catch { go.disabled = false; }
  };
}
