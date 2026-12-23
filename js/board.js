import { esc, math } from './ui.js';
import { buildModel, solved, check, answerOf, emptyVals } from './calc.js';
/** 식을 한 줄씩 채우는 칸 (분수, 소수의 곱셈과 나눗셈) */
function formHtml(m, vals, { sel, wrong, live, answer }) {
  const tag = live ? 'button' : 'span', word = (k) => ({ w: '자연수', n: '분자', d: '분모' })[k] || '답';
  const part = (x, k) => (x == null ? '' : typeof x !== 'object' ? `<span>${x}</span>`
    : `<${tag} ${live ? `type="button" data-i="${x.i}" aria-label="${word(k)} ${vals[x.i] || '빈칸'}"` : ''} class="f in ${x.i === sel ? 'sel' : ''} ${wrong.includes(x.i) ? 'bad' : ''} ${answer ? 'sol' : ''}">${esc(vals[x.i]) || '&nbsp;'}</${tag}>`);
  const token = (t) => (typeof t === 'string' ? `<span>${math(t)}</span>` : 'i' in t ? part(t) : `${part(t.w, 'w')}<span class="fq">${part(t.n, 'n')}${part(t.d, 'd')}</span>`);
  return `<div class="form" style="--n:${m.rows.reduce((n, r) => n + (r.some((t) => t.d) ? 3 : 1.9), 0)}">${m.rows.map((r) => `<div>${r.map(token).join('')}</div>`).join('')}</div>`;
}
/** 세로셈 칸 그리기. sel: 지금 칸, wrong: 틀린 칸들, live: 누를 수 있는지 */
export function boardHtml(m, vals, { sel = -1, wrong = [], live = false, answer = false } = {}) {
  if (m.type === 'answer') return `<div class="ask"><p>${esc(m.text)}</p><b class="${wrong.length ? 'bad' : ''} ${live ? 'sel' : ''} ${answer ? 'sol' : ''}">${esc(vals) || '&nbsp;'}</b></div>`;
  if (m.type === 'form') return formHtml(m, vals, { sel, wrong, live, answer });
  const tag = live ? 'button' : 'span';
  return `<div class="bd" style="--w:${m.W};--r:${m.H}">${m.div ? `<u style="grid-area:2/${m.div + 1}/3/${m.W + 1}"></u>` : ''}${m.lines.map((l) => `<hr style="grid-area:${l.r + 1}/${l.c0 + 1}/${l.r + 2}/${l.c1 + 2}">`).join('')}${m.cells.map((c, i) => (c.in
    ? `<${tag} ${live ? `type="button" data-i="${i}" aria-label="${c.r + 1}째 줄 ${c.c + 1}째 칸 ${vals[i] || '빈칸'}"` : ''} class="c in ${i === sel ? 'sel' : ''} ${wrong.includes(i) ? 'bad' : ''} ${answer ? 'sol' : ''}" style="grid-area:${c.r + 1}/${c.c + 1}">${esc(vals[i])}</${tag}>`
    : `<span class="c" style="grid-area:${c.r + 1}/${c.c + 1}">${c.v}</span>`)).join('')}${(m.dots || []).map((x) => `<em style="grid-area:${x.r + 1}/${x.c + 1}" aria-label="소수점"></em>`).join('')}</div>`;
}
/** 내 풀이와 정답 풀이를 번갈아 보는 창 */
export function openWork({ p, vals, title, info }) {
  const m = buildModel(p), mine = vals && vals.length === emptyVals(m).length || m.type === 'answer' ? vals || '' : emptyVals(m), res = check(m, mine), d = document.createElement('dialog');
  let sol = false;
  const draw = () => {
    d.innerHTML = `<form method="dialog"><h2>${math(title)}</h2><p class="soft">${sol ? `정답: <b>${math(answerOf(p))}</b>` : info}</p><div class="stagebox small">${boardHtml(m, sol ? solved(m) : mine, { wrong: sol || res.good ? [] : m.type === 'answer' ? [0] : res.wrong, answer: sol })}</div>
      <div class="row"><button type="button" class="btn main" id="flip">${sol ? '내 풀이 보기' : '정답 풀이 보기'}</button><button class="btn">닫기</button></div></form>`;
    d.querySelector('#flip').onclick = () => { sol = !sol; draw(); d.querySelector('#flip').focus(); };
  };
  draw(); document.body.append(d); d.showModal(); d.onclose = () => d.remove();
}
