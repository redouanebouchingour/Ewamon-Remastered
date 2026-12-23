// The surfboard a surfer stands on (NPC set; rig: rigs/npc/surfboard.mjs; ridden by render stage/actors.ts `SURF`).
// 1 unit = 1 cm, origin = the centre of the board's bottom, the nose towards -Y (its front), +X is its left. Sized for
// the short KayKit characters of 2026-10: a short, wide 130 cm fun board, 6 cm thick, the nose rockered up 8 cm. The sculpted
// people of 2026-12-23 stand on it as it is; render scales the bicycle for them, not the board.
// Sky-blue deck over a coral rail, a cream stringer stripe and a dark tail pad (the surfer's back foot).
include <../lib.scad>

L = 130;   // length
W = 42;    // width at the widest
T = 6;     // thickness

DECK = [0.33, 0.7, 0.86, NOGLOW];
RAIL = [0.95, 0.45, 0.32, NOGLOW];
STRIPE = [0.98, 0.95, 0.86, NOGLOW];
PAD = [0.17, 0.19, 0.23, NOGLOW];

// planform stations [y, half width, rocker lift]: a pointed nose, a wide middle, a squared tail
ST = [[-65, 1.5, 8], [-58, 8, 5], [-46, 15, 2.2], [-26, 20, 0.7], [0, 21, 0], [26, 19.5, 0.2], [48, 15.5, 0.9], [62, 12, 1.8], [64.5, 11, 2]];

// hulls between neighbouring stations, so the rocker stays a curve (one hull would lay the deck straight nose to tail)
module board(zc, h, grow) for (k = [0 : len(ST) - 2]) hull() for (s = [ST[k], ST[k + 1]])
  translate([0, s[0], s[2] + zc]) scale([s[1] + grow, 2.6, h]) sphere(1, $fn = 28);

color(DECK) board(T * 0.66, T * 0.34, 0);            // the deck: the top half
color(RAIL) board(T * 0.36, T * 0.36, 0.25);         // the rail and the bottom, a hair wider

// the stringer stripe down the deck, just proud of it
for (k = [2 : 5]) color(STRIPE) hull() for (s = [ST[k], ST[k + 1]]) translate([0, s[0], s[2] + T + 0.15]) scale([1.8, 1.8, 0.5]) sphere(1, $fn = 12);
// the tail pad under the back foot
color(PAD) hull() for (y = [40, 56]) translate([0, y, T + 0.25 + (y - 40) / 16 * 1.0]) scale([10.5, 4, 0.5]) sphere(1, $fn = 24);
