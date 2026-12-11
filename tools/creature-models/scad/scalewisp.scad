// Scalewisp: a teal wyvern pup crouched on all fours, in the game stance: the body runs straight back along +Y, the
// head looks straight ahead with both fierce orange eyes, both violet bat wings are raised high and mirrored (the
// art's raised wing, on both shoulders, swept back a little), and the long tail trails straight back and curls up
// behind into the spined frond that stands over the back in the art.
//
// Checklist (sheet frame: height 40, feet on the rock at z 6.4; the rock is not modelled, the creature is dropped by
// FOOT so the feet stand on z = 0). The art draws a side-on crouch with the head in profile, one wing up and one low;
// the lengths and heights come off that profile (its horizontal is the body's Y), the pose does not.
//   body plan: quadruped, low slung; wings on the shoulders; the tail behind.
//   head: wedge, sheet x -12.4..-4 (8.4 long), z 10..20.5; blunt tall snout, flat jaw at z 10; a swept horn on each
//         side of the crown; eyes r 1.0, orange with a red back and a glint, hooded by a heavy brow; the mouth line
//         along the jaw; small orange-red nostrils on the snout's front.  Colour teal [0.11, 0.53, 0.51].
//   body: sheet z 10..19, back line z 18.5, about 17 long chest to haunch; pale grey-teal belly scales under the chest.
//   legs: short and thick, the feet on z 6.4 with three pale claws each; the hind thighs the big ovals of the art.
//   wings: the art's raised wing (P3 light panel at the top, P7 light, P6 mid, P8 dark behind the arm), the arm up
//         to the wrist with a thumb prong, the leading finger out to the tip at sheet (-18.6, 39.6) and two finger
//         bones across the membrane. Built once in the art's sheet frame and stood on each shoulder (wingFrame()).
//   tail: thick from the rump, trailing back, curling up into the frond: a lighter teal shaft about 13 long with a
//         sawtooth of spines (the art's upper-right edge) on its back and a row fanned out on each side.
//   back: the wing roots on the shoulders, five dorsal spikes, the tail and frond.
//   colours: teal M0 (mid #1c8883, light #3fb6a4, dark #1b666c, deep #154354, grey belly #499589),
//            violet M1 (mid #6d3b7b, light #9f599d, dark #42244f), eye orange/red, no glow marked.
include <lib.scad>

FOOT = 6.4;

teal = [0.14, 0.58, 0.56];   // the art's #1c8883, lifted a little so it does not go dark under the game light
tealLt = [0.25, 0.71, 0.64];
tealDk = [0.12, 0.46, 0.47];
tealDeep = [0.08, 0.26, 0.33];
tealGrey = [0.29, 0.59, 0.54];
tealMid = [0.20, 0.66, 0.60];
purple = [0.43, 0.23, 0.48];
purpleLt = [0.62, 0.35, 0.62];
purpleDk = [0.26, 0.14, 0.31];
eyeOrange = [1, 0.62, 0.12];
eyeRed = [0.78, 0.16, 0.05];
pupilC = [0.15, 0.03, 0.02];
ink = [0.05, 0.10, 0.12];

// ---- Wing membranes: a thin shell of a big sphere cut to the traced outline, so each membrane is cupped (its rim
// curls forward) instead of a flat plate. In the wing's sheet frame: x = sheet x, z = sheet z, +y = depth behind the
// membrane. `ctr` is the wing's [x, z] centre, `R` the cup's radius.
WT = 0.45;
function wy(ctr, R, p) = -R + sqrt(R * R - pow(p[0] - ctr[0], 2) - pow(p[1] - ctr[1], 2)) - WT / 2;
function wp(ctr, R, p) = [p[0], wy(ctr, R, p), p[1]];
module memb(pts, c, ctr, R, lo = 0, hi = 0) {
  color(c) intersection() {
    translate([ctr[0], -R, ctr[1]]) difference() { sphere(R + hi, $fn = 96); sphere(R - WT - lo, $fn = 96); }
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

// Head in its own frame: the neck joint at the origin, the snout towards -Y, absolute z. It looks straight ahead.
// The art: a long blocky wedge, a tall blunt snout (z 9.2..15.8), the forehead rising to a swept horn (tip at z 20.9),
// a flat jaw rising from z 9.2 to 11, fierce slanted almond eyes under a heavy brow, a spur at the back of each cheek,
// the orange nostrils on the snout's front edge.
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
      translate([1.6, -4.6, 15.0]) sphere(0.5, $fn = 10);
      translate([2.0, -2.5, 14.8]) sphere(0.55, $fn = 10);
    }
    // The eye: a slanted almond, orange round a black slit, red at its back rim, a glint; the dark lid slopes down
    // towards the snout (the scowl). Turned 50 degrees out so both eyes read from straight in front.
    eye([1.9, -3.6, 13.75], 1.1, iris = eyeOrange, sclera = eyeRed, pupil = pupilC, yaw = 50, flat = 0.5,
        lid = 0.3, lid_tilt = 24, lid_c = ink, shine = true, slit = 0.4, lid_dir = -1);
    // The nostril, a small red-orange dot on the snout's front edge (kept small and dark so the pair never reads as eyes).
    ell([0.2, 0.18, 0.24], [0.8, -7.98, 13.8], pupilC);
    // The horn: one broad swept spike on each side of the crown.
    spike([1.1, -5.6, 17.6], [0.4, 1.1, 3.2], 0.8, 0.08, teal);
    // The cheek spur at the back of the jaw, pointing back along the neck.
    spike([2.0, -0.3, 14.8], [0.5, 1.6, 0.6], 0.6, 0.06, teal);
    // The mouth line along the jaw, rising a little towards the cheek.
    chain([[0.95, -7.95, 11.0], [1.45, -6.6, 10.95], [1.95, -4.6, 11.2], [2.25, -2.4, 11.7]], [0.14, 0.14, 0.14, 0.12], ink);
  }
}

// ---- The wing, as the art's raised wing (the creature's right, -X) in its sheet frame, cupped. One membrane between
// the bones, the light lilac panels in the top two bays, the dark patch behind the arm; teal bones on top.
module wing() {
  memb(WING_R, purple, WR, RR);
  memb([[-16.0, 34.4], [-13.5, 34.1], [-10.5, 32.6], [-9.2, 31.5], [-9.4, 30.6], [-16.6, 30.6], [-16.4, 32.6]], purpleLt, WR, RR, 0.07, 0.07);
  memb([[-15.0, 28.6], [-8.2, 28.6], [-9.0, 27.6], [-11.2, 27.2], [-12.6, 26.2], [-13.4, 26.6], [-14.2, 27.6]], purpleLt, WR, RR, 0.07, 0.07);
  memb([[-4.0, 19.4], [-2.4, 19.6], [-1.7, 21], [-2.0, 24.5], [-2.5, 26.8], [-3.4, 27.6], [-3.6, 24], [-3.6, 21]], purpleDk, WR, RR, 0.07, 0.07);
  // Arm from the shoulder out to the elbow and up to the wrist, the thumb prong, the leading finger along the top
  // edge to the tip, and the two finger bones across the membrane.
  wbone(WR, RR, [[-3.3, 19.8], [-7.0, 19.9], [-5.9, 24.5], [-4.5, 31.3]], [0.9, 0.85, 0.8, 0.75]);
  spike(wp(WR, RR, [-4.3, 31.5]), [0.9, 0, 1.4], 0.5, 0.05, teal);
  wbone(WR, RR, [[-4.5, 31.4], [-6.5, 33.6], [-9, 35.9], [-12, 37.7], [-15, 38.9], [-17.5, 39.5], [-19.5, 39.7]], [0.75, 0.6, 0.55, 0.5, 0.45, 0.4, 0.3]);
  wbone(WR, RR, [[-4.5, 30.2], [-10, 29.9], [-16, 29.6], [-19.5, 28.8]], [0.5, 0.45, 0.4, 0.25], tealDk);
  wbone(WR, RR, [[-4.7, 27.6], [-10, 26.3], [-16.4, 24.1]], [0.45, 0.4, 0.25], tealDk);
}
// Stands the sheet-frame wing on the right shoulder: its root (sheet (-3.3, 19.8) on the cup) goes to SH, the span
// runs out along -X, swept WSWEEP degrees back and leaned WLEAN degrees out. mirror_x() gives the left one.
module wingFrame() {
  translate(SH) rotate([0, -WLEAN, 0]) rotate([0, 0, -WSWEEP]) translate(-WROOT) children();
}

module creature() {
  // ---- Torso along Y: the chest in front, the haunches behind; the grey-teal belly scales under the chest.
  blob(TORSO, teal);
  color(tealGrey) intersection() {
    blob([for (e = [TORSO[0], TORSO[1]]) [e[0] + [0.15, 0.15, 0.15], e[1]]]);
    translate([-10, -12, 0]) cube([20, 14, 13.4]);
  }
  // Shoulders where the wings root (one low hump, not balls), and five short dorsal spikes from the neck to the rump.
  color(teal) hull() {
    mirror_x() ell([1.5, 2.1, 1.3], [2.4, 0.4, 18.5]);
    ell([2.5, 2.8, 1.5], [0, 0.8, 19.3]);
  }
  for (q = [[0, -3.4, 18.6], [0, -1.0, 20.3], [0, 1.6, 20.5], [0, 4.2, 19.5], [0, 6.8, 18.2]]) spike(q, [0, 0.8, 2.0], 0.5, 0.05, teal);

  // ---- Neck and head, straight ahead.
  chain([[0, -4.0, 16.2], [0, -6.4, 15.6]], [2.8, 2.5], teal);
  translate([0, -5.8, 15.6]) scale(HS) translate([0, 0, -15.6]) head();

  // ---- Legs, mirrored: under the chest and under the haunches, the feet on z = FOOT, claws forward.
  mirror_x() {
    chain([[2.5, -2.6, 13.5], [2.8, -3.2, 10], [2.7, -3.6, 7.6]], [1.9, 1.4, 1.2], tealDk);
    limb([2.7, -4.0, 7.1], [2.8, -6.2, 6.9], 1.1, 0.9, tealDk);
    claws([2.8, -6.4, 6.7], [0, -1, 0], 1.3, 1.2);
    // the big hind thigh, the lower leg behind it, the foot forward
    ell([2.3, 3.2, 3.6], [3.3, 5.6, 13.5], teal);
    chain([[3.5, 7.2, 10.8], [3.4, 8.0, 8.3], [3.3, 7.8, 7]], [1.6, 1.2, 1.1], tealDk);
    limb([3.3, 7.6, 6.9], [3.5, 5.0, 6.7], 1.0, 0.85, tealDk);
    claws([3.5, 4.8, 6.6], [0, -1, 0], 1.4);
  }

  // ---- Wings, mirrored on the shoulders.
  mirror_x() wingFrame() wing();

  // ---- Tail: from the rump straight back, curling up into the spined frond.
  chain(T, R, teal);
  chain(FS, [1.6, 1.55, 1.4, 1.2, 0.9, 0.5], tealMid);
  for (i = [0 : len(FS) - 2]) let(p = FS[i], q = FS[i + 1], a = p + (q - p) * 0.5, l = 3.2 * (1 - i / 7)) {
    // the sawtooth on the frond's back edge, raking up and back
    spike(a + [0, 0.6, 0], [0, 1.0 * l, 0.8 * l], 0.6, 0.06, tealMid);
    // a row fanned out on each side, so the frond reads as a broad spined leaf from the front and the back
    mirror_x() spike(a + [0.5, 0, 0], [1.0 * l, 0.3 * l, 0.8 * l], 0.6, 0.06, tealMid);
  }
  spike(FS[len(FS) - 1], [0, -0.6, 1.4], 0.4, 0.05, tealMid);
}

WING_R = [[-4.6, 31.6], [-6.5, 33.6], [-9, 35.9], [-12, 37.7], [-15, 38.9], [-17.5, 39.5], [-19.4, 39.6], [-18.6, 39.0],
          [-17.4, 38.2], [-16.6, 37.2], [-16.1, 35.6], [-16.2, 34.2], [-16.6, 33.2], [-17.2, 32.0], [-17.9, 31.0],
          [-18.8, 30.2], [-19.4, 29.2], [-18.5, 28.6], [-16.5, 28.3], [-14.6, 28.0], [-13.7, 27.3], [-13.3, 26.4],
          [-13.7, 25.7], [-14.6, 25.1], [-16.2, 24.2], [-15, 23.8], [-12.6, 23.6], [-11.2, 23.0], [-10, 22.2],
          [-9, 21.6], [-8.2, 20.8], [-7.4, 19.8], [-6.5, 19.0], [-4.5, 19.2], [-2.4, 19.6], [-1.7, 21], [-2.0, 24.5],
          [-2.5, 26.8], [-3.5, 28.5]];
WR = [-11, 31]; RR = 36;
WROOT = wp(WR, RR, [-3.3, 19.8]);
SH = [-2.4, 0.8, 19.6];
WSWEEP = 25;
WLEAN = 8;
TORSO = [[[3.4, 4, 4.3], [0, -3, 14.8]], [[3.4, 3.8, 4.0], [0, 1.5, 15.2]], [[3.6, 3.4, 3.7], [0, 6, 14.5]]];
T = [[0, 7.5, 13.8], [0, 11, 12.6], [0, 14.4, 12.2], [0, 17.2, 13.2], [0, 18.8, 15.6], [0, 19.2, 18.6], [0, 18.9, 21.6]];
R = [2.3, 1.9, 1.6, 1.45, 1.4, 1.4, 1.45];
// The frond's shaft, up from the tail's end, standing tall and leaning forward over the back towards the tip (the
// art's frond): it rises above the near wing's leading edge so the 3/4 camera sees it.
// The head is drawn a little bigger than the body's scale gives it.
FS = [[0, 18.9, 21.6], [0, 18.6, 25.5], [0, 17.8, 29.4], [0, 16.4, 33], [0, 14.6, 36.2], [0, 12.6, 39]];
HS = 1.12;

translate([0, 0, -FOOT]) creature();
