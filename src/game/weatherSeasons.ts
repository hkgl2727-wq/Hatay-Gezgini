export type WeatherSeasonId =
  | 'sunny'
  | 'cloudy'
  | 'rainy'
  | 'snowy'
  | 'rainy_melt';

export interface WeatherSeasonMeta {
  id: WeatherSeasonId;
  label: string;
  shortLabel: string;
  icon: 'sun' | 'cloud' | 'rain' | 'snow' | 'melt';
  durationSec: number;
  rainIntensity: number;
  snowIntensity: number;
  cloudOpacity: number;
  cloudTintHex: number;
  skyTopBlendHex: number;
  skyHorizonBlendHex: number;
  fogBlendHex: number;
  skyBlendWeight: number;
  fogBlendWeight: number;
  sunMultiplier: number;
  hemiMultiplier: number;
  fogDensityMultiplier: number;
}

export const WEATHER_SEASON_ORDER: readonly WeatherSeasonId[] = [
  'sunny',
  'cloudy',
  'rainy',
  'snowy',
  'rainy_melt',
];

export const WEATHER_SEASON_META: Record<WeatherSeasonId, WeatherSeasonMeta> = {
  sunny: {
    id: 'sunny',
    label: 'Güneşli',
    shortLabel: 'Güneşli',
    icon: 'sun',
    durationSec: 20,
    rainIntensity: 0,
    snowIntensity: 0,
    cloudOpacity: 0.78,
    cloudTintHex: 0xffffff,
    skyTopBlendHex: 0x1d78d8,
    skyHorizonBlendHex: 0xbae6fd,
    fogBlendHex: 0xdbeafe,
    skyBlendWeight: 0.74,
    fogBlendWeight: 0.56,
    sunMultiplier: 1.18,
    hemiMultiplier: 1.08,
    fogDensityMultiplier: 0.82,
  },
  cloudy: {
    id: 'cloudy',
    label: 'Bulutlu',
    shortLabel: 'Bulutlu',
    icon: 'cloud',
    durationSec: 14,
    rainIntensity: 0,
    snowIntensity: 0,
    cloudOpacity: 0.94,
    cloudTintHex: 0xcbd5e1,
    skyTopBlendHex: 0x64748b,
    skyHorizonBlendHex: 0xdbe4ee,
    fogBlendHex: 0xcad5e0,
    skyBlendWeight: 0.72,
    fogBlendWeight: 0.64,
    sunMultiplier: 0.64,
    hemiMultiplier: 0.95,
    fogDensityMultiplier: 1.18,
  },
  rainy: {
    id: 'rainy',
    label: 'Yağmurlu',
    shortLabel: 'Yağmurlu',
    icon: 'rain',
    durationSec: 16,
    rainIntensity: 1.0,
    snowIntensity: 0,
    cloudOpacity: 0.98,
    cloudTintHex: 0x7c8ea4,
    skyTopBlendHex: 0x3b4d63,
    skyHorizonBlendHex: 0x8ea3b8,
    fogBlendHex: 0x8da1b5,
    skyBlendWeight: 0.78,
    fogBlendWeight: 0.74,
    sunMultiplier: 0.45,
    hemiMultiplier: 0.84,
    fogDensityMultiplier: 1.42,
  },
  snowy: {
    id: 'snowy',
    label: 'Karlı',
    shortLabel: 'Karlı',
    icon: 'snow',
    durationSec: 22,
    rainIntensity: 0,
    snowIntensity: 1.0,
    cloudOpacity: 0.95,
    cloudTintHex: 0xe2e8f0,
    skyTopBlendHex: 0x6b84a3,
    skyHorizonBlendHex: 0xe2ecf5,
    fogBlendHex: 0xd9e6f2,
    skyBlendWeight: 0.68,
    fogBlendWeight: 0.7,
    sunMultiplier: 0.72,
    hemiMultiplier: 1.1,
    fogDensityMultiplier: 1.36,
  },
  rainy_melt: {
    id: 'rainy_melt',
    label: 'Yağmur · Karlar Eriyor',
    shortLabel: 'Kar Erimesi',
    icon: 'melt',
    durationSec: 18,
    rainIntensity: 0.9,
    snowIntensity: 0.08,
    cloudOpacity: 0.94,
    cloudTintHex: 0x94a3b8,
    skyTopBlendHex: 0x475e78,
    skyHorizonBlendHex: 0xaec1d1,
    fogBlendHex: 0xa3b7c8,
    skyBlendWeight: 0.66,
    fogBlendWeight: 0.64,
    sunMultiplier: 0.56,
    hemiMultiplier: 0.92,
    fogDensityMultiplier: 1.28,
  },
};

export interface WeatherCycleState {
  seasonIndex: number;
  seasonId: WeatherSeasonId;
  elapsedInSeasonSec: number;
  /** 0 = bare ground/asphalt/roofs, 1 = deep white winter snow layer */
  snowCover: number;
  /** 0 = dry ground/roads, 1 = glistening rain-soaked wet sheen */
  wetness: number;
  lockedSeason: boolean;
}

export interface WeatherVisualParams {
  seasonId: WeatherSeasonId;
  nextSeasonId: WeatherSeasonId;
  blendAlpha: number;
  label: string;
  shortLabel: string;
  icon: WeatherSeasonMeta['icon'];
  rainIntensity: number;
  snowIntensity: number;
  snowCover: number;
  wetness: number;
  cloudOpacity: number;
  cloudTintHex: number;
  skyTopBlendHex: number;
  skyHorizonBlendHex: number;
  fogBlendHex: number;
  skyBlendWeight: number;
  fogBlendWeight: number;
  sunMultiplier: number;
  hemiMultiplier: number;
  fogDensityMultiplier: number;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function lerpHex(hexA: number, hexB: number, t: number): number {
  const k = clamp01(t);
  const ar = (hexA >> 16) & 0xff;
  const ag = (hexA >> 8) & 0xff;
  const ab = hexA & 0xff;
  const br = (hexB >> 16) & 0xff;
  const bg = (hexB >> 8) & 0xff;
  const bb = hexB & 0xff;
  const rr = Math.round(ar + (br - ar) * k);
  const rg = Math.round(ag + (bg - ag) * k);
  const rb = Math.round(ab + (bb - ab) * k);
  return (rr << 16) | (rg << 8) | rb;
}

export function parseWeatherQueryParam(raw: string | null | undefined): WeatherSeasonId | null {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase();
  if (clean === 'sunny' || clean === 'gunesli') return 'sunny';
  if (clean === 'cloudy' || clean === 'bulutlu') return 'cloudy';
  if (clean === 'rainy' || clean === 'yagmurlu') return 'rainy';
  if (clean === 'snowy' || clean === 'karli') return 'snowy';
  if (clean === 'rainy_melt' || clean === 'melt' || clean === 'kar_erimesi') return 'rainy_melt';
  return null;
}

export function createWeatherCycleState(
  initialSeason: WeatherSeasonId = 'sunny',
  lockedSeason = false,
): WeatherCycleState {
  const idx = Math.max(0, WEATHER_SEASON_ORDER.indexOf(initialSeason));
  const id = WEATHER_SEASON_ORDER[idx];
  return {
    seasonIndex: idx,
    seasonId: id,
    elapsedInSeasonSec: 0,
    snowCover: id === 'snowy' ? 0.92 : id === 'rainy_melt' ? 0.85 : 0,
    wetness: id === 'rainy' || id === 'rainy_melt' ? 0.9 : 0,
    lockedSeason,
  };
}

export function setWeatherSeasonOverride(
  state: WeatherCycleState,
  seasonId: WeatherSeasonId,
  options?: { locked?: boolean; snowCover?: number; wetness?: number },
): WeatherCycleState {
  const idx = Math.max(0, WEATHER_SEASON_ORDER.indexOf(seasonId));
  const id = WEATHER_SEASON_ORDER[idx];
  const defaultSnow = id === 'snowy' ? 0.92 : id === 'rainy_melt' ? 0.82 : 0;
  const defaultWet = id === 'rainy' || id === 'rainy_melt' ? 0.9 : 0;
  return {
    seasonIndex: idx,
    seasonId: id,
    elapsedInSeasonSec: 0,
    snowCover:
      options?.snowCover !== undefined ? clamp01(options.snowCover) : defaultSnow,
    wetness:
      options?.wetness !== undefined ? clamp01(options.wetness) : defaultWet,
    lockedSeason: options?.locked ?? state.lockedSeason,
  };
}

export function advanceWeatherCycle(
  state: WeatherCycleState,
  dt: number,
  speedScale = 1,
): WeatherCycleState {
  const safeDt = Math.max(0, Math.min(0.25, Number.isFinite(dt) ? dt : 0));
  if (safeDt <= 0) return state;

  let seasonIndex = state.seasonIndex;
  let seasonId = WEATHER_SEASON_ORDER[seasonIndex] ?? 'sunny';
  let elapsed = state.elapsedInSeasonSec + safeDt * Math.max(0.2, speedScale);

  if (!state.lockedSeason) {
    let meta = WEATHER_SEASON_META[seasonId];
    while (elapsed >= meta.durationSec) {
      elapsed -= meta.durationSec;
      seasonIndex = (seasonIndex + 1) % WEATHER_SEASON_ORDER.length;
      seasonId = WEATHER_SEASON_ORDER[seasonIndex];
      meta = WEATHER_SEASON_META[seasonId];
    }
  } else {
    const meta = WEATHER_SEASON_META[seasonId];
    if (elapsed > meta.durationSec) {
      elapsed = elapsed % meta.durationSec;
    }
  }

  // Snow accumulation and rain-driven melting rates
  let snowCover = state.snowCover;
  let wetness = state.wetness;

  if (seasonId === 'snowy') {
    // Visibly blanket roads, grass, parks, and roofs over ~4.5s of snowfall
    snowCover = clamp01(snowCover + safeDt * 0.22);
    wetness = clamp01(wetness - safeDt * 0.22);
  } else if (seasonId === 'rainy_melt') {
    // Rain melts snow cover cleanly back to soaked wet ground over ~6s
    snowCover = clamp01(snowCover - safeDt * 0.16);
    wetness = clamp01(wetness + safeDt * 0.38);
  } else if (seasonId === 'rainy') {
    snowCover = clamp01(snowCover - safeDt * 0.28);
    wetness = clamp01(wetness + safeDt * 0.4);
  } else if (seasonId === 'sunny') {
    snowCover = clamp01(snowCover - safeDt * 0.2);
    wetness = clamp01(wetness - safeDt * 0.16);
  } else {
    // cloudy
    snowCover = clamp01(snowCover - safeDt * 0.05);
    wetness = clamp01(wetness - safeDt * 0.08);
  }

  return {
    seasonIndex,
    seasonId,
    elapsedInSeasonSec: elapsed,
    snowCover,
    wetness,
    lockedSeason: state.lockedSeason,
  };
}

export function getWeatherVisualParams(
  state: WeatherCycleState,
): WeatherVisualParams {
  const cur = WEATHER_SEASON_META[state.seasonId];
  const nextIndex = (state.seasonIndex + 1) % WEATHER_SEASON_ORDER.length;
  const nextId = state.lockedSeason
    ? state.seasonId
    : WEATHER_SEASON_ORDER[nextIndex];
  const next = WEATHER_SEASON_META[nextId];

  const transitionWindowSec = Math.min(3.5, cur.durationSec * 0.25);
  const timeLeft = Math.max(0, cur.durationSec - state.elapsedInSeasonSec);
  const blendAlpha =
    state.lockedSeason || timeLeft >= transitionWindowSec
      ? 0
      : clamp01(1 - timeLeft / Math.max(0.001, transitionWindowSec));

  return {
    seasonId: state.seasonId,
    nextSeasonId: nextId,
    blendAlpha,
    label: cur.label,
    shortLabel: cur.shortLabel,
    icon: cur.icon,
    rainIntensity: lerpNum(cur.rainIntensity, next.rainIntensity, blendAlpha),
    snowIntensity: lerpNum(cur.snowIntensity, next.snowIntensity, blendAlpha),
    snowCover: state.snowCover,
    wetness: state.wetness,
    cloudOpacity: lerpNum(cur.cloudOpacity, next.cloudOpacity, blendAlpha),
    cloudTintHex: lerpHex(cur.cloudTintHex, next.cloudTintHex, blendAlpha),
    skyTopBlendHex: lerpHex(cur.skyTopBlendHex, next.skyTopBlendHex, blendAlpha),
    skyHorizonBlendHex: lerpHex(
      cur.skyHorizonBlendHex,
      next.skyHorizonBlendHex,
      blendAlpha,
    ),
    fogBlendHex: lerpHex(cur.fogBlendHex, next.fogBlendHex, blendAlpha),
    skyBlendWeight: lerpNum(cur.skyBlendWeight, next.skyBlendWeight, blendAlpha),
    fogBlendWeight: lerpNum(cur.fogBlendWeight, next.fogBlendWeight, blendAlpha),
    sunMultiplier: lerpNum(cur.sunMultiplier, next.sunMultiplier, blendAlpha),
    hemiMultiplier: lerpNum(cur.hemiMultiplier, next.hemiMultiplier, blendAlpha),
    fogDensityMultiplier: lerpNum(
      cur.fogDensityMultiplier,
      next.fogDensityMultiplier,
      blendAlpha,
    ),
  };
}
