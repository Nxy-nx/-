/* visitors.js : ตัวนับผู้เข้าชม
   รันด้วย server.js = นับรวมทุกคน / เปิดแบบอื่น = นับได้เฉพาะเบราว์เซอร์นี้ */
(() => {
const el = document.getElementById('visitors');
const read = (s, k) => { try { return s.getItem(k); } catch (e) { return null; } };
const write = (s, k, v) => { try { s.setItem(k, v); } catch (e) { /* โหมดส่วนตัว */ } };
const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
let counted = !!read(window.sessionStorage, 'koiCounted');

function local() {
  let n = +read(window.localStorage, 'koiVisits') || 0;
  if (!counted) { n++; counted = true; write(window.localStorage, 'koiVisits', n); write(window.sessionStorage, 'koiCounted', '1'); }
  el.textContent = `เครื่องนี้เข้าชม ${Math.max(n, 1).toLocaleString('th-TH')} ครั้ง`;
}
async function ping() {
  const res = await fetch('api/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, fresh: !counted }) });
  if (!res.ok) throw new Error('no server');
  const d = await res.json();
  if (!counted) { counted = true; write(window.sessionStorage, 'koiCounted', '1'); }
  const f = n => Number(n).toLocaleString('th-TH');
  el.textContent = `กำลังชม ${f(d.online)} คน\nวันนี้ ${f(d.today)} · ทั้งหมด ${f(d.total)} ครั้ง`;
}
if (location.protocol === 'file:') local();
else ping().then(() => setInterval(() => { if (!document.hidden) ping().catch(e => console.warn('visitor ping', e)); }, 20000)).catch(local);
})();
