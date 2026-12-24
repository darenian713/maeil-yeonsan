import { $, esc, math } from './ui.js';
import { buildModel, solved, check, answerOf, emptyVals } from './calc.js';
import { stepsOf } from './steps.js';
/** 식을 한 줄씩 채우는 칸 (분수, 소수의 곱셈과 나눗셈) */
function formHtml(m, vals, { sel, wrong, live, answer, fresh }) {
  const tag = live ? 'button' : 'span', word = (k) => ({ w: '자연수', n: '분자', d: '분모' })[k] || '답';
  const part = (x, k) => (x == null ? '' : typeof x !== 'object' ? `<span>${x}</span>`
    : `<${tag} ${live ? `type="button" data-i="${x.i}" aria-label="${word(k)} ${vals[x.i] || '빈칸'}"` : ''} class="f in ${x.i === sel ? 'sel' : ''} ${wrong.includes(x.i) ? 'bad' : ''} ${answer ? 'sol' : ''} ${fresh.includes(x.i) ? 'fresh' : ''}">${esc(vals[x.i]) || '&nbsp;'}</${tag}>`);
  const token = (t) => (typeof t === 'string' ? `<span>${math(t)}</span>` : 'i' in t ? part(t) : `${part(t.w, 'w')}<span class="fq">${part(t.n, 'n')}${part(t.d, 'd')}</span>`);
  return `<div class="form" style="--n:${m.rows.reduce((n, r) => n + (r.some((t) => t.d) ? 3 : 1.9), 0)}">${m.rows.map((r) => `<div>${r.map(token).join('')}</div>`).join('')}</div>`;
}
/** 세로셈 칸 그리기. sel: 지금 칸, wrong: 틀린 칸들, live: 누를 수 있는지 */
export function boardHtml(m, vals, { sel = -1, wrong = [], live = false, answer = false, fresh = [], lines = [], marks = null } = {}) {
  if (m.type === 'answer') return `<div class="ask"><p>${esc(m.text)}</p>${lines.map((t) => `<div class="way1">${esc(t)}</div>`).join('')}<b class="${fresh.length ? 'fresh' : ''} ${wrong.length ? 'bad' : ''} ${live ? 'sel' : ''} ${answer ? 'sol' : ''}">${esc(vals) || '&nbsp;'}</b></div>`;
  if (m.type === 'form') return formHtml(m, vals, { sel, wrong, live, answer, fresh });
  const tag = live ? 'button' : 'span';
  return `<div class="bd ${m.div ? '' : 'room'} ${marks ? 'noted' : ''}" style="--w:${m.W};--r:${m.H}">${m.div ? `<u style="grid-area:2/${m.div + 1}/3/${m.W + 1}"></u>` : ''}${m.lines.map((l) => `<hr style="grid-area:${l.r + 1}/${l.c0 + 1}/${l.r + 2}/${l.c1 + 2}">`).join('')}${m.cells.map((c, i) => (c.in
    ? `<${tag} ${live ? `type="button" data-i="${i}" aria-label="${c.r + 1}째 줄 ${c.c + 1}째 칸 ${vals[i] || '빈칸'}"` : ''} class="c in ${i === sel ? 'sel' : ''} ${wrong.includes(i) ? 'bad' : ''} ${answer ? 'sol' : ''} ${fresh.includes(i) ? 'fresh' : ''}" style="grid-area:${c.r + 1}/${c.c + 1}">${esc(vals[i])}</${tag}>`
    : `<span class="c" style="grid-area:${c.r + 1}/${c.c + 1}">${c.v}</span>`)).join('')}${(m.dots || []).map((x) => `<em style="grid-area:${x.r + 1}/${x.c + 1}" aria-label="소수점"></em>`).join('')}${(marks || []).map((x) => `${x.slash ? `<i class="cut" style="grid-area:${x.r + 1}/${x.c + 1}"></i>` : ''}<small class="mk ${x.r ? 'in' : ''} ${x.fresh ? 'fresh' : ''}" style="grid-area:${x.r + 1}/${x.c + 1}">${x.t}</small>`).join('')}</div>`;
}
/** 정답 풀이를 host에 한 줄씩 써 나가고, 설명은 list에 차례로 쌓는다. 화면이 바뀌거나 다시 시작하면 스스로 멈춘다. */
export async function playSolution(host, list, p) {
  const m = buildModel(p), all = solved(m), run = {}, steps = stepsOf(m, p), wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  host.run = run;
  let vals = emptyVals(m), marks = []; const lines = [], on = () => host.isConnected && host.run === run;
  const draw = (fresh) => { host.innerHTML = boardHtml(m, vals, { answer: true, fresh, lines, marks }); };
  const tell = (html, cls = 'now') => { $('.now', list)?.classList.remove('now'); list.insertAdjacentHTML('beforeend', `<li class="${cls}">${html}</li>`); list.scrollTop = list.scrollHeight; };
  /** 같은 자리에는 마지막 표시만 */
  const put = (add = []) => { marks = [...marks.filter((x) => !add.some((y) => y.r === x.r && y.c === x.c)).map((x) => ({ ...x, fresh: false })), ...add.map((x) => ({ ...x, fresh: true }))]; };
  list.innerHTML = ''; draw([]);
  await wait(600);
  for (const s of steps) {
    if (!on()) return;
    tell(`${math(s.say)}${s.more ? `<small>${esc(s.more)}</small>` : ''}`);
    if (s.line) lines.push(s.line);
    if (s.clear) marks = [];
    put(s.before); draw([]);
    if (s.before?.length) await wait(1100);
    const now = [];
    for (const i of s.cells) {
      if (!on()) return;
      const up = s.after?.[i];
      now.push(i); vals = m.type === 'answer' ? all : vals.map((v, k) => (k === i ? all[k] : v)); put(); draw(now);
      await wait(up ? 420 : 300);
      if (up) { if (!on()) return; put(up); draw(now); await wait(420); }
    }
    // 읽을 시간: 말이 길수록 조금 더
    await wait(900 + s.say.length * 28);
  }
  if (on()) { put(); draw([]); tell(`정답: <b>${math(answerOf(p))}</b>`, 'end'); }
}
/** 내 풀이와 정답 풀이를 번갈아 보는 창 */
export function openWork({ p, vals, title, info }) {
  const m = buildModel(p), mine = vals && vals.length === emptyVals(m).length || m.type === 'answer' ? vals || '' : emptyVals(m), res = check(m, mine), d = document.createElement('dialog');
  let sol = false;
  const draw = () => {
    d.className = sol ? 'wide' : '';
    d.innerHTML = `<form method="dialog"><h2>${math(title)}</h2>${sol ? '' : `<p class="soft">${info}</p>`}<div class="${sol ? 'explain' : ''}"><div class="stagebox small"><div class="play">${sol ? '' : boardHtml(m, mine, { wrong: res.good ? [] : m.type === 'answer' ? [0] : res.wrong })}</div></div>${sol ? '<ol class="ways" aria-live="polite"></ol>' : ''}</div>
      <div class="row"><div class="row"><button type="button" class="btn main" id="flip">${sol ? '내 풀이 보기' : '정답 풀이 보기'}</button>${sol ? '<button type="button" class="btn" id="again">처음부터 다시</button>' : ''}</div><button class="btn">닫기</button></div></form>`;
    $('#flip', d).onclick = () => { sol = !sol; draw(); $('#flip', d).focus(); };
    if (!sol) return;
    const play = () => playSolution($('.play', d), $('.ways', d), p);
    $('#again', d).onclick = play; play();
  };
  draw(); document.body.append(d); d.showModal(); d.onclose = () => d.remove();
}
