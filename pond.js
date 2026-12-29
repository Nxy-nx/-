/* pond.js : พื้นบ่อ กรวด หิน พืชน้ำ ใบบัว ดอกบัว ใบเมเปิล และอาหารปลา */
(() => {
const K = window.KOI;

/* ---------- เรขาคณิต ---------- */
function blob(seed, lon, lat, rough) {
  const r = K.rng(seed), bumps = [];
  for (let i = 0; i < 9; i++) bumps.push([...K.norm([r() - .5, r() - .5, r() - .5]), (r() - .45) * rough]);
  const pos = [], idx = [];
  for (let j = 0; j <= lat; j++) for (let i = 0; i <= lon; i++) {
    const ph = j / lat * Math.PI, th = (i % lon) / lon * Math.PI * 2;
    const d = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
    let k = 1;
    for (const b of bumps) k += b[3] * Math.pow(Math.max(0, d[0] * b[0] + d[1] * b[1] + d[2] * b[2]), 3);
    pos.push(d[0] * k, d[1] * k, d[2] * k);
  }
  for (let j = 0; j < lat; j++) for (let i = 0; i < lon; i++) {
    const a = j * (lon + 1) + i, b = a + lon + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return { pos, idx };
}
/* หินขอบบ่อ: ผิวขรุขระหลายความถี่ + หน้าตัดเรียบแบบหินแตก (คำนวณครั้งเดียวตอนสร้าง) */
function rock(seed, lon, lat) {
  const g = blob(seed, lon, lat, .45), r = K.rng(seed * 31 + 7), cuts = [];
  const h = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed) * 43758.5453; return v - Math.floor(v); };
  const mix = (a, b, t) => a + (b - a) * t;
  const vn = (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = v => v * v * (3 - 2 * v);
    const u = s(x - i), v = s(y - j), w = s(z - k), L = (dj, dk) => mix(h(i, j + dj, k + dk), h(i + 1, j + dj, k + dk), u);
    return mix(mix(L(0, 0), L(1, 0), v), mix(L(0, 1), L(1, 1), v), w);
  };
  for (let i = 0; i < 9; i++) cuts.push([...K.norm([r() - .5, r() * .9 - .3, r() - .5]), .72 + r() * .24]);
  const P = g.pos;
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i], y = P[i + 1], z = P[i + 2];
    const k = 1 + (vn(x * 1.7, y * 1.7, z * 1.7) - .5) * .34 + (vn(x * 4.3, y * 4.3, z * 4.3) - .5) * .15 + (vn(x * 9, y * 9, z * 9) - .5) * .06;
    x *= k; y *= k; z *= k;
    for (const c of cuts) {
      const e = x * c[0] + y * c[1] + z * c[2] - c[3];
      if (e > 0) { x -= c[0] * e * .85; y -= c[1] * e * .85; z -= c[2] * e * .85; }
    }
    P[i] = x; P[i + 1] = y; P[i + 2] = z;
  }
  return g;
}
function disc(n, rings, notch) {
  const pos = [], idx = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= n; i++) {
    const th = notch / 2 + i / n * (Math.PI * 2 - notch), r = j / rings;
    pos.push(Math.cos(th) * r, 0.03 * Math.pow(r, 4) * (1 + Math.sin(th * 7)), Math.sin(th) * r);
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + n + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { pos, idx };
}
function petals(layers) {
  const pos = [], idx = [];
  layers.forEach(([n, len, lift, off]) => {
    for (let i = 0; i < n; i++) {
      const th = (i + off) / n * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), w = len * 0.24, b = pos.length / 3;
      pos.push(0, 0, 0,
        c * len * .55 - s * w, lift * .45, s * len * .55 + c * w,
        c * len, lift, s * len,
        c * len * .55 + s * w, lift * .45, s * len * .55 - c * w);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  });
  return { pos, idx };
}
function maple() {
  /* [มุมองศา, รัศมี] ห้าแฉกพร้อมก้าน */
  const o = [[0,1.2],[16,.62],[24,.72],[36,.4],[62,1.02],[78,.56],[92,.66],[108,.34],[140,.68],[160,.3],[178,.22],[180,.85],[182,.22],[200,.3],[220,.68],[252,.34],[268,.66],[282,.56],[298,1.02],[324,.4],[336,.72],[344,.62]];
  const pos = [0, 0, 0], idx = [];
  for (const [deg, r] of o) pos.push(Math.cos(deg * Math.PI / 180) * r, 0.02 + 0.08 * r * r * 0.5, Math.sin(deg * Math.PI / 180) * r);
  for (let i = 0; i < o.length; i++) idx.push(0, 1 + i, 1 + (i + 1) % o.length);
  return { pos, idx };
}
function blade() {
  const pos = [], idx = [], n = 7;
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = 0.07 * (1 - t * t) + 0.008;
    pos.push(-w, t, 0, w, t, 0);
  }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return { pos, idx };
}

/* ท่อเรียว (กิ่งไม้) ต่อเข้า geometry เดียวกัน */
function tube(g, a, b, r0, r1, n = 8) {
  const d = K.norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const u = K.norm(K.cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = K.cross(d, u);
  const base = g.pos.length / 3;
  for (const [p, r] of [[a, r0], [b, r1]]) for (let i = 0; i <= n; i++) {
    const t = i / n * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r;
    g.pos.push(p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s);
  }
  for (let i = 0; i < n; i++) {
    const p = base + i, q = p + n + 1;
    g.idx.push(p, p + 1, q, p + 1, q + 1, q);
  }
}
/* กระจุกใบสน */
function tuft() {
  const pos = [], idx = [], r = K.rng(99);
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2, len = .7 + r() * .4, up = .1 + r() * .5, c = Math.cos(a), s = Math.sin(a), b = pos.length / 3;
    pos.push(-s * .06, 0, c * .06, s * .06, 0, -c * .06, c * len, up, s * len);
    idx.push(b, b + 1, b + 2);
  }
  return { pos, idx };
}
const one = c => [{ a: [0, 0, 0, 0], b: [1, 1, 1, .5], c }];
K.geo = { tube, tuft, maple, blob, one };
/* ยอดไม้: [x, y, z, รัศมี] */
K.MAPLES = [[-11.2, 3.4, -6.9, 2.6], [-8.6, 2.7, -8.1, 1.8], [-12.8, 2.8, -4.3, 1.7], [12.2, 2.6, 7, 2], [10, 2.1, 8.2, 1.3]];
const PINES = [[11.1, 3.1, -6.9, 1.8], [12.7, 2.1, -4.9, 1.3], [8.8, 2.2, -8.3, 1.3], [-12.6, 1.8, 7, 1.3], [-11, 1.2, 8.4, .9]];
const LANTERN = [-11.7, 0, 3.7];

K.leafScale = q => K.clamp(Math.sqrt(175 / q.foliage), .9, 1.9);

/* ---------- เชดเดอร์ ---------- */
/* 11=ไม้ 12=กระเบื้องหลังคา 13=กระดาษโชจิ 14=ปูน/เสื่อ
   ชนิด 0=หิน 1=ใบบัว 2=พืชน้ำ 3=ดอกบัว 4=เกสร 5=อาหาร 6=กิ่งไม้ 7=พุ่มใบ 8=ใบไม้ร่วง 9=โคมหิน 10=แสงในโคม */
const OBJ_VS = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 iA; /* x,y,z,yaw */
layout(location=2) in vec4 iB; /* sx,sy,sz,seed */
layout(location=3) in vec3 iC; /* color */
uniform mat4 uVP; uniform float uTime; uniform int uKind;
uniform highp sampler2D uRipple; uniform vec2 uHalf;
out vec3 vW; out vec3 vC; out vec3 vL; out float vSeed; out vec3 vNs;
void main(){
  vec3 p = aPos * iB.xyz;
  if(uKind==7 || uKind==8){ /* iB.x=ขนาด iB.y=มุมเอียง */
    p = aPos * iB.x;
    float ct = cos(iB.y), st = sin(iB.y);
    p.yz = vec2(ct*p.y - st*p.z, st*p.y + ct*p.z);
  }
  float c = cos(iA.w), s = sin(iA.w);
  if(uKind==2){
    float t = aPos.y;
    p.x += sin(uTime*0.9 + iB.w*6.28 + t*2.0)*0.22*t*t*iB.y;
    p.z += t*t*(iB.w-0.5)*0.9*iB.y + cos(uTime*0.7+iB.w*9.0)*0.15*t*t;
  }
  p.xz = mat2(c, s, -s, c) * p.xz;
  p += iA.xyz;
  if(uKind==7){
    float w = sin(uTime*1.1 + iB.w*6.0 + iA.x*0.7);
    p.x += w*0.07; p.y += sin(uTime*1.7 + iB.w*20.0)*0.035; p.z += w*0.04;
  }
  if(uKind==1 || uKind==3 || uKind==4){
    float h = texture(uRipple, p.xz/(uHalf*2.0)+0.5).r;
    p.y += h*0.45 + sin(uTime*1.1 + iB.w*20.0)*0.006;
  }
  vec3 ns = aPos / (iB.xyz + 1e-4); ns.xz = mat2(c, s, -s, c) * ns.xz;
  vW = p; vC = iC; vL = aPos; vSeed = iB.w; vNs = ns;
  gl_Position = uVP * vec4(p, 1.0);
}`;
const OBJ_FS = `
in vec3 vW; in vec3 vC; in vec3 vL; in float vSeed; in vec3 vNs;
uniform float uTime; uniform int uKind; uniform int uUnder; uniform vec3 uEye;
out vec4 o;
void main(){
  if(uDepthOnly==1){ o = vec4(0.0); return; }
  if(uUnder==1 && vW.y > 0.04) discard;
  if(uUnder==0 && vW.y < -0.01) discard;
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
  vec3 V = normalize(uEye - vW);
  if(dot(n,V) < 0.0) n = -n;
  float crack = 0.0;
  if(uKind==0){
    vec3 k = vW*7.0;
    vec3 bump = vec3(noise(k.yz), noise(k.zx+9.0), noise(k.xy+17.0)) - 0.5;
    n = normalize(mix(n, normalize(vNs), 0.3) + bump*0.75);
  }
  vec3 col = vC;
  float diff = max(dot(n, SUN), 0.0);
  float wet = 0.0;
  if(uKind==0){
    vec2 q = vL.xz*3.0 + vL.y*2.0 + vSeed*40.0;
    float g = fbm(q*1.6), fine = noise(q*14.0), grain = noise(vW.xz*31.0 + vW.y*23.0);
    col *= 0.6 + g*0.7 + (fine-0.5)*0.3;
    col = mix(col, col*vec3(1.22,1.06,0.86), smoothstep(0.45,0.7,noise(q*0.8+3.0)));   /* คราบสีสนิม */
    float layer = noise(vec2(vW.y*16.0 + noise(vW.xz*2.0)*3.5, vSeed*20.0));          /* ชั้นหิน */
    col *= 0.86 + layer*0.28;
    crack = 1.0 - smoothstep(0.0, 0.05, abs(noise(q*2.3 + fine*0.5) - 0.5));           /* รอยร้าว */
    col *= 1.0 - crack*0.42*smoothstep(0.3,0.6,noise(q*0.9+11.0));
    col += (smoothstep(0.76,0.95,grain)*0.13 - smoothstep(0.24,0.05,grain)*0.07);      /* เกล็ดแร่ */
    float lichen = smoothstep(0.66,0.74,noise(q*3.1+21.0)*0.7 + fine*0.3) * smoothstep(0.1,0.6,n.y);
    col = mix(col, vec3(0.46,0.5,0.38), lichen*0.55);
    float moss = smoothstep(0.5, 0.68, fbm(q*0.9+5.0)) * smoothstep(0.35, 0.9, n.y);
    col = mix(col, mix(vec3(0.07,0.13,0.025), vec3(0.24,0.33,0.07), fine)*(0.7+grain*0.6), moss*0.9);
    if(uUnder==0){ wet = 1.0 - smoothstep(0.03, 0.2, vW.y + (g-0.5)*0.09); col *= 1.0 - wet*0.6; }
  } else if(uKind==1){
    float r = length(vL.xz), a = atan(vL.z, vL.x);
    float vein = pow(abs(cos(a*9.0)), 40.0)*smoothstep(0.05,0.5,r);
    col *= 0.8 + fbm(vL.xz*5.0+vSeed*9.0)*0.45;
    col += vec3(0.07,0.11,0.02)*vein;
    col = mix(col, vec3(0.19,0.14,0.04), smoothstep(0.86,1.0,r)*0.7);
  } else if(uKind==3){
    col = mix(vec3(0.98,0.93,0.9), vC, smoothstep(0.15,0.62,length(vL.xz)));
    diff = 0.55 + 0.45*diff;
  } else if(uKind==4){
    col *= 0.8 + noise(vL.xz*7.0)*0.4;
  } else if(uKind==6){
    col *= 0.6 + noise(vec2(atan(vW.z, vW.x)*40.0, vW.y*9.0))*0.5 + fbm(vW.xz*6.0)*0.4;
  } else if(uKind==7 || uKind==8){
    col *= 0.82 + noise(vL.xz*5.0 + vSeed*30.0)*0.35;
    diff = 0.35 + 0.65*abs(dot(n,SUN)); /* ใบบาง แสงทะลุได้ */
  } else if(uKind==9){
    float g = fbm(vW.xz*5.0 + vW.y*4.0);
    col *= 0.65 + g*0.7 + (noise(vW.xy*40.0)-0.5)*0.2;
    col = mix(col, vec3(0.12,0.2,0.05), smoothstep(0.55,0.75,fbm(vW.xz*2.2+vW.y))*0.6);
  }
  if(uKind==11){
    float g = noise(vec2((vW.x+vW.z)*1.4, vW.y*22.0 + vW.z*9.0));
    float plank = smoothstep(0.02,0.0,abs(fract((vW.x + vW.y*0.3)*1.6)-0.5)-0.48);
    col *= 0.75 + g*0.5 - plank*0.25;
  } else if(uKind==12){
    float across = abs(n.z) > abs(n.x) ? vW.x : vW.z;
    float rib = abs(fract(across*2.2)-0.5)*2.0;
    float course = fract(vW.y*4.5);
    col *= 0.55 + 0.75*smoothstep(0.15,0.85,rib) - 0.18*smoothstep(0.75,1.0,course) + noise(vec2(across*3.0, vW.y*5.0))*0.18;
    diff = diff*0.8 + 0.2;
  } else if(uKind==14){
    col *= 0.88 + fbm(vec2(vW.x+vW.z, vW.y*2.0)*1.7)*0.24;
    col *= mix(0.75, 1.0, smoothstep(0.4, 1.4, vW.y));
  }
  float shade = shadeAt(vW + n*0.06, uTime);
  float sun = diff*(1.0 - shade*0.85);
  vec3 lit = col*(vec3(0.20,0.27,0.34)*(0.55+0.45*n.y) + vec3(1.25,1.12,0.92)*sun);
  if(uUnder==1){
    float d = max(-vW.y, 0.0);
    lit += caustic(vW.xz, uTime)*vec3(0.35,0.55,0.45)*max(n.y,0.0)*exp(-d*0.45)*(1.0-shade);
  } else {
    lit += pow(max(dot(reflect(-SUN,n),V),0.0), uKind==1?18.0:40.0)*(uKind==0?0.09+wet*0.55:0.22)*(1.0-shade);
  }
  if(uKind==10) lit = vec3(1.0,0.62,0.24)*(0.95 + 0.08*sin(uTime*5.0));
  if(uKind==13){ /* โชจิ: กระดาษเรืองแสง ตารางไม้ */
    vec2 g = vec2(vW.x/0.54, vW.y/0.6);
    vec2 line = smoothstep(vec2(0.43), vec2(0.47), abs(fract(g)-0.5));
    lit = col*(0.82 + noise(vW.xy*6.0)*0.1)*(1.0 - shade*0.18);
    lit = mix(lit, vec3(0.11,0.06,0.035), max(line.x, line.y));
  }
  if(uUnder==0 && uKind!=10) lit = grade(lit);
  o = vec4(lit, uUnder==1 ? clamp(-vW.y/4.0, 0.0, 1.0) : 1.0);
}`;

const FLOOR_VS = `
layout(location=0) in vec3 aPos;
uniform mat4 uVP; out vec3 vW;
void main(){ vW = aPos; gl_Position = uVP*vec4(aPos,1.0); }`;
const FLOOR_FS = `
in vec3 vW; uniform float uTime;
out vec4 o;
void main(){
  vec2 p = vW.xz;
  /* กรวดแบบเซลล์ */
  vec2 g = p*5.5, gi = floor(g), gf = fract(g);
  float md = 9.0, id = 0.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 c = vec2(x,y);
    vec2 jit = vec2(hash(gi+c), hash(gi+c+31.7));
    float d = length(c + jit - gf);
    if(d < md){ md = d; id = hash(gi+c+7.9); }
  }
  vec3 gravel = mix(vec3(0.07,0.085,0.08), vec3(0.27,0.25,0.19), id*id);
  gravel = mix(gravel, vec3(0.42,0.38,0.29), step(0.93,id));
  gravel *= 1.15 - md*0.75;
  float silt = fbm(p*0.45);
  vec3 col = mix(gravel, vec3(0.045,0.085,0.065)*(0.6+fbm(p*3.0)), smoothstep(0.42,0.68,silt));
  float shade = shadeAt(vW, uTime);
  float d = max(-vW.y, 0.0);
  float c = caustic(p, uTime) + 0.5*caustic(p*1.7+3.0, uTime*1.3);
  vec3 lit = col*(vec3(0.42,0.56,0.6) + vec3(1.2,1.08,0.85)*(1.0-shade));
  lit += vec3(0.42,0.66,0.52)*c*exp(-d*0.42)*(1.0-shade)*0.8;
  lit *= 1.0 - (1.0 - sunLit(vW))*0.2;
  o = vec4(lit, clamp(d/4.0, 0.0, 1.0));
}`;

K.Pond = class {
  constructor(gl, quality) {
    this.gl = gl;
    this.floorProg = K.program(gl, FLOOR_VS, FLOOR_FS);
    this.objProg = K.program(gl, OBJ_VS, OBJ_FS);
    this.meshes = [];
    this.build(quality);
    this.seedLeaves();
  }
  add(geo, items, kind, under, above, dynamic) {
    const A = [], B = [], C = [];
    for (const it of items) { A.push(...it.a); B.push(...it.b); C.push(...it.c); }
    const m = K.mesh(this.gl, [
      { loc: 0, size: 3, data: geo.pos },
      { loc: 1, size: 4, data: A, div: 1, dynamic },
      { loc: 2, size: 4, data: B, div: 1, dynamic },
      { loc: 3, size: 3, data: C, div: 1, dynamic }
    ], geo.idx);
    Object.assign(m, { n: items.length, kind, under, above });
    this.meshes.push(m);
    return m;
  }
  build(q) {
    let r = K.rng(20261227);
    const gl = this.gl, R = (a, b) => a + r() * (b - a);
    const pick = a => a[Math.floor(r() * a.length)];
    /* พื้นบ่อ */
    const pos = [], idx = [], N = 72, M = 26;
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const [x, z] = K.shorePoint(i / N * Math.PI * 2, j / M * 1.14);
      pos.push(x, -K.depth(x, z), z);
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + N + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    this.floor = K.mesh(gl, [{ loc: 0, size: 3, data: pos }], idx);

    /* หินขอบบ่อ 2 ชั้น + หินใต้น้ำ */
    const stone = [[.22, .23, .24], [.3, .3, .29], [.16, .18, .2], [.36, .33, .28], [.25, .22, .19]];
    for (let v = 0; v < 4; v++) {
      const items = [];
      for (let i = v; i < 76; i += 4) {
        const th = i / 76 * Math.PI * 2 + R(-.02, .02);
        const [x, z] = K.shorePoint(th, R(1.045, 1.1));
        const s = R(.55, 1.15) * (r() < .1 ? 1.5 : 1);
        items.push({ a: [x, R(-.08, .12), z, R(0, 6.28)], b: [s, s * R(.45, .7), s * R(.7, 1.05), r()], c: pick(stone) });
      }
      for (let i = v; i < 92; i += 4) {
        const th = i / 92 * Math.PI * 2 + R(-.03, .03);
        const [x, z] = K.shorePoint(th, R(1.17, 1.38));
        const s = R(.6, 1.35);
        items.push({ a: [x, R(-.1, .15), z, R(0, 6.28)], b: [s, s * R(.4, .65), s * R(.7, 1), r()], c: pick(stone) });
      }
      for (let i = 0; i < 7; i++) {
        const th = R(0, 6.28), [x, z] = K.shorePoint(th, R(.55, .93)), s = R(.25, .75);
        items.push({ a: [x, -K.depth(x, z) + s * .2, z, R(0, 6.28)], b: [s, s * .55, s * .8, r()], c: pick(stone) });
      }
      this.add(rock(11 + v * 7, 34, 22), items, 0, true, true);
    }
    /* กรวด (instanced) */
    const peb = [];
    for (let i = 0; i < q.pebbles; i++) {
      const [x, z] = K.shorePoint(R(0, 6.28), Math.sqrt(r()) * 1.02);
      const s = R(.05, .14) * (r() < .03 ? 2.2 : 1), t = R(.6, 1.3);
      peb.push({ a: [x, -K.depth(x, z) + s * .25, z, R(0, 6.28)], b: [s, s * .55, s * R(.7, 1.2), r()], c: pick(stone).map(c => c * t * .9) });
    }
    this.add(blob(5, 7, 5, .3), peb, 0, true, false);

    /* พืชน้ำ */
    const plants = [];
    for (let c = 0; c < 17; c++) {
      const th = R(0, 6.28), [cx, cz] = K.shorePoint(th, R(.72, .96));
      for (let i = 0; i < q.blades; i++) {
        const x = cx + R(-.55, .55), z = cz + R(-.55, .55), d = K.depth(x, z);
        plants.push({ a: [x, -d, z, R(0, 6.28)], b: [R(.6, 1.1), Math.min(d * R(.5, .85), 1.2), 1, r()], c: pick([[.07, .2, .08], [.12, .27, .07], [.05, .16, .11]]) });
      }
    }
    this.add(blade(), plants, 2, true, false);

    /* ใบบัว ดอกบัว */
    r = K.rng(808); /* ให้ตำแหน่งคงเดิมทุกระดับคุณภาพ */
    const pads = [], flowers = [];
    [[-7.2, -3.6, 7], [7.6, 3.2, 6], [6.2, -4.8, 3]].forEach(([cx, cz, n], g) => {
      for (let i = 0; i < n; i++) {
        const x = cx + R(-1.5, 1.5), z = cz + R(-1.1, 1.1);
        if (K.rn(x, z) > .93) continue;
        const s = R(.38, .8);
        pads.push({ a: [x, .012 + i * .002, z, R(0, 6.28)], b: [s, s, s, r()], c: pick([[.08, .22, .08], [.12, .28, .09], [.07, .18, .1]]) });
        if (i === 1 && g < 2) flowers.push({ a: [x + .2, .08, z, R(0, 6.28)], b: [.5, .5, .5, r()], c: g ? [.93, .9, .82] : [.91, .38, .55] });
      }
    });
    this.pads = pads;
    this.add(disc(40, 4, .42), pads, 1, false, true);
    this.add(petals([[11, 1, .28, 0], [8, .74, .48, .5], [6, .46, .55, 0]]), flowers, 3, false, true);
    this.add(petals([[9, .2, .34, 0]]), flowers.map(f => ({ a: f.a, b: f.b, c: [.95, .62, .08] })), 4, false, true);

    this.buildGarden(q);
    this.buildScenery(q);

    /* ใบเมเปิลที่ร่วงและลอยน้ำ */
    this.leafMesh = this.add(maple(), Array.from({ length: 90 }, () => ({ a: [0, -50, 0, 0], b: [0, 0, 0, 0], c: [.6, .1, .03] })), 8, true, true, true);
    this.leafData = [new Float32Array(360), new Float32Array(360), new Float32Array(270)];
    this.foodMesh = this.add(blob(3, 8, 6, .2), Array.from({ length: 80 }, () => ({ a: [0, -50, 0, 0], b: [0, 0, 0, 0], c: [.55, .3, .08] })), 5, false, true, true);
    this.foodData = new Float32Array(80 * 4);
    this.foodScale = new Float32Array(80 * 4);
  }
  buildGarden(q) {
    const r = K.rng(4242), R = (a, b) => a + r() * (b - a), pick = a => a[Math.floor(r() * a.length)];
    const wood = { pos: [], idx: [] };
    const limb = (from, crown, w) => {
      const mid = [(from[0] + crown[0]) / 2 + R(-.5, .5), (from[1] + crown[1]) / 2 + R(.1, .6), (from[2] + crown[2]) / 2 + R(-.5, .5)];
      tube(wood, from, mid, w, w * .65); tube(wood, mid, [crown[0], crown[1] - .25, crown[2]], w * .65, w * .3);
      for (let i = 0; i < 6; i++) tube(wood, mid, [crown[0] + R(-1, 1) * crown[3] * .8, crown[1] + R(-.3, .2), crown[2] + R(-1, 1) * crown[3] * .8], w * .28, .02, 5);
    };
    for (const [root, crowns] of [[[-13.2, 0, -8.6], K.MAPLES.slice(0, 3)], [[14, 0, 8.6], K.MAPLES.slice(3)], [[13.6, 0, -8.4], PINES.slice(0, 3)], [[-13.8, 0, 8.6], PINES.slice(3)]]) {
      const fork = [root[0] * .97, 1.1, root[2] * .97];
      tube(wood, root, fork, .42, .28, 10);
      for (const c of crowns) limb(fork, c, .2);
    }
    this.add(wood, one([.13, .085, .055]), 6, false, true);

    const leaves = [], needles = [];
    const red = [[.5, .035, .02], [.7, .08, .02], [.82, .2, .02], [.86, .36, .04], [.36, .02, .02]];
    const cluster = (list, [cx, cy, cz, rad], n, fn) => {
      for (let i = 0; i < n; i++) {
        const a = R(0, 6.28), d = Math.sqrt(r()) * rad, k = d / rad;
        list.push(fn(cx + Math.cos(a) * d, cy + R(-.35, .35) + (1 - k * k) * rad * .3, cz + Math.sin(a) * d));
      }
    };
    for (const m of K.MAPLES) cluster(leaves, m, Math.round(m[3] * m[3] * q.foliage), (x, y, z) =>
      ({ a: [x, y, z, R(0, 6.28)], b: [R(.16, .28) * K.leafScale(q), R(-.5, .5), 0, r()], c: pick(red) }));
    for (const m of PINES) cluster(needles, m, Math.round(m[3] * m[3] * q.foliage * .5), (x, y, z) =>
      ({ a: [x, y, z, R(0, 6.28)], b: [R(.26, .42) * K.leafScale(q), R(-.25, .25), 0, r()], c: pick([[.035, .13, .07], [.07, .2, .09], [.11, .25, .09]]) }));
    this.add(maple(), leaves, 7, false, true);
    this.add(tuft(), needles, 7, false, true);

    /* โคมหิน (โทโร) */
    const stone = { pos: [], idx: [] }, glow = { pos: [], idx: [] };
    const [lx, , lz] = LANTERN, at = (y) => [lx, y, lz];
    tube(stone, at(-.1), at(.3), .85, .7, 6); tube(stone, at(.3), at(1.35), .3, .26, 10);
    tube(stone, at(1.35), at(1.55), .4, .7, 6); tube(stone, at(1.55), at(1.62), .7, .02, 6);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; tube(stone, [lx + Math.cos(a) * .45, 1.55, lz + Math.sin(a) * .45], [lx + Math.cos(a) * .45, 2.1, lz + Math.sin(a) * .45], .08, .08, 5); }
    tube(glow, at(1.6), at(2.08), .34, .34, 6);
    tube(stone, at(2.08), at(2.18), .7, 1.05, 6); tube(stone, at(2.18), at(2.62), 1.05, .16, 6);
    tube(stone, at(2.62), at(2.72), .16, .24, 8); tube(stone, at(2.72), at(2.95), .24, .02, 8);
    this.add(stone, one([.34, .35, .32]), 9, false, true);
    this.add(glow, one([1, .6, .2]), 10, false, true);
  }
  /* ปล่อยใบไม้จากยอดเมเปิล ให้ลอยไปตกในบ่อ */
  dropLeaf(count = 1, from) {
    const colors = [[.62, .06, .02], [.8, .2, .02], [.86, .46, .04], [.5, .03, .02]];
    for (let i = 0; i < count && this.leaves.length < 88; i++) {
      const m = from || K.MAPLES[Math.floor(Math.random() * K.MAPLES.length)];
      const x = m[0] + K.rand(-1, 1) * m[3] * .6, y = m[1] + K.rand(-.2, .5), z = m[2] + K.rand(-1, 1) * m[3] * .6;
      const [tx, tz] = K.shorePoint(Math.atan2(z, x) + K.rand(-.8, .8), K.rand(.15, .82));
      const fall = K.rand(.55, .9), T = y / fall;
      this.leaves.push({ x, y, z, fall, vx: (tx - x) / T, vz: (tz - z) / T, yaw: K.rand(0, 6.28), tilt: 0,
        phase: K.rand(0, 6.28), size: K.rand(.2, .34), color: colors[Math.floor(Math.random() * colors.length)], life: K.rand(28, 50), water: false });
    }
  }
  seedLeaves() {
    this.leaves = [];
    for (let i = 0; i < 9; i++) {
      this.dropLeaf(1);
      const l = this.leaves[i], [x, z] = K.shorePoint(K.rand(0, 6.28), K.rand(.3, .85));
      Object.assign(l, { x, z, y: .02, water: true, vx: 0, vz: 0, life: K.rand(10, 45) });
    }
  }
  update(dt, t, water, food) {
    const gl = this.gl, [A, B, C] = this.leafData;
    for (let i = this.leaves.length - 1; i >= 0; i--) {
      const l = this.leaves[i];
      if (!l.water) {
        const sway = Math.sin(t * 2.6 + l.phase);
        l.x += (l.vx + Math.cos(l.phase) * sway * .9) * dt;
        l.z += (l.vz + Math.sin(l.phase) * sway * .9) * dt;
        l.y -= l.fall * (1 - .5 * Math.abs(sway)) * dt * 1.25;
        l.yaw += dt * (1.5 + sway); l.tilt = sway * 1.1;
        if (l.y <= .02) {
          if (K.rn(l.x, l.z) > .96) { this.leaves.splice(i, 1); continue; }
          l.water = true; l.y = .02; l.tilt = 0; l.vx *= .15; l.vz *= .15;
          water.drop(l.x, l.z, .45, .09);
        }
      } else {
        l.life -= dt;
        const [gx, gz] = water.gradient(l.x, l.z);
        l.vx += (-gx * 2.5 + Math.sin(t * .11 + l.phase) * .06) * dt;
        l.vz += (-gz * 2.5 + Math.cos(t * .09 + l.phase * 3) * .06) * dt;
        l.vx *= 1 - dt * .6; l.vz *= 1 - dt * .6;
        l.x += l.vx * dt; l.z += l.vz * dt; l.yaw += dt * Math.sin(l.phase) * .25;
        if (K.rn(l.x, l.z) > .93) { l.x *= .995; l.z *= .995; l.vx *= -.5; l.vz *= -.5; }
        /* อิ่มน้ำแล้วค่อย ๆ จม */
        l.y = l.life > 0 ? .02 : .02 + l.life * .12;
        if (l.life < 0) l.tilt = Math.sin(t + l.phase) * .25;
        if (l.life < -7) this.leaves.splice(i, 1);
      }
    }
    B.fill(0);
    this.leaves.forEach((l, i) => {
      A.set([l.x, l.y, l.z, l.yaw], i * 4);
      B.set([l.size * (l.life < 0 ? Math.max(0, 1 + l.life / 7) : 1), l.tilt, 0, (l.phase % 1)], i * 4);
      C.set(l.color, i * 3);
    });
    [A, B, C].forEach((data, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.leafMesh.buffers[k + 1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); });
    const d = this.foodData, s = this.foodScale;
    s.fill(0);
    food.forEach((f, i) => {
      if (i >= 80) return;
      d.set([f.x, f.y, f.z, f.spin], i * 4);
      s.set([.085, .06, .085, f.spin % 1], i * 4);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.foodMesh.buffers[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.foodMesh.buffers[2]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s);
  }
  drawFloor(vp, t) {
    const gl = this.gl, P = this.floorProg;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.uVP, false, vp);
    gl.uniform1f(P.u.uTime, t);
    K.lightUniforms(gl, P);
    gl.bindVertexArray(this.floor.vao);
    gl.drawElements(gl.TRIANGLES, this.floor.count, gl.UNSIGNED_INT, 0);
  }
  drawObjects(under, vp, t, eye, water, depthOnly) {
    const gl = this.gl, P = this.objProg;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.uVP, false, vp);
    gl.uniform1f(P.u.uTime, t);
    gl.uniform3fv(P.u.uEye, eye);
    gl.uniform1i(P.u.uUnder, depthOnly ? 2 : under ? 1 : 0);
    K.lightUniforms(gl, P, depthOnly);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, water.tex);
    gl.uniform1i(P.u.uRipple, 0);
    gl.uniform2f(P.u.uHalf, water.halfX, water.halfZ);
    for (const m of this.meshes) {
      if (!depthOnly && !(under ? m.under : m.above)) continue;
      if (depthOnly && (m.kind === 5 || m.kind === 10)) continue;
      gl.uniform1i(P.u.uKind, m.kind);
      gl.bindVertexArray(m.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, m.n);
    }
  }
  dispose() {
    const gl = this.gl;
    for (const m of [...this.meshes, this.floor]) { gl.deleteVertexArray(m.vao); m.buffers.forEach(b => gl.deleteBuffer(b)); }
    gl.deleteProgram(this.floorProg.p); gl.deleteProgram(this.objProg.p);
    this.meshes = [];
  }
};
})();
