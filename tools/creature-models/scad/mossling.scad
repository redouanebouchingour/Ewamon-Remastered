// Mossling: a sleepy little tortoise under a tall mossy dome of dark green scutes, seedlings sprouting from the moss.
// A big round head pokes out at the front, half-lidded sleepy eyes, a flat mouth with a little beak notch, two leaf
// clusters on its cheeks; four sprawling green legs with mud-caked feet and a brown plastron under the shell.
//
// Checklist (front sheet, x / z; the art's feet stand at z 2.2 -> scad z 0, the clods of earth are ground):
// - shell: dome x -17..22.5, top z 36, rim z ~13.5; scutes (a vertebral row, costals, a marginal ring), dark seams,
//   light moss patches, a moss mat along the top, ten seedlings.
// - plastron: brown band x -4..20, z 9..14.
// - head: x -18.1..-3.2, z 9.7..23.6 (centre -10.7, 16.6), face turned a little towards the viewer; dark blotches.
//   eyes: near (-7.55, 16.8) r 2.75, far (-17, 16.4) at the head's edge; lids over the top half, brown iris under the
//   lid line. nostrils (-15, 14.5), (-13, 14); mouth line z 12.6 from -16.6 to -6.6, a notch down to 11.3 at -14.1.
// - cheek leaves: near cluster x -3.2..2.9, z 13.4..20.8; far one x -20..-17, z 13.8..22.3.
// - legs: near front to a muddy foot at (10, 4), far front to (-15.5, 4.5), near back (19, 6) with claws, far back
//   mostly hidden.
// - back: the dome of scutes and moss with seedlings, the four muddy feet.
include <lib.scad>

shellC = [0.3, 0.43, 0.25];
shellDk = [0.2, 0.29, 0.22];
seamC = [0.09, 0.12, 0.07];
moss = [0.52, 0.61, 0.32];
mossHi = [0.7, 0.81, 0.44];
skin = [0.46, 0.59, 0.28];
skinDk = [0.33, 0.44, 0.24];
skinHi = [0.55, 0.66, 0.34];
plastron = [0.52, 0.45, 0.3];
mud = [0.45, 0.36, 0.25];
mudDk = [0.33, 0.26, 0.17];
leafC = [0.45, 0.6, 0.27];
ink = [0.06, 0.07, 0.04];
cream = [0.92, 0.88, 0.72];
irisC = [0.45, 0.33, 0.2];
pupilC = [0.1, 0.08, 0.06];
under = [0.18, 0.22, 0.15];   // the shell's dark underside

GROUND = 2.2;
SC = [0, 6, 13];        // shell centre (its rim plane)
SR = [19.5, 19.5, 23];
HC = [-1.1, -19, 16.6]; // head centre
HY = 8;                 // the head turns a little towards the viewer
HR = [8.2, 6.8, 7];

function nrm(v) = v / norm(v);
function frameM(n, p) = let(x = norm(cross([0, 0, 1], n)) < 0.01 ? [1, 0, 0] : nrm(cross([0, 0, 1], n)), y = cross(n, x))
  [[x[0], y[0], n[0], p[0]], [x[1], y[1], n[1], p[1]], [x[2], y[2], n[2], p[2]], [0, 0, 0, 1]];
// The shell's surface over (x, y), and its normal there.
function shellZ(x, y, g = 0) = SC[2] + (SR[2] + g) * sqrt(max(0, 1 - pow(x / (SR[0] + g), 2) - pow((y - SC[1]) / (SR[1] + g), 2)));
function shellP(x, y, g = 0) = [x, y, shellZ(x, y, g)];
function shellN(x, y) = let(p = shellP(x, y)) nrm([p[0] / (SR[0] * SR[0]), (p[1] - SC[1]) / (SR[1] * SR[1]), (p[2] - SC[2]) / (SR[2] * SR[2])]);

// The shell's rim (y, z): level at the back and sides, rising at the front so the shell's front edge arches over the
// head the way the art tucks the head under it.
RIM = [[40, 13], [-1, 13], [-6, 15.6], [-10, 19.6], [-13, 21.4], [-40, 21.4]];
// The slice of space from `lo` to `hi` above the rim.
module overRim(lo, hi) {
  rotate([90, 0, 90]) linear_extrude(height = 80, center = true)
    polygon(concat([for (p = RIM) [p[0], p[1] + lo]], [for (i = [len(RIM) - 1 : -1 : 0]) [RIM[i][0], RIM[i][1] + hi]]));
}
module shellS(g = 0, fn = 36) {
  intersection() {
    translate(SC) scale(SR + [g, g, g]) sphere(1, $fn = fn);
    color(under) overRim(-0.01, 40);
  }
}
// A seam: where a plane cuts the shell skin, kept inside a box.
module seam(rot, off, box0, box1) {
  color(seamC) intersection() {
    shellS(0.25);
    rotate(rot) translate([0, 0, off]) cube([90, 90, 0.5], center = true);
    translate(box0) cube(box1 - box0);
  }
}
module headShape(g = 0) { translate(HC) rotate([0, 0, HY]) scale(HR + [g, g, g]) sphere(1, $fn = 28); }
// Paint a 2D shape (FRONT sheet x, z) on the near half of the head (the art's face, straight off the sheet).
HD = -HC[0] * sin(30) + HC[1] * cos(30);   // the head centre's depth along the view
module spaint(c, g = 0.15) {
  color(c) intersection() {
    headShape(g);
    rotate([0, 0, 30]) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) children();
    rotate([0, 0, 30]) translate([-60, HD - 120, -60]) cube([120, 120, 120]);
  }
}
// Paint on the shell skin round a point (a flush moss patch).
module shellPatch(c, p, r, g) { color(c) intersection() { shellS(g, 30); translate(p) scale(r) sphere(1, $fn = 10); } }
module stroke(pts, w = 0.5) {
  for (i = [0 : len(pts) - 2]) hull() { translate(pts[i]) circle(w / 2, $fn = 8); translate(pts[i + 1]) circle(w / 2, $fn = 8); }
}
// A cupped leaf with pointed ends, base at the origin, pointing +X, cupped towards +Z.
module leaf(len, wid, t, c, fn = 18) {
  R = (len * len + wid * wid) / (2 * wid);
  color(c) translate([len, 0, 0]) intersection() {
    difference() {
      scale([len, wid * 1.3, wid * 0.7]) sphere(1, $fn = fn);
      translate([0, 0, t]) scale([len * 1.1, wid * 1.45, wid * 0.7]) sphere(1, $fn = fn);
    }
    intersection() {
      translate([0, wid - R, -10]) cylinder(r = R, h = 20, $fn = 2 * fn);
      translate([0, R - wid, -10]) cylinder(r = R, h = 20, $fn = 2 * fn);
    }
  }
}
// A seedling: a stem and two leaves.
module seedling(x, y, yaw, h = 1.9) {
  p = shellP(x, y, 0.6);
  limb(p + [0, 0, -0.8], p + [0, 0, h], 0.38, 0.3, leafC);
  for (k = [0, 1]) translate(p + [0, 0, h]) rotate([0, 0, yaw + 180 * k]) rotate([0, -30, 0]) leaf(1.9, 1.0, 0.45, k ? moss : leafC, 8);
}
// A leg: shoulder S, knee K, foot F (the pad's centre); muddy pad, a few claws, mud on the shin.
module leg(S, K, F, out) {
  // the upper leg (polish pass): thick and stumpy, swelling to the elbow like the art's elephant legs, with dark
  // scale plates and mud spots on its outside, not a smooth tube
  color(skin) hull() { translate(S) sphere(4.8); translate(K + [0, 0, 0.5]) scale([5.8, 5.6, 5.8]) sphere(1, $fn = 18); }
  for (q = [[0.55, [out, -0.4, 0.5]], [0.85, [out, 0.3, 0.3]], [0.8, [0.3 * out, -1, 0.5]], [0.95, [out, -0.9, -0.1]],
    [0.6, [0.4 * out, -0.6, 1]], [1.0, [0.5 * out, 0.2, 1]]]) let(d = nrm(q[1]), a = S + (K + [0, 0, 0.5] - S) * q[0],
    r = 4.8 + 1.0 * q[0]) multmatrix(frameM(d, a + d * (r - 0.2))) color(skinDk) scale([2.0, 1.7, 0.55]) sphere(1, $fn = 8);
  for (q = [[0.7, [out, -0.2, 0.9]], [0.9, [0.6 * out, -1, 0.2]]]) let(d = nrm(q[1]), a = S + (K - S) * q[0])
    multmatrix(frameM(d, a + d * 5.3)) color(mudDk) scale([1.0, 0.8, 0.4]) sphere(1, $fn = 8);
  // the lower leg flares into a broad flat flipper, the way the art draws it
  color(skin) hull() { translate(K) sphere(5.2); translate(F + [0, 0, 1.6]) scale([5.4, 5.6, 2.8]) sphere(1, $fn = 16); }
  // mud caked over the lower half of the flipper
  color(mud) hull() { translate(K + (F - K) * 0.45) sphere(5.4); translate(F + [0, 0, 1.6]) scale([5.7, 5.9, 3.1]) sphere(1, $fn = 16); }
  // green showing through the mud on top of the paddle
  for (d = [[0.62, 0.8], [0.85, -1.2]]) color(skin) translate(K + (F - K) * d[0] + [d[1] * out, 0, 3.6 - 1.6 * d[0]])
    scale([1.6, 1.3, 0.8]) sphere(1, $fn = 10);
  for (d = [[0.35, -2.2, 1.6], [0.6, 1.8, 0.9], [0.75, -0.6, -1.4]]) color(mudDk)
    translate(K + (F - K) * d[0] + [d[1] * out * 0.3, -3.6 + abs(d[1]) * 0.3, 1.2 + d[2] * 0.4]) scale([1.0, 0.7, 0.8]) sphere(1, $fn = 8);
  color(mud) translate(F) scale([4.4, 4.5, 1.8]) sphere(1, $fn = 20);
  color(mud) hull() { translate(F + [0, 0, 0.6]) scale([3.9, 4, 1.4]) sphere(1, $fn = 14); translate(K) scale([2.6, 2.6, 2]) sphere(1, $fn = 10); }
  color(mudDk) translate(F + [0.4 * out, -0.6, -0.4]) scale([4.1, 4.2, 1.4]) sphere(1, $fn = 16);
  for (k = [-1, 0, 1]) color(cream) translate(F + [out * 0.6 + k * 1.4, -4.2, -0.8]) scale([0.6, 0.8, 0.55]) sphere(1, $fn = 8);
  color(mud) translate((K + F) / 2 + [out * 1.8, -1.4, 0.4]) scale([1.4, 1.1, 0.9]) sphere(1, $fn = 10);
}

translate([0, 0, -GROUND]) {
  // ---- Shell: the dome, the flared marginal ring, the plastron under it.
  color(shellC) shellS();
  // the flared marginal ring along the rim
  color(shellDk) intersection() { translate(SC) scale(SR + [1.7, 1.7, 0.5]) sphere(1, $fn = 40); overRim(0, 3.6); }
  ell([17, 19, 2.6], [0, 4, 11.6], plastron);
  // Seams: the costal / marginal ring, the vertebral row's sides, the cross seams, the marginal spokes.
  color(seamC) intersection() { shellS(0.25); overRim(6.3, 6.8); }
  color(seamC) intersection() { translate(SC) scale(SR + [1.95, 1.95, 0.75]) sphere(1, $fn = 40); overRim(3.5, 3.9); }
  for (x = [-6.5, 6.5]) color(seamC) intersection() { seam([0, 90, 0], -x, [-30, -30, 0], [30, 30, 40]); overRim(6.5, 40); }
  for (y = [-9, -1, 7, 15]) color(seamC) intersection() { seam([90, 0, 0], -y, [-30, -30, 0], [30, 30, 40]); overRim(6.5, 40); }
  for (a = [15 : 30 : 359]) color(seamC) intersection() {
    shellS(0.25);
    translate(SC) rotate([0, 0, a]) translate([0, -0.25, 0]) cube([40, 0.5, 30]);
    overRim(0, 6.5);
  }
  // Moss (polish pass): raised, lumpy cushions on the scutes and a lumpy mat along the top, not flat painted discs.
  // Each cushion is a cluster of soft lumps in the shell's tangent frame with a light lump on top.
  for (x = [-12.5, 0, 12.5]) for (y = [-12.5, -5, 3, 11, 19.5]) {
    p = shellP(x, y);
    if (p[2] > 17.5) multmatrix(frameM(shellN(x, y), p + shellN(x, y) * 0.1)) {
      k = (x == 0 ? 1.15 : 1) * (p[2] > 25 ? 1.1 : 1.0);
      for (l = [[0, 0.3, 1], [1.8 * k, -0.9, 0.7], [-1.7 * k, -0.8, 0.68]])
        color(moss) translate([l[0], l[1], 0]) scale([2.9 * l[2] * k, 2.5 * l[2] * k, 1.2 * l[2]]) sphere(1, $fn = 10);
      color(mossHi) translate([0.4, 0.9, 0.8]) scale([1.7 * k, 1.3 * k, 0.55]) sphere(1, $fn = 10);
    }
  }
  // the moss blanket over the top: three lumpy rows along the spine
  for (y = [-11 : 4.5 : 24]) for (xr = [-5, 0, 5]) let(x = xr + sin(y * 40 + xr * 30) * 1.5, n = shellN(x, y))
    multmatrix(frameM(n, shellP(x, y) + n * 0.3)) {
      color(moss) scale([3.3, 2.7, 1.35]) sphere(1, $fn = 10);
      if (xr == 0 || (y + xr) % 9 == 0) color(mossHi) translate([-0.5, -0.4, 0.85]) scale([1.6, 1.3, 0.6]) sphere(1, $fn = 8);
    }
  // Seedlings.
  for (s = [[-2, -10, 10], [3, -2, 70], [-4, 8, 20], [5, 14, 100], [0, 22, 40], [-12, -3, 80], [12, 4, 30],
    [-13, 12, 60], [14, -6, 0], [11, 18, 120]]) seedling(s[0], s[1], s[2]);

  // ---- Head and neck.
  limb([-0.5, -8, 12], [-1, -16, 15.5], 4.8, 5.4, skin);
  color(skin) headShape();
  // Dark blotches on the head (sheet coordinates).
  spaint(skinDk) for (b = [[-16.4, 21, 1.1, 0.9], [-13.2, 20.2, 1.6, 1.1], [-9.6, 22.5, 1.9, 0.7], [-6.1, 21.4, 1.2, 0.8],
    [-14.3, 18.3, 0.9, 0.7], [-4.8, 13.8, 0.7, 0.9], [-10.4, 10.9, 1.8, 0.5]]) translate([b[0], b[1]]) scale([b[2], b[3]]) circle(1, $fn = 14);
  // Nose bump, nostrils, the mouth line with its beak notch.
  spaint(skinHi, 0.2) translate([-13.9, 15.1]) scale([1.3, 0.6]) circle(1, $fn = 14);
  spaint(ink, 0.3) for (n = [[-15, 14.4], [-13.1, 14.0]]) translate(n) circle(0.38, $fn = 10);
  spaint(ink, 0.3) stroke([[-16.8, 12.8], [-15.2, 12.0], [-14.2, 11.3], [-12.6, 11.3], [-11.6, 12.5], [-6.4, 12.5]], 0.5);
  // Sleepy eyes: an ink ring, the lid (skin) over the top half, cream below, a brown iris under a thick lid line.
  for (e = [[-7.55, 16.8, 2.75, 2.75, -7.8, 1.35], [-17.0, 16.6, 1.9, 2.3, -16.8, 0.95]]) {
    spaint(ink, 0.12) translate([e[0], e[1]]) scale([e[2], e[3]]) circle(1, $fn = 24);
    spaint(skin, 0.2) intersection() { translate([e[0], e[1]]) scale([e[2] - 0.45, e[3] - 0.45]) circle(1, $fn = 24);
      translate([e[0] - 5, e[1] - 0.2]) square(10); }
    spaint(cream, 0.2) intersection() { translate([e[0], e[1]]) scale([e[2] - 0.45, e[3] - 0.45]) circle(1, $fn = 24);
      translate([e[0] - 5, e[1] - 10.2]) square(10); }
    spaint(irisC, 0.26) intersection() { translate([e[4], e[1] - 1.15]) scale([e[5], e[5] * 0.8]) circle(1, $fn = 18);
      translate([e[0] - 5, e[1] - 10.2]) square(10); }
    spaint(pupilC, 0.32) translate([e[4], e[1] - 0.6]) scale([e[5] * 0.5, e[5] * 0.4]) circle(1, $fn = 12);
    spaint(ink, 0.38) translate([e[0] - e[2] + 0.3, e[1] - 0.5]) square([2 * e[2] - 0.6, 0.6]);
  }
  // Cheek leaves (in the picture plane at the head's depth): the near pair to the right, the far pair to the left.
  pp(HD - 1) {
    translate([-4.2, 0, 18.2]) rotate([0, -25, 0]) rotate([0, 0, -15]) rotate([90, 0, 0]) leaf(3.2, 1.55, 0.6, leafC);
    translate([-4.2, 0, 15.6]) rotate([0, 28, 0]) rotate([0, 0, -15]) rotate([90, 0, 0]) leaf(2.7, 1.35, 0.6, moss);
  }
  pp(HD + 1.5) {
    translate([-16.8, 0, 19.2]) mirror([1, 0, 0]) rotate([0, -35, 0]) rotate([0, 0, 15]) rotate([90, 0, 0]) leaf(2.8, 1.5, 0.6, leafC);
    translate([-16.8, 0, 15.6]) mirror([1, 0, 0]) rotate([0, 25, 0]) rotate([0, 0, 15]) rotate([90, 0, 0]) leaf(2.1, 1.3, 0.6, moss);
  }

  // ---- Legs (sprawling), and a little tail.
  leg([6, -9, 11], [12, -12.5, 8], [17, -15, 3.8], 1, $fn = 18);        // near front
  leg([-6, -9, 11], [-11.5, -11.5, 8], [-14.5, -13, 4], -1, $fn = 18);  // far front
  leg([12, 9, 11], [15.5, 10.5, 8], [17.5, 11, 4], 1, $fn = 18);        // near back
  leg([-12, 9, 11], [-15, 10.5, 8], [-16, 11.5, 4], -1, $fn = 18);      // far back
  limb([0, 23, 11], [0, 27, 9], 1.5, 0.4, skin);
}
