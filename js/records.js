// 도장 달력과 오답 노트 (학생 화면과 교사 화면이 같이 쓴다)
import { CONFIG } from './config.js';
import { byId, today } from './stages.js';
import { esc, math, $, $$, rod, took } from './ui.js';
import { textOf, MISTAKES, buildModel, solved } from './calc.js';
import { byType } from './practice.js';
import { openWork } from './board.js';

export const stamp = (perfect, cls = '') => {
  const img = perfect ? CONFIG.STAMP_PERFECT_IMG : CONFIG.STAMP_IMG, name = perfect ? '만점 도장' : '참 잘했어요 도장';
  if (img) return `<img class="stamp ${cls}" src="${esc(img)}" alt="${name}">`;
  return `<svg class="stamp ${cls}" viewBox="0 0 100 100" role="img" aria-label="${name}"><g transform="rotate(-10 50 50)">${perfect
    ? '<circle cx="50" cy="50" r="46" fill="var(--ink-red)"/><circle cx="50" cy="50" r="39" fill="none" stroke="#fff" stroke-width="2.5"/><text x="50" y="61" text-anchor="middle" font-size="32" font-weight="800" fill="#fff">만점</text>'
    : '<circle cx="50" cy="50" r="44" fill="none" stroke="var(--ink-red)" stroke-width="5"/><circle cx="50" cy="50" r="36.5" fill="none" stroke="var(--ink-red)" stroke-width="1.8"/><text x="50" y="47" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink-red)">참 잘</text><text x="50" y="70" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink-red)">했어요</text>'}</g></svg>`;
};
const md = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
const pad = (n) => String(n).padStart(2, '0');
const LOADING = '지난 기록을 불러오고 있어요.';
const WORD = { ok: '한 번에 맞힘', fixed: '고쳐서 맞힘', fail: '못 맞힘' };
const slipsOf = (m) => [...new Set(m || [])].map((k) => MISTAKES[k]?.[0]).filter(Boolean);
/** 계산별 기록에서 한 번이라도 틀린 계산만: 몇 문제를 틀렸고 어떤 실수를 했는지 */
function wrongTypes(t, all) {
  const list = Object.entries(t).filter(([s, [n, ok]]) => byId[s] && ok < n).sort(([, a], [, b]) => (b[0] - b[1]) - (a[0] - a[1]));
  if (!list.length) return `<p>${all}</p>`;
  return `<ul class="wrongs">${list.map(([s, [n, ok, m]]) => `<li>${rod(byId[s])}<div><b>${esc(byId[s].name)}</b><small>${Object.entries(m).filter(([k]) => MISTAKES[k]).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${MISTAKES[k][0]} 실수 ${c}문제`).join(', ')}</small></div><span>${n}문제 중 <b>${n - ok}문제</b> 틀림</span></li>`).join('')}</ul>`;
}
/** 여러 묶음의 계산별 기록을 하나로 */
export const addTypes = (list) => list.reduce((o, t) => { for (const [s, [n, ok, m]] of Object.entries(t || {})) { const r = (o[s] ||= [0, 0, {}]); r[0] += n; r[1] += ok; for (const k in m) r[2][k] = (r[2][k] || 0) + m[k]; } return o; }, {});
/** 달력에서 누른 날의 기록. load(date) → {items, more, failed} */
async function openDay(date, d, plus, load, notes) {
  const box = document.createElement('dialog'), close = '<div class="row"><span></span><button class="btn main">닫기</button></div>';
  const head = `<h2>${md(date)} 기록</h2>${d ? `<div class="sumup">${stamp(d.score === d.total)}<div><p class="lead">${d.total}문제 중 <b>${d.score}문제</b>를 한 번에 맞혔어요</p><p class="soft">고쳐서 맞힘 ${d.fixed || 0}개, 못 맞힘 ${d.failed || 0}개${d.ms ? `, 걸린 시간 ${took(Math.round(d.ms / 1000))}` : ''}</p></div></div>` : ''}`;
  box.className = 'daylog'; box.innerHTML = `<form method="dialog">${head}<p class="soft" role="status">문제별 기록을 불러오고 있어요.</p>${close}</form>`;
  document.body.append(box); box.showModal(); box.onclose = () => box.remove();
  const r = await load(date);
  if (!box.isConnected) return;
  // 불러오지 못하면 이미 가지고 있는 오답 노트라도 보여 준다
  const items = r.items.length || !r.failed ? r.items : notes.filter((n) => n.date === date).map((n) => ({ p: n.p, st: 'fail', m: n.m, v: n.v })), sum = (k) => r.more.reduce((a, m) => a + m[k], 0), whole = !r.failed || r.items.length;
  box.innerHTML = `<form method="dialog">${head}${r.failed ? `<p class="err">${esc(r.failed)}</p>` : ''}
    ${items.length && whole ? `<section><h3>틀린 문제 유형</h3>${wrongTypes(byType(items), '틀린 문제 없이 모두 한 번에 맞혔어요.')}</section>` : ''}
    ${items.length ? `<section><h3>${whole ? '푼 문제' : '오답 노트에 있는 문제'}</h3><p class="soft small">문제를 누르면 풀이를 볼 수 있어요.</p><div class="notes">${items.map((x, i) => `<button type="button" data-i="${i}">${rod(byId[x.p.s])}<span class="q"><span>${math(textOf(x.p))}</span>${x.st === 'ok' ? '' : `<small>${slipsOf(x.m).join(', ')}</small>`}</span><span class="state ${x.st === 'fail' ? '' : x.st}">${WORD[x.st]}</span></button>`).join('')}</div></section>` : ''}
    ${r.more.length ? `<section><h3>더 푼 문제</h3><p>${sum('n')}문제 중 <b>${sum('ok')}문제</b>를 한 번에 맞혔어요.</p>${wrongTypes(addTypes(r.more.map((m) => m.t)), '틀린 문제가 없어요.')}</section>` : plus && r.failed ? `<section><h3>더 푼 문제</h3><p>${plus}문제를 더 풀었어요.</p></section>` : ''}${close}</form>`;
  $$('.notes button', box).forEach((b) => { b.onclick = () => { const x = items[Number(b.dataset.i)], fail = x.st === 'fail', slip = slipsOf(x.m).join(', ');
    openWork({ p: x.p, vals: fail ? x.v : solved(buildModel(x.p)), title: textOf(x.p), info: fail ? '빨간 칸이 틀린 곳이에요.' : x.st === 'ok' ? '한 번에 맞힌 문제예요.' : `고쳐서 맞힌 문제예요.${slip ? ` 처음에는 ${slip}에서 실수했어요.` : ''}` }); }; });
  $('.row .btn', box).focus({ preventScroll: true }); box.scrollTop = 0;
}
/**
 * days: [{date, score, total}] 다 푼 날만. load를 주면 기록이 있는 날을 눌러 볼 수 있다.
 * older: {since, get} since보다 앞의 기록은 그 달을 볼 때 get()으로 한 번만 불러온다
 */
export function calendar(host, days, extra = {}, load = null, notes = [], older = null) {
  const now = new Date(), t = today(), byDate = (list) => Object.fromEntries(list.map((d) => [d.date, d]));
  let by = byDate(days), wait = '';
  let y = now.getFullYear(), mo = now.getMonth();
  const draw = () => {
    const key = `${y}-${pad(mo + 1)}`, first = new Date(y, mo, 1).getDay(), len = new Date(y, mo + 1, 0).getDate(), count = days.filter((d) => d.date.startsWith(key)).length;
    host.innerHTML = `<div class="calhead"><h2>${y}년 ${mo + 1}월</h2><span class="soft">도장 <b>${count}개</b></span><div><button class="nav" data-d="-1" aria-label="지난달">‹</button><button class="nav" data-d="1" aria-label="다음 달" ${key >= t.slice(0, 7) ? 'disabled' : ''}>›</button></div></div>${wait ? `<p class="soft small" role="status">${wait}</p>` : load && days.length ? '<p class="soft small">도장을 누르면 그날 푼 기록을 볼 수 있어요.</p>' : ''}
      <div class="cal">${[...'일월화수목금토'].map((w) => `<span class="dow">${w}</span>`).join('')}${'<span></span>'.repeat(first)}${Array.from({ length: len }, (_, i) => {
      const date = `${key}-${pad(i + 1)}`, d = by[date], perfect = d && d.score === d.total, can = load && (d || extra[date]), tag = can ? 'button' : 'div';
      return `<${tag} class="day ${date === t ? 'today' : ''}" ${can ? `data-day="${date}" aria-label="${md(date)} 기록 보기"` : ''} ${d ? `title="${d.total}문제 가운데 ${d.score}문제를 한 번에 맞힘"` : ''}><span>${i + 1}</span>${d ? stamp(perfect) : ''}${extra[date] ? `<small title="더 푼 문제 ${extra[date]}개">+${extra[date]}</small>` : ''}</${tag}>`;
    }).join('')}</div>`;
    $$('.nav', host).forEach((b) => { b.onclick = () => { const n = new Date(y, mo + Number(b.dataset.d), 1); y = n.getFullYear(); mo = n.getMonth(); if (wait !== LOADING) wait = ''; draw(); fill(); }; });
    $$('[data-day]', host).forEach((b) => { b.onclick = () => openDay(b.dataset.day, by[b.dataset.day], extra[b.dataset.day], load, notes); });
  };
  const fill = async () => {
    if (!older || wait === LOADING || `${y}-${pad(mo + 1)}-01` >= older.since) return;
    wait = LOADING; draw();
    try { const r = await older.get(); days = r.days; extra = r.extra; notes = r.notes; by = byDate(days); older = null; wait = ''; } catch { wait = '지난 기록을 불러오지 못했어요. 잠시 뒤에 다시 해 보세요.'; }
    if (host.isConnected) draw();
  };
  draw();
}
export function notebook(host, notes, { teacher = false, older = null } = {}) {
  let tab = 'open';
  const draw = () => {
    const list = notes.filter((n) => !!n.fixed === (tab === 'done')).sort((a, b) => (a.id < b.id ? 1 : -1)), n = (f) => notes.filter(f).length;
    host.innerHTML = `<div class="seg"><button data-t="open" aria-pressed="${tab === 'open'}">아직 못 푼 문제 ${n((x) => !x.fixed)}</button><button data-t="done" aria-pressed="${tab === 'done'}">해결한 문제 ${n((x) => x.fixed)}</button></div>
      <div class="notes">${list.map((x, i) => { const s = byId[x.p.s]; return `<button data-i="${i}">${rod(s)}<span class="q"><span>${math(textOf(x.p))}</span><small>${md(x.date)}, ${[...new Set(x.m)].map((k) => MISTAKES[k]?.[0]).filter(Boolean).join(', ') || '실수 기록 없음'}</small></span><span class="state ${x.fixed ? 'ok' : ''}">${x.fixed ? `${md(x.fixed)} 해결` : x.rv ? `복습 ${x.rv}번` : '복습 기다림'}</span></button>`; }).join('')
      || `<p class="empty">${tab === 'open' ? (teacher ? '못 푼 문제가 없어요.' : '못 푼 문제가 없어요. 세 번 안에 못 맞힌 문제가 여기에 모여요.') : '아직 없어요. 복습 문제를 맞히면 여기로 옮겨져요.'}</p>`}</div>${older && tab === 'done' ? '<button class="btn" id="nb-old">예전에 해결한 문제도 보기</button>' : ''}`;
    if ($('#nb-old', host)) $('#nb-old', host).onclick = async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = LOADING; try { notes = (await older.get()).notes; older = null; if (host.isConnected) draw(); } catch { b.disabled = false; b.textContent = '불러오지 못했어요. 다시 누르기'; } };
    $$('.seg button', host).forEach((b) => { b.onclick = () => { tab = b.dataset.t; draw(); }; });
    $$('.notes button', host).forEach((b) => { b.onclick = () => { const x = list[Number(b.dataset.i)]; openWork({ p: x.p, vals: x.v, title: textOf(x.p), info: `${md(x.date)}에 푼 문제예요. 빨간 칸이 틀린 곳이에요.` }); }; });
  };
  draw();
}
