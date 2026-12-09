// Tidespine: a blue baby dinosaur, remodelled to its sprite (2026-11-06), stood in the game stance (2026-12-09): the
// art draws it side-on in a stride with the head in profile; the model stands along Y facing -Y, the head looking
// straight ahead with both eyes, arms and legs mirrored, the sail along the spine and the tail trailing behind (+Y)
// curling up into its fan fin. The drawing's horizontal lengths became Y depth.
// Checklist (front sheet, 40 units tall, 42.9 wide):
//   head  read off the profile (sheet x -21.8..-6, z 28.4..38.5), authored in its own frame (S(): sheet x becomes the
//         head's depth, -y = snout). A round domed skull (top z 38.5) tapering to a blunt snout; a cream lower jaw
//         (z 28.4..30.4) under a dark mouth line that ends in a little smile; nostrils; big cute eyes r ~1.6 (navy, a
//         light blue iris low on the outer side, a white glint high on the inner side) under a soft brow ridge.
//   neck  long and thick, rising forward from the shoulders to the back of the head; cream throat down its front.
//   chest a collar of grey stones round a glowing blue gem on the cream chest.
//   body  big rounded upright torso z 8..27, cream belly with light plate bands.
//   arms  short, held forward a little out from the chest: grey stone hands with a round crystal knuckle and a crystal
//         spike, grey claws down.
//   legs  digitigrade, under the hips: big oval thighs, three-toed feet with grey claws and grey sole pads.
//   sail  a fan of pale ice-crystal shards standing along the spine (z 22..40) with a big dark stone in it, grey stones
//         round its base, dark grey spikes down the back towards the tail.
//   tail  thick, trailing behind with a cream underside and crystal tufts on top, curling up into a grey leaf-shaped
//         fan fin with dark veins, standing along the tail and tipped with a crystal cluster.
//   back  a glowing gem and grey stones on the back (the back art).
include <lib.scad>

blue = [0.24, 0.49, 0.62];
blueHi = [0.33, 0.58, 0.7];
blueDk = [0.16, 0.35, 0.49];
cream = [0.89, 0.85, 0.63];
creamDk = [0.74, 0.69, 0.5];
stone = [0.34, 0.37, 0.37];
stoneHi = [0.46, 0.5, 0.48];
stoneDk = [0.2, 0.25, 0.27];
crystal = [0.73, 0.85, 0.86];
crystalHi = [0.87, 0.97, 0.97];
crystalDk = [0.57, 0.68, 0.7];
gem = [0.35, 0.8, 1, GLOW];
fanGrey = [0.5, 0.54, 0.53];
ink = [0.05, 0.09, 0.13];
eyeIris = [0.45, 0.78, 0.95, NOGLOW];

// ---------- crystal shard: a hexagonal prism from p to q with a pointed tip
module shard(p, q, r, c) {
  d = q - p; l = norm(d);
  color(c) translate(p) rotate(_dir_rot(d)) {
    cylinder(h = l * 0.78, r1 = r * 0.8, r2 = r, $fn = 6);
    translate([0, 0, l * 0.78]) cylinder(h = l * 0.22, r1 = r, r2 = 0.05, $fn = 6);
  }
}

// The family's cute eye: the shape of lib.scad's eye() (so the rig's lids fit it) but drawn like the art: a navy eye
// with a big dark pupil, a light blue iris crescent low on the outer side and a white glint high on the inner side.
module cuteEye(p, size, yaw, flat = 0.55, iris = eyeIris, navy = [0.07, 0.13, 0.19]) {
  translate(p) rotate([0, 0, yaw]) {
    color(navy) scale([1, flat, 1.15]) sphere(size, $fn = 20);
    color(iris) intersection() {
      translate([0, -size * flat * 0.5, -size * 0.12]) scale([0.82, 0.55, 0.92]) sphere(size, $fn = 18);
      translate([-size * 0.1, -size * 2, -size * 0.25]) rotate([0, -35, 0]) translate([-size * 2, 0, -size * 2]) cube([size * 4, size * 2, size * 2]);
    }
    color([0.03, 0.07, 0.1]) translate([-size * 0.08, -size * flat * 0.7, size * 0.08]) scale([0.5, 0.42, 0.62]) sphere(size, $fn = 14);
    color("white") translate([-size * 0.32, -size * flat * 0.98, size * 0.4]) scale([1, 0.6, 1.1]) sphere(size * 0.24, $fn = 10);
  }
}

// ---------- head (its own frame: x = side, -y = snout, z = up), stood straight ahead at y = HY.
HY = -10.6;
HS = -11.38;
EYAW = 42;
function S(sx, z, x = 0) = [x, (sx - HS) / 0.985, z];
module headFrame() { translate([0, HY, 0]) children(); }

module head() {
  // Skull: a round dome hulled into a blunt snout.
  color(blue) hull() {
    translate(S(-12, 34.8)) scale([3.6, 4.6, 4]) sphere(1, $fn = 26);
    translate(S(-8.4, 34)) scale([3.2, 2.8, 3.6]) sphere(1, $fn = 18);
    translate(S(-19.4, 31.3)) scale([2.3, 2.4, 2.1]) sphere(1, $fn = 18);
  }
  // Cream lower jaw, wide at the back.
  color(cream) hull() {
    translate(S(-19.2, 29.6)) scale([1.85, 1.9, 0.9]) sphere(1, $fn = 14);
    translate(S(-12, 30)) scale([2.7, 3.2, 1.5]) sphere(1, $fn = 16);
  }
  // Dark mouth line along each side, curling up into a smile at the corner.
  mirror_x() color(ink) {
    hull() { translate(S(-20.6, 30.3, 1.25)) sphere(0.2, $fn = 6); translate(S(-15, 29.95, 2.25)) sphere(0.2, $fn = 6); }
    hull() { translate(S(-15, 29.95, 2.25)) sphere(0.2, $fn = 6); translate(S(-11.6, 30.4, 2.6)) sphere(0.2, $fn = 6); }
    hull() { translate(S(-11.6, 30.4, 2.6)) sphere(0.2, $fn = 6); translate(S(-10.9, 31.1, 2.6)) sphere(0.2, $fn = 6); }
  }
  // Nostrils.
  mirror_x() ell([0.35, 0.35, 0.25], S(-19.6, 31.8, 1.5), ink);
  // Eyes: big and round, navy with a light blue iris and a white glint, under a soft brow ridge; turned out only as
  // far as both still look ahead.
  mirror_x() {
    cuteEye(S(-14, 33.7, 2.65), 1.9, EYAW);
    color(blue) translate(S(-14.1, 35.7, 2.05)) rotate([0, 0, EYAW]) scale([2.3, 1.3, 0.8]) sphere(1, $fn = 12);
  }
}
headFrame() head();

// ---------- neck and torso (upright, centred on x = 0)
neck = [[0, -4, 23], [0, -6, 27.5], [0, -7.4, 31], [0, -8.4, 33.4]];
neckR = [5.6, 5, 4.2, 3.4];
chain(neck, neckR, blue);

module torso(g = 0) {
  hull() {
    translate([0, -3, 20]) scale([5 + g, 5.2 + g, 6.2 + g]) sphere(1, $fn = 30);
    translate([0, 2.5, 15]) scale([6.2 + g, 6.4 + g, 7.4 + g]) sphere(1, $fn = 30);
  }
}
color(blue) torso();

// Cream throat and belly: the neck and torso grown a little, cut to their front-and-under side by a half-space (the
// throat faces forward and down, square to the neck, the belly forward), so the cream reads from every side.
// halfSpace(n, p, k): the points whose offset from p along the unit normal n is more than k.
module halfSpace(n, p, k) { translate(p + n * k) rotate(_dir_rot(n)) translate([-60, -60, 0]) cube([120, 120, 120]); }
NA = (neck[3] - neck[0]) / norm(neck[3] - neck[0]);
NN = [0, -NA[2], NA[1]];                       // the throat's normal: forward and down, square to the neck
NB = [0, -0.92, -0.4];                         // the belly's
module throat(g) { intersection() { chain(neck, [for (r = neckR) r + g]); halfSpace(NN, neck[0], 1.4); translate([-3.4, -40, 19]) cube([6.8, 60, 30]); } }
module belly(g) { intersection() { torso(g); halfSpace(NB, [0, -1, 15], 2); translate([-4.2, -40, 6]) cube([8.4, 60, 20.5]); } }
color(cream) { throat(0.25); belly(0.25); }
// Light belly plates: thin darker bands across the cream, square to the neck on the throat, level on the belly.
for (t = [2.4 : 2.6 : 12]) color(creamDk) intersection() { throat(0.36); translate(neck[0] + NA * t) rotate(_dir_rot(NA)) translate([-30, -30, 0]) cube([60, 60, 0.45]); }
for (z = [9.6, 12.2, 14.8, 17.4, 20]) color(creamDk) intersection() { belly(0.36); translate([-30, -40, z]) rotate([8, 0, 0]) cube([60, 60, 0.45]); }

// Chest collar: grey stones round a glowing gem on the cream chest.
GC = [0, -9.3, 21.6];
color(stoneDk) translate(GC + [0, 0.5, 0]) scale([1.9, 0.9, 2]) sphere(1, $fn = 16);
color(gem) translate(GC + [0, -0.2, 0]) scale([1.35, 0.8, 1.6]) sphere(1, $fn = 14);
for (a = [0 : 60 : 300]) let(o = [cos(a + 30) * 2.5, 0, sin(a + 30) * 2.6])
  color(a % 120 == 0 ? stoneHi : stone) translate(GC + [o[0], 0.6 + abs(o[0]) * 0.15, o[2]]) scale([1.3, 1, 1.25]) sphere(1, $fn = 10);

// ---------- arms: a mirrored pair held forward a little out from the chest
module claws(p, d, n = 3) { for (k = [0 : n - 1]) let(t = (k - (n - 1) / 2) * 0.9) spike(p + [t, -0.1 * abs(t), 0], d, 0.42, 0.05, stone); }
ARM = [[3.4, -5.8, 21.2], [5, -8.8, 18.8], [5.6, -11.8, 17.2]];
mirror_x() {
  chain(ARM, [2.3, 2, 1.8], blue);
  // the stone hand: a round crystal knuckle on the outside, a crystal on the inside and a crystal spike
  color(stone) hull() { translate([5.8, -12.8, 17]) scale([2, 2, 2]) sphere(1, $fn = 12); translate([5.8, -14.4, 15.6]) scale([1.7, 1.5, 1.5]) sphere(1, $fn = 12); }
  ell([1.3, 1.3, 1.3], [6.8, -13, 18.6], stoneHi);
  ell([1.2, 0.7, 1.2], [4.6, -14, 16.6], crystal);
  ell([0.7, 0.4, 0.7], [4.6, -14.5, 16.6], crystalHi);
  shard([6.6, -14, 17.8], [7.6, -16.4, 20], 0.7, crystalHi);
  claws([5.8, -14.8, 15], [0, -0.6, -1.8]);
}

// ---------- legs: thick thighs, digitigrade shins, three-toed feet with grey claws and grey sole pads
module leg(thigh, tr, knee, ankle, foot, toeDir) {
  ell(tr, thigh, blue);
  chain([thigh + [0, 0.6, -2.6], knee, ankle], [3, 2.3, 1.9], blue);
  color(blue) hull() { translate(ankle) sphere(1.9, $fn = 14); translate(foot) scale([2.3, 2.5, 1.2]) sphere(1, $fn = 14); }
  for (k = [-1, 0, 1]) let(tip = foot + [k * 1.7 + toeDir[0] * 1.6, toeDir[1] * 1.6 - abs(k) * 0.3, -0.2]) {
    limb(foot + [k * 0.7, 0, 0], tip, 0.9, 0.7, blue);
    spike(tip + [0, -0.4, 0.1], [k * 0.4, -1.3, -0.7], 0.55, 0.05, stone);
  }
  color(stone) translate(ankle + [0, 0.9, -1.1]) scale([1.3, 1.1, 0.7]) sphere(1, $fn = 12);
}
mirror_x() leg([4.8, 2.4, 12.8], [3.8, 4.8, 6.2], [5.3, 4.4, 6.8], [5.5, 4.8, 2.4], [5.6, 2.4, 1.1], [0, -1]);

// ---------- tail: trailing straight back along +Y, curling up into the fan
tail = [[0, 5, 12], [0, 8.6, 10.4], [0, 12, 9.8], [0, 14.8, 11.2], [0, 16.4, 14.4], [0, 17.2, 18.6], [0, 17.6, 22.6],
        [0, 18, 26.6]];
tailR = [4.4, 3.7, 3.2, 2.7, 2.2, 1.8, 1.4, 1];
chain(tail, tailR, blue);
// Cream underside.
for (i = [0 : 3]) color(cream) hull() for (j = [i, i + 1]) translate(tail[j] + [0, 0, -tailR[j] * 0.55]) scale([tailR[j] * 0.75, tailR[j] * 0.75, tailR[j] * 0.5]) sphere(1, $fn = 12);
// Crystal tufts on top of the tail, dark stone spikes between them and down the back.
for (i = [1 : 3]) let(p = tail[i] + [0, 0, tailR[i] * 0.75]) {
  shard(p, p + [0, 0.6, 2.8 - i * 0.2], 0.65, crystalHi);
  for (s = [-1, 1]) shard(p + [s * 0.6, 0.4, 0], p + [s * 0.9, 1.2, 1.9 - i * 0.2], 0.5, crystal);
}
for (p = [[0, 5.8, 21.4], [0, 7.4, 19.2], [0, 10.4, 13.6], [0, 13.6, 12.8]]) spike(p, [0, 1.6, 2], 0.8, 0.08, stone);
// Fan fin: a grey leaf standing along the tail tip (the drawing's horizontal is its depth), dark veins fanning on both
// faces, a crystal cluster on top.
FAN_Y = 2.4;
fanPts = [[14.6, 19.4], [13.4, 22.6], [13.3, 26.6], [14.4, 29.4], [16.4, 31], [18.6, 31.2], [20.5, 29.6], [21.4, 26.6],
          [21.2, 22.6], [20, 19.6], [18.2, 17.8], [16.2, 18]];
translate([0, FAN_Y, 0]) rotate([0, 0, 90]) {
  slab(fanPts, 1.8, fanGrey, inset = 1.2);
  for (s = [-1, 1]) for (t = [[13.8, 25], [14.4, 28.6], [16.4, 30.6], [19.2, 30.6], [21, 27], [21, 22.6], [19.6, 19.6]])
    color(stoneDk) hull() { translate([17.6, s * 0.72, 21]) sphere(0.3, $fn = 6); translate([t[0], s * 0.4, t[1]]) sphere(0.22, $fn = 6); }
  shard([18.4, 0, 25.4], [20.6, 0, 31.4], 1, crystalHi);
  shard([18.8, 0.4, 24.6], [21.4, 0.4, 29.4], 0.8, crystal);
  shard([18, -0.4, 25.6], [19.2, -0.4, 31], 0.7, crystalDk);
}

// ---------- crystal sail: a fan of shards standing along the spine, a big dark stone set in it, grey stones at its base
// A shard's base sits on the back (yb(z): the back's depth at that height, a little inside); its tip leans the way
// the drawing's does, the drawing's horizontal becoming depth. The drawn depth only spreads the shards a little in x.
function yb(z) = 1.0 + (25.6 - z) * 1.1 - 0.8;
function SB(s) = [(s[5] - 1.75) * 0.32, yb(s[4]), s[4]];
function ST(s) = [(s[2] - 1.75) * 0.75, yb(s[4]) + (s[0] - s[3]) * 0.62, s[1]];
sail = [ // [tip sheet x, tip z, tip depth, base sheet x, base z, base depth, radius, shade]
  [-5.6, 32.4, -1, -0.6, 25, -2, 1.1, 1], [-3.6, 36.6, 0, 0, 25.6, -1, 1.25, 0], [-0.8, 38.8, 2, 0.6, 25.4, 0, 1.3, 2],
  [1.8, 40.2, 1, 1.4, 25.2, 1, 1.35, 1], [4.4, 39.6, 3, 2.2, 24.6, 2, 1.3, 0], [6.8, 37.6, 2, 3, 24, 3, 1.25, 2],
  [8.8, 34.4, 4, 3.8, 23.4, 4, 1.2, 1], [9.8, 30.8, 5, 4.4, 22.6, 5, 1.1, 0], [9.2, 27.4, 6, 5, 21.6, 6, 1, 2],
  [-2.2, 31, -2.5, 0, 25.4, -2, 0.9, 2], [6.2, 33.2, 0, 3.2, 23.8, 1.5, 0.95, 1],
  [7.6, 30, 6, 4, 22.6, 5.5, 0.9, 1], [-0.6, 35, 4, 1, 25, 2.5, 0.95, 1]];
for (s = sail) shard(SB(s), ST(s), s[6] * 1.45, s[7] == 0 ? crystalDk : s[7] == 1 ? crystal : crystalHi);
mirror_x() {
  color(stoneDk) translate([0.9, 1.2, 32.2]) scale([1.5, 2.4, 3]) sphere(1, $fn = 16);
  color(stone) translate([1.6, 0.6, 33.2]) scale([1, 1.4, 1.6]) sphere(1, $fn = 12);
}
for (b = [[1.7, 25.6, 1.3], [2.1, 24.2, 1.4], [1.9, 22.6, 1.2]]) mirror_x() ell([b[2] * 0.85, b[2], b[2] * 0.85], [b[0], yb(b[1]) + 0.3, b[1]], b[2] > 1.25 ? stone : stoneHi);
ell([1.2, 1.2, 1], [0, yb(22.8) + 1.6, 22.8], stoneHi);

// ---------- back: a glowing gem and grey stones (the back art)
color(stoneDk) translate([0, 8.6, 16.8]) scale([1.4, 0.8, 1.6]) sphere(1, $fn = 14);
color(gem) translate([0, 9.1, 16.8]) scale([0.95, 0.55, 1.15]) sphere(1, $fn = 12);
for (p = [[1.9, 8.1, 15.2], [-1.9, 8.1, 15.2], [0, 8.8, 14.4]]) ell([1.05, 0.9, 1], p, stone);
