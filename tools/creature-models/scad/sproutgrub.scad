// Sproutgrub: a sleepy grub curled up into a round green leaf blanket, a big brown seed head tucked into the front
// with a pale heart-shaped face, two closed "u" eyes, two little brown paws over the blanket's edge, yellow spots on
// the seed and the blanket, and a two-leaf sprout on top.
//
// Game stance (2026-12-09): the art is a three-quarter side view with the face turned to the lower left. The model
// faces -Y: the leaf bag runs front to back along Y (the drawing's length), the seed head sits centred in its front
// opening and looks straight ahead, the face, eyes and paws are mirrored about x = 0, the hood lip rings the opening
// on both sides, the rolled tail end sits low at the back.
//
// Checklist (front sheet, x / z):
// - body: a round leaf ball x -15..18.8, z 0.7..31, wrapped leaves with dark fold lines; a lighter hood leaf curls
//   round the back and top of the head (x -4..6, z 12..31). Blanket lobe under the face x -18.8..3, z 1..13.
// - head: brown seed, x -17..2.3, z 12.3..27.6, about 15 wide.
// - face: pale yellow-green heart mask about 14.5 wide, z 11.6..24, brown widow's peak down to z 19 at the middle.
//   eyes shut, "u" arcs 7.2 apart, z 15..17.3.
// - paws: brown nubs about 6.7 apart, z 11.
// - spots (yellow): two on each side of the seed; body (12.3, 17.3) and (8.1, 9.7); back sheet (-9.1, 16.3),
//   (-1.2, 7.6), (9.2, 7.6).
// - sprout: stem up from the seed's top, two cupped leaves in a V.
// - back: a round ball with leaf folds, the rolled tail end low, the sprout on top.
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

BC = [0, 1, 15.5];      // body ball (the leaf sleeping bag), long along Y
BR = [16, 17, 15.5];
HC = [0, -14.8, 20];  // seed head, centred in the bag's front opening
HR = [12, 10.6, 9.4];   // polish pass: bigger and further out of the bag, so the face reads at the 3/4 camera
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
// Paint an [x, z] outline straight from the front (along Y) onto the children where y < ymax.
module fpaint(c, pts, ymax) {
  color(c) intersection() {
    children();
    rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(pts);
    translate([-60, ymax - 120, -60]) cube([120, 120, 120]);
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
// The bag: a ball with the opening the head sits in (the gap round the head reads as the art's ink ring).
module bodyShape(g = 0) { difference() { ell(BR + [g, g, g], BC); color(fold) ell(HR + [0.8, 0.8, 0.8], HC); } }
// A fold line drawn on the blanket from a sheet polyline.
module fold(pts, back = false) { paint2(fold, back ? -0.5 : 0.5, back) { bodyShape(0.25); stroke(pts, 0.6); } }
// A round spot laid on the surface of an ellipsoid (r, p) at azimuth az (0 = straight ahead, + towards +X) and
// elevation el, radius s.
module dot(r, p, az, el, s) {
  q = p + [r[0] * cos(el) * sin(az), -r[1] * cos(el) * cos(az), r[2] * sin(el)];
  color(spot) intersection() { ell(r + [0.2, 0.2, 0.2], p); translate(q) sphere(s, $fn = 20); }
}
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

// ---- Body: the leaf ball; the grub's tail end curls round at the back (the lobe low on the back).
color(green) bodyShape();
// The blanket's front lobe wrapping under the chin (the art's lobe under the face, x -18.8..3, z 1..13): the paws
// rest on its lip.
LOBE_R = [12.5, 9.5, 6.2];
LOBE_C = [0, -12.6, 6.2];
color(green) hull() { ell(LOBE_R, LOBE_C); ell([14, 6, 6], [0, -3, 7]); }   // merged into the bag's underside
paint2(fold, 0.5) { ell(LOBE_R + [0.25, 0.25, 0.25], LOBE_C); stroke([[-17, 6.2], [-12, 5.2], [-6, 4.8], [-1, 5.4], [2, 6.4]], 0.6); }
// The curled tail end: a rolled leaf whose round end faces backwards (+Y), low on the back.
TC = [0, 15, 7.4];
color(greenDk) translate(TC) rotate([-90, 0, 0]) hull() {
  translate([0, 0, -3]) scale([6, 6.6, 1.4]) sphere(1, $fn = 32);
  translate([0, 0, 1.6]) scale([5.4, 6, 1.2]) sphere(1, $fn = 32);
}
// The hood leaf curling round the sides and top of the head, mirrored.
mirror_x() paint(hood, [[-6, 28.6], [-2, 30.9], [1.5, 31.2], [4.6, 29.6], [6.6, 26], [8.4, 21], [8.2, 18.5], [7, 15.6],
  [5.3, 13.5], [2.5, 12], [0, 11.4], [1.6, 14], [2.8, 17], [2.8, 21], [1.2, 25], [-3, 28]], 0.5) bodyShape(0.12);
// The hood leaf's raised lip round the bag's opening: over the top and down both sides to the chin.
color(hood) intersection() {
  difference() { ell(HR + [2.9, 2.9, 2.9], HC); ell(HR + [0.8, 0.8, 0.8], HC); }
  ell(BR + [1.1, 1.1, 1.1], BC);
  translate([-40, -60, 13]) cube([80, 120, 40]);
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

// ---- Head: the brown seed, its heart-shaped face straight ahead, the shut eyes, the spots on both sides.
ell(HR, HC, brown);
faceMask0 = [[-8.8, 21], [-8.2, 23], [-6.5, 24.5], [-4.3, 24.4], [-2.4, 23], [0, 19.4], [2.4, 23], [4.3, 24.4],
  [6.5, 24.5], [8.2, 23], [8.8, 21], [8.8, 16.5], [7.7, 13.6], [5.4, 11.6], [2, 10.8], [-2, 10.8], [-5.4, 11.6],
  [-7.7, 13.6], [-8.8, 16.5]];
// the art's mask covers most of the seed's front: grown 1.16 wide and 1.1 tall about its middle, wrapping the sides
faceMask = [for (p = faceMask0) [p[0] * 1.16, 17.4 + (p[1] - 17.6) * 1.1]];
fpaint(face, faceMask, HC[1] - 2.5) ell(HR + [0.2, 0.2, 0.2], HC);
mirror_x() fpaint(ink, uArc(4.5, 16.2, 2.8, 1.8, 1.0), HC[1] - 3) ell(HR + [0.4, 0.4, 0.4], HC);
mirror_x() { dot(HR, HC, 58, 30, 2.1); dot(HR, HC, 82, 2, 1.6); }
// Paws over the blanket's edge, under the chin (polish pass: stubby paws curled over the lip, wider than tall,
// with two toe grooves, not round nubs).
PAW = [4.6, -19.6, 10.8];
mirror_x() {
  color(brown) hull() {
    translate(PAW + [0, 1.2, 1.6]) scale([1.5, 1.4, 1.3]) sphere(1, $fn = 18);   // the wrist, up under the chin
    translate(PAW) scale([2.1, 1.5, 1.15]) sphere(1, $fn = 20);                 // the pad over the lip
  }
  for (dx = [-0.7, 0.7]) color(ink) translate(PAW + [dx, -1.28, -0.25]) rotate([-20, 0, 0]) scale([0.16, 0.3, 0.65]) sphere(1, $fn = 8);
}

// ---- Sprout: the stem and its two cupped leaves in a V.
chain([[0, -14.8, 28.8], [0, -14.4, 31.4], [0, -14, 33.8]], [0.95, 0.8, 0.7], stemC);
mirror_x() translate([0.2, -14, 33.9]) rotate([0, -30, 0]) rotate([65, 0, 0]) leaf(6.4, 3.0, 0.9, leafC);
