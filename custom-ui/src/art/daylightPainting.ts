/**
 * Living Painting — "A Day in Light".
 *
 * Successor of livingPainting.ts (kept unchanged for rollback). Same painterly pass — pigment drift,
 * warm/cool bleed, amber↔teal seepage, window breathing, floor reflection, dust, pointer light —
 * followed by a day-cycle grade ported from the ExhibitWeave-Daylight prototype:
 *   dawn → morning → noon → afternoon → sunset → night → midnight → dawn   (one turn per cycle)
 * Afternoon is the untouched painting. A low sun rises and sets behind the leaded window; fixed,
 * individually twinkling stars appear from blue hour and only inside the sky and window glass.
 *
 * Every animated term is a whole harmonic of the cycle (1×, 4×, 5×, 7×(2..5)×), so wrapping from the
 * last second back to 0 is seamless. Time comes from the shared daylightClock, so switching screens
 * continues the same time of day.
 *
 * The colours here are decoration only; they never feed the exposure engine or status colours.
 */
import { daylightClock, daylightConfig, phaseStart, textShade } from './daylight';

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uImgAspect;
uniform vec2 uFocus;
uniform float uTime;      // seconds into the day, 0..uCycle
uniform float uCycle;     // day length in seconds
uniform vec2 uMouse;
uniform float uMouseOn;
uniform float uIntensity; // painterly motion strength (hero 1.0, banners less)
uniform float uDaylight;  // day-cycle grade strength (hero 1.0, banners 0.45)
uniform vec4 uFeat;       // x: pigment flow, y: sunlight, z: reflections, w: stars (0/1)
uniform float uClearLeft; // screen-space fraction on the left kept free of stars (text column)
uniform float uClearTop;  // screen-space fraction at the top kept free of stars (navigation)

const float TAU = 6.2831853;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
float fade(float n){ return clamp(n * 13.0, 0.0, 1.0); }

// The statue (wings included) — never animated, never starred.
float statueMask(vec2 uv){
  return fade(uv.x - 0.63) * fade(0.87 - uv.x) * fade(uv.y - 0.065) * fade(0.68 - uv.y);
}
// Painterly regions of this specific painting (uv: 0,0 = top-left).
float regionMask(vec2 uv){
  float u = uv.x, v = uv.y, m;
  if (v > 0.825) m = 0.52 * fade(v - 0.81);
  else m = max(fade(0.38 - v) * fade(1.3 * u - 0.37 - v), fade(u - 0.79) * fade(0.76 - v) * fade(v - 1.09 + u * 0.94));
  return m * (1.0 - statueMask(uv));
}
float windowMask(vec2 uv){
  vec2 d = (uv - vec2(0.527, 0.56)) / vec2(0.06, 0.24);
  return smoothstep(1.0, 0.35, length(d));
}
float wave(vec2 uv, float t){
  float a = uv.x * 10.0 + uv.y * 13.0 + sin(uv.x * 16.0 + uv.y * 20.0) * 0.65 + sin(uv.x * 63.0 + uv.y * 79.0) * 0.21;
  return 0.68 * sin(a - t) + 0.32 * sin(3.0 * a - 2.0 * t);
}

void main(){
  vec2 p = gl_FragCoord.xy / uRes;
  p.y = 1.0 - p.y;
  float ca = uRes.x / uRes.y;
  vec2 uv = p;
  if (ca > uImgAspect) { float fy = uImgAspect / ca; uv.y = p.y * fy + (1.0 - fy) * uFocus.y; }
  else { float fx = ca / uImgAspect; uv.x = p.x * fx + (1.0 - fx) * uFocus.x; }

  float ph = uTime / uCycle;            // 0..1 through the day
  vec3 base = texture2D(uTex, uv).rgb;
  float sat = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b));
  float lum = (base.r + base.g + base.b);
  float w = regionMask(uv) * clamp((sat * 255.0 - 45.0) / 103.0, 0.0, 1.0) * min(1.0, lum * 255.0 / 250.0) * uIntensity * uFeat.x;

  // ── Painterly pass ──────────────────────────────────────────────────────────────
  // Pigment drift: domain-warped flow displaces lookups inside the painterly mask only (1× per day).
  float tf = 2.9 * sin(TAU * ph);
  vec2 q = vec2(fbm(uv * 3.0 + vec2(tf, -tf * 0.6)), fbm(uv * 3.0 + vec2(5.2, 1.3) - tf * 0.8));
  float r = fbm(uv * 2.6 + 3.2 * q + vec2(-tf * 0.5, tf * 0.35));
  vec2 disp = (q - 0.5) * 0.009 * w;
  vec3 col = texture2D(uTex, uv + disp).rgb;

  // Warm/cool bleed (4× per day).
  float tw = TAU * 4.0 * ph;
  float s = wave(uv, tw);
  float warm = max(0.0, s) * w, cool = max(0.0, -s) * w;
  col += vec3(warm * 0.30 - cool * 0.50, warm * 0.20 + cool * 0.10, cool * 0.48 - warm * 0.15) * 0.75;
  // Noise-driven seepage of amber into teal/ultramarine strokes.
  vec3 amber = vec3(0.953, 0.639, 0.310), teal = vec3(0.263, 0.553, 0.533);
  col = mix(col, mix(teal, amber, smoothstep(0.35, 0.75, r)), 0.16 * w);

  // Floor reflection follows the sky's phase.
  float floorW = smoothstep(0.80, 0.86, uv.y) * uIntensity * uFeat.z;
  float sf = wave(vec2(uv.x, 0.22 + (uv.y - 0.82) * 0.4), tw);
  col += floorW * vec3(max(0.0, sf) * 0.07, max(0.0, sf) * 0.045, max(0.0, -sf) * 0.08);

  // Window light breathing (5× per day).
  float wm = windowMask(uv);
  float breath = 0.5 + 0.5 * sin(TAU * 5.0 * ph);
  col += wm * (0.035 + 0.045 * breath) * vec3(1.0, 0.86, 0.62) * uIntensity;

  // Dust motes: sparse, slow, only where there is light.
  float drift = sin(TAU * ph);
  vec2 cell = gl_FragCoord.xy / 34.0;
  vec2 id = floor(cell + vec2(0.0, drift * 0.46));
  float on = step(0.72, hash(id));
  vec2 pos = vec2(hash(id + 3.1), fract(hash(id + 7.7) + drift * 0.16));
  float d = length(fract(cell + vec2(0.0, drift * 0.46)) - pos);
  float lit = clamp(wm * 1.4 + smoothstep(0.55, 0.9, lum / 3.0) * 0.6, 0.0, 1.0);
  col += on * smoothstep(0.06, 0.0, d) * 0.22 * lit * uIntensity;

  // Pointer light: faint and eased in JS.
  float md = length((uv - uMouse) * vec2(uImgAspect, 1.0));
  col += uMouseOn * exp(-md * md / 0.035) * 0.05 * vec3(1.0, 0.82, 0.58) * uIntensity;

  vec3 painted = clamp(col, 0.0, 1.0);

  // ── A day in light ──────────────────────────────────────────────────────────────
  float a = ph * 7.0; // 0 dawn · 1 morning · 2 noon · 3 afternoon · 4 sunset · 5 night · 6 midnight · 7 dawn
  float dawn     = 1.0 - smoothstep(0.04, 0.99, min(a, 7.0 - a));
  float morning  = 1.0 - smoothstep(0.04, 0.99, abs(a - 1.0));
  float noon     = 1.0 - smoothstep(0.04, 0.99, abs(a - 2.0));
  float pm       = 1.0 - smoothstep(0.04, 0.99, abs(a - 3.0));
  float dusk     = 1.0 - smoothstep(0.04, 0.99, abs(a - 4.0));
  float blue     = 1.0 - smoothstep(0.04, 0.99, abs(a - 5.0));
  float midnight = 1.0 - smoothstep(0.04, 0.99, abs(a - 6.0));

  vec3 paint = painted;
  float value  = dot(paint, vec3(0.29, 0.55, 0.16));
  float high   = smoothstep(0.60, 1.0, value);
  float heat   = smoothstep(-0.1, 0.52, paint.r - paint.b);       // warm strokes vs cool strokes
  float height = smoothstep(0.02, 0.65, uv.y + 0.15 * (r - 0.5));  // ceiling (0) → floor (1)

  // Dawn: sepia, burnt umber and rose gold over a last trace of night blue.
  vec3 sepia = vec3(1.02, 0.695, 0.48) * value * value + vec3(0.10, 0.10, 0.16) * value + vec3(0.155, 0.17, 0.16) * high;
  sepia += vec3(0.12, 0.055, 0.025) * heat * value;
  // Morning: ivory, pale gold, peach, a pale blue under the vault.
  vec3 early = paint * vec3(0.76, 0.76, 0.81) + vec3(0.30, 0.29, 0.20) * value + vec3(0.10, 0.055, 0.01) * heat;
  early += vec3(-0.18, 0.06, 0.18) * (1.0 - height) * value;
  // Noon: clear blue, cyan, bright white light — highlights kept below clipping.
  vec3 day = paint * vec3(0.78, 0.86, 0.99) + vec3(0.18, 0.22, 0.28) * value;
  day += vec3(-0.39, 0.095, 0.28) * (1.0 - height) * value;
  // Sunset: vermilion, scarlet, burnt orange, molten gold against violet shadow.
  vec3 fire = mix(vec3(0.39, 0.13, 0.54), vec3(1.49, 0.21, 0.027), clamp(heat * 0.84 + height * 0.42, 0.0, 1.0)) * value;
  fire += vec3(0.50, 0.60, 0.04) * value * value * value + vec3(0.18, 0.31, 0.57) * high * high;
  fire += vec3(0.17, 0.035, 0.026) * heat * value;
  // Blue hour / night: indigo, violet, amethyst, Prussian blue.
  vec3 evening = mix(vec3(0.145, 0.22, 0.67), vec3(0.63, 0.24, 0.60), heat * 0.62 + height * 0.38) * value;
  evening += vec3(0.36, 0.41, 0.39) * high * high + vec3(0.15, 0.045, 0.10) * value * height;
  // Midnight: deep navy with moonlit silver on the marble.
  vec3 night = vec3(0.045, 0.135, 0.345) * value + vec3(0.25, 0.30, 0.35) * high * high;
  night += vec3(0.23, 0.33, 0.37) * pow(value, 9.0) + vec3(0.09, 0.035, 0.12) * heat * value;

  col = sepia * dawn + early * morning + day * noon + paint * pm + fire * dusk + evening * blue + night * midnight;
  col /= max(0.98, dawn + morning + noon + pm + dusk + blue + midnight);

  // A low sun moves behind the leaded glass; the mullions mask it. Reflections follow the lit panes.
  float glass = smoothstep(0.23, 0.54, base.g);
  float aperture = 1.0 - smoothstep(0.045, 0.074, abs(uv.x - 0.527));
  float rise = smoothstep(0.0, 1.4, a);
  float set = smoothstep(3.45, 4.49, a);
  float sx = 0.532 + 0.024 * rise + 0.006 * set;
  float sy = 0.665 - 0.30 * rise + 0.314 * set;
  float sunW = ((1.0 - smoothstep(1.0, 1.75, a)) * smoothstep(0.0, 0.23, a) + smoothstep(3.47, 3.95, a) * (1.0 - smoothstep(4.2, 4.5, a))) * uFeat.y;
  float dist = length((uv - vec2(sx, sy)) * vec2(uImgAspect, 1.0));
  float corona = exp(-dist * 10.0) * 0.42 + exp(-dist * 27.0) * 0.40;
  vec3 gold = mix(vec3(1.0, 0.60, 0.21), vec3(1.0, 0.30, 0.045), set);
  col *= 1.0 - vec3(0.08, 0.32, 0.54) * exp(-dist * 9.0) * sunW;
  col += gold * sunW * corona * (0.35 + 0.85 * glass);
  col += sunW * (1.0 - smoothstep(0.014, 0.023, dist)) * vec3(1.0, 0.84, 0.63) * glass * aperture;
  col += exp(-abs(uv.x - sx) * 19.0) * smoothstep(0.80, 0.86, uv.y) * value * gold * sunW * 0.81 * uFeat.z;
  // Horizon glow: sunset band, then the last afterglow of blue hour.
  col += vec3(0.83, 0.21, 0.035) * dusk * exp(-abs(uv.y - 0.59) * 5.0) * value * 0.6 * uFeat.y;
  col += vec3(0.93, 0.33, 0.12) * blue * exp(-abs(uv.y - 0.665) * 14.0) * value * 0.66 * uFeat.y;

  // Stars: fixed to the artwork, each with its own size, brightness and slow twinkle.
  float stars = (blue * 0.57 + midnight) * uFeat.w;
  if (stars > 0.0) {
    float sky = smoothstep(0.29, 0.43, uv.x) * (1.0 - smoothstep(0.105, 0.36, uv.y)) * (1.0 - smoothstep(0.62, 0.69, uv.x));
    sky += smoothstep(0.84, 0.99, uv.x) * smoothstep(0.10, 0.31, uv.y) * (1.0 - smoothstep(0.40, 0.57, uv.y));
    sky += aperture * smoothstep(0.29, 0.43, uv.y) * (1.0 - smoothstep(0.52, 0.65, uv.y)) * glass;
    sky *= 1.0 - statueMask(uv);                                        // never on the statue
    sky *= smoothstep(uClearLeft, uClearLeft + 0.08, p.x);              // never under the text column
    sky *= smoothstep(uClearTop, uClearTop + 0.05, p.y);                // never under the navigation
    vec2 grid = uv * vec2(uImgAspect, 1.0) * 31.0;
    vec2 tile = floor(grid);
    float seed = hash(tile + 21.0);
    vec2 off = abs(fract(grid) - 0.15 - 0.70 * vec2(hash(tile + 3.0), hash(tile + 4.0)));
    // 2–5 twinkles per phase-unit: at most a few per minute, never a flash.
    float spark = 0.62 + 0.38 * sin(TAU * (seed + a * (2.0 + floor(4.0 * hash(tile + 9.0)))));
    float radius = length(off);
    float core = 1.0 - smoothstep(0.008, 0.038 + 0.042 * seed, radius);
    float crossRay = exp(-min(off.x, off.y) * 87.0 - radius * 8.0) * smoothstep(0.85, 0.97, seed);
    float glint = core + exp(-radius * 13.0) * 0.45 + crossRay * 1.45;
    col += 1.55 * sky * stars * smoothstep(0.19, 0.91, seed) * spark * glint * mix(vec3(0.65, 0.88, 1.0), vec3(1.0, 0.93, 0.69), seed);
  }

  gl_FragColor = vec4(clamp(mix(painted, col, uDaylight), 0.0, 1.0), 1.0);
}`;

export interface DaylightPaintingOptions {
  /** Horizontal/vertical focus when the canvas crops the image (0..1). */
  focus?: [number, number];
  /** 0..1, painterly motion strength. Banners use less than the hero. */
  intensity?: number;
  /** 0..1, day-cycle grade strength. Defaults: hero 1.0, banners daylightConfig.bannerIntensity. */
  daylight?: number;
  /** Faint light following the pointer. */
  pointer?: boolean;
  /** Screen fractions kept free of stars (text column on the left, navigation on top). */
  clearLeft?: number;
  clearTop?: number;
  /** Element whose --ew-daylight-shade custom property darkens the text side in bright phases. */
  shadeTarget?: HTMLElement | null;
  onFallback?: (reason: string) => void;
  onReady?: () => void;
}

export interface DaylightPainting {
  setPaused(paused: boolean): void;
  destroy(): void;
}

const MAX_W = 1600;
/** Quality tiers for slow devices: [frame interval ms, DPR scale]. The last tier gives up. */
const TIERS: Array<[number, number]> = [[1000 / daylightConfig.targetFPS, 1], [50, 0.8], [80, 0.6]];

export function startDaylightPainting(canvas: HTMLCanvasElement, imageUrl: string, opts: DaylightPaintingOptions = {}): DaylightPainting {
  const cfg = daylightConfig;
  const reduce = cfg.respectReducedMotion && typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = phaseStart(cfg.fallbackPhase); // afternoon = the original painting
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
  let destroyed = false;
  let userPaused = false;
  let visible = true;
  let onScreen = true;
  let raf = 0;
  let last = 0;
  let tier = 0;
  let slowFrames = 0;
  let sampled = 0;
  let lastShade = -1;
  let lastShadeAt = 0;
  const mouse = { x: 0.7, y: 0.4, tx: 0.7, ty: 0.4, on: 0, ton: 0 };
  const noop: DaylightPainting = { setPaused() {}, destroy() {} };

  if (!gl) {
    opts.onFallback?.('webgl-unavailable');
    return noop;
  }
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  let prog: WebGLProgram;
  try {
    prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
  } catch {
    opts.onFallback?.('shader-failed');
    return noop;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = (n: string) => gl.getUniformLocation(prog, n);
  const uRes = U('uRes'), uImg = U('uImgAspect'), uFocus = U('uFocus'), uTime = U('uTime'), uCycle = U('uCycle');
  const uMouse = U('uMouse'), uMouseOn = U('uMouseOn'), uInt = U('uIntensity'), uDay = U('uDaylight');
  gl.uniform2f(uFocus, opts.focus?.[0] ?? 0.62, opts.focus?.[1] ?? 0.5);
  gl.uniform1f(uInt, opts.intensity ?? 1);
  gl.uniform1f(uDay, cfg.enabled ? (opts.daylight ?? 1) : 0);
  gl.uniform1f(uCycle, cfg.cycleDuration);
  gl.uniform4f(U('uFeat'), +cfg.enablePigmentFlow, +cfg.enableSunlight, +cfg.enableReflections, +cfg.enableStars);
  gl.uniform1f(U('uClearLeft'), opts.clearLeft ?? 0.46);
  gl.uniform1f(U('uClearTop'), opts.clearTop ?? 0.09);

  const tex = gl.createTexture();
  let imgAspect = 16 / 9;
  let ready = false;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, cfg.maxDevicePixelRatio) * TIERS[tier]![1];
    let w = Math.max(1, Math.round(rect.width * dpr));
    let h = Math.max(1, Math.round(rect.height * dpr));
    if (w > MAX_W) { h = Math.round((h * MAX_W) / w); w = MAX_W; }
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(uRes, canvas.width, canvas.height);
  };

  const timeOfDay = () => (reduce || !cfg.enabled ? still : daylightClock.seconds());

  const updateShade = (t: number, now: number) => {
    const el = opts.shadeTarget;
    if (!el || now - lastShadeAt < 250) return; // a few style writes per second, never per frame
    lastShadeAt = now;
    const v = Math.round(textShade(t) * (opts.daylight ?? 1) * 100) / 100;
    if (v !== lastShade) { el.style.setProperty('--ew-daylight-shade', String(v)); lastShade = v; }
  };

  const render = () => {
    if (!ready || destroyed) return;
    const t = timeOfDay();
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    mouse.on += (mouse.ton - mouse.on) * 0.05;
    gl.uniform1f(uTime, t);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uMouseOn, opts.pointer && cfg.enablePointerLight ? mouse.on : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    updateShade(t, performance.now());
  };

  const running = () => !destroyed && ready && !userPaused && visible && onScreen && !reduce;
  const loop = (now: number) => {
    raf = 0;
    if (!running()) return;
    const interval = TIERS[tier]![0];
    const dt = last ? now - last : interval;
    if (dt >= interval - 1) {
      const start = performance.now();
      render();
      last = now;
      // Low-performance guard: step down resolution and frame rate; give up only after the last tier.
      const cost = performance.now() - start;
      sampled++;
      if (dt > interval * 2.1 || cost > 24) slowFrames++;
      if (sampled >= 90) {
        if (slowFrames > 60) {
          if (tier < TIERS.length - 1) { tier++; resize(); }
          else { opts.onFallback?.('low-performance'); return; }
        }
        sampled = 0;
        slowFrames = 0;
      }
    }
    raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && running()) { last = 0; raf = requestAnimationFrame(loop); } };

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    if (destroyed) return;
    imgAspect = img.naturalWidth / img.naturalHeight;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.uniform1f(uImg, imgAspect);
    ready = true;
    resize();
    render();
    opts.onReady?.();
    kick();
  };
  img.onerror = () => opts.onFallback?.('image-failed');
  img.src = imageUrl;

  const unregister = daylightClock.register(render); // seek while paused redraws once
  const ro = new ResizeObserver(() => { if (ready) { resize(); render(); } });
  ro.observe(canvas);
  const io = new IntersectionObserver((entries) => { onScreen = entries.some((e) => e.isIntersecting); kick(); });
  io.observe(canvas);
  const onVis = () => { visible = document.visibilityState === 'visible'; kick(); };
  document.addEventListener('visibilitychange', onVis);
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    mouse.tx = px; mouse.ty = py; mouse.ton = px >= 0 && px <= 1 && py >= 0 && py <= 1 ? 1 : 0;
  };
  const onLeave = () => { mouse.ton = 0; };
  if (opts.pointer) {
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
  }
  const onLost = (e: Event) => { e.preventDefault(); ready = false; opts.onFallback?.('context-lost'); };
  canvas.addEventListener('webglcontextlost', onLost);

  return {
    setPaused(p: boolean) {
      userPaused = p;
      if (p) render(); // hold the exact frame of the frozen time of day
      kick();
    },
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      unregister();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.getExtension('WEBGL_lose_context')?.loseContext(); // release the GPU context now, not at GC
    },
  };
}
