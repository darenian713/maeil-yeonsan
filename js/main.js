import { student } from './student.js';
import { teacher } from './teacher.js';
import { toast } from './ui.js';
const route = () => (location.hash === '#teacher' ? teacher() : student());
addEventListener('hashchange', route);
addEventListener('api-wait', () => toast('조금 붐벼요. 저절로 다시 해 볼게요.'));
route();
