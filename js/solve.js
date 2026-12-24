// 문제 풀이와 결과 화면
import { $, $$, esc, math, app, mem } from './ui.js';
import { byId } from './stages.js';
import { buildModel, emptyVals, nextCell, check, solved, given, textOf, MISTAKES } from './calc.js';
import { summary, MAX_TRIES } from './practice.js';
import { boardHtml, openWork, playSolution } from './board.js';
import { stamp } from './records.js';

const ROLE = { focus: '한 번 더 연습', review: '오답 복습' };
const segs = (day, at) => `<div class="segs" role="img" aria-label="${day.items.length}문제 가운데 ${day.items.filter((x) => x.st).length}문제 풀었음">${day.items.map((x, i) => `<i class="${x.st} ${i === at ? 'at' : ''}"></i>`).join('')}</div>`;

/** cb.daily(item): 못 맞히면 다음 날 복습으로 나오는지, cb.change(day): 바뀔 때마다, cb.judged(item, i): 한 문제가 끝날 때, cb.done(), cb.exit() */
export function solve(day, cb) {
  const at = day.items.findIndex((x) => !x.st);
  if (at < 0) { cb.done(); return; }
  const it = day.items[at], m = buildModel(it.p), s = byId[it.p.s];
  let vals = it.v || emptyVals(m), wrong = [], quick = false, ltr = false, phase = 'solve', pen = mem.get('pen', false), tick = Date.now();
  // 답만 넣기: 풀이 칸은 비워 두고 답 칸만 채운다. 끄기 전까지 다음 문제에서도 켜져 있고, 두 번 틀리면 마지막에는 칸에 차례로 푼다
  const parts = m.fields || m.cells || [], stepped = parts.some((c) => (m.type === 'form' || c.in) && !c.fin);
  const last = () => it.n >= MAX_TRIES - 1;
  quick = stepped && mem.get('quick', false) && !last() && !vals.some((v, i) => v !== '' && !parts[i].fin);
  let sel = quick ? m.order.find((i) => parts[i].fin && vals[i] === '') ?? m.order.find((i) => parts[i].fin) : m.type === 'grid' ? m.order.find((i) => vals[i] === '') ?? m.order[0] : m.type === 'form' ? m.order.find((i) => vals[i] === '') ?? m.order[0] : -1;
  // 걸린 시간: 2분 넘게 손대지 않으면 그동안은 멈춘다. 맞히거나 풀이를 볼 때도 멈춘다
  const passed = () => (phase === 'solve' ? Math.min(Date.now() - tick, 120000) : 0), clock = () => { day.ms += passed(); tick = Date.now(); };
  app().innerHTML = `<div class="bar"><button class="link" id="exit">그만하기</button>${segs(day, at)}<b>${at + 1} / ${day.items.length}</b><span class="time" role="timer"><span>걸린 시간</span> <b id="time"></b></span></div>
    <main class="solve"><section class="work2"><div class="tag" style="--c:var(--${s.op})">${esc(s.name)}${ROLE[it.role] ? `, ${ROLE[it.role]}` : ''}</div><div class="stagebox"><div id="bd"></div><canvas id="memo" hidden></canvas></div>
      <div class="row tools"><div><button class="btn" id="pen" aria-pressed="false">메모 펜</button> <button class="btn" id="rub" aria-pressed="false" hidden>지우개</button> <button class="btn" id="wipe" hidden>메모 모두 지우기</button></div>${stepped && !last() ? '<button class="btn" id="quick"></button>' : ''}</div></section>
    <aside class="side"><div class="fb" id="fb" role="status"></div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join('')}${m.point ? '<button data-k="." aria-label="소수점">.</button><button data-k="0">0</button>' : '<button class="two2" data-k="0">0</button>'}<button class="word" data-k="del">지우기</button><button class="word" data-k="all">모두 지우기</button><button class="word go two2" data-k="ok">확인</button></div></aside></main>`;
  const face = $('#time'), show = () => { const t = Math.floor((day.ms + passed()) / 1000); face.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }, beat = setInterval(() => { if (face.isConnected) show(); else clearInterval(beat); }, 250);
  show(); $('.solve').addEventListener('pointerdown', clock);
  const say = (html, cls = '') => { $('#fb').className = `fb ${cls}`; $('#fb').innerHTML = html; };
  const draw = () => {
    $('#bd').innerHTML = boardHtml(m, phase === 'fail' ? solved(m) : vals, { sel: phase === 'solve' ? sel : -1, wrong: phase === 'solve' ? wrong : [], live: phase === 'solve', answer: phase === 'fail' });
    $$('#bd [data-i]').forEach((b) => { b.onclick = () => { sel = Number(b.dataset.i); ltr = false; draw(); }; });
    $$('.pad button').forEach((b) => { b.disabled = phase !== 'solve'; });
    $('.pad [data-k=all]').disabled = phase !== 'solve' || !(m.type === 'answer' ? vals : vals.some((v) => v !== ''));
    const more = after() != null;
    $('.pad .go').textContent = more ? '다음' : '확인';
    if (m.type === 'form') { $('.pad .go').disabled = phase !== 'solve' || vals[sel] === '' || (!more && wrong.includes(sel)); return; }
    $('.pad .go').disabled = phase !== 'solve' || !(m.type === 'answer' ? vals : vals.some((v) => v !== ''));
  };
  /** 식 칸: 다음에 채울 칸. 다 채웠으면 null */
  const after = () => { if (m.type !== 'form' || phase !== 'solve') return null; const todo = m.order.filter((i) => i !== sel && (vals[i] === '' || wrong.includes(i)) && (!quick || m.fields[i].fin)); return todo.find((i) => m.order.indexOf(i) > m.order.indexOf(sel)) ?? todo[0] ?? null; };
  const keep = () => { it.v = vals; cb.change(day); };
  const press = (k) => {
    if (phase !== 'solve') return;
    clock();
    if (k === 'ok') { if ($('.pad .go').disabled) return; const n = after(); if (n == null) judge(); else { sel = n; draw(); } return; }
    if (k === 'all') { // 칸을 모두 비우고 처음 칸부터
      vals = emptyVals(m); wrong = []; ltr = false;
      if (m.type !== 'answer') sel = m.order.find((i) => !quick || parts[i].fin);
    } else if (m.type === 'form') {
      // 빈칸에서 지우면 앞에 쓴 칸으로 되돌아간다
      if (k === 'del' && vals[sel] === '') sel = m.order[Math.max(0, m.order.indexOf(sel) - 1)];
      const old = wrong.includes(sel) ? '' : vals[sel], t = k === 'del' ? old.slice(0, -1) : (old + k).slice(0, 5);
      if (k === '.' && (!m.fields[sel].dec || !old || old.includes('.'))) return;
      vals = vals.map((v, i) => (i === sel ? t : v)); wrong = wrong.filter((i) => i !== sel);
      if (k !== 'del' && m.full(sel, vals)) sel = after() ?? sel;
    } else if (m.type === 'answer') { vals = k === 'del' ? vals.slice(0, -1) : (vals + k).slice(0, 5); wrong = []; } else {
      const o = m.order.indexOf(sel);
      vals = [...vals];
      if (k === 'del') { if (vals[sel] === '' && o > 0) sel = m.order[o - 1]; vals[sel] = ''; wrong = wrong.filter((i) => i !== sel); } else {
        vals[sel] = k; wrong = wrong.filter((i) => i !== sel);
        if (it.n && wrong.length) sel = wrong[0];
        else if (o >= 0) ({ sel, ltr } = nextCell(m, vals, sel, { ltr, only: quick ? (c) => c.fin : undefined }));
      }
    }
    keep(); draw();
  };
  /** 화살표 키: 같은 줄의 옆 칸으로 */
  const step = (d) => {
    if (phase === 'solve' && m.type === 'form') { sel = m.order[m.order.indexOf(sel) + d] ?? sel; draw(); return; }
    if (phase !== 'solve' || m.type !== 'grid') return;
    const c = m.cells[sel], row = m.cells.map((x, i) => [x, i]).filter(([x]) => x.in && x.r === c.r && (x.c - c.c) * d > 0).sort((a, b) => (a[0].c - b[0].c) * d);
    if (row.length) { sel = row[0][1]; draw(); }
  };
  const finish = (st) => { $('#quick')?.remove(); clock(); it.st = st; phase = st === 'fail' ? 'fail' : 'done'; cb.judged(it, at); draw(); $$('.segs i')[at].className = `${st} at`; };
  function judge() {
    const res = check(m, vals), hole = stepped && last() ? m.order.find((i) => vals[i] === '' && parts[i].v !== '') : undefined;
    // 마지막에는 풀이 칸까지 다 채워야 채점한다. 기회는 줄지 않는다
    if (hole !== undefined) { sel = hole; draw(); say('<b>아직 빈칸이 있어요.</b><p>마지막에는 풀이 칸까지 모두 채워요.</p>'); return; }
    it.n += 1;
    if (res.good) {
      delete it.v; finish(it.n === 1 ? 'ok' : 'fixed');
      say(it.n === 1 ? '<b>맞았어요!</b>' : '<b>고쳐서 맞혔어요!</b>', 'good');
      setTimeout(() => { if ($('#bd')?.isConnected && phase === 'done') solve(day, cb); }, 900);
      return;
    }
    it.m.push(res.type);
    const [name, msg] = MISTAKES[res.type];
    if (it.n >= MAX_TRIES) {
      it.v = vals; it.g = given(m, vals); finish('fail');
      say(`<b>정답 풀이를 천천히 살펴봐요.</b><ol class="ways" id="cap"></ol><p class="soft">${it.role === 'review' ? '이 문제는 오답 노트에 그대로 남아 있어요.' : '이 문제는 오답 노트에 넣었어요.'} ${!cb.daily || cb.daily(it) ? '내일 비슷한 문제로 다시 만나요.' : '오답 노트에서 다시 풀 수 있어요.'}</p><div class="row" style="justify-content:flex-start"><button class="btn main" id="next">${day.items.some((x) => !x.st) ? '다음 문제' : '결과 보기'}</button><button class="btn" id="again">처음부터 다시</button></div>`);
      $('.side').classList.add('told');
      const play = () => playSolution($('#bd'), $('#cap'), it.p);
      $('#again').onclick = play; play();
      $('#next').onclick = () => solve(day, cb); $('#next').focus();
      return;
    }
    wrong = m.type === 'answer' ? [0] : res.wrong;
    if (m.type !== 'answer') sel = res.first;
    const refill = stepped && last() && quick;
    if (stepped && last()) $('#quick')?.remove();
    if (refill) { quick = false; vals = emptyVals(m); wrong = []; ltr = false; sel = m.order[0]; }
    clock(); keep(); draw();
    say(refill ? '<b>답이 달라요.</b><p>마지막 기회예요. 이번에는 칸에 차례로 풀어요.</p>' : `<b>${res.quick ? '답이 달라요.' : msg}</b><p>${it.n >= 2 || res.quick ? res.hint : m.type !== 'answer' ? '빨간 칸을 고쳐요.' : '다시 풀어 봐요.'}</p><p class="soft">${MAX_TRIES - it.n}번 더 풀 수 있어요.</p>`, 'no');
  }
  $$('.pad button').forEach((b) => { b.onclick = () => press(b.dataset.k); });
  document.onkeydown = (e) => { if (e.ctrlKey || e.metaKey || $('dialog')) return; if (/^[\d.]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') step(e.key === 'ArrowRight' ? 1 : -1); else if (e.key === 'Enter' && !['next', 'again'].includes(e.target.id)) { e.preventDefault(); press('ok'); } };
  $('#exit').onclick = () => { clock(); keep(); document.onkeydown = null; cb.exit(); };
  const setQuick = () => { if ($('#quick')) $('#quick').textContent = quick ? '칸에 차례로 풀기' : '답만 넣기'; };
  setQuick();
  if ($('#quick')) $('#quick').onclick = () => {
    quick = !quick; mem.set('quick', quick); vals = emptyVals(m); wrong = []; ltr = false; sel = m.order.find((i) => !quick || parts[i].fin); setQuick(); keep(); draw();
    say(quick ? '<b>답 칸만 채우고 확인을 눌러요.</b>' : '<b>파란 칸부터 차례로 풀어요.</b>');
  };
  memo($('#memo'));
  // 한번 켜면 끄기 전까지 다음 문제에서도 켜져 있다
  const setPen = () => {
    const c = $('#memo');
    c.hidden = !pen && !c.dataset.used; c.style.pointerEvents = pen ? 'auto' : 'none';
    $('#pen').setAttribute('aria-pressed', pen); $('#pen').textContent = pen ? '메모 펜 끄기' : '메모 펜'; $('#wipe').hidden = $('#rub').hidden = !pen;
    if (pen) c.fit();
  };
  // 지우개는 한 번 더 누르거나 다음 문제로 가면 펜으로 돌아온다
  const rub = (on) => { $('#memo').rub = on; $('#rub').setAttribute('aria-pressed', on); };
  $('#rub').onclick = () => rub(!$('#memo').rub);
  $('#pen').onclick = () => { pen = !pen; mem.set('pen', pen); rub(false); setPen(); };
  $('#wipe').onclick = () => { const c = $('#memo'); c.getContext('2d').clearRect(0, 0, c.width, c.height); rub(false); };
  if (it.n) { say(`<b>이어서 풀어요.</b><p class="soft">${MAX_TRIES - it.n}번 더 풀 수 있어요.</p>`); } else say(quick ? '<b>답 칸만 채우고 확인을 눌러요.</b>' : m.type === 'grid' ? '<b>파란 칸부터 숫자를 넣어요.</b><p class="soft">고치고 싶은 칸을 누르면 그 칸으로 옮겨 가요.</p>' : m.type === 'form' ? `<b>파란 칸에 수를 넣어요.</b><p class="soft">${m.fields.some((x) => x.den) ? '분모부터 써요. ' : ''}다 쓰면 다음 칸으로 넘어가고, 안 넘어가면 다음을 눌러요.</p>` : '<b>답을 넣고 확인을 눌러요.</b>');
  draw();
  setPen();
}
/** 받아올림을 적는 메모. 저장하지 않는다 */
function memo(c) {
  let last = null;
  c.fit = () => { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1; if (c.width === Math.round(r.width * d)) return; c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); };
  const pt = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  // 톡 누르면 아래에 있는 칸을 고르고, 끌면 글씨를 쓴다
  let from = null;
  c.onpointerdown = (e) => { from = [e.clientX, e.clientY]; last = null; c.setPointerCapture(e.pointerId); };
  c.onpointermove = (e) => {
    if (!from) return;
    if (!last) { if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 7) return; last = pt({ clientX: from[0], clientY: from[1] }); c.dataset.used = 1; }
    const g = c.getContext('2d'), p = pt(e); g.strokeStyle = getComputedStyle(c).color; g.globalCompositeOperation = c.rub ? 'destination-out' : 'source-over'; g.lineWidth = (c.rub ? 30 : 3.5) * (devicePixelRatio || 1); g.lineCap = 'round'; g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p;
  };
  c.onpointerup = (e) => {
    if (from && !last) { c.style.pointerEvents = 'none'; const under = document.elementFromPoint(e.clientX, e.clientY); c.style.pointerEvents = 'auto'; under?.closest('[data-i]')?.click(); }
    from = last = null;
  };
  c.onpointercancel = () => { from = last = null; };
}

const MARK = { ok: '○', fixed: '△', fail: '×' }, WORD = { ok: '한 번에 맞힘', fixed: '고쳐서 맞힘', fail: '오답 노트' };
export function result(day, { note = '', fresh = false, exit, more, book, extra = false }) {
  document.onkeydown = null;
  const r = summary(day), min = Math.floor(r.ms / 60000), sec = Math.round(r.ms / 1000) % 60;
  app().innerHTML = `<div class="bar"><strong>${extra ? '더 풀기 결과' : '오늘 결과'}</strong><button class="link" id="home">첫 화면으로</button></div><main class="work res"><section class="big">${extra ? '' : stamp(r.score === r.total, fresh ? 'press' : '')}<div><h1>${r.total}문제 가운데 ${r.score}문제를<br>한 번에 맞혔어요</h1><p class="soft">고쳐서 맞힘 ${r.fixed}개, 오답 노트 ${r.failed}개, 걸린 시간 ${min ? `${min}분 ` : ''}${sec}초</p>${note ? `<p class="up">${esc(note)}</p>` : ''}</div></section>
    <section class="list">${day.items.map((x) => `<${x.st === 'fail' ? 'button' : 'div'} class="li ${x.st}"><b aria-label="${WORD[x.st]}">${MARK[x.st]}</b><span>${math(textOf(x.p))}</span><small>${WORD[x.st]}</small></${x.st === 'fail' ? 'button' : 'div'}>`).join('')}</section><div class="row" style="justify-content:flex-start">${more ? `<button class="btn main" id="more">${extra ? '또 풀기' : '더 풀기'}</button>` : ''}${book && r.failed ? '<button class="btn" id="book">오답 노트 보기</button>' : ''}<button class="btn ${more ? '' : 'main'}" id="home2">첫 화면으로</button></div></main>`;
  if (more) $('#more').onclick = more;
  if ($('#book')) $('#book').onclick = book;
  $('#home').onclick = exit; $('#home2').onclick = exit;
  const fails = day.items.filter((x) => x.st === 'fail');
  $$('button.li').forEach((b, i) => { b.onclick = () => openWork({ p: fails[i].p, vals: fails[i].v, title: textOf(fails[i].p), info: '빨간 칸이 틀린 곳이에요.' }); });
}
