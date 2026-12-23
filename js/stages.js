// 30단계: 아이스크림 수학 교과서(2022 개정)의 단원 순서
// [id, 학년, 연산, 이름, 문제 예, 교과서 단원, 지금 쓸 수 있는지]
const RAW = [
  ['r1', 2, 'add', '두 자리 수 덧셈·뺄셈', '47 + 38', '앞 학년 복습', 1],
  ['r2', 2, 'mul', '곱셈구구', '7 × 8', '앞 학년 복습', 1],
  ['s1', 3, 'add', '세 자리 수 덧셈', '368 + 275', '3-1 1단원', 1],
  ['s2', 3, 'add', '세 자리 수 뺄셈', '503 − 187', '3-1 1단원', 1],
  ['s3', 3, 'div', '곱셈과 나눗셈의 관계', '36 ÷ 4', '3-1 3단원', 1],
  ['s4', 3, 'mul', '(두 자리) × (한 자리)', '46 × 7', '3-1 4단원', 1],
  ['s5', 3, 'mul', '(세 자리) × (한 자리)', '238 × 6', '3-2 1단원', 1],
  ['s6', 3, 'mul', '(두 자리) × (두 자리)', '47 × 36', '3-2 1단원', 1],
  ['s7', 3, 'div', '(두 자리) ÷ (한 자리)', '85 ÷ 6', '3-2 2단원', 1],
  ['s8', 3, 'div', '(세 자리) ÷ (한 자리)', '347 ÷ 5', '3-2 2단원', 1],
  ['s9', 4, 'mul', '(세 자리) × (두 자리)', '274 × 38', '4-1 3단원', 1],
  ['s10', 4, 'div', '(두 자리) ÷ (두 자리)', '87 ÷ 24', '4-1 3단원', 1],
  ['s11', 4, 'div', '(세 자리) ÷ (두 자리)', '652 ÷ 27', '4-1 3단원', 1],
  ['s12', 4, 'fra', '분모가 같은 진분수 덧셈·뺄셈', '5/7 + 4/7', '4-2 1단원', 0],
  ['s13', 4, 'fra', '분모가 같은 대분수 덧셈·뺄셈', '3 1/5 − 1 3/5', '4-2 1단원', 0],
  ['s14', 4, 'dec', '소수 한 자리 수 덧셈·뺄셈', '3.7 + 1.8', '4-2 3단원', 0],
  ['s15', 4, 'dec', '소수 두 자리 수 덧셈·뺄셈', '5.2 − 1.46', '4-2 3단원', 0],
  ['s16', 5, 'num', '자연수의 혼합 계산', '24 − 3 × (2 + 4)', '5-1 1단원', 1],
  ['s17', 5, 'num', '약수와 최대공약수', '12와 18', '5-1 2단원', 1],
  ['s18', 5, 'num', '배수와 최소공배수', '6과 8', '5-1 2단원', 1],
  ['s19', 5, 'fra', '약분과 통분', '18/24 약분', '5-1 4단원', 0],
  ['s20', 5, 'fra', '분모가 다른 분수 덧셈·뺄셈', '2/3 + 1/4', '5-1 5단원', 0],
  ['s21', 5, 'fra', '분수의 곱셈', '3/4 × 2/5', '5-2 2단원', 0],
  ['s22', 5, 'dec', '소수의 곱셈', '1.4 × 0.6', '5-2 4단원', 0],
  ['s23', 6, 'fra', '몫을 분수로 나타내기', '3 ÷ 5', '6-1 1단원', 0],
  ['s24', 6, 'fra', '(분수) ÷ (자연수)', '6/7 ÷ 3', '6-1 1단원', 0],
  ['s25', 6, 'dec', '(소수) ÷ (자연수)', '8.4 ÷ 6', '6-1 3단원', 0],
  ['s26', 6, 'dec', '몫을 소수로 나타내기', '7 ÷ 4', '6-1 3단원', 0],
  ['s27', 6, 'fra', '(분수) ÷ (분수)', '3/4 ÷ 2/5', '6-2 1단원', 0],
  ['s28', 6, 'dec', '(소수) ÷ (소수)', '7.2 ÷ 0.8', '6-2 2단원', 0],
];
export const STAGES = RAW.map(([id, grade, op, name, ex, unit, ready], i) => ({
  id, grade, op, name, ex, unit, ready: !!ready, i, label: id[0] === 'r' ? `준비 ${id.slice(1)}` : id.slice(1),
}));
export const byId = Object.fromEntries(STAGES.map((s) => [s.id, s]));
export const OPS = { add: '덧셈·뺄셈', mul: '곱셈', div: '나눗셈', num: '수와 계산 순서', fra: '분수', dec: '소수' };
export const stageName = (s) => (s.id[0] === 'r' ? s.label : `${s.label}단계`);

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** 추천: 우리 학년 + 바로 아래 학년 가운데 지금 쓸 수 있는 단계 */
export const recommended = (grade) => Object.fromEntries(
  STAGES.filter((s) => s.ready && (s.grade === grade || s.grade === grade - 1)).map((s) => [s.id, { on: true, from: '' }]));

/** 반 설정 + 학생별 설정 → 지금 열려 있는 단계 id (순서대로) */
export function openIds(classStages, over = {}, day = today()) {
  return STAGES.filter((s) => {
    if (!s.ready || over[s.id] === 'off') return false;
    if (over[s.id] === 'on') return true;
    const c = classStages[s.id];
    return !!(c && c.on && (!c.from || c.from <= day));
  }).map((s) => s.id);
}

/** 학생이 있는 단계가 닫혔으면 바로 아래의 열린 단계, 없으면 가장 낮은 열린 단계 */
export function nearest(current, open) {
  if (!open.length) return null;
  const at = byId[current]?.i ?? 0;
  const below = open.filter((id) => byId[id].i <= at);
  return below.length ? below[below.length - 1] : open[0];
}
