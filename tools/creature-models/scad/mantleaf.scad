// Mantleaf: a leaf mantis drawn three-quarter, its face turned to the viewer.
// Game stance (2026-12-09): the drawing's body runs on a diagonal with the leaves fanned out to +X and the arms posed
// lopsided. The model faces -Y: head straight ahead (no yaw), the lotus crown fanned symmetrically behind it, the
// upright thorax at the front, the abdomen running back along +Y, the leaf wings half open in a mirrored V over the
// abdomen, both raptorial arms posed like the drawing's spread far arm (mirrored), four legs mirrored.
// Checklist (front sheet, x / z):
//   head: an inverted green triangle x -10.7..-0.2, z 20.6..30.7, two pointed top corners, a dark green diamond on
//     the forehead; big yellow almond eyes slanted up and out (far -9.4, near -2.8, z 24.2), a dark upper lid on the
//     inner side, a white shine, no pupil; no mouth drawn.
//   two thin green antennae from the notch between the top corners, curving out to z 36.
//   lotus crown: pink petals fanned behind the head (tips about 0/39.4, +-8/35.4, +-4.4/35.3 darker, +-9.8/29 low);
//     from behind the crown is green (sepals with a dark centre).
//   thorax: an upright pale segmented column under the chin, x -6..-1, z 8..21.
//   raptorial arms: zig-zag out (shoulder, elbow down, knee up at z 22.5) to a broad serrated blade hanging to z 7.
//   leaf wings: big mottled dark leaves (tips 16.8/20 and 18.4/13.5), a third smaller one below; light camo blotches,
//     a dark midrib. The dark abdomen under them, about 14 long, z 4.5..12.
//   four legs: front pair splayed wide, back pair, thick thighs.
//   back: the leaves over the back, the green sepals of the crown.
include <lib.scad>

skin = [0.55, 0.67, 0.15];
skinDk = [0.44, 0.56, 0.12];
belly = [0.64, 0.75, 0.23];
ring = [0.4, 0.53, 0.11];
leafC = [0.33, 0.46, 0.1];
spotC = [0.62, 0.73, 0.2];
ribC = [0.2, 0.32, 0.1];
mark = [0.36, 0.5, 0.1];
pink = [0.88, 0.39, 0.44, NOGLOW];
pinkDk = [0.76, 0.3, 0.36, NOGLOW];
sepal = [0.47, 0.6, 0.13];
eyeY = [0.97, 0.84, 0.31, NOGLOW];
eyeO = [0.93, 0.7, 0.17, NOGLOW];
ink = [0.06, 0.2, 0.18];

H = [0, -11.5, 25.5];
HY = 0;
module headFrame() { translate(H) rotate([0, 0, HY]) children(); }

// ---- Head (local frame: facing -Y, centre at the eyes' middle height + 1.3)
headFrame() {
  // two halves hulled apart, so the top keeps the drawing's notch between the corners
  color(skin) mirror_x() hull() {
    translate([3.2, 0, 3.0]) scale([2.2, 2.3, 1.8]) sphere(1, $fn = 24);
    translate([3.5, -0.2, 0.2]) scale([1.7, 2.3, 1.7]) sphere(1, $fn = 24);
    translate([0, -0.3, 0.6]) scale([1.4, 2.4, 1.8]) sphere(1, $fn = 20);
    translate([0, -0.6, -4.2]) scale([0.8, 1.2, 0.8]) sphere(1, $fn = 16);
  }
  // pointed top corners
  mirror_x() spike([3.1, 0, 3.8], [0.8, 0, 1.9], 1.4, 0.12, skin);
  // dark forehead diamond
  color(mark) hull() {
    translate([0, -2.45, 1.9]) scale([1.2, 0.3, 0.6]) sphere(1, $fn = 12);
    translate([0, -2.45, -1.3]) scale([0.3, 0.3, 0.3]) sphere(1, $fn = 8);
  }
  // big almond eyes, slanted up and out, dark upper lid on the inner side, no pupil
  mirror_x() translate([2.9, -1.85, -1.1]) rotate([0, -52, 18]) scale([1.4, 1, 0.72])
  {
    eye([0, 0, 0], 1.95, iris = eyeO, sclera = eyeY, pupil = eyeO, shine = true);
    // the dark rim over the upper, inner edge (the drawing's heavy upper lid line)
    color(ink) intersection() {
      scale([1.06, 0.4, 1.17]) sphere(1.95, $fn = 20);
      rotate([0, -18, 0]) translate([-6, -6, 0.9]) cube(12);
    }
  }
  // antennae
  mirror_x() chain([[0.7, 0.3, 4.3], [1.8, 0.6, 7.5], [3.5, 0.8, 10], [5, 0.5, 11]], [0.38, 0.32, 0.26, 0.2], skinDk);
}

// ---- Lotus crown: pink petals fanned behind the head, green sepals behind each (the back view is green)
module petal(b, t, w, th = 0.55) {
  ax = t - b;
  L = norm(ax);
  a = atan2(ax[0], ax[1]);
  hull() {
    translate([b[0], 0, b[1]]) scale([w * 0.22, th, w * 0.22]) sphere(1, $fn = 12);
    translate([b[0] + ax[0] * 0.5, -0.4, b[1] + ax[1] * 0.5]) rotate([0, a, 0]) scale([w / 2, th, L * 0.3]) sphere(1, $fn = 20);
    translate([t[0], -1.2, t[1]]) sphere(0.22, $fn = 8);
  }
}
// [base, tip, width, colour, y offset]; the pairs are mirrored, the centre petal stands alone.
CENTRE = [[0, 28.6], [0, 39.4], 6.4, pink, 0];
PETALS = [
  [[1.2, 28.2], [4.4, 35.3], 5.0, pinkDk, 0.5],
  [[2, 28], [8, 35.4], 6.3, pink, -0.4],
  [[3, 26.6], [9.8, 29], 5.0, pink, 0.2],
];
module crownPetal(p) {
  translate([0, p[4], 0]) {
    color(p[3]) petal(p[0], p[1], p[2]);
    color(sepal) translate([0, 0.9, 0]) petal(p[0], p[0] + (p[1] - p[0]) * 0.96, p[2] * 0.9);
  }
}
translate([0, -9.3, -0.4]) { crownPetal(CENTRE); mirror_x() for (p = PETALS) crownPetal(p); }
// the crown's dark centre seen from behind
color(leafC) translate([0, -8.1, 27.6]) scale([2.6, 1, 2.4]) sphere(1, $fn = 16);

// ---- Thorax: an upright pale segmented column, a neck up to the chin
TH = [[0, -5, 7.5], [0, -7, 13.5], [0, -9, 19.5]];
chain(TH, [2.6, 2.5, 2.0], skin);
color(belly) for (i = [0 : 3]) let(k = 0.12 + i * 0.22, p = TH[0] + (TH[2] - TH[0]) * k)
  translate(p + [0, -0.5, 0]) rotate([-18, 0, 0]) scale([2.35 - i * 0.12, 2.2 - i * 0.1, 0.9]) sphere(1, $fn = 18);
color(ring) for (i = [0 : 3]) let(k = 0.23 + i * 0.22, p = TH[0] + (TH[2] - TH[0]) * k)
  translate(p) rotate([-18, 0, 0]) scale([2.6 - i * 0.14, 2.45 - i * 0.12, 0.22]) sphere(1, $fn = 18);
limb([0, -9, 19.5], [0, -10.6, 21.8], 1.7, 1.4, skin);
// wing base on the back of the thorax
ell([2.6, 3.2, 2.6], [0, -5, 17.5], skin);

// ---- Abdomen: dark, broad and flat under the leaves, running back along +Y
AB = [[[4, 4.5, 3.4], [0, 1.5, 9.5]], [[4.6, 5, 3.2], [0, 6.5, 8.6]], [[2.6, 2.8, 2.2], [0, 11, 9.6]]];
blob(AB, leafC);

// ---- Leaf wings (outlines traced off the front sheet): each leaf's drawn length runs back along +Y from its root on
// the thorax, rolled by `roll` (negative: its top leans in over the back) and fanned out by `fan` (degrees from +Y
// towards +X). Polish pass: fanned wide (about 55 deg) and nearly upright, a mantis's display, so the near leaf turns
// its broad face to the game's 3/4 camera as the drawing shows it, not a roof seen edge-on; the pair is mirrored
// about x = 0.
LEAFK = 1.05;
module leaf(pts, spots, rib, root, at, roll, fan, depth = 1.7) {
  translate(at) rotate([0, 0, -fan]) rotate([0, roll, 0]) scale(LEAFK) rotate([0, 0, 90]) translate([-root[0], 0, -root[1]]) {
    slab(pts, depth, leafC, inset = 2.2);
    color(spotC) for (s = spots) intersection() {
      slab(pts, depth + 0.35, leafC, inset = 2.2, grow = 0.3);
      rotate([90, 0, 0]) linear_extrude(height = 10, center = true) polygon(s);
    }
    color(ribC) intersection() {
      slab(pts, depth + 0.4, leafC, inset = 2.2, grow = 0.3);
      rotate([90, 0, 0]) linear_extrude(height = 10, center = true) polygon(rib);
    }
  }
}
LEAF1 = [[0.3, 21.8], [2.5, 23.8], [5, 24.8], [8, 25.1], [11, 24.4], [13.8, 22.9], [16.8, 20.3], [13.5, 18.8],
         [10, 18.4], [6.5, 18.8], [3.5, 19.8]];
LEAF2 = [[1.5, 18.6], [4.5, 19.8], [8, 20.1], [11.5, 19.9], [14.5, 19], [17, 17], [18.6, 13.6], [16, 12], [12.5, 11.2],
         [9, 11.5], [5.5, 12.8], [3, 15]];
LEAF3 = [[1, 18], [3.5, 17.4], [6, 15.5], [8.5, 12], [10, 9.2], [7, 9.8], [4.5, 11.5], [2.5, 14]];
mirror_x() {
  leaf(LEAF3, [[[5, 14.5], [6.5, 13.8], [6, 12.4], [4.6, 13]]],
       [[1.3, 17.7], [5.5, 14.2], [9.6, 9.6], [9.3, 9.4], [5.2, 13.8], [1.1, 17.4]], [1.2, 17.5], [2.6, -2.6, 16.4], -30, 68, 1.5);
  leaf(LEAF2, [[[7, 18.7], [9.5, 19.2], [10.5, 17.7], [8.5, 16.4], [6.8, 17.2]],
               [[12, 17.7], [14.5, 17.7], [15, 16], [13, 15.2], [11.5, 16.2]],
               [[9.5, 14.6], [12, 14.9], [12.5, 13.1], [10, 12.4]],
               [[15, 14.6], [17, 14.9], [17.2, 13.3], [15.5, 12.9]],
               [[4.5, 16.5], [6, 16.3], [5.8, 14.8], [4.4, 15.4]]],
       [[2, 17.3], [10, 16.1], [18.2, 13.8], [18.2, 13.4], [10, 15.7], [2, 16.9]], [2, 17.2], [2.4, -3.4, 18], -20, 58);
  leaf(LEAF1, [[[6, 24], [8, 24.4], [9.5, 23.2], [8.5, 21.8], [6.5, 22.2]],
               [[11, 23], [13, 22.5], [13.5, 21], [11.5, 20.7], [10.5, 21.7]],
               [[3.5, 21.7], [5, 22.7], [6, 21.2], [4.5, 20.2]],
               [[14.2, 21], [15.6, 20.6], [14.6, 19.6], [13.6, 20]]],
       [[0.8, 22], [8, 21.9], [16.4, 20.4], [16.4, 20.1], [8, 21.4], [0.8, 21.6]], [0.8, 21.7], [1.9, -4.2, 20.2], -12, 48);
}

// ---- Raptorial arms, mirrored: shoulder on the thorax, the femur down and out to the elbow, up to the knee, the
// broad serrated blade (tibia) hanging from the knee, as the drawing's far arm.
S = [2.3, -8.3, 18.3];  E = [5.8, -10.2, 14.2];  KN = [7.8, -11.6, 22.2];
// the far blade off the sheet, in the knee's frame (x outwards, z from the knee)
FAR_BLADE = [[-13.8, 23.4], [-12.4, 22.6], [-12.6, 20], [-13.8, 17.2], [-14.3, 15.6], [-14.0, 14.6], [-15.1, 13.8],
             [-15.3, 12.0], [-16.0, 11.2], [-16.4, 9.0], [-17.6, 6.6], [-18.5, 9.5], [-18.5, 13.5], [-17.2, 18],
             [-15.3, 21.5]];
// Polish pass: the drawing's arms are broad flat blades, not poles. The femur is a flattened blade (wide across, thin
// front to back) and the tibia blade is widened BLADEW times outwards from its inner edge and swells to a 2-unit
// pillow, with the dark midrib down its face.
BLADEW = 1.45;
BLADE = [for (p = FAR_BLADE) [-(p[0] + 13.2) * BLADEW, p[1] - 22.4]];
RIDGE = [for (p = [[-13.6, 22.6], [-13.2, 22.2], [-17.6, 8], [-17.9, 8.4]]) [-(p[0] + 13.2) * BLADEW, p[1] - 22.4]];
BLADE_YAW = -15;
module flatLimb(p1, p2, w1, w2, t) {
  // a capsule flattened across the arm's plane: w = half-width sideways, t = half-thickness front to back
  color(skin) hull() {
    translate(p1) scale([w1, t, w1]) sphere(1, $fn = 18);
    translate(p2) scale([w2, t, w2]) sphere(1, $fn = 18);
  }
}
mirror_x() {
  flatLimb(S, E, 1.6, 2.0, 1.15);
  flatLimb(E, KN, 2.1, 1.6, 1.2);
  translate(KN) rotate([0, 0, BLADE_YAW]) {
    slab(BLADE, 2.0, skin, inset = 0.7);
    translate([0, -0.95, 0]) plate(RIDGE, 0.15, 0.1, skinDk, 0.15);
  }
}

// ---- Four legs: thick thighs up and out, shins down to small pointed feet
mirror_x() {
  limb([2, -3, 9.5], [9, -5, 11.5], 1.6, 1.35, skin);
  limb([9, -5, 11.5], [14.1, -3.5, 0.6], 1.35, 0.55, skin);
  ell([0.7, 1.4, 0.42], [14.4, -4.3, 0.42], skinDk);
  limb([2.5, 2.5, 9], [10, 5, 10.5], 1.5, 1.25, skin);
  limb([10, 5, 10.5], [11, 9, 0.6], 1.25, 0.55, skin);
  ell([0.7, 1.4, 0.42], [11.2, 8.2, 0.42], skinDk);
}
