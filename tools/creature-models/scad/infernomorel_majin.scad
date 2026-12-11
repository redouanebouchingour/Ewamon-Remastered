// Infernomorel Majin: the corrupted Infernomorel. The same squat brute in a wide crouch, but its skin is cracked
// obsidian webbed with glowing magma, the cap is a crown of dark rock chunks with magma between them, the fire is a
// dark crimson blaze trailing black smoke, the eyes are red, the grin orange, and a burning sigil sits in its chest.
// Modelled off .cache/measure/infernomorel_majin (front 34.6 x 40 units, feet z = 0, art centre x = 0); the base
// model's body plan, with everything the form's art changes.
//
// Checklist (sheet x, z):
//   crown      x -14..13.5, z 17.4..25.7   dark rock tiles (M1 #3a3131) with glowing magma seams between them; an orange-red
//              magma band on the underside (z 19..23) and magma pools between the chunks on top.
//   fire       x -12..13, z 23..38        dark crimson blaze (M0 #490409 / #960605), bright red inside, orange core
//              (#f1460b, #fa6d14 GLOW) at the front; leans up to the right; black smoke x 5..15, z 32..40.
//   head       x -7..7, z 11..21          obsidian, tucked low under the crown; spiky brow ridges on top.
//   eyes       far x -5.4..-4, near x -1.8..0.5, z 15.7..17.5   small glowing red eyes, a bright pip, under grey
//              brow slashes that meet in a V over the nose.
//   mouth      x -4.5..1.3, z 13..16.3    jagged orange grin (GLOW) in a dark mouth.
//   torso      shoulders x -9..10 z 14..21, hips x -11..13 z 4..12; obsidian (M1 #211817) with red magma cracks.
//   chest      x -4..3, z 7.2..14         sigil: orange ring, red disc, a dark split swirl.
//   arms       thick, out and down; fists far x -17..-7 z 3..14, near x 8..17 z 3..14 with magma cracks and four
//              long orange claws pointing down (to z 1.5).
//   legs       crouch: far foot x -11..-3 z 0..6, near foot x 6..13 z 0..4; orange toes.
//   back       obsidian covered in a bright red vein network, the crown's magma, the blaze and smoke, the claws.
//   glow       sprite: #f1460b and #fa6d14 glow. Kept modest: GLOW only on the fire core, the eyes and the grin.
include <lib.scad>

coal = [0.14, 0.10, 0.10];               // M1 dark obsidian
rock = [0.24, 0.20, 0.20];               // M1 light: the crown chunks, highlights
crimson = [0.36, 0.03, 0.04, NOGLOW];    // #490409 / #6e0607: outer blaze
red = [0.66, 0.03, 0.02, NOGLOW];        // #960605 / #b70905
bright = [0.87, 0.05, 0.02, NOGLOW];     // #de0d04: inner blaze, veins
magma = [0.95, 0.27, 0.04, GLOW];        // #f1460b GLOWS (the fire core and the grin)
magmaDull = [0.95, 0.27, 0.04, NOGLOW];  // the same orange on the crown seams, sigil, claws and toes, not glowing
magmaLt = [0.98, 0.43, 0.08, GLOW];      // #fa6d14 GLOWS
peach = [0.92, 0.44, 0.23, NOGLOW];      // #e9713b: claw tips
smoke = [0.14, 0.07, 0.07];              // #231213
eyeGlint = [1.0, 0.85, 0.7, GLOW];       // the eye's bright pip
ink = [0.03, 0.01, 0.01];

module frontHalf(y = 0) { translate([-60, y - 120, -10]) cube([120, 120, 80]); }
module backHalf(y = 0) { translate([-60, y, -10]) cube([120, 120, 80]); }
module vein(pts, r = 0.32, c = bright) { chain(pts, [for (p = pts) r], c); }

// ---- torso: squat, broad shoulders, obsidian; magma cracks laid flush front and back.
module torso(g = 0) {
  hull() {
    translate([0, 0, 8]) scale([9.2 + g, 7.5 + g, 4.5 + g]) sphere(1, $fn = 32);
    translate([0, 0.5, 17]) scale([10.2 + g, 7.6 + g, 4.6 + g]) sphere(1, $fn = 32);
  }
}
color(coal) torso();
// Front cracks.
module torsoVeins() {
  vein([[-6, -7, 19], [-4, -7.5, 16], [-5.5, -7.2, 13], [-4, -7, 10]]);
  vein([[6, -7, 19.5], [7.5, -6.8, 16], [6, -7.2, 13]]);
  vein([[-2, -7.8, 18.5], [0, -8, 16.5], [-1.5, -8, 15]]);
  vein([[3, -7.8, 15.5], [4.5, -7.6, 13], [3.5, -7.4, 10], [5, -7, 8]]);
  vein([[-7, -6.5, 10], [-8.5, -5.5, 7.5]]);
  vein([[7.5, -6.5, 10], [8.5, -5.5, 7]]);
  // Back network.
  vein([[0, 8.2, 20.5], [-1, 8.3, 17], [1, 8.3, 13], [-0.5, 8.0, 9], [1, 7.6, 6]], 0.4);
  vein([[-1, 8.3, 17], [-4, 8.0, 15], [-7, 7.0, 13]]);
  vein([[1, 8.3, 13], [4, 8.0, 11.5], [7.5, 6.8, 9]]);
  vein([[-0.5, 8.0, 9], [-3.5, 7.8, 7.5], [-6, 6.8, 5.5]]);
  vein([[-1, 8.3, 17], [3, 8.1, 18.5], [6.5, 7.3, 20]]);
  vein([[1, 8.3, 13], [-3, 8.1, 11], [-6.5, 7.2, 10]]);
  vein([[0, 8.2, 20.5], [-3, 8, 21.5], [-7, 7, 21]]);
  vein([[4, 8.0, 11.5], [5, 7.9, 15], [8, 7, 17]]);
}
color(bright) intersection() { torso(0.45); torsoVeins(); }
// Chest sigil: orange ring, red disc, a dark split swirl, laid flush on the chest.
sigilC = [-0.5, 10.6];
module ring(r0, r1) { difference() { circle(r1, $fn = 32); circle(r0, $fn = 32); } }
color(magmaDull) intersection() { torso(0.5); frontHalf(-1); pp(0) translate([sigilC[0], 0, sigilC[1]]) rotate([90, 0, 0]) linear_extrude(60, center = true) ring(2.7, 3.5); }
color(red) intersection() { torso(0.5); frontHalf(-1); pp(0) translate([sigilC[0], 0, sigilC[1]]) rotate([90, 0, 0]) linear_extrude(60, center = true) circle(2.7, $fn = 32); }
color(ink) intersection() {
  torso(0.75);
  frontHalf(-1);
  pp(0) translate([sigilC[0], 0, sigilC[1]]) rotate([90, 0, 0]) linear_extrude(60, center = true) {
    intersection() { ring(1.6, 2.4); translate([-3, 0]) square([3, 3]); }
    intersection() { ring(1.6, 2.4); translate([0, -3]) square([3, 3]); }
    translate([-0.3, -1.6]) square([0.6, 3.2]);
  }
}

// ---- head: tucked low under the crown, turned 20 degrees to the camera; spiky brow ridges. The face is laid on
// with prism() decals off the front sheet: two small glowing red eyes under heavy grey brow slashes that meet in a V
// over the nose, a wide jagged jack-o-lantern grin in glowing orange.
module headShape(g = 0) {
  translate([0, -3, 0]) rotate([0, 0, 20]) translate([0, 3, 0]) hull() {
    translate([0, -3, 16]) scale([7.2 + g, 6.2 + g, 4.8 + g]) sphere(1, $fn = 30);
    translate([0, -4, 13]) scale([6 + g, 5.2 + g, 2.6 + g]) sphere(1, $fn = 24);
  }
}
module faceFront() { translate([-30, -60, 9]) cube([60, 54, 13]); }
module decal(pts, g, c) { color(c) intersection() { headShape(g); prism(pts); faceFront(); } }
color(coal) headShape();
decal([[-6.2, 18.2], [-5.2, 18.4], [-2.6, 15.9], [-3.2, 15.4]], 0.3, rock);
decal([[-2.5, 15.9], [-1.9, 16.7], [1.2, 18.8], [1.7, 18.2], [-1.9, 15.5]], 0.3, rock);
decal([[-5.4, 17.2], [-4.8, 17.1], [-4.0, 15.95], [-4.3, 15.6], [-5.0, 15.8], [-5.4, 16.6]], 0.45, bright);
decal([[-1.8, 16.2], [-0.9, 16.9], [0.0, 17.5], [0.5, 17.3], [0.4, 16.2], [-0.3, 15.75], [-1.5, 15.75]], 0.45, bright);
decal([[-1.05, 16.7], [-0.7, 16.7], [-0.7, 16.2], [-1.05, 16.2]], 0.6, eyeGlint);
decal([[-4.75, 16.45], [-4.45, 16.45], [-4.45, 16.05], [-4.75, 16.05]], 0.6, magmaLt);
decal([[-4.7, 14.9], [-3.9, 14.55], [-3.5, 15.1], [-3.0, 14.45], [-2.4, 15.1], [-1.8, 14.4], [-1.1, 15.1], [-0.5, 14.55], [0.2, 15.3],
       [1.3, 15.7], [1.1, 13.9], [0.4, 13.0], [-0.2, 13.6], [-0.9, 12.9], [-1.6, 13.6], [-2.3, 13.0], [-2.9, 13.6], [-3.5, 13.2],
       [-4.0, 13.8], [-4.7, 14.2]], 0.4, magma);
decal([[-3.6, 14.5], [-2.4, 14.6], [-1.1, 14.5], [0.3, 14.7], [0.4, 14.1], [-0.9, 13.6], [-2.3, 13.7], [-3.4, 13.9]], 0.55, magmaLt);
translate([0, -3, 0]) rotate([0, 0, 20]) translate([0, 3, 0]) {
  // Brow ridges: three dark spikes sweeping back over the brow.
  for (sp = [[0, -8.5, 19.5, 0, -1.5, 4.5], [-4, -7.5, 19, -1.8, -1, 3.8], [4, -7.5, 19, 1.8, -1, 3.8], [-6.5, -5, 18, -2, 0, 3], [6.5, -5, 18, 2, 0, 3]])
    spike([sp[0], sp[1], sp[2]], [sp[3], sp[4], sp[5]], 1.3, 0.1, coal);
}

// ---- crown: a dark rock pillow ringed with faceted chunks, magma on its underside and pooled on top.
crownC = [0, -1, 21.2];
module crownShape(g = 0, fn = 40) {
  hull() {
    scale([14 + g, 11.5 + g, 2.4 + g]) sphere(1, $fn = fn);
    translate([0, 0, 2]) scale([10.5 + g, 8.5 + g, 3 + g]) sphere(1, $fn = max(7, fn - 8));
  }
}
translate(crownC) rotate([-16, 0, 0]) {
  // The crown's body glows through the seams between the rock tiles.
  color(magmaDull) crownShape();
  color(bright) intersection() { crownShape(0.3); translate([-30, -30, -1.6]) cube([60, 60, 2.2]); }
  // Rock tiles: curved plates cut from a slightly larger crown, an outer ring of 11 and an inner ring of 6, each a
  // sector with a gap either side and its own lift, so the magma shows in the cracks between them.
  for (i = [0 : 10]) {
    a0 = -100 + i * 360 / 11;
    color(i % 2 == 0 ? rock : coal) intersection() {
      rotate([0, 0, i * 13]) crownShape(0.5 + 0.4 * ((i * 7) % 3) / 2, 11);
      sector(a0 + 5, a0 + 360 / 11 - 5);
      difference() { translate([-30, -30, -6]) cube([60, 60, 16]); innerDisc(8.2); }
    }
  }
  for (i = [0 : 5]) {
    a0 = -70 + i * 60;
    color(i % 2 == 0 ? coal : rock) intersection() {
      rotate([0, 0, i * 17]) crownShape(0.7 + 0.35 * (i % 2), 10);
      sector(a0 + 7, a0 + 53);
      innerDisc(7.0);
    }
  }
}
module sector(a0, a1, r = 30) { translate([0, 0, -6]) linear_extrude(16) polygon([[0, 0], [r * cos(a0), r * sin(a0)], [r * cos((a0 + a1) / 2), r * sin((a0 + a1) / 2)], [r * cos(a1), r * sin(a1)]]); }
module innerDisc(r) { translate([0, 0, -6]) scale([1, 11.5 / 14, 1]) cylinder(h = 16, r = r, $fn = 32); }

// ---- blaze: a solid bonfire on the crown, not a flat wall. Thick swept tongues (fat low, thin high, tips flicking
// sideways): an outer ring of dark crimson and red round the sides and back, an inner ring of bright red, a tall red
// heart, and the orange magma core with a light heart rising out of the crown at the front. The tips follow the art's
// outline: tallest just right of centre (z 38), lower to the sides (sheet x -10.5 -> z 28, x 12 -> z 31.5). Only the
// core glows. Black smoke billows off the top right as a plume of soft overlapping puffs.
fireC = [0.5, -1];
function topZ(sx) = 38 - 0.065 * (sx - 2) * (sx - 2);
function sheetX(p) = 0.866 * p[0] + 0.5 * p[1];
module tongue(p, r, h, c, bend = 0.3, az = 0, wave = 0.16) {
  n = 5;
  pts = [for (i = [0 : n]) let(t = i / n) [bend * h * t * t + wave * h * sin(330 * t) * t, 0.06 * h * sin(250 * t), h * t * 0.95]];
  rs = [for (i = [0 : n]) let(t = i / n) max(0.08, r * (1 + 0.2 * sin(180 * t)) * pow(1 - t, 1.1))];
  translate(p) rotate([0, 0, az]) {
    for (i = [0 : n - 1]) color(c) hull() {
      translate(pts[i]) sphere(rs[i], $fn = i < n - 1 ? 10 : 6);
      translate(pts[i + 1]) sphere(rs[i + 1], $fn = i < n - 1 ? 10 : 6);
    }
    if (h > 6) let(b = pts[2], m = b + [-0.18 * h, 0.03 * h, 0.2 * h], t = b + [-0.14 * h, 0, 0.42 * h])
      color(c) { hull() { translate(b) sphere(rs[2] * 0.6, $fn = 8); translate(m) sphere(rs[2] * 0.3, $fn = 7); }
                 hull() { translate(m) sphere(rs[2] * 0.3, $fn = 7); translate(t) sphere(0.08, $fn = 5); } }
  }
}
// the bed: a red swell over the crown top
color(red) translate([fireC[0], fireC[1] + 0.5, 25.8]) scale([9.5, 7.2, 3.2]) sphere(1, $fn = 28);
// outer ring round the sides and back, dark crimson and red in turn: slim licks, tips flicking out and round
for (k = [0 : 9]) {
  az = -62 + k * 32;
  p = [fireC[0] + 9.4 * cos(az), fireC[1] + 7 * sin(az), 24.6];
  tongue(p, 3.1 + 0.5 * (k % 2), topZ(sheetX(p)) - 24.6 + 1.0 - 1.2 * (k % 3 == 1 ? 1 : 0), k % 2 == 0 ? crimson : red, 0.3, az + (k % 2 == 0 ? 40 : -40), k % 2 ? 0.2 : -0.18);
}
// inner ring of bright red, a little lower than the outer at the same place
for (az = [-160, -125, -90, -20, 15, 50, 95, 135]) {
  p = [fireC[0] + 5.6 * cos(az), fireC[1] + 4.2 * sin(az), 25.2];
  tongue(p, 3.1, (topZ(sheetX(p)) - 25.2) * 0.88, bright, 0.25, az + 40, 0.18);
}
// the tall heart, leaning right towards the smoke
tongue([1.5, 0.8, 25.4], 3.8, 11.4, red, 0.3, 10, 0.2);
tongue([0.5, -2, 25.6], 3.2, 9.6, bright, 0.28, 20, -0.18);
// the magma core at the front: a low swell and three licks, the light heart inside
color(magma) translate([-0.6, -7, 26.4]) scale([5, 2.6, 3.6]) sphere(1, $fn = 20);
tongue([-1.6, -7.4, 24.8], 3.4, 8.4, magma, 0.18, 160, 0.16);
tongue([0.8, -7.6, 25], 3, 7.4, magma, 0.2, -20, -0.16);
tongue([-0.8, -8.4, 25], 2.4, 5.8, magmaLt, 0.2, 160);

// ---- smoke: black smoke torn off the top right of the blaze, not a stack of balls. A lumpy core mass leaning up
// and right, and tattered tendrils curling off it in tapering ribbons with hooked tips, all in the picture plane at
// depth -4 (sheet x, sheet z), flattened front to back like a drawn wisp.
module wisp(pts, rs) {
  color(smoke) for (i = [0 : len(pts) - 2]) hull() for (j = [i, i + 1])
    translate(fromSheet(pts[j][0] + 0.6, pts[j][1] + 0.3, -4)) rotate([0, 0, 30]) scale([1, 0.5, 1]) sphere(rs[j], $fn = rs[j] > 0.6 ? 10 : 6);
}
// the core mass: lumps stretched up and to the right
for (f = [[6.4, 37.4, 2.1, 1.7], [8.4, 36.6, 2.3, 2.0], [7.8, 39.0, 1.6, 1.2], [10.4, 35.4, 1.9, 1.6], [11.6, 37.0, 1.5, 1.2], [9.4, 33.8, 1.4, 1.2], [5.2, 35.4, 1.3, 1.3]])
  color(smoke) translate(fromSheet(f[0] + 0.6, f[1] + 0.3, -4)) rotate([0, 0, 30]) rotate([0, -25, 0]) scale([f[2], 0.55 * f[3], f[3]]) sphere(1, $fn = 12);
// tendrils
wisp([[9.5, 37.6], [10.5, 38.6], [11.4, 39.4], [12.6, 40.2], [13.4, 39.8]], [1.2, 0.9, 0.6, 0.35, 0.12]);
wisp([[11.4, 37.0], [12.9, 38.0], [14.0, 38.8], [14.8, 39.4], [15.3, 39.1]], [1.2, 0.9, 0.6, 0.3, 0.1]);
wisp([[11.6, 35.6], [12.8, 36.4], [14.0, 37.3], [15.0, 37.8]], [1.0, 0.8, 0.55, 0.2]);
wisp([[13.6, 34.8], [13.8, 34.0], [13.0, 33.0], [12.0, 31.8]], [0.25, 0.7, 0.55, 0.1]);
wisp([[14.4, 31.8], [14.1, 31.0], [13.4, 30.5]], [0.2, 0.5, 0.15]);
wisp([[0.7, 35.8], [1.2, 37.2], [0.9, 38.4], [1.9, 39.3], [3.0, 39.6], [3.9, 39.2]], [0.15, 0.6, 0.75, 0.65, 0.35, 0.1]);
wisp([[15.0, 39.0], [16.0, 38.6]], [0.3, 0.08]);

// ---- arms: thick, out and down; obsidian fists cracked with magma and four long orange claws.
mirror_x() {
  limb([9, -1, 18], [13, -2, 12], 3.6, 3.2, coal);
  limb([13, -2, 12], [15.5, -2.5, 8.5], 3.2, 3.5, coal);
  color(coal) translate([16, -3, 8.5]) scale([4.4, 4.2, 4.0]) sphere(1, $fn = 24);
  // Magma cracks on the arm and fist.
  vein([[10.5, -4.4, 17], [12, -5, 14.5], [14, -5.2, 12.5]]);
  vein([[13.5, 1.0, 13], [15.5, 0.8, 10.5], [17.5, 0.5, 8]]);
  vein([[15, -6.8, 10.5], [17.5, -6.5, 8], [19.5, -5.5, 7]], 0.4);
  vein([[13.5, -6.0, 9], [15, -6.6, 6.5], [17, -6.2, 5]]);
  vein([[18.5, -4, 11.5], [20, -3, 9]]);
  vein([[11, -3, 20.5], [12.5, -1, 18.5]]);
  // Claws: four, long, curling down and in: dark red roots into a glowing orange tip.
  for (a = [-45, -15, 15, 45]) {
    c = [16 + sin(a) * 3.6, -4 + cos(a) * 3.4 - 3.4, 6.8];
    m = c + [sin(a) * 1.6 + 0.6, -1.0, -3.2];
    t = m + [sin(a) * 0.5, -1.6, -2.6];
    chain([c, m], [1.3, 1.0], red);
    chain([m, t], [1.0, 0.3], magmaDull);
  }
}

// ---- legs: a wide crouch, thick thighs out from the hips to flat feet; magma cracks, orange toes.
mirror_x() {
  limb([5, 0.5, 8.5], [9.5, 2, 4.5], 3.8, 3.4, coal);
  color(coal) hull() {
    translate([10, 2.5, 2.8]) scale([3.8, 3.4, 2.8]) sphere(1, $fn = 24);
    translate([10.5, -3.2, 2.0]) scale([3.2, 2.6, 2.0]) sphere(1, $fn = 20);
  }
  vein([[6, -3.3, 9], [8, -2.5, 6.5], [10.5, -2.2, 4.5]]);
  vein([[7.5, 4.6, 8], [9.5, 5, 5], [11.5, 4.5, 3]]);
  vein([[12.5, 0.5, 5.5], [13.2, -1, 3.5]]);
  vein([[9, 0, 2.3], [11, -1.5, 1.6]], 0.3, magmaDull);
  for (a = [-30, 0, 30]) {
    c = [10.5 + sin(a) * 2.2, -5.6, 1.4];
    color(magmaDull) hull() { translate(c) sphere(0.9, $fn = 8); translate(c + [sin(a) * 1.2, -2.4, -0.7]) sphere(0.2, $fn = 6); }
  }
}
