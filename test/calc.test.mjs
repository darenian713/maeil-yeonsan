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
      const at = m.cells.map((c) => `${c.r},${c.c}`); assert.equal(new Set(at).size, at.length, JSON.stringify(p));
      assert.ok(m.cells.every((c) => c.c >= 0 && c.c < m.W && c.r < m.H));
      assert.equal(new Set(m.order).size, m.order.length);
      assert.ok(m.cells.every((c, i) => !c.in || m.order.includes(i) || c.v === ''));
      const { a, b, op } = p;
      if (op === '÷') {
        assert.equal(num(m, v, 0), Math.floor(a / b)); assert.equal(num(m, v, m.H - 1), a % b);
        for (let r = 2, cur = null; r < m.H; r += 2) { assert.equal(num(m, v, r) % b, 0); if (cur != null) assert.ok(cur >= num(m, v, r)); cur = num(m, v, r + 1); }
      } else assert.equal(num(m, v, m.H - 1), { '+': a + b, '-': a - b, '×': a * b }[op]);
      assert.ok(given(m, v).startsWith(answerOf(p).split(' ')[0]));
    }
  }
});
test('어느 칸이든 하나를 틀리면 틀린 칸으로 잡고 힌트를 준다', () => {
  for (const s of ready) { const rng = rngOf(`w${s}`); for (let k = 0; k < 60; k++) { const m = buildModel(makeProblem(s, rng)); if (m.type === 'answer') { assert.ok(!check(m, '99999').good); continue; }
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
    const m = buildModel(makeProblem(s, rng)); if (m.type === 'answer') continue;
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
