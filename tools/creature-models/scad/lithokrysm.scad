// Lithokrysm: Pebblit evolved into a hunched stone warrior.
// Checklist (front sheet, 40 tall, feet z 0):
// - Face: a long egg-shaped helm visor pointing down and forward (sheet x -8.5..0.3, z 19.7..30.3, its long axis
//   from the top (-1.5, 30.3) to the tip (-5.5, 19.7)), grey-brown slate edged in gold, a gold Y seam down its
//   middle. Two round red-orange eyes with a white glint peek out under its lower side edges (near (-1.5, 22.4),
//   far (-9.3, 22.6), about 1.6 x 1.9). Grey cobbles under the visor (a stone jaw).
// - Skull: a grey cobbled cap round the visor (x -9..6.5, z 20..33); on its top a fan of eight hexagonal crystals,
//   dark amethyst and smoky white, the tallest amethyst in the middle (tip z 40), the outer ones low and splayed.
// - Back of the head: a sandstone hump with brown strata (back x -6.8..5.4, z 22..28) under the cobble rim, a small
//   gold Y on the back of the skull, a column of grey cobbles down the spine (z 13..22).
// - Torso: banded sandstone, narrow waist (front x -3..4.5, z 12..20).
// - Arms: short sandstone arms into two big layered rock shields, broad at the top by the shoulder and pointed at the
//   bottom-outer end (near x 5.7..17.5, z 7.4..21.6): a dark rim, an orange band, a dark band and a lighter inner
//   lens shifted to the upper-outer side. Both faces drawn layered. Pale lavender and purple crystals hang off each
//   shield's lower edge (tips down to z 1.6) and two point out from its outer tip.
// - Legs: grey cobbled thighs splayed out, dark ridged tree-stump boots, feet with three rust claws. The near leg
//   stands under the shield, the far knee is splayed further out.
include <lib.scad>

visorC = [0.38, 0.33, 0.31];
dark = [0.22, 0.17, 0.17];
darkMid = [0.28, 0.22, 0.21];
darkHi = [0.35, 0.29, 0.28];
lensC = [0.45, 0.40, 0.37];
stoneC = [0.59, 0.55, 0.53];
stoneA = [0.68, 0.64, 0.61];
stoneB = [0.51, 0.46, 0.45];
stoneD = [0.72, 0.68, 0.66];
sand = [0.70, 0.50, 0.34];
sandBand = [0.47, 0.28, 0.19];
orange = [0.80, 0.44, 0.20, NOGLOW];
gold = [0.93, 0.72, 0.20, NOGLOW];
amethyst = [0.42, 0.30, 0.40];
smoky = [0.68, 0.64, 0.62];
pale = [0.84, 0.78, 0.80];
paleP = [0.56, 0.42, 0.54];
bark = [0.30, 0.24, 0.22];
barkDk = [0.19, 0.14, 0.14];
clawC = [0.58, 0.30, 0.17];
eyeRed = [0.92, 0.30, 0.08, NOGLOW];
eyeDk = [0.52, 0.07, 0.04];

// A hexagonal crystal from p along d, radius r, the last 30 % a point.
module crystal(p, d, r, c) {
  l = norm(d);
  color(c) translate(p) rotate(_dir_rot(d)) {
    cylinder(h = l * 0.7, r = r, $fn = 6);
    translate([0, 0, l * 0.7]) cylinder(h = l * 0.3, r1 = r, r2 = 0.05, $fn = 6);
  }
}
module stone(p, r, c) { color(c) translate(p) scale(r) sphere(1, $fn = 7); }

// ---- Torso: banded sandstone, narrow waist, a hump behind the head.
TORSO = [[[4.4, 3.8, 3.6], [0, 1, 20.5]], [[3.2, 2.8, 2.4], [0, 1, 16.5]], [[4.2, 3.2, 2.4], [0, 0.8, 14]]];
blob(TORSO, sand);
color(sandBand) intersection() {
  hull() for (e = TORSO) translate(e[1]) scale(e[0] + [0.15, 0.15, 0.15]) sphere(1, $fn = 28);
  for (z = [14.6, 17.2, 19.6]) translate([-20, -20, z - 0.3]) cube([40, 40, 0.6]);
}
HUMP = [[6.6, 4.4, 4.2], [0, 2.2, 25.5]];
// The hump is cobbled grey on top and at the sides; its back shows banded sandstone.
ell(HUMP[0], HUMP[1], stoneC);
color(sand) intersection() {
  translate(HUMP[1]) scale(HUMP[0] + [0.12, 0.12, 0.12]) sphere(1, $fn = 28);
  translate([-5.4, 4.2, 20]) cube([10.8, 10, 8.2]);
}
color(sandBand) intersection() {
  translate(HUMP[1]) scale(HUMP[0] + [0.22, 0.22, 0.22]) sphere(1, $fn = 28);
  for (z = [23.2, 25.2, 27]) translate([-5.2, 4.6, z - 0.25]) cube([10.4, 10, 0.5]);
}
function onHump(az, el) = HUMP[1] + [HUMP[0][0] * sin(az) * cos(el), -HUMP[0][1] * cos(az) * cos(el), HUMP[0][2] * sin(el)] * 0.93;
for (az = [-125, -95, -65, 65, 95, 125], el = [-5, 30]) stone(onHump(az, el), [1.6, 1.6, 1.3], el > 0 ? stoneA : stoneD);
// Cobbles over the shoulders beside the head.
mirror_x() { stone([5.2, -1.2, 23.8], [2, 1.8, 1.8], stoneA); stone([4.4, -2.8, 21.8], [1.6, 1.4, 1.4], stoneD); stone([6.6, 0.4, 26.4], [1.7, 1.6, 1.5], stoneB); }
// Spine: a column of grey cobbles down the back.
for (s = [[-1.4, 21.4, 1.6], [1.4, 21.2, 1.5], [-1.7, 19, 1.4], [1.3, 18.9, 1.5], [0, 17.2, 1.4], [-1, 15.2, 1.3],
          [1.2, 15.3, 1.2], [0, 13.4, 1.2]])
  stone([s[0], (s[1] > 18 ? 4.5 : s[1] > 16 ? 3.6 : 3.4) - abs(s[0]) * 0.3, s[1]], [s[2], 1, s[2] * 0.85], s[2] > 1.4 ? stoneA : stoneD);

// ---- Head: a grey cobbled skull, the visor on its front, a stone jaw under it.
SKULL = [[6.2, 5.2, 4.8], [0, -0.8, 28]];
ell(SKULL[0], SKULL[1], stoneC);
// Cobbles over the skull (not on the visor): ellipsoid surface points by azimuth (from -Y towards +X) and elevation.
function onSkull(az, el, k = 0.93) = SKULL[1] + [SKULL[0][0] * sin(az) * cos(el), -SKULL[0][1] * cos(az) * cos(el), SKULL[0][2] * sin(el)] * k;
for (az = [-165 : 30 : 165], el = [10, 40]) if (abs(az) > 45 || el > 35 && abs(az) > 30)
  stone(onSkull(az, el), [1.7, 1.7, 1.2], (az + el) % 60 == 0 ? stoneA : (abs(az) % 90 < 30 ? stoneB : stoneD));
for (az = [-150 : 50 : 150]) stone(onSkull(az, 68), [1.6, 1.6, 1.1], abs(az) > 60 ? stoneD : stoneA);
for (az = [-25, 25]) stone(onSkull(az, 58), [1.6, 1.5, 1.2], stoneA);
// A small gold Y on the back of the skull.
chain([[0, 3.2, 29.6], [0, 3.0, 31.2]], [0.32, 0.32], gold);
mirror_x() chain([[0, 3.0, 31.2], [0.9, 2.6, 32.4]], [0.3, 0.28], gold);
// Jaw: grey stones under the visor.
JAW = [[4.4, 3.6, 2.4], [0, -5.6, 21.6]];
ell(JAW[0], JAW[1], stoneC);
for (s = [[-1.6, -8.6, 20.6], [1.8, -8.4, 20.6]]) stone(s, [1.5, 1.1, 1], stoneD);
// Cheeks: a grey stone behind each eye.
mirror_x() ell([1.9, 2, 1.9], [3.5, -7.6, 23.8], stoneC);

// Visor: an egg pointing down and forward, gold behind its rim, a gold Y seam painted on it.
VISOR_AT = [0, -7.6, 26.2];
VISOR_ROT = [-41, 0, 0];
module visorShape(g = 0) {
  hull() {
    translate([0, 0, 1.5]) scale([4.3 + g, 2.9 + g, 4.9 + g]) sphere(1, $fn = 28);
    translate([0, -0.3, -5.2]) scale([1.6 + g, 1.6 + g, 1.5 + g]) sphere(1, $fn = 16);
  }
}
translate(VISOR_AT) rotate(VISOR_ROT) {
  color(visorC) visorShape();
  color(gold) translate([0, 0.75, -0.2]) scale([1.13, 0.85, 1.07]) visorShape();
  // the Y seam: a stroke along the middle forking towards the tip, cut flush on the visor's front
  color(gold) intersection() {
    visorShape(0.14);
    rotate([90, 0, 0]) linear_extrude(height = 8) {
      for (seg = [[[0, 6.2], [0.2, 0.6]], [[0.2, 0.6], [-1.5, -3.2]], [[0.2, 0.6], [1.6, -3.4]], [[-1.5, -3.2], [-0.9, -5.6]],
                  [[1.6, -3.4], [0.8, -5.7]]])
        hull() { translate(seg[0]) circle(0.36, $fn = 8); translate(seg[1]) circle(0.36, $fn = 8); }
    }
  }
}
// Eyes: round red-orange with a white glint in dark sockets, under the visor's lower side edges.
mirror_x() ell([1.25, 0.6, 1.4], [4.25, -8.55, 23.8], [0.14, 0.09, 0.08]);
mirror_x() eye([4.1, -9.0, 23.8], 1.05, iris = eyeRed, sclera = eyeDk, pupil = eyeRed, yaw = 45, shine = true, lid = 0.2,
  lid_tilt = 15, lid_c = visorC);

// Crown: a fan of crystals on the skull's top, amethyst and smoky quartz, the tallest in the middle.
crystal([0, -1.2, 31.2], [0, -0.3, 9], 1.55, amethyst);
mirror_x() {
  crystal([1.9, -2.6, 31.4], [0.5, 0, 3.8], 0.95, amethyst);
  crystal([3.8, -1.2, 31], [2, 0, 6.6], 1.3, smoky);
  crystal([5, 0.2, 30.2], [3, 0, 6], 1.25, amethyst);
  crystal([5.6, 1.6, 29.6], [5.4, 1, 5.6], 1.2, amethyst);
  crystal([6, 2.2, 28.4], [6, 0.4, 3], 1.05, amethyst);
  crystal([2.8, 1.8, 30.4], [0.9, 1.4, 6], 1.1, smoky);
}

// ---- Arms and shields. The shield's outline (sheet units round its centre, near shield) is drawn facing forward,
// stretched by 1 / 0.866 so it reads 1:1 on the sheet; its layers shrink towards the upper-outer side.
SHIELD = [[-3.1, 6.6], [-1, 6.5], [1.5, 4.8], [4, 2.5], [5.5, -0.6], [5.2, -4.5], [3.9, -7.6], [2, -6.7], [-1, -5],
          [-3.5, -4], [-5.5, -2.6], [-6.3, 0.4], [-5.7, 3.6], [-4.5, 5.8]];
// The near shield (+X); the far one is its mirror a little lower and further in (the art's pose).
SH_AT = [12.9, 2, 14.7];
SH_FAR = [11.8, 2, 13.4];
function shLayer(s, sh) = [for (p = SHIELD) [p[0] * s + sh[0], p[1] * s + sh[1]]];
module shield(at) {
  function sw(p) = at + [p[0] / 0.866, p[1], p[2]];
  translate(at) scale([1 / 0.866, 1, 1]) {
    slab(SHIELD, 3.0, dark, 0.8);
    slab(shLayer(0.84, [0.7, 0.9]), 3.4, orange, 0.8);
    slab(shLayer(0.76, [0.9, 1.1]), 3.8, darkMid, 0.8);
    slab(shLayer(0.58, [1.6, 1.9]), 4.2, darkHi, 0.8);
    slab(shLayer(0.4, [2.1, 2.6]), 4.6, lensC, 0.8);
  }
  // Crystal fringe off the lower edge and the outer tip: [base, tip, r, colour, depth] in sheet units round the centre.
  for (k = [[[-3, -3.4], [-3.6, -5.6], 0.7, pale, -0.6], [[-1.5, -4.6], [-1.3, -12.7], 1.1, pale, 0.5],
            [[0.5, -5.6], [1.3, -11.6], 1.0, paleP, -0.7], [[1.6, -6], [4.9, -13.4], 1.4, pale, 0.3],
            [[3.4, -6.6], [5.3, -12], 1.25, paleP, -0.5], [[4.6, -4.2], [7.8, -6.2], 1.0, paleP, 0.4],
            [[4.8, -2], [7.3, -3.4], 0.9, pale, -0.3]])
    crystal(sw([k[0][0], k[4], k[0][1]]), [(k[1][0] - k[0][0]) / 0.866, 0, k[1][1] - k[0][1]], k[2], k[3]);
}
mirror_x() {
  ell([1.6, 1.6, 1.6], [5, 1.5, 22], sand);
  limb([5, 1.5, 22], [7.6, 2, 19.8], 1.4, 1.3, sand);
}
shield(SH_AT);
mirror([1, 0, 0]) shield(SH_FAR);

// ---- Legs: grey cobbled thighs, dark ridged stump boots, feet with three rust claws. The near leg (+X) stands under
// its shield; the far knee is splayed further out.
module leg(hip, knee, top, bot, foot, s) {
  ell([2.6, 2.6, 2.6], hip, stoneC);
  limb(hip, knee, 2.5, 2.1, stoneC);
  stone((hip + knee) / 2 + [0, -1.9, 0.4], [1.3, 0.9, 1.2], stoneA);
  stone((hip + knee) / 2 + [s * 1.6, -0.6, -0.8], [1.1, 1, 1], stoneD);
  ell([2.1, 2.1, 2.1], knee, stoneA);
  color(bark) hull() { translate(bot) cylinder(h = 0.1, r = 2.5, $fn = 8); translate(top) cylinder(h = 0.1, r = 2.2, $fn = 8); }
  // ridges down the stump
  for (a = [-70, -20, 30, 160]) color(barkDk) hull() {
    translate(bot + [2.45 * sin(a), -2.45 * cos(a), 0.4]) sphere(0.35, $fn = 6);
    translate(top + [2.15 * sin(a), -2.15 * cos(a), -0.4]) sphere(0.35, $fn = 6);
  }
  color(darkHi) translate(top + [0, 0, -0.4]) cylinder(h = 0.7, r = 2.45, $fn = 8);
  ell([2.4, 3, 1.2], foot, bark);
  for (dx = [-1.4, 0, 1.4]) {
    ell([0.75, 1.2, 0.85], foot + [dx, -2.8, -0.3], clawC);
  }
}
leg([3.6, 0.5, 14], [7, 0.5, 9.8], [7.6, 1, 9.4], [8, 1, 1.4], [8.1, 0, 1.2], 1);
leg([-3.6, 0.5, 14], [-7.4, -1, 10.8], [-5.6, -1, 10], [-4.8, -1, 1.4], [-4.8, -2, 1.2], -1);
