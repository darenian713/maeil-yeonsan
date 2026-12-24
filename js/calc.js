import { gcd, dec, makeForm, formModel, checkForm, givenForm } from './frac.js';
// 문제 만들기, 세로셈 칸 모델, 채점, 실수 유형 (화면과 무관한 순수 함수)
export function rngOf(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- 문제 만들기 ----------
const SIGN = { '-': '−' }, FORM = ['s12', 's13', 's19', 's20', 's21', 's22', 's23', 's24', 's27', 's28'];
export function makeProblem(s, rng) {
  const R = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const until = (make, ok) => { let x; for (let i = 0; i < 3000; i++) { x = make(); if (ok(x)) return x; } return x; };
  const two = (op, a, b, ok = () => true) => { const [x, y] = until(() => { const u = a(); return [u, b(u)]; }, ([u, v]) => ok(u, v)); return { s, op, a: x, b: y }; };
  const noZero = (n) => !String(n).includes('0');
  switch (s) {
    case 'r1': return rng() < 0.5 ? two('+', () => R(12, 89), () => R(12, 89), (a, b) => a % 10 + b % 10 > 9) : two('-', () => R(31, 98), () => R(12, 89), (a, b) => a - b > 4 && a % 10 < b % 10);
    case 'r2': return two('×', () => R(2, 9), () => R(2, 9));
    case 's1': return two('+', () => R(123, 899), () => R(123, 899), (a, b) => a % 10 + b % 10 > 9 || a % 100 + b % 100 > 99);
    case 's2': return two('-', () => R(300, 987), () => R(112, 889), (a, b) => a - b > 20 && (a % 10 < b % 10 || a % 100 < b % 100));
    case 's3': { const b = R(2, 9); return { s, op: '÷', a: b * R(2, 9), b }; }
    case 's4': return two('×', () => R(12, 98), () => R(3, 9), noZero);
    case 's5': return two('×', () => R(112, 987), () => R(3, 9), (a) => a % 10 !== 0);
    case 's6': return two('×', () => R(12, 98), () => R(12, 98), (a, b) => noZero(a) && noZero(b));
    case 's7': return two('÷', () => R(22, 98), () => R(2, 8), (a, b) => a >= b * 11);
    case 's8': return two('÷', () => R(112, 987), () => R(3, 9));
    case 's9': return two('×', () => R(112, 987), () => R(12, 98), (a, b) => a % 10 !== 0 && noZero(b));
    case 's10': return two('÷', () => R(35, 98), () => R(12, 46), (a, b) => a >= 2 * b && b % 10 !== 0);
    case 's11': return two('÷', () => R(120, 987), () => R(12, 89), (a, b) => a >= 3 * b && b % 10 !== 0);
    case 's16': {
      const k = R(0, 3), c = R(2, 9), d = R(2, 9), b = R(2, 6);
      if (k === 0) { const a = b * (c + d) + R(3, 30); return { s, op: '=', text: `${a} − ${b} × (${c} + ${d})`, ans: String(a - b * (c + d)) }; }
      if (k === 1) { const a = R(11, 60); return { s, op: '=', text: `${a} + ${c} × ${d} − ${b}`, ans: String(a + c * d - b) }; }
      if (k === 2) { const x = R(5, c * d - 4 > 5 ? c * d - 4 : 5), y = Math.max(1, c * d - x); return { s, op: '=', text: `(${x} + ${y}) ÷ ${c} × ${b}`, ans: String(((x + y) / c) * b) }.ans % 1 ? { s, op: '=', text: `${c * d} ÷ ${c} × ${b}`, ans: String(d * b) } : { s, op: '=', text: `(${x} + ${y}) ÷ ${c} × ${b}`, ans: String(((x + y) / c) * b) }; }
      const a = d + R(5, 40); return { s, op: '=', text: `${a} − ${c * d} ÷ ${c} + ${b}`, ans: String(a - d + b) };
    }
    case 's17': { const [x, y] = until(() => { const g = R(2, 9); return [g * R(2, 7), g * R(2, 7)]; }, ([m, n]) => m < n && gcd(m, n) > 1 && n <= 60); return { s, op: 'g', text: `${x}, ${y}의 최대공약수`, ans: String(gcd(x, y)) }; }
    case 's18': { const [x, y] = until(() => [R(3, 15), R(4, 20)], ([m, n]) => m < n && (m * n) / gcd(m, n) <= 90 && n % m !== 0); return { s, op: 'l', text: `${x}, ${y}의 최소공배수`, ans: String((x * y) / gcd(x, y)) }; }
    // 소수는 정수로 두고 소수점 아래 자리 수 dp를 따로 적는다
    case 's14': case 's15': {
      const dp = s === 's14' ? 1 : 2, op = rng() < 0.5 ? '+' : '-', ten = 10 ** dp, short = dp === 2 && rng() < 0.45 ? R(1, 2) : 0; // short: 소수 한 자리 수인 쪽
      const { a, b } = two(op, () => (short === 1 ? 10 * R(5, 98) : R(ten * 0.4, ten * 9.8)), () => (short === 2 ? 10 * R(5, 98) : R(ten * 0.4, ten * 9.8)),
        (x, y) => (short === 1 ? x % 100 : x % 10) && (short === 2 ? y % 100 : y % 10) && (op === '+' ? (x + y) % 10 && x % ten + y % ten > ten : (x - y) % 10 > 0 && x - y > ten / 5 && x % ten < y % ten));
      return { s, op, a, b, dp, text: `${dec(a, dp)} ${SIGN[op] || op} ${dec(b, dp)}` };
    }
    case 's25': {
      // 1: 몫이 1보다 작음, 2: 소수 한 자리, 3: 소수 두 자리, 4: 0을 내려 계산 (8.1 ÷ 6)
      const kind = R(1, 4), dp = kind < 3 ? 1 : 2, zero = (n) => (kind === 4 ? n % 10 === 0 && n % 100 !== 0 : n % 10 !== 0);
      const [q, b] = until(() => [kind === 1 ? R(3, 9) : kind === 2 ? R(11, 49) : R(104, 480), R(2, 9)], ([x, y]) => x % 10 && zero(x * y) && x * y < (dp === 1 ? 300 : 990));
      return { s, op: '÷', a: q * b, b, dp, text: `${dec(q * b, dp)} ÷ ${b}` };
    }
    case 's26': {
      const b = [2, 4, 4, 5, 8, 20, 25][R(0, 6)], a = until(() => R(1, b > 9 ? 40 : 30), (x) => x % b && (x * 100) % b === 0), dp = (a * 10) % b ? 2 : 1;
      return { s, op: '÷', a: a * 10 ** dp, b, dp, text: `${a} ÷ ${b}` };
    }
    default: { const f = makeForm(s, R, until); if (f) return f; throw new Error(`문제가 없는 계산: ${s}`); }
  }
}
export const textOf = (p) => p.text || `${p.a} ${SIGN[p.op] || p.op} ${p.b}`;
export function answerOf(p) {
  if (p.ans) return p.ans;
  if (FORM.includes(p.s)) { const m = formModel(p); return givenForm(m, m.fields.map((x) => x.v)); }
  const { a, b, op, dp } = p;
  if (dp) return dec(op === '+' ? a + b : op === '-' ? a - b : a / b, dp);
  if (op === '+') return String(a + b);
  if (op === '-') return String(a - b);
  if (op === '×') return String(a * b);
  const r = a % b;
  return `${Math.floor(a / b)}${r ? ` … ${r}` : ''}`;
}

// ---------- 칸 모델 ----------
/** cells: {r,c,v 정답,in 입력 칸인지,ok 맞게 처리할 값,kind,fin 답 칸인지,x 힌트용}, order: 입력 순서, lines: 가로줄 */
export function buildModel(p) {
  if (FORM.includes(p.s)) return formModel(p);
  if (p.ans || p.s === 'r2' || p.s === 's3') return { type: 'answer', text: textOf(p), ans: answerOf(p), kind: { '=': 'order', g: 'gcd', l: 'lcm' }[p.op] || 'times', x: p };
  const cells = [], order = [], lines = [];
  const fix = (r, right, text) => [...String(text)].forEach((v, i, all) => cells.push({ r, c: right - all.length + 1 + i, v }));
  const cell = (r, c, v, kind, fin, x, blank = v === '') => { cells.push({ r, c, v, in: true, ok: blank ? ['', '0'] : [v], kind, fin, x }); return cells.length - 1; };
  const { a, b, op, dp = 0 } = p, pad = (n) => String(n).padStart(dp + 1, '0'), A = pad(a), B = op === '÷' ? String(b) : pad(b), dots = [], D = (t, k) => Number(t[t.length - 1 - k] ?? 0); // k: 일의 자리부터
  if (op === '+' || op === '-') {
    const n = Math.max(A.length, B.length), W = n + 1, res = pad(op === '+' ? a + b : a - b);
    // 5.2처럼 짧은 소수는 끝자리를 비워 둔다
    const put = (r, t) => { const z = dp ? t.match(/0*$/)[0].length : 0; fix(r, W - 1 - z, t.slice(0, t.length - z)); };
    put(0, A); put(1, B); if (dp) [0, 1, 2].forEach((r) => dots.push({ r, c: W - 1 - dp })); cells.push({ r: 1, c: 0, v: SIGN[op] || op });
    lines.push({ r: 2, c0: 0, c1: W - 1 });
    let ci = 0;
    for (let k = 0; k < (op === '+' ? W : n); k++) {
      const x = D(A, k), y = D(B, k);
      order.push(cell(2, W - 1 - k, res[res.length - 1 - k] ?? '', op === '+' ? 'add' : 'sub', true, { x, y, ci }));
      ci = op === '+' ? +(x + y + ci > 9) : +(x - y - ci < 0);
    }
    return { type: 'grid', W, H: 3, cells, order, lines, dots, dp };
  }
  if (op === '×') {
    const W = A.length + B.length;
    fix(0, W - 1, A); fix(1, W - 1, B); cells.push({ r: 1, c: 0, v: '×' });
    lines.push({ r: 2, c0: 0, c1: W - 1 });
    [...B].reverse().forEach((ch, i) => {
      const d = Number(ch), val = String(a * d), one = B.length === 1;
      for (let k = 0; k < i; k++) cell(2 + i, W - 1 - k, '', 'align', false, { place: i });
      let ci = 0;
      for (let k = 0; k <= A.length; k++) {
        const ad = D(A, k);
        order.push(cell(2 + i, W - 1 - i - k, val[val.length - 1 - k] ?? '', 'mul', one, { ad, d, ci, top: k === A.length, place: i }));
        ci = Math.floor((ad * d + ci) / 10);
      }
    });
    if (B.length === 1) return { type: 'grid', W, H: 3, cells, order, lines };
    const H = 3 + B.length, val = String(a * b);
    lines.push({ r: H - 1, c0: 0, c1: W - 1 });
    for (let k = 0; k < W; k++) order.push(cell(H - 1, W - 1 - k, val[val.length - 1 - k] ?? '', 'sum', true, {}));
    return { type: 'grid', W, H, cells, order, lines };
  }
  // 나눗셈: 0줄 몫, 1줄 나누는 수 ) 나누어지는 수, 그 아래로 곱과 뺀 수
  const L = B.length, n = A.length, W = L + n, Q = String(Math.floor(a / b)), q0 = n - Q.length, ones = dp ? n - 1 - dp : n, qi = [];
  fix(1, L - 1, B); fix(1, W - 1, A);
  for (let i = 0; i < n; i++) qi.push(cell(0, L + i, i >= q0 ? Q[i - q0] : i < ones ? '' : '0', 'quo', true, { b }));
  for (let i = ones; i < q0; i++) order.push(qi[i]); // 0.4처럼 1보다 작은 몫
  if (dp) dots.push({ r: 0, c: L + ones }, { r: 1, c: L + ones });
  let i = q0, cur = Number(A.slice(0, i + 1)), r = 2;
  for (;;) {
    const q = Math.floor(cur / b), prod = String(q * b);
    cells[qi[i]].x = { b, cur }; order.push(qi[i]);
    for (let k = 0; k < prod.length; k++) order.push(cell(r, L + i - k, prod[prod.length - 1 - k], 'prod', false, { b, q }));
    lines.push({ r: r + 1, c0: L + i - Math.max(prod.length, String(cur).length) + 1, c1: L + i });
    let t = cur - q * b, j = i;
    while (j < n - 1) { j++; t = t * 10 + Number(A[j]); if (t >= b) break; }
    const last = t < b, T = String(t), from = L + j - T.length + 1;
    for (let c = Math.min(L + i, W - 1); c >= from; c--) order.push(cell(r + 1, c, T[c - from], 'rem', last, { cur, prod }, last && t === 0));
    for (let c = Math.max(L + i + 1, from); c <= L + j; c++) order.push(cell(r + 1, c, T[c - from], 'down', last, {}, last && t === 0));
    for (let k = i + 1; k < (last ? n : j); k++) order.push(qi[k]);
    r += 2;
    if (last) break;
    i = j; cur = t;
  }
  return { type: 'grid', div: L, W, H: r, cells, order, lines, dots, dp };
}
export const emptyVals = (m) => (m.type === 'answer' ? '' : (m.fields || m.cells).map(() => ''));
export const solved = (m) => (m.type === 'answer' ? m.ans : m.fields ? m.fields.map((x) => x.v) : m.cells.map((c) => (c.in ? c.v : '')));

/**
 * 숫자를 넣은 뒤 옮겨 갈 칸. 보통은 풀이 순서(일의 자리부터)로 가고,
 * 오른쪽 옆 칸이 비어 있으면 왼쪽부터 쓰는 것으로 보고 오른쪽으로 간다.
 */
export function nextCell(m, vals, sel, { ltr = false, only = () => true } = {}) {
  const c = m.cells[sel], empty = (i) => vals[i] === '' && only(m.cells[i]);
  const right = m.order.find((i) => { const x = m.cells[i]; return x.r === c.r && x.c === c.c + 1 && x.kind === c.kind; });
  if (c.kind !== 'quo' && right != null && empty(right)) return { sel: right, ltr: true };
  const later = m.order.slice(m.order.indexOf(sel) + 1).filter(empty);
  // 왼쪽부터 다 썼으면 비워 둔 맨 앞 칸으로 되돌아가지 않고 다음 줄로 간다
  const next = ltr ? later.find((i) => m.cells[i].r !== c.r) : later[0];
  return next == null ? { sel, ltr } : { sel: next, ltr: false };
}

// ---------- 채점과 실수 유형 ----------
export const MISTAKES = {
  carry: ['받아올림', '받아올린 수를 다시 봐요.', '아래 자리에서 올라온 수를 더했나요?'],
  borrow: ['받아내림', '받아내림을 다시 봐요.', '위 자리에서 10을 빌려 왔나요? 빌려준 자리는 1이 줄어요.'],
  add: ['덧셈', '덧셈을 다시 해 봐요.', '빨간 칸 자리에 있는 수를 차례로 다시 더해 봐요.'],
  sub: ['뺄셈', '뺄셈을 다시 해 봐요.', '빨간 칸 자리의 위 수에서 아래 수를 다시 빼 봐요.'],
  times: ['구구단', '구구단을 다시 봐요.', '빨간 칸의 곱셈을 소리 내어 읽어 봐요.'],
  align: ['자리 맞추기', '쓰는 자리를 다시 봐요.', '곱한 숫자의 자리부터 맞추어 써요.'],
  quo: ['몫 정하기', '몫을 다시 어림해 봐요.', '나누는 수를 몇 번 뺄 수 있는지 생각해 봐요.'],
  down: ['내려 쓰기', '내려 쓴 숫자를 다시 봐요.', '바로 위에 남은 숫자를 그대로 내려 써요.'],
  order: ['계산 순서', '계산 순서를 다시 봐요.', '괄호 안, 곱셈과 나눗셈, 덧셈과 뺄셈 순서로 계산해요.'],
  gcd: ['최대공약수', '공약수를 다시 찾아봐요.', '두 수의 약수를 모두 쓰고, 같은 수 가운데 가장 큰 수를 골라요.'],
  den: ['분모', '분모를 다시 봐요.', '분모가 같을 때는 분모를 그대로 두고 분자끼리만 계산해요.'],
  top: ['분자 계산', '분자를 다시 계산해 봐요.', '분모를 같게 한 다음 분자끼리 계산해요.'],
  mixed: ['대분수로 바꾸기', '대분수를 다시 봐요.', '분자 안에 분모가 몇 번 들어가는지 세고, 남은 수를 분자에 써요.'],
  improper: ['가분수로 바꾸기', '가분수를 다시 봐요.', '자연수에 분모를 곱하고 분자를 더해요.'],
  common: ['통분', '통분을 다시 해 봐요.', '분모에 곱한 수를 분자에도 똑같이 곱해요.'],
  reduce: ['약분', '약분을 다시 해 봐요.', '분자와 분모를 같은 수로 나누어요. 더 나눌 수 없을 때까지 해요.'],
  fmul: ['분수의 곱셈', '곱셈을 다시 해 봐요.', '분자는 분자끼리, 분모는 분모끼리 곱해요.'],
  flip: ['곱셈으로 바꾸기', '바꾼 분수를 다시 봐요.', '나누는 수의 분자와 분모를 서로 바꾸어 곱해요. 자연수는 분모가 1인 분수예요.'],
  quofrac: ['몫을 분수로 쓰기', '분자와 분모를 다시 봐요.', '나누어지는 수가 분자, 나누는 수가 분모예요.'],
  point: ['소수점 위치', '소수점의 자리를 다시 봐요.', '소수점 아래에 몇 자리가 있어야 하는지 세어 봐요.'],
  shift: ['소수점 옮기기', '소수점을 옮긴 수를 다시 봐요.', '두 수의 소수점을 오른쪽으로 똑같이 옮겨요.'],
  lcm: ['최소공배수', '공배수를 다시 찾아봐요.', '두 수의 배수를 차례로 쓰고, 처음으로 같아지는 수를 찾아요.'],
};
export function check(m, vals) {
  if (m.type === 'answer') {
    const good = String(vals).replace(/^0+(?=\d)/, '') === m.ans;
    return { good, wrong: [], type: good ? null : m.kind, hint: m.kind === 'times' && m.x.op === '÷' ? `${m.x.b} × □ = ${m.x.a}에서 □를 찾아봐요.` : MISTAKES[m.kind][2] };
  }
  if (m.type === 'form') { const r = checkForm(m, vals); return r.good ? r : { ...r, hint: r.hint || MISTAKES[r.type][2] }; }
  const input = m.cells.map((c, i) => i).filter((i) => m.cells[i].in);
  const steps = input.filter((i) => !m.cells[i].fin);
  const quick = steps.length > 0 && steps.every((i) => vals[i] === ''); // 답만 넣은 경우
  const bad = (quick ? input.filter((i) => m.cells[i].fin) : input).filter((i) => !m.cells[i].ok.includes(vals[i]));
  if (!bad.length) return { good: true, wrong: [], quick };
  const first = m.order.find((i) => bad.includes(i)) ?? bad[0];
  const why = quick ? { type: m.div ? 'quo' : 'times', hint: '빨간 칸을 고쳐요. 어려우면 칸에 차례로 풀어 봐요.' } : reason(m, vals, first);
  return { good: false, wrong: bad, first, quick, ...why };
}
const josa = (n, a, b) => `${n}${'013678'.includes(String(n).slice(-1)) ? a : b}`;
function reason(m, vals, i) {
  const c = m.cells[i], v = vals[i] === '' ? null : Number(vals[i]), x = c.x, say = (type, hint) => ({ type, hint: hint || MISTAKES[type][2] });
  if (c.kind === 'add') return say(x.ci && v === (x.x + x.y) % 10 ? 'carry' : v == null && c.c === 0 ? 'carry' : 'add');
  if (c.kind === 'sub') return say((x.ci && v === (x.x - x.y + 10) % 10) || (x.x - x.ci < x.y && v === Math.abs(x.x - x.y)) ? 'borrow' : 'sub');
  if (c.kind === 'align') return say('align');
  if (c.kind === 'mul') {
    const row = m.cells.map((k, n) => [k, vals[n]]).filter(([k]) => k.in && k.r === c.r).sort((p, q) => p[0].c - q[0].c);
    if (x.place && row.map((k) => k[1]).join('').replace(/^0+/, '') === row.filter(([k]) => k.kind === 'mul').map(([k]) => k.v).join('')) return say('align');
    if (x.top || (x.ci && v === (x.ad * x.d) % 10)) return say('carry');
    return say('times', `${x.ad} × ${x.d}${'013678'.includes(String(x.d)) ? '은' : '는'} 얼마인가요?${x.ci ? ' 올라온 수도 더해요.' : ''}`);
  }
  if (c.kind === 'sum') return say('add');
  if (c.kind === 'quo') return say('quo', x.cur ? `${x.cur} 안에 ${josa(x.b, '이', '가')} 몇 번 들어갈까요?` : '나눌 수 없는 자리의 몫은 0이에요.');
  if (c.kind === 'prod') return say('times', `${x.b} × ${josa(x.q, '을', '를')} 다시 계산해 봐요.`);
  if (c.kind === 'rem') return say('sub', `${x.cur} − ${josa(x.prod, '을', '를')} 다시 계산해 봐요.`);
  return say('down');
}
/** 학생이 넣은 답을 글로 */
export function given(m, vals) {
  if (m.type === 'answer') return vals || '빈칸';
  if (m.type === 'form') return givenForm(m, vals);
  const read = (r) => m.cells.map((c, i) => [c, vals[i]]).filter(([c]) => c.in && c.r === r).sort((a, b) => a[0].c - b[0].c).map((k) => k[1]).join('').replace(/^0+(?=\d)/, '');
  if (m.dp) { // 소수점은 정해진 자리에 있다
    const r = m.div ? 0 : 2, at = m.dots[0].c, row = m.cells.map((c, i) => [c, vals[i]]).filter(([c]) => c.in && c.r === r).sort((a, b) => a[0].c - b[0].c), side = (f) => row.filter(([c]) => f(c.c)).map((k) => k[1]).join('');
    const whole = side((c) => c <= at).replace(/^0+(?=\d)/, ''), low = side((c) => c > at);
    return whole || low ? `${whole || 0}${low ? `.${low}` : ''}` : '빈칸';
  }
  const rest = read(m.H - 1);
  return m.div ? `${read(0) || '빈칸'}${rest && rest !== '0' ? ` … ${rest}` : ''}` : rest || '빈칸';
}
