// Mufflo: a round lamb that is almost all fleece.
// Checklist (front sheet, 40 units tall):
// - body: a big cream fleece ball, sheet x -19..18, z 3..31, soft lumpy outline (one seamless rippled surface, no
//   round pillows), wavy strand creases over it; legs: four
//   short pink stubs, sheet x -11, -2.5, 3, 9, z 0..5.
// - head: up front at the upper left, sheet x -20..4, z 21..40, TURNED to the viewer's left: a lumpy wool cap
//   (z 33..40) with a scalloped brim (locks dipping to z 31.5 at x -13 and z 31 at x -5) over a big round pink face
//   (x -17.6..-4.6, z 21.4..32.8), the hood falling down its right side; ONE big black eye at (-8.1, 29), wider than
//   tall (3.4 x 3), a white shine top left; a soft salmon nose blush at the face's left edge (-16, 27.8), no
//   nostrils; a small smile under it (-16.5..-13.3, 24.6..25.3). The far eye is hidden by the turn.
// - ears: white with a grey inside, sticking out sideways and drooping back: the near one behind the face
//   (x -2..4.5, z 26..30), the far one at the face's left (x -20.5..-17, z 28..32).
// - tail: an upright curled wool tuft on the back, top right (x 17..20.5, z 23..32); back view: tail at the left with
//   a brown shadow inside its curl.
include <lib.scad>

wool = [0.99, 0.95, 0.85];
woolHi = [1, 0.97, 0.9];
face = [0.98, 0.86, 0.79];
faceRim = [0.9, 0.72, 0.66];
nose = [0.95, 0.66, 0.6];
ink = [0.08, 0.06, 0.05];
ear = [0.95, 0.95, 0.93];
earIn = [0.72, 0.7, 0.66];
leg = [0.9, 0.72, 0.65];
hoof = [0.95, 0.82, 0.76];
curl = [0.55, 0.42, 0.34];
strandC = [0.93, 0.85, 0.7];

// Fleece body: ONE seamless lumpy surface (a polyhedron), so the wool reads as soft fleece and not as round tiles: the
// body ellipsoid and the chest fleece under the head blended into one radius per direction, then rippled into soft
// rolls whose creases wave round the body like the art's strand lines, and a scalloped hem low down.
BC = [0, 2, 16];
BR = [17, 20, 13.3];
C2 = [-3, -9, 15];
R2 = [13.5, 10, 11.5];
function dir(az, el) = [cos(el) * cos(az), cos(el) * sin(az), sin(el)];
function ediv(v, r) = [v[0] / r[0], v[1] / r[1], v[2] / r[2]];
function tBody(u) = 1 / norm(ediv(u, BR));
function tChest(u) = let(du = ediv(u, R2), dd = ediv(BC - C2, R2), A = du * du, B = 2 * (dd * du), C = dd * dd - 1,
  disc = B * B - 4 * A * C) disc < 0 ? 0 : max(0, (-B + sqrt(disc)) / (2 * A));
function tBlend(u) = pow(pow(tBody(u), 6) + pow(tChest(u), 6), 1 / 6);
// soft fleece rolls: tiers round the body whose creases wave up and down (the art's drooping strand lines), and a
// scalloped hem low down
function lump(az, el) = let(hem = el < 0 ? -sin(el) : 0)
  1 + 0.05 * abs(sin(4 * el + 14 * sin(4 * az + 20) + 9 * sin(9 * az))) + 0.035 * hem * sin(13 * az + 10) - 0.03;
// the ripple fades out at the poles, so the top and bottom close smoothly with no pinch
function fade(el) = min(1, 2.5 * cos(el));
function fleeceP(az, el, flat = false) = let(u = dir(az, el)) BC + u * (tBlend(u) * (1 + ((flat ? 1 + L0 : lump(az, el)) - 1) * fade(el)));
// the creases (ripple under L0) are a warmer cream: the art's strand lines
L0 = -0.021;
NA = 72;
NE = 36;
function elAt(i) = -86 + i * 172 / (NE - 1);
module fleece(flat = false) {
  pts = concat([for (i = [0 : NE - 1], j = [0 : NA - 1]) fleeceP(j * 360 / NA, elAt(i), flat)],
               [fleeceP(0, -90, flat), fleeceP(0, 90, flat)]);
  bot = NE * NA;
  faces = concat(
    [for (i = [0 : NE - 2], j = [0 : NA - 1]) [i * NA + j, (i + 1) * NA + j, (i + 1) * NA + (j + 1) % NA, i * NA + (j + 1) % NA]],
    [for (j = [0 : NA - 1]) [j, (j + 1) % NA, bot]],
    [for (j = [0 : NA - 1]) [(NE - 1) * NA + j, bot + 1, (NE - 1) * NA + (j + 1) % NA]]);
  polyhedron(pts, faces);
}
color(wool) difference() { fleece(); fleece(true); }
color(strandC) intersection() { fleece(); fleece(true); }
// Legs: short pink stubs.
mirror_x() for (y = [-9, 9]) {
  limb([7, y, 7], [7, y, 1.5], 2.6, 2.4, leg);
  ell([2.4, 2.5, 1.4], [7, y, 1.4], hoof);
}

// Head: built in its own frame (facing -Y), turned well to the creature's right so it shows the viewer its near
// side, the way the art draws it: the pink disc is the side of the face, the nose at its front edge, one eye.
HC = [-1.5, -13, 27.5];
HT = -40;
HS = 1.2;
EYE = [5.75, -2.5, 1.25];
// brim locks [angle round the head from the front, z]; crown lobes [x, y, z]
LOCKS = [[-84, 4.6], [-52, 5.0], [-22, 4.8], [6, 5.4], [34, 4.85], [62, 5.5], [90, 4.3]];
CROWN = [[0, -5.2, 8.2], [0, -0.8, 9.0], [0, 3.6, 8.2], [0, 6.8, 6.0]];
module ear() {
  petal([4.6, 1.5, 0.8], [0, 0, 0], [90, 0, 0], ear);
  petal([3.8, 1.0, 0.55], [0.4, -0.35, -1.0], [90, 0, 0], earIn);
}
translate(HC) rotate([0, 0, HT]) scale(HS) {
  // the pink face: a big round disc under the hood
  ell([6, 7.2, 5.4], [0, -3, 0], face);
  // the wool hood: a cap over the top, the neck fleece behind it, soft locks along the brim over the face (the art's
  // scalloped fringe) and soft lobes along the crown
  ell([6.6, 8.2, 4.8], [0, 0, 5.4], wool);
  ell([6.4, 6, 7], [0, 5.6, -2.4], wool);
  ell([7.2, 5.6, 7.4], [0, 3.8, 0.8], wool);                // the hood falling down the sides of the face
  for (l = LOCKS) color(wool) translate([6 * sin(l[0]), -7.5 * cos(l[0]), l[1]]) rotate([0, 0, l[0]]) scale([2.4, 0.8, 1.6]) sphere(1, $fn = 16);
  for (l = CROWN) color(wool) translate(l) scale([3.8, 3.4, 1.7]) sphere(1, $fn = 16);
  // the nose: a soft salmon blush at the front of the face (the art draws no nostrils), a small smile under it
  color([nose[0], nose[1], nose[2], NOGLOW]) intersection() {
    ell([6.25, 7.45, 5.65], [0, -3, 0]);
    translate([0.9, -10, 0.7]) scale([1.3, 1.6, 1.05]) sphere(1, $fn = 14);
  }
  color(ink) hull() { translate([0.9, -9.9, -2.9]) sphere(0.3, $fn = 8); translate([3.2, -9, -2.9]) sphere(0.3, $fn = 8); }
  color(ink) hull() { translate([3.2, -9, -2.9]) sphere(0.3, $fn = 8); translate([4.1, -8.3, -2.2]) sphere(0.3, $fn = 8); }
  // big black eyes with a white shine, on the sides of the head (the far one is hidden)
  // (the art's eye is wider than tall: eye() turned a quarter about its own view axis)
  mirror_x() translate(EYE) rotate([0, 0, 70]) rotate([0, 90, 0]) eye([0, 0, 0], 1.3, iris = ink, sclera = ink, pupil = ink, flat = 0.55, shine = false);
  mirror_x() {
    color("white") translate([6.6, -3.2, 1.68]) sphere(0.38, $fn = 10);
    color(earIn) translate([6.75, -2.0, 0.8]) sphere(0.22, $fn = 8);
  }
  // ears, white with the grey inside showing underneath: the near one lops out sideways and down, the far one forward
  translate([9.4, 4.0, 0.5]) rotate([0, 12, 16]) ear();
  translate([-7.6, -7, 2.0]) rotate([0, 22, -140]) ear();
}

// Upright curled tail tuft on the back, a brown shadow in its curl.
TAIL = [[8, 16, 20], [9, 19, 23.6], [9, 18.8, 27], [9, 16.8, 28.2]];
chain(TAIL, [2.8, 3.1, 2.8, 2.3], wool);
color(curl) translate([9, 17.8, 25.4]) scale([1.4, 1, 1.4]) sphere(1, $fn = 12);
