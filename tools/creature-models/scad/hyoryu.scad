// Hyoryu: an Eastern ice dragon rearing up out of a figure-eight coil (2026-11-04 sprite-match remodel; game stance
// 2026-12-09).
//
// Checklist (front sheet, x = sheet x, z up; the art is a three-quarter view, the face to the viewer's left):
// - Head (x -10.8..-3.5, z 26.5..32): long slender snout pitched down; narrow angry pale-cyan eyes under hard brows;
//   dark mouth lines; two horn pairs: a steep front horn and a dark navy horn swept back; a short pale fin pointing
//   forward off each brow.
// - White mane of swept locks from the back of the head over the neck (x -5.5..7, z 22..38).
// - Neck and chest: teal, a pale scaled belly band down the front, the chest wide.
// - Small clawed arms with ice shards on the elbows, the claws open.
// - Body: from the chest the thick strand runs down into the figure-eight coil, the big loop with a row of crystal
//   shards on its top, the tail rising into a pale crescent blade (x -20.8..-15, z 7..21) with a barb.
// - Wings: a big fan of long pale crystal feather blades on a dark teal wing arm from the shoulder (1.3, 19.5) to
//   (12.6, 35); feathers to (21.1, 39.3), (20.2, 32.6), (18.4, 27.5), (14.2, 19.8), (8.5, 18.7), (5.6, 17.9).
// - Back: the dark dorsal ridge, crystal shards down the back between the wing roots.
// Game stance (2026-12-09): the head faces -Y and looks straight ahead with both eyes; the neck and chest rise
// straight up at the front, the arms are mirrored and held forward with the claws open (the art's raised claw), the
// coil runs front to back along Y (the drawing's horizontal is the body's depth): the strand drops to the ground under
// the chest, runs back into the big loop, over its top and down past the chest on the -X side, and the tail trails
// back along that flank and rises behind the loop into the crescent blade. The wings mirror about x = 0.
include <lib.scad>

// polish 2026-12-10: the palette raised to the art's bright ice (the body is the sheet's M0 light cyan, not teal)
body = [0.5, 0.83, 0.9, NOGLOW];
bodyDark = [0.22, 0.56, 0.68];
belly = [0.8, 0.95, 0.94, NOGLOW];
navy = [0.16, 0.28, 0.46];
wingA = [0.6, 0.88, 0.98, NOGLOW];
wingB = [0.82, 0.97, 1, NOGLOW];
wingC = [0.7, 0.84, 1, NOGLOW];
vein = [0.93, 1, 1, NOGLOW];
wingArm = [0.3, 0.68, 0.8, NOGLOW];
mane = [0.99, 0.99, 0.99, NOGLOW];
maneShade = [0.74, 0.88, 0.94, NOGLOW];
shardA = [0.55, 0.84, 0.95, NOGLOW];
shardB = [0.76, 0.92, 1, NOGLOW];
blade = [0.7, 0.95, 0.97, NOGLOW];
bladeHi = [0.88, 1, 0.96, NOGLOW];   // the blade's bright edge (not the wing vein colour, which the rig reads as wing)
hornA = [0.3, 0.55, 0.74];
hornB = navy;
finC = [0.66, 0.92, 0.97, NOGLOW];
claw = navy;
eyeC = [0.6, 0.95, 1, NOGLOW];

// ---- Spine, scad [x, y, z]: neck and chest straight down the front (0..5), down and back along the ground (6..8),
// up the back of the big loop and over its top (9..13, leaning out to +X so the loop shows wide at 3/4), down past
// the chest on the -X side (14..16), the tail back along that flank (17..18), then out to -X and up to the blade
// (19..22), which stands clear of the body on the -X side where the art draws it (left of the head, under the wing).
SP = [[0, -3.4, 28.0], [0, -2.4, 25.0], [0, -2.6, 21.5], [0, -3.4, 18.0], [0, -3.0, 13.0], [0, -1.4, 8.5],
      [0.5, 1.0, 4.8], [1.4, 4.4, 2.8], [2.9, 8.6, 2.7], [4.9, 12.4, 4.3], [6.6, 14.8, 8.0], [6.9, 13.6, 11.6],
      [5.0, 10.0, 12.6], [1.8, 6.4, 11.3], [-1.9, 3.8, 8.4], [-4.6, 2.8, 4.6], [-6.2, 4.0, 1.8], [-7.6, 7.4, 1.6],
      [-8.8, 10.6, 1.6], [-10.6, 11.6, 2.0], [-12.6, 10.2, 3.4], [-13.8, 8.0, 5.4], [-14.2, 6.4, 7.8]];
SR = [2.1, 2.4, 3.2, 3.7, 3.7, 3.5, 3.1, 2.75, 2.65, 2.45, 2.2, 1.9, 1.7, 1.65, 1.6, 1.7, 1.75, 1.6, 1.5, 1.4, 1.25, 1.1, 1.0];
N = len(SP);
// the back of each link: across the travel, in the plane the coil bends in (up on the ground, +Y on the neck)
function tg(i) = let(d = SP[min(i + 1, N - 1)] - SP[max(i - 1, 0)]) d / norm(d);
function bk(i) = let(c = cross([1, 0, 0], tg(i))) c / norm(c);
chain(SP, SR, body, $fn = 18);
// pale belly band down the front of the neck and chest
chain([for (i = [0 : 6]) SP[i] - bk(i) * 0.46 * SR[i]], [for (i = [0 : 6]) SR[i] * 0.62], belly, $fn = 16);
// belly scutes: pale plates across the band
for (i = [1 : 5]) for (t = [0.25, 0.75]) let(p = SP[i] + (SP[i + 1] - SP[i]) * t, r = SR[i] + (SR[i + 1] - SR[i]) * t)
  color(vein) translate(p - bk(i) * 1.0 * r) scale([r * 0.42, r * 0.2, 0.22]) sphere(1, $fn = 10);
// dark dorsal stripe down the back, all the way to the tail
chain([for (i = [0 : N - 1]) SP[i] + bk(i) * 0.62 * SR[i]], [for (r = SR) r * 0.5], bodyDark, $fn = 12);

// ---- Crescent blade at the tail tip, rising out of the tail on the -X side, its plane across X so it shows flat
// from the front three-quarter and from behind: the convex edge bulges out to -X, the hollow faces the body.
bladePts = [[-15.2, 6.6], [-17.5, 8.1], [-19.6, 10.5], [-20.7, 13.5], [-20.7, 16.5], [-19.6, 19], [-17.5, 20.9],
            [-18.3, 18.2], [-18.8, 15.5], [-18.5, 13], [-17.3, 11], [-15.6, 9.7], [-14.4, 9.0]];
// a crescent is concave, so it is two stacked extrusions (a thick core inside a thinner rim), not a hulled slab
module crescent(pts, t, c) {
  color(c) rotate([90, 0, 90]) {
    linear_extrude(height = t * 0.55, center = true) offset(r = 0.45) polygon(pts);
    linear_extrude(height = t, center = true) offset(r = -0.15) polygon(pts);
  }
}
// sheet [x, z] of the drawn blade -> [-(x + 15.2), z] at the tail tip (the drawing's left becomes -X, outwards)
module atBlade() translate([-14.2, 6.4, 1.0]) rotate([0, 0, 90]) children();
function bl(pts) = [for (p = pts) [-(p[0] + 15.2), p[1]]];
atBlade() crescent(bl(bladePts), 1.8, blade);
atBlade() crescent(bl([[-20.6, 12.3], [-20.7, 16.4], [-19.4, 19], [-18.5, 19.4], [-19.6, 16.3], [-19.6, 12.6]]), 2.1, bladeHi);
module crystal(p, d, r, c) {
  color(c) translate(p) rotate(_dir_rot(d)) scale([1, 0.45, 1]) cylinder(h = norm(d), r1 = r, r2 = 0.04, $fn = 6);
}
// the barb: a short crystal off the tail just before the blade, pointing back and down as the art draws it
crystal([-13.6, 8.6, 4.8], [-0.4, 1.6, -2.2], 0.6, blade);

// ---- Crystal shards along the top of the big loop (two staggered rows), and down the back.
// [y, z, dy, dz, r]: along the loop top, leaning back and out of the loop.
LS = [[5.0, 11.9, -0.5, 2.2, 0.7], [7.0, 12.7, 0.2, 3.6, 0.9], [9.0, 13.0, 0.9, 3.8, 1.0], [11.0, 13.1, 1.0, 4.2, 1.1],
      [12.8, 12.7, 1.6, 4.2, 1.1], [14.5, 12.1, 2.3, 3.2, 1.0], [15.8, 11.0, 2.5, 1.7, 0.9], [16.3, 9.5, 2.1, 0.5, 0.7]];
// the loop's x at depth y (it leans out to +X towards its back)
function loopX(y) = y < 6.4 ? 1.8 - (6.4 - y) * 0.5 : y < 10 ? 1.8 + (y - 6.4) * 0.9 : min(6.9, 5.0 + (y - 10) * 0.55);
for (k = [0 : len(LS) - 1]) let(s = LS[k], x = loopX(s[0])) {
  crystal([x + 0.5, s[0], s[1]], [0.5, s[2] * 1.2, s[3] * 1.2], s[4] * 1.6, k % 2 == 0 ? shardA : shardB);
  crystal([x - 0.6, s[0] + 0.8, s[1] - 0.2], [-0.7, s[2] * 0.8, s[3] * 0.75], s[4] * 1.2, k % 2 == 0 ? shardB : shardA);
}
for (k = [0 : 4]) let(i = 1 + k, p = SP[i] + [0, 0.85 * SR[i], 0.3 * SR[i]])
  crystal(p, [0, 2.4 - k * 0.2, 1.6], 0.75 - k * 0.06, k % 2 == 0 ? shardA : shardB);

// ---- Arms, mirrored: held forward from the chest, bent at the elbow, the claws open and raised.
AR = [[2.4, -4.6, 19.0], [3.6, -6.6, 15.4], [2.7, -8.8, 17.8], [2.5, -9.3, 18.7]];
mirror_x() {
  chain(AR, [1.3, 1.15, 0.95, 0.95], body, $fn = 14);
  for (c = [[1.6, -10.6, 20.5], [2.7, -11.1, 20.3], [3.7, -10.5, 19.9]])
    chain([AR[3], (c + AR[3]) / 2 + [0, -0.3, 0.1], c], [0.36, 0.26, 0.06], claw, $fn = 8);
  for (d = [[0.9, 2.2, 0.3], [1.3, 1.8, 1.4], [1.0, 1.2, 2.2]]) crystal(AR[1] + [0.2, 0.4, 0], d, 0.72, shardB);
}

// ---- Wings: a fan of long crystal feather blades on a wing arm, swept back 40 degrees from the shoulders.
WR = [2.2, 0.4, 20.3];                  // left wing root, behind the shoulder
function WL(s) = let(x = (s[0] - 1.4) / 0.966) [x, 0, s[1] - 20.3 - 0.12 * x];
module feather(b, t, w, th, c) {
  d = t - b;
  L = norm(d);
  translate(b) rotate([0, -atan2(d[2], d[0]), 0]) {
    color(c) hull() {
      scale([w * 0.25, th * 0.5, w * 0.25]) sphere(1, $fn = 10);
      translate([L * 0.45, 0, 0]) scale([L * 0.42, th * 0.5, w * 0.5]) sphere(1, $fn = 16);
      translate([L, 0, 0]) sphere(0.08, $fn = 6);
    }
    color(vein) translate([L * 0.45, 0, 0]) scale([L * 0.36, th * 0.56, w * 0.09]) sphere(1, $fn = 10);
  }
}
// [base, tip (sheet), width, colour]
FE = [[[9.5, 32], [21.1, 39.3], 4.2, wingB], [[9, 31], [20.8, 36], 4.0, wingC], [[8, 29.5], [20.2, 32.6], 4.4, wingA],
      [[7.2, 28], [19.4, 30], 4.0, wingB], [[6.5, 27], [18.4, 27.5], 4.4, wingC], [[5.5, 25.8], [16.6, 24.4], 4.0, wingA],
      [[4.5, 24.5], [14.2, 19.8], 4.6, wingB], [[3.8, 23.5], [11.5, 18.8], 3.6, wingA], [[3, 22.5], [8.5, 18.7], 3.0, wingC], [[2, 21], [5.6, 17.9], 2.4, wingA]];
module wing() {
  for (k = [0 : len(FE) - 1]) let(f = FE[k])
    translate([0, (k % 2 == 0 ? -0.35 : 0.35), 0]) feather(WL(f[0]), WL(f[1]), f[2], 0.9, f[3]);
  chain([for (s = [[1.3, 19.5], [4.9, 25.3], [7.2, 29.7], [10, 33.6], [12.6, 35], [13.6, 35.4]]) WL(s)],
        [0.75, 0.65, 0.55, 0.45, 0.3, 0.06], wingArm, $fn = 10);
}
// tipped back 18 degrees so the feather faces look up into the light (they read grey edge-on to it)
mirror_x() translate(WR) rotate([0, 0, 40]) rotate([-18, 0, 0]) wing();

// ---- Mane: thick soft locks swept back from the head over the neck, mirrored in two layers each side.
// [sheet x -> y - 1.4, z, radius]
LOCKS = [[[-5, 33, 1.5], [-4.2, 35.6, 1.2], [-3, 37.6, 0.2]],
         [[-3.8, 32.5, 1.7], [-1.5, 35.4, 1.4], [0.8, 37.6, 0.2]],
         [[-2.5, 31.5, 1.8], [0.8, 34.2, 1.5], [3.8, 36.6, 0.2]],
         [[-1.5, 30.5, 1.8], [2.2, 32.6, 1.5], [6.8, 34.6, 0.2]],
         [[-1.0, 29, 1.7], [2.6, 30.2, 1.4], [6.4, 30.6, 0.2]],
         [[-0.8, 27, 1.6], [2.2, 27.6, 1.3], [5.2, 27.4, 0.2]],
         [[-0.6, 25, 1.4], [1.6, 24.8, 1.0], [3.2, 23.4, 0.2]]];
// a soft mass under the locks so the mane reads as one flowing body of hair
color(maneShade) hull() {
  translate([0, -1.1, 32]) scale([2.6, 2.6, 2.8]) sphere(1, $fn = 12);
  translate([0, 2.9, 33]) scale([2.6, 3.2, 3.6]) sphere(1, $fn = 12);
  translate([0, 1.9, 26.5]) scale([2.2, 1.8, 3.2]) sphere(1, $fn = 12);
}
// each lock from its root at the back of the head, swept back (its drawn run x 1.6) and less steeply up (x 0.7),
// the outer layer a little lower and fanning out over the shoulders
function lockP(lk, k, d) = let(r = lk[0], q = lk[k], o = d > 1 ? 1 : 0)
  [d * (1 + 0.4 * k), 1.4 + r[0] + (q[0] - r[0]) * 1.6 + 0.6 * o, r[1] + (q[1] - r[1]) * 0.7 - 0.8 * o * k];
for (j = [0 : len(LOCKS) - 1]) for (d = [0.7, 1.9]) let(lk = LOCKS[j]) for (i = [0 : len(lk) - 2])
  color((j + (d > 1 ? 1 : 0)) % 2 == 0 ? mane : maneShade) for (m = [1, -1]) hull() for (k = [i, i + 1])
    let(P = lockP(lk, k, d)) translate([m * P[0], P[1], P[2]])
      scale([1.0, lk[k][2] * 1.3, lk[k][2] * 1.2]) sphere(1, $fn = 8);

// ---- Head: straight ahead, the snout pitched 22 degrees down and scaled 1.2 (H = that frame).
HC = [0, -4.4, 29.8];
translate(HC) {
  // horns and fins, in the unpitched frame
  mirror_x() {
    chain([[1.0, -0.3, 1.3], [1.5, 2.4, 4.6], [1.9, 5.3, 8.1]], [0.6, 0.38, 0.06], hornB, $fn = 10);
    chain([[0.9, -2.3, 0.6], [1.2, -2.3, 5.0], [1.4, -1.0, 8.9]], [0.5, 0.32, 0.05], hornA, $fn = 10);
    color(finC) hull() {
      translate([1.2, -2.9, 0.9]) scale([0.3, 0.6, 0.5]) sphere(1, $fn = 8);
      translate([2.2, -6.3, 4.4]) sphere(0.06, $fn = 6);
    }
  }
  rotate([22, 0, 0]) scale(1.2) {
    blob([[[1.9, 1.8, 1.75], [0, 0.4, 0.15]], [[1.55, 1.4, 1.35], [0, -1.6, -0.1]], [[1.15, 1.3, 0.95], [0, -3.6, -0.3]],
          [[0.85, 0.6, 0.72], [0, -5.1, -0.25]]], body);
    ell([0.95, 2.3, 0.5], [0, -3.8, -0.95], belly);   // pale lower jaw
    mirror_x() {
      // hard brow ridge sloping down towards the snout
      color(body) hull() {
        translate([0.9, -3.4, 0.6]) sphere(0.32, $fn = 8);
        translate([1.55, -1.6, 1.3]) scale([0.5, 0.65, 0.38]) sphere(1, $fn = 10);
      }
      eye([1.4, -1.9, 0.4], 0.72, iris = eyeC, pupil = navy, sclera = [0.95, 1, 1], yaw = 40, flat = 0.4,
          lid = 0.4, lid_tilt = 30, lid_c = navy, slit = 0.45, squint = 0.25);
      chain([[0.85, -5.6, -0.65], [1.25, -3.6, -0.62], [1.45, -2.3, -0.45]], [0.08, 0.08, 0.06], navy, $fn = 6);   // mouth line
      ell([0.15, 0.15, 0.11], [0.5, -5.55, 0.3], navy);                                                       // nostril
    }
  }
}
