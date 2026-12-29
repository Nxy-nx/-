/* water.js : จำลองคลื่น (wave equation) และเชดเดอร์ผิวน้ำ */
(() => {
const K = window.KOI;

const VS = `
out vec2 vUv;
void main(){
  vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  vUv = p; gl_Position = vec4(p*2.0-1.0, 0.0, 1.0);
}`;
const FS = `
in vec2 vUv;
uniform sampler2D uUnder, uRefl; uniform highp sampler2D uRipple;
uniform mat4 uInv, uVP; uniform vec3 uEye; uniform float uTime, uRain;
uniform vec2 uHalf, uTexel;
out vec4 o;
float rainPulse(vec2 p, float t){
  vec2 cell = floor(p * 1.35);
  vec2 local = fract(p * 1.35) - 0.5;
  float phase = fract(t * 1.25 + hash(cell));
  float dist = length(local);
  float ringDelta = (dist - phase * 0.70) * 25.0;
  float ring = exp(-ringDelta * ringDelta) * (1.0 - phase);
  float dimple = exp(-dist * dist * 62.0) * (1.0 - smoothstep(0.0, 0.18, phase));
  return (ring * 0.024 - dimple * 0.013);
}
float wind(vec2 p){
  float t = uTime;
  float gust = 0.55 + 0.9*noise(p*0.16 - vec2(t*0.09, t*0.05));
  vec2 w = p + vec2(noise(p*0.6+t*0.11), noise(p*0.6-t*0.13+4.0))*0.8;
  return (noise(w*0.8 + vec2(t*0.22, t*0.13))*0.026
       + noise(w*1.8 - vec2(t*0.34, -t*0.22))*0.012
       + noise(w*4.3 + vec2(-t*0.55, t*0.6))*0.0045*gust
       + noise(w*9.0 + vec2(t*0.9, t*0.7))*0.0015*gust
       + sin(dot(w, vec2(1.7,1.1)) - t*2.0)*0.0022);
}
void main(){
  vec4 far = uInv*vec4(vUv*2.0-1.0, 1.0, 1.0);
  vec3 dir = normalize(far.xyz/far.w - uEye);
  vec3 P = uEye + dir*(-uEye.y/min(dir.y,-0.05));
  float r = pondR(P.xz);
  if(r > 1.09){
    /* พื้นสวนรอบบ่อ: มอสและดินเข้ม */
    float m = fbm(P.xz*0.9), f = noise(P.xz*11.0);
    vec3 g = mix(vec3(0.060,0.058,0.046), vec3(0.11,0.18,0.045), smoothstep(0.38,0.66,m));
    g *= 0.6 + f*0.5 + noise(P.xz*37.0)*0.35;
    g *= vec3(0.5,0.62,0.8) + vec3(1.15,0.95,0.6)*(1.0 - shadeAt(P, uTime));
    o = vec4(grade(g), 1.0); return;
  }
  vec2 uv = P.xz/(uHalf*2.0)+0.5;
  float hl = texture(uRipple, uv-vec2(uTexel.x,0)).r, hr = texture(uRipple, uv+vec2(uTexel.x,0)).r;
  float hd = texture(uRipple, uv-vec2(0,uTexel.y)).r, hu = texture(uRipple, uv+vec2(0,uTexel.y)).r;
  vec2 cell = uHalf*2.0*uTexel;
  vec2 slope = vec2((hr-hl)/(2.0*cell.x), (hu-hd)/(2.0*cell.y))*0.8;
  const float e = 0.09;
  float w0 = wind(P.xz);
  slope += vec2(wind(P.xz+vec2(e,0))-w0, wind(P.xz+vec2(0,e))-w0)/e;
  /* Fine concentric rings from countless tiny rain impacts across the pond. */
  if (uRain > 0.02) {
    float rL = rainPulse(P.xz-vec2(e,0.0), uTime);
    float rR = rainPulse(P.xz+vec2(e,0.0), uTime);
    float rD = rainPulse(P.xz-vec2(0.0,e), uTime);
    float rU = rainPulse(P.xz+vec2(0.0,e), uTime);
    slope += vec2(rR-rL, rU-rD) / (2.0*e) * uRain;
  }
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));

  /* หักเห: เลื่อนภาพใต้น้ำตามความชันของผิวน้ำ */
  float d0 = texture(uUnder, vUv).a*4.0;
  vec4 c0 = uVP*vec4(P, 1.0);
  vec4 c1 = uVP*vec4(P + vec3(-slope.x, 0.0, -slope.y)*min(d0,1.4)*0.5, 1.0);
  vec2 off = (c1.xy/c1.w - c0.xy/c0.w)*0.5;
  vec4 u = texture(uUnder, clamp(vUv+off, 0.001, 0.999));
  u.r = texture(uUnder, clamp(vUv+off*0.93, 0.001, 0.999)).r; /* แยกสีเล็กน้อยตามการหักเห */
  u.b = texture(uUnder, clamp(vUv+off*1.07, 0.001, 0.999)).b;
  float d = u.a*4.0;

  /* ดูดกลืนแสงตามความลึก */
  vec3 trans = exp(-d*vec3(0.34,0.14,0.15));
  vec3 deep = vec3(0.004,0.048,0.052);
  vec3 col = u.rgb*trans + deep*(1.0-exp(-d*0.55));

  /* เงาสะท้อน: ท้องฟ้า + ภาพสะท้อนจริงของต้นไม้ หิน โคม */
  vec3 V = -dir, R = reflect(dir, n);
  float fres = 0.025 + 0.975*pow(1.0-max(dot(V,n),0.0), 5.0);
  vec2 q = P.xz + R.xz/max(R.y,0.15)*5.0;
  float cloud = smoothstep(0.42,0.75, fbm(q*0.09 + uTime*0.006));
  vec3 sky = mix(vec3(0.28,0.46,0.64), vec3(0.82,0.88,0.92), cloud);
  float skyAmt = clamp(fres + 0.025 + cloud*0.09 + max(slope.x - slope.y, 0.0)*0.35, 0.0, 0.6);
  col = mix(col, sky, skyAmt);
  vec4 m = texture(uRefl, clamp(vUv + off*0.4 + slope*vec2(0.09,-0.09), 0.001, 0.999));
  col = mix(col, m.rgb/max(m.a,0.001)*0.75, m.a*clamp(fres + 0.38, 0.0, 0.7));

  /* ประกายแดด (ไม่เกิดในเงา) */
  float spec = max(dot(R, SUN), 0.0);
  float open = 1.0 - shadeAt(P, uTime)*0.9;
  float spark = smoothstep(0.62,0.9, noise(P.xz*9.0 + uTime*1.4));
  col += uSunI*vec3(1.0,0.92,0.74)*(pow(spec,1800.0)*1.1 + pow(spec,90.0)*0.03 + pow(spec,40.0)*spark*0.22)*open;
  col += vec3(0.22,0.4,0.46)*clamp(length(slope)-0.08, 0.0, 0.5)*0.4;
  if (uRain > 0.02) {
    float rainGlint = max(0.0, rainPulse(P.xz, uTime)) * 26.0 * uRain;
    col += vec3(0.30,0.48,0.52) * rainGlint;
  }
  col *= 1.0 - smoothstep(0.9,1.08,r)*0.55;
  vec2 vg = vUv - 0.5;
  o = vec4(grade(col*1.18 + vec3(0.002,0.006,0.005))*(1.0 - dot(vg,vg)*0.22), 1.0);
}`;

K.Water = class {
  constructor(gl, size) {
    this.gl = gl;
    this.prog = K.program(gl, VS, FS);
    this.vao = gl.createVertexArray();
    this.halfX = K.POND.a * 1.2; this.halfZ = K.POND.b * 1.2;
    this.tex = null;
    this.resizeSim(size);
  }
  resizeSim(w) {
    const gl = this.gl;
    this.w = w; this.h = Math.round(w * this.halfZ / this.halfX);
    this.cur = new Float32Array(this.w * this.h);
    this.prev = new Float32Array(this.w * this.h);
    if (this.tex) gl.deleteTexture(this.tex);
    this.tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, this.w, this.h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.acc = 0;
  }
  cell(x, z) {
    return [(x / (this.halfX * 2) + .5) * this.w, (z / (this.halfZ * 2) + .5) * this.h];
  }
  drop(x, z, radius, strength) {
    const [cx, cy] = this.cell(x, z);
    const rc = Math.max(1.5, radius / (this.halfX * 2) * this.w);
    const x0 = Math.max(1, Math.floor(cx - rc)), x1 = Math.min(this.w - 2, Math.ceil(cx + rc));
    const y0 = Math.max(1, Math.floor(cy - rc)), y1 = Math.min(this.h - 2, Math.ceil(cy + rc));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const d = Math.hypot(i - cx, j - cy) / rc;
      if (d >= 1.15) continue;
      /* A small central dimple plus a raised outer lip creates a readable ring wave. */
      const center = Math.exp(-d * d * 12.0);
      const rim = Math.exp(-Math.pow((d - 0.68) / 0.18, 2.0));
      this.cur[j * this.w + i] += strength * (rim * 0.42 - center * 0.82);
    }
  }
  height(x, z) {
    const [cx, cy] = this.cell(x, z);
    const i = K.clamp(cx | 0, 1, this.w - 2), j = K.clamp(cy | 0, 1, this.h - 2);
    return this.cur[j * this.w + i];
  }
  gradient(x, z) {
    return [this.height(x + .25, z) - this.height(x - .25, z), this.height(x, z + .25) - this.height(x, z - .25)];
  }
  step() {
    const { w, h, cur, prev } = this;
    for (let j = 1; j < h - 1; j++) for (let i = 1, p = j * w + 1; i < w - 1; i++, p++) {
      prev[p] = ((cur[p - 1] + cur[p + 1] + cur[p - w] + cur[p + w]) * .5 - prev[p]) * .984;
    }
    this.cur = prev; this.prev = cur;
  }
  update(dt) {
    this.acc = Math.min(this.acc + dt, .1);
    const rate = 1 / (this.w >= 200 ? 60 : 45);
    while (this.acc >= rate) { this.step(); this.acc -= rate; }
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.w, this.h, gl.RED, gl.FLOAT, this.cur);
  }
  draw(underTex, reflTex, vp, inv, eye, t, rain = 0) {
    const gl = this.gl, P = this.prog;
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, underTex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, reflTex);
    gl.uniform1i(P.u.uRefl, 2);
    K.lightUniforms(gl, P);
    gl.uniform1i(P.u.uRipple, 0); gl.uniform1i(P.u.uUnder, 1);
    gl.uniformMatrix4fv(P.u.uInv, false, inv);
    gl.uniformMatrix4fv(P.u.uVP, false, vp);
    gl.uniform3fv(P.u.uEye, eye);
    gl.uniform1f(P.u.uTime, t);
    gl.uniform1f(P.u.uRain, rain);
    gl.uniform2f(P.u.uHalf, this.halfX, this.halfZ);
    gl.uniform2f(P.u.uTexel, 1 / this.w, 1 / this.h);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }
  dispose() {
    this.gl.deleteProgram(this.prog.p); this.gl.deleteTexture(this.tex); this.gl.deleteVertexArray(this.vao);
  }
};
})();
