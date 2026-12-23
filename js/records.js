// 도장 달력과 오답 노트 (학생 화면과 교사 화면이 같이 쓴다)
import { CONFIG } from './config.js';
import { byId, today } from './stages.js';
import { esc, math, $$, rod } from './ui.js';
import { textOf, MISTAKES } from './calc.js';
import { openWork } from './board.js';

export const stamp = (perfect, cls = '') => {
  const img = perfect ? CONFIG.STAMP_PERFECT_IMG : CONFIG.STAMP_IMG, name = perfect ? '만점 도장' : '참 잘했어요 도장';
  if (img) return `<img class="stamp ${cls}" src="${esc(img)}" alt="${name}">`;
  return `<svg class="stamp ${cls}" viewBox="0 0 100 100" role="img" aria-label="${name}"><g transform="rotate(-10 50 50)">${perfect
    ? '<circle cx="50" cy="50" r="46" fill="var(--ink-red)"/><circle cx="50" cy="50" r="39" fill="none" stroke="#fff" stroke-width="2.5"/><text x="50" y="61" text-anchor="middle" font-size="32" font-weight="800" fill="#fff">만점</text>'
    : '<circle cx="50" cy="50" r="44" fill="none" stroke="var(--ink-red)" stroke-width="5"/><circle cx="50" cy="50" r="36.5" fill="none" stroke="var(--ink-red)" stroke-width="1.8"/><text x="50" y="47" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink-red)">참 잘</text><text x="50" y="70" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink-red)">했어요</text>'}</g></svg>`;
};
const pad = (n) => String(n).padStart(2, '0');
/** days: [{date, score, total}] 다 푼 날만 */
export function calendar(host, days, extra = {}) {
  const now = new Date(), t = today(), by = Object.fromEntries(days.map((d) => [d.date, d]));
  let y = now.getFullYear(), mo = now.getMonth();
  const draw = () => {
    const key = `${y}-${pad(mo + 1)}`, first = new Date(y, mo, 1).getDay(), len = new Date(y, mo + 1, 0).getDate(), count = days.filter((d) => d.date.startsWith(key)).length;
    host.innerHTML = `<div class="calhead"><h2>${y}년 ${mo + 1}월</h2><span class="soft">도장 <b>${count}개</b></span><div><button class="nav" data-d="-1" aria-label="지난달">‹</button><button class="nav" data-d="1" aria-label="다음 달" ${key >= t.slice(0, 7) ? 'disabled' : ''}>›</button></div></div>
      <div class="cal">${[...'일월화수목금토'].map((w) => `<span class="dow">${w}</span>`).join('')}${'<span></span>'.repeat(first)}${Array.from({ length: len }, (_, i) => {
      const date = `${key}-${pad(i + 1)}`, d = by[date], perfect = d && d.score === d.total;
      return `<div class="day ${date === t ? 'today' : ''}" ${d ? `title="${d.total}문제 가운데 ${d.score}문제를 한 번에 맞힘"` : ''}><span>${i + 1}</span>${d ? stamp(perfect) : ''}${extra[date] ? `<small title="더 푼 문제 ${extra[date]}개">+${extra[date]}</small>` : ''}</div>`;
    }).join('')}</div>`;
    $$('.nav', host).forEach((b) => { b.onclick = () => { const n = new Date(y, mo + Number(b.dataset.d), 1); y = n.getFullYear(); mo = n.getMonth(); draw(); }; });
  };
  draw();
}
const md = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
export function notebook(host, notes, { teacher = false } = {}) {
  let tab = 'open';
  const draw = () => {
    const list = notes.filter((n) => !!n.fixed === (tab === 'done')).sort((a, b) => (a.id < b.id ? 1 : -1)), n = (f) => notes.filter(f).length;
    host.innerHTML = `<div class="seg"><button data-t="open" aria-pressed="${tab === 'open'}">아직 못 푼 문제 ${n((x) => !x.fixed)}</button><button data-t="done" aria-pressed="${tab === 'done'}">해결한 문제 ${n((x) => x.fixed)}</button></div>
      <div class="notes">${list.map((x, i) => { const s = byId[x.p.s]; return `<button data-i="${i}">${rod(s)}<span class="q"><span>${math(textOf(x.p))}</span><small>${md(x.date)}, ${[...new Set(x.m)].map((k) => MISTAKES[k]?.[0]).filter(Boolean).join(', ') || '실수 기록 없음'}</small></span><span class="state ${x.fixed ? 'ok' : ''}">${x.fixed ? `${md(x.fixed)} 해결` : x.rv ? `복습 ${x.rv}번` : '복습 기다림'}</span></button>`; }).join('')
      || `<p class="empty">${tab === 'open' ? (teacher ? '못 푼 문제가 없어요.' : '못 푼 문제가 없어요. 세 번 안에 못 맞힌 문제가 여기에 모여요.') : '아직 없어요. 복습 문제를 맞히면 여기로 옮겨져요.'}</p>`}</div>`;
    $$('.seg button', host).forEach((b) => { b.onclick = () => { tab = b.dataset.t; draw(); }; });
    $$('.notes button', host).forEach((b) => { b.onclick = () => { const x = list[Number(b.dataset.i)]; openWork({ p: x.p, vals: x.v, title: textOf(x.p), info: `${md(x.date)}에 푼 문제예요. 빨간 칸이 틀린 곳이에요.` }); }; });
  };
  draw();
}
