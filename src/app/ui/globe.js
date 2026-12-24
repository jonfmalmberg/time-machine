/* The globe, drawn directly with WebGL. NASA's Blue Marble by day and its city lights by night, with the real position of
   the sun; countries glow by how much there is to hear in the chosen year; borders are lines, so they stay sharp.
   One rectangle is drawn and each pixel works out which point of the Earth it sees. */
const D2R = Math.PI / 180,
  CAM = 3.6,
  FK = Math.sqrt(CAM * CAM - 1);
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uC, uRes; uniform float uR, uLight, uT, uHeatOn, uFade; uniform vec3 uSun; uniform vec4 uRot; uniform float uSel, uHov;
uniform sampler2D uDay, uNight, uIds, uHeat; out vec4 o;
const float PI = 3.14159265, CAM = ${CAM.toFixed(3)}, FK = ${FK.toFixed(6)};
vec3 toWorld(vec3 n){ float y = n.y * uRot.x + n.z * uRot.y, z = -n.y * uRot.y + n.z * uRot.x; return vec3(n.x * uRot.z + z * uRot.w, y, -n.x * uRot.w + z * uRot.z); }
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float idAt(ivec2 t){ ivec2 s = textureSize(uIds, 0); t.x = (t.x + s.x) % s.x; t.y = clamp(t.y, 0, s.y - 1); return floor(texelFetch(uIds, t, 0).r * 255. + .5); }
void main(){
  vec2 q = gl_FragCoord.xy - uC; float f = uR * FK, d = length(q) / uR; vec3 dir = normalize(vec3(q / f, -1.)); vec3 ro = vec3(0., 0., CAM);
  float b = dot(ro, dir), c = CAM * CAM - 1., h = b * b - c; vec3 sunV = vec3(uSun.x * uRot.z - uSun.z * uRot.w, 0., 0.); { float zz = uSun.x * uRot.w + uSun.z * uRot.z; sunV.y = uSun.y * uRot.x - zz * uRot.y; sunV.z = uSun.y * uRot.y + zz * uRot.x; }
  vec3 air = mix(vec3(.36, .60, 1.), vec3(.62, .80, 1.), uLight); float px = 1.5 / uR;
  float e = max(d - 1., 0.); vec2 qn = q / max(length(q), 1.); float lit = clamp(dot(vec3(qn, .15), sunV) * .6 + .55, 0., 1.);
  float halo = exp(-e * 15.) * .55 + exp(-e * 46.) * .55; vec3 col = vec3(0.); float al = 0.;
  { vec3 a = air * halo * mix(.18 + .82 * lit, 1., uLight * .4); float s = 0.;
    if(uLight < .5){ vec3 w = toWorld(dir) * 190.; vec3 cell = floor(w); float k = hash(cell); if(k > .9965){ vec3 r = fract(w) - .5; s = smoothstep(.32, 0., length(r)) * (k - .9965) * 240. * (1. - halo); } }
    col = a + vec3(s) * .75; al = clamp(max(halo * mix(.9, .8, uLight), s), 0., 1.); }
  if(h > 0. || d < 1. + px){ h = max(h, 0.); float tt = -(b) - sqrt(h); vec3 n = normalize(ro + dir * tt); vec3 w = toWorld(n);
    float lat = asin(clamp(w.y, -1., 1.)), lon = atan(w.x, w.z); vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
    vec3 wx = dFdx(w), wy = dFdy(w); float rr = max(w.x * w.x + w.z * w.z, 1e-4), cl = max(sqrt(rr), .02); vec2 gx = vec2((wx.x * w.z - wx.z * w.x) / rr / (2. * PI), -wx.y / cl / PI), gy = vec2((wy.x * w.z - wy.z * w.x) / rr / (2. * PI), -wy.y / cl / PI);
    if(d > .985){ gx = clamp(gx, -.01, .01); gy = clamp(gy, -.01, .01); }
    vec3 day = textureGrad(uDay, uv, gx, gy).rgb; float ci = textureGrad(uNight, uv, gx, gy).r;
    ivec2 sz = textureSize(uIds, 0); vec2 g = uv * vec2(sz) - .5; ivec2 i0 = ivec2(floor(g)); vec2 fr = fract(g); float heat = 0., sel = 0., hov = 0., land = 0.;
    for(int k = 0; k < 4; k++){ ivec2 oo = ivec2(k & 1, k >> 1); float wt = (oo.x == 1 ? fr.x : 1. - fr.x) * (oo.y == 1 ? fr.y : 1. - fr.y), id = idAt(i0 + oo); if(id > 0.){ land += wt; heat += wt * texelFetch(uHeat, ivec2(int(id), 0), 0).r; if(id == uSel) sel += wt; if(id == uHov) hov += wt; } }
    float sd = dot(w, uSun), dayK = mix(smoothstep(-.13, .20, sd), .62 + .38 * smoothstep(-.25, .3, sd), uLight), dif = .42 + .72 * clamp(sd * 1.25 + .1, 0., 1.);
    vec3 base = day * dif; vec3 hv = normalize(uSun + toWorld(normalize(ro - n))); float sp = pow(max(dot(w, hv), 0.), 60.) * (1. - land) * smoothstep(0., .2, sd); base += vec3(1., .93, .8) * sp * .32;
    vec3 nightC = day * vec3(.055, .07, .125) + vec3(.008, .012, .026) + vec3(1., .74, .42) * ci * 1.2; vec3 sf = mix(nightC, base, dayK); sf = mix(sf, sf * .82 + .14, uLight * .75);
    vec3 amber = vec3(1., .63, .15); float hh = heat * uHeatOn; float lum = dot(sf, vec3(.3, .59, .11));
    vec3 lift = mix(sf * (1. + .5 * hh) , amber * (.22 + lum * 1.05), .16 + .5 * hh); sf = mix(sf, lift, smoothstep(0., .08, hh) * land); sf += amber * hh * hh * .10 * land * (1. - dayK * .6);
    sf = mix(sf, vec3(1., .80, .45) * (.42 + lum * .85), sel * .62); sf += vec3(.10) * hov * (1. - sel);
    float fz = pow(1. - clamp(n.z, 0., 1.), 3.2); sf += air * fz * mix(.16 + .62 * clamp(sd * .8 + .45, 0., 1.), .5, uLight * .5);
    float edge = clamp((1. - d) / px + .5, 0., 1.); col = mix(col, sf, edge); al = mix(al, 1., edge); }
  o = vec4(col, al) * uFade; }`;
const LV = `#version 300 es
in vec2 a; in float k; uniform vec2 uC, uRes; uniform float uR; uniform vec4 uRot; out float v; out float kk;
void main(){ float la = a.y * 1.5707963, lo = a.x * 3.14159265; vec3 w = vec3(cos(la) * sin(lo), sin(la), cos(la) * cos(lo)) * 1.0006;
  float z = w.x * uRot.w + w.z * uRot.z; vec3 n = vec3(w.x * uRot.z - w.z * uRot.w, w.y * uRot.x - z * uRot.y, w.y * uRot.y + z * uRot.x);
  float f = uR * ${FK.toFixed(6)}; vec2 s = uC + f * n.xy / (${CAM.toFixed(3)} - n.z); v = smoothstep(${(1 / CAM).toFixed(4)}, ${(1 / CAM + 0.16).toFixed(4)}, n.z); kk = k; gl_Position = vec4(s / uRes * 2. - 1., n.z < ${(1 / CAM).toFixed(4)} ? 2. : 0., 1.); }`;
const LF = `#version 300 es
precision mediump float; in float v; in float kk; uniform vec4 uCol; out vec4 o; void main(){ float a = uCol.a * v * mix(.55, 1., kk); o = vec4(uCol.rgb * a, a); }`;
const PV = `#version 300 es
in vec2 a; in float k; uniform vec2 uC, uRes; uniform float uR, uDpr; uniform vec4 uRot; out float v;
void main(){ float la = a.y * ${D2R}, lo = a.x * ${D2R}; vec3 w = vec3(cos(la) * sin(lo), sin(la), cos(la) * cos(lo)) * 1.001; float z = w.x * uRot.w + w.z * uRot.z; vec3 n = vec3(w.x * uRot.z - w.z * uRot.w, w.y * uRot.x - z * uRot.y, w.y * uRot.y + z * uRot.x);
  float f = uR * ${FK.toFixed(6)}; vec2 s = uC + f * n.xy / (${CAM.toFixed(3)} - n.z); v = smoothstep(${(1 / CAM).toFixed(4)}, ${(1 / CAM + 0.2).toFixed(4)}, n.z) * min(1., k * 1.6); gl_PointSize = uDpr * (3. + 9. * sqrt(k)); gl_Position = vec4(s / uRes * 2. - 1., n.z < ${(1 / CAM).toFixed(4)} ? 2. : 0., 1.); }`;
const PF = `#version 300 es
precision mediump float; in float v; uniform float uLight; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; float c = smoothstep(.42, .28, d), g = exp(-d * d * 4.) * .7 * step(d, 1.); vec3 col = mix(vec3(1., .72, .28), vec3(1., .97, .88), c); float a = max(c, g) * v; o = vec4(col * a, a * mix(.75, 1., uLight)); }`;

const imgs = new Map();
const image = src => {
  if (!imgs.has(src))
    imgs.set(
      src,
      new Promise((ok, no) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = no;
        i.src = src;
      }),
    );
  return imgs.get(src);
};
let lines = null,
  idGrid = null;
async function getLines() {
  return (lines ||= fetch('/earth/lines.bin', { priority: 'low' })
    .then(r => r.arrayBuffer())
    .then(buf => {
      const v = new DataView(buf),
        P = [],
        K = [];
      let o = 0;
      while (o + 4 <= buf.byteLength) {
        const n = v.getUint16(o, true),
          t = v.getUint16(o + 2, true);
        o += 4;
        let px = 0,
          py = 0;
        for (let i = 0; i < n; i++) {
          const x = v.getInt16(o, true) / 32767,
            y = v.getInt16(o + 2, true) / 32767;
          o += 4;
          if (i && Math.abs(x - px) < 1) {
            P.push(px, py, x, y);
            K.push(t, t);
          }
          px = x;
          py = y;
        }
      }
      return { P: new Float32Array(P), K: new Float32Array(K) };
    }));
}
/* The same country-number picture, kept small in memory, answers "which country is under this finger". */
export async function countryGrid() {
  return (idGrid ||= image('/earth/ids.png').then(i => {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 1024;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(i, 0, 0, 2048, 1024);
    const d = g.getImageData(0, 0, 2048, 1024).data,
      o = new Uint8Array(2048 * 1024);
    for (let k = 0; k < o.length; k++) o[k] = d[k * 4];
    return {
      w: 2048,
      h: 1024,
      d: o,
      at(lat, lon) {
        const x = Math.floor(((lon + 180) / 360) * 2048 + 2048) % 2048,
          y = Math.max(0, Math.min(1023, Math.floor(((90 - lat) / 180) * 1024)));
        return o[y * 2048 + x];
      },
      near(lat, lon, r = 14) {
        const v = this.at(lat, lon);
        if (v) return v;
        const x = Math.floor(((lon + 180) / 360) * 2048),
          y = Math.floor(((90 - lat) / 180) * 1024);
        for (let q = 2; q <= r; q += 2)
          for (let a = 0; a < 16; a++) {
            const u =
              o[
                Math.max(0, Math.min(1023, Math.round(y + q * Math.sin(a * 0.3927)))) * 2048 +
                  ((Math.round(x + q * Math.cos(a * 0.3927)) + 2048) % 2048)
              ];
            if (u) return u;
          }
        return 0;
      },
    };
  }));
}

export class Globe {
  constructor(canvas, opt = {}) {
    this.c = canvas;
    this.opt = opt;
    this.lon = opt.lon ?? 10;
    this.lat = opt.lat ?? 18;
    this.z = opt.z ?? 0.86;
    this.minZ = opt.minZ ?? 0.55;
    this.maxZ = opt.maxZ ?? 9;
    this.pad = opt.pad || { t: 0, b: 0 };
    this.vx = this.vy = 0;
    this.spin = opt.spin || 0;
    this.sel = 0;
    this.hov = 0;
    this.light = opt.light ? 1 : 0;
    this.heat = new Float32Array(256);
    this.heatTo = new Float32Array(256);
    this.heatOn = 1;
    this.fade = 0;
    this.dirty = true;
    this.dead = false;
    this.ptr = new Map();
    this.frames = 0;
    const gl = (this.gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: 'default',
    }));
    if (!gl) {
      this.failed = true;
      return;
    }
    this.build();
    this.size();
    this.ro = new ResizeObserver(() => this.size());
    this.ro.observe(canvas);
    if (opt.interactive !== false) this.listen();
    this.io = new IntersectionObserver(e => {
      this.vis = e[0].isIntersecting;
      this.wake();
    });
    this.io.observe(canvas);
    this.vis = true;
    this.onVis = () => this.wake();
    document.addEventListener('visibilitychange', this.onVis);
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.build();
      this.wake();
    });
    this.wake();
  }
  prog(v, f, at) {
    const gl = this.gl,
      p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    at.forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const a = gl.getActiveUniform(p, i);
      u[a.name] = gl.getUniformLocation(p, a.name);
    }
    return { p, u };
  }
  build() {
    const gl = this.gl;
    this.main = this.prog(VS, FS, ['p']);
    this.lineP = this.prog(LV, LF, ['a', 'k']);
    this.ptP = this.prog(PV, PF, ['a', 'k']);
    this.quad = gl.createVertexArray();
    gl.bindVertexArray(this.quad);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.lineV = gl.createVertexArray();
    this.lineN = 0;
    this.ptV = gl.createVertexArray();
    this.ptN = 0;
    this.ptB = [gl.createBuffer(), gl.createBuffer()];
    this.tex = {};
    for (const k of ['day', 'night', 'ids', 'heat']) {
      const t = (this.tex[k] = gl.createTexture());
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(k === 'day' ? [18, 30, 52, 255] : [0, 0, 0, 255]),
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    this.putHeat();
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE),
      small = this.opt.small;
    image('/earth/day-1024.webp')
      .then(i => {
        if (!this.big) this.put('day', i, true);
        this.started = performance.now();
        this.wake();
      })
      .catch(() => {
        this.started = performance.now();
        this.wake();
      });
    image('/earth/night-1024.webp')
      .then(i => {
        if (!this.bigN) this.put('night', i, true);
      })
      .catch(() => {});
    image('/earth/ids.png')
      .then(i => this.put('ids', i, false))
      .catch(() => {});
    getLines()
      .then(L => {
        if (this.dead) return;
        gl.bindVertexArray(this.lineV);
        for (const [k, a, n] of [
          [0, L.P, 2],
          [1, L.K, 1],
        ]) {
          const x = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, x);
          gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
          gl.enableVertexAttribArray(k);
          gl.vertexAttribPointer(k, n, gl.FLOAT, false, 0, 0);
        }
        this.lineN = L.K.length;
        this.wake();
      })
      .catch(() => {});
    if (max >= 4096 && !small)
      setTimeout(() => {
        image('/earth/day-4096.webp')
          .then(i => {
            this.big = true;
            this.put('day', i, true);
          })
          .catch(() => {});
        image('/earth/night-4096.webp')
          .then(i => {
            this.bigN = true;
            this.put('night', i, true);
          })
          .catch(() => {});
      }, 350);
  }
  put(k, img, smooth) {
    if (this.dead || this.lost) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex[k]);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    if (k === 'ids' || k === 'night') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (smooth) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const x = gl.getExtension('EXT_texture_filter_anisotropic');
      if (x)
        gl.texParameterf(
          gl.TEXTURE_2D,
          x.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(8, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
        );
    }
    this.wake();
  }
  putHeat() {
    const gl = this.gl,
      b = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) b[i * 4] = Math.round(this.heat[i] * 255);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.heat);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, b);
  }
  setHeat(f) {
    for (let i = 0; i < 256; i++) this.heatTo[i] = f[i] || 0;
    this.heatMove = true;
    this.wake();
  }
  setPoints(L) {
    if (this.failed) return;
    const gl = this.gl,
      a = new Float32Array(L.length * 2),
      k = new Float32Array(L.length);
    L.forEach((p, i) => {
      a[i * 2] = p[1];
      a[i * 2 + 1] = p[0];
      k[i] = p[2];
    });
    gl.bindVertexArray(this.ptV);
    [
      [0, a, 2],
      [1, k, 1],
    ].forEach(([i, d, n]) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ptB[i]);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0);
    });
    this.ptN = L.length;
    this.wake();
  }
  size() {
    const r = Math.min(this.opt.dpr || 2, devicePixelRatio || 1),
      w = this.c.clientWidth,
      h = this.c.clientHeight;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.r = r;
    const W = Math.round(w * r),
      H = Math.round(h * r);
    if (this.c.width !== W || this.c.height !== H) {
      this.c.width = W;
      this.c.height = H;
    }
    this.wake(true);
  }
  get R() {
    return (Math.min(this.w, this.h - this.pad.t - this.pad.b) / 2) * this.z;
  }
  get cx() {
    return this.w / 2 + (this.pad.x || 0);
  }
  get cy() {
    return this.pad.t + (this.h - this.pad.t - this.pad.b) / 2;
  }
  project(lat, lon) {
    const a = lat * D2R,
      b = (lon - this.lon) * D2R,
      c = this.lat * D2R,
      x = Math.cos(a) * Math.sin(b),
      z0 = Math.cos(a) * Math.cos(b),
      y0 = Math.sin(a),
      y = y0 * Math.cos(c) - z0 * Math.sin(c),
      z = y0 * Math.sin(c) + z0 * Math.cos(c),
      f = (this.R * FK) / (CAM - z);
    return { x: this.cx + x * f, y: this.cy - y * f, z, front: z > 1 / CAM + 0.03 };
  }
  pick(x, y) {
    const f = this.R * FK,
      dx = (x - this.cx) / f,
      dy = -(y - this.cy) / f,
      l = Math.hypot(dx, dy, 1),
      d = [dx / l, dy / l, -1 / l],
      b = CAM * d[2],
      h = b * b - (CAM * CAM - 1);
    if (h < 0) return null;
    const t = -b - Math.sqrt(h),
      n = [d[0] * t, d[1] * t, CAM + d[2] * t],
      c = this.lat * D2R,
      Y = n[1] * Math.cos(c) + n[2] * Math.sin(c),
      Z = -n[1] * Math.sin(c) + n[2] * Math.cos(c);
    return {
      lat: Math.asin(Math.max(-1, Math.min(1, Y))) / D2R,
      lon: ((Math.atan2(n[0], Z) / D2R + this.lon + 540) % 360) - 180,
    };
  }
  fly({ lat, lon, z }, ms = 1300, done) {
    const d = ((lon - this.lon + 540) % 360) - 180,
      far = Math.hypot(d, lat - this.lat),
      z1 = Math.max(this.minZ, Math.min(this.maxZ, z ?? this.z));
    this.spin = 0;
    this.vx = this.vy = 0;
    this.anim = {
      t0: performance.now(),
      ms: ms * (0.55 + Math.min(1, far / 110) * 0.6),
      a: [this.lat, this.lon, Math.log(this.z)],
      b: [lat, this.lon + d, Math.log(z1)],
      dip: Math.min(0.62, far / 170) * Math.max(0, Math.min(1, Math.log(Math.max(this.z, z1) / 0.7) + 0.25)),
      done,
    };
    this.wake();
  }
  wake(now) {
    if (this.failed || this.dead) return;
    this.dirty = true;
    if (!this.raf) this.raf = requestAnimationFrame(t => this.frame(t));
    if (now === true && this.w) {
      /* drawn at once after a resize, so it never flashes empty */ cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.frame(performance.now());
    }
  }
  frame(t) {
    this.raf = 0;
    if (this.dead || this.lost || !this.w) return;
    const dt = Math.min(50, t - (this.pt || t));
    this.pt = t;
    let more = false;
    if (this.anim) {
      const A = this.anim,
        k = Math.min(1, (t - A.t0) / A.ms),
        e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.lat = A.a[0] + (A.b[0] - A.a[0]) * e;
      this.lon = A.a[1] + (A.b[1] - A.a[1]) * e;
      this.z = Math.exp(A.a[2] + (A.b[2] - A.a[2]) * e - A.dip * Math.sin(Math.PI * e));
      if (k >= 1) {
        this.anim = null;
        this.lon = ((this.lon + 540) % 360) - 180;
        A.done?.();
      }
      more = true;
    } else if (!this.ptr.size) {
      if (Math.abs(this.vx) + Math.abs(this.vy) > 0.004) {
        this.lon -= this.vx * dt;
        this.lat = Math.max(-80, Math.min(80, this.lat + this.vy * dt));
        const k = Math.pow(0.9965, dt * 1.35);
        this.vx *= k;
        this.vy *= k;
        more = true;
      } else if (this.spin) {
        this.lon += (this.spin * dt) / 1000;
        more = true;
      }
      if (this.z < (this.restZ || this.minZ)) {
        this.z += ((this.restZ || this.minZ) - this.z) * 0.15;
        more = true;
      }
    }
    if (this.zTo) {
      const d = Math.log(this.zTo / this.z);
      if (Math.abs(d) < 0.003) this.zTo = 0;
      else {
        this.z *= Math.exp(d * Math.min(1, dt / 90));
        more = true;
      }
    }
    if (this.heatMove) {
      let m = 0;
      for (let i = 0; i < 256; i++) {
        const d = this.heatTo[i] - this.heat[i];
        if (d) {
          this.heat[i] = Math.abs(d) < 0.006 ? this.heatTo[i] : this.heat[i] + d * Math.min(1, dt / 110 + 0.02);
          m = 1;
        }
      }
      this.putHeat();
      this.heatMove = !!m;
      more = more || !!m;
    }
    if (this.started && this.fade < 1) {
      this.fade = Math.min(1, (t - this.started) / 700);
      more = true;
    }
    if (!(this.vis && document.visibilityState === 'visible') && this.frames > 2) return;
    this.draw();
    this.frames++;
    this.opt.onFrame?.(this);
    if (more) this.raf ||= requestAnimationFrame(x => this.frame(x));
  }
  draw() {
    const gl = this.gl,
      r = this.r,
      W = this.c.width,
      H = this.c.height,
      R = this.R * r,
      cx = this.cx * r,
      cy = H - this.cy * r,
      a = this.lat * D2R,
      b = this.lon * D2R;
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const now = this.opt.time ? new Date(this.opt.time) : new Date(),
      doy = (now - new Date(Date.UTC(now.getUTCFullYear(), 0, 0))) / 864e5,
      dec = -23.44 * Math.cos(((2 * Math.PI) / 365) * (doy + 10)) * D2R,
      sl = (180 - (now.getUTCHours() + now.getUTCMinutes() / 60) * 15) * D2R,
      sun = [Math.cos(dec) * Math.sin(sl), Math.sin(dec), Math.cos(dec) * Math.cos(sl)];
    const set = P => {
      gl.useProgram(P.p);
      const u = P.u;
      u.uC && gl.uniform2f(u.uC, cx, cy);
      u.uRes && gl.uniform2f(u.uRes, W, H);
      u.uR && gl.uniform1f(u.uR, R);
      u.uRot && gl.uniform4f(u.uRot, Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b));
      return u;
    };
    let u = set(this.main);
    gl.uniform3fv(u.uSun, sun);
    gl.uniform1f(u.uLight, this.light);
    gl.uniform1f(u.uHeatOn, this.heatOn);
    gl.uniform1f(u.uFade, this.fade);
    gl.uniform1f(u.uSel, this.sel || -1);
    gl.uniform1f(u.uHov, this.hov || -1);
    ['day', 'night', 'ids', 'heat'].forEach((k, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.tex[k]);
      gl.uniform1i(u['u' + k[0].toUpperCase() + k.slice(1)], i);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.lineN && this.fade > 0.3 && !this.opt.noLines) {
      u = set(this.lineP);
      const k = (Math.min(1, (this.z - 0.5) / 1.2) * (this.fade - 0.3)) / 0.7;
      gl.uniform4f(u.uCol, ...(this.light ? [1, 1, 1] : [1, 0.95, 0.86]), (this.light ? 0.5 : 0.3) * (0.35 + 0.65 * k));
      gl.bindVertexArray(this.lineV);
      gl.drawArrays(gl.LINES, 0, this.lineN);
    }
    if (this.ptN) {
      u = set(this.ptP);
      gl.uniform1f(u.uDpr, r * Math.min(1.7, 0.72 + this.z * 0.22));
      gl.uniform1f(u.uLight, this.light);
      gl.bindVertexArray(this.ptV);
      gl.drawArrays(gl.POINTS, 0, this.ptN);
    }
    gl.bindVertexArray(null);
  }
  listen() {
    const c = this.c,
      xy = e => {
        const b = c.getBoundingClientRect();
        return [e.clientX - b.left, e.clientY - b.top];
      };
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => {
      c.setPointerCapture(e.pointerId);
      this.ptr.set(e.pointerId, xy(e));
      this.anim = null;
      this.spin = 0;
      this.zTo = 0;
      this.vx = this.vy = 0;
      if (this.ptr.size === 1) {
        this.tap = { p: xy(e), t: performance.now(), ok: true };
        this.tr = [];
      } else {
        this.tap = null;
        this.pin = null;
      }
    });
    c.addEventListener('pointermove', e => {
      const p = xy(e);
      if (!this.ptr.has(e.pointerId)) {
        if (e.pointerType === 'mouse') this.hover?.(p);
        return;
      }
      const o = this.ptr.get(e.pointerId);
      this.ptr.set(e.pointerId, p);
      if (this.ptr.size === 1) {
        if (this.tap && Math.hypot(p[0] - this.tap.p[0], p[1] - this.tap.p[1]) > 7) this.tap.ok = false;
        if (this.tap?.ok) return;
        const k = (57.3 / this.R) * 0.86,
          dx = ((p[0] - o[0]) * k) / Math.max(0.35, Math.cos(this.lat * D2R)),
          dy = (p[1] - o[1]) * k;
        this.lon -= dx;
        this.lat = Math.max(-82, Math.min(82, this.lat + dy));
        const n = performance.now();
        this.tr.push([n, dx, dy]);
        while (this.tr.length && n - this.tr[0][0] > 90) this.tr.shift();
      } else {
        const [a, b] = [...this.ptr.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (this.pin) this.z = Math.max(this.minZ * 0.8, Math.min(this.maxZ, (this.z * d) / this.pin));
        this.pin = d;
      }
      this.wake();
    });
    const up = e => {
      if (!this.ptr.delete(e.pointerId)) return;
      this.pin = null;
      if (this.ptr.size) return;
      if (this.tap?.ok && performance.now() - this.tap.t < 500) {
        const g = this.pick(...this.tap.p);
        this.opt.onTap?.(g, this.tap.p);
      } else if (this.tr?.length > 1) {
        const T = Math.max(16, performance.now() - this.tr[0][0]);
        this.vx = this.tr.reduce((s, x) => s + x[1], 0) / T;
        this.vy = this.tr.reduce((s, x) => s + x[2], 0) / T;
        const m = Math.hypot(this.vx, this.vy);
        if (m > 0.35) {
          this.vx *= 0.35 / m;
          this.vy *= 0.35 / m;
        }
      }
      this.tap = null;
      this.wake();
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', e => {
      this.tap = null;
      up(e);
    });
    c.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        this.anim = null;
        this.spin = 0;
        this.zTo = Math.max(
          this.minZ,
          Math.min(this.maxZ, (this.zTo || this.z) * Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0022))),
        );
        this.wake();
      },
      { passive: false },
    );
  }
  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.io?.disconnect();
    document.removeEventListener('visibilitychange', this.onVis);
    const x = this.gl?.getExtension('WEBGL_lose_context');
    setTimeout(() => x?.loseContext(), 50);
  }
}
