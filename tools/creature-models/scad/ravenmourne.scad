// Ravenmourne: a tall raven wrapped in its own black feather cloak, a deep violet hood turned to the viewer's left with
// a bone plague-mask skull inside: one big white eye with a violet iris in a black socket, a long beak curving down;
// the wings hang like a cape and flare to ragged feather points at the hem; a gold chain with a ringed gem, a violet
// crystal and a little gold skull hangs round its neck; dark scaly legs with big claws under the hem.
//
// Checklist (front sheet):
//   hood: violet [0.22, 0.17, 0.31], x -7.5..7.4, z 24..40, its top rising to a point at the back (4.3, 40), jagged
//     feathers down its back (7.1, 34.6), (7.4, 30.5); black inside round the mask. Head turned about 45 deg.
//   mask: bone [0.86, 0.82, 0.70], dome (-3.2, 33.5), beak tip (-9.2, 23.7), dark nostril (-6, 27.2).
//   eye: one, white, centre (-1.75, 29.7), 3.1 x 2.8, violet iris to the right, black socket ring.
//   cloak: black [0.12, 0.11, 0.15], a cone from the neck (z 25) to the hem (z 5), ragged points at the hem to z 1..3.
//   wings: hanging as a cape, ragged feather points, near tip (14.1, 4.1), far tip (-13.5, 5.8); violet feather strips
//     on the near front (2..8, 7.6..18.7) and the far wing (-14..-8.7, 9..18.3), a violet shoulder (2..6.5, 22.5..25.6).
//   chain: gold beads from (-6, 24) and (2.6, 25.8) to the charms: a gold ring with a violet gem (-3.4, 19.7), a long
//     violet crystal (-0.9, 16.6..21), a gold skull (1.3, 20.2). The back art shows the chain and charms as well.
//   legs: dark grey [0.20, 0.19, 0.22], thick, near foot (3.5, 1.5), far foot (-5.5, 2.5), big pale claws.
include <lib.scad>

black = [0.12, 0.11, 0.15];
blackHi = [0.2, 0.19, 0.25];
violet = [0.22, 0.17, 0.31];
violetHi = [0.29, 0.21, 0.41];
bone = [0.86, 0.82, 0.70, NOGLOW];
boneDk = [0.66, 0.63, 0.53];
socket = [0.06, 0.05, 0.07];
leg = [0.20, 0.19, 0.22];
claw = [0.36, 0.35, 0.37];
gold = [0.85, 0.65, 0.30];
goldDk = [0.55, 0.40, 0.18];
crystal = [0.46, 0.19, 0.64, NOGLOW];
crystalHi = [0.80, 0.55, 0.95, NOGLOW];

H = [0.6, 1.5, 31];   // the head's centre
HR = 0;               // game stance (polish 2026-12-10): the head looks straight ahead (the art turns it 45 degrees left)

// ---- Head: the hood with the mask inside (authored facing -Y about its centre).
module hoodVol(g = 0) { translate([0, -0.8, 0.4]) scale([6.4 + g, 7.4 + g, 7.0 + g]) sphere(1, $fn = 32); }
module opening() { translate([0, -7.4, -1.2]) scale([5.0, 4.6, 5.4]) sphere(1, $fn = 28); }
// a flat feather blade from b to t (thin across x)
module blade(b, t, w, c) {
  color(c) hull() {
    translate(b) scale([0.4 * w, 1.1 * w, w]) sphere(1, $fn = 12);
    translate(t) sphere(0.25, $fn = 6);
  }
}
module maskEye(size) {
  color(socket) translate([0, size * 0.15, 0]) scale([1.3, 0.45, 1.3]) sphere(size, $fn = 20);
  color([0.98, 0.97, 0.98, NOGLOW]) scale([1, 0.45, 1.15]) sphere(size, $fn = 20);
  color(crystal) translate([0.3 * size, -0.3 * size, 0.18 * size]) scale([0.55, 0.3, 0.7]) sphere(size, $fn = 16);
  color(crystalHi) translate([0.18 * size, -0.42 * size, 0.0]) scale([0.22, 0.12, 0.32]) sphere(size, $fn = 10);
  color("white") translate([-0.3 * size, -0.43 * size, 0.42 * size]) sphere(size * 0.16, $fn = 8);
}
module headLocal() {
  color(violet) difference() { hoodVol(); color(socket) opening(); }
  // the dark inside of the hood, behind the mask
  color(socket) translate([0, 0.2, 0.2]) scale([4.8, 5.4, 5.6]) sphere(1, $fn = 24);
  // the hood's top rising to a point at the back, and the jagged feathers down its back
  color(violet) hull() {
    translate([0, 1.2, 5.0]) scale([3.4, 3.8, 2.6]) sphere(1, $fn = 18);
    translate([0, 3.6, 9.4]) sphere(0.4, $fn = 8);
  }
  blade([0, 4.0, 3.4], [0, 7.4, 4.6], 1.7, violet);
  blade([0, 5.0, 0.4], [0, 7.8, 0.0], 1.7, violet);
  blade([0, 4.6, -2.6], [0, 7.0, -3.6], 1.5, violet);
  blade([2.4, 4.0, 1.6], [3.4, 6.6, 2.2], 1.4, violet);
  blade([-2.4, 4.0, 1.6], [-3.4, 6.6, 2.2], 1.4, violet);
  // bone mask: the dome, the long beak curving down, a nostril and the beak seam
  color(bone) translate([0, -3.6, 0.4]) scale([3.9, 4.0, 3.8]) sphere(1, $fn = 26);
  color(bone) hull() {
    translate([0, -5.4, -1.4]) scale([2.5, 2.4, 2.4]) sphere(1, $fn = 18);
    translate([0, -8.6, -3.8]) scale([1.4, 1.4, 1.4]) sphere(1, $fn = 14);
  }
  color(bone) hull() {
    translate([0, -8.6, -3.8]) scale([1.4, 1.4, 1.4]) sphere(1, $fn = 14);
    translate([0, -11.0, -7.2]) sphere(0.35, $fn = 8);
  }
  mirror_x() color(socket) translate([1.1, -7.5, -2.9]) rotate([0, 0, 20]) scale([0.35, 0.9, 0.3]) sphere(1, $fn = 10);
  color(boneDk) translate([0, -8.0, -3.9]) rotate([-38, 0, 0]) scale([1.48, 2.2, 0.14]) sphere(1, $fn = 14);
  // eyes in the mask's sockets, both looking out of the hood, turned a little outwards
  mirror_x() translate([2.8, -5.5, -0.2]) rotate([0, 0, 30]) maskEye(1.6);
}
translate(H) rotate([0, 0, HR]) headLocal();

// ---- Cloak: a cone of black feathers from the neck to the hem.
body = [[2, 4.5], [6.6, 5], [7.6, 7], [7.6, 10], [7.2, 14], [6.4, 18], [5.4, 22], [4.4, 25], [3.4, 27.5]];
function bodyR(z) = lookup(z, [for (p = body) [p[1], p[0]]]);
translate([0, 0.6, 0]) lathe(body, black, 40);
// Feather tiers (polish 2026-12-10): the art's cloak front is tier on tier of ragged pointed feathers, so five rows
// of flat blades hang round the cone, each row overlapping the next with its tips flared out from the surface and its
// lengths varied for a ragged edge; a shade lighter every third feather, violet ones on the near front.
// rows: [top z, count, half-width, length]
TIERS = [[22.8, 11, 1.4, 4.4], [18.6, 13, 1.55, 5.2], [13.8, 15, 1.6, 5.6], [8.8, 16, 1.6, 5.0]];
module tierBlade(hw, L, c) {
  color(c) hull() {
    scale([hw, 0.42, 1.0]) sphere(1, $fn = 10);
    translate([0, 0, -L * 0.45]) scale([hw * 0.8, 0.36, 0.6]) sphere(1, $fn = 8);
    translate([0, 0, -L]) sphere(0.2, $fn = 6);
  }
}
for (t = [0 : len(TIERS) - 1]) let(T = TIERS[t], n = T[1]) for (i = [0 : n - 1]) {
  a = (i + (t % 2) * 0.5) * 360 / n + 6;
  L = T[3] * (0.85 + 0.3 * ((i * 7 + t * 3) % 4) / 3);
  r = bodyR(T[0]) + 0.15;
  sl = max(0.12, (bodyR(max(4.5, T[0] - L)) - bodyR(T[0])) / L);
  aa = (a + 360) % 360;
  c = (t >= 1 && t <= 2 && aa > 20 && aa < 80 && i % 2 == 0) ? violet : ((i + t) % 3 == 0 ? blackHi : black);
  translate([r * sin(a), 0.6 - r * cos(a), T[0]]) rotate([0, 0, a]) rotate([-(atan(sl) + 9), 0, 0]) tierBlade(T[2], L, c);
}
// violet feather strips on the near front of the cloak and the near shoulder, laid on the cloak's surface
nearViolet = [[3.1, 18.7], [3.8, 16.1], [5.8, 13.6], [7.4, 12.5], [8.1, 11], [8, 10.3], [5.8, 12.1], [6.9, 7.6],
  [5.8, 7.9], [3.6, 11.9], [2, 11.9], [2, 15.6]];
shoulderViolet = [[2, 23], [2.7, 22.5], [4, 23], [6.2, 22.5], [4.9, 23.9], [6.5, 24.1], [4.5, 25.6], [3.6, 25.2]];
color(violet) intersection() {
  translate([0, 0.6, 0]) lathe([for (p = body) [p[0] + 0.35, p[1]]], violet, 40);
  translate([0, -20, 0]) cube([40, 20, 40]);
  union() { prism(nearViolet); prism(shoulderViolet); }
}

// ---- Wings hanging as a cape: ragged outlines off the sheet, plates at y 1.5 (x = (sheet - 0.75) / 0.866).
function wx(pts) = [for (p = pts) [(p[0] - 0.75) / 0.866, p[1]]];
function wxf(pts) = [for (p = pts) [(p[0] - 0.75) / 0.866, p[1]]];
nearWing = wx([[2.4, 25.6], [4.5, 27.7], [8.7, 24.8], [7.4, 24.1], [10.7, 20.8], [9.1, 20.1], [12, 15.2], [10.5, 15.6],
  [12.3, 11.9], [10, 12.3], [13.1, 7.9], [10.3, 7.9], [14.1, 4.1], [10.5, 4.7], [11.4, 2.9], [7.2, 5], [7.8, 3],
  [3.4, 7.4], [3, 12]]);
farWing = wxf([[-3.4, 25.6], [-6.2, 24.7], [-10, 21.2], [-8.7, 20.5], [-12.4, 15.9], [-11.6, 15.2], [-14, 9.2],
  [-12.4, 10.5], [-13.5, 5.8], [-11.1, 7.9], [-10.6, 6.7], [-9.1, 9.6], [-8.2, 7.9], [-6.2, 9], [-5.1, 6.5], [-4, 12]]);
farViolet = wxf([[-9.5, 18.3], [-10.2, 15.9], [-10.2, 14.5], [-9.1, 14.3], [-9.3, 12.7], [-10, 11.9], [-11.3, 10.9],
  [-12.4, 9.8], [-14, 9.2], [-13.5, 12.7], [-10.7, 16.3]]);
nearTips = wx([[9.4, 12.6], [12.3, 11.9], [10, 12.3], [13.1, 7.9], [10.3, 7.9], [14.1, 4.1], [10.5, 4.7], [8.6, 8.2]]);
translate([0, 1.5, 0]) {
  plate(nearWing, 1.4, 0.3, black);
  translate([0, -0.45, 0]) plate(nearTips, 0.7, 0.2, violetHi, grow = 0.1);
  plate(farWing, 1.4, 0.3, black);
  translate([0, -0.45, 0]) plate(farViolet, 0.7, 0.2, violet, grow = 0.2);
}

// ---- Gold chain and charms on the chest (front sheet, sitting on the cloak), and the same seen on the back.
module onFront(sx, z, out = 0.35) { pp(-sqrt(max(0.5, pow(bodyR(z), 2) - sx * sx)) - out + 0.3) translate([sx, 0, z]) children(); }
chainL = [[-6, 24.2], [-5.4, 23.4], [-4.8, 22.6], [-4.2, 21.9], [-3.6, 21.4]];
chainM = [[-3.0, 22.4], [-2.2, 22.8], [-1.4, 22.9], [-0.6, 22.6], [0.2, 22.4], [0.9, 22.6]];
chainR = [[2.6, 25.8], [2.1, 25.0], [1.6, 24.2], [1.1, 23.4], [1.3, 22.4]];
for (p = concat(chainL, chainM, chainR)) onFront(p[0], p[1]) color(gold) sphere(0.42, $fn = 8);
onFront(-0.9, 22.0) color(gold) sphere(0.4, $fn = 8);
// the ring with its gem
onFront(-3.4, 19.7, 0.4) {
  color(gold) rotate([90, 0, 0]) rotate_extrude($fn = 20) translate([1.15, 0]) circle(0.38, $fn = 8);
  color(crystal) scale([0.7, 0.4, 1.0]) sphere(0.9, $fn = 12);
  color(crystalHi) translate([0, -0.25, 0.25]) sphere(0.3, $fn = 8);
}
// the long violet crystal
onFront(-0.9, 18.9, 0.6) color(crystal) hull() {
  translate([0, 0, 2.0]) sphere(0.35, $fn = 8);
  scale([0.75, 0.45, 1]) sphere(1.0, $fn = 12);
  translate([0, 0, -2.3]) sphere(0.2, $fn = 6);
}
onFront(-1.2, 19.6, 0.85) color(crystalHi) scale([0.25, 0.15, 0.5]) sphere(1, $fn = 8);
// the little gold skull
onFront(1.3, 20.2, 0.6) {
  color(gold) scale([1, 0.6, 1.1]) sphere(1.0, $fn = 14);
  color(goldDk) mirror_x() translate([0.38, -0.5, 0.15]) sphere(0.26, $fn = 8);
  color(goldDk) translate([0, -0.55, -0.45]) sphere(0.16, $fn = 6);
}
// back: the chain over the shoulders with a crystal and a gold skull (the back art draws them)
module onBack(sx, z, out = 0.35) { ppBack(-sqrt(max(0.5, pow(bodyR(z), 2) - sx * sx)) - out + 0.3) translate([sx, 0, z]) children(); }
for (t = [-1 : 0.2 : 1.01]) onBack(5.6 * t, 23 + 3.1 * t * t) color(gold) sphere(0.42, $fn = 8);
onBack(-1.8, 20.2, 0.6) color(crystal) hull() {
  translate([0, 0, 1.6]) sphere(0.3, $fn = 8);
  scale([0.7, 0.45, 1]) sphere(0.9, $fn = 12);
  translate([0, 0, -1.8]) sphere(0.2, $fn = 6);
}
onBack(1.2, 21.5, 0.6) color(gold) scale([1, 0.6, 1.1]) sphere(1.0, $fn = 14);

// ---- Legs: thick dark shanks, three long toes forward and one back, pale claws.
module foot(p, turn) {
  translate(p) rotate([0, 0, turn]) {
    for (a = [-38, 0, 38]) {
      limb([0, 0, 0.8], [sin(a) * 3.4, -cos(a) * 3.4, 0.6], 0.8, 0.55, leg);
      spike([sin(a) * 3.6, -cos(a) * 3.6, 0.6], [sin(a) * 1.1, -cos(a) * 1.1, -0.45], 0.5, 0.05, claw);
    }
    limb([0, 0, 0.8], [0, 2.6, 0.6], 0.7, 0.5, leg);
    spike([0, 2.8, 0.6], [0, 0.9, -0.4], 0.45, 0.05, claw);
  }
}
limb([3.2, 0.8, 7.5], [4.0, 0.4, 1.2], 1.5, 1.1, leg);
foot([4.0, 0.4, 0], 12);
limb([-3.2, 0.8, 7.5], [-5.0, -0.6, 1.2], 1.5, 1.1, leg);
foot([-5.0, -0.6, 0], -16);
