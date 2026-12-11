// Bloomduck: a plump yellow-green duck with a pale yellow breast, a scowl under a pink hibiscus worn like a hat (fat
// cream stamens, stink squiggles above), a wide coral bill, dark teal folded wings with their feather tips sticking
// out behind, a spray of leafy green tail feathers, and coral webbed feet.
//
// Game stance (2026-12-09): the art draws it turned three-quarter with the bill to the side and the head turned
// further; the model faces -Y with the body's long axis along Y, the head, bill and both scowling eyes straight
// ahead, the flower centred on the crown, the two wings half open and mirrored and the tail fan trailing behind.
//
// Checklist (sheet frame: height 40, feet z = 0; sizes read off the art, positions rebuilt along the axes):
//   body        yellow-green M2 [0.71, 0.81, 0.23] egg, 19 wide, 22 long, z 4..18, widest z 9..12; thick neck into a
//               round head 12 wide, z 16..26 (top under the flower)
//   chest       pale yellow [0.93, 0.94, 0.52] puffed breast on the front of the body, z 5..16
//   cheek spot  darker green [0.46, 0.65, 0.18] blotch on each cheek, z 17.5..20
//   bill        wide fat duck bill pointing forward, 8 wide, 10 long, z 15.8..21.7: upper mandible coral
//               [0.97, 0.38, 0.32], lower [0.80, 0.22, 0.24], a dark mouth line; no glow (the sheet lists none)
//   eyes        big glaring eyes mirrored at +-29 deg round the head, z 21.7; pale-blue whites [0.80, 0.92, 0.95], a
//               black iris with a white glint, a skin lid with a heavy ink edge sloping down at the inner corners (a V
//               scowl)
//   flower      a hibiscus lying like a hat over the crown, tipped 29 deg forward (23 wide): six round pink M0
//               [0.98, 0.39, 0.54] petals, dark red undersides [0.60, 0.06, 0.19] (what the back shows), a dark
//               centre, three fat cream-yellow stamens to z 33.9
//   stink       four tan zigzags above, 5 to 6 units tall each ([0.84, 0.73, 0.32] in the sheet)
//   wings       M2 teal [0.05, 0.28, 0.22] folded over each flank (the art's 15 x 10.6 wing outline laid along Y),
//               pointed feather tips sticking out behind; lighter coverts [0.07, 0.43, 0.38] along the top
//   tail        12 pointed leaf feathers fanning back and down from the rump, a little spread sideways, greens
//               [0.47, 0.65, 0.18] / [0.37, 0.58, 0.20] / dark [0.23, 0.43, 0.16]
//   feet        coral webbed feet pointing forward under the body, z 0..4
//   back        the flower from behind (dark red petals, yellow stamens), the wing tips, the tail fan
//   not made    the back sprite's tail dragging to the ground (a different drawing); its fully spread wings are met
//               halfway (half open, see the wings)
include <lib.scad>

green = [0.71, 0.81, 0.23];             // the yellow-green of the head and body (M2 in the sheet)
chest = [0.93, 0.94, 0.52, NOGLOW];     // the pale yellow breast
cheek = [0.46, 0.65, 0.18];             // the darker green blotch on the cheek
greenLt = [0.55, 0.70, 0.20];           // tail feathers: four greens
greenMid = [0.37, 0.58, 0.20];
greenDk = [0.23, 0.43, 0.16];
leaf = [0.46, 0.65, 0.18];
teal = [0.04, 0.31, 0.27];
tealLt = [0.07, 0.44, 0.38];
pink = [0.98, 0.39, 0.54, NOGLOW];      // bright, but the sprite's petals do not glow
red = [0.60, 0.06, 0.19];
billUp = [0.97, 0.38, 0.32, NOGLOW];    // coral bill; nothing on bloomduck glows
billLo = [0.80, 0.22, 0.24];
mouthC = [0.46, 0.10, 0.10];
foot = [0.93, 0.40, 0.28, NOGLOW];
stamen = [0.96, 0.88, 0.40, NOGLOW];
centre = [0.10, 0.23, 0.17];
stink = [0.80, 0.70, 0.36];
eyeWhite = [0.80, 0.92, 0.95];
ink = [0.05, 0.04, 0.06];

// ---- body: a plump egg along Y, a thick neck and a round head forward on it
bc = [0, 1, 11.2];
bR = [9.6, 10.8, 7.4];
hc = [0, -4, 21.3];
hR = [6.0, 6.0, 5.9];
color(green) hull() {
  translate(bc) scale(bR) sphere(1, $fn = 32);
  translate([0, 1, 4.6]) scale([7.6, 8.4, 1.0]) sphere(1, $fn = 24);   // the flat underside it stands on
}
blob([[hR, hc], [[5.5, 5.5, 4.7], [0, -2, 16.4]]], green);

// A thin shell of the body ellipsoid, between `inn` and `out` off its surface: markings laid flush on the body.
module shell(c, r, out, inn) {
  translate(c) difference() {
    scale(r + [out, out, out]) sphere(1, $fn = 40);
    scale(r + [inn, inn, inn]) sphere(1, $fn = 40);
  }
}
// the puffed pale breast on the front, and its outline laid flush on the egg round it
ell([5.6, 2.8, 4.8], [0, -7.4, 9.6], chest);
color(chest) intersection() { shell(bc, bR, 0.35, -0.5); translate([0, -12, 10.4]) scale([6.8, 8, 6.0]) sphere(1, $fn = 24); }

// the dark cheek spots, a flat disc on each side of the head
module headPatch(a, z, sx, sy, col, th = 0.6) {
  r = hR[0] * sqrt(max(0.02, 1 - pow((z - hc[2]) / hR[2], 2)));
  p = [hc[0] + r * sin(a), hc[1] - r * cos(a), z];
  color(col) translate(p) rotate(_dir_rot(p - hc)) scale([sx, sy, th]) sphere(1, $fn = 20);
}
for (s = [-1, 1]) headPatch(72 * s, 18.8, 1.1, 1.4, cheek);

// ---- bill: a wide flat duck bill pointing straight ahead, the upper mandible coral, the lower red-pink, the mouth
// line drooping into a frown
translate([0, 0, -0.7]) {
  color(billUp) hull() {
    translate([0, -8.3, 19.8]) scale([4.0, 3.2, 2.5]) sphere(1, $fn = 20);
    translate([0, -17.8, 19.0]) scale([3.6, 2.6, 2.0]) sphere(1, $fn = 20);
  }
  color(billLo) hull() {
    translate([0, -8.3, 17.6]) scale([3.8, 3.2, 1.9]) sphere(1, $fn = 20);
    translate([0, -17.3, 17.0]) scale([3.3, 2.4, 1.5]) sphere(1, $fn = 20);
  }
  color(mouthC) hull() {
    translate([0, -9.0, 18.3]) scale([4.0, 2.2, 0.45]) sphere(1, $fn = 16);
    translate([0, -16.8, 17.9]) scale([3.5, 1.9, 0.4]) sphere(1, $fn = 16);
  }
}

// ---- eyes: a glare straight ahead. Big pale-blue eyes, the black iris a little towards the bill (fixed on the
// opponent) with a white glint, the top hooded by a skin lid whose edge slopes down towards the bill (the V of a
// scowl). Mirrored at +-29 deg round the head, 5.3 out from its axis.
eyeSpread = 29;
eyeR = 5.3;
eyeZ = 21.7;
module glare(s) {
  // s = +1 the left eye (+X), -1 the right one; the lid slopes down at the inner corners (towards the bill)
  color(eyeWhite) scale([2.5, 0.95, 1.65]) sphere(1, $fn = 22);
  color(ink) translate([-0.35 * s, -0.55, -0.1]) scale([1.2, 0.6, 1.3]) sphere(1, $fn = 18);
  color("white") translate([-0.35 * s + 0.35, -1.05, 0.45]) sphere(0.36, $fn = 8);
  color(green) intersection() {
    scale([2.7, 1.1, 1.8]) sphere(1, $fn = 22);
    rotate([0, (s > 0 ? -1 : 1) * 24, 0]) translate([-4, -4, 0.55]) cube(8);
  }
  // the ink edge of the lid, the art's heavy brow line
  color(ink) intersection() {
    scale([2.75, 1.15, 1.85]) sphere(1, $fn = 22);
    rotate([0, (s > 0 ? -1 : 1) * 24, 0]) translate([-4, -4, 0.4]) cube([8, 8, 0.4]);
  }
}
translate([hc[0], hc[1], 0]) for (s = [-1, 1]) {
  a = eyeSpread * s;
  translate([eyeR * sin(a), -eyeR * cos(a), eyeZ]) rotate([0, 0, a]) glare(s);
}

// ---- flower: a hibiscus worn like a hat over the crown, lying nearly flat and tipped 29 deg forward, six round
// thin petals cupped a little (one to each side, two forward, two back), the dark-red undersides, a dark centre and three
// fat cream-yellow stamens standing up out of it
function lobe(L, W) = [for (t = [0 : 15 : 345]) [0.5 * L + 0.5 * L * cos(t), 0.5 * W * sin(t) * (0.6 + 0.2 * (1 + cos(t)))]];
module petal2(phi, L, W) {
  rotate([0, -phi, 0]) rotate([0, 0, -18]) {
    slab(lobe(L, W), 1.1, pink, 0.6);
    translate([0, 0.5, 0]) plate(lobe(L * 0.96, W * 0.94), 0.45, 0.2, red);
  }
}
fc = [0, -2, 26.8];
flowerTilt = 29;
translate(fc) rotate([flowerTilt, 0, 0]) rotate([-90, 0, 0]) {
  // [angle in the flower's plane from the creature's left (+X), 90 = towards the back; length, width]
  for (p = [[184, 11.9, 9.3], [-4, 11.9, 9.3], [118, 10.4, 8.8], [62, 10.4, 8.8], [-62, 10.8, 8.8], [-118, 10.8, 8.8]])
    petal2(p[0], p[1], p[2]);
  // the dark centre and the stamens (the flower's up is -y in this frame)
  color(centre) scale([2.0, 0.9, 2.0]) sphere(1, $fn = 16);
  for (tip = [[-2.4, -5.0, 1.4], [-0.2, -6.0, 2.2], [2.0, -5.0, 1.4]]) {
    limb([0, -0.6, 0], tip, 0.95, 0.8, stamen);
    ell([0.95, 0.95, 1.05], tip, stamen);
  }
}

// ---- stink squiggles above the flower, a row across facing forward
module zig(pts) { chain([for (p = pts) [p[0], 0, p[1]]], [for (p = pts) 0.42], stink); }
translate([2.3, 0, 0]) {
  zig([[-10.3, 32.8], [-9.3, 34.5], [-10.6, 35.9], [-9.0, 37.3], [-10.1, 38.1]]);
  zig([[-4.3, 34.2], [-3.1, 35.5], [-5.4, 37.8], [-3.9, 39.6]]);
  zig([[0.6, 34.2], [1.0, 35.4], [-0.5, 36.6], [0.9, 37.7], [-0.1, 39.0]]);
  zig([[5.6, 30.8], [6.4, 32.5], [4.6, 33.9], [6.2, 35.0], [4.9, 36.2]]);
}

// ---- wings: half open, a compromise between the two drawings (the front folds them over the flanks, the back
// spreads them flat out to the sides): the art's wing outline (sheet x -4.4..10.6, z 7.2..17.8) hinged at its front
// top on the shoulder, swung out from the flank and drooping a little, mirrored; its pointed feather tips hang from
// the trailing edge, the lighter coverts swell on both faces along the leading edge
wingPts = [[-4.4, 12.0], [-3.0, 10.1], [-1.4, 8.5], [1.2, 7.2], [3.0, 7.2], [3.3, 8.6], [5.0, 7.6], [6.6, 7.4],
           [7.0, 7.9], [7.5, 7.2], [8.3, 8.5], [8.4, 9.4], [9.4, 10.1], [10.4, 7.8], [10.3, 10.2], [10.6, 10.5],
           [9.0, 11.6], [9.2, 13.2], [8.4, 13.9], [6.1, 15.0], [5.5, 15.9], [3.7, 16.5], [5.5, 17.6], [6.6, 17.6],
           [5.4, 17.8], [0.3, 17.4], [-4.4, 14.7]];
covertPts = [[-4.3, 14.6], [-3.4, 12.2], [-1.0, 10.6], [2.4, 10.8], [5.4, 12.4], [6.2, 15.0], [4.0, 16.6],
             [0.3, 17.0], [-3.0, 16.4]];
wingK = 1.32;                    // the art's sheet x becomes the span u = (sx + 3) * wingK, its z the chord
wingV = 0.82;                    // v = (z - 15.2) * wingV: opened, the wing is longer and narrower than folded
function wingUV(pts) = [for (p = pts) [(p[0] + 3) * wingK, (p[1] - 15.2) * wingV]];
shoulder = [6.6, -1.6, 17.6];
wingSwing = 28;                  // the span's heading from +X towards the back (+Y); 90 would be folded flat
wingDroop = 10;
for (s = [-1, 1]) mirror([s < 0 ? 1 : 0, 0, 0]) translate(shoulder) rotate([0, 0, wingSwing]) rotate([0, wingDroop, 0]) {
  slab(wingUV(wingPts), 2.0, teal, 0.7);
  slab(wingUV(covertPts), 3.0, tealLt, 0.8, 0.2);
}

// ---- tail: pointed leaf feathers fanning back and down from the rump, a little spread sideways, the fan swung a
// little towards the creature's left (+X), the side both drawings show it on
function blade(L, W) = [[0, 0], [0.3 * L, W * 0.5], [0.78 * L, W * 0.38], [L, W * 0.1], [L, -W * 0.1], [0.78 * L, -W * 0.38], [0.3 * L, -W * 0.5]];
tailRoot = [0, 8.6, 9.2];
feathers = [[59, 9.2, 3.2, greenMid], [38, 9.0, 3.2, greenDk], [17, 11.3, 3.6, leaf], [8, 11.5, 3.4, greenLt],
            [2, 12.2, 3.6, leaf], [-6, 12.0, 3.2, greenDk], [-14, 12.4, 3.4, greenMid], [-20, 15.4, 3.8, leaf],
            [-30, 12.8, 3.2, greenDk], [-40, 11.5, 3.4, greenMid], [-52, 8.6, 3.0, greenDk], [-60, 7.5, 3.2, leaf]];
tailSwing = 14;
tailK = 1.2;
translate(tailRoot) rotate([0, 0, -tailSwing]) scale([1, tailK, tailK]) for (i = [0 : len(feathers) - 1]) {
  f = feathers[i];
  rotate([0, 0, 90 + ((i % 2) * 2 - 1) * (6 + 2 * (i % 3))])
    rotate([0, -f[0], 0]) slab(blade(f[1], f[2]), 1.8, f[3], 0.6);
}
// the rump the feathers grow from
ell([3.6, 3.4, 3.2], [0, 9.6, 9.8], greenMid);

// ---- legs and coral webbed feet pointing forward
module foot(c) {
  color(c) hull() {
    translate([0, 1.2, 1.0]) scale([2.2, 2.0, 1.0]) sphere(1, $fn = 14);
    for (a = [-33, 0, 33]) translate([sin(a) * 3.0, -1 - cos(a) * 4.4, 0.75]) scale([0.9, 0.9, 0.75]) sphere(1, $fn = 10);
  }
}
legX = 7.1;
for (s = [-1, 1]) {
  limb([legX * s, -1, 5.5], [legX * s, -1.4, 1.5], 1.3, 1.1, foot);
  translate([legX * s, -1.4, 0]) scale([1.2, 1.2, 1]) foot(foot);
}
