/* trees.js : ดงซากุระ เมเปิล แปะก๊วย และสนรอบบ่อ (ไม่แตะพื้นที่บ่อ) */
(() => {
const K = window.KOI;

/* ดอกซากุระ 5 กลีบ ปลายกลีบหยัก */
function blossom() {
  const pos = [0, 0, 0], idx = [], n = 5;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = pos.length / 3;
    for (const [da, r, y] of [[-.55, .62, .08], [-.24, 1, .2], [0, .8, .16], [.24, 1, .2], [.55, .62, .08]])
      pos.push(Math.cos(a + da) * r, y, Math.sin(a + da) * r);
    for (let k = 0; k < 4; k++) idx.push(0, b + k, b + k + 1);
  }
  return { pos, idx };
}

K.Pond.prototype.buildScenery = function (q) {
  const { tube, tuft, maple, one } = K.geo;
  const r = K.rng(3305), R = (a, b) => a + r() * (b - a), pick = a => a[Math.floor(r() * a.length)];
  const trunk = { pos: [], idx: [] };
  const lists = { sakura: [], maple: [], pine: [] };
  const COLORS = {
    pink: [[.98, .6, .72], [1, .76, .83], [.93, .45, .62], [1, .88, .91]],
    rose: [[.9, .34, .56], [.96, .5, .68], [.99, .68, .8]],
    white: [[1, .93, .93], [.98, .84, .87], [1, .97, .95]],
    red: [[.55, .035, .02], [.75, .09, .02], [.84, .22, .02]],
    gold: [[.82, .5, .03], [.92, .66, .06], [.68, .36, .02]],
    green: [[.05, .15, .06], [.09, .22, .08], [.14, .29, .09]]
  };
  const tree = (kind, x, z, h, rad, color, far) => {
    const list = lists[kind === 'white' || kind === 'pink' || kind === 'rose' ? 'sakura' : kind === 'pine' ? 'pine' : 'maple'];
    const size = (kind === 'pine' ? .55 : list === lists.sakura ? .25 : .32) * (far ? 2.1 : 1) * K.leafScale(q);
    const density = (kind === 'pine' ? .5 : list === lists.sakura ? 1.7 : 1) * (far ? .24 : 1);
    const colors = COLORS[color];
    tube(trunk, [x, 0, z], [x + R(-.4, .4), h * .55, z + R(-.4, .4)], rad * .13, rad * .09, 8);
    for (const [dx, dy, dz, k] of [[0, 1, 0, .72], [-.62, .78, .2, .56], [.62, .8, -.28, .56], [.08, .72, .62, .52], [-.2, .74, -.62, .5]]) {
      const cx = x + dx * rad, cy = h * dy, cz = z + dz * rad, cr = rad * k;
      if (!far) tube(trunk, [x, h * .42, z], [cx, cy - .15, cz], rad * .065, .03, 5);
      const n = Math.round(q.foliage * cr * k * density);
      for (let i = 0; i < n; i++) {
        const a = R(0, 6.28), d = Math.sqrt(r()) * cr, e = d / cr;
        list.push({ a: [cx + Math.cos(a) * d, cy + R(-.45, .45) + (1 - e * e) * cr * .5, cz + Math.sin(a) * d, R(0, 6.28)],
          b: [R(size * .75, size * 1.25), R(-.7, .7), 0, r()], c: pick(colors) });
      }
    }
    /* กลีบและใบที่ร่วงอยู่ใต้ต้น */
    if (!far && kind !== 'pine') for (let i = 0; i < Math.round(q.foliage * .4); i++) {
      const a = R(0, 6.28), d = Math.sqrt(r()) * rad * 1.25, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (K.rn(px, pz) < 1.5) continue;
      list.push({ a: [px, R(.03, .07), pz, R(0, 6.28)], b: [size * R(.5, .8), R(-.1, .1), 0, r()], c: pick(colors) });
    }
  };
  const kindOf = { pink: 'pink', rose: 'rose', white: 'white', red: 'maple', gold: 'maple', green: 'pine' };
  /* วงใน: [x, z, สูง, รัศมีพุ่ม, สี] ด้านหน้าใช้ต้นเตี้ยเพื่อไม่บังบ่อ */
  for (const [x, z, h, rad, c] of [
    [-19, -13.5, 5.6, 4, 'pink'], [-10, -16.5, 5, 3.6, 'white'], [-1.5, -15.5, 5.8, 4.1, 'rose'], [7.5, -16.8, 4.8, 3.5, 'pink'], [18.5, -13.5, 5.8, 4.2, 'pink'],
    [-21.5, -3, 4.6, 3.4, 'white'], [21, -3.5, 5, 3.6, 'rose'], [22, 5, 4, 3, 'gold'], [-22, 10, 4.4, 3.3, 'pink'],
    [-18, 17, 3.4, 3, 'rose'], [-7.5, 17.5, 2.8, 2.5, 'white'], [3, 18, 3, 2.7, 'pink'], [19, 16, 3.6, 3.2, 'white'],
    [-26, -10, 5.5, 3.6, 'red'], [26, -10, 5.2, 3.4, 'gold'], [12.5, -22, 6, 3.8, 'green'], [-14, -23, 6.2, 3.8, 'green'],
    [-20.5, 3.5, 2.8, 2.5, 'rose'], [19.5, 10.8, 2.6, 2.3, 'pink'], [-13, 15, 2.2, 2.2, 'gold'], [11, 16, 2.4, 2.4, 'rose'], [-20, -8.5, 3.6, 2.6, 'pink'],
    [20, -8.8, 3.4, 2.5, 'white'], [-2, 23, 3, 3, 'white'], [11.5, 24, 3, 3, 'pink'], [-13, 23.5, 3, 3.1, 'pink'], [-27, 3, 4.5, 3.4, 'pink'], [27.5, 1, 4.5, 3.4, 'white']
  ]) tree(kindOf[c], x, z, h, rad, c);
  /* วงกลางและป่าด้านนอก ปิดพื้นที่โล่ง */
  const mix = ['pink', 'pink', 'white', 'rose', 'green', 'pink', 'red', 'green', 'gold', 'white'];
  let n = 0;
  for (let gz = -44; gz <= 34; gz += 8.5) for (let gx = -48; gx <= 48; gx += 8.5) {
    const x = gx + R(-2.4, 2.4), z = gz + R(-2.4, 2.4);
    if (Math.abs(x) < 28 && z > -24 && z < 22) continue;
    const c = mix[(n++ * 7) % mix.length];
    tree(kindOf[c], x, z, z > 20 ? R(2.6, 3.4) : R(4.6, 6.8), R(3.4, 4.4), c, true);
  }
  this.add(maple(), lists.maple, 7, false, true);
  this.add(blossom(), lists.sakura, 7, false, true);
  this.add(tuft(), lists.pine, 7, false, true);
  this.add(trunk, one([.13, .08, .058]), 6, false, true);
};
})();
