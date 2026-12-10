// Rexaloft: Scalewisp grown into an upright emerald dragon on two legs, in the game stance: it faces straight ahead
// with both small glowing eyes, a banded pale belly down its front, a great frilled fan spread behind the head, a horn
// that grows from the forehead and arcs back over the skull into a hook, two clawed arms held in front, a thick tail
// trailing behind and curling up at the tip, and two huge royal-blue bat wings on high elbows, mirrored on the
// shoulders, that reach down to the ground.
//
// Checklist (sheet frame: height 40; the feet stand on z 3.2 on the art's rock; the rock is not modelled, the creature
// is dropped by FOOT = 3.2). The art turns the head 40 degrees into profile, puts the tail out at its left and the two
// wings flat in the picture plane; the sizes come off it, the pose does not.
//   body: upright, heavy: hips, waist and chest about 8 wide (the art's 9), z 8..25; the pale belly panel down the
//         front, z 14.4..23.2, with 5 dark chevrons.
//   neck: z 23.5..27.  head: a short blunt wedge, crown z 29.8, jaw z 23.5; tiny yellow glowing eyes in dark sockets
//         under heavy brows; the mouth line at z 24.9; a crest spike and two brow spikes pointing forward.
//   frill: a cupped fan behind the skull (the back art's full disc), the front art's scalloped right half mirrored:
//          spikes at the top, a fin at each side; light green webbing on dark ribs.
//   horn: from the forehead up and forward, over the top (z 39.5) and back down into the hook behind the frill.
//   arms: thick, held a little forward, elbows out, clawed hands at z 12..14 with three dark claws each.
//   legs: digitigrade, thick thighs (the art's 4 wide), shins down to long clawed feet on the ground.
//   tail: thick from the hips, straight back, curling up at the tip (the art's curl), small spikes along its top.
//   wings: the art's +X wing (elbow at sheet (7, 35), the dark leading edge to the tip (20, 11.4), the bone down to
//          the bottom tip (11.5, 4.3), the outer and inner panels, the bright patch and the dark panel by the arm),
//          stood on each shoulder by wingFrame(), swept back and leaned out.
//   colours: green M1 (mid #0f6446, light #1a8652, pale #34ab69, dark #094839, deep #072b2c), belly M3 #79d899,
//            blue M0 (#183268, dark #191c47, bright #2b3e90; lifted a little so the wings read royal blue, not navy,
//            under the game light), ink-dark M2 #151821, eye yellow (glows).
include <lib.scad>

FOOT = 3.2;

green = [0.06, 0.39, 0.28];
greenLt = [0.10, 0.52, 0.32];
greenPale = [0.20, 0.67, 0.41];
greenHi = [0.38, 0.82, 0.54];   // the frill webbing's light streaks (the art's #45bf78 / #7ce09d)
greenDk = [0.03, 0.28, 0.22];
greenDeep = [0.03, 0.17, 0.17];
belly = [0.48, 0.85, 0.60];
blue = [0.08, 0.22, 0.52];
blueDk = [0.08, 0.12, 0.36];
blueBright = [0.14, 0.28, 0.68];
ink = [0.08, 0.10, 0.13];
claw = [0.26, 0.24, 0.24];
eyeYellow = [1, 0.9, 0.2, GLOW];

// ---- Membranes: a thin shell of a big sphere cut to the traced outline, so each wing panel and the frill is cupped
// (its rim curls forward) instead of a flat plate. In the part's sheet frame: x = sheet x, z = sheet z, +y = depth
// behind it; `ctr` is the cup's [x, z] centre, `R` its radius.
WT = 0.45;
function wy(ctr, R, p) = -R + sqrt(R * R - pow(p[0] - ctr[0], 2) - pow(p[1] - ctr[1], 2)) - WT / 2;
function wp(ctr, R, p) = [p[0], wy(ctr, R, p), p[1]];
module memb(pts, c, ctr, R, lo = 0, hi = 0, grow = 0.45) {
  color(c) intersection() {
    translate([ctr[0], -R, ctr[1]]) difference() { sphere(R + hi, $fn = 96); sphere(R - WT - lo, $fn = 96); }
    // only the back cap of the sphere: the prism runs from the cup centre back
    translate([0, 5 - R / 2, 0]) rotate([90, 0, 0]) linear_extrude(height = R + 10, center = true) offset(r = grow) polygon(pts);
  }
}
module wbone(ctr, R, pts, rs, c = green) { chain([for (p = pts) wp(ctr, R, p)], rs, c); }
// An [x, z] outline as a prism along Y through the model (to cut a marking straight onto the front of the body).
module yprism(pts) rotate([90, 0, 0]) linear_extrude(height = 60, center = true) polygon(pts);
function mirrorPts(h) = concat(h, [for (i = [len(h) - 2 : -1 : 1]) [-h[i][0], h[i][1]]]);

// A hand's three claws fanned out and down.
module handclaws(p, dirs, r = 0.42, c = claw) {
  for (d = dirs) spike(p, d, r, 0.05, c);
}
// Three claws from point p along direction d, spread sideways by s.
module claws(p, d, s, l = 2.0, r = 0.42, c = claw) {
  side = cross([0, 0, 1], d) / max(0.01, norm(cross([0, 0, 1], d)));
  for (k = [-1, 0, 1]) spike(p + side * k * s * 0.5, d * l + side * k * s * 0.3, r, 0.05, c);
}

// Head in its own frame: the neck joint at the origin, the snout towards -Y, absolute z. It looks straight ahead.
// The art: a short blunt wedge (the snout front z 24.4..27.4), a tall skull topped at z 31 with a crest spike, a brow
// spike over each eye pointing forward, the mouth line at z 25.1 over a darker jaw (bottom z 23.9), and tiny glowing
// yellow eyes in dark sockets under heavy brows.
module head() {
  color(greenLt) hull() {
    translate([0, -3.1, 25.9]) scale([1.6, 0.9, 1.6]) sphere(1, $fn = 18);
    translate([0, -0.6, 27.6]) scale([2.6, 2.1, 3.0]) sphere(1, $fn = 22);   // the tall skull, its crown at z 30.5
    translate([0, -1.9, 29.3]) scale([1.95, 1.3, 1.5]) sphere(1, $fn = 16);   // the brow plate
  }
  // Lower jaw, a shade darker.
  color(green) hull() {
    translate([0, -0.4, 24.8]) scale([2.1, 2.0, 0.95]) sphere(1, $fn = 16);
    translate([0, -3.2, 24.55]) scale([1.25, 0.75, 0.6]) sphere(1, $fn = 12);
  }
  mirror_x() {
    limb([1.1, -3.75, 25.15], [2.1, -0.6, 25.3], 0.13, 0.13, ink);
    // The eye: a dark socket with a small glowing yellow eye, a heavy dark brow over it; turned 45 degrees out so
    // both read from straight in front.
    eye([1.6, -2.2, 26.5], 0.6, iris = greenDeep, sclera = greenDeep, pupil = eyeYellow, yaw = 45, flat = 0.5, shine = false);
    limb([1.3, -3.0, 27.35], [2.15, -1.0, 27.25], 0.34, 0.36, greenDeep);
    // The brow spike pointing forward over the snout.
    spike([1.0, -2.6, 29.1], [0.2, -1.7, 0.45], 0.45, 0.05, greenLt);
  }
  // The crest spike on top of the skull, inside the horn's arc.
  spike([0, -1.0, 29.6], [0, 0.3, 3.0], 0.55, 0.05, greenLt);
}

// ---- The wing: the art's +X wing in its sheet frame, cupped. Panels, the dark leading edge and trailing finger,
// the green bones.
module wing() {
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
// Stands the sheet-frame wing on the left shoulder: its root (sheet (3, 22) on the cup) goes to SH, the span runs
// out along +X, swept WSWEEP degrees back and leaned WLEAN degrees out. mirror_x() gives the right one.
module wingFrame() {
  translate(SH) rotate([0, WLEAN, 0]) rotate([0, 0, WSWEEP]) translate(-WROOT) children();
}

module creature() {
  // ---- Torso: an upright stack from the hips to the shoulders, heavy like the art's.
  blob(TORSO, greenLt);
  // The pale belly plate down the front, laid flush on the chest, with dark green chevrons across it.
  color(belly) intersection() {
    blob(grown(TORSO, 0.12));
    yprism(BELLY);
    translate([-20, -40, 0]) cube([40, 39, 50]);
  }
  color(greenDk) intersection() {
    blob(grown(TORSO, 0.22));
    union() for (z = [21.6, 20.2, 18.8, 17.4, 16.0])
      yprism([[-2.3, z + 0.55], [0, z - 0.4], [2.3, z + 0.55], [2.3, z + 0.75], [0, z - 0.2], [-2.3, z + 0.75]]);
    yprism(BELLY);
    translate([-20, -40, 0]) cube([40, 39, 50]);
  }
  // Shoulders and a dorsal ridge of small spines up the back and the neck.
  mirror_x() ell([1.9, 2.0, 1.8], [3.0, 0.2, 23], greenLt);
  for (q = DORSAL) spike(q, [0, 1.1, 1.1], 0.5, 0.05, greenLt);

  // ---- Neck and head, straight ahead.
  chain([[0, -0.8, 22.5], [0, -1.4, 26.4]], [2.8, 2.3], greenLt);
  translate([0, -1.4, 0]) head();

  // ---- Horn: from the forehead up and forward, arcing back over the head into a hook behind the frill.
  // The hook ends well above the frill, its tip pointing down and out, so the loop reads open like the drawn one.
  chain(H, HR, greenLt);
  spike(H[len(H) - 1], [0, 0.5, -1.6], 0.42, 0.05, greenLt);
  spike([0, 0.4, 39.9], [0, -0.3, 1.2], 0.4, 0.05, green);

  // ---- Frill: a cupped fan behind the skull, the art's scalloped edge on both sides, pale webbing on dark ribs.
  translate([0, FY, FH[1]]) scale([FS, 1, FS]) translate([0, 0, -FH[1]]) {
    memb(FRILL, greenPale, FH, 12);
    // Light streaks down the webbing beside each rib, the art's highlights.
    for (t = FRIB) memb(hlStreak(t), greenHi, FH, 12, 0.06, 0.06, 0.1);
    for (t = FRIB) wbone(FH, 12, [FH, t], [0.45, 0.16], greenDk);
    color(greenLt) translate(wp(FH, 12, FH)) scale([1.7, 0.6, 1.7]) sphere(1, $fn = 16);
  }

  mirror_x() {
    // ---- Arm: held in front, elbow out, the clawed hand hanging.
    chain([[2.9, -0.8, 22.5], [4.8, -1.6, 17.6], [3.9, -4.8, 13.8]], [1.9, 1.6, 1.3], greenLt);
    ell([1.35, 1.35, 1.2], [3.8, -5.1, 13.1], greenLt);
    handclaws([3.8, -5.4, 12.4], [[1.0, -0.8, -1.8], [0, -0.6, -2.0], [-1.0, -0.8, -1.7]]);

    // ---- Leg: digitigrade, the thick thigh, the shin, the long clawed foot on the ground.
    ell([2.8, 3.2, 4.0], [3.3, 0.8, 12.2], greenLt);
    chain([[3.7, 2.2, 9.2], [3.9, 3.2, 6.2], [3.9, 2.9, 4.6]], [2.0, 1.4, 1.3], greenLt);
    limb([3.9, 2.4, 4.4], [4.1, -1.4, 4.1], 1.25, 0.95, greenLt);
    claws([4.1, -1.7, 4.0], [0, -1, -0.12], 1.6, 1.3);
  }

  // ---- Tail: thick from the hips, straight back and curling up at the tip, spikes along its top.
  chain(TAIL, TAIL_R, greenLt);
  for (i = [1 : 4]) spike(TAIL[i] + [0, 0, TAIL_R[i] * 0.8], [0, 0.4, 1.4], 0.45, 0.05, greenLt);

  // ---- Wings, mirrored on the shoulders.
  mirror_x() wingFrame() wing();
}

// A heavy upright torso: hips, waist, chest.
TORSO = [[[3.6, 3.4, 3.8], [0, 0.4, 12]], [[3.3, 3.2, 4.0], [0, -0.2, 16.5]], [[3.9, 3.5, 4.2], [0, -0.4, 20.6]]];
function grown(parts, g) = [for (p = parts) [p[0] + [g, g, g], p[1]]];
BELLY = mirrorPts([[0, 23.2], [1.0, 23.0], [1.9, 21.5], [2.3, 19], [2.2, 16.5], [1.6, 15.0], [0, 14.4]]);
DORSAL = [[0, 2.9, 14.5], [0, 2.9, 17], [0, 2.9, 19.5], [0, 2.4, 22], [0, 1.2, 24.3], [0, 0.5, 26.6]];
// The horn, in the middle plane: up from the forehead, over the top, down to the hook.
H = [[0, -3.6, 29.2], [0, -4.9, 32.6], [0, -4.8, 36.2], [0, -2.8, 38.9], [0, 0.4, 39.8], [0, 3.6, 39.0], [0, 5.8, 37.4], [0, 6.6, 35.9]];
HR = [0.9, 0.82, 0.76, 0.72, 0.7, 0.66, 0.6, 0.46];
// The frill, a fan behind the skull: the hub, the scalloped outline (the front art's right half, mirrored) and the
// tips of its long ribs.
FY = 1.0;
FS = 1.3;   // the frill drawn a little bigger round its hub than the art's turned head shows it
FH = [0, 27.8];
FRILL = mirrorPts([[0, 32.2], [0.5, 33.3], [1.1, 31.4], [2.1, 31.6], [3.5, 33.0], [3.2, 31.1], [5.3, 29.7], [4.0, 28.8], [4.0, 27.2],
                   [5.4, 26.4], [4.0, 25.6], [3.4, 24.0], [2.2, 22.6], [1.0, 23.8], [0, 24.0]]);
// A thin tapered streak along one side of a rib (mirrored for the -X ribs), from near the hub to near the tip.
function hlStreak(t) = let(d = t - FH, L = norm(d), sg = t[0] < 0 ? -1 : 1, n = sg * [-d[1], d[0]] / L)
  [FH + d * 0.28 + n * 0.25, FH + d * 0.86 + n * 0.2, FH + d * 0.8 + n * 0.75, FH + d * 0.3 + n * 0.55];
FRIB = [for (t = [[0.5, 33.3], [3.5, 33.0], [5.3, 29.7], [5.4, 26.4], [2.2, 22.6]]) each [t, [-t[0], t[1]]]];
TAIL = [[0, 2.5, 11.2], [0, 6, 10], [0, 9.5, 9.4], [0, 12.6, 10.0], [0, 14.6, 12.0], [0, 15.0, 14.6], [0, 14.0, 16.6]];
TAIL_R = [3.3, 2.9, 2.4, 2.0, 1.6, 1.3, 0.6];
WLc = [12, 20]; RW = 40;
WROOT = wp(WLc, RW, [3, 22]);
SH = [2.6, 1.6, 22];
WSWEEP = 10;
WLEAN = 4;

translate([0, 0, -FOOT]) creature();
