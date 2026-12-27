/* gl.js : ตัวช่วย WebGL2 และคณิตศาสตร์ (ไม่มีไลบรารีภายนอก) */
window.KOI = window.KOI || {};
(() => {
const K = window.KOI;
K.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
K.lerp = (a, b, t) => a + (b - a) * t;
K.rand = (a = 0, b = 1) => a + Math.random() * (b - a);

K.rng = seed => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* รูปทรงบ่อ: ต้องตรงกับฟังก์ชันใน GLSL ด้านล่าง */
K.POND = { a: 11, b: 8 };
K.shore = th => 1 + 0.07 * Math.sin(3 * th + 1) + 0.045 * Math.sin(5 * th + 2.3);
K.rn = (x, z) => {
  const u = x / K.POND.a, v = z / K.POND.b;
  return Math.hypot(u, v) / K.shore(Math.atan2(v, u));
};
K.shorePoint = (th, k) => {
  const r = K.shore(th) * k;
  return [Math.cos(th) * r * K.POND.a, Math.sin(th) * r * K.POND.b];
};
K.depth = (x, z) => {
  const t = K.clamp((K.rn(x, z) - 0.3) / 0.72, 0, 1);
  const s = t * t * (3 - 2 * t);
  return 0.3 + (2.35 + 0.35 * Math.sin(x * 0.35 + 1) * Math.cos(z * 0.45)) * (1 - s);
};

K.GLSL = `
precision highp float;
precision highp int;
const vec2 POND = vec2(11.0, 8.0);
const vec3 SUN = normalize(vec3(0.46, 0.74, -0.49));
precision highp sampler2DShadow;
uniform sampler2DShadow uShadowMap; uniform mat4 uSunVP; uniform int uDepthOnly;
uniform vec3 uTint, uFogColor; uniform float uSunI, uFog;
float shore(float th){ return 1.0 + 0.07*sin(3.0*th+1.0) + 0.045*sin(5.0*th+2.3); }
float pondR(vec2 p){ vec2 q = p/POND; return length(q)/shore(atan(q.y, q.x + 1e-5)); }
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<4;i++){ s += a*noise(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
/* ลายแสงหักเหใต้น้ำ */
float caustic(vec2 p, float t){
  vec2 q = p + vec2(noise(p*0.7 + t*0.23), noise(p*0.7 - t*0.19 + 7.3))*1.5;
  float a = 1.0 - abs(noise(q*1.35 + vec2(t*0.31, 0.0))*2.0 - 1.0);
  float b = 1.0 - abs(noise(q*1.55 - vec2(0.0, t*0.27))*2.0 - 1.0);
  return pow(a*b, 4.0);
}
/* เงาใบไม้จากต้นไม้ริมบ่อ (มุมซ้ายบนและขวาล่าง) */
float canopy(vec2 p, float t){
  vec2 sway = vec2(sin(t*0.5 + p.y*0.3), cos(t*0.4 + p.x*0.25))*0.18;
  vec2 q = p + sway;
  float m = max(1.0 - length((q - vec2(-9.0,-6.5))/vec2(9.0,7.0)), 0.8 - length((q - vec2(11.0,6.0))/vec2(7.0,6.0)));
  float leaf = fbm(q*0.85) + fbm(q*2.2)*0.35;
  return smoothstep(0.0, 0.45, m) * smoothstep(0.55, 0.72, leaf);
}
/* เงาจริงจาก shadow map (กรอง 5 จุดให้ขอบนุ่ม) */
float sunLit(vec3 w){
  vec4 c = uSunVP*vec4(w,1.0); vec3 p = c.xyz/c.w*0.5+0.5;
  if(any(lessThan(p, vec3(0.0))) || any(greaterThan(p, vec3(1.0)))) return 1.0;
  p.z -= 0.0014;
  float e = 1.4/float(textureSize(uShadowMap,0).x);
  return (texture(uShadowMap,p)*2.0 + texture(uShadowMap,p+vec3(e,e*0.4,0)) + texture(uShadowMap,p+vec3(-e*0.4,e,0))
        + texture(uShadowMap,p+vec3(-e,-e*0.4,0)) + texture(uShadowMap,p+vec3(e*0.4,-e,0)))/6.0;
}
float shadeAt(vec3 w, float t){ return 1.0 - (1.0 - max(1.0 - sunLit(w), canopy(w.xz, t)*0.35))*uSunI; }

vec3 grade(vec3 c){
  c = c*1.07/(1.0 + max(c - 0.7, 0.0)*0.55);
  float l = dot(c, vec3(0.299,0.587,0.114));
  c = mix(vec3(l), c, 1.1);
  c = max(c*c*(3.0-2.0*c)*0.3 + c*0.7, 0.0)*uTint;
  return mix(c, uFogColor, uFog);
}
`;

K.program = (gl, vs, fs) => {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\n' + K.GLSL + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
      throw new Error('Shader: ' + gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  const v = make(gl.VERTEX_SHADER, vs), f = make(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error('Link: ' + gl.getProgramInfoLog(p));
  gl.deleteShader(v); gl.deleteShader(f);
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
};

K.env = { tint: [1, 1, 1], fogColor: [.6, .66, .7], sun: 1, fog: 0 };
K.lightUniforms = (gl, P, depthOnly) => {
  const E = K.env;
  gl.uniform3fv(P.u.uTint, E.tint); gl.uniform3fv(P.u.uFogColor, E.fogColor);
  gl.uniform1f(P.u.uSunI, E.sun); gl.uniform1f(P.u.uFog, E.fog);
  const L = K.light;
  gl.uniformMatrix4fv(P.u.uSunVP, false, L.vp);
  gl.uniform1i(P.u.uShadowMap, 3);
  gl.uniform1i(P.u.uDepthOnly, depthOnly ? 1 : 0);
};

/* shadow map ของดวงอาทิตย์ */
K.makeShadow = (gl, size) => {
  const tex = d => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, d, d);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const map = tex(size), dummy = tex(1), fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.activeTexture(gl.TEXTURE0);
  const s = K.norm([.46, .74, -.49]);
  const view = K.mat.lookAt([s[0] * 55, s[1] * 55, s[2] * 55], [0, 0, 0], [0, 0, -1]);
  const h = 34, n = 10, f = 100;
  const ortho = new Float32Array([1 / h, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
  return { map, dummy, fbo, size, vp: K.mat.mul(ortho, view),
    dispose() { gl.deleteTexture(map); gl.deleteTexture(dummy); gl.deleteFramebuffer(fbo); } };
};

/* attribs: [{loc, size, data, div}] */
K.mesh = (gl, attribs, index) => {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffers = attribs.map(a => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a.data), a.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(a.loc);
    gl.vertexAttribPointer(a.loc, a.size, gl.FLOAT, false, 0, 0);
    if (a.div) gl.vertexAttribDivisor(a.loc, a.div);
    return b;
  });
  let count = attribs[0].data.length / attribs[0].size;
  if (index) {
    const b = gl.createBuffer(); buffers.push(b);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW);
    count = index.length;
  }
  gl.bindVertexArray(null);
  return { vao, buffers, count };
};

K.mat = {
  perspective(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f);
    return m;
  },
  lookAt(e, c, up) {
    const z = K.norm(e.map((v, i) => v - c[i])), x = K.norm(K.cross(up, z)), y = K.cross(z, x);
    const d = a => -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]);
  },
  mul(a, b) {
    const m = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) m[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return m;
  },
  invert(m) {
    const a = [];
    for (let r = 0; r < 4; r++) a.push([m[r], m[4 + r], m[8 + r], m[12 + r], +(r === 0), +(r === 1), +(r === 2), +(r === 3)]);
    for (let c = 0; c < 4; c++) {
      let p = c;
      for (let r = c + 1; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
      [a[c], a[p]] = [a[p], a[c]];
      const d = a[c][c];
      for (let k = 0; k < 8; k++) a[c][k] /= d;
      for (let r = 0; r < 4; r++) if (r !== c) {
        const f = a[r][c];
        for (let k = 0; k < 8; k++) a[r][k] -= f * a[c][k];
      }
    }
    const o = new Float32Array(16);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c];
    return o;
  }
};
K.norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
K.cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
})();
