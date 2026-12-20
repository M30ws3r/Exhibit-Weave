/**
 * Living Painting — WebGL fragment-shader animation over a still painting.
 *
 * The architecture and the statue stay put: every effect is weighted by a mask built from the
 * painting itself (colour saturation × hand-tuned regions of the painterly sky and floor, with the
 * statue cut out). Inside the mask:
 *   • pigment drift — domain-warped fBm noise displaces texture lookups by a few pixels (≈31 s cycle)
 *   • warm/cool bleed — amber light seeps between ultramarine/teal strokes (≈22 s cycle)
 *   • window light — the arched window's glow breathes slowly (≈17 s cycle)
 *   • floor reflection — the polished floor picks up the sky's warm/cool phase
 *   • dust — sparse motes drift upward inside the light, only in lit regions
 *   • pointer light — an optional, faint warm glow that eases toward the cursor
 * Layers run on different periods so the loop never feels mechanical.
 *
 * Runtime safety: pauses when hidden / off-screen / paused by the user, honours
 * prefers-reduced-motion (renders one still frame), caps resolution and frame rate, and
 * degrades to the static image if WebGL is missing or frames stay slow.
 */

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uImgAspect;
uniform vec2 uFocus;
uniform float uTime;
uniform vec2 uMouse;
uniform float uMouseOn;
uniform float uIntensity;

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

// Painterly regions of this specific painting (uv: 0,0 = top-left).
float regionMask(vec2 uv){
  float u = uv.x, v = uv.y, m;
  if (v > 0.825) m = 0.52 * fade(v - 0.81);
  else m = max(fade(0.38 - v) * fade(1.3 * u - 0.37 - v), fade(u - 0.79) * fade(0.76 - v) * fade(v - 1.09 + u * 0.94));
  m *= 1.0 - fade(u - 0.63) * fade(0.87 - u) * fade(v - 0.065) * fade(0.68 - v); // statue stays still
  return m;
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

  float t = uTime;
  vec3 base = texture2D(uTex, uv).rgb;
  float sat = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b));
  float lum = (base.r + base.g + base.b);
  float w = regionMask(uv) * clamp((sat * 255.0 - 45.0) / 103.0, 0.0, 1.0) * min(1.0, lum * 255.0 / 250.0) * uIntensity;

  // Pigment drift: domain-warped flow displaces lookups inside the painterly mask only.
  float tf = t * 0.2027; // ~31 s
  vec2 q = vec2(fbm(uv * 3.0 + vec2(tf, -tf * 0.6)), fbm(uv * 3.0 + vec2(5.2, 1.3) - tf * 0.8));
  float r = fbm(uv * 2.6 + 3.2 * q + vec2(-tf * 0.5, tf * 0.35));
  vec2 disp = (q - 0.5) * 0.009 * w;
  vec3 col = texture2D(uTex, uv + disp).rgb;

  // Warm/cool bleed (~22 s).
  float tw = t * 0.2856;
  float s = wave(uv, tw);
  float warm = max(0.0, s) * w, cool = max(0.0, -s) * w;
  col += vec3(warm * 0.30 - cool * 0.50, warm * 0.20 + cool * 0.10, cool * 0.48 - warm * 0.15) * 0.75;
  // Noise-driven seepage of amber into teal/ultramarine strokes.
  vec3 amber = vec3(0.953, 0.639, 0.310), teal = vec3(0.263, 0.553, 0.533);
  col = mix(col, mix(teal, amber, smoothstep(0.35, 0.75, r)), 0.16 * w);

  // Floor reflection follows the sky's phase (mirrored sample from the upper painterly band).
  float floorW = smoothstep(0.80, 0.86, uv.y) * uIntensity;
  float sf = wave(vec2(uv.x, 0.22 + (uv.y - 0.82) * 0.4), tw);
  col += floorW * vec3(max(0.0, sf) * 0.07, max(0.0, sf) * 0.045, max(0.0, -sf) * 0.08);

  // Window light breathing (~17 s).
  float wm = windowMask(uv);
  float breath = 0.5 + 0.5 * sin(t * 0.3696);
  col += wm * (0.035 + 0.045 * breath) * vec3(1.0, 0.86, 0.62) * uIntensity;

  // Dust motes: sparse, slow, only where there is light.
  vec2 cell = gl_FragCoord.xy / 34.0;
  vec2 id = floor(cell + vec2(0.0, t * 0.035));
  float on = step(0.72, hash(id));
  vec2 pos = vec2(hash(id + 3.1), fract(hash(id + 7.7) + t * 0.012));
  float d = length(fract(cell + vec2(0.0, t * 0.035)) - pos);
  float lit = clamp(wm * 1.4 + smoothstep(0.55, 0.9, lum / 3.0) * 0.6, 0.0, 1.0);
  col += on * smoothstep(0.06, 0.0, d) * 0.22 * lit * uIntensity;

  // Pointer light: faint and eased in JS.
  float md = length((uv - uMouse) * vec2(uImgAspect, 1.0));
  col += uMouseOn * exp(-md * md / 0.035) * 0.05 * vec3(1.0, 0.82, 0.58) * uIntensity;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export interface LivingPaintingOptions {
  /** Horizontal/vertical focus when the canvas crops the image (0..1). */
  focus?: [number, number];
  /** 0..1, scales every effect. Banners use less than the hero. */
  intensity?: number;
  /** Faint light following the pointer. */
  pointer?: boolean;
  /** Called when the renderer gives up and the static image should stay visible. */
  onFallback?: (reason: string) => void;
  onReady?: () => void;
}

export interface LivingPainting {
  setPaused(paused: boolean): void;
  destroy(): void;
}

const MAX_W = 1600;
const FRAME_MS = 33; // ~30 fps is plenty for slow paint

export function startLivingPainting(canvas: HTMLCanvasElement, imageUrl: string, opts: LivingPaintingOptions = {}): LivingPainting {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
  let destroyed = false;
  let userPaused = false;
  let visible = true;
  let onScreen = true;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let slowFrames = 0;
  let sampled = 0;
  const mouse = { x: 0.7, y: 0.4, tx: 0.7, ty: 0.4, on: 0, ton: 0 };

  const noop: LivingPainting = { setPaused() {}, destroy() {} };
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
  const uRes = U('uRes'), uImg = U('uImgAspect'), uFocus = U('uFocus'), uTime = U('uTime');
  const uMouse = U('uMouse'), uMouseOn = U('uMouseOn'), uInt = U('uIntensity');
  gl.uniform2f(uFocus, opts.focus?.[0] ?? 0.62, opts.focus?.[1] ?? 0.5);
  gl.uniform1f(uInt, opts.intensity ?? 1);

  const tex = gl.createTexture();
  let imgAspect = 16 / 9;
  let ready = false;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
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

  const render = (t: number) => {
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    mouse.on += (mouse.ton - mouse.on) * 0.05;
    gl.uniform1f(uTime, t);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uMouseOn, opts.pointer ? mouse.on : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const running = () => !destroyed && ready && !userPaused && visible && onScreen && !reduce;

  const loop = (now: number) => {
    raf = 0;
    if (!running()) return;
    const dt = last ? now - last : FRAME_MS;
    if (dt >= FRAME_MS) {
      const start = performance.now();
      clock += Math.min(dt, 80) / 1000;
      render(clock);
      last = now;
      // Low-performance guard: if most frames are slow for ~3 s, freeze on the current frame.
      const cost = performance.now() - start;
      sampled++;
      if (dt > 70 || cost > 24) slowFrames++;
      if (sampled >= 90) {
        if (slowFrames > 60) {
          userPaused = true;
          opts.onFallback?.('low-performance');
          return;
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
    render(clock);
    opts.onReady?.();
    kick();
  };
  img.onerror = () => opts.onFallback?.('image-failed');
  img.src = imageUrl;

  const ro = new ResizeObserver(() => { if (ready) { resize(); render(clock); } });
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
    setPaused(p: boolean) { userPaused = p; kick(); },
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    },
  };
}
