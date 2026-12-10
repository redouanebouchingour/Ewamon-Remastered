// Zaptus: a purple electric bulb. Checklist (front sheet, art x):
//  - body: a purple egg, wider low, x -11.2..11.2 at z 13, z 2.2..28.7, on two stubby dark purple feet (x -5..-2 and
//    -0.5..3, z 0..3.5); a flipper arm each side, the far one x -14.6..-10 z 9.5..14.5, the near one x 10..14.6
//    z 8..12.5, both drooping outwards.
//  - face, turned a little to the viewer's right: two big upright oval eyes, a navy rim round a cyan iris with a pale
//    centre, no shine; the far eye x -9.2..-5.4 z 14.6..20.9 (foreshortened), the near one x -0.4..5.4 z 14.2..20.9.
//    A tiny dark mouth dot at (-3.8, 13.3).
//  - cream markings (traced outlines laid flush on the body): a big crescent over the belly x -7.8..5 z 3.3..10.9, a
//    leaf on the forehead (-4.1..-0.7, 20.1..25.7), one on the near cheek (2.2..6.5, 8.3..12.2), a small one at the far
//    edge (-10..-7.6, 9.2..12.5).
//  - crown: a dark purple knot (x -3.5..2.5, z 28..31.5) with a fat flame-like wick rising out of it, leaning up and
//    right to a blunt tip at (7.5, 36.8), a lighter streak up its middle.
//  - lightning: a pale blue zigzag bolt floating up-right of the tuft (x 9..12.4, z 33..38), a thin grey-blue squiggle
//    over the horn (3.5..7.2, 36.8..40) and two specks (8.5, 32), (8, 30).
//  - back: a big cream flame mark low on the back, a cream spot beside it, a lilac sheen on the upper back.
include <lib.scad>

bodyC = [0.41, 0.28, 0.6];
footC = [0.3, 0.17, 0.46];
tuftC = [0.24, 0.15, 0.35];
tuftLt = [0.33, 0.22, 0.5];
tuftHi = [0.44, 0.32, 0.62];
cream = [0.92, 0.87, 0.72];
creamDk = [0.81, 0.75, 0.6];
sheen = [0.55, 0.45, 0.69];
rimC = [0.12, 0.27, 0.44];
irisC = [0.39, 0.83, 0.78, NOGLOW];
irisLt = [0.6, 0.95, 0.92, NOGLOW];
mouthC = [0.2, 0.12, 0.3];
bolt = [0.67, 0.77, 0.92, NOGLOW];
boltDk = [0.55, 0.62, 0.75];

// ---- Body: an egg on a lathe ----
PROF = [[4.5, 2.4], [7.5, 3.8], [9.6, 6.4], [10.8, 9.5], [11.2, 13], [11, 16.5], [10.3, 20], [9.1, 23.5], [7.3, 26.2],
        [4.6, 28], [0.01, 28.8]];
module body(g = 0) { lathe(concat([[0.01, 2.1]], [for (p = PROF) [p[0] + g, p[1]]]), bodyC, 48); }
body();
function rAt(z) = lookup(z, [for (p = PROF) [p[1], p[0]]]);
function surf(az, z, d = 0) = let(r = rAt(z) + d) [r * sin(az), -r * cos(az), z];

// ---- Markings: the art's traced outlines laid flush on the body ----
module front() { intersection() { pp(0) translate([-60, -100, -10]) cube([120, 98, 60]); translate([-60, -100, -10]) cube([120, 100, 60]); } }
// The preview's back camera looks from 210 degrees: the back art's outlines line up in this frame.
module bk() { rotate([0, 0, 180 + VIEW]) children(); }
module back() { intersection() { bk() translate([-60, -100, -10]) cube([120, 97, 60]); translate([-60, 2.5, -10]) cube([120, 100, 60]); } }
module prismBack(pts) { bk() rotate([90, 0, 0]) linear_extrude(height = 120, center = true) offset(r = 0.4) polygon(pts); }
// prism() grown by the ink line the traced outlines run inside
module prismG(pts) { pp(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) offset(r = 0.4) polygon(pts); }
module mark(c, g = 0.15) { color(c) intersection() { body(g); children(); } }
// belly crescent (its lower half a shade darker), forehead leaf, near cheek leaf, far edge spot
mark(cream) intersection() { front(); prismG([[-4.1, 10.3], [-1.5, 8.6], [-0.2, 6.6], [3.7, 4.6], [3.9, 3.8], [5, 3.8], [3.5, 3.3],
  [-2.8, 3.3], [-5.4, 4.9], [-6.5, 4.6], [-7, 5.1], [-6.5, 5.7], [-7.8, 6.1], [-5.9, 7.4], [-5.2, 9.4], [-4.3, 10.1]]); }
mark(cream, 0.2) intersection() { front(); prismG([[-4.4, 10.9], [-3.1, 10.9], [-2, 9.9], [1.3, 6.1], [-0.2, 6.8], [-1.3, 8.6],
  [-3.5, 10.5], [-5.4, 9.4], [-6.5, 7.4], [-5.5, 9.9], [-4.6, 10.7]]); }
mark(cream) intersection() { front(); prismG([[-2.2, 25.7], [-1.3, 25.5], [-0.5, 24.2], [-0.5, 22.5], [-3, 19.9], [-4.3, 20.9],
  [-4.3, 23.6], [-2.4, 25.5]]); }
mark(cream) intersection() { front(); prismG([[5.2, 12.4], [6.7, 12.1], [6.6, 10.5], [5, 8.6], [2, 8.1], [2, 9.8], [3.5, 10.4],
  [5, 12.1]]); }
mark(cream) intersection() { front(); prismG([[-9.4, 12.7], [-7.8, 11.1], [-7.4, 9], [-8.9, 9.4], [-10.2, 10.5], [-9.7, 12.4]]); }
// back: the big flame mark, the spot beside it and the lilac sheen
mark(cream) intersection() { back(); prismBack([[-6.7, 15.6], [-5.4, 15.6], [-2.3, 13.4], [-2.6, 11.7], [-4.5, 11], [-3.9, 8.4],
  [0.1, 4.5], [1.8, 4.3], [2.9, 3.4], [1.1, 2.8], [-2.6, 2.8], [-7.8, 4.5], [-8.8, 6.3], [-8.8, 7.1], [-7.8, 8.8], [-7.6, 10.8],
  [-7.8, 12.3], [-9.3, 13.6], [-9.3, 14.3], [-6.9, 15.4]]); }
mark(cream) intersection() { back(); prismBack([[2.5, 12.7], [4, 12.7], [4, 10.4], [3.3, 8.8], [2.2, 7.8], [0.3, 7.8], [0.1, 10.2]]); }
mark(sheen) intersection() { back(); prismBack([for (a = [0 : 30 : 330]) [-5 + 3.4 * cos(a) - 0.8 * sin(a), 22 + 3.2 * sin(a)]]); }

// ---- Face ----
// [azimuth, z, half-width, half-height]
for (e = [[43, 17.6, 2.95, 3.4], [-12, 17.8, 2.95, 3.4]]) translate(surf(e[0], e[1], -0.25)) rotate([0, 0, e[0]]) {
  color(rimC) scale([e[2], 0.7, e[3]]) sphere(1, $fn = 28);
  color(irisC) translate([0, -0.25, 0]) scale([e[2] - 0.5, 0.7, e[3] - 0.5]) sphere(1, $fn = 28);
  color(irisLt) translate([0, -0.45, -0.1]) scale([e[2] * 0.42, 0.6, e[3] * 0.42]) sphere(1, $fn = 18);
}
color(mouthC) translate(surf(10, 13.3, -0.1)) rotate([0, 0, 10]) scale([0.6, 0.35, 0.4]) sphere(1, $fn = 10);

// ---- Flippers and feet ----
mirror_x() {
  color(bodyC) translate([11.6, -0.5, 11.8]) rotate([0, 26, -8]) scale([4.5, 1.8, 2.3]) sphere(1, $fn = 22);
  color(footC) translate([2.7, -1.6, 1.9]) scale([2.1, 2.5, 1.9]) sphere(1, $fn = 20);
}

// ---- Crown tuft: a dark knot with a fat flame-like wick rising out of it, leaning back (the art's lean to the right,
// centred for the game stance), a lighter streak up its front and a blunt, licked tip ----
// the knot: three soft dark lobes round the wick's root
color(tuftC) for (k = [[0, -0.6, 29.2, 3.2, 2.6, 1.8], [2.0, 1.2, 29.4, 2.2, 2.4, 1.7], [-2.0, 1.2, 29.4, 2.2, 2.4, 1.7]])
  translate([k[0], k[1], k[2]]) scale([k[3], k[4], k[5]]) sphere(1, $fn = 20);
// the flame's spine: [x, y, z, half-width, half-depth, half-height]; broad and flat-faced, swelling above the knot,
// then narrowing to a blunt tip that leans back and curls a little forward
WICK = [[0, 0.8, 30.6, 3.3, 2.4, 1.6], [0, 1.6, 32.6, 3.6, 2.3, 1.7], [0, 2.8, 34.5, 2.9, 2.0, 1.5],
        [0, 3.8, 36.0, 1.9, 1.5, 1.1], [0, 3.6, 37.1, 1.0, 0.9, 0.7]];
module wickBody(g = 0) {
  for (i = [0 : len(WICK) - 2]) hull() for (w = [WICK[i], WICK[i + 1]])
    translate([w[0], w[1], w[2]]) scale([w[3] + g, w[4] + g, w[5] + g]) sphere(1, $fn = 20);
}
color(tuftLt) wickBody();
// two short licks either side of the tip, so the top reads as a flame and not a point
mirror_x() color(tuftLt) hull() {
  translate([1.5, 2.9, 35.0]) scale([0.95, 0.95, 0.95]) sphere(1, $fn = 12);
  translate([2.2, 3.3, 35.8]) scale([0.45, 0.45, 0.5]) sphere(1, $fn = 10);
}
// a lighter streak up the front and dark licks beside it
color(tuftHi) intersection() {
  wickBody(0.12);
  translate([-0.8, -6, 31]) rotate([-25, 0, 0]) cube([1.6, 6, 5.5]);
}
for (sx = [-1, 1]) color(tuftC) intersection() {
  wickBody(0.12);
  translate([sx * 2 - 0.3, -6, 31.2]) rotate([-25, sx * 10, 0]) cube([0.6, 6, 4]);
}

// ---- Lightning: a thick zigzag bolt floating beside the crown, a thin squiggle over the horn, two specks ----
function F(sx, z) = fromSheet(sx, z, 0);
chain([F(5.6, 30.6), F(7.6, 31.6), F(9.4, 33.4), F(9.7, 36.3), F(12.2, 37.7)], [0.45, 0.6, 0.8, 0.8, 0.55], bolt, $fn = 14);
chain([F(3.6, 37.1), F(5, 38.6), F(6.2, 38.6), F(7.1, 39.7)], [0.32, 0.32, 0.3, 0.25], boltDk, $fn = 10);
color(boltDk) translate(F(8.8, 31.9)) rotate([0, 40, 30]) scale([0.5, 0.35, 0.25]) sphere(1, $fn = 10);
color(boltDk) translate(F(7.9, 30)) rotate([0, -15, 30]) scale([0.6, 0.35, 0.25]) sphere(1, $fn = 10);
