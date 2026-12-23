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

/** [{ cells: [보여 줄 칸 번호], say: 말, line: 답 문제에서 식 아래에 쓸 줄 }] */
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
  const cell = (i) => m.cells[i], fill = m.order.filter((i) => cell(i).v !== ''), { a, b, op, dp = 0 } = p;
  if (op === '+' || op === '-') {
    return fill.map((i) => { const { x, y, ci } = cell(i).x, k = m.W - 1 - cell(i).c, at = place(k, dp);
      if (op === '+') { const s = x + y + ci; return { cells: [i], say: !x && !y ? `받아올린 ${eul(ci)} 써요.` : `${at}: ${x} + ${y}${ci ? ` + ${ci}` : ''} = ${s}${s > 9 ? `. ${eul(s % 10)} 쓰고 1을 받아올려요.` : ''}` }; }
      return { cells: [i], say: x - ci < y ? `${at}: 10을 받아내려요. ${x + 10 - ci} − ${y} = ${x + 10 - ci - y}` : `${at}: ${ci ? `받아내려 주고 남은 ${x - ci}` : x} − ${y} = ${x - ci - y}` }; });
  }
  if (op === '×' && String(b).length === 1) {
    return fill.map((i) => { const { ad, d, ci, top } = cell(i).x, t = ad * d + ci, end = i === fill.at(-1);
      return { cells: [i], say: top ? `올라온 ${eul(ci)} 써요.` : `${ad} × ${d}${ci ? ` + ${ci}` : ''} = ${t}${t > 9 && !end ? `. ${eul(t % 10)} 쓰고 ${eul(Math.floor(t / 10))} 올려요.` : ''}` }; });
  }
  const steps = []; // 이어진 같은 줄의 칸을 한 번에
  for (const i of fill) { const c = cell(i), key = c.kind === 'quo' ? `q${c.x.cur ? 1 : 0}` : c.r, last = steps.at(-1); if (last?.key === key && key !== 'q1') last.cells.push(i); else steps.push({ key, cells: [i] }); }
  return steps.map(({ cells }) => {
    const c = cell(cells[0]), x = c.x;
    if (c.kind === 'mul') { const u = Number(String(b).at(-1 - x.place)) * 10 ** x.place; return { cells, say: `${a} × ${u} = ${a * u}` }; }
    if (c.kind === 'sum') return { cells, say: `두 줄을 더해요. ${[...String(b)].reverse().map((d, i) => a * d * 10 ** i).join(' + ')} = ${a * b}` };
    if (c.kind === 'quo') return { cells, say: x.cur ? `${x.cur} 안에 ${iga(b)} ${c.v}번 들어가요.` : '나눌 수 없는 자리에는 0을 써요.' };
    if (c.kind === 'prod') return { cells, say: `${b} × ${x.q} = ${b * x.q}` };
    const rem = cells.map(cell).find((k) => k.kind === 'rem'), down = cells.map(cell).filter((k) => k.kind === 'down').map((k) => k.v).join('');
    const { cur, prod } = rem?.x || steps.flatMap((s) => s.cells).map(cell).filter((k) => k.r === c.r - 1 && k.kind === 'prod').map((k) => ({ cur: null, prod: k.x.b * k.x.q }))[0];
    return { cells, say: `${rem ? cur : prod} − ${prod} = ${rem ? cur - prod : 0}${down ? `. ${eul(down)} 내려 써요.` : ''}` };
  });
}
function formSay(m, p) {
  const { s, op, a, b } = p, add = op === '+', D = b && b[2], word = add ? '더해요' : '빼요';
  const L = b && a[2] ? (a[2] * D) / gcd(a[2], D) : 0, top = ([w, n, d]) => (w * d + n) * (L / d);
  const mix = () => { const N = add ? top(a) + top(b) : top(a) - top(b); return `${N} 안에 ${iga(L)} ${Math.floor(N / L)}번 들어가고 ${iga(N % L)} 남아요.`; };
  const parts = () => { const x = a[1] * (L / a[2]), y = b[1] * (L / D); return add ? `자연수끼리, 분수끼리 더해요.${x + y > L ? ' 분수가 1보다 커지면 1을 자연수로 올려요.' : ''}` : x < y ? `1을 ${L}/${ro(L)} 바꾼 다음, 자연수끼리 분수끼리 빼요.` : '자연수끼리, 분수끼리 빼요.'; };
  if (s === 's12') return [`분모 ${J(L, '은', '는')} 그대로 두고 분자끼리 ${word}. ${a[1]} ${add ? '+' : '−'} ${b[1]} = ${add ? a[1] + b[1] : a[1] - b[1]}`, mix()];
  if (s === 's13') return [parts()];
  if (s === 's19' && op === '약') return [`분자와 분모를 ${ro(gcd(a[1], a[2]))} 나누어요.`];
  if (s === 's19') return [a, b].map(([, n, d]) => `분모를 ${ro(L)} 만들어요. ${n}/${d}의 분자와 분모에 ${eul(L / d)} 곱해요.`);
  if (s === 's20') return [`두 분모를 ${ro(L)} 같게 만들어요.`, a[0] || b[0] ? parts() : `분자끼리 ${word}. ${top(a)} ${add ? '+' : '−'} ${top(b)} = ${add ? top(a) + top(b) : top(a) - top(b)}`, mix()];
  const mul = b && !b[1] && op === '×' ? '자연수는 분자에만 곱해요.' : '분자는 분자끼리, 분모는 분모끼리 곱해요.';
  if (s === 's21') return a[0] ? ['대분수를 가분수로 바꿔요.', mul] : [mul];
  if (s === 's23') return ['나누는 수는 분모, 나누어지는 수는 분자가 돼요.'];
  if (s === 's24' || s === 's27') return ['나누는 수의 분자와 분모를 바꾸어 곱셈으로 고쳐요.', mul];
  if (s === 's22') return ['소수점이 없다고 생각하고 곱해요.', `소수점 아래가 ${p.da + p.db}자리가 되게 소수점을 찍어요.`];
  return ['두 수의 소수점을 오른쪽으로 한 자리씩 옮겨요.', '옮긴 수로 나누어요.'];
}
