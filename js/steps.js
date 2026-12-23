// 정답 풀이를 한 줄씩: 어떤 칸을 어떤 말과 함께 보여 줄지 (화면과 무관한 순수 함수)
import { gcd } from './frac.js';
const has = (n) => '013678'.includes(String(n).slice(-1)); // 받침 소리로 끝나는 수
const J = (n, a, b) => `${n}${has(n) ? a : b}`, eul = (n) => J(n, '을', '를'), iga = (n) => J(n, '이', '가');
const ro = (n) => `${n}${'036'.includes(String(n).slice(-1)) ? '으로' : '로'}`;
const place = (k, dp = 0) => (k < dp ? `소수 ${['첫째', '둘째'][dp - 1 - k]} 자리` : `${['일', '십', '백', '천', '만'][k - dp]}의 자리`);

/** 자연수의 혼합 계산을 한 단계씩: ['24 − 3 × 6', '24 − 18', '6'] */
export function reduce(text) {
  const out = [], calc = { '×': (a, b) => a * b, '÷': (a, b) => a / b, '+': (a, b) => a + b, '−': (a, b) => a - b };
  let t = text;
  for (let i = 0; i < 9 && /[×÷+−]/.test(t); i++) {
    const once = (s) => { const m = /(\d+) ([×÷]) (\d+)/.exec(s) || /(\d+) ([+−]) (\d+)/.exec(s); return s.replace(m[0], String(calc[m[2]](Number(m[1]), Number(m[3])))); };
    t = t.includes('(') ? t.replace(/\(([^)]+)\)/, (_, x) => { const y = once(x); return /[×÷+−]/.test(y) ? `(${y})` : y; }) : once(t);
    out.push(t);
  }
  return out;
}
const divs = (n) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);

/** [{ cells: [보여 줄 칸 번호], say: 말, more: 작은 설명, before: 쓰기 전 표시, after: {칸: 쓴 뒤 표시}, clear: 앞 표시 지우기, line: 답 문제에서 식 아래에 쓸 줄 }] */
export function stepsOf(m, p) {
  if (m.type === 'answer') {
    if (p.op === '=') return reduce(p.text).map((t, i, all) => ({ cells: i === all.length - 1 ? [0] : [], line: i === all.length - 1 ? '' : `= ${t}`, say: i ? '남은 식을 순서대로 계산해요.' : p.text.includes('(') ? '괄호 안을 먼저 계산해요.' : '곱셈과 나눗셈을 먼저 계산해요.' }));
    if (p.op === 'g' || p.op === 'l') {
      const [a, b] = p.text.match(/\d+/g).map(Number), g = p.op === 'g', many = (n) => (g ? divs(n) : Array.from({ length: Number(p.ans) / n > 9 ? 7 : Number(p.ans) / n }, (_, i) => n * (i + 1))).join(', ');
      return [a, b].map((n) => ({ cells: [], line: `${n}의 ${g ? '약수' : '배수'}: ${!g && Number(p.ans) / n > 9 ? `${many(n)}, …, ${p.ans}` : many(n)}`, say: `${n}의 ${g ? '약수를 모두 찾아요.' : '배수를 차례로 써요.'}` }))
        .concat({ cells: [0], say: g ? `두 수의 약수에 모두 있는 수 가운데 가장 큰 수는 ${p.ans}예요.`.replace(/(\d)예요/, (_, d) => `${d}${has(d) ? '이에요' : '예요'}`) : `처음으로 같아지는 수는 ${p.ans}${has(p.ans) ? '이에요' : '예요'}.` });
    }
    return [{ cells: [0], say: p.op === '÷' ? `${p.b} × ${m.ans} = ${p.a}, 그래서 ${p.a} ÷ ${p.b} = ${m.ans}` : `${p.a} × ${p.b} = ${m.ans}` }];
  }
  if (m.type === 'form') {
    return m.rows.map((r, k) => ({ cells: m.order.filter((i) => r.some((t) => t && typeof t === 'object' && ('i' in t ? t.i === i : [t.w, t.n, t.d].some((x) => x?.i === i)))), row: k })).filter((x) => x.cells.length).map((x, k) => ({ cells: x.cells, say: formSay(m, p)[k] }));
  }
  const cell = (i) => m.cells[i], fill = m.order.filter((i) => cell(i).v !== ''), { a, b, op, dp = 0 } = p, right = m.W - 1;
  if (op === '-') {
    const bor = borrower(m.order.map((i) => cell(i).x.x), 0, right);
    return fill.map((i, k) => { const { x, y } = cell(i).x, { before, now, from } = bor(k, y), at = place(k, dp);
      if (from) return { cells: [i], before, say: `${at}: ${now - 10}에서 ${eul(y)} 뺄 수 없어요. ${place(from, dp)}에서 1을 받아내리면 ${now} − ${y} = ${now - y}` };
      return { cells: [i], say: `${at}: ${now === x ? '' : now === 9 && x === 0 ? '받아내리고 남은 ' : `${x}에서 1을 받아내리고 남은 `}${now} − ${y} = ${now - y}` }; });
  }
  if (op === '+') {
    return fill.map((i, k) => { const { x, y, ci } = cell(i).x, t = x + y + ci, next = fill[k + 1] !== undefined && cell(fill[k + 1]).x, up = t > 9 && next && (next.x || next.y || k + 1 < String(Math.max(a, b)).length);
      return { cells: [i], after: up ? { [i]: [{ r: 0, c: right - k - 1, t: '1' }] } : {}, say: !x && !y && k >= String(Math.max(a, b)).length ? `받아올린 ${eul(ci)} 써요.` : `${place(k, dp)}: ${x} + ${y}${ci ? ` + ${ci}` : ''} = ${t}${t > 9 ? `. ${eul(t % 10)} 쓰고 1을 받아올려요.` : ''}` }; });
  }
  /** 곱셈 한 칸을 쓴 뒤, 올리는 수를 다음 숫자 위에 */
  const lift = (i) => { const { ad, d, ci, top, place: r } = cell(i).x, t = ad * d + ci, k = right - r - cell(i).c; return !top && t > 9 && k + 1 < String(a).length ? { [i]: [{ r: 0, c: right - k - 1, t: String(Math.floor(t / 10)) }] } : {}; };
  if (op === '×' && String(b).length === 1) {
    return fill.map((i) => { const { ad, d, ci, top } = cell(i).x, t = ad * d + ci, end = i === fill.at(-1);
      return { cells: [i], after: lift(i), say: top ? `올라온 ${eul(ci)} 써요.` : `${place(right - cell(i).c)}: ${ad} × ${d}${ci ? ` + 올라온 ${ci}` : ''} = ${t}${t > 9 && !end ? `. ${eul(t % 10)} 쓰고 ${eul(Math.floor(t / 10))} 올려요.` : ''}` }; });
  }
  const steps = []; // 이어진 같은 줄의 칸을 한 번에
  for (const i of fill) { const c = cell(i), key = c.kind === 'quo' ? `q${c.x.cur ? 1 : 0}` : c.r, last = steps.at(-1); if (last?.key === key && key !== 'q1') last.cells.push(i); else steps.push({ key, cells: [i] }); }
  return steps.map(({ cells }) => {
    const c = cell(cells[0]), x = c.x;
    if (c.kind === 'mul') {
      const d = Number(String(b).at(-1 - x.place)), u = d * 10 ** x.place;
      const each = [...String(a)].reverse().reduce((o, ch) => { const t = Number(ch) * d + o.ci; o.say.push(`${ch} × ${d}${o.ci ? ` + ${o.ci}` : ''} = ${t}`); o.ci = Math.floor(t / 10); return o; }, { ci: 0, say: [] }).say;
      return { cells, clear: true, after: Object.assign({}, ...cells.map(lift)), say: `${x.place ? `${d}${has(d) ? '은' : '는'} ${u}이라서 한 칸 왼쪽부터 써요. ` : ''}${a} × ${u} = ${a * u}`, more: d ? each.join(', ') : '' };
    }
    if (c.kind === 'sum') {
      const after = {}; let ci = 0;
      cells.forEach((i, k) => { const col = m.cells.filter((z) => z.in && z.kind !== 'sum' && z.c === cell(i).c).reduce((t, z) => t + Number(z.v || 0), ci); ci = Math.floor(col / 10); if (ci && cells[k + 1] !== undefined) after[i] = [{ r: 2, c: cell(i).c - 1, t: String(ci) }]; });
      return { cells, clear: true, after, say: `두 줄을 더해요. ${[...String(b)].reverse().map((d, i) => a * d * 10 ** i).join(' + ')} = ${a * b}` };
    }
    if (c.kind === 'quo') return { cells, say: x.cur ? `${x.cur} 안에 ${iga(b)} ${c.v}번 들어가요. 몫에 ${eul(c.v)} 써요.` : '나눌 수 없는 자리에는 0을 써요.' };
    if (c.kind === 'prod') return { cells, say: `${b} × ${x.q} = ${b * x.q}` };
    const rem = cells.map(cell).find((k) => k.kind === 'rem'), down = cells.map(cell).filter((k) => k.kind === 'down').map((k) => k.v).join(''), up = m.cells.filter((k) => k.r === c.r - 1 && k.kind === 'prod');
    const prod = up[0].x.b * up[0].x.q, cur = rem ? rem.x.cur : prod, edge = Math.max(...up.map((k) => k.c)), before = [];
    const ds = [...String(cur)].reverse().map(Number), bor = borrower(ds, c.r - 2, edge);
    ds.forEach((_, k) => before.push(...bor(k, Number(String(prod).at(-1 - k) || 0)).before));
    return { cells, before, say: `${cur} − ${prod} = ${cur - prod}${down ? `. ${eul(down)} 내려 써요.` : cur - prod ? '. 더 나눌 수 없으니 나머지예요.' : ''}` };
  });
}
/** 뺄셈의 받아내림. ds: 일의 자리부터 숫자들, r: 그 줄, right: 일의 자리 칸. 표시 {r, c, t: 작은 수, slash: 빗금} */
function borrower(ds, r, right) {
  const d = [...ds], crossed = new Set();
  const mark = (k, slash) => { if (slash) crossed.add(k); return { r, c: right - k, t: String(crossed.has(k) ? d[k] : 10), slash: crossed.has(k) }; };
  return (k, y) => {
    if (d[k] >= y) return { before: [], now: d[k] };
    let j = k + 1; while (d[j] === 0) j += 1;
    d[j] -= 1; const before = [mark(j, true)];
    for (let i = j - 1; i > k; i--) { d[i] = 9; before.push(mark(i, true)); }
    d[k] += 10; before.push(mark(k, false));
    return { before, now: d[k], from: j };
  };
}
const f = (n, d) => `${n}/${d}`;
function formSay(m, p) {
  const { s, op, a, b } = p, add = op === '+', sign = add ? '+' : '−', D = b && b[2], word = add ? '더해요' : '빼요';
  const L = b && a[2] ? (a[2] * D) / gcd(a[2], D) : 0, up = ([, n, d]) => n * (L / d), x = L && up(a), y = L && up(b);
  const mix = () => { const N = add ? x + y : x - y; return `가분수를 대분수로 바꿔요. ${N} 안에 ${iga(L)} ${Math.floor(N / L)}번 들어가고 ${iga(N % L)} 남아요.`; };
  const parts = () => {
    const w = add ? a[0] + b[0] : a[0] - b[0];
    if (add) return `자연수끼리 ${a[0]} + ${b[0]} = ${w}, 분수끼리 ${f(x, L)} + ${f(y, L)} = ${f(x + y, L)}.${x + y > L ? ` ${f(x + y, L)}에서 1을 자연수로 올려요.` : ''}`;
    if (x >= y) return `자연수끼리 ${a[0]} − ${b[0]} = ${w}, 분수끼리 ${f(x, L)} − ${f(y, L)} = ${f(x - y, L)}`;
    return `${x}에서 ${eul(y)} 뺄 수 없어요. ${a[0]}에서 1을 받아내려 ${f(L, L)}${has(L) ? '으로' : '로'} 바꾸면 ${a[0] - 1} ${f(x + L, L)}. 자연수끼리 ${a[0] - 1} − ${b[0]} = ${w - 1}, 분수끼리 ${f(x + L, L)} − ${f(y, L)} = ${f(x + L - y, L)}`;
  };
  const whole = ([w, n]) => w && !n, mulSay = (n1, d1, n2, d2) => `분자끼리 ${n1} × ${n2} = ${n1 * n2}, 분모끼리 ${d1} × ${d2} = ${d1 * d2}`;
  const times = ([, n, d], r) => { const k = L / d; return k === 1 ? `${f(n, d)}은 그대로`.replace(/은 그대로/, `${has(n) ? '은' : '는'} 그대로 두어요`) : `${r}에는 ${eul(k)} 곱해서 ${f(n * k, L)}${has(n * k) ? '이' : '가'} 돼요`; };
  if (s === 's12') return [`분모 ${J(L, '은', '는')} 그대로 두고 분자끼리 ${word}. ${a[1]} ${sign} ${b[1]} = ${add ? a[1] + b[1] : a[1] - b[1]}`, mix()];
  if (s === 's13') return [parts()];
  if (s === 's19' && op === '약') { const g = gcd(a[1], a[2]); return [`두 수의 최대공약수 ${ro(g)} 나누어요. ${a[1]} ÷ ${g} = ${a[1] / g}, ${a[2]} ÷ ${g} = ${a[2] / g}`]; }
  if (s === 's19') return [a, b].map(([, n, d]) => { const k = L / d; return k === 1 ? `분모가 이미 ${L}${has(L) ? '이에요' : '예요'}. 그대로 써요.` : `분모를 ${ro(L)} 만들어요. 분자와 분모에 ${eul(k)} 곱해요. ${n} × ${k} = ${n * k}, ${d} × ${k} = ${L}`; });
  if (s === 's20') return [`두 분모를 ${ro(L)} 같게 만들어요. ${times(a, '앞 분수의 분자와 분모')}. ${times(b, '뒤 분수의 분자와 분모')}.`, a[0] || b[0] ? parts() : `분모는 그대로 두고 분자끼리 ${word}. ${x} ${sign} ${y} = ${add ? x + y : x - y}`, mix()];
  if (s === 's21') { const N = a[0] * a[2] + a[1], last = whole(b) ? `자연수는 분자에만 곱해요. ${N} × ${b[0]} = ${N * b[0]}` : mulSay(N, a[2], b[1], b[2]); return a[0] ? [`대분수를 가분수로 바꿔요. ${a[0]} × ${a[2]} + ${a[1]} = ${N}`, last] : [last]; }
  if (s === 's23') return [`나누어지는 수 ${J(a[0], '은', '는')} 분자, 나누는 수 ${J(b[0], '은', '는')} 분모가 돼요.`];
  if (s === 's24' || s === 's27') {
    const n = whole(b) ? 1 : b[2], d = whole(b) ? b[0] : b[1], N = whole(a) ? a[0] : a[1], E = whole(a) ? 1 : a[2];
    return [`${whole(b) ? `나누는 수 ${J(b[0], '은', '는')} ${f(b[0], 1)}${has(b[0]) ? '이에요' : '예요'}. ` : '나누는 수의 '}분자와 분모를 바꾼 ${f(n, d)}${has(n) ? '을' : '를'} 곱해요.`, `${whole(a) ? `자연수는 분자에만 곱해요. ${N} × ${n} = ${N * n}` : mulSay(N, E, n, d)}${(N * n) % (E * d) ? '' : `. ${N * n} ÷ ${E * d} = ${(N * n) / (E * d)}`}`];
  }
  if (s === 's22') return [`소수점이 없다고 생각하고 곱해요. ${a} × ${b} = ${a * b}`, `${p.db ? '소수 한 자리 수끼리 곱했으니' : '소수 한 자리 수에 자연수를 곱했으니'} 소수점 아래가 ${p.da + p.db}자리가 되게 소수점을 찍어요.`];
  return ['나누는 수가 자연수가 되게 두 수의 소수점을 오른쪽으로 한 자리씩 옮겨요.', `${m.fields[0].v} ÷ ${m.fields[1].v} = ${m.fields[2].v}`];
}
