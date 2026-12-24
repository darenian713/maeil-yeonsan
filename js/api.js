import { CONFIG } from './config.js';
import { demo } from './demo.js';
const SERVERS = Object.entries(CONFIG.SERVERS).filter(([, url]) => url);
export const isDemo = !SERVERS.length;
export class ApiError extends Error { constructor(code, data) { super(code); this.code = code; this.data = data; } }

/** 요청이 어느 반 것인지: 반 코드 앞 두 자리, 반 이름, 로그인 토큰의 맨 앞 */
export const classOf = (q) => (q.code ? `${q.code[0]}-${q.code[1]}` : q.classId || String(q.token || q.teacher || '').split('.')[0]);
// 두 번 보내도 결과가 같은 요청만 저절로 다시 보낸다 (새 비밀번호를 만드는 요청은 빼 둔다)
const AGAIN = new Set(['classInfo', 'login', 'me', 'save', 'saveMore', 'teacherLogin', 'getClass', 'record', 'dayLog', 'history', 'saveStages', 'saveTest', 'deleteTest', 'orderTests', 'saveMemo', 'deleteMemo']);
const TRIES = 4;
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** 몰렸을 때 다 같이 다시 보내지 않게 조금씩 다르게 기다린다: 약 1~2초, 2~4초, 4~8초 */
export const pause = (n, rnd = Math.random()) => 1000 * 2 ** n * (1 + rnd);

async function once(url, body) {
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 25000);
  try {
    // text/plain이면 사전 요청(CORS preflight)이 없다. 구글이 붐비면 JSON이 아닌 안내 쪽을 돌려준다
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, signal: ctrl.signal });
    return await r.json();
  } catch { return { ok: false, error: 'network' }; } finally { clearTimeout(t); }
}
export async function api(action, payload = {}) {
  let data;
  if (isDemo) data = structuredClone(demo({ action, ...payload }));
  else if (action === 'classes') return { ok: true, classes: SERVERS.map(([id]) => ({ id, name: id.replace('-', '학년 ') + '반' })) };
  else {
    const url = CONFIG.SERVERS[classOf(payload)];
    if (!url) throw new ApiError('no_class');
    const body = JSON.stringify({ action, ...payload });
    for (let n = 0; ; n++) {
      data = await once(url, body);
      const busy = data?.error === 'network' || data?.error === 'busy';
      if (!busy || !AGAIN.has(action) || n >= TRIES - 1 || navigator.onLine === false) break;
      if (action !== 'save') dispatchEvent(new Event('api-wait'));
      await wait(pause(n));
    }
  }
  if (!data?.ok) throw new ApiError(data?.error || 'server', data);
  return data;
}
export const MESSAGES = {
  network: '서버에 연결하지 못했어요. 인터넷을 확인하고 다시 해 보세요.',
  busy: '지금 많이 붐벼요. 잠시 뒤에 다시 해 보세요.',
  locked: '여러 번 틀려서 10분 동안 잠겼어요.',
  unauthorized: '로그인 시간이 끝났어요. 다시 로그인해 주세요.',
  weak: '여섯 글자 이상으로, 123456이나 같은 글자만 반복한 것, 반 코드는 빼고 정해 주세요.',
  unknown_action: '서버 코드가 예전 것이에요. 구글 시트의 Apps Script를 새 코드로 바꾸고 다시 배포해 주세요.',
  no_class: '이 반 코드가 없어요. 숫자를 다시 확인해 보세요.',
};
export const say = (e) => MESSAGES[e.code] || '처리하지 못했어요. 잠시 뒤에 다시 해 보세요.';
