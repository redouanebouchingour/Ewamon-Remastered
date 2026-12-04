// Yaschamp: a hulking jackal boxer standing wide with its red gloves on its hips.
// Checklist (front sheet, 40 units tall):
//   head  skull centre (-3, 33), lowered and turned so the long snout points down to the viewer's left; olive stripe
//         from the nose up between the ears, olive lower jaw (z 26.5..29), brown skull and cheeks; ONE angry red eye
//         (near eye at -2, 30.5; far one hidden behind the snout) with a white glint under a heavy brow
//   ears  two tall olive points, dark inner, tips at (-7.5, 39) and (-1, 40)
//   band  white headband knotted behind the head, two wavy tails streaming right to (9, 36.5) and (12.5, 33)
//   body  huge: traps rising into the head, delts at +-12.5 z 24..29, pecs with orange highlights, six-pack (z 15..21)
//   arms  elbows out at sheet +-14.5 z 19, gloves on the hips at (-8.4, 15.7) and (7.2, 14.7)
//   trunks black z 6..15 with grey-blue sheen on the thigh sides, Dutch flag patch on the near thigh (3.8, 10.3)
//   legs  wide squat, brown shins, black shoes at (-8, 2.7) and (10, 1.8)
//   back  broad back with a spine line and shoulder blades, the band knot, the tails to screen-left
include <lib.scad>

fur = [0.4, 0.28, 0.16];
furDk = [0.25, 0.15, 0.06];
furHi = [0.53, 0.39, 0.24];
furOr = [0.76, 0.5, 0.23];
olive = [0.57, 0.57, 0.25];
oliveDk = [0.36, 0.36, 0.15];
ink = [0.08, 0.06, 0.05];
shorts = [0.07, 0.07, 0.08];
shortsHi = [0.27, 0.27, 0.39];
glove = [0.85, 0.15, 0.15];
gloveDk = [0.6, 0.03, 0.03];
band = [0.9, 0.9, 0.89];
bandDk = [0.62, 0.62, 0.6];
shoe = [0.08, 0.07, 0.06];
eyeRed = [0.86, 0.1, 0.08, NOGLOW];
sclera = [0.96, 0.95, 0.92];
nlRed = [0.75, 0.1, 0.12];
nlBlue = [0.1, 0.2, 0.6];

// A small ellipsoid at a lower resolution (muscle bumps, patches).
module sm(r, p, c, fn = 14) { color(c) translate(p) scale(r) sphere(1, $fn = fn); }

// The head's frame: translate(HP) rotate(HR) scale(HS). The rig copies these numbers.
HP = [-2.2, -2.6, 32.4];
HR = [13, 0, 5];
HS = 1.55;
// The ears lean back against the head's pitch so they stand up.
EAR = [-24, 16, 0];

// A flat ribbon through pts with half-heights hs, `th` thick.
module ribbon(pts, hs, c, th = 0.45) {
  color(c) for (i = [0 : len(pts) - 2]) hull() {
    translate(pts[i]) scale([th, th, 1]) sphere(hs[i], $fn = 12);
    translate(pts[i + 1]) scale([th, th, 1]) sphere(hs[i + 1], $fn = 12);
  }
}

// The line's jackal head (local frame: snout along -Y).
// L: how far the nose reaches along -Y.
module jackal_head(snoutTop, jaw, bandC, L = 10.1) {
  // skull and heavy cheeks
  blob([[[3.5, 3.7, 3.1], [0, 0.6, 0.5]], [[2.8, 2.6, 2.4], [0, -2.2, 0.1]]], fur);
  mirror_x() sm([1.8, 2.2, 1.7], [1.9, -1.6, -1.1], fur);
  // long snout: upper half and lower jaw, a dark nose
  blob([[[2.3, 2.4, 1.7], [0, -3.4, -0.4]], [[1.45, 1.7, 1.2], [0, 1.6 - L, -0.85]]], snoutTop);
  blob([[[2.1, 2.4, 1.2], [0, -3.4, -2.1]], [[1.25, 1.9, 0.85], [0, 2.5 - L, -1.95]]], jaw);
  ell([0.95, 0.8, 0.72], [0, 0.1 - L, -0.75], ink);
  // fangs at the corners of the mouth
  mirror_x() spike([0.75, 2.5 - L, -1.6], [0, -0.1, -0.9], 0.28, 0.04, [0.96, 0.94, 0.86]);
  // eyes: red irises in dark sockets under a hard brow that scowls down to the snout
  mirror_x() {
    ell([1.25, 0.45, 1.1], [2.15, -2.95, 0.9], ink);
    eye([2.15, -3.25, 0.9], 1.1, iris = eyeRed, sclera = sclera, pupil = ink, yaw = 15, lid = 0.36, lid_tilt = 30,
        lid_c = furDk, slit = 0.45, squint = 0.15, shine = true);
    color(fur) hull() {
      translate([0.8, -3.75, 1.85]) scale([0.4, 0.45, 0.32]) sphere(1, $fn = 12);
      translate([2.2, -3.4, 2.35]) scale([0.7, 0.45, 0.34]) sphere(1, $fn = 12);
      translate([3.3, -2, 2.55]) scale([0.45, 0.45, 0.34]) sphere(1, $fn = 12);
    }
  }
  // tall ears, dark inside
  mirror_x() {
    color(olive) translate([2.3, 1, 2.4]) rotate(EAR) scale([1, 0.55, 1]) cylinder(h = 4.4, r1 = 1.35, r2 = 0.08, $fn = 14);
    color(furDk) translate([2.35, 0.55, 2.7]) rotate(EAR) scale([0.6, 0.3, 1]) cylinder(h = 3.2, r1 = 0.9, r2 = 0.08, $fn = 10);
  }
  // headband round the back of the skull (the forehead stays bare, as drawn)
  color(bandC) intersection() {
    translate([0, 0.6, 0.5]) scale([3.75, 3.95, 3.35]) sphere(1, $fn = 28);
    translate([-5, 1.3, 1.1]) rotate([-12, 0, 0]) cube([10, 8, 1.1]);
  }
}

module yaschamp_head() {
  jackal_head(fur, olive, band, L = 8.8);
  // an olive stripe from the nose up the bridge to between the ears
  color(olive) intersection() {
    union() {
      blob([[[2.45, 2.55, 1.85], [0, -3.4, -0.4]], [[1.6, 1.85, 1.35], [0, -7.2, -0.85]]]);
      blob([[[3.65, 3.85, 3.25], [0, 0.6, 0.5]], [[2.95, 2.75, 2.55], [0, -2.2, 0.1]]]);
    }
    translate([-1.15, -12, -0.1]) cube([2.3, 12.4, 6]);
  }
}

// Head + its streaming band tails (world frame).
translate(HP) rotate(HR) scale(HS) yaschamp_head();
ribbon([[2.5, -0.8, 35.7], [5, 1.5, 36.9], [7, 3, 36.1], [8.6, 4, 36.9]], [0.75, 0.85, 0.75, 0.6], band);
ribbon([[2.5, -0.5, 35.1], [5.5, 1.5, 33.3], [9, 3, 34.2], [12, 4.5, 32.9]], [0.75, 0.9, 0.85, 0.7], band);
color(bandDk) translate([2.5, -0.6, 35.4]) scale([0.9, 0.9, 1.1]) sphere(1, $fn = 12);

// Torso: barrel chest on a narrower waist, traps rising into the head.
blob([[[10.5, 6.8, 6.2], [0, 0.5, 24.5]], [[7.6, 5.4, 4.5], [0, 0.5, 18.5]]], fur);
mirror_x() limb([3.5, 1.2, 29.2], [10.5, 0.8, 27.2], 2.9, 3.2, fur);
blob([[[4, 3.6, 2.4], [-0.8, -0.8, 29.5]], [[5, 4.2, 2], [0, 0.3, 28.5]]], fur);
// delts
mirror_x() ell([4, 4.2, 4], [11.6, 0.3, 25.6], fur);
mirror_x() color(furOr) translate([12.6, -2.8, 28]) rotate([0, 0, -35]) scale([1.6, 0.5, 1]) sphere(1, $fn = 12);
// pecs and their orange highlights
mirror_x() ell([4.6, 2.2, 3.4], [4.2, -5.2, 24.4], fur);
mirror_x() color(furOr) translate([3.6, -7.15, 22.8]) rotate([8, 0, -10]) scale([1.4, 0.4, 1.1]) sphere(1, $fn = 12);
color(furDk) translate([0, -6.6, 24.3]) scale([0.35, 0.6, 3]) sphere(1, $fn = 10);
// six-pack and the centre line
for (z = [20.4, 18.2, 16.1]) mirror_x() sm([1.5, 0.8, 0.95], [1.55, -4.75, z], fur);
color(furDk) translate([0, -5.2, 18.2]) scale([0.3, 0.5, 3.4]) sphere(1, $fn = 10);
// back: spine line, shoulder blades and lats
color(furDk) translate([0, 6.85, 23.5]) scale([0.4, 0.5, 5.5]) sphere(1, $fn = 10);
mirror_x() sm([3.4, 1.6, 3.2], [4.2, 5.6, 26.2], fur);
mirror_x() sm([3, 1.8, 4.2], [6.6, 4.4, 20.8], fur);
mirror_x() color(furDk) translate([6.5, 5.9, 22]) rotate([0, 25, 0]) scale([0.35, 0.5, 2.8]) sphere(1, $fn = 10);

// Arms: elbows out, fists on the hips.
mirror_x() {
  limb([11.5, 0.3, 26], [16, 1, 20], 3.6, 3, fur);                  // upper arm
  ell([3, 3, 3.3], [14.2, -0.6, 23.2], fur);                         // biceps
  limb([16, 1, 20], [12, -0.5, 17.6], 3, 2.3, fur);                  // forearm
  sm([2.6, 2.4, 2.3], [15, 0.2, 19.3], fur);                         // forearm bulge
  color(furHi) translate([15.6, -1.6, 21]) rotate([0, -30, -20]) scale([1.3, 0.5, 1.6]) sphere(1, $fn = 10);
  ell([2.7, 2.8, 2.6], [10.8, -1.4, 16.6], glove);                     // glove
  sm([1.2, 1.1, 1.4], [9.6, -3.6, 17.3], glove);                     // thumb
  color(gloveDk) translate([11.5, -0.9, 18.7]) rotate([-30, 0, 30]) cylinder(h = 0.9, r = 2.1, center = true, $fn = 16);
}

// Trunks.
blob([[[8.8, 6, 3.6], [0, 0.5, 13]], [[8, 5.6, 2.2], [0, 0.5, 15.5]]], shorts);
mirror_x() limb([5.5, 0.5, 12.5], [10, 0, 8.7], 4, 3.9, shorts);
// grey-blue sheen down the outer side of each leg
mirror_x() color(shortsHi) intersection() {
  limb([5.5, 0.5, 12.5], [10, 0, 8.7], 4.15, 4.05);
  translate([11.6, -3.5, 7.5]) cube([4, 6, 4]);
}
sm([1.4, 0.6, 0.6], [-2.5, -5.7, 14.3], shortsHi);
// Dutch flag patch on the near thigh.
translate([6.5, -3.55, 10.4]) rotate([0, 0, -24]) {
  color(nlRed) translate([0, 0, 0.6]) cube([2.4, 0.6, 0.6], center = true);
  color(band) cube([2.4, 0.6, 0.6], center = true);
  color(nlBlue) translate([0, 0, -0.6]) cube([2.4, 0.6, 0.6], center = true);
}

// Squat legs and black shoes.
mirror_x() {
  chain([[10, 0.5, 8.7], [10.8, 0.5, 5], [10.4, 0.5, 2.4]], [3.5, 2.8, 2.3], fur);
  color(furHi) translate([10.8, -2.2, 6.4]) scale([1.4, 0.6, 1.3]) sphere(1, $fn = 10);
  blob([[[2.9, 4, 1.6], [10.6, -1.5, 1.5]], [[2.5, 2.2, 1.8], [10.4, 1.4, 1.8]]], shoe);
  color(band) translate([10.6, -4.6, 2.5]) scale([0.4, 0.3, 0.3]) sphere(1, $fn = 8);
}
