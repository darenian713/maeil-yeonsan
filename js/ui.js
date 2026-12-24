export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** 글 안의 5/7을 세로로 쓴 분수로 */
export const math = (t) => esc(t).replace(/(\d+|□)\/(\d+|□)/g, '<span class="fq" role="img" aria-label="$2분의 $1"><span>$1</span><span>$2</span></span>');
/** 293초 → 4분 53초 */
export const took = (s) => `${s >= 60 ? `${Math.floor(s / 60)}분 ` : ''}${s % 60}초`;
export const app = () => $('#app');
export const mem = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('my:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem('my:' + k) : localStorage.setItem('my:' + k, JSON.stringify(v)); } catch { /* 저장소를 못 쓰면 이번만 */ } },
};
let timer;
export function toast(text) { const t = $('#toast'); t.textContent = text; t.className = 'on'; clearTimeout(timer); timer = setTimeout(() => { t.className = ''; }, 2400); }
export const rod = (s, cls = '') => `<span class="rod ${s.label.length > 1 ? 's' : ''} ${cls}" style="--c:var(--${s.op})">${s.label}</span>`;
const ART = ['num', 'add', 'div', 'mul', 'dec', 'fra', 'num', 'add', 'div', 'mul'];
// 학교 이름과 GRIP 글자 (G 하늘, R과 I 보라, P 초록)
const GRIP = [['G', 15, '#38b6ff', '#1c5fd8'], ['R', 43, '#c96be3', '#6b22ff'], ['I', 63, '#c96be3', '#6b22ff'], ['P', 82, '#00c063', '#0b6b35']];
const school = `<span class="school" role="img" aria-label="금곡초등학교 GRIP"><span>금곡초등학교</span><svg viewBox="0 0 97 34" aria-hidden="true">${GRIP.map(([t, x, fill, line]) => `<text x="${x}" y="28" text-anchor="middle" font-size="32" font-weight="900" fill="${fill}" stroke="${line}" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${t}</text>`).join('')}</svg></span>`;
export const gate = (inner, sub) => `<div class="gate"><section class="art"><header><h1>매일 연산</h1><p>${sub}</p></header>
  <div class="stair" aria-hidden="true">${ART.map((c, i) => `<i style="--n:${i + 1};--c:var(--${c})"></i>`).join('')}</div></section><main class="pane">${inner}${school}</main></div>`;
