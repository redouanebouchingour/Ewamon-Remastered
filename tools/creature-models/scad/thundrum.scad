// Thundrum (Electric/Fighting, the middle of the thunder-drum oni line): a hunched blue ape-oni that walks on its
// knuckles, two gold lightning-bolt horns, big pointed ears, a heavy brow over angry cyan eyes, an open fanged grin,
// a pale chest and belly, a tiger-stripe loincloth with a ragged hem, rope cuffs on its wrists and ankles, and three
// taiko drums slung on a rope across its back.
//
// Checklist (front sheet, units; feet on z 0, the art turned to the viewer's left, hunched forward):
//   head      sheet x -10..0, z 20.5..35, a peaked crown at (-6.5, 35); heavy brow at z 29; cyan eyes at
//             (-7.2, 27) / (-3, 27), about 1.8 wide, angry; a pale muzzle with two nostrils at z 25.5; the mouth
//             open x -7.5..-2.2, z 21.6..23.5, red tongue, upper fangs at both corners; chin at z 20.5.
//   horns     gold lightning bolts zigzagging up from the crown (-8.3, 32) / (-2.2, 32.5) to z 39.5..40.
//   ears      big pointed leaves at the head's sides, z 24..31.
//   torso     broad shoulders hunched up round the head (z 20..30), pale chest and belly (#6a7ac7) z 14..24.
//   arms      long and thick, hanging to the knuckles on the ground: fists sheet (-17..-10, 2.5..10) / (6..17,
//             0.5..9); fur tufts at the elbows; rope cuffs at the wrists z 8..11.
//   legs      short, bent; feet (-8..-2, 0..3) / (5.5..14, 0..5); rope rings at the ankles.
//   loincloth tiger stripes (yellow, dark streaks), x -5..8, z 6.5..17, a ragged hem with a front point.
//   drums     three on the back on a rope: two high at the shoulders, one low in the middle (back art z 21..30),
//             yellow faces, cream rims, brown barrels; the rope over the shoulders; one drum peeks over the near
//             shoulder from the front (8, 30).
// Stance: facing -Y, symmetric, a gorilla's knuckle stance (part of the character, it walks that way), head forward
// and level.
include <lib.scad>

$fa = 10;
$fs = 1.0;

skin = [0.29, 0.33, 0.63];
skinDk = [0.2, 0.21, 0.44];
skinLt = [0.42, 0.48, 0.78];
ink = [0.11, 0.11, 0.19];
horn = [0.98, 0.79, 0.25, GLOW];
hornDk = [0.76, 0.53, 0.23];
cloth = [0.96, 0.75, 0.26, NOGLOW];
stripe = [0.16, 0.15, 0.27];
rope = [0.81, 0.73, 0.61, NOGLOW];
drumFace = [0.98, 0.8, 0.27, NOGLOW];
drumRing = [0.95, 0.91, 0.76, NOGLOW];
barrel = [0.55, 0.33, 0.22];
cyan = [0.44, 0.88, 0.93, NOGLOW];
mouthC = [0.4, 0.08, 0.14];
tongue = [0.82, 0.32, 0.38];
fangC = [0.97, 0.96, 0.9, NOGLOW];

// ---- joints (the rig copies these: rigs/thundrum.mjs)
H = [0, -6.6, 27.4];       // head centre
HS = 1.14;                 // head scale
HR = [4.8, 4.4, 4.6];      // cranium radii
S = [9.6, 0.6, 24.2];      // shoulder (left, +X)
E = [13.8, -1.2, 15];      // elbow
W = [15.4, -3, 8];       // wrist
F = [15.8, -3.6, 3.6];       // fist centre
HP = [4.6, 2.8, 12.4];     // hip
KN = [7.4, -2.2, 7.6];     // knee
AN = [7.6, 0.6, 3.2];      // ankle

function lerp(a, b, t) = a + (b - a) * t;
module e(r, p, c, fn = 0) { color(c) translate(p) scale(r) sphere(1, $fn = fn > 0 ? fn : max(r) < 1.2 ? 8 : max(r) < 2.6 ? 12 : 16); }
// a rope ring round axis d at p (inner radius ri)
module ropeRing(p, d, ri, w = 0.55) {
  color(rope) translate(p) rotate(_dir_rot(d)) rotate_extrude($fn = 16) translate([ri + w, 0]) circle(w, $fn = 6);
}
// eyes: cyan with a big black pupil towards the nose, a white glint, an angry lid sloping to the nose (as Dondon's)
module dEye(p, s, yaw, lid = 0.42, lidTilt = 28) {
  translate(p) rotate([0, 0, yaw]) {
    color(ink) scale([1.08, 0.5, 1.12]) sphere(s, $fn = 16);
    color(cyan) translate([0, -0.14 * s, -0.04 * s]) scale([0.9, 0.45, 0.96]) sphere(s, $fn = 16);
    color(ink) translate([-0.15 * s, -0.3 * s, 0.05 * s]) scale([0.5, 0.4, 0.66]) sphere(s, $fn = 12);
    color(skin) intersection() {
      scale([1.14, 0.8, 1.16]) sphere(s, $fn = 16);
      rotate([12, -lidTilt * 1.25, 0]) translate([-3 * s, -3 * s, s * (1.15 - 2.3 * lid)]) cube(6 * s);
    }
  }
}
// a taiko on the back: the face looks out along +Y
module backDrum(p, r, l, rot) {
  translate(p) rotate(rot) {
    color(barrel) hull() {
      rotate([90, 0, 0]) cylinder(h = l, r = r - 0.2, center = true, $fn = 22);
      rotate([90, 0, 0]) cylinder(h = l * 0.5, r = r + 0.2, center = true, $fn = 22);
    }
    for (s = [-1, 1]) translate([0, s * l / 2, 0]) {
      color(drumRing) rotate([90, 0, 0]) cylinder(h = 0.4, r = r, center = true, $fn = 22);
      color(drumFace) translate([0, s * 0.2, 0]) rotate([90, 0, 0]) cylinder(h = 0.2, r = r - 0.7, center = true, $fn = 22);
    }
  }
}

// ================= torso: hunched, the shoulders up round the head =================
color(skin) hull() {
  translate([0, 0.6, 22.6]) scale([9, 6.4, 5.8]) sphere(1, $fn = 20);
  translate([0, 2.4, 25.8]) scale([7.8, 5.8, 3.8]) sphere(1, $fn = 18);
  translate([0, 1.8, 15.6]) scale([6.4, 5.4, 4.4]) sphere(1, $fn = 18);
}
// trapezius mounds the head sinks between
mirror_x() e([4.6, 4.2, 3.6], [6, 1.4, 27], skin);
// the pale chest and belly: pecs and a soft belly
mirror_x() e([4.3, 2.4, 3.3], [4, -4.8, 22.6], skinLt);
e([4.4, 3, 4.6], [0, -2.9, 16.4], skinLt);
color(skinDk) translate([0, -5.95, 21.6]) scale([0.18, 0.2, 2.6]) sphere(1, $fn = 6);

// ================= head =================
translate(H) scale(HS) {
  // cranium with a low peaked crown
  e(HR, [0, 0, 0], skin, 20);
  color(skin) hull() { translate([0, 0.6, 2.6]) scale([2.8, 2.8, 2]) sphere(1, $fn = 12); translate([0, 0.2, 4.9]) scale([1.4, 1.4, 1]) sphere(0.8, $fn = 8); }
  // the heavy brow ridge
  color(skin) hull() mirror_x() translate([2.2, -3.8, 2.15]) scale([1.9, 1.1, 0.8]) sphere(1, $fn = 12);
  // the pale muzzle, the upper lip over the open mouth
  color(skinLt) hull() mirror_x() translate([1.7, -4.4, -1.6]) scale([1.9, 1.5, 1.3]) sphere(1, $fn = 12);
  mirror_x() e([0.32, 0.25, 0.3], [0.7, -5.8, -1.2], ink, 6);
  // the open mouth: a dark red cavity, the tongue, the lower jaw (the rig's jaw joint) and four fangs
  color(mouthC) translate([0, -4.6, -3.1]) scale([2.6, 1.6, 1.05]) sphere(1, $fn = 14);
  color(tongue) translate([0, -4.9, -3.6]) scale([1.8, 1.1, 0.55]) sphere(1, $fn = 12);
  color(skin) hull() { translate([0, -2.4, -4]) scale([3.3, 2.3, 1.5]) sphere(1, $fn = 14); translate([0, -4.4, -4.3]) scale([2.6, 1.2, 0.9]) sphere(1, $fn = 12); }
  mirror_x() {
    color(fangC) translate([2, -5.4, -2.3]) mirror([0, 0, 1]) cylinder(h = 1.3, r1 = 0.42, r2 = 0.05, $fn = 7);
    color(fangC) translate([1.4, -5.3, -3.9]) cylinder(h = 0.8, r1 = 0.3, r2 = 0.04, $fn = 7);
  }
  // eyes under the brow
  mirror_x() dEye([2.2, -3.75, 0.55], 1.3, 14);
  // ears: big pointed leaves at the sides, a dark inside
  mirror_x() {
    color(skin) hull() { translate([4.2, -0.6, 0.6]) scale([0.9, 1.9, 2.4]) sphere(1, $fn = 12); translate([7.3, 0.2, 3.4]) sphere(0.3, $fn = 6); }
    color(skinDk) hull() { translate([4.9, -1.3, 0.8]) scale([0.4, 1, 1.4]) sphere(1, $fn = 8); translate([6.8, -0.3, 2.9]) sphere(0.18, $fn = 6); }
  }
  // horns: gold lightning bolts zigzagging up and a little out
  mirror_x() {
    chain([[2.6, -0.2, 3.6], [3.8, -0.3, 6.1], [3, -0.5, 7.4], [4.4, -0.6, 9.6], [3.9, -0.7, 10.6], [5.2, -0.8, 12.4]],
      [1.15, 0.95, 0.8, 0.62, 0.45, 0.08], horn, $fn = 8);
    limb([2.6, -0.2, 3.4], [2.9, -0.2, 4.6], 1.3, 1.1, hornDk, $fn = 8);
  }
}

// ================= arms: long, the knuckles on the ground =================
mirror_x() {
  e([4, 4, 4], S, skin);
  limb(S, E, 3.6, 3, skin);
  e([2.9, 2.9, 2.9], E, skin);
  // a thick forearm, wider at the wrist
  limb(E, W, 2.8, 2.6, skin);
  e([2.6, 2.4, 3.2], lerp(E, W, 0.45) + [0.5, -0.3, 0], skin);
  // fur tufts at the elbow, swept back
  for (k = [0 : 1]) color(skin) hull() { translate(E + [1.4, 1, 0.4 - k * 1.6]) scale([1, 1, 0.8]) sphere(1.1, $fn = 8); translate(E + [2.4, 3, 0.1 - k * 2]) sphere(0.3, $fn = 6); }
  // the fist on its knuckles, a thumb inside, the knuckle row in front
  e([3.2, 3.4, 3.2], F, skin);
  for (k = [0 : 3]) e([0.85, 1.1, 1], F + [-1.4 + k * 0.95, -2.8, -1.4], skin, 8);
  e([1, 1.3, 1.4], F + [-2.6, -1.6, 0.3], skin, 8);
  // the rope cuff on the wrist
  ropeRing(W + [0, 0, 0.6], W - E, 2.4);
  ropeRing(W + [0, 0, 1.6], W - E, 2.45);
}

// ================= legs: short and bent =================
mirror_x() {
  e([3.6, 3.6, 3.6], HP, skin);
  limb(HP, KN, 3.5, 2.8, skin);
  e([2.8, 2.8, 2.8], KN, skin);
  limb(KN, AN, 2.7, 2.2, skin);
  // the foot, toes forward
  color(skin) hull() { translate([7.8, -1.8, 1.5]) scale([2.7, 3.6, 1.5]) sphere(1, $fn = 14); translate(AN + [0, 0.4, -0.6]) scale([2.2, 2.2, 1.8]) sphere(1, $fn = 12); }
  for (dx = [-1.5, 0, 1.5]) e([0.9, 1.2, 0.85], [7.8 + dx, -5, 0.85], skin, 8);
  ropeRing(AN + [0, 0, 0.6], [0, 0, 1], 2.1, 0.5);
}

// ================= loincloth: tiger stripes, a ragged hem =================
module skirt(g = 0) {
  // the wrap round the hips, a front flap and tongues round the hem
  hull() {
    translate([0, 1.8, 16.4]) scale([6.9 + g, 5.9 + g, 0.8]) sphere(1, $fn = 22);
    translate([0, 1.6, 11.2]) scale([8 + g, 6.8 + g, 1]) sphere(1, $fn = 22);
  }
  hull() { translate([0, -4.6, 15]) scale([4.6 + g, 1 + g, 1.6]) sphere(1, $fn = 14); translate([0, -6.1, 7.2]) scale([0.6 + g, 0.5 + g, 0.6]) sphere(1, $fn = 8); }
  for (a = [-150 : 30 : 150]) let(p = [8 * sin(a), 1.6 - 6.8 * cos(a), 11]) if (abs(a) > 20)
    hull() { translate(p) rotate([0, 0, -a]) scale([2 + g, 0.6 + g, 0.8]) sphere(1, $fn = 8); translate(p * 1.02 + [0, 0, -2.2 - (a % 60 == 0 ? 0.8 : 0)]) rotate([0, 0, -a]) scale([0.6 + g, 0.25 + g, 0.3]) sphere(1, $fn = 6); }
}
color(cloth) skirt();
// the stripes: slanted dark streaks laid on the cloth
color(stripe) intersection() {
  skirt(0.1);
  union() for (r = [0 : 2]) for (a = [0 : 36 : 359]) rotate([0, 0, a + r * 18]) translate([0, -8, 9.8 + r * 2.5 + ((a / 36) % 2) * 0.6])
    rotate([0, (a / 36) % 2 == 0 ? 22 : -22, 0]) cube([3.4, 7, 0.8], center = true);
}

// ================= the drums on the back, slung on a rope =================
mirror_x() backDrum([4.8, 7.4, 27.4], 3.1, 2.4, [-12, 0, -16]);
backDrum([0, 8.2, 20.8], 3, 2.4, [6, 0, 0]);
// the rope between them and over the shoulders down the front to the armpits
color(rope) {
  chain([[4.8, 8.8, 25], [2.4, 9.4, 22.4], [-2.4, 9.4, 22.4], [-4.8, 8.8, 25]], [0.45, 0.45, 0.45, 0.45], $fn = 6);
  mirror_x() chain([[4.6, 7.6, 30.2], [7.5, 3.6, 30.2], [9.6, -1.8, 28], [9.6, -3.6, 22.4], [9, 1.6, 19.4], [3, 7.6, 21.6]],
    [0.45, 0.48, 0.48, 0.48, 0.48, 0.45], $fn = 6);
}
