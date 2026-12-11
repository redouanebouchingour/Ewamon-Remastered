// Rimeidol: a pale periwinkle frost ghost made of drifting wisps. A bone-white skull mask set in a horned hood that
// flows back into long, wide, wavy ribbons of frost (flat bands that taper to a point, layered, periwinkle to white),
// a soft cloak body that frays into wisps and specks behind it, two clawed hands, no legs.
// ground: -1.5
//
// Game stance (2026-12-09): the art draws it side-on, drifting to the viewer's left with the mask turned 22 deg to
// the camera and the frost streaming off to the right. The model faces -Y with the mask looking straight ahead, both
// hands held a little out and forward, and the streamers trailing behind along +Y: the drawing's horizontal is the
// streamers' depth (S() below), each band a vertical ribbon fanned out to its side and mirrored about x = 0.
//
// Checklist (front sheet, x = sheet x, z up; 40 units tall):
// - skull mask x -15..-3.8, z 15..26.6: round cranium, narrower jaw, a crack on the top right
// - eyes: two big dark violet almond sockets z 18.8..23, the top edge sloping down to the nose (a cold glare), a small
//   pale-blue upright glint on the inner side; a dark slash nose; tooth gaps on the jaw's lower edge
// - hood round the skull, top z 33, a dark shadow ring between hood and skull; two hood horns, tips at z 35.5
// - streamer A from the hood top up to z 38 and away back, a wave peak at z 39.5; a paler band layered under it
// - streamer B from the hood back along z 28..31, curling down to a tip at z 17
// - the hood's drape flowing down and back behind the head (z 14..29): wide wavy bands
// - two clawed hands (five claws hanging down), the sleeves draped
// - the back dissolves: pale strands fraying into specks, z 5..20
// - bottom: a dangling tip at the front of the hem
// - back: hood with the two horns, strands flowing from the crown down the back
include <lib.scad>

robe = [0.61, 0.64, 0.90, NOGLOW];
robeLt = [0.71, 0.76, 0.95, NOGLOW];
robeHi = [0.83, 0.86, 0.98, NOGLOW];
wispW = [0.88, 0.92, 1.00, NOGLOW];
shadow = [0.26, 0.26, 0.51, NOGLOW];
skull = [0.93, 0.91, 0.87, NOGLOW];
skullSh = [0.78, 0.74, 0.77, NOGLOW];
socket = [0.16, 0.11, 0.26];
glint = [0.72, 0.84, 1.00, NOGLOW];
frost = [0.92, 0.96, 0.98, NOGLOW];

// A streamer point read off the side-on sheet (sheet x s, height z) at lateral offset x: the sheet's horizontal
// runs back along +Y from the mask.
function S(s, z, x) = [x, -11 + (s + 8.4) * 0.85, z];
// A streamer row [[s, z], ...] fanning out from x0 at its root to x1 at its tip.
function SP(sz, x0, x1) = [for (i = [0 : len(sz) - 1]) S(sz[i][0], sz[i][1], x0 + (x1 - x0) * i / (len(sz) - 1))];

// ---- Ribbons: a smooth Catmull-Rom curve through control points P, swept by thin flat ellipses (width Wv[i] at
// each control point, tapering to a point at the last), hulled in short steps. The band's face looks along N (+X for
// the streamers, so they are broad seen from the side and a slab a unit or so wide from the front and top; -Y for the
// dangling tip). rigs/rimeidol.mjs repeats this maths.
SIDE = [1, 0, 0];
FRONT = [0, -1, 0];
TILT = [0.75, 0, 0.66];   // the side bands' faces turned out and up, so they shingle over the mass from every side
RK = 3;   // hull steps per control segment
function _cr(P, s) = let(n = len(P), i = min(floor(s), n - 2), t = s - i,
  p0 = P[max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[min(i + 2, n - 1)])
  0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
function _lin(V, s) = let(n = len(V), i = min(floor(s), n - 2), t = s - i) V[i] * (1 - t) + V[i + 1] * t;
function _unit(v) = v / norm(v);
module _rstep(P, Wv, N, th, s) {
  n = len(P);
  p = _cr(P, s);
  T = _unit(_cr(P, min(s + 0.05, n - 1)) - _cr(P, max(s - 0.05, 0)));
  wd = _unit(cross(N, T));
  nn = cross(T, wd);
  w = _lin(Wv, s);
  t = max(0.16, th * min(1, w / 1.4));
  multmatrix([[T[0] * 0.35, wd[0] * w, nn[0] * t, p[0]], [T[1] * 0.35, wd[1] * w, nn[1] * t, p[1]],
              [T[2] * 0.35, wd[2] * w, nn[2] * t, p[2]], [0, 0, 0, 1]]) sphere(1, $fn = 8);
}
module ribbon(P, Wv, N, th, c) {
  m = (len(P) - 1) * RK;
  color(c) for (j = [0 : m - 1]) hull() { _rstep(P, Wv, N, th, j / RK); _rstep(P, Wv, N, th, (j + 1) / RK); }
}

// ---- Head: the skull mask in its hood, looking straight ahead.
H = [0, -11, 21];
module headLocal() {
  // Hood: a big rounded cowl whose front opening is a soft rim round the mask; a dark shadow ring inside it.
  color(robe) hull() {
    translate([0, 4.4, 2.8]) scale([8.6, 7.4, 8]) sphere(1, $fn = 32);
    for (a = [0 : 30 : 359]) translate([6.7 * sin(a), -2.8, 0.8 + 6.9 * cos(a)]) sphere(1.4, $fn = 12);
  }
  ell([6.3, 1.4, 6.5], [0, -3.2, 0.6], shadow);
  // Hood horns.
  mirror_x() spike([3.9, 2.2, 9.4], [1.1, -0.2, 5.6], 2.1, 0.25, robeLt);
  // Skull mask: cranium and jaw.
  blob([[[5.9, 3.4, 5.1], [0, -3.4, 1.1]], [[4.2, 2.8, 2.6], [0, -3.6, -3.1]]], skull);
  // Eye sockets: dark almonds, the top edge sloping down to the nose, a pale glint on the inner side.
  mirror_x() {
    color(socket) intersection() {
      translate([3.2, -5.2, 0]) rotate([0, 0, 24]) scale([2.7, 1.3, 2.3]) sphere(1, $fn = 20);
      translate([3.2, -5.2, 2.1]) rotate([0, -28, 0]) translate([-10, -10, -20]) cube(20);
    }
    translate([2.5, -6.25, -0.3]) rotate([0, 0, 20]) ell([0.34, 0.3, 0.75], [0, 0, 0], glint);
  }
  // Nose slash and the tooth gaps.
  color(socket) translate([0, -6.45, -3.3]) scale([0.45, 0.4, 0.85]) sphere(1, $fn = 10);
  for (x = [-1.4, 0, 1.4]) color(socket) translate([x, -5.6, -4.7]) cube([0.28, 1.2, 0.9], center = true);
  // Crack on the cranium.
  color(skullSh) translate([1.6, -6.15, 4.1]) rotate([0, -35, 0]) cube([0.28, 0.6, 1.8], center = true);
}
translate(H) headLocal();

// ---- Body: a soft cloak mass under the hood (the strands below carry it back and down).
blob([
  [[6, 5.4, 5.2], [0, -7.5, 15.5]],      // chest under the hood
  [[6.6, 6, 4.4], [0, -4, 10.5]],        // middle
  [[4.6, 4.8, 2.6], [0, -2, 5.8]],       // hem
], robe);

SL = [[7.4, -8.6, 13.4], [8.6, -9.4, 10.6], [9.2, -9.8, 8.2]];
WSL = [1.8, 1.6, 0.3];
// ---- Arms: draped sleeves held a little out and forward, clawed hands with five claws hanging down.
mirror_x() {
  limb([5.4, -8, 15], [11, -10.2, 12], 2.1, 2.5, robe);
  // the sleeve's drape hanging under the forearm
  ribbon(SL, WSL, SIDE, 0.6, robeLt);
  ell([2.2, 1.9, 1.7], [12.1, -10.9, 11.1], robeLt);
  for (k = [0 : 4]) let(x = 10.1 + 1.1 * k)
    chain([[x, -11.2, 10.3], [x + 0.25 * (k - 2), -11.7, 8.2], [x + 0.35 * (k - 2), -11.9, 6.5]], [0.6, 0.42, 0.14], frost);
}

// ---- Streamers off the hood, flowing back (rows of [sheet x, z]; rigs/rimeidol.mjs copies them). A and the drape
// band D1 run down the middle; every other band is a mirrored pair fanned out to its side (polish 2026-12-10:
// fanned wider, so from the front the layers stand out past the hood on both sides).
RA = SP([[-4, 31.5], [-1.5, 35.8], [2.5, 37.4], [6.5, 36.3], [10.5, 37], [13.5, 38.6], [16.8, 36.6], [19.8, 34]], 0, 0);
WA = [1.8, 2.3, 2.5, 2.6, 2.4, 2.1, 1.7, 0.3];
RC = SP([[-2.5, 33], [2, 34.6], [6.5, 34], [10.5, 34.8], [14.5, 33.4]], 3, 8);
WC = [1.5, 1.9, 1.9, 1.6, 0.3];
RB = SP([[-1.5, 28.8], [3, 29.4], [7, 29.7], [11, 30.1], [15, 29.5], [18.3, 27.2], [19.2, 23], [18.3, 18.6], [16.8, 16]], 5, 12.5);
WB = [2, 2.5, 2.6, 2.6, 2.4, 2.1, 1.8, 1.3, 0.3];
RD1 = SP([[-3.5, 26], [1.5, 25], [6.5, 23.4], [10.5, 23.2], [14.5, 21.4], [17, 20.2]], 0, 0);
WD1 = [3, 3.4, 3.4, 3, 2.2, 0.3];
RD2 = SP([[-2.5, 20.5], [3, 19.6], [8, 18], [12.5, 17], [16.6, 17.6]], 6.5, 14);
WD2 = [3, 3.4, 3.2, 2.4, 0.3];
RL1 = SP([[0, 13.8], [5, 12.6], [10, 11.8], [14.6, 10.8], [17.6, 12.8]], 6.5, 13);
WL1 = [3, 3.2, 2.8, 1.9, 0.3];
RL2 = SP([[-1.5, 8.6], [3, 7.4], [8, 6.6], [11.6, 5], [13.2, 2.6]], 4.6, 11);
WL2 = [2.8, 2.9, 2.5, 1.6, 0.3];
RM1 = SP([[-1, 23.4], [4, 22.2], [9, 21], [12.6, 19.8], [14.6, 17.4]], 4, 10);
WM1 = [2.6, 3, 2.8, 1.9, 0.3];
RM2 = SP([[0, 17], [5, 16], [10, 14.8], [13.4, 13.2], [15, 11.2]], 4.4, 11.5);
WM2 = [2.6, 3, 2.6, 1.6, 0.3];
RM3 = SP([[0.5, 11], [5, 9.8], [9.5, 8.8], [12.6, 7.6]], 3.2, 8.5);
WM3 = [2.4, 2.6, 2, 0.3];
// The dangling tips at the front of the hem: the middle one and a shorter pair either side.
RF = [[0, -5.2, 6.4], [0, -6.6, 3], [0, -7.2, 0.3]];
RG = [[3.4, -4.4, 7], [3.9, -5.6, 4.2], [4.3, -6, 2.2]];
WG = [2, 1.7, 0.3];
WF = [2.6, 2.2, 0.4];

// Polish 2026-12-10: the bands have body (half-thickness 1.3 to 2.6), so from the front and above they read as thick
// layered frost, not edge-on fins; under them a dense frost mass fills the space behind the hood (MASS below).
ribbon(RA, WA, SIDE, 2.6, robeLt);
ribbon(RD1, WD1, SIDE, 2.0, robeLt);
mirror_x() {
  ribbon(RC, WC, TILT, 1.6, wispW);
  ribbon(RB, WB, TILT, 1.3, robe);
  ribbon(RD2, WD2, TILT, 1.8, robeHi);
  ribbon(RL1, WL1, TILT, 1.8, robeHi);
  ribbon(RL2, WL2, TILT, 1.8, wispW);
  ribbon(RM1, WM1, TILT, 1.8, robe);
  ribbon(RM2, WM2, TILT, 1.8, robeLt);
  ribbon(RM3, WM3, TILT, 1.8, robe);
}
// ---- The frost mass: a soft dense body behind the hood that the bands drape over (rigs/rimeidol.mjs copies it).
MASS = [[[7.6, 5.2, 6.4], [0, -1, 21]], [[7.6, 6, 6.6], [0, 4, 17]], [[6.4, 5.4, 5.6], [0, 8.6, 12]],
        [[6.6, 5, 4.4], [0, 2.4, 8]]];
blob(MASS, robe);
ribbon(RF, WF, FRONT, 0.8, robeLt);
mirror_x() ribbon(RG, WG, FRONT, 0.7, robe);

// ---- Frost specks drifting off the frayed ends.
MOTES = [S(20, 28.5, 3), S(21.5, 31, 5.5), S(18.5, 13.5, 7), S(14, 7.5, 6.5), S(20.5, 21.5, 8.5), S(12, 3.2, 5)];
mirror_x() for (p = MOTES) color(frost) translate(p) rotate([45, 35, 0]) cube(0.8, center = true);
