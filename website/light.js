// Volumetric shaft-of-light WebGL2 canvas backdrop for the Leafscan hero,
// inspired by ui.nsh.dev's light.ts: angular light rays falling from above the
// header onto the stage, three parallax layers of drifting dust motes gently
// parted by pointer motion, film grain to eliminate gradient banding, and
// instant graceful pause under prefers-reduced-motion.

const VERT = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
out vec4 color;
uniform vec2 uRes;
uniform float uPoint;
uniform float uTime;
uniform float uIntro;
uniform vec2 uHand;
uniform float uHandOn;
uniform vec3 uDeep;
uniform vec3 uBeam;
uniform vec3 uCore;
uniform vec3 uSpark;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

vec2 push(vec2 p, float depth) {
  vec2 d = p - uHand;
  float near = exp(-dot(d, d) / 0.032) * uHandOn;
  return normalize(d + 1e-5) * 0.055 * near * depth;
}

float dust(vec2 px, vec2 p, float cell, float density, float size, float fall, float depth, float seed, out float spark) {
  px -= push(p, depth) * uRes.y / uPoint;
  vec2 q = px / cell;
  q.y += uTime * fall;
  q.x += sin(uTime * 0.21 + q.y * 0.37 + seed) * 0.35;
  vec2 c = floor(q), f = fract(q);
  float h = hash(c + seed);
  spark = step(0.88, hash(c + seed + 5.3));
  if (h > density) return 0.0;
  vec2 at = 0.3 + 0.4 * vec2(hash(c + seed + 1.7), hash(c + seed + 9.1));
  float s = size * (0.5 + hash(c + seed + 3.3)) / cell;
  float m = smoothstep(s, s * 0.15, length(f - at));
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.6 + 1.4 * h / density) + h * 60.0);
  return m * twinkle;
}

void main() {
  vec2 px = gl_FragCoord.xy / uPoint;
  vec2 p = gl_FragCoord.xy / uRes.y;
  float aspect = uRes.x / uRes.y;
  float t = uTime;

  vec2 src = vec2(0.5 * aspect, 1.15);
  vec2 v = p - src;
  float dist = length(v);
  float ang = atan(v.x, -v.y);
  float cone = exp(-ang * ang / (2.0 * 0.31 * 0.31));

  float rays = 0.55 * noise(vec2(ang * 11.0 + t * 0.045, 0.5))
             + 0.45 * noise(vec2(ang * 27.0 - t * 0.075, 3.7));
  rays = rays * rays * (0.75 + 0.5 * noise(vec2(ang * 16.0, dist * 1.7 - t * 0.11)));

  float reach = mix(0.25, 1.55, uIntro);
  float fall = exp(-dist * 0.68) * smoothstep(reach, reach - 0.55, dist);
  float shaft = cone * (0.24 + 1.45 * rays) * fall * (0.4 + 0.6 * uIntro);
  float bloom = exp(-dist * dist * 8.5) * uIntro;

  vec3 c = uDeep * (0.55 + 0.45 * smoothstep(1.0, 0.2, dist));
  c += uBeam * shaft * 0.54;
  c += uCore * (shaft * shaft * 0.34 + bloom * 0.46);

  float light = 0.03 + 1.85 * cone * fall;
  float s1, s2, s3;
  float d1 = dust(px, p, 34.0, 0.16, 1.7, 0.16, 0.45, 1.1, s1);
  float d2 = dust(px, p, 52.0, 0.14, 2.3, 0.24, 0.80, 7.3, s2);
  float d3 = dust(px, p, 82.0, 0.11, 3.1, 0.34, 1.15, 19.7, s3);

  c += mix(uCore, uSpark, s1) * d1 * light * 0.28 * uIntro;
  c += mix(uCore, uSpark, s2) * d2 * light * 0.42 * uIntro;
  c += mix(uCore, uSpark, s3) * d3 * light * 0.52 * uIntro;

  // Subtle film grain to prevent dark gradient banding
  c += (hash(gl_FragCoord.xy) - 0.5) * 0.011;
  color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

function parseHex(hex) {
  const h = hex.trim().replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function readPalette() {
  const st = getComputedStyle(document.documentElement);
  return {
    deep: parseHex(st.getPropertyValue('--nebula-0') || '#09120e'),
    beam: parseHex(st.getPropertyValue('--nebula-1') || '#115737'),
    core: parseHex(st.getPropertyValue('--nebula-2') || '#1ec978'),
    spark: parseHex(st.getPropertyValue('--nebula-4') || '#6cc8e8'),
  };
}

export function initHeroLight(canvas, heroEl) {
  if (!canvas || !heroEl) return { refresh() {} };
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return { refresh() {} };

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return { refresh() {} };

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return { refresh() {} };

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = {
    res: gl.getUniformLocation(prog, 'uRes'),
    point: gl.getUniformLocation(prog, 'uPoint'),
    time: gl.getUniformLocation(prog, 'uTime'),
    intro: gl.getUniformLocation(prog, 'uIntro'),
    hand: gl.getUniformLocation(prog, 'uHand'),
    handOn: gl.getUniformLocation(prog, 'uHandOn'),
    deep: gl.getUniformLocation(prog, 'uDeep'),
    beam: gl.getUniformLocation(prog, 'uBeam'),
    core: gl.getUniformLocation(prog, 'uCore'),
    spark: gl.getUniformLocation(prog, 'uSpark'),
  };

  let cur = readPalette();
  let target = readPalette();
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let hand = [0.5, 0.5];
  let handOn = 0;
  let handTarget = 0;
  let visible = true;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

  heroEl.addEventListener('pointermove', (e) => {
    const r = heroEl.getBoundingClientRect();
    hand = [(e.clientX - r.left) / r.height, 1 - (e.clientY - r.top) / r.height];
    handTarget = 1;
  }, { passive: true });
  heroEl.addEventListener('pointerleave', () => { handTarget = 0; }, { passive: true });

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(heroEl);
  new ResizeObserver(resize).observe(heroEl);
  resize();

  const start = performance.now();
  gl.useProgram(prog);
  heroEl.classList.add('is-nebula');

  const draw = (now) => {
    if (visible) {
      const elapsed = reduced.matches ? 2.5 : (now - start) / 1000;
      const intro = Math.min(1, 0.35 + elapsed * 0.55);
      cur.deep = lerp3(cur.deep, target.deep, 0.08);
      cur.beam = lerp3(cur.beam, target.beam, 0.08);
      cur.core = lerp3(cur.core, target.core, 0.08);
      cur.spark = lerp3(cur.spark, target.spark, 0.08);
      handOn += (handTarget - handOn) * 0.08;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.point, dpr);
      gl.uniform1f(U.time, elapsed);
      gl.uniform1f(U.intro, intro);
      gl.uniform2f(U.hand, hand[0], hand[1]);
      gl.uniform1f(U.handOn, handOn);
      gl.uniform3fv(U.deep, cur.deep);
      gl.uniform3fv(U.beam, cur.beam);
      gl.uniform3fv(U.core, cur.core);
      gl.uniform3fv(U.spark, cur.spark);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!reduced.matches) requestAnimationFrame(draw);
  };

  requestAnimationFrame(draw);

  return {
    refresh() {
      target = readPalette();
      if (reduced.matches) {
        cur = target;
        requestAnimationFrame(draw);
      }
    },
  };
}
