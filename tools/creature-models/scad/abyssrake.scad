// Abyssrake: Tidalfang sunk into the deep as an abyssal sea serpent: a thick navy body rearing up from two upright
// coils, dotted with glowing cyan spots, a slate banded belly, a horned dragon head with gaping red jaws full of cream
// fangs, one fierce green eye a side, cyan cheek frills, and a great cyan-veined fin fanning down the back of the neck.
//
// Game stance (2026-12-09): it faces -Y with the head looking straight ahead. The art's coils, spread across the
// picture, are turned to run back along +Y: the neck rears up in front, its body runs back under it into two upright
// loops one behind the other (a spring lying along Y, each turn passing a little to one side of the last), the tail tip
// tucked into the first loop. The art's horizontal is the depth y here (y = sheet x + 3.4 for the neck and the fin).
//
// Checklist (front sheet, 35.7 x 40 units; sheet x, z). The art stands in a pile of rocks (z 0..5) with rock chips
// flying round it: neither is modelled. The coils' undersides sit at sheet z 4: everything is built at sheet height
// and dropped G = 4 so they rest on the ground (compare with --ground 4).
//   neck       a thick column (r 4..4.8) from the back of the head arching over at z 32 and dropping to the ground
//              under the head; its slate belly faces forward (-Y), the navy dorsal side with two rows of glowing spots
//              faces back
//   coils      two upright rings along Y behind the neck (centres y 12.8 and y 22), navy with cyan spots in rows on
//              both flanks, slate belly on the inside of each loop, little teal ridge fins along the tops
//   head       a long dragon head facing -Y: skull top z 36, snout tip y -10.5 at z 31, jaw line z 29.8; the lower
//              jaw dropped ~50 deg; red mouth and pink tongue inside, cream fangs down from the upper jaw and up from
//              the lower one
//   eye        one almond green eye a side, slanted up to the back, hooded by a dark brow, turned forward enough that
//              both read from the front
//   horns      two swept-back horns per side on the skull
//   frill      bright cyan spiky cheek frills behind the jaw hinge
//   fin        the big dorsal fan from the skull top down the back of the neck, in the YZ plane, spiky rim, teal
//              membrane with glowing branching veins
include <lib.scad>

G = 4;  // the coils' undersides on the sheet

navy = [0.12, 0.23, 0.4];
navyHi = [0.17, 0.33, 0.52];
slate = [0.4, 0.5, 0.58];
slateLine = [0.2, 0.27, 0.36];
glow = [0.21, 0.95, 0.97, GLOW];
finCol = [0.1, 0.44, 0.6];
frillCol = [0.15, 0.74, 0.84, NOGLOW];
ridgeCol = [0.1, 0.45, 0.6];
mouth = [0.55, 0.16, 0.21];
throat = [0.3, 0.06, 0.1];
tongue = [0.82, 0.34, 0.36];
fang = [0.97, 0.88, 0.6];
eyeGreen = [0.35, 0.9, 0.15, NOGLOW];
eyeLime = [0.72, 1, 0.38, NOGLOW];
ink = [0.03, 0.05, 0.1];

// Catmull-Rom spline through control points P, n samples per span: the smooth body path.
function cr(a, b, c, d, t) = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function spline(P, n) = concat([for (i = [0 : len(P) - 2]) for (k = [0 : n - 1])
  cr(P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)], k / n)], [P[len(P) - 1]]);
function lerp_r(R, n) = concat([for (i = [0 : len(R) - 2]) for (k = [0 : n - 1]) R[i] + (R[i + 1] - R[i]) * k / n], [R[len(R) - 1]]);
function unit(v) = v / norm(v);

// The body path (scad coordinates, sheet height), head end first: the neck arches over behind the head and drops to
// the ground (0..5); the body runs back along the ground on the -X side and makes the first big upright loop there
// (6..14, a turn of a helix drifting out to -X so the front pass clears the bottom one), runs on back outside it
// (15, 16), crosses behind both loops (17, 18) and comes forward along the ground on the +X side into the second
// loop (19..25), the tail tip tucking into it (26, 27). The two loops stand side by side behind the neck, a loop on
// each side as in the art, so both read from the front and at 3/4 and the coil is as wide as drawn (polish,
// 2026-12-10: the loops were small and one behind the other, the second hidden at 3/4).
// Each loop is then grown LOOP_K about its centre (CR / CL, in y and z, lifted LOOP_UP) and yawed LOOP_YAW about it
// so its outer face turns towards the front: from the front the two rings show their faces like the art's coils.
LOOP_K = 1.15;
LOOP_UP = 1;
LOOP_YAW = 24;
function rz(a, v) = [v[0] * cos(a) - v[1] * sin(a), v[0] * sin(a) + v[1] * cos(a), v[2]];
function loopT(p, c, a) = let(d = [p[0] - c[0], (p[1] - c[1]) * LOOP_K, (p[2] - c[2]) * LOOP_K]) [c[0], c[1], c[2] + LOOP_UP] + rz(a, d);
CTRL0 = [[0, 0.4, 31.5], [0, 3.7, 31.8], [0, 4.7, 28.5], [0, 3, 22], [0, 1.4, 15.5], [0, 0.6, 10],
        [-2.5, 3.5, 7.6], [-4.5, 9, 7.4], [-5.8, 14.6, 9.4], [-6.6, 16.8, 14.2], [-7.2, 14.6, 19.4], [-7.6, 9.6, 21.2],
        [-8, 4.8, 19], [-8.4, 3, 14.2], [-9.2, 4.8, 9.6], [-10.2, 11, 7.4], [-8.6, 17.6, 7.2],
        [-3.6, 21, 7], [3.6, 21, 7],
        [8.4, 17, 7.2], [9.2, 10.4, 7.4], [9.6, 4.6, 10.6], [9.8, 4, 15.8], [9.8, 7.4, 20.2], [9.6, 12.6, 20.6],
        [9.2, 15.8, 16.4], [8.6, 14.4, 12], [7.8, 10.8, 11.2]];
CTRL_R = [3, 3.4, 3.8, 4.4, 4.6, 4.8, 4.2, 3.9, 3.8, 3.8, 3.8, 3.8, 3.7, 3.6, 3.5, 3.4, 3.3, 3.2, 3.2,
          3.2, 3.2, 3.2, 3.1, 3, 2.9, 2.5, 1.7, 0.7];
CR0 = [-7.2, 9.8, 14.2];   // first loop centre (before the grow and the yaw)
CL0 = [9.4, 10, 14];       // second loop centre
CTRL = [for (i = [0 : len(CTRL0) - 1]) i >= 7 && i <= 15 ? loopT(CTRL0[i], CR0, LOOP_YAW)
        : i >= 20 ? loopT(CTRL0[i], CL0, -LOOP_YAW) : CTRL0[i]];
CR = CR0 + [0, 0, LOOP_UP];
CL = CL0 + [0, 0, LOOP_UP];
S = 3;
PTS = spline(CTRL, S);
RS = lerp_r(CTRL_R, S);
NP = len(PTS);
function seg(i) = floor(i / S);
// the flanks look along X on the neck and along each loop's yawed normal on the coils
function D(i) = seg(i) <= 5 ? [1, 0, 0] : seg(i) <= 16 ? rz(LOOP_YAW, [1, 0, 0]) : rz(-LOOP_YAW, [1, 0, 0]);
function tang(i) = unit(PTS[min(i + 1, NP - 1)] - PTS[max(i - 1, 0)]);
function side(i) = unit(cross(tang(i), D(i)));   // in-plane normal: the neck's ventral (front) side
function inPlane(v, n) = unit(v - n * (v * n));
// the belly side: the neck's ventral side faces forward, each loop's faces its own centre
function belly(i) = seg(i) <= 5 ? side(i) : inPlane((seg(i) <= 16 ? CR : CL) - PTS[i], D(i));

// slate belly: a strip down the ventral side, the neck's broad, the coils' on the inside of the loop, banded by
// darker scale lines
module bellyRun(i0, i1, a, k) {
  chain([for (i = [i0 : i1]) PTS[i] + belly(i) * RS[i] * a], [for (i = [i0 : i1]) RS[i] * k], slate, $fn = 12);
  for (i = [i0 + 1 : i1 - 1]) color(slateLine) translate(PTS[i] + belly(i) * RS[i] * a)
    rotate(_dir_rot(tang(i))) scale([RS[i] * (k + 0.03), RS[i] * (k + 0.03), 0.22]) sphere(1, $fn = 12);
}
// the dorsal fin's spike tips (bottom to top), the notches between them and the vein roots on the neck
// (in the art's sheet x, z: the fin stands in the YZ plane at y = sheet x + FY)
FY = 3.4;
FTIP = [[4.6, 18], [7.6, 20.4], [9.8, 23.2], [11.6, 29.2], [10, 35], [6.4, 39.6], [1.6, 39.6], [-1.4, 40]];
FNOTCH = [[5, 20.2], [7.2, 22.6], [8.4, 25.4], [8.8, 31.2], [7.6, 35.8], [3.8, 37.8], [0.2, 38.4]];
FROOT = [[1.8, 20.2], [1.6, 22.2], [1.2, 24.5], [0.5, 28], [-0.6, 31.5], [-1.6, 34.5], [-2.2, 36.5], [-2.6, 37.5]];

translate([0, 0, -G]) {
  // ---- body
  chain(PTS, RS, navy, $fn = 14);

  bellyRun(1, 5 * S, 0.15, 0.95);
  bellyRun(6 * S, 14 * S, 0.25, 0.85);
  bellyRun(19 * S, 26 * S, 0.25, 0.85);

  // glowing cyan spots: two rows down the neck's dorsal flanks, two rows on each flank of the coils
  for (i = [2 : NP - 5]) for (s = [-1, 1]) for (h = [-1, 0, 1]) if ((i + h) % 2 == 0 && (h != 0 || seg(i) > 5)) {
    n = seg(i) <= 5 ? unit(-side(i) * (h > 0 ? 0.95 : 0.3) + D(i) * s * 0.85) : unit(D(i) * s + side(i) * h * 0.62);
    color(glow) translate(PTS[i] + n * RS[i] * 0.98) rotate(_dir_rot(n)) scale([0.62, 0.5, 0.2]) sphere(1, $fn = 6);
  }

  // little teal ridge fins along the loops' tops, standing in each loop's plane: [x, y, z, lean back, size] read off
  // the loops before their grow and yaw (loopT), sunk back by the tube's share of the grow
  for (f = [[-6.8, 19.4, 16.2, 55, 1.1], [-7.2, 17, 21.4, 25, 1.3], [-7.6, 12, 23.8, -5, 1.2], [-8, 6.8, 22.4, -35, 1],
            [9.4, 18.4, 18.4, 60, 1], [9.6, 14.6, 22.2, 25, 1.2], [9.8, 10, 23.4, -5, 1.1], [9.8, 5.4, 21.4, -35, 0.9]])
    let(a = f[0] < 0 ? LOOP_YAW : -LOOP_YAW, c = f[0] < 0 ? CR0 : CL0, q = [f[0], f[1] - 1.3 * sin(f[3]), f[2] - 1.3 * cos(f[3])])
    translate(loopT(q, c, a)) rotate([0, 0, 90 + a]) rotate([0, f[3], 0]) scale(f[4])
      plate([[-0.9, -1], [-0.4, 0.6], [0.2, 2], [0.9, -1]], 0.7, 0.15, ridgeCol, grow = 0.1);

  // ---- the great dorsal fin: a teal fan off the back of the neck in the YZ plane (a plate 1.6 thick),
  // its spiky rim traced off the sheet and its branching veins glowing through both faces
  FIN = concat([[1.8, 19.6]], [for (k = [0 : len(FTIP) - 1]) each (k < len(FNOTCH) ? [FTIP[k], FNOTCH[k]] : [FTIP[k]])],
               [[-2.8, 38.6], [-2.8, 36.2], [-1.6, 33.5], [0.4, 28], [1.6, 23]]);
  rotate([0, 0, 90]) translate([FY, 0, 0]) {
    plate(FIN, 1.6, 0.3, finCol, grow = 0.3);
    color(glow) intersection() {
      plate(FIN, 1.9, 0.3, grow = 0.3);
      rotate([90, 0, 0]) linear_extrude(height = 10, center = true) for (k = [0 : len(FTIP) - 1]) {
        R = FROOT[k]; T = FTIP[k]; P = R + (T - R) * 0.5;
        hull() { translate(R) circle(0.34, $fn = 8); translate(T) circle(0.2, $fn = 8); }
        if (k < len(FNOTCH)) hull() { translate(P) circle(0.26, $fn = 8); translate(P + (FNOTCH[k] - P) * 0.72) circle(0.18, $fn = 8); }
        if (k > 0) hull() { translate(P + (T - P) * 0.4) circle(0.22, $fn = 8); translate(P + (FNOTCH[k - 1] - P) * 0.75) circle(0.16, $fn = 8); }
      }
    }
  }
}

// the throat: the back of the lower jaw filling down into the neck
translate([0, 0, -G]) color(navy) hull() {
  translate([0, -1.8, 28.6]) sphere(2, $fn = 14);
  translate([0, -3, 25.6]) sphere(1.5, $fn = 12);
  translate([0, 0.4, 22.6]) sphere(2.6, $fn = 14);
}

// ---- head: a long dragon head in its own frame (snout along -Y, cranium at the origin), looking straight ahead
HP = [0, -2.1, 33.3];
EYAW = 38;   // the eyes' turn off the snout axis: forward enough that both read from the front
JAWA = 50;   // the lower jaw's drop
module head() {
  // skull: cranium hulled into a long snout with a flat palate
  color(navy) hull() {
    translate([0, 0.8, 0.4]) scale([3, 3.2, 3]) sphere(1, $fn = 22);
    translate([0, -4.2, -0.6]) scale([2.2, 2.6, 2.3]) sphere(1, $fn = 18);
    translate([0, -8, -1.9]) scale([1.4, 1.2, 1.45]) sphere(1, $fn = 14);
    translate([0, -4.5, -2.9]) scale([2, 3.6, 0.5]) sphere(1, $fn = 14);
  }
  // lighter blue snout ridge
  color(navyHi) hull() {
    translate([0, -1.5, 2.3]) scale([1.4, 1.4, 0.6]) sphere(1, $fn = 12);
    translate([0, -7.6, -1.1]) scale([0.7, 0.8, 0.3]) sphere(1, $fn = 10);
  }
  for (m = [0, 1]) mirror([m, 0, 0]) {
    // nostril
    color(ink) translate([0.75, -8.3, -1.4]) scale([0.3, 0.4, 0.22]) sphere(1, $fn = 8);
    // hard brow ridge over the eye, sloping down to the snout: the scowl
    color(navy) hull() {
      translate([1.8, -5.1, -1.2]) scale([0.4, 0.5, 0.25]) sphere(1, $fn = 10);
      translate([2.3, -2.2, -0.3]) scale([0.45, 0.6, 0.32]) sphere(1, $fn = 10);
    }
    // the eye: a green almond, hooded and slanted
    eye([2.2, -3.4, -1.7], 1, iris = eyeLime, sclera = eyeGreen, pupil = eyeLime, yaw = EYAW, lid = 0.36, lid_tilt = 24,
        lid_c = ink, squint = 0.28, shine = false);
    // two swept-back horns
    color(navyHi) {
      hull() { translate([1.1, -1.5, 1.9]) sphere(0.6, $fn = 10); translate([1.5, -0.7, 4.9]) sphere(0.08, $fn = 6); }
      hull() { translate([1.1, 0.9, 2.3]) sphere(0.7, $fn = 10); translate([1.5, 2.6, 5.2]) sphere(0.08, $fn = 6); }
    }
    // cyan cheek frill fanning back behind the jaw hinge, three spiky lobes
    translate([2.5, 1.4, -1.6]) rotate([0, 0, -30]) rotate([0, 0, 90])
      plate([[-0.6, 1], [2.4, 3.6], [6, 3.4], [3.8, 1.4], [6.6, 0], [4, -1.2], [5.6, -3.6], [2.4, -2.8], [-0.4, -1.8]],
            0.8, 0.2, frillCol, grow = 0.2);
    // upper fangs: big ones near the tip and mid jaw, small ones between
    for (t = [[-8.3, 0.85, 1.7, 0.42], [-7.2, 1.05, 0.8, 0.3], [-6.1, 1.3, 1.5, 0.4], [-5, 1.45, 0.9, 0.3],
              [-3.9, 1.55, 1.1, 0.34], [-2.8, 1.6, 0.8, 0.3]])
      spike([t[1], t[0], -3], [0, 0, -t[2]], t[3], 0.04, fang);
  }
  // the gaping mouth: red inside, a dark throat at the back
  color(mouth) hull() {
    translate([0, 0.2, -2.7]) scale([1.6, 1, 1]) sphere(1, $fn = 12);
    translate([0, -7.6, -3]) scale([0.8, 0.4, 0.3]) sphere(1, $fn = 8);
    translate([0, 0.2, -3]) rotate([JAWA, 0, 0]) translate([0, -7.6, 0.5]) scale([0.8, 0.4, 0.3]) sphere(1, $fn = 8);
  }
  color(throat) translate([0, 0.4, -3.3]) scale([1.3, 0.8, 1.1]) sphere(1, $fn = 12);
  // lower jaw, dropped open, with its tongue and teeth
  translate([0, 0.2, -3]) rotate([JAWA, 0, 0]) {
    color(navy) hull() {
      scale([2, 1.6, 1]) sphere(1, $fn = 16);
      translate([0, -8.2, 0]) scale([1, 0.9, 0.75]) sphere(1, $fn = 12);
    }
    color(tongue) translate([0, -4, 0.65]) scale([0.8, 3.2, 0.35]) sphere(1, $fn = 12);
    for (m = [0, 1]) mirror([m, 0, 0]) for (t = [[-7.9, 0.75, 1.3, 0.38], [-6.6, 0.95, 0.8, 0.28], [-5.3, 1.1, 1.1, 0.34], [-4, 1.25, 0.7, 0.28]])
      spike([t[1], t[0], 0.4], [0, 0, t[2]], t[3], 0.04, fang);
  }
}
translate([0, 0, -G]) translate(HP) head();
