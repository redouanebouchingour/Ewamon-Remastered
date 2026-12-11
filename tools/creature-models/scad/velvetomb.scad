// Velvetomb: a ghostly dark-violet shadow mass. A small white mask (cat-eye slant, a dark widow's peak with a mauve
// gem) set in a tall dark hood with one horn and a long peak curling at its tip, a white smoky crown, a white V
// collar, wavy smoke ribbons streaming back off the crown and shoulders with curled tips, a soft drifting cloak of
// layered drapes tapering into wispy points over big billowing clouds, a glowing pale orb before its chest, a sleeve reaching out
// with a grey clawed hand, a grey crescent claw on the near side and two small talon feet under the smoke.
//
// Checklist (front sheet, x = sheet x, z up; 40 units tall):
// - mask x -8..-3.2, z 28.3..33.1, a pointed chin at (-6.2, 28.2); the hood's dark V cuts down into the brow to
//   (-5.8, 31.4) with a mauve diamond at (-6.4, 33.2); eyes: two dark slanted almonds, far (-7.5, 30.6), near
//   (-5, 30.8), a small lilac pupil, the lids sloping down to the nose (a sly glare); a short mouth line at z 28.8
// - hood: a dark horn at (-7.5, 36.8), the hood peak rising up-right to a hook at (2.5, 39.6); a white smoky crown
//   x -8..2, z 33.5..38.5 that runs into the top stream; a dark cowl point out to (-10.6, 32.2)
// - collar: a white V under the mask (built symmetric about the head), arms from (-10, 30) and (0, 29) to a point at (-7.6, 22.5), dark inside
// - streams (all to the viewer's right, flowing back): A lilac-white along z 37..39 to a hook at (13, 37.6) with a
//   lilac spiral under it at (10, 35.3); B mid purple z 29..33 to a hook at (15.8, 33); C dark z 26..28 to a hook at
//   (17.6, 27) with a lilac spiral at (13.5, 26); D a lilac swirl at (8.5..12, 22..25)
// - body: a dark violet cloak mass x -14.5..13, z 4..27, folds, a ragged hem that frays into smoke puffs
//   (white / lilac / mauve) along z 3..11 and a big white cloud on the right x 6..15, z 4..16
// - far arm (creature -X): sleeve out to a lilac cuff at (-15..-12.5, 17.5..24), a dark grey claw fist at
//   (-18..-15.3, 19.3..24) with curled claws
// - near hand (+X): a grey crescent claw at (3.4..7.9, 15.6..18.4) over a dark hand
// - orb: glowing pale lilac at (-7.6, 19), r 1.8 core, r 2.5 halo
// - talons: far (-14..-11.3, 1.4..4.6), near (0..3.2, 0..3.7), three toes each
// - back: the dark cloak with a violet glow at its middle (the orb through it), the streams to the +X side, a white
//   S tendril with spiral curls down the +X flank, the hood horn and mask peeking at the top right
include <lib.scad>

ink = [0.08, 0.03, 0.14];
dark = [0.15, 0.06, 0.24];
robe = [0.28, 0.14, 0.34];
robeMid = [0.40, 0.28, 0.46];
mauve = [0.56, 0.45, 0.62, NOGLOW];
lilac = [0.80, 0.72, 0.83, NOGLOW];
pale = [0.91, 0.85, 0.94, NOGLOW];
white = [0.97, 0.95, 0.97, NOGLOW];
mask = [0.97, 0.95, 0.98, NOGLOW];
gem = [0.62, 0.48, 0.74, NOGLOW];
pupil = [0.80, 0.68, 0.92, NOGLOW];
claw = [0.40, 0.36, 0.44];
clawLt = [0.68, 0.63, 0.64, NOGLOW];
talon = [0.66, 0.58, 0.72, NOGLOW];
orbC = [0.88, 0.82, 1.00, GLOW];
orbCore = [1.00, 0.99, 1.00, GLOW];
backGlow = [0.46, 0.32, 0.72, GLOW];

// A scad point for a point read off the front sheet at depth y, with the camera's 10 deg tilt taken out.
function W(s, z, y) = let(x = (s - 0.5 * y) / 0.866) [x, y, z - 0.17 * (-0.5 * x + 0.866 * y)];

// ---- Ribbons (as in rimeidol.scad): a Catmull-Rom curve through P swept by thin flat ellipses, width Wv[i] at each
// control point, the band's face looking along N, hulled in short steps. rigs/velvetomb.mjs repeats this maths.
CAM = [0.5, -0.866, 0];
CAMB = [0.5, 0.866, 0];
RK = 3;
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
module ribbon(P, Wv, N, th, c, rk = RK) {
  m = (len(P) - 1) * rk;
  color(c) for (j = [0 : m - 1]) hull() { _rstep(P, Wv, N, th, j / rk); _rstep(P, Wv, N, th, (j + 1) / rk); }
}

// A low-poly ellipsoid for the small parts (lib ell() is 28 segments).
module e(r, p, c, fn = 14) color(c) translate(p) scale(r) sphere(1, $fn = fn);

// ---- Game stance (2026-12-09): the art draws it turned 20 deg to the camera with every stream swept off to the
// viewer's right, one sleeve reaching out and the big cloud on one side. The model stands centred on x = 0 facing -Y:
// the mask looks straight ahead, the streams trail back along +Y (the sheet's horizontal is their depth, S() below),
// the paired ones mirrored about x = 0, both sleeves held a little out and forward with claw fists, and the clouds,
// talons and flank wisps balanced on both sides.
// A stream point read off the sheet (sheet x s, height z) at lateral offset x: the sheet's horizontal runs back.
function S(s, z, x) = [x, -4 + (s + 4.8) * 0.8, z];
function SP(sz, x0, x1) = [for (i = [0 : len(sz) - 1]) S(sz[i][0], sz[i][1], x0 + (x1 - x0) * i / (len(sz) - 1))];
SIDE = [1, 0, 0];
FRONT = [0, -1, 0];

// ---- Head: the mask in its hood, looking straight ahead.
H = [0, -4, 30.8];
module headLocal() {
  // Hood: a rounded cowl, its front opening a soft rim round the mask.
  color(robe) hull() {
    translate([0, 1, 1.2]) scale([3.3, 3.6, 4.1]) sphere(1, $fn = 24);
    for (a = [0 : 30 : 359]) translate([2.9 * sin(a), -2.5, 0.5 + 3.3 * cos(a)]) sphere(0.9, $fn = 10);
  }
  // Hood horns, one each side (the art shows the far one; the near one hides behind the peak).
  mirror_x() spike([-2.2, -0.9, 3.8], [-1, 0, 3.6], 1.2, 0.15, robe);
  // Mask: a broad brow narrowing to a pointed chin.
  color(mask) hull() {
    translate([0, -3.2, 1.0]) scale([2.45, 1.25, 1.55]) sphere(1, $fn = 24);
    translate([0, -3.3, -0.7]) scale([1.6, 1.05, 1]) sphere(1, $fn = 16);
    translate([0, -3.4, -2.2]) sphere(0.45, $fn = 10);
  }
  // The hood's dark widow's peak down into the brow, a mauve diamond on it.
  color(robe) hull() {
    translate([-2.3, -3.85, 2.45]) scale([0.4, 0.3, 0.3]) sphere(1, $fn = 8);
    translate([2.3, -3.85, 2.45]) scale([0.4, 0.3, 0.3]) sphere(1, $fn = 8);
    translate([0, -4.45, 0.75]) scale([0.3, 0.3, 0.3]) sphere(1, $fn = 8);
  }
  color(gem) translate([0, -4.55, 1.85]) rotate([0, 45, 0]) scale([0.42, 0.25, 0.42]) cube(1, center = true);
  // Eyes: dark slanted almonds with a small lilac pupil, the lids sloping down to the nose.
  mirror_x() eye([1.22, -4.0, 0.1], 0.7, iris = ink, sclera = ink, pupil = pupil, yaw = 14, lid = 0.3,
                 lid_tilt = 24, lid_c = mask, squint = 0.1, slit = 0.9);
  // Short mouth line over the chin.
  color(ink) translate([0, -4.3, -1.35]) scale([0.55, 0.2, 0.09]) sphere(1, $fn = 8);
}
translate(H) headLocal();

// ---- Body: a soft cloak mass (the drapes and smoke below carry its edge).
BODY = [
  [[6, 5, 3.5], [0, 0, 24.5]],
  [[7.6, 6.4, 4], [0, 0.5, 16]],
  [[9, 7.4, 3], [0, 1.6, 9.5]],
];
blob(BODY, robe);
// The violet glow of the orb through the back of the cloak.
e([3.4, 1.2, 3.6], [0, 6.9, 19], backGlow, 16);
// Drapes: folds of smoke hanging from the waist, flaring out and turning outward from the front middle as they fall,
// each tapering to a ragged wispy point at its own length; the lower points drift back (+Y), so the mass trails
// behind the mask. Drape k mirrors drape 10 - k.
function rad(a) = [sin(a), -cos(a), 0];
DLO = [2.2, 2.8, 3, 6.6, 4.2, 1.6, 4.2, 6.6, 3, 2.8];
LEAN = [0, 2.6, 0];
function sg(k) = (k == 0 || k == 5) ? 0 : (k < 5 ? 1 : -1);
DRAPES = [for (k = [0 : 9]) let(a = k * 36, lo = DLO[k], g = sg(k))
  [[rad(a) * 5.6 + [0, 0, 22], rad(a + 6 * g) * 8.4 + LEAN * 0.3 + [0, 0, 15], rad(a + 12 * g) * 10.6 + LEAN * 0.6 + [0, 0, 9.5],
    rad(a + 18 * g) * 11.4 + LEAN * 0.85 + [0, 0, lo + 2.4], rad(a + 26 * g) * 12.6 + LEAN + [0, 0, lo]], rad(a + 8 * g), min(k, 10 - k)]];
for (D = DRAPES) ribbon(D[0], [3, 4, 3.2, 1.7, 0.15], D[1], 1.3, D[2] % 3 == 0 ? dark : (D[2] % 3 == 1 ? robe : robeMid), 2);
// The cloak's edges under the sleeves, sweeping down and out.
EDGE = [[7.5, -2, 22.6], [10.5, -2, 17.3], [12.8, -1.5, 12.3], [13.8, -1, 8.3]];
mirror_x() ribbon(EDGE, [2.4, 2.8, 2.4, 0.6], FRONT, 0.9, robe, 2);
// Dark cowl points off the shoulders.
COWL = [5.2, -3, 27.7];
mirror_x() spike(COWL, [1.6, 0.6, 4.4], 1.4, 0.15, robe);

// ---- White V collar under the mask (two lapels meeting in a point, dark between them).
COLLAR = [[5.5, -3.6, 29.4], [4, -6.9, 27.4], [0, -8.2, 23.6], [2.5, -6.6, 29.2]];
mirror_x() color(white) hull() for (p = COLLAR) translate(p) scale([0.8, 0.5, 0.8]) sphere(1, $fn = 10);

// ---- Sleeves (a mirrored pair, held a little out and forward): a smoky lilac cuff, a dark grey claw fist with three
// curled claws.
ARM = [[6, -1, 25], [11.6, -4.4, 21.4]];
FIST = [14, -5.6, 21];
mirror_x() {
  limb(ARM[0], ARM[1], 2.0, 2.6, robe);
  e([2.3, 2.3, 2.8], [12.3, -4.8, 21.2], lilac, 16);
  e([1.6, 1.5, 1.3], [12.4, -5.6, 19.2], pale);
  e([1.6, 1.5, 1.6], FIST, claw);
  for (dy = [-1.1, 0, 1.1])
    chain([FIST + [0.4, dy - 0.6, 1.3], FIST + [1.8, dy - 0.8, 1], FIST + [2.3, dy - 1, -0.4], FIST + [1.5, dy - 1, -1.4]],
          [0.6, 0.5, 0.32, 0.12], claw);
}

// ---- The orb before the chest: a pale lilac halo round a white core.
ORB = [0, -9.6, 20.1];
e([2.4, 2.4, 2.4], ORB, orbC, 22);
e([1.5, 1.5, 1.5], ORB + [0, -1.2, 0.1], orbCore, 16);

// ---- Talon feet under the smoke: a dark shank out of the cloak, three pale talons.
module foot(p) {
  limb(p + [0, 0.6, 5.6], p + [0, 0, 1.6], 1, 0.85, dark);
  for (t = [-35, 0, 35]) spike(p + [0, -0.3, 1.2], [1.6 * sin(t), -1.8 * cos(t), -1.4], 0.42, 0.05, talon);
}
mirror_x() foot([4.2, -4.4, 0]);

// ---- Smoke: soft billowing clouds in layers (polish 2026-12-10, they were a lumpy pile of balls): each cloud is a
// few smooth overlapping masses, one hull of rounded ellipsoids per layer: a wide lilac underside, the big white body
// over it with a gently rolling top, and a pale lobe rolling over its front. A matched pair low on the flanks and one
// under the front of the body (rigs/velvetomb.mjs copies the layers).
module cloud(layers) {
  for (t = layers) color(t[1]) hull() for (q = t[0]) translate(q[0]) scale(q[1]) sphere(1, $fn = 14);
}
CLOUD_S = [
  [[[[11.2, -2.8, 5.6], [3.0, 2.6, 1.6]], [[12.2, 4.0, 5.8], [2.8, 2.6, 1.6]]], lilac],
  [[[[11.6, -1.8, 8.8], [3.2, 2.8, 3.0]], [[12.6, 3.2, 9.4], [2.8, 2.8, 3.0]], [[12.0, 0.8, 13.0], [2.6, 2.4, 2.6]]], white],
  [[[[12.2, -2.6, 12.2], [2.3, 2.0, 1.9]], [[11.6, 0.4, 15.2], [1.9, 1.8, 1.6]]], pale]];
CLOUD_U = [
  [[[[3.0, -9.8, 4.6], [2.6, 2.1, 1.4]], [[-3.0, -9.8, 4.6], [2.6, 2.1, 1.4]]], lilac],
  [[[[2.4, -10.4, 6.8], [2.4, 2.0, 2.2]], [[-2.4, -10.4, 6.8], [2.4, 2.0, 2.2]], [[0, -10.2, 8.6], [2.4, 1.8, 1.8]]], white],
  [[[[0, -11.2, 9.2], [1.9, 1.3, 1.3]]], pale]];
mirror_x() cloud(CLOUD_S);
cloud(CLOUD_U);
// Mauve wisps under the streams on the flanks.
module puff(p, r, c) color(c) translate(p) scale([r, r * 0.85, r * 0.75]) sphere(1, $fn = 12);
mirror_x() { puff([10.4, 4, 21], 2.2, mauve); puff([11.2, 5.5, 18], 2, robeMid); }

// ---- Smoke streams off the crown and shoulders, trailing back along +Y with curled tips (rows of [sheet x, z];
// rigs/velvetomb.mjs copies them). The hood peak and the low dark stream C run down the middle; the rest are pairs.
// Hood peak: up and back to a hook.
RH = SP([[-5.2, 33.6], [-2.4, 36], [0.2, 38.4], [2.4, 39.7], [3.6, 39.2], [2.8, 38.5]], 0, 0);
WH = [2.8, 2.2, 1.5, 1, 0.6, 0.15];
// A: the white crown running into the top stream.
RA = SP([[-8.2, 34.2], [-5.6, 36.8], [-2, 37.8], [2, 36.8], [6, 37.4], [9.6, 37], [11.9, 38.6], [13.2, 37.6], [12.5, 36.9]], 2.2, 6);
WA = [1.6, 2.4, 2.5, 2.2, 2, 1.6, 1.1, 0.6, 0.15];
// A2: the lilac spiral under A.
RA2 = SP([[0.5, 34.2], [5, 34.2], [8.6, 33.6], [10.9, 34.6], [10.5, 36], [9.4, 35.3]], 3, 4.6);
WA2 = [2.2, 2.2, 1.9, 1.3, 0.8, 0.15];
// B: mid purple to a hook at the top.
RB = SP([[-1, 31], [4.5, 32.2], [9.4, 29.8], [13, 31.4], [15.4, 32.6], [15.2, 33.6], [14.4, 32.9]], 4.4, 9);
WB = [2.8, 2.6, 2.2, 1.8, 1.1, 0.6, 0.15];
// C: dark, low, down the middle to a hook at the back.
RC = SP([[1.5, 27.4], [7, 26.6], [11, 28.2], [14.6, 27.4], [16.8, 28], [17.7, 26.9], [16.9, 26.2]], 0, 0);
WC = [3, 2.6, 2.2, 1.6, 1.1, 0.6, 0.15];
// C2: the lilac spiral on C, one each side of it.
RC2 = SP([[10.6, 25], [13.2, 24.6], [14.6, 25.9], [13.7, 27], [12.9, 26.2]], 1.1, 1.1);
WC2 = [1.8, 1.5, 1.1, 0.7, 0.15];
// D: the lilac swirl over each flank.
RD = SP([[3.5, 23.4], [7.6, 24.2], [10.8, 23.8], [11.8, 22.4], [10.6, 21.8]], 6, 10);
WD = [2.6, 2.2, 1.6, 0.8, 0.15];
// E: the white S tendril down each back flank, curling at its end.
RE = [[6, 4, 22], [8.5, 5.5, 19.5], [10, 6.5, 16], [10.2, 7.5, 12.4], [9, 8.5, 10], [9.8, 9, 8], [11, 8.4, 8.6]];
WE = [1.6, 1.8, 1.8, 1.6, 1.3, 0.8, 0.15];
BACKN = [0.6, 0.8, 0];

// Polish 2026-12-10: the streams have body (half-thickness 1.2 to 2, they were 0.7 to 0.9 and read as thin fins from
// the front) and the pairs fan out wider, their faces turned out and up (TILT) so they show from the front and above.
TILT = [0.75, 0, 0.66];
ribbon(RH, WH, SIDE, 1.6, robe);
ribbon(RC, WC, SIDE, 2.0, robe);
mirror_x() {
  ribbon(RA, WA, TILT, 1.5, pale);
  ribbon(RA2, WA2, TILT, 1.3, mauve, 2);
  ribbon(RB, WB, TILT, 1.6, robeMid);
  ribbon(RC2, WC2, SIDE, 1.1, lilac, 2);
  ribbon(RD, WD, TILT, 1.4, mauve, 2);
  ribbon(RE, WE, BACKN, 1.2, pale, 2);
}
