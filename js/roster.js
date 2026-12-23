// 명단 붙여 넣기와 비밀번호 쪽지
import { esc, $ } from './ui.js';

/** 붙여 넣은 글 → 학생 목록. 한 줄에 한 명: "번호 이름", "이름", "번호 이름 비밀번호" (엑셀에서 복사한 것도 됨) */
export function parseRoster(text, taken = []) {
  const list = [], errors = [], skipped = [], seen = new Set();
  let last = 0;
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/[\t,]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!line || /^(번호|이름|성명|순번|비밀번호)( (번호|이름|성명|비밀번호))*$/.test(line)) return;
    const m = /^(?:(\d+)\s?(?:번|[.)])?\s)?(.+?)(?: (\d{4}))?$/.exec(line), where = `${i + 1}째 줄`;
    const no = m && m[1] ? Number(m[1]) : last + 1, name = m ? m[2].trim() : '';
    if (!name || /\d/.test(name)) { errors.push(`${where}: "${line.slice(0, 20)}"에서 이름을 찾지 못했어요.`); return; }
    if (no < 1 || no > 99) { errors.push(`${where}: 번호는 1부터 99까지 넣어요.`); return; }
    if (name.length > 20) { errors.push(`${where}: 이름이 너무 길어요.`); return; }
    if (seen.has(no)) { errors.push(`${where}: ${no}번이 두 번 나와요.`); return; }
    seen.add(no); last = no;
    if (taken.includes(no)) skipped.push(no); else list.push({ no, name, ...(m[3] ? { pin: m[3] } : {}) });
  });
  return { list, errors, skipped };
}

/** 비밀번호 쪽지: 화면에서 확인하고 출력한다. 닫으면 다시 볼 수 없다 */
export function slips(cls, pins, note = '') {
  const url = location.origin + location.pathname.replace(/index\.html$/, '');
  $('#slips')?.remove();
  const paper = document.createElement('div');
  paper.id = 'slips';
  paper.innerHTML = pins.map((p) => `<section><header><b>매일 연산</b><span>${esc(cls.name)} ${Number(p.no)}번</span></header><h3>${esc(p.name)}</h3>
    <div class="s-body"><dl><div><dt>반 코드</dt><dd>${esc(cls.code)}</dd></div><div><dt>내 번호</dt><dd>${Number(p.no)}</dd></div><div><dt>비밀번호</dt><dd>${esc(p.pin)}</dd></div></dl><img src="img/qr.svg" alt="앱 주소 QR"></div>
    <p>${esc(url.replace(/^https?:\/\//, ''))}</p><p>비밀번호는 친구에게 알려 주지 않아요.</p></section>`).join('');
  document.body.append(paper);
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog"><h2>비밀번호 쪽지 ${pins.length}장</h2><p>${note ? `${esc(note)} ` : ''}<b>이 창을 닫으면 비밀번호를 다시 볼 수 없어요.</b> 먼저 출력하세요.</p>
    <div class="pins">${pins.map((p) => `<div><em>${Number(p.no)}</em><span>${esc(p.name)}</span><b>${esc(p.pin)}</b></div>`).join('')}</div>
    <p class="err" role="alert"></p><div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="slip-close">닫기</button><button type="button" class="btn main" id="slip-print">출력하기</button></div></form>`;
  document.body.append(d); d.showModal();
  let printed = false, asked = false;
  const close = () => { if (printed || asked) { d.close(); return; } asked = true; $('.err', d).textContent = '아직 출력하지 않았어요. 그래도 닫으려면 닫기를 한 번 더 누르세요.'; };
  $('#slip-print', d).onclick = () => { printed = true; print(); };
  $('#slip-close', d).onclick = close;
  d.oncancel = (e) => { e.preventDefault(); close(); };
  d.onclose = () => { d.remove(); paper.remove(); };
}
