// Meteorb: a lumpy charcoal meteor ball split into pillowy plates by wide glowing aqua seams, two big upright oval
// eyes (aqua, white glint at the upper left) in dark sockets on the front, an ember-orange rim round its outline and
// six small rocks with ember caps hanging round it.
//
// Checklist (front sheet, x = sheet x, z = sheet z; the lowest pebble is the "feet", the ball floats over it):
//   - ball: x -18..16.6, z 2.3..39.3, centre ~(-0.7, 20.8): a 17.4 radius ball, a little taller than wide
//   - plates (front): top-left (-3, 35), big upper-right (8, 30) with a big crater at (7, 31) and a dark one at
//     (14, 24), left eye plate (-12, 21) with a crater at (-12, 28), right eye plate (1, 18), lower-right (10, 12) with
//     a crater at (10, 10), bottom-left (-7.5, 7.4), bottom (2.6, 4.7); a seam runs down between the two eyes
//   - plates (back): a big centre plate with a huge crater and four smaller ones, a ring of plates round it, each
//     with a crater
//   - seams: aqua M1 [0.48, 0.89, 0.74], 1 to 2 units wide, the core showing between the plates
//   - eyes: sockets ~7 wide x 9.2 tall (ink), aqua ovals 4.5 x 6.6 inside, white glint upper left; centres at sheet
//     (-10.7, 19.8) and (0.6, 19.8); a lit grey rim round each socket
//   - ember M2 [0.96, 0.54, 0.38] (GLOWS) on the outline: top, left side, lower right; the same on the back
//   - pebbles: (-14.5, 33.8) r 1.7, (-20, 25.8) r 1.1, (-15.5, 7.5) r 2, (15.8, 32.5) r 1.6, (19.7, 16.2) r 1.9,
//     (11, 1.6) r 1.6: charcoal with an ember cap on top
include <lib.scad>

rock = [0.38, 0.39, 0.42];
rockLit = [0.47, 0.47, 0.49];
crater = [0.23, 0.26, 0.29];
seam = [0.47, 0.97, 0.85, NOGLOW];
ember = [0.96, 0.54, 0.38, GLOW];
emberRim = [0.96, 0.54, 0.38, NOGLOW];  // the outline band: lit like the sprite, but too much surface to glow
ink = [0.04, 0.12, 0.19];
eyeC = [0.47, 0.97, 0.85, NOGLOW];

C = [0, 0, 20.8];   // centre of the ball
R = 16.8;           // base radius; plates swell to ~17.5 at their middles
ZS = 1.05;          // the ball is a little taller than wide
GAP = 1.05;         // half a seam
VIEWD = [-0.5, 0.866, 0];  // the camera's depth axis: the ember band rings the outline seen from front and back

// Direction from azimuth p (0 = front -Y, +90 = +X) and elevation e.
function dir(p, e) = [sin(p) * cos(e), -cos(p) * cos(e), sin(e)];

// Plate sites [azimuth, elevation], read off the front and back sheets (front axis is azimuth 30, back 210).
SITES = [[12, 55], [63, 32], [-18, 2], [36, -8], [74, -32], [-17, -53], [61, -73],
         [217, 0], [168, 45], [250, 45], [159, 10], [157, -28], [267, 10], [286, -32], [210, -70]];
D = [for (s = SITES) dir(s[0], s[1])];
NS = len(D);

// One plate: a pillow (a sphere pulled towards the site so the middle bulges) cut to the site's Voronoi cell.
module cell(i, grow = 0) {
  intersection() {
    translate(D[i] * 5) sphere(R - 5 + 0.9 + grow, $fn = 40);
    intersection_for (j = [for (k = [0 : NS - 1]) if (k != i) k]) let(n = (D[i] - D[j]) / norm(D[i] - D[j]))
      translate(n * (GAP - grow)) rotate(_dir_rot(n)) translate([-60, -60, 0]) cube(120);
  }
}

// A crater at [azimuth, elevation, radius]: a lit rim ring round a dark floor.
module craterAt(k) {
  rotate([0, 0, k[0]]) rotate([-k[1], 0, 0]) translate([0, -17.5, 0]) rotate([90, 0, 0]) {
    color(rockLit) rotate_extrude($fn = 18) translate([k[2], 0]) scale([0.7, 0.45]) circle(0.55, $fn = 8);
    color(crater) scale([k[2] * 1.05, k[2] * 1.05, 0.4]) sphere(1, $fn = 16);
  }
}
CRATERS = [[60, 36, 2.6], [88, 12, 2.4], [-21, 24, 2.0], [30, 66, 1.6], [80, -40, 2.2],
           [200, 3, 3.2], [223, 22, 1.9], [240, -3, 2.3], [218, -26, 2.1], [163, 13, 2.4], [172, 58, 1.9],
           [237, 62, 1.7], [263, 28, 1.8], [161, -19, 2.0], [174, -37, 1.7], [248, -44, 1.9]];

// An eye at azimuth p: lit rim, ink socket, aqua oval, white glint at its upper left.
module eyeAt(p) {
  rotate([0, 0, p]) rotate([-1, 0, 0]) translate([0, -16.9, 0]) {
    color(rockLit) scale([3.9, 0.95, 5.0]) sphere(1, $fn = 24);
    color(ink) translate([0, -0.25, 0]) scale([3.55, 1.0, 4.65]) sphere(1, $fn = 24);
    color(eyeC) translate([0, -0.55, 0]) scale([2.25, 0.95, 3.3]) sphere(1, $fn = 22);
    color("white") translate([-0.75, -1.35, 1.1]) scale([0.75, 0.3, 0.9]) sphere(1, $fn = 10);
  }
}

translate(C) scale([1, 1, ZS]) {
  // Glowing core that shows through the seams.
  color(seam) sphere(R - 0.75, $fn = 40);
  // Rock plates, and an ember skin on the parts of the outer plates that lie on the outline band.
  for (i = [0 : NS - 1]) {
    color(rock) cell(i);
    if (abs(D[i] * VIEWD) < 0.8 && D[i][2] > -0.75) color(emberRim) intersection() {
      cell(i, 0.15);
      rotate(_dir_rot(VIEWD)) translate([-30, -30, -4.8]) cube([60, 60, 9.6]);
      translate([-30, -30, -12.5]) cube(60);
    }
  }
  for (k = CRATERS) craterAt(k);
  // Face: two big upright eyes either side of the seam that runs down the front.
  for (p = [-8, 32]) eyeAt(p);
}

// Pebbles: [sheet x, z, radius, depth y]; charcoal with an ember cap on top.
PEBBLES = [[-14.5, 33.8, 1.7, -1], [-20, 25.8, 1.1, 1], [-15.5, 7.5, 2.0, -1], [15.8, 32.5, 1.6, 1],
           [19.7, 16.2, 1.9, 0], [11, 1.6, 1.6, -2]];
for (q = PEBBLES) translate(fromSheet(q[0], q[1], q[3])) rotate([0, 25, 20]) {
  color(rock) scale([1.15, 1, 0.9]) sphere(q[2], $fn = 14);
  color(ember) translate([-0.25, 0, 0.35] * q[2]) scale([0.95, 0.85, 0.65]) sphere(q[2], $fn = 12);
}
