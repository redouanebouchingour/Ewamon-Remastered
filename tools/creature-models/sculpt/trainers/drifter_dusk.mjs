// The drifter's other coat: dusk violet over dark plum, the lining teal.
import { make } from './drifter.mjs';

export { P } from './drifter.mjs';
export const build = () => make({ ramps: {
  coat: [[0, '#260f28'], [0.28, '#4e2448'], [0.55, '#76406a'], [0.8, '#a26a92'], [1, '#dcaec8']],
  lining: [[0, '#062c30'], [0.28, '#0c5a5c'], [0.55, '#148c86'], [0.8, '#40bcae'], [1, '#a8ecda']],
  vest: [[0, '#2c0c20'], [0.28, '#561c3a'], [0.55, '#7e2e52'], [0.8, '#aa5276'], [1, '#e0a0b4']],
  top: [[0, '#180c18'], [0.35, '#30202e'], [0.65, '#523a4c'], [1, '#8e7086']],
  pants: [[0, '#181220'], [0.35, '#2e2436'], [0.65, '#4e4054'], [1, '#887a8e']],
  lace: [[0, '#0a4a4a'], [0.4, '#149a92'], [0.75, '#50d0c0'], [1, '#c0f8ec']],
  gem: [[0, '#0a4a54'], [0.5, '#1cacac'], [0.8, '#64e0d4'], [1, '#e0fff8']],
} });
