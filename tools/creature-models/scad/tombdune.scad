// Tombdune: a sandstone sarcophagus on stubby feet; its tall arched lid stands open behind like a hood, and a glossy
// speckled purple ooze spirit wearing a sandstone mask wells out of it, its dripping arms flung wide over the rim.
// Checklist (front sheet, units of 40):
//   coffin   a six-sided tapered vessel, a vertex at sheet x 0.5 (scad angle 300), z 3.5..19.5, sheet x -7..7 at the
//            foot, -8.8..9 at the jagged rim; a gold band under the rim; a big gold square spiral on the front face
//            (normal 270) and the back-left face (150), gold bars on the faces at 330 and 90. Six stubby block feet.
//   lid      a tall arched hollow shell behind the head, z 18..39.4: its +X wall (sheet x 4..8.2) carries a gold spiral,
//            its inside is dark, its top arches over the head; from the back it covers the +X half, the ooze shows on
//            the -X half.
//   mask     sandstone, sheet x -9.9..1.6, z 24..35.7, wide brow with corners, tapering to a chin point; a gold V tiara
//            with a gold diamond on the brow. The face is turned a little to the creature's right (-X).
//   eyes     two white eyes with glowing pink cores in purple sockets, sheet (-7.2, 28.1) and (-2, 28).
//   ooze     purple [0.49, 0.30, 0.65] with white speckles; torso sheet x -6..4, z 15..27; arms out to sheet x +-15 at
//            z 19..23, thinning at the elbow and spreading into a splat hand, lumpy, drips with beads hanging to
//            z 15.5, a loose drop under each hand.
include <lib.scad>

stone = [0.78, 0.63, 0.4];
stoneDark = [0.6, 0.46, 0.3];
gold = [0.95, 0.76, 0.3, GLOW];
goldDim = [0.95, 0.76, 0.3, NOGLOW];
inside = [0.2, 0.16, 0.19];
ooze = [0.49, 0.3, 0.65];
oozeDark = [0.34, 0.21, 0.51];
speck = [0.95, 0.93, 0.98, NOGLOW];
eyeWhite = [0.98, 0.94, 0.98, NOGLOW];
eyePink = [0.93, 0.5, 0.85, GLOW];
pebble = [0.36, 0.28, 0.24];

// Square spiral glyph, flat in the XZ plane facing -Y (size s).
module glyph(s) {
  color(gold) {
    w = s * 0.14;
    rotate([0, 45, 0]) difference() {
      cube([s, w * 1.4, s], center = true);
      cube([s - 2 * w, w * 3, s - 2 * w], center = true);
    }
    rotate([0, 45, 0]) {
      translate([-s * 0.18, 0, 0]) cube([w, w * 1.4, s * 0.45], center = true);
      translate([0, 0, s * 0.18]) cube([s * 0.4, w * 1.4, w], center = true);
      translate([s * 0.12, 0, 0]) cube([w, w * 1.4, s * 0.3], center = true);
    }
  }
}

// ---- Coffin: a hexagonal tapered vessel (vertices at 0, 60, ... deg), hollow, with a jagged broken rim.
H0 = 3.5; H1 = 19.5; R0 = 8; R1 = 10.3;
function rAt(z) = R0 + (R1 - R0) * (z - H0) / (H1 - H0);
for (a = [0 : 60 : 300]) color(stoneDark) translate([7 * cos(a), 7 * sin(a), 1.9]) rotate([0, 0, a]) cube([3.2, 3.4, 3.8], center = true);
color(stone) difference() {
  translate([0, 0, H0]) cylinder(h = H1 - H0, r1 = R0, r2 = R1, $fn = 6);
  translate([0, 0, H0 + 2]) cylinder(h = H1, r1 = R0 - 1.4, r2 = R1 - 1.4, $fn = 6);
  for (n = [[240, 2.6], [0, 2.2], [120, 2.4], [285, 1.8], [180, 1.6], [60, 2]])
    translate([rAt(H1) * cos(n[0]), rAt(H1) * sin(n[0]), H1]) rotate([0, 0, n[0]]) rotate([0, 45, 0]) cube(n[1] * 1.4, center = true);
  // The rim broken low at the front where the ooze spills over.
  intersection() {
    prism([[-6.6, 21], [-5.6, 17.6], [-4.5, 18.2], [-3.4, 16], [-2, 16.8], [-0.6, 15.2], [0.8, 16.4], [2, 15.8], [3.2, 17.8], [4, 21]]);
    translate([-20, -20, 0]) cube([40, 20, 30]);
  }
}
color(stoneDark) translate([0, 0, H0]) cylinder(h = 1.2, r = R0 + 0.3, $fn = 6);
// Gold band under the rim.
color(goldDim) translate([0, 0, 14.3]) cylinder(h = 0.7, r1 = rAt(14.3) + 0.12, r2 = rAt(15) + 0.12, $fn = 6);
// Spirals on the faces at 270 and 150, bars on the faces at 330 and 90.
for (a = [270, 150]) {
  ap = rAt(9.5) * cos(30);
  translate([(ap + 0.1) * cos(a), (ap + 0.1) * sin(a), 9.5]) rotate([0, 0, a + 90]) rotate([-7, 0, 0]) glyph(5.6);
}
for (a = [330, 90]) {
  ap = rAt(9.5) * cos(30);
  translate([(ap + 0.1) * cos(a), (ap + 0.1) * sin(a), 9.5]) rotate([0, 0, a + 90]) rotate([-7, 0, 0])
    for (dx = [-1.4, 0, 1.4]) color(goldDim) translate([dx, 0, dx == 0 ? 0.4 : 0]) cube([0.7, 0.6, 5.2], center = true);
}

// ---- Lid: a tall arched hollow shell round the axis (0, 3), standing behind the head.
LC = [-0.5, 2.5];
module lidOuter() hull() {
  translate([LC[0], LC[1], 18]) scale([7.5, 6.5, 1]) cylinder(h = 14, r = 1, $fn = 36);
  translate([LC[0], LC[1], 32]) scale([7.5, 6.5, 7.4]) sphere(1, $fn = 36);
}
module lidInner() hull() {
  translate([LC[0], LC[1], 16]) scale([6, 5, 1]) cylinder(h = 16, r = 1, $fn = 36);
  translate([LC[0], LC[1], 32]) scale([6, 5, 5.8]) sphere(1, $fn = 36);
}
// Where the shell is: the sector from -45 to 150 deg below z 32.5; above it the whole arch behind y = -1.5.
module lidZone() {
  translate([0, 0, 17]) linear_extrude(15.5) polygon(concat([LC], [for (a = [-35 : 15 : 160]) LC + 20 * [cos(a), sin(a)]]));
  translate([-20, 1, 32.5]) cube([40, 30, 10]);
}
module lidInnerBig() translate([LC[0], LC[1], 31]) scale(1.04) translate([-LC[0], -LC[1], -31]) lidInner();
color(stone) intersection() { difference() { lidOuter(); lidInnerBig(); } lidZone(); }
// The dark inside of the shell.
color(inside) intersection() {
  difference() { lidInnerBig(); lidInner(); }
  lidOuter();
  lidZone();
}
// Spirals on the lid: its +X wall (front art) and its back (back art).
for (g = [[8, 30.5], [60, 29.5]]) {
  a = g[0];
  translate([LC[0] + 7.55 * cos(a), LC[1] + 6.55 * sin(a), g[1]]) rotate([0, 0, a + 90]) scale([1, 0.6, 1]) glyph(4);
}

// ---- Ooze spirit.
color(ooze) hull() {
  translate([0, 0, 17.6]) scale([8.2, 7.4, 2.4]) sphere(1, $fn = 28);
  translate([-0.5, -1, 23]) scale([5.6, 5, 3.6]) sphere(1, $fn = 28);
}
// Ooze bulging through the broken front.
color(ooze) translate([-1.4, -6.6, 17]) scale([4.2, 2.4, 2.2]) sphere(1, $fn = 20);
// Ooze spilling over the front rim.
limb([-1.2, -7.2, 18.2], [-1.2, -8.9, 15.6], 1.1, 0.7, ooze);
// Arms flung wide: goo, not tubes. Each arm is a run of squashed blobs that thins at the elbow and spreads into a
// wide splat of a hand, lumps on top, a sagging web under the shoulder, and drips that neck in and end in a bead.
ARM = [[4, -1, 21], [9, -1.6, 22.2], [13, -1.6, 21.6], [16.6, -1, 20.6]];
// [centre, radii] along the arm, shoulder to fingertips
ARMB = [[[4, -1, 21], [2.5, 2.1, 2.4]], [[6.6, -1.3, 21.8], [1.9, 1.7, 1.75]], [[9, -1.6, 22.0], [1.6, 1.4, 1.4]],
        [[11.2, -1.6, 21.6], [2.0, 1.5, 1.8]], [[13.6, -1.5, 20.6], [2.6, 1.8, 2.5]], [[16.2, -1.2, 19.6], [2.0, 1.4, 1.9]]];
module goo(b) translate(b[0]) scale(b[1]) sphere(1, $fn = 20);
// A drip from (x, z0) on the underside down to z1: a fat root, a thin neck, a bead at the end.
module drip(x, y, z0, z1, r) {
  m = z1 + (z0 - z1) * 0.38;
  hull() { translate([x, y, z0]) sphere(r, $fn = 12); translate([x + 0.15, y - 0.05, m]) sphere(r * 0.42, $fn = 10); }
  hull() { translate([x + 0.15, y - 0.05, m]) sphere(r * 0.42, $fn = 10); translate([x + 0.25, y - 0.1, z1 + r * 0.7]) sphere(r * 0.72, $fn = 12); }
}
DRIPS = [[11.6, 19.6, 16.6, 0.85], [13.4, 18.8, 15.2, 1.0], [15.1, 18.6, 16.0, 0.85], [16.9, 18.4, 17.0, 0.65], [8, 20.9, 18.2, 0.75]];
mirror_x() color(ooze) {
  for (k = [0 : len(ARMB) - 2]) hull() { goo(ARMB[k]); goo(ARMB[k + 1]); }
  // lumps along the top
  for (l = [[[6, -1.2, 23.1], [1.4, 1.3, 1.1]], [[10.6, -1.7, 23.1], [1.2, 1.1, 0.9]], [[14.4, -1.3, 22.7], [1.5, 1.3, 1.1]]]) goo(l);
  // the web sagging from the torso to the elbow
  hull() { goo([[4.4, -1, 19.2], [2.2, 1.8, 1.3]]); goo([[8.6, -1.6, 20.6], [1.2, 1.1, 0.7]]); }
  // the splat of a hand, spreading and drooping
  goo([[17.3, -1.1, 18.8], [1.3, 1.1, 1.2]]);
  for (d = DRIPS) drip(d[0], -1.6, d[1], d[2], d[3]);
}
mirror_x() ell([0.7, 0.7, 0.9], [15.2, -2, 14], oozeDark);
// White speckles on the ooze (its gloss in the art).
// the hull's front between the two ellipsoids, roughly
function hullY(x, z) = z > 23 ? 0 : (-7.4 + (z - 17.6) / 5.4 * 1.9) * sqrt(max(0.05, 1 - pow(x / 7.5, 2)));
function torsoY(x, z) = -0.5 - 4.6 * sqrt(max(0.05, 1 - pow((x + 0.5) / 5, 2) - pow((z - 23) / 3.6, 2)));
for (p = [[-2, 21.6], [0.2, 22.8], [-3.4, 24], [1.8, 20.8], [-1, 19.9], [2.6, 23.4], [-4, 21.2], [0.6, 25.2], [-2.4, 25.6],
          [-1.4, 22.6], [-2.8, 20.4], [-0.4, 21.2], [-1.8, 23.6], [-3.2, 22.4]])
  color(speck) translate([p[0], min(torsoY(p[0], p[1]), hullY(p[0], p[1])) - 0.1, p[1]]) scale([0.6, 0.35, 0.55]) sphere(1, $fn = 8);
mirror_x() for (p = [[6.6, 22.4, -3.5], [10.2, 22.6, -3.1], [12.6, 21, -3.2], [15, 21.2, -3.0], [9, 20.8, -3.1], [14.2, 19.6, -3.3],
                    [13.6, 22.3, -2.9], [11.9, 22.3, -2.8], [16, 20.9, -2.4], [15, 22.1, -2.5], [17.2, 19.6, -2.1], [12.8, 19.4, -3.2]])
  color(speck) translate([p[0], p[2], p[1]]) scale([0.55, 0.35, 0.5]) sphere(1, $fn = 8);

// ---- Head: built in its own frame and turned -12 deg (the face a little to the creature's right).
HC = [-0.5, -1, 29.5];
HT = -12;
module headFrame() translate(HC) rotate([0, 0, HT]) children();
function maskY(lx) = -3 - 2.8 * sqrt(1 - pow((lx + 1) / 7.2, 2));
// The ooze head under the mask.
headFrame() color(ooze) translate([0.8, 0.6, -0.4]) scale([4.6, 4.4, 5]) sphere(1, $fn = 28);
// The mask: a domed plate cut to the art's outline.
MASK = [[-8.8, 33.6], [-7.5, 34.6], [-5.5, 35.7], [-3.5, 35.6], [-1.5, 34.5], [0.8, 33.4], [1.7, 32.8], [1.4, 30],
        [0.6, 27.5], [-1, 26], [-2.4, 24.6], [-3, 23.9], [-3.6, 24.6], [-5, 25.6], [-6.6, 25.6], [-7.2, 24.8],
        [-7.9, 25.6], [-9.4, 27.5], [-9.9, 29.5], [-9.6, 31.5]];
TIARA = [[-8.9, 33.4], [-8.1, 34.4], [-6.2, 32.4], [-6.3, 31.6], [-3.5, 31.4], [1.6, 33.6], [1.9, 32.3], [-3.3, 30.1], [-6, 30.8]];
DIAMOND = [[-4.5, 34.3], [-2.5, 32.2], [-4.5, 30.1], [-6.5, 32.2]];
color(stone) intersection() { headFrame() translate([-1, -3, 0.3]) scale([7.2, 2.8, 6.4]) sphere(1, $fn = 36); prism(MASK); }
color(gold) intersection() {
  headFrame() translate([-1, -3, 0.3]) scale([7.45, 3.05, 6.65]) sphere(1, $fn = 36);
  prism(TIARA);
}
color(gold) intersection() {
  headFrame() translate([-1, -3, 0.3]) scale([7.5, 3.15, 6.7]) sphere(1, $fn = 36);
  prism(DIAMOND);
}
color(stoneDark) intersection() {
  headFrame() translate([-1, -3, 0.3]) scale([7.6, 3.25, 6.8]) sphere(1, $fn = 36);
  prism([[-4.5, 32.9], [-3.8, 32.2], [-4.5, 31.5], [-5.2, 32.2]]);
}
// Eyes: purple sockets, white eyes, glowing pink cores.
headFrame() for (lx = [-3, 3]) translate([lx, maskY(lx), -0.9]) rotate([0, 0, lx * 4]) rotate([0, -lx * 3.3, 0]) {
  color(oozeDark) translate([0, 0.2, 0]) scale([2.35, 0.45, 1.8]) sphere(1, $fn = 20);
  color(eyeWhite) translate([0, 0, -0.05]) scale([2, 0.38, 1.45]) sphere(1, $fn = 18);
  color(eyePink) translate([0.15, -0.32, 0]) scale([0.7, 0.12, 0.7]) sphere(1, $fn = 12);
}
// A loose pebble floating by the mask.
color(pebble) translate(fromSheet(-8.6, 22.6, -4.5)) scale([0.8, 0.7, 0.6]) sphere(1, $fn = 10);
