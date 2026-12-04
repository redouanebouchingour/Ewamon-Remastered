// Badlander: Dustcub grown into a hulking outlaw badger. Hunched forward with the head low, turned to its right and
// in near profile under a battered hat tipped over the eyes; a red bandana knotted high at the back-left of the neck;
// a huge shaggy fur mantle over the shoulders; a blue-grey shirt; a bullet bandolier from the left shoulder down
// across the chest to the right hip; leather bracers on both forearms over grey clawed paws hanging low; a belt with
// a square buckle; a holstered gun on the left hip in front, a coil of rope behind it; baggy tan trousers over dark
// spurred boots in a wide stance; a tattered duster cape off the back, blown out to the viewer's right.
//
// Checklist (sheet frame: height 40, feet z = 0; the art's box centre is sheet x 0, the figure's own axis sits at
// sheet x -2.5 and is modelled at scad x = 0 (fs() / ppc() take that off); sheet x ~ 0.866 x + 0.5 y at 30 deg):
//   hat        dark M1 [0.19, 0.15, 0.15]: crown sx -12.4..-3.8 z 35..39.9 leaning forward, lighter band, brim
//              sx -15.9..0.9 tipped forward (front edge z 33, back edge z 36.8)
//   head       broad badger head, low and forward of the shoulders, turned to its right: sx -14..-1 z 27..34; a
//              short BLUNT cream muzzle [0.77, 0.68, 0.56] ending in a big round dark nose (sx -13.6..-11.5,
//              z 29.5..31); a dark stripe from the eye down the side of the muzzle to the nose; broad cream cheeks
//              flaring back into a shaggy ruff (sx -6..-1, z 28..33); a shaggy cream chin ruff down to z 27; dark
//              crown and brow under the hat; small round dark ear with a cream rim at sx -4..-2.5 z 33..35
//   eyes       amber [0.93, 0.58, 0.18] slit eyes glaring under a heavy dark brow: the near one at sx -9.5 z 32.5,
//              about 1.5 x 1 units; the far one is hidden by the muzzle in the art but modelled
//   mouth      a hard dark frown from under the nose back to sx -7 z 28.5; red scar strokes on the muzzle top
//              (sx -12..-10, z 30.5..32.3); a wheat stalk out of the near corner down-left to sx -16.5 z 26.5
//   bandana    M2 red [0.47, 0.17, 0.20]: band high round the neck, triangle on the chest sx -10..-1.6 z 28 to the
//              tip (-6.5, 22); knot at the back-left of the neck sx 1..3.5 z 33..35 with two flaps up to the right
//   mantle     shaggy brown-grey fur over both shoulders sx -15..12.6 z 18..33 (soft surface, a ragged edge of blunt
//              lobes, blue-grey streaks), the fur falling over the whole chest down to z 18
//   shirt      blue-grey [0.25, 0.27, 0.30]: upper arms (near sx 8..14 z 21..28, far sx -15..-8 z 17..26) and
//              ragged strips hanging round the belt at the lower front sx -9..7 z 9.5..17
//   bandolier  leather [0.40, 0.33, 0.27]: a wide strap from the near shoulder (3.5, 31) across the chest to the far
//              hip (-10, 18.5) and a narrower one crossing it from (-10, 25) to the near hip (1, 16.5), both with
//              cream cartridges; on the back the two straps cross in an X over the mantle
//   belt       leather z 12.5..15.5 sx -10.5..3.9, square tan buckle at sx -6.5..-3.4 z 12.6..15.1
//   arms       near (viewer's right): sleeve to the elbow at sx 10..14 z 21, bracer [0.48, 0.35, 0.27] from there
//              down-left to the wrist sx 5.5 z 18, grey paw [0.43, 0.41, 0.39] sx 2..9 z 15..19.5 in front of the
//              hip with four long curved cream claws down-left to z 13; far (viewer's left): bracer sx -17.9..-13
//              z 16..21, paw sx -18..-13.6 z 9.8..16.6, claws curling down
//   holster    light tan [0.63, 0.52, 0.40] on the near hip sx 5..9.5 z 9..16 behind the paw, bone grip up at (7.3, 16.5)
//   lasso      olive rope loops on the near hip behind the holster sx 7.9..13.2 z 4.6..15
//   legs       tan trousers [0.53, 0.43, 0.33] sx -12.4..7 z 4..13, baggy; boots [0.17, 0.13, 0.13] with lighter
//              brown cuffs: far boot sx -14.5..-6.5 toe left with a steel spur at the heel, near boot sx 3.3..10.1
//   cape       tattered brown duster [0.47, 0.39, 0.30] off the back down to z 5, grey patches, its right edge
//              blown out to sx 18.2 z 11..24 (a tattered flap with some thickness behind the near arm)
//   back       the cape fills the back, the mantle and the crossed straps over it, the knot's flaps at the left, the
//              far arm hanging at the right, the lasso at the left hip. The back art puts the holster on the other
//              hip; the front view wins.
//   glow       nothing glows (the sheet lists no GLOWS; NOGLOW on the amber eye)
include <lib.scad>
// a little coarser than lib.scad's default: the hulking outfit has many parts (keeps it under 25k triangles)
$fa = 10;
$fs = 0.8;

furDk = [0.25, 0.19, 0.18];
hat = [0.19, 0.15, 0.15];
hatBand = [0.37, 0.33, 0.30];
mantle = [0.31, 0.25, 0.22];
mantleHi = [0.33, 0.35, 0.38];
shirt = [0.25, 0.27, 0.30];
cream = [0.72, 0.62, 0.49];   // a shade under the sheet's [0.77, 0.68, 0.56]: the game light washes it to white
leather = [0.40, 0.33, 0.27];
bracer = [0.48, 0.35, 0.27];
belt = [0.53, 0.43, 0.33];
pants = [0.53, 0.43, 0.33];
boot = [0.17, 0.13, 0.13];
cuff = [0.33, 0.26, 0.23];
paw = [0.43, 0.41, 0.39];
claw = [0.64, 0.58, 0.50];
red = [0.47, 0.17, 0.20, NOGLOW];
rope = [0.56, 0.50, 0.38];
patch = [0.43, 0.41, 0.39];
capeC = [0.47, 0.39, 0.30];
holsterC = [0.63, 0.52, 0.40];
steel = [0.52, 0.47, 0.43];
amber = [0.93, 0.58, 0.18, NOGLOW];
nose = [0.11, 0.07, 0.07];
black = [0.08, 0.05, 0.05];
scar = [0.62, 0.27, 0.27];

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
    scale([w, th, 0.9]) sphere(1, $fn = 8);
    translate([0, 0, -len]) scale([w * 0.5, th * 0.6, 0.45]) sphere(1, $fn = 6);
  }
}

// A paw: a furry grey hand with four thick fingers and long curved cream claws, the fingers and claws pointing
// along `dir` (a turn about Z, then `down` degrees below the horizontal).
module paw(p, yaw, down) {
  translate(p) rotate([0, 0, yaw]) rotate([down, 0, 0]) {
    color(paw) scale([2.9, 2.4, 2.5]) sphere(1, $fn = 16);
    for (k = [0 : 3]) {
      x = -1.8 + k * 1.2;
      color(paw) hull() { translate([x, -1.4, 0]) sphere(0.75, $fn = 8); translate([x * 1.05, -3.0, -0.4]) sphere(0.6, $fn = 8); }
      // the claw: out of the fingertip, curving down
      color(claw) hull() { translate([x * 1.05, -3.3, -0.4]) sphere(0.42, $fn = 6); translate([x * 1.08, -4.6, -0.9]) sphere(0.28, $fn = 6); }
      color(claw) hull() { translate([x * 1.08, -4.6, -0.9]) sphere(0.28, $fn = 6); translate([x * 1.1, -5.3, -2.2]) sphere(0.08, $fn = 4); }
    }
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
color(claw) translate([1.2, -7.0, 14.2]) rotate([0, 0, 8]) difference() {
  cube([3.0, 0.9, 2.6], center = true);
  cube([2.0, 1.2, 1.6], center = true);
}
color(leather) translate([1.2, -7.1, 14.2]) rotate([0, 0, 8]) cube([0.5, 0.8, 1.6], center = true);

// ---- mantle: a shaggy fur cape over both shoulders (a soft dome), its edge ragged with blunt lobes, and its fur
// falling over the whole chest
module mantleCap(g = 0) intersection() {
  translate([0.5, 2.0, 23.6]) scale([15.6 + g, 8.8 + g, 8.0 + g]) sphere(1, $fn = 30);
  translate([0, 0, 21.6 + 20]) cube(40, center = true);
}
module chestFur(g = 0) intersection() {
  blob([[[8.4 + g, 6.8 + g, 3.5 + g], [0, -0.3, 14.5]], [[10.0 + g, 7.6 + g, 5.0 + g], [0, -2.3, 26]]]);
  translate([0, -20, 24.4]) cube([26, 30, 10.4], center = true);
}
color(mantle) mantleCap();
color(mantle) chestFur();
// a rounded yoke of fur over the top of the chest and the base of the neck
ell([10.0, 6.4, 3.2], [0, -0.5, 28.4], mantle);
// the ragged edge round the sides and back: blunt lobes of mixed length, a few blue-grey streaks
for (a = [44 : 12 : 316]) {
  k = round((a - 44) / 12);
  tuft([0.5 + 15.0 * sin(a), 2.0 - 8.5 * cos(a), 22.4 + 0.6 * (k % 2)], a, 2.6 + 1.6 * (k % 2) + (k % 3 == 2 ? 1.2 : 0), 2.4,
    k % 5 == 1 ? mantleHi : mantle, 12, 0.7);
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
color(claw) translate([0, 10.6, 27.4]) rotate([90, 0, 0]) difference() { cylinder(h = 0.6, r = 1.3, center = true, $fn = 12); cylinder(h = 1, r = 0.7, center = true, $fn = 12); }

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
color(leather) intersection() { union() { chestFur(0.45); mantleCap(0.45); } frontPrism() { band(strapA, 2.3); band(strapB, 1.6); } }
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

// ---- near arm (+X, viewer's right): blue sleeve to the elbow, the leather bracer down-left, the paw hanging in
// front of the hip with its claws down
limb([12.0, 0.0, 26.4], [16.0, -2.0, 22.5], 3.4, 3.1, shirt);
limb([16.0, -2.0, 22.5], [14.0, -8.0, 19.4], 3.1, 2.6, bracer);
for (t = [0.25, 0.7]) color(leather) translate([16.0, -2.0, 22.5] + t * [-2.0, -6.0, -3.1]) rotate([62, 0, -18]) cylinder(h = 0.7, r = 3.2 - t * 0.5, center = true, $fn = 16);
paw([13.4, -9.8, 18.2], 20, 40);
// ---- far arm (-X, viewer's left): hanging straight down, claws to the ground
limb([-12.5, 0.5, 25.6], [-10.4, -4.0, 20.0], 3.3, 3.0, shirt);
limb([-10.4, -4.0, 20.0], [-11.5, -6.5, 16.0], 3.0, 2.6, bracer);
for (z = [17.2, 19.2]) color(leather) translate([-11.0, -5.4 + (z - 17.2) * 0.4, z]) rotate([10, 0, 0]) scale([1.04, 1.04, 1]) cylinder(h = 0.7, r = 2.7 + (z - 17.2) * 0.12, center = true, $fn = 16);
paw([-11.4, -7.0, 13.6], -10, 62);

// ---- holster with a bone grip, on the near hip behind the paw; a coil of rope behind it
blob([[[2.2, 1.6, 1.6], [12.6, -4.4, 15.4]], [[1.9, 1.5, 1.4], [12.1, -5.4, 10.0]]], holsterC);
limb([12.7, -4.8, 16.2], [13.6, -5.0, 18.4], 0.8, 0.95, cream);
ppc(-2) {
  for (k = [0, 1]) color(rope) translate([10.6 + 0.5 * k, 0.6 * k, 10.5 - 0.4 * k]) rotate([90, 0, 0]) scale([0.5, 0.95, 1]) rotate_extrude($fn = 20) translate([3.6, 0]) circle(0.42, $fn = 8);
  chain([[11.6, 0, 7.5], [12.6, 0.2, 5.8], [12.0, 0.4, 4.6]], [0.4, 0.4, 0.35], rope);
  chain([[10.2, 0.3, 7.2], [9.6, 0.4, 5.4]], [0.4, 0.35], rope);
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

// ---- head: low and forward of the shoulders, turned 48 deg to its right so the blunt badger muzzle points at the
// viewer's left in near profile (skull centre on the sheet at (-5, 31)). Everything inside is in the head's frame.
module muzzle(g = 0) blob([[[2.7 + g, 3.0 + g, 2.5 + g], [0, -3.0, -0.9]], [[2.0 + g, 1.8 + g, 1.7 + g], [0, -6.0, -0.5]]]);
translate(fs(-5, 31, -8)) rotate([0, 0, -48]) scale(1.1) {
  // dark skull and brow
  ell([4.4, 4.8, 4.2], [0, 0.5, 0.2], furDk);
  // short blunt cream muzzle and the big round dark nose
  color(cream) muzzle();
  sm([1.45, 1.05, 1.05], [0, -7.0, -0.1], nose, 16);
  // the whole lower face is cream below the eye line, back to the ear
  color(cream) intersection() {
    ell([4.55, 4.95, 4.35], [0, 0.5, 0.2]);
    translate([0, -3.5, 0.55]) rotate([-12, 0, 0]) translate([-10, -10, -20]) cube([20, 14, 20]);
  }
  // the dark stripe from each eye down the side of the muzzle to the nose
  mirror_x() color(furDk) intersection() {
    muzzle(0.18);
    hull() { translate([2.2, -3.3, 1.0]) sphere(0.75, $fn = 10); translate([1.25, -6.2, 0.45]) sphere(0.35, $fn = 8); }
  }
  // broad cream cheeks flaring back into a shaggy ruff
  mirror_x() {
    for (k = [0 : 3]) tuft([3.4, 0.2 + k * 0.6, 0.4 - k * 1.0], 115, 1.4 - k * 0.15, 1.3, cream, 62, 0.55);
  }
  // dark lower lip under the muzzle, the shaggy cream chin ruff below it
  blob([[[1.8, 1.6, 0.6], [0, -4.4, -2.4]], [[1.2, 1.0, 0.5], [0, -6.0, -1.8]]], furDk);
  blob([[[2.6, 2.4, 1.6], [0, -2.4, -2.9]], [[1.4, 1.3, 1.0], [0, -4.4, -3.0]]], cream);
  for (q = [[-1.4, -2.4], [0, -3.4], [1.4, -2.4], [-0.6, -4.4], [0.8, -4.2], [2.2, -1.2], [-2.2, -1.2]])
    tuft([q[0], q[1], -3.5], atan2(q[0], -q[1]), 1.0, 1.2, cream, 10, 0.6);
  // a hard frown along each side of the mouth
  mirror_x() color(black) translate([1.45, -4.9, -1.75]) rotate([-8, 0, 6]) scale([0.32, 2.2, 0.3]) sphere(1, $fn = 10);
  // red scar strokes across the top of the muzzle, flush with it
  color(scar) intersection() {
    muzzle(0.12);
    union() {
      translate([1.0, -5.5, 1.0]) rotate([0, 0, 35]) cube([0.35, 1.5, 3], center = true);
      translate([0.4, -6.0, 1.0]) rotate([0, 0, -40]) cube([0.35, 1.1, 3], center = true);
    }
  }
  // wheat stalk out of the near mouth corner, down and out to the left with a seed head
  limb([1.6, -5.6, -1.9], [0.8, -10.0, -3.4], 0.22, 0.2, rope);
  for (t = [0.2, 0.45, 0.7, 0.95]) sm([0.45, 0.6, 0.35], [0.8, -10.0, -3.4] + t * [-0.3, -1.8, -0.9], rope, 6);
  // the amber slit eyes glaring under heavy brows
  mirror_x() {
    eye([2.15, -3.6, 1.4], 0.8, iris = [0.80, 0.42, 0.10, NOGLOW], sclera = amber, pupil = black, yaw = 50, lid = 0.45, lid_tilt = 28, lid_c = furDk, slit = 0.35);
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
  }
}
// the bandana's band round the neck under the head
color(red) translate(fs(-2, 28.2, -5)) rotate([0, 0, -48]) rotate([18, 0, 0]) scale([4.8, 4.4, 1]) cylinder(h = 2.0, r = 1, center = true, $fn = 24);

// ---- bandana: the triangle down the chest, the knot high at the back-left of the neck with two flaps up and out
color(red) hull() {
  translate([0, -7.5, 28.0]) scale([5.0, 1.6, 0.5]) sphere(1, $fn = 16);
  translate([-3.5, -9.0, 27.0]) sphere(0.5, $fn = 8);
  translate([3.0, -10.0, 27.2]) sphere(0.5, $fn = 8);
  translate([5.0, -8.6, 29.4]) sphere(0.5, $fn = 8);
  translate([1.7, -11.0, 21.5]) sphere(0.5, $fn = 8);
}
knot = [5.5, -2.5, 33.6];
sm([1.5, 1.3, 1.3], knot, red, 12);
limb(knot, [3.0, -3.5, 32.2], 1.1, 1.0, red);
color(red) hull() { translate(knot) sphere(0.9, $fn = 10); translate([6.6, -2.2, 36.1]) sphere(0.3, $fn = 8); translate([7.4, -1.6, 35.3]) sphere(0.3, $fn = 8); }
color(red) hull() { translate(knot) sphere(0.9, $fn = 10); translate([8.8, -1.0, 34.3]) sphere(0.3, $fn = 8); translate([8.4, -0.8, 33.2]) sphere(0.3, $fn = 8); }
