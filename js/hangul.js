// 웹페이지는 한/영 키를 바꿀 수 없다. 그래서 한글을 쓸 칸에서 영문 글쇠를 두벌식 한글로 바꿔 넣는다
import { $$, esc } from './ui.js';
const KEY = Object.fromEntries([...'qwertyuiopasdfghjklzxcvbnm'].map((k, i) => [k, 'ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡ'[i]]));
const SHIFT = { q: 'ㅃ', w: 'ㅉ', e: 'ㄸ', r: 'ㄲ', t: 'ㅆ', o: 'ㅒ', p: 'ㅖ' };
const L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', T = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const PAIR = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ', ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ' };
const vowel = (c) => !!c && V.includes(c);
export const jamoOf = (letter, shift) => { const k = letter.toLowerCase(); return (shift && SHIFT[k]) || KEY[k]; };
/** 낱자들을 글자로 모은다: ['ㄱ','ㅏ','ㄱ','ㅏ'] → [{ch:'가', n:2}, {ch:'가', n:2}]. n은 그 글자에 쓴 낱자 수 */
export function gather(raw) {
  const out = [];
  for (let i = 0; i < raw.length;) {
    const at = i, first = vowel(raw[i]) ? '' : raw[i++];
    if (!vowel(raw[i])) { out.push({ ch: first, n: 1 }); continue; }
    let v = raw[i++], t = '';
    if (PAIR[v + raw[i]] && vowel(raw[i])) v = PAIR[v + raw[i++]];
    if (!first) { out.push({ ch: v, n: i - at }); continue; }
    // 받침은 그 뒤에 모음이 오지 않을 때만
    if (raw[i] && !vowel(raw[i]) && T.includes(raw[i]) && !vowel(raw[i + 1])) { t = raw[i++]; if (PAIR[t + raw[i]] && !vowel(raw[i]) && !vowel(raw[i + 1])) t = PAIR[t + raw[i++]]; }
    out.push({ ch: String.fromCharCode(0xAC00 + (L.indexOf(first) * 21 + V.indexOf(v)) * 28 + (t ? T.indexOf(t) : 0)), n: i - at });
  }
  return out;
}
/** 이름표 안의 [data-ko]에 붙이는 단추 자리. 영문 글쇠를 한글로 바꾼 적이 있을 때만 보인다 */
export const koButton = (id) => `<button type="button" class="link ko" data-ko="${esc(id)}" hidden>영어로 쓰기</button>`;
export function bindKo(root = document) {
  $$('[data-ko]', root).forEach((b) => {
    const el = root.querySelector(`#${b.dataset.ko}`); let on = true, raw = [], at = 0, seen = '';
    const live = () => raw.length && el.value === seen && el.selectionStart === el.selectionEnd && el.selectionStart === at + 1;
    const put = (from, to, text) => {
      el.setSelectionRange(from, to);
      // execCommand라야 되돌리기(Ctrl+Z)와 input 이벤트가 그대로 산다
      if (!document.execCommand(text ? 'insertText' : 'delete', false, text)) { el.setRangeText(text, from, to, 'end'); el.dispatchEvent(new Event('input', { bubbles: true })); }
      seen = el.value;
    };
    el.addEventListener('keydown', (e) => {
      if (!on || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Backspace' && live()) {
        // 만들던 글자는 낱자 하나씩 지운다
        e.preventDefault(); raw.pop(); put(at, at + 1, raw.length ? gather(raw)[0].ch : ''); return;
      }
      if (!/^[A-Za-z]$/.test(e.key)) return;
      e.preventDefault(); b.hidden = false;
      const going = live(), from = going ? at : el.selectionStart, to = going ? at + 1 : el.selectionEnd;
      raw = [...(going ? raw : []), jamoOf(e.key, e.shiftKey)];
      const list = gather(raw), len = el.value.length;
      put(from, to, list.map((x) => x.ch).join(''));
      if (el.value.length - len !== list.length - (to - from)) { raw = []; return; } // 글자 수 한도에 걸렸다
      raw = raw.slice(raw.length - list.at(-1).n); at = from + list.length - 1;
    });
    b.onclick = () => { on = !on; raw = []; b.textContent = on ? '영어로 쓰기' : '한글로 쓰기'; el.focus(); };
  });
}
