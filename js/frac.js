// 분수와 소수의 곱셈·나눗셈: 문제 만들기와, 식을 한 줄씩 채우는 칸 모델 (화면과 무관한 순수 함수)
export const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const lcm = (a, b) => (a * b) / gcd(a, b);
/** 소수 글: dec(840, 2) → 8.4 */
export const dec = (n, k) => { const t = String(n).padStart(k + 1, '0'); return k ? `${t.slice(0, -k)}.${t.slice(-k)}`.replace(/\.?0+$/, '') : t; };
const fr = ([w, n, d]) => [w || (n ? '' : '0'), n ? `${n}/${d}` : ''].filter((x) => x !== '').join(' ');
const multiples = (l, max) => Array.from({ length: Math.floor(max / l) }, (_, i) => l * (i + 1));
const M = { '-': '−' };

// ---------- 문제 만들기. 분수는 [자연수, 분자, 분모] ----------
export function makeForm(s, R, until) {
  const out = (op, a, b, more) => ({ s, op, a, b, text: `${fr(a)} ${M[op] || op} ${fr(b)}`, ...more }), one = (n) => R(1, 100) <= n;
  const low = (lo, hi) => until(() => { const d = R(lo, hi); return [0, R(1, d - 1), d]; }, ([, n, d]) => gcd(n, d) === 1); // 기약 진분수
  const val = ([w, n, d]) => (w * d + n) / d, whole = (x) => Math.abs(x - Math.round(x)) < 1e-9;
  const pick = (make, ok) => until(make, ([a, b]) => ok(a, b));
  switch (s) {
    case 's12': {
      const op = one(50) ? '+' : '-';
      return out(op, ...pick(() => { const d = R(3, 12); return [[0, R(1, d - 1), d], [0, R(1, d - 1), d]]; }, (a, b) => (op === '+' ? a[1] + b[1] !== a[2] : a[1] > b[1])));
    }
    case 's13': {
      const op = one(50) ? '+' : '-', natural = op === '-' && one(30);
      return out(op, ...pick(() => { const d = R(3, 9); return [[R(op === '+' ? 1 : 3, op === '+' ? 5 : 8), natural ? 0 : R(1, d - 1), d], [R(1, 5), R(1, d - 1), d]]; },
        (a, b) => (op === '+' ? a[1] + b[1] !== a[2] : a[1] !== b[1] && val(a) - val(b) > 1)));
    }
    case 's19': {
      if (one(60)) { const [, n, d] = low(2, 9), k = R(2, 8); return { s, op: '약', a: [0, n * k, d * k], text: `${n * k}/${d * k} 약분` }; }
      const [a, b] = pick(() => [low(2, 10), low(2, 10)], (x, y) => x[2] !== y[2] && lcm(x[2], y[2]) <= 40);
      return { s, op: '통', a, b, text: `${fr(a)}, ${fr(b)} 통분` };
    }
    case 's20': {
      const op = one(50) ? '+' : '-', mix = one(35);
      return out(op, ...pick(() => { const a = low(2, 10), b = low(2, 10); return mix ? [[R(op === '+' ? 1 : 3, op === '+' ? 4 : 6), a[1], a[2]], [R(1, 4), b[1], b[2]]] : [a, b]; },
        (a, b) => a[2] !== b[2] && lcm(a[2], b[2]) <= 40 && (op === '+' ? !whole(val(a) + val(b)) : val(a) - val(b) > (mix ? 1 : 0.001))));
    }
    case 's21': {
      const k = R(1, 4);
      if (k === 1) { const a = low(3, 9); return out('×', a, [R(2, 9), 0, 1]); }
      if (k === 2) { const a = low(2, 5); return out('×', [R(1, 2), a[1], a[2]], low(2, 7)); }
      return out('×', low(2, 9), low(2, 9));
    }
    case 's22': {
      const natural = one(30), [a, b] = until(() => [R(3, 39), natural ? R(2, 9) : one(75) ? R(2, 9) : R(11, 19)], ([x, y]) => x % 10 && y % 10 && (x * y) % 10 && (natural || x < 10 || y < 10 || x < 30));
      return { s, op: '×', a, b, da: 1, db: natural ? 0 : 1, text: `${dec(a, 1)} × ${dec(b, natural ? 0 : 1)}` };
    }
    case 's23': { const [a, b] = until(() => [R(1, 13), R(3, 13)], ([x, y]) => gcd(x, y) === 1); return out('÷', [a, 0, 1], [b, 0, 1]); }
    case 's24': { const easy = one(50), [a, b] = until(() => [low(3, 11), R(2, 7)], ([x, y]) => (x[1] % y === 0) === easy); return out('÷', a, [b, 0, 1]); }
    case 's27': return one(30) ? out('÷', [R(2, 9), 0, 1], low(2, 9)) : out('÷', ...pick(() => [low(2, 9), low(2, 9)], (a, b) => val(a) !== val(b)));
    case 's28': {
      const k = R(1, 3);
      if (k === 1) { const [b, q] = until(() => [R(2, 29), R(2, 15)], ([x, y]) => x % 10 && (x * y) % 10 && x * y < 200); return { s, op: '÷', a: b * q, b, da: 1, db: 1, text: `${dec(b * q, 1)} ÷ ${dec(b, 1)}` }; }
      if (k === 2) { const [b, q] = until(() => [R(2, 19), R(11, 39)], ([x, y]) => x % 10 && y % 10 && (x * y) % 10 && x * y < 500); return { s, op: '÷', a: b * q, b, da: 2, db: 1, text: `${dec(b * q, 2)} ÷ ${dec(b, 1)}` }; }
      const [b, q] = until(() => [R(2, 35), R(2, 30)], ([x, y]) => x % 10 && (x * y) % 10 === 0 && x * y <= 180); return { s, op: '÷', a: (b * q) / 10, b, da: 0, db: 1, text: `${(b * q) / 10} ÷ ${dec(b, 1)}` };
    }
    default: return null;
  }
}

// ---------- 칸 모델 ----------
/**
 * rows: 줄마다 토큰. 글자 'x' 또는 분수 {w, n, d} 또는 칸 {i}. 분수의 각 자리는 수이거나 칸 {i}
 * order: 쓰는 순서 (자연수, 분모, 분자). full(i, 넣은 값): 그 칸을 다 썼는지
 * groups: 함께 채점하는 칸들. test(넣은 수들)은 맞으면 null, 틀리면 {bad: [몇째 칸], type, hint}
 */
export function formModel(p) {
  const fields = [], groups = [], rows = [], order = [];
  const box = (v, more) => { order.push(fields.length); fields.push({ v: String(v), ...more }); return { i: fields.length - 1 }; };
  /** 분수 칸 N/D. 분모를 먼저 쓴다. multi: 학생이 쓸 만한 다른 분모 */
  const pair = (N, D, multi = []) => { const n = box(N), d = box(D, { den: true, multi }); order.splice(-2, 2, d.i, n.i); fields[n.i].like = (v) => (N * v[d.i]) / D; return { n, d }; };
  const full = (i, vals) => {
    const f = fields[i], t = vals[i], other = f.like ? f.like(vals.map(Number)) : 0; // 분자는 먼저 쓴 분모에 맞춰 자릿수를 정한다
    if (!t || t.endsWith('.') || t.length < (other > 0 && Number.isInteger(other) ? String(other) : f.v).length) return false;
    // 분모의 1은 10, 12처럼 이어질 수 있어 기다린다
    return !(f.den && ((t === '1' && f.v !== '1') || f.multi.some((x) => String(x).length > t.length && String(x).startsWith(t))));
  };
  const group = (from, test, show) => groups.push({ f: fields.map((_, i) => i).slice(from), test, show });
  const why = (t, ...v) => (typeof t === 'function' ? t(...v) : typeof t === 'string' ? { type: t } : t);
  /** 같은 크기의 분수면 맞음 */
  const same = (N, D, type) => ([n, d]) => (d && n * D === N * d ? null : { bad: d === D ? [0] : n === N ? [1] : [0, 1], ...why(type, n, d) });
  const frac = (N, D, type, multi) => { const at = fields.length, { n, d } = pair(N, D, multi); group(at, same(N, D, type), ([x, y]) => `${x}/${y}`); return { n, d }; };
  /** 대분수: 자연수와 진분수를 따로 본다 */
  const mixed = (N, D, type, multi) => {
    const at = fields.length, W = Math.floor(N / D), r = N % D, w = box(W), { n, d } = pair(r, D, multi);
    group(at, ([x, y, z]) => {
      if (z && x === W && y * D === r * z) return null;
      if (z && (x * z + y) * D === N * z) return { bad: [0, 1], type: 'mixed', hint: '분수 부분이 1보다 작아야 해요. 1만큼은 자연수로 옮겨요.' };
      const fraction = same(r, D, type)([y, z]);
      return { type: 'mixed', ...(fraction || type), bad: [...(x === W ? [] : [0]), ...(fraction ? fraction.bad.map((i) => i + 1) : [])] };
    }, ([x, y, z]) => `${x} ${y}/${z}`);
    return { w, n, d };
  };
  const num = (v, type, more) => { const at = fields.length, b = box(v, more); group(at, ([x]) => (Math.abs(x - Number(v)) < 1e-9 ? null : { bad: [0], ...why(type, x) }), ([x]) => String(x)); return b; };
  const lit = ([w, n, d]) => (n ? { w: w || undefined, n, d } : String(w)), top = ([w, n, d]) => w * d + n;
  const { s, op, a, b } = p, sign = M[op] || op, D = b && b[2], minus = op === '-';

  if (s === 's12' || s === 's13' || s === 's20') {
    const L = lcm(a[2], D), A = top(a) * (L / a[2]), B = top(b) * (L / D), N = minus ? A - B : A + B, mix = a[0] || b[0], multi = s === 's20' ? multiples(L, a[2] * D) : [];
    rows.push([lit(a), sign, lit(b)]);
    if (s === 's20') {
      const c = (x) => { const k = L / x[2], at = fields.length, { n, d } = pair(x[1] * k, L, multi); return { at, t: { w: x[0] || undefined, n, d }, x }; }, u = c(a), v = c(b);
      group(u.at, ([n1, d1, n2, d2]) => {
        const bad = [...(same(a[1], a[2], 'common')([n1, d1]) ? [0, ...(d1 % a[2] ? [1] : [])] : []), ...(same(b[1], b[2], 'common')([n2, d2]) ? [2, ...(d2 % b[2] ? [3] : [])] : [])];
        if (!bad.length && d1 === d2) return null;
        return { bad: bad.length ? bad : [1, 3], type: 'common', hint: bad.length ? '' : '두 분수의 분모가 같아야 해요.' };
      }, (x) => `${x[0]}/${x[1]}, ${x[2]}/${x[3]}`);
      rows.push(['=', u.t, sign, v.t]);
    }
    const slip = (n, d) => (d === a[2] + D || (minus && d === Math.abs(a[2] - D)) || n === N ? { type: 'den' } : { type: 'top' });
    if (mix) rows.push(['=', mixed(N, L, minus ? { type: 'borrow', hint: '분수끼리 뺄 수 없으면 자연수에서 1을 빌려 분수로 바꿔요.' } : { type: 'top' }, multi)]);
    else { rows.push(['=', frac(N, L, slip, multi)]); if (N > L) rows.push(['=', mixed(N, L, { type: 'mixed' }, multi)]); }
  } else if (s === 's19' && op === '약') {
    const g = gcd(a[1], a[2]), n = a[1] / g, d = a[2] / g, { n: u, d: v } = pair(n, d);
    group(0, ([x, y]) => (x === n && y === d ? null : y && x * d === n * y ? { bad: [0, 1], type: 'reduce', hint: '맞는 분수지만 더 약분할 수 있어요.' } : { bad: y === d ? [0] : x === n ? [1] : [0, 1], type: 'reduce' }), ([x, y]) => `${x}/${y}`);
    rows.push([lit(a), '=', { n: u, d: v }]);
  } else if (s === 's19') {
    const L = lcm(a[2], D), multi = multiples(L, a[2] * D), { n: n1, d: d1 } = pair(a[1] * L / a[2], L, multi), { n: n2, d: d2 } = pair(b[1] * L / D, L, multi);
    group(0, ([x, y, z, w]) => {
      const bad = [...(y && x * a[2] === a[1] * y ? [] : y % a[2] ? [0, 1] : [0]), ...(w && z * D === b[1] * w ? [] : w % D ? [2, 3] : [2])];
      return bad.length ? { bad, type: 'common' } : y === w ? null : { bad: [1, 3], type: 'common', hint: '두 분수의 분모가 같아야 해요.' };
    }, (x) => `${x[0]}/${x[1]}, ${x[2]}/${x[3]}`);
    rows.push([lit(a), '=', { n: n1, d: d1 }], [lit(b), '=', { n: n2, d: d2 }]);
  } else if (s === 's21') {
    rows.push([lit(a), '×', lit(b)]);
    if (a[0]) rows.push(['=', frac(top(a), a[2], { type: 'improper' }), '×', lit(b)]);
    rows.push(['=', frac(top(a) * top(b), a[2] * D, { type: 'fmul', ...(b[1] ? {} : { hint: '자연수는 분자에만 곱해요.' }) })]);
  } else if (s === 's23') rows.push([lit(a), '÷', lit(b), '=', frac(a[0], b[0], { type: 'quofrac' })]);
  else if (s === 's24' || s === 's27') {
    const n = b[1] ? b[2] : 1, d = b[1] || b[0], N = top(a) * n, E = a[2] * d;
    rows.push([lit(a), '÷', lit(b)], ['=', lit(a), '×', frac(n, d, { type: 'flip' })]);
    rows.push(['=', N % E === 0 ? num(N / E, { type: 'fmul' }) : frac(N, E, { type: 'fmul' })]);
  } else if (s === 's22') {
    const k = p.da + p.db, val = a * b;
    rows.push([`${a} × ${b} =`, num(val, { type: 'times', hint: '소수점이 없는 곱셈부터 다시 계산해 봐요.' })]);
    rows.push([`${p.text} =`, num(dec(val, k), (x) => ({ type: 'point', hint: `곱하는 두 수의 소수점 아래 자리 수를 더하면 ${k}자리예요.` }), { dec: true })]);
  } else {
    const k = 10 ** (p.da - p.db), x = box(dec(a, Math.max(0, p.da - p.db)) * (p.da < p.db ? 10 : 1), { dec: true }), y = box(b, { dec: true, like: (v) => Math.round(v[x.i] * (b / 10 ** p.db) / (a / 10 ** p.da) * 1e6) / 1e6 });
    group(0, ([m, n]) => {
      const X = a / 10 ** p.da, Y = b / 10 ** p.db;
      if (n && Math.abs(m * Y - n * X) < 1e-7 && Number.isInteger(n)) return null;
      return n && Math.abs(m * Y - n * X) < 1e-7 ? { bad: [1], type: 'shift', hint: '나누는 수가 자연수가 되도록 소수점을 옮겨요.' } : { bad: n === b ? [0] : [0, 1], type: 'shift' };
    }, ([m, n]) => `${m} ÷ ${n}`);
    const q = p.da < p.db ? (a * 10) / b : a / b;
    rows.push([p.text], ['=', x, '÷', y], ['=', num(p.da < p.db ? q : dec(q, p.da - p.db), (v) => ({ type: [10, 0.1, 100, 0.01].some((t) => Math.abs(v * t - q / k) < 1e-9) && p.da > p.db ? 'point' : 'quo' }), { dec: true })]);
  }
  groups.at(-1).f.forEach((i) => { fields[i].fin = true; });
  return { type: 'form', rows, fields, groups, order, full, steps: groups.length > 1, point: fields.some((x) => x.dec), text: p.text };
}
export function checkForm(m, vals) {
  const quick = m.steps && m.fields.every((x, i) => x.fin || vals[i] === '') && m.fields.some((x, i) => x.fin && vals[i] !== '');
  const wrong = []; let why = null;
  for (const g of quick ? m.groups.slice(-1) : m.groups) {
    const blank = g.f.filter((i) => vals[i] === ''), r = g.test(g.f.map((i) => (vals[i] === '' ? NaN : Number(vals[i]))));
    if (!r && !blank.length) continue;
    wrong.push(...(blank.length ? blank : r.bad.map((k) => g.f[k]))); why ||= blank.length ? { ...r, hint: '빈칸을 모두 채워 봐요.' } : r;
  }
  if (!wrong.length) return { good: true, wrong, quick };
  return { good: false, wrong, first: m.order.find((i) => wrong.includes(i)), quick, type: why.type, hint: quick ? '빨간 칸을 고쳐요. 어려우면 칸에 차례로 풀어 봐요.' : why.hint };
}
export const givenForm = (m, vals) => { const g = m.groups.at(-1), v = g.f.map((i) => vals[i]); return v.every((x) => x === '') ? '빈칸' : g.show(v.map((x) => x || '□')); };
