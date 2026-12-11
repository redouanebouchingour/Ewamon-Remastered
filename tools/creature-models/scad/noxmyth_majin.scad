// Noxmyth Majin: the raging form (2026-12-10), Noxmyth's body, pose and size (scad/noxmyth.scad) breaking open:
// - black / navy / crimson: the hood near black, the face dark navy, the robe and the cape swirl more crimson;
// - the eclipse on the brow and on the back of the hood a glowing crimson ring with a crack through it;
// - glowing crimson cracks across the hood, the armour, the arms and the shadow tail;
// - the spiked crown taller and more jagged (a small jag between every blade), a glowing crimson gem;
// - furious red slit eyes under the heavy black brows;
// - the bat-feather wings a little wider, crimson veins and a cracked crimson ring with rays on each;
// - the orb cracked with red light; longer pointed claws on all four hands.
// Game stance: as Noxmyth, the face looks along -Y with both eyes, the four arms, wings and flaps mirror about x = 0.
// The colours are kept apart for the rig (rigs/noxmyth_majin.mjs reuses Noxmyth's rig with these colours).
include <lib.scad>

OX = 1.5;   // sheet x + OX = the scad's own sheet x
function S(sx, z, y = 0) = fromSheet(sx + OX, z, y);

hood = [0.08, 0.07, 0.15];
hoodIn = [0.07, 0.06, 0.13];
rimRed = [0.6, 0.08, 0.12];
faceC = [0.15, 0.17, 0.3];
ink = [0.04, 0.03, 0.08];
crownC = [0.2, 0.2, 0.26];
gem = [0.86, 0.08, 0.14, GLOW];
gold = [1, 0.28, 0.2, GLOW];       // the cracked rings (the base's eclipse suns) and the chest crescent
void = [0.03, 0.02, 0.05];
ringCore = [0.2, 0.05, 0.085];   // the cracked rings' dark heart (the rig reads it as the base's void)
armour = [0.14, 0.14, 0.22];
trim = [0.3, 0.3, 0.38];
handC = [0.22, 0.2, 0.4];
robe = [0.42, 0.04, 0.1];
cape = [0.1, 0.06, 0.13];
tailC = [0.06, 0.06, 0.13];
tailRed = [0.62, 0.07, 0.11];
tailBlue = [0.14, 0.2, 0.38];
wingC = [0.08, 0.09, 0.22];
wingRed = [0.52, 0.06, 0.11];
wingHi = [0.78, 0.1, 0.13, GLOW];  // the wings' crimson veins
crack = [0.95, 0.16, 0.16, GLOW];  // the cracks across hood, armour, arms, tail and orb
orbRed = crack;
star = [0.86, 0.82, 0.96, NOGLOW];
iris = [1, 0.22, 0.12, GLOW];
sclera = [0.9, 0.08, 0.1, GLOW];
core = [1, 0.72, 0.42, GLOW];

// ---- helpers
module stripe2d(pts, w) {
  for (i = [0 : len(pts) - 2]) hull() { translate(pts[i]) circle(w, $fn = 8); translate(pts[i + 1]) circle(w, $fn = 8); }
}
// A stripe drawn on the FRONT sheet (art sheet coords), as a prism along the view.
module viewPaint(pts, w) {
  pp(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) stripe2d([for (p = pts) [p[0] + OX, p[1]]], w);
}
// A stripe in scad (x, z), as a prism over the back half (y > 0).
module backPaint(pts, w) { rotate([90, 0, 0]) translate([0, 0, -60]) linear_extrude(60) stripe2d(pts, w); }
function spiral(c, R, turns, n = 16, ph = 0, dir = 1) =
  [for (i = [0 : n]) let(t = i / n, a = ph + dir * t * 360 * turns, rr = R * (0.1 + 0.9 * t)) c + [rr * cos(a), rr * sin(a)]];
module sparkle(p, s = 0.5, rz = 0) {
  color(star) translate(p) rotate([0, 0, rz]) {
    scale([s, 0.12, s * 0.22]) sphere(1, $fn = 6);
    scale([s * 0.22, 0.12, s]) sphere(1, $fn = 6);
  }
}
// A flat tapered ribbon (a robe flap): width ws[i] in the XZ plane, 2 t thick.
module ribbon(pts, ws, t, c) {
  color(c) for (i = [0 : len(pts) - 2]) hull() {
    translate(pts[i]) scale([ws[i], t, ws[i]]) sphere(1, $fn = 10);
    translate(pts[i + 1]) scale([ws[i + 1], t, ws[i + 1]]) sphere(1, $fn = 10);
  }
}
// A cheap 2D zigzag (square-ended capsules), for the cracks.
module zig2d(pts, w) { for (i = [0 : len(pts) - 2]) hull() { translate(pts[i]) circle(w, $fn = 4); translate(pts[i + 1]) circle(w, $fn = 4); } }
// A cracked crimson ring facing -Y (the base's eclipsed sun broken open): a dark disc, a glowing ring and n short
// rays, a jagged crack running through the disc and out across the ring. r is the disc's radius.
module crackRing(r, n = 8, t = 0.25) {
  CK = [[-1.55, 0.5], [-0.6, 0.15], [0.1, 0.5], [0.7, -0.15], [1.55, -0.45]];
  color(gold) rotate([90, 0, 0]) linear_extrude(t, center = true) {
    difference() {
      union() {
        circle(r * 1.3, $fn = 20);
        for (a = [0 : 360 / n : 359]) rotate(a + 22.5) polygon([[r * 1.15, -r * 0.24], [r * 1.9, 0], [r * 1.15, r * 0.24]]);
      }
      circle(r, $fn = 20);
      // the break in the ring
      zig2d([for (q = CK) q * r], r * 0.16);
    }
  }
  color(ringCore) rotate([90, 0, 0]) linear_extrude(t + 0.1, center = true) difference() { circle(r, $fn = 20); zig2d([for (q = CK) q * r], r * 0.1); }
  // the crack glowing across the disc (proud of both faces)
  color(gold) rotate([90, 0, 0]) linear_extrude(t + 0.2, center = true) intersection() { circle(r * 1.05, $fn = 20); zig2d([for (q = CK) q * r], r * 0.1); }
}
// Keeps the children in front of the plane y = y0 (so a crack painted along the view marks only the front).
module frontOf(y0) { intersection() { children(); translate([0, y0 - 30, 20]) cube([80, 60, 80], center = true); } }
// A glowing crack along a limb's front: a zigzag of small capsules from A to B on a limb of radius r.
module limbCrack(A, B, r, w = 0.13) {
  pts = [for (i = [0 : 3]) let(t = 0.14 + 0.7 * i / 3) A + (B - A) * t + [0, -r * 0.9, (i % 2 == 0 ? 0.26 : -0.26)]];
  color(crack) for (i = [0 : 2]) hull() { translate(pts[i]) sphere(w, $fn = 5); translate(pts[i + 1]) sphere(w, $fn = 5); }
}

// ---- head: the hood with the face set in it
HOOD = [[5.6, 4.9, 5.6], [0, 0.2, 30.8]];
FACE = [[3.9, 3.4, 4.0], [0, -1.8, 29.6]];
color(hood) difference() {
  ell(HOOD[0], HOOD[1]);
  translate([0, -2.4, 29.6]) rotate([90, 0, 0]) cylinder(h = 10, r = 3.75, $fn = 32);
}
// the hood's drape over the nape and shoulders
blob([[[4.6, 3.8, 3.2], [0, 1.6, 27.4]], [[3.8, 3.4, 2], [0, 2, 25.4]]], hood);
color(hoodIn) translate([0, -2.0, 29.6]) rotate([90, 0, 0]) cylinder(h = 0.8, r = 3.8, $fn = 32);
color(faceC) translate(FACE[1]) scale(FACE[0]) sphere(1, $fn = 32);
// red inner rim of the hood round the face
color(rimRed) intersection() {
  ell(HOOD[0] + [0.12, 0.12, 0.12], HOOD[1]);
  translate([0, -2.2, 29.6]) rotate([90, 0, 0]) linear_extrude(10) difference() { circle(4.45, $fn = 32); circle(3.75, $fn = 32); }
}
// red streaks over the hood's top right (front)
color(rimRed) intersection() { ell(HOOD[0] + [0.15, 0.15, 0.15], HOOD[1]); viewPaint([[0.2, 34.2], [2.4, 33.6], [4.4, 33.2]], 0.35); }
// glowing cracks over the hood's front and down the near cheek
color(crack) frontOf(0.4) intersection() {
  ell(HOOD[0] + [0.2, 0.2, 0.2], HOOD[1]);
  union() {
    viewPaint([[-7.4, 33.6], [-6.5, 32.4], [-7.3, 31.2], [-6.6, 29.8], [-7.3, 28.4]], 0.17);
    viewPaint([[2.0, 33.0], [3.0, 31.8], [2.3, 30.6], [3.3, 29.2], [2.8, 28.0]], 0.17);
    viewPaint([[-4.6, 35.2], [-3.6, 34.4], [-4.2, 33.6]], 0.15);
  }
}
color(crack) frontOf(-3.0) intersection() { translate(FACE[1]) scale(FACE[0] + [0.08, 0.08, 0.08]) sphere(1, $fn = 32); viewPaint([[-0.2, 28.8], [0.5, 27.9], [0.0, 27.0], [0.6, 26.4]], 0.13); }

// eyes: glowing violet almonds, a pink-white core, hooded by a lid slanting down to the nose, a lower lid
EYE = [2.17, -4.25, 29.05];
mirror_x() {
  // the black lids are the art's heavy brow and eyeliner: the upper one slants down to the nose
  eye(EYE, 0.95, iris = iris, sclera = sclera, pupil = core, yaw = 26, lid = 0.38, lid_tilt = 28, lid_c = ink,
      squint = 0.22, slit = 0.35, shine = false);
  // the brow runs on past the inner corner towards the nose
  color(ink) hull() {
    translate([1.6, -4.85, 29.75]) scale([0.3, 0.25, 0.22]) sphere(1, $fn = 8);
    translate([0.75, -5.1, 29.5]) scale([0.25, 0.25, 0.2]) sphere(1, $fn = 8);
  }
}
// small flat mouth
color(ink) translate([0, -4.5, 27.25]) rotate([0, 4, 0]) scale([0.75, 0.25, 0.16]) sphere(1, $fn = 10);
// eclipse on the brow
translate([0, -4.75, 31.65]) rotate([-28, 0, 0]) crackRing(0.85, 8, 0.3);

// back of the hood: an eclipsed sun and red streaks
translate([0.6, 5.0, 32.4]) rotate([0, 0, 180]) rotate([-20, 0, 0]) crackRing(1.1, 8, 0.4);
color(rimRed) intersection() { ell(HOOD[0] + [0.15, 0.15, 0.15], HOOD[1]); backPaint(spiral([0.6, 32.4], 3.6, 0.9, 12, 200, -1), 0.32); }
color(crack) intersection() {
  union() { ell(HOOD[0] + [0.2, 0.2, 0.2], HOOD[1]); blob([[[4.75, 3.95, 3.35], [0, 1.6, 27.4]], [[3.95, 3.55, 2.15], [0, 2, 25.4]]]); }
  union() {
    backPaint([[-3.6, 35.0], [-2.8, 33.8], [-3.7, 32.6], [-2.8, 31.2], [-3.4, 29.8]], 0.17);
    backPaint([[3.7, 31.4], [4.4, 30.0], [3.6, 28.8], [4.4, 27.4], [3.8, 26.2]], 0.17);
  }
}

// ---- crown: an iron band with blade spikes, the front one tallest, red-orange diamond gems
SPK = [7.2, 4.4, 5.3, 3.9, 3.5, 3.0, 2.9];   // spike heights by |angle| / 30 from the front (taller than the base's)
translate([0, -0.4, 34.1]) rotate([8, 0, 0]) {
  color(crownC) scale([4.5, 4.0, 1]) difference() { cylinder(h = 1.5, r = 1, $fn = 26); translate([0, 0, -1]) cylinder(h = 4, r = 0.88, $fn = 26); }
  for (k = [0 : 11]) let(a = k * 30, i = min(k, 12 - k), p = [4.35 * sin(a), -3.85 * cos(a), 1.2])
    color(crownC) translate(p) rotate([0, 0, -a]) hull() {
      cube([i == 0 ? 1.5 : 1.2, 0.45, 0.2], center = true);
      translate([0, 0, SPK[i]]) sphere(0.08, $fn = 4);
    }
  // a short jag between every two blades, and a barb out of the side of each front blade
  for (k = [0 : 11]) let(a = k * 30 + 15, p = [4.35 * sin(a), -3.85 * cos(a), 1.2])
    color(crownC) translate(p) rotate([0, 0, -a]) hull() { cube([0.7, 0.4, 0.2], center = true); translate([0, 0, 1.9]) sphere(0.07, $fn = 4); }
  for (k = [-2 : 2]) let(a = k * 30, i = abs(k), p = [4.35 * sin(a), -3.85 * cos(a), 1.2], sd = (k < 0 ? -1 : 1))
    color(crownC) translate(p) rotate([0, 0, -a]) hull() {
      translate([sd * 0.25, 0, SPK[i] * 0.42]) cube([0.2, 0.35, 0.5], center = true);
      translate([sd * 1.05, 0, SPK[i] * 0.62]) sphere(0.06, $fn = 4);
    }
  // gems on the band's front
  for (g = [[0, 1.2, 0.68], [32, 0.6, 0.38], [-32, 0.6, 0.38]]) let(a = g[0])
    color(gem) translate([4.6 * sin(a), -4.2 * cos(a), 0.8]) rotate([0, 0, -a]) scale([g[2], 0.3, g[1]]) rotate([0, 45, 0]) cube([1.414, 1, 1.414], center = true);
}

// ---- hair: the curl rising out of the hood to the right, the locks falling past the cheeks
CURL = [S(1, 34.6, 1), S(3.4, 35.4, 1), S(5.0, 36.2, 1), S(5.8, 37.4, 1), S(5.2, 38.4, 1), S(4.0, 38.2, 1)];
CURL_R = [1.7, 1.45, 1.25, 1.0, 0.7, 0.3];
chain(CURL, CURL_R, hood);
color(rimRed) intersection() { chain(CURL, [for (r = CURL_R) r + 0.12]); viewPaint([[0.6, 34.4], [3, 35], [4.6, 35.8]], 0.3); }
LOCK = [[4.6, 0.6, 32.6], [6.2, 0.9, 30.6], [5.8, 1.3, 28.6], [4.8, 1.6, 26.6], [4.4, 1.8, 24.6]];
LOCK_R = [1.6, 1.35, 1.2, 1.0, 0.7];
mirror_x() {
  chain(LOCK, LOCK_R, hood);
  color(rimRed) intersection() {
    chain(LOCK, [for (r = LOCK_R) r + 0.12]);
    translate([0, -10, 0]) rotate([90, 0, 0]) translate([0, 0, -12]) linear_extrude(24) stripe2d([[4.8, 32.6], [6.7, 30.6], [6.3, 28.4], [5.2, 26.4]], 0.32);
  }
}

// ---- torso: plate armour, a crescent on the chest, a metal collar, a V belt
TORSO = [[[2.9, 2.3, 2.1], [0, -0.6, 24.2]], [[2.4, 2.0, 2.0], [0, -0.6, 21.0]]];
blob(TORSO, armour);
color(gold) translate([0, -2.95, 23.7]) rotate([90, 0, 0]) linear_extrude(0.4, center = true)
  difference() { circle(0.85, $fn = 16); translate([-0.42, 0.22]) circle(0.74, $fn = 16); }
// glowing cracks across the breastplate and down the tassets
color(crack) frontOf(-1.4) intersection() {
  union() {
    blob([[[3.02, 2.42, 2.22], [0, -0.6, 24.2]], [[2.52, 2.12, 2.12], [0, -0.6, 21.0]]]);
    lathe([[2.5, 19.6], [3.1, 18.4], [3.8, 16.6], [4.0, 15.6]], undef, 28);
  }
  union() {
    viewPaint([[-5.7, 25.0], [-4.9, 23.8], [-5.5, 22.6], [-4.7, 21.2]], 0.17);
    viewPaint([[-1.4, 24.6], [-2.2, 23.4], [-1.4, 22.2], [-2.0, 20.8], [-1.2, 19.6]], 0.17);
    viewPaint([[-2.4, 18.2], [-1.6, 17.2], [-2.2, 16.0]], 0.15);
    viewPaint([[-5.2, 18.0], [-5.9, 17.0], [-5.3, 16.0]], 0.15);
  }
}
// collar round the neck (reads as the metal band across the shoulders from behind)
color(trim) translate([0, 0.2, 26.2]) scale([1, 0.92, 1]) rotate_extrude($fn = 28) translate([3.0, 0]) scale([0.4, 0.7]) circle(1, $fn = 8);
// V belt: two trim bars meeting under the chest, a ridge down the middle plate
color(trim) intersection() {
  blob([[[2.6, 2.2, 2.1], [0, -0.6, 21.0]]]);
  viewPaint([[-6.0, 21.2], [-3.8, 18.8], [0.4, 20.8]], 0.32);
}
color(trim) intersection() { blob([[[2.55, 2.15, 2.1], [0, -0.6, 21.6]]]); viewPaint([[-3.8, 22.2], [-3.8, 19.8]], 0.16); }
// pauldrons: rounded shells with a trim rim and a point on top
PAUL = [3.5, -0.4, 25.0];
mirror_x() {
  ell([2.1, 2.0, 1.5], PAUL, armour);
  color(trim) translate(PAUL + [0, 0, -0.55]) scale([2.05, 1.95, 1]) rotate_extrude($fn = 24) translate([1, 0]) scale([0.12, 0.3]) circle(1, $fn = 6);
  spike(PAUL + [0.4, -0.2, 1.1], [0.5, -0.1, 1.2], 0.6, 0.05, armour);
}
// tassets: an armoured skirt under the belt with a trim hem
lathe([[2.4, 19.6], [3.0, 18.4], [3.7, 16.6], [3.9, 15.6]], armour, 28);
color(trim) translate([0, 0, 15.75]) rotate_extrude($fn = 28) translate([3.85, 0]) scale([0.2, 0.3]) circle(1, $fn = 6);

// ---- four arms: the upper pair raised with open palms, the lower pair held out palm up
module hand(c) {
  color(c) {
    scale([0.75, 0.45, 0.8]) sphere(1, $fn = 12);
    // long pointed claws (the base's fingers, half again as long, hooked a little forward)
    for (f = [[-0.5, 0], [-0.17, 0.05], [0.17, 0.05], [0.5, 0]]) {
      hull() { translate([f[0], f[1], 0.45]) sphere(0.2, $fn = 6); translate([f[0] * 1.25, f[1] - 0.1, 1.3]) sphere(0.15, $fn = 6); }
      hull() { translate([f[0] * 1.25, f[1] - 0.1, 1.3]) sphere(0.15, $fn = 6); translate([f[0] * 1.4, f[1] - 0.45, 2.05]) sphere(0.04, $fn = 4); }
    }
    hull() { translate([0.6, -0.1, -0.1]) sphere(0.2, $fn = 6); translate([1.15, -0.3, 0.4]) sphere(0.15, $fn = 6); }
    hull() { translate([1.15, -0.3, 0.4]) sphere(0.15, $fn = 6); translate([1.6, -0.6, 0.85]) sphere(0.04, $fn = 4); }
  }
}
SH1 = [3.4, -0.3, 24.0]; EL1 = [5.8, -1.0, 22.4]; HA1 = [7.2, -2.2, 24.2];
SH2 = [2.6, -0.4, 20.4]; EL2 = [5.0, -1.4, 19.6]; HA2 = [7.6, -2.4, 19.9];
mirror_x() {
  limb(SH1, EL1, 0.85, 0.75, armour);
  limb(EL1, HA1 + [-0.35, 0.3, -0.5], 0.75, 0.65, armour);
  color(trim) translate(EL1 + (HA1 - EL1) * 0.62) rotate(_dir_rot(HA1 - EL1)) cylinder(h = 0.4, r = 0.78, center = true, $fn = 12);
  translate(HA1) rotate([0, 18, -20]) hand(handC);
  limbCrack(SH1, EL1, 0.82);
  limbCrack(EL1, HA1 + [-0.35, 0.3, -0.5], 0.72);
  limb(SH2, EL2, 0.85, 0.75, armour);
  limb(EL2, HA2 + [-0.6, 0, 0], 0.75, 0.65, armour);
  for (t = [0.35, 0.7]) color(trim) translate(EL2 + (HA2 - EL2) * t) rotate(_dir_rot(HA2 - EL2)) cylinder(h = 0.35, r = 0.8, center = true, $fn = 12);
  // palm up, fingers curled up and out
  translate(HA2) rotate([0, 62, -15]) hand(handC);
  limbCrack(SH2, EL2, 0.82);
  limbCrack(EL2, HA2 + [-0.6, 0, 0], 0.72);
}

// ---- the back cape: a dark shell from the shoulders, the big red / blue swirl on its back
module capeHull(k = 0) {
  union() {
    hull() {
      translate([0, 1.4, 25.4]) scale([3.6 - k, 2.4 - k, 0.4]) sphere(1, $fn = 18);
      translate([0, 2.4, 21.0]) scale([6.2 - k, 4.0 - k, 0.4]) sphere(1, $fn = 22);
    }
    hull() {
      translate([0, 2.4, 21.0]) scale([6.2 - k, 4.0 - k, 0.4]) sphere(1, $fn = 22);
      translate([0, 2.6, 14.0]) scale([7.0 - k, 4.6 - k, 0.4]) sphere(1, $fn = 22);
    }
  }
}
module capeCut() { translate([0, -8.6, 18]) cube([40, 16, 30], center = true); }
color(cape) difference() { capeHull(0); capeHull(0.4); capeCut(); }
color(hoodIn) difference() { capeHull(0.4); capeHull(0.75); capeCut(); translate([0, 0, 25.6]) cube([40, 40, 4], center = true); }
module capePaint(pts, w) { intersection() { difference() { capeHull(-0.15); capeHull(0.1); } backPaint(pts, w); translate([0, 25, 18]) cube([40, 40, 30], center = true); } }
color(tailRed) capePaint(spiral([-0.6, 19.6], 5.0, 1.6, 22, 0), 0.6);
color(tailBlue) capePaint(spiral([-0.6, 19.6], 4.4, 1.3, 18, 180), 0.42);
color(void) capePaint([[-0.6, 19.6], [-0.4, 19.7]], 0.75);
for (p = [[-4.4, 6.6, 17.6], [4.6, 6.8, 16.6], [2.6, 5.4, 23.2], [-3.2, 5.6, 22.6]]) sparkle(p, 0.45, atan2(p[0], 8));

// ---- the robe: a dark-red skirt under the tassets, tattered flaps flaring out at the sides
lathe([[2.6, 19.4], [3.4, 17.6], [4.3, 15.4], [4.6, 13.8], [4.0, 13.4]], cape, 24);
FLAP1 = [[3.6, 0.6, 19.4], [7.0, 0.8, 19.0], [10.4, 0.8, 17.9], [12.8, 0.6, 16.6], [13.6, 0.4, 15.4]];
FLAP2 = [[4.0, -0.4, 17.8], [6.4, -0.6, 16.4], [8.0, -0.6, 14.6], [8.5, -0.6, 13.5]];
FLAP3 = [[3.4, 1.6, 17.0], [5.4, 2.0, 14.6], [6.0, 2.2, 12.2], [5.8, 2.2, 11.2]];
mirror_x() {
  ribbon(FLAP1, [1.8, 1.9, 1.5, 0.9, 0.15], 0.35, robe);
  color(tailRed) intersection() { ribbon(FLAP1, [1.3, 1.4, 1.1, 0.6, 0.1], 0.42); translate([0, 0, 18.6]) cube([40, 40, 1.2], center = true); }
  ribbon(FLAP2, [1.7, 1.5, 0.8, 0.12], 0.35, robe);
  ribbon(FLAP3, [1.3, 1.1, 0.6, 0.1], 0.35, cape);
}

// ---- the shadow tail: out of the black hole on the belly, swinging right in an S and coiling round the orb
COL = [S(-3.2, 16.4, -0.8), S(-3.0, 14.2, -0.6), S(-2.4, 12.2, -0.4), S(0, 10.9, -0.2), S(3.6, 10.2, 0), S(6.4, 8.8, 0),
       S(7.4, 6.6, 0), S(6.2, 4.8, 0), S(4.0, 4.5, 0), S(2.4, 5.4, 0)];
COL_R = [2.4, 2.9, 2.7, 2.3, 1.9, 1.6, 1.4, 1.2, 1.0, 0.8];
COL_SY = 0.8;
scale([1, COL_SY, 1]) chain(COL, COL_R, tailC, $fs = 1);
module colGrown(g) { scale([1, COL_SY, 1]) chain(COL, [for (r = COL_R) r + g], $fs = 1); }
color(tailRed) intersection() { colGrown(0.15); viewPaint([[-4.2, 15.4], [-4.0, 13], [-2.6, 11.2], [0.6, 10.1], [4.4, 9.4], [6.8, 7.8], [7.3, 6.2]], 0.4); }
color(tailBlue) intersection() { colGrown(0.15); viewPaint([[-5.6, 14.6], [-5.0, 12.2], [-3.4, 10.4], [0, 9.6], [3.6, 9.0]], 0.36); }
color(tailBlue) intersection() { colGrown(0.15); backPaint([[-1, 16], [-0.5, 12.5], [2, 10.2], [5, 8.6]], 0.4); }
// glowing cracks down the shadow tail (front and back)
color(crack) intersection() {
  colGrown(0.2);
  union() {
    viewPaint([[-2.8, 15.8], [-2.0, 14.7], [-3.1, 13.5], [-2.2, 12.3], [-0.7, 11.7], [0.5, 10.6], [2.2, 10.9], [3.8, 9.9], [5.4, 9.8], [6.2, 8.2], [7.5, 7.4]], 0.16);
    viewPaint([[-5.0, 13.9], [-5.6, 12.7], [-4.6, 11.7], [-4.9, 10.8]], 0.15);
    backPaint([[1.2, 15.8], [0.4, 14.3], [1.3, 12.9], [0.5, 11.5], [2.6, 10.6], [4.4, 9.4], [5.6, 8.0]], 0.17);
  }
}
// the upper loop of the S
UP = [S(-1.6, 14.2, 0.6), S(1.8, 13.7, 0.6), S(4.6, 13.2, 0.6), S(6.8, 12.4, 0.6), S(7.8, 10.8, 0.5), S(7.2, 9.2, 0.3)];
UP_R = [1.2, 1.1, 1.0, 0.9, 0.85, 0.8];
chain(UP, UP_R, tailC);
color(tailRed) intersection() { chain(UP, [for (r = UP_R) r + 0.12]); viewPaint([[0.4, 13.8], [4.4, 13.0], [6.9, 11.8]], 0.28); }
color(crack) intersection() { chain(UP, [for (r = UP_R) r + 0.16]); viewPaint([[-0.6, 14.4], [0.8, 14.0], [2.2, 14.3], [3.6, 13.6], [5.2, 13.6], [6.6, 12.6]], 0.14); }
// the black hole on the belly: a void with a red swirl round it
translate(S(-3.2, 16.7, -2.9)) rotate([0, 0, 30]) {
  color(void) scale([1.3, 0.6, 1.5]) sphere(1, $fn = 16);
  color(tailRed) rotate([90, 0, 0]) rotate_extrude($fn = 20) translate([1.45, 0]) scale([0.25, 0.4]) circle(1, $fn = 6);
}
for (p = [S(-1, 13.5, -2.4), S(1.5, 11.2, -2.0), S(5.4, 9.6, -1.5)]) sparkle(p, 0.4, 30);

// ---- the orb: a dark coiled pillow facing the view, split by glowing cracks out of a red-hot heart
ORB_CK = [for (k = [0 : 5]) let(a = k * 60 + 10, b = a + (k % 2 == 0 ? 16 : -16))
  [[0, 0], [1.5 * cos(b), 1.5 * sin(b)], [2.9 * cos(a), 2.9 * sin(a)]]];
ORB = [[3.3, 2.0, 3.3], [0.1 + OX, 0, 3.4]];   // in the picture plane (pp)
pp(0) {
  ell(ORB[0], ORB[1], tailC);
  color(tailRed) intersection() { ell(ORB[0] + [0, 0.12, 0], ORB[1]); rotate([90, 0, 0]) linear_extrude(10) stripe2d(spiral([ORB[1][0], ORB[1][2]], 3.0, 0.45, 8, 120, -1), 0.25); }
  color(orbRed) intersection() {
    translate(ORB[1]) scale(ORB[0] + [0.15, 0.2, 0.15]) sphere(1, $fn = 16);
    rotate([90, 0, 0]) linear_extrude(10, center = true) translate([ORB[1][0], ORB[1][2]]) {
      circle(0.75, $fn = 10);
      for (c = ORB_CK) for (i = [0 : len(c) - 2]) hull() { translate(c[i]) circle(0.2, $fn = 4); translate(c[i + 1]) circle(0.12, $fn = 4); }
    }
  }
}

// ---- loose shadow strands hanging off the robe
STR1 = [S(-8.5, 15.6, 0.5), S(-10.5, 13.6, 0.5), S(-11.9, 11.8, 0.5), S(-11.8, 10.6, 0.5), S(-10.8, 10.3, 0.5)];
STR2 = [S(-7.2, 14.4, -0.5), S(-8.6, 11.8, -0.5), S(-7.2, 9.6, -0.5), S(-6.0, 8.2, -0.5), S(-6.6, 7.6, -0.5), S(-7.3, 7.8, -0.5)];
STR3 = [S(3.6, 16.4, 1), S(7.5, 15.0, 1), S(10.7, 13.7, 1), S(13.4, 12.8, 1), S(14.2, 11.2, 1), S(13.4, 10.1, 1), S(12.6, 10.2, 1)];
chain(STR1, [0.8, 0.7, 0.55, 0.4, 0.15], tailC);
chain(STR2, [0.8, 0.65, 0.55, 0.45, 0.3, 0.1], tailC);
chain(STR3, [1.0, 0.9, 0.8, 0.65, 0.5, 0.3, 0.1], tailC);
color(tailRed) intersection() { chain(STR3, [1.12, 1.02, 0.92, 0.77, 0.62, 0.4, 0.2]); viewPaint([[5, 15.8], [8.6, 14.4], [11.6, 13.2]], 0.26); }

// ---- wings: dark bat-feather wings, a red root, crimson veins, a cracked crimson ring on both faces
WING = [[2.6, 24.6], [4.6, 27], [6, 28.8], [7.5, 29.8], [9.2, 30.2], [11.3, 30.6], [13.8, 31.4], [15.5, 32.9], [16.8, 34.8],
        [17, 33.6], [16.3, 31.8], [15.2, 30.6], [14, 29.9], [14.9, 28.3], [14.2, 27.6], [12.5, 27.2], [11.4, 27.0],
        [12.9, 26.4], [12, 25.8], [10.4, 25.2], [8.6, 24.7], [11.5, 23.6], [10.2, 22.6], [8.2, 22.6], [6.1, 23.4],
        [5.2, 24.2], [2.6, 24.2]];
WRED = [[2, 23.8], [2, 25.4], [4.6, 27.6], [6.6, 27.8], [7.4, 26.6], [8.0, 24.9], [9.4, 24.0], [10.6, 22.2], [6, 22.8]];
WY = 3.4;
function wpt(p) = [(p[0] + OX - 0.5 * WY) / 0.866, p[1] - 0.17 * WY];
module wingFlat(t, c, g = 0.45) { translate([0, WY, 0]) plate([for (p = WING) wpt(p)], t, 0.3, c, g); }
module wingPaint(t, c, pts) { color(c) intersection() { wingFlat(t, undef); translate([0, WY, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) polygon([for (p = pts) wpt(p)]); } }
SUN = wpt([8.5, 26.8]);
WROOT = [2.8, WY, 24];   // the wings swing back WSW degrees about their root and shrink to WS
WSW = 6; WS = 1.07;   // a little wider than the base's 0.96
mirror_x() translate(WROOT) rotate([0, 0, WSW]) scale(WS) translate(-WROOT) {
  wingFlat(0.9, wingC);
  wingPaint(1.0, wingRed, WRED);
  color(wingHi) intersection() { wingFlat(1.1, undef); translate([0, WY, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) stripe2d([for (p = [[2.8, 24.6], [5.2, 26.6], [7.2, 28.0]]) wpt(p)], 0.26); }
  color(wingHi) intersection() { wingFlat(1.1, undef); translate([0, WY, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) stripe2d([for (p = [[4.6, 24.9], [7.4, 24.6], [9.8, 23.2]]) wpt(p)], 0.24); }
  color(wingHi) intersection() { wingFlat(1.1, undef); translate([0, WY, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) stripe2d([for (p = [[10.2, 27.6], [12.4, 28.8], [14.6, 30.6], [16.4, 33.6]]) wpt(p)], 0.2); }
  color(wingHi) intersection() { wingFlat(1.1, undef); translate([0, WY, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) stripe2d([for (p = [[10.2, 25.8], [12.2, 26.6], [13.8, 28.0]]) wpt(p)], 0.18); }
  color(wingHi) intersection() { wingFlat(1.1, undef); translate([0, WY, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) stripe2d([for (p = [[9.4, 24.2], [10.8, 23.4]]) wpt(p)], 0.18); }
  translate([SUN[0], WY - 0.5, SUN[1]]) crackRing(0.95, 8, 0.25);
  translate([SUN[0], WY + 0.5, SUN[1]]) rotate([0, 0, 180]) crackRing(0.95, 8, 0.25);
}
