/* interaction.js : เมาส์ / สัมผัส / ปากกา / คีย์บอร์ด และกล้อง */
(() => {
const K = window.KOI;

K.Camera = class {
  constructor() { this.reset(true); this.aspect = 1; this.fov = 40 * Math.PI / 180; }
  reset(instant) {
    this.goal = { yaw: 0, tilt: .26, zoom: 1 };
    if (instant) this.now = { ...this.goal };
  }
  rotate(dyaw, dtilt) {
    this.goal.yaw = K.clamp(this.goal.yaw + dyaw, -1.4, 1.4);
    this.goal.tilt = K.clamp(this.goal.tilt + dtilt, .02, .9);
  }
  zoomBy(f) { this.goal.zoom = K.clamp(this.goal.zoom * f, .55, 2.8); }
  update(dt, aspect) {
    const k = 1 - Math.exp(-dt * 7);
    for (const key in this.goal) this.now[key] += (this.goal[key] - this.now[key]) * k;
    this.aspect = aspect;
    const portrait = aspect < 1;
    const yaw = this.now.yaw + (portrait ? Math.PI / 2 : 0), tilt = this.now.tilt;
    const t = Math.tan(this.fov / 2);
    /* ระยะที่ทำให้บ่อเต็มจอ */
    /* ซูม 1 = น้ำเต็มจอพอดี, ซูมออกเพื่อชมต้นไม้รอบบ่อ */
    const long = K.POND.a, short = K.POND.b;
    const dist = Math.min((portrait ? short : long) * 1.05 / (t * aspect), (portrait ? long : short) * 1.02 / t) * this.now.zoom;
    this.dist = dist;
    this.eye = [Math.sin(yaw) * Math.sin(tilt) * dist, Math.cos(tilt) * dist, Math.cos(yaw) * Math.sin(tilt) * dist];
    const up = [-Math.sin(yaw), 0, -Math.cos(yaw)];
    const V = K.mat.lookAt(this.eye, [0, -.4, 0], up);
    this.vp = K.mat.mul(K.mat.perspective(this.fov, aspect, .8, dist + 130), V);
    this.inv = K.mat.invert(this.vp);
  }
  ray(nx, ny) {
    const m = this.inv;
    const v = [0, 1, 2, 3].map(r => m[r] * nx + m[4 + r] * ny + m[8 + r] + m[12 + r]);
    return K.norm([v[0] / v[3] - this.eye[0], v[1] / v[3] - this.eye[1], v[2] / v[3] - this.eye[2]]);
  }
};

K.bindInput = (canvas, app) => {
  const pointers = new Map();
  let last = null, pinch = 0, moved = 0, start = null, multi = false;
  const norm = e => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2];
  };
  const onDown = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer หลุดไปก่อน */ }
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1) { start = [e.clientX, e.clientY]; moved = 0; multi = false; }
    else { multi = true; const [a, b] = [...pointers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    app.closePanels();
  };
  const onMove = e => {
    const prev = pointers.get(e.pointerId);
    if (prev) {
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointers.size >= 2) {
        const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch > 0 && d > 0) app.camera.zoomBy(pinch / d);
        pinch = d;
      } else if (!multi) {
        moved = Math.max(moved, Math.hypot(e.clientX - start[0], e.clientY - start[1]));
        if (moved > 8) app.camera.rotate(-(e.clientX - prev[0]) * .005, -(e.clientY - prev[1]) * .004);
      }
    } else if (e.pointerType !== 'touch') {
      /* เมาส์หรือปากกาลอยเหนือน้ำ: ทิ้งรอยคลื่น */
      const hit = app.waterPoint(...norm(e));
      if (hit && (!last || Math.hypot(hit[0] - last[0], hit[1] - last[1]) > .3)) {
        app.water.drop(hit[0], hit[1], .42, .035 * app.settings.ripple);
        last = hit;
      }
    }
  };
  const onUp = e => {
    if (!pointers.delete(e.pointerId)) return;
    if (e.type === 'pointerup' && !multi && moved <= 8) app.tap(...norm(e));
    if (!pointers.size) multi = false;
  };
  const onWheel = e => { e.preventDefault(); app.camera.zoomBy(Math.exp(K.clamp(e.deltaY, -120, 120) * .0011)); };
  const onKey = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest && e.target.closest('input, select')) { if (e.key !== 'Escape') return; }
    const c = app.camera;
    const map = {
      KeyF: () => app.feed(), KeyL: () => app.shake(), KeyR: () => app.resetView(), KeyM: () => app.toggleSound(),
      KeyS: () => app.toggleSettings(), KeyH: () => app.toggleUI(), KeyG: () => app.toggleFullscreen(),
      Escape: () => app.closePanels(true),
      Equal: () => c.zoomBy(.88), Minus: () => c.zoomBy(1.14), NumpadAdd: () => c.zoomBy(.88), NumpadSubtract: () => c.zoomBy(1.14),
      ArrowLeft: () => c.rotate(.12, 0), ArrowRight: () => c.rotate(-.12, 0),
      ArrowUp: () => c.rotate(0, .08), ArrowDown: () => c.rotate(0, -.08)
    };
    if (map[e.code]) { e.preventDefault(); map[e.code](); }
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', onKey);
};
})();
