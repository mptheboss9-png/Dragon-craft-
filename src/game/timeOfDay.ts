import { TimeCycleSpeed, TimeOfDayPreset } from './types';

export interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface AtmosphereState {
  cycleTime: number;
  phase: TimeOfDayPreset;
  zenith: RgbTuple;
  horizon: RgbTuple;
  sunGlow: RgbTuple;
  sunLightColor: RgbTuple;
  hemiSky: RgbTuple;
  hemiGround: RgbTuple;
  rimColor: RgbTuple;
  mountainColor: RgbTuple;
  waterColor: RgbTuple;
  cloudColor: RgbTuple;
  moonColor: RgbTuple;
  sunDir: Vec3Tuple;
  moonDir: Vec3Tuple;
  keyLightDir: Vec3Tuple;
  sunIntensity: number;
  hemiIntensity: number;
  rimIntensity: number;
  starIntensity: number;
  sunDiscOpacity: number;
  moonDiscOpacity: number;
  cloudOpacity: number;
  fogDensity: number;
  exposure: number;
}

export const TIME_CYCLE_DURATIONS_SEC: Record<TimeCycleSpeed, number> = {
  relaxed: 240,
  normal: 120,
  fast: 30,
};

export const TIME_PRESET_VALUES: Record<TimeOfDayPreset, number> = {
  dawn: 0.03,
  day: 0.22,
  sunset: 0.48,
  night: 0.75,
};

interface SkyKeyframe {
  t: number; // 0..1
  zenith: RgbTuple;
  horizon: RgbTuple;
  sunGlow: RgbTuple;
  sunLightColor: RgbTuple;
  hemiSky: RgbTuple;
  hemiGround: RgbTuple;
  rimColor: RgbTuple;
  mountainColor: RgbTuple;
  waterColor: RgbTuple;
  cloudColor: RgbTuple;
  sunIntensity: number;
  hemiIntensity: number;
  rimIntensity: number;
  starIntensity: number;
  fogDensity: number;
  exposure: number;
}

function hex(h: string): RgbTuple {
  const clean = h.startsWith('#') ? h.slice(1) : h;
  const n = parseInt(clean, 16);
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  };
}

// Smooth circular 24h cycle keyframes:
// 0.00 = Sunrise/Dawn (06:00)
// 0.125 = Morning (09:00)
// 0.25 = Noon/Day (12:00)
// 0.40 = Golden Hour (15:36)
// 0.50 = Sunset (18:00)
// 0.58 = Dusk (19:55)
// 0.75 = Midnight/Night (00:00)
// 0.92 = Pre-Dawn (04:05)
const KEYFRAMES: SkyKeyframe[] = [
  {
    t: 0.0, // Dawn
    zenith: hex('#37467a'),
    horizon: hex('#f2a06b'),
    sunGlow: hex('#ffbf75'),
    sunLightColor: hex('#ffb570'),
    hemiSky: hex('#f2ae82'),
    hemiGround: hex('#3f2f38'),
    rimColor: hex('#8a9ad4'),
    mountainColor: hex('#56475a'),
    waterColor: hex('#2e5a72'),
    cloudColor: hex('#ffd5b8'),
    sunIntensity: 1.15,
    hemiIntensity: 0.58,
    rimIntensity: 0.36,
    starIntensity: 0.15,
    fogDensity: 0.0155,
    exposure: 1.05,
  },
  {
    t: 0.11, // Morning
    zenith: hex('#2568b5'),
    horizon: hex('#b4dcf4'),
    sunGlow: hex('#fff4d4'),
    sunLightColor: hex('#fff1cf'),
    hemiSky: hex('#9bd3ff'),
    hemiGround: hex('#4b3b2a'),
    rimColor: hex('#7fb3e8'),
    mountainColor: hex('#4c667d'),
    waterColor: hex('#116684'),
    cloudColor: hex('#ffffff'),
    sunIntensity: 1.75,
    hemiIntensity: 0.72,
    rimIntensity: 0.46,
    starIntensity: 0.0,
    fogDensity: 0.0145,
    exposure: 1.08,
  },
  {
    t: 0.25, // High Noon
    zenith: hex('#1e5ea8'),
    horizon: hex('#bce2f7'),
    sunGlow: hex('#fff8e6'),
    sunLightColor: hex('#fff6dc'),
    hemiSky: hex('#a8dbff'),
    hemiGround: hex('#544332'),
    rimColor: hex('#8ec0f2'),
    mountainColor: hex('#4a647a'),
    waterColor: hex('#0e6382'),
    cloudColor: hex('#ffffff'),
    sunIntensity: 1.95,
    hemiIntensity: 0.78,
    rimIntensity: 0.5,
    starIntensity: 0.0,
    fogDensity: 0.014,
    exposure: 1.1,
  },
  {
    t: 0.41, // Late Afternoon / Golden Hour
    zenith: hex('#2b589c'),
    horizon: hex('#e8c39b'),
    sunGlow: hex('#ffd891'),
    sunLightColor: hex('#ffd08a'),
    hemiSky: hex('#c9c5e0'),
    hemiGround: hex('#4d382b'),
    rimColor: hex('#82a2d6'),
    mountainColor: hex('#54596e'),
    waterColor: hex('#1b5b73'),
    cloudColor: hex('#ffebcf'),
    sunIntensity: 1.6,
    hemiIntensity: 0.65,
    rimIntensity: 0.42,
    starIntensity: 0.0,
    fogDensity: 0.015,
    exposure: 1.08,
  },
  {
    t: 0.5, // Sunset
    zenith: hex('#2d2554'),
    horizon: hex('#e87846'),
    sunGlow: hex('#ffb36b'),
    sunLightColor: hex('#ff944d'),
    hemiSky: hex('#f39c6b'),
    hemiGround: hex('#2c2233'),
    rimColor: hex('#7363a8'),
    mountainColor: hex('#4f3848'),
    waterColor: hex('#2d495e'),
    cloudColor: hex('#ffb88f'),
    sunIntensity: 1.25,
    hemiIntensity: 0.55,
    rimIntensity: 0.34,
    starIntensity: 0.25,
    fogDensity: 0.016,
    exposure: 1.04,
  },
  {
    t: 0.59, // Dusk / Twilight
    zenith: hex('#131936'),
    horizon: hex('#4a395c'),
    sunGlow: hex('#b5685e'),
    sunLightColor: hex('#7ea4d8'),
    hemiSky: hex('#464e7a'),
    hemiGround: hex('#181826'),
    rimColor: hex('#4e6494'),
    mountainColor: hex('#23253a'),
    waterColor: hex('#13293d'),
    cloudColor: hex('#6c688a'),
    sunIntensity: 0.55,
    hemiIntensity: 0.44,
    rimIntensity: 0.28,
    starIntensity: 0.72,
    fogDensity: 0.0165,
    exposure: 1.02,
  },
  {
    t: 0.75, // Midnight
    zenith: hex('#070d1c'),
    horizon: hex('#16243d'),
    sunGlow: hex('#6488b8'),
    sunLightColor: hex('#8bb8e8'),
    hemiSky: hex('#28436b'),
    hemiGround: hex('#0d121c'),
    rimColor: hex('#3c5985'),
    mountainColor: hex('#111a2b'),
    waterColor: hex('#091b2c'),
    cloudColor: hex('#394b66'),
    sunIntensity: 0.68,
    hemiIntensity: 0.42,
    rimIntensity: 0.3,
    starIntensity: 1.0,
    fogDensity: 0.017,
    exposure: 1.04,
  },
  {
    t: 0.91, // Pre-Dawn
    zenith: hex('#172145'),
    horizon: hex('#5b4668'),
    sunGlow: hex('#d9846a'),
    sunLightColor: hex('#9cb4db'),
    hemiSky: hex('#545a8a'),
    hemiGround: hex('#1e1d2b'),
    rimColor: hex('#5a6b9e'),
    mountainColor: hex('#282a40'),
    waterColor: hex('#163147'),
    cloudColor: hex('#807596'),
    sunIntensity: 0.58,
    hemiIntensity: 0.46,
    rimIntensity: 0.3,
    starIntensity: 0.65,
    fogDensity: 0.0165,
    exposure: 1.03,
  },
];

export function wrapCycleTime(t: number): number {
  if (!Number.isFinite(t)) return 0.18;
  const m = t % 1;
  return m < 0 ? m + 1 : m;
}

export function advanceCycleTime(
  current: number,
  dt: number,
  speed: TimeCycleSpeed
): number {
  const duration = TIME_CYCLE_DURATIONS_SEC[speed] || TIME_CYCLE_DURATIONS_SEC.normal;
  const clampedDt = Math.max(0, Math.min(dt, 1.0));
  return wrapCycleTime(current + clampedDt / duration);
}

export function shortestCycleDelta(from: number, to: number): number {
  const a = wrapCycleTime(from);
  const b = wrapCycleTime(to);
  let diff = b - a;
  if (diff > 0.5) diff -= 1;
  if (diff < -0.5) diff += 1;
  return diff;
}

export function getTimePresetValue(preset: TimeOfDayPreset): number {
  return TIME_PRESET_VALUES[preset];
}

export function getTimePhase(cycleTime: number): TimeOfDayPreset {
  const t = wrapCycleTime(cycleTime);
  if (t >= 0.94 || t < 0.08) return 'dawn';
  if (t >= 0.08 && t < 0.43) return 'day';
  if (t >= 0.43 && t < 0.58) return 'sunset';
  return 'night';
}

export function formatCycleClock(cycleTime: number): string {
  const t = wrapCycleTime(cycleTime);
  // Map t=0.0 -> 06:00, t=0.25 -> 12:00, t=0.5 -> 18:00, t=0.75 -> 00:00
  const totalMinutes = Math.round(((t + 0.25) % 1) * 24 * 60);
  // Quantize to 15-minute intervals so HUD text stays calm and readable
  const quantized = (Math.floor(totalMinutes / 15) * 15) % (24 * 60);
  const hh = String(Math.floor(quantized / 60)).padStart(2, '0');
  const mm = String(quantized % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return u * u * (3 - 2 * u);
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(out: RgbTuple, a: RgbTuple, b: RgbTuple, t: number): void {
  out.r = a.r + (b.r - a.r) * t;
  out.g = a.g + (b.g - a.g) * t;
  out.b = a.b + (b.b - a.b) * t;
}

function normalizeVec(out: Vec3Tuple, x: number, y: number, z: number): void {
  const len = Math.hypot(x, y, z) || 1;
  out.x = x / len;
  out.y = y / len;
  out.z = z / len;
}

export function createAtmosphereState(): AtmosphereState {
  return {
    cycleTime: 0.18,
    phase: 'day',
    zenith: { r: 0, g: 0, b: 0 },
    horizon: { r: 0, g: 0, b: 0 },
    sunGlow: { r: 0, g: 0, b: 0 },
    sunLightColor: { r: 0, g: 0, b: 0 },
    hemiSky: { r: 0, g: 0, b: 0 },
    hemiGround: { r: 0, g: 0, b: 0 },
    rimColor: { r: 0, g: 0, b: 0 },
    mountainColor: { r: 0, g: 0, b: 0 },
    waterColor: { r: 0, g: 0, b: 0 },
    cloudColor: { r: 0, g: 0, b: 0 },
    moonColor: { r: 0.78, g: 0.88, b: 0.98 },
    sunDir: { x: 0.45, y: 0.68, z: 0.38 },
    moonDir: { x: -0.45, y: -0.68, z: -0.38 },
    keyLightDir: { x: 0.45, y: 0.68, z: 0.38 },
    sunIntensity: 1.85,
    hemiIntensity: 0.72,
    rimIntensity: 0.48,
    starIntensity: 0,
    sunDiscOpacity: 1,
    moonDiscOpacity: 0,
    cloudOpacity: 0.88,
    fogDensity: 0.015,
    exposure: 1.08,
  };
}

export function evaluateAtmosphere(
  rawCycleTime: number,
  nightSightActive = false,
  out: AtmosphereState = createAtmosphereState()
): AtmosphereState {
  const t = wrapCycleTime(rawCycleTime);
  out.cycleTime = t;
  out.phase = getTimePhase(t);

  // Locate surrounding keyframes (wrapping from last back to first)
  let idxA = KEYFRAMES.length - 1;
  let idxB = 0;
  for (let i = 0; i < KEYFRAMES.length; i++) {
    if (t >= KEYFRAMES[i].t) {
      idxA = i;
      idxB = (i + 1) % KEYFRAMES.length;
    }
  }

  const kfA = KEYFRAMES[idxA];
  const kfB = KEYFRAMES[idxB];
  const span = idxB === 0 ? 1 - kfA.t + kfB.t : kfB.t - kfA.t;
  const dist = t >= kfA.t ? t - kfA.t : 1 - kfA.t + t;
  const rawAlpha = span > 1e-6 ? dist / span : 0;
  // Cosine S-curve interpolation eliminates sharp derivative corners at keyframe boundaries
  const alpha = 0.5 - 0.5 * Math.cos(rawAlpha * Math.PI);

  lerpRgb(out.zenith, kfA.zenith, kfB.zenith, alpha);
  lerpRgb(out.horizon, kfA.horizon, kfB.horizon, alpha);
  lerpRgb(out.sunGlow, kfA.sunGlow, kfB.sunGlow, alpha);
  lerpRgb(out.sunLightColor, kfA.sunLightColor, kfB.sunLightColor, alpha);
  lerpRgb(out.hemiSky, kfA.hemiSky, kfB.hemiSky, alpha);
  lerpRgb(out.hemiGround, kfA.hemiGround, kfB.hemiGround, alpha);
  lerpRgb(out.rimColor, kfA.rimColor, kfB.rimColor, alpha);
  lerpRgb(out.mountainColor, kfA.mountainColor, kfB.mountainColor, alpha);
  lerpRgb(out.waterColor, kfA.waterColor, kfB.waterColor, alpha);
  lerpRgb(out.cloudColor, kfA.cloudColor, kfB.cloudColor, alpha);

  out.sunIntensity = lerpNum(kfA.sunIntensity, kfB.sunIntensity, alpha);
  out.hemiIntensity = lerpNum(kfA.hemiIntensity, kfB.hemiIntensity, alpha);
  out.rimIntensity = lerpNum(kfA.rimIntensity, kfB.rimIntensity, alpha);
  out.starIntensity = lerpNum(kfA.starIntensity, kfB.starIntensity, alpha);
  out.fogDensity = lerpNum(kfA.fogDensity, kfB.fogDensity, alpha);
  out.exposure = lerpNum(kfA.exposure, kfB.exposure, alpha);

  // Celestial orbital arc: east (+x) -> zenith (+y) -> west (-x), tilted slightly south (+z)
  const angle = t * Math.PI * 2;
  const sx = Math.cos(angle) * 0.88;
  const sy = Math.sin(angle);
  const sz = 0.34;
  normalizeVec(out.sunDir, sx, sy, sz);
  normalizeVec(out.moonDir, -sx, -sy, -sz);

  // Smooth handoff of key directional light between sun (day) and moon (night)
  // Avoids pointing directional light upward from below ground
  const sunElevation = out.sunDir.y;
  const moonElevation = out.moonDir.y;
  if (sunElevation >= 0.08) {
    out.keyLightDir.x = out.sunDir.x;
    out.keyLightDir.y = out.sunDir.y;
    out.keyLightDir.z = out.sunDir.z;
  } else if (moonElevation >= 0.08) {
    out.keyLightDir.x = out.moonDir.x;
    out.keyLightDir.y = out.moonDir.y;
    out.keyLightDir.z = out.moonDir.z;
  } else {
    // Near horizon crossing: keep light gently elevated along whichever body is higher
    const useSun = sunElevation >= moonElevation;
    const src = useSun ? out.sunDir : out.moonDir;
    normalizeVec(out.keyLightDir, src.x, Math.max(0.08, src.y), src.z);
  }

  // Smooth fade-in/out of sun & moon discs as they cross the horizon
  out.sunDiscOpacity = smoothstep(-0.08, 0.06, sunElevation);
  out.moonDiscOpacity = smoothstep(-0.06, 0.1, moonElevation);
  out.cloudOpacity = lerpNum(0.9, 0.58, out.starIntensity);

  // Night-Sight (Ender-Eye Tonic) smoothly brightens twilight & night without washing out noon
  if (nightSightActive) {
    const darkFactor = smoothstep(0.0, 0.85, out.starIntensity + 0.15);
    out.hemiIntensity = Math.max(out.hemiIntensity, lerpNum(0.85, 1.15, darkFactor));
    out.sunIntensity = Math.max(out.sunIntensity, lerpNum(1.2, 1.4, darkFactor));
    out.exposure = lerpNum(1.16, 1.32, darkFactor);
    const tintMix = 0.45 * darkFactor;
    out.hemiSky.r = lerpNum(out.hemiSky.r, 0.46, tintMix);
    out.hemiSky.g = lerpNum(out.hemiSky.g, 0.35, tintMix);
    out.hemiSky.b = lerpNum(out.hemiSky.b, 0.72, tintMix);
  }

  return out;
}
