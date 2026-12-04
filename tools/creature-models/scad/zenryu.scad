// Zenryu: a white-furred dragon martial artist in a wide fighting stance, baggy blue gi trousers, an orange sash and
// orange wraps, a bare muscled chest, a huge shaggy white mane flowing up off the crown and down its left side and
// back, a pair of golden antlers, two red glaring eyes, a thick white tail ending in a fluffy plume, four cyan wind
// rings spiralling round it.
//
// Checklist (front sheet units, art 40 tall; P(sx, z, d) places a sheet point d units behind the picture plane):
// - legs: very wide stance. Viewer-left (creature's right) foot x -16..-7 z 1.5..6, viewer-right foot x 2.5..9.5
//   z 0..5; white fur feet, three big white claws each, dark blue between. Baggy blue trousers, the viewer-left thigh
//   bulging to x -12.5 at z 13, crotch x -3 z 11; orange ankle wraps x -12..-7 z 5..7 and x 1.5..7.5 z 4..8.
// - sash: orange band z 17.5..20 from x -8 to 0.5, knot at x -5 z 18, two ends hanging to z 11.6.
// - torso: bare white chest, pecs x -5..5 z 22..29, abs z 19.5..23, squarer to the viewer than the hips.
// - arms: creature's right arm a raised guard: elbow x -13.5 z 23, orange-wrapped forearm rising to a white fist with
//   knuckle lines at x -12.5..-8 z 27..31 under the chin. Creature's left forearm (orange, a wedge narrowing to the
//   viewer's right, x -9..-3.5 z 20.5..26.5) lies across the lower chest, its hand under the fist (fist and palm).
// - head: a broad lion-dragon face turned a little to its right, centred x -5 z 32, a short wide muzzle pointing
//   down-left with a mouth line at z 30.2; two red eyes under heavy black brows sloping to the nose, the near one at
//   x -3.6 z 32.6, the far one (small in the art) at x -7 z 32.6. Antlers: a thin far one x -7..-6 z 34..39.5, a larger
//   branching near one from x -4 z 34 to x 1.5 z 38.5, gold with dark brown.
// - cheek ruff: locks left of the face to x -10 (z 28..34).
// - mane: white with blue shading, broad pointed locks flowing up and back off the crown (tips to z 40), down the
//   viewer-right side over the shoulder to z 22 (x 5..10), cheek locks left of the face (x -9.5, z 31..35).
// - tail: thick white, pale blue underside, from behind the hips along z 6..13 to x 15, rising at x 12..16 to z 19,
//   a fluffy plume: a brush arcing over to the right with strands hanging off it (x 10..19, z 16..25).
// - wind: four cyan rings at z 29.4, 21.2, 14.8, 9, radius 14..17, each three separate thin strokes (a teal rim, a
//   glowing cyan core, a short cyan inner one) with gaps between, open at the front-left so the fist, face and the
//   left leg stay clear.
// - back: the mane covers the head and the upper back down to the sash (z 18) as a fan of long locks spreading up,
//   out to the creature's left and down; the tail
//   root and the sash band show under it.
include <lib.scad>

// colours (the sheet's)
fur = [0.94, 0.97, 0.98];
furShade = [0.54, 0.67, 0.78];
furPale = [0.68, 0.77, 0.81];
furDeep = [0.37, 0.56, 0.72];
gi = [0.28, 0.45, 0.72];
giDark = [0.12, 0.30, 0.55];
navy = [0.05, 0.20, 0.40];
ink = [0.03, 0.11, 0.28];
orange = [0.89, 0.47, 0.14, NOGLOW];
orangeDk = [0.62, 0.26, 0.08];
gold = [0.97, 0.84, 0.32, NOGLOW];
bronze = [0.45, 0.26, 0.10];
cyan = [0.33, 0.94, 0.95, GLOW];
cyanN = [0.33, 0.94, 0.95, NOGLOW];
teal = [0.10, 0.70, 0.73, NOGLOW];
tealDk = [0.03, 0.49, 0.55];
eyeRed = [0.95, 0.12, 0.1, GLOW];
furLt = [0.76, 0.88, 0.94];
maneMass = [0.66, 0.78, 0.88];
brow = [0.03, 0.04, 0.15];

// a front-sheet point (sx, z) d units behind the picture plane, in the scad frame (depth lifts it 0.17 per unit)
function P(s, z, d = 0) = [s * cos(VIEW) - d * sin(VIEW), s * sin(VIEW) + d * cos(VIEW), z - 0.17 * d];
// the view axis (into the sheet): locks lying in the picture plane are flattened along it
V = [-sin(VIEW), cos(VIEW), 0];

// lighter primitives than lib.scad's (fewer facets: the model has many parts)
module e(r, p = [0, 0, 0], c, fn = 13) { color(c) translate(p) scale(r) sphere(1, $fn = fn); }
module lb(p1, p2, r1, r2 = undef, c, fn = 10) {
  color(c) hull() { translate(p1) sphere(r1, $fn = fn); translate(p2) sphere(r2 == undef ? r1 : r2, $fn = fn); }
}
module ch(pts, rs, c, fn = 16) { for (i = [0 : len(pts) - 2]) lb(pts[i], pts[i + 1], rs[i], rs[i + 1], c, fn); }
module bl(parts, c, fn = 18) { color(c) hull() for (q = parts) translate(q[1]) scale(q[0]) sphere(1, $fn = fn); }

// A flat pointed lock from a to b, w wide, t thick, flattened along n; widest a third of the way out.
module lock(a, b, w, t, n, c, k = 0.35) {
  m = a + (b - a) * k;
  color(c) hull() {
    translate(a) rotate(_dir_rot(n)) scale([w * 0.75, w * 0.75, t]) sphere(1, $fn = 9);
    translate(m) rotate(_dir_rot(n)) scale([w, w, t]) sphere(1, $fn = 9);
    translate(b) sphere(0.12, $fn = 6);
  }
}

// ---------------------------------------------------------------- legs and feet
// a clawed foot at the origin pointing -Y: dark blue top, three white toes with big claws, white heel
module foot(s = 1) {
  scale(s) {
    e([2.4, 2.6, 1.6], [0, 0.6, 2.0], fur);
    e([2.0, 2.2, 0.9], [0, -0.6, 0.9], navy);          // dark between the toes
    for (o = [-1.5, 0, 1.5]) {
      lb([o, -0.2, 1.6], [o * 1.25, -2.4, 1.15], 0.95, 0.8, fur);
      spike([o * 1.28, -2.7, 1.05], [o * 0.12, -1.25, -0.8], 0.78, 0.1, fur);
    }
  }
}
// viewer-left leg (the creature's right): thigh, baggy knee bulge, shin, wrap, foot turned out to the left
color(gi) hull() { e([3.8, 3.8, 3.6], P(-4, 15.6, 0.2), gi); e([3.7, 3.4, 3.6], P(-9.6, 12.8, -1), gi); }
color(gi) hull() { e([3.7, 3.4, 3.6], P(-9.6, 12.8, -1), gi); e([3.2, 3.0, 2.2], P(-8.9, 8.4, -1.2), gi); }
for (i = [0 : 2]) color(giDark) translate(P(-7.6 - i * 1.6, 14.4 - i * 1.2, -4.4)) rotate([0, 35 - i * 18, 30]) scale([1.9, 0.3, 0.28]) sphere(1, $fn = 8);
color(orange) translate(P(-9.5, 6.2, -1.2)) rotate([0, 4, 0]) cylinder(h = 2.1, r = 2.65, center = true, $fn = 22);
color(orangeDk) translate(P(-9.5, 6.2, -1.2)) cylinder(h = 0.5, r = 2.8, center = true, $fn = 22);
translate([P(-9.0, 0, -0.4)[0], P(-9.0, 0, -0.4)[1], 0]) rotate([0, 0, -55]) foot(1.2);

// viewer-right leg (the creature's left): straighter, its wrap tilted, the foot pointing at the viewer
color(gi) hull() { e([3.9, 3.8, 3.8], P(1.8, 14.6, 0.5), gi); e([4.1, 3.6, 3.4], P(2.6, 10.6, 0.3), gi); }
color(gi) hull() { e([4.1, 3.6, 3.4], P(2.6, 10.6, 0.3), gi); e([3.5, 3.1, 2.3], P(3.8, 7.4, 0.4), gi); }
for (i = [0 : 1]) color(giDark) translate(P(1.2 + i * 2.2, 9.4 + i * 0.6, -3.4)) rotate([0, -40 + i * 20, 30]) scale([1.8, 0.3, 0.28]) sphere(1, $fn = 8);
color(orange) translate(P(4.6, 5.9, 0.4)) rotate([8, -14, 0]) cylinder(h = 2.4, r = 2.7, center = true, $fn = 22);
color(orangeDk) translate(P(4.6, 5.9, 0.4)) rotate([8, -14, 0]) cylinder(h = 0.5, r = 2.85, center = true, $fn = 22);
translate([P(5.6, 0, 0.2)[0], P(5.6, 0, 0.2)[1], 0]) rotate([0, 0, 12]) foot(1.3);

// ---------------------------------------------------------------- waist, sash
bl([[[5.2, 4.4, 2.4], P(-1.4, 16.6, 0.5)], [[4.6, 4.0, 1.6], P(-1.4, 18.4, 0.5)]], gi);
color(orange) translate(P(-1.6, 18.9, 0.5)) rotate([0, -6, 15]) scale([5.7, 4.75, 1]) cylinder(h = 2.4, r = 1, center = true, $fn = 32);
// the knot at the front-right of the waist and its two hanging ends
e([1.35, 0.9, 1.15], P(-5.1, 18.5, -4.2), orange);
lock(P(-5.2, 17.8, -4.3), P(-7.3, 11.7, -4.1), 1.15, 0.35, V, orange, 0.5);
lock(P(-4.6, 17.8, -4.4), P(-3.0, 12.0, -4.5), 1.0, 0.35, V, orangeDk, 0.5);

// ---------------------------------------------------------------- torso: bare muscled chest, squarer to the viewer
T = P(0, 23, 0.5);
translate(T) rotate([0, 0, 15]) {
  bl([[[6.8, 4.3, 4.2], [0, 0, 2.4]], [[5.0, 3.7, 3.4], [0, 0, -3.0]]], fur);
  // pecs, and the shadow under each
  mirror_x() {
    e([3.0, 1.4, 2.2], [2.75, -3.25, 2.7], fur);
    e([2.6, 0.6, 0.4], [2.6, -3.15, 0.75], furShade);
  }
  // abs: three rows of pads either side of a shaded groove
  for (z = [-3.7, -2.3, -0.9]) mirror_x() e([1.2, 0.55, 0.72], [1.15, -3.2, z], fur);
  lb([0, -3.3, -4.2], [0, -3.4, 0.4], 0.2, 0.2, furShade);
  // obliques shading the flanks
  mirror_x() e([1.3, 2.2, 2.6], [4.2, -1.5, -2.3], fur);
}

// ---------------------------------------------------------------- arms
SR = P(-5.8, 26.6, 1);      // right shoulder (viewer left)
ER = P(-12.6, 23.4, -1.5);  // right elbow
WR = P(-10.6, 27.2, -4);    // right wrist
FR = P(-10.3, 29.1, -4.8);  // right fist
SL = P(4.4, 25.4, 2.2);     // left shoulder (under the mane)
EL = P(-3.2, 24.7, -4.4);   // left elbow, against the chest
WL = P(-8.2, 23.8, -5.4);   // left wrist, under the fist
// an orange wrap from p to q (radii r1, r2) with two darker bands
module wrap(p, q, r1, r2) {
  lb(p, q, r1, r2, orange);
  for (t = [0.32, 0.7]) lb(p + (q - p) * (t - 0.05), p + (q - p) * (t + 0.05), r1 + (r2 - r1) * t + 0.14, r1 + (r2 - r1) * t + 0.14, orangeDk);
}
e([2.6, 2.6, 2.7], SR, fur);
lb(SR, ER, 2.3, 2.1, fur);
wrap(ER, WR, 2.35, 2.15);
// the fist: a white ball, four curled fingers facing the viewer and dark knuckle lines between them
e([2.1, 2.0, 2.2], FR, fur);
for (i = [0 : 3]) let(dz = 1.25 - i * 0.85)
  lb(FR + P(-1.45, dz + 0.35, -1.25) - P(0, 0, 0), FR + P(0.95, dz - 0.3, -1.45) - P(0, 0, 0), 0.5, 0.45, fur);
for (i = [0 : 2]) let(dz = 0.83 - i * 0.85)
  lb(FR + P(-1.45, dz + 0.35, -1.0) - P(0, 0, 0), FR + P(0.95, dz - 0.3, -1.2) - P(0, 0, 0), 0.3, 0.27, ink);
// left arm folded across the chest: upper arm mostly inside the torso, the wrapped forearm a wedge
e([2.0, 2.0, 2.2], SL, fur);
lb(SL, EL, 2.1, 1.6, fur);
wrap(EL, WL, 1.3, 2.2);
e([1.7, 1.3, 2.3], WL + [0, 0, -0.3], orange);

// ---------------------------------------------------------------- head, turned a little to its right
// a broad lion-dragon face: both red eyes glaring under heavy dark brows (the far one small in the art), a short wide
// muzzle pointing down-left with a dark nose and a mouth line, fur cheeks
HC = P(-3.7, 32.0, -1.2);
HR = -14;
e([2.5, 2.4, 2.6], P(-2.6, 29.4, -0.3), fur);   // neck
translate(HC) rotate([0, 0, HR]) {
  e([2.9, 2.7, 2.6], [0, 0.3, 0.4], fur, 18);                       // skull
  mirror_x() e([1.3, 1.4, 1.35], [2.0, -1.3, -1.2], fur, 12);       // cheeks
  color(fur) hull() mirror_x() translate([1.8, -2.0, 1.3]) scale([1.0, 0.7, 0.55]) sphere(1, $fn = 10);   // brow ridge
  color(fur) hull() {                                                // the muzzle
    translate([0, -1.8, -0.9]) scale([2.0, 1.6, 1.5]) sphere(1, $fn = 14);
    translate([0, -3.9, -1.2]) scale([1.15, 0.9, 0.95]) sphere(1, $fn = 12);
  }
  e([1.6, 2.0, 0.8], [0, -2.4, -2.3], furPale, 12);                 // chin
  mirror_x() lb([1.5, -1.85, -1.85], [0.45, -4.2, -1.75], 0.14, 0.12, ink, 6);   // mouth line
  // the eyes: red, a small highlight, hooded by a dark lid sloping down to the nose; a heavy dark brow over each
  mirror_x() {
    eye([1.85, -2.4, 0.42], 0.7, iris = eyeRed, pupil = eyeRed, sclera = eyeRed, yaw = 22, flat = 0.45,
        lid = 0.36, lid_tilt = 30, lid_c = brow, squint = 0.14, shine = false);
    color(brow) hull() {
      translate([2.8, -1.85, 1.35]) scale([0.45, 0.4, 0.26]) sphere(1, $fn = 8);
      translate([0.8, -2.8, 1.0]) scale([0.42, 0.35, 0.24]) sphere(1, $fn = 8);
    }
  }
}

// golden antlers on the crown: a thin far one standing up, a bigger branching near one swept back over the forehead
ch([P(-6.0, 33.8, -0.6), P(-7.0, 36.4, -0.4), P(-6.8, 39.4, -0.2)], [0.6, 0.45, 0.15], bronze);
lb(P(-7.0, 36.2, -0.9), P(-6.9, 38.6, -0.6), 0.5, 0.35, gold);
lb(P(-6.8, 35.4, -1.0), P(-8.0, 36.0, -0.9), 0.3, 0.12, gold);
ch([P(-3.8, 34.0, -1.8), P(-1.8, 35.6, -1.0), P(0.0, 37.0, -0.2), P(1.4, 38.7, 0.4)], [0.75, 0.65, 0.5, 0.18], bronze);
lb(P(-3.2, 34.6, -2.2), P(0.0, 37.1, -0.7), 0.6, 0.5, gold);
lb(P(-2.2, 35.4, -1.6), P(-2.9, 37.6, -1.3), 0.4, 0.12, gold);
lb(P(-0.2, 37.0, -0.6), P(-0.4, 39.4, -0.3), 0.36, 0.1, gold);
lb(P(0.2, 37.2, -0.4), P(2.6, 37.6, 0.2), 0.3, 0.1, gold);

// ---------------------------------------------------------------- the mane
// its mass, cut to the drawn silhouette (the head sits in front of it): the blue-grey shade between the locks
MO = [[-9.8, 31.5], [-9.4, 34], [-8.6, 36], [-8.3, 38], [-7.4, 37.3], [-6.3, 39.6], [-5.2, 37.6], [-3.5, 40], [-2, 40],
      [-1.8, 38.6], [2, 39.6], [1.9, 37.6], [4.7, 38.2], [3.8, 36.2], [7, 35.7], [5.6, 33.2], [8, 32.3], [7.4, 30.6],
      [8.8, 29.2], [7.8, 27.7], [10, 26.5], [8.7, 25.6], [9, 23.6], [7.6, 23.9], [7.8, 22.4], [6.4, 21.5], [5, 23],
      [3.5, 22.8], [2.5, 26], [0, 28.5], [-3, 28], [-6, 28.5], [-8, 30]];
// the mass: a pillow about 6 deep behind the head (view depth 1..7), its outline the drawn one
color(maneMass) intersection() {
  pp(4) hull() {
    e([5.0, 3.0, 4.6], [-1.5, 0, 35.0], maneMass);
    e([5.4, 3.0, 4.8], [2.0, 0, 31.5], maneMass);
    e([3.2, 2.4, 3.4], [-6.6, 0, 34.0], maneMass);
  }
  prism(MO);
}
color(maneMass) intersection() {
  pp(3.6) hull() {
    e([3.6, 2.8, 5.4], [6.0, 0, 27.0], maneMass);
    e([3.0, 2.4, 3.8], [7.6, 0, 24.4], maneMass);
    e([4.0, 2.8, 4.0], [3.5, 0, 31.0], maneMass);
  }
  prism(MO);
}
// broad flat locks in the picture plane, flowing up and back off the crown and down the right side: each runs from
// part-way in from its tip towards an anchor behind the head ([tip sx, z, d], anchor 0 = the crown, 1 = the side)
AN = [[-0.8, 33.2], [3.6, 30.0]];
TIPS = [
  [-9.9, 31.4, -1.2, 0], [-9.5, 34.3, -0.6, 0], [-8.3, 38.0, 0, 0], [-6.3, 39.6, 0.4, 0], [-3.4, 40.0, 0.8, 0],
  [-0.6, 38.9, 1, 0], [2.0, 39.6, 1.4, 0], [4.7, 38.2, 1.8, 0], [7.0, 35.7, 1.8, 0], [8.0, 32.3, 1.6, 1],
  [8.8, 29.2, 1.2, 1], [10.0, 26.5, 0.6, 1], [9.0, 23.6, 0, 1], [7.8, 22.4, -0.8, 1], [5.6, 22.4, -1.8, 1],
];
for (i = [0 : len(TIPS) - 1]) let(t = TIPS[i], A = AN[t[3]], b = [A[0] + (t[0] - A[0]) * 0.3, A[1] + (t[1] - A[1]) * 0.3])
  lock(P(b[0], b[1], t[3] == 0 ? 0.6 : -1.6), P(t[0], t[1], t[3] == 0 ? max(t[2], 0) + 1.0 : t[2] - 0.4), 2.6, 0.55, V, i % 2 == 0 ? fur : furLt, 0.4);
// a shorter inner layer between them, sweeping a little clockwise, shaded the other way round
for (i = [0 : len(TIPS) - 2]) let(t = (TIPS[i] + TIPS[i + 1]) / 2, A = AN[TIPS[i + 1][3]],
    tip = [A[0] + (t[0] - A[0]) * 0.78, A[1] + (t[1] - A[1]) * 0.78], b = [A[0] + (t[0] - A[0]) * 0.22, A[1] + (t[1] - A[1]) * 0.22])
  lock(P(b[0], b[1], -0.6), P(tip[0], tip[1], -0.1), 1.9, 0.45, V, i % 2 == 0 ? furShade : fur, 0.4);
// forehead and cheek tufts framing the face
// (the ruff on the far side of the face, its locks pointing left, and a forehead lock between the antlers)
lock(P(-6.0, 32.8, 0.6), P(-9.9, 33.8, 0.4), 1.2, 0.45, V, fur);
lock(P(-6.2, 31.2, 0.4), P(-9.8, 30.9, 0.2), 1.2, 0.45, V, furLt);
lock(P(-5.8, 29.8, 0.2), P(-8.6, 28.4, -0.2), 1.0, 0.45, V, fur);
lock(P(-4.6, 34.6, -0.6), P(-4.4, 39.2, -0.4), 1.2, 0.45, V, fur);
// the back of the head and down the back to the sash: a shaggy fan of long narrow locks spreading up, out and down
// from the back of the head (the back art: tips from the crown round the creature's left flank to the sash), over a
// shaded mass
color(maneMass) pp(6.2) hull() {
  e([4.6, 1.5, 4.6], [3.6, 0, 29.0], maneMass);
  e([4.2, 1.4, 3.0], [2.8, 0, 34.0], maneMass);
  e([4.4, 1.4, 3.0], [3.0, 0, 22.5], maneMass);
  e([2.6, 1.4, 3.2], [8.2, 0, 26.0], maneMass);
}
// the back of the crown: locks standing up and back over the head
for (i = [0 : 4]) let(x = -5.4 + i * 2.5)
  lock(P(x, 32.0, 7.0), P(x + 1.2, 39.6 - abs(x + 0.5) * 0.18, 7.6), 1.8, 0.45, V, i % 2 == 0 ? fur : furLt, 0.4);
FC = [3.0, 32.0];
FAN = [[-2.6, 25.5], [-1.4, 21.4], [1.2, 19.6], [3.8, 18.6], [6.2, 19.0], [8.4, 20.2], [10.2, 22.4], [11.4, 25.4],
       [11.8, 28.6], [11.0, 31.6], [9.4, 34.0], [7.4, 36.4], [4.8, 38.4], [1.8, 39.6], [-1.2, 38.8]];
for (i = [0 : len(FAN) - 1]) let(t = FAN[i], b = FC + (t - FC) * 0.18)
  lock(P(b[0], b[1], 6.6), P(t[0], t[1], 7.4), 2.7, 0.45, V, i % 3 == 1 ? furLt : fur, 0.38);
for (i = [0 : len(FAN) - 2]) let(t = (FAN[i] + FAN[i + 1]) / 2, tip = FC + (t - FC) * 0.72, b = FC + (t - FC) * 0.12)
  lock(P(b[0], b[1], 7.2), P(tip[0], tip[1], 7.9), 2.0, 0.4, V, i % 2 == 0 ? fur : furShade, 0.38);

// ---------------------------------------------------------------- tail
TP = [P(0, 13, 3.5), P(4, 9.8, 4.5), P(8.5, 9.2, 4.5), P(12.3, 10.2, 4), P(13.8, 13.3, 3.5), P(13.9, 16.6, 3.5), P(13.6, 19.3, 3.5)];
TR = [3.0, 3.3, 3.6, 3.5, 3.0, 2.4, 2.0];
ch(TP, TR, fur, 14);
// the pale blue scaled underside, laid on the tail along its lower edge
UNDER = [[2, 7.5], [6, 5.6], [10, 5.4], [13.4, 6.4], [15.8, 9], [16.2, 12.5], [15.4, 16.5], [13.8, 16], [14, 12.5], [12.6, 9.6],
         [9.5, 8.2], [6, 8.4], [3, 9.6]];
color(furPale) intersection() { ch(TP, TR + [for (r = TR) 0.15], furPale, 14); prism(UNDER); }
// the fluffy plume: a thick brush that arcs up off the tail tip, over to the right and hangs down, ragged strands
// drooping off its lower edge (flattened along the view, so it reads as drawn)
module fl(p, q, r1, r2, t, c) {
  color(c) hull() {
    translate(p) rotate(_dir_rot(V)) scale([r1, r1, t]) sphere(1, $fn = 10);
    translate(q) rotate(_dir_rot(V)) scale([r2, r2, t]) sphere(1, $fn = 10);
  }
}
PS = [[13.7, 19.6, 3.5], [13.0, 22.2, 3.4], [14.6, 23.5, 3.5], [16.6, 23.3, 3.6], [17.8, 21.6, 3.7], [17.9, 19.2, 3.8]];
PSR = [1.7, 2.1, 2.0, 1.9, 1.6, 1.1];
for (i = [0 : len(PS) - 2]) fl(P(PS[i][0], PS[i][1], PS[i][2]), P(PS[i + 1][0], PS[i + 1][1], PS[i + 1][2]), PSR[i], PSR[i + 1], 1.25, fur);
// [root sx, z, tip sx, z, width]: the strands off the brush
PL = [[17.8, 19.6, 17.2, 15.9, 1.3], [16.9, 21.2, 15.6, 17.2, 1.4], [15.4, 22.0, 14.3, 18.6, 1.3], [18.2, 21.0, 19.0, 17.6, 1.2],
      [12.6, 22.4, 10.3, 22.7, 1.4], [12.9, 21.2, 11.4, 18.9, 1.3], [14.2, 24.2, 13.2, 25.3, 1.0], [16.8, 24.0, 18.6, 24.3, 1.0],
      [16.3, 20.4, 16.4, 16.4, 1.2]];
for (i = [0 : len(PL) - 1]) let(t = PL[i])
  lock(P(t[0], t[1], 3.2), P(t[2], t[3], 3.4 - i * 0.05), t[4], 0.7, V, i % 2 == 0 ? fur : furLt, 0.3);

// ---------------------------------------------------------------- wind rings: thin glowing swirl strokes
// Each ring is three separate thin strokes (hoops) winding inwards and upwards like the drawn spiral: a teal outer
// rim, a bright cyan core (the only glowing stroke, which keeps the glow share near the sprite's) and a short cyan
// inner one, with clear gaps between them so the body shows through.
// stroke(R, a0, span, z): a hoop of radius R from angle a0 over span degrees (0 = +X, counter-clockwise) at height z.
module stroke(R, a0, span, z, w, h, c) {
  rotate([0, 0, a0]) translate([0, 0, z]) color(c) rotate_extrude(angle = span, $fn = 36) translate([R, 0]) scale([w, h]) circle(1, $fn = 4);
}
module vortex(R, a0, span) {
  stroke(R, a0, span, 0, 0.6, 0.42, teal);
  stroke(R - 1.9, a0 + 30, span - 105, 0.55, 0.55, 0.4, cyan);
  stroke(R - 3.6, a0 + 70, span - 150, 1.1, 0.5, 0.36, cyanN);
}
// [centre sheet x, z, radius, tilt, start angle, span]: open at the front-left (the fist, face and the left leg)
RINGS = [
  [-0.8, 29.4, 14.2, [3, -4, 0], 292, 293],
  [-2.4, 21.2, 16.4, [-3, 3, 0], 290, 300],
  [-1.4, 14.8, 17.4, [2, 4, 0], 300, 290],
  [-2.0, 9.0, 16.4, [-2, -3, 0], 305, 315],
];
for (r = RINGS) translate(P(r[0], r[1], 1) + [0, 0, 0.17]) rotate(r[3]) vortex(r[2], r[4], r[5]);
