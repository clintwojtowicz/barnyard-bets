/**
 * Raccoon Creek Golf Course (Littleton, CO) Design Theme
 * Inspired by the historic Grant Family Ranch, The Barn at Raccoon Creek,
 * Colorado pine fairways, weathered barnwood, and sunlit parchment scorecards.
 */

export const RCColors = {
  // Primary Raccoon Creek Greens
  pineDark: '#163628',
  pine: '#1B4332',
  fairway: '#2D6A4F',
  fairwayLight: '#40916C',
  sageTint: '#E9F2EC',

  // Historic Barn & Ranch Warm Neutrals
  parchment: '#F7F4EC',
  cream: '#FFFDF8',
  stone: '#EAE3D2',
  border: '#DDD4C0',
  barnwood: '#7C4A2D',
  barnwoodLight: '#A46A46',

  // Creek & Brass Accents
  creek: '#2F5D6B',
  creekLight: '#E5EFF2',
  brass: '#C59B27',
  brassLight: '#FBF4DC',

  // Typography
  ink: '#1E2421',
  inkMuted: '#5B645F',
  inkSubtle: '#858E88',
  white: '#FFFFFF',

  // Golf Scoring & Money Semantics
  eagle: '#B8860B',
  birdie: '#C62828',
  birdieBg: '#FDECEC',
  par: '#1B4332',
  bogey: '#264653',
  bogeyBg: '#EBF1F4',
  doubleBogey: '#4A5568',

  moneyPositive: '#1E7A46',
  moneyPositiveBg: '#E6F5EC',
  moneyNegative: '#B91C1C',
  moneyNegativeBg: '#FEECEC',
  moneyEven: '#5B645F',

  // Player Avatar Palette (distinct for up to 5 players)
  playerPalette: ['#1B4332', '#7C4A2D', '#2F5D6B', '#B07D1A', '#6B3A5E'],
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
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const RCShadow = {
  card: {
    shadowColor: '#163628',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  raised: {
    shadowColor: '#163628',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 4,
  },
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
