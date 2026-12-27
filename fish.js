/* fish.js : โมเดลปลา Koi 3D (สร้างด้วยโค้ด) การว่าย และ AI พฤติกรรม */
(() => {
const K = window.KOI;

K.VARIETIES = [
  { id: 0, name: 'โคฮาคุ (Kohaku)', desc: 'ลำตัวสีขาวลายแดง เป็นสายพันธุ์คลาสสิกที่นิยมมากที่สุดในกลุ่ม Gosanke' },
  { id: 1, name: 'ไทโช ซันเก้ (Taisho Sanke)', desc: 'พื้นขาว ลายแดง และแต้มดำกระจายบนหลัง พัฒนาขึ้นในยุคไทโช' },
  { id: 2, name: 'โชวะ ซันโชกุ (Showa Sanshoku)', desc: 'พื้นดำ ตัดด้วยลายแดงและขาว ให้ความรู้สึกเข้มและมีพลัง' },
  { id: 3, name: 'โอกอนทอง (Yamabuki Ogon)', desc: 'สีทองเมทัลลิกทั้งตัว มองเห็นเด่นชัดแม้อยู่ในน้ำลึก' },
  { id: 4, name: 'โอกอนเงิน (Platinum Ogon)', desc: 'สีเงินขาวเมทัลลิกทั้งตัว สะท้อนแสงแดดสวยงาม' },
  { id: 5, name: 'อาซากิ (Asagi)', desc: 'หลังสีฟ้าเทาลายเกล็ดตาข่าย ข้างลำตัวและครีบมีสีแดงส้ม เป็นสายพันธุ์เก่าแก่' },
  { id: 6, name: 'สีที่กำหนดเอง', desc: 'ปลาแฟนตาซีตามสีที่คุณเลือก ไม่ใช่สายพันธุ์จริง' }
];
const NAMES = ['ซากุระ', 'ฮารุ', 'โซระ', 'คินุ', 'ยูกิ', 'โมมิจิ', 'ฮานะ', 'ทสึกิ', 'อาโอะ', 'ริน', 'นามิ', 'โคโตะ', 'มิโดริ', 'คาเสะ', 'อาสะ', 'ฟุยุ', 'นัตสึ', 'อากิ', 'อุเมะ', 'คิกุ', 'มัตสึ', 'ทาเกะ', 'โฮชิ', 'คุโมะ'];

/* ---------- โมเดล ---------- */
const smooth = (a, b, x) => { const t = K.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* เส้นรอบรูปปลาคาร์ปจากหัว (s=0) ถึงโคนหาง (s=1) */
const PROFILE = [[0, .034], [.04, .064], [.1, .09], [.2, .118], [.32, .138], [.45, .134], [.6, .108], [.75, .071], [.88, .04], [1, .026]];
const halfW = s => {
  if (s <= 0) return PROFILE[0][1];
  let i = 1;
  while (i < PROFILE.length - 1 && PROFILE[i][0] < s) i++;
  const p = k => PROFILE[K.clamp(k, 0, PROFILE.length - 1)];
  const [x0, y0] = p(i - 1), [x1, y1] = p(i), t = K.clamp((s - x0) / (x1 - x0), 0, 1);
  const m0 = (y1 - p(i - 2)[1]) / 2, m1 = (p(i + 1)[1] - y0) / 2, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * m1;
};
const halfH = s => halfW(s) * (1.16 - .14 * s);

function buildFish() {
  const P = [], N = [], I = [], body = [], fins = [];
  const vert = (p, n, info) => { P.push(...p); N.push(...n); I.push(...info); return P.length / 3 - 1; };
  const NS = 76, NA = 48;
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, nose = i === 0 ? .3 : i === 1 ? .68 : i === 2 ? .88 : 1;
    for (let j = 0; j <= NA; j++) {
      const th = j / NA * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
      vert([.5 - s, c * halfH(s) * nose * (c < 0 ? .9 : 1), sn * halfW(s) * nose],
        K.norm([i < 2 ? .7 : (halfW(s + .02) < halfW(s) ? .12 : -.12), c, sn * 1.1]), [0, s, th, 0]);
    }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) {
    const a = i * (NA + 1) + j, b = a + NA + 1;
    body.push(a, b, a + 1, a + 1, b, b + 1);
  }
  /* ครีบ: กริด u (โคน→ปลาย) x v (ข้าม) */
  const membrane = (part, side, fn, nu = 8, nv = 10) => {
    const base = P.length / 3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv, p = fn(u, v);
      vert(p, K.norm([0, 1, side * .2]), [part, .5 - p[0], v, u * (side || 1)]);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = base + i * (nv + 1) + j, b = a + nv + 1;
      fins.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  /* หาง: แฉกโค้ง */
  membrane(1, 0, (u, v) => {
    const c = v * 2 - 1, len = .23 + .17 * c * c * c * c + .03 * c * c;
    return [-.48 - u * len, c * (.02 + .075 * u) - .005, c * (.016 + .15 * Math.pow(u, .85))];
  }, 10, 12);
  for (const side of [-1, 1]) {
    /* ครีบอก */
    membrane(2, side, (u, v) => {
      const a = .4 + v * 1.15, len = .29 * (.55 + .45 * Math.sin(Math.PI * (v * .78 + .16)));
      return [.5 - .25 - v * .06 - Math.cos(a) * u * len * .55 - u * u * .05, -.055 - u * .025, side * (.095 + Math.sin(a) * u * len)];
    });
    /* ครีบท้อง */
    membrane(3, side, (u, v) =>
      [.5 - .55 - v * .05 - u * (.1 + v * .03), -.07 - u * .02, side * (.065 + u * (.11 - v * .06))], 6, 6);
    /* หนวด */
    membrane(5, side, (u, v) =>
      [.485 + .02 * u - .04 * u * u, -.035 - .03 * u, side * (.036 + .055 * u + (v - .5) * .008)], 5, 1);
  }
  /* ครีบหลัง */
  membrane(4, 0, (u, v) => {
    const s = .34 + v * .38;
    const h = .075 * Math.sin(Math.PI * Math.min(1, v * .85 + .12));
    return [.5 - s - u * .045, halfH(s) * .96 + u * h, u * u * .018];
  }, 4, 16);
  /* ตา */
  for (const side of [-1, 1]) {
    const s = .085, cx = .5 - s, cy = halfH(s) * .5, cz = side * halfW(s) * .86, rad = .021, base = P.length / 3, n = 10;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const ph = i / n * Math.PI, th = j / n * Math.PI * 2;
      const d = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
      const facing = (d[1] * .55 + d[2] * side * .83);
      vert([cx + d[0] * rad, cy + d[1] * rad, cz + d[2] * rad], d, [6, s, facing, 0]);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = base + i * (n + 1) + j, b = a + n + 1;
      body.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return { P, N, I, body, fins };
}

const VS = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aInfo; /* part, s, v|theta, u*side */
uniform mat4 uVP; uniform vec3 uPos; uniform vec4 uMove; /* yaw,pitch,phase,size */
uniform float uBend, uAmp, uTime, uSeed, uGirth;
out vec3 vW; out vec3 vN; out vec4 vInfo; out vec3 vL;
void main(){
  vec3 p = aPos, n = aNor;
  int part = int(aInfo.x + 0.5);
  float s = clamp(aInfo.y, -0.05, 1.4);
  float u = abs(aInfo.w), side = sign(aInfo.w);
  p.z *= uGirth; if(part==0 || part==6) p.y *= mix(1.0, uGirth, 0.6);
  if(part==2){ /* โบกครีบอก */
    float f = sin(uTime*3.2 + uSeed*9.0 + side*0.7 - u*2.0 - aInfo.z);
    p.y += f*0.035*u;
    p.x += cos(uTime*3.2 + uSeed*9.0 + side*0.7)*0.035*u;
    p.z -= side*min(uAmp*0.8,0.07)*u;
  }
  if(part==3) p.y += sin(uTime*2.6 + uSeed*5.0 + side - u*2.0)*0.018*u;
  if(part==5) p.y += sin(uTime*2.0 + uSeed*4.0 + side)*0.008*u;
  float env = 0.008 + uAmp*s*s*1.15;
  float a = uMove.z - s*5.4;
  float wave = sin(a)*env + uBend*(s-0.3)*(s-0.3)*0.55;
  float dz = cos(a)*env*(-5.4) + sin(a)*uAmp*s*2.3 + uBend*(s-0.3)*1.1;
  if(part==1){
    wave += sin(a - u*1.6)*u*uAmp*0.45;
    p.y += sin(uTime*2.3 + u*4.0 + aInfo.z*5.0 + uSeed)*0.008*u;
  }
  if(part==4) p.z += sin(uTime*3.0 - s*14.0 + uSeed)*0.012*u;
  p.z += wave;
  float yawL = atan(dz); /* dz = d(wave)/ds และ s = -x */
  float cl = cos(yawL), sl = sin(yawL);
  n.xz = vec2(cl*n.x + sl*n.z, -sl*n.x + cl*n.z);
  p *= uMove.w;
  float cp = cos(uMove.y), sp = sin(uMove.y);
  p.xy = vec2(cp*p.x - sp*p.y, sp*p.x + cp*p.y);
  n.xy = vec2(cp*n.x - sp*n.y, sp*n.x + cp*n.y);
  float c = cos(uMove.x), k = sin(uMove.x);
  p.xz = vec2(c*p.x - k*p.z, k*p.x + c*p.z);
  n.xz = vec2(c*n.x - k*n.z, k*n.x + c*n.z);
  vW = p + uPos; vN = n; vInfo = aInfo; vL = aPos;
  gl_Position = uVP*vec4(vW,1.0);
}`;
const FS = `
in vec3 vW; in vec3 vN; in vec4 vInfo; in vec3 vL;
uniform float uSeed, uTime; uniform int uType; uniform vec3 uC1, uC2; uniform vec3 uEye; uniform float uSelected;
out vec4 o;
const vec3 WHITE = vec3(0.93,0.90,0.84);
const vec3 RED = vec3(0.80,0.115,0.022);
const vec3 BLACK = vec3(0.016,0.018,0.024);
float patch_(vec2 q, float scale, float off, float level){
  vec2 p = q*scale + uSeed*37.0 + off;
  p += (vec2(noise(p*1.9), noise(p*1.9+11.0))-0.5)*0.9;
  float v = noise(p)*0.72 + noise(p*2.7)*0.28;
  return smoothstep(level-0.018, level+0.018, v);
}
void main(){
  if(uDepthOnly==1){ o = vec4(0.0); return; }
  int part = int(vInfo.x+0.5);
  float s = vInfo.y;
  vec2 q = vec2(vL.x, vL.z*1.35); /* พิกัดลายบนตัว มองจากด้านบน */
  float top = vL.y;
  float th = vInfo.z;
  vec3 base = WHITE; float metal = 0.0;
  if(uType==0 || uType==1){
    float red = patch_(q, 4.6, 0.0, 0.50) * step(-0.05, top) * (1.0-smoothstep(0.86,0.93,s));
    base = mix(WHITE, RED*(0.85+noise(q*30.0)*0.25), red);
    if(uType==1) base = mix(base, BLACK, patch_(q, 9.5, 5.0, 0.69)*step(0.0,top)*smoothstep(0.17,0.25,s));
  } else if(uType==2){
    base = BLACK;
    base = mix(base, WHITE, patch_(q, 4.0, 9.0, 0.56));
    base = mix(base, RED, patch_(q, 4.4, 2.0, 0.52));
    base = mix(base, BLACK, patch_(q, 5.5, 21.0, 0.63));
  } else if(uType==6){
    base = mix(uC1, uC2, patch_(q, 4.4, 3.0, 0.5)*step(-0.05,top)*(1.0-smoothstep(0.88,0.95,s)));
  } else if(uType==3){ base = vec3(0.95,0.56,0.045); metal = 1.0; }
  else if(uType==4){ base = vec3(0.78,0.82,0.84); metal = 1.0; }
  else {
    float back = smoothstep(0.02, 0.075, top + (noise(q*14.0)-0.5)*0.04);
    base = mix(vec3(0.82,0.22,0.05), vec3(0.14,0.25,0.38), back);
    base = mix(base, WHITE*0.9, (1.0-smoothstep(0.15,0.22,s))*step(0.0,top));
  }
  float alpha = 1.0;
  vec3 n = normalize(vN);
  vec3 V = normalize(uEye - vW);
  if(part==0){
    /* เกล็ดซ้อนกันแบบมีมิติ */
    vec2 g = vec2(s*36.0, th*30.0/6.2832);
    float row = floor(g.x);
    g.y += mod(row,2.0)*0.5;
    vec2 cell = fract(g) - vec2(0.2,0.5);
    float e = length(cell*vec2(1.0,1.25));
    float body = smoothstep(0.2,0.27,s)*(1.0-smoothstep(0.9,0.98,s));
    float edge = smoothstep(0.38,0.66,e)*body;
    float vary = hash(vec2(row, floor(g.y)) + uSeed*13.0);
    base *= 1.0 + (vary - 0.5)*0.12*body;
    base *= 1.0 - edge*(metal>0.5 ? 0.24 : 0.17);
    base += (1.0 - smoothstep(0.05,0.4,e))*body*(metal>0.5 ? 0.12 : 0.045);
    if(uType==5) base += vec3(0.28,0.4,0.48)*edge*smoothstep(0.03,0.08,top);
    /* ทำให้ normal เอียงตามเกล็ดเพื่อให้แสงแตกเป็นเม็ด */
    vec3 T = normalize(cross(n, vec3(0.0,0.0,1.0)) + 1e-4), B = cross(n, T);
    n = normalize(n + (T*cell.x*0.45 + B*cell.y*0.4)*body);
    float gillS = s - 0.2 - 0.045*abs(sin(th));
    base *= 1.0 - smoothstep(0.014,0.0,abs(gillS))*0.38;
    base += smoothstep(0.02,0.0,abs(gillS + 0.018))*0.07;
    base *= 1.0 - smoothstep(0.008,0.0,abs(s-0.022 - 0.008*abs(sin(th))))*0.5*step(-0.02,top);
    float nostril = smoothstep(0.011,0.004,length(vec2(s-0.04, abs(vL.z)-0.026)))*step(0.0,top);
    base *= 1.0 - nostril*0.7;
    base *= 1.0 - smoothstep(0.05,0.13,top)*0.14; /* สันหลังเข้มขึ้น */
    base = mix(base, vec3(0.95,0.87,0.78), smoothstep(-0.03,-0.11,top)*0.5);
  } else if(part==6){
    base = th > 0.7 ? vec3(0.006) : th > 0.4 ? mix(vec3(0.75,0.56,0.2), vec3(0.25,0.14,0.04), smoothstep(0.55,0.7,th)) : base*0.6;
    if(th > 0.4) base += smoothstep(0.985,0.997,dot(n, normalize(SUN+V)))*0.9;
  } else {
    float u = abs(vInfo.w), v = vInfo.z;
    float rays = 0.5 + 0.5*cos(v*(part==1?100.0:part==4?190.0:62.0));
    vec3 tint = WHITE;
    if(uType==2) tint = mix(WHITE, BLACK, (1.0-smoothstep(0.0,0.45,u))*0.9);
    if(uType==3 || uType==4) tint = base;
    if(uType==6) tint = mix(mix(uC1,uC2,0.35), uC1, u);
    if(uType==5) tint = mix(vec3(0.85,0.27,0.06), WHITE, smoothstep(0.2,0.75,u));
    if(uType<2 && part==1) tint = mix(base, WHITE, smoothstep(0.0,0.4,u));
    if(part==4) tint = mix(base, tint, u);
    if(part==5){ tint = base*0.8; alpha = 0.9; }
    else {
      alpha = mix(0.86, 0.3, u) * (0.82 + rays*0.18);
      if(part!=4) alpha *= 1.0 - smoothstep(0.9,1.0,u);
      tint *= 0.86 + rays*0.22;
    }
    base = tint;
    if(dot(n,V)<0.0) n = -n;
  }
  float diff = clamp(dot(n,SUN)*0.62 + 0.38, 0.0, 1.0);
  float shade = shadeAt(vW, uTime);
  vec3 col = base*(vec3(0.24,0.34,0.4) + vec3(1.0,0.94,0.82)*diff*diff*(1.05 - shade*0.6));
  float c = caustic(vW.xz*1.1, uTime);
  col += c*vec3(0.5,0.7,0.6)*max(n.y,0.0)*(0.25+base*0.5)*(1.0-shade)*exp(vW.y*0.4);
  vec3 H = normalize(SUN+V);
  float sp = pow(max(dot(n,H),0.0), metal>0.5 ? 26.0 : 55.0);
  col += sp*(metal>0.5 ? base*1.5+0.18 : vec3(0.28))*(1.0-shade*0.8)*(part==0||part==6?1.0:0.25);
  col += metal*base*pow(1.0-abs(n.y),2.0)*0.25;
  if(part==0){
    col *= 0.72 + 0.28*smoothstep(-0.5, 0.7, n.y);
    col += vec3(0.5,0.68,0.72)*pow(1.0-max(dot(n,V),0.0),3.0)*0.22;
    col += pow(max(dot(n,H),0.0), 220.0)*0.5*(1.0-shade);
  }
  col += uSelected*vec3(0.35,0.7,0.65)*pow(1.0-max(dot(n,V),0.0),2.0);
  o = vec4(col, part==0||part==6 ? clamp(-vW.y/4.0,0.0,1.0) : alpha);
}`;

/* ---------- ปลาแต่ละตัว + AI ---------- */
class Fish {
  constructor(i) {
    const type = [0, 3, 1, 2, 0, 5, 4, 1, 0, 2, 3, 5][i % 12];
    this.type = type; this.index = i;
    this.name = NAMES[i % NAMES.length];
    this.size = K.rand(1.7, 2.6) * (i % 7 === 0 ? 1.15 : 1);
    this.c1 = [.95, .93, .88]; this.c2 = [.42, .25, .82];
    this.girth = K.rand(.94, 1.12);
    this.age = Math.max(2, Math.round((this.size - 1.3) * 4.5));
    const [x, z] = K.shorePoint(i * 2.399, .15 + (i * .618 % 1) * .6);
    this.pos = [x, -K.rand(.35, 1.4), z];
    this.yaw = K.rand(-3.14, 3.14); this.pitch = 0;
    this.cruise = K.rand(.55, 1.05); this.speed = this.cruise;
    this.phase = K.rand(0, 6); this.amp = .08; this.bend = 0;
    this.seed = K.rand(0, 1);
    this.target = null; this.think = 0; this.mood = 'explore';
    this.startle = 0; this.full = 0;
  }
  newGoal(all) {
    const roll = Math.random();
    this.mood = roll < .12 ? 'school' : roll < .27 ? 'rest' : 'explore';
    this.think = K.rand(5, 11);
    this.pace = this.mood === 'rest' ? .4 : K.rand(.75, 1.3);
    if (this.mood === 'school') {
      /* ตามได้เฉพาะตัวที่ยังไม่มีผู้ตาม และไม่ตามกันเป็นทอด ๆ */
      const free = all.filter(o => o !== this && o.mood !== 'school' && !all.some(f => f.mood === 'school' && f.leader === o));
      this.leader = free[Math.floor(Math.random() * free.length)];
      if (!this.leader) this.mood = 'explore';
    }
    /* เลือกจุดหมายที่ห่างจากปลาตัวอื่นที่สุดจากตัวเลือก 8 จุด */
    let bestScore = -1;
    for (let k = 0; k < 8; k++) {
      const [x, z] = K.shorePoint(K.rand(0, 6.28), K.rand(.2, .84));
      let near = 99;
      for (const o of all) if (o !== this) near = Math.min(near, Math.hypot(x - o.pos[0], z - o.pos[2]), o.target ? Math.hypot(x - o.target[0], z - o.target[2]) : 99);
      if (near > bestScore) { bestScore = near; this.target = [x, -K.rand(.25, 1.7), z]; }
    }
  }
  update(dt, all, env) {
    const p = this.pos;
    this.think -= dt; this.startle = Math.max(0, this.startle - dt); this.full = Math.max(0, this.full - dt);
    if (this.think <= 0 || !this.target) this.newGoal(all);
    let goal = this.target, pace = this.pace, urgency = 1;
    if (this.mood === 'school' && this.leader !== this) {
      const l = this.leader, side = (this.index % 2 ? 1 : -1);
      goal = [l.pos[0] - Math.cos(l.yaw) * 2.4 - Math.sin(l.yaw) * side * 2, l.pos[1] - .15, l.pos[2] - Math.sin(l.yaw) * 2.4 + Math.cos(l.yaw) * side * 2];
    }
    /* อาหาร */
    let meal = null, best = 11;
    if (this.full <= 0) for (const f of env.food) {
      if (f.y > .5) continue;
      const d = Math.hypot(f.x - p[0], f.z - p[2]) + (f.owner && f.owner !== this ? 2.5 : 0);
      if (d < best) { best = d; meal = f; }
    }
    if (meal) {
      meal.owner = this;
      goal = [meal.x, -.16, meal.z]; pace = K.clamp(.55 + best * .45, .6, 1.9); urgency = 2.2; this.think = Math.max(this.think, 1);
      const mx = p[0] + Math.cos(this.yaw) * this.size * .5, mz = p[2] + Math.sin(this.yaw) * this.size * .5;
      if (Math.hypot(meal.x - mx, meal.z - mz) < .45 && p[1] > -.6) env.eat(meal, this);
    } else if (env.lure && env.lure.t > 0 && env.lure.fish && env.lure.fish.includes(this)) {
      const d = Math.hypot(env.lure.x - p[0], env.lure.z - p[2]);
      if (d < 12) {
        const a = this.index * 2.399;
        goal = [env.lure.x + Math.cos(a) * 1.7, -.25 - (this.index % 3) * .2, env.lure.z + Math.sin(a) * 1.7];
        pace = K.clamp(d * .4, .4, 1.5); urgency = 1.6;
      }
    }
    let dx = goal[0] - p[0], dz = goal[2] - p[2];
    const dist = Math.hypot(dx, dz) || 1;
    if (!meal && dist < 1 && this.mood === 'explore') this.think = 0;
    dx /= dist; dz /= dist;
    let dy = goal[1] - p[1];
    /* หลบกัน */
    for (const o of all) {
      if (o === this) continue;
      const ox = p[0] - o.pos[0], oz = p[2] - o.pos[2], oy = p[1] - o.pos[1];
      const min = (this.size + o.size) * (meal ? .42 : .8), d = Math.hypot(ox, oz, oy * 2.2);
      if (d < min && d > 1e-4) {
        const w = (1 - d / min) * (meal ? 1.5 : 2.4);
        dx += ox / d * w; dz += oz / d * w;
        dy += (oy >= 0 ? 1 : -1) * w * .45;
        const push = (1 - d / min) * dt * .55;
        p[0] += ox / d * push; p[2] += oz / d * push;
      }
    }
    if (this.startle > 0) { /* หนีออกจากจุดที่น้ำกระเพื่อม */
      const fx = p[0] - this.fear[0], fz = p[2] - this.fear[1], l = Math.hypot(fx, fz) || 1;
      dx = fx / l; dz = fz / l; dy = -1.2 - p[1]; pace = 3; urgency = 4;
    }
    /* เลี่ยงขอบบ่อ (มองไปข้างหน้า) */
    const ax = p[0] + Math.cos(this.yaw) * this.size * .8, az = p[2] + Math.sin(this.yaw) * this.size * .8;
    const edge = Math.max(K.rn(ax, az), K.rn(p[0], p[2]));
    if (edge > .84) {
      const w = (edge - .84) * (meal ? 10 : 20), l = Math.hypot(p[0], p[2]) || 1;
      dx -= p[0] / l * w; dz -= p[2] / l * w;
    }
    /* คลื่นน้ำผลักปลาเบา ๆ */
    if (p[1] > -.7) { const [gx, gz] = env.water.gradient(p[0], p[2]); dx -= gx * 3; dz -= gz * 3; }

    let diff = Math.atan2(dz, dx) - this.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const maxTurn = (.75 + .6 * urgency) * (2.2 / this.size);
    const turn = K.clamp(diff * 1.6 * urgency, -maxTurn, maxTurn);
    this.yaw += turn * dt;
    this.bend += (K.clamp(turn * .55, -.75, .75) - this.bend) * Math.min(1, dt * 4);
    const glide = .82 + .3 * Math.max(0, Math.sin(env.time * .6 + this.seed * 20));
    const want = this.startle > 0 ? this.cruise * 3.2 : this.cruise * pace * (meal ? 1 : glide) * (meal && best < 1 ? .55 : 1);
    this.speed += (want - this.speed) * Math.min(1, dt * 1.4);
    p[0] += Math.cos(this.yaw) * this.speed * dt;
    p[2] += Math.sin(this.yaw) * this.speed * dt;
    const vy = K.clamp(dy * .8, -.5, .5);
    p[1] += vy * dt;
    const floor = -K.depth(p[0], p[2]) + this.size * .14;
    p[1] = Math.min(-.12 * this.size * .6, Math.max(floor, p[1]));
    this.pitch += (Math.atan2(vy, Math.max(.5, this.speed)) * .6 - this.pitch) * Math.min(1, dt * 3);
    const r = K.rn(p[0], p[2]);
    if (r > .93) { p[0] *= .93 / r; p[2] *= .93 / r; }
    this.phase += dt * (2.2 + this.speed * 4.2 + Math.abs(turn) * 1.2) * (2.2 / this.size) ** .5;
    this.amp += (K.clamp(.045 + this.speed * .05 + Math.abs(turn) * .02, .04, .17) - this.amp) * Math.min(1, dt * 3);
    if (p[1] > -.32 && this.speed > 1 && Math.random() < dt * 3)
      env.water.drop(p[0] - Math.cos(this.yaw) * this.size * .45, p[2] - Math.sin(this.yaw) * this.size * .45, .25, .025);
  }
}

K.School = class {
  constructor(gl, count) {
    this.gl = gl;
    this.prog = K.program(gl, VS, FS);
    const g = buildFish();
    this.mesh = K.mesh(gl, [
      { loc: 0, size: 3, data: g.P }, { loc: 1, size: 3, data: g.N }, { loc: 2, size: 4, data: g.I }
    ], [...g.body, ...g.fins]);
    this.bodyCount = g.body.length; this.finCount = g.fins.length;
    this.list = [];
    this.selected = null;
    this.setCount(count);
  }
  setCount(n) {
    n = K.clamp(n | 0, 3, 24);
    while (this.list.length < n) this.list.push(new Fish(this.list.length));
    this.list.length = n;
    if (this.selected && !this.list.includes(this.selected)) this.selected = null;
    for (const f of this.list) f.think = 0;
  }
  update(dt, env) {
    for (const f of this.list) f.update(dt, this.list, env);
  }
  draw(vp, eye, t, depthOnly) {
    const gl = this.gl, P = this.prog;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.uVP, false, vp);
    gl.uniform3fv(P.u.uEye, eye);
    gl.uniform1f(P.u.uTime, t);
    K.lightUniforms(gl, P, depthOnly);
    gl.bindVertexArray(this.mesh.vao);
    const set = f => {
      gl.uniform3fv(P.u.uPos, f.pos);
      gl.uniform4f(P.u.uMove, f.yaw, f.pitch, f.phase, f.size);
      gl.uniform1f(P.u.uBend, f.bend); gl.uniform1f(P.u.uAmp, f.amp);
      gl.uniform1f(P.u.uSeed, f.seed); gl.uniform1f(P.u.uGirth, f.girth);
      gl.uniform1i(P.u.uType, f.type);
      gl.uniform3fv(P.u.uC1, f.c1); gl.uniform3fv(P.u.uC2, f.c2);
      gl.uniform1f(P.u.uSelected, f === this.selected ? 1 : 0);
    };
    /* เรียงจากลึกไปตื้นเพื่อให้ครีบโปร่งแสงซ้อนถูกต้อง */
    for (const f of [...this.list].sort((a, b) => a.pos[1] - b.pos[1])) {
      set(f);
      gl.disable(gl.BLEND); gl.depthMask(true);
      gl.drawElements(gl.TRIANGLES, this.bodyCount, gl.UNSIGNED_INT, 0);
      if (depthOnly) continue;
      gl.enable(gl.BLEND); gl.depthMask(false);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.drawElements(gl.TRIANGLES, this.finCount, gl.UNSIGNED_INT, this.bodyCount * 4);
    }
    gl.disable(gl.BLEND); gl.depthMask(true);
  }
  dispose() {
    const gl = this.gl;
    gl.deleteProgram(this.prog.p); gl.deleteVertexArray(this.mesh.vao);
    this.mesh.buffers.forEach(b => gl.deleteBuffer(b));
  }
};
})();
