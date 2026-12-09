// Sproutgrub: a sleepy grub curled up into a round green leaf blanket, a big brown seed head tucked into the front
// with a pale heart-shaped face, two closed "u" eyes, two little brown paws over the blanket's edge, yellow spots on
// the seed and the blanket, and a two-leaf sprout on top.
//
// Checklist (front sheet, x / z):
// - body: a round leaf ball x -15..18.8, z 0.7..31, wrapped leaves with dark fold lines; a lighter hood leaf curls
//   round the back and top of the head (x -4..6, z 12..31). Blanket lobe under the face x -18.8..3, z 1..13.
// - head: brown seed, x -17..2.3, z 12.3..27.6 (centre -7.2, 20), facing the viewer's left (scad -Y).
// - face: pale yellow-green heart mask x -16.6..-2.2, z 11.6..24, brown widow's peak down to (-11.4, 19).
//   eyes shut, "u" arcs: far eye x -16..-12.8 z 15.7..17.3, near eye x -9.5..-4.9 z 14.8..16.7.
// - paws: brown nubs at (-15.2, 11.7) and (-8.5, 10.9).
// - spots (yellow): head (-1.9, 22.9) and (0.4, 18.7); body (12.3, 17.3) and (8.1, 9.7); back sheet (-9.1, 16.3),
//   (-1.2, 7.6), (9.2, 7.6).
// - sprout: stem from (-8.3, 26) to (-7, 32.3); left leaf to (-15.8, 34.8), right leaf to (-0.2, 39.6).
// - back: a round ball with leaf folds, the brown seed peeking on the right, the sprout on top.
include <lib.scad>

green = [0.47, 0.63, 0.1];
greenDk = [0.4, 0.55, 0.08];
hood = [0.55, 0.68, 0.16];
fold = [0.25, 0.37, 0.1];
spot = [0.98, 0.77, 0.12, NOGLOW];
brown = [0.62, 0.37, 0.19];
face = [0.86, 0.88, 0.34, NOGLOW];
leafC = [0.78, 0.84, 0.26, NOGLOW];
stemC = [0.6, 0.72, 0.18];
ink = [0.05, 0.1, 0.15];

BC = [0, 0, 15];        // body ball (the leaf sleeping bag)
BR = [19, 16, 15];
HC = [-1.5, -12.5, 20];   // seed head, sitting in the bag's opening
HR = [10.5, 9.5, 8.2];
G = [0.25, 0.25, 0.25];

// The two views' frames: local x = sheet x, local +y = away from that view's camera.
module view(back) { rotate([0, 0, back ? 210 : 30]) children(); }
function circ(cx, cz, rx, rz, n = 18) = [for (i = [0 : n - 1]) [cx + rx * cos(360 * i / n), cz + rz * sin(360 * i / n)]];
// Lower half-ring (a shut "u" eye), centre (cx, cz) at the arc's middle height, half-width w, depth h, stroke t.
function uArc(cx, cz, w, h, t, n = 10) = concat(
  [for (i = [0 : n]) let(a = 180 + 180 * i / n) [cx + (w + t / 2) * cos(a), cz + (h + t / 2) * sin(a)]],
  [for (i = [n : -1 : 0]) let(a = 180 + 180 * i / n) [cx + (w - t / 2) * cos(a), cz + (h - t / 2) * sin(a)]]);
// Paint an outline from one view onto the near side of the children (a grown copy of the part).
module paint(c, pts, dmax, back = false) {
  color(c) intersection() {
    children();
    view(back) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(pts);
    view(back) translate([-60, dmax - 120, -60]) cube([120, 120, 120]);
  }
}
// Paint a 2D shape (children(1), in that view's sheet coordinates) onto the near side of children(0).
module paint2(c, dmax, back = false) {
  color(c) intersection() {
    children(0);
    view(back) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) children(1);
    view(back) translate([-60, dmax - 120, -60]) cube([120, 120, 120]);
  }
}
// A stroke along a sheet polyline, `w` wide.
module stroke(pts, w = 0.6) {
  for (i = [0 : len(pts) - 2]) hull() { translate(pts[i]) circle(w / 2, $fn = 8); translate(pts[i + 1]) circle(w / 2, $fn = 8); }
}
// A fold line drawn on the blanket from a sheet polyline.
// The bag: a ball with the opening the head sits in (the gap round the head reads as the art's ink ring).
module bodyShape(g = 0) { difference() { ell(BR + [g, g, g], BC); color(fold) ell(HR + [0.8, 0.8, 0.8], HC); } }
module fold(pts, back = false) { paint2(fold, back ? -0.5 : 0.5, back) { bodyShape(0.25); stroke(pts, 0.6); } }
// A cupped leaf with pointed ends, base at the origin, pointing +X, cupped towards +Z; `t` thick in the middle.
module leaf(len, wid, t, c) {
  R = (len * len + wid * wid) / (2 * wid);
  color(c) translate([len, 0, 0]) intersection() {
    difference() {
      scale([len, wid * 1.3, wid * 0.7]) sphere(1, $fn = 28);
      translate([0, 0, t]) scale([len * 1.1, wid * 1.45, wid * 0.7]) sphere(1, $fn = 28);
    }
    intersection() {
      translate([0, wid - R, -10]) cylinder(r = R, h = 20, $fn = 60);
      translate([0, R - wid, -10]) cylinder(r = R, h = 20, $fn = 60);
    }
  }
}

// ---- Body: the leaf ball; the grub's tail end curls round at the back (the lobe low on the back's left).
color(green) bodyShape();
// The curled tail end: a rolled leaf whose round end faces the back camera (the disc low on the back's left).
TC = [6.8, 10.5, 7.6];
color(greenDk) translate(TC) rotate([0, 0, 30]) rotate([-90, 0, 0]) hull() {
  translate([0, 0, -3]) scale([6, 6.6, 1.4]) sphere(1, $fn = 32);
  translate([0, 0, 1.6]) scale([5.4, 6, 1.2]) sphere(1, $fn = 32);
}
// The hood leaf curling round the back and top of the head.
paint(hood, [[-6, 28.6], [-2, 30.9], [1.5, 31.2], [4.6, 29.6], [6.6, 26], [8.4, 21], [8.2, 18.5], [7, 15.6], [5.3, 13.5],
  [2.5, 12], [0, 11.4], [1.6, 14], [2.8, 17], [2.8, 21], [1.2, 25], [-3, 28]], 0.5) bodyShape(0.12);
// The hood leaf's raised lip round the bag's opening (top and right of the head, then down to the chin).
color(hood) intersection() {
  difference() { ell(HR + [2.9, 2.9, 2.9], HC); ell(HR + [0.8, 0.8, 0.8], HC); }
  ell(BR + [1.1, 1.1, 1.1], BC);
  prism([[-6, 27.4], [-2, 30.9], [1.5, 31.4], [4.6, 29.6], [6.6, 26], [7.4, 21], [7, 15.6], [5.3, 13], [2.5, 11.4],
    [0, 10.6], [-0.5, 12.5], [0.8, 17], [0.8, 21], [-1, 25], [-4, 27]]);
}
// Leaf folds, front.
fold([[4.6, 29.6], [6.6, 26], [8.4, 21], [8.2, 18.5], [7, 15.6], [5.3, 13.5], [2.5, 12], [0, 11.5]]);
fold([[8.4, 20.2], [10.5, 20.3], [12.6, 20.1], [14.2, 18.4], [15.2, 15.6], [15.4, 11.5], [14.4, 7.5], [12, 4.7]]);
fold([[5.3, 13.5], [6.3, 11.4], [7.5, 9.3], [9.2, 7], [11.3, 5]]);
fold([[-15.5, 6.5], [-11.5, 7.2], [-8, 7.8], [-4, 8.5], [-0.7, 8.9], [0.4, 9.3]]);
fold([[-0.7, 8.9], [0.6, 6.8], [2, 4.7], [3, 2.8], [3.8, 1]]);
// Leaf folds, back.
fold([[-17.3, 14.6], [-14.9, 19.5], [-10.7, 24.4], [-5.1, 27.3], [0, 28.4], [3.3, 28.3]], true);
fold([[-16.8, 14.1], [-13.6, 19.5], [-7.5, 22.9], [0.5, 23.9], [4.2, 22.4], [7.9, 18.5], [10.7, 15.6], [14.5, 13.7], [17.3, 13.7]], true);
fold([[-6.5, 1], [-6.4, 6], [-6.3, 10.7], [-2.8, 15.1], [3.3, 16.6], [8.9, 15.6], [12.6, 11.7], [14.5, 7.8]], true);
// Yellow spots on the blanket (front, then back).
paint(spot, circ(12.3, 17.3, 2.1, 2.0), 1) bodyShape(0.25);
paint(spot, circ(8.1, 9.7, 1.7, 1.8), 1) bodyShape(0.25);
paint(spot, circ(-9.1, 16.3, 1.9, 2.0), -1, true) bodyShape(0.25);
paint(spot, circ(-1.2, 7.6, 1.8, 2.0), -1, true) bodyShape(0.25);
paint(spot, circ(9.2, 7.6, 1.7, 2.1), -1, true) bodyShape(0.25);

// ---- Head: the brown seed, its heart-shaped face, the shut eyes, the spots.
ell(HR, HC, brown);
faceMask = [[-16.9, 21], [-16.3, 22.8], [-14.8, 24.3], [-13.3, 23.6], [-12.5, 21.6], [-11.4, 19.0], [-9.6, 21.2],
  [-7.6, 22.9], [-5, 22.7], [-3.3, 21.3], [-2.1, 19], [-2.1, 16.5], [-3.2, 14], [-4.8, 11.8], [-8, 11.2],
  [-12.5, 11.2], [-15.5, 13.4], [-16.9, 16.5]];
paint(face, faceMask, -10) ell(HR + [0.2, 0.2, 0.2], HC);
paint(ink, uArc(-14.4, 17.1, 1.6, 1.3, 0.8), -10) ell(HR + [0.4, 0.4, 0.4], HC);
paint(ink, uArc(-7.2, 16.6, 2.3, 1.6, 0.85), -10) ell(HR + [0.4, 0.4, 0.4], HC);
paint(spot, circ(-1.9, 22.9, 2.0, 2.0), -10) ell(HR + [0.2, 0.2, 0.2], HC);
paint(spot, circ(0.4, 18.7, 1.4, 1.65), -10) ell(HR + [0.2, 0.2, 0.2], HC);
// Paws over the blanket's edge.
ell([1.5, 1.3, 1.4], fromSheet(-15.2, 11.6, -13), brown);
ell([1.6, 1.4, 1.5], fromSheet(-8.5, 10.9, -15.3), brown);

// ---- Sprout: the stem and its two cupped leaves.
chain([[-2, -13, 27.6], [-1.8, -12.5, 30], [-1.5, -12, 32.4]], [0.95, 0.8, 0.7], stemC);
translate([-1.7, -12, 32.4]) mirror([1, 0, 0]) rotate([0, -12, 0]) rotate([65, 0, 0]) leaf(5, 2.4, 0.9, leafC);
translate([-1.3, -12, 32.6]) rotate([0, -42, 0]) rotate([65, 0, 0]) leaf(5.4, 2.4, 0.9, leafC);
