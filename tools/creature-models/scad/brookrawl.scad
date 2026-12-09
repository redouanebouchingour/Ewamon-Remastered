// Brookrawl: a crouching stone turtle boxer in a black top hat. A broad stone body with tan blotches on its front and a
// domed shell of big plates (dark seams between) round its back and sides, a low wide face sunk into the shell with
// narrow angry red eyes, big dark-crimson gloves (the -X one raised high beside its head, the +X one guarding the
// belly), a glowing power sigil on its +X chest, a wide crouch on three-toed feet.
//
// Checklist (front sheet: height 40, feet z = 0, sheet x ~ 0.866 x + 0.5 y):
//   body      sx -11..16, z 7.3..34.5 (the shell's hump behind the head at sx 5..9 reaches z 34.5)
//   face      a shield sunk in the shell: top sx -4.4..4.6 at z 32, chin sx -3..0.6 at z 29; built facing -Y (game stance)
//   eyes      red slits slanting down to the middle at sx -3.1..-1.8 and 0.5..2.0, z 30.8..31.6; a dark brow over
//             them, a dark mouth line at z 28.9
//   hat       top hat: crown sx -3.7..3.9 z 34..40, brim sx -4.9..5.8 z 32.5..35.5, a red band z 33.8..35.2
//   gloves    -X: raised beside the head, sx -20..-11.5 z 21..33.5, knuckles up and out; +X: in front of the belly,
//             sx -1..11 z 12..25; dark crimson with a lighter patch and dark seams, dark cuffs
//   sigil     a gold-rimmed ring with a power symbol, glowing pink inside, at sx 5.3 z 26.3 (r 2.5)
//   legs      a wide symmetric crouch: knees out at x +-10.6 z 11.6, shins down, three-toed feet splayed out and
//             forward (the drawing's uneven stance is left to the clips)
//   back      the shell: big plates with dark seams over the whole back, the hat, both gloves either side
//   glow      the sigil's pink and the red eyes only
include <lib.scad>

stone = [0.36, 0.39, 0.45];
stoneHi = [0.43, 0.48, 0.53];
seam = [0.15, 0.16, 0.21];
tan = [0.60, 0.57, 0.53];
claw = [0.72, 0.62, 0.52];
glove = [0.70, 0.17, 0.23, NOGLOW];
gloveHi = [0.84, 0.27, 0.28, NOGLOW];
gloveSeam = [0.27, 0.07, 0.11];
cuff = [0.19, 0.20, 0.27];
hatC = [0.17, 0.18, 0.24];
hatHi = [0.29, 0.31, 0.38];
band = [0.78, 0.21, 0.24, NOGLOW];
eyeRed = [0.93, 0.36, 0.30, GLOW];
ink = [0.04, 0.04, 0.07];
bronze = [0.70, 0.52, 0.32];
sigilGlow = [0.98, 0.57, 0.45, GLOW];
sigilDk = [0.45, 0.30, 0.32];

// ---- the body: a broad front and a domed shell round the back and the +X side
module torso(g = 0) hull() {
  translate([0.5, -1, 18]) scale([11.4 + g, 8.6 + g, 10.4 + g]) sphere(1, $fn = 40);
  translate([0.5, 0, 26]) scale([11.2 + g, 8.0 + g, 6.0 + g]) sphere(1, $fn = 32);
}
SC = [0, 3.6, 20.6];
SR = [14.6, 8.8, 13.4];
module shell(g = 0) translate(SC) scale(SR + [g, g, g]) sphere(1, $fn = 48);

color(stone) torso();
color(seam) shell();
// the shell's plates: big six-sided plates over the dome, the dark shell showing between them as the seams
ROWS = [[-52, 30], [-27, 26], [0, 24], [24, 26], [46, 32], [66, 45]];
for (j = [0 : len(ROWS) - 1]) {
  row = ROWS[j];
  el = row[0];
  for (k = [0 : floor(360 / row[1]) - 1]) {
    az = k * row[1] + (j % 2 == 0 ? 0 : row[1] / 2);
    q = [cos(el) * sin(az), cos(el) * cos(az), sin(el)];
    p = SC + [SR[0] * q[0], SR[1] * q[1], SR[2] * q[2]];
    n = [q[0] / SR[0], q[1] / SR[1], q[2] / SR[2]];
    // only where the shell is outside the torso (the back and both sides)
    if (q[1] > -0.35 || abs(q[0]) > 0.55)
      color((k + row[1]) % 3 == 0 ? stoneHi : stone) translate(p) rotate(_dir_rot(n)) translate([0, 0, -0.9])
        cylinder(h = 1.6, r1 = 3.4, r2 = 2.9, $fn = 6);
  }
}
// tan blotches on the front of the body
// (each an irregular hull of two offset ovals, like the sprite's camouflage)
for (b = [[-4.5, -8.8, 22.5, 3.2, 1.4, 1.6, -1.0], [-1.0, -9.6, 17.0, 3.0, 1.5, -1.8, 1.0], [-6.8, -7.0, 15.0, 2.0, 1.0, 1.2, -1.2],
          [3.5, -9.2, 25.8, 1.8, 0.9, -1.0, -0.6], [-8.2, -5.6, 26.8, 1.6, 1.0, 1.0, 0.8], [6.0, -7.4, 10.8, 2.4, 1.0, -1.6, 0.6]])
  color(tan) intersection() {
    torso(0.12);
    hull() { translate([b[0], b[1], b[2]]) scale([b[3], 4, b[4]]) sphere(1, $fn = 14); translate([b[0] + b[5], b[1], b[2] + b[6]]) scale([b[3] * 0.6, 4, b[4]]) sphere(1, $fn = 12); }
  }
// dark plate seams over the front: short straight blades crossing the torso's skin
color(seam) intersection() {
  difference() { torso(0.1); shell(-0.2); }
  P = rands(0, 1, 26 * 5, 3);
  for (i = [0 : 25]) translate([-10 + 20 * P[i * 5], -9, 9 + 22 * P[i * 5 + 1]]) rotate([0, 180 * P[i * 5 + 2], 0]) cube([0.26, 14, 3.5 + 3 * P[i * 5 + 3]], center = true);
}

// ---- the head, in its own frame, centred and looking straight ahead (-Y)
HC = [0, -6.0, 0];
HY = 0;
module headFrame() translate(HC) rotate([0, 0, HY]) children();
module head(g = 0) hull() {
  translate([0, 0, 31.4]) scale([4.5 + g, 3.4 + g, 2.0 + g]) sphere(1, $fn = 28);
  translate([-0.5, -0.6, 29.5]) scale([2.4 + g, 2.6 + g, 1.0 + g]) sphere(1, $fn = 20);
}
headFrame() color(stone) head();
// face: decals on the head grown a little, cut along the view
module almond2(a, b) intersection() { translate([0, b - (a * a + b * b) / (2 * b)]) circle(r = (a * a + b * b) / (2 * b), $fn = 36); translate([0, -b + (a * a + b * b) / (2 * b)]) circle(r = (a * a + b * b) / (2 * b), $fn = 36); }
module alongView(u, z, tilt) translate([u, 0, z]) rotate([90, 0, 0]) linear_extrude(height = 20, center = true) rotate(tilt) children();
module decal(g, c) color(c) intersection() { headFrame() head(g); headFrame() translate([-30, -40, 0]) cube([60, 40, 60]); headFrame() children(); }
for (s = [-1, 1]) {
  decal(0.1, ink) alongView(s * 1.85, 31.2, s * 18) almond2(1.05, 0.48);
  decal(0.18, eyeRed) alongView(s * 1.85, 31.15, s * 18) almond2(0.8, 0.3);
  // the heavy dark brow over each eye, sloping down to the middle
  decal(0.16, seam) alongView(s * 2.0, 32.2, s * 18) square([3.4, 0.5], center = true);
}
decal(0.12, ink) alongView(-0.5, 28.9, 0) square([3.8, 0.32], center = true);

// ---- the top hat (in the head's frame, tipped a little back)
headFrame() translate([0.4, 0.9, 32.6]) rotate([-6, 0, 0]) {
  color(hatC) scale([5.6, 4.8, 1]) cylinder(r = 1, h = 0.8, $fn = 36);
  color(hatC) cylinder(h = 7.0, r1 = 3.7, r2 = 4.0, $fn = 32);
  color(hatHi) translate([0, 0, 6.8]) cylinder(h = 0.25, r = 3.6, $fn = 32);
  color(band) translate([0, 0, 0.7]) cylinder(h = 1.5, r = 3.82, $fn = 32);
}

// ---- the power sigil on the +X chest: a dark rim, a gold ring, a glowing pink disc, the power symbol
SA = 40;
SP = [9.4, -6.2, 26.3];
module sdisc(r, g, c, d = 0) color(c) intersection() { torso(g); translate(SP) rotate([0, 0, SA]) rotate([90, 0, 0]) cylinder(r = r, h = 14, center = true, $fn = 32); }
sdisc(2.55, 0.08, ink);
sdisc(2.3, 0.14, bronze);
sdisc(1.85, 0.2, ink);
sdisc(1.65, 0.26, sigilGlow);
color(sigilDk) intersection() {
  torso(0.32);
  translate(SP) rotate([0, 0, SA]) rotate([90, 0, 0]) linear_extrude(height = 14, center = true) {
    difference() { circle(r = 1.15, $fn = 24); circle(r = 0.8, $fn = 24); translate([-0.45, 0]) square([0.9, 2]); }
    translate([-0.17, -0.1]) square([0.34, 1.35]);
  }
}

// ---- gloves: a big ovoid, a lighter patch on the knuckles, a thumb, dark seams, a dark cuff
module boxGlove(p, dir, r) translate(p) rotate(_dir_rot(dir)) {
  color(glove) scale(r) sphere(1, $fn = 32);
  color(gloveHi) intersection() { scale(r + [0.12, 0.12, 0.12]) sphere(1, $fn = 32); translate([-r[0] * 0.5, -r[1] * 1.2, r[2] * 0.1]) scale([r[0] * 0.75, r[1], r[2] * 0.6]) sphere(1, $fn = 20); }
  // two seams over the knuckles
  for (a = [-18, 18]) color(gloveSeam) intersection() { scale(r + [0.1, 0.1, 0.1]) sphere(1, $fn = 32); rotate([0, a, 0]) cube([0.28, 4 * r[1], 4 * r[2]], center = true); }
  // the thumb, on the inside low
  color(glove) translate([r[0] * 0.62, -r[1] * 0.45, -r[2] * 0.25]) scale([r[0] * 0.36, r[1] * 0.42, r[2] * 0.5]) sphere(1, $fn = 18);
  // the cuff where the forearm goes in
  color(cuff) translate([0, 0, -r[2] * 0.85]) cylinder(h = r[2] * 0.5, r1 = r[0] * 0.66, r2 = r[0] * 0.7, center = true, $fn = 20);
}
// -X: raised beside the head, knuckles up and out
shF = [-9.0, -0.5, 25.0];
elF = [-12.2, -2.0, 19.0];
limb(shF, elF, 3.0, 2.6, stone);
limb(elF, [-15.4, -3.4, 22.2], 2.6, 2.4, stone);
boxGlove([-17.2, -4.0, 27.2], [-3.8, -2.0, 8.4], [4.6, 4.8, 6.2]);
// +X: low across the belly, knuckles forward
shI = [9.0, 1.0, 24.0];
elI = [14.6, -2.0, 16.4];
limb(shI, elI, 3.0, 2.6, stone);
limb(elI, [13.8, -7.0, 16.6], 2.6, 2.4, stone);
boxGlove([10.6, -10.4, 18.6], [-4.0, -8.4, 2.2], [6.2, 5.4, 6.8]);

// ---- legs: a wide crouch, thick plated thighs, three-toed feet with pale claws
module foot(ankle, toe) {
  color(stone) hull() { translate(ankle + [0, 0, -1.6]) scale([2.4, 2.4, 1.4]) sphere(1, $fn = 18); translate(toe) scale([1.7, 1.7, 1.1]) sphere(1, $fn = 16); }
  d = (toe - ankle) / norm(toe - ankle);
  sideV = [-d[1], d[0], 0];
  for (k = [-1 : 1]) {
    t = toe + sideV * k * 1.3 + d * 0.8;
    color(tan) hull() { translate(t) sphere(0.75, $fn = 10); translate(t + d * 1.9 + sideV * k * 0.4 + [0, 0, -0.4]) sphere(0.3, $fn = 8); }
  }
}
// (mirrored: the drawing's uneven crouch is a pose for the clips)
hipF = [-4.4, 0.5, 12.2];
kneeF = [-10.6, -2.0, 11.6];
ankleF = [-12.4, -1.0, 4.1];
toeF = [-15.6, -4.6, 1.1];
hipI = [4.4, 0.5, 12.2];
kneeI = [10.6, -2.0, 11.6];
ankleI = [12.4, -1.0, 4.1];
toeI = [15.6, -4.6, 1.1];
for (L = [[hipF, kneeF, ankleF, toeF], [hipI, kneeI, ankleI, toeI]]) {
  limb(L[0], L[1], 4.2, 3.4, stone);
  color(stoneHi) translate(L[1]) scale([3.5, 3.4, 3.2]) sphere(1, $fn = 20);
  limb(L[1], L[2], 3.2, 2.6, stone);
  foot(L[2], L[3]);
}
// stubby tail out the back
limb([0, 9, 10], [0, 13.5, 6], 2.2, 1.1, stone);
