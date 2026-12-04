// Bloomduck: a plump yellow-green duck with a pale yellow breast, a scowl under a pink hibiscus worn like a hat (fat
// cream stamens, stink squiggles above), a wide coral bill, dark teal wings (the left one lying over its flank and
// sticking out behind, the right one drooping behind the belly), a spray of leafy green tail feathers to the
// left-rear, and coral webbed feet.
//
// Checklist (sheet frame: height 40, feet z = 0, x = art centre; sheet x ~ 0.866 x + 0.5 y at the 30 deg camera):
//   body        yellow-green M2 [0.71, 0.81, 0.23] egg, sheet x -14.1..5, z 4..18, widest z 9..12; thick neck into a
//               round head x -13..-1, z 16..26 (top under the flower)
//   chest       pale yellow [0.93, 0.94, 0.52] patch on the lower-left of the body, x -14..-3, z 5..16
//   cheek spot  darker green [0.46, 0.65, 0.18] blotch at sheet x -2.7..-0.9, z 17.5..20
//   bill        wide fat duck bill in profile, x -15.9..-4.1, z 15.8..21.7: upper mandible coral [0.97, 0.38, 0.32],
//               lower [0.80, 0.22, 0.24], a dark mouth line drooping into a frown; no glow (the sheet lists none)
//   eyes        big glaring eyes: near eye x -7.2..-2.6 z 19.3..22.2, far eye x -12.2..-9.2 z 20.8..23; pale-blue
//               whites [0.80, 0.92, 0.95], the black iris filling the half towards the viewer's right with a white
//               glint, a skin lid with a heavy ink edge sloping down at the inner corners (a V scowl)
//   flower      a hibiscus lying like a hat over the crown, tipped ~29 deg towards the camera (23 wide x 12 tall on
//               the sheet, centre (-3.5, 28)): six round pink M0 [0.98, 0.39, 0.54] petals, dark red undersides
//               [0.60, 0.06, 0.19] (what the back shows), a dark centre, three fat cream-yellow stamens to z 33.9
//   stink       four tan zigzags above: x -11.4..-8.8 z 32.8..38.1; -6.1..-2.8 z 34.1..39.9; -0.6..1.2 z 33.9..39;
//               4.3..6.6 z 30.6..36.3 ([0.84, 0.73, 0.32] in the sheet)
//   left wing   M2 teal [0.05, 0.28, 0.22] lying over the flank from sheet x -4.4 to 10.6, z 7.2..17.8, pointed
//               feather tips at the lower right; lighter coverts [0.07, 0.43, 0.38] along its top
//   right wing  drooping tip behind the belly, sheet x -18.6..-12.1, z 7.8..17
//   tail        8 pointed leaf feathers fanning from the rump (4, 10) to tips (8.1, 17.4) .. (18.6, 5) .. (9, 3.4),
//               greens [0.47, 0.65, 0.18] / [0.37, 0.58, 0.20] / dark [0.23, 0.43, 0.16]
//   feet        coral webbed feet pointing forward, near x -15.9..-6.3, far x -2.5..5.2, z 0..4
//   back        the flower from behind (dark red petals, yellow stamens), the wings out, the tail to the left
//   not made    the back sprite's fully spread 20-unit wings and its tail dragging to the ground (different drawing)
include <lib.scad>

green = [0.71, 0.81, 0.23];             // the yellow-green of the head and body (M2 in the sheet)
chest = [0.93, 0.94, 0.52, NOGLOW];           // the pale yellow breast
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

// Picture plane: a part drawn at its sheet [x, z] sits in the plane the front camera sees face-on; `t` moves it away
// from the camera along the view direction, which keeps its sheet position.
module pp(t = 0) { translate([-0.5 * t, 0.866 * t, 0]) rotate([0, 0, 30]) children(); }

// The point on ellipsoid (centre c, radii r) that the front camera sees at sheet [u, z], pushed `out` off the surface
// (clamped to the silhouette), and the outward normal there.
function surfE(c, r, u, z, out = 0.25) =
  let(f = sqrt(max(0.02, 1 - pow((z - c[2]) / r[2], 2))),
      rx = r[0] * f + out, ry = r[1] * f + out,
      hx = 0.866, hy = 0.5, dx = -0.5, dy = 0.866,
      du = u - (hx * c[0] + hy * c[1]),
      A = pow(dx / rx, 2) + pow(dy / ry, 2),
      B = 2 * du * (hx * dx / (rx * rx) + hy * dy / (ry * ry)),
      C = du * du * (pow(hx / rx, 2) + pow(hy / ry, 2)) - 1,
      D = B * B - 4 * A * C,
      v = D > 0 ? (-B - sqrt(D)) / (2 * A) : -B / (2 * A))
  [c[0] + hx * du + dx * v, c[1] + hy * du + dy * v, z];
function normE(c, r, p) = let(n = [(p[0] - c[0]) / (r[0] * r[0]), (p[1] - c[1]) / (r[1] * r[1]), (p[2] - c[2]) / (r[2] * r[2])]) n / norm(n);
// Flat patch of colour col lying on ellipsoid (c, r) where the camera sees sheet [u, z]: a disc sx by sy, `th` thick.
module patchE(c, r, u, z, sx, sy, col, th = 0.9) {
  p = surfE(c, r, u, z, 0.1);
  color(col) translate(p) rotate(_dir_rot(normE(c, r, p))) scale([sx, sy, th]) sphere(1, $fn = 20);
}

// ---- body: a plump egg, a thick neck and a round head
bc = [-5.6, 0.5, 11.2];
bR = [9.6, 10.8, 7.4];
hc = [-5.9, -4, 21.3];
hR = [6.0, 6.0, 5.9];
color(green) hull() {
  translate(bc) scale(bR) sphere(1, $fn = 32);
  translate([bc[0], 0.5, 4.6]) scale([7.6, 8.4, 1.0]) sphere(1, $fn = 24);   // the flat underside the art sits on
}
blob([[hR, hc], [[5.5, 5.5, 4.7], [-5.8, -2, 16.4]]], green);
// the breast bulging forward-left under the chest patch
ell([4.8, 4.8, 4.4], [-8.2, -4.8, 8.6], chest);
// the dark cheek spot
patchE(hc, hR, -1.8, 18.8, 1.1, 1.4, cheek, 0.6);

// ---- bill: a wide flat duck bill pointing forward (turned 8 deg towards the camera), the upper mandible orange,
// the lower red-pink, the mouth line drooping into a frown
translate([0, 0, -0.7]) translate(hc) rotate([0, 0, 8]) translate(-hc) {
  color(billUp) hull() {
    translate([hc[0] + 0.5, -8.3, 19.8]) scale([4.0, 3.2, 2.5]) sphere(1, $fn = 20);
    translate([hc[0] - 0.6, -17.8, 19.0]) scale([3.6, 2.6, 2.0]) sphere(1, $fn = 20);
  }
  color(billLo) hull() {
    translate([hc[0] + 0.5, -8.3, 17.6]) scale([3.8, 3.2, 1.9]) sphere(1, $fn = 20);
    translate([hc[0] - 0.6, -17.3, 17.0]) scale([3.3, 2.4, 1.5]) sphere(1, $fn = 20);
  }
  color(mouthC) hull() {
    translate([hc[0] + 0.5, -9.0, 18.3]) scale([4.0, 2.2, 0.45]) sphere(1, $fn = 16);
    translate([hc[0] - 0.6, -16.8, 17.9]) scale([3.5, 1.9, 0.4]) sphere(1, $fn = 16);
  }
}

// ---- eyes: a sidelong glare. Big pale-blue eyes, the black iris filling the half towards the creature's left (the
// viewer's right) with a white glint, the top hooded by a skin lid whose edge slopes down towards the bill (the V of
// a scowl). The art draws the near eye at sheet (-4.9, 20.8) and the far one at (-10.7, 22.0): round the head at
// about 51 and -7 deg, so the pair is turned 22 deg and spread +-29.
eyeTurn = 22;
eyeSpread = 29;
eyeR = 5.3;
eyeZ = [22.5, 20.9];   // far (right, -X) eye, near (left, +X) eye
module glare(s) {
  // s = +1 the near (left) eye, -1 the far one; the lid slopes down at the inner corners (the V of a scowl): towards
  // -x on the near eye, +x on the far one
  color(eyeWhite) scale([2.5, 0.95, 1.65]) sphere(1, $fn = 22);
  color(ink) translate([1.0, -0.55, -0.1]) scale([1.2, 0.6, 1.3]) sphere(1, $fn = 18);
  color("white") translate([1.35, -1.05, 0.45]) sphere(0.36, $fn = 8);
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
translate(hc) rotate([0, 0, eyeTurn]) translate(-hc) translate([hc[0], hc[1], 0]) for (s = [-1, 1]) {
  a = eyeSpread * s;
  translate([eyeR * sin(a), -eyeR * cos(a), eyeZ[(s + 1) / 2]]) rotate([0, 0, a]) glare(s);
}

// ---- flower: a hibiscus worn like a hat over the crown and the back of the head, lying nearly flat and tipped
// 25 deg towards the camera (the art draws it 23 wide and 12 tall), six round petals cupped a little, the dark-red
// undersides, a dark centre and three fat cream-yellow stamens standing up out of it
function lobe(L, W) = [for (t = [0 : 15 : 345]) [0.5 * L + 0.5 * L * cos(t), 0.5 * W * sin(t) * (0.6 + 0.2 * (1 + cos(t)))]];
module petal2(phi, L, W) {
  rotate([0, -phi, 0]) rotate([0, 0, -18]) {
    slab(lobe(L, W), 2.6, pink, 1.0);
    translate([0, 1.0, 0]) plate(lobe(L * 0.97, W * 0.95), 0.9, 0.4, red);
  }
}
fc = [-3.6, 0, 26.8];
flowerTilt = 29;
pp(1.0) translate(fc) rotate([flowerTilt, 0, 0]) rotate([-90, 0, 0]) {
  // [angle in the flower's plane from the viewer's right towards the back, length, width]
  for (p = [[184, 12.2, 9.5], [112, 10.4, 8.8], [58, 10.4, 8.8], [-4, 11.6, 9.2], [-58, 10.8, 8.8], [-116, 10.6, 8.8]])
    petal2(p[0], p[1], p[2]);
  // the dark centre and the stamens (the flower's up is -y in this frame)
  color(centre) scale([2.0, 0.9, 2.0]) sphere(1, $fn = 16);
  for (tip = [[-2.4, -5.0, 1.4], [-0.2, -6.0, 2.2], [2.0, -5.0, 1.4]]) {
    limb([0, -0.6, 0], tip, 0.95, 0.8, stamen);
    ell([0.95, 0.95, 1.05], tip, stamen);
  }
}

// ---- stink squiggles above the flower
module zig(pts) { chain([for (p = pts) [p[0], 0, p[1]]], [for (p = pts) 0.42], stink); }
pp(-1) {
  zig([[-10.3, 32.8], [-9.3, 34.5], [-10.6, 35.9], [-9.0, 37.3], [-10.1, 38.1]]);
  zig([[-4.3, 34.2], [-3.1, 35.5], [-5.4, 37.8], [-3.9, 39.6]]);
  zig([[0.6, 34.2], [1.0, 35.4], [-0.5, 36.6], [0.9, 37.7], [-0.1, 39.0]]);
  zig([[5.6, 30.8], [6.4, 32.5], [4.6, 33.9], [6.2, 35.0], [4.9, 36.2]]);
}

// ---- left wing: lies over the flank (a curved patch on the body) and sticks out behind it (a slab through the
// body's mid-plane, which emerges at the silhouette); lighter coverts along its top
wingPts = [[-4.4, 12.0], [-3.0, 10.1], [-1.4, 8.5], [1.2, 7.2], [3.0, 7.2], [3.3, 8.6], [5.0, 7.6], [6.6, 7.4],
           [7.0, 7.9], [7.5, 7.2], [8.3, 8.5], [8.4, 9.4], [9.4, 10.1], [10.4, 7.8], [10.3, 10.2], [10.6, 10.5],
           [9.0, 11.6], [9.2, 13.2], [8.4, 13.9], [6.1, 15.0], [5.5, 15.9], [3.7, 16.5], [5.5, 17.6], [6.6, 17.6],
           [5.4, 17.8], [0.3, 17.4], [-4.4, 14.7]];
covertPts = [[-4.3, 14.6], [-3.4, 12.2], [-1.0, 10.6], [2.4, 10.8], [5.4, 12.4], [6.2, 15.0], [4.0, 16.6],
             [0.3, 17.0], [-3.0, 16.4]];
// yellow-green chest: a curved patch flush with the belly, its outline as the art draws it
chestPts = [[-8.4, 16.2], [-5.4, 15.2], [-3.4, 12.8], [-3.2, 9.6], [-4.6, 6.4], [-7.6, 4.9], [-11.0, 5.3],
            [-13.4, 7.4], [-14.2, 10.4], [-13.6, 13.4], [-11.4, 15.6]];
module shell(c, r, out, inn) {
  translate(c) difference() {
    scale(r + [out, out, out]) sphere(1, $fn = 40);
    scale(r + [inn, inn, inn]) sphere(1, $fn = 40);
  }
}
// outline extruded from the body's mid-plane towards the camera
module prism(pts) { pp(0) rotate([90, 0, 0]) linear_extrude(height = 30) polygon(pts); }
color(chest) intersection() { shell(bc, bR, 0.35, -0.5); prism(chestPts); }
color(teal) intersection() { shell(bc, bR, 0.8, -0.4); prism(wingPts); }
color(tealLt) intersection() { shell(bc, bR, 1.2, 0.5); prism(covertPts); }
pp(0) slab(wingPts, 2.4, teal, 0.8);

// ---- right wing: a drooping tip showing behind the belly on the viewer's left
rwPts = [[-9, 17.2], [-9, 12.5], [-12.5, 11.2], [-13.5, 7.8], [-17.8, 9.3], [-18.6, 11.5], [-18.4, 13.2],
         [-14.0, 16.6]];
pp(-0.5) slab(rwPts, 2.2, teal, 0.7);

// ---- tail: pointed leaf feathers fanning from the rump to the lower right, behind the body
function blade(L, W) = [[0, 0], [0.3 * L, W * 0.5], [0.78 * L, W * 0.38], [L, W * 0.1], [L, -W * 0.1], [0.78 * L, -W * 0.38], [0.3 * L, -W * 0.5]];
tailRoot = [4, 0, 9.2];
feathers = [[59, 9.2, 3.2, greenMid], [38, 9.0, 3.2, greenDk], [17, 11.3, 3.6, leaf], [8, 11.5, 3.4, greenLt],
            [2, 12.2, 3.6, leaf], [-6, 12.0, 3.2, greenDk], [-14, 12.4, 3.4, greenMid], [-20, 15.4, 3.8, leaf],
            [-30, 12.8, 3.2, greenDk], [-40, 11.5, 3.4, greenMid], [-52, 8.6, 3.0, greenDk], [-60, 7.5, 3.2, leaf]];
pp(4) translate(tailRoot) for (i = [0 : len(feathers) - 1]) {
  f = feathers[i];
  translate([0, (i % 2) * 1.2 - 0.6, 0]) rotate([0, -f[0], 0]) slab(blade(f[1], f[2]), 1.8, f[3], 0.6);
}
// the rump the feathers grow from
ell([3.6, 3.4, 3.2], [1.2, 6.5, 9.5], greenMid);

// ---- legs and orange webbed feet pointing forward
module foot(c) {
  color(c) hull() {
    translate([0, 1.2, 1.0]) scale([2.2, 2.0, 1.0]) sphere(1, $fn = 14);
    for (a = [-33, 0, 33]) translate([sin(a) * 3.0, -1 - cos(a) * 4.4, 0.75]) scale([0.9, 0.9, 0.75]) sphere(1, $fn = 10);
  }
}
for (x = [bc[0] - 6.8, bc[0] + 7.4]) {
  limb([x, -2, 5.5], [x, -2.4, 1.5], 1.3, 1.1, foot);
  translate([x, -2.4, 0]) scale([1.2, 1.2, 1]) foot(foot);
}
