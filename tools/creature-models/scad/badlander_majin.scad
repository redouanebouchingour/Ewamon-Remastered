// Badlander Majin: the outlaw badger turned demon. Badlander's body and pose (this file is a copy of
// scad/badlander.scad, changed only where the Majin art changes it): black fur split by glowing red cracks, burning
// red eyes and a fanged snarl, no wheat stalk; the bandana's knot streams up as flame; the bandolier glows like
// embers; a red ring burnt into the hat; spiky black fur over the shoulders and on the forearms (no bracers); black
// paws with dark claws; small flames at the lasso's ends.
//
// Checklist (sheet frame as Badlander's: height 40, feet z = 0, the figure's axis at sheet x -2.5):
//   face       all dark: charcoal skull [0.18, 0.15, 0.15], a grey-black muzzle [0.28, 0.24, 0.23] and chin ruff, the
//              dark nose at sx -12..-11 z 29; a snarl: the mouth open along the muzzle's side from the nose back to
//              sx -7.5 with rows of cream teeth [0.75, 0.63, 0.51] top and bottom (z 26.5..29); red glowing cracks
//              from the near eye down the cheek (sx -7..-5, z 29..31)
//   eyes       BOTH visible, burning red-orange [0.88, 0.33, 0.20] slanted slits: near sx -8 z 31.8, far sx -12 z 31.5
//   hat        dark [0.28, 0.24, 0.23] (the art's hat is greyer than the fur), a glowing red ring with four ticks on
//              the crown's front (sx -12..-9, z 35..38)
//   bandana    the red band round the neck and the knot (sx 1..3.5 z 33..35) stay; the chest triangle is gone; three
//              flame tongues stream from the knot up and right to sx 11 z 40 and sx 10 z 36.5, red [0.72, 0.15, 0.17]
//              at the root, orange [0.88, 0.33, 0.20] at the tips
//   bandolier  the two crossed straps glow: red with an orange core, cream cartridge bands across
//   mantle     black shaggy fur [0.18, 0.15, 0.15] with dark grey streaks, longer spiky tufts, a spray of them out
//              over the near shoulder (sx 5..16, z 20..31) and the far one
//   arms       black fur forearms with red glowing veins and spiky tufts at the elbows (no bracers), blue-grey
//              sleeves still showing at the upper arms; black paws, dark grey claws
//   lower      as Badlander: blue-grey shirt strips, belt and buckle, tan trousers, dark boots, tan holster, the lasso
//              (small orange flames at its loose ends), the tattered duster with its patches
//   glow       the eyes, the cracks, the strap cores, the hat ring and the flame tongues glow; under 10 %
include <lib.scad>
// a little coarser than lib.scad's default: the hulking outfit has many parts (keeps it under 25k triangles)
$fa = 11;
$fs = 0.9;

furDk = [0.18, 0.15, 0.15];
muzzleC = [0.28, 0.24, 0.23];
hat = [0.28, 0.25, 0.22];
hatBand = [0.46, 0.42, 0.38];
mantle = [0.18, 0.15, 0.15];
mantleHi = [0.35, 0.31, 0.30];
shirt = [0.25, 0.27, 0.30];
cream = [0.72, 0.62, 0.49];   // the cartridges and the gun's grip
teeth = [0.75, 0.63, 0.51];
mouthC = [0.25, 0.02, 0.03];
leather = [0.40, 0.33, 0.27];
belt = [0.53, 0.43, 0.33];
pants = [0.53, 0.43, 0.33];
boot = [0.17, 0.13, 0.13];
cuff = [0.33, 0.26, 0.23];
paw = [0.18, 0.15, 0.15];
claw = [0.42, 0.39, 0.36];
buckleC = [0.64, 0.58, 0.50];
red = [0.53, 0.17, 0.20, NOGLOW];
strapR = [0.72, 0.15, 0.17, NOGLOW];
ember = [0.88, 0.33, 0.20, GLOW];
crack = [0.85, 0.12, 0.15, GLOW];
rope = [0.56, 0.50, 0.38];
patch = [0.43, 0.41, 0.39];
capeC = [0.47, 0.39, 0.30];
holsterC = [0.63, 0.52, 0.40];
steel = [0.52, 0.47, 0.43];
eyeRed = [0.95, 0.30, 0.18, GLOW];
nose = [0.11, 0.07, 0.07];
black = [0.08, 0.05, 0.05];

// a small ellipsoid with fewer facets than lib.scad's ell()
module sm(r, p, c, fn = 10) { color(c) translate(p) scale(r) sphere(1, $fn = fn); }

SX0 = -2.5;
function fs(sx, z, y = 0) = fromSheet(sx - SX0, z, y);
module ppc(d = 0) { pp(d) translate([-SX0, 0, 0]) children(); }

// Brow ridge over an eye at p (size s, same yaw), overhanging its front; the inner end drops `drop` (share of s)
// towards the nose so the face scowls.
module brow(p, s, drop, c, yaw = 0) {
  color(c) translate(p) rotate([0, 0, yaw]) hull() {
    translate([s * 1.0, s * 0.1, s * 0.8]) scale([s * 0.55, s * 0.62, s * 0.42]) rotate([0, 90, 0]) sphere(1, $fn = 12);
    translate([-s * 0.8, -s * 0.12, s * (0.7 - drop)]) scale([s * 0.55, s * 0.62, s * 0.4]) rotate([0, 90, 0]) sphere(1, $fn = 12);
    translate([s * 0.1, s * 0.2, s * 0.95]) scale([s * 1.05, s * 0.75, s * 0.5]) rotate([0, 90, 0]) sphere(1, $fn = 12);
  }
}

// A fur lobe or cloth tatter hanging from p: wide (w) along the edge, thin across, `len` long down to a blunt tip.
// `a` turns it round Z so its outer face looks along (sin a, -cos a); `tilt` swings its tip outwards.
module tuft(p, a, len, w, c, tilt = 15, th = 0.6) {
  color(c) translate(p) rotate([0, 0, a]) rotate([-tilt, 0, 0]) hull() {
    scale([w, th, 0.9]) sphere(1, $fn = 7);
    translate([0, 0, -len]) scale([w * 0.5, th * 0.6, 0.45]) sphere(1, $fn = 5);
  }
}

// A paw: a black furry hand with four thick fingers and long curved dark claws, the fingers and claws pointing
// along `dir` (a turn about Z, then `down` degrees below the horizontal).
module paw(p, yaw, down) {
  translate(p) rotate([0, 0, yaw]) rotate([down, 0, 0]) {
    color(paw) scale([2.9, 2.4, 2.5]) sphere(1, $fn = 12);
    for (k = [0 : 3]) {
      x = -1.8 + k * 1.2;
      color(paw) hull() { translate([x, -1.4, 0]) sphere(0.75, $fn = 8); translate([x * 1.05, -3.0, -0.4]) sphere(0.6, $fn = 8); }
      // the claw: out of the fingertip, curving down
      color(claw) hull() { translate([x * 1.05, -3.3, -0.4]) sphere(0.42, $fn = 6); translate([x * 1.08, -4.6, -0.9]) sphere(0.28, $fn = 6); }
      color(claw) hull() { translate([x * 1.08, -4.6, -0.9]) sphere(0.28, $fn = 6); translate([x * 1.1, -5.3, -2.2]) sphere(0.08, $fn = 4); }
    }
  }
}

// Glowing red veins laid flush on a limb capsule (p1, p2, radii r1, r2): thin forking bars cut to the grown surface.
module veins(p1, p2, r1, r2, seed) {
  color(crack) intersection() {
    hull() { translate(p1) sphere(r1 + 0.18); translate(p2) sphere(r2 + 0.18); }
    for (k = [0 : 3]) let(t = 0.15 + k * 0.23, p = p1 + (p2 - p1) * t, a = (seed * 77 + k * 53) % 360)
      translate(p) rotate([0, 0, a]) rotate([(k % 2 == 0 ? 35 : -40), 0, 0]) cube([0.32, 12, 3.0 + (k % 2) * 1.2], center = true);
  }
}

// ---- legs: baggy trousers in a wide stance, dark boots with lighter cuffs and spurs
limb([-4.5, -1.0, 12.5], [-7.6, -4.0, 6.0], 3.9, 3.2, pants);
// the near leg bends its knee in towards the middle, the boot set out to the right
chain([[4.5, -0.5, 12.5], [2.6, -3.4, 7.6], [7.4, -1.2, 4.6]], [3.9, 3.4, 2.8], pants);
module outlawBoot(ankle, toe, heel, spurAt) {
  blob([[[2.4, 2.4, 2.4], ankle], [[2.2, 2.0, 1.9], toe], [[2.1, 2.1, 2.1], heel], [[2.5, 2.5, 1.2], ankle + [0, 0, 3.2]]], boot);
  color(cuff) translate(ankle + [0, 0, 4.6]) scale([2.9, 2.8, 1]) cylinder(h = 1.4, r = 1, center = true, $fn = 20);
  color(steel) translate(ankle + [0, 0, 0.6]) scale([2.65, 2.65, 1]) cylinder(h = 0.5, r = 1, center = true, $fn = 20);
  color(steel) translate(spurAt) rotate([90, 0, 30]) cylinder(h = 0.5, r = 1.2, center = true, $fn = 6);
}
outlawBoot([-7.6, -4.0, 2.5], [-9.4, -6.4, 2.1], [-5.0, -2.4, 2.3], [-2.8, -1.2, 3.6]);
outlawBoot([8.1, -1.0, 2.5], [13.4, 0.6, 2.0], [6.5, -1.6, 2.3], [5.0, -2.2, 3.6]);

// ---- torso: hunched; pelvis to a chest leaning forward, in the blue-grey shirt
blob([[[8.0, 6.5, 3.5], [0, 0, 14.5]], [[9.6, 7.2, 5.0], [0, -2.0, 26]]], shirt);
// the ragged shirt strips hanging round the belt at the lower front, a gap at the buckle
for (q = [[-60, 5.0], [-40, 6.4], [-20, 5.6], [-4, 4.4], [30, 5.4], [48, 6.4], [66, 4.8]])
  tuft([8.3 * sin(q[0]), -7.0 * cos(q[0]), 16.8], q[0], q[1], 1.9, shirt, 8, 0.45);

// ---- belt and buckle
color(belt) translate([0, -0.2, 14.2]) scale([8.5, 6.9, 1]) cylinder(h = 2.8, r = 1, center = true, $fn = 36);
color(buckleC) translate([1.2, -7.0, 14.2]) rotate([0, 0, 8]) difference() {
  cube([3.0, 0.9, 2.6], center = true);
  cube([2.0, 1.2, 1.6], center = true);
}
color(leather) translate([1.2, -7.1, 14.2]) rotate([0, 0, 8]) cube([0.5, 0.8, 1.6], center = true);

// ---- mantle: a shaggy fur cape over both shoulders (a soft dome), its edge ragged with blunt lobes, and its fur
// falling over the whole chest
module mantleCap(g = 0) intersection() {
  translate([0.5, 2.0, 23.6]) scale([15.6 + g, 8.8 + g, 8.0 + g]) sphere(1, $fn = 24);
  translate([0, 0, 21.6 + 20]) cube(40, center = true);
}
module chestFur(g = 0) intersection() {
  hull() for (e = [[[8.4 + g, 6.8 + g, 3.5 + g], [0, -0.3, 14.5]], [[10.0 + g, 7.6 + g, 5.0 + g], [0, -2.3, 26]]]) translate(e[1]) scale(e[0]) sphere(1, $fn = 20);
  translate([0, -20, 24.4]) cube([26, 30, 10.4], center = true);
}
color(mantle) mantleCap();
color(mantle) chestFur();
// a rounded yoke of fur over the top of the chest and the base of the neck
sm([10.0, 6.4, 3.2], [0, -0.5, 28.4], mantle, 18);
// the ragged edge round the sides and back: longer, spikier lobes of mixed length, a few dark grey streaks
for (a = [44 : 15 : 316]) {
  k = round((a - 44) / 15);
  tuft([0.5 + 15.0 * sin(a), 2.0 - 8.5 * cos(a), 22.4 + 0.6 * (k % 2)], a, 3.4 + 2.0 * (k % 2) + (k % 3 == 2 ? 1.6 : 0), 2.2,
    k % 5 == 1 ? mantleHi : mantle, 16, 0.7);
// the spray of spiky fur over each shoulder and upper arm, splaying out and down (bigger on the near side)
for (q = [[13.5, -2.5, 29.0, 60, 6.0, 55], [15.5, -1.0, 27.0, 85, 6.5, 50], [15.0, -3.5, 25.5, 70, 6.0, 40],
          [16.0, 0.5, 24.0, 100, 5.5, 45], [-14.0, -1.5, 28.0, -75, 5.0, 50], [-15.0, 0.5, 25.5, -95, 5.0, 45]])
  tuft([q[0], q[1], q[2]], q[3], q[4], 2.0, q[4] > 6.2 ? mantleHi : mantle, q[5], 0.6);
}
// the fur over the chest ends ragged at z 19
for (x = [-8.0 : 2.7 : 8.5])
  tuft([x, -8.6 + 0.045 * x * x, 19.8], -x * 3.2, 2.0 + abs(round(x * 1.7)) % 3 * 0.6, 1.7, abs(round(x / 2.1)) % 3 == 1 ? mantleHi : mantle, 12, 0.5);
// shaggy fur over the dome: soft flattened lobes lying on it, pointing down its slope, some blue-grey
for (q = [[150, 28.6], [180, 29.4], [210, 28.6], [120, 27.4], [240, 27.4], [95, 27.2], [265, 27.2], [165, 25.6], [195, 25.8], [135, 25.2], [225, 25.2]])
  let(a = q[0], r = sqrt(max(0, 1 - pow((q[1] - 23.6) / 8.0, 2))))
    tuft([0.5 + 15.6 * r * sin(a), 2.0 - 8.8 * r * cos(a), q[1]], a, 3.0, 2.2, round(q[0] / 15) % 3 == 0 ? mantleHi : mantle, 62, 0.6);
// crossed leather straps laid flush over the back of the mantle, a ring where they meet
color(leather) intersection() {
  mantleCap(0.35);
  translate([0, 10, 27.2]) for (s = [-1, 1]) rotate([0, s * 38, 0]) cube([30, 6, 1.7], center = true);
}
color(buckleC) translate([0, 10.6, 27.4]) rotate([90, 0, 0]) difference() { cylinder(h = 0.6, r = 1.3, center = true, $fn = 12); cylinder(h = 1, r = 0.7, center = true, $fn = 12); }

// ---- bandolier: two straps crossing on the chest fur, laid flush on it, cream cartridges standing up out of them.
// In sheet coordinates (ppc), the wide one from the near shoulder to the far hip, the narrow one crossing it.
strapA = [[3.5, 31.2], [-10.2, 18.6]];
strapB = [[-10.0, 25.0], [1.2, 16.4]];
module band(s, w) {
  d = s[1] - s[0];
  n = [-d[1], d[0]] / norm(d) * w / 2;
  polygon([s[0] + n, s[1] + n, s[1] - n, s[0] - n]);
}
module frontPrism() ppc(0) rotate([90, 0, 0]) linear_extrude(height = 40) children();
color(strapR) intersection() { union() { chestFur(0.45); mantleCap(0.45); } frontPrism() { band(strapA, 2.3); band(strapB, 1.6); } }
// the ember core down the middle of each strap
color(ember) intersection() { union() { chestFur(0.6); mantleCap(0.6); } frontPrism() { band(strapA, 1.0); band(strapB, 0.7); } }
// cartridges: short cream bars across each strap, standing a little proud
color(cream) intersection() {
  union() { chestFur(0.85); mantleCap(0.85); }
  frontPrism() {
    for (t = [0.12 : 0.15 : 0.9]) let(p = strapA[0] + (strapA[1] - strapA[0]) * t, d = strapA[1] - strapA[0])
      translate(p) rotate(atan2(d[1], d[0]) + 90) square([2.9, 0.55], center = true);
    for (t = [0.15 : 0.22 : 0.9]) let(p = strapB[0] + (strapB[1] - strapB[0]) * t, d = strapB[1] - strapB[0])
      translate(p) rotate(atan2(d[1], d[0]) + 90) square([2.1, 0.5], center = true);
  }
}

// ---- near arm (+X, viewer's right): blue sleeve to the elbow, the black furred forearm down-left, the paw hanging in
// front of the hip with its claws down
limb([12.0, 0.0, 26.4], [16.0, -2.0, 22.5], 3.4, 3.1, shirt);
limb([16.0, -2.0, 22.5], [14.0, -8.0, 19.4], 3.1, 2.6, furDk);
for (q = [[0.1, 60], [0.3, 100], [0.5, 140], [0.2, 20]]) tuft([16.0, -2.0, 22.5] + q[0] * [-2.0, -6.0, -3.1] + [1.6, 0.8, 0.8], q[1], 3.0, 1.0, furDk, 70, 0.5);
veins([16.0, -2.0, 22.5], [14.0, -8.0, 19.4], 3.1, 2.6, 0);
paw([13.4, -9.8, 18.2], 20, 40);
// ---- far arm (-X, viewer's left): hanging straight down, claws to the ground
limb([-12.5, 0.5, 25.6], [-10.4, -4.0, 20.0], 3.3, 3.0, shirt);
limb([-10.4, -4.0, 20.0], [-11.5, -6.5, 16.0], 3.0, 2.6, furDk);
for (q = [[0.1, -70], [0.4, -100], [0.2, -130]]) tuft([-10.4, -4.0, 20.0] + q[0] * [-1.1, -2.5, -4.0] + [-1.8, 0.5, 0.6], q[1], 3.0, 1.0, furDk, 70, 0.5);
veins([-10.4, -4.0, 20.0], [-11.5, -6.5, 16.0], 3.0, 2.6, 1);

paw([-11.4, -7.0, 13.6], -10, 62);

// ---- holster with a bone grip, on the near hip behind the paw; a coil of rope behind it
blob([[[2.2, 1.6, 1.6], [12.6, -4.4, 15.4]], [[1.9, 1.5, 1.4], [12.1, -5.4, 10.0]]], holsterC);
limb([12.7, -4.8, 16.2], [13.6, -5.0, 18.4], 0.8, 0.95, cream);
ppc(-2) {
  for (k = [0, 1]) color(rope) translate([10.6 + 0.5 * k, 0.6 * k, 10.5 - 0.4 * k]) rotate([90, 0, 0]) scale([0.5, 0.95, 1]) rotate_extrude($fn = 16) translate([3.6, 0]) circle(0.42, $fn = 6);
  chain([[11.6, 0, 7.5], [12.6, 0.2, 5.8], [12.0, 0.4, 4.6]], [0.4, 0.4, 0.35], rope);
  chain([[10.2, 0.3, 7.2], [9.6, 0.4, 5.4]], [0.4, 0.35], rope);
  // small flames licking at the rope's loose ends
  for (q = [[12.0, 4.6, [0.6, 0, -1.6]], [9.6, 5.4, [-0.5, 0, -1.4]]]) {
    spike([q[0], 0.4, q[1]], q[2], 0.5, 0.05, ember);
    spike([q[0], 0.4, q[1]], [-q[2][0], 0, 1.8], 0.45, 0.05, ember);
  }
}

// ---- cape: a tattered khaki duster draped off the back under the mantle (a flaring shell open at the front), its hem
// ragged and lowest at the middle of the back, grey patches sewn on, its +X edge blown out behind the near arm
module capeOuter(g = 0) hull() {
  translate([0, 2.6, 24]) scale([11.6 + g, 7.6 + g, 2.0]) sphere(1, $fn = 28);
  translate([0, 3.6, 4.0]) scale([14.2 + g, 10.2 + g, 1.0]) sphere(1, $fn = 28);
}
// the hem line: lowest at the middle, tatters pointing down
hemPts = concat([[-20, -1]], [for (i = [0 : 20]) let(x = -16 + i * 1.6) [x, 4.6 + 0.032 * x * x + (i % 2 == 0 ? 0 : 2.4 + (i % 3) * 0.6)]], [[20, -1]]);
module capeCut() rotate([90, 0, 0]) linear_extrude(height = 60, center = true) polygon(hemPts);
color(capeC) difference() {
  capeOuter();
  hull() {
    translate([0, 2.6, 24]) scale([10.9, 6.9, 2.6]) sphere(1, $fn = 28);
    translate([0, 3.6, 4.0]) scale([13.5, 9.5, 1.6]) sphere(1, $fn = 28);
  }
  translate([0, -17.6, 18]) cube(40, center = true);
  capeCut();
}
// grey patches laid flush on the cape's back
for (q = [[6.5, 17, 3.6, 3.6], [0.5, 13.5, 4.2, 4.6], [-4.5, 18.5, 2.6, 3.0], [9.5, 11.5, 2.6, 2.4]])
  color(patch) difference() {
    intersection() { capeOuter(0.15); translate([q[0], 14, q[1]]) cube([q[2], 20, q[3]], center = true); }
    capeOuter();
  }
// darker fold lines down the back
for (x = [-6, 3, 9.5]) color(leather) difference() {
  intersection() { capeOuter(0.1); translate([x, 14, 15]) rotate([0, 6, 0]) cube([0.7, 20, 18], center = true); }
  capeOuter();
}
// the blown-out edge: a tattered flap behind the near arm, out to the viewer's right, with some thickness
ppc(7) slab([[8.5, 24], [12.0, 22.8], [15.5, 20.5], [17.4, 18.0], [18.0, 14.5], [17.8, 10.6], [16.8, 13.8], [16.0, 9.6],
  [15.0, 14.0], [14.0, 10.4], [13.0, 13.8], [12.0, 8.8], [11.0, 13.4], [9.8, 11.6], [8.8, 16]], 2.2, capeC, 0.5);
ppc(5.9) color(patch) translate([14.2, 0, 17.5]) rotate([90, 0, 0]) cylinder(h = 0.6, r = 1.0, center = true, $fn = 10);

// ---- head: Badlander's, low and forward of the shoulders, turned 48 deg to its right (skull centre on the sheet at
// (-5, 31)); all dark, the mouth open in a fanged snarl. Everything inside is in the head's frame.
// a point pushed onto the face's surface (the lower face's ellipsoid, a hair proud)
function onFace(p) = let(c = [0, 0.5, 0.2], r = [4.62, 5.02, 4.42], d = p - c, k = norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]])) c + d / k;
module muzzle(g = 0) blob([[[2.7 + g, 3.0 + g, 2.5 + g], [0, -3.0, -0.9]], [[2.0 + g, 1.8 + g, 1.7 + g], [0, -6.0, -0.5]]]);
translate(fs(-5, 31, -8)) rotate([0, 0, -48]) scale(1.1) {
  // dark skull and brow
  ell([4.4, 4.8, 4.2], [0, 0.5, 0.2], furDk);
  // short blunt grey-black muzzle and the big round dark nose
  color(muzzleC) muzzle();
  sm([1.45, 1.05, 1.05], [0, -7.0, -0.1], nose, 16);
  // the lower face is the muzzle's grey below the eye line, back to the ear
  color(muzzleC) intersection() {
    ell([4.55, 4.95, 4.35], [0, 0.5, 0.2]);
    translate([0, -3.5, 0.55]) rotate([-12, 0, 0]) translate([-10, -10, -20]) cube([20, 14, 20]);
  }
  // shaggy dark cheek ruff flaring back, spikier than Badlander's
  mirror_x() {
    for (k = [0 : 3]) tuft([3.4, 0.2 + k * 0.6, 0.4 - k * 1.0], 115, 1.9 - k * 0.15, 1.2, k % 2 == 0 ? muzzleC : furDk, 62, 0.55);
  }
  // the snarl: the mouth open along each side of the muzzle, dark red inside, cream fangs top and bottom
  mirror_x() {
    color(mouthC) translate([1.3, -4.7, -1.85]) rotate([0, 0, 22]) scale([0.9, 2.4, 0.8]) sphere(1, $fn = 12);
    // the teeth stand along the muzzle's side, which runs from x 1.0 at the front to 2.5 at the back
    for (k = [0 : 4]) let(y = -6.4 + k * 0.85, x = 2.47 + (y + 3) * 0.42 - 0.1) {
      spike([x + 0.25, y, -0.95], [0.1, 0, -1.0 - (k % 2) * 0.35], 0.36, 0.05, teeth);
      if (k < 4) spike([x + 0.25, y + 0.4, -2.55], [0.1, 0, 0.9 + (k % 2) * 0.25], 0.33, 0.05, teeth);
    }
  }
  // the dark lower jaw dropped open, the shaggy chin ruff below it
  blob([[[2.2, 2.0, 0.8], [0, -3.6, -2.7]], [[1.3, 1.2, 0.6], [0, -5.8, -2.4]]], furDk);
  blob([[[2.6, 2.4, 1.6], [0, -2.0, -3.3]], [[1.4, 1.3, 1.0], [0, -3.8, -3.5]]], muzzleC);
  for (q = [[-1.4, -2.0], [0, -3.0], [1.4, -2.0], [-0.6, -3.9], [0.8, -3.8], [2.2, -1.0], [-2.2, -1.0]])
    tuft([q[0], q[1], -3.9], atan2(q[0], -q[1]), 1.5, 1.0, muzzleC, 12, 0.6);
  // glowing red cracks from each eye down the cheek and back, short strokes laid on the face's surface
  mirror_x() for (seg = [[[2.7, -3.0, 0.5], [3.6, -1.6, -0.6]], [[3.6, -1.6, -0.6], [3.4, -1.9, -2.2]],
                         [[3.6, -1.6, -0.6], [4.2, 0.2, -0.1]], [[3.4, -1.9, -2.2], [2.6, -2.9, -3.0]], [[2.9, -2.6, 2.4], [3.6, -1.2, 2.2]]])
    color(crack) hull() { translate(onFace(seg[0])) sphere(0.24, $fn = 6); translate(onFace(seg[1])) sphere(0.2, $fn = 6); }
  // the burning red slit eyes glaring under heavy brows
  mirror_x() {
    eye([2.15, -3.6, 1.4], 0.8, iris = eyeRed, sclera = eyeRed, pupil = [0.25, 0.02, 0.03], yaw = 50, lid = 0.45, lid_tilt = 28, lid_c = furDk, slit = 0.3);
    brow([2.15, -3.6, 1.4], 0.85, 0.5, furDk, 50);
  }
  // small round ear under the brim at the back, cream inside
  mirror_x() { sm([1.3, 0.8, 1.3], [3.0, 1.9, 3.3], furDk, 12); sm([0.8, 0.4, 0.85], [3.1, 1.4, 3.3], cream, 10); }
  // hat: brim tipped forward over the eyes with curled-up sides, a leaning creased crown with a lighter band
  translate([0, -2.6, 3.3]) rotate([10, 0, 0]) scale([1.08, 1.08, 1.12]) {
    color(hat) mirror_x() intersection() {
      translate([0, -14, -3]) cube([16, 28, 8]);
      rotate([0, -14, 0]) difference() {
        scale([7.4, 8.2, 1]) cylinder(h = 0.8, r = 1, center = true, $fn = 44);
        scale([3.6, 3.4, 1]) cylinder(h = 2, r = 1, center = true, $fn = 28);
      }
    }
    color(hat) translate([0, 0, 0.2]) scale([4.0, 3.8, 1]) cylinder(h = 1.2, r = 1, center = true, $fn = 28);
    color(hat) difference() {
      hull() {
        translate([0, 0, 0.6]) scale([3.9, 3.7, 1]) cylinder(h = 1, r = 1, $fn = 28);
        translate([0, -0.6, 4.2]) scale([3.3, 3.2, 1.3]) sphere(1, $fn = 24);
      }
      // the crease along the top of the crown and the pinch dents at its front
      translate([0, -0.6, 5.8]) scale([0.8, 3.6, 1.0]) sphere(1, $fn = 12);
      mirror_x() translate([3.4, -3.0, 4.0]) scale([0.8, 1.2, 1.4]) sphere(1, $fn = 10);
    }
    color(hatBand) translate([0, 0, 0.7]) scale([4.05, 3.85, 1]) cylinder(h = 1.2, r = 1, $fn = 28);
    // the red ring burnt into the crown's front, four ticks round it
    color(ember) intersection() {
      hull() {
        translate([0, 0, 0.6]) scale([4.05, 3.85, 1]) cylinder(h = 1, r = 1, $fn = 28);
        translate([0, -0.6, 4.2]) scale([3.45, 3.35, 1.45]) sphere(1, $fn = 24);
      }
      rotate([0, 0, 40]) translate([0, -2, 3.0]) rotate([90, 0, 0]) linear_extrude(height = 6) union() {
        difference() { circle(1.2, $fn = 20); circle(0.85, $fn = 20); }
        for (a = [45 : 90 : 315]) rotate(a) translate([1.45, 0]) square([0.6, 0.26], center = true);
      }
    }
  }
}
// the bandana's band round the neck under the head
color(red) translate(fs(-2, 28.2, -5)) rotate([0, 0, -48]) rotate([18, 0, 0]) scale([4.8, 4.4, 1]) cylinder(h = 2.0, r = 1, center = true, $fn = 24);

// ---- bandana: no triangle now; the knot high at the back-left of the neck, its tails streaming up as three flames
knot = [5.5, -2.5, 33.6];
sm([1.5, 1.3, 1.3], knot, red, 12);
limb(knot, [3.0, -3.5, 32.2], 1.1, 1.0, red);
// each flame: a red root out of the knot, an orange glowing tongue flickering up to a point
module flame(pts, rs) {
  chain([pts[0], pts[1]], [rs[0], rs[1]], strapR);
  chain([for (i = [1 : len(pts) - 1]) pts[i]], [for (i = [1 : len(rs) - 1]) rs[i]], ember);
}
flame([knot, [8.0, -1.5, 35.8], [9.6, -0.6, 38.0], [11.2, 0.2, 39.0], [14.0, 1.0, 40.2]], [1.0, 0.85, 0.65, 0.45, 0.12]);
flame([knot, [8.4, -1.8, 34.4], [10.6, -1.0, 35.6], [12.2, -0.4, 35.2], [14.4, 0.2, 36.4]], [0.9, 0.75, 0.55, 0.4, 0.12]);
flame([knot, [6.8, -2.6, 36.0], [7.2, -2.4, 38.0], [8.6, -2.0, 39.6]], [0.8, 0.6, 0.4, 0.1]);
spike([10.6, -1.0, 35.6], [0.8, 0.2, -1.2], 0.35, 0.05, ember);
spike([9.6, -0.6, 38.0], [1.4, 0.2, 0.2], 0.35, 0.05, ember);
