// Kygra: a hunched blue penguin-knight (sheet: 36 x 40, feet on z = 0).
// Game stance (2026-12-09): the art's head is turned to the viewer's left and its blades are drawn one up, one down;
// the model faces -Y with the helm looking straight ahead (both eyes), the crown of plumes and the swept crest wedge
// running back along +Y, both flipper blades half spread and mirrored, the legs under the body.
// Checklist (front sheet, x = sheet x):
//   FACE: a big helm head, a gold trident over the face: a beak point at the bottom (z 18.4), a U round the chin,
//     three prongs up the face (the sides to z 29.8, the centre to z 31.8). Light blue face plates between the
//     prongs. Small white eyes with a dark lid, low on the face just outside the side prongs' feet.
//   The head's back sweeps up and back into a wedge (the art's (9, 30.5)).
//   Crown: five flat plumes standing up on the head top, forked tips: a tall front pair (z 39.4), a short centre one
//     (z 35) and a back pair on the wedge (z 38.3). Lighter blue.
//   Torso hidden behind the blades in the art: a grey bib (z 12..19.9) with white feathers.
//   Blades (the arms are flipper swords): navy with a light rim on the outer edge and a pale patch on the lower rim,
//     the art's spread one (out to (18.3, 24.9)) mirrored on both sides, drooping a little and swept back.
//   Legs: thin bird legs in a wide stance, dark feet, white talons.
//   Back art: the blades spread wide like wings, light blue streaks over the shoulders.
include <lib.scad>

blue = [0.23, 0.39, 0.71];
blueDk = [0.17, 0.33, 0.58];
faceB = [0.3, 0.52, 0.85, NOGLOW];
plumeB = [0.28, 0.47, 0.8, NOGLOW];
navy2 = [0.07, 0.22, 0.44];
rim = [0.3, 0.52, 0.85, NOGLOW];
pale = [0.61, 0.81, 0.99, NOGLOW];
gold = [0.95, 0.83, 0.45, NOGLOW];
grey = [0.7, 0.68, 0.63];
white = [0.96, 0.96, 0.94];
footDk = [0.2, 0.24, 0.44];
ink = [0.06, 0.06, 0.07];

// An outline given for x >= 0 from the bottom centre to the top centre, closed by its mirror.
function sym(R) = concat(R, [for (i = [len(R) - 2 : -1 : 1]) [-R[i][0], R[i][1]]]);
// The prism of a front-view [x, z] outline along Y (straight front, not the sheet's picture plane).
module fprism(pts) { rotate([90, 0, 0]) linear_extrude(height = 80, center = true) polygon(pts); }
// Everything in front of y (for markings on the front of a part only).
module frontOf(y) { translate([-40, y - 40, -10]) cube([80, 40, 70]); }
// Flat blade: a rim-coloured pillow of the outline with a thicker core panel inset by `ins`.
module bladeSlab(pts, c, core, ins = 1.1) {
  slab(pts, 1.5, c, inset = 0.6);
  color(core) rotate([90, 0, 0]) linear_extrude(height = 1.95, center = true) offset(r = -ins) polygon(pts);
}
function shift(pts, d) = [for (p = pts) p - d];

// ---- Head: the face shield (front), the skull and the crest wedge swept back.
// The whole helm is widened about the neck (HP, HK): the art's head is as wide as the hunched body and more.
HP = [0, -2.6, 22];
HK = [1.45, 1.25, 1.1];
function HT(p) = [for (i = [0 : 2]) HP[i] + HK[i] * (p[i] - HP[i])];
module headScale() translate(HP) scale(HK) translate(-HP) children();
FACE = [0, -3.6, 25.2];
// The face (x across, -y forward): a shield, broad at the brow, narrowing to the beak.
FACE_ELLS = [[[3.6, 2.6, 2.2], [0, 0.4, 4.4]], [[5.0, 3, 2.6], [0, 0, 2.0]], [[4.8, 3, 2.6], [0, -0.2, -0.6]],
             [[4.0, 2.6, 2], [0, -0.8, -3.4]], [[1.4, 1.6, 1.2], [0, -1.6, -5.4]]];
SKULL = [[0, 0.4, 26.5], [4.8, 4.4, 4.6]];
CREST = [[[0, 4, 28.4], [2.8, 3.4, 2.6]], [[0, 8.2, 29.6], [1.4, 2.4, 1.4]]];
module face(g = 0) {
  color(blue) translate(FACE) hull() for (e = FACE_ELLS) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 28);
}
module skull(g = 0) {
  color(blue) hull() {
    translate(SKULL[0]) scale(SKULL[1] + [g, g, g]) sphere(1, $fn = 32);
    for (c = CREST) translate(c[0]) scale(c[1] + [g, g, g]) sphere(1, $fn = 20);
  }
}
headScale() { face(); skull(); }
// Gold trident laid on the front of the face: beak point, the U round the chin, three prongs.
TRIDENT = sym([[0, 18.3], [1.6, 19.0], [2.8, 20.0], [3.6, 21.3], [4.1, 22.6], [4.3, 23.8], [4.3, 28.4], [3.7, 30],
               [3.0, 28.4], [3.0, 23.8], [2.6, 22.4], [1.8, 21.5], [0.85, 21.7], [0.8, 24.5], [0.85, 27.6], [0.5, 30.4], [0, 31.8]]);
headScale() color(gold) intersection() {
  union() { face(0.35); skull(0.35); }
  fprism(TRIDENT);
  frontOf(FACE[1] + 0.4);
}
// Light blue face plates between the prongs.
headScale() color(faceB) intersection() {
  union() { face(0.2); skull(0.2); }
  mirror_x() fprism([[0.95, 22.1], [1.8, 21.6], [2.5, 22.4], [2.9, 23.8], [2.9, 28.3], [2.5, 29.4], [1.3, 28.4], [0.95, 27.6], [0.9, 24.5]]);
  frontOf(FACE[1] + 0.4);
}
// The beak point under the trident's U.
headScale() color(gold) translate(FACE) hull() {
  translate([0, -2.5, -4.4]) scale([1.1, 0.9, 0.8]) sphere(1, $fn = 14);
  translate([0, -2.1, -6.8]) sphere(0.35, $fn = 8);
}
// Eyes: small, white, glaring from under a dark brow, low on the face plates by the side prongs' feet (the art's
// near eye sits at its prong's foot; facing forward both show).
FACE_EYE = [1.9, -2.75, -1.9];
// The eyes sit where the widened face puts them, a little bigger, unscaled themselves.
mirror_x()
  translate(HT(FACE + FACE_EYE)) rotate([-10, 0, 0])
    eye([0, 0, 0], 1.1, iris = white, pupil = ink, slit = 0.8, sclera = white, yaw = 14, lid = 0.4, lid_tilt = 26, lid_c = blueDk,
        squint = 0.12, shine = true);

// ---- Crown: five flat plumes with forked tips, fanned over the head and back along the crest.
module plume(h, w, fork = true) {
  if (fork) {
    // the shaft, then two tines with a V notch between them (slab() is convex, so each piece is its own)
    slab([[-w / 2, 0], [w / 2, 0], [w / 2 + 0.1, h - 2.2], [-w / 2 - 0.1, h - 2.2]], 1.7, plumeB, inset = 0.7);
    slab([[-w / 2 - 0.1, h - 2.8], [-0.4, h - 2.8], [-0.8, h], [-w / 2 + 0.1, h]], 1.5, plumeB, inset = 0.5);
    slab([[0.4, h - 2.8], [w / 2 + 0.1, h - 2.8], [w / 2 - 0.1, h], [0.8, h]], 1.5, plumeB, inset = 0.5);
  } else slab([[-w / 2, 0], [w / 2, 0], [w * 0.3, h - 1.2], [0, h], [-w * 0.3, h - 1.2]], 1.7, plumeB, inset = 0.7);
}
// [x, y, z0, z1, width, tilt out, turn out]
PLUME_FRONT = [2.1, -0.6, 28, 39.4, 3.0, 7, 12];
PLUME_BACK = [3.4, 3.6, 28, 38.3, 3.2, 16, 28];
// (their feet moved with the widened helm, the plumes themselves a little wider, not taller)
module plumeAt(p) { translate(HT([p[0], p[1], p[2]])) rotate([0, p[5], p[6]]) plume(p[3] - p[2], p[4] * 1.1); }
mirror_x() { plumeAt(PLUME_FRONT); plumeAt(PLUME_BACK); }
translate(HT([0, 1.6, 29])) plume(6, 2.5, false);

// ---- Torso: hunched; a grey bib with white feathers on the chest.
TORSO = [[[4, 3.6, 4.4], [0, 0.6, 16.2]], [[3.6, 3.2, 2.8], [0, -0.6, 19.4]]];
blob(TORSO, blue);
CHEST = sym([[0, 12], [0.9, 12], [1.8, 13.4], [3.0, 17.4], [2.6, 19.9], [0, 19.9]]);
color(grey) intersection() {
  blob([for (e = TORSO) [e[0] + [0.3, 0.3, 0.3], e[1]]], grey);
  fprism(CHEST);
  frontOf(-1);
}
color(white) intersection() {
  blob([for (e = TORSO) [e[0] + [0.45, 0.45, 0.45], e[1]]], white);
  mirror_x() fprism([[0.6, 16.6], [2.4, 16.8], [2.1, 15.0], [0.9, 14.6]]);
  frontOf(-1);
}
// Neck under the helm.
limb([0, -0.6, 20], [0, -2.6, 23], 2.4, 2.2, blue);
// Light blue feather streaks hanging over the upper back (the back art).
for (i = [-1 : 2]) petal([1, 0.35, 3], [(i - 0.5) * 2.3, 3.8 - abs(i - 0.5) * 0.3, 18.6], [14, i * 6 - 3, 0], faceB);

// ---- Arms: short shoulders into the flipper blades, mirrored.
SH = [3.6, 0.4, 20.2];
ROOT = [4.4, 0.6, 18.8];
DROOP = 20;   // the blade's tip below the shoulder line
SWEEP = 18;   // the blade's tip swept back
// The art's spread blade (viewer's right), outline relative to its root at sheet (3, 19).
BLADE = shift([[2.4, 19.8], [4.6, 21.6], [6.4, 22.2], [7.6, 23.8], [10, 23.4], [12, 24], [15, 24.4], [18.3, 24.9], [18.3, 22.4],
               [16.2, 19.6], [14, 16.4], [13.2, 13.2], [10.6, 12.5], [8.6, 13.1], [5, 13.1], [3.3, 15.8]], [3, 19]);
BLADE_RIM = shift([[18.7, 25.2], [18.7, 22.3], [16.5, 19.4], [14.4, 16.3], [13.6, 12.9], [12.3, 13.4], [12.8, 16.4], [15, 19.8],
                   [17, 23.2], [17.1, 25]], [3, 19]);
BLADE_PALE = shift([[10.6, 12.5], [13.2, 13.2], [13.6, 16], [11.4, 16.4], [10, 14.4]], [3, 19]);
mirror_x() {
  ell([1.7, 1.7, 1.5], SH, blue);
  limb(SH, ROOT, 1.5, 1.4, blue);
  translate(ROOT) rotate([0, DROOP, SWEEP]) {
    bladeSlab(BLADE, blueDk, navy2);
    // the light cutting edge down its outer side
    color(rim) rotate([90, 0, 0]) linear_extrude(height = 1.75, center = true) polygon(BLADE_RIM);
    // the pale patch on its lower rim
    color(pale) rotate([90, 0, 0]) linear_extrude(height = 1.7, center = true) polygon(BLADE_PALE);
  }
}

// ---- Legs: thighs, long shins, dark feet and white talons, mirrored.
HIP = [2.4, 0.6, 14.4];  KNEE = [3.4, -2.4, 10.8];  ANK = [3.9, 0.8, 5.6];  FOOT = [4.1, -0.4, 1.0];
// toe from the foot to a point: dark at the root, a white talon on the end
module toe(f, tip, r) {
  m = f + (tip - f) * 0.3;
  limb(f, m, r, r * 0.9, footDk);
  spike(m, tip - m, r * 0.95, 0.12, white);
}
TOES = [[[5.6, -3.8, 0.3], 0.8], [[2.8, -3.6, 0.3], 0.75], [[4.4, 2.6, 0.4], 0.5]];
mirror_x() {
  chain([HIP, KNEE, ANK, FOOT], [2.1, 1.4, 0.95, 0.9], blue);
  ell([1.3, 1.3, 1], FOOT, footDk);
  for (t = TOES) toe(FOOT, t[0], t[1]);
}
