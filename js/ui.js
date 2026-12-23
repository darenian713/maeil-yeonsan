export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** 글 안의 5/7을 세로로 쓴 분수로 */
export const math = (t) => esc(t).replace(/(\d+|□)\/(\d+|□)/g, '<span class="fq" role="img" aria-label="$2분의 $1"><span>$1</span><span>$2</span></span>');
export const app = () => $('#app');
export const mem = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('my:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem('my:' + k) : localStorage.setItem('my:' + k, JSON.stringify(v)); } catch { /* 저장소를 못 쓰면 이번만 */ } },
};
let timer;
export function toast(text) { const t = $('#toast'); t.textContent = text; t.className = 'on'; clearTimeout(timer); timer = setTimeout(() => { t.className = ''; }, 2400); }
export const rod = (s, cls = '') => `<span class="rod ${s.label.length > 1 ? 's' : ''} ${cls}" style="--c:var(--${s.op})">${s.label}</span>`;
const ART = ['num', 'add', 'div', 'mul', 'dec', 'fra', 'num', 'add', 'div', 'mul'];
export const gate = (inner, sub) => `<div class="gate"><section class="art"><header><h1>매일 연산</h1><p>${sub}</p></header>
  <div class="stair" aria-hidden="true">${ART.map((c, i) => `<i style="--n:${i + 1};--c:var(--${c})"></i>`).join('')}</div></section><main class="pane">${inner}</main></div>`;
