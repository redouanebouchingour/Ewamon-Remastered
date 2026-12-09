// Rexaloft: Scalewisp grown into an upright emerald dragon on two legs, a banded pale belly, the head in profile to
// its right under a great frilled fan, a horn that grows from its forehead and arcs over the head into a hook, two
// clawed arms held in front, a thick tail curling up at its left, and two huge deep-blue bat wings on high elbows that
// reach the ground on either side.
//
// Checklist (sheet frame: height 40; the far foot stands on the rock at z 3.2, the near foot higher up the rock at
// z 6; the rock is not modelled, both feet go on z = 0, so the creature is dropped by FOOT = 3.2 and the near leg
// reaches down to the same ground):
//   body: upright torso sheet x -6..3, z 9..25; the pale belly panel -4.6..-0.7, z 13.4..23.2 with 6 bands.
//   neck: -2.5..1, z 23.5..27.  head: wedge in profile, snout tip (-4.2, 24.7..26.4), crown z 29.8, jaw z 23.5,
//         a tiny yellow eye at (-2.2, 26.5), mouth line at z 24.9; two crown spikes to z 33.2 at x -2.3 and 0.8.
//   frill: fan of spines behind the skull, front: the right half shows (spikes at (4.1, 33.2), (5.2, 29.2),
//         (5.5, 26.1), (4.2, 22.7)); back: a full disc -4..4, z 23..32.  Webbing light green, ribs dark.
//   horn: from the forehead (-3.7, 32) up-left to (-4.7, 36.5), over the top (0.6, 39.5) with a small spike at
//         (0.2, 39.9), down to the hook tip at (5.9, 33.7).
//   arms: near arm shoulder (-3, 21) -> elbow (-7.5, 14) -> hand (-9.2..-6, z 10..13.5), claws down-left;
//         far arm shoulder (2, 21) -> elbow (5, 18) -> hand (-1.6..0.2, z 10..12.3), claws down.
//   legs: far thigh oval 3.4..7.5, z 9..16 (light), shin 5.6..7.9 down to the foot 5.6..9, z 3.2..5, toes right;
//         near thigh -4.3..-1.6, z 9..14.6 (dark), shin to the foot -7..-1.6 (z 6..8.3 in the art), toes left.
//   tail: from the hips to the right, 3..12.6, z 9..17, curling up to the tip at (11.7, 16.5).
//   wings (both in the picture plane): elbows at (-5.8, 36.5) and (7.5, 35.5); dark leading edges to the tips
//         (-19.5, 11.8) / (20, 11.4); green F2 bones down to the bottom tips (-12.6, 5.4) / (12.6, 5.4); F3 and the
//         arms; blue outer and inner panels from the trace, the inner ones with a bright patch.
//   back: the frill disc, the horn arc mirrored, the tail at the viewer's left, the wing roots on the shoulders.
//   colours: green M1 (mid #0f6446, light #1a8652, pale #34ab69, dark #094839, deep #072b2c), belly M3 #79d899,
//            blue M0 (mid #183268, dark #191c47, bright #2b3e90), ink-dark M2 #151821, eye yellow (glows).
include <lib.scad>

FOOT = 3.2;

green = [0.06, 0.39, 0.28];
greenLt = [0.10, 0.52, 0.32];
greenPale = [0.20, 0.67, 0.41];
greenDk = [0.03, 0.28, 0.22];
greenDeep = [0.03, 0.17, 0.17];
belly = [0.48, 0.85, 0.60];
blue = [0.09, 0.20, 0.41];
blueDk = [0.10, 0.11, 0.28];
blueBright = [0.17, 0.24, 0.56];
ink = [0.08, 0.10, 0.13];
claw = [0.26, 0.24, 0.24];
eyeYellow = [1, 0.9, 0.2, GLOW];

// ---- Membranes: a thin shell of a big sphere cut to the traced outline along the view, so each wing panel and the
// frill is cupped (its rim curls towards the viewer) instead of a flat plate. In pp() sheet coordinates: x = sheet x,
// z = sheet z, +y = depth away from the viewer; `ctr` is the cup's [x, z] centre, `R` its radius.
WT = 0.45;
function wy(ctr, R, p) = -R + sqrt(R * R - pow(p[0] - ctr[0], 2) - pow(p[1] - ctr[1], 2)) - WT / 2;
function wp(ctr, R, p) = [p[0], wy(ctr, R, p), p[1]];
module memb(pts, c, ctr, R, lo = 0, hi = 0, grow = 0.45) {
  color(c) intersection() {
    translate([ctr[0], -R, ctr[1]]) difference() { sphere(R + hi, $fn = 128); sphere(R - WT - lo, $fn = 128); }
    // only the back cap of the sphere: the prism runs from the cup centre back
    translate([0, 5 - R / 2, 0]) rotate([90, 0, 0]) linear_extrude(height = R + 10, center = true) offset(r = grow) polygon(pts);
  }
}
module wbone(ctr, R, pts, rs, c = green) { chain([for (p = pts) wp(ctr, R, p)], rs, c); }

// A hand's three claws fanned across the picture plane (so the fan reads from the front camera): directions given.
module handclaws(p, dirs, r = 0.38, c = claw) {
  for (d = dirs) spike(p, d, r, 0.05, c);
}
// Three claws from point p along direction d, spread sideways by s.
module claws(p, d, s, l = 2.0, r = 0.38, c = claw) {
  side = cross([0, 0, 1], d) / max(0.01, norm(cross([0, 0, 1], d)));
  for (k = [-1, 0, 1]) spike(p + side * k * s * 0.5, d * l + side * k * s * 0.3, r, 0.05, c);
}

// Head in its own frame: the neck joint at the origin, the snout towards -Y, absolute z. With the head's turn
// (-40 degrees) a head-local point lands on the sheet at about sx = 0.34 hx + 0.94 hy - 0.93.
// The art: a short blunt wedge (snout front at sheet x -4.6, z 24.4..27.4), a tall skull topped at z 31 with a crest
// spike, a brow spike pointing forward, the mouth line at z 25.1 over a darker jaw (bottom z 23.9), and a tiny
// glowing yellow eye in a dark socket under a heavy brow at (-2.2, 26.4).
module head() {
  color(greenLt) hull() {
    translate([0, -3.1, 25.9]) scale([1.5, 0.85, 1.6]) sphere(1, $fn = 18);
    translate([0, -0.6, 27.6]) scale([2.6, 2.1, 3.0]) sphere(1, $fn = 22);   // the tall skull, its crown at z 30.5
    translate([0, -1.9, 29.3]) scale([1.95, 1.3, 1.5]) sphere(1, $fn = 16);   // the brow plate
  }
  // Lower jaw, a shade darker.
  color(green) hull() {
    translate([0, -0.4, 24.8]) scale([2.1, 2.0, 0.95]) sphere(1, $fn = 16);
    translate([0, -3.2, 24.55]) scale([1.2, 0.75, 0.6]) sphere(1, $fn = 12);
  }
  mirror_x() {
    limb([1.1, -3.75, 25.15], [2.1, -0.6, 25.3], 0.13, 0.13, ink);
    // The eye: a dark socket with a small glowing yellow eye, a heavy dark brow over it.
    eye([1.62, -2.05, 26.5], 0.55, iris = greenDeep, sclera = greenDeep, pupil = eyeYellow, yaw = 62, flat = 0.5, shine = false);
    limb([1.55, -2.95, 27.35], [2.15, -1.0, 27.25], 0.34, 0.36, greenDeep);
    // The brow spike pointing forward over the snout.
    spike([1.0, -2.6, 29.1], [0.2, -1.7, 0.45], 0.45, 0.05, greenLt);
  }
  // The tall crest spike on top of the skull.
  spike([0.2, -1.2, 29.0], [0, -0.3, 4.1], 0.55, 0.05, greenLt);
}

module creature() {
  // ---- Torso: an upright stack from the hips to the shoulders, leaning a little forward.
  blob(TORSO, greenLt);
  // The pale belly plate down the front, laid flush on the chest, with dark green chevrons across it.
  color(belly) intersection() {
    blob(grown(TORSO, 0.12));
    prism([[-3.4, 23.0], [-2.4, 22.9], [-1.4, 21.5], [-0.9, 19], [-0.8, 16.5], [-1.2, 15.0], [-2.0, 14.6], [-3.2, 15.2],
           [-4.2, 17], [-4.6, 19.5], [-4.4, 21.8]]);
    translate([-20, -40, 0]) cube([40, 39, 50]);
  }
  color(greenDk) intersection() {
    blob(grown(TORSO, 0.22));
    union() for (z = [21.6, 20.2, 18.8, 17.4, 16.0])
      prism([[-4.7, z + 0.55], [-2.6, z - 0.4], [-0.6, z + 0.55], [-0.6, z + 0.75], [-2.6, z - 0.2], [-4.7, z + 0.75]]);
    prism([[-3.4, 23.0], [-2.4, 22.9], [-1.4, 21.5], [-0.9, 19], [-0.8, 16.5], [-1.2, 15.0], [-2.0, 14.6], [-3.2, 15.2],
           [-4.2, 17], [-4.6, 19.5], [-4.4, 21.8]]);
    translate([-20, -40, 0]) cube([40, 39, 50]);
  }
  // Shoulders and a dorsal ridge of small spines up the back and the neck.
  mirror_x() ell([1.5, 1.8, 1.5], [2.6, 0.4, 23], greenLt);
  for (i = [0 : 5]) let(z = 17 + i * 2.2) spike([-0.2 - i * 0.05, 1.9 - i * 0.2, z], [0, 1.2, 1.2], 0.45, 0.05, greenLt);

  // ---- Neck and head, the head turned 40 degrees to the creature's right so it reads in profile.
  chain([[-1, -2, 23.5], [-0.5, -1, 26.8]], [2.5, 2.1], greenLt);
  translate([-0.5, -1, 0]) rotate([0, 0, -40]) head();

  // ---- Horn: from the top of the head, up and to the left, arcing over the head into a hook that curls in.
  chain(H, HR, greenLt);
  limb(H[len(H) - 1], [4.5, 2.2, 33.0], 0.4, 0.2, greenLt);
  spike([-0.3, 0.8, 39.2], [0.1, 0, 1.2], 0.4, 0.05, green);

  // ---- Frill: a cupped fan behind the skull. From the front only its right side shows as webbing (pale, on dark
  // ribs, with a scalloped edge and a fin pointing down); its top is three separate dark spikes with gaps between
  // them; the back view shows the whole disc.
  pp(1.6) {
    memb(FRILL, greenPale, FH, 12);
    for (t = FRIB) wbone(FH, 12, [FH, t], [0.45, 0.16], greenDk);
    for (t = [[-3.1, 26.4], [-2.6, 30.2], [-1.6, 24.4]]) wbone(FH, 12, [FH, t], [0.4, 0.2], greenDk);
    color(greenLt) translate(wp(FH, 12, FH)) scale([1.7, 0.6, 1.7]) sphere(1, $fn = 16);
  }

  // ---- Arms: held in front, elbows out, clawed hands hanging.
  // Near arm (the creature's right).
  chain([[-2.6, -1.5, 23], [-3.5, -2.5, 16], [-6.2, -4.3, 11.5]], [1.5, 1.4, 1.15], greenLt);
  ell([1.2, 1.2, 1.0], [-6.4, -4.5, 11], greenLt);
  handclaws([-6.6, -4.7, 10.8], [[-1.3, -0.8, -1.7], [0.1, 0, -1.7], [1.3, 0.8, -1.3]]);
  // Far arm (the creature's left).
  chain([[2.5, -1.5, 23], [6.2, -1.2, 17.5], [3.4, -5, 13.5]], [1.5, 1.3, 1.0], green);
  ell([1.1, 1.1, 1.0], [3, -5.2, 12.8], green);
  handclaws([2.7, -5.4, 12.3], [[-1.2, -0.7, -1.8], [0, 0, -2.0], [1.0, 0.6, -1.5]]);

  // ---- Legs: digitigrade, thick thighs, thin shins, long clawed feet on the ground.
  // Far leg (the creature's left): the lit thigh, the foot turned outward.
  ell([2.3, 2.8, 3.6], [4.3, 2.2, 12.5], greenLt);
  chain([[5.2, 3.2, 9.5], [6, 3.4, 6], [6, 3.2, 4.2]], [1.7, 1.1, 1.0], greenLt);
  limb([4.8, 3.3, 4.0], [8.2, 3, 3.5], 1.1, 0.8, greenLt);
  claws([8.4, 3, 3.4], [1, 0, -0.15], 1.6, 1.3);
  // Near leg (the creature's right): in shadow, stepping forward, the foot pointing to its right.
  ell([2.2, 2.8, 3.4], [-2.8, 0.5, 12], green);
  chain([[-2.3, -0.8, 9], [-2.8, -2.2, 5.5], [-2.9, -2.4, 4.2]], [1.6, 1.1, 1.0], green);
  limb([-3, -2.5, 3.9], [-5.8, -4.2, 3.5], 1.0, 0.8, green);
  claws([-6, -4.4, 3.4], [-0.75, -0.65, -0.15], 1.6, 1.5);

  // ---- Tail: thick from the hips, out to the creature's left and curling up at the tip.
  T = [[0.5, 2, 12], [4, 4, 12], [7, 5.5, 12], [9.5, 6, 12.3], [10.5, 5.5, 13.6], [10.3, 4.6, 15.5], [9.8, 4.0, 17.0]];
  chain(T, [3.0, 2.6, 2.2, 1.8, 1.5, 1.4, 0.6], greenLt);
  for (i = [1 : 4]) spike(T[i] + [0, 0, [2.6, 2.2, 1.8, 1.4][i - 1] * 0.75], [0, 0.3, 1.3], 0.4, 0.05, greenLt);

  // ---- Left wing (viewer's left, the creature's right, -X), cupped, behind the shoulders.
  pp(2.5) {
    // Outer and inner panels (deep blue), the bright patch on the inner one, the dark panel by the arm.
    memb([[-11.4, 32.1], [-11.2, 31.4], [-12.1, 29.4], [-12.8, 29], [-14.1, 25], [-14.3, 22.7], [-15, 22.1], [-15, 13.9], [-14.5, 13.6], [-13.9, 8.7], [-12.8, 8.5], [-13.4, 8.1], [-13.2, 6.5], [-17, 13.8], [-17.9, 14.5], [-19, 14.1], [-19, 15.6], [-16.6, 24.3], [-14.5, 28.6], [-11.4, 31.9]], blue, WRc, RW);
    memb([[-10.3, 30.1], [-9.4, 30.1], [-9.2, 24.3], [-8.6, 24.1], [-8.6, 22.8], [-6.3, 20.1], [-4.7, 19.6], [-4.7, 19], [-5.7, 18.7], [-5.4, 16.7], [-6.8, 17], [-7.6, 16.5], [-7.6, 15.4], [-8.3, 15.4], [-9.4, 16.7], [-10.8, 16.7], [-12.1, 15.6], [-12.5, 14.1], [-13.4, 13.6], [-13.7, 14.1], [-13.6, 22.5], [-11.7, 28.3], [-11.4, 28.8], [-9.7, 29], [-11, 29.4], [-10.3, 29.9]], blue, WRc, RW);
    memb([[-9.8, 24], [-9.2, 21], [-9.6, 18.5], [-11.2, 17.3], [-13, 18.4], [-13.2, 22], [-11.6, 26.6]], blueBright, WRc, RW, 0.07, 0.07);
    memb([[-8.1, 27.4], [-7.6, 25.7], [-6.7, 25], [-4.3, 21.6], [-5.2, 21.6], [-7.6, 23.9]], blueDk, WRc, RW, 0.07, 0.07, 0.15);
    // Dark leading edge from the elbow to the far tip and the dark trailing finger; the green bones: arm up to the
    // elbow, F2 down to the bottom tip, F3 down the middle.
    memb([[-10.5, 33.4], [-14.6, 28.6], [-16.8, 24.3], [-19, 16.7], [-18.8, 13.8], [-19.5, 13], [-19.5, 11.8], [-19.9, 15.8], [-17.2, 25], [-14.5, 29.6], [-10.6, 33.2]], ink, WRc, RW, 0.12, 0.12);
    memb([[-14.1, 21.4], [-13.7, 21.4], [-13.9, 14.1], [-13, 13.4], [-13.4, 12.5], [-13, 8.7], [-12.4, 6.2], [-11.8, 4.9], [-12.6, 5.2], [-13.7, 8.7], [-14.3, 11.6], [-14.1, 21.2]], ink, WRc, RW, 0.1, 0.1);
    wbone(WRc, RW, [[-3.2, 22], [-4.5, 29], [-5.8, 35.8]], [1.2, 1.1, 1.0]);
    translate(wp(WRc, RW, [-6.0, 35.8])) ell([1.0, 0.9, 1.0], c = green);
    spike(wp(WRc, RW, [-6.0, 36.2]), [-0.9, 0, 1.0], 0.55, 0.05, ink);
    wbone(WRc, RW, [[-6.5, 35.5], [-10.6, 32.9]], [0.85, 0.65]);
    wbone(WRc, RW, [[-7.8, 34.3], [-11.2, 30.3], [-14.3, 18], [-13.4, 9], [-12.6, 5.4]], [0.85, 0.85, 0.7, 0.5, 0.2]);
    wbone(WRc, RW, [[-7.8, 33.5], [-8.8, 27], [-7.6, 23.4]], [0.8, 0.65, 0.5]);
  }

  // ---- Right wing (viewer's right, the creature's left, +X).
  pp(2.5) {
    memb([[11.5, 32.1], [11.9, 31.2], [14.4, 29], [17.1, 23.7], [18.8, 17.9], [19, 14.1], [19.7, 12.7], [19.5, 11.4], [19.1, 13.8], [18, 13.9], [13.7, 7.2], [13.3, 7.2], [13.9, 9.4], [15, 12.1], [15, 23.2], [14.4, 23.4], [13.3, 28.1], [12.8, 28.3], [13, 29], [11.3, 31.9]], blue, WLc, RW);
    memb([[10.1, 31], [10.6, 31], [11.5, 29.2], [13.3, 24.1], [13.9, 21.6], [14.2, 14.1], [13.5, 9.9], [12.8, 15], [11.7, 16.7], [10.2, 16.7], [8.8, 15.8], [7.3, 17], [6.1, 17], [4.1, 15.6], [3.2, 15.4], [2.4, 16.7], [3.9, 18.8], [5.3, 19.4], [6.4, 21], [8.2, 22.1], [8.8, 23.2], [8.6, 25], [9.1, 25.4], [9.1, 29.7], [10.1, 30.1]], blue, WLc, RW);
    memb([[9.6, 24.5], [9.6, 20.5], [10.8, 17.8], [12.6, 18.4], [13.2, 22.5], [11.8, 26.8]], blueBright, WLc, RW, 0.07, 0.07);
    memb([[7.5, 27.6], [7.7, 25], [7, 23.2], [5.3, 21.7], [4.2, 21.6], [3.9, 20.8], [2.6, 20.8], [5.9, 23.9], [7.3, 27.4]], blueDk, WLc, RW, 0.07, 0.07, 0.15);
    memb([[10.4, 33.2], [11.7, 32.6], [14.8, 29.6], [17.5, 25], [18.6, 20.3], [19.3, 19.2], [19.5, 16.3], [20, 16.1], [20, 11.4], [19.1, 14.1], [18.2, 21], [16.8, 25], [14.6, 29], [12.1, 31.2], [11.7, 32.3], [11, 32.1], [10.6, 33.2]], ink, WLc, RW, 0.12, 0.12);
    memb([[13.7, 14.1], [14.4, 13.9], [14.6, 11.9], [13.1, 7.2], [13.5, 6.5], [12.6, 5.4], [11.9, 5.4], [13, 9.8], [13.7, 9.9], [13.9, 13.9]], ink, WLc, RW, 0.1, 0.1);
    wbone(WLc, RW, [[3, 22], [7.3, 23], [8.2, 30], [7.0, 35]], [1.2, 0.95, 0.85, 0.85]);
    translate(wp(WLc, RW, [7.2, 35.1])) ell([1.0, 0.9, 1.0], c = green);
    spike(wp(WLc, RW, [7.2, 35.5]), [0.9, 0, 1.0], 0.55, 0.05, ink);
    wbone(WLc, RW, [[7.6, 34.9], [10.6, 32.9]], [0.85, 0.65]);
    wbone(WLc, RW, [[8.0, 34.2], [11, 31], [14.4, 20], [14.2, 12], [11.5, 4.3]], [0.85, 0.85, 0.75, 0.5, 0.2]);
  }
}

// A slim upright torso (the art's chest is 5.6 wide on the sheet, the waist 5): hips, waist, chest.
TORSO = [[[3.0, 3.1, 3.4], [0, 0, 12]], [[2.7, 3.0, 4.0], [-0.6, -1, 16.5]], [[3.0, 3.3, 4.0], [-0.8, -1.3, 20.5]]];
function grown(parts, g) = [for (p = parts) [p[0] + [g, g, g], p[1]]];
H = [[-2.1, -2.9, 29.3], [-3.5, -2.5, 33], [-3.8, -1.5, 36.3], [-2.2, 0, 38.5], [0, 1, 39.1], [2.6, 1.8, 38.3], [4.3, 2.1, 36.3], [5.1, 2.4, 33.8]];
HR = [0.85, 0.75, 0.7, 0.7, 0.7, 0.7, 0.65, 0.4];
// The frill's hub, its outline off the sheet (the two top spikes stand clear of the web, the right side is a
// scalloped fan, a fin points down under it, the hidden left half a plain disc) and the tips of its long ribs.
FH = [0.4, 27.8];
FRILL = [[0.8, 33.3], [1.5, 31.4], [2.5, 31.6], [3.9, 33.0], [3.6, 31.1], [5.7, 29.7], [4.4, 28.8], [4.4, 27.2], [5.8, 26.4],
         [4.4, 25.6], [3.8, 24.0], [2.6, 22.6], [1.4, 23.8], [0.4, 24.0], [-1.6, 24.6], [-3.0, 26.4], [-3.1, 28.6], [-2.4, 30.4],
         [-1.0, 31.3], [0.2, 31.4]];
FRIB = [[0.8, 33.3], [3.9, 33.0], [5.7, 29.7], [5.8, 26.4], [2.6, 22.6]];
WRc = [-12, 20]; WLc = [12, 20]; RW = 40;

translate([0, 0, -FOOT]) creature();
