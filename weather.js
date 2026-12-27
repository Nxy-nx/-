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
    acc += dt * 45 * state.rain;
    while (acc >= 1) {
      acc--;
      const [x, z] = K.shorePoint(K.rand(0, 6.28), Math.sqrt(Math.random()) * .98);
      app.water.drop(x, z, .2, .03);
    }
  },
  /* เส้นฝนวาดบน canvas 2D ซ้อนด้านบน */
  draw(dt) {
    cv = cv || document.getElementById('rain');
    const on = state.rain > .03;
    cv.hidden = !on;
    if (!on) return;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; drops = []; }
    ctx = cv.getContext('2d');
    while (drops.length < Math.min(420, w * h / 3500)) drops.push([K.rand(0, w * 1.1), K.rand(-h, h), K.rand(14, 30)]);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = `rgba(200,222,235,${.32 * state.rain})`; ctx.lineWidth = 1.1; ctx.beginPath();
    for (const d of drops) {
      d[1] += dt * d[2] * 45; d[0] -= dt * d[2] * 7;
      if (d[1] > h) { d[1] = K.rand(-80, 0); d[0] = K.rand(0, w * 1.1); }
      ctx.moveTo(d[0], d[1]); ctx.lineTo(d[0] - d[2] * .16, d[1] + d[2]);
    }
    ctx.stroke();
  }
};
})();
