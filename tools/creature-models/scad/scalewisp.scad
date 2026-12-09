// Scalewisp: a teal wyvern pup crouched on all fours, head low and turned to its right, a big violet bat wing raised
// high on its right (the viewer's left), the left wing spread low, and a long tail looping out behind its left side up
// into a spined frond above its back.
//
// Checklist (sheet frame: height 40, feet on the rock at z 6.4; the rock is not modelled, the creature is dropped by
// FOOT so the feet stand on z = 0):
//   body plan: quadruped, low slung; wings on the back; the long tail loops to +X and up.
//   head: wedge, sheet x -12.4..-4, z 10..20.5; snout tip (-12.4, 10.2..13.6); flat jaw at z 10; horn at (-9.5, 21);
//         crown bumps along the top; eye at (-7.6, 13.6), r 1.1, orange with a red back and a glint, hooded by a brow;
//         mouth line along the jaw; an orange nostril dot at the snout.  Colour teal [0.11, 0.53, 0.51].
//   body: sheet x -3.5..3, z 10..19, back line z 18.5; pale grey-teal belly scales (-3.5..2.4, z 11..13.6).
//   legs: near front leg sheet -4..-1 (z 7..11.5), foot -6.2..-1 with 3 claws; the far front leg and the near hind leg
//         both project onto the dark leg at sheet 2.1..4.1 (z 6..9.3); the far hind thigh is the big oval at 3..7.2,
//         z 10..17 with its lower leg and splayed foot at 5..10, z 6.3..9.6.
//   raised wing (-X): panels P3 (light, -18.8..-5, z 29..39), P7 (mid, -17..-5.7, z 25..29.6), P6 (mid, -14..-4.8,
//         z 18.5..26.7), P8 (dark, -5.7..-1.5, z 19..26.7); the arm -4.7..-2.7 from z 20 to the wrist at 30.5 with two
//         thumb prongs; finger bones to (-18.6, 39.6), (-19, 28.7), (-16.4, 24.2).
//   low wing (+X): panels P5 (light, 4.3..12.3, z 12..26.5), P4 (mid, 11..18.5, z 12..27.7), P9 (dark flank patch
//         1.4..7.6, z 15.6..20.3); wrist/thumb at (11.9, 28.3); leading finger to (19.3, 30.3); the trailing edge from
//         (19.5, 25) down to the bottom tip (10.6, 10.3); the arm along the top of P5.
//   tail: root visible at 9.4..12.5, z 11.6..18.5, loops behind the low wing and comes up as the frond: a thick shaft
//         from (8.8, 23) to the tip (0, 35.3) with 6 spines on its upper-right edge.  The back view shows the whole
//         loop out to +X, down to the ground and up, the frond ending near the middle.
//   back: the wing roots on the shoulders, three dorsal spikes, the tail loop and frond.
//   colours: teal M0 (mid #1c8883, light #3fb6a4, dark #1b666c, deep #154354, grey belly #499589),
//            violet M1 (mid #6d3b7b, light #9f599d, dark #42244f), eye orange/red, no glow marked.
include <lib.scad>

FOOT = 6.4;

teal = [0.11, 0.53, 0.51];
tealLt = [0.25, 0.71, 0.64];
tealDk = [0.11, 0.40, 0.42];
tealDeep = [0.08, 0.26, 0.33];
tealGrey = [0.29, 0.59, 0.54];
tealMid = [0.18, 0.63, 0.58];
purple = [0.43, 0.23, 0.48];
purpleLt = [0.62, 0.35, 0.62];
purpleDk = [0.26, 0.14, 0.31];
eyeOrange = [1, 0.62, 0.12];
eyeRed = [0.78, 0.16, 0.05];
pupilC = [0.15, 0.03, 0.02];
ink = [0.05, 0.10, 0.12];

// ---- Wing membranes: a thin shell of a big sphere cut to the traced outline along the view, so each membrane is
// cupped (its rim curls towards the viewer) instead of a flat plate. All in pp() sheet coordinates: x = sheet x,
// z = sheet z, +y = depth away from the viewer. `ctr` is the wing's [x, z] centre, `R` the cup's radius.
WT = 0.45;
function wy(ctr, R, p) = -R + sqrt(R * R - pow(p[0] - ctr[0], 2) - pow(p[1] - ctr[1], 2)) - WT / 2;
function wp(ctr, R, p) = [p[0], wy(ctr, R, p), p[1]];
module memb(pts, c, ctr, R, lo = 0, hi = 0) {
  color(c) intersection() {
    translate([ctr[0], -R, ctr[1]]) difference() { sphere(R + hi, $fn = 128); sphere(R - WT - lo, $fn = 128); }
    rotate([90, 0, 0]) linear_extrude(height = 60, center = true) offset(r = 0.45) polygon(pts);
  }
}
// A bone along the membrane: a chain through sheet points, each lifted onto the cup.
module wbone(ctr, R, pts, rs, c = teal) { chain([for (p = pts) wp(ctr, R, p)], rs, c); }

// Three claws fanning out from the toe point p along direction d (unit-ish, horizontal), spread sideways by s.
module claws(p, d, s, l = 1.3, r = 0.32, c = tealLt) {
  side = [-d[1], d[0], 0] / norm([d[0], d[1]]);
  for (k = [-1, 0, 1]) spike(p + side * k * s * 0.55, d * l + side * k * s * 0.35 + [0, 0, -0.35], r, 0.05, c);
}

// Head in its own frame: the neck joint at the origin, the snout towards -Y, absolute z. The art draws the head
// almost in profile, so it turns 50 degrees to the creature's right: a head-local point lands on the sheet at about
// sx = 0.17 hx + 0.985 hy - 4.6.
// The art: a long blocky wedge, a tall blunt snout (sheet x -12.5, z 9.2..15.8), the forehead rising to one swept
// horn (tip at sheet (-9.5, 20.9)), a flat jaw rising from z 9.2 to 11, one fierce slanted almond eye at
// (-7.7, 13.6) under a heavy brow, a spur at the back of the cheek, the orange nostril on the snout's front edge.
HEAD_TURN = -50;
module head() {
  color(teal) hull() {
    ell([1.6, 1.0, 3.0], [0, -7.3, 12.5]);     // the tall blunt snout
    ell([1.5, 2.6, 0.8], [0, -5.3, 10.35]);    // the jaw
    ell([1.6, 1.3, 1.2], [0, -5.4, 17.3]);     // the forehead
    ell([2.0, 1.8, 1.3], [0, -2.5, 17.0]);     // the crown
    ell([2.3, 2.2, 2.3], [0, -2.6, 13.0]);     // the cheeks
    ell([2.0, 1.6, 2.6], [0, -0.6, 15.0]);     // the back of the skull
  }
  mirror_x() {
    // The heavy brow over the eye (the art's dark lid line running from the eye's top back to the cheek).
    color(teal) hull() {
      translate([1.65, -4.55, 15.0]) sphere(0.5, $fn = 10);
      translate([2.0, -2.5, 14.8]) sphere(0.55, $fn = 10);
    }
    // The eye: a slanted almond, orange round a black slit, red at its back rim, a glint; the dark lid slopes down
    // towards the snout (the scowl).
    eye([1.85, -3.45, 13.75], 1.0, iris = eyeOrange, sclera = eyeRed, pupil = pupilC, yaw = 70, flat = 0.5,
        lid = 0.3, lid_tilt = 24, lid_c = ink, shine = true, slit = 0.4, lid_dir = -1);
    // The nostril, a small red-orange dot on the snout's front edge (kept small and dark so the pair never reads as eyes).
    ell([0.22, 0.2, 0.26], [0.8, -7.98, 13.8], eyeRed);
    // The horn: one broad swept spike on each side of the crown.
    spike([1.1, -5.6, 17.6], [0.3, 0.4, 3.3], 0.8, 0.08, teal);
    // The cheek spur at the back of the jaw, pointing back along the neck.
    spike([2.0, -0.3, 14.8], [0.5, 1.6, 0.6], 0.6, 0.06, teal);
    // The mouth line along the jaw, rising a little towards the cheek.
    chain([[0.95, -7.95, 11.0], [1.45, -6.6, 10.95], [1.95, -4.6, 11.2], [2.25, -2.4, 11.7]], [0.14, 0.14, 0.14, 0.12], ink);
  }
}

module creature() {
  // ---- Torso: chest in front, the haunches behind; the grey-teal belly scales laid flush on the chest.
  blob([[[3.6, 4, 4.5], [0.5, -3, 14.8]], [[3.6, 3.8, 4.1], [1, 1.5, 15.2]], [[3.8, 3.4, 3.7], [2, 6.5, 14.5]]], teal);
  color(tealGrey) intersection() {
    blob([[[3.75, 4.15, 4.65], [0.5, -3, 14.8]], [[3.75, 3.95, 4.25], [1, 1.5, 15.2]]]);
    prism([[-5.2, 13.4], [-3, 14.3], [0, 14.2], [2.8, 13.8], [3.2, 12.4], [2, 10.6], [-1, 10.2], [-3.6, 10.6], [-5.2, 11.8]]);
  }
  // The membrane patch on the near flank, between the folded wing arm and the haunch.
  color(purple) intersection() {
    blob([[[3.75, 3.95, 4.25], [1, 1.5, 15.2]], [[3.95, 3.55, 3.85], [2, 6.5, 14.5]]]);
    prism([[5.9, 20.3], [6.7, 20.1], [7.3, 18.6], [7.4, 16.1], [6.5, 15.9], [5.4, 17.0], [2.7, 16.6], [1.2, 15.4], [2.0, 17.4], [4.0, 19.0]]);
    translate([0, -20, 0]) cube([20, 40, 40]);
  }
  // Shoulders where the wings root (one low hump, not balls), and four short dorsal spikes from the neck to the tail.
  color(teal) hull() {
    mirror_x() ell([1.5, 2.1, 1.3], [2.7, 0.4, 18.5]);
    ell([2.5, 2.8, 1.5], [0.5, 0.8, 19.3]);
  }
  for (q = [[-0.4, -3.2, 18.6], [0.8, -1.2, 20.2], [0.8, 1.2, 20.6], [1.0, 3.5, 20.2]]) spike(q, [0, 0.6, 2.0], 0.5, 0.05, teal);
  // The tail's thick base rising from behind the shoulders.
  limb([2.5, 1.5, 20], [3.5, 4.5, 25], 1.7, 1.5, teal);

  // ---- Neck and head, turned 50 degrees to the creature's right so the head reads in profile.
  chain([[-0.5, -4.5, 16], [-3, -5, 15.3]], [2.8, 2.5], teal);
  translate([-3, -4, 0]) rotate([0, 0, HEAD_TURN]) head();

  // ---- Legs.
  // Right front leg (the near one in the art): stepped a little out, the foot and claws pointing forward.
  chain([[-1.8, -1.8, 13.5], [-2.2, -2.6, 10], [-1.8, -3, 7.6]], [1.9, 1.4, 1.2], tealDk);
  limb([-1.8, -3.4, 7.1], [-2.2, -5.8, 6.9], 1.1, 0.9, tealDk);
  claws([-2.3, -6, 6.7], [-0.1, -1, 0], 1.3, 1.2);
  // Left front leg: straight down under the chest.
  chain([[4.2, -1, 13.5], [4.4, -1.8, 10], [4.2, -2.4, 7.6]], [1.9, 1.4, 1.2], tealDeep);
  limb([4.2, -2.8, 7.1], [4.2, -4.8, 6.9], 1.1, 0.9, tealDeep);
  claws([4.2, -5, 6.7], [0, -1, 0], 1.5, c = tealDk);
  // Left hind leg: the big thigh, the lower leg behind it, the foot splayed out to the side.
  ell([2.3, 3.2, 3.6], [4, 5.2, 13.5], teal);
  chain([[4.3, 6.8, 10.8], [3.2, 7.6, 8.3], [2.8, 7.6, 7]], [1.6, 1.2, 1.1], teal);
  limb([2.8, 7.4, 6.9], [6.5, 6.2, 6.7], 1.0, 0.85, teal);
  claws([6.7, 6.1, 6.6], [0.95, -0.3, 0], 1.5);
  // Right hind leg: hidden behind the body, its lower leg the dark leg under the haunch.
  ell([2.3, 3.2, 3.2], [-2.6, 5, 14.2], tealDk);
  chain([[-1.5, 7.2, 11.5], [-1.3, 8.8, 8.5], [-1.2, 9.2, 7]], [1.5, 1.2, 1.1], tealDeep);
  limb([-1.2, 9, 6.9], [-1.5, 6.8, 6.7], 1.0, 0.85, tealDeep);
  claws([-1.5, 6.6, 6.6], [0, -1, 0], 1.3, c = tealDk);

  // ---- Raised wing (the creature's right, -X), cupped, 2.5 behind the picture plane. One membrane between the
  // bones, the light lilac panels in the top two bays, the dark patch behind the arm; teal bones on top.
  pp(2.5) {
    memb(WING_R, purple, WR, RR);
    memb([[-16.0, 34.4], [-13.5, 34.1], [-10.5, 32.6], [-9.2, 31.5], [-9.4, 30.6], [-16.6, 30.6], [-16.4, 32.6]], purpleLt, WR, RR, 0.07, 0.07);
    memb([[-15.0, 28.6], [-8.2, 28.6], [-9.0, 27.6], [-11.2, 27.2], [-12.6, 26.2], [-13.4, 26.6], [-14.2, 27.6]], purpleLt, WR, RR, 0.07, 0.07);
    memb([[-4.0, 19.4], [-2.4, 19.6], [-1.7, 21], [-2.0, 24.5], [-2.5, 26.8], [-3.4, 27.6], [-3.6, 24], [-3.6, 21]], purpleDk, WR, RR, 0.07, 0.07);
    // Arm from the shoulder up to the wrist, the thumb prong, the leading finger along the top edge to the tip, and
    // the two finger bones across the membrane.
    // (the art's arm climbs from behind the head: the elbow at sheet (-7.2, 19.8), the forearm up to the wrist)
    wbone(WR, RR, [[-3.3, 19.8], [-7.0, 19.9], [-5.9, 24.5], [-4.5, 31.3]], [0.9, 0.85, 0.8, 0.75]);
    spike(wp(WR, RR, [-4.3, 31.5]), [0.9, 0, 1.4], 0.5, 0.05, teal);
    wbone(WR, RR, [[-4.5, 31.4], [-6.5, 33.6], [-9, 35.9], [-12, 37.7], [-15, 38.9], [-17.5, 39.5], [-19.5, 39.7]], [0.75, 0.6, 0.55, 0.5, 0.45, 0.4, 0.3]);
    wbone(WR, RR, [[-4.5, 30.2], [-10, 29.9], [-16, 29.6], [-19.5, 28.8]], [0.5, 0.45, 0.4, 0.25], tealDk);
    wbone(WR, RR, [[-4.7, 27.6], [-10, 26.3], [-16.4, 24.1]], [0.45, 0.4, 0.25], tealDk);
  }

  // ---- Low wing (the creature's left, +X), spread low beside the haunch: two bays hung from three finger bones.
  pp(2.5) {
    memb(WING_L, purple, WL, RL);
    memb([[9.3, 21.6], [10.8, 23.2], [11.8, 23.4], [11.8, 18], [10.9, 14.6], [9.5, 14.4], [9.2, 18]], purpleLt, WL, RL, 0.07, 0.07);
    memb([[13.8, 25.5], [15.9, 25.5], [17.3, 27.4], [17.6, 24], [16.8, 21], [15.3, 18.5], [13.6, 16], [13.3, 19], [13.6, 23]], purpleLt, WL, RL, 0.07, 0.07);
    wbone(WL, RL, [[8.2, 22.8], [8.0, 16], [8.3, 12], [9.6, 9.8]], [0.6, 0.5, 0.45, 0.3]);
    wbone(WL, RL, [[12.3, 28.6], [12.6, 22], [12.3, 18], [11.2, 13.5], [10.2, 10.4]], [0.45, 0.45, 0.4, 0.35, 0.25]);
    wbone(WL, RL, [[18.9, 31.2], [19.0, 25], [17.9, 21], [16.1, 17.6], [13.6, 14.4], [10.6, 10.4]], [0.45, 0.5, 0.5, 0.45, 0.4, 0.3]);
    spike(wp(WL, RL, [12.3, 28.4]), [-0.2, 0, 1.0], 0.38, 0.05, teal);
  }
  // The wing's folded arm, a teal ridge across the near flank from the chest up to the root of the first finger.
  chain([[1.6, -1.6, 18.4], [4.0, 3.5, 21.3], [5.6, 6.0, 22.6]], [0.75, 0.75, 0.65], teal);

  // ---- Tail: from the rump, looping out behind the left wing, up into the spined frond above the back.
  chain(T, R, teal);
  // The frond: a tapering shaft in the picture plane with spines along its upper-right edge (the art's sawtooth
  // outline) and a few short ones on its left, the lighter teal of the art's tail tip.
  pp(2.3) {
    chain([for (p = FS) [p[0], 0, p[1]]], [1.45, 1.35, 1.15, 0.95, 0.7, 0.4], tealMid);
    for (t = FTIPS) let(b = fbase(t, 1.3)) spike([b[0], 0, b[1]], [t[0] - b[0], 0, t[1] - b[1]], 0.5, 0.06, tealMid);
    for (u = [4.5, 7, 9.5, 12]) let(b = FS[0] + FD * u, l = 1.5 * (1 - u / 20))
      spike([b[0], 0, b[1]], [(-FD[1] * 0.75 + FD[0] * 0.6) * l, 0, (FD[0] * 0.75 + FD[1] * 0.6) * l], 0.4, 0.06, tealMid);
  }
}

WING_R = [[-4.6, 31.6], [-6.5, 33.6], [-9, 35.9], [-12, 37.7], [-15, 38.9], [-17.5, 39.5], [-19.4, 39.6], [-18.6, 39.0],
          [-17.4, 38.2], [-16.6, 37.2], [-16.1, 35.6], [-16.2, 34.2], [-16.6, 33.2], [-17.2, 32.0], [-17.9, 31.0],
          [-18.8, 30.2], [-19.4, 29.2], [-18.5, 28.6], [-16.5, 28.3], [-14.6, 28.0], [-13.7, 27.3], [-13.3, 26.4],
          [-13.7, 25.7], [-14.6, 25.1], [-16.2, 24.2], [-15, 23.8], [-12.6, 23.6], [-11.2, 23.0], [-10, 22.2],
          [-9, 21.6], [-8.2, 20.8], [-7.4, 19.8], [-6.5, 19.0], [-4.5, 19.2], [-2.4, 19.6], [-1.7, 21], [-2.0, 24.5],
          [-2.5, 26.8], [-3.5, 28.5]];
WING_L = [[7.8, 22.6], [9.6, 22.6], [10.4, 23.6], [11.2, 25.0], [11.7, 26.6], [12.2, 28.3], [12.9, 26.8], [13.6, 26.0],
          [15.8, 26.0], [16.4, 27.0], [17.2, 28.3], [18.0, 29.3], [18.7, 31.0], [19.2, 30.4], [19.2, 25.0], [18.4, 22.0],
          [17.2, 19.0], [15.8, 17.0], [14.2, 15.2], [12.8, 13.6], [11.4, 11.8], [10.6, 10.4], [9.8, 9.6], [8.8, 9.8],
          [8.2, 12], [7.8, 16], [7.6, 20]];
WR = [-11, 31]; RR = 36;
WL = [13, 20]; RL = 36;
T = [[2, 7, 13.5], [5, 10, 12.5], [8, 11.5, 13.5], [10, 11.5, 16.5], [11, 11.5, 19.5], [9.5, 10, 21.5], [7.5, 8.2, 22.5], [6, 6.5, 23.5], [4.3, 5.0, 26.5]];
R = [2.3, 1.9, 1.6, 1.4, 1.3, 1.3, 1.4, 1.6, 1.3];
// The frond's shaft (sheet points), its direction, and the tips of the spines on its upper-right edge.
FS = [[7.6, 22.4], [6.9, 25.2], [5.5, 28.0], [3.8, 30.7], [2.0, 33.1], [0.3, 35.1]];
FD = [-0.507, 0.862];
FTIPS = [[0.7, 35.7], [2.2, 34.6], [3.6, 33.8], [5.6, 33.0], [6.8, 31.7], [8.2, 30.4], [9.0, 28.0], [9.6, 26.4], [9.5, 24.6]];
function fbase(t, back) = let(a = (t - FS[0]) * FD - back) FS[0] + FD * max(0, a);
FROND = [[0.0, 35.6], [0.6, 35.2], [1.1, 34.0], [2.1, 34.3], [2.5, 33.0], [3.5, 33.6], [4.3, 32.3], [5.5, 32.8], [5.7, 31.2],
         [6.6, 31.5], [7.1, 30.2], [8.0, 30.2], [8.4, 28.6], [8.7, 27.6], [9.5, 26.9], [9.4, 25.0], [8.9, 24.2], [8.9, 22.4],
         [5.4, 22.4], [4.6, 24.6], [4.6, 26.4], [3.4, 28.4], [2.1, 29.8], [1.3, 31.0], [0.6, 32.0], [-0.3, 33.3], [-0.4, 35.0]];

translate([0, 0, -FOOT]) creature();
