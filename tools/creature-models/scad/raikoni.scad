// Raikoni (Electric/Fighting, the last of the thunder-drum oni line): a huge blue thunder oni ringed with eight taiko
// drums. Gold lightning-bolt horns, a wild cream mane and beard round a scowling face with narrow cyan eyes and two
// lower tusks, massive arms with rope cuffs and clenched fists, a pale chest and abs, a thick twisted rope belt
// (shimenawa) with two white zigzag paper streamers (shide), a tiger-stripe loincloth, a wide squat on thick legs.
// The drums hang on a rope ring behind it: black mitsudomoe on the faces that look forward, plain gold behind.
//
// The whole model is the module raikoni(majin): raikoni_majin.scad calls it with majin = true (the cracked form).
//
// Checklist (front sheet, units; feet on z 0, the art turned a little to the viewer's left):
//   ring      8 drums on a circle, centre about (-2.3, 26), radius 11.4: top (-2.7, 37.2), (6.2, 34.2),
//             (-10.5, 33.9), (9.2, 27), (-13.7, 27); the lower three behind the body (back art z 16..21);
//             drum radius 2.7, brown barrels, gold faces with a black mitsudomoe; a cream rope ring through them.
//   head      a blue face x -6..1, z 20.8..27.5, a heavy brow, narrow angry cyan eyes at (-4.3, 25) / (-1.3, 25),
//             a broad flat nose, a wide shut mouth at z 22.2 with two lower tusks at its corners, a big jaw.
//   mane      cream, spiky: a tuft up to z 32.7 over the head, a mass behind the head down the shoulders (back art
//             z 22..33), sideburns and a beard round the face down onto the chest to z 16.5.
//   horns     gold lightning bolts from the brow corners up to z 34.
//   torso     enormous: shoulders x -16..17, z 11..28; huge deltoids; pale pecs and abs (#6a79c6).
//   arms      thick, bent, fists clenched at the sides (far one raised in the art, near one low): rope cuffs.
//   belt      a thick twisted cream rope at z 12..14.5, two white zigzag shide hanging in front to z 4.5.
//   loincloth tiger stripes, z 4.5..13, ragged hem.
//   legs      a wide squat, knees out, feet (-10..-2.4, 0..9.8) / (1.2..9.4, 0..9).
// Stance: facing -Y, symmetric, both fists clenched at the sides at waist height, a wide squat; the raised fist of
// the art is left to the clips.
include <lib.scad>

// ---- joints (the rig copies these: rigs/raikoni.mjs)
H = [0, -5.6, 24.2];        // head centre
HS = 1.12;                  // head scale
S = [10.4, 1, 22.8];        // shoulder (left, +X)
E = [15.4, 2, 16.8];        // elbow
F = [15.8, -3.6, 14.2];     // fist centre
HP = [5.6, 2, 11.6];        // hip
KN = [9.6, -1.6, 7.4];      // knee
AN = [7.6, 0.6, 3];         // ankle
RC = [0, 7.2, 26.2];        // drum ring centre (in the XZ plane)
RR = 11.4;                  // drum ring radius
DRR = 3.0;                  // drum radius
DRL = 2.2;                  // drum length

function lerp(a, b, t) = a + (b - a) * t;
function unit(v) = v / norm(v);
function ringAt(k) = RC + RR * [cos(90 + 45 * k), 0, sin(90 + 45 * k)];

module raikoni(majin = false) {
  $fa = 12;
  $fs = 1.2;

  skin = majin ? [0.21, 0.19, 0.31] : [0.29, 0.32, 0.62];
  skinDk = majin ? [0.15, 0.13, 0.21] : [0.21, 0.22, 0.44];
  skinLt = majin ? [0.29, 0.26, 0.4] : [0.42, 0.48, 0.78];
  ink = [0.11, 0.11, 0.19];
  mane = [0.95, 0.92, 0.8, NOGLOW];
  maneDk = [0.78, 0.72, 0.62, NOGLOW];
  horn = majin ? [0.26, 0.21, 0.34] : [0.99, 0.81, 0.26, GLOW];
  hornDk = majin ? [0.17, 0.14, 0.23] : [0.76, 0.56, 0.24];
  crack = [0.86, 0.17, 0.26, GLOW];
  eyeC = majin ? [1, 0.22, 0.18, GLOW] : [0.44, 0.9, 0.95, GLOW];
  rope = [0.82, 0.74, 0.6, NOGLOW];
  cloth = [0.95, 0.74, 0.27, NOGLOW];
  stripe = [0.16, 0.15, 0.27];
  shide = [0.97, 0.95, 0.86, NOGLOW];
  drumFace = [0.99, 0.81, 0.26, NOGLOW];
  drumRing = majin ? [0.56, 0.16, 0.26] : [0.95, 0.9, 0.76, NOGLOW];
  barrel = majin ? [0.45, 0.2, 0.22] : [0.53, 0.38, 0.26];
  barrelDk = [0.26, 0.19, 0.2];
  tusk = [0.97, 0.96, 0.9, NOGLOW];
  mouthC = [0.42, 0.07, 0.13];
  tongue = [0.8, 0.28, 0.34];

  module e(r, p, c, fn = 0) { color(c) translate(p) scale(r) sphere(1, $fn = fn > 0 ? fn : max(r) < 1.2 ? 7 : max(r) < 2.6 ? 10 : majin ? 11 : 14); }
  // a soft spiky lock of hair: a flattened lobe tapering from p along d
  module lock(p, d, w, c = mane) { color(c) hull() { translate(p) scale([w, w * 0.75, w]) sphere(1, $fn = 8); translate(p + d) sphere(0.4, $fn = 6); } }
  // a twisted rope ring round axis d at p (inner radius ri), its strands drawn as tilted beads
  module ropeRing(p, d, ri, w = 0.6, n = 11) {
    translate(p) rotate(_dir_rot(d)) {
      color(rope) rotate_extrude($fn = 18) translate([ri + w, 0]) circle(w, $fn = 6);
      for (k = [0 : n - 1]) rotate([0, 0, k * 360 / n]) translate([ri + w, 0, 0]) rotate([40, 0, 0]) color(maneDk) scale([0.35, w * 0.5, w * 1.05]) sphere(1, $fn = 6);
    }
  }
  // the angry eye: a dark socket, the iris, a slit pupil, a heavy lid sloping to the nose
  module oEye(p, s, yaw, lid = 0.5, lidTilt = 28) {
    translate(p) rotate([0, 0, yaw]) {
      color(ink) scale([1.1, 0.5, 1.1]) sphere(s, $fn = 14);
      color(eyeC) translate([0, -0.14 * s, -0.04 * s]) scale([0.92, 0.45, 0.94]) sphere(s, $fn = 14);
      color(ink) translate([-0.1 * s, -0.3 * s, -0.04 * s]) scale([0.3, 0.4, 0.6]) sphere(s, $fn = 8);
      color(skin) intersection() {
        scale([1.16, 0.82, 1.16]) sphere(s, $fn = 14);
        rotate([12, -lidTilt * 1.25, 0]) translate([-3 * s, -3 * s, s * (1.15 - 2.3 * lid)]) cube(6 * s);
      }
    }
  }
  module tomoe2d(R) {
    for (k = [0 : 2]) rotate(k * 120) {
      translate([R * 0.4, 0]) circle(R * 0.24, $fn = 10);
      n = 5;
      for (i = [0 : n - 1]) hull() {
        rotate(-i * 22) translate([R * (0.42 + 0.055 * i), 0]) circle(R * 0.2 * (1 - i / n), $fn = 8);
        rotate(-(i + 1) * 22) translate([R * (0.42 + 0.055 * (i + 1)), 0]) circle(R * 0.2 * (1 - (i + 1) / n) + 0.02, $fn = 8);
      }
    }
  }
  // the Majin drums' cracked star: jagged red spokes from the centre
  module cracks2d(R) {
    for (k = [0 : 4]) rotate(k * 72 + 15) {
      polygon([[0, -R * 0.1], [R * 0.5, R * 0.02], [R * 0.95, -R * 0.06], [R * 0.5, R * 0.14], [0, R * 0.1]]);
      polygon([[R * 0.45, R * 0.06], [R * 0.72, R * 0.34], [R * 0.55, R * 0.06]]);
    }
    circle(R * 0.22, $fn = 6);
  }
  // a crack drawn along a limb: a thin glowing cord on its surface, zigzagging round the side n
  module limbCrack(a, b, r1, r2, n, m) {
    pts = [for (i = [0 : 4]) let(t = i / 4, s = (i % 2 == 0 ? 1 : -1) * 0.35) lerp(a, b, t) + unit(n + s * m) * (r1 + (r2 - r1) * t) * 1.02];
    for (i = [0 : 3]) limb(pts[i], pts[i + 1], 0.26, 0.22, crack, $fn = 4);
  }

  // ================= torso =================
  module torsoShape(g = 0, fn = 20) {
    hull() {
      translate([0, 0.6, 21.4]) scale([9.2 + g, 6.4 + g, 6.2 + g]) sphere(1, $fn = fn);
      translate([0, 2.2, 24.6]) scale([8.2 + g, 5.6 + g, 4 + g]) sphere(1, $fn = fn - 2);
      translate([0, 1.2, 14.4]) scale([7.2 + g, 5.6 + g, 4 + g]) sphere(1, $fn = fn - 2);
    }
  }
  color(skin) torsoShape();
  // traps, pecs and abs
  mirror_x() e([4.4, 4, 3.2], [5.8, 2, 25.4], skin);
  mirror_x() e([4.7, 2.6, 3.6], [4.3, -4.7, 21.6], skinLt);
  for (z = [16, 17.9]) mirror_x() e([1.5, 1, 0.95], [1.5, -5.1, z], skinLt, 8);
  e([3.6, 2.6, 2], [0, -4.2, 15.6], skinLt);
  color(skinDk) translate([0, -6.6, 19]) scale([0.16, 0.2, 2.6]) sphere(1, $fn = 6);

  // red cracks (the Majin) across the chest and the back, laid on a shell just outside the torso
  module lines2d(paths, w) { for (p = paths) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) circle(w, $fn = 4); translate(p[i + 1]) circle(w, $fn = 4); } }
  module paint(paths, back) {
    color(crack) intersection() {
      union() { torsoShape(0.12, 14); mirror_x() translate([4.3, -4.7, 21.6]) scale([4.82, 2.72, 3.72]) sphere(1, $fn = 10); translate([0, -4.2, 15.6]) scale([3.72, 2.72, 2.12]) sphere(1, $fn = 10); }
      translate([0, back ? 15 : -15, 20]) cube([40, 30, 30], center = true);
      rotate([90, 0, 0]) linear_extrude(height = 50, center = true) lines2d(paths, 0.36);
    }
  }
  if (majin) {
    paint([[[-7.6, 25.2], [-5.6, 23.4], [-6.2, 21.6], [-4, 19.6]], [[-5.6, 23.4], [-3.4, 24.2]],
           [[6.8, 24], [5, 22], [6, 20.2], [4.2, 18.6]], [[5, 22], [2.8, 22.8]],
           [[-2.2, 17.4], [-3.6, 15.6], [-2.6, 13.8]], [[7.2, 17], [5.6, 15.4], [6.4, 13.6]]], false);
    paint([[[-8, 27], [-5.4, 24.6], [-6.6, 22], [-4.2, 19.8]], [[-5.4, 24.6], [-2.4, 25.4]],
           [[8.2, 26], [5.8, 23.6], [7, 21], [5.2, 18.4]], [[1, 22.6], [-1, 20.2], [0.6, 17.6]],
           [[-6.8, 17.4], [-4.6, 15.6]], [[4.6, 16.4], [6.8, 14.6]]], true);
  }

  // ================= head (its own frame: translate(H) scale(HS)) =================
  translate(H) scale(HS) {
    // cranium, the big jaw, the brow ridge and the face
    e([3.7, 3.5, 3.5], [0, 0.2, 0.2], skin, 18);
    e([3.4, 2.6, 2.1], [0, -1.4, -2.3], skin, 16);
    color(skin) hull() mirror_x() translate([1.6, -2.9, 1.5]) scale([1.7, 1.1, 0.75]) sphere(1, $fn = 10);
    e([2.7, 1.7, 1.5], [0, -2.6, -0.7], skinLt, 14);
    // the broad flat nose with its nostrils
    e([1.35, 0.8, 0.65], [0, -4.1, -0.3], skin, 10);
    mirror_x() e([0.32, 0.25, 0.22], [0.6, -4.78, -0.55], ink, 6);
    if (majin) {
      // the roaring mouth: a dark red cavity, the tongue, fangs above and below
      e([2.5, 1.4, 1.2], [0, -3.4, -2.3], mouthC, 12);
      e([1.7, 0.9, 0.5], [0, -3.7, -3], tongue, 10);
      mirror_x() {
        color(tusk) translate([1.7, -4.1, -1.5]) mirror([0, 0, 1]) cylinder(h = 1.3, r1 = 0.4, r2 = 0.05, $fn = 7);
        color(tusk) translate([0.7, -4.3, -1.4]) mirror([0, 0, 1]) cylinder(h = 0.6, r1 = 0.22, r2 = 0.04, $fn = 6);
        color(tusk) translate([1.6, -3.9, -3.3]) cylinder(h = 1.3, r1 = 0.4, r2 = 0.05, $fn = 7);
      }
      // the cracked-ring sigil on the brow
      color(crack) translate([0, -3.95, 2.2]) rotate([80, 0, 0]) difference() {
        cylinder(h = 0.3, r = 0.85, center = true, $fn = 14);
        cylinder(h = 1, r = 0.55, center = true, $fn = 14);
        translate([0.25, 0.4, 0]) rotate([0, 0, 20]) cube([0.2, 0.8, 1], center = true);
      }
      color(crack) translate([0, -4.2, 1.2]) cube([0.22, 0.3, 1.2], center = true);
    } else {
      // the shut mouth: a wide line, two lower tusks at its corners
      chain([[-2.2, -3.58, -1.85], [-1.1, -4.04, -2], [0, -4.18, -2], [1.1, -4.04, -2], [2.2, -3.58, -1.85]], [0.17, 0.17, 0.17, 0.17, 0.17], ink, $fn = 6);
      mirror_x() color(tusk) translate([1.95, -3.6, -2.4]) rotate([-8, 0, 0]) cylinder(h = 1.25, r1 = 0.38, r2 = 0.05, $fn = 7);
    }
    // eyes: narrow, angry, under the brow
    mirror_x() oEye([1.6, -3.15, 0.45], 0.92, 14, 0.46);
    // ears in the mane
    mirror_x() color(skin) hull() { translate([3.3, -0.6, 0.2]) scale([0.6, 1.2, 1.4]) sphere(1, $fn = 8); translate([5.4, 0, 1.6]) sphere(0.2, $fn = 5); }
    // horns: lightning bolts from the brow corners
    mirror_x() {
      chain([[2.1, -1.2, 2.6], [2.9, -1.3, 5], [2.2, -1.4, 6.2], [3.2, -1.5, 8.4], [2.8, -1.5, 9.2], [3.7, -1.6, 10.6]],
        [0.95, 0.8, 0.66, 0.5, 0.38, 0.06], horn, $fn = 8);
      limb([2.1, -1.2, 2.4], [2.3, -1.2, 3.4], 1.05, 0.9, hornDk, $fn = 8);
      if (majin) chain([[2.4, -1.9, 4.6], [2.6, -2.05, 5.6], [3.1, -2.05, 8.2], [3.3, -2.0, 9.4]], [0.17, 0.17, 0.15, 0.12], crack, $fn = 5);
    }
    // the mane: a mass behind the head, a ruff round the face, a spiky tuft over it, a beard down onto the chest
    e([5.4, 3.8, 5], [0, 2.4, 1.2], mane, 16);
    e([3.6, 3, 2.2], [0, 0.8, 3.4], mane, 14);
    for (i = [-2 : 2]) lock([i * 1.3, 0.6, 4], [i * 1.1, 0.8 + abs(i) * 0.5, 3.8 - abs(i) * 0.9], 1.8);
    for (a = [-60 : 30 : 60]) lock([3.6 * sin(a), 5, 1.4 * cos(a) + 0.6], [2.8 * sin(a), 2.6, 1.2 * cos(a) - 1.6], 1.8);
    for (a = [-80 : 40 : 80]) lock([4 * sin(a), 3.6, -2.2], [2.2 * sin(a), 2.2, -3.4], 1.8);
    mirror_x() {
      e([2.4, 2.6, 4.4], [4.7, -0.2, -0.8], mane, 12);
      lock([5.2, -0.2, 1.4], [2.4, 0.8, 1.4], 1.6);
      lock([5.6, 0.2, -1], [2.6, 0.6, -0.4], 1.6);
      lock([5, -0.4, -3.4], [1.8, 0.2, -2.4], 1.6);
      lock([3.6, -1.8, -3.6], [0.8, -0.2, -2.8], 1.4);
    }
    e([3.6, 2.4, 2.4], [0, -2.2, -5], mane, 14);
    for (i = [-2 : 2]) lock([i * 1.2, -2.4, -6], [i * 0.5, 0.2, -2.8 + abs(i) * 0.6], 1.3);
    color(maneDk) for (i = [-1, 1]) translate([i * 1.3, -4.5, -5.2]) scale([0.15, 0.2, 1.3]) sphere(1, $fn = 5);
  }

  // ================= arms: bent, the fists clenched at the sides =================
  mirror_x() {
    e([4.4, 4.4, 4.4], S, skin);
    limb(S, E, 4.2, 3.6, skin);
    e([3, 2.8, 3.8], lerp(S, E, 0.5) + [0.3, -2.4, 0], skin);
    e([3.6, 3.6, 3.6], E, skin);
    limb(E, F, 3.6, 3, skin);
    e([3.4, 3.2, 3.6], lerp(E, F, 0.35) + [0.6, -0.4, 0.2], skin);
    // the fist: knuckles forward, a thumb over them
    e([3.4, 3.6, 3.4], F + [0, -0.8, -0.6], skin);
    for (k = [0 : 3]) e([0.95, 1, 1.05], F + [-1.5 + k * 1.05, -4, 0.1 - k * 0.1], skin, 8);
    for (k = [0 : 2]) limb(F + [-1 + k * 1.05, -4.55, 1.1], F + [-1 + k * 1.05, -4.55, -0.8], 0.12, 0.12, skinDk, $fn = 5);
    e([1.1, 1.6, 1.1], F + [-2.6, -2.6, 1.1], skin, 8);
    // the rope cuff: two turns round the wrist
    ropeRing(lerp(E, F, 0.72), F - E, 2.7, 0.62);
    ropeRing(lerp(E, F, 0.5), F - E, 3.05, 0.62);
    if (majin) {
      limbCrack(S, E, 4.2, 3.6, [1, -0.3, 0.2], [0, 0, 1]);
      limbCrack(S, E, 4.2, 3.6, [0.2, 1, 0.2], [1, 0, 0]);
      limbCrack(E, F, 3.9, 3.3, [0.4, -0.2, 1], [1, 0, 0]);
    }
  }

  // ================= hips and legs: a wide squat =================
  mirror_x() {
    e([4.6, 4.4, 4.4], HP, skin);
    limb(HP, KN, 4.4, 3.6, skin);
    e([3.6, 3.6, 3.6], KN, skin);
    limb(KN, AN, 3.4, 2.6, skin);
    e([2.8, 2.6, 3.2], lerp(KN, AN, 0.35) + [0.3, 1, 0], skin);
    color(skin) hull() { translate([7.4, -2, 1.6]) scale([3, 4, 1.6]) sphere(1, $fn = 14); translate(AN + [0, 0.4, -0.4]) scale([2.6, 2.6, 2]) sphere(1, $fn = 12); }
    for (dx = [-1.7, 0, 1.7]) e([1, 1.3, 0.95], [7.4 + dx, -5.6, 0.95], skin, 8);
    if (majin) {
      limbCrack(HP, KN, 4.4, 3.6, [0.4, -1, 0], [0, 0, 1]);
      limbCrack(KN, AN, 3.4, 2.6, [0.6, -1, 0], [0, 0, 1]);
    }
  }

  // ================= loincloth, rope belt and shide =================
  module skirt(g = 0) {
    hull() {
      translate([0, 1.2, 12.6]) scale([7.9 + g, 6.4 + g, 0.8]) sphere(1, $fn = 22);
      translate([0, 1, 7.8]) scale([9.2 + g, 7.4 + g, 1]) sphere(1, $fn = 22);
    }
    hull() { translate([0, -5.6, 11.6]) scale([5.4 + g, 1 + g, 1.6]) sphere(1, $fn = 14); translate([0, -7, 4.6]) scale([0.8 + g, 0.5 + g, 0.6]) sphere(1, $fn = 8); }
    for (a = [-150 : 30 : 150]) let(p = [9.2 * sin(a), 1 - 7.4 * cos(a), 7.6]) if (abs(a) > 20)
      hull() { translate(p) rotate([0, 0, -a]) scale([2.2 + g, 0.6 + g, 0.8]) sphere(1, $fn = 8); translate(p * 1.02 + [0, 0, -2.4 - (a % 60 == 0 ? 0.9 : 0)]) rotate([0, 0, -a]) scale([0.6 + g, 0.25 + g, 0.3]) sphere(1, $fn = 6); }
  }
  color(cloth) skirt();
  color(stripe) intersection() {
    skirt(0.1);
    union() for (r = [0 : 2]) for (a = [0 : 36 : 359]) rotate([0, 0, a + r * 18]) translate([0, -9, 6.6 + r * 2.1 + ((a / 36) % 2) * 0.6])
      rotate([0, (a / 36) % 2 == 0 ? 22 : -22, 0]) cube([3.6, 8, 0.8], center = true);
  }
  // the shimenawa belt
  translate([0, 1.2, 13.4]) scale([1, 0.84, 1]) ropeRing([0, 0, 0], [0, 0, 1], 7, 1.3, 22);
  // two zigzag paper streamers hanging in front
  mirror_x() for (i = [0 : 3]) color(shide) translate([2.3 + (i % 2) * 0.8, -7.6 + i * 0.25, 11.4 - i * 1.75]) rotate([0, 45, 0]) cube([1.45, 0.25, 1.45], center = true);

  // ================= the ring of drums behind =================
  color(rope) translate(RC) rotate([90, 0, 0]) rotate_extrude($fn = 40) translate([RR, 0]) circle(0.5, $fn = 6);
  for (k = [0 : 7]) translate(ringAt(k)) rotate([0, 45 * k, 0]) {
    color(barrel) hull() {
      rotate([90, 0, 0]) cylinder(h = DRL, r = DRR - 0.2, center = true, $fn = majin ? 12 : 14);
      rotate([90, 0, 0]) cylinder(h = DRL * 0.5, r = DRR + 0.2, center = true, $fn = majin ? 12 : 14);
    }
    color(barrelDk) rotate([90, 0, 0]) cylinder(h = 0.3, r = DRR + 0.28, center = true, $fn = majin ? 12 : 14);
    for (s = [-1, 1]) translate([0, s * DRL / 2, 0]) {
      color(drumRing) rotate([90, 0, 0]) cylinder(h = 0.36, r = DRR, center = true, $fn = majin ? 12 : 14);
      color(drumFace) translate([0, s * 0.18, 0]) rotate([90, 0, 0]) cylinder(h = 0.2, r = DRR - 0.6, center = true, $fn = majin ? 12 : 14);
    }
    // the front face's mark (the back face stays plain gold, as the back art draws it; the Majin's are cracked both sides)
    color(majin ? crack : ink) translate([0, -DRL / 2 - 0.26, 0]) rotate([90, 0, 0]) linear_extrude(height = 0.12) rotate(-45 * k - 90)
      if (majin) cracks2d(DRR - 0.7); else tomoe2d(DRR - 0.75);
    if (majin) color(crack) translate([0, DRL / 2 + 0.26, 0]) rotate([-90, 0, 0]) linear_extrude(height = 0.12) rotate(45 * k + 40) cracks2d(DRR - 0.7);
  }
}

raikoni();
