/* audio.js : เสียงบรรยากาศสังเคราะห์ด้วย Web Audio (ไม่ต้องโหลดไฟล์เสียง) */
(() => {
const K = window.KOI;
K.Audio = class {
  constructor() { this.on = false; this.ctx = null; this.volume = .6; this.timers = []; }
  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0; this.master.connect(ctx.destination);
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    this.noise = buf;
    /* น้ำไหลเบา ๆ 2 ชั้น + ลมในสวน */
    [[750, .8, .22, .13], [2200, 1.4, .09, .31], [260, .6, .16, .07]].forEach(([freq, q, gain, rate]) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = gain;
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = rate; depth.gain.value = gain * .45; lfo.connect(depth); depth.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(0, Math.random() * 3); lfo.start();
    });
    return true;
  }
  tone(freq, to, dur, gain, type = 'sine', delay = 0) {
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .012);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .05);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  }
  splash(power = 1) {
    if (!this.on) return;
    const f = K.rand(420, 700);
    this.tone(f, f * 2.2, .16, .12 * power);
    this.tone(f * 1.7, f * 3, .09, .05 * power, 'sine', .05);
  }
  ambient() {
    const bird = () => {
      const f = K.rand(2400, 3800);
      for (let i = 0; i < 3; i++) this.tone(f, f * K.rand(1.1, 1.35), .11, .025, 'sine', i * .15);
    };
    const koto = () => { /* บันไดเสียง In-sen แบบญี่ปุ่น */
      const scale = [293.7, 311.1, 392, 440, 523.3, 587.3];
      const f = scale[Math.floor(Math.random() * scale.length)];
      this.tone(f, f * .995, 2.6, .07, 'triangle'); this.tone(f * 2, f * 2, 1.2, .018);
    };
    const drip = () => this.splash(.45);
    for (const [fn, min, max] of [[bird, 5, 13], [koto, 3, 7], [drip, 1.2, 4]]) {
      const slot = this.timers.length;
      const loop = () => { if (!this.on) return; if (!document.hidden) fn(); this.timers[slot] = setTimeout(loop, K.rand(min, max) * 1000); };
      this.timers.push(setTimeout(loop, K.rand(.5, min) * 1000));
    }
  }
  async set(on) {
    if (on && !this.ctx && !this.init()) return false;
    this.timers.forEach(clearTimeout); this.timers = [];
    this.on = on;
    if (!this.ctx) return true;
    if (on) { try { await this.ctx.resume(); } catch (e) { console.warn('audio resume', e); } this.ambient(); }
    this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, .25);
    return true;
  }
  setVolume(v) { this.volume = v; if (this.on) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
};
})();
