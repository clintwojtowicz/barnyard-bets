import { Course, TeeColor } from '../types/golf';

/**
 * Official 18-hole scorecard data for Raccoon Creek Golf Course
 * 7301 West Bowles Avenue, Littleton, CO 80123
 * Built on the historic Grant Family Ranch.
 */
export const RACCOON_CREEK_COURSE: Course = {
  id: 'raccoon-creek-littleton',
  name: 'Raccoon Creek Golf Course',
  shortName: 'Raccoon Creek',
  location: 'Littleton, CO',
  address: '7301 W Bowles Ave, Littleton, CO 80123',
  parTotal: 72,
  parOut: 36,
  parIn: 36,
  tees: {
    black: {
      id: 'black',
      label: 'Black (Tips)',
      colorHex: '#1F2421',
      textHex: '#FFFFFF',
      rating: 72.5,
      slope: 133,
      totalYardage: 7007,
    },
    blue: {
      id: 'blue',
      label: 'Blue',
      colorHex: '#1D4ED8',
      textHex: '#FFFFFF',
      rating: 69.7,
      slope: 129,
      totalYardage: 6461,
    },
    white: {
      id: 'white',
      label: 'White',
      colorHex: '#F3F4F6',
      textHex: '#1F2421',
      rating: 67.3,
      slope: 123,
      totalYardage: 5954,
    },
    red: {
      id: 'red',
      label: 'Red',
      colorHex: '#B91C1C',
      textHex: '#FFFFFF',
      rating: 64.3,
      slope: 110,
      totalYardage: 5122,
    },
  },
  holes: [
    // Front Nine (Out: Par 36)
    {
      number: 1,
      par: 4,
      handicap: 13,
      yardages: { black: 373, blue: 334, white: 322, red: 278 },
      note: 'Opening tee shot near the historic ranch grounds',
    },
    {
      number: 2,
      par: 5,
      handicap: 7,
      yardages: { black: 541, blue: 510, white: 467, red: 455 },
    },
    {
      number: 3,
      par: 4,
      handicap: 1,
      yardages: { black: 410, blue: 376, white: 356, red: 306 },
      note: '#1 handicap hole on the course',
    },
    {
      number: 4,
      par: 3,
      handicap: 17,
      yardages: { black: 148, blue: 138, white: 127, red: 104 },
    },
    {
      number: 5,
      par: 4,
      handicap: 11,
      yardages: { black: 437, blue: 407, white: 375, red: 334 },
    },
    {
      number: 6,
      par: 4,
      handicap: 3,
      yardages: { black: 417, blue: 397, white: 351, red: 310 },
    },
    {
      number: 7,
      par: 4,
      handicap: 5,
      yardages: { black: 447, blue: 401, white: 350, red: 306 },
    },
    {
      number: 8,
      par: 3,
      handicap: 15,
      yardages: { black: 191, blue: 178, white: 155, red: 131 },
    },
    {
      number: 9,
      par: 5,
      handicap: 9,
      yardages: { black: 535, blue: 515, white: 486, red: 426 },
      note: 'Heading back toward the turn & The Barn',
    },
    // Back Nine (In: Par 36)
    {
      number: 10,
      par: 4,
      handicap: 12,
      yardages: { black: 343, blue: 308, white: 295, red: 264 },
      note: 'Back nine opener',
    },
    {
      number: 11,
      par: 5,
      handicap: 2,
      yardages: { black: 532, blue: 509, white: 461, red: 409 },
      note: 'Toughest hole on the back nine',
    },
    {
      number: 12,
      par: 4,
      handicap: 4,
      yardages: { black: 409, blue: 357, white: 338, red: 279 },
    },
    {
      number: 13,
      par: 3,
      handicap: 14,
      yardages: { black: 198, blue: 160, white: 138, red: 104 },
    },
    {
      number: 14,
      par: 4,
      handicap: 18,
      yardages: { black: 415, blue: 379, white: 355, red: 331 },
    },
    {
      number: 15,
      par: 5,
      handicap: 8,
      yardages: { black: 545, blue: 492, white: 471, red: 387 },
    },
    {
      number: 16,
      par: 4,
      handicap: 10,
      yardages: { black: 445, blue: 426, white: 382, red: 286 },
    },
    {
      number: 17,
      par: 3,
      handicap: 6,
      yardages: { black: 226, blue: 201, white: 170, red: 123 },
    },
    {
      number: 18,
      par: 4,
      handicap: 16,
      yardages: { black: 395, blue: 373, white: 355, red: 289 },
      note: 'Finishing hole back to the clubhouse',
    },
  ],
};

export const TEE_ORDER: TeeColor[] = ['black', 'blue', 'white', 'red'];

export function getHole(holeNumber: number) {
  return RACCOON_CREEK_COURSE.holes[holeNumber - 1];
}

export function getNineYardage(tee: TeeColor, nine: 'front' | 'back'): number {
  const slice =
    nine === 'front'
      ? RACCOON_CREEK_COURSE.holes.slice(0, 9)
      : RACCOON_CREEK_COURSE.holes.slice(9, 18);
  return slice.reduce((sum, hole) => sum + hole.yardages[tee], 0);
}

/**
 * Returns the 18 holes in the actual order played based on startingHole (1..18).
 * Example: startingHole = 10 -> [10, 11, ..., 18, 1, 2, ..., 9].
 */
export function getRoundHoleOrder(startingHole = 1): number[] {
  const start = Math.max(1, Math.min(18, Math.round(startingHole || 1)));
  const order: number[] = [];
  for (let i = 0; i < 18; i += 1) {
    order.push(((start - 1 + i) % 18) + 1);
  }
  return order;
}

/** 0-based index (0..17) of holeNumber within the round's play order. */
export function getHolePlayIndex(holeNumber: number, startingHole = 1): number {
  const order = getRoundHoleOrder(startingHole);
  return order.indexOf(holeNumber);
}

/** Returns the hole played immediately before holeNumber, or null if it's the starting hole. */
export function getPreviousPlayedHole(
  holeNumber: number,
  startingHole = 1
): number | null {
  const order = getRoundHoleOrder(startingHole);
  const idx = order.indexOf(holeNumber);
  return idx > 0 ? order[idx - 1] : null;
}
