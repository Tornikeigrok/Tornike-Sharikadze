// Each skill category drawn as a constellation. Star i belongs to SKILLS[category].items[i].
// Coordinates are in a 240x180 box; side = which side of the star its label sits on.
export const W = 240
export const H = 180
export type Star = [x: number, y: number, side: 'l' | 'r']

export const SHAPES: Record<string, { stars: Star[]; edges: [number, number][] }> = {
  Languages: {
    stars: [[30, 40, 'r'], [140, 24, 'r'], [120, 118, 'r'], [36, 150, 'r']],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0]],
  },
  // seven skills, so: the Big Dipper
  'Backend & Data': {
    stars: [[16, 22, 'r'], [52, 62, 'r'], [96, 96, 'l'], [128, 112, 'r'], [208, 92, 'l'], [220, 160, 'l'], [136, 166, 'l']],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
  },
  Frontend: {
    stars: [[50, 60, 'r'], [150, 120, 'r']],
    edges: [[0, 1]],
  },
  Testing: {
    stars: [[40, 40, 'r'], [170, 70, 'l'], [90, 140, 'r']],
    edges: [[0, 1], [1, 2], [2, 0]],
  },
}
