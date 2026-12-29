/* main.js : ประกอบระบบทั้งหมด วนลูปเรนเดอร์ คุณภาพอัตโนมัติ และ UI */
(() => {
const K = window.KOI;
const $ = id => document.getElementById(id);

/* every = วาดเงา/ภาพสะท้อนใหม่ทุกกี่เฟรม (mirror 0 = ปิด) */
const QUALITY = [
  { name: 'ต่ำ', dpr: 1, pixels: 0.7e6, under: .7, sim: 112, pebbles: 450, blades: 6, foliage: 28, shadow: 1024, shadowEvery: 6, mirrorEvery: 0 },
  { name: 'กลาง', dpr: 1.25, pixels: 1.5e6, under: .75, sim: 144, pebbles: 1000, blades: 10, foliage: 55, shadow: 1024, shadowEvery: 3, mirrorEvery: 3 },
  { name: 'สูง', dpr: 2, pixels: 3.0e6, under: .9, sim: 200, pebbles: 2200, blades: 16, foliage: 120, shadow: 2048, shadowEvery: 2, mirrorEvery: 2, msaa: 4 },
  { name: '4K', dpr: 3, pixels: 8.3e6, under: 1, sim: 232, pebbles: 3600, blades: 22, foliage: 200, shadow: 2048, shadowEvery: 2, mirrorEvery: 2, msaa: 4, supersample: true }
];

const canvas = $('pond');
const coarse = matchMedia('(pointer: coarse)').matches;
const small = Math.min(screen.width, screen.height) < 700;
const cores = navigator.hardwareConcurrency || 4;
/* เริ่มเบาไว้ก่อน แล้วให้โหมดอัตโนมัติปรับขึ้นถ้าเครื่องไหว (4K ต้องเลือกเอง) */
const startLevel = small || cores <= 4 ? 0 : 1;
const autoMax = small || coarse ? 1 : 2;
const saved = (() => { try { return localStorage.getItem('koiQuality'); } catch (e) { return null; } })();
const savedLevel = ['0', '1', '2', '3'].includes(saved) ? +saved : null;
const savedPixelMode = (() => { try { return localStorage.getItem('koiPixelMode') === '1'; } catch (e) { return false; } })();
const savedPixelSize = (() => {
  try { const n = Number(localStorage.getItem('koiPixelSize')); return Number.isInteger(n) && n >= 1 && n <= 5 ? n : 3; }
  catch (e) { return 3; }
})();
const PIXEL_SCALES = [0.88, 0.74, 0.60, 0.47, 0.36];

const app = {
  settings: { quality: savedLevel === null ? 'auto' : saved, ripple: 1, pixelMode: savedPixelMode, pixelSize: savedPixelSize },
  level: savedLevel === null ? startLevel : savedLevel, food: [], lure: { x: 0, z: 0, t: 0 }, scare: [0, 0], time: 0,
  camera: new K.Camera(), audio: new K.Audio()
};
K.app = app;

let gl, scene, mirror, raf = 0, last = 0, lost = false, ready = false;
let leafClock = 2, frames = 0, fpsClock = 0, fast = 0, ceiling = 2, frameNo = 0, stale = true, warmup = true;

function fail(msg) {
  $('loading').classList.remove('done');
  $('loading').classList.add('error');
  $('loadText').textContent = msg;
}

function target(unit, w, h, samples) {
  const tex = gl.createTexture(), rb = gl.createRenderbuffer(), fb = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  /* ลบรอยหยัก: วาดลง buffer แบบ multisample แล้วค่อย resolve ลง texture */
  let ms = null, color = null, depth = null;
  const n = samples ? Math.min(samples, gl.getParameter(gl.MAX_SAMPLES)) : 0;
  if (n > 1) {
    ms = gl.createFramebuffer(); color = gl.createRenderbuffer(); depth = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    for (const [buf, format, at] of [[color, gl.RGBA8, gl.COLOR_ATTACHMENT0], [depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, buf);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, format, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, buf);
    }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.activeTexture(gl.TEXTURE0);
  const resolve = () => {
    if (!ms) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  };
  return { tex, rb, fb, draw: ms || fb, resolve, w, h, dispose() { gl.deleteFramebuffer(ms); gl.deleteRenderbuffer(color); gl.deleteRenderbuffer(depth); gl.deleteTexture(tex); gl.deleteRenderbuffer(rb); gl.deleteFramebuffer(fb); } };
}

function makeTargets() {
  const q = QUALITY[app.level];
  const cw = Math.max(1, canvas.clientWidth), ch = Math.max(1, canvas.clientHeight);
  /* โหมด 4K เรนเดอร์ 8.3 ล้านพิกเซลเสมอ แม้จอจะเล็กกว่า (supersampling) */
  let s = q.supersample ? Math.sqrt(q.pixels / (cw * ch)) : Math.min(window.devicePixelRatio || 1, q.dpr, Math.sqrt(q.pixels / (cw * ch)));
  /* Pixel mode changes the actual WebGL drawing buffer, not a fake CSS filter. */
  if (app.settings.pixelMode) s *= PIXEL_SCALES[app.settings.pixelSize - 1];
  s = Math.min(s, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) / Math.max(cw, ch));
  canvas.width = Math.max(1, Math.round(cw * s)); canvas.height = Math.max(1, Math.round(ch * s));
  canvas.classList.toggle('pixelated', app.settings.pixelMode);
  const size = k => [Math.max(1, Math.round(canvas.width * k)), Math.max(1, Math.round(canvas.height * k))];
  if (scene) { scene.dispose(); mirror.dispose(); }
  scene = target(1, ...size(q.under), q.msaa);
  mirror = target(2, ...size(.5));
  stale = true; /* ต้องวาดเงาและภาพสะท้อนใหม่ */
  if (!K.light || K.light.size !== q.shadow) { if (K.light) K.light.dispose(); K.light = K.makeShadow(gl, q.shadow); }
}

function initGL(keepFish) {
  app.pond = new K.Pond(gl, QUALITY[app.level]);
  app.water = new K.Water(gl, QUALITY[app.level].sim);
  const old = app.school;
  app.school = new K.School(gl, old ? old.list.length : (small ? 9 : 12));
  if (old && keepFish) app.school.list = old.list;
  scene = mirror = null; K.light = null;
  makeTargets();
}

function setLevel(level) {
  level = K.clamp(level, 0, 3);
  if (level === app.level) return;
  app.level = level;
  const leaves = app.pond.leaves;
  app.pond.dispose();
  app.pond = new K.Pond(gl, QUALITY[level]);
  app.pond.leaves = leaves;
  app.water.resizeSim(QUALITY[level].sim);
  makeTargets();
}

app.waterPoint = (nx, ny) => {
  const c = app.camera, d = c.ray(nx, ny);
  if (d[1] > -.05) return null;
  const t = -c.eye[1] / d[1], x = c.eye[0] + d[0] * t, z = c.eye[2] + d[2] * t;
  return K.rn(x, z) < 1.02 ? [x, z] : null;
};

app.pickFish = (nx, ny) => {
  const c = app.camera, d = c.ray(nx, ny);
  let found = null, best = 1;
  for (const f of app.school.list) {
    /* ทดสอบ 5 จุดตามแนวลำตัว */
    for (const k of [.36, .18, 0, -.2, -.4]) {
      const v = [f.pos[0] + Math.cos(f.yaw) * f.size * k - c.eye[0], f.pos[1] - c.eye[1], f.pos[2] + Math.sin(f.yaw) * f.size * k - c.eye[2]];
      const t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
      const miss = Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t);
      const score = miss / Math.max(f.size * .17, c.dist * (coarse ? .018 : .006));
      if (score < best) { best = score; found = f; }
    }
  }
  return found;
};

app.shake = tree => {
  app.pond.dropLeaf(tree ? 10 : 18, tree);
  app.audio.splash(.4);
  toast('ลมพัด ใบเมเปิลร่วง');
};
app.pickTree = (nx, ny) => {
  const c = app.camera, d = c.ray(nx, ny);
  return K.MAPLES.find(m => {
    const v = [m[0] - c.eye[0], m[1] - c.eye[1], m[2] - c.eye[2]], t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
    return Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t) < m[3];
  });
};

app.tap = (nx, ny) => {
  const fish = app.pickFish(nx, ny);
  const tree = !fish && app.pickTree(nx, ny);
  if (tree) { hideFish(); app.shake(tree); return; }
  const hit = app.waterPoint(nx, ny);
  if (hit) { app.water.drop(hit[0], hit[1], .6, .22 * app.settings.ripple); app.audio.splash(); }
  if (fish) { showFish(fish); return; }
  hideFish();
  if (!hit) return;
  app.scatter(hit[0], hit[1]);
};

/* ปลาในรัศมีรอบจุดที่คลิกตกใจและว่ายหนี ตัวที่ใกล้กว่าหนีแรงและนานกว่า */
app.scatter = (x, z, radius = 4.5) => {
  for (const f of app.school.list) {
    const d = Math.hypot(f.pos[0] - x, f.pos[2] - z);
    if (d >= radius) continue;
    const power = 1 - d / radius;
    f.fear = [x, z];
    f.startle = .7 + power;
    f.speed = Math.max(f.speed, 1.8 + power * 2.2);
    f.full = Math.max(f.full, 1.5); /* ยังไม่กลับมากินอาหารทันที */
  }
};

app.feed = () => {
  if (!ready || lost) return;
  if (app.food.length > 60) { toast('ปลายังกินไม่ทัน รอสักครู่'); return; }
  const base = K.rand(0, 6.28);
  for (let i = 0; i < 18; i++) {
    const [cx, cz] = K.shorePoint(base + (i % 3) * 2.1, .48); /* โปรย 3 จุด */
    app.food.push({ x: cx + K.rand(-1.1, 1.1), z: cz + K.rand(-.9, .9), y: K.rand(1.2, 3.2), vy: 0, life: K.rand(18, 26), spin: K.rand(0, 6) });
  }
  for (const f of app.school.list) f.full = 0;
  toast('โปรยอาหารแล้ว');
};

app.eat = (pellet, fish) => {
  const i = app.food.indexOf(pellet);
  if (i < 0) return;
  app.food.splice(i, 1);
  fish.full = K.rand(.4, 1.3);
  app.water.drop(pellet.x, pellet.z, .4, .09);
  app.audio.splash(.5);
};

function updateFood(dt) {
  for (let i = app.food.length - 1; i >= 0; i--) {
    const f = app.food[i];
    if (f.y > .03) {
      f.vy -= 6 * dt; f.y += f.vy * dt; f.spin += dt * 4;
      if (f.y <= .03) { f.y = .03; app.water.drop(f.x, f.z, .3, .1); if (Math.random() < .3) app.audio.splash(.5); }
    } else {
      f.life -= dt;
      f.x += Math.sin(app.time * .7 + f.spin) * dt * .04;
      if (K.rn(f.x, f.z) > .9) { f.x *= .99; f.z *= .99; }
      f.y = .03 + app.water.height(f.x, f.z) * .4;
      if (f.life <= 0) app.food.splice(i, 1);
    }
  }
}

function render() {
  const c = app.camera, t = app.time, L = K.light;
  const unbind = () => { for (const u of [1, 2]) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, null); } gl.activeTexture(gl.TEXTURE0); };
  const shadowUnit = tex => { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex); gl.activeTexture(gl.TEXTURE0); };
  unbind(); /* กัน feedback loop */
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);

  const q = QUALITY[app.level];
  frameNo++;

  /* 1) เงาจากดวงอาทิตย์ */
  if (stale || frameNo % q.shadowEvery === 0) {
    shadowUnit(L.dummy);
    gl.bindFramebuffer(gl.FRAMEBUFFER, L.fbo);
    gl.viewport(0, 0, L.size, L.size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    app.pond.drawObjects(false, L.vp, t, c.eye, app.water, true);
    app.school.draw(L.vp, c.eye, t, true);
  }
  shadowUnit(L.map);

  /* 2) ใต้น้ำ */
  gl.bindFramebuffer(gl.FRAMEBUFFER, scene.draw);
  gl.viewport(0, 0, scene.w, scene.h);
  gl.clearColor(.02, .05, .05, .5);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  app.pond.drawFloor(c.vp, t);
  app.pond.drawObjects(true, c.vp, t, c.eye, app.water);
  app.school.draw(c.vp, c.eye, t);
  scene.resolve();

  /* 3) ภาพสะท้อน: พลิกแกน y */
  if (stale || (q.mirrorEvery && frameNo % q.mirrorEvery === 1)) {
    const flip = c.vp.slice();
    for (let i = 4; i < 8; i++) flip[i] = -flip[i];
    gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.fb);
    gl.viewport(0, 0, mirror.w, mirror.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (q.mirrorEvery) app.pond.drawObjects(false, flip, t, [c.eye[0], -c.eye[1], c.eye[2]], app.water);
  }
  stale = false;

  /* 4) ผิวน้ำ แล้ววัตถุเหนือน้ำ */
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);
  app.water.draw(scene.tex, mirror.tex, c.vp, c.inv, c.eye, t, K.weather.state.rain);
  gl.enable(gl.DEPTH_TEST);
  app.pond.drawObjects(false, c.vp, t, c.eye, app.water);
}

function tick(dt) {
  app.time += dt;
  app.lure.t -= dt;
  app.camera.update(dt, canvas.clientWidth / Math.max(1, canvas.clientHeight));
  if (Math.random() < dt * .8) {
    const [x, z] = K.shorePoint(K.rand(0, 6.28), K.rand(0, .9));
    app.water.drop(x, z, .25, .012);
  }
  updateFood(dt);
  K.weather.update(dt, app);
  leafClock -= dt;
  if (leafClock <= 0) { app.pond.dropLeaf(1); leafClock = K.rand(1.2, 3.5); }
  app.school.update(dt, { food: app.food, eat: app.eat, lure: app.lure, scare: app.scare, water: app.water, time: app.time });
  app.water.update(dt);
  app.pond.update(dt, app.time, app.water, app.food);
}

function autoQuality(raw) {
  frames++; fpsClock += raw;
  if (fpsClock < 1.5) return;
  app.fps = frames / fpsClock; frames = 0; fpsClock = 0;
  $('fps').textContent = `${Math.round(app.fps)} FPS · ${QUALITY[app.level].name} · ${canvas.width}×${canvas.height}`;
  if (warmup) { warmup = false; return; } /* ช่วงแรกหลังโหลดยังไม่นิ่ง */
  if (app.settings.quality !== 'auto') return;
  fast = app.fps > 55 ? fast + 1 : 0;
  if (app.fps < 45 && app.level > 0) {
    const next = app.fps < 25 ? 0 : app.level - 1;
    ceiling = next; setLevel(next); warmup = true;
  } else if (fast >= 6 && app.level < Math.min(ceiling, autoMax)) { setLevel(app.level + 1); fast = 0; warmup = true; }
}

function loop(now) {
  raf = requestAnimationFrame(loop);
  /* จอ 120/144Hz ไม่ต้องวาดถี่ขนาดนั้น ลดความร้อนและโหลด GPU */
  if (last && now - last < 12.5) return;
  const raw = last ? (now - last) / 1000 : 1 / 60;
  last = now;
  if (lost) return;
  tick(Math.min(raw, .05));
  render();
  K.weather.draw(Math.min(raw, .05));
  if (raw < 3) autoQuality(raw);
}
const start = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
const stop = () => { cancelAnimationFrame(raf); raf = 0; };

/* ---------- UI ---------- */
let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
function showFish(f) {
  const v = K.VARIETIES[f.type];
  app.school.selected = f;
  $('fishName').textContent = f.name;
  $('fishVariety').textContent = v.name;
  $('fishDesc').textContent = v.desc;
  $('fishMeta').textContent = `ความยาว ${Math.round(f.size * 26)} ซม. · อายุ ${f.age} ปี (ข้อมูลจำลอง)`;
  $('settings').hidden = true;
  $('settingsBtn').setAttribute('aria-expanded', 'false');
  $('fishCard').hidden = false;
}
const SWATCH = ['linear-gradient(135deg,#f2eee2 50%,#d63316 50%)', 'conic-gradient(#f2eee2 0 50%,#d63316 0 80%,#111 0)',
  'conic-gradient(#111 0 40%,#d63316 0 75%,#f2eee2 0)', '#f2a20c', '#d6dde0', 'linear-gradient(#4a6c92 55%,#d8501c 55%)',
  'conic-gradient(#f43,#fc3,#3c8,#39f,#a4e,#f43)'];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(',')})`;
let inkFish = null; /* ปลาที่กำลังแก้สีในเมนู (null = ทุกตัว) */

const dot = f => f.type === 6 ? `linear-gradient(135deg,${css(f.c1)} 50%,${css(f.c2)} 50%)` : SWATCH[f.type];

/* ภาพตัวอย่างปลาแบบมองจากด้านบน */
function drawKoi() {
  const cv = $('koiPreview'), x = cv.getContext('2d'), W = cv.width, H = cv.height;
  const f = inkFish || app.school.list[0];
  const C = { w: '#f2eee2', r: '#d63316', k: '#141418' };
  const looks = [
    ['w', [[330, 85, 30, 'r'], [250, 78, 44, 'r'], [160, 92, 30, 'r']]],
    ['w', [[320, 82, 26, 'r'], [235, 90, 42, 'r'], [280, 60, 17, 'k'], [185, 72, 20, 'k'], [140, 95, 14, 'k']]],
    ['k', [[345, 75, 26, 'w'], [285, 100, 36, 'r'], [205, 68, 36, 'w'], [160, 98, 30, 'r']]],
    ['#f2a20c', []], ['#d6dde0', []],
    ['#4a6c92', [[340, 120, 34, '#d8501c'], [260, 132, 34, '#d8501c'], [340, 50, 34, '#d8501c'], [260, 38, 34, '#d8501c'], [385, 85, 24, '#dfe6ea']]]
  ];
  const look = f.type === 6 ? [css(f.c1), [[325, 84, 34, css(f.c2)], [235, 76, 44, css(f.c2)], [155, 92, 26, css(f.c2)]]] : looks[f.type];
  const base = C[look[0]] || look[0];
  x.clearRect(0, 0, W, H);
  x.strokeStyle = 'rgba(190,230,220,.16)'; x.lineWidth = 1.5;
  for (const rr of [70, 112, 160, 205]) { x.beginPath(); x.ellipse(W / 2, H / 2, rr, rr * .38, 0, 0, 7); x.stroke(); }
  const body = new Path2D('M405 85C400 56 360 46 300 46C220 46 160 68 105 80L105 90C160 102 220 124 300 124C360 124 400 114 405 85Z');
  x.fillStyle = base; x.globalAlpha = .62;
  x.fill(new Path2D('M112 85C80 60 55 42 24 40C48 62 52 74 46 85C52 96 48 108 24 130C55 128 80 110 112 85Z'));
  for (const s of [-1, 1]) {
    x.beginPath(); x.moveTo(318, 85 + s * 34); x.quadraticCurveTo(300, 85 + s * 82, 250, 85 + s * 74);
    x.quadraticCurveTo(272, 85 + s * 52, 282, 85 + s * 34); x.fill();
  }
  x.globalAlpha = 1; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 16; x.shadowOffsetY = 8; x.fill(body);
  x.shadowColor = 'transparent'; x.save(); x.clip(body);
  for (const [px, py, pr, c] of look[1]) {
    x.fillStyle = C[c] || c; x.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = i / 24 * Math.PI * 2, k = pr * (1 + .2 * Math.sin(a * 3 + px) + .12 * Math.sin(a * 5 + py));
      x[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * k * 1.15, py + Math.sin(a) * k);
    }
    x.fill();
  }
  x.strokeStyle = 'rgba(0,0,0,.14)'; x.lineWidth = 1;
  for (let i = 0; i < 17; i++) for (let j = 0; j < 8; j++) {
    x.beginPath(); x.arc(130 + i * 13.5, 49 + j * 11 + (i % 2) * 5.5, 8, -1.1, 1.1); x.stroke();
  }
  const g = x.createLinearGradient(0, 46, 0, 124);
  g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(.45, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(0,0,0,.42)');
  x.fillStyle = g; x.fillRect(100, 40, 320, 90); x.restore();
  x.fillStyle = '#0b0b0d';
  for (const s of [-1, 1]) { x.beginPath(); x.arc(380, 85 + s * 22, 4.5, 0, 7); x.fill(); }
  $('koiLabel').textContent = inkFish ? `${inkFish.name} · ${K.VARIETIES[inkFish.type].name}` : 'ทุกตัวในบ่อ';
}
function syncFishMenu() {
  const list = app.school.list;
  if (inkFish && !list.includes(inkFish)) inkFish = null;
  const box = $('fishPick'), keep = box.scrollLeft;
  box.textContent = '';
  for (const f of [null, ...list]) {
    const b = document.createElement('button'), i = document.createElement('i'), s = document.createElement('span');
    b.type = 'button'; b.setAttribute('aria-pressed', String(f === inkFish));
    i.style.background = f ? dot(f) : SWATCH[6]; s.textContent = f ? f.name : 'ทุกตัว';
    b.append(i, s);
    b.onclick = () => { inkFish = f; app.school.selected = f; syncFishMenu(); };
    box.appendChild(b);
  }
  box.scrollLeft = keep;
  [...$('swatches').children].forEach((b, i) =>
    b.setAttribute('aria-pressed', String(inkFish ? i === inkFish.type : list.every(f => f.type === i))));
  drawKoi();
}
function paint(type) {
  for (const f of inkFish ? [inkFish] : app.school.list) {
    f.type = type;
    if (type === 6) { f.c1 = rgb($('color1').value); f.c2 = rgb($('color2').value); }
  }
  syncFishMenu();
}
function recolorAll() {
  const hue = () => { const h = Math.random() * 6; return [0, 4, 2].map(o => K.clamp(Math.abs((h + o) % 6 - 3) - 1, 0, 1) * .85 + .05); };
  for (const f of app.school.list) {
    f.type = Math.floor(Math.random() * 7);
    f.seed = Math.random();
    f.c1 = Math.random() < .5 ? [.95, .93, .88] : [.04, .04, .06]; f.c2 = hue();
  }
  syncFishMenu(); toast('เปลี่ยนสีปลาทั้งบ่อแล้ว');
}
function showTab(name) {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  document.querySelectorAll('[data-page]').forEach(p => { p.hidden = p.dataset.page !== name; });
  app.school.selected = name === 'fish' ? inkFish : null;
  if (name === 'fish') syncFishMenu();
}
function hideFish() { $('fishCard').hidden = true; if (app.school) app.school.selected = null; }
app.closePanels = all => {
  if (app.school) app.school.selected = null;
  $('settings').hidden = true; $('settingsBtn').setAttribute('aria-expanded', 'false');
  if (all) { hideFish(); document.body.classList.remove('clean'); }
};
app.toggleSettings = () => {
  const open = $('settings').hidden;
  hideFish();
  $('settings').hidden = !open;
  if (open) showTab(document.querySelector('[data-tab][aria-selected="true"]').dataset.tab);
  $('settingsBtn').setAttribute('aria-expanded', String(open));
  document.body.classList.remove('clean');
};
app.toggleUI = () => {
  const clean = document.body.classList.toggle('clean');
  if (clean) { app.closePanels(); hideFish(); toast('ซ่อนเมนูแล้ว แตะปุ่มมุมขวาบนหรือกด H เพื่อแสดง'); }
};
app.toggleSound = async () => {
  const on = !app.audio.on;
  if (!(await app.audio.set(on))) { toast('เบราว์เซอร์นี้ไม่รองรับเสียง'); return; }
  $('soundBtn').setAttribute('aria-pressed', String(on));
  toast(on ? 'เปิดเสียงแล้ว' : 'ปิดเสียงแล้ว');
};
app.resetView = () => { app.camera.reset(); toast('รีเซ็ตมุมมองแล้ว'); };
app.toggleFullscreen = async () => {
  const el = document.documentElement;
  const current = document.fullscreenElement || document.webkitFullscreenElement;
  const enter = el.requestFullscreen || el.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  if (current) { await exit.call(document); return; }
  if (!enter) { app.toggleUI(); return; } /* iPhone Safari ไม่มี Fullscreen API: ใช้โหมดซ่อนเมนูแทน */
  try { await enter.call(el); }
  catch (e) { console.warn('fullscreen', e); app.toggleUI(); }
};

function bindUI() {
  $('quality').value = app.settings.quality;
  $('pixelMode').checked = app.settings.pixelMode;
  $('pixelSize').value = app.settings.pixelSize;
  $('pixelSize').disabled = !app.settings.pixelMode;
  $('pixelSizeOut').textContent = ['ละเอียด', 'นุ่ม', 'กลาง', 'ย้อนยุค', 'หยาบ'][app.settings.pixelSize - 1];
  K.VARIETIES.forEach(v => {
    const b = document.createElement('button');
    b.type = 'button'; b.style.background = SWATCH[v.id]; b.title = v.name; b.setAttribute('aria-label', v.name);
    b.onclick = () => paint(v.id);
    const i = document.createElement('i'), s = document.createElement('span');
    b.style.background = ''; i.style.background = SWATCH[v.id]; s.textContent = v.id === 6 ? 'กำหนดเอง' : v.name.split(' ')[0];
    b.append(i, s);
    $('swatches').appendChild(b);
  });
  $('color1').oninput = $('color2').oninput = () => paint(6);
  $('recolorBtn').onclick = recolorAll;
  document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => showTab(b.dataset.tab); });
  $('paintBtn').onclick = () => {
    inkFish = app.school.selected;
    if ($('settings').hidden) app.toggleSettings();
    showTab('fish');
    $('fishPick').querySelector('[aria-pressed="true"]').scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  $('leafBtn').onclick = () => app.shake();
  $('soundBtn').onclick = app.toggleSound;
  $('settingsBtn').onclick = app.toggleSettings;
  $('fullBtn').onclick = () => {
    if (document.body.classList.contains('clean')) document.body.classList.remove('clean');
    else app.toggleFullscreen();
  };
  $('feedBtn').onclick = app.feed;
  $('resetBtn').onclick = app.resetView;
  $('closeFish').onclick = hideFish;
  $('closeSettings').onclick = () => app.closePanels();
  $('hideBtn').onclick = app.toggleUI;
  $('menuBtn').onclick = app.toggleSettings;
  for (const key of ['time', 'sky']) {
    document.querySelectorAll(`[data-${key}]`).forEach(b => { b.onclick = () => K.weather.set(key, b.dataset[key]); });
    K.weather.set(key, K.weather.state[key]);
  }
  $('quality').onchange = e => {
    app.settings.quality = e.target.value;
    fast = 0; ceiling = 2; warmup = true;
    try { localStorage.setItem('koiQuality', e.target.value); } catch (err) { /* โหมดส่วนตัว */ }
    setLevel(e.target.value === 'auto' ? startLevel : +e.target.value);
  };
  $('pixelMode').onchange = e => {
    app.settings.pixelMode = e.target.checked;
    $('pixelSize').disabled = !app.settings.pixelMode;
    try { localStorage.setItem('koiPixelMode', app.settings.pixelMode ? '1' : '0'); } catch (err) { /* โหมดส่วนตัว */ }
    makeTargets();
    toast(app.settings.pixelMode ? 'เปิดโหมดพิกเซลแล้ว' : 'กลับสู่ภาพเนียนแล้ว');
  };
  $('pixelSize').oninput = e => {
    app.settings.pixelSize = +e.target.value;
    $('pixelSizeOut').textContent = ['ละเอียด', 'นุ่ม', 'กลาง', 'ย้อนยุค', 'หยาบ'][app.settings.pixelSize - 1];
  };
  $('pixelSize').onchange = e => {
    app.settings.pixelSize = +e.target.value;
    try { localStorage.setItem('koiPixelSize', String(app.settings.pixelSize)); } catch (err) { /* โหมดส่วนตัว */ }
    if (app.settings.pixelMode) makeTargets();
    toast(`ระดับพิกเซล: ${$('pixelSizeOut').textContent}`);
  };
  $('count').oninput = e => {
    app.school.setCount(+e.target.value); hideFish(); syncCount(); inkFish = null;
  };
  $('ripple').oninput = e => { app.settings.ripple = +e.target.value; };
  $('volume').oninput = e => app.audio.setVolume(+e.target.value);
  $('showFps').onchange = e => { $('fps').hidden = !e.target.checked; };
}
function syncCount() {
  const n = app.school.list.length;
  $('fishCount').textContent = n; $('count').value = n; $('countOut').textContent = n;
}

function boot() {
  gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { fail('อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับ WebGL2 กรุณาอัปเดตเบราว์เซอร์'); return; }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; fail('กำลังกู้คืนกราฟิก…'); });
  canvas.addEventListener('webglcontextrestored', () => {
    try { initGL(true); lost = false; $('loading').classList.remove('error'); $('loading').classList.add('done'); }
    catch (e) { console.error(e); fail('กู้คืนกราฟิกไม่สำเร็จ กรุณารีเฟรชหน้า'); }
  });
  try { initGL(); } catch (e) { console.error(e); fail('เริ่มระบบกราฟิกไม่สำเร็จ: ' + e.message); return; }
  bindUI(); K.bindInput(canvas, app); syncCount();
  let resizeTimer;
  new ResizeObserver(() => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => !lost && makeTargets(), 120); }).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stop(); if (app.audio.ctx) app.audio.ctx.suspend(); }
    else { start(); if (app.audio.on) app.audio.ctx.resume(); }
  });
  app.camera.update(0, canvas.clientWidth / canvas.clientHeight);
  for (let i = 0; i < 120; i++) tick(1 / 30);
  render();
  ready = true;
  $('loading').classList.add('done');
  document.body.classList.add('ready');
  start();
}
requestAnimationFrame(() => setTimeout(boot, 30));
})();
