// Tiny WebGL2 renderer with a late-90s console look: low resolution,
// jittery vertices, 15-bit colour with ordered dithering, screen-door alpha.
import { T, TILE, makeTextures } from './textures.js';

export const STRIDE = 10; // pos3 uv2 tile1 rgba4

const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUv;
layout(location=2) in float aTile;
layout(location=3) in vec4 aCol;
uniform vec3 uPaint; // for whatever is marked by an alpha of 2
uniform mat4 uView, uModel;
uniform vec3 uBase;
uniform vec2 uRes;
uniform float uClean;
out vec2 vUv; out vec4 vCol; out vec3 vPos, vNorm; flat out float vTile;
void main() {
  // Paint, glass, chrome and plastic carry a normal, folded into two numbers, where others have their place on the tile
  vec3 n = vec3(aUv.x, 1.0 - abs(aUv.x) - abs(aUv.y), aUv.y);
  if (n.y < 0.0) n.xz = (1.0 - abs(n.zx)) * vec2(n.x < 0.0 ? -1.0 : 1.0, n.z < 0.0 ? -1.0 : 1.0);
  vNorm = mat3(uModel) * n;
  vec4 w = uModel * vec4(aPos, 1.0);
  vec4 p = uView * w;
  if (p.w > 0.5 && uClean < 0.5) {
    vec2 g = uRes * 0.5;
    p.xy = floor(p.xy / p.w * g + 0.5) / g * p.w;
  }
  gl_Position = p;
  vUv = aUv; vCol = aCol.a > 1.5 ? vec4(aCol.rgb * uPaint, 1.0) : aCol; vPos = w.xyz + uBase; vTile = aTile;
}`;

const DITHER = `
float bayer(vec2 c) {
  ivec2 p = ivec2(c) & 3;
  int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  return (float(m[p.y * 4 + p.x]) + 0.5) / 16.0;
}
uniform float uClean;
vec3 crunch(vec3 c) { if (uClean > 0.5) return c; return floor(clamp(c, 0.0, 1.0) * 31.0 + bayer(gl_FragCoord.xy)) / 31.0; }`;

const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform vec3 uFog, uLight, uEye, uTop, uSun;
uniform float uNight, uFar, uHaze, uWet, uClear;
uniform vec2 uSnow;          // how white the ground is, and from which height up
uniform int uCones, uBulbs;  // headlights: position and strength, forward vector; street lamps: position and strength
uniform vec4 uCone[6], uBulb[10];
uniform vec2 uWay[6];
uniform float uShine;
in vec2 vUv; in vec4 vCol; in vec3 vPos, vNorm; flat in float vTile;
out vec4 o;
// What is seen in a polished surface: the sky, a dark skyline and the road
vec3 around(vec3 d) {
  vec3 c = d.y > 0.0 ? mix(uFog, uTop, clamp(d.y * 1.65, 0.0, 1.0)) : uFog;
  return mix(uLight * vec3(0.2, 0.2, 0.19), c, smoothstep(-0.04, 0.14, d.y));
}
// Curved surfaces of vehicles
vec3 polished(int tile, vec3 paint, vec3 light) {
  vec3 n = normalize(vNorm), v = normalize(uEye - vPos);
  if (dot(n, v) < 0.0) n = normalize(n - 2.0 * dot(n, v) * v);
  vec3 r = reflect(-v, n), seen = around(r);
  float sun = max(dot(n, uSun), 0.0), glint = max(dot(r, uSun), 0.0), edge = pow(1.0 - max(dot(n, v), 0.0), 5.0), day = uClear * (1.0 - uNight);
  vec3 c = paint * light * (0.56 + 0.24 * n.y + 0.36 * sun * mix(0.5, 1.0, uClear));
  if (tile == ${T.BODY}) return mix(c, seen, 0.05 + 0.5 * edge) + light * day * (0.7 * pow(glint, 180.0) + 0.1 * pow(glint, 14.0));
  if (tile == ${T.PANE}) return mix(c, seen, 0.12 + 0.7 * edge) + light * day * 0.8 * pow(glint, 260.0);
  if (tile == ${T.CHROME}) return mix(c * 0.7, paint * seen * 1.1, 0.62) + light * day * 0.5 * pow(glint, 60.0);
  return c + light * day * 0.04 * pow(glint, 10.0);
}
${DITHER}
void main() {
  if (vCol.a < bayer(gl_FragCoord.xy)) discard;
  vec2 uv = vUv, size = vec2(textureSize(uTex, 0).xy), dx = dFdx(vUv), dy = dFdy(vUv);
  if (uClean > 0.5) { // crisp texels with edges one screen pixel wide
    vec2 q = vUv * size, edge = floor(q + 0.5);
    uv = (edge + clamp((q - edge) / max(fwidth(q), 1e-5), -0.5, 0.5)) / size;
  }
  vec4 t = textureGrad(uTex, vec3(uv, vTile), dx, dy);
  if (uShine > 0.5) t.a = 0.0; // a screen, lit by itself
  vec3 light = uLight;
  float back = 0.0;
  for (int i = 0; i < uCones; i++) {
    vec2 d = vPos.xz - uCone[i].xz;
    float ahead = dot(d, uWay[i]), side = abs(d.x * uWay[i].y - d.y * uWay[i].x);
    float cone = smoothstep(0.0, 3.0, ahead) * (1.0 - smoothstep(14.0, 70.0 * max(1.0, uCone[i].w), ahead)) * (1.0 - smoothstep(0.6, 1.0, side / (1.6 + max(ahead, 0.0) * 0.34)));
    back = max(back, smoothstep(2.0, 8.0, ahead) * (1.0 - smoothstep(60.0, 130.0, ahead)) * (1.0 - smoothstep(0.7, 1.0, side / (4.0 + max(ahead, 0.0) * 0.6))) * min(uCone[i].w, 1.0) * uNight);
    light += vec3(1.0, 0.92, 0.7) * cone * min(uCone[i].w, 1.15) * (1.0 - smoothstep(0.5, 6.0, vPos.y - uCone[i].y - ahead * 0.06) * 0.85);
  }
  for (int i = 0; i < uBulbs; i++) { float q = max(0.0, 1.0 - distance(vPos, uBulb[i].xyz) / 19.0); light += vec3(1.0, 0.74, 0.42) * q * q * 2.4 * uBulb[i].w; }
  int tile = int(vTile + 0.5);
  bool tarmac = tile >= 2 && tile <= 4;
  vec3 base = t.rgb * vCol.rgb;
  if (uSnow.x > 0.0 && tile != 1) { // lies on whatever faces up; wheels keep most of it off the road
    float up = abs(normalize(cross(dFdx(vPos), dFdy(vPos))).y);
    float white = uSnow.x * smoothstep(uSnow.y - 22.0, uSnow.y + 22.0, vPos.y) * smoothstep(tile == 6 ? 0.15 : 0.5, 0.85, up);
    base = mix(base, vec3(0.9, 0.93, 0.98), white * (tarmac ? 0.3 + 0.3 * t.r : 0.92));
  }
  if (tarmac) base *= 1.0 - 0.34 * uWet;
  if (tile == 20) light = max(light, vec3(0.95, 0.93, 0.86) * back);
  vec3 c = tile >= ${T.BODY} && tile <= ${T.MATTE} ? polished(tile, vCol.rgb, light) : base * light;
  if (tarmac && uWet > 0.0) c = mix(c, uFog * 0.95, uWet * 0.62 * pow(1.0 - clamp(normalize(uEye - vPos).y, 0.0, 1.0), 6.0) * (0.55 + t.r));
  // Texture alpha marks self-lit texels: 0 always glows, half glows at night
  if (t.a < 0.25) c = t.rgb * vCol.rgb;
  else if (t.a < 0.75) c = mix(c, vec3(1.0, 0.82, 0.45) * (0.6 + 0.4 * t.r), uNight);
  float f = clamp((distance(vPos, uEye) - uFar * 0.35) / (uFar * 0.6), 0.0, uHaze);
  o = vec4(crunch(mix(c, uFog, f)), 1.0);
}`;

const SKY_VS = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.9999, 1.0); }`;
const SKY_FS = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uFog, uTop, uSun, uLight; uniform float uNight, uMoon, uLow, uClear, uCloud, uWind, uVeil;
uniform vec4 uBox, uRay; // the picture in pixels; heading, pitch and half the width and height of the view
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
${DITHER}
void main() {
  vec2 q = ((gl_FragCoord.xy - uBox.xy) / uBox.zw * 2.0 - 1.0) * uRay.zw;
  float ch = cos(uRay.x), sh = sin(uRay.x), cp = cos(uRay.y), sp = sin(uRay.y);
  vec3 d = normalize(vec3(sh * cp, sp, -ch * cp) + vec3(ch, 0, sh) * q.x + vec3(-sh * sp, cp, ch * sp) * q.y);
  float y = d.y * 1.65, near = dot(d, uSun);
  vec3 c = mix(uFog, uTop, clamp(y, 0.0, 1.0));
  if (d.y > 0.04 && uNight > 0.3) { // stars sit still in the sky
    vec2 g = vec2(atan(d.x, -d.z), asin(d.y)) * vec2(cos(floor(asin(d.y) * 24.0) / 24.0) * 170.0, 170.0), f = fract(g) - 0.5;
    float r = hash(floor(g));
    if (r > 0.985 && max(abs(f.x), abs(f.y)) < 0.13 + 0.12 * fract(r * 91.7)) c += (uNight - 0.3) * uClear * (0.35 + 0.6 * fract(r * 713.0));
  }
  vec3 disc = mix(vec3(1.0, 0.94, 0.78), vec3(1.0, 0.62, 0.34), uLow);
  if (uMoon < 0.5) { c += disc * uClear * (pow(max(near, 0.0), 14.0) * 0.4 * uLow + pow(max(near, 0.0), 220.0) * 0.4); if (near > 0.9993) c = mix(c, disc, uClear); }
  else { c += vec3(0.3, 0.34, 0.45) * pow(max(near, 0.0), 300.0) * 0.5 * uClear; if (near > 0.99965) c = mix(c, vec3(0.93, 0.93, 0.86) - 0.12 * step(0.55, noise(d.xy * 160.0)), uClear); }
  if (d.y > 0.0) {
    vec2 p = d.xz / (d.y + 0.14) * 1.5 + vec2(uWind * 0.006, uWind * 0.002);
    float n = noise(p) * 0.52 + noise(p * 2.1 + 7.0) * 0.27 + noise(p * 4.3 + 3.0) * 0.14 + noise(p * 8.7) * 0.07, edge = mix(0.74, 0.16, uCloud);
    float a = floor(smoothstep(edge, edge + 0.24, n) * 6.0 + 0.5) / 6.0 * smoothstep(0.0, 0.12, d.y) * uVeil;
    vec3 cloud = mix(uFog, uLight * mix(0.95, 0.6, smoothstep(edge + 0.1, edge + 0.5, n)), mix(0.62, 0.35, uCloud)) + disc * uLow * uClear * pow(max(near, 0.0), 6.0) * 0.25;
    c = mix(c, cloud, a * mix(0.85, 0.7, uCloud));
  }
  o = vec4(crunch(c), 1.0);
}`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(p, i);
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.canvas = canvas;
    this.main = program(gl, VS, FS);
    this.sky = program(gl, SKY_VS, SKY_FS);
    this.emptyVao = gl.createVertexArray();

    const tex = makeTextures();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tiles = gl.createTexture());
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, TILE, TILE, tex.length / (TILE * TILE * 4), 0, gl.RGBA, gl.UNSIGNED_BYTE, tex);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, 1); // deeper levels smear the lane lines
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.dynamic = this.mesh([], gl.DYNAMIC_DRAW);
    this.clean = false;
    this.base = [0, 0, 0]; // where the camera is: far out on the map 32 bits are too few, so everything is drawn relative to it
  }

  // Clean picture: no jitter, no dithering, smooth textures in the distance
  setClean(on) {
    const gl = this.gl, soft = gl.getExtension('EXT_texture_filter_anisotropic');
    this.clean = on;
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, on ? 5 : 1);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, on ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST_MIPMAP_NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, on ? gl.LINEAR : gl.NEAREST);
    if (soft) gl.texParameterf(gl.TEXTURE_2D_ARRAY, soft.TEXTURE_MAX_ANISOTROPY_EXT, on ? 8 : 1);
  }

  // How completely fog may hide things; monuments keep a silhouette
  haze(v) { this.gl.uniform1f(this.main.u.uHaze, v); }

  mesh(data, usage = this.gl.STATIC_DRAW) {
    const gl = this.gl;
    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const from = Math.hypot(data[0], data[2]) > 500 ? [Math.round(data[0]), 0, Math.round(data[2])] : [0, 0, 0];
    gl.bufferData(gl.ARRAY_BUFFER, this.shifted(data, from), usage);
    let off = 0;
    [3, 2, 1, 4].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off);
      off += n * 4;
    });
    return { vao, vbo, from, count: data.length / STRIDE };
  }
  shifted(data, [x, y, z]) {
    const o = data instanceof Float32Array && !(x || y || z) ? data : new Float32Array(data);
    if (x || y || z) for (let i = 0; i < o.length; i += STRIDE) { o[i] = data[i] - x; o[i + 1] = data[i + 1] - y; o[i + 2] = data[i + 2] - z; }
    return o;
  }

  free({ vao, vbo }) { this.gl.deleteVertexArray(vao); this.gl.deleteBuffer(vbo); }

  // rect [x, y, w, h] limits the picture to a part of the screen, such as a mirror
  // view is the camera's without its place, which is eye
  // ray: heading, pitch and the tangents of half the view across and up
  begin(view, eye, env, { cones, bulbs }, ray, rect = null) {
    const gl = this.gl, [x, y, w, h] = rect || [0, 0, this.canvas.width, this.canvas.height];
    gl.viewport(x, y, w, h);
    if (rect) { gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h); } else gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.sky.p);
    const s = this.sky.u;
    gl.uniform3fv(s.uFog, env.fog);
    gl.uniform3fv(s.uTop, env.top);
    gl.uniform3fv(s.uSun, env.sun);
    gl.uniform3fv(s.uLight, env.light);
    gl.uniform1f(s.uMoon, env.moon); gl.uniform1f(s.uLow, env.low); gl.uniform1f(s.uClear, env.clear);
    gl.uniform1f(s.uCloud, env.cloud); gl.uniform1f(s.uWind, env.wind); gl.uniform1f(s.uVeil, env.veil);
    gl.uniform4f(s.uBox, x, y, w, h);
    gl.uniform4fv(s.uRay, ray);
    gl.uniform1f(s.uClean, this.clean ? 1 : 0);
    gl.uniform1f(s.uNight, env.night);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);

    gl.useProgram(this.main.p);
    const u = this.main.u;
    gl.uniformMatrix4fv(u.uView, false, view);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform3fv(u.uEye, eye); this.base = eye; gl.uniform3fv(u.uBase, eye);
    gl.uniform3fv(u.uFog, env.fog);
    gl.uniform3fv(u.uLight, env.light);
    gl.uniform3fv(u.uTop, env.top); gl.uniform3fv(u.uSun, env.sun); gl.uniform1f(u.uClear, env.clear);
    gl.uniform1f(u.uNight, env.night);
    gl.uniform1f(u.uFar, env.far);
    gl.uniform1f(u.uHaze, 1);
    gl.uniform1f(u.uClean, this.clean ? 1 : 0);
    gl.uniform1f(u.uWet, env.wet);
    gl.uniform2fv(u.uSnow, env.snow);
    gl.uniform1i(u.uCones, cones.length); gl.uniform1i(u.uBulbs, bulbs.length);
    if (cones.length) { gl.uniform4fv(u['uCone[0]'], cones.flatMap(q => q.slice(0, 4))); gl.uniform2fv(u['uWay[0]'], cones.flatMap(q => q.slice(4))); }
    if (bulbs.length) gl.uniform4fv(u['uBulb[0]'], bulbs.flat());
  }

  paint(c) { this.gl.uniform3fv(this.main.u.uPaint, c); }

  // Snow only settles on the land, not on what moves about
  bare() { this.gl.uniform2f(this.main.u.uSnow, 0, 0); }

  // Continue with another camera on top of everything drawn so far
  layer(view, eye, light, sun) {
    const gl = this.gl, u = this.main.u;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(u.uView, false, view);
    gl.uniform3fv(u.uEye, eye); this.base = [0, 0, 0]; gl.uniform3fv(u.uBase, this.base);
    gl.uniform3fv(u.uLight, light); gl.uniform3fv(u.uSun, sun);
    gl.uniform1i(u.uCones, 0); gl.uniform1i(u.uBulbs, 0); gl.uniform1f(u.uWet, 0);
    this.bare();
  }

  draw(mesh, model = IDENTITY, first = 0, count = mesh.count) {
    const gl = this.gl, m = this.model ||= new Float32Array(16);
    m.set(model);
    for (let i = 0; i < 3; i++) m[12 + i] = model[12 + i] + mesh.from[i] - this.base[i];
    gl.uniformMatrix4fv(this.main.u.uModel, false, m);
    gl.bindVertexArray(mesh.vao);
    gl.drawArrays(gl.TRIANGLES, first, count);
  }

  drawDynamic(data) {
    if (!data.length) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynamic.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.shifted(data, this.base), gl.DYNAMIC_DRAW);
    this.dynamic.from = this.base;
    this.draw(this.dynamic, IDENTITY, 0, data.length / STRIDE);
  }

  // The same with a picture of its own instead of the tiles, such as the map in the dash. canvas: where it was drawn, or null to keep the last
  picture(data, canvas) {
    const gl = this.gl, k = gl.TEXTURE_2D_ARRAY, made = !this.own;
    gl.bindTexture(k, this.own ||= gl.createTexture());
    if (made) { gl.texParameteri(k, gl.TEXTURE_MAX_LEVEL, 0); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(k, f, gl.NEAREST); }
    if (canvas) { // by way of a flat texture: straight into a layer, the browser would fetch the canvas back from the graphics card first
      const { width: w, height: h } = canvas, flat = gl.TEXTURE_2D;
      if (made) { gl.texImage3D(k, 0, gl.RGBA8, w, h, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.sheet = gl.createTexture(); this.lens = gl.createFramebuffer(); }
      gl.bindTexture(flat, this.sheet);
      gl.texImage2D(flat, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.lens);
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, flat, this.sheet, 0);
      gl.copyTexSubImage3D(k, 0, 0, 0, 0, 0, 0, w, h);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    }
    gl.uniform1f(this.main.u.uShine, 1);
    this.drawDynamic(data);
    gl.uniform1f(this.main.u.uShine, 0);
    gl.bindTexture(k, this.tiles);
  }
}

// ---------- Column-major 4x4 matrices ----------

export const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

export function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return o;
}

export function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), k = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * k, -1, 0, 0, 2 * far * near * k, 0]);
}

// Camera looking along heading h (0 = -z, clockwise) with pitch (positive looks up)
export function camera(x, y, z, h, pitch) {
  const ch = Math.cos(h), sh = Math.sin(h), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const r = [ch, 0, sh], f = [sh * cp, sp, -ch * cp], u = [-sh * sp, cp, ch * sp];
  const dot = v => -(v[0] * x + v[1] * y + v[2] * z);
  return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, dot(r), dot(u), -dot(f), 1]);
}

// Local space: +x right, +y up, -z forward
export function pose(x, y, z, h, pitch = 0, roll = 0) {
  const c = Math.cos(h), s = Math.sin(h);
  const yaw = new Float64Array([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, y, z, 1]);
  if (!pitch && !roll) return yaw;
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const px = new Float32Array([1, 0, 0, 0, 0, cp, sp, 0, 0, -sp, cp, 0, 0, 0, 0, 1]);
  const rz = new Float32Array([cr, sr, 0, 0, -sr, cr, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return Float64Array.from(mul(yaw, mul(px, rz))).fill(x, 12, 13).fill(y, 13, 14).fill(z, 14, 15);
}
