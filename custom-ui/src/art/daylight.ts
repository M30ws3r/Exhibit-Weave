/**
 * "A Day in Light" — shared settings and clock for the Living Painting's day cycle.
 *
 * Purely decorative: nothing here is read by the exposure engine, and the colours of the
 * day never touch data/status colours (Safe / Caution / Critical stay in tokens.css).
 *
 * One clock for the whole app session, so moving between Gallery, Planner, Worldwide and
 * Assistant continues the current time of day instead of restarting at dawn.
 */

export const PHASES = ['dawn', 'morning', 'noon', 'afternoon', 'sunset', 'night', 'midnight'] as const;
export type Phase = (typeof PHASES)[number];

/** Build-time override for demos: `VITE_EW_DAYLIGHT_CYCLE=28 npm run landing`. */
const envCycle = Number(import.meta.env.VITE_EW_DAYLIGHT_CYCLE);

export const daylightConfig = {
  enabled: true,
  /** Seconds for one full day (dawn → … → midnight → dawn). 84 = 12 s per phase; 28 for demo videos. */
  cycleDuration: Number.isFinite(envCycle) && envCycle >= 7 ? envCycle : 84,
  initialPhase: 'dawn' as Phase,
  /** Every animated term in the shader is a whole harmonic of the cycle, so the loop has no seam. */
  seamlessLoop: true,
  landingIntensity: 1.0,
  bannerIntensity: 0.45,
  enableStars: true,
  enableSunlight: true,
  enableReflections: true,
  enablePigmentFlow: true,
  enablePointerLight: true,
  targetFPS: 30,
  maxDevicePixelRatio: 1.25,
  respectReducedMotion: true,
  /** Shown when motion is reduced: the original painting, untouched. */
  fallbackPhase: 'afternoon' as Phase,
};

export const phaseStart = (p: Phase, cycle = daylightConfig.cycleDuration) => (PHASES.indexOf(p) * cycle) / PHASES.length;

/** JS mirror of the shader's phase weights (same smoothstep blend). Used for the text shade only. */
export function phaseWeights(seconds: number, cycle = daylightConfig.cycleDuration): Record<Phase, number> {
  const a = (((seconds / cycle) % 1) + 1) % 1 * 7;
  const ss = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const w = (d: number) => 1 - ss(0.04, 0.99, d);
  return { dawn: w(Math.min(a, 7 - a)), morning: w(Math.abs(a - 1)), noon: w(Math.abs(a - 2)), afternoon: w(Math.abs(a - 3)), sunset: w(Math.abs(a - 4)), night: w(Math.abs(a - 5)), midnight: w(Math.abs(a - 6)) };
}

/**
 * How much extra darkening the left text area needs at this time of day (0..1).
 * Bright phases (morning, noon, sunset) get more so white and gold type keep their contrast.
 */
export function textShade(seconds: number): number {
  const w = phaseWeights(seconds);
  return Math.min(1, w.dawn * 0.3 + w.morning * 1.0 + w.noon * 1.0 + w.afternoon * 0.0 + w.sunset * 0.7 + w.night * 0.1);
}

type Listener = () => void;

/** performance.now()-based clock shared by every painting. Pausing freezes the time of day. */
class DaylightClock {
  private acc = phaseStart(daylightConfig.initialPhase);
  private startedAt: number | null = performance.now();
  private renderers = new Set<Listener>();

  /** Seconds into the current day, 0..cycleDuration. */
  seconds(): number {
    const run = this.startedAt === null ? 0 : (performance.now() - this.startedAt) / 1000;
    const c = daylightConfig.cycleDuration;
    return (((this.acc + run) % c) + c) % c;
  }
  get paused() { return this.startedAt === null; }
  setPaused(p: boolean) {
    if (p === this.paused) return;
    if (p) { this.acc = this.seconds(); this.startedAt = null; }
    else { this.startedAt = performance.now(); }
  }
  /** Jump to a time of day (verification / demo recording). */
  seek(sec: number) {
    this.acc = sec;
    if (!this.paused) this.startedAt = performance.now();
    this.renderNow();
  }
  /** Paintings register a synchronous draw so a seek while paused still updates the frame. */
  register(fn: Listener) { this.renderers.add(fn); return () => { this.renderers.delete(fn); }; }
  renderNow() { this.renderers.forEach((fn) => fn()); }
}

export const daylightClock = new DaylightClock();

// Non-production builds only: a handle for scripted screenshots of each phase.
if (import.meta.env.MODE !== 'production' && typeof window !== 'undefined') {
  (window as unknown as { __ewDaylight: unknown }).__ewDaylight = {
    seek: (s: number) => daylightClock.seek(s),
    pause: () => daylightClock.setPaused(true),
    resume: () => daylightClock.setPaused(false),
    seconds: () => daylightClock.seconds(),
    cycle: () => daylightConfig.cycleDuration,
  };
}
