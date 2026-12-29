/* weather.js : ช่วงเวลา สภาพอากาศ และฝน */
(() => {
const K = window.KOI;
const TIMES = {
  morning: { tint: [1.06, .98, .9], fog: [.72, .72, .7], sun: .85 },
  noon: { tint: [1, 1, 1], fog: [.66, .74, .8], sun: 1 },
  evening: { tint: [1.18, .76, .52], fog: [.62, .34, .22], sun: .8 },
  night: { tint: [.3, .42, .72], fog: [.04, .07, .14], sun: .25 }
};
const SKIES = {
  clear: { dim: 1, sun: 1, fog: 0, rain: 0 },
  cloudy: { dim: .82, sun: .25, fog: .05, rain: 0 },
  rain: { dim: .7, sun: .1, fog: .1, rain: 1 },
  mist: { dim: .95, sun: .45, fog: .34, rain: 0 }
};
const state = { time: 'noon', sky: 'clear', rain: 0 };
let goal;
const apply = () => {
  const t = TIMES[state.time], s = SKIES[state.sky];
  goal = { tint: t.tint.map(v => v * s.dim), fogColor: t.fog, sun: t.sun * s.sun, fog: s.fog, rain: s.rain };
};
apply();

let cv, ctx, drops = [], acc = 0;
const makeDrop = (w, h) => {
  const depth = K.rand(0.55, 1.25);
  return {
    x: K.rand(-24, w + 24), y: K.rand(-h, h),
    len: K.rand(10, 25) * depth,
    speed: K.rand(520, 850) * depth,
    drift: K.rand(55, 115) * depth,
    width: 0.55 + depth * 0.55,
    alpha: K.rand(0.10, 0.23) * depth
  };
};
K.weather = {
  state,
  set(key, value) {
    state[key] = value; apply();
    document.querySelectorAll(`[data-${key}]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[key] === value)));
  },
  update(dt, app) {
    const k = 1 - Math.exp(-dt * 2), E = K.env;
    for (const key of ['tint', 'fogColor']) E[key] = E[key].map((v, i) => v + (goal[key][i] - v) * k);
    E.sun += (goal.sun - E.sun) * k; E.fog += (goal.fog - E.fog) * k;
    state.rain += (goal.rain - state.rain) * k;

    /* Rainfall creates individual impulses; each impulse then travels as a ring wave. */
    const intensity = state.rain;
    acc += dt * 76 * intensity;
    while (acc >= 1) {
      acc--;
      const [x, z] = K.shorePoint(K.rand(0, 6.28), Math.sqrt(Math.random()) * .985);
      const radius = K.rand(0.24, 0.42);
      const strength = K.rand(0.055, 0.095) * (0.55 + intensity * 0.55);
      app.water.drop(x, z, radius, strength);
    }
  },
  /* Layered streaks on the camera plus world-space ring waves on the pond. */
  draw(dt) {
    cv = cv || document.getElementById('rain');
    const on = state.rain > 0.03;
    cv.hidden = !on;
    if (!on) return;

    const w = Math.max(1, cv.clientWidth), h = Math.max(1, cv.clientHeight);
    const app = K.app;
    const pixelMode = !!(app && app.settings.pixelMode);
    const pixelSize = app ? app.settings.pixelSize : 3;
    const pixelScale = pixelMode ? [0.88, 0.74, 0.60, 0.47, 0.36][pixelSize - 1] : 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * pixelScale;
    const bw = Math.max(1, Math.round(w * dpr)), bh = Math.max(1, Math.round(h * dpr));
    if (cv.width !== bw || cv.height !== bh) {
      cv.width = bw; cv.height = bh;
      drops = [];
    }
    cv.classList.toggle('pixelated', pixelMode);
    ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const target = Math.min(760, Math.round(w * h / 2600 * (0.55 + state.rain * 0.75)));
    while (drops.length < target) drops.push(makeDrop(w, h));
    while (drops.length > target) drops.pop();

    ctx.clearRect(0, 0, w, h);
    for (const d of drops) {
      d.y += dt * d.speed;
      d.x -= dt * d.drift;
      if (d.y > h + 32 || d.x < -40) Object.assign(d, makeDrop(w, h), { y: K.rand(-90, -12) });
      ctx.strokeStyle = `rgba(205,226,238,${d.alpha * state.rain})`;
      ctx.lineWidth = d.width;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.10, d.y + d.len);
      ctx.stroke();
    }

    /* A faint wet-air veil makes the downpour read as weather, not a line filter. */
    if (state.rain > 0.35) {
      const veil = ctx.createLinearGradient(0, 0, 0, h);
      veil.addColorStop(0, 'rgba(145,180,195,0.015)');
      veil.addColorStop(1, `rgba(90,130,148,${0.045 * state.rain})`);
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);
    }
  }
};
})();
