// Augurvane: a standing navy raven seer, its head turned to the viewer's left in near profile under a crest of spiky
// feathers swept up and back with cream tips; a big cream beak pointing down, a round white eye and a third, taller
// eye on the forehead, both rimmed in magenta; a pale collar strap with a white-violet gem; big wings spread low,
// navy coverts over long cream blade feathers with grey eye markings; a gold lantern hanging from the far wing-hand.
//
// Checklist (front sheet, read with +2 on x: the art's centre line sits 2 units left of the body's):
//   head: centre (2.5, 29), skull z 23..35; turned about 55 deg so the beak points down-left.
//   beak: cream [0.90, 0.84, 0.69], base (-3.6, 26), tip (-7, 21.6), a big curved wedge.
//   near eye: white, magenta rim, centre (0.1, 27), 3.5 x 3.3. Third eye: (-3.1, 30.5), 3.2 x 4.5, a tall oval.
//   crest: tips (-2.5, 37.5) grey, (0, 39.5) cream, (4.5, 39) cream, (10.5, 35) cream, navy spikes (9.3, 30), (8, 27.4).
//   collar: a pale strap [0.28, 0.26, 0.33] round the neck, low at the front; gem (-2.5, 18.5) white and violet.
//   body: navy [0.17, 0.15, 0.24], x -7..5, z 6..25.
//   near wing: coverts from the shoulder (2..12, 15..24), cream feathers 2..17.8, z 3.4..18.7, grey eye spots.
//   far wing: cream fingers -13.8..-4, z 4..11.4, below the lantern.
//   lantern: gold, x -11.2..-6.7, z 6.6..19, ring held in cream claws at (-8, 18.5); a glowing flame inside.
//   legs: navy, thick; feet cream, far foot (-4.5, 2.5) a little forward, near foot (4.5, 1.5).
//   back: the crest's cream tips, both wings spread, long cream tail feathers between them (z 9..18).
include <lib.scad>

navy = [0.17, 0.15, 0.24];
navyDk = [0.11, 0.10, 0.18];
strap = [0.28, 0.26, 0.33];
cream = [0.90, 0.84, 0.69, NOGLOW];
creamDk = [0.68, 0.63, 0.53];
grey = [0.55, 0.53, 0.52];
white = [0.99, 0.96, 0.99, NOGLOW];
rim = [0.75, 0.35, 0.78];
rimDk = [0.40, 0.03, 0.47];
gold = [0.88, 0.66, 0.22];
goldDk = [0.50, 0.33, 0.12];
flame = [0.98, 0.87, 0.44, GLOW];
core = [1.0, 0.98, 0.9, GLOW];

H = [1.8, 2, 29];   // the head's centre
HR = -55;           // turned towards the viewer's left

// A white eye in a magenta rim, no pupil; lib.scad eye()'s sclera size so the rig's lids fit. `tall` stretches it.
module rimEye(size, tall = 1) {
  scale([1, 1, tall]) {
    color(rimDk) translate([0, size * 0.12, 0]) scale([1.24, 0.4, 1.36]) sphere(size, $fn = 20);
    color(rim) translate([0, size * 0.06, 0]) scale([1.14, 0.42, 1.27]) sphere(size, $fn = 20);
    color(white) scale([1, 0.45, 1.15]) sphere(size, $fn = 20);
    color([0.95, 0.7, 0.95]) translate([-0.1 * size, -0.42 * size, 0.25 * size]) scale([0.35, 0.1, 0.25]) sphere(size, $fn = 10);
  }
}

// A crest feather: a flat blade from `b` to `t`, the outer share `tipK` in the tip colour.
module feather(b, t, w, tc, tipK = 0.45) {
  m = b + (t - b) * (1 - tipK);
  color(navy) hull() {
    translate(b) scale([0.42 * w, 1.2 * w, w]) sphere(1, $fn = 12);
    translate(m) scale([0.3 * w, 0.7 * w, 0.7 * w]) sphere(1, $fn = 10);
  }
  color(tc) hull() {
    translate(m) scale([0.28 * w, 0.66 * w, 0.66 * w]) sphere(1, $fn = 10);
    translate(t) sphere(0.25, $fn = 6);
  }
}

module headLocal() {
  // skull: round, a little longer than wide, the cheeks full under the eyes
  blob([[[5.4, 5.8, 6.0], [0, -0.4, 0.2]], [[4.2, 4.6, 4.2], [0, -2.2, -2.2]]], navy);
  // crest: the long feathers swept up and back, then the short jagged ones down the back of the head
  feather([0, -3.0, 3.8], [0, -5.4, 9.2], 2.2, grey, 0.4);
  feather([0, -1.0, 4.4], [0, -2.6, 10.6], 2.6, cream);
  feather([1.4, 1.0, 4.2], [1.0, 2.0, 10.2], 2.6, cream);
  feather([-1.4, 1.0, 4.2], [-1.0, 1.4, 9.4], 2.3, cream);
  feather([0, 2.6, 3.0], [0, 8.6, 6.2], 2.6, cream, 0.5);
  feather([2.4, 2.4, 2.2], [2.8, 7.4, 4.6], 1.9, navy);
  feather([-2.4, 2.4, 2.2], [-2.8, 7.4, 4.6], 1.9, navy);
  feather([0, 3.0, 0.4], [0, 7.6, 0.8], 2.0, navy);
  feather([0, 2.6, -2.0], [0, 6.6, -2.8], 1.8, navy);
  feather([3.0, 2.0, -0.6], [4.4, 5.4, -2.0], 1.5, navy);
  // eyes: the near one on the cheek, its mirror on the far side, the third one tall on the forehead
  mirror_x() translate([4.5, -2.6, -1.8]) rotate([0, 0, 75]) rimEye(1.75);
  translate([2.7, -4.9, 1.0]) rotate([0, 0, 36]) rimEye(1.8, 1.22);
  // beak: a big cream wedge pointing down and forward, the lower mandible a shade darker
  color(cream) hull() {
    translate([0, -5.9, -1.6]) scale([3.1, 2.4, 2.5]) sphere(1, $fn = 18);
    translate([0, -8.9, -4.2]) scale([1.8, 1.6, 1.7]) sphere(1, $fn = 12);
    translate([0, -10.6, -7.8]) sphere(0.45, $fn = 8);
  }
  color(creamDk) hull() {
    translate([0, -5.6, -3.6]) scale([2.4, 1.8, 1.4]) sphere(1, $fn = 14);
    translate([0, -7.8, -6.2]) sphere(0.5, $fn = 8);
  }
}
translate(H) rotate([0, 0, HR]) headLocal();

// ---- Body: an upright egg, the collar strap round the neck with the gem hanging at the front.
blob([[[6.2, 6, 8], [0, 0.5, 15]], [[5, 5, 4.5], [0, 0.2, 8.5]], [[4.6, 4.6, 3.6], [0.6, 0.8, 22]]], navy);
color(strap) translate([0.4, 0.6, 22.6]) rotate([-20, 0, 0]) scale([1, 1, 0.8]) rotate_extrude($fn = 28) translate([4.6, 0]) circle(1.35, $fn = 10);
color(rimDk) translate([0, -6.0, 18.8]) scale([1.0, 0.55, 1.75]) sphere(1, $fn = 14);
color(white) translate([0, -6.35, 18.8]) scale([0.65, 0.4, 1.35]) sphere(1, $fn = 12);
// Tail: long cream feathers hanging at the back between the wings.
ell([3, 2.2, 3.4], [0, 5.4, 11], navy);
for (a = [-18, 0, 18]) petal([1.5, 0.7, 5.2], [sin(a) * 2.2, 6.6, 11.5], [-18, a, 0], cream);

// ---- Wings: flat outlines read off the sheet (sheet x + 2, divided by 0.866 so they land 1:1 at y = 0).
function wx(pts) = [for (p = pts) [(p[0] + 2) / 0.866, p[1]]];
nearFeathers = wx([[0, 18.7], [0.7, 16.5], [2.2, 14.3], [5.4, 13.8], [8, 14], [9.3, 16.7], [10.5, 16.7], [11.4, 15],
  [11.6, 13.9], [14.2, 12.3], [11.1, 12.3], [13.4, 11.8], [12.9, 10.5], [14.5, 7.8], [14.7, 5.9], [15.8, 5.4],
  [14.2, 5], [11.4, 6.7], [10, 6.7], [10.5, 3.4], [8.2, 4.1], [6.7, 5], [6, 5.9], [4.4, 8.9], [2.4, 9.9], [1.6, 12.1],
  [0.4, 13.9], [0, 16.3]]);
nearCoverts = wx([[0, 23], [3, 24.4], [6.5, 21.5], [10.5, 17], [8, 15.6], [6, 17.2], [5.8, 14], [4.4, 15.4], [1.8, 15.4],
  [0, 18]]);
farFeathers = wx([[-11.8, 11.4], [-8.9, 11.4], [-7.8, 11], [-6.9, 9.6], [-6, 8.3], [-7.1, 5.8], [-8.4, 5.6],
  [-10.4, 5.4], [-11.8, 4.1], [-12.3, 5], [-14.3, 4.9], [-15.8, 4.1], [-15.8, 5.2], [-15.1, 6.9], [-14.5, 8.1],
  [-13.8, 9.4], [-13.3, 10.7]]);
farCoverts = wx([[-6.4, 18], [-4.8, 19.5], [-4.6, 12], [-6.2, 9.6], [-9, 9.4], [-11.6, 10.4], [-9.4, 12.6]]);
// near wing (+X): plates at y 0.6 plus three grey eye markings on its front
translate([0, 0.6, 0]) {
  plate(nearFeathers, 1.2, 0.3, cream);
  plate(nearCoverts, 1.9, 0.4, navy);
  for (m = [[6.5, 11.4], [12.4, 9.2], [13.8, 6.4]]) color(grey) translate([(m[0] + 2) / 0.866, -0.62, m[1]])
    rotate([90, 0, 0]) difference() {
      scale([0.75, 1.1, 1]) cylinder(h = 0.12, r = 1, center = true, $fn = 14);
      scale([0.4, 0.65, 1]) cylinder(h = 1, r = 1, center = true, $fn = 12);
    }
}
// far wing (-X): behind the lantern, its cream fingers below
translate([0, 1.6, 0]) {
  plate(farFeathers, 1.2, 0.3, cream);
  plate(farCoverts, 1.9, 0.4, navy);
}

// ---- The far wing-hand holds the lantern out by its ring.
limb([-4.6, -0.8, 21.5], [-7.6, -3.6, 19.4], 1.6, 1.2, navy);
for (a = [-30, 0, 30]) limb([-7.8, -3.9, 19.3], [-7.8 + sin(a) * 1.5, -4.6, 18.4 - cos(a) * 0.5], 0.5, 0.3, cream);
module lantern() {
  // ring handle, cap, roof, the glass with its four bars and a bright core, the base
  color(gold) translate([0, 0, 11.6]) rotate([90, 0, 0]) rotate_extrude($fn = 18) translate([1.1, 0]) circle(0.28, $fn = 8);
  color(goldDk) translate([0, 0, 10.1]) cylinder(h = 0.6, r1 = 0.9, r2 = 0.6, $fn = 14);
  color(gold) translate([0, 0, 8.2]) cylinder(h = 2.0, r1 = 2.2, r2 = 0.9, $fn = 16);
  color(flame) translate([0, 0, 1.4]) cylinder(h = 6.8, r = 1.75, $fn = 16);
  color(gold) for (a = [45 : 90 : 359]) rotate([0, 0, a]) translate([1.7, 0, 1.4]) cylinder(h = 6.8, r = 0.32, $fn = 6);
  color(core) translate([0, 0, 4.4]) scale([0.9, 0.9, 1.4]) sphere(1.1, $fn = 12);
  color(goldDk) cylinder(h = 1.4, r1 = 1.6, r2 = 2.2, $fn = 16);
}
translate([-7.9, -4.4, 6.6]) lantern();

// ---- Legs: thick navy shanks, cream feet with three toes forward and one back.
module foot(p, turn) {
  translate(p) rotate([0, 0, turn]) {
    for (a = [-36, 0, 36]) {
      limb([0, 0, 0.8], [sin(a) * 3.2, -cos(a) * 3.2, 0.6], 0.8, 0.55, cream);
      spike([sin(a) * 3.4, -cos(a) * 3.4, 0.6], [sin(a) * 0.9, -cos(a) * 0.9, -0.4], 0.45, 0.05, creamDk);
    }
    limb([0, 0, 0.8], [0, 2.6, 0.6], 0.65, 0.5, cream);
  }
}
limb([3.0, 0.5, 8.5], [4.4, 0.8, 1.2], 1.8, 1.3, navy);
foot([4.4, 0.8, 0], 10);
limb([-3.0, 0.5, 8.5], [-5.0, -1.2, 1.2], 1.8, 1.3, navy);
foot([-5.0, -1.2, 0], -14);
