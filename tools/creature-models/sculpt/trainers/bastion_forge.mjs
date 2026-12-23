// The Bastion's forge palette: blackened iron with copper edges over an ochre gambeson.
import { P, make } from './bastion.mjs';

export { P };
export const build = () => make({ ramps: {
  plate: [[0, '#0f0b0e'], [0.25, '#2a2226'], [0.5, '#4a3e40'], [0.75, '#75665f'], [0.92, '#b09c8c'], [1, '#ecdcc8']],
  trim: [[0, '#481a10'], [0.3, '#96401c'], [0.55, '#d8702e'], [0.78, '#ff9f5c'], [1, '#ffd8ac']],
  gamb: [[0, '#521c08'], [0.28, '#94440e'], [0.55, '#cc7418'], [0.8, '#f49c38'], [1, '#ffcc84']],
  cape: [[0, '#2a0c08'], [0.28, '#581a0e'], [0.55, '#8c3014'], [0.8, '#b84c22'], [1, '#e88858']],
} });
