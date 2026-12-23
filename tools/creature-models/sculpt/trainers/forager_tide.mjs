// The forager's cousin on the coast (Saltmourn's quays, the marsh boats): the same man's trade in the harbour's colours.
import { P, make } from './forager.mjs';

export { P };
export const build = () => make({ ramps: {
  vest: [[0, '#0b1c34'], [0.28, '#14406c'], [0.55, '#2470a4'], [0.8, '#4a9cca'], [1, '#9cd4ec']],
  vest2: [[0, '#0a1630'], [0.3, '#12305a'], [0.6, '#1f5284'], [1, '#4c8cb8']],
  shirt: [[0, '#6a4434'], [0.28, '#b08466'], [0.55, '#e6c094'], [0.8, '#fbe2b8'], [1, '#fff2d6']],
  trim: [[0, '#7a1e1a'], [0.18, '#c8402c'], [0.5, '#ee6a4a'], [0.8, '#ff9a78'], [1, '#ffcdb0']],
  check: [[0, '#8a3a28'], [0.5, '#ee7a58'], [1, '#ffb498']],
  hat: [[0, '#4a2c18'], [0.28, '#8e623a'], [0.55, '#cc9c62'], [0.8, '#eac592'], [1, '#ffe8c2']],
  trouser: [[0, '#1c1624'], [0.3, '#3a3448'], [0.55, '#5e5870'], [0.8, '#8c869a'], [1, '#c0bac8']],
  blue: [[0, '#7a1e1a'], [0.35, '#d04a30'], [0.65, '#ff8050'], [1, '#ffd0a4']],
} });
