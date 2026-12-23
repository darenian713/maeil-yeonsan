import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoster } from '../js/roster.js';
const P = (t, k) => { const r = parseRoster(t, k); return [r.list.map((x) => [x.no, x.name, ...(x.pin ? [x.pin] : [])]), r.skipped, r.errors.length]; };
test('명단 읽기', () => {
  assert.deepEqual(P('번호\t이름\n1\t김하늘\r\n2\t이도윤\n\n'), [[[1, '김하늘'], [2, '이도윤']], [], 0]);
  assert.deepEqual(P('김하늘\n이도윤\n남궁 별', [1]), [[[2, '이도윤'], [3, '남궁 별']], [1], 0]);
  assert.deepEqual(P('1번 김하늘\n2. 이도윤\n3) 박서아\n5,최지호,0123\n정유나'), [[[1, '김하늘'], [2, '이도윤'], [3, '박서아'], [5, '최지호', '0123'], [6, '정유나']], [], 0]);
  assert.equal(P('1 가\n1 나')[2], 1); assert.equal(P('100 가')[2], 1); assert.equal(P('12')[2], 1);
});
