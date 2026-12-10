// Archonosis: a floating sorcerer. Sprite-matched 2026-11-03; game stance 2026-12-09: the head looks straight ahead
// (the art turns it 15 degrees further than the body), the robe's open front, the sleeves and both hands sit square to
// the front instead of on the art's 30-degree picture plane, and the ghost tail trails down and back (+Y) in a gentle
// S instead of curling out sideways.
// Checklist (front sheet, 40 units tall, art x; the body axis lands on sheet x 0.9, so art parts sit in flat()):
//   - face: a pale bone mask (x -3.5..2.7, z 27.4..35.2), a rounded dome widest at z 30..33, tapering to a square
//     chin; FIVE magenta almond eyes with ink rims and pink highlights: a tall vertical one on the forehead (with a
//     slit pupil), two small slanted ones beside it and two bigger slanted ones below, every outer corner up.
//   - head: (the art turns it about 15 degrees further towards the viewer than the body; the model does not) a purple cowl round the mask whose back
//     bulges out behind (the back art), and behind it a tall purple fan (x -5.8..6.9, z 29..40) with a pale trim, a
//     notch in its top and four pink studs round the mask.
//   - robe: magenta, a flared bell (hem x -7.7..9.3 at z 12) with a navy hem band, open down the front over a navy
//     underrobe, lavender trim on the opening, a pink brooch at the throat (-0.85, 24.8); a high collar of two pointed
//     wings with trim, tips at (-6.5, 30.5) and (8.3, 31.5).
//   - sleeves: dark indigo bells hanging to z 15, open cuffs (black inside) facing the viewer; hands lilac, held out
//     palm up above the cuffs: the viewer's right one open, fingers spread (x 7.6..12.2, z 19.5..23.5), a lilac shard
//     sticking out of that upper sleeve (x 8.6..12.5, z 25.5..28.5); the viewer's left one cups the orb.
//   - orb: a swirling blue vortex (centre -7.45, 24.85, r 3.8), pale cyan spiral arms, blue flame wisps round it.
//   - tail: no legs; a broad violet ghost tail out of the hem curling in an S down to the ground and ending in a thin
//     tip curled up at the right (7.6, 2.5), a pale blue streak along it, two loose wisp flecks at the left.
//   - back: the fan and cowl from behind, the collar wings, the magenta cape to the bell hem, the tail.
include <lib.scad>

mask = [0.92, 0.88, 0.74, NOGLOW];
eyeInk = [0.22, 0.03, 0.28];
eyeMag = [0.8, 0.16, 0.76, NOGLOW];
eyeHi = [1, 0.65, 0.97, NOGLOW];
hood = [0.33, 0.22, 0.6];
fan = [0.27, 0.16, 0.52];
fanTrim = [0.62, 0.66, 0.86, NOGLOW];
robe = [0.52, 0.07, 0.42];
trim = [0.42, 0.5, 0.84];
under = [0.13, 0.19, 0.46];
hem = [0.13, 0.26, 0.51];
sleeve = [0.19, 0.15, 0.42];
cuffIn = [0.05, 0.03, 0.12];
hand = [0.52, 0.4, 0.8];
shard = [0.6, 0.5, 0.86, NOGLOW];
orbBody = [0.36, 0.56, 0.92];
orbSwirl = [0.7, 0.93, 0.98, GLOW];
flame = [0.4, 0.52, 0.95];
tailC = [0.38, 0.22, 0.68];
streak = [0.47, 0.58, 0.92, NOGLOW];

SX = 0.9;       // the sheet x of the body axis
HX = 0;         // the head's axis (scad x): on the body's centre line
HY = 0;         // game stance: the head looks straight ahead (the art turns it 15 degrees)

// Children authored in ABSOLUTE sheet coordinates (x = art x, z = art z), stood square to the front `d` units along y
// (not on the art's 30-degree picture plane), so the straight front view shows them where the sheet does.
module flat(d = 0) { translate([-SX, d, 0]) children(); }
// Children in the head's own frame: x across the face, -y out of it, z the sheet's z.
module headFrame() { translate([HX, 0, 0]) rotate([0, 0, HY]) children(); }

// A pointed almond, long axis along u.
module almond2d(L, H) {
  R = ((L / 2) * (L / 2) + (H / 2) * (H / 2)) / H;
  d = R - H / 2;
  intersection() { translate([0, -d]) circle(R, $fn = 48); translate([0, d]) circle(R, $fn = 48); }
}
// The almond's prism out of the head's front, centred at (x, z), tilted `tilt` degrees from horizontal.
module eyePrism(x, z, L, H, tilt) {
  translate([x, 0, z]) rotate([90, 0, 0]) linear_extrude(height = 12) rotate(tilt) almond2d(L, H);
}

// ---- Head (in headFrame) ----
MASK = [[[3.3, 2.6, 2.5], [0, -0.4, 32.7]], [[3.1, 2.4, 1.2], [0, -0.6, 30.4]], [[1.0, 1.3, 0.7], [0, -1.8, 28.1]]];
module maskVol(g) { hull() for (e = MASK) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 32); }

// The five eyes: [x, z, L, H, tilt].
EYES = [[0, 32.9, 3.9, 1.5, 90], [1.95, 32.35, 2.15, 1.25, 40], [-1.95, 32.35, 2.15, 1.25, 140],
        [1.85, 30.25, 2.7, 1.6, 42], [-1.85, 30.25, 2.7, 1.6, 138]];

// Fan outline (head x, z), symmetric, with the notch in its top.
FAN = [[0.7, 39.8], [0.7, 37], [0.4, 36.4], [0, 36.2], [-0.4, 36.4], [-0.7, 37], [-0.7, 39.8], [-1.7, 39.9], [-3.2, 39.3],
       [-4.5, 38.2], [-5.4, 36.8], [-5.8, 35], [-5.8, 33], [-5.4, 31.2], [-4.5, 29.8], [-3.0, 29], [0, 28.8], [3.0, 29],
       [4.5, 29.8], [5.4, 31.2], [5.8, 33], [5.8, 35], [5.4, 36.8], [4.5, 38.2], [3.2, 39.3], [1.7, 39.9]];
// The fan is a cupped shell: a slice of an elliptic cylinder centred 4 units in front of the head axis.
module fanShell(g) {
  difference() {
    translate([0, -4, 28]) scale([7.6 + g, 5.5 + g, 1]) cylinder(h = 13, r = 1, $fn = 64);
    translate([0, -4, 27]) scale([6.8 - g, 4.6 - g, 1]) cylinder(h = 15, r = 1, $fn = 64);
    translate([-20, -44, 20]) cube([40, 41, 30]);   // keep the back half only
  }
}
module fanCut(grow) { rotate([90, 0, 0]) linear_extrude(height = 30, center = true) offset(r = grow) polygon(FAN); }

// A pink stud on the fan: a domed almond on an ink rim.
module stud(x, z, tilt, yaw) {
  y = -4 + 4.6 * sqrt(1 - (x / 6.8) * (x / 6.8));
  translate([x, y, z]) rotate([0, 0, yaw]) {
    color(eyeInk) intersection() { scale([1.1, 0.45, 1.1]) sphere(1, $fn = 16); rotate([90, 0, 0]) linear_extrude(height = 2, center = true) rotate(tilt) almond2d(1.75, 1.0); }
    color(eyeMag) intersection() { translate([0, -0.12, 0]) scale([0.95, 0.5, 0.95]) sphere(1, $fn = 16); rotate([90, 0, 0]) linear_extrude(height = 2, center = true) rotate(tilt) almond2d(1.4, 0.7); }
    color(eyeHi) translate([0, -0.55, 0.05]) scale([0.22, 0.12, 0.22]) sphere(1, $fn = 8);
  }
}

headFrame() {
  // Cowl: wraps the head behind and round the mask, bulging out behind the fan.
  color(hood) hull() { translate([0, 1.4, 31.8]) scale([3.4, 3.2, 3.5]) sphere(1, $fn = 32); translate([0, 1.0, 28.6]) scale([2.2, 2.2, 1.4]) sphere(1, $fn = 20); }
  // Mask and its five gem eyes, laid on the curved mask as shells.
  color(mask) maskVol(0);
  for (e = EYES) {
    color(eyeInk) intersection() { maskVol(0.1); eyePrism(e[0], e[1], e[2] + 0.4, e[3] + 0.35, e[4]); }
    color(eyeMag) intersection() { maskVol(0.2); eyePrism(e[0], e[1], e[2], e[3], e[4]); }
    color(eyeHi) intersection() { maskVol(0.3); eyePrism(e[0], e[1] + 0.12, e[2] * 0.36, e[3] * 0.4, e[4]); }
  }
  // the forehead eye's slit pupil
  color(eyeInk) intersection() { maskVol(0.35); eyePrism(0, 32.75, 1.5, 0.26, 90); }
  // Fan: pale trim rim, purple inside on both faces.
  color(fanTrim) intersection() { fanShell(0); fanCut(0.45); }
  color(fan) intersection() { fanShell(0.1); fanCut(-0.15); }
  stud(3.5, 35.6, 45, -20); stud(-3.5, 35.6, 135, 20);
  stud(4.3, 33.2, 20, -27); stud(-4.3, 33.2, 160, 27);
}

// ---- Robe ----
ROBE = [[9.0, 12.3], [8.7, 13.6], [7.7, 15.5], [6.6, 18], [5.6, 21], [4.9, 24], [4.6, 26], [4.0, 27.8], [2.8, 28.8], [1.6, 29.3]];
module robeVol(g) {
  scale([1, 0.8, 1]) rotate_extrude($fn = 40) polygon(concat([[0, ROBE[0][1]]], [for (p = ROBE) [p[0] + g, p[1]]], [[0, ROBE[len(ROBE) - 1][1]]]));
  mirror_x() translate([4.6, 0.3, 26.3]) scale([2.4 + g, 2.2 + g, 1.9 + g]) sphere(1, $fn = 24);
}
color(robe) robeVol(0);
// navy hem band
color(hem) intersection() { robeVol(0.15); translate([-20, -20, 11]) cube([40, 40, 2.7]); }
// The open front: navy underrobe between lavender-trimmed edges (front half only).
// the art's opening (x -4.8..2.8 at the hem, centre -1 in art x) made symmetric about the body's centre line
OPEN = [[-1.3, 27.2], [1.3, 27.2], [2.0, 22], [2.7, 17], [3.6, 13], [3.8, 11], [-3.8, 11], [-3.6, 13], [-2.7, 17], [-2.0, 22]];
module front(pts, grow) {
  intersection() {
    rotate([90, 0, 0]) linear_extrude(height = 60, center = true) offset(r = grow) polygon(pts);
    translate([-30, -40, 0]) cube([60, 40, 40]);
  }
}
color(trim) intersection() { robeVol(0.22); front(OPEN, 0.55); }
color(under) intersection() { robeVol(0.3); front(OPEN, 0); }
// brooch at the throat
color(eyeInk) translate([0, -4.0, 24.8]) scale([0.75, 0.5, 1.05]) sphere(1, $fn = 12);
color(eyeMag) translate([0, -4.3, 24.8]) scale([0.55, 0.45, 0.85]) sphere(1, $fn = 12);

// High collar: two pointed wings standing behind the shoulders, magenta with a pale trim rim.
COLLAR = [[0.8, 25.0], [1.5, 27.0], [3.0, 27.9], [6.0, 29.4], [8.9, 32.2], [8.1, 28.6], [6.6, 25.6]];
mirror_x() translate([0, 0.9, 0]) {
  color(trim) plate(COLLAR, t = 0.7, grow = 0.9);
  color(robe) plate(COLLAR, t = 1.3);
}

// ---- Sleeves: bells from the shoulders, mirrored, the open cuffs facing forward and a little down ----
module cuffDisk(s) { rotate([35, 0, 0]) scale(s) sphere(1, $fn = 28); }
module sleeveBell(sh, cuff, elbow) {
  color(sleeve) hull() { translate(sh) sphere(1.6); translate(elbow) sphere(1.5); translate(cuff) cuffDisk([2.4, 0.35, 2.7]); }
  color(cuffIn) translate(cuff + [0.1, -0.2, 0]) cuffDisk([1.9, 0.3, 2.2]);
}
mirror_x() sleeveBell([5.0, 0.4, 25.3], [7.8, -2.4, 17.9], [7.9, -1.2, 24.2]);

// Right hand (the viewer's right), open, fingers spread up and out; the lilac shard above it.
flat(-3.5) {
  color(hand) translate([9.6, 0, 21.7]) scale([1.7, 0.8, 1.5]) sphere(1, $fn = 20);
  color(hand) for (f = [[[10.6, 22.6], [12.0, 23.5]], [[10.9, 22.0], [12.4, 22.5]], [[10.9, 21.3], [12.3, 21.3]], [[10.6, 20.7], [11.7, 20.2]], [[8.6, 21.6], [7.7, 21.8]]])
    limb([f[0][0], 0, f[0][1]], [f[1][0], 0, f[1][1]], 0.5, 0.36);
}
flat(-1.5) color(shard) translate([10.3, 0, 27.0]) rotate([0, -38, 0]) scale([2.3, 0.6, 0.72]) sphere(1, $fn = 18);

// Left hand (the viewer's left) cupping the orb from below, fingers up its side.
flat(-4.5) {
  color(hand) translate([-9.0, 0, 20.6]) scale([1.7, 1.3, 0.85]) sphere(1, $fn = 20);
  color(hand) for (f = [[[-11.0, 20.9], [-11.6, 22.6]], [[-10.2, 20.8], [-10.5, 23.0]], [[-9.2, 20.7], [-9.3, 22.7]], [[-8.2, 20.6], [-8.0, 22.2]]])
    limb([f[0][0], -1.2, f[0][1]], [f[1][0], -1.6, f[1][1]], 0.42, 0.34);
}

// ---- Vortex orb: a blue ball, three pale spiral arms on each face, flame wisps round it ----
ORB = [-7.45, 0, 24.85];
OR = 3.6;
flat(-4.0) translate(ORB) {
  color(orbBody) sphere(OR, $fn = 30);
  for (side = [-1, 1]) for (a0 = [0, 120, 240]) color(orbSwirl)
    for (i = [0 : 6]) let(t0 = i / 7, t1 = (i + 1) / 7, r0 = 0.3 + 3.2 * t0, r1 = 0.3 + 3.2 * t1,
                         a = a0 + 250 * t0, b = a0 + 250 * t1)
      hull() {
        translate([r0 * cos(a), side * sqrt(OR * OR - r0 * r0), r0 * sin(a)]) sphere(0.62 - 0.22 * t0, $fn = 8);
        translate([r1 * cos(b), side * sqrt(OR * OR - r1 * r1), r1 * sin(b)]) sphere(0.62 - 0.22 * t1, $fn = 8);
      }
}
flat(-3.4) {
  chain([[-11.5, 0, 27.0], [-10.3, 0, 28.7], [-8.6, 0, 29.3], [-7.0, 0, 28.8]], [0.7, 0.6, 0.45, 0.2], flame);
  chain([[-11.9, 0, 23.5], [-12.6, 0, 25.5], [-12.4, 0, 27.5], [-11.6, 0, 28.6]], [0.4, 0.7, 0.6, 0.25], flame);
  chain([[-12.4, 0, 29.0], [-12.0, 0, 30.2], [-11.3, 0, 30.9]], [0.5, 0.4, 0.15], flame);
  chain([[-12.6, 0, 21.9], [-11.6, 0, 20.6], [-10.4, 0, 20.1]], [0.35, 0.4, 0.15], flame);
}

// ---- Ghost tail: a broad violet ribbon out of the hem, down and back (+Y) in an S, pale streaks down its front.
// The art's S (sheet x, z) hangs under the hem: x' = 0.7 (x - 0.8) keeps most of its sway (the kept drawn feature of a
// floating ghost), y = 0.5 (14.5 - z) + 0.2 (x - 0.8) trails it a little behind the robe. Polish 2026-12-10: the cross-section is flattened, TW wide and TT deep per unit of
// radius, so from the front it reads as the art's broad swirl, not a column under the hem.
TAIL = [[0, 0, 14.5], [1.96, 2.56, 10.5], [2.52, 4.02, 7.9], [0.48, 4.09, 6.6], [-1.82, 2.98, 7.5], [-3.56, 2.73, 7.0],
        [-4.2, 4.05, 4.0], [-3.08, 5.57, 1.6], [-0.78, 6.43, 1.2], [1.54, 6.39, 2.6], [3.36, 6.56, 3.3], [4.76, 7.36, 2.5]];
TAIL_R = [4.0, 3.3, 2.7, 2.2, 1.8, 2.0, 2.2, 1.6, 1.3, 1.0, 0.55, 0.25];
TW = 1.45;
TT = 0.8;
module flatChain(pts, rs, c) {
  for (i = [0 : len(pts) - 2]) color(c) hull() {
    translate(pts[i]) scale([TW * rs[i], TT * rs[i], rs[i]]) sphere(1, $fn = 20);
    translate(pts[i + 1]) scale([TW * rs[i + 1], TT * rs[i + 1], rs[i + 1]]) sphere(1, $fn = 20);
  }
}
flatChain(TAIL, TAIL_R, tailC);
// two pale streaks down the front face and one along each outer edge
for (s = [-1, 1]) {
  chain([for (i = [1 : len(TAIL) - 2]) TAIL[i] + [s * 0.42 * TW * TAIL_R[i], -0.86 * TT * TAIL_R[i], 0]],
        [for (i = [1 : len(TAIL) - 2]) max(0.15, min(0.42, TAIL_R[i] * 0.2))], streak);
  chain([for (i = [1 : len(TAIL) - 1]) TAIL[i] + [s * (TW * TAIL_R[i] - 0.15), 0, 0]],
        [for (i = [1 : len(TAIL) - 1]) max(0.15, min(0.4, TAIL_R[i] * 0.2))], streak);
}
// loose wisps beside the tail
chain([[-7.2, 2.6, 6.4], [-7.8, 3.0, 7.6], [-7.0, 3.4, 8.6]], [0.5, 0.4, 0.15], tailC);
chain([[-7.0, 5.0, 3.2], [-6.4, 5.6, 1.6], [-5.2, 6.2, 0.8]], [0.45, 0.35, 0.15], tailC);
