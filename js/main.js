import { student } from './student.js';
import { teacher } from './teacher.js';
import { toast } from './ui.js';
const route = () => {
  // 브라우저 탭에서 학생용과 교사용이 구분되게
  const t = location.hash === '#teacher';
  document.title = `${t ? '교사용' : '학생용'} 매일 연산`;
  for (const id of ['icon', 'touch']) document.getElementById(id).href = `img/icon-${t ? 'teacher' : 'student'}.png`;
  return t ? teacher() : student();
};
addEventListener('hashchange', route);
addEventListener('api-wait', () => toast('조금 붐벼요. 저절로 다시 해 볼게요.'));
route();
