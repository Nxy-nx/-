/* server.js : เสิร์ฟเว็บและนับผู้เข้าชม (ต้องมี Node.js)  รัน: node server.js
   ไม่เก็บ IP หรือข้อมูลส่วนตัว เก็บแค่ยอดรวมในไฟล์ visits.json */
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8000;
const DB = path.join(__dirname, 'visits.json');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const PRIVATE = ['server.js'];
const online = new Map(); /* id -> เวลาที่ส่งสัญญาณล่าสุด */
let stats = { total: 0, today: 0, date: '' };
try { stats = { ...stats, ...JSON.parse(fs.readFileSync(DB, 'utf8')) }; }
catch (e) { if (e.code !== 'ENOENT') { console.error('อ่าน visits.json ไม่ได้:', e.message); process.exit(1); } }

const dayNow = () => new Date().toLocaleDateString('en-CA');
function visit({ id, fresh }) {
  const now = Date.now();
  if (stats.date !== dayNow()) { stats.date = dayNow(); stats.today = 0; }
  if (fresh === true) { stats.total++; stats.today++; fs.writeFileSync(DB, JSON.stringify(stats)); }
  if (typeof id === 'string' && id.length < 64 && (online.has(id) || online.size < 10000)) online.set(id, now);
  for (const [k, t] of online) if (now - t > 45000) online.delete(k);
  return { total: stats.total, today: stats.today, online: online.size };
}

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'POST' && url === '/api/visit') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 500) req.destroy(); });
    req.on('end', () => {
      try {
        const data = visit(JSON.parse(body) || {});
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(data));
      } catch (e) { console.warn(e.message); res.writeHead(400); res.end(); }
    });
    return;
  }
  const name = url === '/' ? 'index.html' : url.slice(1);
  const type = TYPES[path.extname(name)];
  if (!type || name !== path.basename(name) || PRIVATE.includes(name)) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(path.join(__dirname, name), (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
    res.end(data);
  });
}).listen(PORT, () => console.log(`KOI POND พร้อมที่ http://localhost:${PORT}`));
