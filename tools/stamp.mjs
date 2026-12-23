// 올리기 전에 한 번: 모든 파일 주소에 같은 판 번호를 붙여, 브라우저에 남은 예전 파일과 섞이지 않게 한다
import fs from 'node:fs';
import crypto from 'node:crypto';
const js = fs.readdirSync('js').filter((f) => f.endsWith('.js')).sort(), h = crypto.createHash('sha256');
for (const f of [...js.map((x) => `js/${x}`), 'css/app.css']) h.update(fs.readFileSync(f));
const v = h.digest('hex').slice(0, 8);
const map = `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(js.map((f) => [`./js/${f}`, `./js/${f}?v=${v}`])) })}</script>`;
let s = fs.readFileSync('index.html', 'utf8').replace(/<script type="importmap">.*?<\/script>\n?/s, '');
s = s.replace(/href="css\/app\.css[^"]*"/, `href="css/app.css?v=${v}"`).replace(/src="js\/main\.js[^"]*"/, `src="js/main.js?v=${v}"`).replace('</head>', `${map}\n</head>`);
fs.writeFileSync('index.html', s);
console.log(v);
