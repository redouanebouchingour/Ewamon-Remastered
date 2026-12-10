// Pyrothal: Serpyre grown legs. A blue bipedal dragon, built in the game stance: facing -Y, standing along Y on both
// feet, arms relaxed and mirrored, the tail trailing behind (the art read for its look, not its turned, fist-raised pose).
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
// Stance: the head faces -Y with both eyes, the torso stands on x = 0, both arms hang relaxed like the art's near arm
// and both legs stand like its near leg (mirror_x), the tail runs back along +Y and curls up behind. The raised fist and
// the side step are left to the clips.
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

// A straight prism along Y of an [x, z] outline (front-facing markings on the symmetric torso).
module fprism(pts) { rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(pts); }

// ---- Torso: lean and upright, the gold belly laid flush on its front and up the throat to the jaw, darker gold low on
// the belly, faint segment lines across it.
// A broad, deep chest over a full belly (the art's heavy torso), not a narrow tube.
TORSO = [[[5.6, 4.8, 5.6], [0, 0.3, 15]], [[6.0, 4.6, 4.8], [0, -0.2, 21]]];
NECK = [[[2.9, 2.9, 2.6], [0, -0.4, 25.5]], [[2.3, 2.3, 2.2], [0, -0.5, 27.5]]];
bellyPts = [[-1.4, 8.4], [-3.0, 10.5], [-3.7, 13], [-4.0, 17], [-4.2, 20.5], [-3.5, 23.5], [-2.4, 25.5], [-2.0, 28.6],
            [2.0, 28.6], [2.4, 25.5], [3.5, 23.5], [4.2, 20.5], [4.0, 17], [3.7, 13], [3.0, 10.5], [1.4, 8.4]];
// The shell grown by g; dy shifts it forward to cut out the front half (the belly's other side stays blue).
module torsoShell(g, dy = 0) {
  blob([for (e = TORSO) [e[0] + [g, g, g], e[1] + [0, dy, 0]]], blue);
  blob([for (e = NECK) [e[0] + [g, g, g], e[1] + [0, dy, 0]]], blue);
}
torsoShell(0);
color(gold) intersection() {
  torsoShell(0.25);
  fprism(bellyPts);
  torsoShell(0.25, -2.4);
}
color(goldDk) intersection() {
  torsoShell(0.3);
  fprism(bellyPts);
  union() {
    fprism([[-6, 8], [6, 8], [6, 12.4], [-6, 12.4]]);
    for (z = [15, 18, 21]) fprism([[-6, z], [6, z], [6, z + 0.45], [-6, z + 0.45]]);
  }
  torsoShell(0.3, -2.4);
}

// ---- Head, in its own frame (skull at the origin, snout along -Y), facing straight ahead.
HEAD_P = [0, -1.2, 30.2];
HEAD_RZ = 0;
EYE_YAW = 60;   // the eyes sit on the sides of the head, turned forward so both look ahead
SKULL = [[[2.8, 3.0, 3.0], [0, 0.3, 0.3]], [[2.1, 2.2, 2.0], [0, -3.3, -1.0]], [[1.5, 1.4, 1.0], [0, -5.9, -2.3]]];
JAW = [[[1.8, 2.2, 1.0], [0, -1.4, -3.7]], [[1.1, 1.4, 0.6], [0, -5.0, -3.6]]];
// Gold horn outline off the sheet (x, z), mapped into the head's (y, z) plane.
HORN_SHEET = [[-8.6, 28.6], [-8.5, 31.4], [-7.9, 32.4], [-7.4, 32.0], [-6.8, 33.6], [-5.8, 35.6], [-4.8, 37.6], [-3.4, 40.1],
              [-3.1, 39.9], [-3.2, 37.0], [-3.5, 35.1], [-3.3, 34.0], [-5.0, 31.0], [-7.0, 28.2]];
HORN = [for (q = HORN_SHEET) [q[0] + 1.5, q[1] - 30.2]];
// Crest blades: [base y, base z, tip y, tip z, root half-width, root half-thickness]: flat triangles, wide at the root.
CREST = [[-0.4, 2.0, 4.1, 9.1, 2.0, 0.75], [1.0, 1.0, 5.8, 4.7, 1.7, 0.7], [1.6, -0.2, 5.0, 0.9, 1.3, 0.6],
         [1.9, -1.8, 4.1, -2.2, 1.0, 0.5], [-1.6, 2.4, -0.5, 5.9, 1.1, 0.55]];
// The back blades again, splayed out to each side (degrees about the head's Y axis), so the crest fans wide from the
// front as the art's does; the lowest pair are the cheek frills.
CREST_SPLAY = [0, 32, 45, 55];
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
    color(ink) translate([2.2, -1.7, 0.0]) rotate([0, 0, EYE_YAW - 90]) scale([0.5, 1.05, 0.9]) sphere(1, $fn = 14);
    translate([2.4, -1.7, 0.0]) rotate([0, 0, EYE_YAW]) {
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
  // crest: flat blue blades fanning back, a navy one standing up behind the horn, the back ones splayed to each side
  for (i = [0 : 3]) blade(CREST[i], blue);
  for (s = [-1, 1], i = [1 : 3]) rotate([0, s * CREST_SPLAY[i], 0]) blade(CREST[i], blue);
  blade(CREST[4], blueDk);
}

// A big dark hooked claw: from p along d1, then curling along d2 to its point.
module hook(p, d1, d2, r) {
  color(claw) {
    hull() { translate(p) sphere(r, $fn = 10); translate(p + d1) sphere(r * 0.62, $fn = 8); }
    hull() { translate(p + d1) sphere(r * 0.62, $fn = 8); translate(p + d1 + d2) sphere(0.07, $fn = 4); }
  }
}

// ---- Arms, thick, relaxed: hanging a little out from the body, the hands in front of the hips with three big claws
// spread down, ice on the forearm and under the wrist; mirrored.
// The arm is muscled, not a tube: a round deltoid on the shoulder, the upper arm tapering to a narrow elbow, a forearm
// that swells just below the elbow and narrows to the wrist, then a big fist.
ARM = [[5.8, 0, 23.2], [8.0, -0.6, 17.6], [7.2, -3.4, 13.8]];
DELTOID = [6.2, 0, 23.5];
FORE_B = [7.9, -1.5, 16.4];
mirror_x() {
  // one smooth hull per segment, so the swells flow into the joints instead of reading as beads
  color(blue) hull() { translate(DELTOID) scale([2.8, 2.7, 2.7]) sphere(1, $fn = 20); translate(ARM[1]) sphere(1.7, $fn = 16); }
  color(blue) hull() {
    translate(ARM[1]) sphere(1.7, $fn = 16);
    translate(FORE_B) scale([2.2, 2.25, 2.3]) sphere(1, $fn = 16);
    translate(ARM[2]) sphere(1.35, $fn = 14);
  }
  ell([1.9, 2.0, 1.9], ARM[2], blue);
  hook(ARM[2] + [-1.4, -0.9, 0.4], [-0.9, -0.5, -0.6], [0.0, -0.2, -1.2], 0.55);
  hook(ARM[2] + [-0.6, -1.3, -0.9], [-0.5, -0.5, -1.0], [0.4, -0.2, -1.0], 0.55);
  hook(ARM[2] + [0.4, -1.0, -1.4], [-0.1, -0.4, -1.1], [0.6, -0.1, -0.8], 0.5);
  shard(ARM[2] + [-0.6, -0.6, -2.0], [-0.3, -0.4, -2.2], 0.5);
  shard(ARM[1] + [1.0, 0.8, 0], [1.6, 0.8, -1.2], 0.55);
}

// ---- Ice: a cluster on each shoulder, rows of shards down both sides of the spine.
SHOULDER = [4.8, 2, 24];
mirror_x() {
  shard(SHOULDER, [3.2, 1.0, 6.0], 1.4);
  shard(SHOULDER + [-0.8, 0.6, 0.5], [0.8, 1.2, 5.0], 1.1);
  shard(SHOULDER + [0.6, -0.2, -0.8], [3.8, 0.2, 1.0], 0.9);
  shard(SHOULDER + [0.2, 1.4, -1.6], [2.4, 1.6, 2.6], 0.8);
}
for (i = [0 : 3]) let(z = 28 - i * 4.4) mirror_x() shard([1.7, 4.3 + i * 0.2, z], [1.2, 2.6, 2.0 - i * 0.3], 1.0 - i * 0.08);

// ---- Legs: chunky thighs, knees a little bent and out, big feet pointing forward with dark claws, a dewclaw behind,
// ice on the shin; mirrored, the feet on the ground under the body.
// The leg is muscled too: a big round thigh, a narrower knee, a calf bulging behind the shin, a slim ankle.
LEG = [[4.6, -0.2, 10], [6.8, -2.2, 6.2], [6.2, -0.6, 2.2]];
THIGH = [4.6, 0.0, 10.6];
CALF = [6.6, -0.5, 4.8];
mirror_x() {
  color(blue) hull() { translate(THIGH) scale([3.9, 4.2, 4.2]) sphere(1, $fn = 22); translate(LEG[1]) sphere(2.1, $fn = 16); }
  color(blue) hull() {
    translate(LEG[1]) sphere(2.1, $fn = 16);
    translate(CALF) scale([2.0, 2.2, 2.5]) sphere(1, $fn = 16);
    translate(LEG[2]) sphere(1.4, $fn = 14);
  }
  blob([[[3.0, 3.6, 1.5], [6.2, -2.6, 1.5]], [[2.3, 2.1, 1.6], [6.2, 0.4, 1.6]]], blue);
  for (a = [-32, 0, 32]) hook([6.2 + sin(a) * 2.0, -5.2, 1.3], [sin(a) * 0.4, -0.9, -0.3], [0, -0.3, -0.9], 0.5);
  hook([6.0, 2.0, 1.2], [0.1, 0.9, -0.3], [0, 0.3, -0.8], 0.42);
  shard([7.8, -2.6, 6.5], [1.4, -0.9, 0.9], 0.6);
}

// ---- Tail: thick, from the hips back along +Y, low, then curling up to its pointed tip with a gentle lean to the
// creature's left; the gold band runs along its outer edge (underneath, then up the back of the curl), dark rings.
TAIL = [[0, 3.0, 11.5], [1.6, 8.6, 8.4], [3.8, 12.4, 8.2], [6.0, 14.6, 11.4], [7.2, 15.4, 16], [8.2, 16.4, 20.2], [10.2, 18.6, 22.6]];
TAIL_R = [3.7, 3.3, 3.0, 2.6, 2.2, 1.5, 0.45];
// the outward direction of the curl at each point (away from its centre, in the Y-Z plane)
TAIL_OUT = [[0, 0.2, -1], [0, 0.1, -1], [0, 0.6, -0.8], [0, 1, -0.2], [0, 1, 0], [0, 0.9, 0.4], [0, 0.6, 0.8]];
chain(TAIL, TAIL_R, blue);
color(gold) intersection() {
  chain(TAIL, [for (r = TAIL_R) r + 0.25], gold);
  chain([for (i = [0 : len(TAIL) - 1]) TAIL[i] + TAIL_OUT[i] / norm(TAIL_OUT[i]) * TAIL_R[i] * 1.45], TAIL_R, gold);
  translate([-50, 5.2, -1]) cube([100, 60, 60]);
}
for (i = [1 : len(TAIL) - 3]) for (u = [0.3, 0.75]) let(d = TAIL[i + 1] - TAIL[i], r = TAIL_R[i] + (TAIL_R[i + 1] - TAIL_R[i]) * u)
  color(blueDk) translate(TAIL[i] + d * u) rotate(_dir_rot(d)) scale([r * 1.04, r * 1.04, r * 0.22]) sphere(1, $fn = 12);
// shards along the top of the tail, on its inner (dorsal) side
for (i = [1 : 4]) let(o = TAIL_OUT[i] / norm(TAIL_OUT[i])) shard(TAIL[i] - o * TAIL_R[i] * 0.75, -o * 1.9 + [0, 1.0, 0.6], TAIL_R[i] * 0.4);
