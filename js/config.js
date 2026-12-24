// 반마다 서버 주소를 하나씩 넣는다. 모두 비어 있으면 체험용(이 기기에만 저장)으로 동작한다.
// 이 파일은 공개되므로 비밀번호나 반 코드를 넣지 않는다.
export const CONFIG = {
  SERVER_VERSION: 10, // apps-script/Code.gs의 VERSION과 같은 수. Code.gs를 고치면 둘 다 올린다
  SERVERS: {
    '3-1': '',
    '3-2': '',
    '4-1': 'https://script.google.com/macros/s/AKfycby8QFMp4kYolG0SuW3dSrF6spTk1vZlErksp6Qbi5zezIK1g3oUj30ccOYFgctL1ue_xg/exec',
    '4-2': '',
    '5-1': '',
    '5-2': '',
    '6-1': '',
    '6-2': '',
  },
  // 도장 그림. 비우면 기본 도장. 다른 그림을 쓰려면 img 폴더에 넣고 'img/stamp.png'처럼 적는다
  STAMP_IMG: '',
  STAMP_PERFECT_IMG: '',
};
