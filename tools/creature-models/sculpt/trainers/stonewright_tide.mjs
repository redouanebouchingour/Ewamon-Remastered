// The stonewright's trade at the water (the breakwater crews, Saltmourn's shipyard): coral sand, deep sea and sailcloth.
import { KNOT, MALLET, P, TAIL, make } from './stonewright.mjs';

export { KNOT, MALLET, P, TAIL };
export const build = () => make({ ramps: {
  vest: [[0, '#6a2a1e'], [0.28, '#a8543c'], [0.55, '#e08a66'], [0.8, '#f8b490'], [1, '#ffdcc4']],
  quilt: [[0, '#5a1e16'], [0.5, '#a24834'], [1, '#d88466']],
  shirt: [[0, '#081a34'], [0.3, '#103462'], [0.55, '#1c5690'], [0.8, '#3c80b8'], [1, '#88bce0']],
  scarf: [[0, '#6a4632'], [0.28, '#ae8260'], [0.55, '#e2bc90'], [0.8, '#f8deb6'], [1, '#fff2da']],
  print: [[0, '#1c5690'], [0.5, '#2c74b0'], [1, '#5c9cd0']],
  trouser: [[0, '#181420'], [0.3, '#322c42'], [0.55, '#524a68'], [0.8, '#7e7692'], [1, '#b4aec2']],
} });
