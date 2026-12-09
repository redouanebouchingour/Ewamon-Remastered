// Leafcoon: Sproutgrub's cocoon. A big green egg of leaf strips wrapped round and round (rising to the right, each
// with a light lower edge over a dark seam), tied with criss-crossing pale twine with little stitch crosses, hanging
// from a brown twig by a twine knot. Two yellow eyes peer out of a dark tilted slit; pointed leaves stick out of the
// wrapping on both sides and at the bottom, one more hangs from the twig.
//
// Checklist (front sheet, x / z):
// - cocoon: egg x -8.3..8.3, z 6.3..32.3, widest at z 17..20, rounded top, blunt bottom.
// - strips: seams rising to the right (slope 0.4), a strip every ~3.5 units, a light edge above each seam.
// - twine: rising (-8, 25.2)-(4.6, 30.6), (-8.6, 17.5)-(3.9, 23.3), (-8.2, 13.8)-(7.9, 21.9); falling
//   (-5.3, 30.6)-(6.9, 25.2), (-8.7, 17.6)-(5.8, 11); little stitch crosses on them.
// - slit: dark almond (-6.6, 22.7)..(6, 25.9), tilted up to the right; eyes yellow tilted ovals, far (-3.6, 22.2)
//   1.2 x 1.5, near (0.5, 23.1) 1.5 x 1.85, pale highlights; the eyes glow in the dark slit.
// - leaves: upper left to (-11.8, 25.7), lower left to (-10.5, 13.3), right to (9.4, 15.9), bottom tips to
//   (-2.7, 0.2) and (1.5, 3.5); one hangs from the twig to (-9.3, 31).
// - twig: (-8.4, 39.2) to (11.8, 32.2), a twiglet up to (8, 38); knot z 31.8..37.5.
// - back: the same wrapping and lattice seen from behind, no slit.
include <lib.scad>

green = [0.47, 0.64, 0.1];
greenDk = [0.4, 0.55, 0.13];
edge = [0.61, 0.74, 0.1];
seam = [0.19, 0.31, 0.14];
twine = [0.85, 0.81, 0.44];
bark = [0.56, 0.33, 0.14];
slitC = [0.12, 0.17, 0.17];
eyeRim = [0.85, 0.55, 0.1, GLOW];
eyeC = [0.94, 0.79, 0.09, GLOW];
eyeHi = [0.97, 0.92, 0.56, GLOW];
leafC = [0.5, 0.68, 0.13];
leafDk = [0.36, 0.52, 0.12];

EX = -0.4;  // the egg's axis
EGG = [[0.3, 6], [3.2, 6.6], [5, 7.6], [6.2, 9], [6.8, 10.5], [7.3, 12.5], [7.9, 15], [8.3, 17.5], [8.3, 20],
  [8, 22.5], [7.7, 25], [7.1, 28], [5.6, 30], [3.8, 31.3], [2, 32], [0.3, 32.3]];
module egg(g = 0, c) {
  translate([EX, 0, 0]) lathe([for (i = [0 : len(EGG) - 1]) [max(0.05, EGG[i][0] + g),
    EGG[i][1] + (i == 0 ? -g : i == len(EGG) - 1 ? g : 0)]], c, 40);
}

// The front view's frame (local x = sheet x, local +y = away from the camera).
module view() { rotate([0, 0, 30]) children(); }
function ellPts(cx, cz, rx, rz, a = 0, n = 18) = [for (i = [0 : n - 1]) let(t = 360 * i / n)
  [cx + rx * cos(t) * cos(a) - rz * sin(t) * sin(a), cz + rx * cos(t) * sin(a) + rz * sin(t) * cos(a)]];
// Paint a 2D shape (children(1), sheet coordinates) onto children(0); `dmax` keeps only the near side (99: both).
module paint2(c, dmax = 99) {
  color(c) intersection() {
    children(0);
    view() rotate([90, 0, 0]) linear_extrude(height = 120, center = true) children(1);
    if (dmax < 99) view() translate([-60, dmax - 120, -60]) cube([120, 120, 120]);
  }
}
module stroke(pts, w = 0.6) {
  for (i = [0 : len(pts) - 2]) hull() { translate(pts[i]) circle(w / 2, $fn = 8); translate(pts[i + 1]) circle(w / 2, $fn = 8); }
}
// A band between two lines z = a + s x and z = b + s x of the sheet (seen straight through, so both sides show it).
module band(a, b, s = 0.4) { polygon([[-20, a - 20 * s], [20, a + 20 * s], [20, b + 20 * s], [-20, b - 20 * s]]); }
// A cupped leaf with pointed ends, base at the origin, pointing +X, cupped towards +Z; `t` thick in the middle.
module leaf(len, wid, t, c) {
  R = (len * len + wid * wid) / (2 * wid);
  color(c) translate([len, 0, 0]) intersection() {
    difference() {
      scale([len, wid * 1.3, wid * 0.7]) sphere(1, $fn = 24);
      translate([0, 0, t]) scale([len * 1.1, wid * 1.45, wid * 0.7]) sphere(1, $fn = 24);
    }
    intersection() {
      translate([0, wid - R, -10]) cylinder(r = R, h = 20, $fn = 48);
      translate([0, R - wid, -10]) cylinder(r = R, h = 20, $fn = 48);
    }
  }
}
module leafAt(p, elev, az, roll, len, wid, c = leafC, flip = false) {
  translate(p) mirror([flip ? 1 : 0, 0, 0]) rotate([0, 0, az]) rotate([0, -elev, 0]) rotate([roll, 0, 0]) leaf(len, wid, 0.8, c);
}

SLIT = [[-6.6, 22.7], [-4.5, 23.9], [-2.8, 24.6], [-0.5, 25.2], [1.5, 25.5], [4, 25.8], [6.2, 25.9],
  [4.5, 24.1], [2.5, 22.6], [0.7, 21.4], [-1.8, 20.2], [-4.4, 20.4], [-6.1, 21.8]];

// ---- The cocoon, with the eye slit sunk into its front.
difference() {
  egg(0, green);
  color(slitC) difference() {
    intersection() {
      view() rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(SLIT);
      view() translate([-60, -120, -60]) cube([120, 120, 120]);
    }
    egg(-0.7, slitC);
  }
}
// Leaf strips: every other strip a shade darker, a dark seam under each, a light leaf edge just above it.
SEAMS = [9.2, 12.8, 16.4, 20, 27.4, 30.8];
for (i = [0 : 2 : len(SEAMS) - 2]) paint2(greenDk) { egg(0.12); band(SEAMS[i], SEAMS[i + 1]); }
for (z = SEAMS) {
  paint2(seam) { egg(0.22); stroke([[-12, z - 4.8], [12, z + 4.8]], 0.55); }
  paint2(edge) { egg(0.2); stroke([[-12, z - 4.8 + 0.65], [12, z + 4.8 + 0.65]], 0.6); }
}
// Under and over the slit the strips run along its edges.
paint2(seam, 0) { egg(0.22); stroke([[-8.5, 19.1], [-4.4, 19.1], [-1.8, 18.9], [1, 20.1], [4.5, 22.8], [8.5, 25.8]], 0.55); }
paint2(edge, 0) { egg(0.2); stroke([[-8.5, 19.7], [-4.4, 19.6], [-1.8, 19.45], [0.6, 20.4], [4.2, 23.1], [8.5, 26.3]], 0.5); }

// Twine lattice with stitch crosses.
TW = [[[-8, 25.2], [4.6, 30.6]], [[-8.6, 17.5], [2.6, 22.4]], [[-8.2, 13.8], [7.9, 21.9]],
  [[-5.3, 30.6], [6.9, 25.2]], [[-8.7, 17.6], [5.8, 11]]];
STITCH = [[-6, 26.1], [-4.1, 26.9], [-1.6, 16.6], [2.5, 18.9], [6.3, 21.1], [-6.1, 14.9]];
for (l = TW) paint2(twine) { egg(0.35); stroke(l, 0.6); }
for (s = STITCH) paint2(twine) { egg(0.35); union() {
  stroke([s + [-0.8, -0.8], s + [0.8, 0.8]], 0.4); stroke([s + [-0.8, 0.8], s + [0.8, -0.8]], 0.4); } }

// Eyes on the slit's floor.
paint2(eyeRim, 0) { egg(-0.58); union() { polygon(ellPts(-3.75, 22.0, 1.15, 1.65, -25)); polygon(ellPts(0.35, 22.9, 1.45, 2.0, -25)); } }
paint2(eyeC, 0) { egg(-0.5); union() { polygon(ellPts(-3.55, 22.25, 0.95, 1.45, -25)); polygon(ellPts(0.6, 23.2, 1.2, 1.75, -25)); } }
paint2(eyeHi, 0) { egg(-0.42); union() { polygon(ellPts(-3.35, 22.5, 0.4, 0.8, -25)); polygon(ellPts(0.9, 23.5, 0.5, 0.95, -25)); } }

// ---- Leaves sticking out of the wrapping.
leafAt([-7.3, -2, 22.8], 32, -30, 80, 3.4, 1.35, leafC, true);   // upper left
leafAt([-5.2, -3, 12.4], 8, -25, 80, 3.4, 1.2, leafC, true);    // lower left
leafAt([6.9, -2, 15.5], 5, -15, 80, 2.9, 1.2, leafC);           // right
leafAt([-1.85, -2, 8.2], -85, 0, 90, 4.1, 1.8, leafC);          // the big tip at the bottom
leafAt([1.9, -1, 7], -70, 0, 90, 1.8, 1.2, leafDk);             // the small one beside it
leafAt([-4.2, -1, 7.4], -60, 0, 90, 1.3, 0.8, leafDk, true);    // and a tiny one on the other side

// ---- The twine knot and the twig.
color(twine) translate([EX, 0, 31.7]) scale([3.3, 3.3, 1.1]) sphere(1, $fn = 20);
pp(0) {
  limb([-1, -0.6, 32.2], [-1.4, -0.6, 37.4], 0.42, 0.35, twine);
  limb([1.1, -0.6, 32.2], [1.9, -0.6, 37.4], 0.42, 0.35, twine);
  limb([0.1, 0.8, 32.2], [0.2, 0.8, 37.2], 0.4, 0.35, twine);
  limb([-1.4, -0.6, 37.4], [0.2, 0.6, 37.6], 0.35, 0.35, twine);
  limb([1.9, -0.6, 37.4], [0.2, 0.6, 37.6], 0.35, 0.35, twine);
  limb([-8.4, 0.5, 38.5], [10.8, 0.5, 32.6], 1.2, 0.95, bark);
  limb([5.4, 0.5, 33.9], [7.9, 0.5, 37.9], 0.75, 0.55, bark);
  translate([-5.6, 0.2, 34.6]) mirror([1, 0, 0]) rotate([0, 48, 0]) rotate([90, 0, 0]) leaf(2.8, 1.2, 0.7, leafC);
}
