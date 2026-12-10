// Necrion (Ghost/Cosmic, the Soul of the legendary trio): a cyan flame spirit in a dark crowned mask, an open ribcage
// round a glowing diamond core, ornate slate armour trimmed in gold, spectral clawed hands held out palms up, and four
// gold rings it is still chained to. No legs: a cyan wisp tail flows down and trails behind (it hovers).
//
// Checklist (front sheet, 40 units; the art is nearly front-on, its centre line at sheet x -1.5 at chest height):
//   mask     dark blue-slate, x -4.3..1.9, z 26.5..33.5: a broad brow narrowing to a long muzzle / jaw guard (tip z 26.5);
//            a pale ridge down the nose; gold trims down the cheeks
//   eyes     two glowing cyan almond slits in dark sockets, z 30.6, 2.8 apart, the outer corners up
//   crown    gold circlet at z 33..34, three tall front points (centre to z 37.2, sides 35.8), a cyan diamond on the brow
//            (z 33.8); more points round the back (the back art shows them over the flame)
//   hair     cyan flame behind the mask, x -6.5..6, z 29..40: two big tongues rising up and out with hooked tips, a
//            small middle plume; from behind a rounded flame mass with the crown points sticking out
//   gorget   a dark high collar under the muzzle, gold V trims, z 24.5..27.8
//   ribs     an open ribcage x -5..2, z 19..25: pale cyan ribs round a dark inside, a sternum, the glowing cyan diamond
//            core at (-2, 22.2); a teal spine below it (z 17..19.5) down to the belt
//   pauldrons big, dark slate, gold rims, x 1..10 / -11..-2, z 22.5..29.5: two stacked lames, a swept blade rising to a
//            point by the mask and running out to a tip at (9.5, 25); a gold-set round cyan gem at (2.8, 24.5)
//   arms     dark armoured upper arm and forearm with a gold band at the elbow, a big gold cuff at the wrist (z 14..18),
//            pale cyan clawed hands held out low at the sides, palms up, near hand x 11..16, z 12.7..18.4
//   rings    four gold rings: the upper pair high (near (11.8, 33.1), r 3.6, tilted up and out), the lower pair at the
//            sides (near (14.4, 22.9), r 3.5, standing on edge, axis along x)
//   chains   gold links from each ring down to its cuff; the cuffs chained to each other low across the front
//            (the swag, z 10..14)
//   tendrils cyan flame ribbons from the shoulders: one up through each upper ring to a hooked tip (15, 38), one out
//            through each lower ring to a flame burst (17.5, 25), one down behind each arm to a curl near (17, 5)
//   skirt    a slate belt with a gold rim (z 17.5), gold-trimmed slate tassets to z 7..9: the front one long and pointed
//            with a cyan gem (z 15.3) and a gold ornament (z 9.5); the sides shorter, two big ones at the back
//   tail     no legs: a ragged cyan wisp below the skirt, broad at z 6..9, tongues flowing down and back to the ground
//   back     a slate back plate with a gold V and a cyan gem at z 24.5, the pauldrons' backs, the flame mass behind
//            the head, the back tassets, the tail trailing away
// Stance: facing -Y, symmetric (the near side read off the sheet, mirrored), the mask straight ahead with both eyes, the
// hands held out to the sides, the tail trailing straight back (the art lets it drift to its left).
include <lib.scad>
// ground: 0

// ---- colours (the sheet's materials; each role its own shade so the rig can tell the parts apart)
maskC = [0.23, 0.25, 0.31];
slate = [0.3, 0.27, 0.34];
slateLt = [0.44, 0.42, 0.52];
slateDk = [0.13, 0.15, 0.19];
innerC = [0.11, 0.22, 0.26];
gold = [0.82, 0.64, 0.33, NOGLOW];
ringC = [0.87, 0.7, 0.37, NOGLOW];
cuffC = [0.76, 0.58, 0.29, NOGLOW];
cuffDk = [0.56, 0.42, 0.21, NOGLOW];
chainC = [0.67, 0.5, 0.25, NOGLOW];
// the flames: a deeper rim colour and a pale centre (the art's light cores)
hairC = [0.5, 0.86, 0.88, NOGLOW];
hairHi = [0.72, 0.97, 0.97, NOGLOW];
tendC = [0.42, 0.8, 0.84, NOGLOW];
tendHi = [0.62, 0.93, 0.95, NOGLOW];
tailC = [0.46, 0.82, 0.85, NOGLOW];
tailHi = [0.67, 0.96, 0.93, NOGLOW];
handC = [0.56, 0.9, 0.95, NOGLOW];
clawC = [0.84, 1, 0.99, NOGLOW];
boneC = [0.74, 0.96, 0.92, NOGLOW];
spineC = [0.35, 0.62, 0.66];
gemC = [0.36, 0.88, 0.92, GLOW];
coreC = [0.8, 1, 1, GLOW];
coreRim = [0.28, 0.8, 0.88, GLOW];
eyeC = [0.7, 1, 0.98, GLOW];

// ---- numbers the rig copies (rigs/necrion.mjs)
S = [5.4, 0.6, 23.0];          // shoulder (left, +X)
E = [9.0, 0.5, 19.6];          // elbow
W = [12.4, -0.6, 16.3];        // wrist (in the cuff)
HAND_ROT = [35, 12, -12];      // the hand's frame at W: rotate([0, 0, -12]) rotate([0, 12, 0]) rotate([35, 0, 0])
HAND_S = 1.35;                 // and scaled
RU = [13.4, 1.0, 33.0];        // upper ring centre; axis rotate([0, 45, 0])
RL = [16.8, 0.5, 23.0];        // lower ring centre; axis rotate([0, 0, -8]) rotate([0, 90, 0])
RING_R = 3.3;
CORE = [0, -2.8, 22.2];
BELT_Z = 17.6;
SKIRT_C = [0, 0.6, 0];
TAIL = [[0, 0.6, 12.4], [0, 1.0, 9.4], [0, 2.0, 5.8], [0.3, 4.4, 2.8], [0.6, 7.4, 1.2], [0.8, 10.0, 0.4]];
TAIL_R = [[3.2, 2.8, 1.5], [3.4, 3.0, 1.9], [3.0, 2.8, 2.0], [2.2, 2.2, 1.5], [1.2, 1.3, 0.8], [0.3, 0.5, 0.3]];
// chains (near side; mirrored): ring U -> cuff, ring L -> cuff, cuff -> the middle of the swag
CHAIN_U = [[15.9, 1.0, 30.6], [15.1, 0.7, 27.0], [14.1, 0.2, 22.6], [13.2, -0.4, 18.2]];
CHAIN_L = [[16.8, 0.5, 19.6], [15.4, 0.0, 18.4], [13.9, -0.6, 17.3]];
SWAG = [[10.9, -0.6, 15.6], [10.2, -2.0, 12.8], [8.4, -3.7, 11.0], [6.0, -4.9, 10.2], [3.4, -5.4, 10.0], [1.2, -5.2, 9.9], [0, -5.1, 9.9]];
// flame tendrils (near side, [x, z] centre lines in their planes; mirrored)
TEND_U = [[4.2, 26.6], [6.5, 28.6], [8.7, 30.6], [11.0, 32.2], [13.4, 33.0], [15.2, 33.8], [16.4, 35.3], [16.2, 37.0], [15.2, 37.9], [14.3, 37.5]];
TEND_U_W = [1.25, 1.15, 1.05, 1.0, 1.0, 0.95, 0.85, 0.65, 0.42, 0.16];
TEND_U_Y = 1.0;
TEND_M = [[6.0, 22.4], [8.5, 22.0], [11.0, 22.3], [13.6, 22.8], [16.8, 23.0], [18.6, 23.3]];
TEND_M_W = [1.15, 1.0, 1.0, 1.05, 1.1, 1.2];
TEND_M_Y = 0.5;
BURST = [[16.6, 21.7], [18.6, 21.3], [20.2, 22.4], [21.8, 22.1], [21.1, 23.8], [22.3, 25.6], [20.8, 26.5], [20.0, 27.9], [20.8, 30.2],
         [18.8, 29.0], [18.0, 27.6], [18.6, 26.1], [17.3, 24.6], [16.4, 24.0]];
TEND_D = [[4.6, 22.6], [5.3, 19.6], [6.5, 16.5], [8.0, 13.7], [10.2, 11.9], [13.0, 11.1], [15.6, 10.1], [17.6, 8.3], [18.8, 6.1], [19.2, 4.5]];
TEND_D_W = [1.1, 1.05, 1.0, 1.0, 1.0, 1.05, 1.05, 0.9, 0.62, 0.18];
TEND_D_Y = 1.8;
TEND_D_RZ = 10;                // turned about Z at its root: the low end trails back

// ---- helpers
// An ellipsoid with a resolution to its size.
module e(r, p, c) { color(c) translate(p) scale(r) sphere(1, $fn = max(r) < 1 ? 10 : max(r) < 2 ? 14 : max(r) < 3 ? 20 : 24); }
// An octahedron (a cut gem seen as a rhombus from the front), radii r.
module octa(r, p, c) {
  color(c) translate(p) scale(r) polyhedron([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
    [[4, 2, 0], [4, 1, 2], [4, 3, 1], [4, 0, 3], [5, 0, 2], [5, 2, 1], [5, 1, 3], [5, 3, 0]]);
}
// A torus round Z: radius R, band half-widths a (radial) and b (along the axis).
module hoop(R, a, b, c, fn = 36, sides = 8) { color(c) rotate_extrude($fn = fn) translate([R, 0]) scale([a, b]) circle(1, $fn = sides); }
function unit(v) = v / norm(v);
// A flame: an outline plate in the rim colour with its pale centre (the outline shrunk by `inset`) a hair proud.
module flame(pts, t, r, c, hi, inset = 0.55) {
  plate(pts, t, r, c, grow = 0.1);
  plate(pts, t + 0.14, r, hi, grow = -inset);
}
// A ribbon outline round a centre line c ([x, z]) with half-widths w.
function _tan(c, i) = i == 0 ? c[1] - c[0] : i == len(c) - 1 ? c[i] - c[i - 1] : c[i + 1] - c[i - 1];
function _nrm(c, i) = let(t = _tan(c, i), l = norm(t)) [-t[1] / l, t[0] / l];
function ribbon(c, w) = concat([for (i = [0 : len(c) - 1]) c[i] + _nrm(c, i) * w[i]], [for (i = [len(c) - 1 : -1 : 0]) c[i] - _nrm(c, i) * w[i]]);
// Chain links along a polyline: small oval links, every other one turned 90 degrees about the chain.
function _sl(p, i) = norm(p[i + 1] - p[i]);
function _plen(p, i = 0) = i >= len(p) - 1 ? 0 : _sl(p, i) + _plen(p, i + 1);
function _at(p, s, i = 0) = i >= len(p) - 2 || s <= _sl(p, i) ? p[i] + (p[i + 1] - p[i]) * min(1, s / _sl(p, i)) : _at(p, s - _sl(p, i), i + 1);
function _dir(p, s, i = 0) = i >= len(p) - 2 || s <= _sl(p, i) ? p[i + 1] - p[i] : _dir(p, s - _sl(p, i), i + 1);
module link(p, d, k) {
  color(chainC) translate(p) rotate(_dir_rot(d)) rotate([0, 0, k % 2 == 0 ? 0 : 90]) scale([0.68, 1, 1]) rotate([90, 0, 0])
    rotate_extrude($fn = 5) translate([0.37, 0]) circle(0.15, $fn = 3);
}
// The links sit end to end without touching: interlocked links would union into many more triangles.
module chainOf(p, step = 1.05) {
  L = _plen(p);
  n = max(1, round(L / step));
  for (k = [0 : n]) link(_at(p, k * L / n), _dir(p, min(L - 0.01, k * L / n)), k);
}

// ================= HEAD =================
// The mask: a broad brow narrowing to a long muzzle. The flame hood wraps its back.
module maskShape(g = 0) {
  hull() {
    translate([0, -0.4, 31.9]) scale([3.0 + g, 2.5 + g, 2.5 + g]) sphere(1, $fn = 26);   // brow
    translate([0, -1.1, 29.8]) scale([2.45 + g, 2.0 + g, 1.5 + g]) sphere(1, $fn = 20);   // cheeks
    translate([0, -2.0, 27.0]) scale([0.8 + g, 0.9 + g, 0.7 + g]) sphere(1, $fn = 14);   // muzzle tip
  }
}
color(maskC) maskShape();
// a pale ridge down the nose, gold trims down the cheeks
limb([0, -2.78, 33.0], [0, -2.72, 27.4], 0.4, 0.3, slateLt);
mirror_x() limb([1.95, -1.75, 29.7], [0.72, -2.4, 27.3], 0.2, 0.16, gold);
// eyes: glowing cyan almond slits, outer corners up, in dark sockets
EYE = [1.5, -2.25, 30.65];
mirror_x() translate(EYE) rotate([0, 0, 22]) rotate([0, -16, 0]) {
  color(slateDk) translate([0, 0.14, 0.05]) scale([1.3, 0.42, 0.82]) sphere(1, $fn = 16);
  color(eyeC) translate([0, -0.1, 0]) scale([1.05, 0.36, 0.55]) sphere(1, $fn = 14);
}
// the crown: a gold circlet, tall points at the front, shorter ones round the back, a cyan diamond on the brow
color(gold) intersection() {
  translate([0, -0.4, 31.9]) scale([3.25, 2.75, 2.75]) sphere(1, $fn = 28);
  translate([-5, -5, 33.0]) cube([10, 10, 1.1]);
}
module crownPoint(az, R, z, h, w, lean) {
  // a crown point standing on the circlet at azimuth az (0 = the front), leaning `lean` degrees (> 0 outwards)
  rotate([0, 0, az]) translate([0, -R, z]) rotate([lean, 0, 0]) plate([[-w, 0], [w, 0], [0.12, h], [-0.12, h]], 0.45, 0.1, gold, grow = 0.05);
}
crownPoint(0, 2.6, 33.2, 4.1, 1.35, -12);
mirror_x() {
  crownPoint(38, 2.65, 33.4, 2.7, 0.95, -10);
  crownPoint(105, 2.9, 33.5, 2.4, 0.65, 6);
  crownPoint(145, 2.6, 33.6, 2.7, 0.7, 8);
}
crownPoint(180, 2.4, 33.6, 3.0, 0.75, 8);
octa([0.85, 0.25, 1.25], [0, -2.72, 33.75], gold);
octa([0.58, 0.32, 0.92], [0, -2.82, 33.75], gemC);

// ---- flame hair: a hood of flame behind the mask, two big tongues rising up and out, a small middle plume
color(hairC) hull() {
  translate([0, 1.2, 31.4]) scale([3.6, 2.4, 3.0]) sphere(1, $fn = 22);
  translate([0, 1.6, 33.4]) scale([2.3, 1.9, 1.8]) sphere(1, $fn = 18);
}
HAIR = [2.2, 1.5, 29.6];        // a side tongue's root (left); its plane turned 20 degrees back, leaning 12 back, scaled [1.1, 1, 1.25]
HAIR_PTS = [[-0.7, 0], [1.6, 0.3], [2.5, 1.9], [3.7, 2.3], [3.0, 3.1], [3.2, 4.8], [4.1, 5.8], [4.9, 8.6], [3.5, 7.6], [2.4, 6.0],
            [1.5, 4.4], [0.4, 4.9], [0.8, 3.2], [-0.4, 1.9]];
mirror_x() translate(HAIR) rotate([0, 0, 20]) rotate([-12, 0, 0]) scale([1.1, 1, 1.25]) flame(HAIR_PTS, 0.9, 0.25, hairC, hairHi, 0.5);
HOOD_BACK = [[-4.4, 29.0], [-2.0, 28.2], [0, 28.8], [2.0, 28.2], [4.4, 29.0], [5.2, 31.2], [4.4, 32.6], [5.0, 34.4], [3.4, 34.0],
             [2.6, 35.6], [1.2, 34.8], [0, 36.2], [-1.2, 34.8], [-2.6, 35.6], [-3.4, 34.0], [-5.0, 34.4], [-4.4, 32.6], [-5.2, 31.2]];
HOOD_BACK_Y = 3.1;
translate([0, HOOD_BACK_Y, 29]) rotate([-12, 0, 0]) translate([0, 0, -29]) flame(HOOD_BACK, 1.0, 0.3, hairC, hairHi, 0.7);
PLUME = [0, 2.0, 34.4];
PLUME_PTS = [[-1.4, 0], [1.4, 0], [1.1, 1.5], [1.6, 2.7], [0.6, 2.3], [0.2, 3.8], [-0.3, 2.5], [-1.3, 3.1], [-1.0, 1.5]];
translate(PLUME) rotate([-28, 0, 0]) flame(PLUME_PTS, 1.0, 0.25, hairC, hairHi, 0.45);

// ================= TORSO =================
// gorget: a dark high collar, gold V trims and a gold rim
translate([0, 0.5, 0]) scale([1, 0.85, 1]) lathe([[3.1, 24.3], [3.05, 25.4], [2.6, 26.9], [2.25, 27.7], [1.6, 27.9]], slate, 28);
color(gold) translate([0, 0.5, 27.6]) scale([1, 0.85, 1]) hoop(2.22, 0.2, 0.2, gold, 22, 6);
mirror_x() limb([2.0, -0.55, 27.3], [0.35, -2.05, 25.0], 0.2, 0.18, gold);
// the open ribcage: a dark inside, pale ribs, the sternum, the core
e([3.0, 2.2, 3.1], [0, 0.7, 22.4], innerC);
RIBS = [[24.9, 3.45], [23.7, 3.6], [22.5, 3.45], [21.3, 3.1], [20.2, 2.6]];
mirror_x() for (r = RIBS) color(boneC) translate([0, 0.6, r[0]]) rotate([28, 0, 0]) scale([1, 0.8, 1]) rotate([0, 0, -74])
  rotate_extrude(angle = 174, $fn = 22) translate([r[1], 0]) circle(0.34, $fn = 5);
limb([0, -2.45, 24.5], [0, -2.3, 19.8], 0.32, 0.26, boneC);
octa([1.75, 0.45, 2.5], CORE + [0, 0.3, 0], coreRim);
octa([1.2, 0.75, 1.75], CORE, coreC);
// the spine below the ribs, down to the belt
for (z = [19.4, 18.6, 17.8]) e([0.95, 0.85, 0.42], [0, 0.6, z], spineC);
// the back plate: slate, a gold rim, a gold V and a cyan gem
BACK_R = [3.9, 3.0, 4.6];
BACK_C = [0, 0.7, 23.0];
color(slate) intersection() { translate(BACK_C) scale(BACK_R) sphere(1, $fn = 28); translate([-10, 1.4, 0]) cube([20, 10, 40]); }
color(gold) intersection() { translate(BACK_C) scale(BACK_R + [0.08, 0.08, 0.08]) sphere(1, $fn = 28); translate([-10, 1.4, 0]) cube([20, 0.45, 40]); }
mirror_x() limb([2.4, 2.45, 25.6], [0.2, 3.65, 23.7], 0.2, 0.2, gold);
octa([0.8, 0.25, 1.15], [0, 3.55, 24.6], gold);
octa([0.55, 0.32, 0.85], [0, 3.65, 24.6], gemC);

// ---- pauldrons: two stacked slate lames with gold rims, a swept blade, a gold-set gem front and back
module lame(p, r, rot, cut = -0.35) {
  translate(p) rotate(rot) {
    color(gold) intersection() { scale(r) sphere(1, $fn = 18); translate([-10, -10, cut * r[2]]) cube(20); }
    color(slate) intersection() { scale(r * 1.03) sphere(1, $fn = 18); translate([-10, -10, (cut + 0.24) * r[2]]) cube(20); }
  }
}
PAUL_U = [[6.2, 0.4, 24.6], [3.6, 3.3, 2.5], [0, 22, 0]];
PAUL_L = [[8.4, 0.4, 23.2], [3.0, 2.9, 2.0], [0, 42, 0]];
BLADE = [[3.8, 26.0], [4.7, 29.6], [6.4, 28.5], [11.6, 25.0], [8.8, 25.4], [6.2, 26.6]];
module gemSet(p, n) {
  // a round cyan gem in a gold ring, facing along n
  translate(p) rotate(_dir_rot(n)) { hoop(0.62, 0.2, 0.2, gold, 12, 5); color(gemC) sphere(0.5, $fn = 12); }
}
mirror_x() {
  lame(PAUL_U[0], PAUL_U[1], PAUL_U[2]);
  lame(PAUL_L[0], PAUL_L[1], PAUL_L[2]);
  translate([0, 0.7, 0]) {
    plate(BLADE, 0.7, 0.2, gold, grow = 0.05);
    plate(BLADE, 0.95, 0.2, slate, grow = -0.35);
  }
  gemSet([5.0, -2.7, 24.6], [-0.15, -1, 0.1]);
  gemSet([7.3, 3.25, 25.0], [0.25, 1, 0.15]);
}

// ---- arms: slate upper arm and forearm, a gold band at the elbow, a big gold cuff, a pale clawed hand, palm up
D = unit(W - E);
mirror_x() {
  limb(S, E, 1.4, 1.25, slate);
  e([1.3, 1.3, 1.3], E, slate);
  limb(E, W, 1.3, 1.45, slate);
  color(cuffC) translate(E + D * 0.35) rotate(_dir_rot(D)) cylinder(h = 0.6, r = 1.5, $fn = 18);
  // the cuff: flared, a dark groove round its middle
  color(cuffC) translate(W - D * 1.9) rotate(_dir_rot(D)) cylinder(h = 2.4, r1 = 1.7, r2 = 2.05, $fn = 20);
  color(cuffDk) translate(W - D * 0.95) rotate(_dir_rot(D)) cylinder(h = 0.4, r = 1.97, $fn = 20);
  // the hand, in its own frame at the wrist: +X out along the hand, +Z the palm (up, tipped towards the front)
  translate(W) rotate([0, 0, HAND_ROT[2]]) rotate([0, HAND_ROT[1], 0]) rotate([HAND_ROT[0], 0, 0]) scale(HAND_S) hand();
}
FING = [-0.85, -0.28, 0.28, 0.85];
module hand() {
  e([1.55, 1.2, 0.55], [1.4, 0, 0], handC);
  for (y = FING) {
    b = [2.5, y, 0.15];
    m = b + [1.2, y * 0.35, 0.35];
    k = b + [2.1, y * 0.6, 1.05];
    chain([b, m, k], [0.34, 0.28, 0.21], handC);
    limb(k, b + [2.35, y * 0.7, 1.95], 0.2, 0.04, clawC);
  }
  chain([[0.9, -1.0, 0.1], [1.5, -1.9, 0.5]], [0.34, 0.27], handC);
  limb([1.5, -1.9, 0.5], [1.9, -2.25, 1.35], 0.26, 0.04, clawC);
}

// ---- rings and chains
module ringU() translate(RU) rotate([0, 45, 0]) hoop(RING_R, 0.42, 0.6, ringC, 30, 6);
module ringL() translate(RL) rotate([0, 0, -8]) rotate([0, 90, 0]) hoop(RING_R, 0.42, 0.6, ringC, 30, 6);
mirror_x() {
  ringU();
  ringL();
  chainOf(CHAIN_U);
  chainOf(CHAIN_L);
  chainOf(SWAG);
}

// ---- flame tendrils from the shoulders: up through the upper ring, out through the lower ring, down behind the arm
mirror_x() {
  translate([0, TEND_U_Y, 0]) {
    plate(ribbon(TEND_U, TEND_U_W), 0.75, 0.15, tendC, grow = 0.1);
    plate(ribbon(TEND_U, TEND_U_W * 0.45), 0.89, 0.1, tendHi, grow = 0);
  }
  translate([0, TEND_M_Y, 0]) {
    plate(ribbon(TEND_M, TEND_M_W), 0.75, 0.15, tendC, grow = 0.1);
    plate(ribbon(TEND_M, TEND_M_W * 0.45), 0.89, 0.1, tendHi, grow = 0);
    flame(BURST, 0.8, 0.25, tendC, tendHi, 0.6);
  }
  translate([TEND_D[0][0], TEND_D_Y, 0]) rotate([0, 0, TEND_D_RZ]) translate([-TEND_D[0][0], 0, 0])
    { plate(ribbon(TEND_D, TEND_D_W), 0.75, 0.15, tendC, grow = 0.1); plate(ribbon(TEND_D, TEND_D_W * 0.45), 0.89, 0.1, tendHi, grow = 0); }
}

// ================= SKIRT =================
translate(SKIRT_C) {
  scale([1, 0.88, 1]) lathe([[2.0, 12.0], [3.6, 12.6], [3.9, 14.5], [3.75, 16.0], [3.85, 16.8], [3.7, 17.8], [3.1, 18.4], [1.3, 18.9]], slate, 24);
  color(gold) translate([0, 0, 18.2]) scale([1, 0.88, 1]) hoop(3.5, 0.28, 0.28, gold, 24, 6);
}
module tasset(az, R, len, w, flare, tip = 0) {
  pts = [[-w / 2, 0.3], [w / 2, 0.3], [w * 0.42 + tip, -len * 0.72], [tip, -len], [-w * 0.42 + tip, -len * 0.72]];
  translate(SKIRT_C) rotate([0, 0, az]) translate([0, -R, BELT_Z]) rotate([-flare, 0, 0]) {
    plate(pts, 0.4, 0.15, gold, grow = 0.05);
    plate(pts, 0.62, 0.15, slate, grow = -0.38);
    children();
  }
}
tasset(0, 3.4, 10.2, 3.8, 10) {
  octa([0.85, 0.22, 1.45], [0, -0.3, -2.4], gold);
  octa([0.6, 0.3, 1.1], [0, -0.38, -2.4], gemC);
  octa([0.5, 0.25, 0.75], [0, -0.32, -8.0], gold);
}
mirror_x() {
  tasset(42, 3.55, 9.8, 3.7, 22, 0.4);
  tasset(95, 3.85, 9.0, 3.5, 28, 0.3);
  tasset(145, 3.5, 10.0, 3.9, 20);
}
tasset(180, 3.4, 10.8, 3.6, 14);

// ================= TAIL =================
// the wisp: a tapering core trailing back to the ground, ragged tongues hanging round it
for (i = [0 : len(TAIL) - 2]) color(tailC) hull() {
  translate(TAIL[i]) scale(TAIL_R[i]) sphere(1, $fn = 16);
  translate(TAIL[i + 1]) scale(TAIL_R[i + 1]) sphere(1, $fn = 16);
}
// A tongue of the wisp: hung at azimuth az (0 = the front) on radius R at height top, its bottom splayed out `splay`
// degrees and swung back `lean` degrees (about X, in the world frame).
function tongueTop(az, R, top) = SKIRT_C + [R * sin(az), -R * cos(az), top];
module tongue(az, R, top, splay, lean, pts) {
  translate(tongueTop(az, R, top)) rotate([lean, 0, 0]) rotate([0, 0, az]) rotate([-splay, 0, 0]) flame(pts, 0.75, 0.25, tailC, tailHi, 0.6);
}
TONGUE_A = [[-2.6, 0.4], [2.6, 0.4], [2.9, -2.4], [2.0, -4.6], [2.9, -6.6], [1.6, -7.6], [1.0, -10.6], [0.1, -8.2], [-1.2, -9.6], [-1.6, -7.0], [-2.7, -6.0], [-1.8, -4.2], [-2.8, -2.2]];
TONGUE_B = [[-2.2, 0.4], [2.2, 0.4], [3.0, -2.2], [4.2, -3.6], [3.8, -5.2], [5.0, -6.9], [3.4, -6.6], [2.0, -9.4], [1.1, -6.2], [-0.3, -7.6], [-0.9, -4.6], [-2.0, -2.4]];
TONGUE_C = [[-2.0, 0.4], [2.0, 0.4], [2.6, -2.6], [1.8, -4.8], [2.8, -6.8], [1.2, -7.6], [0.3, -9.4], [-0.8, -6.8], [-1.8, -4.4]];
TONGUE_E = [[-1.6, 0.4], [1.6, 0.4], [2.2, -2.6], [1.4, -5.0], [2.6, -7.2], [3.6, -9.4], [2.4, -9.0], [1.4, -11.0], [0.6, -8.6], [-0.6, -6.4], [-0.2, -4.2], [-1.4, -2.2]];
TONGUE_D = [[-2.0, 0.4], [2.0, 0.4], [2.2, -3.2], [1.3, -6.4], [2.0, -8.6], [0.6, -9.8], [0.3, -12.4], [-0.8, -9.0], [-1.5, -6.0], [-2.0, -2.8]];
TONGUES = [[0, 3.2, 11.2, 4, 18], [46, 3.5, 11.0, 22, 12], [100, 3.4, 11.0, 20, 18], [158, 3.0, 11.0, 12, 40], [22, 3.4, 11.1, 10, 14]];   // az, R, top, splay, lean
tongue(TONGUES[0][0], TONGUES[0][1], TONGUES[0][2], TONGUES[0][3], TONGUES[0][4], TONGUE_A);
mirror_x() {
  tongue(TONGUES[1][0], TONGUES[1][1], TONGUES[1][2], TONGUES[1][3], TONGUES[1][4], TONGUE_B);
  tongue(TONGUES[2][0], TONGUES[2][1], TONGUES[2][2], TONGUES[2][3], TONGUES[2][4], TONGUE_C);
  tongue(TONGUES[3][0], TONGUES[3][1], TONGUES[3][2], TONGUES[3][3], TONGUES[3][4], TONGUE_D);
  tongue(TONGUES[4][0], TONGUES[4][1], TONGUES[4][2], TONGUES[4][3], TONGUES[4][4], TONGUE_E);
}
