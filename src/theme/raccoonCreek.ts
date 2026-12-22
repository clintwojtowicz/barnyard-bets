/**
 * "The Roosters" at Raccoon Creek Golf Course (Littleton, CO) Design System
 * Clean modern surfaces, deep clubhouse emerald, Rooster Comb crimson accent,
 * and trophy gold highlights engineered for sunny outdoor legibility.
 */

export const RCColors = {
  // Clubhouse Emerald Greens
  pineDark: '#09261C',
  pine: '#0E3B2C',
  fairway: '#175B43',
  fairwayLight: '#1F7A5A',
  sageTint: '#ECF5F1',

  // Rooster Comb Crimson Accent
  roosterRed: '#D92D3A',
  roosterRedDark: '#B4202C',
  roosterRedTint: '#FDECEE',

  // Clean Modern Neutrals
  parchment: '#F5F7F5', // crisp modern off-white canvas
  cream: '#FFFFFF', // pure white elevated card surface
  stone: '#EEF1EE', // subtle pill/divider fill
  border: '#E2E7E4', // whisper-thin hairline border
  barnwood: '#C2412D', // warm terracotta-crimson secondary accent
  barnwoodLight: '#DF644F',

  // Creek Slate & Trophy Gold
  creek: '#1F5C73',
  creekLight: '#E9F3F7',
  brass: '#E2A81E',
  brassLight: '#FEF7E0',

  // Typography
  ink: '#101915',
  inkMuted: '#54625B',
  inkSubtle: '#87948E',
  white: '#FFFFFF',

  // Golf Scoring & Money Semantics
  eagle: '#B7791F',
  birdie: '#D92D3A',
  birdieBg: '#FDECEE',
  par: '#0E3B2C',
  bogey: '#1E4E68',
  bogeyBg: '#EBF3F7',
  doubleBogey: '#475569',

  moneyPositive: '#137A48',
  moneyPositiveBg: '#E6F6EE',
  moneyNegative: '#CC2936',
  moneyNegativeBg: '#FDECEE',
  moneyEven: '#54625B',

  // Player Avatar Palette (high-contrast distinct hues for up to 5 players)
  playerPalette: ['#0E3B2C', '#D92D3A', '#1F5C73', '#C98A12', '#6C3C78'],
} as const;

export const RCSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const RCRadius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const RCShadow = {
  card: {
    shadowColor: '#09261C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  raised: {
    shadowColor: '#09261C',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 5,
  },
} as const;

export const RCLayout = {
  maxContentWidth: 680,
} as const;

export function formatMoney(amount: number, showPlus = true): string {
  const rounded = Math.round(amount * 100) / 100;
  if (Math.abs(rounded) < 0.005) return '$0';
  const absStr = Number.isInteger(Math.abs(rounded))
    ? Math.abs(rounded).toString()
    : Math.abs(rounded).toFixed(2);
  if (rounded > 0) return `${showPlus ? '+' : ''}$${absStr}`;
  return `-$${absStr}`;
}

export function formatToPar(diff: number): string {
  if (diff === 0) return 'E';
  return diff > 0 ? `+${diff}` : `${diff}`;
}
