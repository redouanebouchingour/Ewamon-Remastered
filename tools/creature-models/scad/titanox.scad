// Titanox (Fighting/Cosmic, the Body of the legendary trio): a hunched titan of bare red muscle with cream tendons,
// a black horned helm over a fanged red face, spiked black pauldrons each with a red eye, a glowing red diamond core in
// the chest, a black brief, and broken gold shackles on its wrists and ankles with the torn chain ends hanging.
//
// Checklist (front sheet, units; feet on z 0, the art is nearly front-on, slightly turned to the viewer's left):
//   head      red face under a black helm, sheet x -8..1, z 29..37; two black horns up to z 40; small amber eyes
//             under a V brow (-5.2, 33.4); a wide mouth with cream fangs at z 31.5..32.5; a black chin guard.
//   traps     huge red trapezius mounds either side of the head up to z 36: the head sits low and forward.
//   pauldrons black, x 5..15 / -15..-8, z 27..38, two spikes each (up and out), a red almond eye on the front.
//   chest     broad red pecs and abs, x -8..8, z 18..30; cream tendon lines (an X over the collarbones, the sternum,
//             the pec undersides, the abs); the red diamond core at (-1.2, 24.5), 2.5 x 4.
//   arms      massive, hanging wide in an A; black spikes rising from the elbows (z 20..27); gold shackle cuffs on
//             the wrists (z 16..19) with broken chains hanging to z 6.5; big fists z 9..16 with cream knuckles.
//   hips      a black brief, a V down to z 12.6.
//   legs      thick, bow-legged, knees bent; cream knee caps and shin tendons; gold shackles at the ankles (z 5..8)
//             with chain ends trailing on the ground outwards; red feet with three cream claws.
//   back      a black spined armour yoke across the shoulders with spikes, a plated black spine down to the waist,
//             red lats and cream tendons, the brief over the seat, the pauldrons with their eyes.
// Stance: the game's, not the drawing's: facing -Y, symmetric, both fists hanging, both feet flat on the ground.
include <lib.scad>

// coarser than lib.scad's default: a big body of many parts, kept under 25k triangles
$fa = 12;
$fs = 1.3;

red = [0.72, 0.24, 0.24];
redLt = [0.8, 0.31, 0.3];
redDk = [0.42, 0.09, 0.11];
cream = [0.94, 0.86, 0.73, NOGLOW];
armor = [0.26, 0.21, 0.26];
armorLt = [0.36, 0.3, 0.36];
gold = [0.86, 0.68, 0.33, NOGLOW];
goldDk = [0.55, 0.38, 0.18];
brief = [0.2, 0.17, 0.2];
mouthC = [0.22, 0.04, 0.05];
eyeRed = [1, 0.2, 0.16, GLOW];
eyeDk = [0.45, 0.04, 0.05];
core = [1, 0.2, 0.18, GLOW];
coreLt = [1, 0.58, 0.52, GLOW];
amber = [1, 0.74, 0.3, GLOW];
ink = [0.08, 0.05, 0.07];

// ---- joints (the rig copies these: rigs/titanox.mjs)
H = [0, -4.9, 31.5];          // head centre
HS = 1.25;                    // head scale
S = [12, 0.5, 28.5];          // shoulder (left, +X)
E = [16.6, 1, 20.5];          // elbow
W = [18.2, -0.5, 15.5];         // wrist
F = [18.8, -1.4, 11.6];       // fist centre
HP = [5, 0.8, 15.6];          // hip
KN = [7.2, -1.2, 9.2];        // knee
AN = [7.6, 0.3, 4.6];         // ankle
PD = [12, 0.5, 31.6];         // pauldron centre

// An ellipsoid with a resolution to its size (lib.scad's ell() takes the global $fn).
module e(r, p, c) { color(c) translate(p) scale(r) sphere(1, $fn = max(r) < 1.3 ? 7 : max(r) < 2.6 ? 10 : max(r) < 3.6 ? 13 : 15); }
// A cone like lib.scad's spike(), with fewer sides.
module spk(p, d, r, tip = 0.05, c) { color(c) translate(p) rotate(_dir_rot(d)) cylinder(h = norm(d), r1 = r, r2 = tip, $fn = 9); }
// A hull of ellipsoids like lib.scad's blob(), at a chosen resolution.
module bl(parts, c, fn = 14) { color(c) hull() for (q = parts) translate(q[1]) scale(q[0]) sphere(1, $fn = fn); }
function lerp(a, b, t) = a + (b - a) * t;
function unit(v) = v / norm(v);

// A cream tendon cord laid along a limb: a thin capsule riding on its surface on the side `n`.
module tendon(a, b, r, n, k = 0.97, w = 0.42, c = cream) {
  o = unit(n) * r * k;
  limb(a + o, b + o, w, w * 0.8, c);
}
// A dark groove between muscle fibres along a limb (a thin dark cord just on its surface).
module groove(a, b, r, n) { tendon(a, b, r, n, 1, 0.17, redDk); }
// A gold shackle band round axis d at p: inner radius ri, height h, a raised lip at each edge.
module shackle(p, d, ri, h) {
  a = ri + 0.2; b = ri + 0.9; c = ri + 1.15; t = h / 2;
  translate(p) rotate(_dir_rot(d)) color(gold) rotate_extrude($fn = 16)
    polygon([[a, -t], [c, -t], [c, -t + 0.45], [b, -t + 0.65], [b, t - 0.65], [c, t - 0.45], [c, t], [a, t]]);
}
// One oval chain link centred at p, its long axis along d, turned `tw` degrees about it.
module link(p, d, tw, len = 1.7, r = 0.24) {
  translate(p) rotate(_dir_rot(d)) rotate([0, 0, tw]) scale([1, 1, len / 1.2]) rotate([90, 0, 0])
    color(gold) rotate_extrude($fn = 7) translate([0.48, 0]) circle(r, $fn = 4);
}
// A chain of links along a polyline, every other link turned 90 degrees.
module chainLinks(pts, step = 1.6) {
  for (i = [0 : len(pts) - 2]) {
    seg = pts[i + 1] - pts[i];
    n = max(1, round(norm(seg) / step));
    for (k = [0 : n - 1]) link(pts[i] + seg * ((k + 0.5) / n), seg, ((i * 7 + k) % 2) * 90);
  }
}
// The red almond eye on a pauldron: a dark socket, the red lens and a bright slit pupil, lidded by the armour.
module pauldronEye(p, yaw) {
  translate(p) rotate([0, 0, yaw]) {
    color(ink) scale([1.9, 0.6, 0.95]) sphere(1, $fn = 14);
    color(eyeDk) translate([0, -0.25, 0]) scale([1.65, 0.55, 0.78]) sphere(1, $fn = 12);
    color(eyeRed) translate([0, -0.45, 0]) scale([1.25, 0.5, 0.56]) sphere(1, $fn = 12);
    color(coreLt) translate([0.1, -0.75, 0.02]) scale([0.32, 0.3, 0.5]) sphere(1, $fn = 8);
  }
}

// ================= torso =================
torso = [[[8.6, 6, 5.6], [0, 0.5, 25.6]], [[6.8, 5.1, 4], [0, 0.5, 20.4]], [[5.8, 4.6, 2.6], [0, 0.6, 17.6]]];
bl(torso, red, 18);
// pecs, abs, lats and the trapezius mounds the head sinks between
mirror_x() {
  e([4.4, 2.6, 3.4], [3.9, -4.2, 26.4], redLt);
  e([3, 4.2, 5], [6.6, 0, 22.6], red);
  e([4.1, 4.2, 4.4], [4.6, 0.6, 31.3], red);
}
e([3.3, 2.3, 4.2], [0, -3.9, 20.6], redLt);
// the cream tendon lines on the chest and the back, cut from a shell just outside the muscles
module muscles(g) {
  hull() for (e = torso) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 16);
  mirror_x() {
    translate([3.9, -4.2, 26.4]) scale([4.4 + g, 2.6 + g, 3.4 + g]) sphere(1, $fn = 12);
    translate([6.6, 0, 22.6]) scale([3 + g, 4.2 + g, 5 + g]) sphere(1, $fn = 12);
  }
  translate([0, -3.9, 20.6]) scale([3.3 + g, 2.3 + g, 4.2 + g]) sphere(1, $fn = 12);
}
module lines2d(paths, w) {
  for (p = paths) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) circle(w, $fn = 4); translate(p[i + 1]) circle(w, $fn = 4); }
}
// Lines painted on a surface: the children (an uncoloured shell just outside it) cut by the lines' prism along Y.
module paint(paths, w, c, back = false) {
  color(c) intersection() {
    children();
    translate([0, back ? 15 : -15, 22]) cube([60, 30, 50], center = true);
    rotate([90, 0, 0]) linear_extrude(height = 60, center = true) lines2d(paths, w);
  }
}
module tendonLines(paths, w, back = false) {
  color(cream) intersection() {
    muscles(0.12);
    translate([0, back ? 15 : -15, 22]) cube([30, 30, 30], center = true);
    rotate([90, 0, 0]) linear_extrude(height = 40, center = true) lines2d(paths, w);
  }
}
tendonLines([
  [[-9, 30], [-4.5, 28.3], [0, 26.8], [4.5, 28.3], [9, 30]],                    // the V over the collarbones
  [[-2.4, 31], [-5.2, 28.2], [-8.4, 24.2]], [[2.4, 31], [5.2, 28.2], [8.4, 24.2]],  // the X out to the armpits
  [[0, 26.8], [0, 16.8]],                                                      // the sternum and the linea alba
  [[-0.6, 23.4], [-3.6, 22.5], [-7, 23.4]], [[0.6, 23.4], [3.6, 22.5], [7, 23.4]],  // under the pecs
  [[-3.1, 21.3], [3.1, 21.3]], [[-3.2, 19.5], [3.2, 19.5]], [[-2.8, 17.8], [2.8, 17.8]],   // the abs
  [[-3.6, 17.2], [-6.8, 22.4]], [[3.6, 17.2], [6.8, 22.4]],                    // the obliques
], 0.3);
tendonLines([
  [[-8.6, 26], [-4.2, 21], [-2.4, 18]], [[8.6, 26], [4.2, 21], [2.4, 18]],     // the lats
  [[-7.4, 23], [-5.4, 19.6]], [[7.4, 23], [5.4, 19.6]],
], 0.3, back = true);

// the core: a red diamond between the pecs, a lighter facet over it
color(eyeDk) translate([0, -5.45, 24.7]) scale([2.15, 1.1, 3.2]) rotate([0, 45, 0]) cube(1.414, center = true);
color(core) translate([0, -5.85, 24.7]) scale([1.75, 1.1, 2.7]) rotate([0, 45, 0]) cube(1.414, center = true);
color(coreLt) translate([-0.35, -6.75, 25.4]) scale([0.55, 0.3, 1.1]) rotate([0, 45, 0]) cube(1.414, center = true);
// dark grooves between the fibres of the pecs
paint([[[-1, 25.4], [-7.6, 28.2]], [[-1, 24.2], [-7.8, 26]], [[-1.1, 23.3], [-7.4, 24]],
       [[1, 25.4], [7.6, 28.2]], [[1, 24.2], [7.8, 26]], [[1.1, 23.3], [7.4, 24]]], 0.17, redDk) muscles(0.1);

// ================= back armour: a spined yoke across the shoulders and a plated spine =================
color(armor) intersection() {
  translate([0, 3.6, 32.3]) scale([8.6, 3.4, 3.3]) sphere(1, $fn = 24);
  translate([0, 12, 32]) cube([24, 20, 12], center = true);
}
// the spine: a black plated strip laid on the back, tapering to the waist, the plates' edges as chevron ridges
color(armor) intersection() {
  muscles(0.5);
  translate([0, 15, 22]) cube([30, 30, 30], center = true);
  rotate([90, 0, 0]) linear_extrude(height = 40, center = true)
    polygon([[-3.4, 33], [3.4, 33], [3, 26], [2.3, 20], [1.7, 17.6], [-1.7, 17.6], [-2.3, 20], [-3, 26]]);
}
paint([for (z = [30.6, 28.4, 26.2, 24, 21.8, 19.6]) let(w = 3.2 - (30.6 - z) * 0.12) [[-w, z + 0.9], [0, z - 0.1], [w, z + 0.9]]],
  0.2, armorLt, back = true) muscles(0.72);
spk([0, 5, 33.6], [0, 1.6, 4.2], 1.15, 0.06, armorLt);
mirror_x() {
  spk([3.6, 5.3, 33.2], [0.9, 1.6, 3.4], 1, 0.06, armorLt);
  spk([6.8, 4.6, 32.6], [1.4, 1.3, 2.6], 0.9, 0.06, armorLt);
}
for (z = [29.4, 26.8, 24.2]) spk([0, 7.6, z], [0, 1.6, 1.1], 0.6, 0.05, armorLt);

// ================= pauldrons: black domes, a spike up and a spike out, a red eye on the front =================
mirror_x() {
  // a bell-shaped shell: a dome over a flared lower rim, a ridge over the top
  color(armor) translate(PD) rotate([0, -14, 0]) hull() {
    translate([0, 0, 0.5]) scale([4.7, 4.8, 3.6]) sphere(1, $fn = 20);
    translate([0.4, 0, -2.2]) scale([5.4, 5.5, 0.9]) sphere(1, $fn = 20);
  }
  color(armorLt) translate(PD + [0.9, 0, -2.75]) rotate([0, -14, 0]) scale([5.6, 5.7, 0.7]) sphere(1, $fn = 20);   // the rim
  translate(PD) rotate([0, -14, 0]) chain([[0, -4.6, 1.2], [0, -2.6, 3.6], [0, 0.6, 4.2], [0, 3.6, 2.8]], [0.45, 0.6, 0.6, 0.45], armorLt);
  spk(PD + [-0.8, 0.5, 3], [0.6, 0.2, 4.4], 1.3, 0.06, armorLt);
  spk(PD + [3.4, 0.8, 1.4], [3.4, 0.4, 2.6], 1.1, 0.06, armorLt);
  pauldronEye(PD + [0.8, -4.55, -0.3], 14);
}

// ================= head: written in its own frame, translate(H) scale(HS) =================
translate(H) scale(HS) {
  // the red face and muzzle under the helm, a wide grimace of clenched cream teeth with fangs
  e([3.2, 3.1, 3], [0, 0, 0], red);
  e([2.5, 1.9, 1.6], [0, -2.35, -0.9], red);
  color(mouthC) translate([0, -3.85, -1.15]) scale([2.3, 0.75, 0.5]) sphere(1, $fn = 20);
  color(cream) translate([0, -4.15, -0.88]) cube([3.6, 0.5, 0.36], center = true);
  mirror_x() spk([1.6, -4.2, -0.8], [0, -0.1, -0.95], 0.34, 0.05, cream);
  // the lower jaw: a black chin guard, the lower teeth and fangs (the rig's jaw joint)
  color(armor) translate([0, -2.4, -2.5]) scale([2.5, 2.1, 1.3]) sphere(1, $fn = 22);
  color(cream) translate([0, -4.1, -1.45]) cube([3.2, 0.45, 0.34], center = true);
  mirror_x() spk([1.3, -4.15, -1.55], [0, -0.1, 0.85], 0.3, 0.05, cream);
  // the helm: a dome over the top and back of the head, cheek guards down to the jaw, a V brow, a crest
  color(armor) intersection() {
    translate([0, 0.5, 0.6]) scale([3.75, 3.8, 3.55]) sphere(1, $fn = 24);
    translate([0, 0, 6.2]) cube([12, 12, 11.4], center = true);
  }
  e([3.6, 2.7, 2.9], [0, 1.3, -0.3], armor);
  mirror_x() {
    color(armor) translate([2.85, -1, -0.7]) rotate([0, -8, 12]) scale([1.05, 2.3, 2.3]) sphere(1, $fn = 18);
    limb([0.15, -3.15, 0.55], [3.2, -2.25, 1.95], 0.72, 0.6, armor);
    // swept-back flares on the helm's sides
    spk([3.2, 0.9, 0.6], [1.3, 1.9, 0.7], 0.65, 0.05, armorLt);
    // the horns: thick, up from the helm's sides, out, then up again
    chain([[2.4, 0.3, 2], [3.6, 0.5, 3.8], [4.3, 0.2, 5.6], [4, -0.5, 7]], [1.3, 1.05, 0.7, 0.08], armorLt);
    // small amber eyes under the brow
    eye([1.45, -2.95, 0.3], 0.62, iris = amber, sclera = amber, pupil = ink, lid = 0.4, lid_tilt = 26, lid_c = red, slit = 0.35, flat = 0.55);
  }
  limb([0, -2.9, 2.6], [0, 1.6, 3.7], 0.55, 0.4, armorLt);
}

// ================= arms =================
mirror_x() {
  // upper arm: the shoulder ball, biceps in front, triceps behind
  e([3.4, 3.4, 3.4], S, red);
  limb(S, E, 3.3, 2.9, red);
  e([2.6, 2.4, 3.6], lerp(S, E, 0.5) + [0.2, -1.5, 0], redLt);
  e([2.5, 2.4, 3.6], lerp(S, E, 0.45) + [0.4, 1.6, 0], red);
  tendon(S + [0, 0, -1.4], E, 3.1, [1, 0.15, 0]);
  tendon(S + [0, 0, -2], E, 3.1, [-0.7, -0.7, 0], w = 0.34);
  groove(S + [0, 0, -1.6], E, 3.1, [0.7, -0.7, 0]);
  groove(S + [0, 0, -1.6], E, 3.1, [0.6, 0.8, 0]);
  // forearm: the elbow ball, a bulging forearm, the wrist
  e([3, 3, 3], E, red);
  limb(E, W, 3, 2.5, red);
  e([3, 2.8, 3.4], lerp(E, W, 0.3) + [0.7, -0.2, 0], redLt);
  tendon(E, W, 2.8, [0.2, 1, 0]);
  tendon(E + [0, 0, -0.8], W, 2.7, [-0.6, -1, 0]);
  groove(E + [0, 0, -0.5], W, 2.75, [0.1, -1, 0]);
  groove(E + [0, 0, -0.5], W, 2.75, [-1, -0.1, 0]);
  e([1.3, 0.8, 1.1], E + [-0.4, -2.7, -0.6], cream);
  // black spikes rising from the elbow
  spk(E + [1.6, 1.4, 0.4], [1, 0.4, 6.4], 1.15, 0.06, armorLt);
  spk(E + [0.6, 2, -0.4], [0.2, 1.2, 4], 0.8, 0.06, armorLt);
  // the fist: a block of curled fingers with cream knuckles, the thumb on the inside
  bl([[[2.8, 3, 3.1], F], [[2.5, 2.6, 2.2], F + [0, -0.6, -1.6]]], red);
  for (k = [0 : 3]) {
    dx = -1.6 + k * 1.07;
    e([0.62, 1.05, 0.9], F + [dx, -2.7, -1.6], red);
    e([0.5, 0.42, 0.48], F + [dx, -2.95, -0.55], cream);
  }
  e([1.1, 1.4, 1.6], F + [-2.4, -1.4, 0.2], red);
  e([0.45, 0.5, 0.55], F + [-2.6, -2.5, -0.5], cream);
  // the shackle and its broken chain hanging down the outside
  shackle(lerp(E, W, 0.82), W - E, 2.5, 2.6);
  chainLinks([W + [2.6, 0.4, 1.4], W + [3.4, 0.7, -1.2], W + [3.6, 0.9, -4.4], W + [3.3, 0.8, -7.8]]);
}

// ================= hips and legs =================
color(brief) hull() {
  translate([0, 0.6, 17.4]) scale([6.5, 5.2, 1.8]) sphere(1, $fn = 22);
  translate([0, -0.4, 13.7]) scale([2.2, 3.4, 1]) sphere(1, $fn = 20);
}
mirror_x() {
  // thigh: the hip ball, quads in front
  e([4.1, 4.1, 4.1], HP, red);
  limb(HP, KN, 4.1, 3.3, red);
  e([3, 2.6, 3.8], lerp(HP, KN, 0.5) + [0.4, -1.8, 0], redLt);
  tendon(HP + [0, 0, -1], KN, 3.6, [-0.6, -1, 0]);
  groove(HP + [0, 0, -1.4], KN, 3.6, [1, -0.3, 0]);
  groove(HP + [0, 0, -1.4], KN, 3.6, [0.2, -1, 0]);
  tendon(HP + [0, 0, -1.4], KN, 3.6, [0.9, 0.5, 0], w = 0.34);
  // knee cap, shin, a calf behind
  e([3.3, 3.3, 3.2], KN, red);
  e([1.6, 1.05, 1.7], KN + [0, -2.75, 0.3], cream);
  limb(KN, AN, 3.2, 2.3, red);
  e([2.7, 2.5, 3.1], lerp(KN, AN, 0.35) + [0.2, 1.3, 0], redLt);
  tendon(KN + [0, 0, -1.4], AN, 2.6, [0.6, -0.8, 0]);
  groove(KN + [0, 0, -0.6], AN, 2.75, [1, 0.3, 0]);
  tendon(HP + [0, 0, -1.4], KN, 3.6, [-1, -0.3, 0]);
  color(cream) translate(lerp(KN, AN, 0.42) + [-0.3, -2.85, 0]) rotate([-4, 0, 0]) scale([1.5, 0.9, 2.3]) sphere(1, $fn = 14);
  // the foot: a broad red block, three cream claws in front
  bl([[[2.9, 3.8, 1.6], [7.9, -1.8, 1.6]], [[2.3, 2.3, 1.7], AN + [0, 0.4, -2.8]]], red);
  for (dx = [-1.6, 0, 1.6]) {
    e([0.95, 1.4, 0.95], [7.9 + dx, -4.7, 1.05], red);
    spk([7.9 + dx, -5.5, 1.1], [0, -1.6, -0.7], 0.65, 0.06, cream);
  }
  // the ankle shackle and its chain trailing out over the ground
  shackle(AN + [0, 0, 0.9], [0, 0, 1], 2.15, 2.3);
  chainLinks([AN + [2.7, 0.8, 0.4], AN + [4, 1.6, -2.6], AN + [5.6, 2.6, -3.7], AN + [7.4, 3.2, -3.75]]);
}
