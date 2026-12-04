// Yasprime: Yaschamp crowned champion. The same jackal boxer, more defined, wearing a red gold-fringed cape.
// Checklist (front sheet, 40 units tall):
//   head  brown jackal head turned to the viewer's left, the long snout to (-10.8, 29.2) with a dark nose; olive
//         lower jaw (z 27..30) and an olive cheek; ONE red eye under a heavy scowling brow (-2, 31.5), the far one
//         just peeking at (-7.4, 31.5); tall olive ears with dark insides and three gold hoops on each
//   band  red headband knotted behind, two tails streaming right with gold fringe ends at (9, 36) and (13, 32),
//         a green star (Moroccan flag) on the lower one
//   cape  red, a roll round the neck, one end blowing out over the near shoulder to (17.5, 22) with a gold fringe,
//         the two halves hanging at the sides behind the arms to the hem (z 4) with a gold fringe; the back is bare
//   chain gold necklace with a pendant at (-3.5, 25.5)
//   body  very muscular: delts, pecs, six-pack, red arm bands with gold trim on the upper arms
//   gloves red with a gold Y medallion, gold cuffs, on the hips at (-8.5, 16) and (8.5, 16)
//   belt  tan strap with a big gold title plate in front (-2.5, 16.5), red gems, a gold buckle at the back
//   trunks black: "Global champion" patch (blue / green) on the far thigh, Dutch flag + WBC patch on the near one
//   boots black, tall (to z 7.5), gold cuffs and toe caps, red laces
//   back  bare muscular back, glutes on the trunks, the scarf end blowing to screen-left
include <lib.scad>
// coarser default tessellation: the cape, belt and boots need the triangle budget
$fa = 10;
$fs = 0.9;

fur = [0.38, 0.27, 0.15];
furDk = [0.24, 0.15, 0.08];
furHi = [0.5, 0.37, 0.22];
olive = [0.46, 0.5, 0.27];
ink = [0.08, 0.05, 0.04];
shorts = [0.13, 0.12, 0.11];
shortsHi = [0.23, 0.24, 0.24];
glove = [0.74, 0.15, 0.16];
cape = [0.55, 0.12, 0.12];
capeHi = [0.65, 0.2, 0.19];
capeDk = [0.32, 0.04, 0.07];
gold = [0.86, 0.68, 0.32, NOGLOW];
goldDk = [0.6, 0.42, 0.14];
tan = [0.57, 0.45, 0.27];
boot = [0.13, 0.12, 0.11];
white = [0.9, 0.9, 0.88];
eyeRed = [0.86, 0.1, 0.08, NOGLOW];
sclera = [0.96, 0.95, 0.92];
nlRed = [0.75, 0.1, 0.12];
nlBlue = [0.1, 0.2, 0.6];

// A small ellipsoid at a lower resolution (muscle bumps, patches).
module sm(r, p, c, fn = 14) { color(c) translate(p) scale(r) sphere(1, $fn = fn); }

// The head's frame: translate(HP) rotate(HR) scale(HS). The rig copies these numbers.
HP = [-2.3, -2.6, 32.4];
HR = [10, 0, -28];
HS = 1.6;
// The ears lean back against the head's pitch so they stand up.
EAR = [-14, 18, 0];

// A flat ribbon through pts with half-heights hs, `th` thick.
module ribbon(pts, hs, c, th = 0.45) {
  color(c) for (i = [0 : len(pts) - 2]) hull() {
    translate(pts[i]) scale([th, th, 1]) sphere(hs[i], $fn = 12);
    translate(pts[i + 1]) scale([th, th, 1]) sphere(hs[i + 1], $fn = 12);
  }
}

// The line's jackal head (local frame: snout along -Y), as Yaschamp's.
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
    eye([2.15, -3.25, 0.9], 1, iris = eyeRed, sclera = sclera, pupil = ink, yaw = 15, lid = 0.52, lid_tilt = 32,
        lid_c = furDk, slit = 0.45, squint = 0.15, shine = true);
    color(fur) hull() {
      translate([0.8, -3.75, 1.85]) scale([0.4, 0.45, 0.32]) sphere(1, $fn = 12);
      translate([2.2, -3.4, 2.35]) scale([0.7, 0.45, 0.34]) sphere(1, $fn = 12);
      translate([3.3, -2, 2.55]) scale([0.45, 0.45, 0.34]) sphere(1, $fn = 12);
    }
  }
  // tall ears, dark inside
  mirror_x() {
    color(olive) translate([2.3, 1, 2.4]) rotate(EAR) scale([1, 0.55, 1]) cylinder(h = 4.6, r1 = 1.6, r2 = 0.08, $fn = 14);
    color(furDk) translate([2.35, 0.55, 2.7]) rotate(EAR) scale([0.6, 0.3, 1]) cylinder(h = 3.4, r1 = 1.1, r2 = 0.08, $fn = 10);
  }
  // headband round the back of the skull (the forehead stays bare, as drawn)
  color(bandC) intersection() {
    translate([0, 0.6, 0.5]) scale([3.75, 3.95, 3.35]) sphere(1, $fn = 28);
    translate([-5, 1.3, 1.1]) rotate([-12, 0, 0]) cube([10, 8, 1.1]);
  }
}

module yasprime_head() {
  jackal_head(fur, olive, cape, L = 8.4);
  // the olive runs up the cheek behind the mouth
  mirror_x() sm([1.2, 1.6, 1.1], [2.1, -2.2, -1.5], olive);
  // three gold hoops down the outer edge of each ear
  mirror_x() translate([2.3, 1, 2.4]) rotate(EAR) for (h = [1, 1.9, 2.8])
    color(gold) translate([1.6 * (1 - h / 4.6) + 0.05, 0, h]) rotate([90, 0, 0]) rotate_extrude($fn = 8) translate([0.32, 0]) circle(0.11, $fn = 4);
}

// Head + its streaming band tails with gold fringe ends and the green star.
translate(HP) rotate(HR) scale(HS) yasprime_head();
ribbon([[0.9, 1.8, 36], [3.5, 3.5, 37.4], [6, 5, 38], [7.8, 6, 37.6]], [1.1, 1.3, 1.5, 1.6], cape, 0.4);
ribbon([[7.8, 6, 37.6], [8.6, 6.5, 37.4]], [1.6, 1.55], gold, 0.42);
ribbon([[0.9, 1.6, 35.2], [4, 3, 34.5], [7.5, 4.5, 34.1], [10.8, 6, 33.1]], [1.1, 1.5, 1.65, 1.75], cape, 0.4);
ribbon([[10.8, 6, 33.1], [11.7, 6.4, 32.9]], [1.75, 1.7], gold, 0.42);
color([0.1, 0.4, 0.15]) translate([5.9, 3.05, 34.3]) rotate([0, 0, 23]) rotate([90, 0, 0])
  linear_extrude(0.5, center = true) polygon([for (i = [0 : 9]) let(r = i % 2 == 0 ? 0.85 : 0.36) [r * sin(i * 36), r * cos(i * 36)]]);
color(capeDk) translate([0.8, 1.7, 35.6]) scale([0.9, 0.9, 1.1]) sphere(1, $fn = 12);

// Torso: barrel chest on a narrower waist, traps rising into the head.
blob([[[10.5, 6.8, 6.2], [0, 0.5, 24.5]], [[7.6, 5.4, 4.5], [0, 0.5, 18.5]]], fur);
mirror_x() limb([3.5, 1.2, 29.2], [10.5, 0.8, 27.2], 2.9, 3.2, fur);
blob([[[4, 3.6, 2.4], [-0.8, -0.8, 29.5]], [[5, 4.2, 2], [0, 0.3, 28.5]]], fur);
// delts
mirror_x() sm([4, 4.2, 4], [11.6, 0.3, 25.6], fur, 20);
mirror_x() color(furHi) translate([12.6, -2.8, 28]) rotate([0, 0, -35]) scale([1.6, 0.5, 1]) sphere(1, $fn = 12);
// pecs and the cleft between them
mirror_x() sm([4.6, 2.2, 3.4], [4.2, -5.2, 24.4], fur, 20);
mirror_x() color(furHi) translate([3.6, -7.15, 25]) rotate([8, 0, -10]) scale([1.8, 0.4, 1]) sphere(1, $fn = 12);
color(furDk) translate([0, -6.6, 24.3]) scale([0.35, 0.6, 3]) sphere(1, $fn = 10);
// six-pack and the centre line
for (z = [20.4, 18.2, 16.1]) mirror_x() sm([1.5, 0.8, 0.95], [1.55, -4.75, z], fur);
color(furDk) translate([0, -5.2, 18.2]) scale([0.3, 0.5, 3.4]) sphere(1, $fn = 10);
// back: spine line, shoulder blades and lats
color(furDk) translate([0, 6.85, 23.5]) scale([0.4, 0.5, 5.5]) sphere(1, $fn = 10);
mirror_x() sm([3.4, 1.6, 3.2], [4.2, 5.6, 26.2], fur);
mirror_x() sm([3, 1.8, 4.2], [6.6, 4.4, 20.8], fur);
mirror_x() color(furDk) translate([6.5, 5.9, 22]) rotate([0, 25, 0]) scale([0.35, 0.5, 2.8]) sphere(1, $fn = 10);

// Gold chain and pendant.
color(gold) translate([-0.3, -2.2, 27.6]) rotate([-35, 0, 0]) rotate_extrude($fn = 24) translate([5.8, 0]) circle(0.5, $fn = 6);
sm([0.85, 0.55, 0.95], [-0.3, -7.3, 23.9], gold, 10);

// Arms: elbows out, fists on the hips; red arm bands with gold trim.
mirror_x() {
  limb([11.5, 0.3, 26], [16, 1, 20], 3.6, 3, fur);                  // upper arm
  sm([3, 3, 3.3], [14.2, -0.6, 23.2], fur, 18);                       // biceps
  limb([16, 1, 20], [12, -0.5, 17.6], 3, 2.3, fur);                  // forearm
  sm([2.6, 2.4, 2.3], [15, 0.2, 19.3], fur);                         // forearm bulge
  // arm band: a sleeve of discs square to the upper arm (balls would bulge over the elbow)
  color(cape) hull() for (q = [[[12.1, 0.43, 25.2], 3.75], [[13.9, 0.65, 22.8], 3.55]])
    translate(q[0]) rotate(_dir_rot([4.5, 0.7, -6])) cylinder(h = 0.1, r = q[1], center = true, $fn = 22);
  for (q = [[[12.1, 0.43, 25.2], 3.9], [[13.9, 0.65, 22.8], 3.7]])
    color(gold) translate(q[0]) rotate(_dir_rot([4.5, 0.7, -6])) cylinder(h = 0.5, r = q[1], center = true, $fn = 22);
  color(gold) translate([11.95, -0.57, 17.65]) rotate(_dir_rot([4, 1.5, 2.4])) cylinder(h = 0.7, r = 2.5, center = true, $fn = 18);       // glove cuff
  sm([2.8, 2.9, 2.7], [10.8, -1.4, 16.6], glove, 20);                   // glove
  sm([1.2, 1.1, 1.4], [9.6, -3.6, 17.3], glove);                     // thumb
  // gold Y medallion on the back of the glove
  color(gold) translate([12.2, -3.85, 16.8]) rotate([0, 0, 30]) rotate([90, 0, 0]) rotate_extrude($fn = 14) translate([0.95, 0]) circle(0.22, $fn = 5);
  color(gold) translate([12.2, -3.75, 16.8]) rotate([0, 0, 30]) for (a = [0, 120, 240]) rotate([0, a, 0]) translate([0, 0, 0.35]) cube([0.28, 0.4, 0.7], center = true);
}

// Trunks with glutes behind.
blob([[[8.8, 6, 3.6], [0, 0.5, 13]], [[8, 5.6, 2.2], [0, 0.5, 15.5]]], shorts);
mirror_x() limb([5.5, 0.5, 12.5], [10, 0, 8.7], 4, 3.9, shorts);
mirror_x() sm([3.8, 2.6, 3.1], [3.7, 4.4, 12.2], shorts, 10);
mirror_x() color(shortsHi) intersection() {
  limb([5.5, 0.5, 12.5], [10, 0, 8.7], 4.15, 4.05);
  translate([11.8, -3.5, 7.5]) cube([4, 6, 4]);
}
// "Global champion" patch on the far thigh, the Dutch flag, "WBC" and the name on the near one.
translate([-5.8, -4.15, 12.1]) rotate([0, 0, 18]) rotate([0, 12, 0]) {
  color([0.2, 0.45, 0.75]) cube([3.4, 0.5, 2.3], center = true);
  color([0.25, 0.6, 0.25]) translate([0.2, -0.2, 0.1]) scale([0.9, 0.2, 0.6]) sphere(1, $fn = 8);
}
translate([6.3, -3.6, 10]) rotate([0, 0, -24]) {
  color(nlRed) translate([0, 0, 0.55]) cube([2.4, 0.6, 0.55], center = true);
  color(white) cube([2.4, 0.6, 0.55], center = true);
  color(nlBlue) translate([0, 0, -0.55]) cube([2.4, 0.6, 0.55], center = true);
}
translate([9.3, -2.65, 10.2]) rotate([0, 0, -42]) rotate([0, -14, 0]) color(white) cube([1.9, 0.6, 1], center = true);
translate([6.8, -4, 12.9]) rotate([0, 0, -24]) color([0.75, 0.73, 0.7]) cube([3.6, 0.5, 0.45], center = true);

// Belt: tan strap, the gold title plate in front, red gems, a gold buckle behind.
color(tan) translate([0, 0.5, 15.5]) scale([7.95, 5.75, 1]) cylinder(h = 2.2, r = 1, $fn = 30);
color(gold) translate([0, 0.5, 15.45]) scale([8.05, 5.85, 1]) cylinder(h = 0.25, r = 1, $fn = 30);
color(gold) translate([0, 0.5, 17.5]) scale([8.05, 5.85, 1]) cylinder(h = 0.25, r = 1, $fn = 30);
sm([3.4, 0.9, 2.8], [0.2, -5.5, 16.6], gold, 20);
sm([2.2, 0.6, 1.9], [0.2, -6.1, 16.7], goldDk, 16);
sm([0.7, 0.4, 0.9], [0.2, -6.55, 16.6], gold, 10);
mirror_x() sm([0.5, 0.45, 0.5], [7.95 * sin(42), 0.5 - 5.75 * cos(42), 16.6], glove, 8);
sm([1.6, 0.6, 1.2], [0, 6.4, 16.6], gold, 12);

// Squat legs in tall black boots: gold cuffs and toe caps, red laces.
mirror_x() {
  chain([[10, 0.5, 8.7], [10.8, 0.5, 5], [10.4, 0.5, 2.4]], [3.5, 2.8, 2.3], fur);
  limb([10.5, 0.5, 2.4], [10.75, 0.5, 6.6], 2.75, 3, boot);
  color(gold) translate([10.75, 0.5, 6.6]) cylinder(h = 0.8, r = 3.15, $fn = 20);
  blob([[[2.9, 4, 1.6], [10.6, -1.5, 1.5]], [[2.5, 2.2, 1.8], [10.4, 1.4, 1.8]]], boot);
  sm([2.2, 1.4, 1.1], [10.6, -4, 1.3], gold, 12);
  sm([2.3, 1.2, 1], [10.4, 3.2, 1.4], gold, 12);
  for (z = [3.2, 4.3, 5.4]) color(cape) translate([10.6, -2.55, z]) rotate([10, 0, 0]) scale([1.1, 0.3, 0.22]) sphere(1, $fn = 8);
}

// Cape: a roll round the neck, one end blowing out over the near shoulder, and the two halves hanging at the sides.
color(cape) translate([0, 1, 28.3]) rotate([-25, 0, 0]) rotate_extrude($fn = 26) translate([6.2, 0]) scale([1, 1.25]) circle(1.4, $fn = 10);
ribbon([[3, 2.5, 29], [7, 2.8, 30.3], [11.5, 3.6, 29.8], [15, 4.4, 27.2], [17.6, 5, 23.6]], [2.4, 3, 3.3, 3.1, 2.7], cape, 0.42);
ribbon([[17.6, 5, 23.6], [18.4, 5.2, 22.6]], [2.7, 2.6], gold, 0.45);
ribbon([[7, 2.4, 31.8], [11.5, 3.2, 31.4], [15, 4, 28.9]], [0.5, 0.6, 0.55], capeHi, 0.6);

// A cape half: a conical shell round [0, 3.5] from r 20.5 at the hem (z 4) to r 12.5 at the shoulders (z 27), between
// the angles (degrees round from the front, -Y) of the wedge below: its front edge leans from 60 at the hem back to
// 116 at the shoulders, so the cape hangs behind the elbows and flares forward under them.
module wedge(a1, a2, z, R = 30) {
  translate([0, 3.5, z]) linear_extrude(0.01) polygon(concat([[0, 0]], [for (a = [a1 : 10 : a2]) [R * sin(a), -R * cos(a)]], [[R * sin(a2), -R * cos(a2)]]));
}
// the front edge per height, stacked in bands so it stays a plain edge (one hull would bulge forward between them)
EDGE = [[2, 60], [10, 72], [15, 88], [18, 104], [23, 112], [28, 116]];
module sector() { for (i = [0 : len(EDGE) - 2]) hull() { wedge(EDGE[i][1], 130, EDGE[i][0]); wedge(EDGE[i + 1][1], 130, EDGE[i + 1][0]); } }
module capeHalf() {
  color(cape) intersection() {
    difference() {
      translate([0, 3.5, 4]) cylinder(h = 23, r1 = 20.5, r2 = 12.5, $fn = 36);
      translate([0, 3.5, 3.9]) cylinder(h = 23.2, r1 = 19.8, r2 = 11.8, $fn = 36);
    }
    sector();
  }
  // darker lining on the inside
  color(capeDk) intersection() {
    difference() {
      translate([0, 3.5, 4]) cylinder(h = 22.9, r1 = 19.85, r2 = 11.85, $fn = 36);
      translate([0, 3.5, 3.9]) cylinder(h = 23.2, r1 = 19.6, r2 = 11.6, $fn = 36);
    }
    sector();
  }
  // gold hem band and tassels
  color(gold) intersection() {
    difference() {
      translate([0, 3.5, 4]) cylinder(h = 1.2, r1 = 20.75, r2 = 20.45, $fn = 36);
      translate([0, 3.5, 3.9]) cylinder(h = 1.4, r = 19.6, $fn = 36);
    }
    sector();
  }
  for (a = [62 : 13 : 128]) color(goldDk) translate([0, 3.5, 2.9]) rotate([0, 0, a]) translate([0, -20.5, 0]) cylinder(h = 1.3, r1 = 0.22, r2 = 0.42, $fn = 5);
  // folds
  for (a = [105, 125]) color(capeDk) hull() {
    translate([0, 3.5, 5.2]) rotate([0, 0, a]) translate([0, -20.6, 0]) sphere(0.6, $fn = 6);
    translate([0, 3.5, 24]) rotate([0, 0, a + 15]) translate([0, -13.3, 0]) sphere(0.25, $fn = 6);
  }
  // where it hangs off the shoulder
  color(cape) hull() {
    sm([2.2, 1.6, 1.2], [8.8, 5, 27.8], cape, 12);
    sm([1, 2.2, 1], [11.6, 6.6, 26.6], cape, 12);
  }
}
mirror_x() capeHalf();
