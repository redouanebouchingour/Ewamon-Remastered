// Pyrothal: Serpyre grown legs. A blue bipedal dragon standing in a fighting crouch.
// Checklist (front sheet, x / z):
//   head   in profile facing the viewer's left, like Serpyre's: skull x -4..1 z 27..33, blunt snout to x -8.6 (z 26.3..29)
//   face   one small orange angry eye (x -4..-2.8, z 29.2..30.6) under a dark brow sloping to the snout, a nostril at
//          x -7 z 27.3, mouth open: a gold lower jaw x -6.7..-1 z 25.5..27.5, gold throat running into the belly
//   horn   tall gold blade on the forehead, serrated front edge, x -8.5..-3.2, tip at (-3.2, 40)
//   crest  blue flat blades off the back of the head: tips (2.8, 39.4), (4.3, 34.9), (3.6, 31.2), a navy one up at
//          (-2.3, 36.6) and a cheek frill to (2.8, 28.3)
//   body   tall torso, gold belly plate x -6..0 z 9..27 with segment lines
//   arms   the far arm raised, fist at x -13.5 z 21.5, three dark claws curled on top; the near arm down at the hip,
//          hand at x 4.5 z 12.5, dark claws spread down
//   legs   crouched: far leg stepped out, foot pointing left (toes x -14..-9 z 1.7..4.8); near foot pointing at the
//          viewer x 1..8.5 z 0..6; dark claws
//   tail   from the near hip down right and curling up to a tip at (16.6, 23), gold along its outer edge, dark rings
//   ice    pale blue crystal shards: a cluster on the near shoulder x 3..7.7 z 22.5..29, rows down the spine and tail
//          (the back), small ones on the elbows, knees and shins
include <lib.scad>

blue = [0.15, 0.33, 0.56];
blueDk = [0.1, 0.21, 0.41];
blueHi = [0.22, 0.42, 0.66];
gold = [1.0, 0.84, 0.32, NOGLOW];
goldDk = [0.74, 0.6, 0.2];
goldHi = [1.0, 0.9, 0.52, NOGLOW];
ice = [0.58, 0.88, 0.94];
iceDk = [0.41, 0.71, 0.84];
claw = [0.29, 0.26, 0.27];
ink = [0.03, 0.05, 0.12];
amber = [0.96, 0.62, 0.16, NOGLOW];

// An ice shard: a six-sided crystal from p along d, its base radius r, a paler face on one side.
module shard(p, d, r) {
  color(ice) hull() { translate(p) scale([r, r, r * 0.6]) sphere(1, $fn = 6); translate(p + d) sphere(0.08, $fn = 4); }
  color(iceDk) hull() { translate(p + [0.25, 0.25, 0] * r) scale([r, r, r] * 0.6) sphere(1, $fn = 6); translate(p + d * 0.75 + [0.2, 0.2, 0] * r) sphere(0.08, $fn = 4); }
}

// ---- Torso: lean and upright, the gold belly laid flush on its front and up the throat to the jaw (the sheet's
// outline), darker gold low on the belly.
TORSO = [[[5.0, 4.4, 5.6], [-0.5, 0.3, 15]], [[4.6, 4.0, 4.6], [-0.6, -0.2, 21]]];
NECK = [[[2.9, 2.9, 2.6], [-0.8, -0.4, 25.5]], [[2.3, 2.3, 2.2], [-1.0, -0.5, 27.5]]];
bellyPts = [[-2.2, 28.4], [-1.1, 28], [-0.5, 26.1], [-0.7, 23.6], [0.9, 21.9], [0.9, 20.3], [-0.5, 19.2], [-1.1, 17.5],
            [-1.1, 10.9], [0.3, 8.2], [-1.4, 9.2], [-3.7, 11.7], [-4.7, 14.6], [-5.1, 19.4], [-5.9, 20], [-5.9, 21.9],
            [-3.7, 25.1], [-4.5, 25.7], [-6.6, 25.7], [-5.9, 26.5], [-4.5, 26.5], [-4.3, 27.1], [-3.2, 26.9], [-2.4, 28.2]];
module torsoShell(g) {
  blob([for (e = TORSO) [e[0] + [g, g, g], e[1]]], blue);
  blob([for (e = NECK) [e[0] + [g, g, g], e[1]]], blue);
}
torsoShell(0);
color(gold) intersection() {
  torsoShell(0.25);
  prism(bellyPts);
  pp(0) translate([-50, -60, -1]) cube([100, 60.5, 60]);
}
color(goldDk) intersection() {
  torsoShell(0.3);
  prism(bellyPts);
  prism([[-6, 8], [2, 8], [2, 12.2], [-6, 12.8]]);
  pp(0) translate([-50, -60, -1]) cube([100, 60.5, 60]);
}

// ---- Head, in its own frame (skull at the origin, snout along -Y), turned to show its profile as drawn.
HEAD_P = [-1.15, -1, 30.2];
HEAD_RZ = -55;
SKULL = [[[2.8, 3.0, 3.0], [0, 0.3, 0.3]], [[2.1, 2.2, 2.0], [0, -3.3, -1.0]], [[1.5, 1.4, 1.0], [0, -5.9, -2.3]]];
JAW = [[[1.8, 2.2, 1.0], [0, -1.4, -3.7]], [[1.1, 1.4, 0.6], [0, -5.0, -3.6]]];
// Gold horn outline off the sheet (x, z), mapped into the head's (y, z) plane.
HORN_SHEET = [[-8.6, 28.6], [-8.5, 31.4], [-7.9, 32.4], [-7.4, 32.0], [-6.8, 33.6], [-5.8, 35.6], [-4.8, 37.6], [-3.4, 40.1],
              [-3.1, 39.9], [-3.2, 37.0], [-3.5, 35.1], [-3.3, 34.0], [-5.0, 31.0], [-7.0, 28.2]];
HORN = [for (q = HORN_SHEET) [q[0] + 1.5, q[1] - 30.2]];
// Crest blades: [base y, base z, tip y, tip z, root half-width, root half-thickness]: flat triangles, wide at the root.
CREST = [[-0.4, 2.0, 4.1, 9.1, 2.0, 0.75], [1.0, 1.0, 5.8, 4.7, 1.7, 0.7], [1.6, -0.2, 5.0, 0.9, 1.3, 0.6],
         [1.9, -1.8, 4.1, -2.2, 1.0, 0.5], [-1.6, 2.4, -0.5, 5.9, 1.1, 0.55]];
module blade(m, c) {
  r = [0, m[0], m[1]]; t = [0, m[2], m[3]];
  d = t - r; n = [0, -d[2], d[1]] / norm(d);
  color(c) hull() {
    for (k = [-1, 1]) translate(r + n * k * m[4] * 0.55) scale([m[5], m[4] * 0.5, m[4] * 0.5]) sphere(1, $fn = 10);
    translate(t) sphere(0.15, $fn = 6);
  }
}
translate(HEAD_P) rotate([0, 0, HEAD_RZ]) {
  blob(SKULL, blue);
  // gold lower jaw, the mouth open a little, dark inside
  blob(JAW, gold);
  ell([1.35, 2.8, 0.4], [0, -4.2, -3.0], ink);
  // a row of small fangs along the upper jaw
  mirror_x() for (k = [0 : 2]) spike([1.0 - k * 0.05, -6.3 + k * 1.3, -3.0], [0, 0, -0.6], 0.2, 0.04, [0.9, 0.93, 0.95]);
  mirror_x() ell([0.28, 0.35, 0.22], [0.9, -6.4, -1.5], ink);   // nostrils
  // eyes: small, orange, angry, in a dark socket under a brow that slopes down to the snout
  mirror_x() {
    color(ink) translate([2.2, -1.7, 0.0]) scale([0.5, 1.05, 0.9]) sphere(1, $fn = 14);
    translate([2.4, -1.7, 0.0]) rotate([0, 0, 90]) {
      scale([1, 0.75, 1]) eye([0, 0, 0], 0.82, iris = amber, sclera = amber, pupil = ink, lid = 0.32, lid_tilt = 30,
                              lid_c = blue, slit = 0.4, shine = true, lid_dir = 1);
      color(ink) hull() {
        translate([0.8, 0.3, 0.95]) scale([0.3, 0.3, 0.16]) sphere(1, $fn = 8);
        translate([-0.9, 0.25, 0.55]) scale([0.3, 0.3, 0.16]) sphere(1, $fn = 8);
      }
      color(blue) hull() {
        translate([0.8, 0.5, 1.15]) scale([0.4, 0.35, 0.2]) sphere(1, $fn = 8);
        translate([-0.9, 0.45, 0.75]) scale([0.4, 0.35, 0.2]) sphere(1, $fn = 8);
        translate([0, 1.1, 1.0]) scale([0.8, 0.35, 0.35]) sphere(1, $fn = 8);
      }
    }
  }
  // tall gold horn: a blade with a serrated front edge, thick at its root
  rotate([90, 0, 90]) {
    color(gold) linear_extrude(height = 0.9, center = true) offset(r = 0.25) polygon(HORN);
    color(gold) linear_extrude(height = 1.6, center = true) offset(r = -0.4) polygon(HORN);
    color(goldHi) linear_extrude(height = 2.1, center = true) offset(r = -1.0) polygon(HORN);
  }
  // crest: flat blue blades fanning back, a navy one standing up behind the horn
  for (i = [0 : 3]) blade(CREST[i], blue);
  blade(CREST[4], blueDk);
}

// A big dark hooked claw: from p along d1, then curling along d2 to its point.
module hook(p, d1, d2, r) {
  color(claw) {
    hull() { translate(p) sphere(r, $fn = 10); translate(p + d1) sphere(r * 0.62, $fn = 8); }
    hull() { translate(p + d1) sphere(r * 0.62, $fn = 8); translate(p + d1 + d2) sphere(0.07, $fn = 4); }
  }
}

// ---- Arms, thick. The far arm (-X) raised in a big fist with its claws curled over the top; the near one (+X) down
// in front of the hip, its hand hanging with three big claws.
ARM_R = [[-5.0, -0.5, 24], [-12.2, -1.5, 16.4], [-15.8, -2.5, 21.6]];
ARM_L = [[5.0, 0, 23.5], [6.9, -1, 17.5], [5.2, -4, 13.8]];
chain(ARM_R, [2.4, 2.1, 1.8], blue);
ell([2.3, 2.1, 2.2], ARM_R[2], blue);
hook(ARM_R[2] + [-1.6, -0.5, 1.0], [-1.0, -0.3, 0.5], [-0.5, -0.2, -1.3], 0.62);
hook(ARM_R[2] + [-0.2, -0.9, 1.9], [-0.4, -0.3, 1.2], [-1.3, -0.3, 0.2], 0.62);
hook(ARM_R[2] + [1.2, -0.6, 1.6], [0.2, -0.3, 1.1], [-0.9, -0.2, 0.5], 0.52);
for (a = [-30, 0, 30]) shard(ARM_R[1] + [sin(a) * 1.2, 0.6, -1.4], [sin(a) * 0.6 - 0.4, 0.4, -1.8], 0.45);
chain(ARM_L, [2.3, 2.0, 1.7], blue);
ell([1.8, 1.9, 1.8], ARM_L[2], blue);
hook(ARM_L[2] + [-1.4, -0.9, 0.4], [-0.9, -0.5, -0.6], [0.0, -0.2, -1.2], 0.55);
hook(ARM_L[2] + [-0.6, -1.3, -0.9], [-0.5, -0.5, -1.0], [0.4, -0.2, -1.0], 0.55);
hook(ARM_L[2] + [0.4, -1.0, -1.4], [-0.1, -0.4, -1.1], [0.6, -0.1, -0.8], 0.5);
shard(ARM_L[2] + [-0.6, -0.6, -2.0], [-0.3, -0.4, -2.2], 0.5);
shard(ARM_L[1] + [1.0, 0.8, 0], [1.6, 0.8, -1.2], 0.55);

// ---- Ice: a cluster on the near shoulder, rows of shards down both sides of the spine.
SHOULDER = [4.0, 2, 24];
shard(SHOULDER, [3.2, 1.0, 6.0], 1.4);
shard(SHOULDER + [-0.8, 0.6, 0.5], [0.8, 1.2, 5.0], 1.1);
shard(SHOULDER + [0.6, -0.2, -0.8], [3.8, 0.2, 1.0], 0.9);
shard(SHOULDER + [0.2, 1.4, -1.6], [2.4, 1.6, 2.6], 0.8);
for (i = [0 : 3]) let(z = 28 - i * 4.4) mirror_x() shard([1.7, 4.3 + i * 0.2, z], [1.2, 2.6, 2.0 - i * 0.3], 1.0 - i * 0.08);
shard([-6.2, -2.6, 22.5], [-0.8, -0.6, 1.6], 0.45);   // far shoulder

// ---- Legs: chunky thighs, bent knees, big feet with dark claws. The far leg steps out sideways, knee high and out,
// its foot pointing left; the near foot points at the viewer.
// near leg (+X)
ell([3.4, 3.6, 3.8], [4.4, 0.2, 10.6], blue);
chain([[4.6, -0.2, 10], [6.6, -2.2, 6.2], [6.2, -0.6, 2.2]], [3.3, 2.5, 1.7], blue);
blob([[[3.0, 3.6, 1.5], [6.0, -2.6, 1.5]], [[2.3, 2.1, 1.6], [6.2, 0.4, 1.6]]], blue);
for (a = [-32, 0, 32]) hook([6.0 + sin(a) * 2.0, -5.2, 1.3], [sin(a) * 0.4, -0.9, -0.3], [0, -0.3, -0.9], 0.5);
shard([7.6, -2.6, 6.5], [1.4, -0.9, 0.9], 0.6);
// far leg (-X)
ell([3.4, 3.6, 3.8], [-5.2, 0.2, 11], blue);
chain([[-5.4, 0, 10.6], [-11.4, -1.5, 10.0], [-10.4, -0.8, 3.6]], [3.4, 2.5, 1.7], blue);
blob([[[3.8, 2.6, 1.6], [-12.0, -1.0, 1.6]], [[2.3, 2.3, 1.7], [-10.4, -0.4, 1.8]]], blue);
for (a = [-32, 0, 32]) hook([-15.2, -1.0 + sin(a) * 1.6, 1.3], [-0.9, sin(a) * 0.4, -0.3], [-0.3, 0, -0.9], 0.5);
hook([-9.0, 1.4, 1.2], [0.3, 0.9, -0.3], [0, 0.3, -0.8], 0.42);
shard([-12.4, -2.6, 11.0], [-1.4, -0.6, 0.8], 0.6);

// ---- Tail: thick, from the near hip down and round to the right, curling up to its pointed tip; the gold band down
// its outer edge is laid flush on it (the sheet's outline).
TAIL = [[2.9, 3, 11.5], [8.0, 4, 9.0], [11.8, 4, 9.6], [13.3, 3.5, 13.6], [13.4, 3, 18], [14.8, 2.5, 21.6], [17.6, 2, 23.3]];
TAIL_R = [3.7, 3.3, 3.0, 2.6, 2.2, 1.5, 0.45];
chain(TAIL, TAIL_R, blue);
tailGold = [[15.1, 21.5], [15.6, 21.5], [15.4, 20], [16.0, 12.1], [14.8, 8.8], [13.0, 7.3], [11.4, 6.9], [10.5, 6.3], [6.8, 6.2],
            [6.4, 8.2], [7.2, 7.9], [11, 8.2], [13.5, 10.6], [14.5, 13.2], [13.9, 19], [14.9, 21.3]];
color(gold) intersection() {
  chain(TAIL, [for (r = TAIL_R) r + 0.25], gold);
  prism(tailGold);
  pp(0) translate([-50, -60, -1]) cube([100, 63, 60]);
}
for (i = [1 : len(TAIL) - 3]) for (u = [0.3, 0.75]) let(d = TAIL[i + 1] - TAIL[i], r = TAIL_R[i] + (TAIL_R[i + 1] - TAIL_R[i]) * u)
  color(blueDk) translate(TAIL[i] + d * u) rotate(_dir_rot(d)) scale([r * 1.04, r * 1.04, r * 0.22]) sphere(1, $fn = 12);
for (i = [1 : 4]) shard(TAIL[i] + [-0.5, 0.8, TAIL_R[i] * 0.75], [-0.6, 1.4, 1.9], TAIL_R[i] * 0.4);
