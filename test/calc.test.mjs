import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../js/stages.js';
import { rngOf, makeProblem, buildModel, solved, check, answerOf, emptyVals, given, MISTAKES } from '../js/calc.js';
import { makeDay, summary, byType, advise, countOf } from '../js/practice.js';
const ready = STAGES.filter((s) => s.ready).map((s) => s.id);
const num = (m, vals, r, fixed = false) => Number(m.cells.map((c, i) => [c, c.in ? vals[i] : c.v]).filter(([c]) => c.r === r && (fixed ? !c.in : c.in)).sort((a, b) => a[0].c - b[0].c).map((x) => x[1]).join('') || 0);

test('모든 단계: 만든 풀이가 실제 계산과 맞고, 정답은 통과하고, 칸이 겹치지 않는다', () => {
  for (const s of ready) {
    const rng = rngOf(s);
    for (let k = 0; k < 1500; k++) {
      const p = makeProblem(s, rng), m = buildModel(p), v = solved(m);
      assert.ok(check(m, v).good, `${s} ${JSON.stringify(p)}`);
      if (m.type === 'answer') {
        if (s === 's16') assert.equal(String(eval(p.text.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/'))), p.ans, p.text); // eslint-disable-line no-eval
        assert.match(m.ans, /^\d+$/, p.text); continue;
      }
      if (m.type === 'form' || p.dp) { // 답을 식의 실제 값과 견준다
        const val = (t) => t.split(' ').reduce((x, y) => x + (y.includes('/') ? y.split('/')[0] / y.split('/')[1] : Number(y)), 0);
        const run = /^([\d.\/ ]+) ([+−×÷]) ([\d.\/ ]+)$/.exec(p.text), ans = answerOf(p);
        if (run) { const [x, y] = [val(run[1]), val(run[3])]; assert.ok(Math.abs(val(ans) - { '+': x + y, '−': x - y, '×': x * y, '÷': x / y }[run[2]]) < 1e-9 && val(ans) > 0, `${p.text} = ${ans}`); } else for (const t of ans.split(', ')) assert.ok(p.text.split(/, | /).some((u) => u.includes('/') && Math.abs(val(u) - val(t)) < 1e-9), `${p.text} ${ans}`);
        assert.equal(given(m, v), ans); assert.ok(!/NaN|undefined/.test(p.text + ans)); assert.ok(p.text.length < 24);
        if (m.type === 'form') { assert.ok(v.every((x) => x.length <= 5)); assert.equal(m.groups.flatMap((g) => g.f).length, m.fields.length); continue; }
      }
      const at = m.cells.map((c) => `${c.r},${c.c}`); assert.equal(new Set(at).size, at.length, JSON.stringify(p));
      assert.ok(m.cells.every((c) => c.c >= 0 && c.c < m.W && c.r < m.H));
      assert.equal(new Set(m.order).size, m.order.length);
      assert.ok(m.cells.every((c, i) => !c.in || m.order.includes(i) || c.v === ''));
      const { a, b, op } = p;
      if (op === '÷') {
        if (p.dp) assert.equal(a % b, 0);
        assert.equal(num(m, v, 0), Math.floor(a / b)); assert.equal(num(m, v, m.H - 1), a % b);
        for (let r = 2, cur = null; r < m.H; r += 2) { assert.equal(num(m, v, r) % b, 0); if (cur != null) assert.ok(cur >= num(m, v, r)); cur = num(m, v, r + 1); }
      } else assert.equal(num(m, v, m.H - 1), { '+': a + b, '-': a - b, '×': a * b }[op]);
      assert.ok(given(m, v).startsWith(answerOf(p).split(' ')[0]));
    }
  }
});
test('어느 칸이든 하나를 틀리면 틀린 칸으로 잡고 힌트를 준다', () => {
  for (const s of ready) { const rng = rngOf(`w${s}`); for (let k = 0; k < 60; k++) { const m = buildModel(makeProblem(s, rng)); if (m.type === 'answer') { assert.ok(!check(m, '99999').good); continue; }
    if (m.type === 'form') { assert.equal(check(m, emptyVals(m)).good, false); m.fields.forEach((c, i) => { for (const x of [String(Number(c.v) + 1), '', '0']) { const v = [...solved(m)]; v[i] = x; const r = check(m, v); if (x === '' && r.quick) { assert.ok(r.good); continue; } assert.ok(!r.good && r.wrong.length && MISTAKES[r.type] && r.hint && r.wrong.includes(r.first), `${s} ${m.text} ${v}`); } }); continue; }
    m.cells.forEach((c, i) => { if (!c.in) return; const v = [...solved(m)]; v[i] = String((Number(c.v || 0) + 3) % 10); const r = check(m, v); assert.deepEqual([r.good, r.wrong], [false, [i]]); assert.ok(MISTAKES[r.type] && r.hint); }); } }
});
const type = (p, edit) => { const m = buildModel(p), v = [...solved(m)]; edit(m, v); return check(m, v).type; };
const put = (r, c, x) => (m, v) => { v[m.cells.findIndex((k) => k.in && k.r === r && k.c === c)] = x; };
test('실수 유형', () => {
  assert.equal(type({ s: 's1', op: '+', a: 368, b: 275 }, put(2, 2, '3')), 'carry');
  assert.equal(type({ s: 's2', op: '-', a: 503, b: 187 }, put(2, 3, '4')), 'borrow');
  assert.equal(type({ s: 's4', op: '×', a: 46, b: 7 }, put(2, 1, '8')), 'carry');
  assert.equal(type({ s: 's4', op: '×', a: 46, b: 7 }, put(2, 2, '9')), 'times');
  assert.equal(type({ s: 's8', op: '÷', a: 347, b: 5 }, put(0, 2, '7')), 'quo');
});
test('답만 넣어도 맞으면 통과, 틀리면 차례로 풀게 한다', () => {
  const m = buildModel({ s: 's9', op: '×', a: 274, b: 38 }), v = solved(m).map((x, i) => (m.cells[i].fin ? x : ''));
  assert.ok(check(m, v).good); v[m.order.at(-3)] = '5'; assert.ok(check(m, v).quick); assert.ok(!check(m, emptyVals(m)).good);
});
test('하루 문제: 정한 수만큼, 고른 범위에서만, 골고루, 같은 날은 같은 문제', () => {
  const open = ['s4', 's5', 's10', 's11'], note = (id, s, p) => ({ id, date: id.slice(0, 10), p: { s, ...p }, fixed: '' });
  const notes = [note('2027-02-08-01', 's5', { op: '×', a: 238, b: 6 }), note('2027-02-10-01', 's5', { op: '×', a: 1, b: 1 }), note('2027-02-07-01', 's9', { op: '×', a: 274, b: 38 })];
  const o = { date: '2027-02-10', classId: '4-1', no: 3, open, notes, count: 10 }, d = makeDay(o), tally = (x) => x.items.reduce((t, i) => ({ ...t, [i.p.s]: (t[i.p.s] || 0) + 1 }), {});
  assert.deepEqual(d, makeDay(o)); assert.notDeepEqual(d.items, makeDay({ ...o, classId: '4-2' }).items); assert.notDeepEqual(d.items, makeDay({ ...o, no: 4 }).items);
  assert.deepEqual(d.items.filter((x) => x.role === 'review').map((x) => x.from), ['2027-02-08-01']); // 오늘 틀린 것과 범위 밖은 빼고
  for (const count of [3, 5, 10, 15, 30]) for (let no = 1; no < 30; no++) {
    const x = makeDay({ ...o, no, count, notes: [] }), t = tally(x);
    assert.equal(x.items.length, count); assert.ok(Object.keys(t).every((s) => open.includes(s)));
    if (count >= 5) assert.ok(open.every((s) => Math.abs((t[s] || 0) - count / 4) < 1));
    const f = makeDay({ ...o, no, count, more: ['s11', 's9'] }), n = f.items.filter((i) => i.role === 'focus');
    assert.equal(f.items.length, count); assert.equal(n.length, Math.max(1, Math.round(count * 0.3))); assert.ok(n.every((i) => i.p.s === 's11'));
  }
  assert.deepEqual([countOf('auto'), countOf(undefined), countOf(1), countOf(99), countOf('15')], [10, 10, 3, 30, 15]);
  d.items.forEach((x) => { x.st = 'ok'; }); assert.ok(summary(d).done);
});
test('틀린 문제가 몰린 계산을 찾고, 잘하게 되면 그만 넣으라고 알려 준다', () => {
  const it = (s, st, m = []) => ({ p: { s }, st, m }), t = byType([it('s4', 'fixed', ['carry', 'carry', 'times']), it('s4', 'fail', ['carry']), it('s4', 'ok'), it('s5', 'ok'), it('s5', '')]);
  assert.deepEqual(t, { s4: [3, 1, { carry: 2, times: 1 }], s5: [1, 1, {}] });
  const open = ['s4', 's5', 's6'], D = (n, x) => ({ date: `2027-02-${n}`, t: x }), weak = (days, over) => advise(days, open, over).weak.map((x) => x.s);
  assert.deepEqual(weak([D('10', t)]), []); // 세 문제로는 아직 모른다
  assert.deepEqual(advise([D('10', t), D('11', { s4: [2, 0, {}] })], open).weak, [{ s: 's4', n: 5, ok: 1, slip: 'carry', more: false }]);
  assert.deepEqual(weak([D('10', { s4: [3, 0, {}] })]), ['s4']); assert.deepEqual(weak([D('10', { s4: [5, 3, {}], s9: [5, 0, {}] })]), []); // 60%와 범위 밖
  const better = [D('08', { s4: [8, 1, {}] }), D('10', { s4: [5, 5, {}] }), D('11', { s4: [5, 4, {}] })];
  assert.deepEqual(weak(better), []); assert.deepEqual(advise(better, open, { s4: 'more' }).good.map((x) => x.s), ['s4']); assert.deepEqual(advise(better, open).good, []);
});

test('칸 이동: 순서대로 쓰면 풀이 순서, 왼쪽부터 쓰면 오른쪽으로', async () => {
  const { nextCell } = await import('../js/calc.js');
  for (const s of ready) { const rng = rngOf(`n${s}`); for (let k = 0; k < 200; k++) {
    const m = buildModel(makeProblem(s, rng)); if (m.type !== 'grid') continue;
    // 일의 자리부터: 순서를 그대로 따라간다 (모든 칸에 숫자를 넣는다고 보고)
    let v = emptyVals(m), at = { sel: m.order[0], ltr: false }; const path = [];
    for (let n = 0; n < m.order.length; n++) { path.push(at.sel); v[at.sel] = '1'; at = nextCell(m, v, at.sel, at); }
    assert.deepEqual(path, m.order, s);
    if (m.div) continue;
    // 줄마다 왼쪽 끝부터: 그 줄을 오른쪽으로 다 쓰고, 다음 줄의 일의 자리로 간다
    for (const r of new Set(m.order.map((i) => m.cells[i].r))) {
      const row = m.order.filter((i) => m.cells[i].r === r).sort((a, b) => m.cells[a].c - m.cells[b].c);
      for (const skip of row.length > 2 ? [0, 1] : [0]) {
        v = emptyVals(m); at = { sel: row[skip], ltr: false }; const go = [];
        for (let n = skip; n < row.length; n++) { go.push(at.sel); v[at.sel] = '1'; at = nextCell(m, v, at.sel, at); }
        assert.deepEqual(go, row.slice(skip), s);
        const below = m.order.find((i) => m.cells[i].r === r + 1); if (below != null) assert.equal(at.sel, below); else assert.equal(at.sel, row.at(-1));
      }
    }
  } }
});

test('분수와 소수: 크기가 같은 답은 맞게, 실수는 까닭에 맞게', () => {
  const F = (a, op, b, s) => ({ s, op, a, b, text: 'x' }), run = (p, ...v) => { const r = check(buildModel(p), v.map(String)); return r.good ? 'ok' : r.type; };
  const p12 = F([0, 5, 7], '+', [0, 4, 7], 's12'); // 9/7 = 1 2/7
  assert.equal(run(p12, 9, 7, 1, 2, 7), 'ok'); assert.equal(run(p12, 9, 14, 1, 2, 7), 'den'); assert.equal(run(p12, 8, 7, 1, 2, 7), 'top'); assert.equal(run(p12, 9, 7, 2, 2, 7), 'mixed');
  assert.equal(run(p12, '', '', 1, 2, 7), 'ok');
  const p13 = F([3, 1, 5], '-', [1, 3, 5], 's13'); // 1 3/5
  assert.equal(run(p13, 1, 3, 5), 'ok'); assert.equal(run(p13, 1, 6, 10), 'ok'); assert.equal(run(p13, 0, 8, 5), 'mixed'); assert.equal(run(p13, 2, 3, 5), 'borrow');
  const p20 = F([0, 1, 4], '+', [0, 1, 6], 's20'); // 5/12
  assert.equal(run(p20, 3, 12, 2, 12, 5, 12), 'ok'); assert.equal(run(p20, 6, 24, 4, 24, 10, 24), 'ok'); assert.equal(run(p20, 1, 4, 1, 6, 5, 12), 'common'); assert.equal(run(p20, 3, 12, 2, 12, 2, 10), 'den');
  const cut = { s: 's19', op: '약', a: [0, 18, 24], text: '' }; assert.equal(run(cut, 3, 4), 'ok'); assert.equal(run(cut, 9, 12), 'reduce');
  const both = { s: 's19', op: '통', a: [0, 3, 4], b: [0, 5, 6], text: '' }; assert.equal(run(both, 9, 12, 10, 12), 'ok'); assert.equal(run(both, 18, 24, 20, 24), 'ok'); assert.equal(run(both, 9, 12, 5, 6), 'common');
  const div = F([0, 3, 4], '÷', [0, 2, 5], 's27'); assert.equal(run(div, 5, 2, 15, 8), 'ok'); assert.equal(run(div, 2, 5, 6, 20), 'flip');
  const mul = { s: 's22', op: '×', a: 14, b: 6, da: 1, db: 1, text: '1.4 × 0.6' }; assert.equal(run(mul, 84, '0.84'), 'ok'); assert.equal(run(mul, 84, '8.4'), 'point'); assert.equal(run(mul, 74, '0.84'), 'times');
  const sh = { s: 's28', op: '÷', a: 156, b: 12, da: 2, db: 1, text: '1.56 ÷ 1.2' }; assert.equal(run(sh, '15.6', 12, '1.3'), 'ok'); assert.equal(run(sh, 156, 120, '1.3'), 'ok'); assert.equal(run(sh, 156, 12, '1.3'), 'shift'); assert.equal(run(sh, '15.6', 12, 13), 'point');
  assert.equal(answerOf({ s: 's26', op: '÷', a: 300, b: 4, dp: 2, text: '3 ÷ 4' }), '0.75'); assert.equal(answerOf({ s: 's15', op: '-', a: 520, b: 146, dp: 2, text: '' }), '3.74');
});

test('분수 칸: 분모부터 쓰고, 다 쓰면 넘어간다', () => {
  const M = (p) => buildModel({ text: 'x', ...p });
  // 그대로 쓰면 '다음'을 누르지 않아도 순서대로 끝까지 간다 (소수점 칸은 빼고)
  for (const s of ['s12', 's13', 's19', 's20', 's21', 's23', 's24', 's27']) { const rng = rngOf(`f${s}`); for (let k = 0; k < 300; k++) {
    const m = buildModel(makeProblem(s, rng)), v = emptyVals(m); assert.deepEqual([...m.order].sort((a, b) => a - b), m.fields.map((_, i) => i));
    for (const i of m.order) { const t = m.fields[i].v; for (let n = 1; n <= t.length; n++) { v[i] = t.slice(0, n); assert.equal(m.full(i, v), n === t.length, `${s} ${m.text} ${i} ${v}`); } }
    for (let i = 0; i < m.fields.length; i++) if (m.fields[i].den) assert.ok(m.order.indexOf(i) < m.order.indexOf(i - 1));
  } }
  const m = M({ s: 's12', op: '+', a: [0, 1, 7], b: [0, 3, 7] }); assert.equal(m.full(1, ['', '1']), false); assert.equal(m.full(1, ['', '7']), true); // 14를 쓰려는 학생은 기다려 준다
  const c = M({ s: 's19', op: '통', a: [0, 1, 4], b: [0, 3, 8] }); // 8도 32도 쓸 수 있다
  assert.deepEqual(['8', '3', '32'].map((x) => c.full(1, ['', x, '', ''])), [true, false, true]); assert.deepEqual(['2', '8'].map((x) => c.full(0, [x, '8', '', ''])), [true, true]); assert.equal(c.full(2, ['8', '32', '1', '32']), false); assert.equal(c.full(2, ['8', '32', '12', '32']), true);
});

test('오답 노트에서 다시 풀기: 못 푼 문제만, 같은 계산으로, 열 개까지', async () => {
  const { makeRetry } = await import('../js/practice.js');
  const notes = Array.from({ length: 13 }, (_, i) => ({ id: `2027-02-10-${31 + i}`, date: '2027-02-10', p: { s: i % 2 ? 's27' : 's6', op: '×', a: 1, b: 1 }, fixed: i === 1 ? '2027-02-10' : '' })), d = makeRetry({ date: '2027-02-10', notes, salt: '|a' });
  assert.equal(d.items.length, 10); assert.deepEqual(d.items.slice(0, 2).map((x) => [x.from, x.p.s, x.role]), [['2027-02-10-31', 's6', 'review'], ['2027-02-10-33', 's6', 'review']]);
});

test('정답 풀이: 모든 칸이 순서대로 한 번씩 나오고, 말 속의 계산이 맞다', async () => {
  const { stepsOf, reduce } = await import('../js/steps.js');
  assert.deepEqual(reduce('24 − 3 × (2 + 4)'), ['24 − 3 × 6', '24 − 18', '6']);
  const ops = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
  for (const s of ready) { const rng = rngOf(`st${s}`); for (let k = 0; k < 400; k++) {
    const p = makeProblem(s, rng), m = buildModel(p), st = stepsOf(m, p), v = solved(m), cells = st.flatMap((x) => x.cells);
    assert.deepEqual([...cells].sort((a, b) => a - b), m.type === 'answer' ? [0] : v.map((x, i) => (x === '' ? -1 : i)).filter((i) => i >= 0), `${s} ${JSON.stringify(p)}`);
    for (const x of st) {
      assert.ok(x.say && !/undefined|NaN|null|Infinity/.test(x.say + (x.line || '')), `${s} ${x.say}`);
for (const eq of `${x.say}, ${x.more || ''}`.replaceAll('올라온 ', '').matchAll(/(?<![\d./])(\d[\d.]*(?: [+−×÷] \d[\d.]*)+) = (\d[\d.]*)(?!\/)/g)) { const t = eq[1].split(' ').map((c) => (/\d/.test(c) ? Number(c) : c)); let r = t[0]; for (let i = 1; i < t.length; i += 2) r = ops[t[i]](r, t[i + 1]); assert.ok(Math.abs(r - Number(eq[2].replace(/\.$/, ''))) < 1e-9, x.say); }
    }
    if (p.op === '=') assert.equal(reduce(p.text).at(-1), p.ans);
  } }
});

test('정답 풀이의 표시: 받아내림은 빗금과 작은 수, 받아올림은 다음 숫자 위', async () => {
  const { stepsOf } = await import('../js/steps.js'), of = (p) => stepsOf(buildModel(p), p), show = (l = []) => l.map((x) => `${x.r},${x.c}:${x.slash ? '/' : ''}${x.t}`);
  let st = of({ s: 's14', op: '-', a: 53, b: 6, dp: 1, text: '5.3 − 0.6' }); // 5에 빗금을 긋고 4, 3 위에 10
  assert.deepEqual(st.map((x) => show(x.before)), [['0,1:/4', '0,2:10'], []]); assert.match(st[0].say, /일의 자리에서 1을 받아내리면 13 − 6 = 7/); assert.match(st[1].say, /남은 4 − 0 = 4/);
  st = of({ s: 's2', op: '-', a: 503, b: 187 }); assert.deepEqual(show(st[0].before), ['0,1:/4', '0,2:/9', '0,3:10']); assert.deepEqual(st.slice(1).map((x) => show(x.before)), [[], []]);
  st = of({ s: 's2', op: '-', a: 930, b: 776 }); assert.deepEqual(st.map((x) => show(x.before)), [['0,2:/2', '0,3:10'], ['0,1:/8', '0,2:/12'], []]);
  st = of({ s: 's1', op: '+', a: 368, b: 275 }); assert.deepEqual(st.flatMap((x) => Object.values(x.after || {}).flatMap(show)), ['0,2:1', '0,1:1']);
  st = of({ s: 's9', op: '×', a: 196, b: 79 }); assert.deepEqual(st.map((x) => Object.values(x.after).flatMap(show)), [['0,3:5', '0,2:8'], ['0,3:4', '0,2:6'], ['2,1:1']]);
  st = of({ s: 's8', op: '÷', a: 416, b: 9 }); assert.deepEqual(st.map((x) => show(x.before)).filter((x) => x.length), [['1,1:/3', '1,2:10']]);
  for (let k = 0, rng = rngOf('mk'); k < 3000; k++) { const p = makeProblem(['r1', 's2', 's14', 's15', 's8', 's11', 's26'][k % 7], rng); for (const x of stepsOf(buildModel(p), p)) for (const z of [...(x.before || []), ...Object.values(x.after || {}).flat()]) assert.ok(/^\d+$/.test(z.t) && z.c >= 0 && z.r >= 0, JSON.stringify([p, z])); }
});

test('보충 추천: 80%보다 낮은 계산을 낮은 것부터, 다 잘하면 빈 목록, 자료가 적으면 null', async () => {
  const { remedy } = await import('../js/practice.js'), R = (n, ok, m = {}) => ({ n, ok, m });
  assert.equal(remedy({}), null); assert.equal(remedy({ s9: R(2, 0) }), null); assert.deepEqual(remedy({ s9: R(5, 4), s10: R(9, 9) }), []);
  const r = remedy({ s9: R(5, 3, { carry: 2, times: 1 }), s10: R(9, 9), s11: R(8, 6), s12: R(16, 16), s6: R(4, 1, { times: 3 }), s14: R(9, 6) });
  assert.deepEqual(r.map((x) => x.s), ['s6', 's9', 's14']); assert.deepEqual(r.map((x) => x.first), ['r2', 's6', 'r1']); assert.deepEqual(r.map((x) => x.few), [true, true, false]);
  assert.match(r[1].how, /받아올린 수/); assert.equal(remedy({ s11: R(4, 3, { quo: 1 }), s10: R(9, 9) })[0].first, null); // 앞 계산을 잘하면 돌아가지 않는다
  for (const k of Object.keys(MISTAKES)) assert.ok(remedy({ s9: R(3, 0, { [k]: 1 }) })[0].how, k);
});

test('단원평가 점수: 더 쓸 숫자가 없을 때만 다음 학생으로 넘어간다', async () => {
  const { full } = await import('../js/card.js'), on = (max, list) => list.filter((t) => full(t, max));
  assert.deepEqual(on(100, ['', '0', '7', '10', '11', '75', '100', '101', '75.', '75.5', 'a']), ['0', '11', '75', '100', '75.5']);
  assert.deepEqual(on(20, ['1', '2', '3', '20', '21']), ['3', '20']);
});

test('영문 글쇠를 한글로: 받침과 다음 글자, 겹모음, 겹받침, 된소리', async () => {
  const { gather, jamoOf } = await import('../js/hangul.js'), ko = (t) => t.split(' ').map((w) => gather([...w].map((c) => jamoOf(c, c !== c.toLowerCase()))).map((x) => x.ch).join('')).join(' ');
  for (const [en, han] of [['rhqtpa', '곱셈'], ['tkrkrgud', '사각형'], ['thtndml ejttparhk Qoftpa', '소수의 덧셈과 뺄셈'], ['RjRdmstjsrmfovm', '꺾은선그래프'], ['ekfrdl djqtek dksgdk', '닭이 없다 않아'], ['dhkdnjdmldhl', '와워의외'], ['zz', 'ㅋㅋ'], ['sprktk', '넥ㅏ사'.replace('넥ㅏ', '네가')], ['djqtdj', '없어'], ['RjwuTek', '꺼졌다']]) assert.equal(ko(en), han);
});
