// Zenryu Majin: Zenryu's body (make() in zenryu.mjs) with its power let loose. From the art: the mane and the tail plume turn
// gold, a crown of pale flames stands off the head, the eyes go teal, a ringed white eye opens on the forehead, the horns
// are dark wood, the wind rings are gone and cyan lightning jumps off the body. It no longer guards: both fists are
// clenched low in front of the hips.
import { make } from './zenryu.mjs';

const Z = make({
  hair: 'hair', horn: 'horn', wind: false, crown: true, mark: true, up: 0.25, q: 0.78,
  arms: { elbow: [11.4, 0.6, 21.0], wrist: [10.4, -6.2, 19.4], out: [0.62, -0.25, 0.75], thumb: [-1, 0, 0.3] },
  // golds lean to orange: the game's grade pulls a pure yellow towards green
  ramps: {
    hair: [[0, '#4a1c04'], [0.2, '#863a06'], [0.4, '#c86206'], [0.6, '#f59408'], [0.82, '#ffb81c'], [1, '#ffdc62']],
    flame: [[0, '#e07808'], [0.4, '#fba41a'], [0.75, '#ffc83c'], [1, '#ffe688']],
    horn: [[0, '#2a120a'], [0.5, '#5f2b0e'], [0.85, '#944d13'], [1, '#d59a3a']],
    eye: [[0, '#04524a'], [0.5, '#14b48e'], [1, '#7af2cc']],
    mark: [[0, '#4a0614'], [1, '#c01a34']],
    wind: [[0, '#1b62c8'], [0.5, '#1fd0ee'], [1, '#9dfbff']],
  },
  sparks: [
    [[-12.2, -2, 27.4], 0.95, 0.2], [[12.6, 0, 26.4], 0.9, -0.3], [[-12.8, -3, 12.2], 0.9, -0.2], [[4.6, -8.6, 13.0], 0.8, 0.5], [[13.2, -3, 15.2], 0.7, 0.3], [[-3.4, -7.2, 22.0], 0.6, 0.9],
  ],
});
export const build = Z.build;
export default Z;
