// Calligrave Majin: the corrupted form, Calligrave's body and stance (scad/calligrave.scad) being erased and refusing
// it. The ink turns black-crimson (a maroon body), glowing crimson cracks split the body, the coil and the cream
// belly; the eyes blaze solid red and the jaw hangs open in a snarl with fangs; the chest seal becomes a cracked
// crimson ring; the scroll scarf is torn into ragged pink-tan ribbons; the claws grow long; jagged blade-like ink
// strokes flare up behind the coil between the three brush tails, whose tips turn black-maroon.
//
// Game stance (new model 2026-12-10): as Calligrave. The art draws it lunging forward to the viewer's left with one
// arm reaching; here the torso stands upright facing -Y out of the front of the coil, the head looks straight ahead
// with both eyes, the arms, shoulder plates, tails and blade strokes mirror about x = 0, the coil is a ring round
// x = 0. The lunge is left to the clips.
//
// Checklist (front sheet, 38.9 x 40): as Calligrave, plus
//   colours : body maroon #472134, cream belly #f0dec5 scorched tan at the edges, slate plates #56576a.
//   cracks  : glowing crimson #ff3b3b lines over the coil, the torso, the belly, the arms and the head.
//   face    : solid red eyes under a heavy lid, the jaw dropped (a dark red mouth, upper and lower fangs).
//   seal    : a crimson ring (-6, 23), r 3, broken by one jagged crack.
//   scarf   : torn pink-tan ribbons flaring up and back (to x 14, z 37 and x 12, z 30).
//   strokes : jagged ink-blade strokes behind the coil (x 4..18, z 12..30), maroon with cracks.
include <lib.scad>

fur = [0.3, 0.12, 0.2];
cream = [0.92, 0.84, 0.74];
tan = [0.7, 0.53, 0.47];
slate = [0.34, 0.34, 0.41];
slateLt = [0.47, 0.47, 0.54];
inkC = [0.14, 0.06, 0.12];
scarfC = [0.8, 0.63, 0.56];
scrollEnd = [0.45, 0.25, 0.27];
earIn = [0.62, 0.2, 0.25];
nose = [0.14, 0.05, 0.1];
mouthC = [0.42, 0.05, 0.1];
fang = [0.93, 0.88, 0.8];
crack = [1, 0.23, 0.23, GLOW];
eyeRed = [1, 0.2, 0.18, GLOW];

// ---- the masses
CRAN = [[5.6, 5.4, 4.6], [0, -5, 34.5]];
SNOUT = [[2.8, 3.8, 2], [0, -10.2, 32.8]];
JAW = [[2.3, 3.4, 1.1], [0, -9.4, 29.9]];
CHEEK = [[5, 4, 3], [0, -6.6, 31.8]];
SPINE = [[0, -5, 4.6], [0, -6, 10], [0, -5.6, 16], [0, -4.6, 21], [0, -4.2, 26], [0, -4.6, 30]];
SPINE_R = [4.8, 4.9, 5, 5, 4.2, 3.8];
CHEST = [[6.6, 4.8, 5.6], [0, -4.4, 20.8]];
// the coil: an open enso on the ground round (0, 3.5): from the front under the torso round the +X side, the back and
// the -X side, thinning like a brush stroke to its end beside the torso at the front left
RING_C = [0, 3.5];
RING_R = [10.5, 9.5];
RING_A = [for (a = [-90 : 17 : 250]) a];
RING_T = [for (i = [0 : len(RING_A) - 1]) 5 - 2 * i / (len(RING_A) - 1)];
RING = [for (i = [0 : len(RING_A) - 1]) [RING_C[0] + RING_R[0] * cos(RING_A[i]), RING_C[1] + RING_R[1] * sin(RING_A[i]), RING_T[i]]];

module headMass(g = 0) {
  color(fur) hull() for (e = [CRAN, SNOUT, CHEEK]) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 30);
}
module torso(g = 0) {
  color(fur) for (i = [0 : len(SPINE) - 2]) hull() {
    translate(SPINE[i]) sphere(SPINE_R[i] + g);
    translate(SPINE[i + 1]) sphere(SPINE_R[i + 1] + g);
  }
  color(fur) translate(CHEST[1]) scale(CHEST[0] + [g, g, g]) sphere(1, $fn = 30);
}
module coil(g = 0) {
  color(fur) for (i = [0 : len(RING) - 2]) hull() {
    translate(RING[i]) sphere(RING_T[i] + g, $fn = 24);
    translate(RING[i + 1]) sphere(RING_T[i + 1] + g, $fn = 24);
  }
}

// ---- head
headMass();
color(cream) intersection() {
  headMass(0.3);
  translate([-20, -30, 20]) cube([40, 25.5, 13.3]);
}
ell([1.1, 0.75, 0.8], [0, -14, 33.3], nose);
// the dropped jaw, the dark red mouth between, fangs top and bottom
color(cream) translate(JAW[1]) rotate([14, 0, 0]) scale(JAW[0]) sphere(1, $fn = 24);
ell([2.1, 3.2, 1.1], [0, -9.8, 31.3], mouthC);
mirror_x() {
  spike([1.3, -12.6, 31.9], [0, -0.1, -1.3], 0.38, 0.05, fang);
  spike([1.1, -11.6, 30.6], [0, 0, 1.1], 0.32, 0.05, fang);
}
// whiskers, out and a little forward
mirror_x() for (a = [-6, 8]) color(inkC) translate([1.9, -12.2, 32.2]) rotate([a, 0, -28]) rotate([0, 90, 0]) cylinder(h = 3.6, r = 0.13, $fn = 5);
// blazing eyes: solid red under a heavy maroon lid
mirror_x() eye([3.1, -9.3, 34.6], 1.95, iris = eyeRed, sclera = eyeRed, pupil = eyeRed, yaw = 30, flat = 0.5,
               lid = 0.38, lid_tilt = 30, lid_c = fur, squint = 0.2);
// the slate brow plates: a visor band over the forehead, split down the middle, a highlight on each half
mirror_x() color(slate) intersection() {
  translate(CRAN[1]) scale(CRAN[0] + [0.5, 0.5, 0.5]) sphere(1, $fn = 30);
  translate([0.35, -20, 35.6]) cube([10, 16, 2.6]);
}
mirror_x() color(slateLt) intersection() {
  translate(CRAN[1]) scale(CRAN[0] + [0.62, 0.62, 0.62]) sphere(1, $fn = 30);
  translate([1.6, -20, 36.9]) cube([2.4, 13, 0.9]);
}
// ears: round, crimson inside
mirror_x() translate([4.5, -3.6, 38.2]) rotate([-6, 24, 10]) {
  ell([1.3, 1, 1.2], [0, 0.4, -1.6], fur);
  color(fur) scale([2.2, 1, 2.5]) sphere(1, $fn = 18);
  color(earIn) translate([0.1, -0.45, -0.1]) scale([1.55, 0.7, 1.85]) sphere(1, $fn = 14);
}

// ---- torso, belly, the cracked seal ring
torso();
color(cream) intersection() {
  torso(0.3);
  translate([0, -6.8, 0]) rotate([90, 0, 0]) linear_extrude(30) polygon([[-2.6, 31], [2.6, 31], [3, 20], [3.4, 10], [4.2, 0], [-4.2, 0], [-3.4, 10], [-3, 20]]);
}
// the seal, cracked into a crimson ring broken by one jagged crack
color(crack) intersection() {
  torso(0.6);
  translate([0, -12, 20.5]) rotate([90, 0, 0]) difference() {
    cylinder(r = 2.9, h = 12, center = true, $fn = 24);
    cylinder(r = 2.15, h = 13, center = true, $fn = 24);
    translate([1.6, 2.2, 0]) rotate([0, 0, 35]) cube([0.7, 2.4, 14], center = true);
  }
}
color(crack) intersection() {
  torso(0.6);
  translate([0, -12, 20.5]) rotate([90, 0, 0]) linear_extrude(12, center = true) polygon([[0.9, 2.6], [1.4, 2.4], [0.2, 0.6], [0.7, -0.2], [-0.3, -2.4], [-0.6, -2.2], [0.1, -0.3], [-0.5, 0.5]]);
}

// ---- slate plates: the shoulders, and the shell down the back in two rows
mirror_x() translate([6, -3.6, 24.8]) rotate([0, 48, 0]) {
  color(slate) scale([3.8, 4, 1.4]) sphere(1, $fn = 20);
  color(slateLt) translate([1.9, -0.2, -1.5]) scale([3.3, 3.6, 1.2]) sphere(1, $fn = 18);
}
for (b = [[20.8, 26.8], [14.6, 20.3]]) color(slate) intersection() {
  torso(0.55);
  translate([-6.5, -3.2, b[0]]) cube([13, 12, b[1] - b[0]]);
}

// ---- arms: out to the sides and down, long jagged claws
mirror_x() {
  chain([[5.4, -4.6, 23], [8.6, -6, 18.4], [8.2, -8.6, 15.4]], [1.9, 1.6, 1.4], fur);
  ell([1.6, 1.8, 1.4], [8, -9.4, 14.8], fur);
  for (k = [-1, 0, 1]) spike([8 + 0.6 * k, -10.6, 14.3], [0.35 * k, -1.2, -2.6], 0.36, 0.05, inkC);
}

// ---- the scarf: torn paper round the neck, the two ragged ends flaring up and back
color(scarfC) intersection() {
  torso(1.1);
  translate([-10, -15, 26.2]) cube([20, 25, 3.6]);
}
color(scarfC) intersection() {
  torso(1.5);
  translate([-10, -15, 27.2]) cube([20, 25, 1.4]);
}
// a ribbon: flattened ellipsoids hulled along the points, wide in z, thin in x
module ribbon(pts, w) {
  color(scarfC) for (i = [0 : len(pts) - 2]) hull() {
    translate(pts[i]) scale([0.45, 0.9, w[i]]) sphere(1, $fn = 12);
    translate(pts[i + 1]) scale([0.45, 0.9, w[i + 1]]) sphere(1, $fn = 12);
  }
}
END1 = [[2.4, -0.4, 28.6], [3.6, 3.4, 30.4], [4.6, 6.8, 32.6], [5.4, 10, 34.4]];
END2 = [[-2.4, -0.4, 27.4], [-3.4, 3.4, 27.6], [-4.4, 7, 28.6], [-5, 10, 28.2]];
ribbon(END1, [1.8, 1.7, 1.6, 1.5]);
ribbon(END2, [1.7, 1.6, 1.4, 1.2]);
// ragged tatters at the torn ends
for (t = [[5.4, 10.6, 35.6, 1], [5.4, 10.9, 33.2, -1], [-5, 10.6, 29.2, 1], [-5, 10.8, 27.1, -1]])
  spike([t[0], t[1] - 0.4, t[2]], [0, 2, 0.8 * t[3]], 0.55, 0.05, scarfC);
color(scrollEnd) translate([5.4, 10.4, 34.4]) scale([0.5, 0.5, 1.3]) sphere(1, $fn = 10);

// ---- the coil, tan along its underside
coil();
color(tan) intersection() {
  coil(0.25);
  translate([-30, -30, -1]) cube([60, 60, 2.4]);
}

// ---- three brush tails rising from the back of the coil, fanned
module brushTail(pts, band, bulb, tip) {
  chain(pts, [1.5, 1.2, 1.05, 1], fur);
  color(slate) translate(band) cylinder(r = 1.4, h = 1.3, center = true, $fn = 14);
  ell([2.4, 2.4, 2.8], bulb, cream);
  chain(tip, [2.05, 1.3, 0.1], inkC);
}
brushTail([[0, 12, 6], [0, 14.6, 11.6], [0, 16.4, 17], [0, 17, 19.4]], [0, 17, 19.6], [0, 17.3, 21.8],
          [[0, 17.4, 23.4], [0, 18.4, 26.6], [0, 19.8, 28.4]]);
mirror_x() brushTail([[2.2, 11.6, 6], [5, 14, 10.4], [7.4, 15.2, 14.2], [8.4, 15.7, 16.2]], [8.5, 15.8, 16.4], [9.1, 16.1, 18.5],
                     [[9.4, 16.3, 20.1], [10.6, 17.2, 22.9], [11.9, 18.3, 24.2]]);

// ---- jagged ink-blade strokes flaring up behind the coil, between and beside the tails
BLADE = [[-1.2, 0], [1.4, 0], [2, 3.6], [1.2, 5.8], [2.8, 8.6], [1.8, 11], [3.4, 14.6], [0.6, 11.8], [-0.2, 8.4], [0.8, 6.4], [-0.8, 3.4]];
mirror_x() {
  translate([4.4, 12.4, 5]) rotate([16, 10, 90]) scale([1.4, 1, 1.4]) plate(BLADE, 0.9, 0.3, fur);
  translate([8.6, 8.8, 5]) rotate([24, 8, 70]) scale([1.2, 1, 1.2]) plate(BLADE, 0.9, 0.3, fur);
}
mirror_x() for (b = [[4.4, 12.4, 5, [16, 10, 90], 1.4], [8.6, 8.8, 5, [24, 8, 70], 1.2]])
  color(crack) translate([b[0], b[1], b[2]]) rotate(b[3]) scale([b[4], 1, b[4]]) {
    limb([0.3, 0, 1], [1, 0, 5], 0.24);
    limb([1, 0, 5], [0.6, 0, 8], 0.24);
    limb([0.6, 0, 8], [1.6, 0, 11.4], 0.2);
  }

// ---- the glowing cracks: thin crimson lines laid on the coil, the torso, the belly, the arms and the head
// a point on the coil's surface at ring angle a (deg), round the tube by phi (0 = outward, 90 = on top)
function ringT(a) = 5 - 2 * (a + 90) / 340;
function coilPt(a, phi) = let(r = ringT(a), c = [RING_C[0] + RING_R[0] * cos(a), RING_C[1] + RING_R[1] * sin(a), r],
  n = [cos(a) / RING_R[0], sin(a) / RING_R[1]], nl = norm(n))
  c + r * [cos(phi) * n[0] / nl, cos(phi) * n[1] / nl, sin(phi)];
COIL_CRACKS = [
  [[-55, 40], [-45, 62], [-34, 48], [-24, 70], [-12, 52]],
  [[-34, 48], [-30, 22]],
  [[2, 66], [14, 44], [26, 58], [38, 32], [48, 50]],
  [[26, 58], [32, 82]],
  [[64, 40], [76, 62], [90, 46], [104, 66]],
  [[118, 50], [132, 30], [146, 54], [160, 38], [174, 60]],
  [[146, 54], [150, 80]],
  [[190, 42], [204, 64], [218, 46], [232, 58]],
];
for (cr = COIL_CRACKS) for (i = [0 : len(cr) - 2]) color(crack) limb(coilPt(cr[i][0], cr[i][1]), coilPt(cr[i + 1][0], cr[i + 1][1]), 0.27);
// a point on the torso at height z, round it by th (deg; 0 = +X, 90 = the back, -90 = the front)
function lerpI(z) = z <= SPINE[0][2] ? 0 : z >= SPINE[len(SPINE) - 1][2] ? len(SPINE) - 2 : max([for (i = [0 : len(SPINE) - 2]) if (SPINE[i][2] <= z) i]);
function torsoPt(z, th) = let(i = lerpI(z), t = (z - SPINE[i][2]) / (SPINE[i + 1][2] - SPINE[i][2]), c = SPINE[i] + (SPINE[i + 1] - SPINE[i]) * t,
  r = SPINE_R[i] + (SPINE_R[i + 1] - SPINE_R[i]) * t, ch = abs(z - CHEST[1][2]) < CHEST[0][2] ? CHEST[0][0] * sqrt(1 - pow((z - CHEST[1][2]) / CHEST[0][2], 2)) : 0,
  rr = max(r, ch * 0.92) + 0.3) [rr * cos(th), c[1] + (r + 0.3) * sin(th), z];
TORSO_CRACKS = [
  [[6, 20], [9, 0], [12, 25], [15, 5], [18, 30]],
  [[17, 70], [20, 95], [23, 75]],
  [[6, -100], [9, -82], [12, -98], [16, -84], [19, -100], [22, -86]],
  [[24, -40], [26, -20], [28, -35]],
  [[8, 140], [11, 160], [13, 135]],
];
mirror_x() for (cr = TORSO_CRACKS) for (i = [0 : len(cr) - 2]) color(crack) limb(torsoPt(cr[i][0], cr[i][1]), torsoPt(cr[i + 1][0], cr[i + 1][1]), 0.26);
// down the arms, on their outer side
mirror_x() color(crack) {
  limb([7, -4.7, 23.2], [9.4, -5.6, 20.6], 0.24);
  limb([9.4, -5.6, 20.6], [9.9, -6.4, 18.2], 0.24);
  limb([9.9, -6.4, 18.2], [9.4, -8.4, 15.9], 0.22);
}
// over the head: from the brow down the cheek
mirror_x() color(crack) {
  limb([2.4, -9.9, 38.2], [4.6, -8, 36.9], 0.22);
  limb([4.6, -8, 36.9], [5.6, -5.8, 33.6], 0.22);
}
