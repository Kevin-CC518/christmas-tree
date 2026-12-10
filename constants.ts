export const COLORS = {
  iceBlue: '#4FC3F7',
  silver: '#C0D8E8',
  coldWhite: '#E8F4FF',
  sapphire: '#0D2833',
  deepNight: '#020810',
};

export type ThemeId = 'iceBlue' | 'goldRed' | 'sapphire';

export interface ThemePalette {
  accent: string;
  silver: string;
  ice: string;
  sapphire: string;
  night: string;
  deep: string;
  ambient: string;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  iceBlue: {
    accent: '#4FC3F7',
    silver: '#D6ECF9',
    ice: '#26BFEF',
    sapphire: '#03334A',
    night: '#020810',
    deep: '#0D2833',
    ambient: '#1A3A5A',
  },
  goldRed: {
    accent: '#FFD166',
    silver: '#FFE9B8',
    ice: '#FF7A59',
    sapphire: '#3A0A0A',
    night: '#120404',
    deep: '#2B0B0B',
    ambient: '#3A1A12',
  },
  sapphire: {
    accent: '#7FB3FF',
    silver: '#DCE6FF',
    ice: '#5C8DFF',
    sapphire: '#0A1C3A',
    night: '#020817',
    deep: '#0A1838',
    ambient: '#152A4A',
  },
};

export function getTheme(id?: string | null): ThemePalette {
  return THEMES[(id as ThemeId) ?? 'iceBlue'] ?? THEMES.iceBlue;
}

export function withAlpha(hex: string, alpha: number): string {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const FOLIAGE = {
  PARTICLE_COUNT: 12000,
  HEIGHT: 12,
  MAX_RADIUS: 5,
  WIND_STRENGTH: 0.05,
  BLOOM_INTENSITY: 1.5,
  BLOOM_RADIUS: 0.6,
  PROGRESS_LERP: 1.5,
};

export const ORNAMENTS = {
  COUNT: 600,
  HEIGHT: 11,
  MAX_RADIUS: 4.5,
  GIFT_ROTATION_SPEED_X: 0.5,
  GIFT_ROTATION_SPEED_Y: 0.2,
  LIGHT_PULSE_SPEED: 5,
  LIGHT_PULSE_STRENGTH: 0.3,
  PROGRESS_LERP: 1.5,
};

export const TREE_STAR = {
  FORMED_Y: 13,
  OUTER_RADIUS: 0.8,
  INNER_RADIUS: 0.32,
  POINTS: 5,
  PULSE_BASE: 2,
  PULSE_STRENGTH: 0.5,
  PROGRESS_LERP: 1.5,
};

export const POLAROIDS = {
  MAX_COUNT: 22,
  HEIGHT: 9,
  MAX_RADIUS: 5.0,
  DETECTION_FRAME_INTERVAL: 6,
  PROGRESS_LERP: 1.0,
};

export const CAMERA = {
  INITIAL_POSITION: [0, 4, 20] as [number, number, number],
  FOV: 45,
  MIN_POLAR: Math.PI / 4,
  MAX_POLAR: Math.PI / 1.8,
  MIN_DISTANCE: 10,
  MAX_DISTANCE: 30,
  TREE_CENTER_Y: 4,
  HAND_LERP_SPEED: 8,
  AZIMUTH_RANGE: Math.PI * 3,
};

export const GESTURE = {
  CONFIDENCE_FRAMES: 5,
  HAND_EXTENDED_RATIO: 1.5,
  THUMB_EXTENDED_RATIO: 1.2,
  WEBCAM_WIDTH: 320,
  WEBCAM_HEIGHT: 240,
};

export const LAYERS = {
  OVERLAY_TOP: 10,
  ERROR_BOUNDARY: 50,
  LOADING: 50,
  POLAROID_DISPLAY: 40,
  CAMERA_PREVIEW: 50,
};